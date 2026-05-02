export default function Header({ alarms }) {
  return (
    <header className="header">
      <div className="header-left">
        <div className="brand-block">
          <div className="brand-icon">💧</div>
          <div>
            <h1>Riego Inteligente</h1>
            <p>Sistema de riego automático</p>
          </div>
        </div>
      </div>
      <div className="header-right">
        <button className="icon-button notifications-button" aria-label="Alarmas activas">
          🔔
          <span className="alarm-badge">{alarms}</span>
        </button>
      </div>
    </header>
  );
}
