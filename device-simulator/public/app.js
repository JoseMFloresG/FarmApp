const fallbackZoneNames = {
  nogales_1: 'Nogales 1',
  nogales_2: 'Nogales 2',
  frutales: 'Frutales',
};

const setLed = (id, isOn) => {
  document.getElementById(id).classList.toggle('on', Boolean(isOn));
};

const setText = (id, text) => {
  document.getElementById(id).textContent = text;
};

const valveLabel = isOpen => (isOpen ? 'Abierta' : 'Cerrada');

const renderZones = (zones, zoneNames) => {
  const zoneList = document.getElementById('zones');
  zoneList.innerHTML = '';

  Object.entries(zones || {}).forEach(([id, isOpen]) => {
    const card = document.createElement('div');
    card.className = 'zone-card';
    card.innerHTML = `
      <div>
        <div class="zone-name">${zoneNames[id] || fallbackZoneNames[id] || id}</div>
        <p>Válvula ${valveLabel(isOpen).toLowerCase()}</p>
      </div>
      <span class="led ${isOpen ? 'on' : ''}"></span>
    `;
    zoneList.appendChild(card);
  });
};

const renderState = state => {
  setLed('well-led', state.wellValve);
  setLed('tank-led', state.tankValve);
  setLed('fill-led', state.mode === 'filling_tank');

  setText('well-state', valveLabel(state.wellValve));
  setText('tank-state', valveLabel(state.tankValve));
  setText('fill-state', state.mode === 'filling_tank' ? 'Llenando' : 'Inactivo');
  setText('mode-state', state.mode || 'idle');
  setText('active-zone', state.activeZone ? (state.zoneNames?.[state.activeZone] || fallbackZoneNames[state.activeZone] || state.activeZone) : 'Ninguna');
  setText('last-command', state.lastCommand || 'Sin comandos');
  setText('timestamp', state.updatedAt ? new Date(state.updatedAt).toLocaleString() : 'Sin datos');
  setText('connection', 'Connected');

  renderZones(state.zones || {}, state.zoneNames || fallbackZoneNames);
};

const loadState = async () => {
  try {
    const response = await fetch('/api/state');
    const state = await response.json();
    renderState(state);
  } catch (error) {
    setText('connection', 'Offline');
  }
};

document.getElementById('reset').addEventListener('click', async () => {
  await fetch('/api/reset', { method: 'POST' });
  await loadState();
});

loadState();
setInterval(loadState, 1000);
