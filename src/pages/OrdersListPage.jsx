import { ArrowLeft, ChevronRight, Package, Store, Truck } from 'lucide-react'
import Card from '../components/ui/Card'
import Badge from '../components/ui/Badge'
import { useTrackingStore } from '../store/useTrackingStore'
import { formatDate } from '../utils/formatters'
import { statusBadgeVariant, toDisplayStatus } from '../utils/constants'

const OrderSummaryCard = ({ order, onSelect }) => {
	const status = toDisplayStatus(order.status)
	const isPickup = order.deliveryMethod === 'pickup'

	return (
		<li>
			<button
				type="button"
				onClick={() => onSelect(order.orderNumber)}
				className="w-full text-left group focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/20 rounded-2xl"
				aria-label={`Ver seguimiento del pedido ${order.orderNumber}`}
			>
				<Card className="p-5 md:p-6 flex items-center gap-4 border-gray-100 group-hover:border-primary/40 transition-standard">
					<div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0 text-primary">
						<Package size={24} />
					</div>

					<div className="flex-1 min-w-0">
						<div className="flex flex-wrap items-center gap-2 mb-1">
							<span className="font-bold text-secondary-dark">
								Pedido {order.orderNumber}
							</span>
							<Badge variant={statusBadgeVariant(status)}>{status}</Badge>
						</div>
						<p className="text-sm text-secondary/70">
							{formatDate(order.createdAt)}
						</p>
						<p className="text-xs text-secondary/60 mt-1 flex items-center gap-1.5">
							{isPickup ? <Store size={12} /> : <Truck size={12} />}
							{isPickup ? 'Recoge en tienda' : 'Envío a domicilio'}
							{order.productsCount > 0 && (
								<span>
									· {order.productsCount}{' '}
									{order.productsCount === 1 ? 'producto' : 'productos'}
								</span>
							)}
						</p>
					</div>

					<ChevronRight
						size={20}
						className="text-secondary/40 group-hover:text-primary group-hover:translate-x-1 transition-transform flex-shrink-0"
					/>
				</Card>
			</button>
		</li>
	)
}

const OrdersListPage = ({ onBack }) => {
	const orders = useTrackingStore((state) => state.orders)
	const fetchTracking = useTrackingStore((state) => state.fetchTracking)

	if (!orders?.length) return null

	return (
		<div className="py-8 pb-20">
			<button
				onClick={onBack}
				className="inline-flex items-center gap-2 text-primary hover:text-primary-dark font-semibold transition-standard group mb-8"
			>
				<ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
				Volver a buscar
			</button>

			<div className="flex items-center gap-2 mb-2">
				<div className="w-1.5 h-6 bg-primary rounded-full"></div>
				<h1 className="text-xl font-bold text-secondary-dark">Tus últimos pedidos</h1>
			</div>
			<p className="text-sm text-secondary mb-6">
				Elige el pedido del que quieres ver el seguimiento.
			</p>

			<ul className="flex flex-col gap-4">
				{orders.map((order) => (
					<OrderSummaryCard
						key={order.orderNumber}
						order={order}
						onSelect={(orderNumber) => fetchTracking('order', orderNumber)}
					/>
				))}
			</ul>
		</div>
	)
}

export default OrdersListPage
