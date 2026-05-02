export default function ScheduleScreen({
  schedules,
  form,
  editScheduleId,
  onChange,
  onSubmit,
  onEdit,
  onDelete,
  onNew,
  onCancel,
  busy,
}) {
  return (
    <section className="screen schedule-screen">
      <div className="screen-title-row">
        <div>
          <h2>Horario</h2>
          <p>Plan de riego semanal</p>
          {editScheduleId ? <p className="screen-subtitle">Editando horario</p> : null}
        </div>
        <button type="button" className="outline-button header-button" onClick={onNew} disabled={busy}>
          + Nuevo horario
        </button>
      </div>

      <div className="schedule-grid">
        <div className="schedule-list">
          {schedules.length === 0 ? (
            <div className="schedule-empty">No hay horarios guardados.</div>
          ) : (
            schedules
              .slice()
              .sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime))
              .map(schedule => (
                <div key={schedule.id} className="schedule-item">
                  <div>
                    <div className="schedule-row-top">{dayLabel(schedule.dayOfWeek)} · {schedule.startTime} - {schedule.endTime}</div>
                    <div className="schedule-row-sub">
                      {schedule.action === 'fill_tank' ? 'Llenar estanque' : zoneLabel(schedule.zoneId)}
                    </div>
                  </div>
                  <div className="schedule-row-actions">
                    <button className="secondary-button" onClick={() => onEdit(schedule)} disabled={busy}>
                      Editar
                    </button>
                    <button className="delete-button" onClick={() => onDelete(schedule.id)} disabled={busy}>
                      Eliminar
                    </button>
                  </div>
                </div>
              ))
          )}
        </div>

        <form className="schedule-form" onSubmit={onSubmit}>
          <h3>{editScheduleId ? 'Editar horario' : 'Agregar horario'}</h3>
          <label>
            Día
            <select value={form.dayOfWeek} onChange={event => onChange('dayOfWeek', Number(event.target.value))}>
              {Object.entries(dayLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Acción
            <select value={form.action} onChange={event => onChange('action', event.target.value)}>
              <option value="irrigate_zone">Regar zona</option>
              <option value="fill_tank">Llenar estanque</option>
            </select>
          </label>
          {form.action === 'irrigate_zone' ? (
            <label>
              Zona
              <select value={form.zoneId} onChange={event => onChange('zoneId', event.target.value)}>
                {Object.entries(zoneNames).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <label>
            Hora inicio
            <input type="time" value={form.startTime} onChange={event => onChange('startTime', event.target.value)} required />
          </label>
          <label>
            Hora fin
            <input type="time" value={form.endTime} onChange={event => onChange('endTime', event.target.value)} required />
          </label>
          <label className="checkbox-label">
            <input type="checkbox" checked={form.enabled} onChange={event => onChange('enabled', event.target.checked)} />
            Activado
          </label>
          <button className="submit-button" type="submit" disabled={busy}>
            {editScheduleId ? 'Actualizar horario' : 'Guardar horario'}
          </button>
          {editScheduleId ? (
            <button type="button" className="secondary-button" onClick={onCancel} disabled={busy}>
              Cancelar edición
            </button>
          ) : null}
        </form>
      </div>
    </section>
  );
}

const zoneNames = {
  nogales_1: 'Nogales 1',
  nogales_2: 'Nogales 2',
  frutales: 'Frutales',
};

const dayLabels = {
  1: 'Lunes',
  2: 'Martes',
  3: 'Miércoles',
  4: 'Jueves',
  5: 'Viernes',
  6: 'Sábado',
  7: 'Domingo',
};

function zoneLabel(zoneId) {
  return zoneNames[zoneId] || zoneId;
}

function dayLabel(dayOfWeek) {
  return dayLabels[dayOfWeek] || `Día ${dayOfWeek}`;
}
