import { PAGES, CARD_PRIORITIES, DEFAULT_CARD_COLOR, HEX_COLOR } from './config.js';
import { isLoggedIn, getUser, clearSession } from './session.js';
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
  moveCard
} from './api.js';

document.addEventListener('DOMContentLoaded', async () => {
  if (!isLoggedIn()) {
    clearSession();
    window.location.href = PAGES.login;
    return;
  }

  const params = new URLSearchParams(window.location.search);
  const boardId = Number(params.get('id')) || 1;

  let currentBoard = null;
  let draggedCardId = null;

  const titleEl = document.getElementById('board-title');
  const descEl = document.getElementById('board-description');
  const columnsContainer = document.getElementById('columns-container');
  const sidebar = document.getElementById('board-sidebar');
  const toggleSidebarBtn = document.getElementById('toggle-sidebar-btn');
  const wipToast = document.getElementById('wip-toast');
  const wipToastMsg = document.getElementById('wip-toast-message');
  const metricsLinkBtn = document.getElementById('metrics-link-btn');

  // Modal Invitar Colaborador
  const inviteBackdrop = document.getElementById('invite-modal-backdrop');
  const inviteForm = document.getElementById('invite-form');
  const inviteInput = document.getElementById('invite-user-input');
  const inviteFeedback = document.getElementById('invite-feedback-msg');
  const membersListEl = document.getElementById('board-members-list');

  // Modal Tarjeta
  const cardBackdrop = document.getElementById('card-modal-backdrop');
  const cardModalBox = document.getElementById('card-modal-box');
  const cardPrioritySelect = document.getElementById('card-priority-select');
  const fgColorInput = document.getElementById('foreground');
  const bgColorInput = document.getElementById('background');

  if (metricsLinkBtn) {
    metricsLinkBtn.href = `${PAGES.metrics}?id=${boardId}`;
  }

  function showWipAlert(message) {
    wipToastMsg.textContent = message;
    wipToast.classList.add('is-visible');
  }

  document.getElementById('wip-toast-close').addEventListener('click', () => wipToast.classList.remove('is-visible'));
  document.getElementById('wip-toast-ok').addEventListener('click', () => wipToast.classList.remove('is-visible'));

  // Sidebar
  toggleSidebarBtn.addEventListener('click', () => {
    sidebar.classList.toggle('is-collapsed');
    toggleSidebarBtn.classList.toggle('is-open');
  });

  document.getElementById('sidebar-logout-btn').addEventListener('click', () => {
    clearSession();
    window.location.href = PAGES.login;
  });

  // --- Modal Invitar Colaborador ---
  function showInviteFeedback(message, type = 'error') {
    inviteFeedback.textContent = message;
    inviteFeedback.classList.remove('hidden', 'invite-feedback--error', 'invite-feedback--success');
    inviteFeedback.classList.add(type === 'success' ? 'invite-feedback--success' : 'invite-feedback--error');
    inviteInput.classList.toggle('is-error', type === 'error');
  }

  function clearInviteFeedback() {
    inviteFeedback.textContent = '';
    inviteFeedback.classList.add('hidden');
    inviteInput.classList.remove('is-error');
  }

  function renderBoardMembers(members = []) {
    membersListEl.innerHTML = '';
    if (!Array.isArray(members) || members.length === 0) {
      membersListEl.innerHTML = '<li class="members-list__empty">Aún no hay integrantes agregados en este tablero.</li>';
      return;
    }

    members.forEach((member) => {
      const li = document.createElement('li');
      li.className = 'members-list__item';
      li.innerHTML = `
        <div class="members-list__info">
          <span class="members-list__name">${member.name || `Usuario #${member.id}`}</span>
          <span class="members-list__meta">ID: ${member.id}${member.email ? ` • ${member.email}` : ''}</span>
        </div>
        <button type="button" class="members-list__remove-btn" data-user-id="${member.id}">Quitar</button>
      `;

      li.querySelector('.members-list__remove-btn').addEventListener('click', async () => {
        try {
          await removeBoardMember(boardId, member.id);
          showInviteFeedback('Integrante eliminado del tablero.', 'success');
          await loadAndRenderBoard();
        } catch (err) {
          showInviteFeedback(err.message || 'No se pudo quitar al integrante.', 'error');
        }
      });

      membersListEl.appendChild(li);
    });
  }

  function openInviteModal() {
    clearInviteFeedback();
    inviteInput.value = '';
    renderBoardMembers(currentBoard ? currentBoard.members : []);
    inviteBackdrop.classList.add('is-open');
    inviteInput.focus();
  }

  function closeInviteModal() {
    inviteBackdrop.classList.remove('is-open');
    clearInviteFeedback();
  }

  document.getElementById('open-invite-modal-btn').addEventListener('click', openInviteModal);
  document.getElementById('cancel-invite-btn').addEventListener('click', closeInviteModal);
  inviteBackdrop.addEventListener('click', (e) => {
    if (e.target === inviteBackdrop) closeInviteModal();
  });

  inviteForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearInviteFeedback();

    const rawValue = inviteInput.value.trim();
    if (!rawValue) {
      showInviteFeedback('Ingresa el ID numérico del usuario.', 'error');
      return;
    }

    if (!/^\d+$/.test(rawValue)) {
      showInviteFeedback('La API requiere el ID numérico del usuario (ej. 2).', 'error');
      return;
    }

    const userId = Number(rawValue);
    try {
      await addBoardMember(boardId, userId);
      inviteInput.value = '';
      showInviteFeedback('Colaborador agregado al proyecto.', 'success');
      await loadAndRenderBoard();
    } catch (err) {
      if (err.status === 404) {
        showInviteFeedback('No se encontró este usuario o no existe.', 'error');
      } else if (err.status === 409) {
        showInviteFeedback('Este usuario ya está agregado en el proyecto.', 'error');
      } else if (err.status === 400) {
        showInviteFeedback('ID de usuario inválido.', 'error');
      } else {
        showInviteFeedback(err.message || 'Ocurrió un error al invitar al usuario.', 'error');
      }
    }
  });

  // --- Modal Tarjeta (Prioridad + input type="color") ---
  function syncCardPreviewColors() {
    cardModalBox.style.backgroundColor = bgColorInput.value || DEFAULT_CARD_COLOR;
    cardModalBox.style.color = fgColorInput.value || '#111827';
  }

  fgColorInput.addEventListener('input', syncCardPreviewColors);
  bgColorInput.addEventListener('input', syncCardPreviewColors);

  function openCardModal({ columnId, card = null }) {
    const deleteBtn = document.getElementById('delete-card-btn');
    document.getElementById('card-modal-heading').textContent = card ? 'Editar tarjeta' : 'Nueva tarjeta';
    document.getElementById('card-id-input').value = card ? card.id : '';
    document.getElementById('card-column-id-input').value = columnId;
    document.getElementById('card-title-input').value = card ? card.title : '';
    document.getElementById('card-desc-input').value = card ? (card.description || '') : '';

    cardPrioritySelect.value = card && CARD_PRIORITIES.includes(card.priority) ? card.priority : 'media';

    const savedColor = card && HEX_COLOR.test(card.color_hex || '') ? card.color_hex : DEFAULT_CARD_COLOR;
    bgColorInput.value = savedColor;
    fgColorInput.value = '#111827';
    syncCardPreviewColors();

    deleteBtn.classList.toggle('hidden', !card);
    cardBackdrop.classList.add('is-open');
  }

  function closeCardModal() {
    cardBackdrop.classList.remove('is-open');
  }

  document.getElementById('cancel-card-btn').addEventListener('click', closeCardModal);
  cardBackdrop.addEventListener('click', (e) => {
    if (e.target === cardBackdrop) closeCardModal();
  });

  document.getElementById('card-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const cardId = document.getElementById('card-id-input').value;
    const columnId = Number(document.getElementById('card-column-id-input').value);
    const colorHex = bgColorInput.value.toUpperCase();

    const payload = {
      title: document.getElementById('card-title-input').value.trim(),
      description: document.getElementById('card-desc-input').value.trim(),
      priority: cardPrioritySelect.value,
      color_hex: HEX_COLOR.test(colorHex) ? colorHex : DEFAULT_CARD_COLOR
    };
    if (!payload.title) return;

    try {
      if (cardId) {
        await updateCard(Number(cardId), payload);
      } else {
        await createCard(columnId, payload);
      }
      closeCardModal();
      await loadAndRenderBoard();
    } catch (err) {
      if (err.status === 409) {
        showWipAlert(err.message || 'Límite de WIP alcanzado en la columna.');
      } else {
        alert(err.message);
      }
    }
  });

  document.getElementById('delete-card-btn').addEventListener('click', async () => {
    const cardId = document.getElementById('card-id-input').value;
    if (!cardId || !confirm('¿Eliminar esta tarjeta?')) return;
    await deleteCard(Number(cardId));
    closeCardModal();
    await loadAndRenderBoard();
  });

  // --- Modal Columna ---
  const columnBackdrop = document.getElementById('column-modal-backdrop');

  function openColumnModal(column = null) {
    document.getElementById('column-modal-heading').textContent = column ? 'Editar columna' : 'Nueva columna';
    document.getElementById('column-id-input').value = column ? column.id : '';
    document.getElementById('column-name-input').value = column ? column.name : '';
    document.getElementById('column-wip-input').value = column && column.wip_limit ? column.wip_limit : 0;
    columnBackdrop.classList.add('is-open');
  }

  document.getElementById('open-new-column-btn').addEventListener('click', () => openColumnModal(null));
  document.getElementById('cancel-column-btn').addEventListener('click', () => columnBackdrop.classList.remove('is-open'));

  document.getElementById('column-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const colId = document.getElementById('column-id-input').value;
    const wipVal = Number(document.getElementById('column-wip-input').value);
    const existingCol = colId ? (currentBoard.columns || []).find((c) => Number(c.id) === Number(colId)) : null;

    const payload = {
      name: document.getElementById('column-name-input').value.trim(),
      position: existingCol ? existingCol.position : (currentBoard?.columns?.length || 0),
      wip_limit: wipVal > 0 ? wipVal : null
    };
    if (!payload.name) return;

    if (colId) {
      await updateColumn(Number(colId), payload);
    } else {
      await createColumn(boardId, payload);
    }
    columnBackdrop.classList.remove('is-open');
    await loadAndRenderBoard();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeInviteModal();
      closeCardModal();
      columnBackdrop.classList.remove('is-open');
    }
  });

  async function handleMoveCard(cardId, targetColumnId) {
    try {
      await moveCard(Number(cardId), Number(targetColumnId));
      await loadAndRenderBoard();
    } catch (err) {
      if (err.status === 409) {
        showWipAlert(err.message || 'Límite de WIP alcanzado en la columna destino.');
      } else {
        alert(err.message);
      }
    }
  }

  function renderBoard(board) {
    titleEl.textContent = board.name;
    descEl.textContent = board.description || '';
    columnsContainer.innerHTML = '';

    renderBoardMembers(board.members || []);

    const columns = board.columns || [];
    columns.forEach((col, colIndex) => {
      const cards = col.cards || [];
      const wipLimit = Number(col.wip_limit) || 0;
      const isFull = wipLimit > 0 && cards.length >= wipLimit;

      const colEl = document.createElement('section');
      colEl.className = 'kanban-column';
      colEl.dataset.columnId = col.id;

      const wipBadge = wipLimit > 0
        ? `<span class="kanban-column__wip ${isFull ? 'is-full' : ''}">${cards.length}/${wipLimit}</span>`
        : '';

      colEl.innerHTML = `
        <div class="kanban-column__header">
          <h2 class="kanban-column__title">${col.name}</h2>
          ${wipBadge}
          <button type="button" class="kanban-column__edit-btn" title="Editar columna / límite WIP">✎</button>
        </div>
        <div class="kanban-column__body" data-column-id="${col.id}"></div>
      `;

      colEl.querySelector('.kanban-column__edit-btn').addEventListener('click', () => openColumnModal(col));

      const bodyEl = colEl.querySelector('.kanban-column__body');

      bodyEl.addEventListener('dragover', (e) => {
        e.preventDefault();
        bodyEl.classList.add('is-drag-over');
      });
      bodyEl.addEventListener('dragleave', () => bodyEl.classList.remove('is-drag-over'));
      bodyEl.addEventListener('drop', async (e) => {
        e.preventDefault();
        bodyEl.classList.remove('is-drag-over');
        if (draggedCardId) {
          await handleMoveCard(draggedCardId, col.id);
          draggedCardId = null;
        }
      });

      cards.forEach((card) => {
        const cardEl = document.createElement('article');
        cardEl.className = 'postit-card';
        cardEl.draggable = true;
        cardEl.style.backgroundColor = card.color_hex || DEFAULT_CARD_COLOR;
        cardEl.style.color = '#111827';

        const prevCol = columns[colIndex - 1];
        const nextCol = columns[colIndex + 1];
        const priorityText = (card.priority || 'media').toUpperCase();

        cardEl.innerHTML = `
          <div>
            <div class="postit-card__top">
              <h3 class="postit-card__title">${card.title}</h3>
              <span class="postit-priority-badge">${priorityText}</span>
            </div>
            <p class="postit-card__desc">${card.description || ''}</p>
          </div>
          <div class="postit-card__actions">
            ${prevCol ? `<button type="button" class="postit-move-btn move-left" title="Mover a ${prevCol.name}">◀</button>` : ''}
            ${nextCol ? `<button type="button" class="postit-move-btn move-right" title="Mover a ${nextCol.name}">▶</button>` : ''}
          </div>
        `;

        cardEl.addEventListener('dragstart', () => {
          draggedCardId = card.id;
        });

        cardEl.addEventListener('click', (e) => {
          if (e.target.closest('.postit-move-btn')) return;
          openCardModal({ columnId: col.id, card });
        });

        const leftBtn = cardEl.querySelector('.move-left');
        if (leftBtn) {
          leftBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            handleMoveCard(card.id, prevCol.id);
          });
        }

        const rightBtn = cardEl.querySelector('.move-right');
        if (rightBtn) {
          rightBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            handleMoveCard(card.id, nextCol.id);
          });
        }

        bodyEl.appendChild(cardEl);
      });

      const addSlot = document.createElement('div');
      addSlot.className = 'add-card-slot';
      addSlot.innerHTML = `
        <button type="button" class="add-card-circle-btn" title="Agregar tarjeta en ${col.name}">
          <img src="/frontend/assets/icons/plus-icon.svg" alt="Agregar tarjeta">
        </button>
      `;
      addSlot.querySelector('button').addEventListener('click', () => openCardModal({ columnId: col.id }));
      bodyEl.appendChild(addSlot);

      columnsContainer.appendChild(colEl);
    });
  }

  async function loadSidebarData() {
    const user = getUser();
    if (user && user.name) {
      document.getElementById('sidebar-user-name').textContent = user.name;
    }

    try {
      const boards = await listBoards();
      const listEl = document.getElementById('sidebar-projects-list');
      listEl.innerHTML = '';
      boards.forEach((b) => {
        const link = document.createElement('a');
        link.href = `${PAGES.board}?id=${b.id}`;
        link.className = `sidebar-project-item ${Number(b.id) === boardId ? 'is-active' : ''}`;
        link.textContent = b.name;
        listEl.appendChild(link);
      });
    } catch {
      // No bloquear render del tablero
    }
  }

  async function loadAndRenderBoard() {
    try {
      currentBoard = await getBoard(boardId);
      renderBoard(currentBoard);
    } catch (err) {
      titleEl.textContent = 'Error al cargar el tablero';
      descEl.textContent = err.message;
    }
  }

  await Promise.all([loadSidebarData(), loadAndRenderBoard()]);
});