package httpapi

import (
	"net/http"

	"kanban-dashboard/internal/application"
)

func NewRouter(authHandler AuthHandler, boardHandler BoardHandler, tokenIssuer application.TokenIssuer) http.Handler {
	serveMux := http.NewServeMux()

	serveMux.HandleFunc("GET /health", func(responseWriter http.ResponseWriter, request *http.Request) {
		writeJSON(responseWriter, http.StatusOK, map[string]string{"status": "ok"})
	})
	serveMux.HandleFunc("POST /auth/register", authHandler.register)
	serveMux.HandleFunc("POST /auth/login", authHandler.login)
	serveMux.Handle("GET /auth/me", requireAuthentication(tokenIssuer, http.HandlerFunc(authHandler.currentUser)))

	serveMux.Handle("GET /boards", requireAuthentication(tokenIssuer, http.HandlerFunc(boardHandler.list)))
	serveMux.Handle("POST /boards", requireAuthentication(tokenIssuer, http.HandlerFunc(boardHandler.create)))
	serveMux.Handle("GET /boards/{boardId}", requireAuthentication(tokenIssuer, http.HandlerFunc(boardHandler.get)))
	serveMux.Handle("PUT /boards/{boardId}", requireAuthentication(tokenIssuer, http.HandlerFunc(boardHandler.update)))
	serveMux.Handle("DELETE /boards/{boardId}", requireAuthentication(tokenIssuer, http.HandlerFunc(boardHandler.delete)))

	return allowCrossOriginRequests(serveMux)
}

// Browsers block a page on one port from calling an API on another unless
// the API allows it. The frontend needs this.
func allowCrossOriginRequests(nextHandler http.Handler) http.Handler {
	return http.HandlerFunc(func(responseWriter http.ResponseWriter, request *http.Request) {
		responseHeaders := responseWriter.Header()
		responseHeaders.Set("Access-Control-Allow-Origin", "*")
		responseHeaders.Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
		responseHeaders.Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")

		if request.Method == http.MethodOptions { // the browser's "preflight" question
			responseWriter.WriteHeader(http.StatusNoContent)
			return
		}
		nextHandler.ServeHTTP(responseWriter, request)
	})
}
