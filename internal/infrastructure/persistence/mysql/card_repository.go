package mysql

import (
	"context"
	"database/sql"
	"errors"

	"kanban-dashboard/internal/domain/board"
	"kanban-dashboard/internal/domain/service"
)

type CardRepository struct {
	Database *sql.DB
}

const cardFields = "id, column_id, title, description, priority, color_hex, position, created_at"

const cardFieldsQualified = "cards.id, cards.column_id, cards.title, cards.description, cards.priority, cards.color_hex, cards.position, cards.created_at"

func scanCard(scanner rowScanner) (*board.Card, error) {
	var scannedCard board.Card
	var description sql.NullString
	var priority sql.NullString
	var colorHex string

	if scanError := scanner.Scan(
		&scannedCard.ID,
		&scannedCard.ColumnID,
		&scannedCard.Title,
		&description,
		&priority,
		&colorHex,
		&scannedCard.Position,
		&scannedCard.CreatedAt,
	); scanError != nil {
		return nil, scanError
	}

	scannedCard.Description = description.String
	scannedCard.Priority = priority.String
	scannedCard.ColorHex = board.Color(colorHex)
	return &scannedCard, nil
}

func lockColumn(requestContext context.Context, transaction *sql.Tx, columnID uint) (*board.Column, error) {
	lockedColumn, scanError := scanColumn(transaction.QueryRowContext(requestContext,
		"SELECT "+columnFields+" FROM columns WHERE id = ? FOR UPDATE", columnID))
	if errors.Is(scanError, sql.ErrNoRows) {
		return nil, board.ErrorColumnNotFound
	}
	return lockedColumn, scanError
}

func countCards(requestContext context.Context, transaction *sql.Tx, columnID uint, excludingCardID uint) (int, error) {
	var total int
	scanError := transaction.QueryRowContext(requestContext,
		"SELECT COUNT(*) FROM cards WHERE column_id = ? AND id <> ?", columnID, excludingCardID).Scan(&total)
	return total, scanError
}

func (repository CardRepository) Create(requestContext context.Context, newCard *board.Card) error {
	transaction, beginError := repository.Database.BeginTx(requestContext, nil)
	if beginError != nil {
		return beginError
	}
	defer transaction.Rollback()

	targetColumn, lockError := lockColumn(requestContext, transaction, newCard.ColumnID)
	if lockError != nil {
		return lockError
	}

	occupancy, countError := countCards(requestContext, transaction, newCard.ColumnID, 0)
	if countError != nil {
		return countError
	}
	if acceptError := targetColumn.CanAccept(occupancy); acceptError != nil {
		return acceptError
	}
	newCard.Position = uint(occupancy)

	insertResult, insertError := transaction.ExecContext(requestContext,
		"INSERT INTO cards (column_id, title, description, priority, color_hex, position) VALUES (?, ?, ?, ?, ?, ?)",
		newCard.ColumnID, newCard.Title, toNullableText(newCard.Description),
		toNullableText(newCard.Priority), string(newCard.ColorHex), newCard.Position)
	if insertError != nil {
		return insertError
	}

	lastInsertedID, idError := insertResult.LastInsertId()
	if idError != nil {
		return idError
	}
	newCard.ID = uint(lastInsertedID)

	readError := transaction.QueryRowContext(requestContext,
		"SELECT created_at FROM cards WHERE id = ?", newCard.ID).Scan(&newCard.CreatedAt)
	if readError != nil {
		return readError
	}

	return transaction.Commit()
}

func (repository CardRepository) FindByID(requestContext context.Context, cardID uint) (*board.Card, error) {
	foundCard, scanError := scanCard(repository.Database.QueryRowContext(requestContext,
		"SELECT "+cardFields+" FROM cards WHERE id = ?", cardID))
	if errors.Is(scanError, sql.ErrNoRows) {
		return nil, board.ErrorCardNotFound
	}
	return foundCard, scanError
}

func (repository CardRepository) ListByBoard(requestContext context.Context, boardID uint) ([]board.Card, error) {
	rows, queryError := repository.Database.QueryContext(requestContext,
		`SELECT `+cardFieldsQualified+`
		 FROM cards
		 JOIN columns ON columns.id = cards.column_id
		 WHERE columns.board_id = ?
		 ORDER BY cards.column_id, cards.position, cards.id`, boardID)
	if queryError != nil {
		return nil, queryError
	}
	defer rows.Close()

	foundCards := []board.Card{}
	for rows.Next() {
		scannedCard, scanError := scanCard(rows)
		if scanError != nil {
			return nil, scanError
		}
		foundCards = append(foundCards, *scannedCard)
	}
	return foundCards, rows.Err()
}

func (repository CardRepository) Update(requestContext context.Context, changes *board.Card) error {
	_, updateError := repository.Database.ExecContext(requestContext,
		"UPDATE cards SET title = ?, description = ?, priority = ?, color_hex = ? WHERE id = ?",
		changes.Title, toNullableText(changes.Description),
		toNullableText(changes.Priority), string(changes.ColorHex), changes.ID)
	return updateError
}

func (repository CardRepository) Delete(requestContext context.Context, cardID uint) error {
	deleteResult, deleteError := repository.Database.ExecContext(requestContext,
		"DELETE FROM cards WHERE id = ?", cardID)
	if deleteError != nil {
		return deleteError
	}

	deletedRows, rowsError := deleteResult.RowsAffected()
	if rowsError != nil {
		return rowsError
	}
	if deletedRows == 0 {
		return board.ErrorCardNotFound
	}
	return nil
}

func (repository CardRepository) Move(requestContext context.Context, movingCard *board.Card, targetColumn *board.Column, position *int) (*board.Card, error) {
	transaction, beginError := repository.Database.BeginTx(requestContext, nil)
	if beginError != nil {
		return nil, beginError
	}
	defer transaction.Rollback()

	if _, lockError := lockColumn(requestContext, transaction, targetColumn.ID); lockError != nil {
		return nil, lockError
	}

	sourceColumnID := movingCard.ColumnID

	if sourceColumnID == targetColumn.ID {
		return repository.FindByID(requestContext, movingCard.ID)
	}

	occupancy, countError := countCards(requestContext, transaction, targetColumn.ID, movingCard.ID)
	if countError != nil {
		return nil, countError
	}

	movement, moveError := service.MoveCard(movingCard, targetColumn, occupancy)
	if moveError != nil {
		return nil, moveError
	}

	targetPosition := uint(occupancy)
	if position != nil {
		targetPosition = clampPosition(*position, occupancy)
	}

	if _, updateError := transaction.ExecContext(requestContext,
		"UPDATE cards SET column_id = ?, position = ? WHERE id = ?",
		targetColumn.ID, targetPosition, movingCard.ID); updateError != nil {
		return nil, updateError
	}

	if _, movementError := transaction.ExecContext(requestContext,
		"INSERT INTO card_movements (card_id, from_column_id, to_column_id) VALUES (?, ?, ?)",
		movement.CardID, sourceColumnID, movement.ToColumnID); movementError != nil {
		return nil, movementError
	}

	if commitError := transaction.Commit(); commitError != nil {
		return nil, commitError
	}
	return repository.FindByID(requestContext, movingCard.ID)
}

func (repository CardRepository) ListMovementsByBoard(requestContext context.Context, boardID uint) ([]board.Movement, error) {
	rows, queryError := repository.Database.QueryContext(requestContext,
		`SELECT card_movements.id, card_movements.card_id, card_movements.from_column_id,
		        card_movements.to_column_id, card_movements.moved_at
		 FROM card_movements
		 JOIN cards ON cards.id = card_movements.card_id
		 JOIN columns ON columns.id = cards.column_id
		 WHERE columns.board_id = ?
		 ORDER BY card_movements.moved_at, card_movements.id`, boardID)
	if queryError != nil {
		return nil, queryError
	}
	defer rows.Close()

	foundMovements := []board.Movement{}
	for rows.Next() {
		var movement board.Movement
		var fromColumnID sql.NullInt64
		if scanError := rows.Scan(&movement.ID, &movement.CardID, &fromColumnID,
			&movement.ToColumnID, &movement.MovedAt); scanError != nil {
			return nil, scanError
		}
		if fromColumnID.Valid {
			from := uint(fromColumnID.Int64)
			movement.FromColumnID = &from
		}
		foundMovements = append(foundMovements, movement)
	}
	return foundMovements, rows.Err()
}

func clampPosition(requested, maximum int) uint {
	if requested < 0 {
		return 0
	}
	if requested > maximum {
		return uint(maximum)
	}
	return uint(requested)
}
