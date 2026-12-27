import React, { useState, useEffect, useCallback } from 'react';
import { Bell, BellOff, BellRing, Check, X, Send } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

const urlBase64ToUint8Array = (base64String) => {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
};

const isIosBrowserOutsidePwa = () => {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos =
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;
  return isIos && !isStandalone;
};

export const PushNotificationManager = ({ showLabel = false, className = '' }) => {
  const { isAuthenticated, showToast } = useAuth();
  const { isDark } = useTheme();
  const [permission, setPermission] = useState('default');
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [toast, setToast] = useState(null);

  const notifyUser = useCallback(
    (type, msg) => {
      if (showToast) {
        showToast(msg, type === 'success' ? 'success' : 'error');
      } else {
        setToast({ type, msg });
      }
    },
    [showToast]
  );

  const resolveVapidKey = async () => {
    try {
      const cfg = await api.getVapidPublicKey();
      if (cfg?.publicKey) return cfg.publicKey.trim();
    } catch {
      // Fallback to compile-time VITE env key if backend config request fails
    }
    return (import.meta.env.VITE_VAPID_PUBLIC_KEY || '').trim();
  };

  const subscribeToPush = useCallback(async (registration) => {
    const publicKey = await resolveVapidKey();
    if (!publicKey) {
      throw new Error('Push VAPID public key is not configured.');
    }

    const convertedKey = urlBase64ToUint8Array(publicKey);
    let sub = await registration.pushManager.getSubscription();

    if (!sub) {
      try {
        sub = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: convertedKey,
        });
      } catch (err) {
        // Clear stale subscription if applicationServerKey changed and retry
        if (err?.name === 'InvalidStateError') {
          const existing = await registration.pushManager.getSubscription();
          if (existing) await existing.unsubscribe().catch(() => {});
          sub = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: convertedKey,
          });
        } else {
          throw err;
        }
      }
    }

    if (sub && isAuthenticated) {
      await api.subscribePush(sub.toJSON ? sub.toJSON() : sub);
      setSubscribed(true);
    }
    return sub;
  }, [isAuthenticated]);

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      !('Notification' in window) ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window)
    ) {
      setPermission('unsupported');
      return;
    }

    setPermission(Notification.permission);

    if (Notification.permission === 'granted' && isAuthenticated) {
      navigator.serviceWorker.ready
        .then((reg) => subscribeToPush(reg))
        .catch(() => {});
    } else {
      navigator.serviceWorker.ready
        .then((reg) => reg.pushManager.getSubscription())
        .then((sub) => setSubscribed(Boolean(sub)))
        .catch(() => {});
    }
  }, [isAuthenticated, subscribeToPush]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const isGranted = permission === 'granted' && subscribed;
  const isDenied = permission === 'denied';
  const isUnsupported = permission === 'unsupported';

  const handleTogglePush = async () => {
    if (isDenied || isUnsupported || loading) return;

    if (!isAuthenticated) {
      notifyUser('error', 'Please sign in to enable push alerts.');
      return;
    }

    setLoading(true);
    try {
      const registration = await navigator.serviceWorker.ready;

      // If already enabled, allow disabling cleanly
      if (isGranted) {
        const existing = await registration.pushManager.getSubscription();
        if (existing) {
          await api.unsubscribePush(existing.endpoint).catch(() => {});
          await existing.unsubscribe().catch(() => {});
        } else {
          await api.unsubscribePush().catch(() => {});
        }
        setSubscribed(false);
        notifyUser('success', 'Device push alerts turned off.');
        return;
      }

      const result =
        Notification.permission === 'granted'
          ? 'granted'
          : await Notification.requestPermission();
      setPermission(result);

      if (result === 'granted') {
        await subscribeToPush(registration);
        notifyUser('success', 'Push alerts enabled! You will get live booking & order alerts.');
      } else {
        notifyUser('error', 'Notifications blocked. Enable them in your browser settings.');
      }
    } catch (err) {
      console.warn('[PWA Push] Toggle error:', err);
      notifyUser('error', err?.message || 'Could not enable push notifications.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendTest = async (e) => {
    e.stopPropagation();
    if (testing || !isGranted) return;
    setTesting(true);
    try {
      await api.sendTestPush();
      notifyUser('success', 'Test push dispatched! Check your device alerts.');
    } catch (err) {
      notifyUser('error', err?.message || 'Could not send test push.');
    } finally {
      setTesting(false);
    }
  };

  if (isUnsupported) {
    if (showLabel && isIosBrowserOutsidePwa()) {
      return (
        <div
          className={className}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.55rem 0.8rem',
            borderRadius: '12px',
            background: isDark ? 'rgba(245, 185, 66, 0.08)' : 'rgba(212, 175, 55, 0.09)',
            border: '1px solid rgba(212, 175, 55, 0.25)',
            fontSize: '0.73rem',
            fontWeight: 600,
            color: isDark ? '#e2e8f0' : '#475569',
          }}
        >
          <Bell size={14} color="#d4af37" style={{ flexShrink: 0 }} />
          <span>On iPhone/iPad, tap Share → Add to Home Screen to unlock Push Alerts.</span>
        </div>
      );
    }
    return null;
  }

  const Icon = loading ? BellRing : isGranted ? Bell : isDenied ? BellOff : Bell;
  const iconColor = isGranted ? '#10b981' : isDenied ? '#ef4444' : '#d4af37';

  return (
    <div
      className={className}
      style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}
    >
      <button
        type="button"
        onClick={handleTogglePush}
        disabled={isDenied || loading}
        title={
          isGranted
            ? 'Push alerts active (tap to turn off)'
            : isDenied
            ? 'Notifications blocked — enable in browser settings'
            : 'Enable instant push alerts'
        }
        aria-label="Manage push notifications"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.4rem',
          background: isGranted
            ? 'rgba(16, 185, 129, 0.12)'
            : isDenied
            ? 'rgba(239, 68, 68, 0.10)'
            : isDark
            ? 'rgba(245, 185, 66, 0.12)'
            : 'rgba(212, 175, 55, 0.12)',
          border: `1.5px solid ${
            isGranted
              ? 'rgba(16, 185, 129, 0.35)'
              : isDenied
              ? 'rgba(239, 68, 68, 0.30)'
              : 'rgba(212, 175, 55, 0.35)'
          }`,
          borderRadius: '12px',
          padding: showLabel ? '0.45rem 0.85rem' : '0.45rem',
          cursor: isDenied ? 'not-allowed' : 'pointer',
          opacity: loading ? 0.7 : 1,
          transition: 'background 0.2s ease, border-color 0.2s ease',
          WebkitTapHighlightColor: 'transparent',
        }}
      >
        <Icon size={16} color={iconColor} />
        {showLabel && (
          <span
            style={{
              fontFamily: 'Plus Jakarta Sans, sans-serif',
              fontSize: '0.78rem',
              fontWeight: 800,
              color: iconColor,
              whiteSpace: 'nowrap',
            }}
          >
            {loading
              ? 'Updating...'
              : isGranted
              ? 'Push Alerts On'
              : isDenied
              ? 'Alerts Blocked'
              : 'Enable Push Alerts'}
          </span>
        )}
        {isGranted && (
          <Check size={13} color="#10b981" strokeWidth={3} />
        )}
      </button>

      {showLabel && isGranted && (
        <button
          type="button"
          onClick={handleSendTest}
          disabled={testing}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.3rem',
            background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.05)',
            border: `1px solid ${isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)'}`,
            color: isDark ? '#e2e8f0' : '#334155',
            borderRadius: '10px',
            padding: '0.45rem 0.7rem',
            fontSize: '0.74rem',
            fontWeight: 700,
            cursor: testing ? 'wait' : 'pointer',
            WebkitTapHighlightColor: 'transparent',
          }}
        >
          <Send size={12} />
          <span>{testing ? 'Sending...' : 'Test Alert'}</span>
        </button>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: 'absolute',
            bottom: 'calc(100% + 8px)',
            left: 0,
            minWidth: '220px',
            maxWidth: '300px',
            background: toast.type === 'success' ? '#0f2420' : '#1e0f0f',
            border: `1.5px solid ${toast.type === 'success' ? 'rgba(16,185,129,0.4)' : 'rgba(239,68,68,0.4)'}`,
            borderRadius: '12px',
            padding: '0.6rem 0.8rem',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.5rem',
            boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
            zIndex: 200,
          }}
        >
          {toast.type === 'success' ? (
            <Check size={14} color="#10b981" style={{ flexShrink: 0, marginTop: '2px' }} />
          ) : (
            <X size={14} color="#ef4444" style={{ flexShrink: 0, marginTop: '2px' }} />
          )}
          <span style={{ fontSize: '0.74rem', fontWeight: 600, color: '#e2e8f0', lineHeight: 1.4 }}>
            {toast.msg}
          </span>
        </div>
      )}
    </div>
  );
};
