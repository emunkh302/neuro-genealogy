package consensus

import (
	"math"
	"testing"
)

func TestDegreeWeight(t *testing.T) {
	cases := []struct {
		degree int
		want   float64
	}{
		{1, 1.0},
		{2, 0.5},
		{3, 0.25},
		{4, 0.125},
	}
	for _, tc := range cases {
		got, err := DegreeWeight(tc.degree)
		if err != nil {
			t.Fatalf("degree %d unexpected error: %v", tc.degree, err)
		}
		if math.Abs(got-tc.want) > 1e-9 {
			t.Fatalf("degree %d: want %v, got %v", tc.degree, tc.want, got)
		}
	}
}

func TestEvaluate_ApprovedCase(t *testing.T) {
	in := Input{
		BranchAID:       "A",
		BranchBID:       "B",
		BranchAEligible: 2,
		BranchBEligible: 2,
		Ballots: []Ballot{
			{VoterID: "u1", BranchID: "A", DegreeDistance: 1, Reputation: 2.0, Vote: 1}, // +2.0
			{VoterID: "u2", BranchID: "A", DegreeDistance: 1, Reputation: 1.5, Vote: 1}, // +1.5
			{VoterID: "u3", BranchID: "B", DegreeDistance: 1, Reputation: 2.0, Vote: 1}, // +2.0
			{VoterID: "u4", BranchID: "B", DegreeDistance: 2, Reputation: 2.0, Vote: 1}, // +1.0
		},
		Evidence: []EvidenceKind{
			EvidenceStateArchiveCertified, // +5.0
			EvidenceCivilIDOrDeathCert,    // +3.0
			EvidenceHandwrittenOrPhoto,    // +1.5
		},
	}

	out, err := Evaluate(in, DefaultConfig())
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	// Vote score = 6.5, Evidence score = 9.5, Total = 16.0 >= 15.0, Quorum = 100%, Veto = 0%
	if !out.Approved || out.NextStatus != "ACTIVE" {
		t.Fatalf("expected approved ACTIVE, got %+v", out)
	}
	if math.Abs(out.TotalScore-16.0) > 1e-9 {
		t.Fatalf("expected total score 16.0, got %v", out.TotalScore)
	}
}

func TestEvaluate_VetoTriggersDisputed(t *testing.T) {
	in := Input{
		BranchAID:       "A",
		BranchBID:       "B",
		BranchAEligible: 2,
		BranchBEligible: 1,
		Ballots: []Ballot{
			{VoterID: "u1", BranchID: "A", DegreeDistance: 1, Reputation: 2.0, Vote: 1},
			{VoterID: "u2", BranchID: "A", DegreeDistance: 1, Reputation: 2.0, Vote: 1},
			{VoterID: "u3", BranchID: "B", DegreeDistance: 1, Reputation: 1.0, Vote: -1, HasEvidenceVeto: true},
		},
		Evidence: []EvidenceKind{
			EvidenceStateArchiveCertified,
			EvidenceStateArchiveCertified,
			EvidenceStateArchiveCertified,
		},
	}

	out, err := Evaluate(in, DefaultConfig())
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	// 1/3 = 33.3% > 30% max veto ratio
	if out.Approved || out.NextStatus != "DISPUTED" {
		t.Fatalf("expected DISPUTED due to evidence veto > 30%%, got %+v", out)
	}
}

func TestEvaluate_DocsAloneCannotBypassQuorum(t *testing.T) {
	in := Input{
		BranchAID:       "A",
		BranchBID:       "B",
		BranchAEligible: 5,
		BranchBEligible: 5,
		Ballots:         nil,
		Evidence: []EvidenceKind{
			EvidenceStateArchiveCertified,
			EvidenceStateArchiveCertified,
			EvidenceStateArchiveCertified,
		},
	}
	out, err := Evaluate(in, DefaultConfig())
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if out.Approved {
		t.Fatalf("expected docs-only case to fail quorum, got %+v", out)
	}
}

func TestEvaluate_LegallyLockedRejected(t *testing.T) {
	_, err := Evaluate(Input{IsLegallyLocked: true}, DefaultConfig())
	if err != ErrLegallyLocked {
		t.Fatalf("expected ErrLegallyLocked, got %v", err)
	}
}
