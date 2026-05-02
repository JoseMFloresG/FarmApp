const { DEVICE_BASE, DEVICE_MODE } = require('./config');

const postDeviceCommand = async path => {
  if (DEVICE_MODE === 'demo') {
    return { ok: true, mode: 'demo', path };
  }

  if (!DEVICE_BASE || typeof fetch !== 'function') {
    throw new Error(`DEVICE_BASE is required when DEVICE_MODE=${DEVICE_MODE}`);
  }

  const response = await fetch(`${DEVICE_BASE}${path}`, { method: 'POST' });
  if (!response.ok) {
    throw new Error(`Device command failed: ${path} (${response.status})`);
  }
  return response.json().catch(() => ({ ok: true }));
};

const sendIrrigationCommand = async zoneId => {
  await postDeviceCommand('/api/valves/well/open');
  await postDeviceCommand('/api/valves/tank/open');
  await postDeviceCommand('/api/zones/all/close');
  return postDeviceCommand(`/api/zones/${zoneId}/open`);
};

const sendTankFillCommand = async () => {
  await postDeviceCommand('/api/valves/well/open');
  await postDeviceCommand('/api/valves/tank/close');
  await postDeviceCommand('/api/zones/all/close');
  return postDeviceCommand('/api/tank/fill/start');
};

const sendStopCommand = () => postDeviceCommand('/api/system/stop');

module.exports = {
  sendIrrigationCommand,
  sendTankFillCommand,
  sendStopCommand,
};
