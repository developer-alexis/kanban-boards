package application

import (
	"context"

	"kanban-dashboard/internal/domain/board"
)

// requireBoardMember returns notFoundError when the user is not a member of the board.
// Using "not found" instead of "forbidden" avoids revealing which boards exist.
func requireBoardMember(
	requestContext context.Context,
	boards board.Repository,
	boardID uint,
	userID uint,
	notFoundError error,
) error {
	isMember, membershipError := boards.IsMember(requestContext, boardID, userID)
	if membershipError != nil {
		return membershipError
	}
	if !isMember {
		return notFoundError
	}
	return nil
}
