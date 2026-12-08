import React, { useEffect, useId } from 'react';
import { useTheme } from '../../context/ThemeContext';

const SIZES = {
  sm: {
    ring: 72,
    innerCircle: 54,
    logo: 36,
    logoRadius: 10,
    titleSize: '0.96rem',
    subSize: '0.62rem',
    barWidth: 112,
  },
  md: {
    ring: 96,
    innerCircle: 74,
    logo: 50,
    logoRadius: 14,
    titleSize: '1.18rem',
    subSize: '0.68rem',
    barWidth: 146,
  },
  lg: {
    ring: 112,
    innerCircle: 86,
    logo: 58,
    logoRadius: 16,
    titleSize: '1.35rem',
    subSize: '0.74rem',
    barWidth: 168,
  },
};

const ensureLoaderStyles = () => {
  if (typeof document === 'undefined') return;
  const styleId = 'sc-circulating-loader-styles';
  if (document.getElementById(styleId)) return;
  const style = document.createElement('style');
  style.id = styleId;
  style.textContent = `
    @keyframes scOrbitRotate {
      0% { transform: rotate(0deg); }
      100% { transform: rotate(360deg); }
    }
    @keyframes scBarCirculate {
      0% { transform: translateX(-100%); }
      50% { transform: translateX(65%); }
      100% { transform: translateX(220%); }
    }
    @keyframes scCrispEnter {
      from { opacity: 0; transform: translateY(4px) scale(0.985); }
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
  const r = 44;
  const circumference = 2 * Math.PI * r;
  const arcLength = circumference * 0.44;
  const trackColor = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(15, 23, 42, 0.1)';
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
      {/* Smooth SVG Circulating Ring (matches reference dual-tone circulating arc) */}
      <svg
        viewBox="0 0 100 100"
        width={cfg.ring}
        height={cfg.ring}
        style={{
          position: 'absolute',
          inset: 0,
          animation: 'scOrbitRotate 0.95s linear infinite',
          willChange: 'transform',
        }}
      >
        <defs>
          <linearGradient id={`scRingGrad-${gradId}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={startStop} />
            <stop offset="48%" stopColor={endStop} />
            <stop offset="100%" stopColor="#e0a32d" />
          </linearGradient>
        </defs>
        {/* Subtle Static Track */}
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={trackColor}
          strokeWidth="3.5"
        />
        {/* Rotating Dual-Tone Arc */}
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={`url(#scRingGrad-${gradId})`}
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeDasharray={`${arcLength} ${circumference}`}
        />
      </svg>

      {/* Inner Framed Disc Holding the Sharp Black & Gold Squared StyleCorner Logo */}
      <div
        style={{
          width: `${cfg.innerCircle}px`,
          height: `${cfg.innerCircle}px`,
          borderRadius: '50%',
          background: isDark ? '#111420' : '#ffffff',
          border: isDark ? '1.5px solid rgba(245, 185, 66, 0.28)' : '1.5px solid rgba(245, 185, 66, 0.35)',
          boxShadow: isDark
            ? '0 4px 16px rgba(0, 0, 0, 0.45)'
            : '0 4px 16px rgba(15, 23, 42, 0.08)',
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
            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.25)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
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
  minHeight = '60vh',
  inline = false,
}) => {
  const { isDark } = useTheme();

  useEffect(() => {
    ensureLoaderStyles();
  }, []);

  const cfg = SIZES[size] || SIZES.md;
  const isDefaultBrand = !label || label === 'StyleCorner' || label === 'Style Corner';

  return (
    <div
      style={{
        minHeight: inline ? undefined : minHeight,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '0.8rem',
        padding: inline ? '1rem 0.5rem' : '2rem 1rem',
        animation: 'scCrispEnter 0.14s ease-out',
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
            gap: '0.28rem',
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
                letterSpacing: '-0.02em',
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
                letterSpacing: '0.16em',
                textTransform: 'uppercase',
                color: isDark ? '#94a3b8' : '#64748b',
                lineHeight: 1.3,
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
            height: '3.5px',
            borderRadius: '999px',
            background: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(15, 23, 42, 0.1)',
            overflow: 'hidden',
            position: 'relative',
            marginTop: '0.15rem',
          }}
        >
          <div
            style={{
              width: '55%',
              height: '100%',
              borderRadius: '999px',
              background: isDark
                ? 'linear-gradient(90deg, rgba(255,255,255,0.85) 0%, #f5b942 60%, #e0a32d 100%)'
                : 'linear-gradient(90deg, #0f172a 0%, #c8930a 55%, #f5b942 100%)',
              animation: 'scBarCirculate 1.15s ease-in-out infinite',
              willChange: 'transform',
            }}
          />
        </div>
      )}
    </div>
  );
};

export default StyleCornerLoader;
