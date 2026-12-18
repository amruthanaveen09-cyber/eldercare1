import { useState } from 'react';
import api, { errorMessage } from '../services/api';
import useFetch from '../services/useFetch';
import { Modal, Field } from './UI';
import { todayISO } from '../services/format';

const FREQUENCIES = ['Once daily', 'Twice daily', 'Three times daily', 'Four times daily', 'Every other day', 'As directed'];
const FOOD = [['BEFORE_FOOD', 'Before food'], ['AFTER_FOOD', 'After food'], ['WITH_FOOD', 'With food'], ['ANY_TIME', 'Any time']];

/**
 * Assign a medicine to a resident (create or edit a prescription).
 * Only administrators and doctors see this form, and it should be filled from a valid prescription.
 * Saving rebuilds the resident's future doses; past records are never changed.
 */
export default function PrescriptionForm({ prescription, residentId, onSaved, onCancel }) {
  const p = prescription;
  const [form, setForm] = useState({
    residentId: p?.resident.id || residentId || '',
    medicineId: p?.medicine.id || '',
    dosage: p?.dosage || '',
    frequency: p?.frequency || 'Once daily',
    scheduleTimes: p?.scheduleTimes || '08:00',
    startDate: p?.startDate || todayISO(),
    endDate: p?.endDate || '',
    foodInstruction: p?.foodInstruction || 'AFTER_FOOD',
    prescribedById: p?.prescribedBy?.id || '',
    prescriptionReference: p?.prescriptionReference || '',
    specialInstructions: p?.specialInstructions || '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const residents = useFetch(residentId || p ? null : '/residents');
  const medicines = useFetch('/medicines');
  const doctors = useFetch('/doctors');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const body = {
      ...form,
      residentId: Number(form.residentId),
      medicineId: Number(form.medicineId),
      prescribedById: form.prescribedById ? Number(form.prescribedById) : null,
      endDate: form.endDate || null,
      prescriptionReference: form.prescriptionReference || null,
      specialInstructions: form.specialInstructions || null,
    };
    try {
      const { data } = p ? await api.put(`/prescriptions/${p.id}`, body) : await api.post('/prescriptions', body);
      onSaved(data);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Modal title={p ? 'Edit prescription' : 'Assign medicine to resident'} onClose={onCancel} wide
      footer={<>
        <button className="btn btn-light" type="button" onClick={onCancel}>Cancel</button>
        <button className="btn btn-primary" form="rx-form" disabled={busy}>{busy ? 'Saving…' : 'Save prescription'}</button>
      </>}>
      <div className="alert alert-info">Enter the details exactly as written on a valid prescription. The system never changes a prescribed dosage.</div>
      <form id="rx-form" className="form-grid" onSubmit={submit}>
        {!residentId && !p ? (
          <Field label="Resident" required>
            <select value={form.residentId} onChange={set('residentId')} required>
              <option value="">Choose…</option>
              {(residents.data || []).map((r) => <option key={r.id} value={r.id}>{r.fullName} (Room {r.roomNumber})</option>)}
            </select>
          </Field>
        ) : (
          <Field label="Resident"><input value={p ? `${p.resident.fullName} (Room ${p.resident.roomNumber})` : 'Selected resident'} disabled /></Field>
        )}
        <Field label="Medicine" required>
          <select value={form.medicineId} onChange={set('medicineId')} required>
            <option value="">Choose…</option>
            {(medicines.data || []).map((m) => <option key={m.id} value={m.id}>{m.name} {m.form ? `(${m.form})` : ''}</option>)}
          </select>
        </Field>
        <Field label="Prescribed dosage" required hint="As written on the prescription"><input value={form.dosage} onChange={set('dosage')} required maxLength={100} /></Field>
        <Field label="Frequency" required>
          <select value={form.frequency} onChange={set('frequency')}>{FREQUENCIES.map((f) => <option key={f}>{f}</option>)}</select>
        </Field>
        <Field label="Scheduled times" required hint="24-hour times separated by commas, e.g. 08:00,20:00">
          <input value={form.scheduleTimes} onChange={set('scheduleTimes')} required pattern="\s*\d{1,2}:\d{2}(\s*,\s*\d{1,2}:\d{2})*\s*" />
        </Field>
        <Field label="Before / after food" required>
          <select value={form.foodInstruction} onChange={set('foodInstruction')}>{FOOD.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </Field>
        <Field label="Start date" required><input type="date" value={form.startDate} onChange={set('startDate')} required /></Field>
        <Field label="End date" hint="Leave empty if ongoing"><input type="date" value={form.endDate} min={form.startDate} onChange={set('endDate')} /></Field>
        <Field label="Prescribing doctor">
          <select value={form.prescribedById} onChange={set('prescribedById')}>
            <option value="">— choose —</option>
            {(doctors.data || []).map((d) => <option key={d.id} value={d.id}>{d.fullName}</option>)}
          </select>
        </Field>
        <Field label="Prescription reference" hint="Number or date of the written prescription"><input value={form.prescriptionReference} onChange={set('prescriptionReference')} maxLength={100} /></Field>
        <Field label="Special instructions" full><textarea rows={2} value={form.specialInstructions} onChange={set('specialInstructions')} /></Field>
        {error && <div className="alert alert-error field-full">{error}</div>}
      </form>
    </Modal>
  );
}
