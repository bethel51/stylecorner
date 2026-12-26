import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  QrCode,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Calendar,
  Clock,
  Scissors,
  User,
  ShieldCheck,
  RefreshCw,
  ArrowRight,
  Phone,
  X,
} from 'lucide-react';
import { PageContainer } from '../components/common/PageContainer';
import { StyleCornerLoader } from '../components/common/StyleCornerLoader';
import { Avatar } from '../components/common/Avatar';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api } from '../services/api';

export const ExpertCheckInPage = () => {
  const navigate = useNavigate();
  const { showToast } = useAuth();
  const { isDark } = useTheme();

  const [passCode, setPassCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [verifiedBooking, setVerifiedBooking] = useState(null);
  const [successMsg, setSuccessMsg] = useState('');

  const [bookings, setBookings] = useState([]);
  const [loadingBookings, setLoadingBookings] = useState(true);

  const loadBookings = async () => {
    setLoadingBookings(true);
    try {
      const data = await api.getBookings();
      setBookings(Array.isArray(data) ? data : []);
    } catch {
      setBookings([]);
    } finally {
      setLoadingBookings(false);
    }
  };

  useEffect(() => {
    loadBookings();
  }, []);

  const awaitingCheckIn = useMemo(
    () => bookings.filter((b) => b.status === 'accepted' && !b.checkedIn),
    [bookings]
  );

  const recentlyCheckedIn = useMemo(
    () => bookings.filter((b) => b.checkedIn === true || b.status === 'checked_in').slice(0, 5),
    [bookings]
  );

  const handleVerify = async (e, overrideCode = null) => {
    if (e) e.preventDefault();
    const rawInput = (overrideCode !== null ? overrideCode : passCode).trim().toUpperCase();
    if (!rawInput) {
      setErrorMsg('Please enter a valid pass code (e.g. SC-7492).');
      return;
    }

    setVerifying(true);
    setErrorMsg('');
    setSuccessMsg('');
    setVerifiedBooking(null);

    try {
      const formattedCode = rawInput.startsWith('SC-') ? rawInput : `SC-${rawInput}`;
      const res = await api.verifyCheckIn({ code: formattedCode });
      if (res && res.booking) {
        setVerifiedBooking(res.booking);
        setSuccessMsg(res.message || 'Client check-in verified successfully!');
        setBookings((prev) =>
          prev.map((b) => (b._id === res.booking._id ? { ...b, ...res.booking, checkedIn: true } : b))
        );
        showToast?.('Client arrival confirmed!', 'success');
      } else {
        setErrorMsg('No confirmed booking matched this pass code.');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to verify check-in code. Please check and try again.');
    } finally {
      setVerifying(false);
    }
  };

  const handleReset = () => {
    setPassCode('');
    setVerifiedBooking(null);
    setErrorMsg('');
    setSuccessMsg('');
  };

  const cardSurface = isDark ? '#141724' : '#ffffff';
  const innerSurface = isDark ? 'rgba(255, 255, 255, 0.04)' : '#f8fafc';
  const hairline = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.08)';
  const cardShadow = isDark
    ? '0 10px 28px -10px rgba(0, 0, 0, 0.55)'
    : '0 8px 24px -10px rgba(15, 23, 42, 0.06)';
  const textPrimary = isDark ? '#ffffff' : '#0f172a';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';
  const goldColor = '#f5b942';
  const goldText = isDark ? '#f5b942' : '#b47806';

  return (
    <PageContainer title="Atelier Check-In Desk" showBack={true}>
      <div
        style={{
          maxWidth: '600px',
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '1.15rem',
          paddingBottom: 'calc(5.5rem + env(safe-area-inset-bottom, 0px))',
        }}
      >
        {/* ── Hero Desk Header Card ── */}
        <div
          style={{
            background: cardSurface,
            borderRadius: '22px',
            padding: '1.25rem',
            border: `1px solid ${hairline}`,
            boxShadow: cardShadow,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', minWidth: 0, flex: 1 }}>
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '15px',
                background: isDark ? 'rgba(245, 185, 66, 0.14)' : 'rgba(245, 185, 66, 0.16)',
                border: '1px solid rgba(245, 185, 66, 0.32)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: goldText,
                flexShrink: 0,
              }}
            >
              <QrCode size={22} />
            </div>
            <div style={{ minWidth: 0 }}>
              <h2
                style={{
                  margin: 0,
                  fontSize: '1.18rem',
                  fontWeight: 900,
                  color: textPrimary,
                  fontFamily: 'Plus Jakarta Sans',
                }}
              >
                Atelier Check-In Desk
              </h2>
              <p style={{ margin: '0.18rem 0 0', fontSize: '0.78rem', color: textSecondary }}>
                Verify client pass codes &amp; confirm salon arrival
              </p>
            </div>
          </div>

          <div
            style={{
              background: awaitingCheckIn.length > 0 ? 'rgba(16, 185, 129, 0.12)' : innerSurface,
              border: `1px solid ${awaitingCheckIn.length > 0 ? 'rgba(16, 185, 129, 0.3)' : hairline}`,
              color: awaitingCheckIn.length > 0 ? (isDark ? '#34d399' : '#059669') : textSecondary,
              borderRadius: '50px',
              padding: '0.35rem 0.8rem',
              fontSize: '0.72rem',
              fontWeight: 800,
              fontFamily: 'Plus Jakarta Sans',
              whiteSpace: 'nowrap',
            }}
          >
            {awaitingCheckIn.length} Awaiting Check-In
          </div>
        </div>

        {/* ── Pass Verification Input Card ── */}
        <div
          style={{
            background: cardSurface,
            borderRadius: '22px',
            padding: '1.35rem 1.25rem',
            border: `1px solid ${hairline}`,
            boxShadow: cardShadow,
          }}
        >
          {!verifiedBooking ? (
            <form onSubmit={(e) => handleVerify(e)} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              <div>
                <label
                  htmlFor="checkin-pass-input"
                  style={{
                    display: 'block',
                    fontSize: '0.82rem',
                    fontWeight: 800,
                    color: textPrimary,
                    fontFamily: 'Plus Jakarta Sans',
                    marginBottom: '0.25rem',
                  }}
                >
                  Enter Client 6-Character Pass Code
                </label>
                <span style={{ fontSize: '0.74rem', color: textSecondary }}>
                  Codes start with <strong>SC-</strong> followed by 4 characters (or enter the last 4 characters).
                </span>
              </div>

              <div style={{ position: 'relative', width: '100%' }}>
                <input
                  id="checkin-pass-input"
                  type="text"
                  placeholder="SC-7492"
                  value={passCode}
                  onChange={(e) => setPassCode(e.target.value.toUpperCase())}
                  autoCapitalize="characters"
                  autoComplete="off"
                  style={{
                    width: '100%',
                    minWidth: 0,
                    height: '54px',
                    background: innerSurface,
                    border: errorMsg ? '1.5px solid #ef4444' : `1.5px solid ${hairline}`,
                    borderRadius: '14px',
                    padding: '0 2.75rem 0 1rem',
                    color: textPrimary,
                    fontFamily: 'monospace',
                    fontSize: '1.22rem',
                    fontWeight: 800,
                    letterSpacing: '0.14em',
                    textTransform: 'uppercase',
                    boxSizing: 'border-box',
                    outline: 'none',
                  }}
                />
                {passCode && (
                  <button
                    type="button"
                    onClick={() => {
                      setPassCode('');
                      setErrorMsg('');
                    }}
                    aria-label="Clear pass code"
                    style={{
                      position: 'absolute',
                      right: '0.75rem',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      width: '28px',
                      height: '28px',
                      borderRadius: '50%',
                      border: 'none',
                      background: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)',
                      color: textSecondary,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={verifying || !passCode.trim()}
                style={{
                  width: '100%',
                  height: '50px',
                  borderRadius: '14px',
                  border: 'none',
                  background:
                    verifying || !passCode.trim()
                      ? isDark
                        ? 'rgba(245, 185, 66, 0.25)'
                        : 'rgba(245, 185, 66, 0.45)'
                      : 'linear-gradient(135deg, #f5b942 0%, #e0a32d 100%)',
                  color: verifying || !passCode.trim() ? (isDark ? '#94a3b8' : '#78350f') : '#0c0e14',
                  fontFamily: 'Plus Jakarta Sans',
                  fontSize: '0.92rem',
                  fontWeight: 900,
                  cursor: verifying || !passCode.trim() ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  boxShadow: passCode.trim() ? '0 6px 18px rgba(245, 185, 66, 0.28)' : 'none',
                }}
              >
                <ShieldCheck size={17} />
                <span>{verifying ? 'Verifying Pass...' : 'Verify Arrival'}</span>
              </button>

              {errorMsg && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    background: 'rgba(239, 68, 68, 0.1)',
                    border: '1px solid rgba(239, 68, 68, 0.28)',
                    color: '#ef4444',
                    borderRadius: '12px',
                    padding: '0.7rem 0.85rem',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                  }}
                >
                  <AlertCircle size={15} style={{ flexShrink: 0 }} />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div
                style={{
                  background: innerSurface,
                  border: `1px dashed ${hairline}`,
                  borderRadius: '14px',
                  padding: '0.85rem 1rem',
                  textAlign: 'center',
                }}
              >
                <p style={{ margin: 0, fontSize: '0.76rem', color: textSecondary, lineHeight: 1.5 }}>
                  Ask the client to open their <strong style={{ color: textPrimary }}>Style Corner Pass</strong> in their Bookings page to view their check-in code.
                </p>
              </div>
            </form>
          ) : (
            <div>
              <div
                style={{
                  background: 'rgba(16, 185, 129, 0.12)',
                  border: '1px solid rgba(16, 185, 129, 0.35)',
                  borderRadius: '16px',
                  padding: '1rem',
                  marginBottom: '1rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                }}
              >
                <CheckCircle2 size={24} color="#10b981" style={{ flexShrink: 0 }} />
                <div>
                  <h4 style={{ margin: 0, color: isDark ? '#34d399' : '#059669', fontSize: '0.95rem', fontFamily: 'Plus Jakarta Sans', fontWeight: 900 }}>
                    Arrival Verified!
                  </h4>
                  <p style={{ margin: '0.15rem 0 0', color: textSecondary, fontSize: '0.78rem' }}>
                    {successMsg}
                  </p>
                </div>
              </div>

              <div
                style={{
                  background: innerSurface,
                  border: `1px solid ${hairline}`,
                  borderRadius: '16px',
                  padding: '1rem',
                  marginBottom: '1rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.6rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <span style={{ fontSize: '0.78rem', color: textSecondary }}>Client</span>
                  <strong style={{ fontSize: '0.86rem', color: textPrimary }}>{verifiedBooking.clientName}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <span style={{ fontSize: '0.78rem', color: textSecondary }}>Service</span>
                  <strong style={{ fontSize: '0.86rem', color: goldText }}>{verifiedBooking.service}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <span style={{ fontSize: '0.78rem', color: textSecondary }}>Time Slot</span>
                  <span style={{ fontSize: '0.84rem', color: textPrimary, fontWeight: 600 }}>
                    {verifiedBooking.date} at {verifiedBooking.time}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <span style={{ fontSize: '0.78rem', color: textSecondary }}>Payment Status</span>
                  <span
                    style={{
                      fontSize: '0.76rem',
                      fontWeight: 800,
                      color: verifiedBooking.paymentStatus === 'paid' ? '#10b981' : goldText,
                    }}
                  >
                    {verifiedBooking.paymentStatus === 'paid' ? '✓ PAID' : 'PENDING PAYMENT'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleReset}
                style={{
                  width: '100%',
                  height: '46px',
                  borderRadius: '13px',
                  border: 'none',
                  background: 'linear-gradient(135deg, #f5b942 0%, #e0a32d 100%)',
                  color: '#0c0e14',
                  fontFamily: 'Plus Jakarta Sans',
                  fontSize: '0.86rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.4rem',
                }}
              >
                <Sparkles size={15} /> Verify Another Client
              </button>
            </div>
          )}
        </div>

        {/* ── Confirmed Sessions Awaiting Check-In ── */}
        <div
          style={{
            background: cardSurface,
            borderRadius: '22px',
            padding: '1.25rem',
            border: `1px solid ${hairline}`,
            boxShadow: cardShadow,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.9rem', gap: '0.5rem' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: textPrimary, fontFamily: 'Plus Jakarta Sans' }}>
                Scheduled Clients Awaiting Arrival
              </h3>
              <p style={{ margin: '0.15rem 0 0', fontSize: '0.74rem', color: textSecondary }}>
                Tap a session below to load or verify their check-in pass
              </p>
            </div>
            <button
              type="button"
              onClick={loadBookings}
              style={{
                background: innerSurface,
                border: `1px solid ${hairline}`,
                color: goldText,
                borderRadius: '10px',
                padding: '0.4rem 0.65rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                fontSize: '0.72rem',
                fontWeight: 700,
              }}
            >
              <RefreshCw size={12} /> Refresh
            </button>
          </div>

          {loadingBookings ? (
            <StyleCornerLoader size="sm" label="StyleCorner" sublabel="Loading scheduled sessions" showBar={true} inline />
          ) : awaitingCheckIn.length === 0 ? (
            <div style={{ background: innerSurface, border: `1px dashed ${hairline}`, borderRadius: '14px', padding: '1.25rem', textAlign: 'center' }}>
              <p style={{ margin: '0 0 0.45rem', fontSize: '0.8rem', color: textSecondary }}>
                No confirmed sessions waiting for check-in right now.
              </p>
              <button
                type="button"
                onClick={() => navigate('/expert/appointments')}
                style={{
                  background: 'none',
                  border: 'none',
                  color: goldText,
                  fontSize: '0.76rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.28rem',
                }}
              >
                View All Appointments <ArrowRight size={13} />
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              {awaitingCheckIn.map((b) => (
                <div
                  key={b._id}
                  style={{
                    background: innerSurface,
                    border: `1px solid ${hairline}`,
                    borderRadius: '15px',
                    padding: '0.9rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0, flex: 1 }}>
                    <Avatar
                      src={b.clientAvatar || ''}
                      name={b.clientName || 'Confirmed Client'}
                      size={40}
                      borderRadius="12px"
                    />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.2rem' }}>
                        <strong style={{ fontSize: '0.88rem', color: textPrimary, fontFamily: 'Plus Jakarta Sans' }}>
                          {b.clientName || 'Confirmed Client'}
                        </strong>
                        {b.paymentStatus === 'paid' && (
                          <span style={{ fontSize: '0.62rem', fontWeight: 800, color: '#10b981', background: 'rgba(16, 185, 129, 0.12)', padding: '0.1rem 0.45rem', borderRadius: '50px' }}>
                            PAID
                          </span>
                        )}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.74rem', color: textSecondary, flexWrap: 'wrap' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                          <Scissors size={11} color={goldText} /> {b.service}
                        </span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                          <Calendar size={11} /> {b.date}
                        </span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                          <Clock size={11} /> {b.time}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    {b.clientPhone && b.clientPhone !== 'N/A' && (
                      <a
                        href={`tel:${String(b.clientPhone).replace(/[^0-9+]/g, '')}`}
                        style={{
                          background: cardSurface,
                          border: `1px solid ${hairline}`,
                          color: isDark ? '#60a5fa' : '#0284c7',
                          borderRadius: '10px',
                          width: '34px',
                          height: '34px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          textDecoration: 'none',
                        }}
                        title="Call client"
                      >
                        <Phone size={14} />
                      </a>
                    )}
                    {b.checkInCode ? (
                      <button
                        type="button"
                        onClick={() => {
                          setPassCode(b.checkInCode);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        style={{
                          background: isDark ? 'rgba(245, 185, 66, 0.16)' : 'rgba(245, 185, 66, 0.2)',
                          border: '1px solid rgba(245, 185, 66, 0.35)',
                          color: goldText,
                          borderRadius: '10px',
                          padding: '0.42rem 0.78rem',
                          fontSize: '0.74rem',
                          fontFamily: 'Plus Jakarta Sans',
                          fontWeight: 800,
                          cursor: 'pointer',
                        }}
                      >
                        Use Code
                      </button>
                    ) : (
                      <span style={{ fontSize: '0.7rem', color: textSecondary }}>Awaiting Pass</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {recentlyCheckedIn.length > 0 && (
            <div style={{ marginTop: '1rem', paddingTop: '0.9rem', borderTop: `1px solid ${hairline}` }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#10b981', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.55rem' }}>
                Recently Checked In
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                {recentlyCheckedIn.map((b) => (
                  <div
                    key={b._id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '0.76rem',
                      color: textSecondary,
                      padding: '0.45rem 0.65rem',
                      borderRadius: '10px',
                      background: innerSurface,
                    }}
                  >
                    <span style={{ color: textPrimary, fontWeight: 700 }}>{b.clientName} · {b.service}</span>
                    <span style={{ color: '#10b981', fontWeight: 800 }}>✓ Arrived</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </PageContainer>
  );
};

export default ExpertCheckInPage;
