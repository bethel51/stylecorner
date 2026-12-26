import React, { useState } from 'react';
import { ShieldCheck, Sparkles, CheckCircle2, Lock, ArrowRight, AlertCircle, FileText, Check, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const TermsAcceptanceGate = () => {
  const { user, isAuthenticated, acceptTerms, logout } = useAuth();
  const [agreed, setAgreed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);

  // If not logged in, or already accepted terms, or is admin, do not show the gate
  const hasAccepted = user?.hasAcceptedTerms === true ||
    (user?._id && localStorage.getItem(`sc_terms_accepted_${user._id}`) === 'true') ||
    (user?.email && localStorage.getItem(`sc_terms_accepted_${user.email}`) === 'true');

  if (!isAuthenticated || !user || hasAccepted || user.role === 'admin') {
    return null;
  }

  const isSpecialist = user.role === 'staff' || user.role === 'expert';

  const handleAccept = async () => {
    if (!agreed || isSubmitting) return;
    setIsSubmitting(true);
    setError(null);
    try {
      await acceptTerms();
    } catch (err) {
      console.error('Failed to accept terms:', err);
      setError('Could not record terms acceptance. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const customerTerms = [
    {
      num: '01',
      title: 'Escrow Protection & Digital Pass Check-In',
      badge: '100% Protected',
      badgeColor: '#047857',
      badgeBg: 'rgba(16, 185, 129, 0.1)',
      badgeBorder: 'rgba(16, 185, 129, 0.28)',
      content:
        'All service payments and deposits are held securely in the Style Corner Atelier Escrow Vault. Your funds are never released to any specialist until you physically arrive at your session and your digital appointment pass is successfully scanned and verified.',
    },
    {
      num: '02',
      title: 'Cancellation, Rescheduling & No-Show Policy',
      badge: 'Fair Policy',
      badgeColor: '#9a6b06',
      badgeBg: 'rgba(245, 185, 66, 0.16)',
      badgeBorder: 'rgba(217, 154, 30, 0.35)',
      content:
        'You may cancel or reschedule appointments with at least 2 hours advance notice at zero cost. Late cancellations under 2 hours or failure to attend (no-show) may incur a 20% reserved slot compensation fee to respect the preparation and blocked atelier schedule of your beauty specialist.',
    },
    {
      num: '03',
      title: 'Safe Premises & Atelier Etiquette',
      badge: 'Safety First',
      badgeColor: '#1d4ed8',
      badgeBg: 'rgba(59, 130, 246, 0.1)',
      badgeBorder: 'rgba(59, 130, 246, 0.28)',
      content:
        'For mobile home-call appointments, clients must provide a well-lit, hygienic, and safe environment. Both clients and specialists are protected by our Zero Tolerance Harassment standard. Specialists reserve the legal right to decline service without refund if workspace conditions are deemed hazardous.',
    },
    {
      num: '04',
      title: '24-Hour Quality Dispute Window',
      badge: 'Satisfaction Guarantee',
      badgeColor: '#7e22ce',
      badgeBg: 'rgba(168, 85, 247, 0.1)',
      badgeBorder: 'rgba(168, 85, 247, 0.28)',
      content:
        'If the delivered service materially diverges from the requested styling consultation, you have a 24-hour post-service dispute window to file a review before escrow settlement is closed. Our Concierge team mediates disputes using timestamped photo evidence.',
    },
    {
      num: '05',
      title: 'Non-Circumvention & Platform Guarantee',
      badge: 'Escrow Integrity',
      badgeColor: '#9a6b06',
      badgeBg: 'rgba(245, 185, 66, 0.16)',
      badgeBorder: 'rgba(217, 154, 30, 0.35)',
      content:
        'All appointments and transactions must strictly remain on the Style Corner platform. Attempting to book or pay specialists off-platform automatically voids escrow protections, emergency support, and dispute assistance, and may lead to account closure.',
    },
  ];

  const specialistTerms = [
    {
      num: '01',
      title: 'Professional Artistry & Mandatory Tool Sanitization',
      badge: 'Hygiene Standard',
      badgeColor: '#047857',
      badgeBg: 'rgba(16, 185, 129, 0.1)',
      badgeBorder: 'rgba(16, 185, 129, 0.28)',
      content:
        'As a verified Style Corner Specialist, you pledge to maintain elite craftsmanship and professional punctuality. You must thoroughly disinfect, sanitize, and sterilize all clippers, shears, combs, tweezers, lash implements, and styling tools prior to every client session.',
    },
    {
      num: '02',
      title: 'Direct Wallet Payouts & Commission Structure',
      badge: 'Guaranteed Payouts',
      badgeColor: '#9a6b06',
      badgeBg: 'rgba(245, 185, 66, 0.16)',
      badgeBorder: 'rgba(217, 154, 30, 0.35)',
      content:
        'Earnings are automatically disbursed to your Style Corner Specialist Wallet immediately upon client check-in pass validation. Wallet balances are eligible for instant bank withdrawal into your verified Nigerian bank account subject to standard platform service commission.',
    },
    {
      num: '03',
      title: 'Attendance Reliability & Cancellation Sanctions',
      badge: 'Reliability Tier',
      badgeColor: '#c2410c',
      badgeBg: 'rgba(249, 115, 22, 0.1)',
      badgeBorder: 'rgba(249, 115, 22, 0.28)',
      content:
        'Unannounced specialist cancellations or repeated tardiness severely damage platform trust. Specialists who cancel confirmed bookings without an emergency excuse within 4 hours of the appointment will receive a reliability penalty and may face temporary lookbook search delisting.',
    },
    {
      num: '04',
      title: 'Strict Non-Circumvention & Client Confidentiality',
      badge: 'Zero Tolerance',
      badgeColor: '#b91c1c',
      badgeBg: 'rgba(239, 68, 68, 0.1)',
      badgeBorder: 'rgba(239, 68, 68, 0.28)',
      content:
        'Client contact numbers, home addresses, and appointment notes are strictly confidential and must only be used to execute booked services. Soliciting clients for private off-platform payments or cash bypassing Style Corner is strictly prohibited and leads to immediate account ban and payout forfeiture.',
    },
    {
      num: '05',
      title: 'Lookbook Portfolio Authenticity & Licensing',
      badge: 'Original Work Only',
      badgeColor: '#7e22ce',
      badgeBg: 'rgba(168, 85, 247, 0.1)',
      badgeBorder: 'rgba(168, 85, 247, 0.28)',
      content:
        'All photographs, videos, hair styling, cuts, lash sets, nail architecture, and bridal looks uploaded to your profile lookbook must be your own authentic, original work. Using stock photos or another artist\'s work will lead to immediate profile suspension.',
    },
  ];

  const termsList = isSpecialist ? specialistTerms : customerTerms;

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: '100%',
        height: '100%',
        zIndex: 999999,
        backgroundColor: 'rgba(244, 246, 251, 0.94)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
        boxSizing: 'border-box',
        overflowY: 'auto',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '620px',
          maxHeight: '92vh',
          background: '#ffffff',
          border: '1.5px solid rgba(180, 130, 10, 0.28)',
          borderRadius: '24px',
          boxShadow: '0 24px 60px -12px rgba(15, 23, 42, 0.16), 0 0 36px rgba(245, 185, 66, 0.12)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          animation: 'termsFadeIn 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <style>{`
          @keyframes termsFadeIn {
            from { opacity: 0; transform: scale(0.97) translateY(12px); }
            to { opacity: 1; transform: scale(1) translateY(0); }
          }
          .terms-scroll::-webkit-scrollbar {
            width: 6px;
          }
          .terms-scroll::-webkit-scrollbar-track {
            background: rgba(15, 23, 42, 0.04);
          }
          .terms-scroll::-webkit-scrollbar-thumb {
            background: rgba(180, 130, 10, 0.28);
            border-radius: 10px;
          }
          .terms-scroll::-webkit-scrollbar-thumb:hover {
            background: rgba(180, 130, 10, 0.5);
          }
        `}</style>

        {/* ── HEADER ── */}
        <div
          style={{
            padding: '1.5rem 1.5rem 1.25rem',
            borderBottom: '1px solid rgba(15, 23, 42, 0.08)',
            background: 'linear-gradient(180deg, rgba(245, 185, 66, 0.09) 0%, #ffffff 100%)',
            textAlign: 'center',
            position: 'relative',
          }}
        >
          {/* Style Corner Logo */}
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '16px',
              margin: '0 auto 0.75rem',
              overflow: 'hidden',
              background: '#08090C',
              border: '2px solid #F5B942',
              boxShadow: '0 8px 20px rgba(245, 185, 66, 0.28)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '3px',
            }}
          >
            <img
              src="/pwa-icon-192.png"
              alt="Style Corner"
              style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '11px' }}
            />
          </div>

          {/* Badge */}
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.26rem 0.85rem',
              borderRadius: '50px',
              background: isSpecialist ? 'rgba(245, 185, 66, 0.14)' : 'rgba(16, 185, 129, 0.1)',
              border: `1px solid ${isSpecialist ? 'rgba(217, 154, 30, 0.38)' : 'rgba(16, 185, 129, 0.32)'}`,
              color: isSpecialist ? '#9a6b06' : '#047857',
              fontSize: '0.72rem',
              fontWeight: 800,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              fontFamily: "'Plus Jakarta Sans', sans-serif",
              marginBottom: '0.5rem',
            }}
          >
            <Sparkles size={12} />
            <span>{isSpecialist ? 'Specialist Partner Agreement' : 'Client Atelier Agreement'}</span>
          </div>

          <h2
            style={{
              margin: '0 0 0.4rem',
              fontFamily: "'Plus Jakarta Sans', sans-serif",
              fontSize: 'clamp(1.2rem, 4vw, 1.45rem)',
              fontWeight: 800,
              color: '#0f172a',
              letterSpacing: '-0.02em',
            }}
          >
            Terms of Service &amp; Atelier Policies
          </h2>

          <p
            style={{
              margin: 0,
              fontFamily: "'Plus Jakarta Sans', sans-serif",
              fontSize: '0.84rem',
              color: '#475569',
              lineHeight: 1.5,
              maxWidth: '500px',
              marginLeft: 'auto',
              marginRight: 'auto',
            }}
          >
            {isSpecialist
              ? 'Please review and accept our partner craftsmanship standards, escrow payout terms, and reliability guidelines to activate your specialist dashboard.'
              : 'Please review and accept our client escrow protections, cancellation guidelines, and safety policies to enter your atelier dashboard.'}
          </p>
        </div>

        {/* ── SCROLLABLE TERMS BODY ── */}
        <div
          className="terms-scroll"
          style={{
            padding: '1.25rem 1.5rem',
            overflowY: 'auto',
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            gap: '0.85rem',
            background: '#ffffff',
          }}
        >
          {termsList.map((item) => (
            <div
              key={item.num}
              style={{
                background: '#f8fafc',
                border: '1px solid rgba(15, 23, 42, 0.08)',
                borderRadius: '14px',
                padding: '1rem 1.15rem',
                transition: 'border-color 0.2s ease',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  marginBottom: '0.45rem',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  <span
                    style={{
                      fontFamily: "'Space Grotesk', monospace",
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      color: '#9a6b06',
                      background: 'rgba(245, 185, 66, 0.18)',
                      padding: '0.15rem 0.5rem',
                      borderRadius: '6px',
                    }}
                  >
                    {item.num}
                  </span>
                  <h4
                    style={{
                      margin: 0,
                      fontFamily: "'Plus Jakarta Sans', sans-serif",
                      fontSize: '0.94rem',
                      fontWeight: 700,
                      color: '#0f172a',
                    }}
                  >
                    {item.title}
                  </h4>
                </div>

                <span
                  style={{
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    color: item.badgeColor,
                    background: item.badgeBg,
                    border: `1px solid ${item.badgeBorder}`,
                    padding: '0.15rem 0.55rem',
                    borderRadius: '50px',
                    whiteSpace: 'nowrap',
                    fontFamily: "'Plus Jakarta Sans', sans-serif",
                  }}
                >
                  {item.badge}
                </span>
              </div>

              <p
                style={{
                  margin: 0,
                  fontFamily: "'Plus Jakarta Sans', sans-serif",
                  fontSize: '0.82rem',
                  color: '#334155',
                  lineHeight: 1.55,
                }}
              >
                {item.content}
              </p>
            </div>
          ))}
        </div>

        {/* ── FOOTER ACTIONS & ACCEPTANCE ── */}
        <div
          style={{
            padding: '1.25rem 1.5rem',
            borderTop: '1px solid rgba(15, 23, 42, 0.08)',
            background: '#f8fafc',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.9rem',
          }}
        >
          {error && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.55rem 0.85rem',
                borderRadius: '10px',
                background: 'rgba(239, 68, 68, 0.08)',
                border: '1px solid rgba(239, 68, 68, 0.25)',
                color: '#b91c1c',
                fontSize: '0.8rem',
                fontFamily: "'Plus Jakarta Sans', sans-serif",
              }}
            >
              <AlertCircle size={15} color="#dc2626" />
              <span>{error}</span>
            </div>
          )}

          {/* Interactive Checkbox */}
          <label
            onClick={() => setAgreed(!agreed)}
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.75rem',
              cursor: 'pointer',
              userSelect: 'none',
              WebkitUserSelect: 'none',
            }}
          >
            <div
              style={{
                width: '22px',
                height: '22px',
                borderRadius: '6px',
                border: `2px solid ${agreed ? '#d99a1e' : 'rgba(15, 23, 42, 0.25)'}`,
                background: agreed ? '#F5B942' : '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                marginTop: '1px',
                transition: 'all 0.18s ease',
              }}
            >
              {agreed && <Check size={15} color="#0f172a" strokeWidth={3} />}
            </div>
            <div style={{ flex: 1 }}>
              <span
                style={{
                  fontFamily: "'Plus Jakarta Sans', sans-serif",
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  color: agreed ? '#0f172a' : '#334155',
                  lineHeight: 1.45,
                  display: 'block',
                }}
              >
                I have read, understood, and accept the Style Corner {isSpecialist ? 'Specialist Partner Agreement' : 'Client Atelier Terms'} &amp; Policies.
              </span>
              <span
                style={{
                  fontFamily: "'Plus Jakarta Sans', sans-serif",
                  fontSize: '0.72rem',
                  color: '#64748b',
                  display: 'block',
                  marginTop: '2px',
                }}
              >
                Required to access your Style Corner {isSpecialist ? 'Expert' : 'Client'} account.
              </span>
            </div>
          </label>

          {/* Accept CTA Button */}
          <button
            type="button"
            onClick={handleAccept}
            disabled={!agreed || isSubmitting}
            style={{
              width: '100%',
              minHeight: '48px',
              borderRadius: '12px',
              border: 'none',
              background: agreed
                ? 'linear-gradient(135deg, #F5B942 0%, #E8912D 100%)'
                : '#e2e8f0',
              color: agreed ? '#08090C' : '#64748b',
              fontFamily: "'Plus Jakarta Sans', sans-serif",
              fontSize: '0.92rem',
              fontWeight: 800,
              cursor: agreed ? 'pointer' : 'not-allowed',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.55rem',
              boxShadow: agreed ? '0 10px 25px -4px rgba(245, 185, 66, 0.35)' : 'none',
              transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            {isSubmitting ? (
              <span>Recording Agreement...</span>
            ) : agreed ? (
              <>
                <span>Accept &amp; Continue to Atelier</span>
                <ArrowRight size={17} strokeWidth={2.6} />
              </>
            ) : (
              <>
                <Lock size={15} />
                <span>Check Box Above to Agree &amp; Continue</span>
              </>
            )}
          </button>

          {/* Escape Hatch: Sign Out */}
          <div style={{ textAlign: 'center' }}>
            <button
              type="button"
              onClick={() => logout(false)}
              style={{
                background: 'none',
                border: 'none',
                color: '#64748b',
                fontFamily: "'Plus Jakarta Sans', sans-serif",
                fontSize: '0.76rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.25rem 0.5rem',
                transition: 'color 0.15s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = '#dc2626')}
              onMouseLeave={(e) => (e.currentTarget.style.color = '#64748b')}
            >
              <LogOut size={13} />
              <span>Decline and Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
