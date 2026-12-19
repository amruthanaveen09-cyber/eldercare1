import { useState } from 'react';
import api, { errorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { PageHeader, Field } from '../components/UI';
import { label } from '../services/format';

export default function Profile() {
  const { user, updateUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ fullName: user.fullName || '', email: user.email || '', phone: user.phone || '' });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [pwError, setPwError] = useState('');

  async function saveProfile(e) {
    e.preventDefault();
    try {
      const { data } = await api.put('/users/me', { ...form, email: form.email || null });
      updateUser(data);
      toast.success('Profile updated');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function changePassword(e) {
    e.preventDefault();
    setPwError('');
    if (pw.newPassword !== pw.confirm) return setPwError('The new passwords do not match');
    try {
      await api.put('/users/me/password', { currentPassword: pw.currentPassword, newPassword: pw.newPassword });
      setPw({ currentPassword: '', newPassword: '', confirm: '' });
      toast.success('Password changed');
    } catch (err) {
      setPwError(errorMessage(err));
    }
  }

  return (
    <>
      <PageHeader title="My Profile" subtitle={`${user.username} · ${label(user.role)}`} />
      <div className="grid-2">
        <form className="card form-grid one" onSubmit={saveProfile}>
          <h3>Personal details</h3>
          <Field label="Full name" required><input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required maxLength={100} /></Field>
          <Field label="Email"><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          <Field label="Phone"><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} maxLength={20} /></Field>
          <button className="btn btn-primary">Save profile</button>
        </form>
        <form className="card form-grid one" onSubmit={changePassword}>
          <h3>Change password</h3>
          <Field label="Current password" required><input type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} required /></Field>
          <Field label="New password" required hint="At least 6 characters"><input type="password" autoComplete="new-password" minLength={6} value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} required /></Field>
          <Field label="Repeat new password" required><input type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} required /></Field>
          {pwError && <div className="alert alert-error">{pwError}</div>}
          <button className="btn btn-primary">Change password</button>
        </form>
      </div>
    </>
  );
}
