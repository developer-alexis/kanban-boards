package application

import (
	"context"

	"kanban-dashboard/internal/domain/board"
)

type CreateBoardInput struct {
	Name        string
	Description string
}

type CreateBoard struct {
	Boards board.Repository
}

func (useCase CreateBoard) Execute(requestContext context.Context, creatorUserID uint, input CreateBoardInput) (*board.Board, error) {
	newBoard, validationError := board.New(input.Name, input.Description)
	if validationError != nil {
		return nil, validationError
	}

	if savingError := useCase.Boards.CreateForMember(requestContext, newBoard, creatorUserID); savingError != nil {
		return nil, savingError
	}
	return newBoard, nil
}
