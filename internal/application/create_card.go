package application

import (
	"context"

	"kanban-dashboard/internal/domain/board"
)

type CardInput struct {
	Title       string
	Description string
	Priority    string
	ColorHex    *string
}

type CreateCard struct {
	Boards  board.Repository
	Columns board.ColumnRepository
	Cards   board.CardRepository
}

func (useCase CreateCard) Execute(requestContext context.Context, columnID uint, requestingUserID uint, input CardInput) (*board.Card, error) {
	targetColumn, findingError := useCase.Columns.FindByID(requestContext, columnID)
	if findingError != nil {
		return nil, findingError
	}
	if membershipError := requireBoardMember(requestContext, useCase.Boards, targetColumn.BoardID, requestingUserID, board.ErrorColumnNotFound); membershipError != nil {
		return nil, membershipError
	}

	newCard, validationError := board.NewCard(columnID, input.Title, input.Description, input.Priority, input.ColorHex)
	if validationError != nil {
		return nil, validationError
	}

	if savingError := useCase.Cards.Create(requestContext, newCard); savingError != nil {
		return nil, savingError
	}
	return newCard, nil
}
