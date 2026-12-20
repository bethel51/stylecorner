import React, { useState, useEffect, useRef } from 'react';
import { optimizeImageUrl } from '../../utils/imageOptimizer';

export const OptimizedImage = ({
  src,
  alt = '',
  className = '',
  style = {},
  onClick,
  onMouseEnter,
  onMouseLeave,
  loading = 'lazy',
  fetchPriority,
  optimizeWidth = 600,
  fallbackSrc,
}) => {
  const optimizedSrc = optimizeImageUrl(src, optimizeWidth);
  const imgRef = useRef(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  // Immediately mark cached images as loaded with zero skeleton/opacity delay
  useEffect(() => {
    setHasError(false);
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setIsLoaded(true);
    } else {
      setIsLoaded(false);
    }
  }, [optimizedSrc]);

  const handleLoad = () => {
    setIsLoaded(true);
  };

  const handleError = () => {
    setHasError(true);
    setIsLoaded(true);
  };

  const defaultStyle = {
    position: 'relative',
    overflow: 'hidden',
    ...style,
  };

  const DEFAULT_FALLBACK = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 100 100'><rect width='100%' height='100%' fill='%23151822'/><circle cx='50' cy='50' r='20' fill='%23222736'/></svg>";

  const displaySrc = hasError
    ? (fallbackSrc || DEFAULT_FALLBACK)
    : optimizedSrc;

  return (
    <div
      className={`optimized-image-wrapper ${isLoaded ? 'is-loaded' : 'is-loading'} ${className}`}
      style={defaultStyle}
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {!isLoaded && <div className="image-skeleton-shimmer" />}
      <img
        ref={imgRef}
        src={displaySrc}
        alt={alt}
        loading={loading}
        fetchPriority={fetchPriority}
        decoding="async"
        onLoad={handleLoad}
        onError={handleError}
        style={{
          width: '100%',
          height: '100%',
          objectFit: style.objectFit || 'cover',
          opacity: isLoaded ? 1 : 0,
          transition: isLoaded ? 'opacity 0.16s ease-out' : 'none',
          display: 'block',
        }}
      />
    </div>
  );
};
