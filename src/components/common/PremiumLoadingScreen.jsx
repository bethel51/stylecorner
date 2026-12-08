import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTheme } from '../../context/ThemeContext';
import { StyleCornerLoader } from './StyleCornerLoader';

// Module-level in-memory flag:
// Resets whenever the web app initially loads or is refreshed,
// and remains true across in-app route transitions.
let hasPlayedInitialAppLoad = false;

const HOLD_MS = 1220;
const FADE_MS = 280; // 1220 + 280 = 1500ms (1.5 seconds exact total experience)

export const PremiumLoadingScreen = () => {
  const { isDark } = useTheme();
  const [isVisible, setIsVisible] = useState(!hasPlayedInitialAppLoad);
  const [isExiting, setIsExiting] = useState(false);

  const prefersReducedMotion = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  const handleComplete = () => {
    hasPlayedInitialAppLoad = true;
    try {
      sessionStorage.removeItem('sc_intro_shown');
    } catch { }
    document.body.classList.remove('splash-active');
    setIsVisible(false);
  };

  useEffect(() => {
    if (hasPlayedInitialAppLoad) {
      setIsVisible(false);
      return;
    }

    if (prefersReducedMotion) {
      const tReduced = setTimeout(handleComplete, 650);
      return () => clearTimeout(tReduced);
    }

    const tExit = setTimeout(() => {
      setIsExiting(true);
    }, HOLD_MS);

    const tDone = setTimeout(() => {
      handleComplete();
    }, HOLD_MS + FADE_MS);

    return () => {
      clearTimeout(tExit);
      clearTimeout(tDone);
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

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          key="sc-loading-screen"
          initial={{ opacity: 1 }}
          animate={{
            opacity: isExiting ? 0 : 1,
            scale: isExiting ? 1.015 : 1,
          }}
          transition={{ duration: FADE_MS / 1000, ease: [0.22, 1, 0.36, 1] }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999999,
            background: isDark ? '#07080b' : '#ffffff',
            minHeight: '100dvh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            pointerEvents: isExiting ? 'none' : 'auto',
          }}
        >
          <StyleCornerLoader
            size="lg"
            label="StyleCorner"
            sublabel="ATELIER GROOMING & STYLING"
            showBar={true}
            durationMs={HOLD_MS}
            inline={true}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
};
