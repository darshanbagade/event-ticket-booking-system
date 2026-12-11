import { createContext, useContext, useState } from 'react';
import { loginUser, registerUser } from '../api/auth';

const AuthContext = createContext(null);

function getStoredSession() {
  try {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user'));

    if (token && user) {
      return { token, user };
    }
  } catch {
    // Ignore invalid stored session data.
  }

  return { token: null, user: null };
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(getStoredSession);

  function saveSession({ token, user }) {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));

    setSession({ token, user });
  }

  async function login(credentials) {
    const data = await loginUser(credentials);
    saveSession(data);

    return data;
  }

  async function register(details) {
    const data = await registerUser(details);
    saveSession(data);

    return data;
  }

  function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');

    setSession({ token: null, user: null });
  }

  const value = {
    user: session.user,
    token: session.token,
    isAuthenticated: Boolean(session.token && session.user),
    isAdmin: session.user?.role === 'admin',
    login,
    register,
    logout,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }

  return context;
}