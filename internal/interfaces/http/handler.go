package httpapi

import (
	"encoding/json"
	"errors"
	"net/http"

	"kanban-dashboard/internal/application"
	"kanban-dashboard/internal/domain/user"
)

type AuthHandler struct {
	Register application.RegisterUser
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
		errors.Is(domainError, user.ErrorInvalidPassword):
		writeError(responseWriter, http.StatusBadRequest, domainError.Error()) // 400
	case errors.Is(domainError, user.ErrorEmailAlreadyRegistered):
		writeError(responseWriter, http.StatusConflict, domainError.Error()) // 409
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