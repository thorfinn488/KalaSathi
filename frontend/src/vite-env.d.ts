/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  readonly VITE_APP_URL?: string;
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_APP_LINK_HOST?: string;
  readonly VITE_ORDER_API_BASE_URL?: string;
  readonly VITE_SHOW_ORDER_DASHBOARD?: string;
  readonly VITE_DEMO_MODE?: string;
  readonly VITE_SENTRY_DSN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}