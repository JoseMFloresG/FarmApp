export default function MoreScreen({ theme, apiBase, onToggleTheme, onLogout }) {
  return (
    <section className="screen more-screen">
      <div className="screen-title-row">
        <div>
          <h2>Más</h2>
          <p>Información y ajustes</p>
        </div>
      </div>

      <div className="more-card">
        <div className="screen-title">Tema</div>
        <button className="secondary-button" onClick={onToggleTheme}>
          {theme === 'day' ? 'Modo Noche' : 'Modo Día'}
        </button>
      </div>

      <div className="more-card">
        <div className="screen-title">Sesión</div>
        <button className="secondary-button" onClick={onLogout}>
          Cerrar sesión
        </button>
      </div>

      <div className="more-card">
        <div className="screen-title">Servidor</div>
        <p>Backend: {apiBase}</p>
        <p>La app usa este servidor central.</p>
      </div>

      <div className="more-card">
        <div className="screen-title">Instalar en iPhone</div>
        <p>Abre esta página en Safari, toca Compartir y luego Agregar a pantalla de inicio.</p>
      </div>

      <div className="more-card">
        <div className="screen-title">Prototipo</div>
        <p>Versión de app: prototipo</p>
        <p>Esta es una versión prototipo.</p>
      </div>

      <div className="more-card">
        <div className="screen-title">Cómo funciona</div>
        <p>Pozo → Estanque → Línea de riego → Zona</p>
      </div>
    </section>
  );
}
