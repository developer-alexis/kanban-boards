package board

import (
	"errors"
	"regexp"
	"strings"
)

var ErrorInvalidColor = errors.New("color must have the format #RRGGBB")

var colorPattern = regexp.MustCompile(`^#[0-9A-Fa-f]{6}$`)

// Color is a value object: a valid hex color, always uppercase.
type Color string

func NewColor(rawValue string) (Color, error) {
	if !colorPattern.MatchString(rawValue) {
		return "", ErrorInvalidColor
	}
	return Color(strings.ToUpper(rawValue)), nil
}
