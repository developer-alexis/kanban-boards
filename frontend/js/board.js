import { PAGES, DEFAULT_CARD_COLOR, HEX_COLOR } from './config.js';
import { getToken, getUser, clearSession } from './session.js';
import {
  listBoards,
  getBoard,
  addBoardMember,
  removeBoardMember,
  createColumn,
  updateColumn,
  createCard,
  updateCard,
  deleteCard,
  moveCard,
  ApiError,
} from './api.js';

const params = new URLSearchParams(window.location.search);
let boardId = Number(params.get('id')) || 1;

let state = {
  board: null,
  columns: [],
  members: [],
};

// Elementos principales
const boardTitleEl = document.getElementById('board-title');
const boardDescEl = document.getElementById('board-description');
const columnsContainer = document.getElementById('columns-container');
const metricsLinkBtn = document.getElementById('metrics-link-btn');

// Sidebar
const sidebarEl = document.getElementById('board-sidebar');
const toggleSidebarBtn = document.getElementById('toggle-sidebar-btn');
const sidebarUserNameEl = document.getElementById('sidebar-user-name');
const sidebarProjectsList = document.getElementById('sidebar-projects-list');
const sidebarLogoutBtn = document.getElementById('sidebar-logout-btn');

// Toast WIP
const wipToast = document.getElementById('wip-toast');
const wipToastMessage = document.getElementById('wip-toast-message');
const wipToastClose = document.getElementById('wip-toast-close');
const wipToastOk = document.getElementById('wip-toast-ok');

// Modal Colaboradores
const openInviteModalBtn = document.getElementById('open-invite-modal-btn');
const inviteModalBackdrop = document.getElementById('invite-modal-backdrop');
const closeInviteBtn = document.getElementById('close-invite-btn');
const inviteForm = document.getElementById('invite-form');
const inviteUserInput = document.getElementById('invite-user-input');
const inviteFeedbackMsg = document.getElementById('invite-feedback-msg');
const boardMembersList = document.getElementById('board-members-list');

// Modal Tarjeta
const cardModalBackdrop = document.getElementById('card-modal-backdrop');
const cardModalBox = document.getElementById('card-modal-box');
const cardModalHeading = document.getElementById('card-modal-heading');
const cardForm = document.getElementById('card-form');
const cardIdInput = document.getElementById('card-id-input');
const cardColumnIdInput = document.getElementById('card-column-id-input');
const cardTitleInput = document.getElementById('card-title-input');
const cardPrioritySelect = document.getElementById('card-priority-select');
const cardColorInput = document.getElementById('card-color-input');
const cardColorHex = document.getElementById('card-color-hex');
const cardDescInput = document.getElementById('card-desc-input');
const deleteCardBtn = document.getElementById('delete-card-btn');
const cancelCardBtn = document.getElementById('cancel-card-btn');

// Modal Columna
const openNewColumnBtn = document.getElementById('open-new-column-btn');
const columnModalBackdrop = document.getElementById('column-modal-backdrop');
const columnModalHeading = document.getElementById('column-modal-heading');
const columnForm = document.getElementById('column-form');
const columnIdInput = document.getElementById('column-id-input');
const columnNameInput = document.getElementById('column-name-input');
const columnWipInput = document.getElementById('column-wip-input');
const cancelColumnBtn = document.getElementById('cancel-column-btn');

if (!getToken()) {
  clearSession();
  window.location.replace(PAGES.login);
}

function normalizeHex(value) {
  const upper = String(value || DEFAULT_CARD_COLOR).trim().toUpperCase();
  return HEX_COLOR.test(upper) ? upper : DEFAULT_CARD_COLOR;
}

function showWipAlert(message) {
  wipToastMessage.textContent = message || 'No se puede realizar la acción: límite WIP alcanzado.';
  wipToast.classList.add('is-visible');
}

function hideWipAlert() {
  wipToast.classList.remove('is-visible');
}

function renderSidebarProjects(boards) {
  sidebarProjectsList.innerHTML = '';
  for (const b of boards) {
    const link = document.createElement('a');
    link.href = `${PAGES.board}?id=${b.id}`;
    link.className = `sidebar-project-item${Number(b.id) === boardId ? ' is-active' : ''}`;
    link.textContent = b.name;
    sidebarProjectsList.appendChild(link);
  }
}

function renderMembers() {
  boardMembersList.innerHTML = '';
  if (!state.members.length) {
    boardMembersList.innerHTML = '<li class="members-list__empty">No hay integrantes registrados en este tablero.</li>';
    return;
  }

  for (const member of state.members) {
    const userId = member.user_id ?? member.id;
    const li = document.createElement('li');
    li.className = 'members-list-item';

    const info = document.createElement('span');
    info.textContent = member.name ? `${member.name} (ID: ${userId})` : `Usuario #${userId}`;

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'btn-neutral-sm';
    removeBtn.textContent = 'Quitar';
    removeBtn.addEventListener('click', async () => {
      try {
        await removeBoardMember(boardId, userId);
        await loadBoardData();
      } catch (err) {
        setInviteFeedback(err.message || 'No se pudo quitar al integrante.', false);
      }
    });

    li.append(info, removeBtn);
    boardMembersList.appendChild(li);
  }
}

function setInviteFeedback(msg, isSuccess = false) {
  if (!msg) {
    inviteFeedbackMsg.classList.add('hidden');
    inviteFeedbackMsg.textContent = '';
    return;
  }
  inviteFeedbackMsg.textContent = msg;
  inviteFeedbackMsg.classList.remove('hidden');
  inviteFeedbackMsg.classList.toggle('is-success', isSuccess);
}

function renderColumns() {
  columnsContainer.innerHTML = '';

  const sortedColumns = [...state.columns].sort((a, b) => Number(a.position ?? 0) - Number(b.position ?? 0));

  sortedColumns.forEach((col, colIndex) => {
    const cards = Array.isArray(col.cards) ? col.cards : [];
    const wipLimit = Number(col.wip_limit ?? 0);
    const isFull = wipLimit > 0 && cards.length >= wipLimit;

    const colEl = document.createElement('section');
    colEl.className = 'kanban-column';
    colEl.dataset.columnId = col.id;

    // Header de columna
    const header = document.createElement('div');
    header.className = 'kanban-column__header';

    const title = document.createElement('h2');
    title.className = 'kanban-column__title';
    title.textContent = col.name;

    const wipBadge = document.createElement('span');
    wipBadge.className = `kanban-column__wip${isFull ? ' is-full' : ''}`;
    wipBadge.textContent = wipLimit > 0 ? `${cards.length}/${wipLimit}` : `${cards.length}`;

    const editColBtn = document.createElement('button');
    editColBtn.type = 'button';
    editColBtn.className = 'kanban-column__edit-btn';
    editColBtn.title = 'Editar columna';
    editColBtn.textContent = '✎';
    editColBtn.addEventListener('click', () => openColumnModal(col));

    header.append(title, wipBadge, editColBtn);

    // Cuerpo de tarjetas
    const body = document.createElement('div');
    body.className = 'kanban-column__body';

    body.addEventListener('dragover', (e) => {
      e.preventDefault();
      body.classList.add('is-drag-over');
    });

    body.addEventListener('dragleave', () => {
      body.classList.remove('is-drag-over');
    });

    body.addEventListener('drop', async (e) => {
      e.preventDefault();
      body.classList.remove('is-drag-over');
      const draggedCardId = Number(e.dataTransfer.getData('text/plain'));
      if (draggedCardId) {
        await handleMoveCard(draggedCardId, col.id);
      }
    });

    for (const card of cards) {
      const cardEl = document.createElement('article');
      cardEl.className = 'postit-card';
      cardEl.draggable = true;
      cardEl.style.backgroundColor = normalizeHex(card.color_hex ?? card.color);

      cardEl.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', String(card.id));
      });

      cardEl.addEventListener('click', () => openCardModal(col.id, card));

      const topRow = document.createElement('div');
      topRow.className = 'postit-card__top';

      const badge = document.createElement('span');
      badge.className = 'postit-card__badge';
      badge.textContent = card.priority || 'media';
      topRow.appendChild(badge);

      const cardTitle = document.createElement('h3');
      cardTitle.className = 'postit-card__title';
      cardTitle.textContent = card.title;

      const cardDesc = document.createElement('p');
      cardDesc.className = 'postit-card__desc';
      cardDesc.textContent = card.description || '';

      const actionsRow = document.createElement('div');
      actionsRow.className = 'postit-card__actions';

      if (colIndex > 0) {
        const prevCol = sortedColumns[colIndex - 1];
        const prevBtn = document.createElement('button');
        prevBtn.type = 'button';
        prevBtn.className = 'postit-move-btn';
        prevBtn.textContent = '←';
        prevBtn.title = `Mover a ${prevCol.name}`;
        prevBtn.addEventListener('click', async (e) => {
          e.stopPropagation();
          await handleMoveCard(card.id, prevCol.id);
        });
        actionsRow.appendChild(prevBtn);
      }

      if (colIndex < sortedColumns.length - 1) {
        const nextCol = sortedColumns[colIndex + 1];
        const nextBtn = document.createElement('button');
        nextBtn.type = 'button';
        nextBtn.className = 'postit-move-btn';
        nextBtn.textContent = '→';
        nextBtn.title = `Mover a ${nextCol.name}`;
        nextBtn.addEventListener('click', async (e) => {
          e.stopPropagation();
          await handleMoveCard(card.id, nextCol.id);
        });
        actionsRow.appendChild(nextBtn);
      }

      cardEl.append(topRow, cardTitle, cardDesc, actionsRow);
      body.appendChild(cardEl);
    }

    // Slot + para crear tarjeta en esta columna
    const addSlot = document.createElement('div');
    addSlot.className = 'add-card-slot';

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'add-card-circle-btn';
    addBtn.title = 'Nueva tarjeta';
    addBtn.innerHTML = '<img src="/frontend/assets/icons/plus-icon.svg" alt="Agregar tarjeta">';
    addBtn.addEventListener('click', () => openCardModal(col.id, null));

    addSlot.appendChild(addBtn);
    body.appendChild(addSlot);

    colEl.append(header, body);
    columnsContainer.appendChild(colEl);
  });
}

async function handleMoveCard(cardId, targetColumnId) {
  try {
    await moveCard(cardId, Number(targetColumnId));
    await loadBoardData();
  } catch (err) {
    if (err instanceof ApiError && err.status === 409) {
      showWipAlert(err.message || 'La columna destino alcanzó su límite WIP.');
    } else {
      showWipAlert(`Error al mover tarjeta: ${err.message}`);
    }
  }
}

function openCardModal(columnId, card = null) {
  cardColumnIdInput.value = String(columnId);

  if (card) {
    cardModalHeading.textContent = 'Editar tarjeta';
    cardIdInput.value = String(card.id);
    cardTitleInput.value = card.title || '';
    cardPrioritySelect.value = card.priority || 'media';
    const hex = normalizeHex(card.color_hex ?? card.color);
    cardColorInput.value = hex;
    cardColorHex.textContent = hex;
    cardModalBox.style.backgroundColor = hex;
    cardDescInput.value = card.description || '';
    deleteCardBtn.classList.remove('hidden');
  } else {
    cardModalHeading.textContent = 'Nueva tarjeta';
    cardIdInput.value = '';
    cardTitleInput.value = '';
    cardPrioritySelect.value = 'media';
    cardColorInput.value = DEFAULT_CARD_COLOR;
    cardColorHex.textContent = DEFAULT_CARD_COLOR;
    cardModalBox.style.backgroundColor = DEFAULT_CARD_COLOR;
    cardDescInput.value = '';
    deleteCardBtn.classList.add('hidden');
  }

  cardModalBackdrop.classList.add('is-open');
}

function closeCardModal() {
  cardModalBackdrop.classList.remove('is-open');
}

function openColumnModal(col = null) {
  if (col) {
    columnModalHeading.textContent = 'Editar columna';
    columnIdInput.value = String(col.id);
    columnNameInput.value = col.name || '';
    columnWipInput.value = String(col.wip_limit ?? 0);
  } else {
    columnModalHeading.textContent = 'Nueva columna';
    columnIdInput.value = '';
    columnNameInput.value = '';
    columnWipInput.value = '0';
  }
  columnModalBackdrop.classList.add('is-open');
}

function closeColumnModal() {
  columnModalBackdrop.classList.remove('is-open');
}

async function loadBoardData() {
  const [boardData, boardsList] = await Promise.all([
    getBoard(boardId),
    listBoards().catch(() => []),
  ]);

  state.board = boardData;
  state.columns = Array.isArray(boardData.columns) ? boardData.columns : [];
  state.members = Array.isArray(boardData.members) ? boardData.members : [];

  boardTitleEl.textContent = boardData.name || `Tablero #${boardId}`;
  boardDescEl.textContent = boardData.description || '';
  metricsLinkBtn.href = `${PAGES.metrics}?id=${boardId}`;

  renderSidebarProjects(boardsList);
  renderMembers();
  renderColumns();
}

// Eventos
toggleSidebarBtn.addEventListener('click', () => {
  sidebarEl.classList.toggle('is-collapsed');
  toggleSidebarBtn.classList.toggle('is-open');
});

sidebarLogoutBtn.addEventListener('click', () => {
  clearSession();
  window.location.replace(PAGES.login);
});

wipToastClose.addEventListener('click', hideWipAlert);
wipToastOk.addEventListener('click', hideWipAlert);

openInviteModalBtn.addEventListener('click', () => {
  setInviteFeedback('');
  inviteUserInput.value = '';
  inviteModalBackdrop.classList.add('is-open');
});

closeInviteBtn.addEventListener('click', () => {
  inviteModalBackdrop.classList.remove('is-open');
});

inviteForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const userId = Number(inviteUserInput.value);
  if (!Number.isInteger(userId) || userId <= 0) {
    setInviteFeedback('Ingresa un ID numérico de usuario válido (ej. 2).', false);
    return;
  }

  try {
    await addBoardMember(boardId, userId);
    inviteUserInput.value = '';
    setInviteFeedback('Colaborador agregado al tablero.', true);
    await loadBoardData();
  } catch (err) {
    if (err instanceof ApiError && err.status === 409) {
      setInviteFeedback('Este usuario ya forma parte del tablero.', false);
    } else if (err instanceof ApiError && err.status === 404) {
      setInviteFeedback('No se encontró un usuario con ese ID.', false);
    } else {
      setInviteFeedback(err.message || 'No se pudo agregar al usuario.', false);
    }
  }
});

cardColorInput.addEventListener('input', () => {
  const hex = normalizeHex(cardColorInput.value);
  cardColorHex.textContent = hex;
  cardModalBox.style.backgroundColor = hex;
});

cancelCardBtn.addEventListener('click', closeCardModal);

cardForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = cardIdInput.value ? Number(cardIdInput.value) : null;
  const columnId = Number(cardColumnIdInput.value);
  const payload = {
    title: cardTitleInput.value.trim(),
    description: cardDescInput.value.trim(),
    priority: cardPrioritySelect.value,
    color_hex: normalizeHex(cardColorInput.value),
  };

  if (!payload.title) return;

  try {
    if (id) {
      await updateCard(id, payload);
    } else {
      await createCard(columnId, payload);
    }
    closeCardModal();
    await loadBoardData();
  } catch (err) {
    if (err instanceof ApiError && err.status === 409) {
      closeCardModal();
      showWipAlert(err.message || 'La columna alcanzó su límite WIP.');
    } else {
      showWipAlert(`Error al guardar tarjeta: ${err.message}`);
    }
  }
});

deleteCardBtn.addEventListener('click', async () => {
  const id = Number(cardIdInput.value);
  if (!id) return;

  try {
    await deleteCard(id);
    closeCardModal();
    await loadBoardData();
  } catch (err) {
    showWipAlert(`No se pudo eliminar la tarjeta: ${err.message}`);
  }
});

openNewColumnBtn.addEventListener('click', () => openColumnModal(null));
cancelColumnBtn.addEventListener('click', closeColumnModal);

columnForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = columnIdInput.value ? Number(columnIdInput.value) : null;
  const wipRaw = Number(columnWipInput.value);
  const payload = {
    name: columnNameInput.value.trim(),
    position: state.columns.length,
    wip_limit: wipRaw > 0 ? wipRaw : null,
  };

  if (!payload.name) return;

  try {
    if (id) {
      const existing = state.columns.find((c) => Number(c.id) === id);
      if (existing) payload.position = Number(existing.position ?? 0);
      await updateColumn(id, payload);
    } else {
      await createColumn(boardId, payload);
    }
    closeColumnModal();
    await loadBoardData();
  } catch (err) {
    showWipAlert(`Error al guardar columna: ${err.message}`);
  }
});

// Inicializar
const currentUser = getUser();
if (currentUser?.name) {
  sidebarUserNameEl.textContent = currentUser.name;
}

loadBoardData().catch((err) => {
  boardTitleEl.textContent = 'Error al cargar el tablero';
  boardDescEl.textContent = err.message;
});