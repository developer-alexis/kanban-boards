package application

import (
	"context"

	"kanban-dashboard/internal/domain/board"
)

type BoardDetails struct {
	Board   *board.Board
	Columns []board.Column
	Cards   []board.Card
}

type GetBoard struct {
	Boards  board.Repository
	Columns board.ColumnRepository
	Cards   board.CardRepository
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

	foundCards, cardsError := useCase.Cards.ListByBoard(requestContext, boardID)
	if cardsError != nil {
		return nil, cardsError
	}
	return &BoardDetails{Board: foundBoard, Columns: foundColumns, Cards: foundCards}, nil
}
