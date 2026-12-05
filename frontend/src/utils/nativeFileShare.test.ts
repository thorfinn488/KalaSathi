// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { downloadAndShareImage } from './nativeFileShare';

const nativeMocks = vi.hoisted(() => ({
  downloadFile: vi.fn(),
  getUri: vi.fn(),
  isNativePlatform: vi.fn(),
  readAuthToken: vi.fn(),
  share: vi.fn(),
}));

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: nativeMocks.isNativePlatform },
}));

vi.mock('@capacitor/filesystem', () => ({
  Directory: { Cache: 'CACHE' },
  Filesystem: {
    downloadFile: nativeMocks.downloadFile,
    getUri: nativeMocks.getUri,
  },
}));

vi.mock('@capacitor/share', () => ({
  Share: { share: nativeMocks.share },
}));

vi.mock('../lib/authTokenStorage', () => ({
  readAuthToken: nativeMocks.readAuthToken,
}));

describe('downloadAndShareImage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
    vi.stubEnv('VITE_API_URL', 'https://api.example.com/api');
    vi.stubEnv('VITE_APP_URL', 'https://shop.example.com');
    nativeMocks.isNativePlatform.mockReturnValue(true);
    nativeMocks.readAuthToken.mockResolvedValue('saved-token');
    nativeMocks.downloadFile.mockResolvedValue({ path: '/cache/image.png' });
    nativeMocks.getUri.mockResolvedValue({ uri: 'file:///cache/image.png' });
    nativeMocks.share.mockResolvedValue({});
  });

  it('rejects insecure and untrusted image hosts before downloading', async () => {
    await expect(downloadAndShareImage('http://api.example.com/image.png', 'p-1'))
      .rejects.toThrow('trusted HTTPS source');
    await expect(downloadAndShareImage('https://untrusted.example/image.png', 'p-1'))
      .rejects.toThrow('trusted HTTPS source');

    expect(nativeMocks.downloadFile).not.toHaveBeenCalled();
  });

  it('downloads from an allowed API host with the saved session and shares the file', async () => {
    await downloadAndShareImage('https://api.example.com/static/image.png', 'p-1');

    expect(nativeMocks.downloadFile).toHaveBeenCalledWith(expect.objectContaining({
      url: 'https://api.example.com/static/image.png',
      directory: 'CACHE',
      recursive: true,
      headers: { Authorization: 'Bearer saved-token' },
    }));
    expect(nativeMocks.share).toHaveBeenCalledWith({
      files: ['file:///cache/image.png'],
      title: 'Share KalaSathi craft image',
      dialogTitle: 'Share craft image',
    });
  });
});
