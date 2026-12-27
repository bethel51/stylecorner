import React, { useState, useEffect } from 'react';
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
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

const PHASE_2_OPTIONS = [
  {
    id: 'punctual_studio',
    title: '100% Punctual & Sanitized Studio',
    desc: 'I accept paid requests promptly, prepare clean tools, and honor client appointment times.',
    qualifies: true,
    Icon: ShieldCheck,
    accent: '#10b981',
  },
  {
    id: 'mobile_and_salon',
    title: 'Reliable Salon & VIP Home Pro',
    desc: 'I communicate early via StyleCorner chat and deliver consistent, neat craftsmanship.',
    qualifies: true,
    Icon: Clock,
    accent: '#f5b942',
  },
  {
    id: 'committed_talent',
    title: 'Committed Craft Specialist',
    desc: 'I value client satisfaction, fair pricing, and StyleCorner atelier standards.',
    qualifies: true,
    Icon: Award,
    accent: '#60a5fa',
  },
  {
    id: 'inconsistent',
    title: 'I often cancel or miss bookings',
    desc: 'I prefer not to commit to confirmed schedules or client updates.',
    qualifies: false,
    feedback: 'StyleCorner clients pay upfront into escrow, so specialists must honor scheduled bookings and communicate reliably.',
    Icon: AlertCircle,
    accent: '#ef4444',
  },
];

const PHASE_3_OPTIONS = [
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
    desc: 'I will provide my real State + Studio Address, upload real portfolio work, and activate my specialist account.',
    qualifies: true,
    Icon: CheckCircle2,
    accent: '#10b981',
  },
  {
    id: 'skip_activation',
    title: 'Skip activation & studio verification',
    desc: 'I want to accept bookings without paying the ₦3,000 activation fee.',
    qualifies: false,
    feedback: 'To protect clients, unactivated accounts cannot appear in AI Matcher or accept bookings until the ₦3,000 activation is completed.',
    Icon: AlertCircle,
    accent: '#ef4444',
  },
];

const ensureQuizStyles = () => {
  if (typeof document === 'undefined') return;
  if (document.getElementById('sc-expert-quiz-styles')) return;
  const style = document.createElement('style');
  style.id = 'sc-expert-quiz-styles';
  style.textContent = `
    @keyframes scQuizSlideIn {
      from { opacity: 0; transform: translate3d(14px, 0, 0); }
      to { opacity: 1; transform: translate3d(0, 0, 0); }
    }
    @keyframes scQuizPulseCheck {
      0% { transform: scale(0.85); opacity: 0.6; }
      60% { transform: scale(1.08); opacity: 1; }
      100% { transform: scale(1); opacity: 1; }
    }
  `;
  document.head.appendChild(style);
};

export const ExpertQualificationQuiz = ({ services = [], initialCraft = '', onComplete }) => {
  const { isDark } = useTheme();

  const [phase, setPhase] = useState(1); // 1 | 2 | 3
  const [selectedCraft, setSelectedCraft] = useState(initialCraft || '');
  const [selectedDiscipline, setSelectedDiscipline] = useState('');
  const [selectedAgreement, setSelectedAgreement] = useState('');
  const [warningMsg, setWarningMsg] = useState('');
  const [transitioning, setTransitioning] = useState(false);

  useEffect(() => {
    ensureQuizStyles();
  }, []);

  const textPrimary = isDark ? '#ffffff' : '#0F172A';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';
  const goldText = isDark ? '#f5b942' : '#b47806';
  const cardBg = isDark ? 'rgba(255, 255, 255, 0.03)' : '#ffffff';
  const cardBorder = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.09)';

  const phaseMeta = {
    1: {
      badge: 'Phase 1 of 3 · Craft',
      title: 'What is your main specialty?',
      subtitle: 'Tap the craft you want to offer on StyleCorner Atelier.',
    },
    2: {
      badge: 'Phase 2 of 3 · Standards',
      title: 'How do you manage bookings?',
      subtitle: 'Choose how you handle paid appointments and client quality.',
    },
    3: {
      badge: 'Phase 3 of 3 · Activation',
      title: 'Ready to verify & set prices?',
      subtitle: 'Confirm StyleCorner rules to unlock your Expert Signup.',
    },
  };

  const handleSelectCraft = (craftLabel) => {
    if (transitioning) return;
    setWarningMsg('');
    setSelectedCraft(craftLabel);
    setTransitioning(true);
    setTimeout(() => {
      setPhase(2);
      setTransitioning(false);
    }, 240);
  };

  const handleSelectPhase2 = (opt) => {
    if (transitioning) return;
    setSelectedDiscipline(opt.id);
    if (!opt.qualifies) {
      setWarningMsg(opt.feedback);
      return;
    }
    setWarningMsg('');
    setTransitioning(true);
    setTimeout(() => {
      setPhase(3);
      setTransitioning(false);
    }, 240);
  };

  const handleSelectPhase3 = (opt) => {
    if (transitioning) return;
    setSelectedAgreement(opt.id);
    if (!opt.qualifies) {
      setWarningMsg(opt.feedback);
      return;
    }
    setWarningMsg('');
    setTransitioning(true);
    setTimeout(() => {
      setTransitioning(false);
      onComplete?.({
        craft: selectedCraft,
        discipline: selectedDiscipline,
        agreement: opt.id,
      });
    }, 320);
  };

  const handleBack = () => {
    if (phase <= 1 || transitioning) return;
    setWarningMsg('');
    setPhase((p) => p - 1);
  };

  const current = phaseMeta[phase];

  return (
    <div style={{ padding: '1.25rem 1.35rem 1.5rem' }}>
      {/* Top Stage Header + 3-Segment Progress Bar */}
      <div style={{ marginBottom: '1.15rem' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem',
            marginBottom: '0.65rem',
          }}
        >
          {phase > 1 ? (
            <button
              type="button"
              onClick={handleBack}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                background: isDark ? 'rgba(255,255,255,0.06)' : '#f1f5f9',
                border: `1px solid ${cardBorder}`,
                color: textPrimary,
                borderRadius: '999px',
                padding: '0.32rem 0.72rem',
                fontSize: '0.73rem',
                fontWeight: 700,
                fontFamily: 'Plus Jakarta Sans',
                cursor: 'pointer',
                touchAction: 'manipulation',
              }}
            >
              <ArrowLeft size={13} />
              <span>Back</span>
            </button>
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
                padding: '0.28rem 0.68rem',
                fontSize: '0.7rem',
                fontWeight: 800,
                fontFamily: 'Plus Jakarta Sans',
              }}
            >
              <Scissors size={11} />
              <span>Expert Assessment</span>
            </span>
          )}

          <span
            style={{
              fontSize: '0.72rem',
              fontWeight: 800,
              color: goldText,
              fontFamily: 'Plus Jakarta Sans',
              letterSpacing: '0.02em',
            }}
          >
            {current.badge}
          </span>
        </div>

        {/* Smooth 3-Phase Progress Track */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.4rem' }}>
          {[1, 2, 3].map((step) => {
            const done = phase > step;
            const active = phase === step;
            return (
              <div
                key={step}
                style={{
                  height: '5px',
                  borderRadius: '999px',
                  background: done
                    ? '#10b981'
                    : active
                    ? 'linear-gradient(90deg, #f5b942 0%, #e0a32d 100%)'
                    : isDark
                    ? 'rgba(255,255,255,0.09)'
                    : 'rgba(15,23,42,0.08)',
                  transition: 'background 0.28s ease',
                }}
              />
            );
          })}
        </div>
      </div>

      {/* Animated Question Stage Container */}
      <div
        key={`quiz-phase-${phase}`}
        style={{
          animation: 'scQuizSlideIn 0.26s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <h3
          style={{
            fontFamily: 'Plus Jakarta Sans',
            fontSize: '1.16rem',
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

        {/* Disqualifying Answer Feedback Alert */}
        {warningMsg && (
          <div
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
          </div>
        )}

        {/* PHASE 1: Select Craft */}
        {phase === 1 && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.58rem' }}>
            {services.map((service) => {
              const isSelected = selectedCraft === service.label;
              return (
                <button
                  key={service.id}
                  type="button"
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
                    transition: 'transform 0.15s ease, border-color 0.15s ease, background 0.15s ease',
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
                      border: isSelected ? '1.5px solid #f5b942' : '1px solid rgba(245, 185, 66, 0.25)',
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
                        fontFamily: 'Plus Jakarta Sans',
                        fontSize: '0.88rem',
                        fontWeight: 800,
                        color: isSelected ? goldText : textPrimary,
                        marginBottom: '0.14rem',
                      }}
                    >
                      {service.label}
                    </div>
                    <div
                      style={{
                        fontSize: '0.72rem',
                        color: textSecondary,
                        lineHeight: 1.32,
                      }}
                    >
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
                      animation: isSelected ? 'scQuizPulseCheck 0.25s ease' : 'none',
                    }}
                  >
                    {isSelected ? <Check size={13} strokeWidth={3} /> : <ArrowRight size={13} />}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* PHASE 2: Client Discipline & Standards */}
        {phase === 2 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            {PHASE_2_OPTIONS.map((opt) => {
              const isSelected = selectedDiscipline === opt.id;
              const IconComp = opt.Icon;
              const borderCol = isSelected
                ? opt.qualifies
                  ? '#10b981'
                  : '#ef4444'
                : cardBorder;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectPhase2(opt)}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.78rem',
                    padding: '0.85rem 0.9rem',
                    borderRadius: '16px',
                    border: `${isSelected ? '2px' : '1px'} solid ${borderCol}`,
                    background: isSelected
                      ? opt.qualifies
                        ? isDark
                          ? 'rgba(16, 185, 129, 0.12)'
                          : 'rgba(16, 185, 129, 0.08)'
                        : isDark
                        ? 'rgba(239, 68, 68, 0.12)'
                        : '#fef2f2'
                      : cardBg,
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'all 0.16s ease',
                    touchAction: 'manipulation',
                    WebkitTapHighlightColor: 'transparent',
                  }}
                >
                  <div
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '11px',
                      background: `${opt.accent}1f`,
                      color: opt.accent,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      marginTop: '1px',
                    }}
                  >
                    <IconComp size={17} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        fontFamily: 'Plus Jakarta Sans',
                        fontSize: '0.86rem',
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
                        lineHeight: 1.4,
                      }}
                    >
                      {opt.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* PHASE 3: Pricing & ₦3,000 Activation Rule */}
        {phase === 3 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            {PHASE_3_OPTIONS.map((opt) => {
              const isSelected = selectedAgreement === opt.id;
              const IconComp = opt.Icon;
              const borderCol = isSelected
                ? opt.qualifies
                  ? '#f5b942'
                  : '#ef4444'
                : cardBorder;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectPhase3(opt)}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.78rem',
                    padding: '0.88rem 0.9rem',
                    borderRadius: '16px',
                    border: `${isSelected ? '2px' : '1px'} solid ${borderCol}`,
                    background: isSelected
                      ? opt.qualifies
                        ? isDark
                          ? 'rgba(245, 185, 66, 0.14)'
                          : 'rgba(245, 185, 66, 0.12)'
                        : isDark
                        ? 'rgba(239, 68, 68, 0.12)'
                        : '#fef2f2'
                      : cardBg,
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'all 0.16s ease',
                    touchAction: 'manipulation',
                    WebkitTapHighlightColor: 'transparent',
                  }}
                >
                  <div
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '11px',
                      background: `${opt.accent}1f`,
                      color: opt.accent,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      marginTop: '1px',
                    }}
                  >
                    <IconComp size={17} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        fontFamily: 'Plus Jakarta Sans',
                        fontSize: '0.86rem',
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
                        lineHeight: 1.4,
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
                      background: isSelected && opt.qualifies ? '#f5b942' : 'transparent',
                      color: isSelected && opt.qualifies ? '#0c0e14' : textSecondary,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      alignSelf: 'center',
                    }}
                  >
                    {isSelected && opt.qualifies ? <Check size={13} strokeWidth={3} /> : <ArrowRight size={13} />}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
