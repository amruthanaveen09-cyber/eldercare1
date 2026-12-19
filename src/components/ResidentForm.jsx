import { useState } from 'react';
import api, { errorMessage } from '../services/api';
import useFetch from '../services/useFetch';
import { Modal, Field } from './UI';
import { todayISO } from '../services/format';

const EMPTY = {
  fullName: '', dateOfBirth: '', gender: 'Female', roomNumber: '', contactNumber: '', admissionDate: todayISO(),
  emergencyContactName: '', emergencyContactNumber: '', bloodGroup: '', allergies: '', medicalConditions: '',
  medicalNotes: '', photoUrl: '', doctorId: '', caregiverId: '',
};

/** Add / edit resident form (administrator). */
export default function ResidentForm({ resident, onSaved, onCancel }) {
  const [form, setForm] = useState(() => resident ? {
    ...EMPTY, ...Object.fromEntries(Object.entries(resident).map(([k, v]) => [k, v ?? ''])),
    doctorId: resident.doctor?.id || '', caregiverId: resident.caregiver?.id || '',
  } : EMPTY);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const doctors = useFetch('/doctors');
  const caregivers = useFetch('/caregivers');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const body = {
      ...form,
      doctorId: form.doctorId ? Number(form.doctorId) : null,
      caregiverId: form.caregiverId ? Number(form.caregiverId) : null,
    };
    ['contactNumber', 'bloodGroup', 'photoUrl', 'emergencyContactName', 'emergencyContactNumber'].forEach((k) => { if (!body[k]) body[k] = null; });
    try {
      const { data } = resident ? await api.put(`/residents/${resident.id}`, body) : await api.post('/residents', body);
      onSaved(data);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Modal title={resident ? `Edit ${resident.fullName}` : 'Add resident'} onClose={onCancel} wide
      footer={<>
        <button className="btn btn-light" type="button" onClick={onCancel}>Cancel</button>
        <button className="btn btn-primary" form="resident-form" disabled={busy}>{busy ? 'Saving…' : 'Save resident'}</button>
      </>}>
      <form id="resident-form" className="form-grid" onSubmit={submit}>
        <Field label="Full name" required><input value={form.fullName} onChange={set('fullName')} required maxLength={100} /></Field>
        <Field label="Date of birth" required><input type="date" value={form.dateOfBirth} max={todayISO(-1)} onChange={set('dateOfBirth')} required /></Field>
        <Field label="Gender" required>
          <select value={form.gender} onChange={set('gender')}><option>Female</option><option>Male</option><option>Other</option></select>
        </Field>
        <Field label="Room number" required><input value={form.roomNumber} onChange={set('roomNumber')} required maxLength={10} /></Field>
        <Field label="Contact number"><input value={form.contactNumber} onChange={set('contactNumber')} maxLength={20} /></Field>
        <Field label="Admission date" required><input type="date" value={form.admissionDate} max={todayISO()} onChange={set('admissionDate')} required /></Field>
        <Field label="Emergency contact name"><input value={form.emergencyContactName} onChange={set('emergencyContactName')} maxLength={100} /></Field>
        <Field label="Emergency contact number"><input value={form.emergencyContactNumber} onChange={set('emergencyContactNumber')} maxLength={20} /></Field>
        <Field label="Blood group" hint="Only if documented">
          <select value={form.bloodGroup} onChange={set('bloodGroup')}>
            <option value="">Not documented</option>
            {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((b) => <option key={b}>{b}</option>)}
          </select>
        </Field>
        <Field label="Photo URL" hint="Optional link to a photo"><input value={form.photoUrl} onChange={set('photoUrl')} maxLength={255} /></Field>
        <Field label="Assigned doctor">
          <select value={form.doctorId} onChange={set('doctorId')}>
            <option value="">— none —</option>
            {(doctors.data || []).filter((d) => d.active).map((d) => <option key={d.id} value={d.id}>{d.fullName}</option>)}
          </select>
        </Field>
        <Field label="Assigned caregiver">
          <select value={form.caregiverId} onChange={set('caregiverId')}>
            <option value="">— none —</option>
            {(caregivers.data || []).filter((c) => c.employmentStatus !== 'INACTIVE').map((c) => <option key={c.id} value={c.id}>{c.fullName} ({c.shift.toLowerCase()})</option>)}
          </select>
        </Field>
        <Field label="Known allergies" full><textarea rows={2} value={form.allergies} onChange={set('allergies')} placeholder="e.g. Penicillin – or 'None known'" /></Field>
        <Field label="Existing medical conditions" full><textarea rows={2} value={form.medicalConditions} onChange={set('medicalConditions')} /></Field>
        <Field label="Medical notes" full><textarea rows={2} value={form.medicalNotes} onChange={set('medicalNotes')} /></Field>
        {error && <div className="alert alert-error field-full">{error}</div>}
      </form>
    </Modal>
  );
}
