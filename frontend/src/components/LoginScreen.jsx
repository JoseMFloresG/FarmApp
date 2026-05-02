import { useState } from 'react';

export default function LoginScreen({ onLogin, error, busy }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = event => {
    event.preventDefault();
    onLogin(username.trim(), password);
  };

  return (
    <main className="login-shell">
      <section className="login-card">
        <div className="brand-icon login-icon">💧</div>
        <h1>Riego Inteligente</h1>
        <p>Ingresa para controlar el sistema.</p>

        <form className="login-form" onSubmit={handleSubmit}>
          <label>
            Usuario
            <input value={username} onChange={event => setUsername(event.target.value)} autoComplete="username" required />
          </label>
          <label>
            Contraseña
            <input
              type="password"
              value={password}
              onChange={event => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </label>
          {error ? <div className="alert-banner login-error">{error}</div> : null}
          <button className="submit-button" type="submit" disabled={busy}>
            {busy ? 'Ingresando...' : 'Ingresar'}
          </button>
        </form>
      </section>
    </main>
  );
}
