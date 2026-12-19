import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Pencil, Trash2, Eye } from 'lucide-react';
import api, { errorMessage } from '../services/api';
import useFetch from '../services/useFetch';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { PageHeader, Loading, ErrorBox, Empty, Avatar, ConfirmDialog } from '../components/UI';
import ResidentForm from '../components/ResidentForm';
import { ageFrom } from '../services/format';

export default function Residents() {
  const { user, hasRole } = useAuth();
  const { data, loading, error, reload } = useFetch('/residents');
  const navigate = useNavigate();
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [gender, setGender] = useState('');
  const [doctorFilter, setDoctorFilter] = useState('');
  const [editing, setEditing] = useState(null); // null = closed, {} = new, resident = edit
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const isAdmin = hasRole('ADMIN');

  const residents = data || [];
  const doctors = [...new Map(residents.filter((r) => r.doctor).map((r) => [r.doctor.id, r.doctor])).values()];
  const q = query.trim().toLowerCase();
  const filtered = residents.filter((r) =>
    (!q || [r.fullName, r.roomNumber, r.medicalConditions, r.allergies].some((v) => (v || '').toLowerCase().includes(q))) &&
    (!gender || r.gender === gender) &&
    (!doctorFilter || String(r.doctor?.id) === doctorFilter));

  async function remove() {
    setBusy(true);
    try {
      await api.delete(`/residents/${deleting.id}`);
      toast.success(`${deleting.fullName} removed. Medical history is kept.`);
      setDeleting(null);
      reload();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Residents" subtitle={user.role === 'CAREGIVER' ? 'Residents assigned to you' : user.role === 'DOCTOR' ? 'Residents under your care' : `${residents.length} active residents`}>
        {isAdmin && <button className="btn btn-primary" onClick={() => setEditing({})}><Plus size={18} /> Add resident</button>}
      </PageHeader>

      <div className="filters">
        <div className="search"><Search size={16} /><input placeholder="Search name, room, condition, allergy…" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
        <select value={gender} onChange={(e) => setGender(e.target.value)} aria-label="Gender filter">
          <option value="">All genders</option><option>Female</option><option>Male</option><option>Other</option>
        </select>
        <select value={doctorFilter} onChange={(e) => setDoctorFilter(e.target.value)} aria-label="Doctor filter">
          <option value="">All doctors</option>
          {doctors.map((d) => <option key={d.id} value={d.id}>{d.fullName}</option>)}
        </select>
      </div>

      {loading && <Loading />}
      <ErrorBox message={error} onRetry={reload} />
      {data && filtered.length === 0 && <Empty text="No residents found." />}

      {filtered.length > 0 && (
        <div className="card table-wrap">
          <table>
            <thead><tr><th>Resident</th><th>Room</th><th>Age</th><th>Allergies</th><th>Doctor</th><th>Caregiver</th><th /></tr></thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="clickable" onClick={() => navigate(`/residents/${r.id}`)}>
                  <td><div className="row"><Avatar name={r.fullName} src={r.photoUrl} size={34} /><div><strong>{r.fullName}</strong><div className="muted small">{r.gender}</div></div></div></td>
                  <td>{r.roomNumber}</td>
                  <td>{ageFrom(r.dateOfBirth)}</td>
                  <td className={r.allergies && !/none/i.test(r.allergies) ? 'text-danger' : ''}>{r.allergies || '—'}</td>
                  <td>{r.doctor?.fullName || '—'}</td>
                  <td>{r.caregiver?.fullName || '—'}</td>
                  <td className="actions" onClick={(e) => e.stopPropagation()}>
                    <button className="icon-btn" title="View profile" onClick={() => navigate(`/residents/${r.id}`)}><Eye size={18} /></button>
                    {isAdmin && <button className="icon-btn" title="Edit" onClick={() => setEditing(r)}><Pencil size={18} /></button>}
                    {isAdmin && <button className="icon-btn danger" title="Delete" onClick={() => setDeleting(r)}><Trash2 size={18} /></button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <ResidentForm resident={editing.id ? editing : null} onCancel={() => setEditing(null)}
          onSaved={(r) => { setEditing(null); toast.success(`${r.fullName} saved`); reload(); }} />
      )}
      {deleting && (
        <ConfirmDialog title="Remove resident?" danger busy={busy} confirmText="Yes, remove"
          message={`Remove ${deleting.fullName} (Room ${deleting.roomNumber}) from the active list? Their prescriptions will be discontinued and future doses cancelled. Medical and medication history is kept for records.`}
          onConfirm={remove} onCancel={() => setDeleting(null)} />
      )}
    </>
  );
}
