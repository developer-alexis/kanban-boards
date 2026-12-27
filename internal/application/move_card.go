package application

import (
	"context"

	"kanban-dashboard/internal/domain/board"
)

type MoveCardInput struct {
	TargetColumnID uint
	Position       *int
}

type MoveCard struct {
	Boards  board.Repository
	Columns board.ColumnRepository
	Cards   board.CardRepository
}

func (useCase MoveCard) Execute(requestContext context.Context, cardID uint, requestingUserID uint, input MoveCardInput) (*board.Card, error) {
	movingCard, findingError := useCase.Cards.FindByID(requestContext, cardID)
	if findingError != nil {
		return nil, findingError
	}

	sourceColumn, sourceError := useCase.Columns.FindByID(requestContext, movingCard.ColumnID)
	if sourceError != nil {
		return nil, sourceError
	}
	if membershipError := requireBoardMember(requestContext, useCase.Boards, sourceColumn.BoardID, requestingUserID, board.ErrorCardNotFound); membershipError != nil {
		return nil, membershipError
	}

	targetColumn, targetError := useCase.Columns.FindByID(requestContext, input.TargetColumnID)
	if targetError != nil {
		return nil, targetError
	}
	if targetColumn.BoardID != sourceColumn.BoardID {
		return nil, board.ErrorColumnNotFound
	}

	return useCase.Cards.Move(requestContext, movingCard, targetColumn, input.Position)
}
