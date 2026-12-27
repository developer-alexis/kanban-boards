package application

import (
	"context"

	"kanban-dashboard/internal/domain/board"
)

type DeleteCard struct {
	Boards  board.Repository
	Columns board.ColumnRepository
	Cards   board.CardRepository
}

func (useCase DeleteCard) Execute(requestContext context.Context, cardID uint, requestingUserID uint) error {
	existingCard, findingError := useCase.Cards.FindByID(requestContext, cardID)
	if findingError != nil {
		return findingError
	}

	currentColumn, columnError := useCase.Columns.FindByID(requestContext, existingCard.ColumnID)
	if columnError != nil {
		return columnError
	}
	if membershipError := requireBoardMember(requestContext, useCase.Boards, currentColumn.BoardID, requestingUserID, board.ErrorCardNotFound); membershipError != nil {
		return membershipError
	}

	return useCase.Cards.Delete(requestContext, cardID)
}
