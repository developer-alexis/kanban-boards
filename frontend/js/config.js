// Configuración global del frontend Kanban Boards
window.APP_CONFIG = {
  API_BASE_URL: 'http://127.0.0.1:8080',
  STORAGE_KEYS: {
    TOKEN: 'token',
    USER: 'kanban_user',
    MOCK_BOARD_PREFIX: 'kanban_mock_board_'
  },
  PRIORITIES: {
    alta: { label: 'Alta', color: '#FF4D4D', className: 'priority-alta' },
    media: { label: 'Media', color: '#FDE047', className: 'priority-media' },
    baja: { label: 'Baja', color: '#4ADE80', className: 'priority-baja' }
  }
};