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

## Test

```bash
npm test
```

## Endpoints

- `GET /` — health check
- `GET /api/zones` — list all irrigation zones
- `GET /api/zones/:id` — get a single zone
- `POST /api/zones/:id/open` — open the zone valve
- `POST /api/zones/:id/close` — close the zone valve
- `POST /api/zones/:id/run` — run the zone for a duration
- `GET /api/system/status` — current pump and system status
- `GET /api/events` — recent system events
- `POST /api/zones/:id/simulate-fault` — simulate a zone fault
- `DELETE /api/alarms` — clear active alarms

## Example Requests

```bash
curl -X POST http://localhost:3000/api/zones/nogales_1/open

curl -X POST http://localhost:3000/api/zones/frutales/run \
  -H "Content-Type: application/json" \
  -d '{"durationSeconds": 120}'

curl http://localhost:3000/api/system/status

curl http://localhost:3000/api/events

curl -X POST http://localhost:3000/api/zones/nogales_1/simulate-fault \
  -H "Content-Type: application/json" \
  -d '{"type": "low_pressure"}'

curl -X DELETE http://localhost:3000/api/alarms
```

## Notes

All commands must be run from the `backend/` directory.
