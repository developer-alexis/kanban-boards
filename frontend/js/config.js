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
// Límites de campos (openapi.yaml)
export const LIMITS = Object.freeze({
  userName: 150,
  email: 150,
  passwordMin: 8,
  passwordMax: 72,   // bytes, por bcrypt
  boardName: 120,
  columnName: 100,
  cardTitle: 100,
  labelName: 50,
  wipLimitMin: 1,    // wip_limit: null = sin límite
});

export const CARD_PRIORITIES = Object.freeze(['alta', 'media', 'baja']);
export const DEFAULT_CARD_COLOR = '#FEFF9C';
export const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/; // la API la guarda en mayúsculas