import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import './index.css';
import { registerSW } from 'virtual:pwa-register';

// Auto-register service worker with active foreground update checks
const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    window.dispatchEvent(new CustomEvent('pwa-update-available', { detail: { updateSW } }));
  },
  onRegisteredSW(_swUrl, registration) {
    if (!registration) return;
    // Check for new game updates every 15 minutes
    setInterval(() => {
      registration.update().catch(() => {});
    }, 15 * 60 * 1000);

    // Also check whenever the player returns to the installed PWA from background
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        registration.update().catch(() => {});
      }
    });
  },
});

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
