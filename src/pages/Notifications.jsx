import { useNavigate } from 'react-router-dom';
import { CheckCheck, Siren, Pill, Package, CalendarX, Stethoscope, Bell, Clock, AlertTriangle } from 'lucide-react';
import api, { errorMessage } from '../services/api';
import useFetch from '../services/useFetch';
import { useReminders } from '../context/ReminderContext';
import { useToast } from '../components/Toast';
import { PageHeader, Loading, ErrorBox, Empty, Tabs } from '../components/UI';
import { fmtDateTime, label } from '../services/format';
import { useState } from 'react';

const ICONS = {
  UPCOMING_MEDICATION: Clock, MEDICATION_DUE: Pill, OVERDUE_MEDICATION: AlertTriangle, MISSED_MEDICATION: AlertTriangle,
  EMERGENCY_ALERT: Siren, LOW_STOCK: Package, MEDICINE_EXPIRY: CalendarX, DOCTOR_AVAILABILITY: Stethoscope, GENERAL: Bell,
};
const RED = ['EMERGENCY_ALERT', 'MISSED_MEDICATION', 'OVERDUE_MEDICATION'];

export default function Notifications() {
  const { data, setData, loading, error, reload } = useFetch('/notifications');
  const { refreshNotifications, unread } = useReminders();
  const navigate = useNavigate();
  const toast = useToast();
  const [tab, setTab] = useState('ALL');

  async function open(n) {
    if (!n.readFlag) {
      try {
        await api.put(`/notifications/${n.id}/read`);
        setData((list) => list.map((x) => (x.id === n.id ? { ...x, readFlag: true } : x)));
        refreshNotifications();
      } catch (e) {
        toast.error(errorMessage(e));
      }
    }
    if (n.link) navigate(n.link);
  }

  async function markAll() {
    await api.put('/notifications/read-all');
    reload();
    refreshNotifications();
  }

  const list = (data || []).filter((n) => tab === 'ALL' || (tab === 'UNREAD' && !n.readFlag) || (tab === 'MEDICATION' && n.type.includes('MEDICATION')) || (tab === 'EMERGENCY' && n.type === 'EMERGENCY_ALERT') || (tab === 'STOCK' && ['LOW_STOCK', 'MEDICINE_EXPIRY'].includes(n.type)));

  return (
    <>
      <PageHeader title="Notifications" subtitle={`${unread} unread`}>
        <button className="btn btn-light" onClick={markAll} disabled={!unread}><CheckCheck size={16} /> Mark all as read</button>
      </PageHeader>
      <Tabs value={tab} onChange={setTab} tabs={[
        { value: 'ALL', label: 'All' }, { value: 'UNREAD', label: 'Unread', count: unread },
        { value: 'MEDICATION', label: 'Medication' }, { value: 'EMERGENCY', label: 'Emergency' }, { value: 'STOCK', label: 'Stock & expiry' },
      ]} />
      {loading && <Loading />}
      <ErrorBox message={error} onRetry={reload} />
      {data && list.length === 0 && <Empty text="No notifications." />}
      <ul className="notif-list">
        {list.map((n) => {
          const Icon = ICONS[n.type] || Bell;
          return (
            <li key={n.id} className={`notif ${n.readFlag ? '' : 'unread'} ${RED.includes(n.type) ? 'notif-red' : ''}`} onClick={() => open(n)}>
              <span className="notif-icon"><Icon size={18} /></span>
              <div className="notif-body">
                <div className="notif-title">{n.title}</div>
                {n.message && <div className="muted">{n.message}</div>}
                <div className="muted small">{label(n.type)} · {fmtDateTime(n.createdAt)}</div>
              </div>
              {!n.readFlag && <span className="dot" aria-label="unread" />}
            </li>
          );
        })}
      </ul>
    </>
  );
}
