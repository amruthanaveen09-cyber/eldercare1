import { useState } from 'react';
import { Siren, Phone } from 'lucide-react';
import api, { errorMessage } from '../services/api';
import useFetch from '../services/useFetch';
import { useReminders } from '../context/ReminderContext';
import { Modal, Field } from './UI';

export const EMERGENCY_TYPES = [
  'Fall', 'Breathing difficulty', 'Chest pain', 'Unconscious / unresponsive', 'Severe bleeding',
  'Suspected medicine reaction', 'High fever', 'Confusion / dizziness', 'Choking', 'Other',
];

/** Visible reminder that this software is not an emergency service. */
export function EmergencyDisclaimer() {
  const { settings } = useReminders();
  const number = settings['emergency.number'] || '112';
  const ambulance = settings['ambulance.number'] || '108';
  return (
    <div className="disclaimer">
      <strong>Important:</strong> ElderCare is a record-keeping and notification tool. It is <strong>not</strong> a
      replacement for emergency medical services and does not diagnose or treat. In a life-threatening situation call
      emergency services first.
      <div className="disclaimer-actions">
        <a className="btn btn-danger" href={`tel:${number}`}><Phone size={16} /> Call emergency services ({number})</a>
        <a className="btn btn-light" href={`tel:${ambulance}`}><Phone size={16} /> Ambulance ({ambulance})</a>
      </div>
    </div>
  );
}

/**
 * REPORT EMERGENCY: caregiver chooses the type and writes a short description.
 * The server records the date and time and notifies the doctor, administrators and management.
 */
export default function ReportEmergencyModal({ resident, onDone, onCancel }) {
  const residents = useFetch(resident ? null : '/residents');
  const [residentId, setResidentId] = useState(resident?.id || '');
  const [type, setType] = useState('');
  const [other, setOther] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const finalType = type === 'Other' ? other.trim() : type;

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/emergencies', { residentId: Number(residentId), emergencyType: finalType, description });
      onDone(data);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Modal title="Report emergency" tone="danger" onClose={busy ? undefined : onCancel}
      footer={<>
        <button className="btn btn-light" type="button" onClick={onCancel} disabled={busy}>Cancel</button>
        <button className="btn btn-danger btn-lg" form="emergency-form" disabled={busy || !finalType || !residentId}>
          <Siren size={18} /> {busy ? 'Sending…' : 'Report emergency & notify'}
        </button>
      </>}>
      <EmergencyDisclaimer />
      <form id="emergency-form" className="form-grid" onSubmit={submit}>
        {resident ? (
          <Field label="Resident"><input value={`${resident.fullName} – Room ${resident.roomNumber}`} disabled /></Field>
        ) : (
          <Field label="Resident" required>
            <select value={residentId} onChange={(e) => setResidentId(e.target.value)} required>
              <option value="">Choose…</option>
              {(residents.data || []).map((r) => <option key={r.id} value={r.id}>{r.fullName} (Room {r.roomNumber})</option>)}
            </select>
          </Field>
        )}
        <Field label="Emergency type" required>
          <select value={type} onChange={(e) => setType(e.target.value)} required>
            <option value="">Choose…</option>
            {EMERGENCY_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
        {type === 'Other' && <Field label="Type of emergency" required><input value={other} maxLength={60} onChange={(e) => setOther(e.target.value)} required /></Field>}
        <Field label="Short description" required full>
          <textarea rows={3} maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} required
            placeholder="What happened, how the resident is now, what you have done" />
        </Field>
        <p className="muted field-full">The date and time are recorded automatically. The doctor and administrators are notified immediately.</p>
        {error && <div className="alert alert-error field-full">{error}</div>}
      </form>
    </Modal>
  );
}
