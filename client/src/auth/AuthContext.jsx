import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getCurrentUser, loginAccount, logoutAccount, registerAccount } from '../lib/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [status, setStatus] = useState('loading');
  const [user, setUser] = useState(null);
  const [sessionError, setSessionError] = useState('');

  const refreshUser = useCallback(async () => {
    setStatus('loading');
    setSessionError('');
    try {
      const result = await getCurrentUser();
      setUser(result.user);
      setStatus('authenticated');
      return result.user;
    } catch (error) {
      if (error.status === 401) {
        setUser(null);
        setStatus('anonymous');
        return null;
      }
      setStatus('error');
      setSessionError(error.message);
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then((result) => {
        if (active) {
          setUser(result.user);
          setStatus('authenticated');
        }
      })
      .catch((error) => {
        if (!active) return;
        if (error.status === 401) {
          setUser(null);
          setStatus('anonymous');
        } else {
          setSessionError(error.message);
          setStatus('error');
        }
      });

    return () => { active = false; };
  }, []);

  const register = useCallback(async (details) => {
    const result = await registerAccount(details);
    setUser(result.user);
    setStatus('authenticated');
    setSessionError('');
    return result.user;
  }, []);

  const login = useCallback(async (credentials) => {
    const result = await loginAccount(credentials);
    setUser(result.user);
    setStatus('authenticated');
    setSessionError('');
    return result.user;
  }, []);

  const logout = useCallback(async () => {
    await logoutAccount();
    setUser(null);
    setStatus('anonymous');
    setSessionError('');
  }, []);

  const value = useMemo(() => ({
    user,
    status,
    sessionError,
    refreshUser,
    register,
    login,
    logout,
  }), [user, status, sessionError, refreshUser, register, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider.');
  return value;
}
