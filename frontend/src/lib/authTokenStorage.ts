import { Capacitor } from '@capacitor/core';
import { SecureStoragePlugin } from 'capacitor-secure-storage-plugin';

export const AUTH_TOKEN_KEY = 'kalagiri_auth_token';

const LEGACY_USER_KEY = 'kalagiri_local_user';
const BIOMETRIC_LOGIN_KEY = 'kalagiri_biometric_login_enabled';

function isNativePlatform(): boolean {
  return Capacitor.isNativePlatform();
}

function readLegacyToken(): string | null {
  const token = localStorage.getItem(AUTH_TOKEN_KEY);
  if (token?.startsWith('kalasathi_session_')) {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(LEGACY_USER_KEY);
    return null;
  }
  return token;
}

export async function readAuthToken(): Promise<string | null> {
  if (!isNativePlatform()) return readLegacyToken();

  const { value: keys } = await SecureStoragePlugin.keys();
  if (keys.includes(AUTH_TOKEN_KEY)) {
    return (await SecureStoragePlugin.get({ key: AUTH_TOKEN_KEY })).value;
  }

  const legacyToken = readLegacyToken();
  if (!legacyToken) return null;

  await SecureStoragePlugin.set({ key: AUTH_TOKEN_KEY, value: legacyToken });
  localStorage.removeItem(AUTH_TOKEN_KEY);
  return legacyToken;
}

export async function storeAuthToken(token: string): Promise<void> {
  if (!token) throw new Error('Cannot store an empty authentication token.');

  if (isNativePlatform()) {
    await SecureStoragePlugin.set({ key: AUTH_TOKEN_KEY, value: token });
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(LEGACY_USER_KEY);
    return;
  }

  localStorage.setItem(AUTH_TOKEN_KEY, token);
  localStorage.removeItem(LEGACY_USER_KEY);
}

export async function clearAuthToken(): Promise<void> {
  if (isNativePlatform()) {
    const { value: keys } = await SecureStoragePlugin.keys();
    if (keys.includes(BIOMETRIC_LOGIN_KEY)) {
      await SecureStoragePlugin.remove({ key: BIOMETRIC_LOGIN_KEY });
    }
  }

  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(LEGACY_USER_KEY);

  if (isNativePlatform()) {
    const { value: keys } = await SecureStoragePlugin.keys();
    if (keys.includes(AUTH_TOKEN_KEY)) {
      await SecureStoragePlugin.remove({ key: AUTH_TOKEN_KEY });
    }
  }
}

export async function readBiometricLoginEnabled(): Promise<boolean> {
  if (!isNativePlatform()) return false;

  const { value: keys } = await SecureStoragePlugin.keys();
  if (!keys.includes(BIOMETRIC_LOGIN_KEY)) return false;
  return (await SecureStoragePlugin.get({ key: BIOMETRIC_LOGIN_KEY })).value === 'true';
}

export async function storeBiometricLoginEnabled(enabled: boolean): Promise<void> {
  if (!isNativePlatform()) {
    throw new Error('Biometric sign-in is only available in the native mobile app.');
  }

  if (enabled) {
    await SecureStoragePlugin.set({ key: BIOMETRIC_LOGIN_KEY, value: 'true' });
    return;
  }

  const { value: keys } = await SecureStoragePlugin.keys();
  if (keys.includes(BIOMETRIC_LOGIN_KEY)) {
    await SecureStoragePlugin.remove({ key: BIOMETRIC_LOGIN_KEY });
  }
}
