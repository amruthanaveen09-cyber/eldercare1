import { useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import api, { errorMessage } from '../services/api';

/** No e-mail server in this demo: the request notifies the administrators, who reset the password. */
export default function ForgotPassword() {
  const [username, setUsername] = useState('');
  const [message, setMessage] = useState('');
  const [done, setDone] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/auth/forgot-password', { username, message });
      setDone(data.message);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="center-page">
      <form className="login-card" onSubmit={submit}>
        <KeyRound size={36} className="accent" />
        <h2>Forgot password</h2>
        <p className="muted">Enter your username. The administrator will be notified and will set a new password for you.</p>
        {done ? (
          <div className="alert alert-success">{done}</div>
        ) : (
          <>
            <label className="field"><span className="field-label">Username</span>
              <input value={username} onChange={(e) => setUsername(e.target.value)} required autoFocus /></label>
            <label className="field"><span className="field-label">Message to administrator (optional)</span>
              <textarea rows={3} maxLength={300} value={message} onChange={(e) => setMessage(e.target.value)} /></label>
            {error && <div className="alert alert-error">{error}</div>}
            <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Sending…' : 'Request password reset'}</button>
          </>
        )}
        <Link to="/login" className="link center">Back to login</Link>
      </form>
    </div>
  );
}
