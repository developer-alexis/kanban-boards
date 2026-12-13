package board

import (
	"context"
	"errors"
	"strings"
)

const maximumColumnPosition = 1000000

var (
	ErrorInvalidColumnName     = errors.New("column name is required (max 100 characters)")
	ErrorInvalidColumnPosition = errors.New("position is required and must be between 0 and 1000000")
	ErrorColumnNotFound        = errors.New("column not found")
)

// Column is an entity: a stage of a board's workflow.
type Column struct {
	ID       uint
	BoardID  uint
	Name     string
	Position uint
	Limit    WipLimit
	ColorHex Color // empty means "no color"
}

// NewColumn builds a column from raw input, or returns an error if it is invalid.
// wipLimit and rawColor are optional: nil means "no limit" and "no color".
func NewColumn(boardID uint, rawName string, position int, wipLimit *int, rawColor *string) (*Column, error) {
	trimmedName := strings.TrimSpace(rawName)
	if trimmedName == "" || len(trimmedName) > 100 {
		return nil, ErrorInvalidColumnName
	}
	if position < 0 || position > maximumColumnPosition {
		return nil, ErrorInvalidColumnPosition
	}

	limit := NoWipLimit()
	if wipLimit != nil {
		validatedLimit, limitError := NewWipLimit(*wipLimit)
		if limitError != nil {
			return nil, limitError
		}
		limit = validatedLimit
	}

	var color Color
	if rawColor != nil {
		validatedColor, colorError := NewColor(*rawColor)
		if colorError != nil {
			return nil, colorError
		}
		color = validatedColor
	}

	return &Column{
		BoardID:  boardID,
		Name:     trimmedName,
		Position: uint(position),
		Limit:    limit,
		ColorHex: color,
	}, nil
}

// CanAccept answers: can this column take one more card, given how many it holds now?
// The move-card use case will rely on this rule.
func (column Column) CanAccept(currentCards int) error {
	if column.Limit.IsReachedBy(currentCards) {
		return ErrorWipLimitReached
	}
	return nil
}

// ColumnRepository is a contract. MySQL implements it in infrastructure.
type ColumnRepository interface {
	// Create saves the column and sets its ID.
	Create(requestContext context.Context, newColumn *Column) error

	// FindByID returns the column, or ErrorColumnNotFound.
	FindByID(requestContext context.Context, columnID uint) (*Column, error)

	// ListByBoard returns the columns of a board ordered by position.
	ListByBoard(requestContext context.Context, boardID uint) ([]Column, error)

	// Update replaces name, position, limit and color of the column with changes.ID.
	Update(requestContext context.Context, changes *Column) error

	// Delete removes the column (the database also removes its cards).
	// Returns ErrorColumnNotFound if it doesn't exist.
	Delete(requestContext context.Context, columnID uint) error
}
