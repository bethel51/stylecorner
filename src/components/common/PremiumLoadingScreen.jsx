import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

/**
 * STYLECORNER ATELIER – Premium Animated Luxury Loading Screen
 * 
 * Phases:
 * 1. Initial Appearance: Clean black background, emblem glows and fades in.
 * 2. Letter Scatter: STYLECORNER letters individually separate & scatter outward with rotation.
 * 3. Reassembly: Letters smoothly fly back into precise logo positions; particles converge.
 * 4. Final Reveal: Complete official emblem + StyleCorner + ATELIER lockup with subtle gold shimmer.
 * 5. Exit: Smooth cinematic fade-out revealing the application.
 */

// Letters of "StyleCorner" with individual scatter coordinates & styling
const LETTERS = [
  { char: 'S', color: '#FFFFFF', scatter: { x: -115, y: -65, rotate: -15, scale: 0.88 } },
  { char: 't', color: '#FFFFFF', scatter: { x: -75, y: 75, rotate: 12, scale: 0.92 } },
  { char: 'y', color: '#FFFFFF', scatter: { x: -135, y: 20, rotate: -18, scale: 0.85 } },
  { char: 'l', color: '#FFFFFF', scatter: { x: -40, y: -85, rotate: 8, scale: 1.05 } },
  { char: 'e', color: '#FFFFFF', scatter: { x: -20, y: 65, rotate: -12, scale: 0.95 } },
  { char: 'C', color: '#F5B942', scatter: { x: 30, y: -95, rotate: 14, scale: 1.05 } },
  { char: 'o', color: '#F5B942', scatter: { x: 75, y: 80, rotate: -10, scale: 0.9 } },
  { char: 'r', color: '#F5B942', scatter: { x: 105, y: -55, rotate: 16, scale: 0.92 } },
  { char: 'n', color: '#F5B942', scatter: { x: 65, y: 60, rotate: -12, scale: 0.96 } },
  { char: 'e', color: '#F5B942', scatter: { x: 135, y: -25, rotate: 14, scale: 0.88 } },
  { char: 'r', color: '#F5B942', scatter: { x: 120, y: 75, rotate: -15, scale: 0.9 } },
];

// Delicate golden luxury micro-particles
const PARTICLES = [
  { id: 1, x: -95, y: -65, size: 3, delay: 0.2 },
  { id: 2, x: 110, y: -80, size: 2.5, delay: 0.4 },
  { id: 3, x: -140, y: 35, size: 2, delay: 0.1 },
  { id: 4, x: 85, y: 85, size: 3.5, delay: 0.3 },
  { id: 5, x: -45, y: 105, size: 2.5, delay: 0.5 },
  { id: 6, x: 135, y: 30, size: 2, delay: 0.25 },
  { id: 7, x: -70, y: -110, size: 3, delay: 0.35 },
  { id: 8, x: 55, y: -115, size: 2.5, delay: 0.15 },
  { id: 9, x: -110, y: -30, size: 2, delay: 0.45 },
  { id: 10, x: 95, y: -20, size: 2.5, delay: 0.3 },
];

// Module-level in-memory flag:
// Resets to false whenever the web application initially loads or is refreshed.
// Remains true across all in-app route transitions, ensuring it does NOT replay when navigating between pages.
let hasPlayedInitialAppLoad = false;

export const PremiumLoadingScreen = () => {
  // Always plays when the application initially loads; does NOT replay on in-app page navigation
  const [isVisible, setIsVisible] = useState(!hasPlayedInitialAppLoad);
  const [phase, setPhase] = useState('initial'); // 'initial' | 'scatter' | 'reassemble' | 'reveal' | 'exit'
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  // Responsiveness listener
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Check reduced motion preference
  const prefersReducedMotion = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  useEffect(() => {
    if (hasPlayedInitialAppLoad) {
      setIsVisible(false);
      return;
    }

    // If user prefers reduced motion, fast-track cleanly
    if (prefersReducedMotion) {
      const timer = setTimeout(() => {
        handleComplete();
      }, 1200);
      return () => clearTimeout(timer);
    }

    // Phase 1 -> 2: Scatter letters after initial appearance (at 0.9s)
    const tScatter = setTimeout(() => {
      setPhase('scatter');
    }, 900);

    // Phase 2 -> 3: Reassemble letters back into position (at 2.1s)
    const tReassemble = setTimeout(() => {
      setPhase('reassemble');
    }, 2100);

    // Phase 3 -> 4: Final logo reveal with ATELIER & gold shimmer (at 3.1s)
    const tReveal = setTimeout(() => {
      setPhase('reveal');
    }, 3100);

    // Phase 4 -> 5: Smooth exit fade out (at 4.2s)
    const tExit = setTimeout(() => {
      setPhase('exit');
    }, 4200);

    // Unmount after exit completes (at 4.7s)
    const tComplete = setTimeout(() => {
      handleComplete();
    }, 4700);

    // Absolute fallback failsafe (5.2s max) to guarantee the screen never hangs
    const tFailsafe = setTimeout(() => {
      handleComplete();
    }, 5200);

    return () => {
      clearTimeout(tScatter);
      clearTimeout(tReassemble);
      clearTimeout(tReveal);
      clearTimeout(tExit);
      clearTimeout(tComplete);
      clearTimeout(tFailsafe);
    };
  }, [prefersReducedMotion]);

  const handleComplete = () => {
    hasPlayedInitialAppLoad = true;
    try {
      sessionStorage.removeItem('sc_intro_shown');
    } catch {}
    // Remove splash class so app can apply its own theme background
    document.body.classList.remove('splash-active');
    setIsVisible(false);
  };

  // Add/remove body class so CSS can force pitch-black behind the overlay
  useEffect(() => {
    if (isVisible) {
      document.body.classList.add('splash-active');
    } else {
      document.body.classList.remove('splash-active');
    }
    return () => {
      document.body.classList.remove('splash-active');
    };
  }, [isVisible]);

  if (!isVisible) return null;

  // Responsive scale factor for letter scatter vectors
  const scatterFactor = isMobile ? 0.58 : 1.0;

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          key="sc-loading-screen"
          initial={{ opacity: 1 }}
          animate={{
            opacity: phase === 'exit' ? 0 : 1,
            scale: phase === 'exit' ? 1.02 : 1,
          }}
          transition={{ duration: 0.55, ease: [0.4, 0, 0.2, 1] }}
          onAnimationComplete={() => {
            if (phase === 'exit') handleComplete();
          }}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            inset: 0,
            zIndex: 9999999,
            backgroundColor: '#07080b',
            background: '#07080b',
            minHeight: '100dvh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            pointerEvents: phase === 'exit' ? 'none' : 'auto',
            userSelect: 'none',
            WebkitUserSelect: 'none',
            WebkitOverflowScrolling: 'touch',
          }}
        >
          {/* Subtle Ambient Radial Gold Glow */}
          <div
            style={{
              position: 'absolute',
              width: '480px',
              height: '480px',
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(245,185,66,0.11) 0%, rgba(245,185,66,0.02) 45%, transparent 70%)',
              filter: 'blur(30px)',
              pointerEvents: 'none',
            }}
          />

          {/* Discreet Skip Button (for development or power users) */}
          <button
            onClick={handleComplete}
            aria-label="Skip intro animation"
            style={{
              position: 'absolute',
              top: 'calc(1.2rem + env(safe-area-inset-top, 0px))',
              right: '1.25rem',
              background: 'transparent',
              border: 'none',
              color: 'rgba(255, 255, 255, 0.3)',
              fontFamily: "'Plus Jakarta Sans', sans-serif",
              fontSize: '0.68rem',
              fontWeight: 700,
              letterSpacing: '0.15em',
              textTransform: 'uppercase',
              cursor: 'pointer',
              padding: '0.5rem 0.75rem',
              transition: 'color 0.2s ease',
              zIndex: 10,
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = 'rgba(245,185,66,0.85)')}
            onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255, 255, 255, 0.3)')}
          >
            Skip
          </button>

          {/* Golden Micro-Particles (Phases 2 & 3) */}
          <AnimatePresence>
            {(phase === 'scatter' || phase === 'reassemble') && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  pointerEvents: 'none',
                }}
              >
                {PARTICLES.map((p) => {
                  const isScattered = phase === 'scatter';
                  return (
                    <motion.div
                      key={p.id}
                      initial={{ opacity: 0, x: 0, y: 0, scale: 0 }}
                      animate={
                        isScattered
                          ? {
                              opacity: [0, 0.85, 0.55],
                              x: p.x * scatterFactor,
                              y: p.y * scatterFactor,
                              scale: 1,
                            }
                          : {
                              opacity: [0.55, 0.9, 0],
                              x: 0,
                              y: 0,
                              scale: 0.2,
                            }
                      }
                      transition={{
                        duration: isScattered ? 1.1 : 0.85,
                        delay: isScattered ? p.delay * 0.4 : 0,
                        ease: [0.25, 1, 0.5, 1],
                      }}
                      style={{
                        position: 'absolute',
                        width: `${p.size}px`,
                        height: `${p.size}px`,
                        borderRadius: '50%',
                        backgroundColor: '#F5B942',
                        boxShadow: '0 0 10px rgba(245, 185, 66, 0.9)',
                      }}
                    />
                  );
                })}
              </div>
            )}
          </AnimatePresence>

          {/* Central Logo Container */}
          <div
            style={{
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: isMobile ? '0.75rem' : '1.1rem',
              zIndex: 2,
            }}
          >
            {/* ── STYLECORNER EMBLEM ── */}
            <motion.div
              initial={{ opacity: 0, scale: 0.82 }}
              animate={
                phase === 'initial'
                  ? { opacity: 1, scale: 1 }
                  : phase === 'scatter'
                  ? { opacity: 0.65, scale: 0.94 }
                  : { opacity: 1, scale: 1 }
              }
              transition={{
                duration: 0.75,
                ease: [0.16, 1, 0.3, 1],
              }}
              style={{
                width: isMobile ? '52px' : '64px',
                height: isMobile ? '52px' : '64px',
                borderRadius: isMobile ? '16px' : '19px',
                backgroundColor: '#0c0e14',
                border: '1.5px solid rgba(245, 185, 66, 0.45)',
                boxShadow: '0 8px 32px rgba(0,0,0,0.6), 0 0 25px rgba(245, 185, 66, 0.25)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                flexShrink: 0,
                position: 'relative',
              }}
            >
              <img
                src="/pwa-icon-192.png"
                alt="StyleCorner Emblem"
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  display: 'block',
                }}
              />

              {/* Shimmer overlay across emblem in Phase 4 */}
              {phase === 'reveal' && (
                <motion.div
                  initial={{ x: '-100%' }}
                  animate={{ x: '160%' }}
                  transition={{ duration: 0.85, ease: 'easeInOut', delay: 0.15 }}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background: 'linear-gradient(105deg, transparent 20%, rgba(245,185,66,0.45) 50%, transparent 80%)',
                    pointerEvents: 'none',
                  }}
                />
              )}
            </motion.div>

            {/* ── WORDMARK & ATELIER SUBTITLE ── */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
              {/* Wordmark with 11 Individually Animated Letters */}
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'baseline',
                  fontFamily: "'Plus Jakarta Sans', -apple-system, sans-serif",
                  fontSize: isMobile ? '1.9rem' : '2.5rem',
                  fontWeight: 900,
                  letterSpacing: '-0.025em',
                  lineHeight: 1,
                  position: 'relative',
                  overflow: 'visible',
                }}
              >
                {LETTERS.map((item, index) => {
                  const isScattered = phase === 'scatter';
                  const isReassembled = phase === 'reassemble' || phase === 'reveal' || phase === 'exit';

                  return (
                    <motion.span
                      key={`${item.char}-${index}`}
                      initial={{ opacity: 0, y: 8, scale: 0.95 }}
                      animate={
                        phase === 'initial'
                          ? { opacity: 1, y: 0, scale: 1, x: 0, rotate: 0 }
                          : isScattered
                          ? {
                              opacity: item.scatter.scale < 0.9 ? 0.65 : 0.85,
                              x: item.scatter.x * scatterFactor,
                              y: item.scatter.y * scatterFactor,
                              rotate: item.scatter.rotate,
                              scale: item.scatter.scale,
                            }
                          : isReassembled
                          ? {
                              opacity: 1,
                              x: 0,
                              y: 0,
                              rotate: 0,
                              scale: 1,
                            }
                          : { opacity: 1, x: 0, y: 0, rotate: 0, scale: 1 }
                      }
                      transition={{
                        duration: isScattered ? 1.05 : 0.9,
                        delay: isScattered ? (index % 4) * 0.04 : 0,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      style={{
                        display: 'inline-block',
                        color: item.color,
                        textShadow:
                          item.color === '#F5B942'
                            ? '0 0 18px rgba(245, 185, 66, 0.45)'
                            : '0 0 16px rgba(255, 255, 255, 0.35)',
                        transformOrigin: 'center center',
                      }}
                    >
                      {item.char}
                    </motion.span>
                  );
                })}

                {/* Subtle Luxury Gold Shimmer across Wordmark (Phase 4) */}
                {phase === 'reveal' && (
                  <motion.div
                    initial={{ x: '-100%', opacity: 0 }}
                    animate={{ x: '180%', opacity: [0, 0.75, 0] }}
                    transition={{ duration: 0.9, ease: 'easeInOut', delay: 0.2 }}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      right: 0,
                      bottom: 0,
                      background: 'linear-gradient(110deg, transparent 20%, rgba(245,185,66,0.55) 50%, transparent 80%)',
                      pointerEvents: 'none',
                    }}
                  />
                )}
              </div>

              {/* Subtitle: "ATELIER" */}
              <motion.div
                initial={{ opacity: 0, y: 6, letterSpacing: '0.18em' }}
                animate={
                  phase === 'reveal' || phase === 'exit'
                    ? { opacity: 1, y: 0, letterSpacing: isMobile ? '0.24em' : '0.3em' }
                    : phase === 'initial'
                    ? { opacity: 0.5, y: 0, letterSpacing: isMobile ? '0.2em' : '0.26em' }
                    : { opacity: 0.15, y: 4, letterSpacing: '0.18em' }
                }
                transition={{
                  duration: 0.75,
                  ease: [0.16, 1, 0.3, 1],
                  delay: phase === 'reveal' ? 0.1 : 0,
                }}
                style={{
                  fontFamily: "'Space Grotesk', -apple-system, sans-serif",
                  fontSize: isMobile ? '0.72rem' : '0.84rem',
                  fontWeight: 800,
                  color: '#F5B942',
                  textTransform: 'uppercase',
                  marginTop: '0.35rem',
                  letterSpacing: isMobile ? '0.24em' : '0.3em',
                  textShadow: '0 0 12px rgba(245, 185, 66, 0.4)',
                }}
              >
                ATELIER
              </motion.div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
