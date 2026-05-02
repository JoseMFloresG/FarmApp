# Farm Irrigation Backend

## Install

Run from the `backend/` folder:

```bash
npm install
```

## Development

```bash
npm run dev
```

Environment variables:

```env
NODE_ENV=development
PORT=3000
PUBLIC_APP_URL=http://localhost:5173
PUBLIC_API_URL=http://localhost:3000
DEVICE_MODE=demo
DEVICE_BASE=http://localhost:4000
JWT_SECRET=replace-me-before-production
ADMIN_USERNAME=admin
ADMIN_PASSWORD_HASH=replace-with-bcrypt-hash
```

Generate an admin password hash:

```bash
node -e "const bcrypt=require('bcrypt'); bcrypt.hash('your-password', 12).then(console.log)"
```

To mirror backend state to the development-only device simulator, set:

```env
DEVICE_BASE=http://localhost:4000
```

The backend remains the central API. Frontend and future mobile clients should call the backend, not the simulator.

The hardware model uses valves:
- `wellValve` controls flow from pozo to estanque.
- `tankValve` controls flow from estanque to the main irrigation line.
- each zone has its own valve from the main line.

## Test

```bash
npm test
```

## Endpoints

- `GET /` — health check
- `GET /api/health` — structured service health check
- `POST /api/auth/login` — login with admin credentials
- `GET /api/auth/me` — verify current JWT
- `POST /api/auth/logout` — client-side logout helper
- `GET /api/zones` — list all irrigation zones
- `GET /api/zones/:id` — get a single zone
- `POST /api/system/fill-tank` — fill tank using the backend source of truth
- `POST /api/system/irrigate` — irrigate one zone using `{ "zoneId": "nogales_1" }`
- `POST /api/system/stop` — close all valves
- `POST /api/zones/:id/open` — open the zone valve
- `POST /api/zones/:id/close` — close the zone valve
- `POST /api/zones/:id/run` — run the zone for a duration
- `GET /api/system/status` — current valve and system status
- `GET /api/events` — recent system events
- `POST /api/zones/:id/simulate-fault` — simulate a zone fault
- `DELETE /api/alarms` — clear active alarms

## Example Requests

```bash
curl -X POST http://localhost:3000/api/system/irrigate \
  -H "Content-Type: application/json" \
  -d '{"zoneId": "nogales_1"}'

curl -X POST http://localhost:3000/api/system/irrigate \
  -H "Content-Type: application/json" \
  -d '{"zoneId": "frutales", "durationSeconds": 120}'

curl -X POST http://localhost:3000/api/system/fill-tank \
  -H "Content-Type: application/json" \
  -d '{"durationSeconds": 120}'

curl -X POST http://localhost:3000/api/system/stop

curl http://localhost:3000/api/system/status

curl http://localhost:3000/api/events

curl -X POST http://localhost:3000/api/zones/nogales_1/simulate-fault \
  -H "Content-Type: application/json" \
  -d '{"type": "low_pressure"}'

curl -X DELETE http://localhost:3000/api/alarms
```

## Notes

All commands must be run from the `backend/` directory.

`/api/system/status` exposes `wellValve` and `tankValve` as `open`/`closed`. During the transition it also includes compatibility aliases: `wellPump` and `irrigationPump` as `on`/`off`.

Control and schedule endpoints require `Authorization: Bearer <token>`.
