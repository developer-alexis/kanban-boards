// Pantalla dashboard: lista, crea, edita y elimina tableros.
// API: GET y POST /boards; GET, PUT y DELETE /boards/{boardId}
import { ApiError, listBoards, getBoard, createBoard, updateBoard, deleteBoard } from './api.js';
import { getToken, getUser, clearSession } from './session.js';
import { LIMITS, PAGES } from './config.js';
import { buildBoardPreview } from './board-preview.js';

const ICON_TRASH = '<img src="/frontend/assets/icons/trash-icon.svg" width="13" height="18" alt="">';
const ICON_EDIT = '<img src="/frontend/assets/icons/edit-icon.svg" width="17" height="17" alt="">';

const grid = document.querySelector('#project-grid');
const addTile = grid.querySelector('.project-add'); // botón "+", fijo en el HTML
const userName = document.querySelector('#user-name');
const logoutButton = document.querySelector('#logout-button');

const boardDialog = document.querySelector('#board-dialog');
const boardForm = document.querySelector('#board-form');
const boardTitle = document.querySelector('#board-dialog-title');
const nameInput = document.querySelector('#board-name');
const descriptionInput = document.querySelector('#board-description');
const nameError = document.querySelector('#board-name-error');
const boardStatus = document.querySelector('#board-status');
const boardSubmit = document.querySelector('#board-submit');
nameInput.maxLength = LIMITS.boardName; // el tope sale de config.js

const deleteDialog = document.querySelector('#delete-dialog');
const deleteText = document.querySelector('#delete-dialog-text');
const deleteStatus = document.querySelector('#delete-status');
const deleteConfirm = document.querySelector('#delete-confirm');
const deleteCancel = document.querySelector('#delete-cancel');

let boards = [];                 // tableros de GET /boards
let loaded = false;              // true cuando GET /boards respondió bien
const details = new Map();       // boardId -> detalle (para la miniatura)
let editingId = null;            // null = creando
let deletingId = null;

// ---------- Utilidades ----------
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function findBoard(id) {
  return boards.find((board) => board.id === Number(id));
}

const dateFormat = new Intl.DateTimeFormat('es-MX', { dateStyle: 'long' });
function formatDate(iso) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : `Creado el ${dateFormat.format(date)}`;
}

/**
 * api.js ya cerró la sesión y está redirigiendo al login cuando llega un 401.
 * Aquí solo evitamos mostrar un mensaje de error mientras cambia la página.
 */
function sessionExpired(error) {
  return error instanceof ApiError && error.status === 401;
}

function messageFor(error, fallback) {
  if (!(error instanceof ApiError)) return fallback;
  if (error.status === 0) return 'No se pudo conectar con el servidor.';
  if (error.status === 400) return 'Revisa los datos e inténtalo de nuevo.';
  if (error.status === 404) return 'Ese tablero ya no existe.';
  return fallback;
}

// ---------- Cuadrícula ----------
function createCard(board) {
  const card = el('article', 'project-card');
  card.dataset.boardId = board.id;

  const link = el('a', 'project-card-link');
  link.href = `${PAGES.board}?boardId=${encodeURIComponent(board.id)}`;

  const preview = el('div', 'project-card-preview');
  preview.append(buildBoardPreview(details.get(board.id) ?? null));

  const info = el('div', 'project-card-info');
  const description = el('p', 'project-card-description', board.description || 'Sin descripción');
  if (!board.description) description.classList.add('project-card-description-empty');
  info.append(
    el('p', 'project-card-name', board.name),
    el('p', 'project-card-date', formatDate(board.created_at)),
    description,
  );
  link.append(preview, info);

  const actions = el('div', 'project-card-actions');
  const remove = el('button', 'project-card-action');
  remove.type = 'button';
  remove.dataset.action = 'delete';
  remove.setAttribute('aria-label', `Eliminar tablero ${board.name}`);
  remove.innerHTML = ICON_TRASH;
  const edit = el('button', 'project-card-action');
  edit.type = 'button';
  edit.dataset.action = 'edit';
  edit.setAttribute('aria-label', `Editar tablero ${board.name}`);
  edit.innerHTML = ICON_EDIT;
  actions.append(remove, edit);

  card.append(link, actions);
  return card;
}

function showMessage(text, type) {
  const message = el('p', 'project-grid-message', text);
  message.setAttribute('role', 'status');
  if (type) message.dataset.type = type;
  return message;
}

function render() {
  const children = [];
  if (boards.length === 0) {
    children.push(showMessage('Aún no tienes tableros. Crea el primero con el botón +.'));
  }
  children.push(...boards.map(createCard), addTile);
  grid.replaceChildren(...children);
}

function renderPreview(boardId) {
  const card = grid.querySelector(`[data-board-id="${boardId}"] .project-card-preview`);
  if (card) card.replaceChildren(buildBoardPreview(details.get(boardId) ?? null));
}

/** Pide el detalle de cada tablero para dibujar su miniatura. */
function loadPreview(board) {
  getBoard(board.id)
    .then((detail) => {
      details.set(board.id, detail);
      renderPreview(board.id);
    })
    .catch(() => { /* se queda la miniatura vacía */ });
}

async function loadBoards() {
  grid.replaceChildren(showMessage('Cargando tableros…'), addTile);
  try {
    boards = await listBoards();
  } catch (error) {
    if (sessionExpired(error)) return;
    const retry = el('button', 'button button-primary', 'Reintentar');
    retry.type = 'button';
    retry.addEventListener('click', loadBoards);
    const message = showMessage(messageFor(error, 'No se pudieron cargar los tableros.'), 'error');
    message.append(el('br'), retry);
    grid.replaceChildren(message, addTile);
    return;
  }
  loaded = true;
  render();
  boards.forEach(loadPreview);
}

grid.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const action = button.dataset.action;
  if (action === 'create') return openBoardDialog(null);
  const board = findBoard(button.closest('[data-board-id]')?.dataset.boardId);
  if (!board) return;
  if (action === 'edit') openBoardDialog(board);
  if (action === 'delete') openDeleteDialog(board);
});

// ---------- Diálogo crear / editar ----------
function openBoardDialog(board) {
  editingId = board ? board.id : null;
  boardTitle.textContent = board ? 'Editar tabla' : 'Crear tabla';
  nameInput.value = board ? board.name : '';
  descriptionInput.value = board?.description ?? '';
  setNameError('');
  boardStatus.textContent = '';
  boardDialog.showModal();
  nameInput.focus();
}

function setNameError(message) {
  nameError.textContent = message;
  nameInput.setAttribute('aria-invalid', message ? 'true' : 'false');
}

function setBoardBusy(busy) {
  boardSubmit.disabled = busy;
  boardSubmit.textContent = busy ? 'Guardando…' : 'Aceptar';
}

boardForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const name = nameInput.value.trim();
  const description = descriptionInput.value.trim();

  if (!name) {
    setNameError('Escribe un nombre para el tablero.');
    nameInput.focus();
    return;
  }
  setNameError('');
  boardStatus.textContent = '';
  boardStatus.removeAttribute('data-type');
  setBoardBusy(true);

  try {
    const body = { name, description: description || null };
    if (editingId === null && !loaded) {
      // La lista nunca cargó: se crea y se recarga todo desde el servidor
      await createBoard(body);
      boardDialog.close();
      loadBoards();
      return;
    }
    if (editingId === null) {
      const created = await createBoard(body);
      boards.push(created);
    } else {
      const updated = await updateBoard(editingId, body);
      boards = boards.map((board) => (board.id === editingId ? updated : board));
    }
    boardDialog.close();
    render();
    boards.forEach((board) => { if (details.has(board.id)) renderPreview(board.id); });
  } catch (error) {
    if (sessionExpired(error)) return;
    boardStatus.dataset.type = 'error';
    boardStatus.textContent = messageFor(error, 'No se pudo guardar. Inténtalo de nuevo.');
  } finally {
    setBoardBusy(false);
  }
});

document.querySelector('#board-cancel').addEventListener('click', () => boardDialog.close());

// ---------- Diálogo eliminar ----------
function openDeleteDialog(board) {
  deletingId = board.id;
  deleteText.textContent =
    `¿Seguro que quieres eliminar “${board.name}”? También se borrarán sus columnas, tarjetas y etiquetas. Esta acción no se puede deshacer.`;
  deleteStatus.textContent = '';
  deleteDialog.showModal();
  deleteCancel.focus(); // lo seguro es el foco inicial
}

deleteCancel.addEventListener('click', () => deleteDialog.close());

deleteConfirm.addEventListener('click', async () => {
  deleteStatus.textContent = '';
  deleteStatus.removeAttribute('data-type');
  deleteConfirm.disabled = true;
  deleteConfirm.textContent = 'Eliminando…';
  try {
    await deleteBoard(deletingId);
    boards = boards.filter((board) => board.id !== deletingId);
    details.delete(deletingId);
    deleteDialog.close();
    render();
    document.querySelector('#add-board')?.focus();
  } catch (error) {
    if (sessionExpired(error)) return;
    if (error instanceof ApiError && error.status === 404) {
      // Ya no existe: lo quitamos de la lista y cerramos
      boards = boards.filter((board) => board.id !== deletingId);
      deleteDialog.close();
      render();
      return;
    }
    deleteStatus.dataset.type = 'error';
    deleteStatus.textContent = messageFor(error, 'No se pudo eliminar. Inténtalo de nuevo.');
  } finally {
    deleteConfirm.disabled = false;
    deleteConfirm.textContent = 'Eliminar';
  }
});

// Cerrar al hacer clic en el fondo oscuro (no en el relleno del diálogo)
for (const dialog of [boardDialog, deleteDialog]) {
  dialog.addEventListener('mousedown', (event) => {
    const box = dialog.getBoundingClientRect();
    const outside = event.clientX < box.left || event.clientX > box.right ||
                    event.clientY < box.top || event.clientY > box.bottom;
    if (outside) dialog.close();
  });
}

// ---------- Sesión ----------
logoutButton.addEventListener('click', () => {
  clearSession();
  location.replace(PAGES.register);
});

if (!getToken()) {
  location.replace(PAGES.login);
} else {
  userName.textContent = getUser()?.name || 'Usuario';
  loadBoards();
}