import { create } from 'zustand'
import { trackingService } from '../services/trackingService'

const notFoundMessage = (value) =>
	`No se encontró información para el identificador: ${value}`

// Identifica la última consulta para descartar respuestas viejas
let requestSeq = 0

export const useTrackingStore = create((set, get) => ({
	// Seguimiento: lista de guías del pedido consultado
	data: null,
	isLoading: false,
	error: null,
	searchId: null,
	searchType: null, // 'order' | 'tracking' | 'document'

	// Pedidos del cliente consultados por documento
	orders: null,
	ordersDocument: null,

	/**
	 * Consulta el seguimiento por pedido ('order') o guía ('tracking').
	 * Conserva la lista de pedidos para poder volver a ella.
	 */
	fetchTracking: async (type, value) => {
		if (!value) return
		const seq = ++requestSeq

		set({ isLoading: true, error: null, data: null, searchId: value, searchType: type })

		try {
			const guides =
				type === 'order'
					? await trackingService.byOrder(value)
					: await trackingService.byGuide(value)
			if (seq !== requestSeq) return
			set({ data: guides, isLoading: false })
		} catch (err) {
			if (seq !== requestSeq) return
			console.error('Tracking Store Error:', err)
			set({
				error: err.status === 404 ? notFoundMessage(value) : err.message || 'Error al consultar el seguimiento',
				isLoading: false,
			})
		}
	},

	/**
	 * Consulta los últimos pedidos del cliente por documento de identidad.
	 */
	fetchOrdersByDocument: async (document) => {
		if (!document) return
		const seq = ++requestSeq

		set({
			isLoading: true,
			error: null,
			data: null,
			orders: null,
			ordersDocument: document,
			searchId: document,
			searchType: 'document',
		})

		try {
			const orders = await trackingService.ordersByDocument(document)
			if (seq !== requestSeq) return
			if (orders.length === 0) {
				set({
					error: `No se encontró ningún pedido para el documento: ${document}`,
					isLoading: false,
				})
				return
			}
			set({ orders, isLoading: false })
		} catch (err) {
			if (seq !== requestSeq) return
			console.error('Orders Store Error:', err)
			set({ error: err.message || 'Error al consultar los pedidos', isLoading: false })
		}
	},

	/** Repite la última consulta */
	retry: () => {
		const { searchType, searchId, fetchTracking, fetchOrdersByDocument } = get()
		if (searchType === 'document') return fetchOrdersByDocument(searchId)
		return fetchTracking(searchType, searchId)
	},

	/** Vuelve a la lista de pedidos del documento */
	backToOrders: () =>
		set((state) => ({
			data: null,
			error: null,
			searchType: 'document',
			searchId: state.ordersDocument,
		})),

	reset: () => {
		requestSeq++
		set({
			data: null,
			isLoading: false,
			error: null,
			searchId: null,
			searchType: null,
			orders: null,
			ordersDocument: null,
		})
	},
}))
