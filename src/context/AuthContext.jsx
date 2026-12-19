import { createContext, useContext, useState } from 'react';
import api, { TOKEN_KEY, USER_KEY } from '../services/api';

/**
 * Keeps the logged-in user and JWT token.
 * The token is kept in sessionStorage, so closing the browser tab logs the user out.
 * All real data lives in MySQL; nothing else is stored in the browser.
 */
const AuthContext = createContext(null);

export const HOME_BY_ROLE = {
  ADMIN: '/admin',
  CAREGIVER: '/caregiver',
  DOCTOR: '/doctor',
  MANAGEMENT: '/management',
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem(USER_KEY));
    } catch {
      return null;
    }
  });

  async function login(username, password) {
    const { data } = await api.post('/auth/login', { username, password });
    sessionStorage.setItem(TOKEN_KEY, data.token);
    sessionStorage.setItem(USER_KEY, JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  }

  function logout() {
    api.post('/auth/logout').catch(() => {});
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
    setUser(null);
  }

  function updateUser(u) {
    sessionStorage.setItem(USER_KEY, JSON.stringify(u));
    setUser(u);
  }

  const hasRole = (...roles) => !!user && roles.includes(user.role);

  return (
    <AuthContext.Provider value={{ user, login, logout, updateUser, hasRole }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
