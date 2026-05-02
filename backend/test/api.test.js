const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/app');

let server;
let baseUrl;
let authToken;

const authHeaders = (extra = {}) => ({
  ...extra,
  Authorization: `Bearer ${authToken}`,
});

const authedFetch = (path, options = {}) =>
  fetch(`${baseUrl}${path}`, {
    ...options,
    headers: authHeaders(options.headers || {}),
  });

test.before(() => {
  server = app.listen(0);
  const address = server.address();
  const port = address && address.port;
  baseUrl = `http://127.0.0.1:${port}`;
});

test.after(() => {
  if (server) {
    server.close();
  }
});

test('GET / returns status running', async () => {
  const res = await fetch(`${baseUrl}/`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual(body, { app: 'Farm Irrigation Backend', status: 'running' });
});

test('GET /api/health returns service health', async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.status, 'ok');
  assert.equal(body.service, 'iFarm Backend');
  assert.equal(body.deviceMode, 'demo');
});

test('POST /api/auth/login succeeds with admin credentials', async () => {
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(typeof body.token, 'string');
  assert.equal(body.user.username, 'admin');
  authToken = body.token;
});

test('POST /api/auth/login fails with bad credentials', async () => {
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'wrong-password' }),
  });
  assert.equal(res.status, 401);
});

test('GET /api/system/status without token fails', async () => {
  const res = await fetch(`${baseUrl}/api/system/status`);
  assert.equal(res.status, 401);
});

test('GET /api/system/status with token succeeds', async () => {
  const res = await authedFetch('/api/system/status');
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.mode, 'idle');
});

test('GET /api/zones returns 3 zones', async () => {
  const res = await fetch(`${baseUrl}/api/zones`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(Array.isArray(body), true);
  assert.equal(body.length, 3);
  assert.equal(body[0].id, 'nogales_1');
});

test('GET /api/zones/nogales_1 returns the correct zone', async () => {
  const res = await fetch(`${baseUrl}/api/zones/nogales_1`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.id, 'nogales_1');
  assert.equal(body.name, 'Nogales 1');
});

test('GET /api/system/status includes wellValve, tankValve, mode and compatibility aliases', async () => {
  const res = await authedFetch('/api/system/status');
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.wellValve, 'closed');
  assert.equal(body.tankValve, 'closed');
  assert.equal(body.wellPump, 'off');
  assert.equal(body.irrigationPump, 'off');
  assert.equal(body.mode, 'idle');
  assert.equal(body.activeZone, null);
  assert.equal(Array.isArray(body.alarms), true);
});

test('POST /api/zones/nogales_1/open opens well, tank and selected zone valves', async () => {
  const res = await authedFetch('/api/zones/nogales_1/open', { method: 'POST' });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.valve, 'open');
  assert.equal(body.pressurePsi > 0, true);
  assert.equal(body.flowLpm > 0, true);

  const statusRes = await authedFetch('/api/system/status');
  const statusBody = await statusRes.json();
  assert.equal(statusBody.wellValve, 'open');
  assert.equal(statusBody.tankValve, 'open');
  assert.equal(statusBody.wellPump, 'on');
  assert.equal(statusBody.irrigationPump, 'on');
  assert.equal(statusBody.mode, 'irrigating');
  assert.equal(statusBody.activeZone, 'nogales_1');
});

test('POST /api/zones/frutales/open while nogales_1 is open returns 409', async () => {
  const res = await authedFetch('/api/zones/frutales/open', { method: 'POST' });
  assert.equal(res.status, 409);
  const body = await res.json();
  assert.equal(body.error, 'Another zone is already open');
  assert.equal(body.activeZone, 'nogales_1');
});

test('POST /api/zones/nogales_1/close turns system idle', async () => {
  const res = await authedFetch('/api/zones/nogales_1/close', { method: 'POST' });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.valve, 'closed');
  assert.equal(body.pressurePsi, 0);
  assert.equal(body.flowLpm, 0);

  const statusRes = await authedFetch('/api/system/status');
  const statusBody = await statusRes.json();
  assert.equal(statusBody.wellValve, 'closed');
  assert.equal(statusBody.tankValve, 'closed');
  assert.equal(statusBody.wellPump, 'off');
  assert.equal(statusBody.irrigationPump, 'off');
  assert.equal(statusBody.mode, 'idle');
  assert.equal(statusBody.activeZone, null);
});

test('POST /api/zones/frutales/run accepts durationSeconds', async () => {
  const res = await authedFetch('/api/zones/frutales/run', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ durationSeconds: 1 }),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.status, 'accepted');
  assert.equal(body.zoneId, 'frutales');
  assert.ok(typeof body.expectedStopTime === 'string');
});

test('POST /api/tank/fill opens well valve and closes tank valve', async () => {
  const res = await authedFetch('/api/tank/fill', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ durationSeconds: 1 }),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.status, 'accepted');
  assert.equal(body.mode, 'filling_tank');

  const statusRes = await authedFetch('/api/system/status');
  const statusBody = await statusRes.json();
  assert.equal(statusBody.wellValve, 'open');
  assert.equal(statusBody.tankValve, 'closed');
  assert.equal(statusBody.wellPump, 'on');
  assert.equal(statusBody.irrigationPump, 'off');
  assert.equal(statusBody.mode, 'filling_tank');
});

test('POST /api/system/stop turns everything off', async () => {
  const res = await authedFetch('/api/system/stop', { method: 'POST' });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.status, 'stopped');

  const statusRes = await authedFetch('/api/system/status');
  const statusBody = await statusRes.json();
  assert.equal(statusBody.wellValve, 'closed');
  assert.equal(statusBody.tankValve, 'closed');
  assert.equal(statusBody.wellPump, 'off');
  assert.equal(statusBody.irrigationPump, 'off');
  assert.equal(statusBody.mode, 'idle');
  assert.equal(statusBody.activeZone, null);
});

test('POST /api/system/irrigate accepts a high-level irrigation command', async () => {
  const res = await authedFetch('/api/system/irrigate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ zoneId: 'nogales_2', durationSeconds: 1 }),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.status, 'accepted');
  assert.equal(body.command, 'irrigate');
  assert.equal(body.zoneId, 'nogales_2');

  const statusRes = await authedFetch('/api/system/status');
  const statusBody = await statusRes.json();
  assert.equal(statusBody.wellValve, 'open');
  assert.equal(statusBody.tankValve, 'open');
  assert.equal(statusBody.activeZone, 'nogales_2');
});

test('POST /api/system/fill-tank accepts a high-level fill command', async () => {
  await authedFetch('/api/system/stop', { method: 'POST' });
  const res = await authedFetch('/api/system/fill-tank', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ durationSeconds: 1 }),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.status, 'accepted');
  assert.equal(body.command, 'fill_tank');

  const statusRes = await authedFetch('/api/system/status');
  const statusBody = await statusRes.json();
  assert.equal(statusBody.wellValve, 'open');
  assert.equal(statusBody.tankValve, 'closed');
  assert.equal(statusBody.mode, 'filling_tank');
  await authedFetch('/api/system/stop', { method: 'POST' });
});

test('GET /api/schedules returns default weekly schedule', async () => {
  const res = await authedFetch('/api/schedules');
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(Array.isArray(body), true);
  assert.equal(body.length, 7);
  assert.equal(body[0].dayOfWeek, 1);
  assert.equal(body[0].action, 'irrigate_zone');
});

test('POST /api/schedules creates a schedule item', async () => {
  const res = await authedFetch('/api/schedules', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dayOfWeek: 5, startTime: '08:00', endTime: '09:00', action: 'fill_tank', enabled: true }),
  });
  assert.equal(res.status, 201);
  const body = await res.json();
  assert.equal(body.dayOfWeek, 5);
  assert.equal(body.action, 'fill_tank');
  assert.equal(body.zoneId, null);
});

test('PUT /api/schedules/:id updates a schedule item', async () => {
  const createRes = await authedFetch('/api/schedules', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dayOfWeek: 4, startTime: '07:00', endTime: '08:00', action: 'irrigate_zone', zoneId: 'nogales_2', enabled: true }),
  });
  const created = await createRes.json();
  const res = await authedFetch(`/api/schedules/${created.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ endTime: '09:00', enabled: false }),
  });
  assert.equal(res.status, 200);
  const updated = await res.json();
  assert.equal(updated.endTime, '09:00');
  assert.equal(updated.enabled, false);
});

test('DELETE /api/schedules/:id deletes a schedule item', async () => {
  const createRes = await authedFetch('/api/schedules', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dayOfWeek: 6, startTime: '10:00', endTime: '11:00', action: 'fill_tank', enabled: true }),
  });
  const created = await createRes.json();
  const res = await authedFetch(`/api/schedules/${created.id}`, { method: 'DELETE' });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.deleted, true);
});
