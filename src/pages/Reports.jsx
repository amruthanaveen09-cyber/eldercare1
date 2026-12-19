import { useMemo, useState } from 'react';
import { Download, FileText, Printer, Search } from 'lucide-react';
import useFetch from '../services/useFetch';
import { useAuth } from '../context/AuthContext';
import { PageHeader, Loading, ErrorBox, Empty, StatCard, StatusBadge } from '../components/UI';
import { CompletionChart, StatusDoughnut } from '../components/Charts';
import { exportCSV, exportPDF } from '../services/exporters';
import { fmtDate, fmtDateTime, fmtTime, label, todayISO } from '../services/format';
import { CheckCircle2, Clock, XCircle, Percent } from 'lucide-react';

const TYPES = [
  ['daily', 'Daily medication report'],
  ['weekly', 'Weekly medication report'],
  ['monthly', 'Monthly medication report'],
  ['resident', 'Resident-wise medication report'],
  ['caregiver', 'Caregiver-wise medication report'],
  ['missed', 'Missed medication report'],
  ['pending', 'Pending medication report'],
  ['emergency', 'Emergency incident report'],
  ['inventory', 'Medicine inventory report'],
];
const RANGE = { daily: [0, 0], weekly: [-6, 0], monthly: [-29, 0] };

const DOSE_COLUMNS = [
  { label: 'Date', value: (d) => fmtDate(d.scheduledAt) },
  { label: 'Time', value: (d) => fmtTime(d.scheduledAt) },
  { label: 'Resident', key: 'residentName' },
  { label: 'Room', key: 'roomNumber' },
  { label: 'Medicine', key: 'medicineName' },
  { label: 'Dosage', key: 'dosage' },
  { label: 'Status', value: (d) => label(d.status) },
  { label: 'Recorded by', value: (d) => d.recordedBy || '' },
  { label: 'Given at', value: (d) => (d.administeredAt ? fmtTime(d.administeredAt) : '') },
  { label: 'Remarks / reason', value: (d) => d.skipReason || d.remarks || '' },
];
const EMERGENCY_COLUMNS = [
  { label: 'Reported', value: (e) => fmtDateTime(e.reportedAt) },
  { label: 'Resident', value: (e) => e.resident.fullName },
  { label: 'Room', value: (e) => e.resident.roomNumber },
  { label: 'Type', key: 'emergencyType' },
  { label: 'Description', key: 'description' },
  { label: 'Reported by', value: (e) => e.reportedBy.fullName },
  { label: 'Status', value: (e) => label(e.status) },
  { label: 'Resolution', value: (e) => e.resolutionNotes || '' },
];
const INVENTORY_COLUMNS = [
  { label: 'Medicine', value: (i) => i.medicine.name },
  { label: 'Batch', key: 'batchNumber' },
  { label: 'Quantity', key: 'quantity' },
  { label: 'Minimum', key: 'minStockLevel' },
  { label: 'Expiry', value: (i) => fmtDate(i.expiryDate) },
  { label: 'Supplier', key: 'supplier' },
  { label: 'Alert', value: (i) => [i.expiryDate < todayISO() ? 'Expired' : '', i.quantity <= i.minStockLevel ? 'Low stock' : ''].filter(Boolean).join(', ') },
];

export default function Reports() {
  const { hasRole } = useAuth();
  const [type, setType] = useState('weekly');
  const [from, setFrom] = useState(todayISO(-6));
  const [to, setTo] = useState(todayISO());
  const [residentId, setResidentId] = useState('');
  const [caregiverId, setCaregiverId] = useState('');
  const [query, setQuery] = useState('');
  const residents = useFetch('/residents');
  const caregivers = useFetch(hasRole('ADMIN', 'MANAGEMENT') ? '/caregivers' : null);

  const isMedication = !['emergency', 'inventory'].includes(type);
  const params = { from, to };
  if (type === 'resident' && residentId) params.residentId = residentId;
  if (type === 'caregiver' && caregiverId) params.caregiverId = caregiverId;
  if (type === 'missed') params.status = 'MISSED';
  if (type === 'pending') params.status = 'PENDING';
  const needsPick = (type === 'resident' && !residentId) || (type === 'caregiver' && !caregiverId);

  const med = useFetch(isMedication && !needsPick ? '/reports/medication' : null, params);
  const emerg = useFetch(type === 'emergency' ? '/reports/emergencies' : null, { from, to });
  const inv = useFetch(type === 'inventory' && hasRole('ADMIN', 'MANAGEMENT') ? '/reports/inventory' : null);

  function chooseType(t) {
    setType(t);
    if (RANGE[t]) {
      setFrom(todayISO(RANGE[t][0]));
      setTo(todayISO(RANGE[t][1]));
    }
  }

  const title = TYPES.find(([v]) => v === type)[1];
  const q = query.trim().toLowerCase();
  const doseRows = useMemo(() => (med.data?.rows || []).filter((d) => !q || [d.residentName, d.medicineName, d.recordedBy, d.roomNumber].some((v) => (v || '').toLowerCase().includes(q))), [med.data, q]);
  const emergRows = (emerg.data || []).filter((e) => !q || [e.resident.fullName, e.emergencyType, e.description].some((v) => v.toLowerCase().includes(q)));
  const invRows = (inv.data?.items || []).filter((i) => !q || [i.medicine.name, i.batchNumber, i.supplier].some((v) => (v || '').toLowerCase().includes(q)));

  const subtitle = [`Period: ${fmtDate(from)} – ${fmtDate(to)}`];
  if (type === 'resident' && residentId) subtitle.push(`Resident: ${(residents.data || []).find((r) => String(r.id) === residentId)?.fullName}`);
  if (type === 'caregiver' && caregiverId) subtitle.push(`Caregiver: ${(caregivers.data || []).find((c) => String(c.id) === caregiverId)?.fullName}`);
  if (med.data) subtitle.push(`Given ${med.data.summary.GIVEN}, missed ${med.data.summary.MISSED}, skipped ${med.data.summary.SKIPPED}, pending ${med.data.summary.PENDING}; completion ${med.data.completionRate}%`);

  const current = type === 'emergency' ? [EMERGENCY_COLUMNS, emergRows] : type === 'inventory' ? [INVENTORY_COLUMNS, invRows] : [DOSE_COLUMNS, doseRows];
  const fileBase = `eldercare-${type}-report-${from}-to-${to}`;
  const loading = med.loading || emerg.loading || inv.loading;
  const error = med.error || emerg.error || inv.error;
  const byDay = med.data ? Object.entries(med.data.byDay).map(([date, c]) => ({ date, ...c })) : [];

  return (
    <>
      <PageHeader title="Reports & Analytics" subtitle={title}>
        <button className="btn btn-light" disabled={!current[1].length} onClick={() => exportCSV(fileBase, current[0], current[1])}><Download size={16} /> CSV</button>
        <button className="btn btn-light" disabled={!current[1].length} onClick={() => exportPDF(fileBase, title, subtitle, current[0], current[1])}><FileText size={16} /> PDF</button>
        <button className="btn btn-light" onClick={() => window.print()}><Printer size={16} /> Print</button>
      </PageHeader>

      <div className="filters no-print">
        <select value={type} onChange={(e) => chooseType(e.target.value)} aria-label="Report type">
          {TYPES.filter(([v]) => v !== 'inventory' || hasRole('ADMIN', 'MANAGEMENT')).filter(([v]) => v !== 'caregiver' || hasRole('ADMIN', 'MANAGEMENT')).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        {type !== 'inventory' && <>
          <label className="inline-field">From <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="inline-field">To <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></label>
        </>}
        {type === 'resident' && (
          <select value={residentId} onChange={(e) => setResidentId(e.target.value)} aria-label="Resident">
            <option value="">Choose resident…</option>
            {(residents.data || []).map((r) => <option key={r.id} value={r.id}>{r.fullName}</option>)}
          </select>
        )}
        {type === 'caregiver' && (
          <select value={caregiverId} onChange={(e) => setCaregiverId(e.target.value)} aria-label="Caregiver">
            <option value="">Choose caregiver…</option>
            {(caregivers.data || []).map((c) => <option key={c.id} value={c.id}>{c.fullName}</option>)}
          </select>
        )}
        <div className="search"><Search size={16} /><input placeholder="Search in report…" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
      </div>

      <div className="print-only"><h2>{title}</h2>{subtitle.map((s) => <p key={s}>{s}</p>)}</div>
      {needsPick && <Empty text={`Choose a ${type} to build this report.`} />}
      {loading && <Loading />}
      <ErrorBox message={error} />

      {isMedication && med.data && (
        <>
          <div className="stats-grid">
            <StatCard icon={CheckCircle2} label="Given" value={med.data.summary.GIVEN} tone="green" />
            <StatCard icon={XCircle} label="Missed" value={med.data.summary.MISSED} tone="red" />
            <StatCard icon={Clock} label="Pending / skipped" value={`${med.data.summary.PENDING} / ${med.data.summary.SKIPPED}`} tone="amber" />
            <StatCard icon={Percent} label="Completion rate" value={`${med.data.completionRate}%`} tone="blue" hint="given ÷ (given + missed + skipped)" />
          </div>
          <div className="grid-2">
            <section className="card"><h3>Doses per day</h3>{byDay.length ? <CompletionChart days={byDay} /> : <Empty />}</section>
            <section className="card"><h3>Status breakdown</h3><StatusDoughnut counts={med.data.summary} /></section>
          </div>
          <div className="grid-2">
            <section className="card table-wrap"><h3>Resident-wise summary</h3>
              <table><thead><tr><th>Resident</th><th>Given</th><th>Missed</th><th>Skipped</th><th>Pending</th></tr></thead>
                <tbody>{Object.entries(med.data.byResident).map(([name, c]) => <tr key={name}><td>{name}</td><td>{c.GIVEN || 0}</td><td>{c.MISSED || 0}</td><td>{c.SKIPPED || 0}</td><td>{c.PENDING || 0}</td></tr>)}</tbody></table>
            </section>
            <section className="card table-wrap"><h3>Caregiver-wise (doses recorded)</h3>
              <table><thead><tr><th>Caregiver</th><th>Doses recorded</th></tr></thead>
                <tbody>{Object.entries(med.data.byCaregiver).map(([name, n]) => <tr key={name}><td>{name}</td><td>{n}</td></tr>)}</tbody></table>
              {Object.keys(med.data.byCaregiver).length === 0 && <Empty />}
            </section>
          </div>
          <section className="card table-wrap"><h3>Dose details ({doseRows.length})</h3>
            <table><thead><tr>{DOSE_COLUMNS.map((c) => <th key={c.label}>{c.label}</th>)}</tr></thead>
              <tbody>{doseRows.map((d) => (
                <tr key={d.scheduleId}>{DOSE_COLUMNS.map((c) => <td key={c.label}>{c.label === 'Status' ? <StatusBadge status={d.status} /> : (c.value ? c.value(d) : d[c.key])}</td>)}</tr>
              ))}</tbody></table>
            {doseRows.length === 0 && <Empty text="No doses in this report." />}
          </section>
        </>
      )}

      {type === 'emergency' && emerg.data && (
        <section className="card table-wrap"><h3>Emergency incidents ({emergRows.length})</h3>
          <table><thead><tr>{EMERGENCY_COLUMNS.map((c) => <th key={c.label}>{c.label}</th>)}</tr></thead>
            <tbody>{emergRows.map((e) => <tr key={e.id}>{EMERGENCY_COLUMNS.map((c) => <td key={c.label}>{c.value ? c.value(e) : e[c.key]}</td>)}</tr>)}</tbody></table>
          {emergRows.length === 0 && <Empty text="No emergencies in this period." />}
        </section>
      )}

      {type === 'inventory' && inv.data && (
        <>
          <div className="stats-grid three">
            <StatCard icon={XCircle} label="Low stock" value={inv.data.lowStock.length} tone="amber" />
            <StatCard icon={XCircle} label="Expired" value={inv.data.expired.length} tone="red" />
            <StatCard icon={Clock} label="Expiring within 30 days" value={inv.data.expiringSoon.length} tone="blue" />
          </div>
          <section className="card table-wrap"><h3>Stock ({invRows.length} batches)</h3>
            <table><thead><tr>{INVENTORY_COLUMNS.map((c) => <th key={c.label}>{c.label}</th>)}</tr></thead>
              <tbody>{invRows.map((i) => <tr key={i.id}>{INVENTORY_COLUMNS.map((c) => <td key={c.label}>{c.value ? c.value(i) : i[c.key]}</td>)}</tr>)}</tbody></table>
          </section>
        </>
      )}
    </>
  );
}
