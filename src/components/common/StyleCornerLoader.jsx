import React, { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTheme } from '../../context/ThemeContext';

const SIZES = {
  sm: {
    ring: 76,
    innerCircle: 56,
    logo: 38,
    logoRadius: 11,
    titleSize: '0.98rem',
    subSize: '0.62rem',
    barWidth: 118,
  },
  md: {
    ring: 100,
    innerCircle: 76,
    logo: 52,
    logoRadius: 15,
    titleSize: '1.22rem',
    subSize: '0.68rem',
    barWidth: 154,
  },
  lg: {
    ring: 120,
    innerCircle: 92,
    logo: 62,
    logoRadius: 17,
    titleSize: '1.42rem',
    subSize: '0.74rem',
    barWidth: 184,
  },
};

const ensureLoaderStyles = () => {
  if (typeof document === 'undefined') return;
  const styleId = 'sc-circulating-loader-styles-v3';
  if (document.getElementById(styleId)) return;
  ['sc-circulating-loader-styles', 'sc-circulating-loader-styles-v2'].forEach((id) => {
    const old = document.getElementById(id);
    if (old) old.remove();
  });

  const style = document.createElement('style');
  style.id = styleId;
  style.textContent = `
    @keyframes scOrbitRotate {
      0% { transform: rotate3d(0, 0, 1, 0deg); }
      100% { transform: rotate3d(0, 0, 1, 360deg); }
    }
    @keyframes scOrbitCounter {
      0% { transform: rotate3d(0, 0, 1, 360deg); }
      100% { transform: rotate3d(0, 0, 1, 0deg); }
    }
    @keyframes scLogoBreathe {
      0%, 100% { transform: translateZ(0) scale(1); }
      50% { transform: translateZ(0) scale(1.028); }
    }
    @keyframes scBarGlideSmooth {
      0% { transform: translate3d(-55%, 0, 0) scaleX(0.7); }
      50% { transform: translate3d(85%, 0, 0) scaleX(1.05); }
      100% { transform: translate3d(-55%, 0, 0) scaleX(0.7); }
    }
    @keyframes scBarFillDeterminate {
      0% { transform: scaleX(0.06) translateZ(0); opacity: 0.85; }
      70% { transform: scaleX(0.86) translateZ(0); opacity: 1; }
      100% { transform: scaleX(1) translateZ(0); opacity: 1; }
    }
    @keyframes scCrispEnter {
      from { opacity: 0; transform: translate3d(0, 5px, 0) scale(0.98); }
      to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
    }
  `;
  document.head.appendChild(style);
};

export const StyleCornerSquareEmblem = ({ size = 'md' }) => {
  const { isDark } = useTheme();
  const gradId = useId().replace(/:/g, '');

  useEffect(() => {
    ensureLoaderStyles();
  }, []);

  const cfg = SIZES[size] || SIZES.md;
  const rOuter = 46.2;
  const circOuter = 2 * Math.PI * rOuter;
  const arcOuter = circOuter * 0.42;

  const rInnerTrack = 42.2;
  const circInner = 2 * Math.PI * rInnerTrack;
  const arcInner = circInner * 0.18;

  const trackColor = isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(15, 23, 42, 0.06)';
  const startStop = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.08)';
  const midStop = '#f5b942';
  const endStop = isDark ? '#ffffff' : '#0f172a';

  return (
    <div
      style={{
        position: 'relative',
        width: `${cfg.ring}px`,
        height: `${cfg.ring}px`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        transform: 'translateZ(0)',
      }}
    >
      {/* Subtle ambient glow behind the ring */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: '10px',
          borderRadius: '50%',
          background: isDark
            ? 'radial-gradient(circle, rgba(245, 185, 66, 0.1) 0%, rgba(245, 185, 66, 0) 72%)'
            : 'radial-gradient(circle, rgba(245, 185, 66, 0.12) 0%, rgba(255,255,255,0) 74%)',
          pointerEvents: 'none',
        }}
      />

      {/* Primary Smooth Thin SVG Circulating Arc */}
      <svg
        viewBox="0 0 100 100"
        width={cfg.ring}
        height={cfg.ring}
        style={{
          position: 'absolute',
          inset: 0,
          animation: 'scOrbitRotate 0.96s linear infinite',
          willChange: 'transform',
          backfaceVisibility: 'hidden',
        }}
      >
        <defs>
          <linearGradient id={`scRingGrad-${gradId}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={startStop} />
            <stop offset="48%" stopColor={midStop} />
            <stop offset="100%" stopColor={endStop} />
          </linearGradient>
        </defs>
        <circle
          cx="50"
          cy="50"
          r={rOuter}
          fill="none"
          stroke={trackColor}
          strokeWidth="1.35"
        />
        <circle
          cx="50"
          cy="50"
          r={rOuter}
          fill="none"
          stroke={`url(#scRingGrad-${gradId})`}
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeDasharray={`${arcOuter} ${circOuter}`}
        />
      </svg>

      {/* Delicate Counter-Rotating Inner Hairline Shimmer Arc */}
      <svg
        viewBox="0 0 100 100"
        width={cfg.ring}
        height={cfg.ring}
        style={{
          position: 'absolute',
          inset: 0,
          animation: 'scOrbitCounter 2.1s linear infinite',
          willChange: 'transform',
          backfaceVisibility: 'hidden',
          pointerEvents: 'none',
        }}
      >
        <circle
          cx="50"
          cy="50"
          r={rInnerTrack}
          fill="none"
          stroke="#f5b942"
          strokeWidth="1"
          strokeOpacity={isDark ? 0.3 : 0.36}
          strokeLinecap="round"
          strokeDasharray={`${arcInner} ${circInner}`}
        />
      </svg>

      {/* Inner Floating Medallion Holding Sharp Black & Gold Squared StyleCorner Logo */}
      <div
        style={{
          width: `${cfg.innerCircle}px`,
          height: `${cfg.innerCircle}px`,
          borderRadius: '50%',
          background: isDark ? '#0e111a' : '#ffffff',
          border: isDark
            ? '1px solid rgba(245, 185, 66, 0.22)'
            : '1px solid rgba(245, 185, 66, 0.28)',
          boxShadow: isDark
            ? '0 6px 18px rgba(0, 0, 0, 0.45)'
            : '0 6px 18px rgba(15, 23, 42, 0.06)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1,
        }}
      >
        <div
          style={{
            width: `${cfg.logo}px`,
            height: `${cfg.logo}px`,
            borderRadius: `${cfg.logoRadius}px`,
            background: '#07080b',
            overflow: 'hidden',
            border: '1px solid rgba(245, 185, 66, 0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            animation: 'scLogoBreathe 2s ease-in-out infinite',
            willChange: 'transform',
            backfaceVisibility: 'hidden',
          }}
        >
          <img
            src="/pwa-icon-192.png"
            alt="StyleCorner Logo"
            decoding="async"
            loading="eager"
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: 'block',
            }}
          />
        </div>
      </div>
    </div>
  );
};

export const StyleCornerLoader = ({
  size = 'md',
  label = 'StyleCorner',
  sublabel = 'ATELIER GROOMING & STYLING',
  showBar = true,
  durationMs = null,
  minHeight = '60vh',
  inline = false,
}) => {
  const { isDark } = useTheme();

  useEffect(() => {
    ensureLoaderStyles();
  }, []);

  const cfg = SIZES[size] || SIZES.md;
  const isDefaultBrand = !label || label === 'StyleCorner' || label === 'Style Corner';
  const isDeterminate = typeof durationMs === 'number' && durationMs > 0;
  const mobileSafeMinHeight =
    typeof minHeight === 'string' && minHeight.endsWith('vh') && !minHeight.endsWith('dvh')
      ? minHeight.replace(/vh$/, 'dvh')
      : minHeight;

  return (
    <div
      style={{
        width: '100%',
        maxWidth: 'min(92vw, 360px)',
        margin: '0 auto',
        boxSizing: 'border-box',
        minHeight: inline ? undefined : mobileSafeMinHeight,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '0.8rem',
        padding: inline ? '0.85rem 0.75rem' : '1.5rem 1rem',
        animation: 'scCrispEnter 0.2s cubic-bezier(0.22, 1, 0.36, 1)',
        willChange: 'opacity, transform',
      }}
    >
      <StyleCornerSquareEmblem size={size} />

      {(label || sublabel) && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.3rem',
            textAlign: 'center',
            marginTop: '0.1rem',
          }}
        >
          {label && (
            <div
              style={{
                fontFamily: 'Plus Jakarta Sans, sans-serif',
                fontSize: cfg.titleSize,
                fontWeight: 900,
                letterSpacing: '-0.025em',
                color: isDark ? '#ffffff' : '#0f172a',
                lineHeight: 1.15,
              }}
            >
              {isDefaultBrand ? (
                <>
                  Style<span style={{ color: '#f5b942' }}>Corner</span>
                </>
              ) : (
                label
              )}
            </div>
          )}

          {sublabel && (
            <span
              style={{
                fontFamily: 'Plus Jakarta Sans, sans-serif',
                fontSize: cfg.subSize,
                fontWeight: 700,
                letterSpacing: '0.11em',
                textTransform: 'uppercase',
                color: isDark ? '#94a3b8' : '#64748b',
                lineHeight: 1.45,
                maxWidth: 'min(82vw, 290px)',
                padding: '0 0.25rem',
                overflowWrap: 'anywhere',
                wordBreak: 'break-word',
              }}
            >
              {sublabel}
            </span>
          )}
        </div>
      )}

      {showBar && (
        <div
          style={{
            width: `min(68vw, ${cfg.barWidth}px)`,
            height: '2.5px',
            borderRadius: '999px',
            background: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.07)',
            overflow: 'hidden',
            position: 'relative',
            marginTop: '0.15rem',
          }}
        >
          {isDeterminate ? (
            <div
              style={{
                width: '100%',
                height: '100%',
                borderRadius: '999px',
                transformOrigin: 'left center',
                background: isDark
                  ? 'linear-gradient(90deg, rgba(255,255,255,0.92) 0%, #f5b942 58%, #e0a32d 100%)'
                  : 'linear-gradient(90deg, #0f172a 0%, #c8930a 54%, #f5b942 100%)',
                animation: `scBarFillDeterminate ${durationMs}ms cubic-bezier(0.22, 1, 0.36, 1) forwards`,
                willChange: 'transform, opacity',
                backfaceVisibility: 'hidden',
              }}
            />
          ) : (
            <div
              style={{
                width: '52%',
                height: '100%',
                borderRadius: '999px',
                background: isDark
                  ? 'linear-gradient(90deg, rgba(255,255,255,0.88) 0%, #f5b942 58%, #e0a32d 100%)'
                  : 'linear-gradient(90deg, #0f172a 0%, #c8930a 54%, #f5b942 100%)',
                animation: 'scBarGlideSmooth 1.65s cubic-bezier(0.4, 0, 0.2, 1) infinite',
                willChange: 'transform',
                backfaceVisibility: 'hidden',
              }}
            />
          )}
        </div>
      )}
    </div>
  );
};

export const StyleCornerLoadingOverlay = ({
  visible = false,
  label = 'StyleCorner',
  sublabel = 'Please wait...',
  durationMs = 1650,
  size = 'lg',
}) => {
  const { isDark } = useTheme();
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 640 : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onResize = () => setIsMobileViewport(window.innerWidth <= 640);
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!visible || typeof document === 'undefined') return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [visible]);

  if (!visible || typeof document === 'undefined') return null;

  const effectiveSize = isMobileViewport && size === 'lg' ? 'md' : size;

  return createPortal(
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        maxWidth: '100vw',
        height: '100dvh',
        maxHeight: '100dvh',
        overflow: 'hidden',
        zIndex: 999995,
        background: isDark ? 'rgba(7, 8, 11, 0.94)' : 'rgba(248, 249, 252, 0.96)',
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding:
          'calc(1.25rem + env(safe-area-inset-top, 0px)) 1rem calc(1.25rem + env(safe-area-inset-bottom, 0px))',
        boxSizing: 'border-box',
        overscrollBehavior: 'contain',
        touchAction: 'none',
      }}
    >
      <StyleCornerLoader
        size={effectiveSize}
        label={label}
        sublabel={sublabel}
        showBar={true}
        durationMs={durationMs}
        inline={true}
      />
    </div>,
    document.body
  );
};
