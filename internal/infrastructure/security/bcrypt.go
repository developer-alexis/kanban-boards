package security

import "golang.org/x/crypto/bcrypt"

type BcryptHasher struct{}

func (BcryptHasher) Hash(plainTextPassword string) (string, error) {
	hashedBytes, hashingError := bcrypt.GenerateFromPassword([]byte(plainTextPassword), bcrypt.DefaultCost)
	return string(hashedBytes), hashingError
}

func (BcryptHasher) Compare(hashedPassword, plainTextPassword string) bool {
	comparisonError := bcrypt.CompareHashAndPassword([]byte(hashedPassword), []byte(plainTextPassword))
	return comparisonError == nil
}
