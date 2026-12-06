// Configuración central del frontend. Se importa donde haga falta:
//   import { API_BASE_URL } from './config.js';
export const API_BASE_URL = 'http://localhost:8080';

// Tiempo máximo de espera por petición (milisegundos)
export const REQUEST_TIMEOUT_MS = 10000;

// Claves de localStorage donde se guarda la sesión
export const STORAGE_KEYS = Object.freeze({
  token: 'kanban.token',
  user: 'kanban.user',
});

// Páginas del frontend, para no repetir los nombres en cada redirección
export const PAGES = Object.freeze({
  login: 'login.html',
  register: 'register.html',
  dashboard: 'dashboard.html',
  board: 'board.html',
  metrics: 'metrics.html',
});