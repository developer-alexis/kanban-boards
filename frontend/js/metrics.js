document.addEventListener('DOMContentLoaded', async () => {
  const params = new URLSearchParams(window.location.search);
  const boardId = Number(params.get('id')) || 1;

  if (!window.KanbanAPI.getToken()) {
    window.KanbanAPI.clearSessionAndRedirect();
    return;
  }

  // Actualizar enlaces de regreso al tablero correspondiente
  const backUrl = `/frontend/board.html?id=${boardId}`;
  document.getElementById('back-to-board-btn').href = backUrl;
  document.getElementById('bottom-board-link').href = backUrl;

  function formatCycleTime(hours) {
    if (hours === null || hours === undefined || Number.isNaN(Number(hours))) {
      return 'Sin datos';
    }
    const h = Number(hours);
    if (h < 24) return `${h.toFixed(1)} h`;
    const days = (h / 24).toFixed(1);
    return `${days} días (${Math.round(h)} h)`;
  }

  function renderMetrics(data) {
    const boardName = data.board_name || `Tablero #${boardId}`;
    document.getElementById('metrics-board-title').textContent = `Métricas de ${boardName}`;

    const columns = data.columns || [];
    const totalCards = Number(data.total_cards) || 0;
    const avgProgress = Number(data.avg_progress_pct) || 0;
    const wipAlertsCount = columns.filter(
      (c) => Number(c.wip_limit) > 0 && Number(c.count) >= Number(c.wip_limit)
    ).length;

    // 1. Pintar KPIs superiores
    document.getElementById('kpi-total-cards').textContent = totalCards;
    document.getElementById('kpi-avg-progress').textContent = `${avgProgress}%`;
    document.getElementById('kpi-cycle-time').textContent = formatCycleTime(data.cycle_time_hours);
    document.getElementById('kpi-wip-alerts').textContent = `${wipAlertsCount} / ${columns.length}`;

    // 2. Pintar tarjetas por columna y WIP actual vs límite
    const wipListEl = document.getElementById('columns-wip-list');
    wipListEl.innerHTML = '';

    columns.forEach((col) => {
      const count = Number(col.count) || 0;
      const limit = Number(col.wip_limit) || 0;
      const isFull = limit > 0 && count >= limit;
      const pct = limit > 0
        ? Math.min(100, Math.round((count / limit) * 100))
        : (totalCards > 0 ? Math.round((count / totalCards) * 100) : 0);

      const badgeText = limit > 0 ? `${count} / ${limit} (WIP)` : `${count} tarjetas (Sin límite)`;

      const row = document.createElement('div');
      row.className = 'wip-row';
      row.innerHTML = `
        <div class="wip-row__top">
          <span>${col.name}</span>
          <span class="wip-row__badge ${isFull ? 'is-full' : ''}">${badgeText}</span>
        </div>
        <div class="wip-bar-track">
          <div class="wip-bar-fill ${isFull ? 'is-full' : ''}" style="width: ${pct}%;"></div>
        </div>
      `;
      wipListEl.appendChild(row);
    });

    // 3. Pintar tasas por prioridad (Gráfica circular CSS conic-gradient)
    const byPriority = data.by_priority || { alta: 0, media: 0, baja: 0 };
    const alta = Number(byPriority.alta) || 0;
    const media = Number(byPriority.media) || 0;
    const baja = Number(byPriority.baja) || 0;
    const sum = alta + media + baja;

    const legendEl = document.getElementById('priority-legend-list');
    const items = [
      { label: 'Alta prioridad', count: alta, color: '#ff4d4d' },
      { label: 'Media prioridad', count: media, color: '#fde047' },
      { label: 'Baja prioridad', count: baja, color: '#4ade80' }
    ];

    legendEl.innerHTML = items
      .map((item) => {
        const pct = sum > 0 ? Math.round((item.count / sum) * 100) : 0;
        return `
          <div class="priority-legend__item">
            <span class="priority-legend__swatch" style="background-color: ${item.color};"></span>
            <span>${item.label}: <strong>${item.count}</strong> (${pct}%)</span>
          </div>
        `;
      })
      .join('');

    const donutEl = document.getElementById('priority-donut');
    document.getElementById('priority-donut-center').textContent = sum;

    if (sum > 0) {
      const degAlta = (alta / sum) * 360;
      const degMedia = degAlta + (media / sum) * 360;
      donutEl.style.background = `conic-gradient(
        #ff4d4d 0deg ${degAlta}deg,
        #fde047 ${degAlta}deg ${degMedia}deg,
        #4ade80 ${degMedia}deg 360deg
      )`;
    }
  }

  try {
    const metricsData = await window.KanbanAPI.getMetrics(boardId);
    renderMetrics(metricsData);
  } catch (err) {
    document.getElementById('metrics-board-title').textContent = `Error al cargar métricas: ${err.message}`;
  }
});