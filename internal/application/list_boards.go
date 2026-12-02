package application

import (
	"context"

	"kanban-dashboard/internal/domain/board"
)

type ListBoards struct {
	Boards board.Repository
}

func (useCase ListBoards) Execute(requestContext context.Context, memberUserID uint) ([]board.Board, error) {
	return useCase.Boards.ListByMember(requestContext, memberUserID)
}
