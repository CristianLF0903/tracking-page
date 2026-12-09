import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'

import ordersHandler from '../api/public/orders/index.js'
import orderHandler from '../api/public/orders/[orderNumber].js'
import guideHandler from '../api/public/guides/[trackingNumber].js'
import { resetTokenCache } from '../api/_lib/trackingService.js'
import { resetRateLimit } from '../api/_lib/http.js'
import { normalizeDocument, summarizeOrderStatus } from '../api/_lib/publicData.js'

process.env.TRACKING_SERVICE_URL = 'https://service.test'
process.env.TRACKING_SERVICE_CLIENT_ID = 'id'
process.env.TRACKING_SERVICE_CLIENT_SECRET = 'secret'

const ORDER = {
	_id: '111',
	orderNumber: '#1001',
	deliveryMethod: 'shipping',
	shopifyCreatedAt: '2026-12-01T10:00:00Z',
	cancelledAt: null,
	customer: { name: 'Ana Pérez', firstName: 'Ana', lastName: 'Pérez', document: '1036123456', phone: '3001234567', email: 'ana@example.com' },
	shippingAddress: { address1: 'Calle 1 # 2-3', city: 'Medellín', province: 'Antioquia' },
	products: [{ productId: 'p1', name: 'Tablero', sku: 'SKU1', quantity: 2, urlImg: 'https://img/1.jpg', vendor: 'X' }],
	fulfillments: [
		{ _id: 'f1', status: 'En camino', trackingCompany: 'Envia', trackingNumber: '777', trackingUrl: 'https://envia.co', products: [] },
		{ _id: 'f2', status: 'Entregado', trackingCompany: 'Envia', trackingNumber: '888', trackingUrl: '', products: [] },
	],
}
const OTHER = { ...ORDER, _id: '222', orderNumber: '#10011', fulfillments: [] }

// JWT falso con exp dentro de 1 hora
const fakeJwt = () =>
	`x.${Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url')}.y`

let calls
let routes

const json = (status, body) => ({ ok: status < 400, status, json: async () => body })

globalThis.fetch = async (url, options = {}) => {
	const u = new URL(url)
	calls.push({ path: u.pathname, params: Object.fromEntries(u.searchParams), options })
	if (u.pathname === '/api/auth/token') return json(200, { success: true, token: fakeJwt() })
	const route = routes[u.pathname]
	return route ? route(u, options) : json(404, { success: false, message: 'Ruta no encontrada' })
}

const run = async (handler, query = {}, { method = 'GET', ip = '1.1.1.1' } = {}) => {
	const res = {
		statusCode: 200,
		headers: {},
		body: null,
		setHeader(k, v) { this.headers[k] = v },
		status(code) { this.statusCode = code; return this },
		json(body) { this.body = body; return this },
	}
	await handler({ method, query, headers: { 'x-forwarded-for': ip } }, res)
	return res
}

beforeEach(() => {
	calls = []
	routes = {}
	resetTokenCache()
	resetRateLimit()
})

test('normaliza documento y resume estado', () => {
	assert.equal(normalizeDocument('1.036.123.456'), '1036123456')
	assert.equal(normalizeDocument('123'), null)
	assert.equal(summarizeOrderStatus({}, []), 'Preparando')
	assert.equal(summarizeOrderStatus({ cancelledAt: 'x' }, [{ status: 'Entregado' }]), 'Cancelado')
	assert.equal(summarizeOrderStatus({}, [{ status: 'Entregado' }, { status: 'Novedad' }]), 'Novedad')
	assert.equal(summarizeOrderStatus({}, [{ status: 'Entregado' }, { status: 'En camino' }]), 'En camino')
})

test('pedidos por documento: autentica, limita a 5 y oculta datos personales', async () => {
	routes['/api/orders'] = () => json(200, { success: true, data: [ORDER, OTHER] })
	const res = await run(ordersHandler, { document: '1.036.123.456' })

	assert.equal(res.statusCode, 200)
	const ordersCall = calls.find((c) => c.path === '/api/orders')
	assert.deepEqual(ordersCall.params, { document: '1036123456', limit: '5' })
	assert.match(ordersCall.options.headers.Authorization, /^Bearer x\./)
	assert.equal(res.body.data.length, 2)
	assert.equal(res.body.data[0].status, 'En camino')
	assert.equal(res.body.data[0].productsCount, 2)

	const out = JSON.stringify(res.body)
	for (const secret of ['3001234567', 'ana@example.com', '1036123456', 'Calle 1', 'Pérez', 'secret']) {
		assert.ok(!out.includes(secret), `No debe exponer: ${secret}`)
	}
})

test('documento inválido → 400 sin llamar al servicio', async () => {
	const res = await run(ordersHandler, { document: '12' })
	assert.equal(res.statusCode, 400)
	assert.equal(calls.length, 0)
})

test('reutiliza el token entre peticiones', async () => {
	routes['/api/orders'] = () => json(200, { success: true, data: [] })
	await run(ordersHandler, { document: '1036123456' })
	await run(ordersHandler, { document: '1036123456' })
	assert.equal(calls.filter((c) => c.path === '/api/auth/token').length, 1)
})

test('token rechazado (401) → renueva y reintenta una vez', async () => {
	let first = true
	routes['/api/orders'] = () => {
		if (first) { first = false; return json(401, { success: false, message: 'caducado' }) }
		return json(200, { success: true, data: [] })
	}
	const res = await run(ordersHandler, { document: '1036123456' })
	assert.equal(res.statusCode, 200)
	assert.equal(calls.filter((c) => c.path === '/api/auth/token').length, 2)
})

test('pedido por número: coincidencia exacta, ignora coincidencias parciales', async () => {
	routes['/api/orders'] = () => json(200, { success: true, data: [OTHER, ORDER] })
	const res = await run(orderHandler, { orderNumber: '#1001' })
	assert.equal(res.statusCode, 200)
	assert.equal(res.body.data.orderNumber, '#1001')
	assert.equal(res.body.data.customer.firstName, 'Ana')
	assert.equal(res.body.data.fulfillments.length, 2)
	assert.equal(res.body.data.fulfillments[0].id, 'f1')

	routes['/api/orders'] = () => json(200, { success: true, data: [OTHER] })
	const missing = await run(orderHandler, { orderNumber: '1001' })
	assert.equal(missing.statusCode, 404)
})

test('guía: devuelve el pedido solo con los envíos de esa guía', async () => {
	routes['/api/fulfillments'] = () =>
		json(200, { success: true, data: [{ _id: 'f1', trackingNumber: '777', order: { orderNumber: '#1001' } }] })
	routes['/api/orders'] = () => json(200, { success: true, data: [ORDER] })

	const res = await run(guideHandler, { trackingNumber: '777' })
	assert.equal(res.statusCode, 200)
	assert.deepEqual(res.body.data.fulfillments.map((f) => f.trackingNumber), ['777'])

	routes['/api/fulfillments'] = () => json(200, { success: true, data: [] })
	const missing = await run(guideHandler, { trackingNumber: '000' })
	assert.equal(missing.statusCode, 404)
})

test('error del servicio → 502 con mensaje genérico', async () => {
	routes['/api/orders'] = () => json(500, { success: false, message: 'Mongo caído: detalle interno' })
	const res = await run(ordersHandler, { document: '1036123456' })
	assert.equal(res.statusCode, 502)
	assert.ok(!res.body.message.includes('Mongo'))
})

test('sin credenciales → 500 genérico, sin llamar al servicio', async () => {
	const saved = process.env.TRACKING_SERVICE_CLIENT_SECRET
	delete process.env.TRACKING_SERVICE_CLIENT_SECRET
	try {
		const res = await run(ordersHandler, { document: '1036123456' })
		assert.equal(res.statusCode, 500)
		assert.equal(calls.length, 0)
	} finally {
		process.env.TRACKING_SERVICE_CLIENT_SECRET = saved
	}
})

test('solo GET y límite de peticiones por IP', async () => {
	const post = await run(ordersHandler, {}, { method: 'POST' })
	assert.equal(post.statusCode, 405)

	process.env.PUBLIC_RATE_LIMIT_PER_MIN = '2'
	try {
		routes['/api/orders'] = () => json(200, { success: true, data: [] })
		await run(ordersHandler, { document: '1036123456' }, { ip: '9.9.9.9' })
		await run(ordersHandler, { document: '1036123456' }, { ip: '9.9.9.9' })
		const blocked = await run(ordersHandler, { document: '1036123456' }, { ip: '9.9.9.9' })
		assert.equal(blocked.statusCode, 429)
		const other = await run(ordersHandler, { document: '1036123456' }, { ip: '8.8.8.8' })
		assert.equal(other.statusCode, 200)
	} finally {
		delete process.env.PUBLIC_RATE_LIMIT_PER_MIN
	}
})
