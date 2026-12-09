import { publicHandler } from '../../_lib/http.js'
import { serviceGet } from '../../_lib/trackingService.js'
import {
	isSameOrderNumber,
	normalizeOrderNumber,
	normalizeTrackingNumber,
	toOrderDetail,
} from '../../_lib/publicData.js'

// GET /api/public/guides/:trackingNumber → pedido con solo los envíos de esa guía
export default publicHandler(async (req, res) => {
	const trackingNumber = normalizeTrackingNumber(req.query.trackingNumber)
	if (!trackingNumber) {
		return res.status(400).json({ success: false, message: 'Número de guía inválido.' })
	}

	const notFound = () =>
		res.status(404).json({ success: false, message: `No se encontró la guía ${trackingNumber}.` })

	const { data: fulfillments } = await serviceGet('/api/fulfillments', {
		trackingNumber,
		limit: 20,
	})
	const orderNumber = fulfillments?.[0]?.order?.orderNumber
	const digits = normalizeOrderNumber(orderNumber)
	if (!digits) return notFound()

	// El listado de envíos no trae productos ni fechas del pedido: se pide el pedido completo
	const { data: orders } = await serviceGet('/api/orders', { orderNumber: digits, limit: 20 })
	const order = (orders || []).find((o) => isSameOrderNumber(o, digits))
	if (!order) return notFound()

	const own = (order.fulfillments || []).filter((f) => f.trackingNumber === trackingNumber)
	return res.status(200).json({
		success: true,
		data: toOrderDetail({ ...order, fulfillments: own }),
	})
})
