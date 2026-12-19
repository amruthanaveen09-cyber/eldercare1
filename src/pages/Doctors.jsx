import { useState } from 'react';
import { Plus, Pencil, Phone, PhoneCall, Mail, Clock, UserX } from 'lucide-react';
import api, { errorMessage } from '../services/api';
import useFetch from '../services/useFetch';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { PageHeader, Loading, ErrorBox, Empty, Modal, Field, StatusBadge, ConfirmDialog } from '../components/UI';
import { EmergencyDisclaimer } from '../components/ReportEmergencyModal';
import { label } from '../services/format';

const AVAILABILITY = ['AVAILABLE', 'ON_CALL', 'UNAVAILABLE', 'ON_LEAVE'];

function DoctorForm({ doctor, self, onSaved, onCancel }) {
  const [form, setForm] = useState({
    fullName: doctor?.fullName || '', qualification: doctor?.qualification || '', specialization: doctor?.specialization || '',
    phone: doctor?.phone || '', email: doctor?.email || '', emergencyPhone: doctor?.emergencyPhone || '',
    availability: doctor?.availability || 'AVAILABLE', workingHours: doctor?.workingHours || '', username: '', password: '',
  });
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  async function submit(e) {
    e.preventDefault();
    const body = { ...form, email: form.email || null, emergencyPhone: form.emergencyPhone || null };
    if (doctor || !form.username) { body.username = null; body.password = null; }
    try {
      let res;
      if (self) res = await api.put('/doctors/me', { phone: body.phone, email: body.email, emergencyPhone: body.emergencyPhone, workingHours: body.workingHours, availability: body.availability });
      else res = doctor ? await api.put(`/doctors/${doctor.id}`, body) : await api.post('/doctors', body);
      onSaved(res.data);
    } catch (err) {
      setError(errorMessage(err));
    }
  }
  return (
    <Modal title={self ? 'Update my contact & availability' : doctor ? `Edit ${doctor.fullName}` : 'Add doctor'} onClose={onCancel} wide
      footer={<><button className="btn btn-light" onClick={onCancel}>Cancel</button><button className="btn btn-primary" form="doctor-form">Save</button></>}>
      <form id="doctor-form" className="form-grid" onSubmit={submit}>
        <Field label="Full name" required><input value={form.fullName} onChange={set('fullName')} required disabled={self} maxLength={100} /></Field>
        <Field label="Qualification"><input value={form.qualification} onChange={set('qualification')} disabled={self} maxLength={100} /></Field>
        <Field label="Specialization"><input value={form.specialization} onChange={set('specialization')} disabled={self} maxLength={100} /></Field>
        <Field label="Phone number" required><input value={form.phone} onChange={set('phone')} required maxLength={20} /></Field>
        <Field label="Emergency contact number"><input value={form.emergencyPhone} onChange={set('emergencyPhone')} maxLength={20} /></Field>
        <Field label="Email"><input type="email" value={form.email} onChange={set('email')} maxLength={100} /></Field>
        <Field label="Availability" required>
          <select value={form.availability} onChange={set('availability')}>{AVAILABILITY.map((a) => <option key={a} value={a}>{label(a)}</option>)}</select>
        </Field>
        <Field label="Working hours"><input value={form.workingHours} onChange={set('workingHours')} maxLength={100} placeholder="Mon-Sat 09:00-17:00" /></Field>
        {!doctor && !self && <>
          <Field label="Login username" hint="Optional – lets the doctor log in"><input value={form.username} onChange={set('username')} maxLength={50} /></Field>
          <Field label="Login password" hint="At least 6 characters"><input type="password" value={form.password} onChange={set('password')} minLength={form.username ? 6 : undefined} required={!!form.username} /></Field>
        </>}
        {error && <div className="alert alert-error field-full">{error}</div>}
      </form>
    </Modal>
  );
}

/** On-board doctor module: quick access to doctors' phone numbers and availability. */
export default function Doctors() {
  const { user, hasRole } = useAuth();
  const toast = useToast();
  const { data, loading, error, reload } = useFetch('/doctors');
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  const isAdmin = hasRole('ADMIN');

  async function setAvailability(doc, value) {
    try {
      await api.put(`/doctors/${doc.id}/availability`, { availability: value });
      toast.success(`${doc.fullName}: ${label(value)}`);
      reload();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  async function deactivate() {
    try {
      await api.delete(`/doctors/${removing.id}`);
      toast.success('Doctor deactivated');
      setRemoving(null);
      reload();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  const doctors = (data || []).filter((d) => d.active || isAdmin);

  return (
    <>
      <PageHeader title="On-Board Doctors" subtitle="Registered doctors of the home – tap a number to call">
        {isAdmin && <button className="btn btn-primary" onClick={() => setEditing({})}><Plus size={18} /> Add doctor</button>}
      </PageHeader>
      <EmergencyDisclaimer />
      {loading && <Loading />}
      <ErrorBox message={error} onRetry={reload} />
      {data && doctors.length === 0 && <Empty text="No doctors registered." />}
      <div className="cards-grid">
        {doctors.map((doc) => {
          const mine = doc.user?.id === user.id;
          return (
            <section key={doc.id} className={`card doctor-card ${!doc.active ? 'inactive' : ''}`}>
              <div className="card-head">
                <div><h3>{doc.fullName}</h3><div className="muted">{doc.qualification} · {doc.specialization}</div></div>
                <StatusBadge status={doc.active ? doc.availability : 'INACTIVE'} />
              </div>
              <ul className="info-list">
                <li><Phone size={16} /> {doc.phone}</li>
                {doc.emergencyPhone && <li><PhoneCall size={16} /> Emergency: {doc.emergencyPhone}</li>}
                {doc.email && <li><Mail size={16} /> {doc.email}</li>}
                {doc.workingHours && <li><Clock size={16} /> {doc.workingHours}</li>}
              </ul>
              <div className="card-actions">
                <a className="btn btn-success btn-lg" href={`tel:${doc.phone}`}><Phone size={18} /> CALL DOCTOR</a>
                {doc.emergencyPhone && <a className="btn btn-danger" href={`tel:${doc.emergencyPhone}`}><PhoneCall size={16} /> Emergency line</a>}
              </div>
              {(isAdmin || mine) && doc.active && (
                <div className="card-actions">
                  <select value={doc.availability} onChange={(e) => setAvailability(doc, e.target.value)} aria-label="Availability">
                    {AVAILABILITY.map((a) => <option key={a} value={a}>{label(a)}</option>)}
                  </select>
                  {mine && <button className="btn btn-light" onClick={() => setEditing({ ...doc, self: true })}><Pencil size={16} /> My details</button>}
                  {isAdmin && <button className="btn btn-light" onClick={() => setEditing(doc)}><Pencil size={16} /> Edit</button>}
                  {isAdmin && <button className="btn btn-light" onClick={() => setRemoving(doc)}><UserX size={16} /> Deactivate</button>}
                </div>
              )}
            </section>
          );
        })}
      </div>
      {editing && <DoctorForm doctor={editing.id ? editing : null} self={!!editing.self} onCancel={() => setEditing(null)}
        onSaved={() => { setEditing(null); toast.success('Doctor saved'); reload(); }} />}
      {removing && <ConfirmDialog title="Deactivate doctor?" danger confirmText="Deactivate"
        message={`${removing.fullName} will be marked unavailable and their login disabled. Consultation records are kept.`}
        onConfirm={deactivate} onCancel={() => setRemoving(null)} />}
    </>
  );
}
