import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sun, CloudSun, Sunset, Moon, CheckCircle2, SkipForward, RefreshCw } from 'lucide-react';
import useFetch from '../services/useFetch';
import { useAuth } from '../context/AuthContext';
import { useReminders } from '../context/ReminderContext';
import { useToast } from '../components/Toast';
import { PageHeader, StatusBadge, Loading, ErrorBox, Empty, Avatar, Tabs } from '../components/UI';
import { GiveDialog, SkipDialog } from '../components/DoseDialogs';
import { fmtTime, fmtDate, todayISO, label, minutesUntil } from '../services/format';

const SLOTS = [
  { value: 'MORNING', label: 'Morning', icon: Sun },
  { value: 'AFTERNOON', label: 'Afternoon', icon: CloudSun },
  { value: 'EVENING', label: 'Evening', icon: Sunset },
  { value: 'NIGHT', label: 'Night', icon: Moon },
];

/**
 * MY DAILY MEDICATION CHECKLIST
 * Doses are grouped by time of day, then by resident. A dose becomes GIVEN only after
 * the caregiver confirms it in a dialog; the server rejects a second confirmation.
 */
export default function Checklist() {
  const { user } = useAuth();
  const { refreshAll } = useReminders();
  const toast = useToast();
  const [date, setDate] = useState(todayISO());
  const { data, setData, loading, error, reload } = useFetch('/checklist', { date });
  const [slot, setSlot] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [residentId, setResidentId] = useState('');
  const [giving, setGiving] = useState(null);
  const [skipping, setSkipping] = useState(null);
  const isToday = date === todayISO();
  const canRecord = isToday && ['CAREGIVER', 'ADMIN'].includes(user.role);

  useEffect(() => {
    const t = setInterval(reload, 60000);
    return () => clearInterval(t);
  }, [reload]);

  const doses = data || [];
  const residents = useMemo(() => {
    const map = new Map();
    doses.forEach((d) => map.set(d.residentId, { id: d.residentId, name: d.residentName, room: d.roomNumber }));
    return [...map.values()].sort((a, b) => a.room.localeCompare(b.room));
  }, [doses]);

  const filtered = doses.filter((d) =>
    (slot === 'ALL' || d.timeSlot === slot) &&
    (status === 'ALL' || d.status === status) &&
    (!residentId || String(d.residentId) === residentId));

  const given = doses.filter((d) => d.status === 'GIVEN').length;
  const pct = doses.length ? Math.round((given * 100) / doses.length) : 0;
  const count = (s) => doses.filter((d) => d.status === s).length;

  function updated(dose, msg) {
    setGiving(null);
    setSkipping(null);
    if (dose) setData((list) => list.map((d) => (d.scheduleId === dose.scheduleId ? dose : d)));
    toast.success(msg);
    refreshAll();
  }

  return (
    <>
      <PageHeader title={user.role === 'CAREGIVER' ? 'My Daily Medication Checklist' : "Today's Medication Checklist"}
        subtitle={`${fmtDate(date)} · ${user.role === 'CAREGIVER' ? 'your assigned residents' : 'all residents'}`}>
        <input type="date" value={date} max={todayISO(1)} onChange={(e) => setDate(e.target.value)} />
        <button className="btn btn-light" onClick={reload}><RefreshCw size={16} /> Refresh</button>
      </PageHeader>

      <section className="card progress-card">
        <div className="progress-text"><strong>{given} out of {doses.length}</strong> medicines completed {isToday ? 'today' : 'on this day'}</div>
        <div className="progress big"><div style={{ width: `${pct}%` }} /></div>
        <div className="progress-legend">
          <span><StatusBadge status="PENDING" /> {count('PENDING')}</span>
          <span><StatusBadge status="GIVEN" /> {count('GIVEN')}</span>
          <span><StatusBadge status="MISSED" /> {count('MISSED')}</span>
          <span><StatusBadge status="SKIPPED" /> {count('SKIPPED')}</span>
        </div>
      </section>

      <div className="filters">
        <Tabs value={slot} onChange={setSlot} tabs={[{ value: 'ALL', label: 'All times' }, ...SLOTS.map((s) => ({ value: s.value, label: s.label, count: doses.filter((d) => d.timeSlot === s.value).length }))]} />
        <select value={residentId} onChange={(e) => setResidentId(e.target.value)} aria-label="Resident filter">
          <option value="">All residents</option>
          {residents.map((r) => <option key={r.id} value={r.id}>{r.name} (Room {r.room})</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status filter">
          <option value="ALL">All statuses</option>
          <option value="PENDING">Pending</option>
          <option value="GIVEN">Given</option>
          <option value="MISSED">Missed</option>
          <option value="SKIPPED">Skipped</option>
        </select>
      </div>

      {!isToday && <div className="alert alert-info">You are viewing {date > todayISO() ? 'a future' : 'a past'} day. Doses can only be recorded for today.</div>}
      {loading && !data && <Loading />}
      <ErrorBox message={error} onRetry={reload} />
      {data && filtered.length === 0 && <Empty text={doses.length ? 'No doses match these filters.' : 'No medicines are scheduled for your residents on this day.'} />}

      {SLOTS.filter((s) => filtered.some((d) => d.timeSlot === s.value)).map((s) => {
        const Icon = s.icon;
        const inSlot = filtered.filter((d) => d.timeSlot === s.value);
        const byResident = new Map();
        inSlot.forEach((d) => {
          if (!byResident.has(d.residentId)) byResident.set(d.residentId, []);
          byResident.get(d.residentId).push(d);
        });
        return (
          <section key={s.value} className="slot">
            <h2 className="slot-title"><Icon size={22} /> {s.label} medicines <span className="muted">({inSlot.length})</span></h2>
            <div className="resident-cards">
              {[...byResident.values()].map((list) => (
                <div className="card resident-card" key={list[0].residentId}>
                  <div className="resident-card-head">
                    <Avatar name={list[0].residentName} src={list[0].photoUrl} size={46} />
                    <div>
                      <Link to={`/residents/${list[0].residentId}`} className="resident-name">{list[0].residentName}</Link>
                      <div className="muted">Room {list[0].roomNumber}</div>
                    </div>
                  </div>
                  {list.map((d) => {
                    const late = d.status === 'PENDING' && minutesUntil(d.scheduledAt) < 0;
                    const tooEarly = minutesUntil(d.scheduledAt) > 60;
                    return (
                      <div key={d.scheduleId} className={`dose-row status-${d.status.toLowerCase()} ${late ? 'late' : ''}`}>
                        <label className="dose-check" title={d.status === 'PENDING' ? 'Mark as given' : label(d.status)}>
                          <input type="checkbox" checked={d.status === 'GIVEN'}
                            disabled={!canRecord || d.status !== 'PENDING' || tooEarly}
                            onChange={() => setGiving(d)} aria-label={`Mark ${d.medicineName} as given`} />
                        </label>
                        <div className="dose-time">{fmtTime(d.scheduledAt)}{late && <small>late</small>}</div>
                        <div className="dose-info">
                          <div className="dose-med">{d.medicineName} <span className="dose-dosage">{d.dosage}</span></div>
                          <div className="muted">{label(d.foodInstruction)}{d.specialInstructions && <> · <span className="instr">{d.specialInstructions}</span></>}</div>
                          {d.status === 'GIVEN' && <div className="dose-by">Given by {d.recordedBy} at {fmtTime(d.administeredAt)}{d.remarks && ` – ${d.remarks}`}</div>}
                          {d.status === 'SKIPPED' && <div className="dose-by">Skipped by {d.recordedBy}: {d.skipReason}</div>}
                          {d.status === 'MISSED' && <div className="dose-by">Recorded as missed</div>}
                        </div>
                        <div className="dose-actions">
                          <StatusBadge status={d.status} />
                          {canRecord && d.status === 'PENDING' && (
                            <>
                              <button className="btn btn-success btn-sm" disabled={tooEarly} onClick={() => setGiving(d)}
                                title={tooEarly ? 'Can be confirmed up to 60 minutes before the scheduled time' : ''}>
                                <CheckCircle2 size={16} /> Mark as given
                              </button>
                              <button className="btn btn-light btn-sm" onClick={() => setSkipping(d)}><SkipForward size={16} /> Skip</button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </section>
        );
      })}

      {giving && <GiveDialog dose={giving} onCancel={() => { setGiving(null); reload(); }} onDone={updated} />}
      {skipping && <SkipDialog dose={skipping} onCancel={() => setSkipping(null)} onDone={updated} />}
    </>
  );
}
