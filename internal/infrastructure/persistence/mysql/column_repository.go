package mysql

import (
	"context"
	"database/sql"
	"errors"

	"kanban-dashboard/internal/domain/board"
)

type ColumnRepository struct {
	Database *sql.DB
}

// rowScanner is satisfied by both *sql.Row and *sql.Rows.
type rowScanner interface {
	Scan(destinations ...any) error
}

const columnFields = "id, board_id, name, position, wip_limit, color_hex"

func scanColumn(scanner rowScanner) (*board.Column, error) {
	var scannedColumn board.Column
	var wipLimit sql.NullInt64
	var colorHex sql.NullString

	if scanError := scanner.Scan(
		&scannedColumn.ID,
		&scannedColumn.BoardID,
		&scannedColumn.Name,
		&scannedColumn.Position,
		&wipLimit,
		&colorHex,
	); scanError != nil {
		return nil, scanError
	}

	scannedColumn.Limit = board.NoWipLimit()
	if wipLimit.Valid {
		limit, limitError := board.NewWipLimit(int(wipLimit.Int64))
		if limitError != nil {
			return nil, limitError
		}
		scannedColumn.Limit = limit
	}
	scannedColumn.ColorHex = board.Color(colorHex.String)
	return &scannedColumn, nil
}

func toNullableLimit(limit board.WipLimit) sql.NullInt64 {
	maximum, isSet := limit.Maximum()
	return sql.NullInt64{Int64: int64(maximum), Valid: isSet}
}

func (repository ColumnRepository) Create(requestContext context.Context, newColumn *board.Column) error {
	insertResult, insertError := repository.Database.ExecContext(requestContext,
		"INSERT INTO columns (board_id, name, position, wip_limit, color_hex) VALUES (?, ?, ?, ?, ?)",
		newColumn.BoardID, newColumn.Name, newColumn.Position,
		toNullableLimit(newColumn.Limit), toNullableText(string(newColumn.ColorHex)))
	if insertError != nil {
		return insertError
	}

	lastInsertedID, idError := insertResult.LastInsertId()
	if idError != nil {
		return idError
	}
	newColumn.ID = uint(lastInsertedID)
	return nil
}

func (repository ColumnRepository) FindByID(requestContext context.Context, columnID uint) (*board.Column, error) {
	foundColumn, scanError := scanColumn(repository.Database.QueryRowContext(requestContext,
		"SELECT "+columnFields+" FROM columns WHERE id = ?", columnID))
	if errors.Is(scanError, sql.ErrNoRows) {
		return nil, board.ErrorColumnNotFound
	}
	return foundColumn, scanError
}

func (repository ColumnRepository) ListByBoard(requestContext context.Context, boardID uint) ([]board.Column, error) {
	rows, queryError := repository.Database.QueryContext(requestContext,
		"SELECT "+columnFields+" FROM columns WHERE board_id = ? ORDER BY position, id", boardID)
	if queryError != nil {
		return nil, queryError
	}
	defer rows.Close()

	foundColumns := []board.Column{} // empty slice, so JSON becomes [] and not null
	for rows.Next() {
		scannedColumn, scanError := scanColumn(rows)
		if scanError != nil {
			return nil, scanError
		}
		foundColumns = append(foundColumns, *scannedColumn)
	}
	return foundColumns, rows.Err()
}

func (repository ColumnRepository) Update(requestContext context.Context, changes *board.Column) error {
	// RowsAffected is not used: MySQL reports 0 when the new values equal the old ones.
	_, updateError := repository.Database.ExecContext(requestContext,
		"UPDATE columns SET name = ?, position = ?, wip_limit = ?, color_hex = ? WHERE id = ?",
		changes.Name, changes.Position, toNullableLimit(changes.Limit),
		toNullableText(string(changes.ColorHex)), changes.ID)
	return updateError
}

func (repository ColumnRepository) Delete(requestContext context.Context, columnID uint) error {
	deleteResult, deleteError := repository.Database.ExecContext(requestContext,
		"DELETE FROM columns WHERE id = ?", columnID)
	if deleteError != nil {
		return deleteError
	}

	deletedRows, rowsError := deleteResult.RowsAffected()
	if rowsError != nil {
		return rowsError
	}
	if deletedRows == 0 {
		return board.ErrorColumnNotFound
	}
	return nil
}
