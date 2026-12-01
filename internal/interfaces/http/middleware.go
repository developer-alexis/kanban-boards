package httpapi

import (
	"context"
	"net/http"
	"strings"

	"kanban-dashboard/internal/application"
)

type contextKey string

const authenticatedUserIDKey contextKey = "authenticatedUserID"

// AuthenticatedUserID returns the ID of the user making the request.
// Only call it inside handlers wrapped by requireAuthentication.
func AuthenticatedUserID(request *http.Request) uint {
	userID, _ := request.Context().Value(authenticatedUserIDKey).(uint)
	return userID
}

// requireAuthentication rejects requests without a valid "Authorization: Bearer <token>" header.
func requireAuthentication(tokenIssuer application.TokenIssuer, nextHandler http.Handler) http.Handler {
	return http.HandlerFunc(func(responseWriter http.ResponseWriter, request *http.Request) {
		token, hasBearerPrefix := strings.CutPrefix(request.Header.Get("Authorization"), "Bearer ")
		if !hasBearerPrefix || token == "" {
			writeError(responseWriter, http.StatusUnauthorized, "missing token")
			return
		}

		userID, parsingError := tokenIssuer.Parse(token)
		if parsingError != nil {
			writeError(responseWriter, http.StatusUnauthorized, "invalid or expired token")
			return
		}

		requestContext := context.WithValue(request.Context(), authenticatedUserIDKey, userID)
		nextHandler.ServeHTTP(responseWriter, request.WithContext(requestContext))
	})
}
