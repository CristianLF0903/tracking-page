// Cliente del servicio tracking-web-scraping-service (solo servidor).
// Las credenciales viven en variables de entorno de Vercel y nunca llegan al navegador.

const DEFAULT_SERVICE_URL = 'https://tracking-web-scraping-service.vercel.app'
const REQUEST_TIMEOUT_MS = 20000
// Renueva el token un minuto antes de que caduque
const TOKEN_MARGIN_MS = 60_000

export class ServiceError extends Error {
	constructor(message, status) {
		super(message)
		this.name = 'ServiceError'
		this.status = status
	}
}

const serviceUrl = () =>
	(process.env.TRACKING_SERVICE_URL || DEFAULT_SERVICE_URL).replace(/\/+$/, '')

let cachedToken = null // { value, expiresAt }

// Lee la expiración (exp) del JWT sin verificarlo; la verificación la hace el servicio
const jwtExpiresAt = (token) => {
	try {
		const payload = JSON.parse(
			Buffer.from(token.split('.')[1], 'base64url').toString('utf8'),
		)
		return payload.exp ? payload.exp * 1000 : Date.now() + 10 * 60_000
	} catch {
		return Date.now() + 10 * 60_000
	}
}

const fetchWithTimeout = async (url, options = {}) => {
	const controller = new AbortController()
	const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
	try {
		return await fetch(url, { ...options, signal: controller.signal })
	} catch (error) {
		throw new ServiceError(
			error.name === 'AbortError'
				? 'El servicio de seguimiento tardó demasiado en responder.'
				: 'No se pudo conectar con el servicio de seguimiento.',
			502,
		)
	} finally {
		clearTimeout(timeout)
	}
}

const readJson = async (response) => {
	try {
		return await response.json()
	} catch {
		throw new ServiceError('Respuesta inválida del servicio de seguimiento.', 502)
	}
}

export const getToken = async ({ force = false } = {}) => {
	if (!force && cachedToken && Date.now() < cachedToken.expiresAt - TOKEN_MARGIN_MS) {
		return cachedToken.value
	}

	const clientId = process.env.TRACKING_SERVICE_CLIENT_ID
	const clientSecret = process.env.TRACKING_SERVICE_CLIENT_SECRET
	if (!clientId || !clientSecret) {
		throw new ServiceError('Faltan las credenciales del servicio de seguimiento.', 500)
	}

	const response = await fetchWithTimeout(`${serviceUrl()}/api/auth/token`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ clientId, clientSecret }),
	})
	const data = await readJson(response)
	if (!response.ok || !data?.token) {
		console.error('Auth error del servicio:', response.status, data?.message)
		throw new ServiceError('No se pudo autenticar con el servicio de seguimiento.', 502)
	}

	cachedToken = { value: data.token, expiresAt: jwtExpiresAt(data.token) }
	return cachedToken.value
}

/** Solo para pruebas */
export const resetTokenCache = () => {
	cachedToken = null
}

/**
 * GET autenticado al servicio. Si el token caducó (401), lo renueva y reintenta una vez.
 */
export const serviceGet = async (path, params = {}) => {
	const query = new URLSearchParams(params).toString()
	const url = `${serviceUrl()}${path}${query ? `?${query}` : ''}`

	for (let attempt = 0; attempt < 2; attempt++) {
		const token = await getToken({ force: attempt > 0 })
		const response = await fetchWithTimeout(url, {
			headers: { Authorization: `Bearer ${token}` },
		})

		if (response.status === 401 && attempt === 0) continue

		const data = await readJson(response)
		if (!response.ok || !data?.success) {
			console.error(`Error del servicio en ${path}:`, response.status, data?.message)
			throw new ServiceError(
				response.status === 404 ? 'No encontrado' : 'Error al consultar el servicio de seguimiento.',
				response.status === 404 ? 404 : 502,
			)
		}
		return data
	}

	throw new ServiceError('No se pudo autenticar con el servicio de seguimiento.', 502)
}
