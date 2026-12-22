// Package consensus implements Section III.2 (Weighted Consensus Engine) of Project Neuro-Genealogy.
//
// Formula:
//
//	S_total = Σ (W_deg(d_i) * W_rep(u_i) * V_i) + Σ W_ev(e_j)
//	W_deg(d_i) = 1 / 2^(d_i - 1)
//
// Approval requires ALL criteria:
//  1. Quorum Q >= 0.65 (checked per branch AND overall when BranchEligible counts are supplied)
//  2. S_total >= 15.0 (configurable threshold)
//  3. Evidence-backed veto ratio <= 0.30 of total cast votes
//  4. Guardrail: minimum cast voters (default 2) so archive docs alone cannot bypass human voting
//  5. Guardrail: target fact must NOT be legally locked (court decrees supersede crowd voting)
package consensus

import (
	"errors"
	"math"
)

// EvidenceKind enumerates accepted supporting document types from the spec.
type EvidenceKind string

const (
	EvidenceStateArchiveCertified EvidenceKind = "STATE_ARCHIVE_CERTIFIED" // +5.0
	EvidenceCivilIDOrDeathCert    EvidenceKind = "CIVIL_ID_OR_DEATH_CERT"  // +3.0
	EvidenceHandwrittenOrPhoto    EvidenceKind = "HANDWRITTEN_OR_PHOTO"    // +1.5
)

var (
	// ErrLegallyLocked is returned when attempting to vote on a court-locked parentage fact.
	ErrLegallyLocked = errors.New("parentage fact is legally locked and cannot be altered by consensus voting")
	// ErrInvalidVote is returned when Vote is not +1 or -1.
	ErrInvalidVote = errors.New("vote must be +1 (approve) or -1 (reject)")
	// ErrInvalidDegree is returned when DegreeDistance < 1.
	ErrInvalidDegree = errors.New("degree distance must be >= 1")
	// ErrInvalidReputation is returned when Reputation is outside [0.5, 2.0].
	ErrInvalidReputation = errors.New("reputation must be in [0.5, 2.0]")
)

// Ballot represents a single eligible participant's vote.
type Ballot struct {
	VoterID         string
	BranchID        string
	DegreeDistance  int     // d_i >= 1 (1=child, 2=grandchild, ...)
	Reputation      float64 // W_rep in [0.5, 2.0]
	Vote            int     // +1 or -1
	HasEvidenceVeto bool    // true if voter attached documentary evidence to a -1 veto
}

// Config holds consensus thresholds from the specification.
type Config struct {
	ThresholdScore   float64 // default 15.0
	MinQuorum        float64 // default 0.65
	MaxVetoRatio     float64 // default 0.30
	MinVoters        int     // default 2 (prevents zero-vote document-only approval)
	PerBranchQuorum  bool    // recommended true for two-branch merges
}

// DefaultConfig returns the specification defaults.
func DefaultConfig() Config {
	return Config{
		ThresholdScore:  15.0,
		MinQuorum:       0.65,
		MaxVetoRatio:    0.30,
		MinVoters:       2,
		PerBranchQuorum: true,
	}
}

// Input captures all ballots, evidence, and eligibility counts for a consensus case.
type Input struct {
	IsLegallyLocked  bool
	BranchAEligible  int
	BranchBEligible  int
	BranchAID        string
	BranchBID        string
	Ballots          []Ballot
	Evidence         []EvidenceKind
}

// Outcome represents the evaluated decision and audit metrics.
type Outcome struct {
	Approved        bool
	NextStatus      string // ACTIVE or DISPUTED or CONSENSUS_PENDING
	TotalScore      float64
	VoteScore       float64
	EvidenceScore   float64
	QuorumOverall   float64
	QuorumBranchA   float64
	QuorumBranchB   float64
	VetoRatio       float64
	VetoWithEvCount int
	FailureReasons  []string
}

// DegreeWeight returns W_deg(d) = 1 / 2^(d - 1).
func DegreeWeight(degree int) (float64, error) {
	if degree < 1 {
		return 0, ErrInvalidDegree
	}
	return 1.0 / math.Pow(2.0, float64(degree-1)), nil
}

// EvidenceWeight returns W_ev(e) per Section III.2.
func EvidenceWeight(kind EvidenceKind) float64 {
	switch kind {
	case EvidenceStateArchiveCertified:
		return 5.0
	case EvidenceCivilIDOrDeathCert:
		return 3.0
	case EvidenceHandwrittenOrPhoto:
		return 1.5
	default:
		return 0.0
	}
}

// Evaluate computes the weighted consensus outcome.
func Evaluate(in Input, cfg Config) (Outcome, error) {
	if in.IsLegallyLocked {
		return Outcome{}, ErrLegallyLocked
	}

	var voteScore float64
	var vetoWithEvCount int
	var branchAVotes, branchBVotes int

	for _, b := range in.Ballots {
		if b.Vote != 1 && b.Vote != -1 {
			return Outcome{}, ErrInvalidVote
		}
		if b.Reputation < 0.5 || b.Reputation > 2.0 {
			return Outcome{}, ErrInvalidReputation
		}
		wDeg, err := DegreeWeight(b.DegreeDistance)
		if err != nil {
			return Outcome{}, err
		}
		voteScore += wDeg * b.Reputation * float64(b.Vote)
		if b.Vote == -1 && b.HasEvidenceVeto {
			vetoWithEvCount++
		}
		if in.BranchAID != "" && b.BranchID == in.BranchAID {
			branchAVotes++
		}
		if in.BranchBID != "" && b.BranchID == in.BranchBID {
			branchBVotes++
		}
	}

	var evidenceScore float64
	for _, ev := range in.Evidence {
		evidenceScore += EvidenceWeight(ev)
	}

	totalVotes := len(in.Ballots)
	totalEligible := in.BranchAEligible + in.BranchBEligible

	var qOverall, qA, qB, vetoRatio float64
	if totalEligible > 0 {
		qOverall = float64(totalVotes) / float64(totalEligible)
	}
	if in.BranchAEligible > 0 {
		qA = float64(branchAVotes) / float64(in.BranchAEligible)
	}
	if in.BranchBEligible > 0 {
		qB = float64(branchBVotes) / float64(in.BranchBEligible)
	}
	if totalVotes > 0 {
		vetoRatio = float64(vetoWithEvCount) / float64(totalVotes)
	}

	out := Outcome{
		TotalScore:      voteScore + evidenceScore,
		VoteScore:       voteScore,
		EvidenceScore:   evidenceScore,
		QuorumOverall:   qOverall,
		QuorumBranchA:   qA,
		QuorumBranchB:   qB,
		VetoRatio:       vetoRatio,
		VetoWithEvCount: vetoWithEvCount,
	}

	if totalVotes < cfg.MinVoters {
		out.FailureReasons = append(out.FailureReasons, "insufficient voter count")
	}
	if qOverall < cfg.MinQuorum {
		out.FailureReasons = append(out.FailureReasons, "overall quorum below threshold")
	}
	if cfg.PerBranchQuorum && (in.BranchAEligible > 0 && qA < cfg.MinQuorum || in.BranchBEligible > 0 && qB < cfg.MinQuorum) {
		out.FailureReasons = append(out.FailureReasons, "per-branch quorum below threshold")
	}
	if out.TotalScore < cfg.ThresholdScore {
		out.FailureReasons = append(out.FailureReasons, "total score below threshold")
	}
	if vetoRatio > cfg.MaxVetoRatio {
		out.FailureReasons = append(out.FailureReasons, "evidence-backed veto ratio exceeds maximum")
	}

	switch {
	case vetoRatio > cfg.MaxVetoRatio:
		out.Approved = false
		out.NextStatus = "DISPUTED"
	case len(out.FailureReasons) == 0:
		out.Approved = true
		out.NextStatus = "ACTIVE"
	default:
		out.Approved = false
		out.NextStatus = "CONSENSUS_PENDING"
	}

	return out, nil
}
