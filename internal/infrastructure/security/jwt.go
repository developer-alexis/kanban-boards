package security

import (
	"errors"
	"strconv"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

type JWTIssuer struct {
	Secret     []byte
	TimeToLive time.Duration
}

func (issuer JWTIssuer) Issue(userID uint) (string, error) {
	now := time.Now()
	claims := jwt.RegisteredClaims{
		Subject:   strconv.FormatUint(uint64(userID), 10),
		IssuedAt:  jwt.NewNumericDate(now),
		ExpiresAt: jwt.NewNumericDate(now.Add(issuer.TimeToLive)),
	}
	return jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString(issuer.Secret)
}

func (issuer JWTIssuer) Parse(token string) (uint, error) {
	claims := &jwt.RegisteredClaims{}
	_, parsingError := jwt.ParseWithClaims(
		token,
		claims,
		func(*jwt.Token) (any, error) { return issuer.Secret, nil },
		jwt.WithValidMethods([]string{"HS256"}),
	)
	if parsingError != nil {
		return 0, parsingError
	}

	userID, subjectError := strconv.ParseUint(claims.Subject, 10, 64)
	if subjectError != nil {
		return 0, errors.New("token has an invalid subject")
	}
	return uint(userID), nil
}
