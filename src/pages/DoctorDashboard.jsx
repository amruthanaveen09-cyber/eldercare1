import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Users, CheckCircle2, XCircle, Siren } from 'lucide-react';
import api, { errorMessage } from '../services/api';
import useFetch from '../services/useFetch';
import { useToast } from '../components/Toast';
import { PageHeader, StatCard, StatusBadge, Loading, ErrorBox, Empty, Avatar } from '../components/UI';
import { CompletionChart } from '../components/Charts';
import { fmtDateTime, label } from '../services/format';

const AVAILABILITY = ['AVAILABLE', 'ON_CALL', 'UNAVAILABLE', 'ON_LEAVE'];

export default function DoctorDashboard() {
  const { data, loading, error, reload } = useFetch('/dashboard/doctor');
  const navigate = useNavigate();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  const d = data;

  async function setAvailability(value) {
    if (!d.doctor) return;
    setBusy(true);
    try {
      await api.put(`/doctors/${d.doctor.id}/availability`, { availability: value });
      toast.success(`Availability set to ${label(value)}. Staff have been notified.`);
      reload();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title={d.doctor ? d.doctor.fullName : 'Doctor Dashboard'} subtitle={d.doctor ? `${d.doctor.specialization || ''} · ${d.doctor.workingHours || ''}` : ''}>
        {d.doctor && (
          <label className="inline-field">My availability
            <select value={d.doctor.availability} disabled={busy} onChange={(e) => setAvailability(e.target.value)}>
              {AVAILABILITY.map((a) => <option key={a} value={a}>{label(a)}</option>)}
            </select>
          </label>
        )}
      </PageHeader>

      {d.emergencies.length > 0 && (
        <div className="alert alert-emergency clickable" onClick={() => navigate('/emergency')}>
          <Siren size={20} /> <strong>{d.emergencies.length} emergency alert(s) need review</strong>
        </div>
      )}

      <div className="stats-grid">
        <StatCard icon={Users} label="Assigned residents" value={d.totalResidents} onClick={() => navigate('/residents')} />
        <StatCard icon={CheckCircle2} label="Doses given today" value={d.todayGiven} tone="green" />
        <StatCard icon={XCircle} label="Missed / skipped today" value={d.todayMissed + d.todaySkipped} tone="red" onClick={() => navigate('/tracking')} />
        <StatCard icon={Siren} label="Open emergencies" value={d.emergencies.length} tone="red" onClick={() => navigate('/emergency')} />
      </div>

      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h3>My residents</h3></div>
          {d.residents.length === 0 ? <Empty text="No residents assigned." /> : (
            <ul className="list">
              {d.residents.map((r) => (
                <li key={r.id} className="clickable" onClick={() => navigate(`/history/${r.id}`)}>
                  <div className="row"><Avatar name={r.fullName} src={r.photoUrl} size={36} />
                    <div><strong>{r.fullName}</strong> · Room {r.roomNumber}<div className="muted">{r.medicalConditions}</div>
                      <div className="muted">Allergies: {r.allergies || 'none recorded'}</div></div></div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card">
          <div className="card-head"><h3>Medication completion – my residents</h3><Link to="/tracking">Records</Link></div>
          <CompletionChart days={d.chart} />
        </section>
      </div>

      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h3>Emergency alerts</h3><Link to="/emergency">Review</Link></div>
          {d.emergencies.length === 0 ? <Empty text="No open emergencies." /> : (
            <ul className="list">{d.emergencies.map((e) => (
              <li key={e.id} className="list-danger"><div><strong>{e.resident.fullName}</strong> – {e.emergencyType}<div className="muted">{fmtDateTime(e.reportedAt)}</div></div><StatusBadge status={e.status} /></li>
            ))}</ul>
          )}
        </section>
        <section className="card">
          <div className="card-head"><h3>My recent consultations</h3><Link to="/history">Medical history</Link></div>
          {d.recentConsultations.length === 0 ? <Empty text="No consultations recorded yet." /> : (
            <ul className="list">{d.recentConsultations.map((c) => (
              <li key={c.id}><div><strong>{c.resident.fullName}</strong> – {c.reason}<div className="muted">{fmtDateTime(c.consultationDate)}</div></div></li>
            ))}</ul>
          )}
        </section>
      </div>
    </>
  );
}
