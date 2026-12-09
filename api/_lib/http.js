import { ServiceError } from './trackingService.js'

const RATE_WINDOW_MS = 60_000
const hits = new Map()

/**
 * Límite de peticiones por IP en memoria. Cada instancia de Vercel lleva su
 * propio conteo: es una protección básica, no global.
 * Devuelve true si la petición puede seguir.
 */
export const allowRequest = (req, res) => {
	const max = Number(process.env.PUBLIC_RATE_LIMIT_PER_MIN) || 30
	const forwarded = req.headers['x-forwarded-for']
	const ip =
		(typeof forwarded === 'string' && forwarded.split(',')[0].trim()) ||
		req.socket?.remoteAddress ||
		'unknown'
	const now = Date.now()

	let entry = hits.get(ip)
	if (!entry || now >= entry.resetAt) {
		entry = { count: 0, resetAt: now + RATE_WINDOW_MS }
		hits.set(ip, entry)
	}
	entry.count += 1

	// Limpieza perezosa para que el mapa no crezca sin control
	if (hits.size > 5000) {
		for (const [key, value] of hits) if (now >= value.resetAt) hits.delete(key)
	}

	if (entry.count > max) {
		res.setHeader('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)))
		res.status(429).json({
			success: false,
			message: 'Demasiadas consultas. Intenta de nuevo en un minuto.',
		})
		return false
	}
	return true
}

/** Envuelve un handler GET: método, límite de peticiones, caché y errores */
export const publicHandler = (fn) => async (req, res) => {
	if (req.method !== 'GET') {
		res.setHeader('Allow', 'GET')
		return res.status(405).json({ success: false, message: 'Método no permitido.' })
	}
	if (!allowRequest(req, res)) return

	res.setHeader('Cache-Control', 'no-store')
	try {
		return await fn(req, res)
	} catch (error) {
		console.error('Error en ruta pública:', error)
		const status = error instanceof ServiceError ? error.status : 500
		return res.status(status).json({
			success: false,
			message:
				status === 404
					? 'No encontrado.'
					: 'No pudimos consultar el seguimiento en este momento. Intenta más tarde.',
		})
	}
}

/** Solo para pruebas */
export const resetRateLimit = () => hits.clear()
