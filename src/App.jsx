import { useEffect } from 'react'
import Layout from './components/layout/Layout'
import HomePage from './pages/HomePage'
import TrackingPage from './pages/TrackingPage'
import OrdersListPage from './pages/OrdersListPage'
import LoadingPage from './components/common/LoadingPage'
import { useTrackingStore } from './store/useTrackingStore'
import { initIframeMessaging } from './utils/iframeInit'

function App() {
	const isLoading = useTrackingStore((state) => state.isLoading)
	const data = useTrackingStore((state) => state.data)
	const error = useTrackingStore((state) => state.error)
	const searchId = useTrackingStore((state) => state.searchId)
	const orders = useTrackingStore((state) => state.orders)
	const fetchTracking = useTrackingStore((state) => state.fetchTracking)
	const reset = useTrackingStore((state) => state.reset)
	const backToOrders = useTrackingStore((state) => state.backToOrders)

	useEffect(() => {
		initIframeMessaging(fetchTracking, reset)
	}, [fetchTracking, reset])

	const showTracking = Boolean(data || error)
	const cameFromOrders = Boolean(orders?.length)

	return (
		<Layout>
			{isLoading ? (
				<LoadingPage searchId={searchId} />
			) : showTracking ? (
				<TrackingPage
					onBack={cameFromOrders ? backToOrders : reset}
					backLabel={cameFromOrders ? 'Volver a mis pedidos' : 'Volver a buscar'}
				/>
			) : cameFromOrders ? (
				<OrdersListPage onBack={reset} />
			) : (
				<HomePage />
			)}
		</Layout>
	)
}

export default App
