const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const { sendIrrigationCommand, sendTankFillCommand, sendStopCommand } = require('./deviceClient');
const config = require('./config');
const { createHttpError, requireAuth, verifyLogin } = require('./auth');

const app = express();
app.set('trust proxy', 1);

const isAllowedOrigin = origin => {
  if (!origin) return true;
  if (config.NODE_ENV !== 'production') {
    return /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin);
  }
  return origin === 'https://farm.fgjose.com' || origin === config.PUBLIC_APP_URL;
};

app.use(
  cors({
    origin(origin, callback) {
      if (isAllowedOrigin(origin)) {
        return callback(null, true);
      }
      const error = createHttpError(403, 'Origin not allowed by CORS', 'CORS_NOT_ALLOWED');
      return callback(error);
    },
  })
);
app.use(express.json());

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Demasiadas solicitudes. Intenta nuevamente en unos minutos.',
      status: 429,
    },
  },
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'LOGIN_RATE_LIMITED',
      message: 'Demasiados intentos de ingreso. Espera unos minutos.',
      status: 429,
    },
  },
});

app.use('/api', apiLimiter);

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
  wellValve: 'closed',
  tankValve: 'closed',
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

const valveToPumpAlias = valve => (valve === 'open' ? 'on' : 'off');

const asyncRoute = handler => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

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
    systemState.wellValve = 'open';
    systemState.tankValve = 'open';
    systemState.mode = 'irrigating';
    systemState.activeZone = openZone.id;
  } else if (systemState.mode !== 'filling_tank') {
    systemState.wellValve = 'closed';
    systemState.tankValve = 'closed';
    systemState.mode = 'idle';
    systemState.activeZone = null;
  } else {
    systemState.activeZone = null;
  }
};

const closeZone = async zone => {
  zone.valve = 'closed';
  zone.pressurePsi = 0;
  zone.flowLpm = 0;
  zone.lastUpdate = now();
  logEvent('close', zone.id, `Zona ${zone.name} cerrada`);
  updateSystemFromZones();
  if (systemState.mode === 'idle') {
    await sendStopCommand();
  }
  return zone;
};

const startIrrigationZone = async (zone, durationSeconds = null) => {
  clearTimers();
  closeAllZones();

  zone.valve = 'open';
  zone.pressurePsi = 30 + Math.floor(Math.random() * 16);
  zone.flowLpm = 12 + Math.floor(Math.random() * 14);
  zone.lastUpdate = now();

  systemState.wellValve = 'open';
  systemState.tankValve = 'open';
  systemState.mode = 'irrigating';
  systemState.activeZone = zone.id;
  logEvent('open', zone.id, `Zona ${zone.name} abierta`);
  await sendIrrigationCommand(zone.id);

  if (durationSeconds) {
    const timeout = setTimeout(() => {
      if (zone.valve === 'open') {
        closeZone(zone)
          .then(() => logEvent('auto_close', zone.id, `Zona ${zone.name} cerrada automáticamente después de ${durationSeconds} segundos`))
          .catch(error => logEvent('device_error', zone.id, error.message));
      }
    }, durationSeconds * 1000);
    timeout.unref();
    timerHandles.zone = timeout;
  }

  return zone;
};

const startTankFill = async durationSeconds => {
  clearTimers();
  closeAllZones();

  systemState.wellValve = 'open';
  systemState.tankValve = 'closed';
  systemState.mode = 'filling_tank';
  systemState.activeZone = null;
  logEvent('fill_tank', null, `Estanque llenando por ${durationSeconds} segundos`);
  await sendTankFillCommand();

  const timeout = setTimeout(() => {
    systemState.wellValve = 'closed';
    systemState.tankValve = 'closed';
    systemState.mode = 'idle';
    logEvent('auto_stop', null, `Llenado de estanque detenido automáticamente después de ${durationSeconds} segundos`);
    sendStopCommand().catch(error => logEvent('device_error', null, error.message));
  }, durationSeconds * 1000);
  timeout.unref();
  timerHandles.tank = timeout;
};

const stopSystem = async () => {
  clearTimers();
  closeAllZones();
  systemState.wellValve = 'closed';
  systemState.tankValve = 'closed';
  systemState.mode = 'idle';
  systemState.activeZone = null;
  logEvent('stop', null, 'Sistema detenido manualmente');
  await sendStopCommand();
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

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'iFarm Backend',
    environment: config.NODE_ENV,
    deviceMode: config.DEVICE_MODE,
    publicAppUrl: config.PUBLIC_APP_URL,
    publicApiUrl: config.PUBLIC_API_URL,
    timestamp: now(),
  });
});

app.post('/api/auth/login', loginLimiter, asyncRoute(async (req, res) => {
  const { username, password } = req.body || {};
  const authResult = await verifyLogin(username, password);
  res.json(authResult);
}));

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

app.post('/api/auth/logout', requireAuth, (req, res) => {
  res.json({ ok: true });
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

app.post('/api/zones/:id/open', requireAuth, asyncRoute(async (req, res) => {
  const zone = findZone(req.params.id);
  if (!zone) {
    return res.status(404).json({ error: 'Zone not found' });
  }

  const openZone = getOpenZone();
  if (openZone && openZone.id !== zone.id) {
    logEvent('rejected', zone.id, `Rechazado abrir ${zone.name} porque ${openZone.name} ya está abierta`);
    return res.status(409).json({ error: 'Another zone is already open', activeZone: openZone.id });
  }

  const updatedZone = await startIrrigationZone(zone);
  res.json(updatedZone);
}));

app.post('/api/zones/:id/close', requireAuth, asyncRoute(async (req, res) => {
  const zone = findZone(req.params.id);
  if (!zone) {
    return res.status(404).json({ error: 'Zone not found' });
  }

  const updatedZone = await closeZone(zone);
  res.json(updatedZone);
}));

app.post('/api/zones/:id/run', requireAuth, asyncRoute(async (req, res) => {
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

  const updatedZone = await startIrrigationZone(zone, durationSeconds);
  res.json({ status: 'accepted', zoneId: updatedZone.id, expectedStopTime: new Date(Date.now() + durationSeconds * 1000).toISOString() });
}));

app.post('/api/tank/fill', requireAuth, asyncRoute(async (req, res) => {
  const durationSeconds = Number(req.body && req.body.durationSeconds);
  if (!Number.isInteger(durationSeconds) || durationSeconds < 1 || durationSeconds > 86400) {
    return res.status(400).json({ error: 'durationSeconds must be a number between 1 and 86400' });
  }

  await startTankFill(durationSeconds);
  res.json({ status: 'accepted', mode: systemState.mode, durationSeconds });
}));

app.post('/api/system/fill-tank', requireAuth, asyncRoute(async (req, res) => {
  const durationSeconds = Number(req.body?.durationSeconds || 10);
  if (!Number.isInteger(durationSeconds) || durationSeconds < 1 || durationSeconds > 86400) {
    throw createHttpError(400, 'durationSeconds must be a number between 1 and 86400', 'INVALID_DURATION');
  }

  await startTankFill(durationSeconds);
  res.json({
    status: 'accepted',
    command: 'fill_tank',
    mode: systemState.mode,
    durationSeconds,
  });
}));

app.post('/api/system/irrigate', requireAuth, asyncRoute(async (req, res) => {
  const { zoneId } = req.body || {};
  const durationSeconds = req.body?.durationSeconds === undefined ? null : Number(req.body.durationSeconds);
  const zone = findZone(zoneId);
  if (!zone) {
    throw createHttpError(400, 'Invalid zoneId for irrigation', 'INVALID_ZONE');
  }
  if (durationSeconds !== null && (!Number.isInteger(durationSeconds) || durationSeconds < 1 || durationSeconds > 3600)) {
    throw createHttpError(400, 'durationSeconds must be a number between 1 and 3600', 'INVALID_DURATION');
  }

  const openZone = getOpenZone();
  if (openZone && openZone.id !== zone.id) {
    logEvent('rejected', zone.id, `Rechazado regar ${zone.name} porque ${openZone.name} ya está abierta`);
    throw createHttpError(409, 'Another zone is already open', 'ZONE_ALREADY_OPEN');
  }

  const updatedZone = await startIrrigationZone(zone, durationSeconds);
  res.json({
    status: 'accepted',
    command: 'irrigate',
    zoneId: updatedZone.id,
    expectedStopTime: durationSeconds ? new Date(Date.now() + durationSeconds * 1000).toISOString() : null,
  });
}));

app.post('/api/system/stop', requireAuth, asyncRoute(async (req, res) => {
  await stopSystem();
  res.json({ status: 'stopped' });
}));

app.get('/api/system/status', requireAuth, (req, res) => {
  res.json({
    wellValve: systemState.wellValve,
    tankValve: systemState.tankValve,
    mode: systemState.mode,
    activeZone: systemState.activeZone,
    alarms: systemState.alarms,
    wellPump: valveToPumpAlias(systemState.wellValve),
    irrigationPump: valveToPumpAlias(systemState.tankValve),
    zonesOnline: zones.length,
    timestamp: now(),
  });
});

app.get('/api/events', (req, res) => {
  res.json(systemState.events);
});

app.delete('/api/alarms', requireAuth, (req, res) => {
  systemState.alarms.length = 0;
  res.json({ cleared: true });
});

app.get('/api/schedules', requireAuth, (req, res) => {
  res.json(schedules);
});

app.post('/api/schedules', requireAuth, (req, res) => {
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

app.put('/api/schedules/:id', requireAuth, (req, res) => {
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

app.delete('/api/schedules/:id', requireAuth, (req, res) => {
  const index = schedules.findIndex(item => item.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ error: 'Schedule not found' });
  }
  schedules.splice(index, 1);
  res.json({ deleted: true });
});

app.use((req, res, next) => {
  next(createHttpError(404, 'Route not found', 'NOT_FOUND'));
});

app.use((err, req, res, next) => {
  const status = err.status || 500;
  const code = err.code || 'INTERNAL_ERROR';
  const message = status >= 500 ? 'Internal server error' : err.message;

  if (status >= 500) {
    console.error(err);
  }

  res.status(status).json({
    error: {
      code,
      message,
      status,
    },
  });
});

module.exports = app;
