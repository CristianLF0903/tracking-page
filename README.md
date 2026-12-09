# Tracking Page

Aplicación web para consultar el estado de pedidos y guías de envío. Construida con React, Vite y Tailwind CSS, proporciona una interfaz intuitiva para rastrear envíos mediante integración con APIs externas.

## Características

- 🔍 Búsqueda de pedidos por ID de pedido o número de guía
- 🪪 Búsqueda por documento de identidad: muestra los últimos 5 pedidos para elegir cuál seguir
- 📋 Vista detallada del estado del envío con timeline
- 📱 Interfaz responsiva con Tailwind CSS
- 🎨 Componentes UI reutilizables
- ⚡ Desarrollo rápido con Vite y HMR

## Requisitos Previos

- Node.js >= 18.x
- npm o yarn
- Acceso a las APIs de tracking y órdenes

## Instalación

1. **Clonar el repositorio:**

   ```bash
   git clone https://github.com/CristianLF0903/tracking-page.git
   cd tracking-page
   ```

2. **Instalar dependencias:**

   ```bash
   npm install
   ```

3. **Configurar variables de entorno:**
   Crear un archivo `.env.local` en la raíz del proyecto con las siguientes variables:
   ```
   TRACKING_SERVICE_CLIENT_ID=
   TRACKING_SERVICE_CLIENT_SECRET=
   ```

## Arquitectura

La página no llama directamente al servicio `tracking-web-scraping-service`: su API exige un JWT que se obtiene con `clientId`/`clientSecret`, y esas credenciales no pueden estar en el navegador. Las funciones serverless de `api/` (Vercel) guardan las credenciales, piden el token al servicio (`POST /api/auth/token`) y lo reutilizan hasta que caduca. Solo exponen lecturas con datos mínimos: número de pedido, fechas, estados, nombre de pila, ciudad, productos y guías. No devuelven teléfono, email, documento, apellido ni dirección.

| Búsqueda  | Ruta de la página                         | Rutas del servicio que usa                                     |
| --------- | ----------------------------------------- | -------------------------------------------------------------- |
| Documento | `GET /api/public/orders?document=`        | `GET /api/orders?document=&limit=5`                            |
| Pedido    | `GET /api/public/orders/:orderNumber`     | `GET /api/orders?orderNumber=` (filtra la coincidencia exacta) |
| Guía      | `GET /api/public/guides/:trackingNumber`  | `GET /api/fulfillments?trackingNumber=` y `GET /api/orders?orderNumber=` |

La búsqueda por documento devuelve los últimos 5 pedidos y el cliente elige de cuál ver el seguimiento. El servicio compara el documento exacto, así que se envía sin puntos, espacios ni guiones.

Las rutas aceptan solo `GET` y limitan a `PUBLIC_RATE_LIMIT_PER_MIN` consultas por minuto por IP. El conteo es por instancia de Vercel: es una protección básica, no global.

## Variables de Entorno

| Variable                         | Dónde        | Descripción                                                                                 |
| -------------------------------- | ------------ | ------------------------------------------------------------------------------------------- |
| `TRACKING_SERVICE_CLIENT_ID`     | Servidor     | `clientId` de `POST /api/auth/token` del servicio. **Obligatoria**                          |
| `TRACKING_SERVICE_CLIENT_SECRET` | Servidor     | `clientSecret` del servicio. **Obligatoria**. Nunca con prefijo `VITE_`                     |
| `TRACKING_SERVICE_URL`           | Servidor     | URL del servicio. Por defecto `https://tracking-web-scraping-service.vercel.app`            |
| `PUBLIC_RATE_LIMIT_PER_MIN`      | Servidor     | Consultas por minuto por IP a `/api/public`. Por defecto 30                                 |
| `VITE_API_BASE_URL`              | Front        | Base de las funciones `/api`. Vacío = mismo dominio                                         |
| `VITE_IFRAME_PARENT_ORIGINS`     | Front        | Orígenes permitidos de la página padre cuando se embebe en un iframe (separados por coma)   |

Las variables con prefijo `VITE_` quedan dentro del bundle público; las demás solo las leen las funciones de `api/`.

## Desarrollo

### Ejecutar servidor de desarrollo

`npm run dev` sirve también las funciones de `api/` (un plugin de Vite las ejecuta en local), así que basta con definir las credenciales en `.env.local`.

```bash
npm run dev
```

La aplicación estará disponible en `http://localhost:5173` con Hot Module Replacement (HMR) habilitado.

### Linting

```bash
npm run lint
```

Verifica la calidad del código según las reglas de ESLint configuradas.

## Despliegue

### Compilación para producción

```bash
npm run build
```

Este comando genera una carpeta `dist/` con los archivos optimizados y minificados listos para producción.

### Vercel

El proyecto se despliega en Vercel: sirve el front estático y las funciones de `api/`. `vercel.json` usa `vite build` con base `/`. El script `npm run build` mantiene la base `/mercadeo/WEB-TRACKING-PAGE/` para otros despliegues.

1. Importar el repositorio en Vercel (detecta Vite y `vercel.json`).
2. En Settings > Environment Variables, definir `TRACKING_SERVICE_CLIENT_ID` y `TRACKING_SERVICE_CLIENT_SECRET` (y las opcionales).
3. Cada push despliega; las ramas distintas de la de producción generan previews.

GitHub Pages y otros hosts estáticos no sirven: no ejecutan las funciones de `api/`.

### Previsualizar compilación

```bash
npm run preview
```

Sirve los archivos compilados localmente para probar antes de desplegar.

## Uso como iframe

La aplicación está diseñada para funcionar como iframe en otras páginas web. Utiliza `HashRouter` para evitar conflictos de routeo con la página padre.

### Integración básica

```html
<iframe
	id="tracking-iframe"
	src="https://tu-dominio.com/#/tracking/12345"
	style="width: 100%; height: 600px; border: none; border-radius: 8px;"
	title="Rastreador de pedidos"
/>
```

### Comunicación avanzada (postMessage API)

La app soporta comunicación bidireccional con la página padre mediante `postMessage`:

```javascript
// Obtener referencia al iframe
const iframe = document.getElementById('tracking-iframe')
const iframeOrigin = 'https://tu-dominio.com' // Cambiar según tu dominio

// Esperar a que la app esté lista
window.addEventListener('message', (event) => {
	// Validar origen (IMPORTANTE por seguridad)
	if (event.origin !== iframeOrigin) return

	if (event.data.type === 'IFRAME_READY') {
		console.log('App lista:', event.data.payload)

		// Navegar a un tracking específico
		iframe.contentWindow.postMessage(
			{
				type: 'NAVIGATE_TRACKING',
				payload: { id: '12345' },
			},
			iframeOrigin,
		)
	}

	if (event.data.type === 'PATH_CHANGED') {
		console.log('Ruta actual:', event.data.payload.path)
	}
})
```

### Comandos disponibles

| Comando             | Descripción                     | Ejemplo                                                   |
| ------------------- | ------------------------------- | --------------------------------------------------------- |
| `NAVIGATE_TRACKING` | Navegar a tracking de un pedido | `{ type: 'NAVIGATE_TRACKING', payload: { id: '12345' } }` |
| `NAVIGATE_HOME`     | Volver a la página de inicio    | `{ type: 'NAVIGATE_HOME' }`                               |
| `GET_CURRENT_PATH`  | Obtener la ruta actual          | `{ type: 'GET_CURRENT_PATH' }`                            |

### Eventos que emite la app

| Evento         | Descripción                  | Payload                 |
| -------------- | ---------------------------- | ----------------------- |
| `IFRAME_READY` | La app está lista            | `{ timestamp: number }` |
| `PATH_CHANGED` | La ruta cambió               | `{ path: string }`      |
| `CURRENT_PATH` | Respuesta a GET_CURRENT_PATH | `{ path: string }`      |

### Ejemplo completo

```html
<!DOCTYPE html>
<html>
	<head>
		<title>Mi tienda</title>
	</head>
	<body>
		<h1>Estado de tu pedido</h1>

		<button id="btn-track">Ver tracking #12345</button>

		<iframe
			id="tracking-iframe"
			src="https://tracking.mitienda.com/"
			style="width: 100%; height: 600px; border: 1px solid #ccc; border-radius: 8px; margin-top: 20px;"
			title="Rastreador de pedidos"
		/>

		<script>
			const iframe = document.getElementById('tracking-iframe')
			const IFRAME_ORIGIN = 'https://tracking.mitienda.com'

			// Escuchar eventos del iframe
			window.addEventListener('message', (event) => {
				if (event.origin !== IFRAME_ORIGIN) return

				if (event.data.type === 'IFRAME_READY') {
					console.log('✓ App de tracking lista')
				}

				if (event.data.type === 'PATH_CHANGED') {
					console.log('Ruta: ' + event.data.payload.path)
				}
			})

			// Botón para navegar a tracking
			document.getElementById('btn-track').addEventListener('click', () => {
				iframe.contentWindow.postMessage(
					{
						type: 'NAVIGATE_TRACKING',
						payload: { id: '#12345' },
					},
					IFRAME_ORIGIN,
				)
			})
		</script>
	</body>
</html>
```

### Consideraciones de seguridad

⚠️ **IMPORTANTE**: En producción, siempre valida el `event.origin`:

```javascript
// ✅ CORRECTO
if (event.origin !== 'https://dominio-padre-esperado.com') return

// ❌ NO HACER ESTO
// window.addEventListener('message', (event) => {
//   // Sin validar origen = INSEGURO
// });
```

### Notas técnicas

- La app usa `HashRouter` (rutas con `#`) para compatibilidad con iframes y servidores estáticos
- Los mensajes entre iframe y padre deben estar en formato JSON
- El origen debe coincidir exactamente (protocolo, dominio, puerto)
- Compatible con cualquier marco de trabajo en la página padre (Angular, Vue, etc.)

## Estructura del Proyecto

```
├── api/                 # Funciones serverless (Vercel): proxy al servicio de seguimiento
│   ├── _lib/            # Cliente del servicio, recorte de datos, límite de peticiones
│   └── public/          # Rutas /api/public/orders y /api/public/guides
├── tests/               # Pruebas de las funciones (npm test)
├── src/
│   ├── components/       # Componentes React reutilizables
│   ├── pages/           # Páginas principales
│   ├── services/        # Servicios API
│   ├── hooks/           # Custom hooks
│   ├── store/           # Estado global (Zustand)
│   ├── utils/           # Funciones auxiliares y constantes
│   ├── assets/          # Recursos estáticos
│   └── App.jsx          # Componente raíz
├── public/              # Archivos públicos estáticos
├── dist/                # Salida compilada (generada con build)
└── vite.config.js       # Configuración de Vite
```

## Dependencias Principales

- **React 19.2.5**: Librería UI
- **Vite 8.0.10**: Bundler y herramienta de desarrollo
- **React Router DOM 7.14.2**: Enrutamiento
- **Tailwind CSS 4.2.4**: Estilos CSS
- **Zustand 5.0.12**: Gestión de estado
- **Lucide React 1.12.0**: Iconos SVG

## Solución de problemas

### CORS

La página llama a sus propias funciones `/api` en el mismo dominio, así que no hay CORS. Si usas `VITE_API_BASE_URL` apuntando a otro dominio, ese dominio debe permitir el origen de la página.

### Error de variables de entorno

Verifica que el archivo `.env.local` existe en la raíz y que todas las variables están definidas sin espacios extra. Si las consultas responden 500, faltan `TRACKING_SERVICE_CLIENT_ID` o `TRACKING_SERVICE_CLIENT_SECRET`; si responden 502, revisa los logs de la función (credenciales inválidas o servicio caído).

### Build fallando

Ejecuta `npm run lint` para detectar problemas de código y resuelve cualquier error.

## Contribuir

Las contribuciones son bienvenidas. Por favor:

1. Fork el proyecto
2. Crea una rama para tu feature (`git checkout -b feature/AmazingFeature`)
3. Commit tus cambios (`git commit -m 'Add some AmazingFeature'`)
4. Push a la rama (`git push origin feature/AmazingFeature`)
5. Abre un Pull Request

## Licencia

Este proyecto está bajo la Licencia MIT. Ver archivo `LICENSE` para más detalles.
