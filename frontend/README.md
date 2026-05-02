# Farm Irrigation Frontend

## Install

Run from the `frontend/` folder:

```bash
npm install
```

## Development

```bash
npm run dev
```

Open the app at `http://localhost:5173`.

## App structure

The frontend is now a mobile-first app with five sections:
- Inicio
- Zonas
- Horario
- Eventos
- Más

Use the bottom navigation bar to switch screens.

## Schedule validation

The app validates schedules before saving:
- La hora de fin debe ser mayor que la hora de inicio.
- No se permiten horarios habilitados que se crucen en el mismo día.

## Feedback

The UI shows success messages and processing feedback for actions such as riego, prueba, llenado y gestión de horarios.

## Backend

The frontend expects the backend to run at `http://localhost:3000`.
Make sure the backend is started before using the app.

## Mobile Testing

Use the browser developer tools with a mobile device size such as iPhone.
This app is designed for older users with large buttons, readable text, and a clean screen layout.

## Build

```bash
npm run build
```

Preview the production build locally:

```bash
npm run preview
```

## PWA support

The frontend includes basic Progressive Web App support:
- `public/manifest.webmanifest` defines the installable app metadata.
- `public/sw.js` caches the app shell and static assets for basic offline loading.
- API calls to `http://localhost:3000` are left on the network so the backend behavior is not changed.
- iPhone home-screen icons use `public/icon-192.png` and `public/icon-512.png`.

## Install on iPhone

1. Build and preview the frontend:

```bash
npm run build
npm run preview
```

2. Open the preview URL in Safari on the iPhone.
3. Tap Share.
4. Tap Add to Home Screen.
5. Confirm the name Riego and tap Add.
