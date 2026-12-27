package application

import (
	"context"

	"kanban-dashboard/internal/domain/board"
)

type ColumnMetric struct {
	ColumnID  uint
	Name      string
	WipLimit  *uint
	CardCount int
	OverLimit bool
}

type CycleTimeMetric struct {
	CompletedCards int
	AvgHours       float64
	MinHours       float64
	MaxHours       float64
}

type BoardMetrics struct {
	BoardID    uint
	TotalCards int
	Columns    []ColumnMetric
	CycleTime  CycleTimeMetric
}

type GetMetrics struct {
	Boards  board.Repository
	Columns board.ColumnRepository
	Cards   board.CardRepository
}

func (useCase GetMetrics) Execute(requestContext context.Context, boardID uint, requestingUserID uint) (*BoardMetrics, error) {
	if _, findingError := useCase.Boards.FindByMember(requestContext, boardID, requestingUserID); findingError != nil {
		return nil, findingError
	}

	columns, columnsError := useCase.Columns.ListByBoard(requestContext, boardID)
	if columnsError != nil {
		return nil, columnsError
	}
	cards, cardsError := useCase.Cards.ListByBoard(requestContext, boardID)
	if cardsError != nil {
		return nil, cardsError
	}
	movements, movementsError := useCase.Cards.ListMovementsByBoard(requestContext, boardID)
	if movementsError != nil {
		return nil, movementsError
	}

	cardsPerColumn := make(map[uint]int)
	for _, card := range cards {
		cardsPerColumn[card.ColumnID]++
	}

	metrics := &BoardMetrics{
		BoardID:    boardID,
		TotalCards: len(cards),
		Columns:    make([]ColumnMetric, 0, len(columns)),
	}
	for _, column := range columns {
		count := cardsPerColumn[column.ID]
		columnMetric := ColumnMetric{
			ColumnID:  column.ID,
			Name:      column.Name,
			CardCount: count,
		}
		if maximum, isSet := column.Limit.Maximum(); isSet {
			limit := maximum
			columnMetric.WipLimit = &limit
			columnMetric.OverLimit = count > int(maximum)
		}
		metrics.Columns = append(metrics.Columns, columnMetric)
	}

	if len(columns) > 0 {
		metrics.CycleTime = calculateCycleTime(columns[len(columns)-1].ID, cards, movements)
	}
	return metrics, nil
}

func calculateCycleTime(doneColumnID uint, cards []board.Card, movements []board.Movement) CycleTimeMetric {
	firstEntry := make(map[uint]float64)
	doneEntry := make(map[uint]float64)
	for _, movement := range movements {
		seconds := float64(movement.MovedAt.Unix())
		if _, seen := firstEntry[movement.CardID]; !seen {
			firstEntry[movement.CardID] = seconds
		}
		if movement.ToColumnID == doneColumnID {
			doneEntry[movement.CardID] = seconds
		}
	}

	metric := CycleTimeMetric{}
	var sum float64
	for _, card := range cards {
		if card.ColumnID != doneColumnID {
			continue
		}
		startSeconds, hasStart := firstEntry[card.ID]
		if !hasStart {
			startSeconds = float64(card.CreatedAt.Unix())
		}
		endSeconds, hasEnd := doneEntry[card.ID]
		if !hasEnd {
			endSeconds = float64(card.CreatedAt.Unix())
		}
		hours := (endSeconds - startSeconds) / 3600
		if hours < 0 {
			hours = 0
		}
		if metric.CompletedCards == 0 || hours < metric.MinHours {
			metric.MinHours = hours
		}
		if hours > metric.MaxHours {
			metric.MaxHours = hours
		}
		sum += hours
		metric.CompletedCards++
	}
	if metric.CompletedCards > 0 {
		metric.AvgHours = sum / float64(metric.CompletedCards)
	}
	return metric
}
