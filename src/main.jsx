import React from 'react';
import ReactDOM from 'react-dom/client';
import { ErrorBoundary } from './components/common/ErrorBoundary.jsx';
import { OptimizedImage } from './components/common/OptimizedImage.jsx';
import './index.css';

if (typeof window !== 'undefined') {
  window.OptimizedImage = OptimizedImage;
  globalThis.OptimizedImage = OptimizedImage;
}

// ── Path-based app selection: admin vs public ──
// Admin portal is completely standalone – no shared providers, headers, or routes.
const isAdminPath = window.location.pathname.startsWith('/admin');

const AppRoot = isAdminPath
  ? React.lazy(() => import('./admin/AdminApp.jsx').then((m) => ({ default: m.AdminApp })))
  : React.lazy(() => import('./App.jsx').then((m) => ({ default: m.App })));

// ── Catch stale deployment chunks and MIME type script errors ──
window.addEventListener('error', (event) => {
  const msg = event?.message || '';
  if (
    msg.includes('JavaScript') ||
    msg.includes('MIME type') ||
    msg.includes('Loading chunk') ||
    msg.includes('dynamically imported module')
  ) {
    if (!sessionStorage.getItem('pwa_chunk_error_reloaded')) {
      sessionStorage.setItem('pwa_chunk_error_reloaded', 'true');
      console.warn('[PWA] Stale asset chunk detected after update. Reloading for latest build...');
      window.location.reload();
    }
  }
});

// ── Auto-Updating PWA Service Worker Registration ──
if ('serviceWorker' in navigator) {
  let refreshing = false;

  // Auto-reload once when a new service worker replaces an existing active one
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (sessionStorage.getItem('pwa_has_active_controller') && !refreshing) {
      refreshing = true;
      console.log('[PWA] New version activated. Reloading page for fresh update...');
      window.location.reload();
    }
  });

  if (navigator.serviceWorker.controller) {
    sessionStorage.setItem('pwa_has_active_controller', 'true');
  }

  const setupRegistration = (registration) => {
    console.log('[PWA] Service Worker active with scope:', registration.scope);

    // Check for updates on load
    registration.update().catch(() => {});

    // Listen for new updates found
    registration.addEventListener('updatefound', () => {
      const newWorker = registration.installing;
      if (newWorker) {
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            console.log('[PWA] New feature update available! Triggering activation...');
            newWorker.postMessage({ type: 'SKIP_WAITING' });
          }
        });
      }
    });

    // Periodically check for new updates every 60 seconds
    setInterval(() => {
      registration.update().catch(() => {});
    }, 60000);
  };

  const registerSw = () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then(setupRegistration)
      .catch((err) => {
        console.warn('[PWA] ServiceWorker registration failed:', err);
      });
  };

  if (document.readyState === 'complete') {
    registerSw();
  } else {
    window.addEventListener('load', registerSw);
  }

  // Check for updates when window gains focus
  window.addEventListener('focus', () => {
    navigator.serviceWorker.getRegistration().then((reg) => {
      if (reg) reg.update().catch(() => {});
    });
  });
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <React.Suspense fallback={null}>
        <AppRoot />
      </React.Suspense>
    </ErrorBoundary>
  </React.StrictMode>
);
