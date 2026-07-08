# Frontend — Sociedad Juan Martínez de Rozas

Interfaz web de la aplicación de gestión del restaurante (comandas, ventas e inventario).
Consume la API REST del backend.

## Stack

- **Angular 16** (componentes *standalone*, sin NgModules)
- **TypeScript**, **SCSS**
- Enrutamiento con **lazy loading** y **guards** de sesión/rol
- Autenticación con **JWT** (interceptor que adjunta el token)

## Estructura

```
src/app/
├── core/          # servicios (auth, token), interceptores (JWT, errores), guards y modelos
├── shared/        # componentes, pipes y directivas reutilizables
├── layout/        # shell de la app (navegación principal)
├── features/      # una carpeta por sección:
│   ├── auth/           # login
│   ├── usuarios/       # gestión de usuarios
│   ├── zonas-mesas/    # zonas y mesas
│   ├── inventario/     # categorías, productos, stock y alertas
│   ├── tipos-cliente/  # tipos de cliente y descuentos
│   ├── comandas/       # comandas (crear, ítems, estados, anular)
│   ├── ventas/         # cobro y consulta de ventas
│   └── reportes/       # reportes y trazabilidad
├── app.config.ts  # providers (router, HttpClient con interceptores)
└── app.routes.ts  # rutas
```

> Las vistas están, por ahora, en **HTML plano sin estilos**: el diseño visual se define
> en una etapa posterior.

## Configuración

La URL de la API se define en `src/environments/`:

- `environment.development.ts` → `apiUrl: 'http://localhost:3000/api'` (desarrollo)
- `environment.ts` → `apiUrl: '/api'` (producción; se sirve tras el proxy de Nginx)

## Puesta en marcha

1. Instalar dependencias:
   ```bash
   npm install
   ```
2. Levantar el servidor de desarrollo (con el backend corriendo en el puerto 3000):
   ```bash
   npm start
   ```
   Abrir `http://localhost:4200/`.
3. Compilar para producción:
   ```bash
   npm run build
   ```
   El resultado queda en `dist/sjmr-frontend/`.

## Despliegue

Contenerizado con **Docker** (Nginx sirve el build y hace de proxy de `/api` al backend).
Ver `Dockerfile`, `nginx.conf` y `docker-compose.yml`.
