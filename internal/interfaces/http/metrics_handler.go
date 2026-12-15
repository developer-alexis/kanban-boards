package httpapi

import (
	"net/http"

	"kanban-dashboard/internal/application"
)

type MetricsHandler struct {
	Get application.GetMetrics
}

type columnMetricResponse struct {
	ColumnID  uint   `json:"column_id"`
	Name      string `json:"name"`
	WipLimit  *uint  `json:"wip_limit"`
	CardCount int    `json:"card_count"`
	OverLimit bool   `json:"over_limit"`
}

type cycleTimeResponse struct {
	CompletedCards int     `json:"completed_cards"`
	AvgHours       float64 `json:"avg_hours"`
	MinHours       float64 `json:"min_hours"`
	MaxHours       float64 `json:"max_hours"`
}

type metricsResponse struct {
	BoardID    uint                   `json:"board_id"`
	TotalCards int                    `json:"total_cards"`
	Columns    []columnMetricResponse `json:"columns"`
	CycleTime  cycleTimeResponse      `json:"cycle_time"`
}

func (handler MetricsHandler) get(responseWriter http.ResponseWriter, request *http.Request) {
	boardID, isValid := readBoardID(responseWriter, request)
	if !isValid {
		return
	}

	metrics, metricsError := handler.Get.Execute(request.Context(), boardID, AuthenticatedUserID(request))
	if metricsError != nil {
		writeDomainError(responseWriter, metricsError)
		return
	}

	response := metricsResponse{
		BoardID:    metrics.BoardID,
		TotalCards: metrics.TotalCards,
		Columns:    make([]columnMetricResponse, 0, len(metrics.Columns)),
		CycleTime: cycleTimeResponse{
			CompletedCards: metrics.CycleTime.CompletedCards,
			AvgHours:       metrics.CycleTime.AvgHours,
			MinHours:       metrics.CycleTime.MinHours,
			MaxHours:       metrics.CycleTime.MaxHours,
		},
	}
	for _, columnMetric := range metrics.Columns {
		response.Columns = append(response.Columns, columnMetricResponse{
			ColumnID:  columnMetric.ColumnID,
			Name:      columnMetric.Name,
			WipLimit:  columnMetric.WipLimit,
			CardCount: columnMetric.CardCount,
			OverLimit: columnMetric.OverLimit,
		})
	}
	writeJSON(responseWriter, http.StatusOK, response)
}
