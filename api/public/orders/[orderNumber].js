import { publicHandler } from '../../_lib/http.js'
import { serviceGet } from '../../_lib/trackingService.js'
import { isSameOrderNumber, normalizeOrderNumber, toOrderDetail } from '../../_lib/publicData.js'

// GET /api/public/orders/:orderNumber → seguimiento de un pedido
export default publicHandler(async (req, res) => {
	const digits = normalizeOrderNumber(req.query.orderNumber)
	if (!digits) {
		return res.status(400).json({ success: false, message: 'Número de pedido inválido.' })
	}

	// El filtro orderNumber del servicio es parcial: se busca la coincidencia exacta
	const { data } = await serviceGet('/api/orders', { orderNumber: digits, limit: 20 })
	const order = (data || []).find((o) => isSameOrderNumber(o, digits))
	if (!order) {
		return res.status(404).json({ success: false, message: `No se encontró el pedido #${digits}.` })
	}

	return res.status(200).json({ success: true, data: toOrderDetail(order) })
})
