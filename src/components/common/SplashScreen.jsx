import React from 'react';
import { StyleCornerLoader } from './StyleCornerLoader';

export const SplashScreen = () => {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        minHeight: '100dvh',
        background: 'var(--color-bg, #07080b)',
        color: 'var(--color-text-primary, #ffffff)',
        zIndex: 5000,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding:
          'calc(1.25rem + env(safe-area-inset-top, 0px)) 1.25rem calc(1.25rem + env(safe-area-inset-bottom, 0px))',
        boxSizing: 'border-box',
        overscrollBehavior: 'contain',
        touchAction: 'none',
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
