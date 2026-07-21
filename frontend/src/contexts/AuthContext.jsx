import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { authApi } from '../api';
import { setAccessToken, getAccessToken } from '../api/client';
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadMe = useCallback(async () => {
    if (!getAccessToken()) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await authApi.me();
      setUser(data.data);
    } catch {
      setUser(null);
      setAccessToken(null);
      localStorage.removeItem('refreshToken');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMe();
  }, [loadMe]);

  const login = async (email, password, rememberMe) => {
    const { data } = await authApi.login({ email, password, rememberMe });
    setAccessToken(data.data.accessToken);
    localStorage.setItem('refreshToken', data.data.refreshToken);
    setUser(data.data.user);
    return data.data.user;
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch {
      /* ignore */
    }
    setAccessToken(null);
    localStorage.removeItem('refreshToken');
    setUser(null);
  };

  const hasPermission = useCallback(
    (...perms) => {
      if (!user) return false;
      if (user.role?.slug === 'super_admin' || user.role === 'super_admin') return true;
      const list = user.permissions || [];
      return perms.some((p) => list.includes(p));
    },
    [user]
  );

  const hasRole = useCallback(
    (...roles) => {
      if (!user) return false;
      const slug = user.role?.slug || user.role;
      return roles.includes(slug);
    },
    [user]
  );

  const value = useMemo(
    () => ({ user, loading, login, logout, hasPermission, hasRole, reload: loadMe }),
    [user, loading, hasPermission, hasRole, loadMe]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
