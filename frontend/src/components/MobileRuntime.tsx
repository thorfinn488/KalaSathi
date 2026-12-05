import React, { useEffect, useState } from 'react';
import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';
import { Network } from '@capacitor/network';
import { RefreshCw, WifiOff } from 'lucide-react';
import { initMobileShell, isNativeMobileApp } from '../utils/mobile';

interface MobileRuntimeProps {
  children: React.ReactNode;
}

export const MobileRuntime: React.FC<MobileRuntimeProps> = ({ children }) => {
  const [isOnline, setIsOnline] = useState(() => (
    typeof navigator === 'undefined' ? true : navigator.onLine
  ));
  const [retryError, setRetryError] = useState<string | null>(null);

  useEffect(() => {
    const cleanupMobileShell = initMobileShell();
    if (Capacitor.isNativePlatform()) {
      return cleanupMobileShell;
    }

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      cleanupMobileShell();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let active = true;
    let networkListener: { remove: () => Promise<void> } | undefined;

    const connect = async () => {
      try {
        const status = await Network.getStatus();
        if (active) setIsOnline(status.connected);

        const listener = await Network.addListener('networkStatusChange', (nextStatus) => {
          setIsOnline(nextStatus.connected);
          setRetryError(null);
        });

        if (active) {
          networkListener = listener;
        } else {
          await listener.remove();
        }
      } catch (error) {
        console.error('Unable to monitor native network status.', error);
        if (active) setIsOnline(navigator.onLine);
      }
    };

    void connect();
    return () => {
      active = false;
      if (networkListener) {
        void networkListener.remove().catch((error: unknown) => {
          console.error('Unable to remove the native network listener.', error);
        });
      }
    };
  }, []);

  useEffect(() => {
    if (!isNativeMobileApp()) return;

    const openExternalLinks = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const link = event.target.closest('a[href]');
      if (!(link instanceof HTMLAnchorElement)) return;

      const url = new URL(link.href, window.location.href);
      if (url.origin === window.location.origin || !['https:', 'http:'].includes(url.protocol)) {
        return;
      }

      event.preventDefault();
      if (url.protocol !== 'https:') {
        console.error('Blocked an insecure external link in the mobile app.', url.href);
        return;
      }

      void Browser.open({ url: url.href }).catch((error: unknown) => {
        console.error('Unable to open the external link in the system browser.', error);
      });
    };

    document.addEventListener('click', openExternalLinks, true);
    return () => document.removeEventListener('click', openExternalLinks, true);
  }, []);

  useEffect(() => {
    if (!isNativeMobileApp()) return;

    let startY: number | null = null;
    const handleTouchStart = (event: TouchEvent) => {
      startY = (document.scrollingElement?.scrollTop ?? window.scrollY) <= 0
        ? event.touches[0]?.clientY ?? null
        : null;
    };
    const handleTouchEnd = (event: TouchEvent) => {
      const endY = event.changedTouches[0]?.clientY;
      if (startY !== null && endY !== undefined && endY - startY >= 96) {
        window.location.reload();
      }
      startY = null;
    };

    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchend', handleTouchEnd);
    };
  }, []);

  const retryConnection = async () => {
    setRetryError(null);
    try {
      const connected = Capacitor.isNativePlatform()
        ? (await Network.getStatus()).connected
        : navigator.onLine;
      if (!connected) return;

      setIsOnline(true);
      window.location.reload();
    } catch (error) {
      console.error('Unable to check the network connection.', error);
      setRetryError('We could not check your connection. Please try again.');
    }
  };

  return (
    <>
      {children}
      {!isOnline && (
        <main
          className="fixed inset-0 z-[100] flex min-h-screen flex-col items-center justify-center bg-[#FAF5EA] px-6 text-center text-[#1F1A2E]"
          role="alert"
          aria-live="assertive"
        >
          <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[#1B2352] text-[#E4C27A]">
            <WifiOff className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold">You&apos;re offline</h1>
          <p className="mt-2 max-w-sm text-sm text-[#5E576B]">
            KalaSathi needs an internet connection to load your account and marketplace data.
            Your app is ready to retry when you reconnect.
          </p>
          {retryError && <p className="mt-3 text-sm text-rose-700">{retryError}</p>}
          <button
            type="button"
            onClick={() => void retryConnection()}
            className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#1B2352] px-5 py-3 text-sm font-bold text-white"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Try again
          </button>
        </main>
      )}
    </>
  );
};
