export default function StatusBanner({ lastRefresh, onRefresh, disabled }) {
  const updated = lastRefresh
    ? new Date(lastRefresh).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '...';

  return (
    <section className="status-banner">
      <div>
        <div className="status-label">Sistema en línea</div>
        <div className="status-copy">Actualizado {updated}</div>
      </div>
      <button className="refresh-button" onClick={onRefresh} disabled={disabled}>
        ↻ Actualizar
      </button>
    </section>
  );
}
