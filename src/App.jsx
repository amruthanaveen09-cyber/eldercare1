import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth, HOME_BY_ROLE } from './context/AuthContext';
import { ReminderProvider } from './context/ReminderContext';
import { ToastProvider } from './components/Toast';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import ForgotPassword from './pages/ForgotPassword';
import AdminDashboard from './pages/AdminDashboard';
import CaregiverDashboard from './pages/CaregiverDashboard';
import DoctorDashboard from './pages/DoctorDashboard';
import Residents from './pages/Residents';
import ResidentProfile from './pages/ResidentProfile';
import Medicines from './pages/Medicines';
import Checklist from './pages/Checklist';
import Schedule from './pages/Schedule';
import Tracking from './pages/Tracking';
import Doctors from './pages/Doctors';
import Emergency from './pages/Emergency';
import Caregivers from './pages/Caregivers';
import MedicalHistory from './pages/MedicalHistory';
import Inventory from './pages/Inventory';
import Reports from './pages/Reports';
import Notifications from './pages/Notifications';
import Profile from './pages/Profile';
import Settings from './pages/Settings';
import NotFound from './pages/NotFound';

const A = 'ADMIN', C = 'CAREGIVER', D = 'DOCTOR', M = 'MANAGEMENT';
const ALL = [A, C, D, M];

/** Which roles may open which page. The Spring Boot API enforces the same rules. */
const PAGES = [
  ['/admin', <AdminDashboard />, [A]],
  ['/management', <AdminDashboard readOnly />, [M]],
  ['/caregiver', <CaregiverDashboard />, [C]],
  ['/doctor', <DoctorDashboard />, [D]],
  ['/residents', <Residents />, ALL],
  ['/residents/:id', <ResidentProfile />, ALL],
  ['/medicines', <Medicines />, [A, D]],
  ['/checklist', <Checklist />, [C, A]],
  ['/schedule', <Schedule />, ALL],
  ['/tracking', <Tracking />, ALL],
  ['/history', <MedicalHistory />, [A, C, D]],
  ['/history/:id', <MedicalHistory />, [A, C, D]],
  ['/doctors', <Doctors />, ALL],
  ['/emergency', <Emergency />, ALL],
  ['/caregivers', <Caregivers />, [A, M]],
  ['/inventory', <Inventory />, [A, C, M]],
  ['/reports', <Reports />, [A, D, M]],
  ['/notifications', <Notifications />, ALL],
  ['/profile', <Profile />, ALL],
  ['/settings', <Settings />, [A]],
];

export default function App() {
  const { user } = useAuth();
  return (
    <ToastProvider>
      <ReminderProvider>
        <Routes>
          <Route path="/login" element={user ? <Navigate to={HOME_BY_ROLE[user.role]} replace /> : <Login />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
            {PAGES.map(([path, element, roles]) => (
              <Route key={path} path={path} element={<ProtectedRoute roles={roles}>{element}</ProtectedRoute>} />
            ))}
          </Route>
          <Route path="/" element={<Navigate to={user ? HOME_BY_ROLE[user.role] : '/login'} replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </ReminderProvider>
    </ToastProvider>
  );
}
