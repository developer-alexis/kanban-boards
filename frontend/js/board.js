// =========================================================
// board.js — Vista principal del tablero Kanban (board.html)
// Se abre como board.html?id=<id del tablero>.
// =========================================================
import { PAGES, LIMITS, HEX_COLOR, DEFAULT_CARD_COLOR } from './config.js';
import { isLoggedIn, getUser } from './session.js';
import {
  ApiError,
  getBoard,
  listBoards,
  createColumn,
  updateColumn,
  createCard,
  updateCard,
  deleteCard,
  moveCard,
  assignCard,
  unassignCard,
  addBoardMember,
  searchUsers,
} from './api.js';

// ---------- Constantes ----------
const ICONS = Object.freeze({
  plus: 'assets/icons/plus-icon.svg',
  profile: 'assets/icons/account-profile-icon.svg',
  edit: 'assets/icons/edit-icon.svg',
});

// Columnas que se crean cuando el tablero llega vacío
const DEFAULT_COLUMNS = Object.freeze([
  { name: 'Por hacer', wip_limit: null },
  { name: 'En progreso', wip_limit: 5 },
  { name: 'Hecho', wip_limit: null },
]);

const TOAST_MS = 5000;

const ARROW_ICON = `
  <svg viewBox="0 0 54 54" fill="none" stroke="currentColor" stroke-width="4"
       stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="27" cy="27" r="25"/><path d="M17 27h20M28 18l9 9-9 9"/>
  </svg>`;

// ---------- Estado ----------
const state = {
  boardId: null,
  columns: [],      // [{ ...column, cards: [...] }] ordenadas por position
  members: [],      // [{ id, name, email }]
  otherBoards: [],
  sidebarOpen: false,
  draggingCardId: null,
  cardModal: null,  // { mode, columnId, cardId, initialAssignee, initialColumnId }
};

// ---------- Referencias al DOM ----------
const $ = (id) => document.getElementById(id);
const dom = {
  title: $('board-title'),
  description: $('board-description'),
  workspace: $('workspace'),
  sidebar: $('sidebar'),
  userName: $('sidebar-user-name'),
  otherBoardsToggle: $('other-boards-toggle'),
  otherBoards: $('other-boards'),
  addMemberButton: $('add-member-button'),
  columns: $('columns'),
  state: $('board-state'),
  metricsLink: $('metrics-link'),
  toasts: $('toast-region'),

  columnModal: $('column-modal'),
  columnForm: $('column-form'),
  columnName: $('column-name'),
  columnNameError: $('column-name-error'),
  columnWip: $('column-wip'),
  columnWipError: $('column-wip-error'),
  columnPositions: $('column-position-options'),
  columnStatus: $('column-status'),

  cardModal: $('card-modal'),
  cardForm: $('card-form'),
  cardModalTitle: $('card-modal-title'),
  cardTitle: $('card-title'),
  cardTitleError: $('card-title-error'),
  cardPriority: $('card-priority'),
  cardAssignee: $('card-assignee'),
  cardColumnField: $('card-column-field'),
  cardColumn: $('card-column'),
  cardColor: $('card-color'),
  cardDescription: $('card-description'),
  cardStatus: $('card-status'),
  cardDelete: $('card-delete'),

  memberModal: $('member-modal'),
  memberForm: $('member-form'),
  memberQuery: $('member-query'),
  memberStatus: $('member-status'),
  memberList: $('member-list'),

  confirmModal: $('confirm-modal'),
  confirmText: $('confirm-text'),
};

// ---------- Utilidades ----------

/** Crea un elemento sin usar innerHTML (el texto del usuario nunca se interpreta como HTML). */
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child === undefined || child === null || child === false) continue;
    node.append(child);
  }
  return node;
}

/** Convierte un SVG fijo (escrito aquí, nunca del usuario) en un elemento. */
function svgIcon(markup) {
  const template = document.createElement('template');
  template.innerHTML = markup.trim();
  return template.content.firstElementChild;
}

const sortByPosition = (items) => [...items].sort((a, b) => a.position - b.position || a.id - b.id);
const memberById = (id) => state.members.find((member) => member.id === id);
const columnById = (id) => state.columns.find((column) => column.id === id);

function findCard(cardId) {
  for (const column of state.columns) {
    const card = column.cards.find((item) => item.id === cardId);
    if (card) return { card, column };
  }
  return null;
}

/** true si el texto sobre ese color debe ser blanco. */
function isDarkColor(hex) {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex ?? '');
  if (!match) return false;
  const value = parseInt(match[1], 16);
  const r = value >> 16;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return (r * 299 + g * 587 + b * 114) / 1000 < 140;
}

function paintNote(node, hex) {
  node.style.setProperty('--note-color', hex);
  node.style.setProperty('--note-text', isDarkColor(hex) ? '#FFFFFF' : '#000000');
}

function wipMessage(column) {
  if (!column) return 'La columna alcanzó su límite WIP.';
  return `La columna «${column.name}» alcanzó su límite WIP (${column.wip_limit}). Termina o mueve alguna tarjeta antes de agregar otra.`;
}

/** Traduce un error de la API a un mensaje para el usuario. */
function errorMessage(err, { conflict, notFound } = {}) {
  if (!(err instanceof ApiError)) return 'Ocurrió un error inesperado.';
  switch (err.status) {
    case 0:
      return 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';
    case 400:
      return `Datos no válidos: ${err.message}`;
    case 404:
      return notFound ?? 'El elemento ya no existe. Se actualizó el tablero.';
    case 409:
      return conflict ?? 'La operación entra en conflicto con el estado actual del tablero.';
    default:
      return err.status >= 500 ? 'Error del servidor. Inténtalo más tarde.' : err.message;
  }
}

function toast(message, type = 'error') {
  const node = el('div', { class: `toast toast-${type}`, role: type === 'error' ? 'alert' : 'status' }, message);
  dom.toasts.append(node);
  setTimeout(() => node.remove(), TOAST_MS);
}

function setStatus(node, message, type = 'error') {
  node.textContent = message;
  if (message) node.dataset.type = type;
  else delete node.dataset.type;
}

function setFieldError(input, errorNode, message) {
  errorNode.textContent = message;
  if (message) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
}

function setBusy(form, busy) {
  form.setAttribute('aria-busy', String(busy));
  form.querySelectorAll('button').forEach((button) => { button.disabled = busy; });
}

function showState(message, { retry = false, dashboard = false } = {}) {
  dom.state.replaceChildren(
    el('p', {}, message),
    (retry || dashboard) && el(
      'div',
      { class: 'board-state-actions' },
      retry && el('button', { type: 'button', class: 'button button-primary', dataset: { action: 'retry' } }, 'Reintentar'),
      dashboard && el('a', { class: 'button button-secondary', href: PAGES.dashboard }, 'Volver a mis tableros'),
    ),
  );
  dom.state.hidden = false;
}

function hideState() {
  dom.state.hidden = true;
  dom.state.replaceChildren();
}

/** Pregunta de confirmación (devuelve una promesa con true/false). */
function confirmAction(message) {
  return new Promise((resolve) => {
    dom.confirmText.textContent = message;
    dom.confirmModal.returnValue = '';
    dom.confirmModal.addEventListener('close', () => resolve(dom.confirmModal.returnValue === 'ok'), { once: true });
    dom.confirmModal.showModal();
  });
}

// ---------- Carga del tablero ----------
async function loadBoard() {
  showState('Cargando tablero…');
  try {
    let board = await getBoard(state.boardId);
    if (!board.columns?.length) {
      // Tablero nuevo: se crean las 3 columnas por defecto
      for (const [position, column] of DEFAULT_COLUMNS.entries()) {
        await createColumn(state.boardId, { ...column, position });
      }
      board = await getBoard(state.boardId);
    }
    applyBoard(board);
    hideState();
  } catch (err) {
    if (err.status === 401) return; // api.js ya redirige al login
    showState(
      errorMessage(err, { notFound: 'El tablero no existe o no formas parte de él.' }),
      { retry: err.status !== 404, dashboard: true },
    );
  }
}

async function reloadBoard() {
  applyBoard(await getBoard(state.boardId));
}

function applyBoard(board) {
  state.members = board.members ?? [];
  state.columns = sortByPosition(board.columns ?? []).map((column) => ({
    ...column,
    cards: sortByPosition(column.cards ?? []),
  }));

  dom.title.textContent = board.name;
  dom.title.title = board.name;
  dom.description.textContent = board.description ?? '';
  dom.description.title = board.description ?? '';
  document.title = `${board.name} · Kanban boards`;

  renderColumns();
  renderMembers();
}

async function loadOtherBoards() {
  try {
    const boards = await listBoards();
    state.otherBoards = boards.filter((board) => board.id !== state.boardId);
  } catch {
    state.otherBoards = [];
  }
  renderOtherBoards();
}

// ---------- Render: columnas y tarjetas ----------
function renderColumns() {
  // Se conserva el scroll vertical de cada columna al volver a dibujar
  const scrolls = new Map(
    [...dom.columns.querySelectorAll('.column-body')].map((node) => [node.dataset.columnId, node.scrollTop]),
  );

  const fragment = document.createDocumentFragment();
  state.columns.forEach((column, index) => fragment.append(buildColumn(column, index)));
  fragment.append(buildAddColumnTile());
  dom.columns.replaceChildren(fragment);

  dom.columns.querySelectorAll('.column-body').forEach((node) => {
    node.scrollTop = scrolls.get(node.dataset.columnId) ?? 0;
  });
}

function buildSidebarToggle() {
  const label = state.sidebarOpen ? 'Cerrar panel de perfil' : 'Abrir panel de perfil';
  const button = el('button', {
    type: 'button',
    class: 'icon-button',
    dataset: { action: 'toggle-sidebar' },
    'aria-controls': 'sidebar',
    'aria-expanded': String(state.sidebarOpen),
    'aria-label': label,
  });
  button.append(svgIcon(ARROW_ICON));
  return el('div', { class: 'icon-tile' }, button);
}

function buildColumn(column, index) {
  const count = column.cards.length;
  const limited = column.wip_limit !== null && column.wip_limit !== undefined;
  const full = limited && count >= column.wip_limit;

  const title = el(
    'h2',
    { class: 'column-title', title: limited ? `${column.name} — WIP ${count} de ${column.wip_limit}` : column.name },
    column.name,
    limited && el('span', { class: `column-wip${full ? ' is-full' : ''}` }, ` ${count}/${column.wip_limit}`),
  );

  const cards = el('div', { class: 'column-cards' }, column.cards.map(buildCard));
  cards.append(
    el(
      'div',
      { class: 'column-add-card' },
      el(
        'button',
        {
          type: 'button',
          class: 'icon-button',
          dataset: { action: 'add-card', columnId: column.id },
          'aria-label': `Agregar tarjeta en ${column.name}`,
        },
        el('img', { src: ICONS.plus, alt: '' }),
      ),
    ),
  );

  return el(
    'section',
    { class: 'board-column', dataset: { columnId: column.id }, 'aria-label': column.name },
    el('header', { class: 'column-header' }, index === 0 && buildSidebarToggle(), title),
    el('div', { class: 'column-body', dataset: { columnId: column.id } }, cards),
  );
}

function buildAddColumnTile() {
  return el(
    'div',
    { class: 'board-add-column' },
    el(
      'div',
      { class: 'column-header' },
      el(
        'button',
        { type: 'button', class: 'icon-button', dataset: { action: 'add-column' }, 'aria-label': 'Crear columna' },
        el('img', { src: ICONS.plus, alt: '' }),
      ),
    ),
  );
}

function buildCard(card) {
  const assignees = (card.assignees ?? []).map(memberById).filter(Boolean);
  const color = card.color_hex || DEFAULT_CARD_COLOR;

  const assignee = el(
    'div',
    { class: 'note-card-assignee' },
    el('span', {}, 'Asignado a'),
    assignees.length
      ? assignees.map((member) => [
        el('img', { class: 'note-card-avatar', src: ICONS.profile, alt: '' }),
        el('span', { class: 'note-card-assignee-name' }, member.name),
      ])
      : el('span', { class: 'note-card-assignee-name' }, '—'),
  );

  const node = el(
    'article',
    {
      class: 'note-card',
      draggable: 'true',
      dataset: { cardId: card.id, dark: isDarkColor(color) },
      title: card.priority ? `Prioridad ${card.priority}` : null,
    },
    el(
      'button',
      {
        type: 'button',
        class: 'note-card-edit',
        dataset: { action: 'edit-card', cardId: card.id },
        'aria-label': `Editar tarjeta ${card.title}`,
      },
      el('img', { src: ICONS.edit, alt: '' }),
    ),
    el('div', { class: 'note-card-title' }, card.title),
    assignee,
    card.description && el('div', { class: 'note-card-description' }, card.description),
  );
  paintNote(node, color);
  return node;
}

// ---------- Panel lateral ----------
function setSidebar(open) {
  state.sidebarOpen = open;
  dom.workspace.classList.toggle('is-sidebar-open', open);
  dom.sidebar.inert = !open;
  const toggle = dom.columns.querySelector('[data-action="toggle-sidebar"]');
  if (toggle) {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Cerrar panel de perfil' : 'Abrir panel de perfil');
  }
}

function renderOtherBoards() {
  if (!state.otherBoards.length) {
    dom.otherBoards.replaceChildren(el('li', { class: 'sidebar-empty' }, 'No participas en otros tableros'));
    return;
  }
  dom.otherBoards.replaceChildren(
    ...state.otherBoards.map((board) => el(
      'li',
      {},
      el('a', { class: 'sidebar-link', href: `${PAGES.board}?id=${board.id}`, title: board.name }, board.name),
    )),
  );
}

function renderMembers() {
  dom.memberList.replaceChildren(
    ...state.members.map((member) => el('li', { class: 'member-item', title: member.email ?? null }, member.name)),
  );
}

// ---------- Modal: crear columna ----------
function openColumnModal() {
  dom.columnForm.reset();
  setFieldError(dom.columnName, dom.columnNameError, '');
  setFieldError(dom.columnWip, dom.columnWipError, '');
  setStatus(dom.columnStatus, '');

  const option = (value, text, checked = false) => el(
    'label',
    { class: 'radio-option' },
    el('input', { type: 'radio', name: 'column-position', value, checked }),
    el('span', {}, text),
  );
  dom.columnPositions.replaceChildren(
    option('end', 'Al final (por defecto)', true),
    ...state.columns.map((column, index) => option(index, `Antes de “${column.name}”`)),
  );

  dom.columnModal.showModal();
  dom.columnName.focus();
}

async function onColumnSubmit(event) {
  event.preventDefault();
  setStatus(dom.columnStatus, '');

  const name = dom.columnName.value.trim();
  let nameError = '';
  if (!name) nameError = 'El nombre de la columna es obligatorio.';
  else if (name.length > LIMITS.columnName) nameError = `Máximo ${LIMITS.columnName} caracteres.`;
  setFieldError(dom.columnName, dom.columnNameError, nameError);

  // Vacío o 0 = sin límite (la API usa null)
  let wipLimit = null;
  let wipError = '';
  const rawWip = dom.columnWip.value.trim();
  if (rawWip !== '') {
    const number = Number(rawWip);
    if (!Number.isInteger(number) || number < 0) wipError = 'Escribe un número entero (0 = sin límite).';
    else if (number >= LIMITS.wipLimitMin) wipLimit = number;
  }
  setFieldError(dom.columnWip, dom.columnWipError, wipError);
  if (nameError || wipError) return;

  const chosen = dom.columnForm.elements['column-position'].value;
  const insertAt = chosen === 'end' ? state.columns.length : Number(chosen);

  setBusy(dom.columnForm, true);
  try {
    const created = await createColumn(state.boardId, { name, position: insertAt, wip_limit: wipLimit });
    await placeNewColumn(created, insertAt);
    await reloadBoard();
    dom.columnModal.close();
  } catch (err) {
    setStatus(dom.columnStatus, errorMessage(err));
    reloadBoard().catch(() => {});
  } finally {
    setBusy(dom.columnForm, false);
  }
}

/**
 * Deja las posiciones de las columnas como 0..n-1 con la nueva en el lugar elegido.
 * Funciona igual si el servidor recorre las demás columnas por su cuenta o no.
 */
async function placeNewColumn(created, insertAt) {
  const oldCount = state.columns.length;
  if (created.position === insertAt && insertAt >= oldCount) return; // quedó al final, nada que ajustar

  const fresh = await getBoard(state.boardId);
  const byId = new Map((fresh.columns ?? []).map((column) => [column.id, column]));

  const orderedIds = state.columns.map((column) => column.id);
  orderedIds.splice(Math.min(insertAt, orderedIds.length), 0, created.id);
  // Columnas que otro usuario agregó mientras tanto: al final
  for (const id of byId.keys()) if (!orderedIds.includes(id)) orderedIds.push(id);

  let index = 0;
  for (const id of orderedIds) {
    const column = byId.get(id);
    if (!column) continue; // la borraron en otro lado
    if (column.position !== index) {
      await updateColumn(column.id, {
        name: column.name,
        position: index,
        wip_limit: column.wip_limit ?? null,
        color_hex: column.color_hex ?? null,
      });
    }
    index += 1;
  }
}

// ---------- Modal: tarjeta (crear / editar) ----------
function openCardModal({ columnId, card = null }) {
  const editing = card !== null;
  const initialAssignee = card?.assignees?.[0] ?? null;
  state.cardModal = {
    mode: editing ? 'edit' : 'create',
    columnId,
    cardId: card?.id ?? null,
    initialAssignee,
    initialColumnId: columnId,
  };

  dom.cardForm.reset();
  setFieldError(dom.cardTitle, dom.cardTitleError, '');
  setStatus(dom.cardStatus, '');
  dom.cardModalTitle.textContent = editing ? 'Editar tarjeta' : 'Nueva tarjeta';

  dom.cardTitle.value = card?.title ?? '';
  dom.cardDescription.value = card?.description ?? '';
  dom.cardPriority.value = card?.priority ?? '';

  dom.cardAssignee.replaceChildren(
    el('option', { value: '' }, 'Sin asignar'),
    ...state.members.map((member) => el('option', { value: member.id }, member.name)),
  );
  dom.cardAssignee.value = initialAssignee ? String(initialAssignee) : '';

  // Solo al editar: permite cambiar de columna sin arrastrar (teclado / pantallas táctiles)
  dom.cardColumnField.hidden = !editing;
  dom.cardColumn.replaceChildren(...state.columns.map((column) => el('option', { value: column.id }, column.name)));
  dom.cardColumn.value = String(columnId);

  dom.cardDelete.hidden = !editing;

  const color = (card?.color_hex ?? DEFAULT_CARD_COLOR).toLowerCase();
  dom.cardColor.value = color;
  paintNote(dom.cardModal, color);

  dom.cardModal.showModal();
  dom.cardTitle.focus();
}

async function onCardSubmit(event) {
  event.preventDefault();
  setStatus(dom.cardStatus, '');
  const modal = state.cardModal;

  const title = dom.cardTitle.value.trim();
  let titleError = '';
  if (!title) titleError = 'El título es obligatorio.';
  else if (title.length > LIMITS.cardTitle) titleError = `Máximo ${LIMITS.cardTitle} caracteres.`;
  setFieldError(dom.cardTitle, dom.cardTitleError, titleError);

  const color = dom.cardColor.value.toUpperCase();
  if (!HEX_COLOR.test(color)) {
    setStatus(dom.cardStatus, 'El color no es válido.');
    return;
  }
  if (titleError) return;

  const payload = {
    title,
    description: dom.cardDescription.value.trim() || null,
    priority: dom.cardPriority.value || null,
    color_hex: color,
  };
  const wantedAssignee = dom.cardAssignee.value ? Number(dom.cardAssignee.value) : null;

  setBusy(dom.cardForm, true);
  try {
    let cardId = modal.cardId;
    if (modal.mode === 'create') {
      const created = await createCard(modal.columnId, payload); // 409 si el WIP está lleno
      cardId = created.id;
    } else {
      await updateCard(cardId, payload);
    }

    // La asignación solo se toca si el usuario la cambió
    if (wantedAssignee !== modal.initialAssignee) {
      if (modal.initialAssignee) await unassignCard(cardId, modal.initialAssignee);
      if (wantedAssignee) await assignCard(cardId, wantedAssignee);
    }

    const wantedColumn = Number(dom.cardColumn.value);
    if (modal.mode === 'edit' && wantedColumn !== modal.initialColumnId) {
      await moveCard(cardId, wantedColumn); // 409 si el WIP del destino está lleno
    }

    await reloadBoard();
    dom.cardModal.close();
  } catch (err) {
    const destination = modal.mode === 'create' ? columnById(modal.columnId) : columnById(Number(dom.cardColumn.value));
    setStatus(dom.cardStatus, errorMessage(err, { conflict: wipMessage(destination) }));
    reloadBoard().catch(() => {}); // por si algo sí se guardó antes del error
  } finally {
    setBusy(dom.cardForm, false);
  }
}

async function onCardDelete() {
  const modal = state.cardModal;
  const found = findCard(modal.cardId);
  const confirmed = await confirmAction(`¿Eliminar la tarjeta «${found?.card.title ?? ''}»? Esta acción no se puede deshacer.`);
  if (!confirmed) return;

  setBusy(dom.cardForm, true);
  try {
    await deleteCard(modal.cardId);
    await reloadBoard();
    dom.cardModal.close();
  } catch (err) {
    setStatus(dom.cardStatus, errorMessage(err));
    reloadBoard().catch(() => {});
  } finally {
    setBusy(dom.cardForm, false);
  }
}

// ---------- Modal: agregar usuario ----------
function openMemberModal() {
  dom.memberForm.reset();
  setStatus(dom.memberStatus, '');
  renderMembers();
  dom.memberModal.showModal();
  dom.memberQuery.focus();
}

/** Solo acepta coincidencias exactas de e-mail o nombre, para no agregar a la persona equivocada. */
function pickUser(results, query) {
  const wanted = query.toLowerCase();
  const byEmail = results.filter((user) => user.email?.toLowerCase() === wanted);
  if (byEmail.length === 1) return { user: byEmail[0] };
  const byName = results.filter((user) => user.name?.toLowerCase() === wanted);
  if (byName.length === 1) return { user: byName[0] };
  if (byName.length > 1) return { ambiguous: true };
  return {};
}

async function onMemberSubmit(event) {
  event.preventDefault();
  const query = dom.memberQuery.value.trim();
  if (!query) {
    setStatus(dom.memberStatus, 'Escribe un e-mail o un nombre de usuario.');
    return;
  }

  setBusy(dom.memberForm, true);
  setStatus(dom.memberStatus, 'Buscando…', 'info');
  let phase = 'search';
  try {
    const { user, ambiguous } = pickUser(await searchUsers(query), query);
    if (ambiguous) {
      setStatus(dom.memberStatus, 'Hay varios usuarios con ese nombre. Usa su e-mail.');
      return;
    }
    if (!user) {
      setStatus(dom.memberStatus, 'No se encontró ningún usuario con ese e-mail o nombre.');
      return;
    }
    if (state.members.some((member) => member.id === user.id)) {
      setStatus(dom.memberStatus, `${user.name} ya es participante de este tablero.`);
      return;
    }

    phase = 'add';
    await addBoardMember(state.boardId, user.id);
    state.members = [...state.members, user];
    renderMembers();
    renderColumns();
    dom.memberForm.reset();
    setStatus(dom.memberStatus, `${user.name} se agregó al tablero.`, 'success');
  } catch (err) {
    const missingEndpoint = phase === 'search' && (err.status === 404 || err.status === 405);
    setStatus(
      dom.memberStatus,
      missingEndpoint
        ? 'La búsqueda de usuarios todavía no está disponible en el servidor.'
        : errorMessage(err, { notFound: 'El usuario o el tablero ya no existe.' }),
    );
  } finally {
    setBusy(dom.memberForm, false);
  }
}

// ---------- Arrastrar y soltar ----------
function clearDropTargets() {
  dom.columns.querySelectorAll('.is-drop-target').forEach((node) => node.classList.remove('is-drop-target'));
}

function onDragStart(event) {
  const node = event.target instanceof Element ? event.target.closest('.note-card') : null;
  if (!node) return;
  state.draggingCardId = Number(node.dataset.cardId);
  node.classList.add('is-dragging');
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', node.dataset.cardId);
}

function onDragEnd(event) {
  event.target.classList?.remove('is-dragging');
  state.draggingCardId = null;
  clearDropTargets();
}

function onDragOver(event) {
  if (state.draggingCardId === null) return;
  const body = event.target instanceof Element ? event.target.closest('.column-body') : null;
  if (!body) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'move';
  if (!body.classList.contains('is-drop-target')) {
    clearDropTargets();
    body.classList.add('is-drop-target');
  }
}

function onDragLeave(event) {
  const body = event.target instanceof Element ? event.target.closest('.column-body') : null;
  if (body && !body.contains(event.relatedTarget)) body.classList.remove('is-drop-target');
}

async function onDrop(event) {
  const body = event.target instanceof Element ? event.target.closest('.column-body') : null;
  if (!body || state.draggingCardId === null) return;
  event.preventDefault();
  clearDropTargets();

  const cardId = state.draggingCardId;
  const destination = columnById(Number(body.dataset.columnId));
  const source = findCard(cardId);
  if (!destination || !source) return;

  // Si se suelta sobre otra tarjeta, ocupa su lugar; si no, va al final
  const targetNode = event.target.closest('.note-card');
  let position;
  if (targetNode && Number(targetNode.dataset.cardId) !== cardId) {
    position = destination.cards.findIndex((card) => card.id === Number(targetNode.dataset.cardId));
    if (position < 0) position = undefined;
  } else if (source.column.id === destination.id) {
    return; // soltada en su misma columna sin cambiar de lugar
  }

  try {
    await moveCard(cardId, destination.id, position);
  } catch (err) {
    // 409 = la columna destino ya llegó a su límite WIP: la tarjeta no se mueve
    toast(errorMessage(err, { conflict: wipMessage(destination) }));
  }
  try {
    await reloadBoard();
  } catch (err) {
    toast(errorMessage(err));
  }
}

// ---------- Eventos ----------
function wireEvents() {
  dom.columns.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    const { action, columnId, cardId } = target.dataset;
    if (action === 'toggle-sidebar') setSidebar(!state.sidebarOpen);
    else if (action === 'add-column') openColumnModal();
    else if (action === 'add-card') openCardModal({ columnId: Number(columnId) });
    else if (action === 'edit-card') {
      const found = findCard(Number(cardId));
      if (found) openCardModal({ columnId: found.column.id, card: found.card });
    }
  });

  dom.columns.addEventListener('dragstart', onDragStart);
  dom.columns.addEventListener('dragend', onDragEnd);
  dom.columns.addEventListener('dragover', onDragOver);
  dom.columns.addEventListener('dragleave', onDragLeave);
  dom.columns.addEventListener('drop', onDrop);

  dom.state.addEventListener('click', (event) => {
    if (event.target.closest('[data-action="retry"]')) loadBoard();
  });

  dom.otherBoardsToggle.addEventListener('click', () => {
    const expanded = dom.otherBoardsToggle.getAttribute('aria-expanded') === 'true';
    dom.otherBoardsToggle.setAttribute('aria-expanded', String(!expanded));
    dom.otherBoards.hidden = expanded;
  });
  dom.addMemberButton.addEventListener('click', openMemberModal);

  dom.columnForm.addEventListener('submit', onColumnSubmit);
  dom.cardForm.addEventListener('submit', onCardSubmit);
  dom.cardDelete.addEventListener('click', onCardDelete);
  dom.memberForm.addEventListener('submit', onMemberSubmit);

  // El color de la nota se actualiza mientras el usuario lo escoge
  dom.cardColor.addEventListener('input', () => paintNote(dom.cardModal, dom.cardColor.value));

  document.querySelectorAll('[data-close-dialog]').forEach((button) => {
    button.addEventListener('click', () => button.closest('dialog').close());
  });
}

// ---------- Arranque ----------
function readBoardId() {
  const params = new URLSearchParams(location.search);
  const id = Number(params.get('id') ?? params.get('boardId') ?? params.get('board'));
  return Number.isInteger(id) && id >= 1 ? id : null;
}

async function init() {
  if (!isLoggedIn()) {
    location.replace(PAGES.login);
    return;
  }

  state.boardId = readBoardId();
  dom.userName.textContent = getUser()?.name ?? 'Usuario';
  wireEvents();

  if (state.boardId === null) {
    dom.title.textContent = 'Tablero';
    showState('No se indicó qué tablero abrir.', { dashboard: true });
    return;
  }

  dom.metricsLink.href = `${PAGES.metrics}?id=${state.boardId}`;
  loadOtherBoards();
  await loadBoard();
}

init();