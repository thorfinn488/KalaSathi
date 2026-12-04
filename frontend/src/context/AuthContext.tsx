import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, AuthResponseData, UserRole } from '../types';
import { apiRequest } from '../api/client';

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (phone: string, password: string) => Promise<void>;
  register: (
    name: string,
    phone: string,
    password: string,
    role: UserRole,
    region?: string,
    craft_specialty?: string,
    company_name?: string,
    requirements?: string
  ) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const TOKEN_STORAGE_KEY = 'kalagiri_auth_token';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(() => {
    const stored = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (stored && stored.startsWith('kalasathi_session_')) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem('kalagiri_local_user');
      return null;
    }
    return stored;
  });
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    async function loadUser() {
      if (!token) {
        if (active) setLoading(false);
        return;
      }

      try {
        const userData = await apiRequest<User>('/auth/me');
        if (active) setUser(userData);
      } catch {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        localStorage.removeItem('kalagiri_local_user');
        if (active) {
          setToken(null);
          setUser(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadUser();
    return () => {
      active = false;
    };
  }, [token]);

  const login = async (phone: string, password: string) => {
    const data = await apiRequest<AuthResponseData>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ phone: phone.trim(), password }),
    });
    localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
    localStorage.removeItem('kalagiri_local_user');
    setToken(data.token);
    setUser({
      user_id: data.user_id,
      name: data.name,
      role: data.role,
      phone: phone.trim(),
    });
  };

  const register = async (
    name: string,
    phone: string,
    password: string,
    role: UserRole,
    region?: string,
    craft_specialty?: string,
    company_name?: string,
    requirements?: string
  ) => {
    const data = await apiRequest<AuthResponseData>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: name.trim(),
        phone: phone.trim(),
        password,
        role,
        region,
        craft_specialty,
        company_name,
        requirements,
      }),
    });
    localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
    localStorage.removeItem('kalagiri_local_user');
    setToken(data.token);
    setUser({
      user_id: data.user_id,
      name: data.name,
      role: data.role,
      phone: phone.trim(),
    });
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem('kalagiri_local_user');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
