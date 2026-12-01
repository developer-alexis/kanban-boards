package application

import (
	"context"

	"kanban-dashboard/internal/domain/user"
)

// PasswordHasher is a technical need, declared here and implemented in infrastructure.
type PasswordHasher interface {
	Hash(plainTextPassword string) (string, error)
	Compare(hashedPassword, plainTextPassword string) bool
}

type RegisterInput struct {
	Name     string
	Email    string
	Password string
}

type RegisterUser struct {
	Users          user.Repository
	PasswordHasher PasswordHasher
}

func (useCase RegisterUser) Execute(requestContext context.Context, input RegisterInput) (*user.User, error) {
	newUser, userValidationError := user.New(input.Name, input.Email)
	if userValidationError != nil {
		return nil, userValidationError
	}

	if passwordValidationError := user.ValidatePassword(input.Password); passwordValidationError != nil {
		return nil, passwordValidationError
	}

	hashedPassword, hashingError := useCase.PasswordHasher.Hash(input.Password)
	if hashingError != nil {
		return nil, hashingError
	}
	newUser.PasswordHash = hashedPassword

	if savingError := useCase.Users.Create(requestContext, newUser); savingError != nil {
		return nil, savingError
	}
	return newUser, nil
}
