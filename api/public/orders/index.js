import { publicHandler } from '../../_lib/http.js'
import { serviceGet } from '../../_lib/trackingService.js'
import { ORDERS_LIMIT, normalizeDocument, toOrderSummary } from '../../_lib/publicData.js'

// GET /api/public/orders?document= → últimos 5 pedidos del documento
export default publicHandler(async (req, res) => {
	const document = normalizeDocument(req.query.document)
	if (!document) {
		return res.status(400).json({
			success: false,
			message: 'Documento inválido. Ingresa entre 5 y 15 caracteres, sin espacios ni puntos.',
		})
	}

	const { data } = await serviceGet('/api/orders', { document, limit: ORDERS_LIMIT })
	const orders = (data || []).slice(0, ORDERS_LIMIT).map(toOrderSummary)
	return res.status(200).json({ success: true, total: orders.length, data: orders })
})
