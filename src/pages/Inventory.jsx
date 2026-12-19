import { useState } from 'react';
import { Plus, Pencil, Trash2, Search, PackageX, CalendarX, CalendarClock } from 'lucide-react';
import api, { errorMessage } from '../services/api';
import useFetch from '../services/useFetch';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { PageHeader, Loading, ErrorBox, Empty, Modal, Field, StatCard, ConfirmDialog } from '../components/UI';
import { fmtDate, todayISO } from '../services/format';

function StockForm({ item, onSaved, onCancel }) {
  const medicines = useFetch('/medicines');
  const [form, setForm] = useState({
    medicineId: item?.medicine.id || '', batchNumber: item?.batchNumber || '', quantity: item?.quantity ?? 0,
    minStockLevel: item?.minStockLevel ?? 10, expiryDate: item?.expiryDate || '', supplier: item?.supplier || '',
  });
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  async function submit(e) {
    e.preventDefault();
    const body = { ...form, medicineId: Number(form.medicineId), quantity: Number(form.quantity), minStockLevel: Number(form.minStockLevel), supplier: form.supplier || null };
    try {
      const { data } = item ? await api.put(`/inventory/${item.id}`, body) : await api.post('/inventory', body);
      onSaved(data);
    } catch (err) {
      setError(errorMessage(err));
    }
  }
  return (
    <Modal title={item ? 'Edit stock batch' : 'Add stock batch'} onClose={onCancel}
      footer={<><button className="btn btn-light" onClick={onCancel}>Cancel</button><button className="btn btn-primary" form="stock-form">Save</button></>}>
      <form id="stock-form" className="form-grid" onSubmit={submit}>
        <Field label="Medicine" required full>
          <select value={form.medicineId} onChange={set('medicineId')} required>
            <option value="">Choose…</option>
            {(medicines.data || []).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </Field>
        <Field label="Batch number" required><input value={form.batchNumber} onChange={set('batchNumber')} required maxLength={50} /></Field>
        <Field label="Supplier"><input value={form.supplier} onChange={set('supplier')} maxLength={100} /></Field>
        <Field label="Available quantity" required><input type="number" min="0" value={form.quantity} onChange={set('quantity')} required /></Field>
        <Field label="Minimum stock level" required><input type="number" min="0" value={form.minStockLevel} onChange={set('minStockLevel')} required /></Field>
        <Field label="Expiry date" required><input type="date" value={form.expiryDate} onChange={set('expiryDate')} required /></Field>
        {error && <div className="alert alert-error field-full">{error}</div>}
      </form>
    </Modal>
  );
}

export default function Inventory() {
  const { hasRole } = useAuth();
  const toast = useToast();
  const { data, loading, error, reload } = useFetch('/inventory');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  const isAdmin = hasRole('ADMIN');
  const today = todayISO();
  const soon = todayISO(30);

  const items = data || [];
  const state = (i) => (i.expiryDate < today ? 'expired' : i.expiryDate <= soon ? 'soon' : i.quantity <= i.minStockLevel ? 'low' : 'ok');
  const isLow = (i) => i.quantity <= i.minStockLevel;
  const counts = { low: items.filter(isLow).length, expired: items.filter((i) => i.expiryDate < today).length, soon: items.filter((i) => i.expiryDate >= today && i.expiryDate <= soon).length };
  const q = query.trim().toLowerCase();
  const filtered = items.filter((i) =>
    (!q || [i.medicine.name, i.batchNumber, i.supplier].some((v) => (v || '').toLowerCase().includes(q))) &&
    (filter === 'ALL' || (filter === 'LOW' && isLow(i)) || (filter === 'EXPIRED' && i.expiryDate < today) || (filter === 'SOON' && state(i) === 'soon')));

  async function remove() {
    try {
      await api.delete(`/inventory/${removing.id}`);
      toast.success('Batch removed');
      setRemoving(null);
      reload();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  return (
    <>
      <PageHeader title="Medicine Inventory" subtitle="Stock is reduced by one unit each time a dose is confirmed (demo simplification)">
        {isAdmin && <button className="btn btn-primary" onClick={() => setEditing({})}><Plus size={18} /> Add stock</button>}
      </PageHeader>
      <div className="stats-grid three">
        <StatCard icon={PackageX} label="Low stock batches" value={counts.low} tone="amber" onClick={() => setFilter('LOW')} />
        <StatCard icon={CalendarX} label="Expired batches" value={counts.expired} tone="red" onClick={() => setFilter('EXPIRED')} />
        <StatCard icon={CalendarClock} label="Expiring in 30 days" value={counts.soon} tone="blue" onClick={() => setFilter('SOON')} />
      </div>
      <div className="filters">
        <div className="search"><Search size={16} /><input placeholder="Search medicine, batch, supplier…" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
        <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter">
          <option value="ALL">All batches</option><option value="LOW">Low stock</option><option value="EXPIRED">Expired</option><option value="SOON">Expiring soon</option>
        </select>
      </div>
      {loading && <Loading />}
      <ErrorBox message={error} onRetry={reload} />
      {data && filtered.length === 0 && <Empty text="No stock found." />}
      {filtered.length > 0 && (
        <div className="card table-wrap">
          <table>
            <thead><tr><th>Medicine</th><th>Batch</th><th>Quantity</th><th>Minimum</th><th>Expiry</th><th>Supplier</th><th>Alert</th><th /></tr></thead>
            <tbody>{filtered.map((i) => {
              const s = state(i);
              return (
                <tr key={i.id} className={s === 'expired' ? 'row-danger' : ''}>
                  <td><strong>{i.medicine.name}</strong></td><td>{i.batchNumber}</td>
                  <td className={isLow(i) ? 'text-danger strong' : ''}>{i.quantity}</td><td>{i.minStockLevel}</td>
                  <td>{fmtDate(i.expiryDate)}</td><td>{i.supplier || '—'}</td>
                  <td>
                    {s === 'expired' && <span className="badge badge-red">Expired</span>}
                    {s === 'soon' && <span className="badge badge-blue">Expiring soon</span>}
                    {isLow(i) && <span className="badge badge-amber">Low stock</span>}
                    {s === 'ok' && <span className="badge badge-green">OK</span>}
                  </td>
                  <td className="actions">{isAdmin && <>
                    <button className="icon-btn" title="Edit" onClick={() => setEditing(i)}><Pencil size={16} /></button>
                    <button className="icon-btn danger" title="Delete" onClick={() => setRemoving(i)}><Trash2 size={16} /></button></>}
                  </td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      )}
      {editing && <StockForm item={editing.id ? editing : null} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); toast.success('Stock saved'); reload(); }} />}
      {removing && <ConfirmDialog title="Remove batch?" danger confirmText="Remove" message={`Remove batch ${removing.batchNumber} of ${removing.medicine.name}?`} onConfirm={remove} onCancel={() => setRemoving(null)} />}
    </>
  );
}
