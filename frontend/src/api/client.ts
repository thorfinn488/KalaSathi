import { ApiResponseEnvelope } from '../types';
import { isNativeMobileApp } from '../utils/mobile';
import { readAuthToken } from '../lib/authTokenStorage';

const rawApiUrl = (import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || '/api').trim();
const API_BASE_URL = rawApiUrl.replace(/\/$/, '');

function getApiRoot(): string {
  if (isNativeMobileApp()) {
    let apiUrl: URL;
    try {
      apiUrl = new URL(API_BASE_URL);
    } catch {
      throw new Error(
        'Mobile build requires VITE_API_URL to be set to an absolute HTTPS API endpoint (e.g. https://api.kalasathi.in/api).'
      );
    }

    if (apiUrl.protocol !== 'https:') {
      throw new Error('The mobile app only connects to API endpoints secured with HTTPS.');
    }
  }
  return API_BASE_URL;
}

export function resolveAssetUrl(path?: string | null): string | undefined {
  if (!path) return undefined;
  if (/^(?:[a-z]+:)?\/\//i.test(path) || /^(?:data|blob):/i.test(path)) return path;
  if (path.startsWith('/media/')) {
    return new URL(`${API_BASE_URL}${path}`, window.location.origin).toString();
  }

  const apiOrigin = new URL(API_BASE_URL, window.location.origin).origin;
  return new URL(path, apiOrigin).toString();
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const apiBase = getApiRoot();
  const token = await readAuthToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  if (options.body && typeof options.body === 'string' && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${apiBase}${endpoint}`, {
    ...options,
    credentials: 'include',
    headers,
  });

  const responseBody = await response.text();
  let json: ApiResponseEnvelope<T> | null = null;
  try {
    json = responseBody ? (JSON.parse(responseBody) as ApiResponseEnvelope<T>) : null;
  } catch {
    json = null;
  }

  if (!json || typeof json !== 'object') {
    const message = response.ok
      ? 'The service returned an unexpected response. Please try again.'
      : `The API service is unavailable (HTTP ${response.status}). Check the backend deployment and try again.`;
    const errorObj: any = new Error(message);
    errorObj.code = 'INVALID_API_RESPONSE';
    errorObj.status = response.status;
    throw errorObj;
  }

  if (!response.ok || !json.success) {
    const errorMsg = json.error?.message || `HTTP ${response.status}: Request failed`;
    const errorObj: any = new Error(errorMsg);
    errorObj.code = json.error?.code || 'API_ERROR';
    errorObj.status = response.status;
    throw errorObj;
  }

  return json.data as T;
}
