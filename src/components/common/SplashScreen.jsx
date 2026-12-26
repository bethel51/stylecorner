import React from 'react';
import { StyleCornerLoader } from './StyleCornerLoader';

export const SplashScreen = () => {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'var(--color-bg, #07080b)',
        color: 'var(--color-text-primary, #ffffff)',
        zIndex: 5000,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2rem',
        textAlign: 'center',
      }}
    >
      <StyleCornerLoader
        size="lg"
        label="StyleCorner"
        sublabel="Atelier Grooming & Styling"
        showBar={true}
        durationMs={1650}
        inline={true}
      />
    </div>
  );
};
