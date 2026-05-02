const items = [
  { id: 'home', label: 'Inicio', icon: '🏠' },
  { id: 'zones', label: 'Zonas', icon: '🌿' },
  { id: 'schedule', label: 'Horario', icon: '📅' },
  { id: 'events', label: 'Eventos', icon: '📰' },
  { id: 'more', label: 'Más', icon: '⋯' },
];

export default function BottomNav({ activeScreen, onChange }) {
  return (
    <nav className="bottom-nav" aria-label="Navegación inferior">
      {items.map(item => (
        <button
          key={item.id}
          type="button"
          className={item.id === activeScreen ? 'nav-button active' : 'nav-button'}
          onClick={() => onChange(item.id)}
          aria-current={item.id === activeScreen ? 'page' : undefined}
        >
          <span>{item.icon}</span>
          <span>{item.label}</span>
        </button>
      ))}
    </nav>
  );
}
