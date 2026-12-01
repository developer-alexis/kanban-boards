package mysql

import (
	"context"
	"database/sql"
	"errors"

	mysqlDriver "github.com/go-sql-driver/mysql"

	"kanban-dashboard/internal/domain/user"
)

const duplicateEntryErrorNumber = 1062

type UserRepository struct {
	Database *sql.DB
}

func (repository UserRepository) Create(requestContext context.Context, newUser *user.User) error {
	insertResult, insertError := repository.Database.ExecContext(requestContext,
		"INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)",
		newUser.Name, string(newUser.Email), newUser.PasswordHash)
	if insertError != nil {
		var mysqlError *mysqlDriver.MySQLError
		if errors.As(insertError, &mysqlError) && mysqlError.Number == duplicateEntryErrorNumber {
			return user.ErrorEmailAlreadyRegistered
		}
		return insertError
	}

	lastInsertedID, idError := insertResult.LastInsertId()
	if idError != nil {
		return idError
	}
	newUser.ID = uint(lastInsertedID)
	return nil
}

func (repository UserRepository) FindByEmail(requestContext context.Context, email user.Email) (*user.User, error) {
	foundUser := &user.User{}
	var emailText string

	queryError := repository.Database.QueryRowContext(requestContext,
		"SELECT id, name, email, password_hash FROM users WHERE email = ?",
		string(email),
	).Scan(&foundUser.ID, &foundUser.Name, &emailText, &foundUser.PasswordHash)

	if errors.Is(queryError, sql.ErrNoRows) {
		return nil, user.ErrorUserNotFound
	}
	if queryError != nil {
		return nil, queryError
	}

	foundUser.Email = user.Email(emailText)
	return foundUser, nil
}

func (repository UserRepository) FindByID(requestContext context.Context, userID uint) (*user.User, error) {
	foundUser := &user.User{}
	var emailText string

	queryError := repository.Database.QueryRowContext(requestContext,
		"SELECT id, name, email, password_hash FROM users WHERE id = ?",
		userID,
	).Scan(&foundUser.ID, &foundUser.Name, &emailText, &foundUser.PasswordHash)

	if errors.Is(queryError, sql.ErrNoRows) {
		return nil, user.ErrorUserNotFound
	}
	if queryError != nil {
		return nil, queryError
	}

	foundUser.Email = user.Email(emailText)
	return foundUser, nil
}
