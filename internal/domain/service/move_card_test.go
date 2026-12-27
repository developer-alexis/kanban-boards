package service_test

import (
	"errors"
	"testing"

	"kanban-dashboard/internal/domain/board"
	"kanban-dashboard/internal/domain/service"
)

func TestMoveCard_WipRule(t *testing.T) {
	limitTwo := 2

	t.Run("mueve tarjeta correctamente cuando la columna destino tiene espacio disponible", func(t *testing.T) {
		card := &board.Card{
			ID:       10,
			ColumnID: 1,
			Title:    "Implementar pruebas WIP",
		}
		targetCol, err := board.NewColumn(1, "En progreso", 1, &limitTwo, nil)
		if err != nil {
			t.Fatalf("error creando columna destino: %v", err)
		}
		targetCol.ID = 2

		movement, moveErr := service.MoveCard(card, targetCol, 1)
		if moveErr != nil {
			t.Fatalf("se esperaba movimiento exitoso, pero fallo: %v", moveErr)
		}
		if card.ColumnID != 2 {
			t.Errorf("card.ColumnID = %d; se esperaba 2", card.ColumnID)
		}
		if movement.CardID != 10 || movement.FromColumnID == nil || *movement.FromColumnID != 1 || movement.ToColumnID != 2 {
			t.Errorf("registro de movimiento inesperado: %+v", movement)
		}
	})

	t.Run("bloquea movimiento con ErrorWipLimitReached cuando la columna destino esta llena", func(t *testing.T) {
		card := &board.Card{
			ID:       11,
			ColumnID: 1,
			Title:    "Tarjeta bloqueada por WIP",
		}
		targetCol, err := board.NewColumn(1, "En progreso", 1, &limitTwo, nil)
		if err != nil {
			t.Fatalf("error creando columna destino: %v", err)
		}
		targetCol.ID = 2

		_, moveErr := service.MoveCard(card, targetCol, 2)
		if !errors.Is(moveErr, board.ErrorWipLimitReached) {
			t.Fatalf("se esperaba error %v, pero se obtuvo %v", board.ErrorWipLimitReached, moveErr)
		}
		if card.ColumnID != 1 {
			t.Errorf("la tarjeta no debio cambiar de columna: ColumnID = %d; se esperaba 1", card.ColumnID)
		}
	})

	t.Run("permite mover cuando la columna destino no tiene limite WIP", func(t *testing.T) {
		card := &board.Card{
			ID:       12,
			ColumnID: 2,
			Title:    "Finalizar tarea",
		}
		doneCol, err := board.NewColumn(1, "Hecho", 2, nil, nil)
		if err != nil {
			t.Fatalf("error creando columna Hecho: %v", err)
		}
		doneCol.ID = 3

		_, moveErr := service.MoveCard(card, doneCol, 50)
		if moveErr != nil {
			t.Fatalf("no se esperaba error al mover a columna sin limite WIP: %v", moveErr)
		}
		if card.ColumnID != 3 {
			t.Errorf("card.ColumnID = %d; se esperaba 3", card.ColumnID)
		}
	})
}