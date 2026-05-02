import { useEffect, useState } from 'react';
import Header from './components/Header';
import StatusBanner from './components/StatusBanner';
import BottomNav from './components/BottomNav';
import HomeScreen from './components/HomeScreen';
import ZonesScreen from './components/ZonesScreen';
import ScheduleScreen from './components/ScheduleScreen';
import EventsScreen from './components/EventsScreen';
import MoreScreen from './components/MoreScreen';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3000';

const zoneNames = {
  nogales_1: 'Nogales 1',
  nogales_2: 'Nogales 2',
  frutales: 'Frutales',
};

const dayNames = {
  1: 'Lunes',
  2: 'Martes',
  3: 'Miércoles',
  4: 'Jueves',
  5: 'Viernes',
  6: 'Sábado',
  7: 'Domingo',
};

const isConnectionError = error =>
  error?.name === 'TypeError' ||
  error?.message === 'Failed to fetch' ||
  error?.message === 'NetworkError when attempting to fetch resource.';

const fetchJson = async (url, options = {}) => {
  const response = await fetch(url, options);
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const message = body?.error || `${response.status} ${response.statusText}`;
    const err = new Error(message);
    err.status = response.status;
    throw err;
  }
  return body;
};

const initialForm = {
  dayOfWeek: 1,
  startTime: '06:00',
  endTime: '16:00',
  action: 'irrigate_zone',
  zoneId: 'nogales_1',
  enabled: true,
};

function App() {
  const [screen, setScreen] = useState('home');
  const [zones, setZones] = useState([]);
  const [status, setStatus] = useState({ wellPump: 'off', irrigationPump: 'off', mode: 'idle', activeZone: null, alarms: [] });
  const [events, setEvents] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [theme, setTheme] = useState('day');
  const [error, setError] = useState(null);
  const [warning, setWarning] = useState(null);
  const [success, setSuccess] = useState(null);
  const [processingMessage, setProcessingMessage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [editScheduleId, setEditScheduleId] = useState(null);
  const [lastRefresh, setLastRefresh] = useState(null);

  const handleError = fetchError => {
    setProcessingMessage(null);
    if (isConnectionError(fetchError)) {
      const message = 'No se pudo conectar con el backend. Verifica que backend esté corriendo en http://localhost:3000';
      if (hasLoaded) {
        setWarning(message);
      } else {
        setError(message);
      }
    } else if (fetchError?.status === 409) {
      setWarning('No se puede abrir otra zona mientras una ya está regando.');
    } else {
      setError(fetchError?.message || 'Error de conexión');
    }
  };

  const validateSchedule = payload => {
    if (payload.startTime >= payload.endTime) {
      return 'La hora de fin debe ser mayor que la hora de inicio.';
    }

    if (!payload.enabled) {
      return null;
    }

    const scheduleList = schedules.filter(item => item.enabled && item.dayOfWeek === payload.dayOfWeek);
    const targetId = editScheduleId;
    const hasOverlap = scheduleList.some(item => {
      if (targetId && item.id === targetId) {
        return false;
      }
      return payload.startTime < item.endTime && payload.endTime > item.startTime;
    });

    if (hasOverlap) {
      return 'Ya existe otro horario activo que se cruza con este.';
    }

    return null;
  };

  const refreshData = async () => {
    if (!hasLoaded) {
      setLoading(true);
    }
    try {
      const [zonesData, statusData, eventsData, schedulesData] = await Promise.all([
        fetchJson(`${API_BASE}/api/zones`),
        fetchJson(`${API_BASE}/api/system/status`),
        fetchJson(`${API_BASE}/api/events`),
        fetchJson(`${API_BASE}/api/schedules`),
      ]);
      setZones(zonesData);
      setStatus(statusData);
      setEvents(eventsData);
      setSchedules(schedulesData);
      setError(null);
      setWarning(null);
      setHasLoaded(true);
      setLastRefresh(new Date());
    } catch (fetchError) {
      handleError(fetchError);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshData();
    const timer = setInterval(refreshData, 5000);
    return () => clearInterval(timer);
  }, []);

  const handleAction = async (url, options, successMessage, processingLabel = 'Procesando comando...') => {
    try {
      setBusy(true);
      setProcessingMessage(processingLabel);
      const result = await fetchJson(url, options);
      setError(null);
      setWarning(null);
      if (successMessage) {
        setSuccess(successMessage);
        setTimeout(() => setSuccess(null), 3000);
      }
      await refreshData();
      return result;
    } catch (actionError) {
      handleError(actionError);
    } finally {
      setBusy(false);
      setProcessingMessage(null);
    }
  };

  const openZone = zoneId => handleAction(`${API_BASE}/api/zones/${zoneId}/open`, { method: 'POST' }, 'Riego iniciado.', 'Iniciando riego...');
  const closeZone = zoneId => handleAction(`${API_BASE}/api/zones/${zoneId}/close`, { method: 'POST' }, 'Riego detenido.', 'Deteniendo riego...');
  const runZone = zoneId =>
    handleAction(
      `${API_BASE}/api/zones/${zoneId}/run`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ durationSeconds: 10 }),
      },
      'Prueba de riego iniciada.',
      'Iniciando prueba de riego...'
    );
  const fillTank = () =>
    handleAction(
      `${API_BASE}/api/tank/fill`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ durationSeconds: 10 }),
      },
      'Llenado de estanque iniciado.',
      'Iniciando llenado de estanque...'
    );
  const stopSystem = () => handleAction(`${API_BASE}/api/system/stop`, { method: 'POST' }, 'Sistema detenido.', 'Deteniendo sistema...');
  const clearAlarms = () => handleAction(`${API_BASE}/api/alarms`, { method: 'DELETE' }, 'Alarmas borradas.', 'Borrando alarmas...');

  const submitSchedule = async event => {
    event.preventDefault();
    const payload = {
      dayOfWeek: Number(form.dayOfWeek),
      startTime: form.startTime,
      endTime: form.endTime,
      action: form.action,
      zoneId: form.action === 'irrigate_zone' ? form.zoneId : undefined,
      enabled: form.enabled,
    };

    const validationError = validateSchedule(payload);
    if (validationError) {
      setError(validationError);
      setSuccess(null);
      return;
    }

    const url = editScheduleId ? `${API_BASE}/api/schedules/${editScheduleId}` : `${API_BASE}/api/schedules`;
    const method = editScheduleId ? 'PUT' : 'POST';
    const successMessage = editScheduleId ? 'Horario actualizado.' : 'Horario guardado.';

    try {
      setBusy(true);
      setProcessingMessage(editScheduleId ? 'Actualizando horario...' : 'Guardando horario...');
      await fetchJson(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      setError(null);
      setWarning(null);
      setSuccess(successMessage);
      setTimeout(() => setSuccess(null), 3000);
      await refreshData();
      setEditScheduleId(null);
      setForm(initialForm);
      setScreen('schedule');
    } catch (actionError) {
      handleError(actionError);
    } finally {
      setBusy(false);
      setProcessingMessage(null);
    }
  };

  const startEditSchedule = schedule => {
    setError(null);
    setWarning(null);
    setSuccess(null);
    setEditScheduleId(schedule.id);
    setForm({
      dayOfWeek: schedule.dayOfWeek,
      startTime: schedule.startTime,
      endTime: schedule.endTime,
      action: schedule.action,
      zoneId: schedule.zoneId || 'nogales_1',
      enabled: schedule.enabled,
    });
    setScreen('schedule');
  };

  const cancelEdit = () => {
    setError(null);
    setWarning(null);
    setSuccess(null);
    setEditScheduleId(null);
    setForm(initialForm);
  };

  const handleFormChange = (key, value) => {
    setForm(prev => {
      if (key === 'action' && value === 'fill_tank') {
        return { ...prev, action: value, zoneId: 'nogales_1' };
      }
      return { ...prev, [key]: value };
    });
  };

  const nextSchedule = (() => {
    const enabledSchedules = schedules.filter(item => item.enabled);
    if (enabledSchedules.length === 0) return null;

    const now = new Date();
    const today = now.getDay() === 0 ? 7 : now.getDay();
    const nowTime = now.toTimeString().slice(0, 5);

    const next = enabledSchedules
      .slice()
      .sort((a, b) => {
        const distanceA = ((a.dayOfWeek - today + 7) % 7) || (a.startTime <= nowTime ? 7 : 0);
        const distanceB = ((b.dayOfWeek - today + 7) % 7) || (b.startTime <= nowTime ? 7 : 0);
        if (distanceA !== distanceB) return distanceA - distanceB;
        return a.startTime.localeCompare(b.startTime);
      })[0];

    if (!next) return null;
    return {
      day: dayNames[next.dayOfWeek] || `Día ${next.dayOfWeek}`,
      startTime: next.startTime,
      endTime: next.endTime,
      actionText: next.action === 'fill_tank' ? 'Llenar estanque' : zoneNames[next.zoneId] || next.zoneId,
    };
  })();

  const onScreenChange = newScreen => {
    setScreen(newScreen);
  };

  const alarmsCount = status.alarms?.length || 0;
  const zoneCount = zones.length;
  const activeZoneLabel = status.activeZone ? zoneNames[status.activeZone] || status.activeZone : 'Ninguna';

  const themeClass = theme === 'night' ? 'theme-night' : 'theme-day';

  return (
    <div className={`app-shell ${themeClass}`}>
      <Header alarms={alarmsCount} />
      <StatusBanner lastRefresh={lastRefresh} onRefresh={refreshData} disabled={busy} />

      {loading && !hasLoaded ? <div className="loading-card">Cargando sistema...</div> : null}
      {processingMessage ? <div className="info-banner">{processingMessage}</div> : null}
      {success ? <div className="success-banner">{success}</div> : null}
      {warning ? <div className="warning-banner">{warning}</div> : null}
      {error ? (
        <div className="alert-banner">
          <strong>Error:</strong> {error}
        </div>
      ) : null}

      <main className="screen-area">
        {screen === 'home' && (
          <HomeScreen
            status={{ ...status, activeZone: activeZoneLabel }}
            nextSchedule={nextSchedule}
            onStop={stopSystem}
            onFill={fillTank}
            busy={busy}
            zonesCount={zoneCount}
            alarmsCount={alarmsCount}
          />
        )}
        {screen === 'zones' && (
          <ZonesScreen
            zones={zones}
            busy={busy}
            onOpen={openZone}
            onClose={closeZone}
            onRun={runZone}
            onSchedule={zoneId => {
              setForm(prev => ({ ...prev, action: 'irrigate_zone', zoneId }));
              setScreen('schedule');
            }}
          />
        )}
        {screen === 'schedule' && (
          <ScheduleScreen
            schedules={schedules}
            form={form}
            editScheduleId={editScheduleId}
            onChange={handleFormChange}
            onSubmit={submitSchedule}
            onEdit={startEditSchedule}
            onNew={() => {
              cancelEdit();
              setScreen('schedule');
            }}
            onDelete={id => handleAction(`${API_BASE}/api/schedules/${id}`, { method: 'DELETE' }, 'Horario eliminado.', 'Eliminando horario...')}
            onCancel={cancelEdit}
            busy={busy}
          />
        )}
        {screen === 'events' && (
          <EventsScreen
            events={events}
            alarmsCount={alarmsCount}
            onClearAlarms={clearAlarms}
            busy={busy}
          />
        )}
        {screen === 'more' && <MoreScreen theme={theme} onToggleTheme={() => setTheme(prev => (prev === 'day' ? 'night' : 'day'))} />}
      </main>

      <BottomNav activeScreen={screen} onChange={onScreenChange} />
    </div>
  );
}

export default App;
