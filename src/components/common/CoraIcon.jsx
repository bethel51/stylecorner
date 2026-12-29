import React from 'react';

export const CoraIcon = ({ size = 20, radius = '7px', border = '1px solid rgba(245, 185, 66, 0.55)', style = {} }) => (
  <span
    aria-hidden="true"
    style={{
      width: `${size}px`,
      height: `${size}px`,
      borderRadius: radius,
      overflow: 'hidden',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
      background: '#fdf8ef',
      border,
      boxSizing: 'border-box',
      ...style,
    }}
  >
    <img
      src="/images/cora-avatar.jpg"
      alt="CORA"
      style={{
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        display: 'block',
      }}
    />
  </span>
);
