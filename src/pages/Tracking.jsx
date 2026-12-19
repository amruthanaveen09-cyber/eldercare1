import { useState } from 'react';
import { Download } from 'lucide-react';
import useFetch from '../services/useFetch';
import { PageHeader, Loading, ErrorBox, Empty, StatusBadge } from '../components/UI';
import { exportCSV } from '../services/exporters';
import { fmtDateTime, fmtTime, todayISO } from '../services/format';

/** Medication tracking: every recorded dose (given, skipped, missed) – the administration history. */
export default function Tracking() {
  const [from, setFrom] = useState(todayISO(-6));
  const [to, setTo] = useState(todayISO());
  const [residentId, setResidentId] = useState('');
  const [status, setStatus] = useState('');
  const residents = useFetch('/residents');
  const params = { from, to };
  if (residentId) params.residentId = residentId;
  const { data, loading, error, reload } = useFetch('/administrations', params);
  const rows = (data || []).filter((a) => !status || a.status === status);

  const columns = [
    { label: 'Scheduled', value: (a) => fmtDateTime(a.scheduledAt) },
    { label: 'Resident ID', value: (a) => a.resident.id },
    { label: 'Resident', value: (a) => a.resident.fullName },
    { label: 'Medicine ID', value: (a) => a.medicine.id },
    { label: 'Medicine', value: (a) => a.medicine.name },
    { label: 'Dosage', key: 'dosageGiven' },
    { label: 'Status', key: 'status' },
    { label: 'Administered at', value: (a) => (a.administeredAt ? fmtDateTime(a.administeredAt) : '') },
    { label: 'Caregiver ID', value: (a) => a.caregiver?.id || '' },
    { label: 'Caregiver', value: (a) => a.caregiver?.fullName || '' },
    { label: 'Remarks', key: 'remarks' },
    { label: 'Skipped reason', key: 'skipReason' },
  ];

  return (
    <>
      <PageHeader title="Medication Tracking" subtitle="Complete administration history – records cannot be edited or duplicated">
        <button className="btn btn-light" disabled={!rows.length} onClick={() => exportCSV(`medication-records-${from}-to-${to}`, columns, rows)}><Download size={16} /> CSV</button>
      </PageHeader>
      <div className="filters">
        <label className="inline-field">From <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="inline-field">To <input type="date" value={to} min={from} max={todayISO()} onChange={(e) => setTo(e.target.value)} /></label>
        <select value={residentId} onChange={(e) => setResidentId(e.target.value)} aria-label="Resident">
          <option value="">All residents</option>
          {(residents.data || []).map((r) => <option key={r.id} value={r.id}>{r.fullName}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="">All statuses</option><option value="GIVEN">Given</option><option value="SKIPPED">Skipped</option><option value="MISSED">Missed</option>
        </select>
      </div>
      {loading && <Loading />}
      <ErrorBox message={error} onRetry={reload} />
      {data && rows.length === 0 && <Empty text="No records in this period." />}
      {rows.length > 0 && (
        <div className="card table-wrap">
          <table>
            <thead><tr><th>Scheduled</th><th>Resident</th><th>Medicine</th><th>Dosage</th><th>Status</th><th>Given at</th><th>Caregiver</th><th>Remarks / reason</th></tr></thead>
            <tbody>{rows.map((a) => (
              <tr key={a.id}>
                <td>{fmtDateTime(a.scheduledAt)}</td><td>{a.resident.fullName}<div className="muted small">Room {a.resident.roomNumber}</div></td>
                <td>{a.medicine.name}</td><td>{a.dosageGiven}</td><td><StatusBadge status={a.status} /></td>
                <td>{a.administeredAt ? fmtTime(a.administeredAt) : '—'}</td><td>{a.caregiver?.fullName || '—'}</td>
                <td>{a.skipReason ? <span className="text-danger">{a.skipReason}</span> : a.remarks}</td>
              </tr>))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
