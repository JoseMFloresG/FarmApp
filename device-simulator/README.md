# Device Simulator

Development-only fake hardware panel for the Farm Irrigation project.

It represents the future ESP32/STM32 controller with LEDs for:
- Válvula Pozo
- Válvula Estanque
- Nogales 1
- Nogales 2
- Frutales

## Run

```bash
npm install
npm run dev
```

Open `http://localhost:4000`.

## Backend integration

The backend can mirror state changes to this simulator with:

```env
DEVICE_BASE=http://localhost:4000
```

The simulator is not part of the main frontend and should not be used directly by the future mobile app.

## Hardware endpoints

- `POST /api/valves/well/open`
- `POST /api/valves/well/close`
- `POST /api/valves/tank/open`
- `POST /api/valves/tank/close`
- `POST /api/zones/:id/open`
- `POST /api/zones/:id/close`
- `POST /api/zones/all/close`
- `POST /api/system/stop`
- `POST /api/tank/fill/start`
