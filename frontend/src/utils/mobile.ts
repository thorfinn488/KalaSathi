interface CapacitorBridge {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: {
    App?: {
      addListener?: (
        event: string,
        cb: (data: { canGoBack?: boolean }) => void
      ) => void;
      exitApp?: () => void;
    };
    StatusBar?: {
      setBackgroundColor?: (opts: { color: string }) => Promise<void>;
    };
    SplashScreen?: {
      hide?: () => Promise<void>;
    };
  };
}

declare global {
  interface Window {
    Capacitor?: CapacitorBridge;
  }
}

export function isNativeMobileApp(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.Capacitor?.isNativePlatform?.()) return true;
  return window.location.protocol === 'capacitor:';
}

export function initMobileShell(): void {
  if (typeof window === 'undefined' || !isNativeMobileApp()) {
    return;
  }

  document.documentElement.classList.add('native-mobile');
  const plugins = window.Capacitor?.Plugins;

  plugins?.StatusBar?.setBackgroundColor?.({ color: '#1B2352' }).catch(() => {
    // StatusBar plugin optional outside native runtime
  });

  plugins?.SplashScreen?.hide?.().catch(() => {
    // SplashScreen plugin optional
  });

  plugins?.App?.addListener?.('backButton', ({ canGoBack }) => {
    if (canGoBack && window.history.length > 1) {
      window.history.back();
    } else {
      plugins.App?.exitApp?.();
    }
  });
}
