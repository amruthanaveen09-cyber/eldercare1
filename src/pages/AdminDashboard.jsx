import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Users, UserCog, Stethoscope, Pill, CalendarClock, CheckCircle2, Clock, XCircle, Siren, Phone, PackageX, CalendarX,
} from 'lucide-react';
import useFetch from '../services/useFetch';
import { PageHeader, StatCard, StatusBadge, Loading, ErrorBox, Empty } from '../components/UI';
import { CompletionChart, StatusDoughnut } from '../components/Charts';
import { fmtTime, fmtDate, fmtDateTime, dueText, label } from '../services/format';

/** Administrator dashboard. Management staff see the same page in read-only mode. */
export default function AdminDashboard({ readOnly }) {
  const { data, loading, error, reload } = useFetch('/dashboard/admin');
  const navigate = useNavigate();

  useEffect(() => {
    const t = setInterval(reload, 60000); // refresh automatically every minute
    return () => clearInterval(t);
  }, [reload]);

  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;

  const d = data;
  const pct = d.todayScheduled ? Math.round((d.todayGiven * 100) / d.todayScheduled) : 0;

  return (
    <>
      <PageHeader title={readOnly ? 'Management Dashboard' : 'Admin Dashboard'}
        subtitle={`Today, ${fmtDate(new Date())} · updated automatically every minute`}>
        <button className="btn btn-light" onClick={reload}>Refresh</button>
      </PageHeader>

      {d.emergencies.length > 0 && (
        <div className="alert alert-emergency clickable" onClick={() => navigate('/emergency')}>
          <Siren size={20} /> <strong>{d.emergencies.length} open emergency alert{d.emergencies.length > 1 ? 's' : ''}</strong>
          <span>– latest: {d.emergencies[0].resident.fullName}, {d.emergencies[0].emergencyType} ({label(d.emergencies[0].status)})</span>
        </div>
      )}

      <div className="stats-grid">
        <StatCard icon={Users} label="Residents" value={d.totalResidents} onClick={() => navigate('/residents')} />
        <StatCard icon={UserCog} label="Caregivers" value={d.totalCaregivers} onClick={() => navigate('/caregivers')} />
        <StatCard icon={Stethoscope} label="Doctors" value={d.totalDoctors} onClick={() => navigate('/doctors')} />
        <StatCard icon={Pill} label="Registered medicines" value={d.totalMedicines} onClick={readOnly ? undefined : () => navigate('/medicines')} />
        <StatCard icon={CalendarClock} label="Today's scheduled doses" value={d.todayScheduled} tone="blue" onClick={() => navigate('/schedule')} />
        <StatCard icon={CheckCircle2} label="Completed doses" value={d.todayGiven} tone="green" hint={`${pct}% of today`} />
        <StatCard icon={Clock} label="Pending doses" value={d.todayPending} tone="amber" />
        <StatCard icon={XCircle} label="Missed doses" value={d.todayMissed} tone="red" hint={d.todaySkipped ? `${d.todaySkipped} skipped` : undefined} />
      </div>

      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h3>Medication completion – last 7 days</h3></div>
          <CompletionChart days={d.chart} />
        </section>
        <section className="card">
          <div className="card-head"><h3>Today at a glance</h3></div>
          <StatusDoughnut counts={{ GIVEN: d.todayGiven, PENDING: d.todayPending, MISSED: d.todayMissed, SKIPPED: d.todaySkipped }} />
          <div className="progress big"><div style={{ width: `${pct}%` }} /></div>
          <p className="muted center">{d.todayGiven} out of {d.todayScheduled} doses completed today</p>
        </section>
      </div>

      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h3>Upcoming medicine reminders (next 2 hours)</h3><Link to="/schedule">Full schedule</Link></div>
          {d.upcoming.length === 0 ? <Empty text="No doses due in the next 2 hours." /> : (
            <ul className="list">
              {d.upcoming.map((x) => (
                <li key={x.scheduleId}>
                  <div><strong>{x.residentName}</strong> · Room {x.roomNumber}<div className="muted">{x.medicineName} – {x.dosage}</div></div>
                  <div className="right"><strong>{fmtTime(x.scheduledAt)}</strong><div className="muted">{dueText(x.scheduledAt)}</div></div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card">
          <div className="card-head"><h3>Emergency alerts</h3><Link to="/emergency">Emergency page</Link></div>
          {d.emergencies.length === 0 ? <Empty text="No open emergencies." /> : (
            <ul className="list">
              {d.emergencies.map((e) => (
                <li key={e.id} className="list-danger">
                  <div><strong>{e.resident.fullName}</strong> · Room {e.resident.roomNumber}<div className="muted">{e.emergencyType} – {fmtDateTime(e.reportedAt)}</div></div>
                  <StatusBadge status={e.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card">
        <div className="card-head"><h3>Today's medication schedule</h3><Link to="/schedule">Open schedule</Link></div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Time</th><th>Resident</th><th>Room</th><th>Medicine</th><th>Dosage</th><th>Status</th><th>Recorded by</th></tr></thead>
            <tbody>
              {d.todaySchedule.map((x) => (
                <tr key={x.scheduleId}>
                  <td>{fmtTime(x.scheduledAt)}</td><td>{x.residentName}</td><td>{x.roomNumber}</td>
                  <td>{x.medicineName}</td><td>{x.dosage}</td><td><StatusBadge status={x.status} /></td>
                  <td>{x.recordedBy ? `${x.recordedBy}${x.administeredAt ? `, ${fmtTime(x.administeredAt)}` : ''}` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {d.todaySchedule.length === 0 && <Empty text="No doses scheduled today." />}
        </div>
      </section>

      <div className="grid-3">
        <section className="card">
          <div className="card-head"><h3>Doctor availability</h3><Link to="/doctors">Doctors</Link></div>
          <ul className="list">
            {d.doctors.map((doc) => (
              <li key={doc.id}>
                <div><strong>{doc.fullName}</strong><div className="muted">{doc.specialization}</div></div>
                <div className="right"><StatusBadge status={doc.availability} />
                  <a className="link small" href={`tel:${doc.phone}`}><Phone size={12} /> {doc.phone}</a></div>
              </li>
            ))}
          </ul>
        </section>
        <section className="card">
          <div className="card-head"><h3>Stock & expiry alerts</h3><Link to="/inventory">Inventory</Link></div>
          {d.lowStock.length + d.expired.length + d.expiringSoon.length === 0 ? <Empty text="Stock levels are fine." /> : (
            <ul className="list">
              {d.expired.map((i) => <li key={`e${i.id}`} className="list-danger"><div><CalendarX size={14} /> <strong>{i.medicine.name}</strong> {i.batchNumber}<div className="muted">Expired {fmtDate(i.expiryDate)}</div></div></li>)}
              {d.lowStock.map((i) => <li key={`l${i.id}`}><div><PackageX size={14} /> <strong>{i.medicine.name}</strong> {i.batchNumber}<div className="muted">Low stock: {i.quantity} left (min {i.minStockLevel})</div></div></li>)}
              {d.expiringSoon.map((i) => <li key={`s${i.id}`}><div><CalendarX size={14} /> <strong>{i.medicine.name}</strong> {i.batchNumber}<div className="muted">Expires {fmtDate(i.expiryDate)}</div></div></li>)}
            </ul>
          )}
        </section>
        <section className="card">
          <div className="card-head"><h3>Recent activity</h3></div>
          <ul className="list compact">
            {d.recentActivity.map((a) => (
              <li key={a.id}><div><strong>{label(a.action)}</strong><div className="muted">{a.details}</div></div>
                <div className="right muted small">{a.username}<br />{fmtTime(a.createdAt)}</div></li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
