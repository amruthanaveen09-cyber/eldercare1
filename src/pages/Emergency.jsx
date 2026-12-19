import { useState } from 'react';
import { Siren, Phone, PhoneCall, AlertTriangle, Pill, Users } from 'lucide-react';
import api, { errorMessage } from '../services/api';
import useFetch from '../services/useFetch';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { PageHeader, Loading, ErrorBox, Empty, StatusBadge, Modal, Field } from '../components/UI';
import ReportEmergencyModal, { EmergencyDisclaimer } from '../components/ReportEmergencyModal';
import { fmtDateTime, label } from '../services/format';

const NEXT = ['ACKNOWLEDGED', 'UNDER_REVIEW', 'RESOLVED'];

function StatusDialog({ report, onDone, onCancel }) {
  const [status, setStatus] = useState(report.status === 'REPORTED' ? 'ACKNOWLEDGED' : report.status === 'ACKNOWLEDGED' ? 'UNDER_REVIEW' : 'RESOLVED');
  const [notes, setNotes] = useState(report.resolutionNotes || '');
  const [error, setError] = useState('');
  async function submit() {
    try {
      await api.put(`/emergencies/${report.id}/status`, { status, notes: notes || null });
      onDone();
    } catch (e) {
      setError(errorMessage(e));
    }
  }
  return (
    <Modal title={`Update emergency – ${report.resident.fullName}`} onClose={onCancel}
      footer={<><button className="btn btn-light" onClick={onCancel}>Cancel</button><button className="btn btn-primary" onClick={submit}>Save status</button></>}>
      <p><strong>{report.emergencyType}</strong> – {report.description}</p>
      <Field label="New status"><select value={status} onChange={(e) => setStatus(e.target.value)}>{NEXT.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></Field>
      <Field label={status === 'RESOLVED' ? 'Resolution notes (required)' : 'Notes'}><textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      {error && <div className="alert alert-error">{error}</div>}
    </Modal>
  );
}

/** Emergency support: everything a caregiver needs in one screen. */
export default function Emergency() {
  const { hasRole } = useAuth();
  const toast = useToast();
  const residents = useFetch('/residents');
  const reports = useFetch('/emergencies');
  const [residentId, setResidentId] = useState('');
  const info = useFetch(residentId ? `/emergency-info/${residentId}` : null);
  const [reporting, setReporting] = useState(false);
  const [updating, setUpdating] = useState(null);
  const canReport = hasRole('CAREGIVER', 'ADMIN', 'DOCTOR');
  const canHandle = hasRole('ADMIN', 'DOCTOR');
  const i = residentId ? info.data : null;
  const doctor = i?.doctor;

  return (
    <>
      <PageHeader title="Emergency Support" subtitle="Doctor, family and medical details – fast">
        {canReport && <button className="btn btn-emergency btn-lg" onClick={() => setReporting(true)}><Siren size={20} /> REPORT EMERGENCY</button>}
      </PageHeader>
      <EmergencyDisclaimer />

      <section className="card">
        <div className="card-head"><h3>Choose a resident</h3></div>
        <select className="big-select" value={residentId} onChange={(e) => setResidentId(e.target.value)} aria-label="Resident">
          <option value="">Select resident…</option>
          {(residents.data || []).map((r) => <option key={r.id} value={r.id}>{r.fullName} – Room {r.roomNumber}</option>)}
        </select>
      </section>

      {residentId && info.loading && <Loading />}
      <ErrorBox message={residentId ? info.error : ''} />
      {i && (
        <div className="emergency-grid">
          <section className="card emergency-card">
            <h3><AlertTriangle size={18} /> {i.resident.fullName} · Room {i.resident.roomNumber}</h3>
            <dl className="details">
              <dt>Known allergies</dt><dd className="text-danger strong">{i.resident.allergies || 'None recorded'}</dd>
              <dt>Medical conditions</dt><dd>{i.resident.medicalConditions || '—'}</dd>
              <dt>Blood group</dt><dd>{i.resident.bloodGroup || 'Not documented'}</dd>
              <dt>Emergency contact</dt><dd>{i.resident.emergencyContactName || '—'} {i.resident.emergencyContactNumber}</dd>
              {i.homeAddress && <><dt>Home address</dt><dd>{i.homeAddress}</dd></>}
            </dl>
            {canReport && <button className="btn btn-emergency btn-block" onClick={() => setReporting(true)}><Siren size={18} /> Report emergency for {i.resident.fullName}</button>}
          </section>

          <section className="card">
            <h3><Phone size={18} /> On-board doctor</h3>
            {doctor ? (
              <>
                <p><strong>{doctor.fullName}</strong> <StatusBadge status={doctor.availability} /><br /><span className="muted">{doctor.specialization} · {doctor.workingHours}</span></p>
                <a className="btn btn-success btn-lg btn-block" href={`tel:${doctor.phone}`}><Phone size={20} /> CALL DOCTOR – {doctor.phone}</a>
                {doctor.emergencyPhone && <a className="btn btn-danger btn-block" href={`tel:${doctor.emergencyPhone}`}><PhoneCall size={18} /> Doctor's emergency line – {doctor.emergencyPhone}</a>}
              </>
            ) : <Empty text="No doctor assigned to this resident." />}
            {i.onDutyDoctors.filter((d) => d.id !== doctor?.id).map((d) => (
              <div key={d.id} className="doctor-mini">
                <div><strong>{d.fullName}</strong> <StatusBadge status={d.availability} /></div>
                <a className="btn btn-light btn-sm" href={`tel:${d.phone}`}><Phone size={14} /> {d.phone}</a>
              </div>
            ))}
          </section>

          <section className="card">
            <h3><Users size={18} /> Emergency contacts</h3>
            {i.contacts.length === 0 ? <Empty text="No contacts recorded." /> : i.contacts.map((c) => (
              <div key={c.id} className="doctor-mini">
                <div><strong>{c.name}</strong>{c.primaryContact && ' (primary)'}<div className="muted">{c.relationship}</div></div>
                <a className="btn btn-primary btn-sm" href={`tel:${c.phone}`}><Phone size={14} /> EMERGENCY CONTACT {c.phone}</a>
              </div>
            ))}
          </section>

          <section className="card">
            <h3><Pill size={18} /> Current medication list</h3>
            {i.currentMedicines.length === 0 ? <Empty text="No current medicines." /> : (
              <ul className="list compact">{i.currentMedicines.map((p) => (
                <li key={p.id}><div><strong>{p.medicine.name}</strong> – {p.dosage}<div className="muted">{p.frequency} at {p.scheduleTimes.replace(/,/g, ', ')}</div></div></li>
              ))}</ul>
            )}
          </section>
        </div>
      )}

      <section className="card">
        <div className="card-head"><h3>Emergency history log</h3></div>
        {reports.loading && <Loading />}
        <ErrorBox message={reports.error} />
        {reports.data?.length === 0 && <Empty text="No emergencies reported." />}
        {reports.data?.length > 0 && (
          <div className="table-wrap"><table>
            <thead><tr><th>Reported</th><th>Resident</th><th>Type</th><th>Description</th><th>Reported by</th><th>Status</th><th>Handled by / notes</th><th /></tr></thead>
            <tbody>{reports.data.map((e) => (
              <tr key={e.id} className={e.status !== 'RESOLVED' ? 'row-danger' : ''}>
                <td>{fmtDateTime(e.reportedAt)}</td><td>{e.resident.fullName}<div className="muted small">Room {e.resident.roomNumber}</div></td>
                <td>{e.emergencyType}</td><td>{e.description}</td><td>{e.reportedBy.fullName}</td><td><StatusBadge status={e.status} /></td>
                <td>{e.handledBy ? `${e.handledBy.fullName}, ${fmtDateTime(e.updatedAt)}` : '—'}{e.resolutionNotes && <div className="muted small">{e.resolutionNotes}</div>}</td>
                <td>{canHandle && e.status !== 'RESOLVED' && <button className="btn btn-sm btn-primary" onClick={() => setUpdating(e)}>Update</button>}</td>
              </tr>))}
            </tbody>
          </table></div>
        )}
      </section>

      {reporting && <ReportEmergencyModal resident={i?.resident} onCancel={() => setReporting(false)}
        onDone={() => { setReporting(false); toast.success('Emergency reported. Doctor and administrators have been notified.'); reports.reload(); }} />}
      {updating && <StatusDialog report={updating} onCancel={() => setUpdating(null)} onDone={() => { setUpdating(null); toast.success('Emergency updated'); reports.reload(); }} />}
    </>
  );
}
