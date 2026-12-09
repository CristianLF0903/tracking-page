// Reduce los datos del servicio a lo mínimo que necesita la página.
// No expone teléfono, email, documento, apellido ni dirección completa.

export const ORDERS_LIMIT = 5

// Orden de avance de un envío; Novedad se trata aparte
const STATUS_PROGRESS = ['Preparando', 'Enviado', 'En camino', 'Entregado']

/** Quita puntos, espacios y guiones. Devuelve null si no es un documento válido. */
export const normalizeDocument = (value) => {
	const clean = String(value ?? '').replace(/[\s.-]/g, '').toUpperCase()
	return /^[A-Z0-9]{5,15}$/.test(clean) ? clean : null
}

/** Acepta "1001" o "#1001"; devuelve solo los dígitos o null. */
export const normalizeOrderNumber = (value) => {
	const clean = String(value ?? '').trim().replace(/^#/, '')
	return /^\d{1,20}$/.test(clean) ? clean : null
}

export const normalizeTrackingNumber = (value) => {
	const clean = String(value ?? '').trim()
	return /^[A-Za-z0-9-]{3,40}$/.test(clean) ? clean : null
}

/** Estado resumido de un pedido a partir de sus envíos */
export const summarizeOrderStatus = (order, fulfillments = []) => {
	if (order?.cancelledAt) return 'Cancelado'
	if (fulfillments.length === 0) return 'Preparando'
	if (fulfillments.some((f) => f.status === 'Novedad')) return 'Novedad'

	// El pedido avanza al ritmo de su envío más atrasado
	const minIndex = Math.min(
		...fulfillments.map((f) => Math.max(STATUS_PROGRESS.indexOf(f.status), 0)),
	)
	return STATUS_PROGRESS[minIndex]
}

const toProduct = (p = {}) => ({
	productId: p.productId || '',
	name: p.name || '',
	sku: p.sku || '',
	quantity: p.quantity || 0,
	urlImg: p.urlImg || '',
})

const toFulfillment = (f) => ({
	id: String(f._id),
	status: f.status,
	trackingCompany: f.trackingCompany || '',
	trackingNumber: f.trackingNumber || '',
	trackingUrl: f.trackingUrl || '',
	fulfillmentCreatedAt: f.fulfillmentCreatedAt || f.createdAt || null,
	lastCarrierUpdateAt: f.lastCarrierUpdateAt || null,
	products: (f.products || []).map(toProduct),
})

export const toOrderSummary = (order) => {
	const fulfillments = order.fulfillments || []
	return {
		orderNumber: order.orderNumber,
		createdAt: order.shopifyCreatedAt || order.createdAt || null,
		deliveryMethod: order.deliveryMethod,
		status: summarizeOrderStatus(order, fulfillments),
		productsCount: (order.products || []).reduce((acc, p) => acc + (p.quantity || 0), 0),
		shipmentsCount: fulfillments.length,
	}
}

export const toOrderDetail = (order) => ({
	...toOrderSummary(order),
	cancelled: Boolean(order.cancelledAt),
	customer: {
		firstName:
			order.customer?.firstName || (order.customer?.name || '').split(' ')[0] || '',
	},
	shippingAddress: {
		city: order.shippingAddress?.city || '',
		province: order.shippingAddress?.province || '',
	},
	products: (order.products || []).map(toProduct),
	fulfillments: (order.fulfillments || []).map(toFulfillment),
})

/** ¿El pedido tiene exactamente ese número? (el filtro del servicio es parcial) */
export const isSameOrderNumber = (order, digits) =>
	String(order?.orderNumber || '').replace(/^#/, '') === digits
