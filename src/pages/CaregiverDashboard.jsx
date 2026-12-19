import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ClipboardCheck, CheckCircle2, Clock, XCircle, Users, Phone, Siren, BellRing } from 'lucide-react';
import useFetch from '../services/useFetch';
import { useReminders } from '../context/ReminderContext';
import { PageHeader, StatCard, StatusBadge, Loading, ErrorBox, Empty, Avatar } from '../components/UI';
import { fmtTime, fmtDateTime, dueText, label } from '../services/format';

export default function CaregiverDashboard() {
  const { data, loading, error, reload } = useFetch('/dashboard/caregiver');
  const { reminders, stageOf, permission, requestPermission } = useReminders();
  const navigate = useNavigate();

  useEffect(() => {
    const t = setInterval(reload, 60000);
    return () => clearInterval(t);
  }, [reload]);

  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  const d = data;
  const pct = d.todayScheduled ? Math.round((d.todayGiven * 100) / d.todayScheduled) : 0;

  return (
    <>
      <PageHeader title={`Hello, ${d.caregiver?.fullName || 'Caregiver'}`}
        subtitle={d.caregiver ? `${label(d.caregiver.shift)} shift · ${d.totalResidents} assigned residents` : 'No caregiver profile is linked to this account'}>
        <button className="btn btn-primary btn-lg" onClick={() => navigate('/checklist')}><ClipboardCheck size={20} /> Open my checklist</button>
      </PageHeader>

      {permission === 'default' && (
        <div className="alert alert-info">
          <BellRing size={18} /> Allow desktop notifications so medication alarms appear even when this tab is in the background.
          <button className="btn btn-sm btn-primary" onClick={requestPermission}>Enable alerts</button>
        </div>
      )}

      <div className="stats-grid">
        <StatCard icon={Users} label="My residents" value={d.totalResidents} onClick={() => navigate('/residents')} />
        <StatCard icon={CheckCircle2} label="Given today" value={d.todayGiven} tone="green" hint={`${pct}% done`} />
        <StatCard icon={Clock} label="Pending today" value={d.todayPending} tone="amber" onClick={() => navigate('/checklist')} />
        <StatCard icon={XCircle} label="Missed today" value={d.todayMissed} tone="red" />
      </div>

      <section className="card">
        <div className="card-head"><h3>Progress today</h3></div>
        <div className="progress big"><div style={{ width: `${pct}%` }} /></div>
        <p className="center"><strong>{d.todayGiven} out of {d.todayScheduled}</strong> medicines completed today</p>
      </section>

      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h3>Due now</h3><Link to="/checklist">Checklist</Link></div>
          {reminders.length === 0 ? <Empty text="Nothing is due right now. Well done!" /> : (
            <ul className="list">
              {reminders.map((x) => (
                <li key={x.scheduleId} className={stageOf(x) === 'OVERDUE' ? 'list-danger' : ''}>
                  <div><strong>{x.residentName}</strong> · Room {x.roomNumber}<div className="muted">{x.medicineName} – {x.dosage}</div></div>
                  <div className="right"><strong>{fmtTime(x.scheduledAt)}</strong><div className="muted">{dueText(x.scheduledAt)}</div></div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card">
          <div className="card-head"><h3>Coming up later today</h3></div>
          {d.todaySchedule.filter((x) => x.status === 'PENDING').length === 0 ? <Empty text="No more pending doses today." /> : (
            <ul className="list">
              {d.todaySchedule.filter((x) => x.status === 'PENDING').slice(0, 8).map((x) => (
                <li key={x.scheduleId}>
                  <div><strong>{x.residentName}</strong><div className="muted">{x.medicineName}</div></div>
                  <div className="right"><strong>{fmtTime(x.scheduledAt)}</strong></div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h3>My residents</h3></div>
          {d.residents.length === 0 ? <Empty text="No residents are assigned to you yet." /> : (
            <ul className="list">
              {d.residents.map((r) => (
                <li key={r.id} className="clickable" onClick={() => navigate(`/residents/${r.id}`)}>
                  <div className="row"><Avatar name={r.fullName} src={r.photoUrl} size={36} />
                    <div><strong>{r.fullName}</strong><div className="muted">Room {r.roomNumber} · Allergies: {r.allergies || 'none recorded'}</div></div></div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card">
          <div className="card-head"><h3>Doctors & emergencies</h3><Link to="/emergency">Emergency page</Link></div>
          <ul className="list">
            {d.doctors.map((doc) => (
              <li key={doc.id}>
                <div><strong>{doc.fullName}</strong> <StatusBadge status={doc.availability} /><div className="muted">{doc.workingHours}</div></div>
                <a className="btn btn-success btn-sm" href={`tel:${doc.phone}`}><Phone size={14} /> Call</a>
              </li>
            ))}
            {d.emergencies.map((e) => (
              <li key={`e${e.id}`} className="list-danger">
                <div><Siren size={14} /> <strong>{e.resident.fullName}</strong> – {e.emergencyType}<div className="muted">{fmtDateTime(e.reportedAt)}</div></div>
                <StatusBadge status={e.status} />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
