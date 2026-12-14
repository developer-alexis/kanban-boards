package application

import (
	"context"

	"kanban-dashboard/internal/domain/board"
)

type DeleteColumn struct {
	Boards  board.Repository
	Columns board.ColumnRepository
}

func (useCase DeleteColumn) Execute(requestContext context.Context, columnID uint, requestingUserID uint) error {
	existingColumn, findingError := useCase.Columns.FindByID(requestContext, columnID)
	if findingError != nil {
		return findingError
	}

	if membershipError := requireBoardMember(requestContext, useCase.Boards, existingColumn.BoardID, requestingUserID, board.ErrorColumnNotFound); membershipError != nil {
		return membershipError
	}

	return useCase.Columns.Delete(requestContext, columnID)
}
