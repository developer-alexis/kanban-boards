import { PAGES } from './config.js';
import { getToken, clearSession } from './session.js';
import { getBoardMetrics, getBoard, ApiError } from './api.js';

const params = new URLSearchParams(window.location.search);
const boardId = Number(params.get('id')) || 1;

const backBtn = document.getElementById('back-to-board-btn');
const bottomBoardBtn = document.getElementById('bottom-board-btn');
const refreshBtn = document.getElementById('refresh-metrics-btn');
const titleEl = document.getElementById('metrics-board-title');
const statusBannerEl = document.getElementById('metrics-status-banner');

const totalCardsEl = document.getElementById('summary-total-cards');
const wipRatioEl = document.getElementById('summary-wip-ratio');
const cycleTimeEl = document.getElementById('summary-cycle-time');
const doneCardsEl = document.getElementById('summary-done-cards');

const columnsGridEl = document.getElementById('columns-cards-grid');
const cfdHighlightEl = document.getElementById('cfd-highlight-text');
const cfdLegendEl = document.getElementById('cfd-legend-list');
const cfdSvgEl = document.getElementById('cfd-svg-chart');

const priorityHighlightEl = document.getElementById('priority-highlight-text');
const priorityLegendEl = document.getElementById('priority-legend-list');
const priorityPieEl = document.getElementById('priority-pie-chart');

// Verificar sesión activa
if (!getToken()) {
  clearSession();
  window.location.replace(PAGES.login);
}

// Configurar botones de regreso a board.html?id={boardId}
const boardUrl = `${PAGES.board}?id=${boardId}`;
backBtn.href = boardUrl;
bottomBoardBtn.href = boardUrl;

function setStatus(message, isError = false) {
  if (!message) {
    statusBannerEl.classList.add('hidden');
    statusBannerEl.classList.remove('is-error');
    statusBannerEl.textContent = '';
    return;
  }
  statusBannerEl.textContent = message;
  statusBannerEl.classList.remove('hidden');
  statusBannerEl.classList.toggle('is-error', isError);
}

function formatCycleTime(cycleTime) {
  if (cycleTime === null || cycleTime === undefined) return 'Sin datos';
  if (typeof cycleTime === 'object') {
    const val = cycleTime.average_hours ?? cycleTime.hours ?? cycleTime.days;
    if (val === undefined || val === null) return 'Sin datos';
    return cycleTime.days !== undefined ? `${Number(val).toFixed(1)} días` : `${Number(val).toFixed(1)} h`;
  }
  const hours = Number(cycleTime);
  if (Number.isNaN(hours) || hours <= 0) return 'Sin datos';
  if (hours < 24) return `${hours.toFixed(1)} h`;
  return `${(hours / 24).toFixed(1)} días (${Math.round(hours)} h)`;
}

function computePriorityCounts(boardData) {
  const counts = { alta: 0, media: 0, baja: 0 };
  for (const col of boardData?.columns ?? []) {
    for (const card of col.cards ?? []) {
      const p = String(card.priority || 'media').toLowerCase();
      if (counts[p] !== undefined) counts[p] += 1;
    }
  }
  return counts;
}

function renderColumnCards(columns) {
  columnsGridEl.innerHTML = '';

  if (!columns.length) {
    columnsGridEl.innerHTML = '<p>Este tablero aún no tiene columnas registradas.</p>';
    return;
  }

  for (const col of columns) {
    const count = Number(col.card_count ?? col.count ?? col.cards?.length ?? 0);
    const wipLimit = Number(col.wip_limit ?? 0);
    const isFull = wipLimit > 0 && count >= wipLimit;

    const card = document.createElement('article');
    card.className = `col-stat-card${isFull ? ' is-wip-full' : ''}`;

    const caption = document.createElement('p');
    caption.className = 'col-stat-card__caption';
    caption.innerHTML = `No. de tarjetas<br><strong>${col.name}</strong>`;

    const numberEl = document.createElement('strong');
    numberEl.className = 'col-stat-card__count';
    numberEl.textContent = String(count);

    const wipBadge = document.createElement('span');
    wipBadge.className = 'col-stat-card__wip';
    wipBadge.textContent = wipLimit > 0
      ? `WIP: ${count} / ${wipLimit}${isFull ? ' (Límite)' : ''}`
      : `WIP: ${count} / Sin límite`;

    card.append(caption, numberEl, wipBadge);
    columnsGridEl.appendChild(card);
  }
}

function renderCfdPanel(columns, totalCards, doneCount) {
  const activeCount = Math.max(0, totalCards - doneCount);
  const donePct = totalCards > 0 ? Math.round((doneCount / totalCards) * 100) : 0;

  cfdHighlightEl.textContent = totalCards > 0
    ? `${doneCount} de ${totalCards} tarjetas completadas (${donePct}% de avance) y ${activeCount} en flujo activo.`
    : 'Aún no hay tarjetas suficientes para proyectar flujo acumulado.';

  cfdLegendEl.innerHTML = `
    <li class="analytics-legend__item">
      <span class="analytics-legend__dot" style="background-color: #D46743;"></span>
      <span>Pendientes / En progreso: <strong>${activeCount}</strong></span>
    </li>
    <li class="analytics-legend__item">
      <span class="analytics-legend__dot" style="background-color: #1D8FE1;"></span>
      <span>Completadas (Hecho): <strong>${doneCount}</strong></span>
    </li>
  `;

  // Gráfica de áreas acumuladas SVG proporcional a los datos reales del tablero
  const maxVal = Math.max(totalCards, 1);
  const doneHeight = Math.round((doneCount / maxVal) * 105);
  const totalHeight = Math.round((totalCards / maxVal) * 115);

  const yTotal = 135 - totalHeight;
  const yDone = 135 - doneHeight;

  cfdSvgEl.innerHTML = `
    <line x1="20" y1="15" x2="20" y2="135" stroke="#999999" stroke-width="1" />
    <line x1="20" y1="135" x2="245" y2="135" stroke="#999999" stroke-width="1" />
    <polygon points="20,135 20,115 95,95 170,${Math.max(25, yTotal + 12)} 245,${Math.max(20, yTotal)} 245,135" fill="#E89B5B" opacity="0.9" />
    <polygon points="20,135 20,128 95,118 170,${Math.max(40, yDone + 10)} 245,${Math.max(30, yDone)} 245,135" fill="#1D8FE1" opacity="0.92" />
  `;
}

function renderPriorityPanel(byPriority) {
  const alta = Number(byPriority.alta ?? 0);
  const media = Number(byPriority.media ?? 0);
  const baja = Number(byPriority.baja ?? 0);
  const sum = alta + media + baja;

  const items = [
    { label: 'Alta', count: alta, color: '#EF233C' },
    { label: 'Media', count: media, color: '#FACC15' },
    { label: 'Baja', count: baja, color: '#22C55E' },
  ];

  const top = [...items].sort((a, b) => b.count - a.count)[0];
  priorityHighlightEl.textContent = sum > 0
    ? `Mayor concentración en prioridad ${top.label} (${top.count} de ${sum} tarjetas).`
    : 'No hay tarjetas clasificadas por prioridad todavía.';

  priorityLegendEl.innerHTML = items
    .map((item) => {
      const pct = sum > 0 ? Math.round((item.count / sum) * 100) : 0;
      return `
        <li class="analytics-legend__item">
          <span class="analytics-legend__dot" style="background-color: ${item.color};"></span>
          <span>${item.label}: <strong>${item.count}</strong> (${pct}%)</span>
        </li>
      `;
    })
    .join('');

  if (sum === 0) {
    priorityPieEl.style.background = 'conic-gradient(#E5E5E5 0deg 360deg)';
    return;
  }

  const degAlta = (alta / sum) * 360;
  const degMedia = degAlta + (media / sum) * 360;
  priorityPieEl.style.background = `conic-gradient(
    #EF233C 0deg ${degAlta}deg,
    #FACC15 ${degAlta}deg ${degMedia}deg,
    #22C55E ${degMedia}deg 360deg
  )`;
}

async function loadMetrics() {
  setStatus('Cargando métricas del tablero...');

  try {
    const [metricsResult, boardResult] = await Promise.allSettled([
      getBoardMetrics(boardId),
      getBoard(boardId),
    ]);

    const boardData = boardResult.status === 'fulfilled' ? boardResult.value : null;
    let metricsData = metricsResult.status === 'fulfilled' ? metricsResult.value : null;

    // 1. Respaldo desde getBoard(boardId) si GET /boards/{id}/metrics devuelve 404/405
    if (!metricsData && boardData) {
      const cols = (boardData.columns ?? []).map((col) => ({
        column_id: col.id,
        name: col.name,
        card_count: (col.cards ?? []).length,
        wip_limit: Number(col.wip_limit ?? 0),
      }));
      metricsData = {
        board_id: boardId,
        board_name: boardData.name,
        total_cards: cols.reduce((acc, c) => acc + c.card_count, 0),
        columns: cols,
        cycle_time: null,
      };
    }


    if (!metricsData) {
      throw new Error('No se pudieron obtener los datos del tablero.');
    }

    const boardName = metricsData.board_name ?? boardData?.name ?? `Proyecto #${boardId}`;
    titleEl.textContent = `Métricas de ${boardName}`;

    const columns = metricsData.columns ?? [];
    const totalCards = Number(
      metricsData.total_cards ?? columns.reduce((acc, c) => acc + Number(c.card_count ?? c.count ?? 0), 0)
    );

    const totalWipUsed = columns.reduce((acc, c) => {
      const limit = Number(c.wip_limit ?? 0);
      return limit > 0 ? acc + Number(c.card_count ?? c.count ?? 0) : acc;
    }, 0);
    const totalWipLimit = columns.reduce((acc, c) => acc + Number(c.wip_limit ?? 0), 0);

    const doneCol = columns.find((c) => /hecho|terminado|done/i.test(c.name || ''));
    const doneCount = doneCol ? Number(doneCol.card_count ?? doneCol.count ?? 0) : 0;

    // Pintar resumen superior
    totalCardsEl.textContent = String(totalCards);
    wipRatioEl.textContent = totalWipLimit > 0 ? `${totalWipUsed} / ${totalWipLimit}` : `${totalCards} / Sin límite`;
    cycleTimeEl.textContent = formatCycleTime(metricsData.cycle_time ?? metricsData.cycle_time_hours);
    doneCardsEl.textContent = `${doneCount} de ${totalCards}`;

    // Pintar tarjetas de columnas y gráficas
    renderColumnCards(columns);
    renderCfdPanel(columns, totalCards, doneCount);

    const priorityCounts = metricsData.by_priority ?? computePriorityCounts(boardData);
    renderPriorityPanel(priorityCounts);

    setStatus('');
  } catch (err) {
    setStatus(`No se pudieron cargar las métricas: ${err.message}`, true);
  }
}

refreshBtn.addEventListener('click', loadMetrics);
loadMetrics();