import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { BellRing, ClipboardCheck, CheckCircle2, AlarmClockOff, User } from 'lucide-react';
import api, { errorMessage } from '../services/api';
import { useReminders } from '../context/ReminderContext';
import { useToast } from './Toast';
import { fmtTime, dueText, label } from '../services/format';
import { GiveDialog } from './DoseDialogs';

/**
 * The prominent "MEDICATION TIME!" alarm shown to caregivers.
 * SNOOZE only hides the alarm for a few minutes (saved on the server);
 * it never changes the prescribed time and never marks the dose as given.
 */
export default function AlarmPopup() {
  const { reminders, stageOf, refreshAll, settings } = useReminders();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [hiddenUntil, setHiddenUntil] = useState({});
  const [giving, setGiving] = useState(null);
  const [busy, setBusy] = useState(false);

  const now = Date.now();
  const visible = reminders.filter((d) => !(hiddenUntil[d.scheduleId] > now));
  const dose = visible[0];
  if (giving) {
    return (
      <GiveDialog dose={giving}
        onCancel={() => setGiving(null)}
        onDone={(_, msg) => { setGiving(null); toast.success(msg); refreshAll(); }} />
    );
  }
  // On the checklist page every due dose is already visible, so the pop-up stays hidden there
  // (the sound and the desktop notification still work).
  if (!dose || location.pathname === '/checklist') return null;

  const stage = stageOf(dose);
  const hideFor = (minutes) => setHiddenUntil((h) => ({ ...h, [dose.scheduleId]: Date.now() + minutes * 60000 }));
  const hideAllFor = (minutes) => setHiddenUntil((h) => {
    const next = { ...h };
    visible.forEach((d) => { next[d.scheduleId] = Date.now() + minutes * 60000; });
    return next;
  });
  const snoozeMinutes = parseInt(settings['reminder.snooze.minutes'] || '5', 10);

  async function snooze() {
    setBusy(true);
    try {
      await api.post(`/checklist/${dose.scheduleId}/snooze`, { minutes: snoozeMinutes });
      hideFor(snoozeMinutes);
      toast.info(`Reminder snoozed for ${snoozeMinutes} minutes. The dose is still pending.`);
      refreshAll();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const title = stage === 'UPCOMING' ? 'MEDICATION DUE SOON' : stage === 'OVERDUE' ? 'MEDICATION OVERDUE!' : 'MEDICATION TIME!';

  return (
    <div className="alarm-backdrop">
      <div className={`alarm alarm-${stage.toLowerCase()}`} role="alertdialog" aria-labelledby="alarm-title">
        <div className="alarm-head">
          <BellRing size={34} className="ring" />
          <div>
            <h2 id="alarm-title">{title}</h2>
            <div className="alarm-sub">{dueText(dose.scheduledAt)}{visible.length > 1 && ` · ${visible.length - 1} more waiting`}</div>
          </div>
        </div>
        <dl className="alarm-details">
          <dt>Resident</dt><dd>{dose.residentName}</dd>
          <dt>Room</dt><dd>{dose.roomNumber}</dd>
          <dt>Medicine</dt><dd>{dose.medicineName}</dd>
          <dt>Dosage</dt><dd>{dose.dosage}</dd>
          <dt>Scheduled time</dt><dd>{fmtTime(dose.scheduledAt)} · {label(dose.foodInstruction)}</dd>
        </dl>
        {dose.specialInstructions && <div className="instructions">⚠ {dose.specialInstructions}</div>}
        <div className="alarm-actions">
          <button className="btn btn-light" onClick={() => { hideAllFor(3); navigate('/checklist'); }}>
            <ClipboardCheck size={18} /> View checklist
          </button>
          <button className="btn btn-success" onClick={() => setGiving(dose)}>
            <CheckCircle2 size={18} /> Mark as given
          </button>
          <button className="btn btn-light" onClick={snooze} disabled={busy}>
            <AlarmClockOff size={18} /> Snooze {snoozeMinutes} min
          </button>
          <button className="btn btn-light" onClick={() => { hideFor(3); navigate(`/residents/${dose.residentId}`); }}>
            <User size={18} /> View resident
          </button>
        </div>
      </div>
    </div>
  );
}
