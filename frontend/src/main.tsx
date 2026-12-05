import React from 'react';
import ReactDOM from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import { injectSpeedInsights } from '@vercel/speed-insights';
import App from './App';
import './index.css';

if (!Capacitor.isNativePlatform()) {
  injectSpeedInsights();
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
