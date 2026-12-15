package service

import "kanban-dashboard/internal/domain/board"

func MoveCard(movingCard *board.Card, targetColumn *board.Column, targetOccupancy int) (board.Movement, error) {
	if movingCard.ColumnID == targetColumn.ID {
		return board.Movement{}, nil
	}

	if acceptError := targetColumn.CanAccept(targetOccupancy); acceptError != nil {
		return board.Movement{}, acceptError
	}

	previousColumnID := movingCard.ColumnID
	movingCard.ColumnID = targetColumn.ID
	return board.Movement{
		CardID:       movingCard.ID,
		FromColumnID: &previousColumnID,
		ToColumnID:   targetColumn.ID,
	}, nil
}
