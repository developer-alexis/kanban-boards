const API_BASE = 'http://localhost:8080';

const PRIORITY_COLORS = {
  alta: '#fca5a5',
  media: '#fde047',
  baja: '#86efac'
};

const state = {
  boardId: Number(new URLSearchParams(window.location.search).get('id')) || 1,
  board: null,
  boards: [],
  columns: [],
  members: [],
  draggedCardId: null
};

function getToken() {
  return localStorage.getItem('kanban.token') || localStorage.getItem('token');
}

function getSavedUser() {
  try {
    const raw = localStorage.getItem('kanban.user') || localStorage.getItem('kanban_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function apiFetch(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (res.status === 401) {
    localStorage.removeItem('kanban.token');
    localStorage.removeItem('token');
    window.location.href = '/frontend/login.html';
    throw new Error('Sesión expirada o no autorizada');
  }

  let data = null;
  const type = res.headers.get('content-type') || '';
  if (type.includes('application/json')) {
    data = await res.json();
  }

  if (!res.ok) {
    const err = new Error((data && (data.error || data.message)) || `Error HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }

  return data;
}

function showWipToast(message) {
  const toast = document.getElementById('wip-toast');
  const msgEl = document.getElementById('wip-toast-message');
  if (!toast || !msgEl) return;
  msgEl.textContent = message;
  toast.hidden = false;
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    toast.hidden = true;
  }, 4500);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderSidebar(currentUser = null) {
  const user = currentUser || getSavedUser();
  const userNameEl = document.getElementById('sidebar-user-name');
  if (userNameEl) userNameEl.textContent = user?.name || 'Usuario';

  const listEl = document.getElementById('sidebar-projects-list');
  if (!listEl) return;

  listEl.innerHTML = state.boards
    .map(
      (b) => `
      <li>
        <a href="/frontend/board.html?id=${b.id}" class="sidebar-project-link ${Number(b.id) === state.boardId ? 'is-active' : ''}">
          ${escapeHtml(b.name)}
        </a>
      </li>`
    )
    .join('');
}

function renderBoard() {
  const titleEl = document.getElementById('board-title');
  const descEl = document.getElementById('board-description');
  const metricsBtn = document.getElementById('metrics-link-btn');

  if (titleEl) titleEl.textContent = state.board?.name || 'Tablero Kanban';
  if (descEl) descEl.textContent = state.board?.description || '';
  if (metricsBtn) metricsBtn.href = `/frontend/metrics.html?id=${state.boardId}`;

  const container = document.getElementById('columns-container');
  if (!container) return;

  container.innerHTML = state.columns
    .map((col, colIdx) => {
      const cards = col.cards || [];
      const hasLimit = Number(col.wip_limit) > 0;
      const isFull = hasLimit && cards.length >= Number(col.wip_limit);
      const wipLabel = hasLimit ? `${cards.length}/${col.wip_limit}` : `${cards.length}`;

      const cardsHtml = cards
        .map((card) => {
          const bgColor = card.color || PRIORITY_COLORS[card.priority] || PRIORITY_COLORS.media;
          const prevCol = state.columns[colIdx - 1];
          const nextCol = state.columns[colIdx + 1];

          return `
            <article class="kanban-card" draggable="true" data-card-id="${card.id}" data-column-id="${col.id}" style="background-color: ${bgColor};">
              <div class="kanban-card__top">
                <h3 class="kanban-card__title">${escapeHtml(card.title)}</h3>
                <span class="kanban-card__badge">${escapeHtml(card.priority || 'media')}</span>
              </div>
              ${card.description ? `<p class="kanban-card__desc">${escapeHtml(card.description)}</p>` : ''}
              <div class="kanban-card__actions">
                <div>
                  <button type="button" class="card-mini-btn" data-action="move-left" data-card-id="${card.id}" data-target-col="${prevCol ? prevCol.id : ''}" ${!prevCol ? 'disabled' : ''} title="Mover a la izquierda">◀</button>
                  <button type="button" class="card-mini-btn" data-action="move-right" data-card-id="${card.id}" data-target-col="${nextCol ? nextCol.id : ''}" ${!nextCol ? 'disabled' : ''} title="Mover a la derecha">▶</button>
                </div>
                <div>
                  <button type="button" class="card-mini-btn" data-action="edit-card" data-card-id="${card.id}" data-column-id="${col.id}">Editar</button>
                  <button type="button" class="card-mini-btn" data-action="delete-card" data-card-id="${card.id}" data-column-id="${col.id}">✕</button>
                </div>
              </div>
            </article>
          `;
        })
        .join('');

      return `
        <section class="kanban-column" data-column-id="${col.id}">
          <header class="kanban-column__header">
            <div class="kanban-column__title-wrap">
              <h2 class="kanban-column__title">${escapeHtml(col.name)}</h2>
              <span class="kanban-column__wip ${isFull ? 'is-full' : ''}">${wipLabel}</span>
            </div>
            <button type="button" class="kanban-column__edit-btn" data-action="edit-column" data-column-id="${col.id}" title="Editar columna">
              <img src="/frontend/assets/icons/settings-icon.svg" alt="Editar columna" width="16" height="16">
            </button>
          </header>
          <div class="kanban-column__body" data-drop-column="${col.id}">
            ${cardsHtml}
            <button type="button" class="add-card-btn" data-action="new-card" data-column-id="${col.id}">+ Nueva tarjeta</button>
          </div>
        </section>
      `;
    })
    .join('');
}

async function reloadBoardData() {
  const boardData = await apiFetch(`/boards/${state.boardId}`);
  state.board = boardData;
  state.columns = Array.isArray(boardData.columns) ? boardData.columns : [];
  state.members = Array.isArray(boardData.members) ? boardData.members : [];
  renderBoard();
}

async function moveCardToColumn(cardId, targetColumnId) {
  try {
    await apiFetch(`/cards/${cardId}/move`, {
      method: 'POST',
      body: JSON.stringify({ to_column_id: Number(targetColumnId) })
    });
    await reloadBoardData();
  } catch (err) {
    if (err.status === 409) {
      showWipToast(err.message || 'La columna destino alcanzó su límite WIP.');
    } else {
      showWipToast(err.message || 'No se pudo mover la tarjeta.');
    }
  }
}

/* =========================================================
   Modal Invitar Colaborador (Conectado directo a la API)
   ========================================================= */
function resetInviteModalState() {
  const input = document.getElementById('invite-user-input');
  const bar = document.querySelector('.invite-bar');
  const errorBox = document.getElementById('invite-error-msg');
  if (input) input.value = '';
  if (bar) bar.classList.remove('has-error');
  if (errorBox) {
    errorBox.textContent = '';
    errorBox.hidden = true;
  }
}

function showInviteError(message) {
  const bar = document.querySelector('.invite-bar');
  const errorBox = document.getElementById('invite-error-msg');
  if (bar) bar.classList.add('has-error');
  if (errorBox) {
    errorBox.textContent = message;
    errorBox.hidden = false;
  }
}

function renderBoardMembers() {
  const list = document.getElementById('board-members-list');
  if (!list) return;

  if (!state.members.length) {
    list.innerHTML = `<li class="members-box-empty">Aún no hay integrantes agregados en este tablero.</li>`;
    return;
  }

  list.innerHTML = state.members
    .map(
      (m) => `
      <li class="member-item">
        <div class="member-item__info">
          <span class="member-item__name">${escapeHtml(m.name)} (ID: ${m.id})</span>
          <span class="member-item__email">${escapeHtml(m.email)}</span>
        </div>
        <button type="button" class="member-item__remove" data-remove-member="${m.id}">Quitar</button>
      </li>`
    )
    .join('');
}

async function init() {
  if (!getToken()) {
    window.location.href = '/frontend/login.html';
    return;
  }

  try {
    const [me, boardData, boardsList] = await Promise.all([
      apiFetch('/auth/me').catch(() => null),
      apiFetch(`/boards/${state.boardId}`),
      apiFetch('/boards').catch(() => [])
    ]);

    if (me) {
      localStorage.setItem('kanban.user', JSON.stringify(me));
    }

    state.board = boardData;
    state.boards = Array.isArray(boardsList) ? boardsList : [];
    state.columns = Array.isArray(boardData.columns) ? boardData.columns : [];
    state.members = Array.isArray(boardData.members) ? boardData.members : [];

    renderSidebar(me);
    renderBoard();
    setupEvents();
  } catch (err) {
    const titleEl = document.getElementById('board-title');
    const descEl = document.getElementById('board-description');
    if (titleEl) titleEl.textContent = 'No se pudo cargar el tablero';
    if (descEl) descEl.textContent = err.message;
  }
}

function setupEvents() {
  document.getElementById('toggle-sidebar-btn')?.addEventListener('click', () => {
    document.getElementById('board-sidebar')?.classList.toggle('is-collapsed');
  });

  document.getElementById('logout-btn')?.addEventListener('click', () => {
    localStorage.removeItem('kanban.token');
    localStorage.removeItem('token');
    localStorage.removeItem('kanban.user');
    window.location.href = '/frontend/login.html';
  });

  document.getElementById('wip-toast-close')?.addEventListener('click', () => {
    document.getElementById('wip-toast').hidden = true;
  });

  // Abrir / Cerrar modal Invitar Colaborador
  document.getElementById('open-invite-modal-btn')?.addEventListener('click', () => {
    resetInviteModalState();
    renderBoardMembers();
    document.getElementById('invite-member-dialog')?.showModal();
  });

  document.getElementById('close-invite-modal-btn')?.addEventListener('click', () => {
    resetInviteModalState();
    document.getElementById('invite-member-dialog')?.close();
  });

  document.getElementById('invite-member-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const raw = document.getElementById('invite-user-input').value.trim();
    document.querySelector('.invite-bar')?.classList.remove('has-error');
    const errorBox = document.getElementById('invite-error-msg');
    if (errorBox) errorBox.hidden = true;

    const userId = Number(raw);
    if (!raw || !Number.isInteger(userId) || userId <= 0) {
      showInviteError('Ingresa el ID numérico del usuario (ej. 2).');
      return;
    }

    try {
      await apiFetch(`/boards/${state.boardId}/members`, {
        method: 'POST',
        body: JSON.stringify({ user_id: userId })
      });
      await reloadBoardData();
      renderBoardMembers();
      resetInviteModalState();
    } catch (err) {
      if (err.status === 404) {
        showInviteError('No se encontró este usuario o el endpoint aún no está disponible.');
      } else if (err.status === 409) {
        showInviteError('Este usuario ya está agregado en el proyecto.');
      } else {
        showInviteError(err.message || 'No se pudo agregar al colaborador.');
      }
    }
  });

  document.getElementById('board-members-list')?.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-remove-member]');
    if (!btn) return;
    const memberId = Number(btn.dataset.removeMember);
    try {
      await apiFetch(`/boards/${state.boardId}/members/${memberId}`, { method: 'DELETE' });
      await reloadBoardData();
      renderBoardMembers();
    } catch (err) {
      showInviteError(err.message || 'No se pudo quitar al integrante.');
    }
  });

  // Columnas: Crear / Editar
  document.getElementById('add-column-btn')?.addEventListener('click', () => {
    document.getElementById('column-dialog-title').textContent = 'Nueva columna';
    document.getElementById('column-id-input').value = '';
    document.getElementById('column-name-input').value = '';
    document.getElementById('column-wip-input').value = '0';
    document.getElementById('column-dialog')?.showModal();
  });

  document.getElementById('cancel-column-btn')?.addEventListener('click', () => {
    document.getElementById('column-dialog')?.close();
  });

  document.getElementById('column-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const colId = document.getElementById('column-id-input').value;
    const name = document.getElementById('column-name-input').value.trim();
    const wipLimit = Math.max(0, Number(document.getElementById('column-wip-input').value) || 0);
    if (!name) return;

    try {
      if (colId) {
        await apiFetch(`/columns/${colId}`, {
          method: 'PUT',
          body: JSON.stringify({ name, wip_limit: wipLimit })
        });
      } else {
        await apiFetch(`/boards/${state.boardId}/columns`, {
          method: 'POST',
          body: JSON.stringify({ name, wip_limit: wipLimit })
        });
      }
      await reloadBoardData();
      document.getElementById('column-dialog')?.close();
    } catch (err) {
      showWipToast(err.message || 'No se pudo guardar la columna.');
    }
  });

  // Tarjetas: Crear / Editar / Mover / Eliminar
  const cardPriorityInput = document.getElementById('card-priority-input');
  const cardColorInput = document.getElementById('card-color-input');
  const cardColorHex = document.getElementById('card-color-hex');

  cardPriorityInput?.addEventListener('change', () => {
    const suggested = PRIORITY_COLORS[cardPriorityInput.value] || '#fde047';
    cardColorInput.value = suggested;
    cardColorHex.textContent = suggested;
  });

  cardColorInput?.addEventListener('input', () => {
    cardColorHex.textContent = cardColorInput.value;
  });

  document.getElementById('cancel-card-btn')?.addEventListener('click', () => {
    document.getElementById('card-dialog')?.close();
  });

  document.getElementById('card-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const cardId = document.getElementById('card-id-input').value;
    const columnId = Number(document.getElementById('card-column-id-input').value);
    const title = document.getElementById('card-title-input').value.trim();
    const description = document.getElementById('card-desc-input').value.trim();
    const priority = cardPriorityInput.value;
    const color = cardColorInput.value;

    if (!title) return;

    try {
      if (cardId) {
        await apiFetch(`/cards/${cardId}`, {
          method: 'PUT',
          body: JSON.stringify({ title, description, priority, color })
        });
      } else {
        await apiFetch(`/columns/${columnId}/cards`, {
          method: 'POST',
          body: JSON.stringify({ title, description, priority, color })
        });
      }
      await reloadBoardData();
      document.getElementById('card-dialog')?.close();
    } catch (err) {
      if (err.status === 409) {
        showWipToast(err.message || 'La columna alcanzó su límite WIP.');
      } else {
        showWipToast(err.message || 'No se pudo guardar la tarjeta.');
      }
    }
  });

  const columnsContainer = document.getElementById('columns-container');

  columnsContainer?.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;

    const action = btn.dataset.action;
    const colId = Number(btn.dataset.columnId);
    const cardId = Number(btn.dataset.cardId);

    if (action === 'edit-column') {
      const col = state.columns.find((c) => Number(c.id) === colId);
      if (!col) return;
      document.getElementById('column-dialog-title').textContent = 'Editar columna';
      document.getElementById('column-id-input').value = col.id;
      document.getElementById('column-name-input').value = col.name;
      document.getElementById('column-wip-input').value = col.wip_limit || 0;
      document.getElementById('column-dialog')?.showModal();
    }

    if (action === 'new-card') {
      document.getElementById('card-dialog-title').textContent = 'Nueva tarjeta';
      document.getElementById('card-id-input').value = '';
      document.getElementById('card-column-id-input').value = colId;
      document.getElementById('card-title-input').value = '';
      document.getElementById('card-desc-input').value = '';
      cardPriorityInput.value = 'media';
      cardColorInput.value = PRIORITY_COLORS.media;
      cardColorHex.textContent = PRIORITY_COLORS.media;
      document.getElementById('card-dialog')?.showModal();
    }

    if (action === 'edit-card') {
      const col = state.columns.find((c) => Number(c.id) === colId);
      const card = col?.cards?.find((c) => Number(c.id) === cardId);
      if (!card) return;
      document.getElementById('card-dialog-title').textContent = 'Editar tarjeta';
      document.getElementById('card-id-input').value = card.id;
      document.getElementById('card-column-id-input').value = colId;
      document.getElementById('card-title-input').value = card.title;
      document.getElementById('card-desc-input').value = card.description || '';
      cardPriorityInput.value = card.priority || 'media';
      const currentColor = card.color || PRIORITY_COLORS[card.priority] || PRIORITY_COLORS.media;
      cardColorInput.value = currentColor;
      cardColorHex.textContent = currentColor;
      document.getElementById('card-dialog')?.showModal();
    }

    if (action === 'delete-card') {
      try {
        await apiFetch(`/cards/${cardId}`, { method: 'DELETE' });
        await reloadBoardData();
      } catch (err) {
        showWipToast(err.message || 'No se pudo eliminar la tarjeta.');
      }
    }

    if (action === 'move-left' || action === 'move-right') {
      const targetColId = Number(btn.dataset.targetCol);
      if (targetColId) await moveCardToColumn(cardId, targetColId);
    }
  });

  // Drag & Drop entre columnas
  columnsContainer?.addEventListener('dragstart', (e) => {
    const cardEl = e.target.closest('.kanban-card');
    if (cardEl) state.draggedCardId = Number(cardEl.dataset.cardId);
  });

  columnsContainer?.addEventListener('dragover', (e) => {
    if (e.target.closest('[data-drop-column]')) e.preventDefault();
  });

  columnsContainer?.addEventListener('drop', async (e) => {
    const dropZone = e.target.closest('[data-drop-column]');
    if (!dropZone || !state.draggedCardId) return;
    e.preventDefault();
    const cardId = state.draggedCardId;
    state.draggedCardId = null;
    await moveCardToColumn(cardId, Number(dropZone.dataset.dropColumn));
  });
}

init();