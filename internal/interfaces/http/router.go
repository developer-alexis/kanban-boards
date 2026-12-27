package httpapi

import (
	"net/http"

	"kanban-dashboard/internal/application"
)

func NewRouter(
	authHandler AuthHandler,
	boardHandler BoardHandler,
	columnHandler ColumnHandler,
	cardHandler CardHandler,
	metricsHandler MetricsHandler,
	tokenIssuer application.TokenIssuer,
) http.Handler {
	serveMux := http.NewServeMux()

	protect := func(handlerFunction http.HandlerFunc) http.Handler {
		return requireAuthentication(tokenIssuer, handlerFunction)
	}

	serveMux.HandleFunc("GET /health", func(responseWriter http.ResponseWriter, request *http.Request) {
		writeJSON(responseWriter, http.StatusOK, map[string]string{"status": "ok"})
	})
	serveMux.HandleFunc("POST /auth/register", authHandler.register)
	serveMux.HandleFunc("POST /auth/login", authHandler.login)
	serveMux.Handle("GET /auth/me", protect(authHandler.currentUser))

	serveMux.Handle("GET /boards", protect(boardHandler.list))
	serveMux.Handle("POST /boards", protect(boardHandler.create))
	serveMux.Handle("GET /boards/{boardId}", protect(boardHandler.get))
	serveMux.Handle("PUT /boards/{boardId}", protect(boardHandler.update))
	serveMux.Handle("DELETE /boards/{boardId}", protect(boardHandler.delete))

	serveMux.Handle("GET /boards/{boardId}/metrics", protect(metricsHandler.get))

	serveMux.Handle("POST /boards/{boardId}/columns", protect(columnHandler.create))
	serveMux.Handle("PUT /columns/{columnId}", protect(columnHandler.update))
	serveMux.Handle("DELETE /columns/{columnId}", protect(columnHandler.delete))

	serveMux.Handle("POST /columns/{columnId}/cards", protect(cardHandler.create))
	serveMux.Handle("PUT /cards/{cardId}", protect(cardHandler.update))
	serveMux.Handle("DELETE /cards/{cardId}", protect(cardHandler.delete))
	serveMux.Handle("POST /cards/{cardId}/move", protect(cardHandler.move))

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
