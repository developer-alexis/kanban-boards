package application

import (
	"context"

	"kanban-dashboard/internal/domain/board"
)

type BoardDetails struct {
	Board   *board.Board
	Columns []board.Column
}

type GetBoard struct {
	Boards  board.Repository
	Columns board.ColumnRepository
}

func (useCase GetBoard) Execute(requestContext context.Context, boardID uint, requestingUserID uint) (*BoardDetails, error) {
	foundBoard, findingError := useCase.Boards.FindByMember(requestContext, boardID, requestingUserID)
	if findingError != nil {
		return nil, findingError
	}

	foundColumns, listingError := useCase.Columns.ListByBoard(requestContext, boardID)
	if listingError != nil {
		return nil, listingError
	}
	return &BoardDetails{Board: foundBoard, Columns: foundColumns}, nil
}
