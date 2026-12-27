package httpapi

import (
	"encoding/json"
	"net/http"
	"strconv"
	"time"

	"kanban-dashboard/internal/application"
	"kanban-dashboard/internal/domain/board"
)

type BoardHandler struct {
	Create application.CreateBoard
	List   application.ListBoards
	Get    application.GetBoard
	Update application.UpdateBoard
	Delete application.DeleteBoard
}

type boardResponse struct {
	ID          uint      `json:"id"`
	Name        string    `json:"name"`
	Description *string   `json:"description"`
	CreatedAt   time.Time `json:"created_at"`
}

// The board page needs columns (with cards), labels and members.
// Cards, labels and members are empty lists until those slices exist.
type columnWithCardsResponse struct {
	columnResponse
	Cards []cardResponse `json:"cards"`
}

type boardDetailResponse struct {
	boardResponse
	Columns []columnWithCardsResponse `json:"columns"`
	Labels  []any                     `json:"labels"`
	Members []any                     `json:"members"`
}

func toBoardResponse(foundBoard board.Board) boardResponse {
	response := boardResponse{
		ID:        foundBoard.ID,
		Name:      foundBoard.Name,
		CreatedAt: foundBoard.CreatedAt,
	}
	if foundBoard.Description != "" {
		response.Description = &foundBoard.Description // stays null in JSON when empty
	}
	return response
}

// readBoardID reads {boardId} from the URL. It writes the 400 response itself when invalid.
func readBoardID(responseWriter http.ResponseWriter, request *http.Request) (uint, bool) {
	boardID, parsingError := strconv.ParseUint(request.PathValue("boardId"), 10, 64)
	if parsingError != nil || boardID == 0 {
		writeError(responseWriter, http.StatusBadRequest, "invalid board id")
		return 0, false
	}
	return uint(boardID), true
}

func (handler BoardHandler) create(responseWriter http.ResponseWriter, request *http.Request) {
	var requestBody struct {
		Name        string `json:"name"`
		Description string `json:"description"`
	}
	if decodingError := json.NewDecoder(request.Body).Decode(&requestBody); decodingError != nil {
		writeError(responseWriter, http.StatusBadRequest, "invalid JSON")
		return
	}

	createdBoard, creationError := handler.Create.Execute(
		request.Context(),
		AuthenticatedUserID(request),
		application.CreateBoardInput{Name: requestBody.Name, Description: requestBody.Description},
	)
	if creationError != nil {
		writeDomainError(responseWriter, creationError)
		return
	}

	writeJSON(responseWriter, http.StatusCreated, toBoardResponse(*createdBoard)) // 201
}

func (handler BoardHandler) list(responseWriter http.ResponseWriter, request *http.Request) {
	foundBoards, listingError := handler.List.Execute(request.Context(), AuthenticatedUserID(request))
	if listingError != nil {
		writeDomainError(responseWriter, listingError)
		return
	}

	responses := make([]boardResponse, 0, len(foundBoards))
	for _, foundBoard := range foundBoards {
		responses = append(responses, toBoardResponse(foundBoard))
	}
	writeJSON(responseWriter, http.StatusOK, responses) // 200
}

func (handler BoardHandler) get(responseWriter http.ResponseWriter, request *http.Request) {
	boardID, isValid := readBoardID(responseWriter, request)
	if !isValid {
		return
	}

	details, findingError := handler.Get.Execute(request.Context(), boardID, AuthenticatedUserID(request))
	if findingError != nil {
		writeDomainError(responseWriter, findingError)
		return
	}

	response := boardDetailResponse{
		boardResponse: toBoardResponse(*details.Board),
		Columns:       make([]columnWithCardsResponse, 0, len(details.Columns)),
		Labels:        []any{},
		Members:       []any{},
	}
	for _, foundColumn := range details.Columns {
		columnCards := []cardResponse{}
		for _, foundCard := range details.Cards {
			if foundCard.ColumnID == foundColumn.ID {
				columnCards = append(columnCards, toCardResponse(foundCard))
			}
		}
		response.Columns = append(response.Columns, columnWithCardsResponse{
			columnResponse: toColumnResponse(foundColumn),
			Cards:          columnCards,
		})
	}
	writeJSON(responseWriter, http.StatusOK, response) // 200
}

func (handler BoardHandler) update(responseWriter http.ResponseWriter, request *http.Request) {
	boardID, isValid := readBoardID(responseWriter, request)
	if !isValid {
		return
	}

	var requestBody struct {
		Name        string `json:"name"`
		Description string `json:"description"`
	}
	if decodingError := json.NewDecoder(request.Body).Decode(&requestBody); decodingError != nil {
		writeError(responseWriter, http.StatusBadRequest, "invalid JSON")
		return
	}

	updatedBoard, updateError := handler.Update.Execute(
		request.Context(),
		boardID,
		AuthenticatedUserID(request),
		application.UpdateBoardInput{Name: requestBody.Name, Description: requestBody.Description},
	)
	if updateError != nil {
		writeDomainError(responseWriter, updateError)
		return
	}

	writeJSON(responseWriter, http.StatusOK, toBoardResponse(*updatedBoard)) // 200
}

func (handler BoardHandler) delete(responseWriter http.ResponseWriter, request *http.Request) {
	boardID, isValid := readBoardID(responseWriter, request)
	if !isValid {
		return
	}

	deletionError := handler.Delete.Execute(request.Context(), boardID, AuthenticatedUserID(request))
	if deletionError != nil {
		writeDomainError(responseWriter, deletionError)
		return
	}

	responseWriter.WriteHeader(http.StatusNoContent) // 204, no body
}
