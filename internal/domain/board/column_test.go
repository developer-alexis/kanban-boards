package board_test

import (
	"errors"
	"testing"

	"kanban-dashboard/internal/domain/board"
)

func TestColumn_CanAccept(t *testing.T) {
	limitThree := 3

	tests := []struct {
		name         string
		wipLimit     *int
		currentCards int
		wantErr      error
	}{
		{
			name:         "permite tarjeta cuando wip_limit es nil (sin limite)",
			wipLimit:     nil,
			currentCards: 10,
			wantErr:      nil,
		},
		{
			name:         "permite tarjeta cuando hay espacio disponible debajo del limite WIP",
			wipLimit:     &limitThree,
			currentCards: 2,
			wantErr:      nil,
		},
		{
			name:         "rechaza tarjeta con ErrorWipLimitReached cuando alcanza el limite WIP",
			wipLimit:     &limitThree,
			currentCards: 3,
			wantErr:      board.ErrorWipLimitReached,
		},
		{
			name:         "rechaza tarjeta con ErrorWipLimitReached cuando supera el limite WIP",
			wipLimit:     &limitThree,
			currentCards: 4,
			wantErr:      board.ErrorWipLimitReached,
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			col, err := board.NewColumn(1, "En progreso", 1, tc.wipLimit, nil)
			if err != nil {
				t.Fatalf("no se esperaba error al crear columna: %v", err)
			}

			gotErr := col.CanAccept(tc.currentCards)
			if !errors.Is(gotErr, tc.wantErr) {
				t.Fatalf("CanAccept(%d) error = %v; se esperaba %v", tc.currentCards, gotErr, tc.wantErr)
			}
		})
	}
}