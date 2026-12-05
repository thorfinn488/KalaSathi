import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { User, AuthResponseData, UserRole } from '../types';
import { apiRequest } from '../api/client';
import { NativeBiometric } from '@capgo/capacitor-native-biometric';
import { Capacitor } from '@capacitor/core';
import {
  clearAuthToken,
  readAuthToken,
  readBiometricLoginEnabled,
  storeAuthToken,
  storeBiometricLoginEnabled,
} from '../lib/authTokenStorage';

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  sessionError: string | null;
  biometricLoginEnabled: boolean;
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
  logout: () => Promise<void>;
  enableBiometricLogin: () => Promise<void>;
  disableBiometricLogin: () => Promise<void>;
  unlockWithBiometrics: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [biometricLoginEnabled, setBiometricLoginEnabled] = useState(false);
  const biometricRestorePrompt = useRef<Promise<void> | null>(null);

  const verifyBiometricIdentity = async () => {
    const availability = await NativeBiometric.isAvailable({ useFallback: false });
    if (!availability.isAvailable) {
      throw new Error('Set up Face ID, fingerprint, or a device passcode before enabling biometric sign-in.');
    }

    await NativeBiometric.verifyIdentity({
      title: 'Unlock KalaSathi',
      reason: 'Confirm your identity to access your saved KalaSathi session.',
      useFallback: true,
    });
  };

  const verifyBiometricIdentityForRestore = async () => {
    const verification = biometricRestorePrompt.current ?? verifyBiometricIdentity();
    biometricRestorePrompt.current = verification;
    try {
      await verification;
    } finally {
      if (biometricRestorePrompt.current === verification) {
        biometricRestorePrompt.current = null;
      }
    }
  };

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      let biometricEnabled = false;
      try {
        biometricEnabled = await readBiometricLoginEnabled();
        if (active) setBiometricLoginEnabled(biometricEnabled);
        if (biometricEnabled) await verifyBiometricIdentityForRestore();

        const storedToken = await readAuthToken();
        if (!active) return;
        setToken(storedToken);

        if (storedToken) {
          try {
            const userData = await apiRequest<User>('/auth/me');
            if (active) setUser(userData);
          } catch (error) {
            const status = (error as { status?: number }).status;
            if (status === 401) {
              await clearAuthToken();
              if (active) {
                setToken(null);
                setBiometricLoginEnabled(false);
              }
            } else {
              console.error('Unable to restore the KalaSathi session.', error);
              if (active) {
                setSessionError('Your saved session could not be verified. Check your connection and try again.');
              }
            }
          }
        }
      } catch (error) {
        console.error('Unable to restore the KalaSathi session.', error);
        if (active) {
          setSessionError(
            biometricEnabled
              ? 'Biometric unlock was not completed. Sign in with your password or try again.'
              : 'Secure sign-in storage is unavailable. Restart the app or sign in again.'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const login = async (phone: string, password: string) => {
    const data = await apiRequest<AuthResponseData>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ phone: phone.trim(), password }),
    });
    await storeAuthToken(data.token);
    setSessionError(null);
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
    await storeAuthToken(data.token);
    setSessionError(null);
    setToken(data.token);
    setUser({
      user_id: data.user_id,
      name: data.name,
      role: data.role,
      phone: phone.trim(),
    });
  };

  const logout = async () => {
    try {
      await clearAuthToken();
    } catch (error) {
      console.error('Unable to clear the saved authentication token.', error);
      setSessionError('We could not safely clear your saved session. Please try signing out again.');
      return;
    }

    setToken(null);
    setUser(null);
    setSessionError(null);
    setBiometricLoginEnabled(false);
  };

  const enableBiometricLogin = async () => {
    if (!Capacitor.isNativePlatform()) {
      setSessionError('Biometric sign-in is only available in the native mobile app.');
      return;
    }

    try {
      await verifyBiometricIdentity();
      await storeBiometricLoginEnabled(true);
      setBiometricLoginEnabled(true);
      setSessionError(null);
    } catch (error) {
      console.error('Unable to enable biometric sign-in.', error);
      setSessionError(error instanceof Error ? error.message : 'Biometric sign-in could not be enabled.');
    }
  };

  const disableBiometricLogin = async () => {
    try {
      await storeBiometricLoginEnabled(false);
      setBiometricLoginEnabled(false);
      setSessionError(null);
    } catch (error) {
      console.error('Unable to disable biometric sign-in.', error);
      setSessionError('Biometric sign-in could not be disabled. Please try again.');
    }
  };

  const unlockWithBiometrics = async () => {
    try {
      await verifyBiometricIdentity();
      const storedToken = await readAuthToken();
      if (!storedToken) {
        setSessionError('No saved session was found. Sign in with your phone number and password.');
        return;
      }

      const userData = await apiRequest<User>('/auth/me');
      setToken(storedToken);
      setUser(userData);
      setSessionError(null);
    } catch (error) {
      console.error('Unable to unlock the saved KalaSathi session.', error);
      if ((error as { status?: number }).status === 401) {
        try {
          await clearAuthToken();
          setToken(null);
          setUser(null);
          setBiometricLoginEnabled(false);
          setSessionError('Your saved session expired. Sign in with your phone number and password.');
          return;
        } catch (storageError) {
          console.error('Unable to clear the expired KalaSathi session.', storageError);
        }
      }
      setSessionError(error instanceof Error ? error.message : 'Biometric sign-in could not be completed.');
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      token,
      loading,
      sessionError,
      biometricLoginEnabled,
      login,
      register,
      logout,
      enableBiometricLogin,
      disableBiometricLogin,
      unlockWithBiometrics,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
