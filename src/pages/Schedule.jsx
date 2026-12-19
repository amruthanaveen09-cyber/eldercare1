import { useState } from 'react';
import { CalendarPlus } from 'lucide-react';
import api, { errorMessage } from '../services/api';
import useFetch from '../services/useFetch';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { PageHeader, Loading, ErrorBox, Empty, StatusBadge } from '../components/UI';
import { fmtTime, fmtDate, todayISO, label } from '../services/format';

/** Read-only timetable of all doses on a day, as a grid of residents × times. */
export default function Schedule() {
  const { hasRole } = useAuth();
  const toast = useToast();
  const [date, setDate] = useState(todayISO());
  const [view, setView] = useState('timeline');
  const { data, loading, error, reload } = useFetch('/schedules', { date });
  const doses = data || [];

  async function generate() {
    try {
      const { data: r } = await api.post('/schedules/generate', null, { params: { date } });
      toast.success(`${r.created} new dose(s) created for ${fmtDate(date)}`);
      reload();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  const times = [...new Set(doses.map((d) => fmtTime(d.scheduledAt)))];
  const residents = [...new Map(doses.map((d) => [d.residentId, d])).values()];

  return (
    <>
      <PageHeader title="Medication Schedule" subtitle={`${doses.length} doses on ${fmtDate(date)}`}>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <select value={view} onChange={(e) => setView(e.target.value)} aria-label="View">
          <option value="timeline">Timeline</option><option value="grid">Resident grid</option>
        </select>
        {hasRole('ADMIN') && date >= todayISO() && <button className="btn btn-light" onClick={generate} title="Create doses from active prescriptions"><CalendarPlus size={16} /> Generate doses</button>}
      </PageHeader>
      <p className="muted">Doses are created automatically from active prescriptions every night at 00:01 and whenever a prescription changes.</p>
      {loading && <Loading />}
      <ErrorBox message={error} onRetry={reload} />
      {data && doses.length === 0 && <Empty text="No doses scheduled on this day." />}

      {view === 'timeline' && doses.length > 0 && (
        <div className="card table-wrap">
          <table>
            <thead><tr><th>Time</th><th>Slot</th><th>Resident</th><th>Room</th><th>Medicine</th><th>Dosage</th><th>Food</th><th>Caregiver</th><th>Status</th></tr></thead>
            <tbody>{doses.map((d) => (
              <tr key={d.scheduleId}>
                <td><strong>{fmtTime(d.scheduledAt)}</strong></td><td>{label(d.timeSlot)}</td><td>{d.residentName}</td><td>{d.roomNumber}</td>
                <td>{d.medicineName}</td><td>{d.dosage}</td><td>{label(d.foodInstruction)}</td><td>{d.caregiverName || '—'}</td><td><StatusBadge status={d.status} /></td>
              </tr>))}
            </tbody>
          </table>
        </div>
      )}

      {view === 'grid' && doses.length > 0 && (
        <div className="card table-wrap">
          <table className="grid-table">
            <thead><tr><th>Resident</th>{times.map((t) => <th key={t}>{t}</th>)}</tr></thead>
            <tbody>{residents.map((r) => (
              <tr key={r.residentId}>
                <td><strong>{r.residentName}</strong><div className="muted small">Room {r.roomNumber}</div></td>
                {times.map((t) => (
                  <td key={t}>{doses.filter((d) => d.residentId === r.residentId && fmtTime(d.scheduledAt) === t).map((d) => (
                    <div key={d.scheduleId} className={`cell-dose status-${d.status.toLowerCase()}`} title={`${d.medicineName} – ${d.dosage} (${label(d.status)})`}>{d.medicineName}</div>
                  ))}</td>
                ))}
              </tr>))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
