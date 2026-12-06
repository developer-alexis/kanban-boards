// Cliente de la API (ver openapi.yaml).
import { API_BASE_URL, REQUEST_TIMEOUT_MS } from './config.js';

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
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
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