package mysql

import (
	"context"
	"database/sql"
	"errors"

	"kanban-dashboard/internal/domain/board"
)

type BoardRepository struct {
	Database *sql.DB
}

func toNullableText(text string) sql.NullString {
	if text == "" {
		return sql.NullString{}
	}
	return sql.NullString{String: text, Valid: true}
}

func (repository BoardRepository) CreateForMember(requestContext context.Context, newBoard *board.Board, memberUserID uint) error {
	transaction, beginError := repository.Database.BeginTx(requestContext, nil)
	if beginError != nil {
		return beginError
	}
	// If we return before Commit, everything is undone. After Commit this does nothing.
	defer transaction.Rollback()

	insertResult, insertError := transaction.ExecContext(requestContext,
		"INSERT INTO boards (name, description) VALUES (?, ?)",
		newBoard.Name, toNullableText(newBoard.Description))
	if insertError != nil {
		return insertError
	}

	lastInsertedID, idError := insertResult.LastInsertId()
	if idError != nil {
		return idError
	}
	newBoard.ID = uint(lastInsertedID)

	if _, membershipError := transaction.ExecContext(requestContext,
		"INSERT INTO boards_users (board_id, user_id) VALUES (?, ?)",
		newBoard.ID, memberUserID); membershipError != nil {
		return membershipError
	}

	// created_at was filled in by the database default, so read it back.
	readError := transaction.QueryRowContext(requestContext,
		"SELECT created_at FROM boards WHERE id = ?", newBoard.ID).Scan(&newBoard.CreatedAt)
	if readError != nil {
		return readError
	}

	return transaction.Commit()
}

func (repository BoardRepository) ListByMember(requestContext context.Context, memberUserID uint) ([]board.Board, error) {
	rows, queryError := repository.Database.QueryContext(requestContext,
		`SELECT boards.id, boards.name, boards.description, boards.created_at
		 FROM boards
		 JOIN boards_users ON boards_users.board_id = boards.id
		 WHERE boards_users.user_id = ?
		 ORDER BY boards.created_at DESC, boards.id DESC`,
		memberUserID)
	if queryError != nil {
		return nil, queryError
	}
	defer rows.Close()

	foundBoards := []board.Board{} // empty slice, so JSON becomes [] and not null
	for rows.Next() {
		var foundBoard board.Board
		var description sql.NullString
		if scanError := rows.Scan(&foundBoard.ID, &foundBoard.Name, &description, &foundBoard.CreatedAt); scanError != nil {
			return nil, scanError
		}
		foundBoard.Description = description.String
		foundBoards = append(foundBoards, foundBoard)
	}
	return foundBoards, rows.Err()
}

func (repository BoardRepository) FindByMember(requestContext context.Context, boardID uint, memberUserID uint) (*board.Board, error) {
	foundBoard := &board.Board{}
	var description sql.NullString

	queryError := repository.Database.QueryRowContext(requestContext,
		`SELECT boards.id, boards.name, boards.description, boards.created_at
		 FROM boards
		 JOIN boards_users ON boards_users.board_id = boards.id
		 WHERE boards.id = ? AND boards_users.user_id = ?`,
		boardID, memberUserID,
	).Scan(&foundBoard.ID, &foundBoard.Name, &description, &foundBoard.CreatedAt)

	if errors.Is(queryError, sql.ErrNoRows) {
		return nil, board.ErrorBoardNotFound
	}
	if queryError != nil {
		return nil, queryError
	}

	foundBoard.Description = description.String
	return foundBoard, nil
}

func (repository BoardRepository) UpdateByMember(requestContext context.Context, boardID uint, memberUserID uint, changes *board.Board) (*board.Board, error) {
	// RowsAffected is not used: MySQL reports 0 when the new values equal the old ones.
	_, updateError := repository.Database.ExecContext(requestContext,
		`UPDATE boards
		 SET name = ?, description = ?
		 WHERE id = ?
		   AND id IN (SELECT board_id FROM boards_users WHERE user_id = ?)`,
		changes.Name, toNullableText(changes.Description), boardID, memberUserID)
	if updateError != nil {
		return nil, updateError
	}

	// Re-reading with the membership check returns the updated board,
	// or ErrorBoardNotFound if the user is not a member.
	return repository.FindByMember(requestContext, boardID, memberUserID)
}

func (repository BoardRepository) DeleteByMember(requestContext context.Context, boardID uint, memberUserID uint) error {
	deleteResult, deleteError := repository.Database.ExecContext(requestContext,
		`DELETE FROM boards
		 WHERE id = ?
		   AND id IN (SELECT board_id FROM boards_users WHERE user_id = ?)`,
		boardID, memberUserID)
	if deleteError != nil {
		return deleteError
	}

	deletedRows, rowsError := deleteResult.RowsAffected()
	if rowsError != nil {
		return rowsError
	}
	if deletedRows == 0 {
		return board.ErrorBoardNotFound
	}
	return nil
}

func (repository BoardRepository) IsMember(requestContext context.Context, boardID uint, userID uint) (bool, error) {
	var isMember bool
	queryError := repository.Database.QueryRowContext(requestContext,
		"SELECT EXISTS(SELECT 1 FROM boards_users WHERE board_id = ? AND user_id = ?)",
		boardID, userID,
	).Scan(&isMember)
	return isMember, queryError
}
