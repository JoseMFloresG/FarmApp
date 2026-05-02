const path = require('path');
const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 4000;

const zoneNames = {
  nogales_1: 'Nogales 1',
  nogales_2: 'Nogales 2',
  frutales: 'Frutales',
};

const createInitialState = () => ({
  wellValve: false,
  tankValve: false,
  zones: {
    nogales_1: false,
    nogales_2: false,
    frutales: false,
  },
  mode: 'idle',
  activeZone: null,
  lastCommand: 'reset',
  updatedAt: new Date().toISOString(),
});

let deviceState = createInitialState();

const updateState = (lastCommand, patch = {}) => {
  deviceState = {
    ...deviceState,
    ...patch,
    lastCommand,
    updatedAt: new Date().toISOString(),
  };
  return deviceState;
};

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

app.get('/api/state', (req, res) => {
  res.json({
    ...deviceState,
    zoneNames,
  });
});

app.post('/api/valves/well/open', (req, res) => {
  res.json({ ok: true, state: updateState('wellValve open', { wellValve: true }) });
});

app.post('/api/valves/well/close', (req, res) => {
  res.json({ ok: true, state: updateState('wellValve close', { wellValve: false }) });
});

app.post('/api/valves/tank/open', (req, res) => {
  res.json({ ok: true, state: updateState('tankValve open', { tankValve: true }) });
});

app.post('/api/valves/tank/close', (req, res) => {
  res.json({ ok: true, state: updateState('tankValve close', { tankValve: false }) });
});

app.post('/api/zones/all/close', (req, res) => {
  res.json({
    ok: true,
    state: updateState('all zone valves close', {
      zones: Object.fromEntries(Object.keys(deviceState.zones).map(id => [id, false])),
      activeZone: null,
    }),
  });
});

app.post('/api/zones/:id/open', (req, res) => {
  const zoneId = req.params.id;
  if (!(zoneId in deviceState.zones)) {
    return res.status(404).json({ error: 'Zone not found' });
  }

  res.json({
    ok: true,
    state: updateState(`${zoneId} valve open`, {
      zones: {
        ...deviceState.zones,
        [zoneId]: true,
      },
      mode: 'irrigating',
      activeZone: zoneId,
    }),
  });
});

app.post('/api/zones/:id/close', (req, res) => {
  const zoneId = req.params.id;
  if (!(zoneId in deviceState.zones)) {
    return res.status(404).json({ error: 'Zone not found' });
  }

  const zones = {
    ...deviceState.zones,
    [zoneId]: false,
  };
  const activeZone = Object.entries(zones).find(([, isOpen]) => isOpen)?.[0] || null;

  res.json({
    ok: true,
    state: updateState(`${zoneId} valve close`, {
      zones,
      activeZone,
      mode: activeZone ? 'irrigating' : 'idle',
    }),
  });
});

app.post('/api/system/stop', (req, res) => {
  deviceState = {
    ...createInitialState(),
    lastCommand: 'system stop',
  };
  res.json({ ok: true, state: deviceState });
});

app.post('/api/tank/fill/start', (req, res) => {
  res.json({
    ok: true,
    state: updateState('tank fill start', {
      wellValve: true,
      tankValve: false,
      zones: Object.fromEntries(Object.keys(deviceState.zones).map(id => [id, false])),
      mode: 'filling_tank',
      activeZone: null,
    }),
  });
});

app.post('/api/reset', (req, res) => {
  deviceState = createInitialState();
  res.json({ ok: true, state: deviceState });
});

app.listen(PORT, () => {
  console.log(`Device simulator running on http://localhost:${PORT}`);
});
