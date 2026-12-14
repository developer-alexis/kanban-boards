// Cliente de la API (ver openapi.yaml).
import { API_BASE_URL, REQUEST_TIMEOUT_MS, PAGES } from './config.js';
import { getToken, clearSession } from './session.js';

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status; // 0 = no hubo respuesta
  }
}

async function request(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;



  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new ApiError('network error', 0);
  }

  // Un 204 o un error del proxy pueden no traer JSON
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    // 401 en una ruta protegida = token ausente, inválido o vencido: se cierra la sesión.
    // /auth/* se excluye: ahí un 401 solo significa "credenciales incorrectas".
    if (response.status === 401 && !path.startsWith('/auth/')) {
      clearSession();
      location.replace(PAGES.login);
    }
    // Los errores de la API tienen la forma { "error": "mensaje" }
    throw new ApiError(data?.error ?? response.statusText, response.status);
  }
  return data;
}
// ---------- Auth ----------
/** POST /auth/register -> 201 { id, name, email } */
export function registerUser({ name, email, password }) {
  return request('/auth/register', { method: 'POST', body: { name, email, password } });
}
/** POST /auth/login -> 200 { token, user } */
export function loginUser({ email, password }) {
  return request('/auth/login', { method: 'POST', body: { email, password } });
}

// ---------- Boards ----------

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

/** POST /boards/{id}/members -> 204. Necesita el id del usuario */
export function addBoardMember(boardId, userId) {
  return request(`/boards/${boardId}/members`, { method: 'POST', body: { user_id: userId } });
}

/** DELETE /boards/{id}/members/{userId} -> 204 */
export function removeBoardMember(boardId, userId) {
  return request(`/boards/${boardId}/members/${userId}`, { method: 'DELETE' });
}

/** GET /boards/{id}/metrics -> { board_id, total_cards, columns[], cycle_time } */
export function getBoardMetrics(boardId) {
  return request(`/boards/${boardId}/metrics`);
}

// ---------- Columns ----------

/** POST /boards/{id}/columns -> 201 Column. data: { name, position, wip_limit?, color_hex? } */
export function createColumn(boardId, data) {
  return request(`/boards/${boardId}/columns`, { method: 'POST', body: data });
}

/** PUT /columns/{id} -> 200 Column. data: { name, position, wip_limit?, color_hex? } */
export function updateColumn(columnId, data) {
  return request(`/columns/${columnId}`, { method: 'PUT', body: data });
}

/** DELETE /columns/{id} -> 204 (borra también sus tarjetas) */
export function deleteColumn(columnId) {
  return request(`/columns/${columnId}`, { method: 'DELETE' });
}

// ---------- Cards ----------

/** POST /columns/{id}/cards -> 201 Card. data: { title, description?, priority?, color_hex? }. 409 si el WIP está lleno */
export function createCard(columnId, data) {
  return request(`/columns/${columnId}/cards`, { method: 'POST', body: data });
}

/** PUT /cards/{id} -> 200 Card. data: { title, description?, priority?, color_hex? } (para cambiar de columna usa moveCard) */
export function updateCard(cardId, data) {
  return request(`/cards/${cardId}`, { method: 'PUT', body: data });
}

/** DELETE /cards/{id} -> 204 */
export function deleteCard(cardId) {
  return request(`/cards/${cardId}`, { method: 'DELETE' });
}

/** POST /cards/{id}/move -> 200 Card. position es opcional (por defecto, al final). 409 si el WIP del destino está lleno */
export function moveCard(cardId, columnId, position) {
  const body = { column_id: columnId };
  if (position !== undefined) body.position = position;
  return request(`/cards/${cardId}/move`, { method: 'POST', body });
}

/** POST /cards/{id}/assignees/{userId} -> 204 */
export function assignCard(cardId, userId) {
  return request(`/cards/${cardId}/assignees/${userId}`, { method: 'POST' });
}

/** DELETE /cards/{id}/assignees/{userId} -> 204 */
export function unassignCard(cardId, userId) {
  return request(`/cards/${cardId}/assignees/${userId}`, { method: 'DELETE' });
}

// ---------- Labels ----------

/** GET /boards/{id}/labels -> [Label] */
export async function listLabels(boardId) {
  return (await request(`/boards/${boardId}/labels`)) ?? [];
}

/** POST /boards/{id}/labels -> 201 Label. data: { name, description?, color_hex }. 409 si el nombre ya existe */
export function createLabel(boardId, data) {
  return request(`/boards/${boardId}/labels`, { method: 'POST', body: data });
}

/** PUT /labels/{id} -> 200 Label. data: { name, description?, color_hex }. 409 si el nombre ya existe */
export function updateLabel(labelId, data) {
  return request(`/labels/${labelId}`, { method: 'PUT', body: data });
}

/** DELETE /labels/{id} -> 204 (se quita también de las tarjetas) */
export function deleteLabel(labelId) {
  return request(`/labels/${labelId}`, { method: 'DELETE' });
}

/** POST /cards/{id}/labels/{labelId} -> 204 */
export function addCardLabel(cardId, labelId) {
  return request(`/cards/${cardId}/labels/${labelId}`, { method: 'POST' });
}

/** DELETE /cards/{id}/labels/{labelId} -> 204 */
export function removeCardLabel(cardId, labelId) {
  return request(`/cards/${cardId}/labels/${labelId}`, { method: 'DELETE' });
}
/** GET /users/search?q= -> [{ id, name, email }] */
export async function searchUsers(query) {
  return (await request(`/users/search?q=${encodeURIComponent(query)}`)) ?? [];
}