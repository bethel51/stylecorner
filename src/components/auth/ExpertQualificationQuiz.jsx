import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ShieldCheck,
  Sparkles,
  Clock,
  Award,
  AlertCircle,
  Scissors,
  CheckCircle2,
  MapPin,
  Home,
  Building2,
  Star,
  Briefcase,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

const EXPERIENCE_OPTIONS = [
  {
    id: 'rising_under_1',
    title: 'Rising Talent (Under 1 Year)',
    desc: 'Freshly trained or building speed with neat finishing and clean tools.',
    qualifies: true,
    Icon: Sparkles,
    accent: '#60a5fa',
  },
  {
    id: 'pro_1_3',
    title: 'Established Specialist (1 – 3 Years)',
    desc: 'Consistent bookings, strong client retention, and confident speed.',
    qualifies: true,
    Icon: Briefcase,
    accent: '#10b981',
  },
  {
    id: 'senior_3_5',
    title: 'Senior Stylist / Pro (3 – 5 Years)',
    desc: 'Seasoned craftsperson with curated portfolio work and premium service.',
    qualifies: true,
    Icon: Award,
    accent: '#f5b942',
  },
  {
    id: 'master_5_plus',
    title: 'Master Craftsman (5+ Years)',
    desc: 'Veteran specialist handling VIP, bridal, and bespoke signature looks.',
    qualifies: true,
    Icon: Star,
    accent: '#a855f7',
  },
];

const WORK_SETUP_OPTIONS = [
  {
    id: 'studio_only',
    title: 'Dedicated Salon / Studio Suite',
    desc: 'Clients visit my physical salon or studio address for appointments.',
    qualifies: true,
    Icon: Building2,
    accent: '#f5b942',
  },
  {
    id: 'home_mobile',
    title: 'Mobile / Home Service Expert',
    desc: 'I travel to verified client homes and hotels with my portable kit.',
    qualifies: true,
    Icon: Home,
    accent: '#3b82f6',
  },
  {
    id: 'hybrid_both',
    title: 'Both Studio & VIP Home Visits',
    desc: 'Flexible — clients can book my studio or request home call-outs.',
    qualifies: true,
    Icon: MapPin,
    accent: '#10b981',
  },
];

const STANDARDS_OPTIONS = [
  {
    id: 'punctual_studio',
    title: '100% Punctual & Sanitized Studio',
    desc: 'I accept paid requests promptly, prepare clean tools, and honor appointment times.',
    qualifies: true,
    Icon: ShieldCheck,
    accent: '#10b981',
  },
  {
    id: 'reliable_pro',
    title: 'Clear Communication & Consistent Finish',
    desc: 'I confirm details early via StyleCorner chat and deliver photo-accurate results.',
    qualifies: true,
    Icon: Clock,
    accent: '#f5b942',
  },
  {
    id: 'committed_talent',
    title: 'Fair Pricing & Atelier Hospitality',
    desc: 'I treat every StyleCorner client with respect and zero hidden surprise fees.',
    qualifies: true,
    Icon: Award,
    accent: '#60a5fa',
  },
  {
    id: 'inconsistent',
    title: 'I often cancel or miss bookings',
    desc: 'I prefer not to commit to confirmed schedules or client chat updates.',
    qualifies: false,
    feedback:
      'StyleCorner clients pay upfront into escrow, so specialists must honor scheduled bookings and communicate reliably.',
    Icon: AlertCircle,
    accent: '#ef4444',
  },
];

const ACTIVATION_OPTIONS = [
  {
    id: 'full_agreement',
    title: 'Yes — Set My Prices & Activate (₦3,000)',
    desc: 'I will set my own service rates and pay the one-time ₦3,000 activation fee before appearing in AI Matcher or accepting bookings.',
    qualifies: true,
    Icon: Sparkles,
    accent: '#f5b942',
  },
  {
    id: 'address_verified',
    title: 'Yes — Ready for Studio & OTP Verification',
    desc: 'I will provide my real State + Studio Address, upload real portfolio work, and complete account verification.',
    qualifies: true,
    Icon: CheckCircle2,
    accent: '#10b981',
  },
  {
    id: 'skip_activation',
    title: 'Skip activation & studio verification',
    desc: 'I want to accept bookings without paying the ₦3,000 activation fee.',
    qualifies: false,
    feedback:
      'To protect clients, unactivated accounts cannot appear in AI Matcher or accept bookings until the ₦3,000 activation is completed.',
    Icon: AlertCircle,
    accent: '#ef4444',
  },
];

const TOTAL_STAGES = 5;

const slideVariants = {
  enter: (direction) => ({
    x: direction >= 0 ? 54 : -54,
    opacity: 0,
    scale: 0.985,
  }),
  center: {
    x: 0,
    opacity: 1,
    scale: 1,
    transition: {
      x: { type: 'spring', stiffness: 360, damping: 32, mass: 0.85 },
      opacity: { duration: 0.22 },
      scale: { duration: 0.22 },
    },
  },
  exit: (direction) => ({
    x: direction >= 0 ? -54 : 54,
    opacity: 0,
    scale: 0.985,
    transition: {
      x: { duration: 0.18, ease: 'easeIn' },
      opacity: { duration: 0.16 },
    },
  }),
};

export const ExpertQualificationQuiz = ({ services = [], initialCraft = '', onComplete }) => {
  const { isDark } = useTheme();

  const [phase, setPhase] = useState(1); // 1..5
  const [direction, setDirection] = useState(1); // 1 forward, -1 backward
  const [answers, setAnswers] = useState({
    craft: initialCraft || '',
    experience: '',
    workSetup: '',
    discipline: '',
    agreement: '',
  });
  const [warningMsg, setWarningMsg] = useState('');
  const [warningKey, setWarningKey] = useState(0);
  const [transitioning, setTransitioning] = useState(false);
  const [completedBanner, setCompletedBanner] = useState(false);

  const textPrimary = isDark ? '#ffffff' : '#0F172A';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';
  const goldText = isDark ? '#f5b942' : '#b47806';
  const cardBg = isDark ? 'rgba(255, 255, 255, 0.035)' : '#ffffff';
  const cardBorder = isDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(15, 23, 42, 0.09)';

  const stageMeta = {
    1: {
      badge: 'Stage 1 of 5 · Specialty',
      title: 'What is your main specialty?',
      subtitle: 'Tap the craft you want to showcase on StyleCorner Atelier.',
    },
    2: {
      badge: 'Stage 2 of 5 · Experience',
      title: 'How long have you practiced?',
      subtitle: 'Tell us your experience level so clients match with confidence.',
    },
    3: {
      badge: 'Stage 3 of 5 · Workspace',
      title: 'Where do you serve clients?',
      subtitle: 'Choose your primary appointment mode for bookings.',
    },
    4: {
      badge: 'Stage 4 of 5 · Reliability',
      title: 'How do you handle bookings?',
      subtitle: 'Clients pay upfront into escrow — tell us your service commitment.',
    },
    5: {
      badge: 'Stage 5 of 5 · Verification',
      title: 'Ready to verify & set prices?',
      subtitle: 'Confirm StyleCorner rules to unlock your Expert registration form.',
    },
  };

  const advanceTo = (nextPhase) => {
    setWarningMsg('');
    setTransitioning(true);
    setDirection(1);
    setTimeout(() => {
      setPhase(nextPhase);
      setTransitioning(false);
    }, 220);
  };

  const triggerWarning = (msg) => {
    setWarningMsg(msg);
    setWarningKey((k) => k + 1);
  };

  const handleBack = () => {
    if (phase <= 1 || transitioning || completedBanner) return;
    setWarningMsg('');
    setDirection(-1);
    setPhase((p) => p - 1);
  };

  const handleSelectCraft = (craftLabel) => {
    if (transitioning || completedBanner) return;
    setAnswers((prev) => ({ ...prev, craft: craftLabel }));
    advanceTo(2);
  };

  const handleSelectStandardStage = (field, opt, nextPhase) => {
    if (transitioning || completedBanner) return;
    setAnswers((prev) => ({ ...prev, [field]: opt.id }));

    if (opt.qualifies === false) {
      triggerWarning(opt.feedback);
      return;
    }

    if (nextPhase <= TOTAL_STAGES) {
      advanceTo(nextPhase);
      return;
    }

    // Final stage passed
    setWarningMsg('');
    setTransitioning(true);
    setCompletedBanner(true);
    setTimeout(() => {
      setTransitioning(false);
      onComplete?.({
        craft: answers.craft,
        experience: answers.experience,
        workSetup: answers.workSetup,
        discipline: answers.discipline,
        agreement: opt.id,
      });
    }, 700);
  };

  const current = stageMeta[phase];
  const progressPct = Math.round(((completedBanner ? TOTAL_STAGES : phase) / TOTAL_STAGES) * 100);

  const renderStandardOptionList = (options, selectedId, field, nextPhase, selectedAccent = '#f5b942') => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.62rem' }}>
      {options.map((opt, idx) => {
        const isSelected = selectedId === opt.id;
        const IconComp = opt.Icon;
        const borderCol = isSelected
          ? opt.qualifies === false
            ? '#ef4444'
            : selectedAccent
          : cardBorder;

        return (
          <motion.button
            key={opt.id}
            type="button"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: idx * 0.045 }}
            whileHover={{ y: -2, scale: 1.008 }}
            whileTap={{ scale: 0.975 }}
            onClick={() => handleSelectStandardStage(field, opt, nextPhase)}
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.78rem',
              padding: '0.85rem 0.9rem',
              borderRadius: '16px',
              border: `${isSelected ? '2px' : '1px'} solid ${borderCol}`,
              background: isSelected
                ? opt.qualifies === false
                  ? isDark
                    ? 'rgba(239, 68, 68, 0.14)'
                    : '#fef2f2'
                  : isDark
                  ? `${opt.accent}1f`
                  : `${opt.accent}14`
                : cardBg,
              boxShadow: isSelected
                ? `0 8px 20px ${opt.accent}24`
                : isDark
                ? 'none'
                : '0 2px 10px rgba(15, 23, 42, 0.04)',
              cursor: 'pointer',
              textAlign: 'left',
              touchAction: 'manipulation',
              WebkitTapHighlightColor: 'transparent',
            }}
          >
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '12px',
                background: `${opt.accent}20`,
                color: opt.accent,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                marginTop: '1px',
              }}
            >
              <IconComp size={18} />
            </div>

            <div style={{ flex: 1, minWidth: 0 }}>
              <div
                style={{
                  fontFamily: 'Plus Jakarta Sans, sans-serif',
                  fontSize: '0.87rem',
                  fontWeight: 800,
                  color: textPrimary,
                  marginBottom: '0.2rem',
                }}
              >
                {opt.title}
              </div>
              <div
                style={{
                  fontSize: '0.74rem',
                  color: textSecondary,
                  lineHeight: 1.42,
                }}
              >
                {opt.desc}
              </div>
            </div>

            <div
              style={{
                width: '24px',
                height: '24px',
                borderRadius: '50%',
                border: isSelected ? 'none' : `1.5px solid ${cardBorder}`,
                background:
                  isSelected && opt.qualifies !== false
                    ? selectedAccent
                    : 'transparent',
                color:
                  isSelected && opt.qualifies !== false
                    ? selectedAccent === '#10b981'
                      ? '#ffffff'
                      : '#0c0e14'
                    : textSecondary,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                alignSelf: 'center',
              }}
            >
              {isSelected && opt.qualifies !== false ? (
                <Check size={13} strokeWidth={3} />
              ) : (
                <ArrowRight size={13} />
              )}
            </div>
          </motion.button>
        );
      })}
    </div>
  );

  return (
    <div style={{ padding: '1.2rem 1.35rem 1.5rem', overflow: 'hidden' }}>
      {/* Top Bar + Progress Indicator */}
      <div style={{ marginBottom: '1.15rem' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem',
            marginBottom: '0.68rem',
          }}
        >
          {phase > 1 ? (
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={handleBack}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.32rem',
                background: isDark ? 'rgba(255,255,255,0.06)' : '#f1f5f9',
                border: `1px solid ${cardBorder}`,
                color: textPrimary,
                borderRadius: '999px',
                padding: '0.34rem 0.78rem',
                fontSize: '0.73rem',
                fontWeight: 700,
                fontFamily: 'Plus Jakarta Sans, sans-serif',
                cursor: 'pointer',
                touchAction: 'manipulation',
              }}
            >
              <ArrowLeft size={13} />
              <span>Previous</span>
            </motion.button>
          ) : (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                background: isDark ? 'rgba(245,185,66,0.12)' : 'rgba(245,185,66,0.16)',
                border: '1px solid rgba(245,185,66,0.32)',
                color: goldText,
                borderRadius: '999px',
                padding: '0.28rem 0.7rem',
                fontSize: '0.7rem',
                fontWeight: 800,
                fontFamily: 'Plus Jakarta Sans, sans-serif',
              }}
            >
              <Scissors size={11} />
              <span>5-Stage Assessment</span>
            </span>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <span
              style={{
                fontSize: '0.72rem',
                fontWeight: 800,
                color: goldText,
                fontFamily: 'Plus Jakarta Sans, sans-serif',
                letterSpacing: '0.02em',
              }}
            >
              {current.badge}
            </span>
            <span
              style={{
                fontSize: '0.67rem',
                fontWeight: 900,
                color: '#10b981',
                background: 'rgba(16,185,129,0.12)',
                border: '1px solid rgba(16,185,129,0.28)',
                padding: '0.14rem 0.48rem',
                borderRadius: '999px',
              }}
            >
              {progressPct}%
            </span>
          </div>
        </div>

        {/* Animated 5-Segment Progress Track */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.36rem' }}>
          {[1, 2, 3, 4, 5].map((step) => {
            const done = phase > step || completedBanner;
            const active = phase === step && !completedBanner;
            return (
              <div
                key={step}
                style={{
                  height: '6px',
                  borderRadius: '999px',
                  background: isDark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.08)',
                  overflow: 'hidden',
                  position: 'relative',
                }}
              >
                <motion.div
                  initial={false}
                  animate={{
                    scaleX: done || active ? 1 : 0,
                  }}
                  transition={{ duration: 0.32, ease: 'easeOut' }}
                  style={{
                    transformOrigin: 'left center',
                    width: '100%',
                    height: '100%',
                    borderRadius: '999px',
                    background: done
                      ? 'linear-gradient(90deg, #10b981 0%, #34d399 100%)'
                      : 'linear-gradient(90deg, #f5b942 0%, #e0a32d 100%)',
                  }}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Completion Mini-Celebration Slide */}
      {completedBanner ? (
        <motion.div
          key="quiz-passed"
          initial={{ opacity: 0, scale: 0.92, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 24 }}
          style={{
            padding: '2.2rem 1rem',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.65rem',
          }}
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 420, damping: 18, delay: 0.08 }}
            style={{
              width: '62px',
              height: '62px',
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 12px 28px rgba(16,185,129,0.34)',
            }}
          >
            <Check size={30} strokeWidth={3} />
          </motion.div>
          <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.22rem', fontWeight: 900, color: textPrimary, margin: 0 }}>
            Assessment Passed!
          </h3>
          <p style={{ fontSize: '0.8rem', color: textSecondary, margin: 0, maxWidth: '300px' }}>
            Unlocking your <strong>{answers.craft || 'Beauty Expert'}</strong> signup details...
          </p>
        </motion.div>
      ) : (
        /* Page-by-Page Directional Sliding Question Viewport */
        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={`quiz-stage-${phase}`}
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
          >
            <h3
              style={{
                fontFamily: 'Plus Jakarta Sans, sans-serif',
                fontSize: '1.18rem',
                fontWeight: 900,
                color: textPrimary,
                margin: '0 0 0.28rem',
                letterSpacing: '-0.02em',
              }}
            >
              {current.title}
            </h3>
            <p
              style={{
                fontSize: '0.8rem',
                color: textSecondary,
                margin: '0 0 1rem',
                lineHeight: 1.45,
              }}
            >
              {current.subtitle}
            </p>

            {/* Shake Alert on Disqualifying Choice */}
            <AnimatePresence>
              {warningMsg && (
                <motion.div
                  key={`warn-${warningKey}`}
                  initial={{ opacity: 0, y: -6, x: 0 }}
                  animate={{ opacity: 1, y: 0, x: [0, -7, 7, -4, 4, 0] }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.35 }}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.55rem',
                    padding: '0.75rem 0.9rem',
                    borderRadius: '14px',
                    background: isDark ? 'rgba(239,68,68,0.12)' : '#fef2f2',
                    border: '1px solid rgba(239,68,68,0.35)',
                    color: isDark ? '#fca5a5' : '#b91c1c',
                    fontSize: '0.77rem',
                    fontWeight: 600,
                    lineHeight: 1.45,
                    marginBottom: '0.9rem',
                  }}
                >
                  <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '1px' }} />
                  <span>{warningMsg}</span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* STAGE 1: Craft Selection */}
            {phase === 1 && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.56rem' }}>
                {services.map((service, idx) => {
                  const isSelected = answers.craft === service.label;
                  return (
                    <motion.button
                      key={service.id}
                      type="button"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2, delay: idx * 0.04 }}
                      whileHover={{ y: -2, scale: 1.008 }}
                      whileTap={{ scale: 0.975 }}
                      onClick={() => handleSelectCraft(service.label)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.78rem',
                        padding: '0.62rem 0.8rem',
                        borderRadius: '16px',
                        border: isSelected ? '2px solid #f5b942' : `1px solid ${cardBorder}`,
                        background: isSelected
                          ? isDark
                            ? 'rgba(245, 185, 66, 0.14)'
                            : 'rgba(245, 185, 66, 0.12)'
                          : cardBg,
                        boxShadow: isSelected
                          ? '0 8px 20px rgba(245, 185, 66, 0.18)'
                          : isDark
                          ? 'none'
                          : '0 2px 10px rgba(15, 23, 42, 0.04)',
                        cursor: 'pointer',
                        textAlign: 'left',
                        touchAction: 'manipulation',
                        WebkitTapHighlightColor: 'transparent',
                      }}
                    >
                      <div
                        style={{
                          width: '50px',
                          height: '46px',
                          borderRadius: '12px',
                          overflow: 'hidden',
                          background: '#FAF6EF',
                          border: isSelected
                            ? '1.5px solid #f5b942'
                            : '1px solid rgba(245, 185, 66, 0.25)',
                          flexShrink: 0,
                        }}
                      >
                        <img
                          src={service.image}
                          alt={service.label}
                          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                        />
                      </div>

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            fontFamily: 'Plus Jakarta Sans, sans-serif',
                            fontSize: '0.88rem',
                            fontWeight: 800,
                            color: isSelected ? goldText : textPrimary,
                            marginBottom: '0.14rem',
                          }}
                        >
                          {service.label}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: textSecondary, lineHeight: 1.32 }}>
                          {service.desc}
                        </div>
                      </div>

                      <div
                        style={{
                          width: '24px',
                          height: '24px',
                          borderRadius: '50%',
                          border: isSelected ? 'none' : `1.5px solid ${cardBorder}`,
                          background: isSelected ? '#f5b942' : 'transparent',
                          color: isSelected ? '#0c0e14' : textSecondary,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {isSelected ? <Check size={13} strokeWidth={3} /> : <ArrowRight size={13} />}
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            )}

            {/* STAGE 2: Experience Level */}
            {phase === 2 &&
              renderStandardOptionList(EXPERIENCE_OPTIONS, answers.experience, 'experience', 3, '#f5b942')}

            {/* STAGE 3: Studio / Mobile Setup */}
            {phase === 3 &&
              renderStandardOptionList(WORK_SETUP_OPTIONS, answers.workSetup, 'workSetup', 4, '#f5b942')}

            {/* STAGE 4: Reliability & Standards */}
            {phase === 4 &&
              renderStandardOptionList(STANDARDS_OPTIONS, answers.discipline, 'discipline', 5, '#10b981')}

            {/* STAGE 5: Pricing & ₦3,000 Verification */}
            {phase === 5 &&
              renderStandardOptionList(ACTIVATION_OPTIONS, answers.agreement, 'agreement', 6, '#f5b942')}
          </motion.div>
        </AnimatePresence>
      )}
    </div>
  );
};
