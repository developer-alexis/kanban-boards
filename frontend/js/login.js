/* =========================================================
   KANBAN BOARDS — LOGIN.JS
   Validaciones, autenticación con la API y redirección.
   ========================================================= */

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("login-form");
  const emailInput = document.getElementById("login-email");
  const passwordInput = document.getElementById("login-password");
  const emailError = document.getElementById("email-error");
  const passwordError = document.getElementById("password-error");
  const formStatus = document.getElementById("form-status");
  const submitButton = document.getElementById("login-submit");

  if (!form || !emailInput || !passwordInput) {
    return;
  }

  function clearErrors() {
    emailError.textContent = "";
    passwordError.textContent = "";
    formStatus.textContent = "";
    formStatus.removeAttribute("data-type");
    emailInput.removeAttribute("aria-invalid");
    passwordInput.removeAttribute("aria-invalid");
  }

  function setFieldError(input, errorElement, message) {
    errorElement.textContent = message;
    input.setAttribute("aria-invalid", "true");
  }

  function setFormStatus(message, type = "error") {
    formStatus.textContent = message;
    formStatus.setAttribute("data-type", type);
  }

  function isValidEmail(value) {
    // Expresión regular básica para verificar formato usuario@dominio.ext
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  function validateForm() {
    clearErrors();
    let isValid = true;

    const emailValue = emailInput.value.trim();
    const passwordValue = passwordInput.value;

    if (!emailValue) {
      setFieldError(emailInput, emailError, "Ingresa tu correo electrónico.");
      isValid = false;
    } else if (!isValidEmail(emailValue)) {
      setFieldError(emailInput, emailError, "Ingresa un correo electrónico válido.");
      isValid = false;
    }

    if (!passwordValue) {
      setFieldError(passwordInput, passwordError, "Ingresa tu contraseña.");
      isValid = false;
    }

    if (!isValid) {
      setFormStatus("Revisa los campos marcados antes de continuar.", "error");
    }

    return { isValid, emailValue, passwordValue };
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault(); // Evita que la página se recargue sola al enviar el formulario.

    const { isValid, emailValue, passwordValue } = validateForm();
    if (!isValid) {
      return;
    }

    submitButton.disabled = true;
    const originalButtonText = submitButton.textContent;
    submitButton.textContent = "Ingresando...";

    try {
      const response = await loginUser({
        email: emailValue,
        password: passwordValue,
      });

      const tokenKey =
        typeof APP_CONFIG !== "undefined" && APP_CONFIG.AUTH_TOKEN_KEY
          ? APP_CONFIG.AUTH_TOKEN_KEY
          : "kanban_auth_token";
      const userKey =
        typeof APP_CONFIG !== "undefined" && APP_CONFIG.AUTH_USER_KEY
          ? APP_CONFIG.AUTH_USER_KEY
          : "kanban_auth_user";

      if (response && response.token) {
        localStorage.setItem(tokenKey, response.token);
      }
      if (response && response.user) {
        localStorage.setItem(userKey, JSON.stringify(response.user));
      }

      setFormStatus("Inicio de sesión exitoso. Redirigiendo...", "success");
      window.location.href = "dashboard.html";
    } catch (error) {
      const isNetworkError =
        error instanceof TypeError || /failed to fetch|networkerror/i.test(error.message || "");

      if (isNetworkError) {
        setFormStatus(
          "No se pudo conectar con el servidor. Verifica que el backend esté en ejecución.",
          "error"
        );
      } else {
        setFormStatus(error.message || "Correo o contraseña incorrectos.", "error");
      }
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = originalButtonText;
    }
  });
});