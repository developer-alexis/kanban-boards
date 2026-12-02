package application

import (
	"context"

	"kanban-dashboard/internal/domain/board"
)

type DeleteBoard struct {
	Boards board.Repository
}

func (useCase DeleteBoard) Execute(requestContext context.Context, boardID uint, requestingUserID uint) error {
	return useCase.Boards.DeleteByMember(requestContext, boardID, requestingUserID)
}
