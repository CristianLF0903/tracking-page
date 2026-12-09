import { apiClient } from './api'

const toProduct = (product = {}) => ({
	product_id: product.productId,
	name: product.name,
	sku: product.sku,
	quantity: product.quantity,
	url_img: product.urlImg,
})

/**
 * Convierte el detalle de un pedido del servicio en la lista de guías que usa la UI.
 * Un pedido sin envíos se muestra como una guía "PENDIENTE" con todos sus productos.
 */
export const toGuides = (order) => {
	const base = {
		_order_name: order.orderNumber,
		_order_created_at: order.createdAt,
		_order_status: order.status,
		_delivery_method: order.deliveryMethod,
		_customer_first_name: order.customer?.firstName || '',
		_customer_city: order.shippingAddress?.city || '',
		_customer_province: order.shippingAddress?.province || '',
	}

	if (!order.fulfillments?.length) {
		return [
			{
				...base,
				_fulfillment_status: order.cancelled ? 'Cancelado' : 'Preparando',
				_tracking_number: 'PENDIENTE',
				_tracking_company: 'Madecentro',
				_fulfillment_created_at: order.createdAt,
				_products: (order.products || []).map(toProduct),
			},
		]
	}

	return order.fulfillments.map((fulfillment) => ({
		...base,
		_fulfillment_id: fulfillment.id,
		_fulfillment_status: order.cancelled ? 'Cancelado' : fulfillment.status,
		_tracking_number: fulfillment.trackingNumber || 'PENDIENTE',
		_tracking_company: fulfillment.trackingCompany || 'Madecentro',
		_tracking_url: fulfillment.trackingUrl,
		_fulfillment_created_at:
			fulfillment.lastCarrierUpdateAt || fulfillment.fulfillmentCreatedAt || order.createdAt,
		// Un único envío sin productos registrados: se muestran los del pedido
		_products: (fulfillment.products?.length || order.fulfillments.length > 1
			? fulfillment.products || []
			: order.products || []
		).map(toProduct),
	}))
}

/**
 * Consultas a las funciones /api/public, que llaman al tracking-web-scraping-service
 */
export const trackingService = {
	/** Seguimiento por número de pedido (con o sin #) */
	byOrder: async (orderNumber) => {
		const clean = orderNumber.trim().replace(/^#/, '')
		const { data } = await apiClient(`/api/public/orders/${encodeURIComponent(clean)}`)
		return toGuides(data)
	},

	/** Seguimiento por número de guía */
	byGuide: async (trackingNumber) => {
		const { data } = await apiClient(`/api/public/guides/${encodeURIComponent(trackingNumber.trim())}`)
		return toGuides(data)
	},

	/** Últimos pedidos del cliente por documento de identidad */
	ordersByDocument: async (document) => {
		const { data } = await apiClient('/api/public/orders', { document: document.trim() })
		return data
	},
}
