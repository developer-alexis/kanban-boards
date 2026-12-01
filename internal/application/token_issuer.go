package application

// TokenIssuer is a technical need, declared here and implemented in infrastructure (JWT).
type TokenIssuer interface {
	// Issue creates a signed token that identifies the user.
	Issue(userID uint) (string, error)

	// Parse validates a token (signature and expiry) and returns the user ID inside it.
	Parse(token string) (uint, error)
}
