import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import api from '../services/api';
import { useAuth } from './AuthContext';
import { minutesUntil } from '../services/format';

/**
 * The browser side of the medication alarm.
 *
 * Every 30 seconds (while the website is open) it asks the Spring Boot backend:
 *   GET /api/reminders/active        -> doses that are due soon, due now or overdue
 *   GET /api/notifications           -> new in-app notifications
 * New items trigger: an in-app pop-up, an optional sound, and a browser (desktop) notification.
 *
 * LIMITATION: this runs only while a browser tab with ElderCare is open.
 * If the browser is completely closed, no alarm can sound. The reminders are still
 * created in MySQL by the backend scheduler and appear as soon as the site is opened.
 */
const ReminderContext = createContext(null);
const POLL_MS = 30000;
const SOUND_KEY = 'eldercare_sound';

export function playAlarmSound() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    [0, 0.4, 0.8].forEach((t) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = t === 0.4 ? 660 : 880;
      osc.connect(gain);
      gain.connect(ctx.destination);
      const start = ctx.currentTime + t;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.35, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.3);
      osc.start(start);
      osc.stop(start + 0.32);
    });
    setTimeout(() => ctx.close(), 1500);
  } catch {
    /* audio not available */
  }
}

function showBrowserNotification(title, body, tag) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    const n = new Notification(title, { body, tag, icon: '/favicon.svg', requireInteraction: true });
    n.onclick = () => { window.focus(); n.close(); };
  } catch {
    /* some browsers only allow notifications from a service worker */
  }
}

export function ReminderProvider({ children }) {
  const { user } = useAuth();
  const [reminders, setReminders] = useState([]);
  const [unread, setUnread] = useState(0);
  const [settings, setSettings] = useState({});
  const [soundOn, setSoundOn] = useState(() => localStorage.getItem(SOUND_KEY) !== 'off');
  const [permission, setPermission] = useState(() => ('Notification' in window ? Notification.permission : 'unsupported'));
  const lastNotificationId = useRef(null);
  const announced = useRef(new Set());
  const soundRef = useRef(soundOn);
  soundRef.current = soundOn;

  const overdueMinutes = parseInt(settings['reminder.overdue.minutes'] || '30', 10);

  /** UPCOMING (before time), DUE (on time) or OVERDUE (late). */
  const stageOf = useCallback((dose) => {
    const m = minutesUntil(dose.scheduledAt);
    if (m > 0) return 'UPCOMING';
    if (-m < overdueMinutes) return 'DUE';
    return 'OVERDUE';
  }, [overdueMinutes]);

  const refreshNotifications = useCallback(async () => {
    try {
      const [count, list] = await Promise.all([api.get('/notifications/unread-count'), api.get('/notifications')]);
      setUnread(count.data.count);
      const maxId = list.data.reduce((m, n) => Math.max(m, n.id), 0);
      if (lastNotificationId.current === null) {
        lastNotificationId.current = maxId; // first load: do not pop up old notifications
        return;
      }
      const fresh = list.data.filter((n) => n.id > lastNotificationId.current && !n.readFlag);
      lastNotificationId.current = Math.max(lastNotificationId.current, maxId);
      fresh.forEach((n) => {
        // medication reminders are announced by the reminder poll below
        if (!['UPCOMING_MEDICATION', 'MEDICATION_DUE'].includes(n.type)) {
          showBrowserNotification(n.title, n.message || '', `n-${n.id}`);
        }
      });
      if (soundRef.current && fresh.some((n) => n.type === 'EMERGENCY_ALERT')) playAlarmSound();
    } catch {
      /* ignore polling errors */
    }
  }, []);

  const refreshReminders = useCallback(async () => {
    if (user?.role !== 'CAREGIVER') return;
    try {
      const { data } = await api.get('/reminders/active');
      setReminders(data);
      let ring = false;
      data.forEach((d) => {
        const key = `${d.scheduleId}:${stageOf(d)}`;
        if (!announced.current.has(key)) {
          announced.current.add(key);
          ring = true;
          showBrowserNotification(
            stageOf(d) === 'UPCOMING' ? 'Medication due soon' : 'MEDICATION TIME!',
            `${d.residentName} (Room ${d.roomNumber}) – ${d.medicineName}, ${d.dosage}`,
            `dose-${d.scheduleId}`
          );
        }
      });
      if (ring && soundRef.current) playAlarmSound();
    } catch {
      /* ignore polling errors */
    }
  }, [user, stageOf]);

  const refreshAll = useCallback(() => {
    refreshNotifications();
    refreshReminders();
  }, [refreshNotifications, refreshReminders]);

  useEffect(() => {
    if (!user) return undefined;
    lastNotificationId.current = null;
    api.get('/settings').then((r) => setSettings(r.data)).catch(() => {});
    refreshAll();
    const timer = setInterval(refreshAll, POLL_MS);
    return () => clearInterval(timer);
  }, [user, refreshAll]);

  function toggleSound() {
    const next = !soundOn;
    setSoundOn(next);
    localStorage.setItem(SOUND_KEY, next ? 'on' : 'off');
    if (next) playAlarmSound();
  }

  async function requestPermission() {
    if (!('Notification' in window)) return;
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === 'granted') showBrowserNotification('ElderCare alerts enabled', 'You will see medication reminders here while ElderCare is open.', 'enabled');
  }

  return (
    <ReminderContext.Provider value={{
      reminders, unread, settings, soundOn, toggleSound, permission, requestPermission,
      refreshAll, refreshNotifications, refreshReminders, stageOf,
    }}>
      {children}
    </ReminderContext.Provider>
  );
}

export const useReminders = () => useContext(ReminderContext);
