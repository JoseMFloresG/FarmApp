const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const initialZones = [
  {
    id: 'nogales_1',
    name: 'Nogales 1',
    valve: 'closed',
    pressurePsi: 0,
    flowLpm: 0,
    batteryPercent: 100,
    lastUpdate: new Date().toISOString(),
  },
  {
    id: 'nogales_2',
    name: 'Nogales 2',
    valve: 'closed',
    pressurePsi: 0,
    flowLpm: 0,
    batteryPercent: 100,
    lastUpdate: new Date().toISOString(),
  },
  {
    id: 'frutales',
    name: 'Frutales',
    valve: 'closed',
    pressurePsi: 0,
    flowLpm: 0,
    batteryPercent: 100,
    lastUpdate: new Date().toISOString(),
  },
];

const zones = initialZones.map(zone => ({ ...zone }));

const systemState = {
  wellPump: 'off',
  irrigationPump: 'off',
  mode: 'idle',
  activeZone: null,
  alarms: [],
  events: [],
};

const schedules = [
  { id: 'schedule-1', dayOfWeek: 1, startTime: '06:00', endTime: '16:00', action: 'irrigate_zone', zoneId: 'nogales_1', enabled: true },
  { id: 'schedule-2', dayOfWeek: 2, startTime: '06:00', endTime: '16:00', action: 'irrigate_zone', zoneId: 'nogales_2', enabled: true },
  { id: 'schedule-3', dayOfWeek: 3, startTime: '06:00', endTime: '16:00', action: 'irrigate_zone', zoneId: 'frutales', enabled: true },
  { id: 'schedule-4', dayOfWeek: 4, startTime: '06:00', endTime: '16:00', action: 'irrigate_zone', zoneId: 'nogales_1', enabled: true },
  { id: 'schedule-5', dayOfWeek: 5, startTime: '06:00', endTime: '16:00', action: 'irrigate_zone', zoneId: 'nogales_2', enabled: true },
  { id: 'schedule-6', dayOfWeek: 6, startTime: '06:00', endTime: '16:00', action: 'irrigate_zone', zoneId: 'frutales', enabled: true },
  { id: 'schedule-7', dayOfWeek: 7, startTime: '06:00', endTime: '16:00', action: 'fill_tank', zoneId: null, enabled: true },
];

let timerHandles = {};
let nextScheduleId = 8;

const now = () => new Date().toISOString();
const findZone = id => zones.find(zone => zone.id === id);
const getOpenZone = () => zones.find(zone => zone.valve === 'open');

const logEvent = (type, zoneId, message) => {
  systemState.events.unshift({ type, zoneId, message, timestamp: now() });
};

const clearTimers = () => {
  Object.values(timerHandles).forEach(timeout => clearTimeout(timeout));
  timerHandles = {};
};

const closeAllZones = () => {
  zones.forEach(zone => {
    zone.valve = 'closed';
    zone.pressurePsi = 0;
    zone.flowLpm = 0;
    zone.lastUpdate = now();
  });
};

const updateSystemFromZones = () => {
  const openZone = getOpenZone();
  if (openZone) {
    systemState.wellPump = 'on';
    systemState.irrigationPump = 'on';
    systemState.mode = 'irrigating';
    systemState.activeZone = openZone.id;
  } else if (systemState.mode !== 'filling_tank') {
    systemState.wellPump = 'off';
    systemState.irrigationPump = 'off';
    systemState.mode = 'idle';
    systemState.activeZone = null;
  } else {
    systemState.activeZone = null;
  }
};

const closeZone = zone => {
  zone.valve = 'closed';
  zone.pressurePsi = 0;
  zone.flowLpm = 0;
  zone.lastUpdate = now();
  logEvent('close', zone.id, `Zona ${zone.name} cerrada`);
  updateSystemFromZones();
  return zone;
};

const startIrrigationZone = (zone, durationSeconds = null) => {
  clearTimers();
  closeAllZones();

  zone.valve = 'open';
  zone.pressurePsi = 30 + Math.floor(Math.random() * 16);
  zone.flowLpm = 12 + Math.floor(Math.random() * 14);
  zone.lastUpdate = now();

  systemState.wellPump = 'on';
  systemState.irrigationPump = 'on';
  systemState.mode = 'irrigating';
  systemState.activeZone = zone.id;
  logEvent('open', zone.id, `Zona ${zone.name} abierta`);

  if (durationSeconds) {
    const timeout = setTimeout(() => {
      if (zone.valve === 'open') {
        closeZone(zone);
        logEvent('auto_close', zone.id, `Zona ${zone.name} cerrada automáticamente después de ${durationSeconds} segundos`);
      }
    }, durationSeconds * 1000);
    timeout.unref();
    timerHandles.zone = timeout;
  }

  return zone;
};

const startTankFill = durationSeconds => {
  clearTimers();
  closeAllZones();

  systemState.wellPump = 'on';
  systemState.irrigationPump = 'off';
  systemState.mode = 'filling_tank';
  systemState.activeZone = null;
  logEvent('fill_tank', null, `Estanque llenando por ${durationSeconds} segundos`);

  const timeout = setTimeout(() => {
    systemState.wellPump = 'off';
    systemState.mode = 'idle';
    logEvent('auto_stop', null, `Llenado de estanque detenido automáticamente después de ${durationSeconds} segundos`);
  }, durationSeconds * 1000);
  timeout.unref();
  timerHandles.tank = timeout;
};

const stopSystem = () => {
  clearTimers();
  closeAllZones();
  systemState.wellPump = 'off';
  systemState.irrigationPump = 'off';
  systemState.mode = 'idle';
  systemState.activeZone = null;
  logEvent('stop', null, 'Sistema detenido manualmente');
};

const createScheduleItem = data => {
  const schedule = {
    id: `schedule-${nextScheduleId++}`,
    dayOfWeek: data.dayOfWeek,
    startTime: data.startTime,
    endTime: data.endTime,
    action: data.action,
    zoneId: data.action === 'irrigate_zone' ? data.zoneId : null,
    enabled: Boolean(data.enabled),
  };
  schedules.push(schedule);
  return schedule;
};

app.get('/', (req, res) => {
  res.json({ app: 'Farm Irrigation Backend', status: 'running' });
});

app.get('/api/zones', (req, res) => {
  res.json(zones);
});

app.get('/api/zones/:id', (req, res) => {
  const zone = findZone(req.params.id);
  if (!zone) {
    return res.status(404).json({ error: 'Zone not found' });
  }
  res.json(zone);
});

app.post('/api/zones/:id/open', (req, res) => {
  const zone = findZone(req.params.id);
  if (!zone) {
    return res.status(404).json({ error: 'Zone not found' });
  }

  const openZone = getOpenZone();
  if (openZone && openZone.id !== zone.id) {
    logEvent('rejected', zone.id, `Rechazado abrir ${zone.name} porque ${openZone.name} ya está abierta`);
    return res.status(409).json({ error: 'Another zone is already open', activeZone: openZone.id });
  }

  const updatedZone = startIrrigationZone(zone);
  res.json(updatedZone);
});

app.post('/api/zones/:id/close', (req, res) => {
  const zone = findZone(req.params.id);
  if (!zone) {
    return res.status(404).json({ error: 'Zone not found' });
  }

  const updatedZone = closeZone(zone);
  res.json(updatedZone);
});

app.post('/api/zones/:id/run', (req, res) => {
  const zone = findZone(req.params.id);
  if (!zone) {
    return res.status(404).json({ error: 'Zone not found' });
  }

  const durationSeconds = Number(req.body && req.body.durationSeconds);
  if (!Number.isInteger(durationSeconds) || durationSeconds < 1 || durationSeconds > 3600) {
    return res.status(400).json({ error: 'durationSeconds must be a number between 1 and 3600' });
  }

  const openZone = getOpenZone();
  if (openZone && openZone.id !== zone.id) {
    logEvent('rejected', zone.id, `Rechazado programar ${zone.name} porque ${openZone.name} ya está abierta`);
    return res.status(409).json({ error: 'Another zone is already open', activeZone: openZone.id });
  }

  const updatedZone = startIrrigationZone(zone, durationSeconds);
  res.json({ status: 'accepted', zoneId: updatedZone.id, expectedStopTime: new Date(Date.now() + durationSeconds * 1000).toISOString() });
});

app.post('/api/tank/fill', (req, res) => {
  const durationSeconds = Number(req.body && req.body.durationSeconds);
  if (!Number.isInteger(durationSeconds) || durationSeconds < 1 || durationSeconds > 86400) {
    return res.status(400).json({ error: 'durationSeconds must be a number between 1 and 86400' });
  }

  startTankFill(durationSeconds);
  res.json({ status: 'accepted', mode: systemState.mode, durationSeconds });
});

app.post('/api/system/stop', (req, res) => {
  stopSystem();
  res.json({ status: 'stopped' });
});

app.get('/api/system/status', (req, res) => {
  res.json({
    ...systemState,
    zonesOnline: zones.length,
    timestamp: now(),
  });
});

app.get('/api/events', (req, res) => {
  res.json(systemState.events);
});

app.delete('/api/alarms', (req, res) => {
  systemState.alarms.length = 0;
  res.json({ cleared: true });
});

app.get('/api/schedules', (req, res) => {
  res.json(schedules);
});

app.post('/api/schedules', (req, res) => {
  const { dayOfWeek, startTime, endTime, action, zoneId, enabled } = req.body || {};
  const validActions = ['irrigate_zone', 'fill_tank'];
  if (!Number.isInteger(dayOfWeek) || dayOfWeek < 1 || dayOfWeek > 7) {
    return res.status(400).json({ error: 'dayOfWeek must be an integer between 1 and 7' });
  }

  if (typeof startTime !== 'string' || typeof endTime !== 'string') {
    return res.status(400).json({ error: 'startTime and endTime are required' });
  }

  if (!validActions.includes(action)) {
    return res.status(400).json({ error: 'Invalid action' });
  }

  if (action === 'irrigate_zone' && !findZone(zoneId)) {
    return res.status(400).json({ error: 'Invalid zoneId for irrigation' });
  }

  const schedule = createScheduleItem({ dayOfWeek, startTime, endTime, action, zoneId, enabled });
  res.status(201).json(schedule);
});

app.put('/api/schedules/:id', (req, res) => {
  const schedule = schedules.find(item => item.id === req.params.id);
  if (!schedule) {
    return res.status(404).json({ error: 'Schedule not found' });
  }

  const { dayOfWeek, startTime, endTime, action, zoneId, enabled } = req.body || {};
  const validActions = ['irrigate_zone', 'fill_tank'];
  if (dayOfWeek !== undefined) {
    if (!Number.isInteger(dayOfWeek) || dayOfWeek < 1 || dayOfWeek > 7) {
      return res.status(400).json({ error: 'dayOfWeek must be an integer between 1 and 7' });
    }
    schedule.dayOfWeek = dayOfWeek;
  }

  if (startTime !== undefined) {
    schedule.startTime = startTime;
  }

  if (endTime !== undefined) {
    schedule.endTime = endTime;
  }

  if (action !== undefined) {
    if (!validActions.includes(action)) {
      return res.status(400).json({ error: 'Invalid action' });
    }
    schedule.action = action;
    if (action === 'fill_tank') {
      schedule.zoneId = null;
    }
  }

  if (zoneId !== undefined) {
    if (schedule.action === 'irrigate_zone' && !findZone(zoneId)) {
      return res.status(400).json({ error: 'Invalid zoneId for irrigation' });
    }
    schedule.zoneId = zoneId;
  }

  if (enabled !== undefined) {
    schedule.enabled = Boolean(enabled);
  }

  res.json(schedule);
});

app.delete('/api/schedules/:id', (req, res) => {
  const index = schedules.findIndex(item => item.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ error: 'Schedule not found' });
  }
  schedules.splice(index, 1);
  res.json({ deleted: true });
});

module.exports = app;
