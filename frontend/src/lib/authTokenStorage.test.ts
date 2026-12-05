// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Capacitor } from '@capacitor/core';
import {
  AUTH_TOKEN_KEY,
  clearAuthToken,
  readAuthToken,
  readBiometricLoginEnabled,
  storeAuthToken,
  storeBiometricLoginEnabled,
} from './authTokenStorage';

const secureStorage = vi.hoisted(() => ({
  get: vi.fn(),
  keys: vi.fn(),
  remove: vi.fn(),
  set: vi.fn(),
}));

vi.mock('capacitor-secure-storage-plugin', () => ({
  SecureStoragePlugin: secureStorage,
}));

describe('authTokenStorage', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    vi.clearAllMocks();
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(false);
  });

  it('uses local storage for browser sessions', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(false);

    await storeAuthToken('web-token');

    expect(localStorage.getItem(AUTH_TOKEN_KEY)).toBe('web-token');
    expect(await readAuthToken()).toBe('web-token');
    expect(secureStorage.set).not.toHaveBeenCalled();
  });

  it('migrates a legacy native token to secure storage before removing it', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    secureStorage.keys.mockResolvedValue({ value: [] });
    secureStorage.set.mockResolvedValue({ value: true });
    localStorage.setItem(AUTH_TOKEN_KEY, 'legacy-token');

    await expect(readAuthToken()).resolves.toBe('legacy-token');

    expect(secureStorage.set).toHaveBeenCalledWith({
      key: AUTH_TOKEN_KEY,
      value: 'legacy-token',
    });
    expect(localStorage.getItem(AUTH_TOKEN_KEY)).toBeNull();
  });

  it('clears the auth token and biometric opt-in but preserves other secure values on logout', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    secureStorage.keys.mockResolvedValue({
      value: [AUTH_TOKEN_KEY, 'kalagiri_biometric_login_enabled', 'another-secure-value'],
    });
    secureStorage.remove.mockResolvedValue({ value: true });

    await clearAuthToken();

    expect(secureStorage.remove).toHaveBeenCalledWith({ key: AUTH_TOKEN_KEY });
    expect(secureStorage.remove).toHaveBeenCalledWith({ key: 'kalagiri_biometric_login_enabled' });
    expect(secureStorage.remove).not.toHaveBeenCalledWith({ key: 'another-secure-value' });
  });

  it('stores the biometric sign-in preference only in native secure storage', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    secureStorage.keys.mockResolvedValue({ value: ['kalagiri_biometric_login_enabled'] });
    secureStorage.get.mockResolvedValue({ value: 'true' });
    secureStorage.set.mockResolvedValue({ value: true });

    await storeBiometricLoginEnabled(true);

    await expect(readBiometricLoginEnabled()).resolves.toBe(true);
    expect(secureStorage.set).toHaveBeenCalledWith({
      key: 'kalagiri_biometric_login_enabled',
      value: 'true',
    });
    expect(localStorage.length).toBe(0);
  });

  it('removes the saved biometric sign-in preference when disabled', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    secureStorage.keys.mockResolvedValue({ value: ['kalagiri_biometric_login_enabled'] });
    secureStorage.remove.mockResolvedValue({ value: true });

    await storeBiometricLoginEnabled(false);

    expect(secureStorage.remove).toHaveBeenCalledWith({ key: 'kalagiri_biometric_login_enabled' });
  });
});
