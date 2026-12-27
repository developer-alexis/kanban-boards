package application

import (
	"context"

	"kanban-dashboard/internal/domain/board"
)

type UpdateCard struct {
	Boards  board.Repository
	Columns board.ColumnRepository
	Cards   board.CardRepository
}

func (useCase UpdateCard) Execute(requestContext context.Context, cardID uint, requestingUserID uint, input CardInput) (*board.Card, error) {
	existingCard, findingError := useCase.Cards.FindByID(requestContext, cardID)
	if findingError != nil {
		return nil, findingError
	}

	currentColumn, columnError := useCase.Columns.FindByID(requestContext, existingCard.ColumnID)
	if columnError != nil {
		return nil, columnError
	}
	if membershipError := requireBoardMember(requestContext, useCase.Boards, currentColumn.BoardID, requestingUserID, board.ErrorCardNotFound); membershipError != nil {
		return nil, membershipError
	}

	updatedCard, validationError := board.NewCard(existingCard.ColumnID, input.Title, input.Description, input.Priority, input.ColorHex)
	if validationError != nil {
		return nil, validationError
	}
	updatedCard.ID = existingCard.ID
	updatedCard.Position = existingCard.Position
	updatedCard.CreatedAt = existingCard.CreatedAt

	if savingError := useCase.Cards.Update(requestContext, updatedCard); savingError != nil {
		return nil, savingError
	}
	return updatedCard, nil
}
