export default function ZonesScreen({ zones, busy, onOpen, onClose, onRun, onSchedule }) {
  const zoneLabel = zoneId => {
    if (zoneId === 'frutales') return 'Frutales';
    return zoneId === 'nogales_1' ? 'Nogales 1' : 'Nogales 2';
  };

  return (
    <section className="screen zones-screen">
      <div className="screen-title-row">
        <div>
          <h2>Zonas</h2>
          <p>Control de válvulas y pruebas</p>
        </div>
      </div>
      <div className="zone-grid">
        {zones.length === 0 ? (
          <div className="zone-card empty-card">No se encontraron zonas.</div>
        ) : (
          zones.map(zone => {
            const open = zone.valve === 'open';
            const emoji = zone.id === 'frutales' ? '🍇' : '🌳';
            return (
              <article key={zone.id} className="zone-card">
                <div className="zone-card-header">
                  <div className="zone-icon">{emoji}</div>
                  <div>
                    <h3 className="zone-card-title">{zoneLabel(zone.id)}</h3>
                    <div className={`zone-status ${open ? 'zone-open' : 'zone-closed'}`}>
                      {open ? 'Abierta' : 'Cerrada'}
                    </div>
                  </div>
                </div>

                <div className="zone-metrics">
                  <div className="metric-item">
                    <span>Presión</span>
                    <strong>{zone.pressurePsi} PSI</strong>
                  </div>
                  <div className="metric-item">
                    <span>Flujo</span>
                    <strong>{zone.flowLpm} L/m</strong>
                  </div>
                  <div className="metric-item">
                    <span>Batería</span>
                    <strong>{zone.batteryPercent}%</strong>
                  </div>
                  <div className="metric-item">
                    <span>Última</span>
                    <strong>{new Date(zone.lastUpdate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</strong>
                  </div>
                </div>

                <div className="zone-actions">
                  <button
                    className={`action-button ${open ? 'close-button' : 'open-button'}`}
                    onClick={() => (open ? onClose(zone.id) : onOpen(zone.id))}
                    disabled={busy}
                  >
                    {open ? 'Detener riego' : 'Regar ahora'}
                  </button>
                  <button className="secondary-button" onClick={() => onSchedule(zone.id)} disabled={busy}>
                    Agregar al horario
                  </button>
                  <div className="zone-test-row">
                    <span className="test-mode-label">Modo prueba</span>
                    <button className="outline-button" onClick={() => onRun(zone.id)} disabled={busy}>
                      Prueba 10s
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}
