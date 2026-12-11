// Miniatura de un tablero, dibujada con los datos reales (columnas y tarjetas).
// buildBoardPreview(detail) -> elemento. Si detail es null (cargando, error o
// tablero sin columnas) dibuja una miniatura vacía.
// Los estilos .board-preview* están en css/pages/dashboard.css.
const HEX = /^#[0-9A-Fa-f]{6}$/;
const MAX_COLUMNS = 4;
const MAX_NOTES = 6;

function el(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

function buildColumn(column) {
  const wrap = el('div', 'board-preview-column');
  const limit = column.wip_limit ? `/${column.wip_limit}` : '';
  const cards = column.cards ?? [];
  wrap.append(el('p', 'board-preview-column-name', `${column.name} ${cards.length}${limit}`));

  const notes = el('div', 'board-preview-notes');
  for (const card of cards.slice(0, MAX_NOTES)) {
    const note = el('span', 'board-preview-note');
    if (HEX.test(card.color_hex)) note.style.background = card.color_hex;
    notes.append(note);
  }
  wrap.append(notes);
  return wrap;
}

export function buildBoardPreview(detail) {
  const root = el('div', 'board-preview');
  root.setAttribute('aria-hidden', 'true');

  const header = el('div', 'board-preview-header');
  header.append(el('span', 'board-preview-title', detail?.name ?? ''));
  header.append(el('span', 'board-preview-subtitle', detail?.description ?? ''));

  const columns = el('div', 'board-preview-columns');
  const list = detail?.columns ?? [];
  if (list.length) {
    columns.append(...list.slice(0, MAX_COLUMNS).map(buildColumn));
  } else {
    for (let i = 0; i < 3; i++) {
      const ghost = el('div', 'board-preview-column board-preview-column-empty');
      ghost.append(el('p', 'board-preview-column-name'));
      columns.append(ghost);
    }
  }

  root.append(header, columns);
  return root;
}