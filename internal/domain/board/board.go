package board

import (
	"context"
	"errors"
	"strings"
	"time"
)

var (
	ErrorInvalidBoardName = errors.New("board name is required (max 120 characters)")
	ErrorBoardNotFound    = errors.New("board not found")
)

// Board is an entity: it has an identity (ID).
type Board struct {
	ID          uint
	Name        string
	Description string
	CreatedAt   time.Time
}

// New builds a board from raw input, or returns an error if it is invalid.
func New(rawName, rawDescription string) (*Board, error) {
	trimmedName := strings.TrimSpace(rawName)
	if trimmedName == "" || len(trimmedName) > 120 {
		return nil, ErrorInvalidBoardName
	}
	return &Board{
		Name:        trimmedName,
		Description: strings.TrimSpace(rawDescription),
	}, nil
}

// Repository is a contract. MySQL implements it in infrastructure.
type Repository interface {
	// CreateForMember saves the board and adds the user as a member.
	// Both happen together or not at all. It sets the board's ID and CreatedAt.
	CreateForMember(requestContext context.Context, newBoard *Board, memberUserID uint) error

	// ListByMember returns the boards the user belongs to, newest first.
	ListByMember(requestContext context.Context, memberUserID uint) ([]Board, error)

	// FindByMember returns the board if the user is a member of it.
	// Returns ErrorBoardNotFound if the board doesn't exist or the user is not a member.
	FindByMember(requestContext context.Context, boardID uint, memberUserID uint) (*Board, error)

	// UpdateByMember replaces the name and description of the board if the user is a member.
	// Returns the updated board, or ErrorBoardNotFound if it doesn't exist or the user is not a member.
	UpdateByMember(requestContext context.Context, boardID uint, memberUserID uint, changes *Board) (*Board, error)

	// DeleteByMember deletes the board if the user is a member of it.
	// Returns ErrorBoardNotFound if the board doesn't exist or the user is not a member.
	DeleteByMember(requestContext context.Context, boardID uint, memberUserID uint) error

	// IsMember tells whether the user belongs to the board.
	IsMember(requestContext context.Context, boardID uint, userID uint) (bool, error)
}
