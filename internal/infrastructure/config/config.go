package config

import (
	"fmt"
	"os"
)

type Configuration struct {
	Port           string
	DataSourceName string
}

func readEnvironmentVariable(variableName, defaultValue string) string {
	if variableValue := os.Getenv(variableName); variableValue != "" {
		return variableValue
	}
	return defaultValue
}

func Load() Configuration {
	dataSourceName := fmt.Sprintf("%s:%s@tcp(%s:%s)/%s?parseTime=true",
		readEnvironmentVariable("DB_USER", "kanban"),
		readEnvironmentVariable("DB_PASSWORD", "kanban"),
		readEnvironmentVariable("DB_HOST", "127.0.0.1"),
		readEnvironmentVariable("DB_PORT", "3306"),
		readEnvironmentVariable("DB_NAME", "kanban"),
	)
	return Configuration{
		Port:           readEnvironmentVariable("PORT", "8080"),
		DataSourceName: dataSourceName,
	}
}