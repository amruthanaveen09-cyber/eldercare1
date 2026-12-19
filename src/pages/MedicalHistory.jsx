import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Plus, FileText, Siren, Pill, XCircle } from 'lucide-react';
import api, { errorMessage } from '../services/api';
import useFetch from '../services/useFetch';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { PageHeader, Loading, ErrorBox, Empty, Modal, Field, StatusBadge, Tabs } from '../components/UI';
import { fmtDate, fmtDateTime, label, todayISO } from '../services/format';

function ConsultationForm({ residentId, onSaved, onCancel }) {
  const [form, setForm] = useState({ reason: '', notes: '', followUpDate: '' });
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  async function submit(e) {
    e.preventDefault();
    try {
      await api.post('/consultations', { residentId: Number(residentId), reason: form.reason || null, notes: form.notes, followUpDate: form.followUpDate || null });
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
    }
  }
  return (
    <Modal title="Record consultation" onClose={onCancel}
      footer={<><button className="btn btn-light" onClick={onCancel}>Cancel</button><button className="btn btn-primary" form="consult-form">Save notes</button></>}>
      <form id="consult-form" className="form-grid" onSubmit={submit}>
        <Field label="Reason for visit" full><input value={form.reason} onChange={set('reason')} maxLength={200} /></Field>
        <Field label="Consultation notes" required full><textarea rows={5} value={form.notes} onChange={set('notes')} required /></Field>
        <Field label="Follow-up date"><input type="date" min={todayISO()} value={form.followUpDate} onChange={set('followUpDate')} /></Field>
        {error && <div className="alert alert-error field-full">{error}</div>}
      </form>
    </Modal>
  );
}

const ICON = { PRESCRIPTION: Pill, CONSULTATION: FileText, EMERGENCY: Siren };

export default function MedicalHistory() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { hasRole } = useAuth();
  const toast = useToast();
  const residents = useFetch('/residents');
  const history = useFetch(id ? `/residents/${id}/history` : null);
  const [tab, setTab] = useState('timeline');
  const [adding, setAdding] = useState(false);
  const h = id ? history.data : null;

  return (
    <>
      <PageHeader title="Medical History" subtitle={h ? `${h.resident.fullName} · Room ${h.resident.roomNumber}` : 'Choose a resident'}>
        <select value={id || ''} onChange={(e) => navigate(e.target.value ? `/history/${e.target.value}` : '/history')} aria-label="Resident">
          <option value="">Select resident…</option>
          {(residents.data || []).map((r) => <option key={r.id} value={r.id}>{r.fullName} (Room {r.roomNumber})</option>)}
        </select>
        {h && hasRole('DOCTOR') && <button className="btn btn-primary" onClick={() => setAdding(true)}><Plus size={18} /> Consultation notes</button>}
      </PageHeader>
      {!id && <Empty text="Select a resident to see their medical history." />}
      {id && history.loading && <Loading />}
      <ErrorBox message={id ? history.error : ''} />
      {h && (
        <>
          <div className="grid-3">
            <section className="card"><h3>Known allergies</h3><p className={h.resident.allergies && !/none/i.test(h.resident.allergies) ? 'text-danger strong' : ''}>{h.resident.allergies || 'None recorded'}</p></section>
            <section className="card"><h3>Medical conditions</h3><p>{h.resident.medicalConditions || '—'}</p></section>
            <section className="card"><h3>Current medicines</h3>
              {h.currentMedicines.length === 0 ? <p className="muted">None</p> : <ul className="plain">{h.currentMedicines.map((p) => <li key={p.id}><strong>{p.medicine.name}</strong> – {p.dosage}, {p.frequency}</li>)}</ul>}
            </section>
          </div>
          <Tabs value={tab} onChange={setTab} tabs={[
            { value: 'timeline', label: 'Timeline', count: h.timeline.length },
            { value: 'medicines', label: 'Previous & discontinued', count: h.previousMedicines.length + h.discontinuedMedicines.length },
            { value: 'consultations', label: 'Consultations', count: h.consultations.length },
            { value: 'doses', label: 'Administration history', count: h.administrations.length },
            { value: 'emergencies', label: 'Emergencies', count: h.emergencies.length },
          ]} />

          {tab === 'timeline' && (
            <section className="card">
              {h.timeline.length === 0 ? <Empty /> : (
                <ol className="timeline">
                  {h.timeline.map((ev, i) => {
                    const Icon = ICON[ev.type] || XCircle;
                    return (
                      <li key={i} className={`tl-${ev.type.toLowerCase()}`}>
                        <span className="tl-dot"><Icon size={14} /></span>
                        <div><div className="tl-date">{fmtDateTime(ev.date)}</div><strong>{ev.title}</strong>{ev.detail && <div className="muted">{ev.detail}</div>}</div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
          )}
          {tab === 'medicines' && (
            <section className="card table-wrap">
              <table><thead><tr><th>Medicine</th><th>Dosage</th><th>Period</th><th>Doctor</th><th>Status</th></tr></thead>
                <tbody>{[...h.previousMedicines, ...h.discontinuedMedicines].map((p) => (
                  <tr key={p.id}><td>{p.medicine.name}</td><td>{p.dosage}</td><td>{fmtDate(p.startDate)} – {fmtDate(p.endDate)}</td><td>{p.prescribedBy?.fullName || '—'}</td><td><StatusBadge status={p.status} /></td></tr>
                ))}</tbody></table>
              {h.previousMedicines.length + h.discontinuedMedicines.length === 0 && <Empty text="No previous medicines." />}
            </section>
          )}
          {tab === 'consultations' && (
            <section className="card">
              {h.consultations.length === 0 ? <Empty text="No consultations recorded." /> : h.consultations.map((c) => (
                <div key={c.id} className="note">
                  <div className="note-head"><strong>{c.doctor.fullName}</strong><span className="muted">{fmtDateTime(c.consultationDate)}</span></div>
                  {c.reason && <div><em>{c.reason}</em></div>}
                  <p>{c.notes}</p>
                  {c.followUpDate && <div className="muted">Follow-up: {fmtDate(c.followUpDate)}</div>}
                </div>
              ))}
            </section>
          )}
          {tab === 'doses' && (
            <section className="card table-wrap">
              <table><thead><tr><th>Scheduled</th><th>Medicine</th><th>Status</th><th>Given at</th><th>By</th><th>Remarks</th></tr></thead>
                <tbody>{h.administrations.map((a) => (
                  <tr key={a.id}><td>{fmtDateTime(a.scheduledAt)}</td><td>{a.medicine.name}</td><td><StatusBadge status={a.status} /></td>
                    <td>{a.administeredAt ? fmtDateTime(a.administeredAt) : '—'}</td><td>{a.caregiver?.fullName || '—'}</td><td>{a.skipReason || a.remarks}</td></tr>
                ))}</tbody></table>
            </section>
          )}
          {tab === 'emergencies' && (
            <section className="card">
              {h.emergencies.length === 0 ? <Empty text="No emergencies." /> : (
                <ul className="list">{h.emergencies.map((e) => (
                  <li key={e.id}><div><strong>{e.emergencyType}</strong> – {fmtDateTime(e.reportedAt)}<div className="muted">{e.description}</div>{e.resolutionNotes && <div className="muted">Resolution: {e.resolutionNotes}</div>}</div><StatusBadge status={e.status} /></li>
                ))}</ul>
              )}
            </section>
          )}
          <p className="muted small">{label('records shown in chronological order (newest first)')}</p>
        </>
      )}
      {adding && <ConsultationForm residentId={id} onCancel={() => setAdding(false)} onSaved={() => { setAdding(false); toast.success('Consultation saved'); history.reload(); }} />}
    </>
  );
}
