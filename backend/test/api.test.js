const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/app');

let server;
let baseUrl;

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

test('GET /api/system/status includes wellPump, irrigationPump, mode', async () => {
  const res = await fetch(`${baseUrl}/api/system/status`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.wellPump, 'off');
  assert.equal(body.irrigationPump, 'off');
  assert.equal(body.mode, 'idle');
  assert.equal(body.activeZone, null);
  assert.equal(Array.isArray(body.alarms), true);
});

test('POST /api/zones/nogales_1/open turns pumps on and activeZone is nogales_1', async () => {
  const res = await fetch(`${baseUrl}/api/zones/nogales_1/open`, { method: 'POST' });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.valve, 'open');
  assert.equal(body.pressurePsi > 0, true);
  assert.equal(body.flowLpm > 0, true);

  const statusRes = await fetch(`${baseUrl}/api/system/status`);
  const statusBody = await statusRes.json();
  assert.equal(statusBody.wellPump, 'on');
  assert.equal(statusBody.irrigationPump, 'on');
  assert.equal(statusBody.mode, 'irrigating');
  assert.equal(statusBody.activeZone, 'nogales_1');
});

test('POST /api/zones/frutales/open while nogales_1 is open returns 409', async () => {
  const res = await fetch(`${baseUrl}/api/zones/frutales/open`, { method: 'POST' });
  assert.equal(res.status, 409);
  const body = await res.json();
  assert.equal(body.error, 'Another zone is already open');
  assert.equal(body.activeZone, 'nogales_1');
});

test('POST /api/zones/nogales_1/close turns system idle', async () => {
  const res = await fetch(`${baseUrl}/api/zones/nogales_1/close`, { method: 'POST' });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.valve, 'closed');
  assert.equal(body.pressurePsi, 0);
  assert.equal(body.flowLpm, 0);

  const statusRes = await fetch(`${baseUrl}/api/system/status`);
  const statusBody = await statusRes.json();
  assert.equal(statusBody.wellPump, 'off');
  assert.equal(statusBody.irrigationPump, 'off');
  assert.equal(statusBody.mode, 'idle');
  assert.equal(statusBody.activeZone, null);
});

test('POST /api/zones/frutales/run accepts durationSeconds', async () => {
  const res = await fetch(`${baseUrl}/api/zones/frutales/run`, {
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

test('POST /api/tank/fill turns wellPump on and irrigationPump off', async () => {
  const res = await fetch(`${baseUrl}/api/tank/fill`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ durationSeconds: 1 }),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.status, 'accepted');
  assert.equal(body.mode, 'filling_tank');

  const statusRes = await fetch(`${baseUrl}/api/system/status`);
  const statusBody = await statusRes.json();
  assert.equal(statusBody.wellPump, 'on');
  assert.equal(statusBody.irrigationPump, 'off');
  assert.equal(statusBody.mode, 'filling_tank');
});

test('POST /api/system/stop turns everything off', async () => {
  const res = await fetch(`${baseUrl}/api/system/stop`, { method: 'POST' });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.status, 'stopped');

  const statusRes = await fetch(`${baseUrl}/api/system/status`);
  const statusBody = await statusRes.json();
  assert.equal(statusBody.wellPump, 'off');
  assert.equal(statusBody.irrigationPump, 'off');
  assert.equal(statusBody.mode, 'idle');
  assert.equal(statusBody.activeZone, null);
});

test('GET /api/schedules returns default weekly schedule', async () => {
  const res = await fetch(`${baseUrl}/api/schedules`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(Array.isArray(body), true);
  assert.equal(body.length, 7);
  assert.equal(body[0].dayOfWeek, 1);
  assert.equal(body[0].action, 'irrigate_zone');
});

test('POST /api/schedules creates a schedule item', async () => {
  const res = await fetch(`${baseUrl}/api/schedules`, {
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
  const createRes = await fetch(`${baseUrl}/api/schedules`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dayOfWeek: 4, startTime: '07:00', endTime: '08:00', action: 'irrigate_zone', zoneId: 'nogales_2', enabled: true }),
  });
  const created = await createRes.json();
  const res = await fetch(`${baseUrl}/api/schedules/${created.id}`, {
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
  const createRes = await fetch(`${baseUrl}/api/schedules`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dayOfWeek: 6, startTime: '10:00', endTime: '11:00', action: 'fill_tank', enabled: true }),
  });
  const created = await createRes.json();
  const res = await fetch(`${baseUrl}/api/schedules/${created.id}`, { method: 'DELETE' });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.deleted, true);
});
