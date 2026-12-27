package board

import (
	"context"
	"errors"
	"strings"
	"time"
)

var (
	ErrorInvalidCardTitle    = errors.New("card title is required (max 100 characters)")
	ErrorInvalidCardPriority = errors.New("priority must be alta, media or baja")
	ErrorCardNotFound        = errors.New("card not found")
)

const DefaultCardColor = "#FEFF9C"

type Card struct {
	ID          uint
	ColumnID    uint
	Title       string
	Description string
	Priority    string
	ColorHex    Color
	Position    uint
	CreatedAt   time.Time
}

func NewCard(columnID uint, rawTitle, rawDescription, rawPriority string, rawColor *string) (*Card, error) {
	trimmedTitle := strings.TrimSpace(rawTitle)
	if trimmedTitle == "" || len(trimmedTitle) > 100 {
		return nil, ErrorInvalidCardTitle
	}

	priority := strings.ToLower(strings.TrimSpace(rawPriority))
	switch priority {
	case "", "alta", "media", "baja":
	default:
		return nil, ErrorInvalidCardPriority
	}

	color, colorError := NewColor(DefaultCardColor)
	if colorError != nil {
		return nil, colorError
	}
	if rawColor != nil && strings.TrimSpace(*rawColor) != "" {
		validatedColor, validationError := NewColor(*rawColor)
		if validationError != nil {
			return nil, validationError
		}
		color = validatedColor
	}

	return &Card{
		ColumnID:    columnID,
		Title:       trimmedTitle,
		Description: strings.TrimSpace(rawDescription),
		Priority:    priority,
		ColorHex:    color,
	}, nil
}

type Movement struct {
	ID           uint
	CardID       uint
	FromColumnID *uint
	ToColumnID   uint
	MovedAt      time.Time
}

type CardRepository interface {
	Create(requestContext context.Context, newCard *Card) error
	FindByID(requestContext context.Context, cardID uint) (*Card, error)
	ListByBoard(requestContext context.Context, boardID uint) ([]Card, error)
	Update(requestContext context.Context, changes *Card) error
	Delete(requestContext context.Context, cardID uint) error
	Move(requestContext context.Context, movingCard *Card, targetColumn *Column, position *int) (*Card, error)
	ListMovementsByBoard(requestContext context.Context, boardID uint) ([]Movement, error)
}
