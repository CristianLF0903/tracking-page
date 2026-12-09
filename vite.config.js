import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// Rutas de las funciones serverless de /api (las mismas que publica Vercel)
const API_ROUTES = [
	{ pattern: /^\/api\/public\/orders\/?$/, file: '/api/public/orders/index.js' },
	{ pattern: /^\/api\/public\/orders\/([^/]+)\/?$/, file: '/api/public/orders/[orderNumber].js', param: 'orderNumber' },
	{ pattern: /^\/api\/public\/guides\/([^/]+)\/?$/, file: '/api/public/guides/[trackingNumber].js', param: 'trackingNumber' },
]

// Solo en desarrollo: ejecuta las funciones de /api dentro del servidor de Vite
const localApi = () => ({
	name: 'local-api',
	configureServer(server) {
		server.middlewares.use(async (req, res, next) => {
			const url = new URL(req.url, 'http://localhost')
			const route = API_ROUTES.find((r) => r.pattern.test(url.pathname))
			if (!route) return next()

			const query = Object.fromEntries(url.searchParams)
			if (route.param) {
				query[route.param] = decodeURIComponent(url.pathname.match(route.pattern)[1])
			}
			req.query = query
			res.status = (code) => {
				res.statusCode = code
				return res
			}
			res.json = (body) => {
				res.setHeader('Content-Type', 'application/json')
				res.end(JSON.stringify(body))
				return res
			}

			try {
				const { default: handler } = await server.ssrLoadModule(route.file)
				await handler(req, res)
			} catch (error) {
				next(error)
			}
		})
	},
})

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
	// Las funciones de /api leen sus variables (sin prefijo VITE_) de process.env
	Object.assign(process.env, loadEnv(mode, process.cwd(), ''), process.env)

	return {
		base: process.env.APP_BASE_URL || '/',
		plugins: [react(), localApi()],
	}
})
