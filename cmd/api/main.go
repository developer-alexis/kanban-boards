package main

import (
	"database/sql"
	"log"
	"net/http"

	_ "github.com/go-sql-driver/mysql" // registers the MySQL driver

	"kanban-dashboard/internal/application"
	"kanban-dashboard/internal/infrastructure/config"
	mysqlpersistence "kanban-dashboard/internal/infrastructure/persistence/mysql"
	"kanban-dashboard/internal/infrastructure/security"
	httpapi "kanban-dashboard/internal/interfaces/http"
)

func main() {
	configuration := config.Load()

	database, openingError := sql.Open("mysql", configuration.DataSourceName)
	if openingError != nil {
		log.Fatal(openingError)
	}
	defer database.Close()

	// sql.Open doesn't connect; Ping does.
	if connectionError := database.Ping(); connectionError != nil {
		log.Fatalf("cannot reach the database: %v", connectionError)
	}

	// Build the concrete pieces...
	userRepository := mysqlpersistence.UserRepository{Database: database}
	passwordHasher := security.BcryptHasher{}

	// ...and plug them into the use case, then the handler, then the router.
	authHandler := httpapi.AuthHandler{
		Register: application.RegisterUser{
			Users:          userRepository,
			PasswordHasher: passwordHasher,
		},
	}
	router := httpapi.NewRouter(authHandler)

	log.Printf("listening on :%s", configuration.Port)
	log.Fatal(http.ListenAndServe(":"+configuration.Port, router))
}