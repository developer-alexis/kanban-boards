package httpapi

import (
	"encoding/json"
	"net/http"
	"strconv"

	"kanban-dashboard/internal/application"
	"kanban-dashboard/internal/domain/board"
)

type ColumnHandler struct {
	Create application.CreateColumn
	Update application.UpdateColumn
	Delete application.DeleteColumn
}

type columnResponse struct {
	ID       uint    `json:"id"`
	BoardID  uint    `json:"board_id"`
	Name     string  `json:"name"`
	Position uint    `json:"position"`
	WipLimit *uint   `json:"wip_limit"`
	ColorHex *string `json:"color_hex"`
}

func toColumnResponse(foundColumn board.Column) columnResponse {
	response := columnResponse{
		ID:       foundColumn.ID,
		BoardID:  foundColumn.BoardID,
		Name:     foundColumn.Name,
		Position: foundColumn.Position,
	}
	if maximum, isSet := foundColumn.Limit.Maximum(); isSet {
		response.WipLimit = &maximum // stays null in JSON when there is no limit
	}
	if foundColumn.ColorHex != "" {
		colorText := string(foundColumn.ColorHex)
		response.ColorHex = &colorText
	}
	return response
}

// readColumnID reads {columnId} from the URL. It writes the 400 response itself when invalid.
func readColumnID(responseWriter http.ResponseWriter, request *http.Request) (uint, bool) {
	columnID, parsingError := strconv.ParseUint(request.PathValue("columnId"), 10, 64)
	if parsingError != nil || columnID == 0 {
		writeError(responseWriter, http.StatusBadRequest, "invalid column id")
		return 0, false
	}
	return uint(columnID), true
}

// readColumnInput decodes the JSON body shared by create and update.
func readColumnInput(responseWriter http.ResponseWriter, request *http.Request) (application.ColumnInput, bool) {
	var requestBody struct {
		Name     string  `json:"name"`
		Position *int    `json:"position"`
		WipLimit *int    `json:"wip_limit"`
		ColorHex *string `json:"color_hex"`
	}
	if decodingError := json.NewDecoder(request.Body).Decode(&requestBody); decodingError != nil {
		writeError(responseWriter, http.StatusBadRequest, "invalid JSON")
		return application.ColumnInput{}, false
	}
	if requestBody.Position == nil {
		writeError(responseWriter, http.StatusBadRequest, board.ErrorInvalidColumnPosition.Error())
		return application.ColumnInput{}, false
	}

	return application.ColumnInput{
		Name:     requestBody.Name,
		Position: *requestBody.Position,
		WipLimit: requestBody.WipLimit,
		ColorHex: requestBody.ColorHex,
	}, true
}

func (handler ColumnHandler) create(responseWriter http.ResponseWriter, request *http.Request) {
	boardID, isValid := readBoardID(responseWriter, request)
	if !isValid {
		return
	}
	input, isValid := readColumnInput(responseWriter, request)
	if !isValid {
		return
	}

	createdColumn, creationError := handler.Create.Execute(request.Context(), boardID, AuthenticatedUserID(request), input)
	if creationError != nil {
		writeDomainError(responseWriter, creationError)
		return
	}

	writeJSON(responseWriter, http.StatusCreated, toColumnResponse(*createdColumn)) // 201
}

func (handler ColumnHandler) update(responseWriter http.ResponseWriter, request *http.Request) {
	columnID, isValid := readColumnID(responseWriter, request)
	if !isValid {
		return
	}
	input, isValid := readColumnInput(responseWriter, request)
	if !isValid {
		return
	}

	updatedColumn, updateError := handler.Update.Execute(request.Context(), columnID, AuthenticatedUserID(request), input)
	if updateError != nil {
		writeDomainError(responseWriter, updateError)
		return
	}

	writeJSON(responseWriter, http.StatusOK, toColumnResponse(*updatedColumn)) // 200
}

func (handler ColumnHandler) delete(responseWriter http.ResponseWriter, request *http.Request) {
	columnID, isValid := readColumnID(responseWriter, request)
	if !isValid {
		return
	}

	deletionError := handler.Delete.Execute(request.Context(), columnID, AuthenticatedUserID(request))
	if deletionError != nil {
		writeDomainError(responseWriter, deletionError)
		return
	}

	responseWriter.WriteHeader(http.StatusNoContent) // 204, no body
}
