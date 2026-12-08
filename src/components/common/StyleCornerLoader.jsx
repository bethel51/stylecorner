import React, { useEffect } from 'react';

const SIZES = {
  sm: { box: 44, radius: 12, innerRadius: 10, pad: 2, labelSize: '0.72rem', subSize: '0.64rem' },
  md: { box: 60, radius: 16, innerRadius: 13.5, pad: 2.5, labelSize: '0.8rem', subSize: '0.7rem' },
  lg: { box: 78, radius: 20, innerRadius: 17, pad: 3, labelSize: '0.96rem', subSize: '0.76rem' },
};

const ensureLoaderStyles = () => {
  if (typeof document === 'undefined') return;
  const styleId = 'sc-square-loader-styles';
  if (document.getElementById(styleId)) return;
  const style = document.createElement('style');
  style.id = styleId;
  style.textContent = `
    @keyframes scSquareSweep {
      0% { transform: rotate(0deg); }
      100% { transform: rotate(360deg); }
    }
    @keyframes scSquareBreath {
      0%, 100% { transform: scale(1); }
      50% { transform: scale(1.03); }
    }
    @keyframes scShimmerLine {
      0% { transform: translateX(-110%); }
      100% { transform: translateX(220%); }
    }
    @keyframes scFadeCrisp {
      from { opacity: 0; transform: translateY(4px); }
      to { opacity: 1; transform: translateY(0); }
    }
  `;
  document.head.appendChild(style);
};

export const StyleCornerSquareEmblem = ({ size = 'md' }) => {
  useEffect(() => {
    ensureLoaderStyles();
  }, []);

  const cfg = SIZES[size] || SIZES.md;

  return (
    <div
      style={{
        position: 'relative',
        width: `${cfg.box}px`,
        height: `${cfg.box}px`,
        borderRadius: `${cfg.radius}px`,
        padding: `${cfg.pad}px`,
        overflow: 'hidden',
        background: 'rgba(245, 185, 66, 0.18)',
        boxShadow: '0 10px 28px rgba(0, 0, 0, 0.35), 0 0 0 1px rgba(245, 185, 66, 0.28)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        animation: 'scSquareBreath 1.8s ease-in-out infinite',
        willChange: 'transform',
      }}
    >
      {/* Crisp 60fps Gold Conic Orbit Sweep */}
      <div
        style={{
          position: 'absolute',
          inset: '-60%',
          background:
            'conic-gradient(from 0deg, transparent 0deg 220deg, rgba(245,185,66,0.45) 275deg, #f5b942 330deg, #fff3c4 360deg)',
          animation: 'scSquareSweep 0.95s linear infinite',
          willChange: 'transform',
          pointerEvents: 'none',
        }}
      />

      {/* Obsidian Black Squared Emblem Frame */}
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          width: '100%',
          height: '100%',
          borderRadius: `${cfg.innerRadius}px`,
          background: '#07080b',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <img
          src="/pwa-icon-192.png"
          alt="StyleCorner"
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
            imageRendering: 'auto',
          }}
        />
      </div>
    </div>
  );
};

export const StyleCornerLoader = ({
  size = 'md',
  label = '',
  sublabel = '',
  showBar = true,
  minHeight = '60vh',
  inline = false,
}) => {
  useEffect(() => {
    ensureLoaderStyles();
  }, []);

  const cfg = SIZES[size] || SIZES.md;

  return (
    <div
      style={{
        minHeight: inline ? undefined : minHeight,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '0.85rem',
        padding: inline ? '0.5rem 0' : '2rem 1rem',
        animation: 'scFadeCrisp 0.14s ease-out',
        willChange: 'opacity, transform',
      }}
    >
      <StyleCornerSquareEmblem size={size} />

      {(label || sublabel) && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.2rem', textAlign: 'center' }}>
          {label && (
            <span
              style={{
                fontFamily: 'Plus Jakarta Sans, sans-serif',
                fontSize: cfg.labelSize,
                fontWeight: 900,
                letterSpacing: '0.14em',
                textTransform: 'uppercase',
                color: 'var(--color-text-primary, #ffffff)',
                lineHeight: 1.2,
              }}
            >
              {label}
            </span>
          )}
          {sublabel && (
            <span
              style={{
                fontFamily: 'Plus Jakarta Sans, sans-serif',
                fontSize: cfg.subSize,
                fontWeight: 600,
                letterSpacing: '0.03em',
                color: 'var(--color-text-secondary, #94a3b8)',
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
            width: '56px',
            height: '3px',
            borderRadius: '999px',
            background: 'rgba(245, 185, 66, 0.16)',
            overflow: 'hidden',
            position: 'relative',
          }}
        >
          <div
            style={{
              width: '55%',
              height: '100%',
              borderRadius: '999px',
              background: 'linear-gradient(90deg, transparent, #f5b942, transparent)',
              animation: 'scShimmerLine 0.85s ease-in-out infinite',
              willChange: 'transform',
            }}
          />
        </div>
      )}
    </div>
  );
};

export default StyleCornerLoader;
