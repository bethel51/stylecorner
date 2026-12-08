import React, { useEffect, useId } from 'react';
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
  const styleId = 'sc-circulating-loader-styles-v2';
  if (document.getElementById(styleId)) return;
  const old = document.getElementById('sc-circulating-loader-styles');
  if (old) old.remove();

  const style = document.createElement('style');
  style.id = styleId;
  style.textContent = `
    @keyframes scOrbitRotate {
      0% { transform: rotate(0deg); }
      100% { transform: rotate(360deg); }
    }
    @keyframes scOrbitCounter {
      0% { transform: rotate(360deg); }
      100% { transform: rotate(0deg); }
    }
    @keyframes scLogoBreathe {
      0%, 100% { transform: scale(1); }
      50% { transform: scale(1.035); }
    }
    @keyframes scBarGlideSmooth {
      0% { transform: translateX(-45%) scaleX(0.75); }
      50% { transform: translateX(75%) scaleX(1.1); }
      100% { transform: translateX(-45%) scaleX(0.75); }
    }
    @keyframes scBarFillDeterminate {
      0% { transform: scaleX(0.06); opacity: 0.85; }
      70% { transform: scaleX(0.86); opacity: 1; }
      100% { transform: scaleX(1); opacity: 1; }
    }
    @keyframes scCrispEnter {
      from { opacity: 0; transform: translateY(6px) scale(0.97); }
      to { opacity: 1; transform: translateY(0) scale(1); }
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
  const rOuter = 44.5;
  const circOuter = 2 * Math.PI * rOuter;
  const arcOuter = circOuter * 0.46;

  const rInnerTrack = 39.5;
  const circInner = 2 * Math.PI * rInnerTrack;
  const arcInner = circInner * 0.22;

  const trackColor = isDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(15, 23, 42, 0.08)';
  const startStop = isDark ? '#ffffff' : '#0f172a';
  const endStop = '#f5b942';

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
      }}
    >
      {/* Soft ambient aura behind the rotating ring */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: '6px',
          borderRadius: '50%',
          background: isDark
            ? 'radial-gradient(circle, rgba(245, 185, 66, 0.14) 0%, rgba(245, 185, 66, 0) 70%)'
            : 'radial-gradient(circle, rgba(245, 185, 66, 0.16) 0%, rgba(15, 23, 42, 0.03) 55%, rgba(255,255,255,0) 75%)',
          pointerEvents: 'none',
        }}
      />

      {/* Primary Smooth SVG Circulating Dual-Tone Comet Arc */}
      <svg
        viewBox="0 0 100 100"
        width={cfg.ring}
        height={cfg.ring}
        style={{
          position: 'absolute',
          inset: 0,
          animation: 'scOrbitRotate 0.88s linear infinite',
          willChange: 'transform',
        }}
      >
        <defs>
          <linearGradient id={`scRingGrad-${gradId}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={startStop} />
            <stop offset="52%" stopColor={endStop} />
            <stop offset="100%" stopColor="#d99a1e" />
          </linearGradient>
        </defs>
        <circle
          cx="50"
          cy="50"
          r={rOuter}
          fill="none"
          stroke={trackColor}
          strokeWidth="3.4"
        />
        <circle
          cx="50"
          cy="50"
          r={rOuter}
          fill="none"
          stroke={`url(#scRingGrad-${gradId})`}
          strokeWidth="4.4"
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
          animation: 'scOrbitCounter 1.7s linear infinite',
          willChange: 'transform',
          pointerEvents: 'none',
        }}
      >
        <circle
          cx="50"
          cy="50"
          r={rInnerTrack}
          fill="none"
          stroke="#f5b942"
          strokeWidth="1.6"
          strokeOpacity={isDark ? 0.36 : 0.42}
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
          background: isDark ? '#0f121b' : '#ffffff',
          border: isDark
            ? '1.5px solid rgba(245, 185, 66, 0.34)'
            : '1.5px solid rgba(245, 185, 66, 0.38)',
          boxShadow: isDark
            ? '0 10px 26px rgba(0, 0, 0, 0.58), inset 0 0 0 1px rgba(255,255,255,0.03)'
            : '0 8px 24px rgba(15, 23, 42, 0.08), inset 0 0 0 1px rgba(245,185,66,0.08)',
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
            border: '1px solid rgba(245, 185, 66, 0.48)',
            boxShadow: '0 3px 10px rgba(0, 0, 0, 0.28)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            animation: 'scLogoBreathe 1.5s ease-in-out infinite',
            willChange: 'transform',
          }}
        >
          <img
            src="/pwa-icon-192.png"
            alt="StyleCorner Logo"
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

  return (
    <div
      style={{
        minHeight: inline ? undefined : minHeight,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '0.85rem',
        padding: inline ? '0.9rem 0.5rem' : '2rem 1rem',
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
                letterSpacing: '0.18em',
                textTransform: 'uppercase',
                color: isDark ? '#94a3b8' : '#64748b',
                lineHeight: 1.35,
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
            width: `${cfg.barWidth}px`,
            height: '4px',
            borderRadius: '999px',
            background: isDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(15, 23, 42, 0.08)',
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
                animation: 'scBarGlideSmooth 1.35s ease-in-out infinite',
                willChange: 'transform',
              }}
            />
          )}
        </div>
      )}
    </div>
  );
};
