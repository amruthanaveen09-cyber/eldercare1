import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Users, Pill, ClipboardCheck, CalendarClock, History, Stethoscope, Siren,
  UserCog, FileHeart, Package, BarChart3, Bell, User, Settings, LogOut, Menu, Volume2, VolumeX, BellRing, HeartPulse,
} from 'lucide-react';
import { useAuth, HOME_BY_ROLE } from '../context/AuthContext';
import { useReminders } from '../context/ReminderContext';
import { label } from '../services/format';
import AlarmPopup from './AlarmPopup';

const A = 'ADMIN', C = 'CAREGIVER', D = 'DOCTOR', M = 'MANAGEMENT';

/** Sidebar links and which roles can see them. */
const NAV = [
  { to: 'home', label: 'Dashboard', icon: LayoutDashboard, roles: [A, C, D, M] },
  { to: '/checklist', label: 'My Daily Checklist', icon: ClipboardCheck, roles: [C, A] },
  { to: '/residents', label: 'Residents', icon: Users, roles: [A, C, D, M] },
  { to: '/medicines', label: 'Medicines', icon: Pill, roles: [A, D] },
  { to: '/schedule', label: 'Medication Schedule', icon: CalendarClock, roles: [A, C, D, M] },
  { to: '/tracking', label: 'Medication Tracking', icon: History, roles: [A, C, D, M] },
  { to: '/history', label: 'Medical History', icon: FileHeart, roles: [A, C, D] },
  { to: '/doctors', label: 'On-Board Doctors', icon: Stethoscope, roles: [A, C, D, M] },
  { to: '/emergency', label: 'Emergency Support', icon: Siren, roles: [A, C, D, M], danger: true },
  { to: '/caregivers', label: 'Caregivers', icon: UserCog, roles: [A, M] },
  { to: '/inventory', label: 'Medicine Inventory', icon: Package, roles: [A, C, M] },
  { to: '/reports', label: 'Reports & Analytics', icon: BarChart3, roles: [A, D, M] },
  { to: '/notifications', label: 'Notifications', icon: Bell, roles: [A, C, D, M] },
  { to: '/profile', label: 'My Profile', icon: User, roles: [A, C, D, M] },
  { to: '/settings', label: 'Settings', icon: Settings, roles: [A] },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const { unread, soundOn, toggleSound, permission, requestPermission } = useReminders();
  const [collapsed, setCollapsed] = useState(() => window.innerWidth < 900);
  const navigate = useNavigate();
  const home = HOME_BY_ROLE[user.role];

  function doLogout() {
    logout();
    navigate('/login');
  }

  return (
    <div className={`shell ${collapsed ? 'collapsed' : ''}`}>
      <aside className="sidebar">
        <div className="brand">
          <HeartPulse size={28} />
          <div className="brand-text"><strong>ElderCare</strong><small>Medication Manager</small></div>
        </div>
        <nav>
          {NAV.filter((n) => n.roles.includes(user.role)).map((n) => {
            const Icon = n.icon;
            const to = n.to === 'home' ? home : n.to;
            const text = n.to === '/checklist' && user.role !== C ? "Today's Checklist" : n.label;
            return (
              <NavLink key={n.to} to={to} end={n.to === 'home'} title={text}
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''} ${n.danger ? 'nav-danger' : ''}`}
                onClick={() => window.innerWidth < 900 && setCollapsed(true)}>
                <Icon size={20} /><span>{text}</span>
                {n.to === '/notifications' && unread > 0 && <span className="nav-count">{unread}</span>}
              </NavLink>
            );
          })}
        </nav>
        <div className="sidebar-foot">College demonstration system – not a certified clinical product.</div>
      </aside>

      <div className="main">
        <header className="topbar">
          <button className="icon-btn" onClick={() => setCollapsed(!collapsed)} aria-label="Toggle menu"><Menu size={22} /></button>
          <div className="topbar-spacer" />
          <button className="btn btn-emergency" onClick={() => navigate('/emergency')}>
            <Siren size={18} /> <span className="hide-sm">EMERGENCY</span>
          </button>
          {permission === 'default' && (
            <button className="btn btn-light btn-sm hide-sm" onClick={requestPermission} title="Allow desktop notifications">
              <BellRing size={16} /> Enable alerts
            </button>
          )}
          <button className="icon-btn" onClick={toggleSound} title={soundOn ? 'Alarm sound on' : 'Alarm sound off'} aria-label="Toggle alarm sound">
            {soundOn ? <Volume2 size={20} /> : <VolumeX size={20} />}
          </button>
          <button className="icon-btn bell" onClick={() => navigate('/notifications')} aria-label="Notifications">
            <Bell size={20} />{unread > 0 && <span className="bell-count">{unread > 99 ? '99+' : unread}</span>}
          </button>
          <div className="user-chip" onClick={() => navigate('/profile')}>
            <div className="user-name">{user.fullName}</div>
            <div className="user-role">{label(user.role)}</div>
          </div>
          <button className="icon-btn" onClick={doLogout} title="Log out" aria-label="Log out"><LogOut size={20} /></button>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
      {user.role === C && <AlarmPopup />}
    </div>
  );
}
