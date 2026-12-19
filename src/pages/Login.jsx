import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, HeartPulse, LogIn } from 'lucide-react';
import { useAuth, HOME_BY_ROLE } from '../context/AuthContext';
import { errorMessage } from '../services/api';

const DEMO = [
  ['Administrator', 'admin', 'Admin@123'],
  ['Caregiver', 'caregiver1', 'Care@123'],
  ['Doctor', 'doctor1', 'Doctor@123'],
  ['Management', 'manager', 'Manage@123'],
];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(
    new URLSearchParams(location.search).get('expired') ? 'Your session has ended. Please log in again.' : ''
  );

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const user = await login(username.trim(), password);
      navigate(location.state?.from || HOME_BY_ROLE[user.role], { replace: true });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-side">
        <HeartPulse size={56} />
        <h1>ElderCare</h1>
        <p>Medication management for old-age homes: daily checklists, reminders, emergency support and reports – in one place.</p>
        <ul>
          <li>Fewer missed doses with timed alarms</li>
          <li>Every dose confirmed and recorded</li>
          <li>Doctor and family contacts one tap away</li>
        </ul>
      </div>
      <div className="login-main">
        <form className="login-card" onSubmit={submit}>
          <h2>Sign in</h2>
          <p className="muted">Use your staff account.</p>
          <label className="field">
            <span className="field-label">Username</span>
            <input autoFocus autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required />
          </label>
          <label className="field">
            <span className="field-label">Password</span>
            <div className="password-box">
              <input type={show ? 'text' : 'password'} autoComplete="current-password" value={password}
                onChange={(e) => setPassword(e.target.value)} required />
              <button type="button" className="icon-btn" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </label>
          {error && <div className="alert alert-error">{error}</div>}
          <button className="btn btn-primary btn-lg btn-block" disabled={busy}>
            <LogIn size={18} /> {busy ? 'Signing in…' : 'Login'}
          </button>
          <Link to="/forgot-password" className="link center">Forgot password?</Link>

          <div className="demo-box">
            <strong>Demo accounts (fictional data)</strong>
            {DEMO.map(([role, u, p]) => (
              <button type="button" key={u} className="demo-row" onClick={() => { setUsername(u); setPassword(p); }}>
                <span>{role}</span><code>{u}</code><code>{p}</code>
              </button>
            ))}
          </div>
        </form>
      </div>
    </div>
  );
}
