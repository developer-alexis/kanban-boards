package application

import (
	"context"

	"kanban-dashboard/internal/domain/board"
)

type UpdateBoardInput struct {
	Name        string
	Description string
}

type UpdateBoard struct {
	Boards board.Repository
}

func (useCase UpdateBoard) Execute(requestContext context.Context, boardID uint, requestingUserID uint, input UpdateBoardInput) (*board.Board, error) {
	// Reuse the creation rules, so a board can't become invalid by editing it.
	validatedBoard, validationError := board.New(input.Name, input.Description)
	if validationError != nil {
		return nil, validationError
	}

	return useCase.Boards.UpdateByMember(requestContext, boardID, requestingUserID, validatedBoard)
}
