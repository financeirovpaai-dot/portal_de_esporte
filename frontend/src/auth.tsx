import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { api, setToken, User } from './api';

interface AuthCtx {
  user: User | null;
  login: (email: string, password: string) => Promise<User>;
  activateAccount: (token: string, password: string) => Promise<User>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  logout: () => void;
}

const Ctx = createContext<AuthCtx>(null as unknown as AuthCtx);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    const raw = localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  });

  useEffect(() => {
    const handleExpiredToken = () => setUser(null);
    window.addEventListener('auth:expired', handleExpiredToken);
    return () => window.removeEventListener('auth:expired', handleExpiredToken);
  }, []);

  const login = async (email: string, password: string) => {
    const r = await api<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setToken(r.token);
    localStorage.setItem('user', JSON.stringify(r.user));
    setUser(r.user);
    return r.user;
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    const r = await api<{ token: string; user: User }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    setToken(r.token);
    localStorage.setItem('user', JSON.stringify(r.user));
    setUser(r.user);
  };

  const activateAccount = async (token: string, password: string) => {
    const r = await api<{ token: string; user: User }>('/auth/activate', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword: password }),
    });
    setToken(r.token);
    localStorage.setItem('user', JSON.stringify(r.user));
    setUser(r.user);
    return r.user;
  };

  const logout = () => {
    setToken(null);
    localStorage.removeItem('user');
    setUser(null);
  };

  return <Ctx.Provider value={{ user, login, activateAccount, changePassword, logout }}>{children}</Ctx.Provider>;
}
