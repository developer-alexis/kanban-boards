// Cliente de la API (ver openapi.yaml).
import { getToken } from './session.js';
export const API_BASE_URL = 'http://localhost:8080';

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status; // 0 = no hubo respuesta
  }
}

async function request(path, { method = 'GET', body } = {}) {
  let response;
  try {
    const headers = {};
    if (body) headers['Content-Type'] = 'application/json';
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;

    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new ApiError('network error', 0);
  }

  // Un 204 o un error del proxy pueden no traer JSON
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    // Los errores de la API tienen la forma { "error": "mensaje" }
    throw new ApiError(data?.error ?? response.statusText, response.status);
  }
  return data;
}

/** POST /auth/register -> 201 { id, name, email } */
export function registerUser({ name, email, password }) {
  return request('/auth/register', { method: 'POST', body: { name, email, password } });
}

/** GET /boards -> [{ id, name, description, created_at }] */
export async function listBoards() {
  // Go serializa un slice vacío como null
  return (await request('/boards')) ?? [];
}

/** GET /boards/{id} -> tablero con columns (con cards), labels y members */
export function getBoard(boardId) {
  return request(`/boards/${boardId}`);
}

/** POST /boards -> 201 Board */
export function createBoard({ name, description }) {
  return request('/boards', { method: 'POST', body: { name, description } });
}

/** PUT /boards/{id} -> 200 Board */
export function updateBoard(boardId, { name, description }) {
  return request(`/boards/${boardId}`, { method: 'PUT', body: { name, description } });
}

/** DELETE /boards/{id} -> 204 */
export function deleteBoard(boardId) {
  return request(`/boards/${boardId}`, { method: 'DELETE' });
}