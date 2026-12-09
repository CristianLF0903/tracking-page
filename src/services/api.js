import { API_BASE_URL, REQUEST_TIMEOUT_MS } from '../utils/constants'

/**
 * Error de la API con el código HTTP de la respuesta
 */
export class ApiError extends Error {
	constructor(message, status) {
		super(message)
		this.name = 'ApiError'
		this.status = status
	}
}

/**
 * Cliente HTTP para las funciones /api/public de este proyecto (proxy al servicio de seguimiento).
 * @param {string} path Ruta relativa, ej. "/api/public/orders"
 * @param {Object} params Parámetros de query
 */
export const apiClient = async (path, params = {}) => {
	const query = new URLSearchParams(params).toString()
	const url = `${API_BASE_URL}${path}${query ? `?${query}` : ''}`

	const controller = new AbortController()
	const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

	let response
	try {
		response = await fetch(url, {
			signal: controller.signal,
			referrerPolicy: 'no-referrer',
		})
	} catch (error) {
		if (error.name === 'AbortError') {
			throw new ApiError('El servicio tardó demasiado en responder. Intenta de nuevo.', 0)
		}
		throw new ApiError('No se pudo conectar con el servicio. Revisa tu conexión e intenta de nuevo.', 0)
	} finally {
		clearTimeout(timeout)
	}

	let data
	try {
		data = await response.json()
	} catch {
		throw new ApiError('La respuesta del servicio no es válida.', response.status)
	}

	if (!response.ok || !data?.success) {
		throw new ApiError(data?.message || 'Error en la petición', response.status)
	}

	return data
}
