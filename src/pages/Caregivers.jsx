import { useState } from 'react';
import { Plus, Pencil, UserX, Users, Activity } from 'lucide-react';
import api, { errorMessage } from '../services/api';
import useFetch from '../services/useFetch';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { PageHeader, Loading, ErrorBox, Empty, Modal, Field, StatusBadge, ConfirmDialog } from '../components/UI';
import { fmtDateTime, label } from '../services/format';

function CaregiverForm({ caregiver, onSaved, onCancel }) {
  const [form, setForm] = useState({
    fullName: caregiver?.fullName || '', phone: caregiver?.phone || '', email: caregiver?.email || '',
    shift: caregiver?.shift || 'MORNING', employmentStatus: caregiver?.employmentStatus || 'ACTIVE', username: '', password: '',
  });
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  async function submit(e) {
    e.preventDefault();
    const body = { ...form, email: form.email || null };
    if (caregiver) { body.username = null; body.password = null; }
    try {
      const { data } = caregiver ? await api.put(`/caregivers/${caregiver.id}`, body) : await api.post('/caregivers', body);
      onSaved(data);
    } catch (err) {
      setError(errorMessage(err));
    }
  }
  return (
    <Modal title={caregiver ? `Edit ${caregiver.fullName}` : 'Add caregiver'} onClose={onCancel}
      footer={<><button className="btn btn-light" onClick={onCancel}>Cancel</button><button className="btn btn-primary" form="cg-form">Save</button></>}>
      <form id="cg-form" className="form-grid" onSubmit={submit}>
        <Field label="Full name" required><input value={form.fullName} onChange={set('fullName')} required maxLength={100} /></Field>
        <Field label="Phone"><input value={form.phone} onChange={set('phone')} maxLength={20} /></Field>
        <Field label="Email"><input type="email" value={form.email} onChange={set('email')} maxLength={100} /></Field>
        <Field label="Shift" required>
          <select value={form.shift} onChange={set('shift')}><option value="MORNING">Morning</option><option value="EVENING">Evening</option><option value="NIGHT">Night</option></select>
        </Field>
        <Field label="Employment status">
          <select value={form.employmentStatus} onChange={set('employmentStatus')}><option value="ACTIVE">Active</option><option value="ON_LEAVE">On leave</option><option value="INACTIVE">Inactive</option></select>
        </Field>
        {!caregiver && <>
          <Field label="Login username" required><input value={form.username} onChange={set('username')} required minLength={3} maxLength={50} /></Field>
          <Field label="Login password" required hint="At least 6 characters"><input type="password" value={form.password} onChange={set('password')} required minLength={6} /></Field>
        </>}
        {error && <div className="alert alert-error field-full">{error}</div>}
      </form>
    </Modal>
  );
}

function AssignDialog({ caregiver, onSaved, onCancel }) {
  const residents = useFetch('/residents');
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');
  const list = residents.data || [];
  const chosen = selected ?? new Set(list.filter((r) => r.caregiver?.id === caregiver.id).map((r) => r.id));
  function toggle(id) {
    const next = new Set(chosen);
    next.has(id) ? next.delete(id) : next.add(id);
    setSelected(next);
  }
  async function save() {
    try {
      await api.put(`/caregivers/${caregiver.id}/residents`, { residentIds: [...chosen] });
      onSaved();
    } catch (e) {
      setError(errorMessage(e));
    }
  }
  return (
    <Modal title={`Assign residents – ${caregiver.fullName}`} onClose={onCancel}
      footer={<><button className="btn btn-light" onClick={onCancel}>Cancel</button><button className="btn btn-primary" onClick={save}>Save assignment</button></>}>
      {residents.loading && <Loading />}
      <div className="check-list">
        {list.map((r) => (
          <label key={r.id} className="check">
            <input type="checkbox" checked={chosen.has(r.id)} onChange={() => toggle(r.id)} />
            <span><strong>{r.fullName}</strong> · Room {r.roomNumber}
              {r.caregiver && r.caregiver.id !== caregiver.id && <span className="muted"> (currently {r.caregiver.fullName})</span>}</span>
          </label>
        ))}
      </div>
      {error && <div className="alert alert-error">{error}</div>}
    </Modal>
  );
}

function ActivityDialog({ caregiver, onClose }) {
  const { data, loading } = useFetch(`/caregivers/${caregiver.id}/activity`);
  return (
    <Modal title={`Recent activity – ${caregiver.fullName}`} onClose={onClose} wide>
      {loading && <Loading />}
      {data?.length === 0 && <Empty text="No medication records yet." />}
      {data?.length > 0 && (
        <div className="table-wrap"><table>
          <thead><tr><th>Recorded</th><th>Resident</th><th>Medicine</th><th>Status</th><th>Remarks</th></tr></thead>
          <tbody>{data.map((a) => <tr key={a.id}><td>{fmtDateTime(a.recordedAt)}</td><td>{a.resident.fullName}</td><td>{a.medicine.name}</td><td><StatusBadge status={a.status} /></td><td>{a.skipReason || a.remarks}</td></tr>)}</tbody>
        </table></div>
      )}
    </Modal>
  );
}

export default function Caregivers() {
  const { hasRole } = useAuth();
  const toast = useToast();
  const caregivers = useFetch('/caregivers');
  const residents = useFetch('/residents');
  const [editing, setEditing] = useState(null);
  const [assigning, setAssigning] = useState(null);
  const [activity, setActivity] = useState(null);
  const [removing, setRemoving] = useState(null);
  const isAdmin = hasRole('ADMIN');
  const assigned = (id) => (residents.data || []).filter((r) => r.caregiver?.id === id);

  async function deactivate() {
    try {
      await api.delete(`/caregivers/${removing.id}`);
      toast.success(`${removing.fullName} deactivated; residents unassigned.`);
      setRemoving(null);
      caregivers.reload();
      residents.reload();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  return (
    <>
      <PageHeader title="Caregiver Management" subtitle="Shifts, assigned residents and activity">
        {isAdmin && <button className="btn btn-primary" onClick={() => setEditing({})}><Plus size={18} /> Add caregiver</button>}
      </PageHeader>
      {caregivers.loading && <Loading />}
      <ErrorBox message={caregivers.error} onRetry={caregivers.reload} />
      {caregivers.data?.length === 0 && <Empty text="No caregivers yet." />}
      {caregivers.data?.length > 0 && (
        <div className="card table-wrap">
          <table>
            <thead><tr><th>ID</th><th>Caregiver</th><th>Phone / email</th><th>Shift</th><th>Assigned residents</th><th>Login</th><th>Status</th><th /></tr></thead>
            <tbody>{caregivers.data.map((c) => (
              <tr key={c.id}>
                <td>{c.id}</td><td><strong>{c.fullName}</strong></td>
                <td>{c.phone}<div className="muted small">{c.email}</div></td>
                <td>{label(c.shift)}</td>
                <td>{assigned(c.id).map((r) => r.fullName).join(', ') || '—'}</td>
                <td><code>{c.user?.username}</code></td>
                <td><StatusBadge status={c.employmentStatus} /></td>
                <td className="actions">
                  <button className="icon-btn" title="Activity" onClick={() => setActivity(c)}><Activity size={16} /></button>
                  {isAdmin && c.employmentStatus !== 'INACTIVE' && <>
                    <button className="icon-btn" title="Assign residents" onClick={() => setAssigning(c)}><Users size={16} /></button>
                    <button className="icon-btn" title="Edit" onClick={() => setEditing(c)}><Pencil size={16} /></button>
                    <button className="icon-btn danger" title="Deactivate" onClick={() => setRemoving(c)}><UserX size={16} /></button>
                  </>}
                  {isAdmin && c.employmentStatus === 'INACTIVE' && <button className="icon-btn" title="Edit / reactivate" onClick={() => setEditing(c)}><Pencil size={16} /></button>}
                </td>
              </tr>))}
            </tbody>
          </table>
        </div>
      )}
      {editing && <CaregiverForm caregiver={editing.id ? editing : null} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); toast.success('Caregiver saved'); caregivers.reload(); }} />}
      {assigning && <AssignDialog caregiver={assigning} onCancel={() => setAssigning(null)} onSaved={() => { setAssigning(null); toast.success('Residents assigned'); residents.reload(); }} />}
      {activity && <ActivityDialog caregiver={activity} onClose={() => setActivity(null)} />}
      {removing && <ConfirmDialog title="Deactivate caregiver?" danger confirmText="Deactivate"
        message={`${removing.fullName}'s login will be disabled and their residents unassigned. Their medication records are kept for history.`}
        onConfirm={deactivate} onCancel={() => setRemoving(null)} />}
    </>
  );
}
