import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Capacitor } from '@capacitor/core';

export function isNativeMobileApp(): boolean {
  return typeof window !== 'undefined' && Capacitor.isNativePlatform();
}

export function initMobileShell(): () => void {
  if (typeof window === 'undefined' || !isNativeMobileApp()) {
    return () => {};
  }

  document.documentElement.classList.add('native-mobile');
  const applyStatusBarTheme = () => {
    const darkMode = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const color = darkMode ? '#14101E' : '#FAF5EA';
    const style = darkMode ? Style.Dark : Style.Light;
    void StatusBar.setBackgroundColor({ color }).catch((error: unknown) => {
      console.error('Unable to set the native status bar color.', error);
    });
    void StatusBar.setStyle({ style }).catch((error: unknown) => {
      console.error('Unable to set the native status bar style.', error);
    });
  };

  const colorScheme = window.matchMedia('(prefers-color-scheme: dark)');
  applyStatusBarTheme();
  colorScheme.addEventListener('change', applyStatusBarTheme);
  void SplashScreen.hide().catch((error: unknown) => {
    console.error('Unable to hide the native splash screen.', error);
  });

  return () => {
    colorScheme.removeEventListener('change', applyStatusBarTheme);
    document.documentElement.classList.remove('native-mobile');
  };
}
