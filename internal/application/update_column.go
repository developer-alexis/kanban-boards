package application

import (
	"context"

	"kanban-dashboard/internal/domain/board"
)

type UpdateColumn struct {
	Boards  board.Repository
	Columns board.ColumnRepository
}

func (useCase UpdateColumn) Execute(requestContext context.Context, columnID uint, requestingUserID uint, input ColumnInput) (*board.Column, error) {
	existingColumn, findingError := useCase.Columns.FindByID(requestContext, columnID)
	if findingError != nil {
		return nil, findingError
	}

	if membershipError := requireBoardMember(requestContext, useCase.Boards, existingColumn.BoardID, requestingUserID, board.ErrorColumnNotFound); membershipError != nil {
		return nil, membershipError
	}

	// The column stays in its board; only name, position, limit and color change.
	updatedColumn, validationError := board.NewColumn(existingColumn.BoardID, input.Name, input.Position, input.WipLimit, input.ColorHex)
	if validationError != nil {
		return nil, validationError
	}
	updatedColumn.ID = columnID

	if savingError := useCase.Columns.Update(requestContext, updatedColumn); savingError != nil {
		return nil, savingError
	}
	return updatedColumn, nil
}
