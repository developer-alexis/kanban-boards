document.addEventListener('DOMContentLoaded', async () => {
  const params = new URLSearchParams(window.location.search);
  const boardId = Number(params.get('id')) || 1;

  if (!window.KanbanAPI.getToken()) {
    window.KanbanAPI.clearSessionAndRedirect();
    return;
  }

  let draggedCardId = null;

  const titleEl = document.getElementById('board-title');
  const descEl = document.getElementById('board-description');
  const columnsContainer = document.getElementById('columns-container');
  const sidebar = document.getElementById('board-sidebar');
  const toggleSidebarBtn = document.getElementById('toggle-sidebar-btn');
  const wipToast = document.getElementById('wip-toast');
  const wipToastMsg = document.getElementById('wip-toast-message');
  const metricsLinkBtn = document.getElementById('metrics-link-btn');

  if (metricsLinkBtn) {
    metricsLinkBtn.href = `/frontend/metrics.html?id=${boardId}`;
  }

  function showWipAlert(message) {
    wipToastMsg.textContent = message;
    wipToast.classList.add('is-visible');
  }

  document.getElementById('wip-toast-close').addEventListener('click', () => wipToast.classList.remove('is-visible'));
  document.getElementById('wip-toast-ok').addEventListener('click', () => wipToast.classList.remove('is-visible'));

  toggleSidebarBtn.addEventListener('click', () => {
    sidebar.classList.toggle('is-collapsed');
    toggleSidebarBtn.classList.toggle('is-open');
  });

  document.getElementById('sidebar-logout-btn').addEventListener('click', () => {
    window.KanbanAPI.clearSessionAndRedirect();
  });

  function setModalPriority(priority) {
    const valid = ['baja', 'media', 'alta'].includes(priority) ? priority : 'media';
    document.getElementById('card-priority-input').value = valid;
    const modalBox = document.getElementById('card-modal-box');
    modalBox.classList.remove('priority-baja', 'priority-media', 'priority-alta');
    modalBox.classList.add(`priority-${valid}`);
    document.querySelectorAll('.priority-dot').forEach((dot) => {
      dot.classList.toggle('is-selected', dot.dataset.priority === valid);
    });
  }

  document.querySelectorAll('.priority-dot').forEach((dot) => {
    dot.addEventListener('click', () => setModalPriority(dot.dataset.priority));
  });

  function openCardModal({ columnId, card = null }) {
    const backdrop = document.getElementById('card-modal-backdrop');
    const deleteBtn = document.getElementById('delete-card-btn');
    document.getElementById('card-modal-heading').textContent = card ? 'Editar tarjeta' : 'Nueva tarjeta';
    document.getElementById('card-id-input').value = card ? card.id : '';
    document.getElementById('card-column-id-input').value = columnId;
    document.getElementById('card-title-input').value = card ? card.title : '';
    document.getElementById('card-desc-input').value = card ? (card.description || '') : '';
    setModalPriority(card ? card.priority : 'media');
    deleteBtn.style.display = card ? 'inline-block' : 'none';
    backdrop.classList.add('is-open');
  }

  document.getElementById('cancel-card-btn').addEventListener('click', () => {
    document.getElementById('card-modal-backdrop').classList.remove('is-open');
  });

  document.getElementById('card-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const cardId = document.getElementById('card-id-input').value;
    const columnId = Number(document.getElementById('card-column-id-input').value);
    const payload = {
      title: document.getElementById('card-title-input').value.trim(),
      description: document.getElementById('card-desc-input').value.trim(),
      priority: document.getElementById('card-priority-input').value
    };
    if (!payload.title) return;

    try {
      if (cardId) {
        await window.KanbanAPI.updateCard(boardId, cardId, payload);
      } else {
        await window.KanbanAPI.createCard(boardId, columnId, payload);
      }
      document.getElementById('card-modal-backdrop').classList.remove('is-open');
      await loadAndRenderBoard();
    } catch (err) {
      if (err.status === 409) {
        showWipAlert(err.message);
      } else {
        alert(err.message);
      }
    }
  });

  document.getElementById('delete-card-btn').addEventListener('click', async () => {
    const cardId = document.getElementById('card-id-input').value;
    if (!cardId || !confirm('¿Eliminar esta tarjeta?')) return;
    await window.KanbanAPI.deleteCard(boardId, cardId);
    document.getElementById('card-modal-backdrop').classList.remove('is-open');
    await loadAndRenderBoard();
  });

  function openColumnModal(column = null) {
    document.getElementById('column-modal-heading').textContent = column ? 'Editar columna' : 'Nueva columna';
    document.getElementById('column-id-input').value = column ? column.id : '';
    document.getElementById('column-name-input').value = column ? column.name : '';
    document.getElementById('column-wip-input').value = column ? column.wip_limit : 0;
    document.getElementById('column-modal-backdrop').classList.add('is-open');
  }

  document.getElementById('open-new-column-btn').addEventListener('click', () => openColumnModal(null));
  document.getElementById('cancel-column-btn').addEventListener('click', () => {
    document.getElementById('column-modal-backdrop').classList.remove('is-open');
  });

  document.getElementById('column-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const colId = document.getElementById('column-id-input').value;
    const payload = {
      name: document.getElementById('column-name-input').value.trim(),
      wip_limit: Number(document.getElementById('column-wip-input').value) || 0
    };
    if (!payload.name) return;

    if (colId) {
      await window.KanbanAPI.updateColumn(boardId, colId, payload);
    } else {
      await window.KanbanAPI.createColumn(boardId, payload);
    }
    document.getElementById('column-modal-backdrop').classList.remove('is-open');
    await loadAndRenderBoard();
  });

  async function handleMoveCard(cardId, targetColumnId) {
    try {
      await window.KanbanAPI.moveCard(boardId, cardId, targetColumnId);
      await loadAndRenderBoard();
    } catch (err) {
      if (err.status === 409) {
        showWipAlert(err.message);
      } else {
        alert(err.message);
      }
    }
  }

  function renderBoard(board) {
    titleEl.textContent = board.name;
    descEl.textContent = board.description || '';
    columnsContainer.innerHTML = '';

    const columns = board.columns || [];
    columns.forEach((col, colIndex) => {
      const cards = col.cards || [];
      const wipLimit = Number(col.wip_limit) || 0;
      const isFull = wipLimit > 0 && cards.length >= wipLimit;

      const colEl = document.createElement('section');
      colEl.className = 'kanban-column';
      colEl.dataset.columnId = col.id;

      const wipBadge = wipLimit > 0
        ? `<span class="kanban-column__wip ${isFull ? 'is-full' : ''}">(${cards.length}/${wipLimit})</span>`
        : `<span class="kanban-column__wip">(${cards.length})</span>`;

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
        const priorityClass = `priority-${card.priority || 'media'}`;
        const cardEl = document.createElement('article');
        cardEl.className = `postit-card ${priorityClass}`;
        cardEl.draggable = true;

        const prevCol = columns[colIndex - 1];
        const nextCol = columns[colIndex + 1];

        cardEl.innerHTML = `
          <div>
            <h3 class="postit-card__title">${card.title}</h3>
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
    try {
      const me = await window.KanbanAPI.getMe();
      if (me && me.name) {
        document.getElementById('sidebar-user-name').textContent = me.name;
      }
      const boards = await window.KanbanAPI.listBoards();
      const listEl = document.getElementById('sidebar-projects-list');
      listEl.innerHTML = '';
      (boards || []).forEach((b) => {
        const link = document.createElement('a');
        link.href = `/frontend/board.html?id=${b.id}`;
        link.className = `sidebar-project-item ${Number(b.id) === boardId ? 'is-active' : ''}`;
        link.textContent = b.name;
        listEl.appendChild(link);
      });
    } catch (_) {
      // No bloquear render del tablero si falla la carga secundaria
    }
  }

  async function loadAndRenderBoard() {
    try {
      const board = await window.KanbanAPI.getBoard(boardId);
      renderBoard(board);
    } catch (err) {
      titleEl.textContent = 'Error al cargar el tablero';
      descEl.textContent = err.message;
    }
  }

  await Promise.all([loadSidebarData(), loadAndRenderBoard()]);
});