package lineage

import "testing"

func TestValidate_HistoricalRoot1200(t *testing.T) {
	// 2026 - 1200 = 826 years => floor(826/35)=23, ceil(826/22)=38
	res, err := Validate(2026, 1200, 30)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if res.MinGenerations != 23 || res.MaxGenerations != 38 {
		t.Fatalf("expected [23, 38], got [%d, %d]", res.MinGenerations, res.MaxGenerations)
	}
	if !res.Valid {
		t.Fatalf("expected k=30 to be valid, got reason: %s", res.Reason)
	}
}

func TestValidate_TooFewGenerationsRejected(t *testing.T) {
	res, err := Validate(2026, 1200, 12)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if res.Valid {
		t.Fatalf("expected k=12 to be rejected")
	}
}

func TestValidate_TooManyGenerationsRejected(t *testing.T) {
	res, err := Validate(2026, 1200, 45)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if res.Valid {
		t.Fatalf("expected k=45 to be rejected")
	}
}

func TestValidate_InvalidInputs(t *testing.T) {
	if _, err := Validate(1200, 1200, 1); err != ErrInvalidYearSpan {
		t.Fatalf("expected ErrInvalidYearSpan, got %v", err)
	}
	if _, err := Validate(2026, 1900, 0); err != ErrNegativeGenerations {
		t.Fatalf("expected ErrNegativeGenerations, got %v", err)
	}
}
