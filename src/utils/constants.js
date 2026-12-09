// URL base de las funciones /api (mismo dominio en Vercel). Vacío = mismo origen.
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '')

// Tiempo máximo de espera de una consulta al servicio
export const REQUEST_TIMEOUT_MS = 20000

export const STATUS_MAP = {
  PREPARING: 'Preparando',
  DISPATCHED: 'Despachado',
  IN_TRANSIT: 'En camino',
  DELIVERED: 'Entregado',
  CON_NOVEDAD: 'Con Novedad',
};

export const STATUS_FLOW = [
  'Preparando',
  'Despachado',
  'En camino',
  'Entregado',
];

// Estados del servicio → estados que muestra la página
export const SERVICE_STATUS_MAP = {
  Preparando: 'Preparando',
  Enviado: 'Despachado',
  'En camino': 'En camino',
  Entregado: 'Entregado',
  Novedad: 'Con Novedad',
  Cancelado: 'Cancelado',
};

export const toDisplayStatus = (status) =>
  SERVICE_STATUS_MAP[status] || status || 'Preparando'

export const statusBadgeVariant = (status) => {
  if (status === 'Entregado') return 'success'
  if (status === 'Cancelado') return 'error'
  if (status?.toLowerCase().includes('novedad')) return 'warning'
  return 'primary'
}
