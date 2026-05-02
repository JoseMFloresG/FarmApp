const formatDisplayTime = time => {
  const [hourText, minuteText] = time.split(':');
  const hour = Number(hourText);

  if (Number.isNaN(hour) || !minuteText) {
    return time;
  }

  const period = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${minuteText} ${period}`;
};

export default function HomeScreen({ status, nextSchedule, onStop, onFill, busy, zonesCount, alarmsCount }) {
  const zoneNames = {
    nogales_1: 'Nogales 1',
    nogales_2: 'Nogales 2',
    frutales: 'Frutales',
  };

  const activeZoneLabel = status.activeZone ? zoneNames[status.activeZone] || status.activeZone.replace('_', ' ') : 'Ninguna';
  const modeLabel = status.mode === 'idle' ? 'Sistema inactivo' : status.mode === 'filling_tank' ? 'Llenando estanque' : `Regando ${activeZoneLabel}`;
  const wellValve = status.wellValve || (status.wellPump === 'on' ? 'open' : 'closed');
  const tankValve = status.tankValve || (status.irrigationPump === 'on' ? 'open' : 'closed');
  const valveLabel = valve => (valve === 'open' ? 'Abierta' : 'Cerrada');

  return (
    <section className="screen home-screen">
      <div className="home-card status-card">
        <div className="screen-title">Estado actual</div>
        <div className="status-pill">{modeLabel}</div>
        <div className="status-grid">
          <div className="status-item">
            <span>Válvula pozo</span>
            <strong>{valveLabel(wellValve)}</strong>
          </div>
          <div className="status-item">
            <span>Válvula estanque</span>
            <strong>{valveLabel(tankValve)}</strong>
          </div>
          <div className="status-item">
            <span>Regando</span>
            <strong>{activeZoneLabel}</strong>
          </div>
          <div className="status-item">
            <span>Alarmas</span>
            <strong>{alarmsCount}</strong>
          </div>
        </div>
      </div>

      <div className="home-card next-card">
        <div className="screen-title">Próximo riego</div>
        {nextSchedule ? (
          <>
            <div className="next-line">{nextSchedule.day}</div>
            <div className="next-line">{formatDisplayTime(nextSchedule.startTime)} a {formatDisplayTime(nextSchedule.endTime)}</div>
            <div className="next-line next-action">{nextSchedule.actionText}</div>
          </>
        ) : (
          <div className="schedule-empty">No hay horarios habilitados.</div>
        )}
      </div>

      <div className="home-card actions-card">
        <div className="screen-title">Acciones principales</div>
        <button className="action-pill stop-button" onClick={onStop} disabled={busy}>
          Detener todo
        </button>
        <button className="action-pill fill-button" onClick={onFill} disabled={busy}>
          Llenar estanque 10s
        </button>
      </div>

      <div className="home-card summary-card-row">
        <div className="summary-pill">
          <span>Alarmas</span>
          <strong>{alarmsCount}</strong>
        </div>
        <div className="summary-pill">
          <span>Zonas</span>
          <strong>{zonesCount}</strong>
        </div>
      </div>
    </section>
  );
}
