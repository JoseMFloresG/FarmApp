export default function EventsScreen({ events, alarmsCount, onClearAlarms, busy }) {
  return (
    <section className="screen events-screen">
      <div className="screen-title-row">
        <div>
          <h2>Eventos</h2>
          <p>Historial y alarmas</p>
        </div>
        <button className="secondary-button" onClick={onClearAlarms} disabled={busy}>
          Borrar alarmas
        </button>
      </div>

      <div className="alarm-summary-row">
        <div className="alarm-pill">
          <span>Alarmas activas</span>
          <strong>{alarmsCount}</strong>
        </div>
      </div>

      <div className="event-list">
        {events.length === 0 ? (
          <div className="event-item">Sin eventos recientes.</div>
        ) : (
          events.slice(0, 10).map((event, index) => (
            <article key={`${event.type}-${event.zoneId}-${index}`} className="event-item">
              <div className="event-title">{event.type.replace('_', ' ')}</div>
              <div className="event-message">{event.message}</div>
              <div className="event-time">{new Date(event.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
            </article>
          ))
        )}
      </div>
    </section>
  );
}
