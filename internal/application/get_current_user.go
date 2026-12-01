package application

import (
	"context"

	"kanban-dashboard/internal/domain/user"
)

type GetCurrentUser struct {
	Users user.Repository
}

func (useCase GetCurrentUser) Execute(requestContext context.Context, userID uint) (*user.User, error) {
	return useCase.Users.FindByID(requestContext, userID)
}
