// Sesión del usuario (token JWT + datos básicos), guardada en localStorage.
// login.js llama a saveSession(respuesta de POST /auth/login).
import { STORAGE_KEYS } from './config.js';

export function saveSession({ token, user }) {
  try {
    localStorage.setItem(STORAGE_KEYS.token, token);
    localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(user));
  } catch {
    // almacenamiento bloqueado (modo privado, etc.): la sesión no se conservará
  }
}

export function getToken() {
  try {
    return localStorage.getItem(STORAGE_KEYS.token);
  } catch {
    return null;
  }
}

export function getUser() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.user));
  } catch {
    return null; // vacío o JSON dañado
  }
}

export function isLoggedIn() {
  return Boolean(getToken());
}

export function clearSession() {
  try {
    localStorage.removeItem(STORAGE_KEYS.token);
    localStorage.removeItem(STORAGE_KEYS.user);
  } catch {
    // nada que limpiar
  }
}