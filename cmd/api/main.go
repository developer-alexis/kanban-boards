package main

import (
	"database/sql"
	"log"
	"net/http"
	"time"

	_ "github.com/go-sql-driver/mysql" // registers the MySQL driver

	"kanban-dashboard/internal/application"
	"kanban-dashboard/internal/infrastructure/config"
	mysqlpersistence "kanban-dashboard/internal/infrastructure/persistence/mysql"
	"kanban-dashboard/internal/infrastructure/security"
	httpapi "kanban-dashboard/internal/interfaces/http"
)

func main() {
	configuration, configurationError := config.Load()
	if configurationError != nil {
		log.Fatal(configurationError)
	}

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
	boardRepository := mysqlpersistence.BoardRepository{Database: database}
	columnRepository := mysqlpersistence.ColumnRepository{Database: database}
	passwordHasher := security.BcryptHasher{}
	tokenIssuer := security.JWTIssuer{
		Secret:     []byte(configuration.JWTSecret),
		TimeToLive: 24 * time.Hour,
	}

	// ...and plug them into the use cases, then the handlers, then the router.
	authHandler := httpapi.AuthHandler{
		Register: application.RegisterUser{
			Users:          userRepository,
			PasswordHasher: passwordHasher,
		},
		Login: application.LoginUser{
			Users:          userRepository,
			PasswordHasher: passwordHasher,
			TokenIssuer:    tokenIssuer,
		},
		CurrentUser: application.GetCurrentUser{Users: userRepository},
	}

	boardHandler := httpapi.BoardHandler{
		Create: application.CreateBoard{Boards: boardRepository},
		List:   application.ListBoards{Boards: boardRepository},
		Get:    application.GetBoard{Boards: boardRepository, Columns: columnRepository},
		Update: application.UpdateBoard{Boards: boardRepository},
		Delete: application.DeleteBoard{Boards: boardRepository},
	}

	columnHandler := httpapi.ColumnHandler{
		Create: application.CreateColumn{Boards: boardRepository, Columns: columnRepository},
		Update: application.UpdateColumn{Boards: boardRepository, Columns: columnRepository},
		Delete: application.DeleteColumn{Boards: boardRepository, Columns: columnRepository},
	}

	router := httpapi.NewRouter(authHandler, boardHandler, columnHandler, tokenIssuer)

	log.Printf("listening on :%s", configuration.Port)
	log.Fatal(http.ListenAndServe(":"+configuration.Port, router))
}
