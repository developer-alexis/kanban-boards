package httpapi

import (
	"encoding/json"
	"errors"
	"net/http"

	"kanban-dashboard/internal/application"
	"kanban-dashboard/internal/domain/board"
	"kanban-dashboard/internal/domain/user"
)

type AuthHandler struct {
	Register    application.RegisterUser
	Login       application.LoginUser
	CurrentUser application.GetCurrentUser
}

func writeJSON(responseWriter http.ResponseWriter, statusCode int, responseBody any) {
	responseWriter.Header().Set("Content-Type", "application/json")
	responseWriter.WriteHeader(statusCode)
	json.NewEncoder(responseWriter).Encode(responseBody)
}

func writeError(responseWriter http.ResponseWriter, statusCode int, message string) {
	writeJSON(responseWriter, statusCode, map[string]string{"error": message})
}

// Translates domain errors into HTTP status codes.
func writeDomainError(responseWriter http.ResponseWriter, domainError error) {
	switch {
	case errors.Is(domainError, user.ErrorInvalidName),
		errors.Is(domainError, user.ErrorInvalidEmail),
		errors.Is(domainError, user.ErrorInvalidPassword),
		errors.Is(domainError, board.ErrorInvalidBoardName),
		errors.Is(domainError, board.ErrorInvalidColumnName),
		errors.Is(domainError, board.ErrorInvalidColumnPosition),
		errors.Is(domainError, board.ErrorInvalidWipLimit),
		errors.Is(domainError, board.ErrorInvalidColor),
		errors.Is(domainError, board.ErrorInvalidCardTitle),
		errors.Is(domainError, board.ErrorInvalidCardPriority):
		writeError(responseWriter, http.StatusBadRequest, domainError.Error()) // 400
	case errors.Is(domainError, user.ErrorEmailAlreadyRegistered),
		errors.Is(domainError, board.ErrorWipLimitReached):
		writeError(responseWriter, http.StatusConflict, domainError.Error()) // 409
	case errors.Is(domainError, user.ErrorInvalidCredentials):
		writeError(responseWriter, http.StatusUnauthorized, domainError.Error()) // 401
	case errors.Is(domainError, user.ErrorUserNotFound):
		writeError(responseWriter, http.StatusUnauthorized, "invalid or expired token") // 401
	case errors.Is(domainError, board.ErrorBoardNotFound),
		errors.Is(domainError, board.ErrorColumnNotFound),
		errors.Is(domainError, board.ErrorCardNotFound):
		writeError(responseWriter, http.StatusNotFound, domainError.Error()) // 404
	default:
		writeError(responseWriter, http.StatusInternalServerError, "internal error") // 500
	}
}

// Only the fields listed here are ever sent to the client.
// The password hash is deliberately absent.
type userResponse struct {
	ID    uint   `json:"id"`
	Name  string `json:"name"`
	Email string `json:"email"`
}

func (handler AuthHandler) register(responseWriter http.ResponseWriter, request *http.Request) {
	var requestBody struct {
		Name     string `json:"name"`
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if decodingError := json.NewDecoder(request.Body).Decode(&requestBody); decodingError != nil {
		writeError(responseWriter, http.StatusBadRequest, "invalid JSON")
		return
	}

	registeredUser, registrationError := handler.Register.Execute(request.Context(), application.RegisterInput{
		Name:     requestBody.Name,
		Email:    requestBody.Email,
		Password: requestBody.Password,
	})
	if registrationError != nil {
		writeDomainError(responseWriter, registrationError)
		return
	}

	writeJSON(responseWriter, http.StatusCreated, userResponse{
		ID:    registeredUser.ID,
		Name:  registeredUser.Name,
		Email: string(registeredUser.Email),
	}) // 201
}

func (handler AuthHandler) login(responseWriter http.ResponseWriter, request *http.Request) {
	var requestBody struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if decodingError := json.NewDecoder(request.Body).Decode(&requestBody); decodingError != nil {
		writeError(responseWriter, http.StatusBadRequest, "invalid JSON")
		return
	}

	loginResult, loginError := handler.Login.Execute(request.Context(), application.LoginInput{
		Email:    requestBody.Email,
		Password: requestBody.Password,
	})
	if loginError != nil {
		writeDomainError(responseWriter, loginError)
		return
	}

	writeJSON(responseWriter, http.StatusOK, map[string]any{
		"token": loginResult.Token,
		"user": userResponse{
			ID:    loginResult.User.ID,
			Name:  loginResult.User.Name,
			Email: string(loginResult.User.Email),
		},
	}) // 200
}

func (handler AuthHandler) currentUser(responseWriter http.ResponseWriter, request *http.Request) {
	foundUser, findingError := handler.CurrentUser.Execute(request.Context(), AuthenticatedUserID(request))
	if findingError != nil {
		writeDomainError(responseWriter, findingError)
		return
	}

	writeJSON(responseWriter, http.StatusOK, userResponse{
		ID:    foundUser.ID,
		Name:  foundUser.Name,
		Email: string(foundUser.Email),
	}) // 200
}
