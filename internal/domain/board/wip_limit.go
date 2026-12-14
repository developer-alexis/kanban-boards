package board

import "errors"

const maximumWipLimitValue = 10000

var (
	ErrorInvalidWipLimit = errors.New("wip_limit must be between 1 and 10000, or null for no limit")
	ErrorWipLimitReached = errors.New("column reached its WIP limit")
)

// WipLimit mirrors the database: either no limit, or a positive number.
type WipLimit struct {
	maximum uint
	isSet   bool
}

func NoWipLimit() WipLimit {
	return WipLimit{}
}

func NewWipLimit(maximum int) (WipLimit, error) {
	if maximum < 1 || maximum > maximumWipLimitValue {
		return WipLimit{}, ErrorInvalidWipLimit
	}
	return WipLimit{maximum: uint(maximum), isSet: true}, nil
}

// Maximum returns the limit and whether one is set.
func (limit WipLimit) Maximum() (uint, bool) {
	return limit.maximum, limit.isSet
}

// IsReachedBy tells whether a column holding currentCards has no room left.
func (limit WipLimit) IsReachedBy(currentCards int) bool {
	return limit.isSet && currentCards >= int(limit.maximum)
}
