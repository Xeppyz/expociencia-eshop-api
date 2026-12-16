# Expociencia e-Shop — Backend (Strapi)

API de la tienda e-Shop hecha con **Strapi 4.10** (base de datos SQLite). La app cliente está en el repo
[expociencia-eshop-app](https://github.com/Xeppyz/expociencia-eshop-app).

Maneja: productos, banners, favoritos, direcciones, pedidos y usuarios (registro / login).

## Requisitos
- **Node 18** (Strapi 4.10 no funciona con Node 20+).
- npm

## Puesta en marcha
```bash
npm install
cp .env.example .env     # en Windows: copy .env.example .env
```
Edita `.env` y rellena `APP_KEYS`, `API_TOKEN_SALT`, `ADMIN_JWT_SECRET`, `TRANSFER_TOKEN_SALT` y `JWT_SECRET`
con valores aleatorios (por ejemplo `node -e "console.log(require('crypto').randomBytes(16).toString('base64'))"`).
`APP_KEYS` son 4 valores separados por coma.

```bash
npm run develop          # http://localhost:1337  (panel: /admin)
```

## Datos de ejemplo (productos, banners, usuario de prueba)
Con Strapi corriendo, en otra terminal:
```bash
node scripts/seed-demo.js
```
Crea un administrador y un usuario de la app con **contraseñas aleatorias**, abre los permisos de la API y carga
4 productos y 2 banners. Las credenciales se guardan en `credenciales-prueba-local.json`
(archivo ignorado por git). Espera que la app esté en `../expociencia-eshop-app` (o pasa la ruta de sus `assets`
como primer argumento).

## Pagos
- **Modo demostración (por defecto):** si no existe `STRIPE_SECRET_KEY` en `.env`, el endpoint `POST /api/payment-order`
  **no contacta a Stripe ni cobra nada**; crea el pedido con un `idPayment` tipo `demo_<timestamp>`.
- **Stripe en modo prueba:** pon `STRIPE_SECRET_KEY=sk_test_...` (llave de tu propia cuenta) en `.env` y
  `PAYMENT_DEMO: false` en la app.

## Archivos de imágenes
Las imágenes se guardan localmente en `public/uploads` (proveedor local de Strapi). No hay claves de AWS en el código.

## Qué NO se sube a git
`.env`, `credenciales-prueba-local.json`, `data.db`, `public/uploads/*`, `node_modules`.
