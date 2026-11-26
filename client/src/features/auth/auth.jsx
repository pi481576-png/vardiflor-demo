import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../../shared/lib/api';

const AuthContext = createContext(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be within AuthProvider');
  return ctx;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    api.me().then((r) => setUser(r.user), () => setUser(null)).finally(() => setReady(true));
  }, []);

  const login = useCallback(async (body) => { setUser((await api.login(body)).user); }, []);
  const register = useCallback(async (body) => { setUser((await api.register(body)).user); }, []);
  const logout = useCallback(async () => { await api.logout().catch(() => {}); setUser(null); }, []);

  const value = useMemo(() => ({ user, ready, login, register, logout }), [user, ready, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
