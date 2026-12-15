package httpapi

import (
	"encoding/json"
	"net/http"
	"strconv"
	"time"

	"kanban-dashboard/internal/application"
	"kanban-dashboard/internal/domain/board"
)

type CardHandler struct {
	Create application.CreateCard
	Update application.UpdateCard
	Delete application.DeleteCard
	Move   application.MoveCard
}

type cardResponse struct {
	ID          uint      `json:"id"`
	ColumnID    uint      `json:"column_id"`
	Title       string    `json:"title"`
	Description *string   `json:"description"`
	Priority    *string   `json:"priority"`
	ColorHex    string    `json:"color_hex"`
	Position    uint      `json:"position"`
	CreatedAt   time.Time `json:"created_at"`
}

func toCardResponse(foundCard board.Card) cardResponse {
	response := cardResponse{
		ID:        foundCard.ID,
		ColumnID:  foundCard.ColumnID,
		Title:     foundCard.Title,
		ColorHex:  string(foundCard.ColorHex),
		Position:  foundCard.Position,
		CreatedAt: foundCard.CreatedAt,
	}
	if foundCard.Description != "" {
		description := foundCard.Description
		response.Description = &description
	}
	if foundCard.Priority != "" {
		priority := foundCard.Priority
		response.Priority = &priority
	}
	return response
}

func readCardID(responseWriter http.ResponseWriter, request *http.Request) (uint, bool) {
	cardID, parsingError := strconv.ParseUint(request.PathValue("cardId"), 10, 64)
	if parsingError != nil || cardID == 0 {
		writeError(responseWriter, http.StatusBadRequest, "invalid card id")
		return 0, false
	}
	return uint(cardID), true
}

func readCardInput(responseWriter http.ResponseWriter, request *http.Request) (application.CardInput, bool) {
	var requestBody struct {
		Title       string  `json:"title"`
		Description string  `json:"description"`
		Priority    string  `json:"priority"`
		ColorHex    *string `json:"color_hex"`
	}
	if decodingError := json.NewDecoder(request.Body).Decode(&requestBody); decodingError != nil {
		writeError(responseWriter, http.StatusBadRequest, "invalid JSON")
		return application.CardInput{}, false
	}
	return application.CardInput{
		Title:       requestBody.Title,
		Description: requestBody.Description,
		Priority:    requestBody.Priority,
		ColorHex:    requestBody.ColorHex,
	}, true
}

func (handler CardHandler) create(responseWriter http.ResponseWriter, request *http.Request) {
	columnID, isValid := readColumnID(responseWriter, request)
	if !isValid {
		return
	}
	input, isValid := readCardInput(responseWriter, request)
	if !isValid {
		return
	}

	createdCard, creationError := handler.Create.Execute(request.Context(), columnID, AuthenticatedUserID(request), input)
	if creationError != nil {
		writeDomainError(responseWriter, creationError)
		return
	}

	writeJSON(responseWriter, http.StatusCreated, toCardResponse(*createdCard))
}

func (handler CardHandler) update(responseWriter http.ResponseWriter, request *http.Request) {
	cardID, isValid := readCardID(responseWriter, request)
	if !isValid {
		return
	}
	input, isValid := readCardInput(responseWriter, request)
	if !isValid {
		return
	}

	updatedCard, updateError := handler.Update.Execute(request.Context(), cardID, AuthenticatedUserID(request), input)
	if updateError != nil {
		writeDomainError(responseWriter, updateError)
		return
	}

	writeJSON(responseWriter, http.StatusOK, toCardResponse(*updatedCard))
}

func (handler CardHandler) delete(responseWriter http.ResponseWriter, request *http.Request) {
	cardID, isValid := readCardID(responseWriter, request)
	if !isValid {
		return
	}

	deletionError := handler.Delete.Execute(request.Context(), cardID, AuthenticatedUserID(request))
	if deletionError != nil {
		writeDomainError(responseWriter, deletionError)
		return
	}

	responseWriter.WriteHeader(http.StatusNoContent)
}

func (handler CardHandler) move(responseWriter http.ResponseWriter, request *http.Request) {
	cardID, isValid := readCardID(responseWriter, request)
	if !isValid {
		return
	}

	var requestBody struct {
		ColumnID uint `json:"column_id"`
		Position *int `json:"position"`
	}
	if decodingError := json.NewDecoder(request.Body).Decode(&requestBody); decodingError != nil {
		writeError(responseWriter, http.StatusBadRequest, "invalid JSON")
		return
	}
	if requestBody.ColumnID == 0 {
		writeError(responseWriter, http.StatusBadRequest, "column_id is required")
		return
	}

	movedCard, moveError := handler.Move.Execute(request.Context(), cardID, AuthenticatedUserID(request), application.MoveCardInput{
		TargetColumnID: requestBody.ColumnID,
		Position:       requestBody.Position,
	})
	if moveError != nil {
		writeDomainError(responseWriter, moveError)
		return
	}

	writeJSON(responseWriter, http.StatusOK, toCardResponse(*movedCard))
}
