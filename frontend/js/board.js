/* Estilos específicos de la vista del tablero (Board page v1) */

.board-page {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background-color: #ffffff;
  color: #1f2937;
  overflow-x: hidden;
}

/* 1. Barra superior oscura del tablero */
.board-topbar {
  background-color: #5a5a5a;
  color: #ffffff;
  padding: 0.9rem 1.5rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.5rem;
}

.board-topbar__title {
  font-size: 1.5rem;
  font-weight: 500;
  margin: 0;
  white-space: nowrap;
}

.board-topbar__desc {
  font-size: 0.9rem;
  color: #e5e7eb;
  margin: 0;
  max-width: 65%;
  line-height: 1.35;
}

/* 2. Sub-barra gris de controles y encabezados */
.board-subbar {
  background-color: #d9d9d9;
  display: flex;
  align-items: stretch;
  min-height: 46px;
  border-bottom: 1px solid #bdbdbd;
}

.sidebar-toggle-btn {
  width: 56px;
  background-color: #459388;
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.2s ease;
  flex-shrink: 0;
}

.sidebar-toggle-btn:hover {
  background-color: #387a71;
}

.sidebar-toggle-btn img {
  width: 22px;
  height: 22px;
  transition: transform 0.25s ease;
}

.sidebar-toggle-btn.is-open img {
  transform: rotate(180deg);
}

.add-column-btn {
  width: 52px;
  background-color: #d9d9d9;
  border: none;
  border-left: 1px solid #9ca3af;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
}

.add-column-btn:hover {
  background-color: #c7c7c7;
}

.add-column-btn img {
  width: 22px;
  height: 22px;
}

/* 3. Contenedor principal + Menú lateral desplegable */
.board-workspace {
  flex: 1;
  display: flex;
  position: relative;
  overflow: hidden;
}

.board-sidebar {
  width: 230px;
  background-color: #00c4b4;
  color: #111827;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 1rem 0.85rem;
  flex-shrink: 0;
  transition: margin-left 0.25s ease;
}

.board-sidebar.is-collapsed {
  margin-left: -230px;
}

.sidebar-profile {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding-bottom: 0.85rem;
  border-bottom: 1px solid rgba(0, 0, 0, 0.15);
  margin-bottom: 0.85rem;
  font-weight: 600;
  font-size: 0.9rem;
}

.sidebar-profile img {
  width: 28px;
  height: 28px;
}

.sidebar-projects {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  flex: 1;
  overflow-y: auto;
}

.sidebar-project-item {
  background-color: #e5e7eb;
  color: #1f2937;
  border: none;
  border-radius: 4px;
  padding: 0.5rem 0.75rem;
  text-align: left;
  font-size: 0.85rem;
  cursor: pointer;
  text-decoration: none;
  display: block;
}

.sidebar-project-item:hover,
.sidebar-project-item.is-active {
  background-color: #ffffff;
  font-weight: 600;
}

.sidebar-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 0.75rem;
  border-top: 1px solid rgba(0, 0, 0, 0.15);
}

.sidebar-icon-btn {
  background: transparent;
  border: none;
  cursor: pointer;
  padding: 0.35rem;
  border-radius: 6px;
}

.sidebar-icon-btn:hover {
  background-color: rgba(255, 255, 255, 0.25);
}

.sidebar-icon-btn img {
  width: 24px;
  height: 24px;
}

/* 4. Columnas del tablero Kanban */
.columns-scroll-area {
  flex: 1;
  display: flex;
  overflow-x: auto;
  min-height: calc(100vh - 110px);
}

.kanban-column {
  min-width: 310px;
  flex: 1;
  display: flex;
  flex-direction: column;
  border-right: 1px solid #9ca3af;
  background-color: #ffffff;
}

.kanban-column:last-child {
  border-right: none;
}

.kanban-column__header {
  background-color: #d9d9d9;
  padding: 0.65rem 1rem;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  border-bottom: 1px solid #bdbdbd;
  position: relative;
}

.kanban-column__title {
  font-size: 1rem;
  font-weight: 500;
  margin: 0;
}

.kanban-column__wip {
  font-size: 0.9rem;
  font-weight: 600;
  color: #374151;
}

.kanban-column__wip.is-full {
  color: #dc2626;
  background-color: #fee2e2;
  padding: 0.1rem 0.45rem;
  border-radius: 999px;
}

.kanban-column__edit-btn {
  position: absolute;
  right: 0.6rem;
  background: transparent;
  border: none;
  cursor: pointer;
  font-size: 0.85rem;
  color: #4b5563;
  padding: 0.2rem 0.4rem;
  border-radius: 4px;
}

.kanban-column__edit-btn:hover {
  background-color: rgba(0, 0, 0, 0.08);
}

/* 5. Grid de Post-its dentro de cada columna */
.kanban-column__body {
  padding: 1.25rem 1rem;
  display: grid;
  grid-template-columns: repeat(2, minmax(125px, 1fr));
  gap: 1.1rem;
  align-content: start;
  flex: 1;
}

.kanban-column__body.is-drag-over {
  background-color: #f0fdfa;
}

.postit-card {
  padding: 0.75rem;
  min-height: 118px;
  border-radius: 2px;
  box-shadow: 2px 4px 8px rgba(0, 0, 0, 0.16);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
  position: relative;
  user-select: none;
}

.postit-card:nth-child(odd) {
  transform: rotate(-1.5deg);
}

.postit-card:nth-child(even) {
  transform: rotate(1.2deg);
}

.postit-card:hover {
  transform: scale(1.04) rotate(0deg);
  box-shadow: 4px 8px 14px rgba(0, 0, 0, 0.22);
  z-index: 2;
}

/* Colores por prioridad según Figma */
.postit-card.priority-alta {
  background-color: #ff595e;
  color: #111827;
}

.postit-card.priority-media {
  background-color: #fde047;
  color: #111827;
}

.postit-card.priority-baja {
  background-color: #4ade80;
  color: #111827;
}

.postit-card__title {
  font-size: 0.85rem;
  font-weight: 700;
  margin: 0 0 0.35rem 0;
  line-height: 1.2;
}

.postit-card__desc {
  font-size: 0.75rem;
  margin: 0;
  opacity: 0.9;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.postit-card__actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.25rem;
  margin-top: 0.5rem;
}

.postit-move-btn {
  background: rgba(255, 255, 255, 0.55);
  border: 1px solid rgba(0, 0, 0, 0.2);
  border-radius: 4px;
  font-size: 0.7rem;
  padding: 0.1rem 0.35rem;
  cursor: pointer;
}

.postit-move-btn:hover {
  background: #ffffff;
}

/* Botón + dentro de cada columna para agregar tarjeta */
.add-card-slot {
  min-height: 118px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.add-card-circle-btn {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 1.5px solid #1f2937;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.add-card-circle-btn:hover {
  background-color: #f3f4f6;
}

.add-card-circle-btn img {
  width: 16px;
  height: 16px;
}

/* 6. Botón flotante hacia Métricas (esquina inferior derecha) */
.metrics-fab {
  position: fixed;
  right: 1.25rem;
  bottom: 1.25rem;
  width: 46px;
  height: 38px;
  background-color: #ffffff;
  border: 2px solid #111827;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.15);
  cursor: pointer;
  z-index: 20;
}

.metrics-fab:hover {
  background-color: #f3f4f6;
}

.metrics-fab img {
  width: 24px;
  height: 24px;
}

/* 7. Alerta flotante de Límite WIP alcanzado (modalWip) */
.wip-alert-toast {
  position: fixed;
  top: 4.5rem;
  right: 1.25rem;
  width: 320px;
  background-color: #4b5563;
  color: #ffffff;
  border-radius: 6px;
  padding: 0.9rem 1rem;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.3);
  z-index: 60;
  display: none;
  flex-direction: column;
  gap: 0.65rem;
}

.wip-alert-toast.is-visible {
  display: flex;
}

.wip-alert-toast__header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.5rem;
  font-size: 0.85rem;
  line-height: 1.35;
}

.wip-alert-toast__close {
  background-color: #dc2626;
  color: #ffffff;
  border: none;
  border-radius: 4px;
  width: 22px;
  height: 22px;
  cursor: pointer;
  font-weight: bold;
  flex-shrink: 0;
}

.wip-alert-toast__ok {
  align-self: center;
  background-color: #2563eb;
  color: #ffffff;
  border: none;
  border-radius: 4px;
  padding: 0.3rem 1.25rem;
  font-size: 0.8rem;
  cursor: pointer;
}

/* 8. Modales (Post-it Nueva/Editar Tarjeta y Modal Columna) */
.kanban-modal-backdrop {
  position: fixed;
  inset: 0;
  background-color: rgba(0, 0, 0, 0.45);
  display: none;
  align-items: center;
  justify-content: center;
  z-index: 50;
  padding: 1rem;
}

.kanban-modal-backdrop.is-open {
  display: flex;
}

.postit-modal {
  width: 100%;
  max-width: 360px;
  min-height: 360px;
  padding: 1.25rem;
  border-radius: 4px;
  box-shadow: 0 15px 35px rgba(0, 0, 0, 0.3);
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  position: relative;
  transition: background-color 0.2s ease;
}

.postit-modal.priority-alta { background-color: #ff595e; }
.postit-modal.priority-media { background-color: #fde047; }
.postit-modal.priority-baja { background-color: #4ade80; }

.priority-dots {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  position: absolute;
  left: 0.85rem;
  top: 1.1rem;
}

.priority-dot {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 2px solid transparent;
  cursor: pointer;
}

.priority-dot[data-priority="baja"] { background-color: #22c55e; }
.priority-dot[data-priority="media"] { background-color: #eab308; }
.priority-dot[data-priority="alta"] { background-color: #ef4444; }

.priority-dot.is-selected {
  border-color: #111827;
  box-shadow: 0 0 0 2px #ffffff;
}

.postit-modal__form {
  margin-left: 2rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  flex: 1;
}

.postit-modal__input,
.postit-modal__textarea {
  background: rgba(255, 255, 255, 0.55);
  border: 1px solid rgba(0, 0, 0, 0.2);
  border-radius: 6px;
  padding: 0.5rem 0.65rem;
  font-family: inherit;
  font-size: 0.9rem;
  color: #111827;
}

.postit-modal__textarea {
  min-height: 130px;
  resize: vertical;
}

.postit-modal__actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-top: auto;
}

.column-modal-box {
  background-color: #ffffff;
  width: 100%;
  max-width: 400px;
  border-radius: 14px;
  padding: 1.5rem;
  box-shadow: 0 15px 35px rgba(0, 0, 0, 0.25);
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.column-modal-box input {
  width: 100%;
  padding: 0.55rem 0.75rem;
  border: 1px solid #d1d5db;
  border-radius: 8px;
  font-size: 0.95rem;
}