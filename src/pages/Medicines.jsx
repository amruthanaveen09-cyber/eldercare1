import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Trash2, Search, History, Ban } from 'lucide-react';
import api, { errorMessage } from '../services/api';
import useFetch from '../services/useFetch';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { PageHeader, Loading, ErrorBox, Empty, Modal, Field, Tabs, StatusBadge, ConfirmDialog } from '../components/UI';
import PrescriptionForm from '../components/PrescriptionForm';
import { fmtDate, fmtDateTime, label } from '../services/format';

function MedicineForm({ medicine, onSaved, onCancel }) {
  const [form, setForm] = useState({ name: medicine?.name || '', form: medicine?.form || 'Tablet', strength: medicine?.strength || '', description: medicine?.description || '' });
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  async function submit(e) {
    e.preventDefault();
    try {
      const { data } = medicine ? await api.put(`/medicines/${medicine.id}`, form) : await api.post('/medicines', form);
      onSaved(data);
    } catch (err) {
      setError(errorMessage(err));
    }
  }
  return (
    <Modal title={medicine ? 'Edit medicine' : 'Add medicine to catalogue'} onClose={onCancel}
      footer={<><button className="btn btn-light" onClick={onCancel}>Cancel</button><button className="btn btn-primary" form="med-form">Save</button></>}>
      <form id="med-form" className="form-grid" onSubmit={submit}>
        <Field label="Medicine name" required full><input value={form.name} onChange={set('name')} required maxLength={100} /></Field>
        <Field label="Form">
          <select value={form.form} onChange={set('form')}>{['Tablet', 'Capsule', 'Syrup', 'Injection', 'Inhaler', 'Drops', 'Ointment', 'Other'].map((f) => <option key={f}>{f}</option>)}</select>
        </Field>
        <Field label="Strength" hint="As printed on the pack"><input value={form.strength} onChange={set('strength')} maxLength={50} /></Field>
        <Field label="Description" full><input value={form.description} onChange={set('description')} maxLength={255} /></Field>
        {error && <div className="alert alert-error field-full">{error}</div>}
      </form>
    </Modal>
  );
}

function MedicineHistory({ medicine, onClose }) {
  const { data, loading, error } = useFetch(`/medicines/${medicine.id}/history`);
  return (
    <Modal title={`History – ${medicine.name}`} onClose={onClose} wide>
      {loading && <Loading />}
      <ErrorBox message={error} />
      {data && (
        <>
          <h3>Prescriptions</h3>
          {data.prescriptions.length === 0 ? <Empty text="Never prescribed." /> : (
            <ul className="list">{data.prescriptions.map((p) => (
              <li key={p.id}><div><strong>{p.resident.fullName}</strong> – {p.dosage}, {p.frequency}<div className="muted">{fmtDate(p.startDate)} – {p.endDate ? fmtDate(p.endDate) : 'ongoing'}</div></div><StatusBadge status={p.status} /></li>
            ))}</ul>
          )}
          <h3>Stock</h3>
          {data.stock.length === 0 ? <Empty text="No stock recorded." /> : (
            <ul className="list">{data.stock.map((s) => <li key={s.id}><div>Batch {s.batchNumber} · {s.quantity} units<div className="muted">Expires {fmtDate(s.expiryDate)}</div></div></li>)}</ul>
          )}
          <h3>Latest doses</h3>
          <div className="table-wrap"><table>
            <thead><tr><th>Scheduled</th><th>Resident</th><th>Status</th><th>By</th></tr></thead>
            <tbody>{data.administrations.map((a) => <tr key={a.id}><td>{fmtDateTime(a.scheduledAt)}</td><td>{a.resident.fullName}</td><td><StatusBadge status={a.status} /></td><td>{a.caregiver?.fullName || '—'}</td></tr>)}</tbody>
          </table></div>
        </>
      )}
    </Modal>
  );
}

export default function Medicines() {
  const { hasRole } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState('prescriptions');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ACTIVE');
  const medicines = useFetch('/medicines');
  const prescriptions = useFetch('/prescriptions');
  const [medEdit, setMedEdit] = useState(null);
  const [medDelete, setMedDelete] = useState(null);
  const [historyOf, setHistoryOf] = useState(null);
  const [rx, setRx] = useState(null);
  const [stopRx, setStopRx] = useState(null);
  const isAdmin = hasRole('ADMIN');
  const q = query.trim().toLowerCase();

  async function deleteMedicine() {
    try {
      await api.delete(`/medicines/${medDelete.id}`);
      toast.success('Medicine deleted');
      setMedDelete(null);
      medicines.reload();
    } catch (e) {
      toast.error(errorMessage(e));
      setMedDelete(null);
    }
  }

  async function discontinue() {
    try {
      await api.put(`/prescriptions/${stopRx.id}/discontinue`);
      toast.success('Prescription discontinued');
      setStopRx(null);
      prescriptions.reload();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  const rxList = (prescriptions.data || []).filter((p) =>
    (statusFilter === 'ALL' || p.status === statusFilter) &&
    (!q || [p.medicine.name, p.resident.fullName, p.resident.roomNumber].some((v) => v.toLowerCase().includes(q))));
  const medList = (medicines.data || []).filter((m) => !q || m.name.toLowerCase().includes(q));

  return (
    <>
      <PageHeader title="Medicine Management" subtitle="Medicine catalogue and medicines assigned to residents">
        {tab === 'catalogue' && isAdmin && <button className="btn btn-primary" onClick={() => setMedEdit({})}><Plus size={18} /> Add medicine</button>}
        {tab === 'prescriptions' && <button className="btn btn-primary" onClick={() => setRx({})}><Plus size={18} /> Assign medicine to resident</button>}
      </PageHeader>
      <Tabs value={tab} onChange={setTab} tabs={[
        { value: 'prescriptions', label: 'Resident medicines', count: (prescriptions.data || []).filter((p) => p.status === 'ACTIVE').length },
        { value: 'catalogue', label: 'Medicine catalogue', count: (medicines.data || []).length },
      ]} />
      <div className="filters">
        <div className="search"><Search size={16} /><input placeholder="Search medicine or resident…" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
        {tab === 'prescriptions' && (
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Status">
            <option value="ACTIVE">Active</option><option value="DISCONTINUED">Discontinued</option><option value="COMPLETED">Completed</option><option value="ALL">All</option>
          </select>
        )}
      </div>

      {tab === 'prescriptions' && (
        <div className="card table-wrap">
          {prescriptions.loading && <Loading />}
          <ErrorBox message={prescriptions.error} />
          <table>
            <thead><tr><th>Resident</th><th>Medicine</th><th>Dosage</th><th>Frequency</th><th>Times</th><th>Food</th><th>Start – end</th><th>Prescribed by</th><th>Status</th><th /></tr></thead>
            <tbody>
              {rxList.map((p) => (
                <tr key={p.id}>
                  <td><Link to={`/residents/${p.resident.id}`}>{p.resident.fullName}</Link><div className="muted small">Room {p.resident.roomNumber}</div></td>
                  <td><strong>{p.medicine.name}</strong>{p.prescriptionReference && <div className="muted small">{p.prescriptionReference}</div>}</td>
                  <td>{p.dosage}</td><td>{p.frequency}</td><td>{p.scheduleTimes.replace(/,/g, ', ')}</td><td>{label(p.foodInstruction)}</td>
                  <td>{fmtDate(p.startDate)} – {p.endDate ? fmtDate(p.endDate) : 'ongoing'}</td>
                  <td>{p.prescribedBy?.fullName || '—'}</td><td><StatusBadge status={p.status} /></td>
                  <td className="actions">{p.status === 'ACTIVE' && <>
                    <button className="icon-btn" title="Edit" onClick={() => setRx(p)}><Pencil size={16} /></button>
                    <button className="icon-btn danger" title="Discontinue" onClick={() => setStopRx(p)}><Ban size={16} /></button></>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {prescriptions.data && rxList.length === 0 && <Empty text="No prescriptions found." />}
        </div>
      )}

      {tab === 'catalogue' && (
        <div className="card table-wrap">
          {medicines.loading && <Loading />}
          <table>
            <thead><tr><th>ID</th><th>Name</th><th>Form</th><th>Strength</th><th>Description</th><th /></tr></thead>
            <tbody>
              {medList.map((m) => (
                <tr key={m.id}>
                  <td>{m.id}</td><td><strong>{m.name}</strong></td><td>{m.form}</td><td>{m.strength}</td><td>{m.description}</td>
                  <td className="actions">
                    <button className="icon-btn" title="History" onClick={() => setHistoryOf(m)}><History size={16} /></button>
                    {isAdmin && <button className="icon-btn" title="Edit" onClick={() => setMedEdit(m)}><Pencil size={16} /></button>}
                    {isAdmin && <button className="icon-btn danger" title="Delete" onClick={() => setMedDelete(m)}><Trash2 size={16} /></button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {medicines.data && medList.length === 0 && <Empty text="No medicines found." />}
        </div>
      )}

      {medEdit && <MedicineForm medicine={medEdit.id ? medEdit : null} onCancel={() => setMedEdit(null)} onSaved={() => { setMedEdit(null); toast.success('Medicine saved'); medicines.reload(); }} />}
      {medDelete && <ConfirmDialog title="Delete medicine?" danger confirmText="Delete" message={`Delete ${medDelete.name} from the catalogue? This is only possible if it was never prescribed or stocked.`} onConfirm={deleteMedicine} onCancel={() => setMedDelete(null)} />}
      {historyOf && <MedicineHistory medicine={historyOf} onClose={() => setHistoryOf(null)} />}
      {rx && <PrescriptionForm prescription={rx.id ? rx : null} onCancel={() => setRx(null)} onSaved={() => { setRx(null); toast.success('Prescription saved. Future doses updated.'); prescriptions.reload(); }} />}
      {stopRx && <ConfirmDialog title="Discontinue prescription?" danger confirmText="Discontinue" message={`Stop ${stopRx.medicine.name} for ${stopRx.resident.fullName}? Future doses are removed; history is kept.`} onConfirm={discontinue} onCancel={() => setStopRx(null)} />}
    </>
  );
}
