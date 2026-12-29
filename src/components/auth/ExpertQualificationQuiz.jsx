import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, MotionConfig, useReducedMotion } from 'framer-motion';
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
    accent: '#D4AF37',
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
    accent: '#D4AF37',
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
    accent: '#D4AF37',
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
    accent: '#D4AF37',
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
const EASE_EDITORIAL = [0.22, 1, 0.36, 1];

const STAGE_META = {
  1: {
    badge: 'Stage 1 of 5 · Specialty',
    title: 'What is your main specialty?',
    subtitle: 'Select the primary craft you will showcase to StyleCorner clients.',
  },
  2: {
    badge: 'Stage 2 of 5 · Experience Level',
    title: 'How long have you practiced?',
    subtitle: 'Choose the experience tier that best reflects your craft today.',
  },
  3: {
    badge: 'Stage 3 of 5 · Existing Experience Setup',
    title: 'Where do you serve clients?',
    subtitle: 'Select your primary appointment setup, then tap Continue.',
  },
  4: {
    badge: 'Stage 4 of 5 · Reliability Assessment',
    title: 'How do you handle bookings?',
    subtitle: 'Clients pay upfront into escrow — confirm your service reliability.',
  },
  5: {
    badge: 'Stage 5 of 5 · Verification & Activation',
    title: 'Ready to verify & set prices?',
    subtitle: 'Confirm StyleCorner rules to unlock verification and registration.',
  },
};

export const ExpertQualificationQuiz = ({
  services = [],
  initialCraft = '',
  initialAnswers = null,
  startAtSummary = false,
  onAnswersChange,
  onComplete,
}) => {
  const { isDark } = useTheme();
  const prefersReduced = useReducedMotion();

  const [phase, setPhase] = useState(startAtSummary && initialAnswers?.agreement ? 'summary' : 1); // 1..5 | 'summary'
  const [direction, setDirection] = useState(1);
  const [answers, setAnswers] = useState(() => ({
    craft: initialAnswers?.craft || initialCraft || '',
    experience: initialAnswers?.experience || '',
    workSetup: initialAnswers?.workSetup || '',
    discipline: initialAnswers?.discipline || '',
    agreement: initialAnswers?.agreement || '',
  }));
  const [warningMsg, setWarningMsg] = useState('');
  const [isAdvancing, setIsAdvancing] = useState(false);

  const pendingTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (pendingTimerRef.current) clearTimeout(pendingTimerRef.current);
    };
  }, []);

  useEffect(() => {
    onAnswersChange?.(answers);
  }, [answers, onAnswersChange]);

  const clearPendingTransition = () => {
    if (pendingTimerRef.current) {
      clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
    setIsAdvancing(false);
  };

  // Theme-refined black, gold, cream/white editorial palette
  const textPrimary = isDark ? '#F8FAFC' : '#0F172A';
  const textSecondary = isDark ? '#94A3B8' : '#526071';
  const goldAccent = '#D4AF37';
  const goldText = isDark ? '#F5B942' : '#9A6708';
  const cardBg = isDark ? 'rgba(255, 255, 255, 0.03)' : '#FFFFFF';
  const cardBorder = isDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(15, 23, 42, 0.1)';
  const selectedBg = isDark ? 'rgba(212, 175, 55, 0.11)' : '#FFFDF5';

  const stageVariants = {
    enter: (dir) =>
      prefersReduced
        ? { opacity: 0 }
        : {
            x: dir >= 0 ? 36 : -36,
            opacity: 0,
          },
    center: {
      x: 0,
      opacity: 1,
      transition: prefersReduced
        ? { duration: 0.14 }
        : {
            x: { duration: 0.28, ease: EASE_EDITORIAL },
            opacity: { duration: 0.22, ease: 'easeOut' },
          },
    },
    exit: (dir) =>
      prefersReduced
        ? { opacity: 0 }
        : {
            x: dir >= 0 ? -36 : 36,
            opacity: 0,
            transition: {
              x: { duration: 0.18, ease: 'easeIn' },
              opacity: { duration: 0.16, ease: 'easeIn' },
            },
          },
  };

  const getOptionObj = (options, selectedId) => options.find((o) => o.id === selectedId) || null;

  const isStageValid = (stageNum) => {
    if (stageNum === 1) return Boolean(answers.craft);
    if (stageNum === 2) return Boolean(getOptionObj(EXPERIENCE_OPTIONS, answers.experience)?.qualifies);
    if (stageNum === 3) return Boolean(getOptionObj(WORK_SETUP_OPTIONS, answers.workSetup)?.qualifies);
    if (stageNum === 4) return Boolean(getOptionObj(STANDARDS_OPTIONS, answers.discipline)?.qualifies);
    if (stageNum === 5) return Boolean(getOptionObj(ACTIVATION_OPTIONS, answers.agreement)?.qualifies);
    return false;
  };

  const goToStage = (targetPhase, dir = 1) => {
    clearPendingTransition();
    setWarningMsg('');
    setDirection(dir);
    setPhase(targetPhase);
  };

  const handleBack = () => {
    if (phase === 'summary') {
      goToStage(5, -1);
      return;
    }
    if (typeof phase === 'number' && phase > 1) {
      goToStage(phase - 1, -1);
    }
  };

  // Stage 1: instant visual highlight + crisp deliberate auto-advance (interruptible if user taps Back or taps another option)
  const handleSelectCraft = (craftLabel) => {
    clearPendingTransition();
    setWarningMsg('');
    setAnswers((prev) => ({ ...prev, craft: craftLabel }));
    setIsAdvancing(true);
    pendingTimerRef.current = setTimeout(() => {
      pendingTimerRef.current = null;
      setDirection(1);
      setPhase(2);
      setIsAdvancing(false);
    }, prefersReduced ? 120 : 340);
  };

  // Stages 2-5: select card immediately (keep visible & highlighted), show warning if disqualifying, user confirms via Continue
  const handleSelectOption = (field, opt) => {
    clearPendingTransition();
    setAnswers((prev) => ({ ...prev, [field]: opt.id }));

    if (opt.qualifies === false) {
      setWarningMsg(opt.feedback || 'Please choose a qualifying commitment to continue.');
    } else {
      setWarningMsg('');
    }
  };

  const handleContinue = () => {
    if (isAdvancing || typeof phase !== 'number') return;
    if (!isStageValid(phase)) {
      if (!warningMsg) {
        setWarningMsg('Please select an eligible option above before continuing.');
      }
      return;
    }

    if (phase < TOTAL_STAGES) {
      goToStage(phase + 1, 1);
      return;
    }

    // Completed Stage 5 -> reveal interactive Completion Summary story view
    goToStage('summary', 1);
  };

  const handleFinalizeRegistration = () => {
    if (isAdvancing) return;
    if (![1, 2, 3, 4, 5].every((s) => isStageValid(s))) {
      goToStage(1, -1);
      return;
    }
    setIsAdvancing(true);
    onComplete?.(answers);
  };

  const progressPct =
    phase === 'summary' ? 100 : Math.round((Number(phase) / TOTAL_STAGES) * 100);
  const currentMeta = typeof phase === 'number' ? STAGE_META[phase] : null;
  const stageValid = typeof phase === 'number' ? isStageValid(phase) : true;

  const selectedCraftObj = services.find((s) => s.label === answers.craft) || null;
  const selectedExpObj = getOptionObj(EXPERIENCE_OPTIONS, answers.experience);
  const selectedSetupObj = getOptionObj(WORK_SETUP_OPTIONS, answers.workSetup);
  const selectedStandardsObj = getOptionObj(STANDARDS_OPTIONS, answers.discipline);
  const selectedActivationObj = getOptionObj(ACTIVATION_OPTIONS, answers.agreement);

  const renderStandardOptionList = (options, selectedId, field) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.62rem' }}>
      {options.map((opt, idx) => {
        const isSelected = selectedId === opt.id;
        const isDisqualifying = opt.qualifies === false;
        const IconComp = opt.Icon;
        const activeBorderColor = isDisqualifying ? '#ef4444' : goldAccent;

        return (
          <motion.button
            key={opt.id}
            type="button"
            initial={prefersReduced ? false : { opacity: 0, y: 10 }}
            animate={{
              opacity: 1,
              y: 0,
              scale: isSelected && !prefersReduced ? 1.014 : 1,
            }}
            transition={{
              opacity: { duration: 0.22, delay: prefersReduced ? 0 : idx * 0.045 },
              y: { duration: 0.24, delay: prefersReduced ? 0 : idx * 0.045, ease: EASE_EDITORIAL },
              scale: { duration: 0.18, ease: EASE_EDITORIAL },
            }}
            whileTap={prefersReduced ? undefined : { scale: 0.988 }}
            onClick={() => handleSelectOption(field, opt)}
            aria-pressed={isSelected}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.78rem',
              padding: '0.88rem 0.92rem',
              minHeight: '56px',
              borderRadius: '15px',
              border: `${isSelected ? '2px' : '1px'} solid ${isSelected ? activeBorderColor : cardBorder}`,
              background: isSelected
                ? isDisqualifying
                  ? isDark
                    ? 'rgba(239, 68, 68, 0.12)'
                    : '#FEF2F2'
                  : selectedBg
                : cardBg,
              boxShadow: isSelected && !isDisqualifying
                ? isDark
                  ? '0 6px 18px rgba(0, 0, 0, 0.35)'
                  : '0 6px 18px rgba(180, 130, 15, 0.12)'
                : isDark
                ? 'none'
                : '0 1px 4px rgba(15, 23, 42, 0.04)',
              cursor: 'pointer',
              textAlign: 'left',
              touchAction: 'manipulation',
              WebkitTapHighlightColor: 'transparent',
              boxSizing: 'border-box',
            }}
          >
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '11px',
                background: isSelected
                  ? isDisqualifying
                    ? 'rgba(239, 68, 68, 0.16)'
                    : isDark
                    ? 'rgba(212, 175, 55, 0.18)'
                    : '#FAF0D1'
                  : isDark
                  ? 'rgba(255, 255, 255, 0.05)'
                  : '#F8FAFC',
                color: isSelected
                  ? isDisqualifying
                    ? '#ef4444'
                    : goldText
                  : isDisqualifying
                  ? '#ef4444'
                  : textSecondary,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                marginTop: '1px',
              }}
            >
              <IconComp size={18} strokeWidth={2} />
            </div>

            <div style={{ flex: 1, minWidth: 0 }}>
              <div
                style={{
                  fontFamily: 'Plus Jakarta Sans, sans-serif',
                  fontSize: '0.88rem',
                  fontWeight: isSelected ? 700 : 600,
                  color: isSelected && isDisqualifying ? '#ef4444' : textPrimary,
                  marginBottom: '0.2rem',
                  lineHeight: 1.3,
                }}
              >
                {opt.title}
              </div>
              <div
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 400,
                  color: textSecondary,
                  lineHeight: 1.44,
                }}
              >
                {opt.desc}
              </div>
            </div>

            <div
              style={{
                width: '22px',
                height: '22px',
                borderRadius: '50%',
                border: isSelected ? 'none' : `1.5px solid ${cardBorder}`,
                background:
                  isSelected && !isDisqualifying
                    ? goldAccent
                    : isSelected && isDisqualifying
                    ? '#ef4444'
                    : 'transparent',
                color: isSelected && !isDisqualifying ? '#0B0D14' : '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                alignSelf: 'center',
              }}
            >
              {isSelected ? (
                isDisqualifying ? (
                  <AlertCircle size={13} strokeWidth={2.5} />
                ) : (
                  <Check size={13} strokeWidth={2.8} />
                )
              ) : null}
            </div>
          </motion.button>
        );
      })}
    </div>
  );

  return (
    <MotionConfig reducedMotion="user">
      <div style={{ padding: '1.15rem 1.25rem 1.4rem', overflow: 'hidden' }}>
        {/* ── Top Navigation & Continuous Smooth Progress Track ── */}
        <div style={{ marginBottom: '1.15rem' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
              marginBottom: '0.7rem',
              flexWrap: 'wrap',
            }}
          >
            {phase === 'summary' || (typeof phase === 'number' && phase > 1) ? (
              <button
                type="button"
                onClick={handleBack}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  minHeight: '36px',
                  background: isDark ? 'rgba(255,255,255,0.06)' : '#FFFFFF',
                  border: `1px solid ${cardBorder}`,
                  color: textPrimary,
                  borderRadius: '999px',
                  padding: '0.3rem 0.78rem',
                  fontSize: '0.74rem',
                  fontWeight: 600,
                  fontFamily: 'Plus Jakarta Sans, sans-serif',
                  cursor: 'pointer',
                  touchAction: 'manipulation',
                  WebkitTapHighlightColor: 'transparent',
                }}
              >
                <ArrowLeft size={13} />
                <span>Previous</span>
              </button>
            ) : (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.32rem',
                  background: isDark ? 'rgba(212,175,55,0.12)' : '#FBF3DA',
                  border: `1px solid ${isDark ? 'rgba(212,175,55,0.3)' : 'rgba(212,175,55,0.4)'}`,
                  color: goldText,
                  borderRadius: '999px',
                  padding: '0.28rem 0.72rem',
                  fontSize: '0.7rem',
                  fontWeight: 600,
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
                  fontWeight: 600,
                  color: phase === 'summary' ? '#10b981' : goldText,
                  fontFamily: 'Plus Jakarta Sans, sans-serif',
                }}
              >
                {phase === 'summary' ? 'Assessment Complete' : currentMeta?.badge}
              </span>
              <span
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  color: phase === 'summary' ? '#047857' : textSecondary,
                  background: phase === 'summary' ? 'rgba(16,185,129,0.14)' : isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9',
                  padding: '0.16rem 0.5rem',
                  borderRadius: '999px',
                }}
              >
                {progressPct}%
              </span>
            </div>
          </div>

          {/* Continuous Smooth Progress Bar + Stage Ticks */}
          <div
            style={{
              height: '5px',
              borderRadius: '999px',
              background: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)',
              overflow: 'hidden',
              marginBottom: '0.42rem',
            }}
          >
            <motion.div
              initial={false}
              animate={{ width: `${progressPct}%` }}
              transition={prefersReduced ? { duration: 0.1 } : { duration: 0.36, ease: EASE_EDITORIAL }}
              style={{
                height: '100%',
                borderRadius: '999px',
                background: phase === 'summary' ? '#10b981' : goldAccent,
              }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.32rem' }}>
            {[1, 2, 3, 4, 5].map((step) => {
              const isCurrent = phase === step;
              const isComplete = phase === 'summary' || (typeof phase === 'number' && phase > step);
              return (
                <div
                  key={step}
                  style={{
                    height: '2.5px',
                    borderRadius: '999px',
                    background: isComplete
                      ? '#10b981'
                      : isCurrent
                      ? goldAccent
                      : isDark
                      ? 'rgba(255,255,255,0.08)'
                      : 'rgba(15,23,42,0.08)',
                    transition: 'background-color 0.25s ease',
                  }}
                />
              );
            })}
          </div>
        </div>

        {/* ── Single-Stage Directional Viewport or Completion Summary ── */}
        <AnimatePresence mode="wait" custom={direction}>
          {phase === 'summary' ? (
            <motion.div
              key="quiz-stage-summary"
              custom={direction}
              variants={stageVariants}
              initial="enter"
              animate="center"
              exit="exit"
              style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
            >
              {/* Completion Animation Seal */}
              <div style={{ textAlign: 'center', paddingTop: '0.35rem' }}>
                <motion.div
                  initial={prefersReduced ? false : { scale: 0.72, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.34, ease: EASE_EDITORIAL }}
                  style={{
                    width: '56px',
                    height: '56px',
                    borderRadius: '50%',
                    margin: '0 auto 0.7rem',
                    background: isDark ? 'rgba(16, 185, 129, 0.16)' : '#ECFDF5',
                    border: '2px solid #10b981',
                    color: '#10b981',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Check size={26} strokeWidth={2.8} />
                </motion.div>

                <motion.h3
                  initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.24, delay: prefersReduced ? 0 : 0.08 }}
                  style={{
                    fontFamily: 'Plus Jakarta Sans, sans-serif',
                    fontSize: '1.16rem',
                    fontWeight: 700,
                    color: textPrimary,
                    margin: '0 0 0.28rem',
                    letterSpacing: '-0.015em',
                  }}
                >
                  Your StyleCorner Expert Profile Is Ready
                </motion.h3>
                <motion.p
                  initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.24, delay: prefersReduced ? 0 : 0.14 }}
                  style={{
                    fontSize: '0.8rem',
                    color: textSecondary,
                    margin: 0,
                    lineHeight: 1.45,
                  }}
                >
                  Review your 5 selections below before continuing to verification and registration.
                </motion.p>
              </div>

              {/* Selections Summary Card */}
              <div
                style={{
                  background: isDark ? 'rgba(255,255,255,0.03)' : '#FFFFFF',
                  border: `1px solid ${cardBorder}`,
                  borderRadius: '18px',
                  padding: '0.9rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.68rem',
                }}
              >
                {[
                  {
                    stage: 1,
                    label: 'Specialty Craft',
                    value: answers.craft,
                    image: selectedCraftObj?.image,
                  },
                  {
                    stage: 2,
                    label: 'Experience Level',
                    value: selectedExpObj?.title,
                  },
                  {
                    stage: 3,
                    label: 'Appointment Setup',
                    value: selectedSetupObj?.title,
                  },
                  {
                    stage: 4,
                    label: 'Booking Reliability',
                    value: selectedStandardsObj?.title,
                  },
                  {
                    stage: 5,
                    label: 'Verification & Activation',
                    value: selectedActivationObj?.title,
                  },
                ].map((item, idx) => (
                  <motion.div
                    key={item.stage}
                    initial={prefersReduced ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, delay: prefersReduced ? 0 : 0.1 + idx * 0.04 }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.65rem',
                      paddingBottom: idx < 4 ? '0.65rem' : 0,
                      borderBottom: idx < 4 ? `1px solid ${cardBorder}` : 'none',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0, flex: 1 }}>
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={item.value}
                          style={{
                            width: '36px',
                            height: '36px',
                            borderRadius: '10px',
                            objectFit: 'cover',
                            flexShrink: 0,
                            border: `1px solid ${goldAccent}66`,
                          }}
                        />
                      ) : (
                        <div
                          style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '9px',
                            background: isDark ? 'rgba(212,175,55,0.14)' : '#FBF3DA',
                            color: goldText,
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          {item.stage}
                        </div>
                      )}
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '0.69rem', fontWeight: 500, color: textSecondary }}>
                          {item.label}
                        </div>
                        <div
                          style={{
                            fontSize: '0.82rem',
                            fontWeight: 600,
                            color: textPrimary,
                            lineHeight: 1.3,
                            overflowWrap: 'anywhere',
                          }}
                        >
                          {item.value || 'Selected'}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => goToStage(item.stage, -1)}
                      style={{
                        background: 'none',
                        border: `1px solid ${cardBorder}`,
                        borderRadius: '8px',
                        padding: '0.28rem 0.58rem',
                        minHeight: '32px',
                        fontSize: '0.7rem',
                        fontWeight: 600,
                        color: goldText,
                        cursor: 'pointer',
                        flexShrink: 0,
                        touchAction: 'manipulation',
                      }}
                    >
                      Change
                    </button>
                  </motion.div>
                ))}
              </div>

              <button
                type="button"
                disabled={isAdvancing}
                onClick={handleFinalizeRegistration}
                style={{
                  width: '100%',
                  minHeight: '50px',
                  borderRadius: '14px',
                  border: 'none',
                  background: '#0F172A',
                  color: '#F5B942',
                  fontFamily: 'Plus Jakarta Sans, sans-serif',
                  fontSize: '0.92rem',
                  fontWeight: 700,
                  cursor: isAdvancing ? 'wait' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  boxShadow: isDark ? '0 8px 20px rgba(0,0,0,0.4)' : '0 8px 20px rgba(15,23,42,0.16)',
                  touchAction: 'manipulation',
                }}
              >
                <span>Continue to Verification &amp; Registration</span>
                <ArrowRight size={17} />
              </button>
            </motion.div>
          ) : (
            <motion.div
              key={`quiz-stage-${phase}`}
              custom={direction}
              variants={stageVariants}
              initial="enter"
              animate="center"
              exit="exit"
            >
              {/* Subtle Question Title & Supporting Description Entrance */}
              <motion.div
                initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
              >
                <h3
                  style={{
                    fontFamily: 'Plus Jakarta Sans, sans-serif',
                    fontSize: '1.14rem',
                    fontWeight: 700,
                    color: textPrimary,
                    margin: '0 0 0.28rem',
                    letterSpacing: '-0.015em',
                  }}
                >
                  {currentMeta?.title}
                </h3>
                <p
                  style={{
                    fontSize: '0.8rem',
                    fontWeight: 400,
                    color: textSecondary,
                    margin: '0 0 1rem',
                    lineHeight: 1.48,
                  }}
                >
                  {currentMeta?.subtitle}
                </p>
              </motion.div>

              {/* Gentle Validation Notice (no repetitive shake/bounce) */}
              <AnimatePresence>
                {warningMsg && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.2, ease: 'easeOut' }}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '0.55rem',
                      padding: '0.75rem 0.9rem',
                      borderRadius: '13px',
                      background: isDark ? 'rgba(239,68,68,0.12)' : '#FEF2F2',
                      border: '1px solid rgba(239,68,68,0.34)',
                      color: isDark ? '#FCA5A5' : '#B91C1C',
                      fontSize: '0.76rem',
                      fontWeight: 500,
                      lineHeight: 1.45,
                      marginBottom: '0.9rem',
                    }}
                  >
                    <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '1px' }} />
                    <span>{warningMsg}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* STAGE 1: Specialty Selection (Authentic Craft Photos) */}
              {phase === 1 && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.56rem' }}>
                  {services.map((service, idx) => {
                    const isSelected = answers.craft === service.label;
                    return (
                      <motion.button
                        key={service.id}
                        type="button"
                        initial={prefersReduced ? false : { opacity: 0, y: 10 }}
                        animate={{
                          opacity: 1,
                          y: 0,
                          scale: isSelected && !prefersReduced ? 1.014 : 1,
                        }}
                        transition={{
                          opacity: { duration: 0.22, delay: prefersReduced ? 0 : idx * 0.04 },
                          y: { duration: 0.24, delay: prefersReduced ? 0 : idx * 0.04, ease: EASE_EDITORIAL },
                          scale: { duration: 0.18, ease: EASE_EDITORIAL },
                        }}
                        whileTap={prefersReduced ? undefined : { scale: 0.988 }}
                        onClick={() => handleSelectCraft(service.label)}
                        aria-pressed={isSelected}
                        style={{
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.78rem',
                          padding: '0.62rem 0.82rem',
                          minHeight: '60px',
                          borderRadius: '15px',
                          border: isSelected ? `2px solid ${goldAccent}` : `1px solid ${cardBorder}`,
                          background: isSelected ? selectedBg : cardBg,
                          boxShadow: isSelected
                            ? isDark
                              ? '0 6px 18px rgba(0, 0, 0, 0.35)'
                              : '0 6px 18px rgba(180, 130, 15, 0.12)'
                            : isDark
                            ? 'none'
                            : '0 1px 4px rgba(15, 23, 42, 0.04)',
                          cursor: 'pointer',
                          textAlign: 'left',
                          touchAction: 'manipulation',
                          WebkitTapHighlightColor: 'transparent',
                          boxSizing: 'border-box',
                        }}
                      >
                        <div
                          style={{
                            width: '50px',
                            height: '46px',
                            borderRadius: '11px',
                            overflow: 'hidden',
                            background: '#FAF6EF',
                            border: isSelected
                              ? `1.5px solid ${goldAccent}`
                              : '1px solid rgba(212, 175, 55, 0.25)',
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
                              fontWeight: isSelected ? 700 : 600,
                              color: isSelected ? goldText : textPrimary,
                              marginBottom: '0.14rem',
                            }}
                          >
                            {service.label}
                          </div>
                          <div style={{ fontSize: '0.72rem', fontWeight: 400, color: textSecondary, lineHeight: 1.35 }}>
                            {service.desc}
                          </div>
                        </div>

                        <div
                          style={{
                            width: '22px',
                            height: '22px',
                            borderRadius: '50%',
                            border: isSelected ? 'none' : `1.5px solid ${cardBorder}`,
                            background: isSelected ? goldAccent : 'transparent',
                            color: isSelected ? '#0B0D14' : textSecondary,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          {isSelected ? <Check size={13} strokeWidth={2.8} /> : <ArrowRight size={12} />}
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              )}

              {/* STAGE 2: Experience Level */}
              {phase === 2 &&
                renderStandardOptionList(EXPERIENCE_OPTIONS, answers.experience, 'experience')}

              {/* STAGE 3: Existing Experience Setup */}
              {phase === 3 &&
                renderStandardOptionList(WORK_SETUP_OPTIONS, answers.workSetup, 'workSetup')}

              {/* STAGE 4: Reliability Assessment */}
              {phase === 4 &&
                renderStandardOptionList(STANDARDS_OPTIONS, answers.discipline, 'discipline')}

              {/* STAGE 5: Verification & Activation */}
              {phase === 5 &&
                renderStandardOptionList(ACTIVATION_OPTIONS, answers.agreement, 'agreement')}

              {/* Explicit Continue CTA (on Stages 2-5, or Stage 1 if user already returned with a selection) */}
              {(phase > 1 || Boolean(answers.craft)) && (
                <div style={{ marginTop: '1.1rem' }}>
                  <button
                    type="button"
                    disabled={!stageValid || isAdvancing}
                    onClick={handleContinue}
                    style={{
                      width: '100%',
                      minHeight: '48px',
                      borderRadius: '14px',
                      border: 'none',
                      background:
                        stageValid && !isAdvancing
                          ? '#0F172A'
                          : isDark
                          ? 'rgba(255,255,255,0.08)'
                          : 'rgba(15,23,42,0.1)',
                      color: stageValid && !isAdvancing ? '#F5B942' : textSecondary,
                      fontFamily: 'Plus Jakarta Sans, sans-serif',
                      fontSize: '0.88rem',
                      fontWeight: 700,
                      cursor: stageValid && !isAdvancing ? 'pointer' : 'not-allowed',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.45rem',
                      transition: 'background-color 0.2s ease, color 0.2s ease',
                      touchAction: 'manipulation',
                      WebkitTapHighlightColor: 'transparent',
                    }}
                  >
                    <span>
                      {phase === TOTAL_STAGES ? 'Review Summary & Finish' : 'Continue'}
                    </span>
                    <ArrowRight size={16} />
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
};
