import { LIMITS, PAGES } from './config.js';
import { loginUser, ApiError } from './api.js';
import { isLoggedIn, saveSession } from './session.js';

const form = document.getElementById('login-form');
const emailInput = document.getElementById('email') || document.getElementById('login-email');
const passwordInput = document.getElementById('password') || document.getElementById('login-password');
const emailError = document.getElementById('email-error');
const passwordError = document.getElementById('password-error');
const formStatus = document.getElementById('form-status');
const submitBtn = form?.querySelector('button[type="submit"]');

if (isLoggedIn()) {
  location.replace(`/frontend/${PAGES.dashboard}`);
}

function setFieldError(input, errorEl, message = '') {
  if (!errorEl || !input) return;
  errorEl.textContent = message;
  if (message) {
    input.setAttribute('aria-invalid', 'true');
  } else {
    input.removeAttribute('aria-invalid');
  }
}

function setFormStatus(message = '', type = '') {
  if (!formStatus) return;
  formStatus.textContent = message;
  if (type) {
    formStatus.dataset.type = type;
  } else {
    delete formStatus.dataset.type;
  }
}

function validateEmail() {
  if (!emailInput) return true;
  const value = emailInput.value.trim();
  if (!value) {
    setFieldError(emailInput, emailError, 'Ingresa tu correo electrónico.');
    return false;
  }
  if (LIMITS?.email && value.length > LIMITS.email) {
    setFieldError(emailInput, emailError, `Máximo ${LIMITS.email} caracteres.`);
    return false;
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(value)) {
    setFieldError(emailInput, emailError, 'Ingresa un correo electrónico válido.');
    return false;
  }
  setFieldError(emailInput, emailError, '');
  return true;
}

function validatePassword() {
  if (!passwordInput) return true;
  const value = passwordInput.value;
  if (!value) {
    setFieldError(passwordInput, passwordError, 'Ingresa tu contraseña.');
    return false;
  }
  if (LIMITS?.passwordMin && value.length < LIMITS.passwordMin) {
    setFieldError(
      passwordInput,
      passwordError,
      `La contraseña debe tener al menos ${LIMITS.passwordMin} caracteres.`
    );
    return false;
  }
  setFieldError(passwordInput, passwordError, '');
  return true;
}

emailInput?.addEventListener('input', () => {
  setFormStatus('');
  if (emailInput.getAttribute('aria-invalid') === 'true') {
    validateEmail();
  }
});

passwordInput?.addEventListener('input', () => {
  setFormStatus('');
  if (passwordInput.getAttribute('aria-invalid') === 'true') {
    validatePassword();
  }
});

form?.addEventListener('submit', async (event) => {
  event.preventDefault();
  setFormStatus('');

  const isEmailValid = validateEmail();
  const isPasswordValid = validatePassword();

  if (!isEmailValid || !isPasswordValid) {
    (!isEmailValid ? emailInput : passwordInput)?.focus();
    return;
  }

  const payload = {
    email: emailInput.value.trim(),
    password: passwordInput.value,
  };

  if (submitBtn) submitBtn.disabled = true;
  setFormStatus('Iniciando sesión...');

  try {
    const data = await loginUser(payload);
    saveSession(data);
    setFormStatus('Inicio de sesión correcto. Redirigiendo...', 'success');
    location.replace(`/frontend/${PAGES.dashboard}`);
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.status === 0) {
        setFormStatus('No se pudo conectar con el servidor. Verifica tu conexión.', 'error');
      } else if (err.status === 401 || err.status === 400) {
        setFormStatus('Correo o contraseña incorrectos.', 'error');
      } else {
        setFormStatus(err.message || 'No se pudo iniciar sesión.', 'error');
      }
    } else {
      setFormStatus('Ocurrió un error inesperado al iniciar sesión.', 'error');
    }
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
});