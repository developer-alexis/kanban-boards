package user

import (
	"context"
	"errors"
	"net/mail"
	"strings"
)

var (
	ErrorInvalidName            = errors.New("name is required (max 150 characters)")
	ErrorInvalidEmail           = errors.New("email is not valid")
	ErrorInvalidPassword        = errors.New("password must be between 8 and 72 bytes")
	ErrorEmailAlreadyRegistered = errors.New("email is already registered")
	ErrorInvalidCredentials     = errors.New("invalid credentials")
	ErrorUserNotFound           = errors.New("user not found")
)

// Email is a value object: it can only hold a trimmed, lowercase, valid email.
type Email string

func NewEmail(rawValue string) (Email, error) {
	normalizedValue := strings.ToLower(strings.TrimSpace(rawValue))
	if normalizedValue == "" || len(normalizedValue) > 150 {
		return "", ErrorInvalidEmail
	}

	parsedAddress, parsingError := mail.ParseAddress(normalizedValue)
	if parsingError != nil || parsedAddress.Address != normalizedValue {
		return "", ErrorInvalidEmail
	}
	return Email(normalizedValue), nil
}

// User is an entity: it has an identity (ID).
type User struct {
	ID           uint
	Name         string
	Email        Email
	PasswordHash string
}

// New builds a user from raw input, or returns an error if it is invalid.
func New(rawName, rawEmail string) (*User, error) {
	trimmedName := strings.TrimSpace(rawName)
	if trimmedName == "" || len(trimmedName) > 150 {
		return nil, ErrorInvalidName
	}

	validatedEmail, emailError := NewEmail(rawEmail)
	if emailError != nil {
		return nil, emailError
	}
	return &User{Name: trimmedName, Email: validatedEmail}, nil
}

// bcrypt ignores everything after 72 bytes, so longer passwords are rejected.
func ValidatePassword(plainTextPassword string) error {
	if len(plainTextPassword) < 8 || len(plainTextPassword) > 72 {
		return ErrorInvalidPassword
	}
	return nil
}

// Repository is a contract: "whoever stores users must offer these methods".
type Repository interface {
	// Create saves the user and sets its ID.
	// Returns ErrorEmailAlreadyRegistered when the email already exists.
	Create(requestContext context.Context, newUser *User) error

	// FindByEmail returns the user with that email, or ErrorUserNotFound.
	FindByEmail(requestContext context.Context, email Email) (*User, error)

	// FindByID returns the user with that ID, or ErrorUserNotFound.
	FindByID(requestContext context.Context, userID uint) (*User, error)
}
