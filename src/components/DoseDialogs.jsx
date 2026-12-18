import { useState } from 'react';
import { CheckCircle2, SkipForward } from 'lucide-react';
import api, { errorMessage } from '../services/api';
import { fmtTime, label } from '../services/format';
import { Modal, Field } from './UI';

function DoseSummary({ dose }) {
  return (
    <div className="dose-summary">
      <div><span className="muted">Resident</span><strong>{dose.residentName}</strong> · Room {dose.roomNumber}</div>
      <div><span className="muted">Medicine</span><strong>{dose.medicineName}</strong></div>
      <div><span className="muted">Dosage</span><strong>{dose.dosage}</strong></div>
      <div><span className="muted">Scheduled</span><strong>{fmtTime(dose.scheduledAt)}</strong> · {label(dose.foodInstruction)}</div>
      {dose.specialInstructions && <div className="instructions">⚠ {dose.specialInstructions}</div>}
    </div>
  );
}

/**
 * "MARK AS GIVEN" confirmation. The dose is saved only when the caregiver ticks the
 * confirmation box and presses Confirm — never just because a checkbox was clicked.
 */
export function GiveDialog({ dose, onDone, onCancel }) {
  const [confirmed, setConfirmed] = useState(false);
  const [remarks, setRemarks] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post(`/checklist/${dose.scheduleId}/give`, { remarks: remarks || null });
      onDone(data, `Recorded: ${dose.medicineName} given to ${dose.residentName}`);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <Modal title="Confirm medicine given" onClose={busy ? undefined : onCancel}
      footer={<>
        <button className="btn btn-light" onClick={onCancel} disabled={busy}>Cancel</button>
        <button className="btn btn-success btn-lg" onClick={submit} disabled={!confirmed || busy}>
          <CheckCircle2 size={18} /> {busy ? 'Saving…' : 'Confirm – mark as GIVEN'}
        </button>
      </>}>
      <DoseSummary dose={dose} />
      <label className="big-check">
        <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
        <span>I have given this medicine to <strong>{dose.residentName}</strong> exactly as prescribed.</span>
      </label>
      <Field label="Remarks (optional)">
        <input value={remarks} maxLength={255} onChange={(e) => setRemarks(e.target.value)} placeholder="e.g. taken with water" />
      </Field>
      {error && <div className="alert alert-error">{error}</div>}
    </Modal>
  );
}

const SKIP_REASONS = [
  'Resident refused',
  'Resident asleep / not available',
  'Resident admitted to hospital',
  'Medicine not available in stock',
  'Doctor advised to withhold',
  'Other',
];

/** A skipped dose always needs a reason. Administrators and the doctor are notified. */
export function SkipDialog({ dose, onDone, onCancel }) {
  const [reason, setReason] = useState('');
  const [other, setOther] = useState('');
  const [remarks, setRemarks] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const finalReason = reason === 'Other' ? other.trim() : reason;

  async function submit() {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post(`/checklist/${dose.scheduleId}/skip`, { reason: finalReason, remarks: remarks || null });
      onDone(data, `Recorded as skipped: ${dose.medicineName} for ${dose.residentName}`);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <Modal title="Record a skipped dose" onClose={busy ? undefined : onCancel}
      footer={<>
        <button className="btn btn-light" onClick={onCancel} disabled={busy}>Cancel</button>
        <button className="btn btn-warning" onClick={submit} disabled={!finalReason || busy}>
          <SkipForward size={18} /> {busy ? 'Saving…' : 'Record as SKIPPED'}
        </button>
      </>}>
      <DoseSummary dose={dose} />
      <Field label="Reason" required>
        <select value={reason} onChange={(e) => setReason(e.target.value)}>
          <option value="">Choose a reason…</option>
          {SKIP_REASONS.map((r) => <option key={r}>{r}</option>)}
        </select>
      </Field>
      {reason === 'Other' && (
        <Field label="Describe the reason" required>
          <input value={other} maxLength={255} onChange={(e) => setOther(e.target.value)} />
        </Field>
      )}
      <Field label="Remarks (optional)">
        <input value={remarks} maxLength={255} onChange={(e) => setRemarks(e.target.value)} />
      </Field>
      {error && <div className="alert alert-error">{error}</div>}
    </Modal>
  );
}
