package user

import "testing"

func TestNewEmail(testRunner *testing.T) {
	testCases := []struct {
		description   string
		input         string
		expectedEmail Email
		expectsError  bool
	}{
		{"valid", "ana@mail.com", "ana@mail.com", false},
		{"normalized", "  Ana@Mail.COM ", "ana@mail.com", false},
		{"no at sign", "ana.mail.com", "", true},
		{"empty", "", "", true},
		{"with display name", "Ana <ana@mail.com>", "", true},
	}

	for _, testCase := range testCases {
		testRunner.Run(testCase.description, func(subTestRunner *testing.T) {
			actualEmail, actualError := NewEmail(testCase.input)
			if (actualError != nil) != testCase.expectsError {
				subTestRunner.Fatalf("error = %v, expectsError %v", actualError, testCase.expectsError)
			}
			if actualEmail != testCase.expectedEmail {
				subTestRunner.Errorf("got %q, want %q", actualEmail, testCase.expectedEmail)
			}
		})
	}
}

func TestNewUserValidatesName(testRunner *testing.T) {
	_, creationError := New("   ", "ana@mail.com")
	if creationError != ErrorInvalidName {
		testRunner.Errorf("expected ErrorInvalidName, got %v", creationError)
	}
}

func TestValidatePassword(testRunner *testing.T) {
	if ValidatePassword("short") == nil {
		testRunner.Error("expected an error for a short password")
	}
	if ValidatePassword("long enough") != nil {
		testRunner.Error("expected a valid password")
	}
}