export interface MobileRoute {
  tab: string;
  productId?: string;
}

const CUSTOM_SCHEMES = new Set(['in.kalasathi.app:', 'in.kalasathi.app.staging:']);

export function resolveMobileRoute(urlValue: string, appLinkHost: string): MobileRoute | null {
  let url: URL;
  try {
    url = new URL(urlValue);
  } catch {
    return null;
  }

  const isCustomScheme = CUSTOM_SCHEMES.has(url.protocol);
  const expectedHost = appLinkHost.trim().toLowerCase();
  const isVerifiedWebHost = Boolean(
    expectedHost &&
    url.protocol === 'https:' &&
    url.hostname.toLowerCase() === expectedHost
  );
  if (!isCustomScheme && !isVerifiedWebHost) return null;

  const path = isCustomScheme && url.hostname
    ? `/${url.hostname}${url.pathname}`
    : url.pathname;
  let segments: string[];
  try {
    segments = path.split('/').filter(Boolean).map(decodeURIComponent);
  } catch {
    return null;
  }

  if (segments.length === 0 || segments[0] === 'marketplace') {
    return { tab: 'marketplace' };
  }
  if (segments.length === 1 && ['login', 'register', 'dashboard'].includes(segments[0])) {
    return { tab: segments[0] };
  }
  if (segments.length === 2 && ['product', 'products'].includes(segments[0]) && segments[1]) {
    return { tab: 'product-detail', productId: segments[1] };
  }

  return null;
}
