import { useEffect, useState } from 'react';
import Header from './components/Header';
import StatusBanner from './components/StatusBanner';
import BottomNav from './components/BottomNav';
import HomeScreen from './components/HomeScreen';
import ZonesScreen from './components/ZonesScreen';
import ScheduleScreen from './components/ScheduleScreen';
import EventsScreen from './components/EventsScreen';
import MoreScreen from './components/MoreScreen';
import LoginScreen from './components/LoginScreen';

const API_BASE = import.meta.env.VITE_API_BASE || (import.meta.env.PROD ? 'https://api.fgjose.com' : 'http://localhost:3000');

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

const TOKEN_STORAGE_KEY = 'ifarm_auth_token';

const fetchJson = async (url, options = {}, token = null) => {
  const headers = {
    ...(options.headers || {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
  const response = await fetch(url, { ...options, headers });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const message = body?.error?.message || body?.error || `${response.status} ${response.statusText}`;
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
  const [status, setStatus] = useState({ wellValve: 'closed', tankValve: 'closed', mode: 'idle', activeZone: null, alarms: [] });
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
  const [authToken, setAuthToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [loginError, setLoginError] = useState(null);
  const [loginBusy, setLoginBusy] = useState(false);

  const clearSession = () => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setAuthToken(null);
    setHasLoaded(false);
    setZones([]);
    setEvents([]);
    setSchedules([]);
    setStatus({ wellValve: 'closed', tankValve: 'closed', mode: 'idle', activeZone: null, alarms: [] });
  };

  const handleError = fetchError => {
    setProcessingMessage(null);
    if (isConnectionError(fetchError)) {
      const message = `No se pudo conectar con el backend. Verifica la conexión con ${API_BASE}`;
      if (hasLoaded) {
        setWarning(message);
      } else {
        setError(message);
      }
    } else if (fetchError?.status === 409) {
      setWarning('No se puede abrir otra zona mientras una ya está regando.');
    } else if (fetchError?.status === 401) {
      clearSession();
      setLoginError('Sesión expirada. Ingresa nuevamente.');
    } else {
      setError(fetchError?.message || 'Error de conexión');
    }
  };

  const handleLogin = async (username, password) => {
    try {
      setLoginBusy(true);
      setLoginError(null);
      const result = await fetchJson(`${API_BASE}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      localStorage.setItem(TOKEN_STORAGE_KEY, result.token);
      setAuthToken(result.token);
      setError(null);
      setWarning(null);
    } catch (loginFetchError) {
      setLoginError(loginFetchError?.message || 'No se pudo ingresar.');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    if (authToken) {
      await fetchJson(`${API_BASE}/api/auth/logout`, { method: 'POST' }, authToken).catch(() => null);
    }
    clearSession();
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
        fetchJson(`${API_BASE}/api/zones`, {}, authToken),
        fetchJson(`${API_BASE}/api/system/status`, {}, authToken),
        fetchJson(`${API_BASE}/api/events`, {}, authToken),
        fetchJson(`${API_BASE}/api/schedules`, {}, authToken),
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
    if (!authToken) {
      setLoading(false);
      return undefined;
    }
    refreshData();
    const timer = setInterval(refreshData, 5000);
    return () => clearInterval(timer);
  }, [authToken]);

  const handleAction = async (url, options, successMessage, processingLabel = 'Procesando comando...') => {
    try {
      setBusy(true);
      setProcessingMessage(processingLabel);
      const result = await fetchJson(url, options, authToken);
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

  const openZone = zoneId =>
    handleAction(
      `${API_BASE}/api/system/irrigate`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ zoneId }),
      },
      'Riego iniciado.',
      'Iniciando riego...'
    );
  const closeZone = () => handleAction(`${API_BASE}/api/system/stop`, { method: 'POST' }, 'Riego detenido.', 'Deteniendo riego...');
  const runZone = zoneId =>
    handleAction(
      `${API_BASE}/api/system/irrigate`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ zoneId, durationSeconds: 10 }),
      },
      'Prueba de riego iniciada.',
      'Iniciando prueba de riego...'
    );
  const fillTank = () =>
    handleAction(
      `${API_BASE}/api/system/fill-tank`,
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
      }, authToken);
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

  if (!authToken) {
    return <LoginScreen onLogin={handleLogin} error={loginError} busy={loginBusy} />;
  }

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
        {screen === 'more' && (
          <MoreScreen
            theme={theme}
            apiBase={API_BASE}
            onLogout={handleLogout}
            onToggleTheme={() => setTheme(prev => (prev === 'day' ? 'night' : 'day'))}
          />
        )}
      </main>

      <BottomNav activeScreen={screen} onChange={onScreenChange} />
    </div>
  );
}

export default App;
