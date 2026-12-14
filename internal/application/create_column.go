package application

import (
	"context"

	"kanban-dashboard/internal/domain/board"
)

// ColumnInput is shared by the create and update use cases.
type ColumnInput struct {
	Name     string
	Position int
	WipLimit *int
	ColorHex *string
}

type CreateColumn struct {
	Boards  board.Repository
	Columns board.ColumnRepository
}

func (useCase CreateColumn) Execute(requestContext context.Context, boardID uint, requestingUserID uint, input ColumnInput) (*board.Column, error) {
	if membershipError := requireBoardMember(requestContext, useCase.Boards, boardID, requestingUserID, board.ErrorBoardNotFound); membershipError != nil {
		return nil, membershipError
	}

	newColumn, validationError := board.NewColumn(boardID, input.Name, input.Position, input.WipLimit, input.ColorHex)
	if validationError != nil {
		return nil, validationError
	}

	if savingError := useCase.Columns.Create(requestContext, newColumn); savingError != nil {
		return nil, savingError
	}
	return newColumn, nil
}
