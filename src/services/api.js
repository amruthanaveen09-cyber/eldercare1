import axios from 'axios';

/**
 * One axios instance for the whole app.
 * - Adds "Authorization: Bearer <token>" to every request.
 * - If the server answers 401 (token missing/expired), the user is sent to the login page.
 */
function resolveApiBaseUrl() {
  const raw = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
  if (!raw) return '/api';
  return raw.endsWith('/api') ? raw : `${raw}/api`;
}

const api = axios.create({
  baseURL: resolveApiBaseUrl(),
  headers: { 'Content-Type': 'application/json' },
});

export const TOKEN_KEY = 'eldercare_token';
export const USER_KEY = 'eldercare_user';

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const onLogin = window.location.pathname.startsWith('/login') || window.location.pathname.startsWith('/forgot-password');
    if (error.response?.status === 401 && !onLogin) {
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(USER_KEY);
      window.location.href = '/login?expired=1';
    }
    return Promise.reject(error);
  }
);

/** Turns an axios error into a short message for the user. */
export function errorMessage(error) {
  if (!error) return '';
  if (error.response?.data?.message) return error.response.data.message;
  if (error.response?.status === 403) return 'You do not have permission to do this.';
  if (error.request && !error.response) {
    return 'Cannot reach the server. Please make sure the backend is running (on Render free tier it may take ~30-60s to wake up).';
  }
  return error.message || 'Something went wrong';
}

export default api;
