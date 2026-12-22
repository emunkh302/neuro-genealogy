// Package lineage implements Section III.1 (Proof of Lineage) of Project Neuro-Genealogy.
//
// Given a requester A at year T_current and a historical root R at year T_historical:
//
//	ΔT = T_current - T_historical
//	k_min = floor(ΔT / 35)
//	k_max = ceil(ΔT / 22)
//
// A proposed lineage chain of k generations is biologically plausible iff k_min <= k <= k_max.
package lineage

import (
	"errors"
	"math"
)

const (
	// MaxYearsPerGen is the upper denominator (slowest plausible average generation gap).
	MaxYearsPerGen = 35.0
	// MinYearsPerGen is the lower denominator (fastest plausible average generation gap).
	MinYearsPerGen = 22.0
)

var (
	// ErrInvalidYearSpan is returned when currentYear <= historicalYear.
	ErrInvalidYearSpan = errors.New("current year must be greater than historical year")
	// ErrNegativeGenerations is returned when generationCount < 1.
	ErrNegativeGenerations = errors.New("generation count must be at least 1")
)

// ValidationResult summarizes the Proof of Lineage temporal check.
type ValidationResult struct {
	DeltaYears      int
	MinGenerations  int
	MaxGenerations  int
	GenerationCount int
	Valid           bool
	Reason          string
}

// Validate checks whether a claimed lineage chain of generationCount hops between
// historicalYear and currentYear satisfies the biological generation-span constraint.
func Validate(currentYear, historicalYear, generationCount int) (ValidationResult, error) {
	if currentYear <= historicalYear {
		return ValidationResult{}, ErrInvalidYearSpan
	}
	if generationCount < 1 {
		return ValidationResult{}, ErrNegativeGenerations
	}

	deltaT := currentYear - historicalYear
	kMin := int(math.Floor(float64(deltaT) / MaxYearsPerGen))
	kMax := int(math.Ceil(float64(deltaT) / MinYearsPerGen))

	res := ValidationResult{
		DeltaYears:      deltaT,
		MinGenerations:  kMin,
		MaxGenerations:  kMax,
		GenerationCount: generationCount,
	}

	switch {
	case generationCount < kMin:
		res.Valid = false
		res.Reason = "too few generations for elapsed historical timespan"
	case generationCount > kMax:
		res.Valid = false
		res.Reason = "too many generations for elapsed historical timespan"
	default:
		res.Valid = true
		res.Reason = "within biological generation bounds [k_min, k_max]"
	}

	return res, nil
}
