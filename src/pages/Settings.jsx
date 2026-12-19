import { useEffect, useState } from 'react';
import { Plus, KeyRound, Power } from 'lucide-react';
import api, { errorMessage } from '../services/api';
import useFetch from '../services/useFetch';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { PageHeader, Field, Tabs, Modal, StatusBadge, Loading, ErrorBox } from '../components/UI';
import { fmtDateTime, label } from '../services/format';

const FIELDS = [
  ['reminder.before.minutes', 'Upcoming reminder (minutes before the dose)', 'number'],
  ['reminder.overdue.minutes', 'Overdue alert (minutes after the dose time)', 'number'],
  ['reminder.missed.minutes', 'Record as MISSED after (minutes)', 'number'],
  ['reminder.snooze.minutes', 'Default snooze length (minutes)', 'number'],
  ['emergency.number', 'Local emergency services number', 'text'],
  ['ambulance.number', 'Ambulance number', 'text'],
  ['home.name', 'Old-age home name', 'text'],
  ['home.address', 'Address (shown on the emergency page)', 'text'],
];

function UserForm({ onSaved, onCancel }) {
  const [form, setForm] = useState({ username: '', password: '', fullName: '', email: '', phone: '', role: 'MANAGEMENT' });
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  async function submit(e) {
    e.preventDefault();
    try {
      await api.post('/users', { ...form, email: form.email || null });
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
    }
  }
  return (
    <Modal title="Create login account" onClose={onCancel}
      footer={<><button className="btn btn-light" onClick={onCancel}>Cancel</button><button className="btn btn-primary" form="user-form">Create</button></>}>
      <p className="muted">Caregiver and doctor accounts are created on their own pages so that their profiles are linked.</p>
      <form id="user-form" className="form-grid" onSubmit={submit}>
        <Field label="Full name" required><input value={form.fullName} onChange={set('fullName')} required /></Field>
        <Field label="Role" required><select value={form.role} onChange={set('role')}><option value="MANAGEMENT">Management staff</option><option value="ADMIN">Administrator</option></select></Field>
        <Field label="Username" required><input value={form.username} onChange={set('username')} required minLength={3} /></Field>
        <Field label="Password" required><input type="password" value={form.password} onChange={set('password')} required minLength={6} /></Field>
        <Field label="Email"><input type="email" value={form.email} onChange={set('email')} /></Field>
        <Field label="Phone"><input value={form.phone} onChange={set('phone')} /></Field>
        {error && <div className="alert alert-error field-full">{error}</div>}
      </form>
    </Modal>
  );
}

function ResetPassword({ user, onDone, onCancel }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  async function submit(e) {
    e.preventDefault();
    try {
      await api.put(`/users/${user.id}/reset-password`, { newPassword: password });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    }
  }
  return (
    <Modal title={`Reset password – ${user.username}`} onClose={onCancel}
      footer={<><button className="btn btn-light" onClick={onCancel}>Cancel</button><button className="btn btn-primary" form="reset-form">Set password</button></>}>
      <form id="reset-form" onSubmit={submit}>
        <Field label="New password" required hint="Tell the user in person and ask them to change it from My Profile"><input type="password" value={password} minLength={6} required onChange={(e) => setPassword(e.target.value)} /></Field>
        {error && <div className="alert alert-error">{error}</div>}
      </form>
    </Modal>
  );
}

export default function Settings() {
  const { user } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState('reminders');
  const settings = useFetch('/settings');
  const users = useFetch(tab === 'users' ? '/users' : null);
  const audit = useFetch(tab === 'audit' ? '/audit-logs' : null);
  const [values, setValues] = useState({});
  const [creating, setCreating] = useState(false);
  const [resetting, setResetting] = useState(null);

  useEffect(() => { if (settings.data) setValues(settings.data); }, [settings.data]);

  async function save(e) {
    e.preventDefault();
    try {
      const { data } = await api.put('/settings', { values });
      setValues(data);
      toast.success('Settings saved. New reminder times apply from the next scheduler check (within a minute).');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function toggleActive(u) {
    try {
      await api.put(`/users/${u.id}/active`, { active: !u.active });
      users.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <>
      <PageHeader title="Settings" subtitle="System configuration (administrators only)" />
      <Tabs value={tab} onChange={setTab} tabs={[
        { value: 'reminders', label: 'Reminders & emergency' }, { value: 'users', label: 'User accounts' }, { value: 'audit', label: 'Audit log' },
      ]} />

      {tab === 'reminders' && (
        <form className="card form-grid" onSubmit={save}>
          {settings.loading && <Loading />}
          {FIELDS.map(([key, text, type]) => (
            <Field key={key} label={text}>
              <input type={type} min={type === 'number' ? 1 : undefined} max={type === 'number' ? 720 : undefined}
                value={values[key] ?? ''} onChange={(e) => setValues({ ...values, [key]: e.target.value })} required={type === 'number'} />
            </Field>
          ))}
          <div className="field-full alert alert-info">
            Reminders are generated by the Spring Boot scheduler every minute and shown in the browser while ElderCare is open.
            Snoozing only delays a reminder – it never changes the prescribed time.
          </div>
          <div className="field-full"><button className="btn btn-primary">Save settings</button></div>
        </form>
      )}

      {tab === 'users' && (
        <section className="card">
          <div className="card-head"><h3>Login accounts</h3><button className="btn btn-primary btn-sm" onClick={() => setCreating(true)}><Plus size={16} /> New account</button></div>
          {users.loading && <Loading />}
          <ErrorBox message={users.error} />
          <div className="table-wrap"><table>
            <thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Email / phone</th><th>Status</th><th /></tr></thead>
            <tbody>{(users.data || []).map((u) => (
              <tr key={u.id}>
                <td>{u.fullName}</td><td><code>{u.username}</code></td><td>{label(u.role)}</td><td>{u.email}<div className="muted small">{u.phone}</div></td>
                <td><StatusBadge status={u.active ? 'ACTIVE' : 'INACTIVE'} /></td>
                <td className="actions">
                  <button className="icon-btn" title="Reset password" onClick={() => setResetting(u)}><KeyRound size={16} /></button>
                  {u.id !== user.id && <button className="icon-btn" title={u.active ? 'Deactivate' : 'Activate'} onClick={() => toggleActive(u)}><Power size={16} /></button>}
                </td>
              </tr>))}
            </tbody>
          </table></div>
        </section>
      )}

      {tab === 'audit' && (
        <section className="card">
          <div className="card-head"><h3>Audit log (latest 300 actions)</h3></div>
          {audit.loading && <Loading />}
          <div className="table-wrap"><table>
            <thead><tr><th>Time</th><th>User</th><th>Action</th><th>Record</th><th>Details</th></tr></thead>
            <tbody>{(audit.data || []).map((a) => (
              <tr key={a.id}><td>{fmtDateTime(a.createdAt)}</td><td>{a.username}</td><td>{label(a.action)}</td><td>{a.entityType}{a.entityId ? ` #${a.entityId}` : ''}</td><td>{a.details}</td></tr>
            ))}</tbody>
          </table></div>
        </section>
      )}
      {creating && <UserForm onCancel={() => setCreating(false)} onSaved={() => { setCreating(false); toast.success('Account created'); users.reload(); }} />}
      {resetting && <ResetPassword user={resetting} onCancel={() => setResetting(null)} onDone={() => { setResetting(null); toast.success('Password reset'); }} />}
    </>
  );
}
