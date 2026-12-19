import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Siren, Phone, Pencil, Plus, Trash2, FileHeart, Ban, ArrowLeft } from 'lucide-react';
import api, { errorMessage } from '../services/api';
import useFetch from '../services/useFetch';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { Loading, ErrorBox, Empty, Avatar, StatusBadge, Tabs, ConfirmDialog } from '../components/UI';
import ResidentForm from '../components/ResidentForm';
import PrescriptionForm from '../components/PrescriptionForm';
import ContactForm from '../components/ContactForm';
import ReportEmergencyModal from '../components/ReportEmergencyModal';
import { ageFrom, fmtDate, fmtTime, fmtDateTime, label, todayISO } from '../services/format';

export default function ResidentProfile() {
  const { id } = useParams();
  const { hasRole } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const resident = useFetch(`/residents/${id}`);
  const prescriptions = useFetch(`/prescriptions`, { residentId: id });
  const contacts = useFetch(`/residents/${id}/contacts`);
  const today = useFetch('/schedules', { date: todayISO() });
  const records = useFetch('/administrations', { from: todayISO(-30), to: todayISO(), residentId: id });
  const [tab, setTab] = useState('overview');
  const [editing, setEditing] = useState(false);
  const [rx, setRx] = useState(null);
  const [stopRx, setStopRx] = useState(null);
  const [contact, setContact] = useState(null);
  const [emergency, setEmergency] = useState(false);

  const isAdmin = hasRole('ADMIN');
  const canPrescribe = hasRole('ADMIN', 'DOCTOR');
  const canReport = hasRole('CAREGIVER', 'ADMIN', 'DOCTOR');

  if (resident.loading && !resident.data) return <Loading />;
  if (resident.error) return <ErrorBox message={resident.error} />;
  const r = resident.data;
  const active = (prescriptions.data || []).filter((p) => p.status === 'ACTIVE');
  const todayDoses = (today.data || []).filter((d) => String(d.residentId) === String(id));

  async function discontinue() {
    try {
      await api.put(`/prescriptions/${stopRx.id}/discontinue`);
      toast.success(`${stopRx.medicine.name} discontinued`);
      setStopRx(null);
      prescriptions.reload();
      today.reload();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  async function deleteContact(c) {
    if (!window.confirm(`Delete contact ${c.name}?`)) return;
    try {
      await api.delete(`/emergency-contacts/${c.id}`);
      contacts.reload();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  return (
    <>
      <button className="btn btn-link" onClick={() => navigate(-1)}><ArrowLeft size={16} /> Back</button>
      <section className="card profile-head">
        <Avatar name={r.fullName} src={r.photoUrl} size={84} />
        <div className="profile-main">
          <h1>{r.fullName} {!r.active && <StatusBadge status="INACTIVE" />}</h1>
          <div className="muted">Room {r.roomNumber} · {r.gender} · {ageFrom(r.dateOfBirth)} years · Resident ID {r.id}</div>
          <div className="chips">
            <span className={`chip ${r.allergies && !/none/i.test(r.allergies) ? 'chip-danger' : ''}`}>Allergies: {r.allergies || 'none recorded'}</span>
            {r.bloodGroup && <span className="chip">Blood group {r.bloodGroup}</span>}
            <span className="chip">{active.length} current medicines</span>
          </div>
        </div>
        <div className="profile-actions">
          {canReport && r.active && <button className="btn btn-emergency btn-lg" onClick={() => setEmergency(true)}><Siren size={20} /> REPORT EMERGENCY</button>}
          {r.doctor && <a className="btn btn-success" href={`tel:${r.doctor.phone}`}><Phone size={16} /> Call doctor</a>}
          {r.emergencyContactNumber && <a className="btn btn-light" href={`tel:${r.emergencyContactNumber}`}><Phone size={16} /> Call family</a>}
          {hasRole('ADMIN', 'DOCTOR', 'CAREGIVER') && <Link className="btn btn-light" to={`/history/${r.id}`}><FileHeart size={16} /> Medical history</Link>}
          {isAdmin && <button className="btn btn-light" onClick={() => setEditing(true)}><Pencil size={16} /> Edit</button>}
        </div>
      </section>

      <Tabs value={tab} onChange={setTab} tabs={[
        { value: 'overview', label: 'Personal & doctor' },
        { value: 'medicines', label: 'Current medicines', count: active.length },
        { value: 'schedule', label: "Today's schedule", count: todayDoses.length },
        { value: 'records', label: 'Medication records' },
        { value: 'contacts', label: 'Emergency contacts', count: (contacts.data || []).length },
      ]} />

      {tab === 'overview' && (
        <div className="grid-2">
          <section className="card">
            <h3>Personal details</h3>
            <dl className="details">
              <dt>Full name</dt><dd>{r.fullName}</dd>
              <dt>Date of birth</dt><dd>{fmtDate(r.dateOfBirth)} ({ageFrom(r.dateOfBirth)} years)</dd>
              <dt>Gender</dt><dd>{r.gender}</dd>
              <dt>Room</dt><dd>{r.roomNumber}</dd>
              <dt>Contact number</dt><dd>{r.contactNumber || '—'}</dd>
              <dt>Admission date</dt><dd>{fmtDate(r.admissionDate)}</dd>
              <dt>Emergency contact</dt><dd>{r.emergencyContactName || '—'} {r.emergencyContactNumber && `· ${r.emergencyContactNumber}`}</dd>
              <dt>Caregiver</dt><dd>{r.caregiver ? `${r.caregiver.fullName} (${label(r.caregiver.shift)} shift)` : 'Not assigned'}</dd>
            </dl>
          </section>
          <section className="card">
            <h3>Medical information</h3>
            <dl className="details">
              <dt>Blood group</dt><dd>{r.bloodGroup || 'Not documented'}</dd>
              <dt>Known allergies</dt><dd className={r.allergies && !/none/i.test(r.allergies) ? 'text-danger' : ''}>{r.allergies || '—'}</dd>
              <dt>Medical conditions</dt><dd>{r.medicalConditions || '—'}</dd>
              <dt>Medical notes</dt><dd>{r.medicalNotes || '—'}</dd>
            </dl>
            <h3>Doctor</h3>
            {r.doctor ? (
              <div className="doctor-mini">
                <div><strong>{r.doctor.fullName}</strong> <StatusBadge status={r.doctor.availability} />
                  <div className="muted">{r.doctor.qualification} · {r.doctor.specialization}</div>
                  <div className="muted">{r.doctor.workingHours}</div></div>
                <a className="btn btn-success" href={`tel:${r.doctor.phone}`}><Phone size={16} /> {r.doctor.phone}</a>
              </div>
            ) : <Empty text="No doctor assigned." />}
          </section>
        </div>
      )}

      {tab === 'medicines' && (
        <section className="card">
          <div className="card-head"><h3>Prescribed medicines</h3>
            {canPrescribe && r.active && <button className="btn btn-primary btn-sm" onClick={() => setRx({})}><Plus size={16} /> Assign medicine</button>}</div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Medicine</th><th>Dosage</th><th>Frequency</th><th>Times</th><th>Food</th><th>Dates</th><th>Doctor</th><th>Status</th><th /></tr></thead>
              <tbody>
                {(prescriptions.data || []).map((p) => (
                  <tr key={p.id}>
                    <td><strong>{p.medicine.name}</strong>{p.specialInstructions && <div className="muted small">{p.specialInstructions}</div>}</td>
                    <td>{p.dosage}</td><td>{p.frequency}</td><td>{p.scheduleTimes.replace(/,/g, ', ')}</td>
                    <td>{label(p.foodInstruction)}</td><td>{fmtDate(p.startDate)} – {p.endDate ? fmtDate(p.endDate) : 'ongoing'}</td>
                    <td>{p.prescribedBy?.fullName || '—'}</td><td><StatusBadge status={p.status} /></td>
                    <td className="actions">{canPrescribe && p.status === 'ACTIVE' && <>
                      <button className="icon-btn" title="Edit" onClick={() => setRx(p)}><Pencil size={16} /></button>
                      <button className="icon-btn danger" title="Discontinue" onClick={() => setStopRx(p)}><Ban size={16} /></button></>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {prescriptions.data?.length === 0 && <Empty text="No medicines prescribed." />}
          </div>
        </section>
      )}

      {tab === 'schedule' && (
        <section className="card">
          <div className="card-head"><h3>Today's medication schedule</h3>{hasRole('CAREGIVER', 'ADMIN') && <Link to="/checklist">Open checklist</Link>}</div>
          {todayDoses.length === 0 ? <Empty text="No doses today." /> : (
            <ul className="list">
              {todayDoses.map((d) => (
                <li key={d.scheduleId}>
                  <div><strong>{fmtTime(d.scheduledAt)}</strong> · {d.medicineName} – {d.dosage}<div className="muted">{label(d.foodInstruction)}{d.recordedBy && ` · by ${d.recordedBy}`}</div></div>
                  <StatusBadge status={d.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {tab === 'records' && (
        <section className="card">
          <div className="card-head"><h3>Medication records – last 30 days</h3><Link to="/tracking">All records</Link></div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Scheduled</th><th>Medicine</th><th>Status</th><th>Given at</th><th>By</th><th>Remarks / reason</th></tr></thead>
              <tbody>
                {(records.data || []).map((a) => (
                  <tr key={a.id}>
                    <td>{fmtDateTime(a.scheduledAt)}</td><td>{a.medicine.name}</td><td><StatusBadge status={a.status} /></td>
                    <td>{a.administeredAt ? fmtTime(a.administeredAt) : '—'}</td><td>{a.caregiver?.fullName || '—'}</td>
                    <td>{a.skipReason || a.remarks || ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {records.data?.length === 0 && <Empty text="No records yet." />}
          </div>
        </section>
      )}

      {tab === 'contacts' && (
        <section className="card">
          <div className="card-head"><h3>Emergency contacts</h3>{isAdmin && <button className="btn btn-primary btn-sm" onClick={() => setContact({})}><Plus size={16} /> Add contact</button>}</div>
          {(contacts.data || []).length === 0 ? <Empty text="No emergency contacts recorded." /> : (
            <ul className="list">
              {contacts.data.map((c) => (
                <li key={c.id}>
                  <div><strong>{c.name}</strong> {c.primaryContact && <span className="badge badge-blue">Primary</span>}
                    <div className="muted">{c.relationship} · {c.phone}{c.alternatePhone && ` / ${c.alternatePhone}`}</div></div>
                  <div className="actions">
                    <a className="btn btn-success btn-sm" href={`tel:${c.phone}`}><Phone size={14} /> Call</a>
                    {isAdmin && <button className="icon-btn" onClick={() => setContact(c)}><Pencil size={16} /></button>}
                    {isAdmin && <button className="icon-btn danger" onClick={() => deleteContact(c)}><Trash2 size={16} /></button>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {editing && <ResidentForm resident={r} onCancel={() => setEditing(false)} onSaved={() => { setEditing(false); toast.success('Saved'); resident.reload(); }} />}
      {rx && <PrescriptionForm prescription={rx.id ? rx : null} residentId={r.id} onCancel={() => setRx(null)}
        onSaved={() => { setRx(null); toast.success('Prescription saved. Future doses updated.'); prescriptions.reload(); today.reload(); }} />}
      {stopRx && <ConfirmDialog title="Discontinue medicine?" danger confirmText="Discontinue"
        message={`Stop ${stopRx.medicine.name} for ${r.fullName}? Future doses will be removed. Past records stay in the history.`}
        onConfirm={discontinue} onCancel={() => setStopRx(null)} />}
      {contact && <ContactForm residentId={r.id} contact={contact.id ? contact : null} onCancel={() => setContact(null)}
        onSaved={() => { setContact(null); contacts.reload(); }} />}
      {emergency && <ReportEmergencyModal resident={r} onCancel={() => setEmergency(false)}
        onDone={() => { setEmergency(false); toast.success('Emergency reported. Doctor and administrators notified.'); navigate('/emergency'); }} />}
    </>
  );
}
