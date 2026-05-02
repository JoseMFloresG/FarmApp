# Farm Irrigation

Farm Irrigation is split into independent parts with the backend as the central API.

## Architecture

- `backend/` - central API. Frontend clients call this service.
- `frontend/` - React/Vite PWA dashboard.
- `mobile-app/` - future Flutter app. It should call only the backend, never the simulator.
- `device-simulator/` - development-only fake hardware valve panel with LEDs.
- `firmware/` - future real ESP32/STM32 controller code.

Expected flow:

```text
frontend/ or mobile-app/ -> backend/ -> device-simulator/
```

Later, real firmware can replace or sit beside `device-simulator/`.

## Hardware model

The simulated and future real controller use valves:

```text
Pozo -- [wellValve] --> Estanque
Estanque -- [tankValve] --> Main irrigation pipe
Main irrigation pipe -- [zone valve] --> Nogales 1
Main irrigation pipe -- [zone valve] --> Nogales 2
Main irrigation pipe -- [zone valve] --> Frutales
```

The backend is the source of truth. It sends valve commands to the simulator through `DEVICE_BASE`.

Frontend clients send high-level commands to the backend:
- fill tank
- irrigate one zone
- stop everything

They should never send raw valve states directly.

## Device simulator

Run it independently:

```bash
cd device-simulator
npm install
npm run dev
```

Then configure the backend:

```env
DEVICE_BASE=http://localhost:4000
```

The frontend still runs independently:

```bash
cd frontend
npm run dev
```

## Production URLs

Production is designed for a NUC Ubuntu Server behind Cloudflare Tunnel:

- `https://farm.fgjose.com` serves the frontend PWA.
- `https://api.fgjose.com` serves the backend API.

See [deployment/cloudflare-tunnel.md](deployment/cloudflare-tunnel.md).

## Production Security

The public API uses a single-admin login for the current MVP:

- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/auth/logout`

Control and schedule endpoints require a JWT bearer token. The backend reads `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, and `JWT_SECRET` from the production env file. Store only a bcrypt password hash, never the plain password.

## Docker

Production Docker files live in:

- `backend/Dockerfile`
- `frontend/Dockerfile`
- `deployment/docker-compose.prod.yml`

The production compose stack includes only frontend and backend. Real hardware is not included yet, and `DEVICE_MODE` defaults to `demo` for the MVP.
