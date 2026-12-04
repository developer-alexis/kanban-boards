// Sesión del usuario (token JWT + datos básicos), guardada en localStorage.
// login.js debe llamar a saveSession(respuesta de POST /auth/login).
const TOKEN_KEY = 'kanban.token';
const USER_KEY = 'kanban.user';

export function saveSession({ token, user }) {
  try {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch { /* almacenamiento bloqueado: la sesión no se podrá conservar */ }
}

export function getToken() {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}

export function getUser() {
  try { return JSON.parse(localStorage.getItem(USER_KEY)); } catch { return null; }
}

export function clearSession() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  } catch { /* nada que limpiar */ }
}