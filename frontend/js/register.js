import { registerUser } from './api.js';
import { LIMITS } from './config.js';

const form = document.querySelector('#register-form');
const status = document.querySelector('#form-status');
const button = form.querySelector('button[type="submit"]');
const fields = ['name', 'email', 'password', 'confirm'];
const input = (id) => form.elements.namedItem(id);
// El backend (Go) mide en bytes, no en caracteres: "ñ" ocupa 2 bytes
const bytes = (text) => new TextEncoder().encode(text).length;

input('name').maxLength = LIMITS.userName;
input('email').maxLength = LIMITS.email;

const validators = {
  name(value) {
    if (!value.trim()) return 'Escribe tu nombre.';
    if (bytes(value.trim()) > LIMITS.userName) return 'El nombre es demasiado largo.';
    return '';
  },
  email(value) {
    if (!value.trim()) return 'Escribe tu e-mail.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) return 'El e-mail no es válido.';
    if (bytes(value.trim()) > LIMITS.email) return 'El e-mail es demasiado largo.';
    return '';
  },
  password(value) {
    // Mínimo 8 caracteres (el backend exige 8 bytes; esto es un poco más estricto)
    if ([...value].length < LIMITS.passwordMin) return 'Usa al menos 8 caracteres.';
    // bcrypt admite 72 bytes, no 72 caracteres
    if (bytes(value) > LIMITS.passwordMax) return 'La contraseña es demasiado larga.';
    return '';
  },
  confirm(value) {
    if (!value) return 'Confirma tu contraseña.';
    if (value !== input('password').value) return 'Las contraseñas no coinciden.';
    return '';
  },
};

// Los mensajes de error 400 del backend empiezan por el nombre del campo
const serverFieldMessages = {
  name: 'Revisa tu nombre.',
  email: 'El e-mail no es válido.',
  password: 'La contraseña debe tener entre 8 y 72 bytes.',
};

function setError(id, message) {
  input(id).setAttribute('aria-invalid', String(Boolean(message)));
  document.querySelector(`#${id}-error`).textContent = message;
}

function setStatus(message, type = '') {
  status.textContent = message;
  status.dataset.type = type;
}

function setLoading(loading) {
  button.disabled = loading;
  button.textContent = loading ? 'Registrando…' : 'Registrarme';
}

function validateForm() {
  let firstInvalid = null;
  for (const id of fields) {
    const message = validators[id](input(id).value);
    setError(id, message);
    if (message) firstInvalid ??= input(id);
  }
  firstInvalid?.focus();
  return !firstInvalid;
}

// El error de un campo se limpia al corregirlo
form.addEventListener('input', (event) => {
  const { id } = event.target;
  setError(id, '');
  if (id === 'password') setError('confirm', '');
  setStatus('');
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (button.disabled) return;
  setStatus('');
  if (!validateForm()) return;

  setLoading(true);
  try {
    // "confirm" solo se valida aquí; la API no lo recibe
    const user = await registerUser({
      name: input('name').value.trim(),
      email: input('email').value.trim(),
      password: input('password').value,
    });
    form.reset();
    setStatus(`¡Listo, ${user.name}! Tu cuenta fue creada.`, 'success');
    // TODO: redirigir a login.html cuando exista esa pantalla
  } catch (error) {
    if (error.status === 409) {
      setError('email', 'Este e-mail ya está registrado.');
      input('email').focus();
    } else if (error.status === 400) {
      const field = Object.keys(serverFieldMessages).find((id) => error.message.startsWith(id));
      if (field) {
        setError(field, serverFieldMessages[field]);
        input(field).focus();
      } else {
        setStatus('Revisa los datos e inténtalo de nuevo.', 'error');
      }
    } else if (error.status === 0) {
      setStatus('No se pudo conectar con el servidor.', 'error');
    } else {
      setStatus('Ocurrió un error. Inténtalo más tarde.', 'error');
    }
  } finally {
    setLoading(false);
  }
});