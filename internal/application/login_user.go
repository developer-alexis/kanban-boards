package application

import (
	"context"
	"errors"

	"kanban-dashboard/internal/domain/user"
)

type LoginInput struct {
	Email    string
	Password string
}

type LoginResult struct {
	Token string
	User  *user.User
}

type LoginUser struct {
	Users          user.Repository
	PasswordHasher PasswordHasher
	TokenIssuer    TokenIssuer
}

func (useCase LoginUser) Execute(requestContext context.Context, input LoginInput) (*LoginResult, error) {
	email, emailError := user.NewEmail(input.Email)
	if emailError != nil {
		return nil, user.ErrorInvalidCredentials
	}

	foundUser, findingError := useCase.Users.FindByEmail(requestContext, email)
	if errors.Is(findingError, user.ErrorUserNotFound) {
		return nil, user.ErrorInvalidCredentials
	}
	if findingError != nil {
		return nil, findingError
	}

	if !useCase.PasswordHasher.Compare(foundUser.PasswordHash, input.Password) {
		return nil, user.ErrorInvalidCredentials
	}

	token, issuingError := useCase.TokenIssuer.Issue(foundUser.ID)
	if issuingError != nil {
		return nil, issuingError
	}
	return &LoginResult{Token: token, User: foundUser}, nil
}
