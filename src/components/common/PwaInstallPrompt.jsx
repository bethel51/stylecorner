import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Download, X, Sparkles, Share, PlusSquare } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

const DISMISS_STORAGE_KEY = 'pwa_prompt_dismissed_until';
const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const isPromptDismissed = () => {
  try {
    const sessionDismissed = sessionStorage.getItem('pwa_prompt_dismissed');
    if (sessionDismissed === 'true') return true;
    const until = Number(localStorage.getItem(DISMISS_STORAGE_KEY) || 0);
    return Number.isFinite(until) && until > Date.now();
  } catch {
    return false;
  }
};

const detectIosDevice = () => {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isAppleMobile = /iPhone|iPad|iPod/i.test(ua);
  const isIpadDesktop = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return isAppleMobile || isIpadDesktop;
};

export const PwaInstallPrompt = () => {
  const { isAuthenticated } = useAuth();
  const { isDark } = useTheme();
  const location = useLocation();
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [isIosGuide, setIsIosGuide] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;

    if (isStandalone) {
      setInstalled(true);
      return;
    }

    let iosTimer = null;

    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setIsIosGuide(false);
      if (!isPromptDismissed()) {
        setShowPrompt(true);
      }
    };

    const handleAppInstalled = () => {
      setInstalled(true);
      setShowPrompt(false);
      setDeferredPrompt(null);
      setIsIosGuide(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    if (detectIosDevice() && !isPromptDismissed()) {
      iosTimer = window.setTimeout(() => {
        setDeferredPrompt((current) => {
          if (!current) {
            setIsIosGuide(true);
            setShowPrompt(true);
          }
          return current;
        });
      }, 2500);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      if (iosTimer) window.clearTimeout(iosTimer);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setInstalled(true);
    }
    setDeferredPrompt(null);
    setShowPrompt(false);
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    try {
      sessionStorage.setItem('pwa_prompt_dismissed', 'true');
      localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now() + DISMISS_TTL_MS));
    } catch {
      // Ignore storage quota / privacy mode restrictions
    }
  };

  const pathname = location?.pathname || '';
  const hiddenRoute =
    pathname.startsWith('/admin') ||
    pathname.startsWith('/verify') ||
    pathname.startsWith('/payment');

  if (!showPrompt || installed || hiddenRoute || (!deferredPrompt && !isIosGuide)) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Install Style Corner App"
      style={{
        position: 'fixed',
        bottom: isAuthenticated
          ? 'calc(76px + env(safe-area-inset-bottom, 0px))'
          : 'max(16px, env(safe-area-inset-bottom, 0px))',
        left: '50%',
        transform: 'translateX(-50%)',
        width: 'calc(100% - 1.5rem)',
        maxWidth: '450px',
        background: isDark
          ? 'linear-gradient(135deg, #171717 0%, #0d0d0d 100%)'
          : 'linear-gradient(135deg, #ffffff 0%, #fcfbf7 100%)',
        border: isDark
          ? '1.5px solid rgba(212,175,55,0.45)'
          : '1.5px solid rgba(212,175,55,0.55)',
        borderRadius: '20px',
        padding: '0.9rem 1rem',
        boxShadow: isDark
          ? '0 16px 40px rgba(0,0,0,0.45)'
          : '0 16px 38px rgba(15,23,42,0.14)',
        zIndex: 1000,
        display: 'flex',
        flexDirection: isIosGuide ? 'column' : 'row',
        alignItems: isIosGuide ? 'stretch' : 'center',
        justifyContent: 'space-between',
        gap: '0.75rem',
        animation: 'slideUp 0.3s ease-out',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', width: '100%' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: 0 }}>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '12px',
              overflow: 'hidden',
              border: '1.5px solid rgba(245,185,66,0.45)',
              boxShadow: '0 4px 12px rgba(0,0,0,0.16)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <img
              src="/pwa-icon-192.png"
              alt="Style Corner App Icon"
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </div>

          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              <span
                style={{
                  fontFamily: 'Plus Jakarta Sans, sans-serif',
                  fontSize: '0.88rem',
                  fontWeight: 900,
                  color: isDark ? '#ffffff' : '#0f172a',
                }}
              >
                Style Corner App
              </span>
              <Sparkles size={12} color="#d4af37" />
            </div>
            <p
              style={{
                color: isDark ? '#a1a1aa' : '#64748b',
                fontSize: '0.73rem',
                margin: '0.1rem 0 0',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {isIosGuide
                ? 'Add to your iPhone Home Screen'
                : 'Install for 1-tap fullscreen access'}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
          {!isIosGuide && (
            <button
              type="button"
              onClick={handleInstallClick}
              style={{
                background: 'linear-gradient(135deg, #F5B942 0%, #d4af37 100%)',
                color: '#121212',
                border: 'none',
                borderRadius: '12px',
                padding: '0.55rem 0.85rem',
                fontFamily: 'Plus Jakarta Sans, sans-serif',
                fontWeight: 900,
                fontSize: '0.78rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                boxShadow: '0 4px 14px rgba(212,175,55,0.28)',
                touchAction: 'manipulation',
                WebkitTapHighlightColor: 'transparent',
              }}
            >
              <Download size={14} />
              <span>Install</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleDismiss}
            style={{
              background: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(15,23,42,0.06)',
              color: isDark ? '#9ca3af' : '#64748b',
              border: 'none',
              borderRadius: '50%',
              width: '34px',
              height: '34px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              touchAction: 'manipulation',
              WebkitTapHighlightColor: 'transparent',
              flexShrink: 0,
            }}
            aria-label="Dismiss install prompt"
            title="Dismiss"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {isIosGuide && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem',
            padding: '0.6rem 0.75rem',
            borderRadius: '12px',
            background: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(212,175,55,0.09)',
            border: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(212,175,55,0.22)',
            fontSize: '0.73rem',
            fontWeight: 700,
            color: isDark ? '#e2e8f0' : '#334155',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <span>1. Tap</span>
            <Share size={14} color="#d4af37" />
            <strong>Share</strong>
          </span>
          <span style={{ opacity: 0.45 }}>→</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <span>2.</span>
            <PlusSquare size={14} color="#d4af37" />
            <strong>Add to Home Screen</strong>
          </span>
        </div>
      )}
    </div>
  );
};
