import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTheme } from '../../context/ThemeContext';

/**
 * STYLECORNER ATELIER – Cinematic Landing Intro Motion Sequence
 *
 * Theme-responsive (Light Mode & Dark Mode synced with ThemeContext).
 * GPU-composited choreography:
 * 1. Initial Bloom: Emblem + centered wordmark arrive cleanly.
 * 2. Radial Scatter: Letters + micro-particles separate smoothly along balanced arcs.
 * 3. Magnetic Reassembly: Spring convergence back into crisp lockup.
 * 4. Luxury Reveal: Gold underline expansion + diagonal shimmer + ATELIER signature.
 * 5. Dissolve Exit: Smooth crossfade revealing the landing page.
 */

const LETTERS = [
  { char: 'S', isGold: false, scatter: { x: -112, y: -58, rotate: -14, scale: 0.88 } },
  { char: 't', isGold: false, scatter: { x: -72, y: 66, rotate: 11, scale: 0.92 } },
  { char: 'y', isGold: false, scatter: { x: -128, y: 18, rotate: -16, scale: 0.86 } },
  { char: 'l', isGold: false, scatter: { x: -38, y: -78, rotate: 7, scale: 1.04 } },
  { char: 'e', isGold: false, scatter: { x: -18, y: 58, rotate: -11, scale: 0.95 } },
  { char: 'C', isGold: true, scatter: { x: 28, y: -86, rotate: 13, scale: 1.05 } },
  { char: 'o', isGold: true, scatter: { x: 72, y: 74, rotate: -9, scale: 0.91 } },
  { char: 'r', isGold: true, scatter: { x: 102, y: -52, rotate: 15, scale: 0.93 } },
  { char: 'n', isGold: true, scatter: { x: 64, y: 54, rotate: -11, scale: 0.96 } },
  { char: 'e', isGold: true, scatter: { x: 128, y: -22, rotate: 13, scale: 0.88 } },
  { char: 'r', isGold: true, scatter: { x: 114, y: 68, rotate: -14, scale: 0.9 } },
];

const PARTICLES = [
  { id: 1, x: -96, y: -64, size: 3.5, delay: 0.04 },
  { id: 2, x: 112, y: -76, size: 3, delay: 0.08 },
  { id: 3, x: -136, y: 32, size: 2.5, delay: 0.02 },
  { id: 4, x: 88, y: 82, size: 4, delay: 0.06 },
  { id: 5, x: -44, y: 98, size: 3, delay: 0.1 },
  { id: 6, x: 132, y: 28, size: 2.5, delay: 0.05 },
  { id: 7, x: -68, y: -104, size: 3.2, delay: 0.07 },
  { id: 8, x: 54, y: -108, size: 3, delay: 0.03 },
  { id: 9, x: -106, y: -26, size: 2.5, delay: 0.09 },
  { id: 10, x: 96, y: -18, size: 3, delay: 0.06 },
];

// Plays once per page load/refresh on the landing page, never on in-app route back navigation.
let hasPlayedInitialAppLoad = false;

const SMOOTH_EASE = [0.22, 1, 0.36, 1];

export const PremiumLoadingScreen = () => {
  const { isDark } = useTheme();
  const [isVisible, setIsVisible] = useState(!hasPlayedInitialAppLoad);
  const [phase, setPhase] = useState('initial'); // 'initial' | 'scatter' | 'reassemble' | 'reveal' | 'exit'
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const prefersReducedMotion = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  const handleComplete = () => {
    hasPlayedInitialAppLoad = true;
    try {
      sessionStorage.removeItem('sc_intro_shown');
    } catch {}
    document.body.classList.remove('splash-active');
    setIsVisible(false);
  };

  useEffect(() => {
    if (hasPlayedInitialAppLoad) {
      setIsVisible(false);
      return;
    }

    if (prefersReducedMotion) {
      const timer = setTimeout(handleComplete, 650);
      return () => clearTimeout(timer);
    }

    // Silky, unhurried choreography where each phase finishes smoothly before the next
    const tScatter = setTimeout(() => setPhase('scatter'), 220);
    const tReassemble = setTimeout(() => setPhase('reassemble'), 820);
    const tReveal = setTimeout(() => setPhase('reveal'), 1340);
    const tExit = setTimeout(() => setPhase('exit'), 1920);
    const tComplete = setTimeout(handleComplete, 2320);
    const tFailsafe = setTimeout(handleComplete, 2600);

    return () => {
      clearTimeout(tScatter);
      clearTimeout(tReassemble);
      clearTimeout(tReveal);
      clearTimeout(tExit);
      clearTimeout(tComplete);
      clearTimeout(tFailsafe);
    };
  }, [prefersReducedMotion]);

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

  const scatterFactor = isMobile ? 0.56 : 1.0;

  // Dual Light / Dark luxury palette controlled by dashboard theme preference
  const palette = isDark
    ? {
        bg: 'radial-gradient(circle at 50% 44%, #10131e 0%, #07080b 72%)',
        bgFallback: '#07080b',
        aura: 'radial-gradient(circle, rgba(245,185,66,0.14) 0%, rgba(245,185,66,0.03) 48%, transparent 72%)',
        textPrimary: '#FFFFFF',
        gold: '#F5B942',
        goldShimmer: 'rgba(245, 185, 66, 0.58)',
        emblemBorder: 'rgba(245, 185, 66, 0.5)',
        emblemShadow: '0 14px 36px rgba(0,0,0,0.68), 0 0 28px rgba(245, 185, 66, 0.22)',
        particleBg: '#F5B942',
        particleGlow: '0 0 10px rgba(245, 185, 66, 0.85)',
        primaryTextShadow: '0 4px 18px rgba(255, 255, 255, 0.22)',
        goldTextShadow: '0 4px 20px rgba(245, 185, 66, 0.42)',
        subtitleColor: '#F5B942',
        lineGradient: 'linear-gradient(90deg, rgba(245,185,66,0.95) 0%, rgba(255,255,255,0.4) 65%, transparent 100%)',
        skipColor: 'rgba(255, 255, 255, 0.38)',
      }
    : {
        bg: 'radial-gradient(circle at 50% 44%, #ffffff 0%, #f8f7f2 68%, #f1efe7 100%)',
        bgFallback: '#ffffff',
        aura: 'radial-gradient(circle, rgba(217,154,30,0.16) 0%, rgba(217,154,30,0.04) 48%, transparent 72%)',
        textPrimary: '#0F172A',
        gold: '#C88A0B',
        goldShimmer: 'rgba(245, 185, 66, 0.72)',
        emblemBorder: 'rgba(200, 138, 11, 0.45)',
        emblemShadow: '0 16px 34px rgba(15,23,42,0.14), 0 0 24px rgba(245, 185, 66, 0.2)',
        particleBg: '#D99A1E',
        particleGlow: '0 0 8px rgba(217, 154, 30, 0.65)',
        primaryTextShadow: '0 4px 16px rgba(15, 23, 42, 0.08)',
        goldTextShadow: '0 4px 16px rgba(200, 138, 11, 0.24)',
        subtitleColor: '#A16D06',
        lineGradient: 'linear-gradient(90deg, #C88A0B 0%, rgba(15,23,42,0.28) 65%, transparent 100%)',
        skipColor: 'rgba(15, 23, 42, 0.42)',
      };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          key="sc-landing-intro"
          initial={{ opacity: 1 }}
          animate={{
            opacity: phase === 'exit' ? 0 : 1,
            scale: phase === 'exit' ? 1.022 : 1,
          }}
          transition={{ duration: 0.38, ease: SMOOTH_EASE }}
          onAnimationComplete={() => {
            if (phase === 'exit') handleComplete();
          }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999999,
            backgroundColor: palette.bgFallback,
            background: palette.bg,
            minHeight: '100dvh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            pointerEvents: phase === 'exit' ? 'none' : 'auto',
            userSelect: 'none',
            WebkitUserSelect: 'none',
            willChange: 'opacity, transform',
          }}
        >
          {/* Ambient Radial Aura (GPU pulse, zero CSS filter blur) */}
          <motion.div
            aria-hidden="true"
            animate={{
              scale: phase === 'reveal' ? [1, 1.08, 1] : 1,
              opacity: phase === 'scatter' ? 0.75 : 1,
            }}
            transition={{ duration: 0.9, ease: SMOOTH_EASE }}
            style={{
              position: 'absolute',
              width: isMobile ? '340px' : '500px',
              height: isMobile ? '340px' : '500px',
              borderRadius: '50%',
              background: palette.aura,
              pointerEvents: 'none',
              willChange: 'transform, opacity',
            }}
          />

          {/* Discreet Skip Control */}
          <button
            type="button"
            onClick={handleComplete}
            aria-label="Skip intro animation"
            style={{
              position: 'absolute',
              top: 'calc(1.2rem + env(safe-area-inset-top, 0px))',
              right: '1.25rem',
              background: 'transparent',
              border: 'none',
              color: palette.skipColor,
              fontFamily: "'Plus Jakarta Sans', sans-serif",
              fontSize: '0.68rem',
              fontWeight: 700,
              letterSpacing: '0.16em',
              textTransform: 'uppercase',
              cursor: 'pointer',
              padding: '0.5rem 0.75rem',
              transition: 'color 0.2s ease',
              zIndex: 10,
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = palette.gold)}
            onMouseLeave={(e) => (e.currentTarget.style.color = palette.skipColor)}
          >
            Skip
          </button>

          {/* Golden Micro-Particles */}
          <AnimatePresence>
            {(phase === 'scatter' || phase === 'reassemble') && (
              <div
                aria-hidden="true"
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
                              opacity: [0, 0.9, 0.65],
                              x: p.x * scatterFactor,
                              y: p.y * scatterFactor,
                              scale: 1,
                            }
                          : {
                              opacity: [0.65, 0.95, 0],
                              x: 0,
                              y: 0,
                              scale: 0.25,
                            }
                      }
                      transition={{
                        duration: isScattered ? 0.52 : 0.44,
                        delay: isScattered ? p.delay : 0,
                        ease: SMOOTH_EASE,
                      }}
                      style={{
                        position: 'absolute',
                        width: `${p.size}px`,
                        height: `${p.size}px`,
                        borderRadius: '50%',
                        backgroundColor: palette.particleBg,
                        boxShadow: palette.particleGlow,
                        willChange: 'transform, opacity',
                      }}
                    />
                  );
                })}
              </div>
            )}
          </AnimatePresence>

          {/* Central Logo Lockup */}
          <div
            style={{
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: isMobile ? '0.78rem' : '1.15rem',
              zIndex: 2,
            }}
          >
            {/* StyleCorner Emblem */}
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={
                phase === 'initial'
                  ? { opacity: 1, scale: 1 }
                  : phase === 'scatter'
                  ? { opacity: 0.85, scale: 0.95 }
                  : phase === 'reveal'
                  ? { opacity: 1, scale: [1, 1.045, 1] }
                  : { opacity: 1, scale: 1 }
              }
              transition={{
                duration: phase === 'reveal' ? 0.55 : 0.5,
                ease: SMOOTH_EASE,
              }}
              style={{
                width: isMobile ? '54px' : '66px',
                height: isMobile ? '54px' : '66px',
                borderRadius: isMobile ? '16px' : '20px',
                backgroundColor: '#0c0e14',
                border: `1.5px solid ${palette.emblemBorder}`,
                boxShadow: palette.emblemShadow,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                flexShrink: 0,
                position: 'relative',
                willChange: 'transform, opacity',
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

              {phase === 'reveal' && (
                <motion.div
                  initial={{ x: '-110%' }}
                  animate={{ x: '170%' }}
                  transition={{ duration: 0.65, ease: 'easeInOut', delay: 0.08 }}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background: `linear-gradient(108deg, transparent 20%, ${palette.goldShimmer} 50%, transparent 80%)`,
                    pointerEvents: 'none',
                  }}
                />
              )}
            </motion.div>

            {/* Wordmark + Underline + Atelier Signature */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'baseline',
                  fontFamily: "'Plus Jakarta Sans', -apple-system, sans-serif",
                  fontSize: isMobile ? '1.95rem' : '2.55rem',
                  fontWeight: 900,
                  letterSpacing: '-0.025em',
                  lineHeight: 1,
                  position: 'relative',
                  overflow: 'hidden',
                  padding: '2px 0',
                }}
              >
                {LETTERS.map((item, index) => {
                  const isScattered = phase === 'scatter';
                  const isConverged =
                    phase === 'reassemble' || phase === 'reveal' || phase === 'exit';

                  return (
                    <motion.span
                      key={`${item.char}-${index}`}
                      initial={{ opacity: 0, y: 10, scale: 0.94 }}
                      animate={
                        phase === 'initial'
                          ? { opacity: 1, y: 0, scale: 1, x: 0, rotate: 0 }
                          : isScattered
                          ? {
                              opacity: 0.82,
                              x: item.scatter.x * scatterFactor,
                              y: item.scatter.y * scatterFactor,
                              rotate: item.scatter.rotate,
                              scale: item.scatter.scale,
                            }
                          : isConverged
                          ? { opacity: 1, x: 0, y: 0, rotate: 0, scale: 1 }
                          : { opacity: 1, x: 0, y: 0, rotate: 0, scale: 1 }
                      }
                      transition={
                        isConverged
                          ? {
                              type: 'spring',
                              stiffness: 220,
                              damping: 22,
                              mass: 0.78,
                              delay: index * 0.014,
                            }
                          : {
                              duration: 0.54,
                              delay: (index % 4) * 0.025,
                              ease: SMOOTH_EASE,
                            }
                      }
                      style={{
                        display: 'inline-block',
                        color: item.isGold ? palette.gold : palette.textPrimary,
                        textShadow: item.isGold ? palette.goldTextShadow : palette.primaryTextShadow,
                        transformOrigin: 'center center',
                        willChange: 'transform, opacity',
                      }}
                    >
                      {item.char}
                    </motion.span>
                  );
                })}

                {phase === 'reveal' && (
                  <motion.div
                    initial={{ x: '-110%', opacity: 0 }}
                    animate={{ x: '175%', opacity: [0, 0.85, 0] }}
                    transition={{ duration: 0.68, ease: 'easeInOut', delay: 0.1 }}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      background: `linear-gradient(110deg, transparent 20%, ${palette.goldShimmer} 50%, transparent 80%)`,
                      pointerEvents: 'none',
                    }}
                  />
                )}
              </div>

              {/* Expanding Gold Hairline Accent */}
              <motion.div
                initial={{ scaleX: 0, opacity: 0 }}
                animate={
                  phase === 'reveal' || phase === 'exit'
                    ? { scaleX: 1, opacity: 1 }
                    : { scaleX: 0, opacity: 0 }
                }
                transition={{ duration: 0.45, ease: SMOOTH_EASE }}
                style={{
                  width: '100%',
                  height: '1.5px',
                  marginTop: '0.28rem',
                  transformOrigin: 'left center',
                  background: palette.lineGradient,
                  willChange: 'transform, opacity',
                }}
              />

              {/* ATELIER Subtitle (Transform + Opacity only for 60fps smoothness) */}
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={
                  phase === 'reveal' || phase === 'exit'
                    ? { opacity: 1, y: 0 }
                    : phase === 'initial'
                    ? { opacity: 0.45, y: 0 }
                    : { opacity: 0.12, y: 4 }
                }
                transition={{
                  duration: 0.48,
                  ease: SMOOTH_EASE,
                  delay: phase === 'reveal' ? 0.06 : 0,
                }}
                style={{
                  fontFamily: "'Space Grotesk', -apple-system, sans-serif",
                  fontSize: isMobile ? '0.72rem' : '0.84rem',
                  fontWeight: 800,
                  color: palette.subtitleColor,
                  textTransform: 'uppercase',
                  marginTop: '0.28rem',
                  letterSpacing: isMobile ? '0.24em' : '0.32em',
                  willChange: 'transform, opacity',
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
