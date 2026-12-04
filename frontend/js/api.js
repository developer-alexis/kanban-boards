(function () {
  const { API_BASE_URL, STORAGE_KEYS } = window.APP_CONFIG;

  function getToken() {
    return localStorage.getItem(STORAGE_KEYS.TOKEN);
  }

  function clearSessionAndRedirect() {
    localStorage.removeItem(STORAGE_KEYS.TOKEN);
    localStorage.removeItem(STORAGE_KEYS.USER);
    window.location.href = '/frontend/login.html';
  }

  async function request(endpoint, options = {}) {
    const token = getToken();
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers
    });

    if (response.status === 401) {
      clearSessionAndRedirect();
      throw new Error('Sesión expirada o no autorizada');
    }

    let data = null;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      data = await response.json();
    }

    if (!response.ok) {
      const error = new Error((data && (data.error || data.message)) || `Error HTTP ${response.status}`);
      error.status = response.status;
      error.data = data;
      throw error;
    }

    return data;
  }

  // Datos iniciales de respaldo (coinciden con scripts/seed.sql) mientras el backend termina endpoints de columnas/tarjetas
  function getSeedFallbackBoard(boardId, baseBoard = {}) {
    const storageKey = `${STORAGE_KEYS.MOCK_BOARD_PREFIX}${boardId}`;
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (baseBoard.name) parsed.name = baseBoard.name;
      if (baseBoard.description !== undefined) parsed.description = baseBoard.description;
      return parsed;
    }

    const initial = {
      id: Number(boardId),
      name: baseBoard.name || 'Proyecto Integrador - Kanban MVP',
      description: baseBoard.description || 'Desarrollo del tablero Kanban con Go, MySQL 8 y arquitectura DDD.',
      columns: [
        {
          id: 1,
          board_id: Number(boardId),
          name: 'Por hacer',
          position: 0,
          wip_limit: 0,
          cards: [
            { id: 1, column_id: 1, title: 'Implementar endpoint de métricas', description: 'Calcular cycle time y conteo por columna en GET /boards/{id}/metrics', priority: 'alta', assignee: 'Jonas Heliane' },
            { id: 2, column_id: 1, title: 'Conectar vista de Login con API', description: 'Validar credenciales con bcrypt y guardar sesión', priority: 'media', assignee: 'Edgar Arriaga' }
          ]
        },
        {
          id: 2,
          board_id: Number(boardId),
          name: 'En progreso',
          position: 1,
          wip_limit: 3,
          cards: [
            { id: 3, column_id: 2, title: 'Programar regla de límite WIP', description: 'Bloquear movimiento con HTTP 409 si la columna destino está llena', priority: 'alta', assignee: 'Alexis Jair' },
            { id: 4, column_id: 2, title: 'Maquetar vista del Dashboard', description: 'Integrar gráficas de flujo acumulado y tarjetas por estado', priority: 'media', assignee: 'Edgar Arriaga' }
          ]
        },
        {
          id: 3,
          board_id: Number(boardId),
          name: 'Hecho',
          position: 2,
          wip_limit: 0,
          cards: [
            { id: 6, column_id: 3, title: 'Configurar Docker Compose', description: 'Levantar contenedor mysql:8.4 con variables de entorno', priority: 'baja', assignee: 'Alexis Jair' },
            { id: 7, column_id: 3, title: 'Diseñar diagrama ER', description: 'Definir tablas pivote e historial de movimientos', priority: 'baja', assignee: 'Jonas Heliane' }
          ]
        }
      ]
    };

    localStorage.setItem(storageKey, JSON.stringify(initial));
    return initial;
  }

  function saveFallbackBoard(boardId, boardData) {
    localStorage.setItem(`${STORAGE_KEYS.MOCK_BOARD_PREFIX}${boardId}`, JSON.stringify(boardData));
  }

  window.KanbanAPI = {
    getToken,
    clearSessionAndRedirect,
    getMe: () => request('/auth/me'),
    listBoards: () => request('/boards'),
    getBoard: async (boardId) => {
      const board = await request(`/boards/${boardId}`);
      if (Array.isArray(board.columns)) {
        return board;
      }
      return getSeedFallbackBoard(boardId, board);
    },
    createColumn: async (boardId, payload) => {
      try {
        return await request(`/boards/${boardId}/columns`, {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      } catch (err) {
        if (err.status !== 404 && err.status !== 405) throw err;
        const board = getSeedFallbackBoard(boardId);
        const newCol = {
          id: Date.now(),
          board_id: Number(boardId),
          name: payload.name,
          position: board.columns.length,
          wip_limit: Number(payload.wip_limit) || 0,
          cards: []
        };
        board.columns.push(newCol);
        saveFallbackBoard(boardId, board);
        return newCol;
      }
    },
    updateColumn: async (boardId, columnId, payload) => {
      try {
        return await request(`/columns/${columnId}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
      } catch (err) {
        if (err.status !== 404 && err.status !== 405) throw err;
        const board = getSeedFallbackBoard(boardId);
        const col = board.columns.find((c) => Number(c.id) === Number(columnId));
        if (col) {
          col.name = payload.name;
          col.wip_limit = Number(payload.wip_limit) || 0;
          saveFallbackBoard(boardId, board);
        }
        return col;
      }
    },
    createCard: async (boardId, columnId, payload) => {
      try {
        return await request(`/columns/${columnId}/cards`, {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      } catch (err) {
        if (err.status !== 404 && err.status !== 405) throw err;
        const board = getSeedFallbackBoard(boardId);
        const col = board.columns.find((c) => Number(c.id) === Number(columnId));
        if (!col) throw new Error('Columna no encontrada');
        if (col.wip_limit > 0 && col.cards.length >= col.wip_limit) {
          const wipErr = new Error(`Límite WIP alcanzado (${col.cards.length}/${col.wip_limit}) en "${col.name}".`);
          wipErr.status = 409;
          throw wipErr;
        }
        const newCard = {
          id: Date.now(),
          column_id: Number(columnId),
          title: payload.title,
          description: payload.description || '',
          priority: payload.priority || 'media',
          assignee: payload.assignee || 'Sin asignar'
        };
        col.cards.push(newCard);
        saveFallbackBoard(boardId, board);
        return newCard;
      }
    },
    updateCard: async (boardId, cardId, payload) => {
      try {
        return await request(`/cards/${cardId}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
      } catch (err) {
        if (err.status !== 404 && err.status !== 405) throw err;
        const board = getSeedFallbackBoard(boardId);
        for (const col of board.columns) {
          const card = col.cards.find((c) => Number(c.id) === Number(cardId));
          if (card) {
            Object.assign(card, payload);
            saveFallbackBoard(boardId, board);
            return card;
          }
        }
      }
    },
    deleteCard: async (boardId, cardId) => {
      try {
        return await request(`/cards/${cardId}`, { method: 'DELETE' });
      } catch (err) {
        if (err.status !== 404 && err.status !== 405) throw err;
        const board = getSeedFallbackBoard(boardId);
        for (const col of board.columns) {
          const idx = col.cards.findIndex((c) => Number(c.id) === Number(cardId));
          if (idx !== -1) {
            col.cards.splice(idx, 1);
            saveFallbackBoard(boardId, board);
            return;
          }
        }
      }
    },
    moveCard: async (boardId, cardId, toColumnId) => {
      try {
        return await request(`/cards/${cardId}/move`, {
          method: 'POST',
          body: JSON.stringify({ to_column_id: Number(toColumnId) })
        });
      } catch (err) {
        if (err.status !== 404 && err.status !== 405) throw err;
        const board = getSeedFallbackBoard(boardId);
        const targetCol = board.columns.find((c) => Number(c.id) === Number(toColumnId));
        if (!targetCol) throw new Error('Columna destino no encontrada');

        let sourceCol = null;
        let cardIndex = -1;
        for (const col of board.columns) {
          const idx = col.cards.findIndex((c) => Number(c.id) === Number(cardId));
          if (idx !== -1) {
            sourceCol = col;
            cardIndex = idx;
            break;
          }
        }
        if (!sourceCol || cardIndex === -1) throw new Error('Tarjeta no encontrada');
        if (Number(sourceCol.id) === Number(targetCol.id)) return;

        // Validación estricta de regla WIP (devuelve 409 Conflict igual que el backend)
        if (targetCol.wip_limit > 0 && targetCol.cards.length >= targetCol.wip_limit) {
          const wipErr = new Error(
            `No se puede mover la tarjeta: "${targetCol.name}" alcanzó su límite WIP (${targetCol.cards.length}/${targetCol.wip_limit}).`
          );
          wipErr.status = 409;
          throw wipErr;
        }

        const [movedCard] = sourceCol.cards.splice(cardIndex, 1);
        movedCard.column_id = Number(targetCol.id);
        targetCol.cards.push(movedCard);
        saveFallbackBoard(boardId, board);
        return movedCard;
      }
    },
    getMetrics: async (boardId) => {
      try {
        return await request(`/boards/${boardId}/metrics`);
      } catch (err) {
        if (err.status !== 404 && err.status !== 405) throw err;
        const board = await window.KanbanAPI.getBoard(boardId);
        const columns = board.columns || [];
        let totalCards = 0;
        const priorityCounts = { alta: 0, media: 0, baja: 0 };

        const columnStats = columns.map((col) => {
          const cards = col.cards || [];
          totalCards += cards.length;
          cards.forEach((c) => {
            const p = (c.priority || 'media').toLowerCase();
            if (priorityCounts[p] !== undefined) priorityCounts[p]++;
          });
          return {
            column_id: col.id,
            name: col.name,
            count: cards.length,
            wip_limit: Number(col.wip_limit) || 0
          };
        });

        const doneCol = columnStats.find((c) =>
          /hecho|terminado|done/i.test(c.name)
        );
        const doneCount = doneCol ? doneCol.count : 0;
        const avgProgress = totalCards > 0 ? Math.round((doneCount / totalCards) * 100) : 0;

        return {
          board_id: Number(boardId),
          board_name: board.name,
          total_cards: totalCards,
          avg_progress_pct: avgProgress,
          cycle_time_hours: 42.0, // Promedio base del seed (54h y 30h entre En progreso -> Terminado)
          columns: columnStats,
          by_priority: priorityCounts
        };
      }
    }
  };
})();