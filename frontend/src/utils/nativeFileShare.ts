import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { readAuthToken } from '../lib/authTokenStorage';

const configuredHosts = (): Set<string> => {
  const hosts = new Set<string>();

  for (const value of [import.meta.env.VITE_API_URL, import.meta.env.VITE_APP_URL]) {
    if (!value) continue;

    try {
      hosts.add(new URL(value).host);
    } catch {
      throw new Error('Configure valid HTTPS URLs for VITE_API_URL and VITE_APP_URL before sharing files.');
    }
  }

  return hosts;
};

export async function downloadAndShareImage(imageUrl: string, productId: string): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    throw new Error('Image file sharing is available in the KalaSathi mobile app.');
  }

  const source = new URL(imageUrl, window.location.origin);
  if (source.protocol !== 'https:' || !configuredHosts().has(source.host)) {
    throw new Error('This image host is not configured as a trusted HTTPS source.');
  }

  const extension = source.pathname.match(/\.(png|jpe?g|webp)$/i)?.[0] ?? '.jpg';
  const safeProductId = productId.replace(/[^a-zA-Z0-9_-]/g, '');
  const path = `shared/product-${safeProductId}-${Date.now()}${extension}`;
  const token = await readAuthToken();

  const download = await Filesystem.downloadFile({
    url: source.toString(),
    path,
    directory: Directory.Cache,
    recursive: true,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!download.path) {
    throw new Error('The image could not be downloaded for sharing.');
  }

  const { uri } = await Filesystem.getUri({ directory: Directory.Cache, path });
  await Share.share({
    files: [uri],
    title: 'Share KalaSathi craft image',
    dialogTitle: 'Share craft image',
  });
}
