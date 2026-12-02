package application

import (
	"context"

	"kanban-dashboard/internal/domain/board"
)

type GetBoard struct {
	Boards board.Repository
}

func (useCase GetBoard) Execute(requestContext context.Context, boardID uint, requestingUserID uint) (*board.Board, error) {
	return useCase.Boards.FindByMember(requestContext, boardID, requestingUserID)
}
