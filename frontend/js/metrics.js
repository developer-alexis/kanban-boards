import { PAGES } from './config.js';
import { getToken, clearSession } from './session.js';
import { getBoardMetrics, getBoard } from './api.js';

const params = new URLSearchParams(window.location.search);
const boardId = Number(params.get('id')) || 1;

const backToBoardBtn = document.getElementById('back-to-board-btn');
const bottomBoardBtn = document.getElementById('bottom-board-btn');
const metricsBoardTitle = document.getElementById('metrics-board-title');
const refreshMetricsBtn = document.getElementById('refresh-metrics-btn');
const statusBanner = document.getElementById('metrics-status-banner');

const summaryTotalCards = document.getElementById('summary-total-cards');
const summaryWipRatio = document.getElementById('summary-wip-ratio');
const summaryCycleTime = document.getElementById('summary-cycle-time');
const summaryDoneCards = document.getElementById('summary-done-cards');

const columnsCardsGrid = document.getElementById('columns-cards-grid');
const priorityLegendList = document.getElementById('priority-legend-list');
const flowLegendList = document.getElementById('flow-legend-list');

if (!getToken()) {
  clearSession();
  window.location.replace(PAGES.login);
}

backToBoardBtn.href = `${PAGES.board}?id=${boardId}`;
bottomBoardBtn.href = `${PAGES.board}?id=${boardId}`;

function formatCycleTime(cycleTime) {
  if (cycleTime === null || cycleTime === undefined) return 'Sin datos';
  if (typeof cycleTime === 'number') {
    return cycleTime > 0 ? `${cycleTime.toFixed(1)} hrs` : '0 hrs';
  }
  if (typeof cycleTime === 'object') {
    const hours = cycleTime.average_hours ?? cycleTime.avg_hours ?? cycleTime.hours;
    if (typeof hours === 'number') return `${hours.toFixed(1)} hrs`;
    if (cycleTime.formatted) return String(cycleTime.formatted);
  }
  return String(cycleTime);
}

function renderMetrics(metrics, board) {
  metricsBoardTitle.textContent = board?.name
    ? `Métricas — ${board.name}`
    : `Métricas del tablero #${boardId}`;

  const cols = Array.isArray(metrics?.columns) ? metrics.columns : [];
  const totalCards = Number(
    metrics?.total_cards ?? cols.reduce((acc, c) => acc + Number(c.card_count ?? c.count ?? 0), 0)
  );

  let activeWipCount = 0;
  let totalWipLimit = 0;
  let doneCount = 0;

  columnsCardsGrid.innerHTML = '';

  cols.forEach((col, idx) => {
    const count = Number(col.card_count ?? col.count ?? 0);
    const limit = Number(col.wip_limit ?? 0);
    const isOver = Boolean(col.over_limit) || (limit > 0 && count >= limit);
    const nameLower = String(col.name || '').toLowerCase();

    if (limit > 0) {
      activeWipCount += count;
      totalWipLimit += limit;
    }

    if (nameLower.includes('hecho') || nameLower.includes('terminado') || idx === cols.length - 1) {
      doneCount += count;
    }

    const pct = limit > 0 ? Math.min(100, Math.round((count / limit) * 100)) : (count > 0 ? 100 : 0);

    const card = document.createElement('article');
    card.className = `col-kpi-card${isOver ? ' is-over-limit' : ''}`;
    card.innerHTML = `
      <div class="col-kpi-card__header">
        <h3 class="col-kpi-card__name">${col.name || 'Columna'}</h3>
        <span class="col-kpi-card__badge">${limit > 0 ? `${count} / ${limit}` : `${count} tarjetas`}</span>
      </div>
      <div class="col-kpi-progress">
        <div class="col-kpi-progress__fill" style="width: ${pct}%;"></div>
      </div>
    `;
    columnsCardsGrid.appendChild(card);
  });

  summaryTotalCards.textContent = String(totalCards);
  summaryWipRatio.textContent = totalWipLimit > 0 ? `${activeWipCount} / ${totalWipLimit}` : `${totalCards} / ∞`;
  summaryCycleTime.textContent = formatCycleTime(metrics?.cycle_time);
  summaryDoneCards.textContent = String(doneCount);

  const priorityCounts = { alta: 0, media: 0, baja: 0 };
  const boardColumns = Array.isArray(board?.columns) ? board.columns : [];
  for (const col of boardColumns) {
    for (const c of col.cards || []) {
      const p = String(c.priority || 'media').toLowerCase();
      if (p in priorityCounts) priorityCounts[p] += 1;
    }
  }

  priorityLegendList.innerHTML = `
    <li><span>Prioridad Alta</span><strong>${priorityCounts.alta}</strong></li>
    <li><span>Prioridad Media</span><strong>${priorityCounts.media}</strong></li>
    <li><span>Prioridad Baja</span><strong>${priorityCounts.baja}</strong></li>
  `;

  const inProgressCount = Math.max(0, totalCards - doneCount);
  flowLegendList.innerHTML = `
    <li><span>Tarjetas activas en proceso</span><strong>${inProgressCount}</strong></li>
    <li><span>Tarjetas finalizadas</span><strong>${doneCount}</strong></li>
  `;
}

async function loadMetricsView() {
  statusBanner.classList.add('hidden');
  try {
    const [metrics, board] = await Promise.all([
      getBoardMetrics(boardId),
      getBoard(boardId).catch(() => null),
    ]);
    renderMetrics(metrics, board);
  } catch (err) {
    statusBanner.textContent = `No se pudieron cargar las métricas: ${err.message}`;
    statusBanner.classList.remove('hidden');
  }
}

refreshMetricsBtn.addEventListener('click', loadMetricsView);
loadMetricsView();