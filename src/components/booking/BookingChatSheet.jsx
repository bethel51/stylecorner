import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Send,
  MessageSquare,
  Calendar,
  Clock,
  MapPin,
  Scissors,
  Loader2,
  ChevronDown,
  Check,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import { api } from '../../services/api';
import { useTheme } from '../../context/ThemeContext';
import { Avatar } from '../common/Avatar';
import { StyleCornerLoader } from '../common/StyleCornerLoader';

// ─── Helpers ─────────────────────────────────────────────────────────────────

const formatTime = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return d.toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit', hour12: true });
};

const formatDateLabel = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });
};

const groupMessagesByDate = (messages) => {
  const groups = [];
  let lastDate = null;
  messages.forEach((msg) => {
    const label = formatDateLabel(msg.createdAt);
    if (label !== lastDate) {
      groups.push({ type: 'date-divider', label });
      lastDate = label;
    }
    groups.push({ type: 'message', ...msg });
  });
  return groups;
};

const CUSTOMER_QUICK_REPLIES = [
  'Hello! Looking forward to my session ✨',
  "I'm on my way 📍",
  'Running about 10 mins late ⏳',
  "I'm outside / arrived ✅",
];

const SPECIALIST_QUICK_REPLIES = [
  'Hello! Looking forward to hosting you ✨',
  'Studio is ready for you ✅',
  'On my way to your address 📍',
  'Please have your SC pass code handy 🎫',
];

// ─── Full-Screen Booking Chat Panel ───────────────────────────────────────────

/**
 * BookingChatSheet — Full-screen real-time chat panel between customer & specialist
 * Smoothly adapts to light mode & dark mode via useTheme().
 */
export const BookingChatSheet = ({ booking, currentUserEmail, viewerRole, isOpen, onClose }) => {
  const { isDark } = useTheme();
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const [showBookingDetails, setShowBookingDetails] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  const [viewportMetrics, setViewportMetrics] = useState(null);

  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const inputRef = useRef(null);
  const pollingRef = useRef(null);
  const prevMsgCount = useRef(0);

  // Track mobile breakpoint + visualViewport height for smooth iOS/Android keyboard docking
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    const mq = window.matchMedia?.('(max-width: 639px)');
    const updateMobile = () => setIsMobile(mq ? mq.matches : window.innerWidth < 640);
    updateMobile();
    if (mq?.addEventListener) mq.addEventListener('change', updateMobile);
    else mq?.addListener?.(updateMobile);

    const vv = window.visualViewport;
    const updateViewport = () => {
      if (!vv) return;
      setViewportMetrics({ height: vv.height, offsetTop: vv.offsetTop });
    };
    if (vv) {
      updateViewport();
      vv.addEventListener('resize', updateViewport);
      vv.addEventListener('scroll', updateViewport);
    }

    const onEsc = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onEsc);

    return () => {
      if (mq?.removeEventListener) mq.removeEventListener('change', updateMobile);
      else mq?.removeListener?.(updateMobile);
      if (vv) {
        vv.removeEventListener('resize', updateViewport);
        vv.removeEventListener('scroll', updateViewport);
      }
      window.removeEventListener('keydown', onEsc);
    };
  }, [isOpen, onClose]);

  const scrollToBottom = useCallback((smooth = true) => {
    messagesEndRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' });
  }, []);

  // Lock background page scroll while full-screen chat panel is open
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  // ── Fetch ───────────────────────────────────────────────────────────────────
  const fetchMessages = useCallback(async (silent = false) => {
    if (!booking?._id) return;
    if (!silent) setLoading(true);
    try {
      const data = await api.getBookingMessages(booking._id);
      setMessages(data.messages || []);
      setError(null);
    } catch (err) {
      if (!silent) setError(err.message);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [booking?._id]);

  // ── Lifecycle & Polling ─────────────────────────────────────────────────────
  useEffect(() => {
    if (!isOpen || !booking?._id) return;
    setMessages([]);
    setInputText('');
    setError(null);
    setLoading(true);
    setShowBookingDetails(false);
    prevMsgCount.current = 0;

    fetchMessages(false).then(() => {
      setTimeout(() => scrollToBottom(false), 100);
    });

    pollingRef.current = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      fetchMessages(true);
    }, 5000);
    return () => clearInterval(pollingRef.current);
  }, [isOpen, booking?._id, fetchMessages, scrollToBottom]);

  // ── Auto-scroll on new messages ─────────────────────────────────────────────
  useEffect(() => {
    if (messages.length > prevMsgCount.current) {
      const container = messagesContainerRef.current;
      if (container) {
        const distFromBottom = container.scrollHeight - container.scrollTop - container.clientHeight;
        if (distFromBottom < 160 || prevMsgCount.current === 0) {
          scrollToBottom(prevMsgCount.current > 0);
        }
      }
    }
    prevMsgCount.current = messages.length;
  }, [messages, scrollToBottom]);

  const handleManualRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    await fetchMessages(true);
    setRefreshing(false);
  };

  // ── Scroll button visibility ────────────────────────────────────────────────
  const handleScroll = () => {
    const c = messagesContainerRef.current;
    if (!c) return;
    setShowScrollBtn(c.scrollHeight - c.scrollTop - c.clientHeight > 140);
  };

  // ── Send ────────────────────────────────────────────────────────────────────
  const handleSend = async (customText) => {
    const text = (typeof customText === 'string' ? customText : inputText).trim();
    if (!text || sending) return;
    setSending(true);
    if (typeof customText !== 'string') {
      setInputText('');
      if (inputRef.current) inputRef.current.style.height = 'auto';
    }

    const tempId = `temp-${Date.now()}`;
    const optimisticMsg = {
      _id: tempId,
      text,
      sender: viewerRole === 'customer' ? (booking.clientName || 'Me') : (booking.stylist || 'Me'),
      senderRole: viewerRole === 'specialist' ? 'specialist' : 'customer',
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticMsg]);
    setTimeout(() => scrollToBottom(), 40);

    try {
      const data = await api.sendBookingMessage(booking._id, text);
      setMessages(data.messages || []);
      setTimeout(() => scrollToBottom(), 80);
    } catch {
      setMessages((prev) => prev.filter((m) => m._id !== tempId));
      if (typeof customText !== 'string') setInputText(text);
      setError('Failed to send message. Please try again.');
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (!isOpen || !booking) return null;

  const userEmail = (currentUserEmail || '').trim().toLowerCase();
  const clientEmail = (booking.clientEmail || '').trim().toLowerCase();
  const isCustomer = viewerRole === 'customer' || userEmail === clientEmail;
  const otherParty = isCustomer ? (booking.stylist || 'Your Specialist') : (booking.clientName || 'Client');
  const quickReplies = isCustomer ? CUSTOMER_QUICK_REPLIES : SPECIALIST_QUICK_REPLIES;
  const isPaid = String(booking.paymentStatus || '').startsWith('paid');
  const groupedItems = groupMessagesByDate(messages);

  // Adaptive Theme Palette (Light & Dark)
  const palette = isDark
    ? {
        backdrop: '#07080c',
        panelBg: '#0b0d13',
        headerBg: '#121520',
        threadBg: '#0b0d13',
        composerBg: '#121520',
        surfaceMuted: '#191d2b',
        bubbleReceivedBg: '#181c29',
        bubbleReceivedBorder: 'rgba(255, 255, 255, 0.08)',
        bubbleSentBg: 'linear-gradient(135deg, #f5b942 0%, #d4af37 100%)',
        bubbleSentText: '#0c0e14',
        bubbleSentMeta: 'rgba(12, 14, 20, 0.72)',
        border: 'rgba(255, 255, 255, 0.08)',
        textPrimary: '#f8fafc',
        textSecondary: '#94a3b8',
        textMuted: '#64748b',
        accent: '#f5b942',
        accentSoft: 'rgba(245, 185, 66, 0.12)',
        accentBorder: 'rgba(245, 185, 66, 0.28)',
        systemBg: 'rgba(245, 185, 66, 0.08)',
        systemBorder: 'rgba(245, 185, 66, 0.22)',
        systemText: '#fcd34d',
        inputBg: '#1a1e2c',
        chipBg: '#191d2b',
      }
    : {
        backdrop: '#f1f5f9',
        panelBg: '#ffffff',
        headerBg: '#ffffff',
        threadBg: '#f6f7fb',
        composerBg: '#ffffff',
        surfaceMuted: '#f1f5f9',
        bubbleReceivedBg: '#ffffff',
        bubbleReceivedBorder: 'rgba(15, 23, 42, 0.08)',
        bubbleSentBg: 'linear-gradient(135deg, #d4af37 0%, #b88b1e 100%)',
        bubbleSentText: '#ffffff',
        bubbleSentMeta: 'rgba(255, 255, 255, 0.85)',
        border: 'rgba(15, 23, 42, 0.08)',
        textPrimary: '#0f172a',
        textSecondary: '#475569',
        textMuted: '#64748b',
        accent: '#b47806',
        accentSoft: 'rgba(212, 175, 55, 0.1)',
        accentBorder: 'rgba(212, 175, 55, 0.28)',
        systemBg: '#fef9ec',
        systemBorder: 'rgba(212, 175, 55, 0.28)',
        systemText: '#92600a',
        inputBg: '#f3f5f9',
        chipBg: '#f8fafc',
      };

  const panelContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Chat with ${otherParty}`}
      style={{
        position: 'fixed',
        top: viewportMetrics ? `${viewportMetrics.offsetTop}px` : 0,
        left: 0,
        right: 0,
        height: viewportMetrics ? `${viewportMetrics.height}px` : '100dvh',
        zIndex: 99999,
        background: palette.backdrop,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'stretch',
        animation: 'bcsPanelEnter 0.2s cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      {/* Centered responsive shell (edge-to-edge on mobile, wide sleek atelier panel on desktop) */}
      <div
        style={{
          width: '100%',
          maxWidth: isMobile ? '100%' : '820px',
          height: '100%',
          maxHeight: '100%',
          background: palette.panelBg,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          position: 'relative',
          borderLeft: isMobile ? 'none' : `1px solid ${palette.border}`,
          borderRight: isMobile ? 'none' : `1px solid ${palette.border}`,
          boxShadow: isMobile ? 'none' : (isDark ? '0 24px 60px rgba(0, 0, 0, 0.65)' : '0 24px 60px rgba(15, 23, 42, 0.1)'),
        }}
      >
        {/* ── FULL-SCREEN TOP HEADER ── */}
        <header
          style={{
            background: palette.headerBg,
            borderBottom: `1px solid ${palette.border}`,
            padding: isMobile ? '0.6rem 0.75rem' : '0.75rem 1rem',
            paddingTop: isMobile ? 'max(0.6rem, env(safe-area-inset-top))' : '0.75rem',
            flexShrink: 0,
            zIndex: 3,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: isMobile ? '0.45rem' : '0.65rem' }}>
            {/* Back Button + Recipient Identity */}
            <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? '0.5rem' : '0.65rem', minWidth: 0, flex: 1 }}>
              <button
                type="button"
                onClick={onClose}
                aria-label="Back to dashboard"
                style={{
                  width: isMobile ? '36px' : '38px',
                  height: isMobile ? '36px' : '38px',
                  borderRadius: '12px',
                  background: palette.surfaceMuted,
                  border: `1px solid ${palette.border}`,
                  color: palette.textPrimary,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0,
                  touchAction: 'manipulation',
                }}
              >
                <ArrowLeft size={18} />
              </button>

              <div style={{ position: 'relative', flexShrink: 0 }}>
                <Avatar
                  src={isCustomer ? (booking.stylistAvatar || booking.stylistId?.avatarUrl || '') : (booking.clientAvatar || '')}
                  name={otherParty}
                  size={isMobile ? 36 : 40}
                  borderRadius="50%"
                />
                <span
                  style={{
                    position: 'absolute',
                    bottom: 0,
                    right: 0,
                    width: '10px',
                    height: '10px',
                    borderRadius: '50%',
                    background: '#10b981',
                    border: `2px solid ${palette.headerBg}`,
                  }}
                />
              </div>

              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <h2
                    style={{
                      fontFamily: 'var(--font-heading, Plus Jakarta Sans)',
                      fontWeight: 800,
                      fontSize: '0.98rem',
                      color: palette.textPrimary,
                      margin: 0,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {otherParty}
                  </h2>
                  {isPaid && <ShieldCheck size={14} color="#10b981" style={{ flexShrink: 0 }} />}
                </div>
                <div
                  style={{
                    fontFamily: 'var(--font-body, Inter)',
                    fontSize: '0.73rem',
                    color: palette.textSecondary,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {booking.service || 'Atelier Appointment'} {booking.date ? `· ${booking.date}` : ''}
                </div>
              </div>
            </div>

            {/* Right Actions: Booking Info Toggle & Manual Refresh */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.38rem', flexShrink: 0 }}>
              <button
                type="button"
                onClick={() => setShowBookingDetails((prev) => !prev)}
                style={{
                  background: showBookingDetails ? palette.accentSoft : palette.surfaceMuted,
                  border: `1px solid ${showBookingDetails ? palette.accentBorder : palette.border}`,
                  borderRadius: '999px',
                  padding: isMobile ? '0.34rem 0.58rem' : '0.38rem 0.72rem',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  fontFamily: 'var(--font-heading, Plus Jakarta Sans)',
                  color: showBookingDetails ? palette.accent : palette.textSecondary,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  touchAction: 'manipulation',
                }}
              >
                <Scissors size={12} />
                <span>Details</span>
              </button>

              <button
                type="button"
                onClick={handleManualRefresh}
                aria-label="Refresh messages"
                style={{
                  width: '34px',
                  height: '34px',
                  borderRadius: '11px',
                  background: palette.surfaceMuted,
                  border: `1px solid ${palette.border}`,
                  color: palette.textSecondary,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  touchAction: 'manipulation',
                }}
              >
                <RefreshCw size={14} style={{ animation: refreshing ? 'bcsSpin 0.8s linear infinite' : 'none' }} />
              </button>
            </div>
          </div>

          {/* Collapsible Appointment Summary Strip */}
          {showBookingDetails && (
            <div
              style={{
                marginTop: '0.6rem',
                background: palette.accentSoft,
                border: `1px solid ${palette.accentBorder}`,
                borderRadius: '14px',
                padding: '0.6rem 0.8rem',
                display: 'flex',
                flexWrap: 'wrap',
                gap: '0.4rem 0.8rem',
                alignItems: 'center',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', color: palette.textPrimary, fontSize: '0.75rem', fontWeight: 700 }}>
                <Scissors size={13} color={palette.accent} /> {booking.service || 'Service'}
              </span>
              {booking.date && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', color: palette.textSecondary, fontSize: '0.73rem' }}>
                  <Calendar size={12} color={palette.accent} /> {booking.date}
                </span>
              )}
              {booking.time && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', color: palette.textSecondary, fontSize: '0.73rem' }}>
                  <Clock size={12} color={palette.accent} /> {booking.time}
                </span>
              )}
              {booking.location && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', color: palette.textSecondary, fontSize: '0.73rem', wordBreak: 'break-word' }}>
                  <MapPin size={12} color={palette.accent} style={{ flexShrink: 0 }} /> {booking.location}
                </span>
              )}
              <span
                style={{
                  marginLeft: 'auto',
                  background: isPaid ? 'rgba(16, 185, 129, 0.14)' : 'rgba(245, 185, 66, 0.14)',
                  border: `1px solid ${isPaid ? 'rgba(16, 185, 129, 0.3)' : 'rgba(245, 185, 66, 0.35)'}`,
                  borderRadius: '999px',
                  padding: '0.14rem 0.55rem',
                  fontSize: '0.67rem',
                  fontWeight: 800,
                  color: isPaid ? '#10b981' : palette.accent,
                }}
              >
                {isPaid ? '✓ PAID ESCROW' : '⏳ PENDING'}
              </span>
            </div>
          )}
        </header>

        {/* ── MESSAGE THREAD AREA + FLOATING SCROLL FAB ── */}
        <div style={{ flex: 1, minHeight: 0, position: 'relative', display: 'flex', flexDirection: 'column' }}>
          <div
            ref={messagesContainerRef}
            onScroll={handleScroll}
            style={{
              flex: 1,
              overflowY: 'auto',
              WebkitOverflowScrolling: 'touch',
              overscrollBehavior: 'contain',
              background: palette.threadBg,
              padding: isMobile ? '0.85rem 0.75rem 0.7rem' : '1rem 1rem 0.75rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.35rem',
            }}
          >
          {loading ? (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <StyleCornerLoader
                size="sm"
                label="StyleCorner"
                sublabel="Loading conversation"
                showBar={true}
                inline
              />
            </div>
          ) : error ? (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.65rem', color: '#ef4444', textAlign: 'center', padding: '2rem' }}>
              <span style={{ fontSize: '0.86rem', fontWeight: 600, maxWidth: 280, lineHeight: 1.5 }}>{error}</span>
              <button
                type="button"
                onClick={() => fetchMessages(false)}
                style={{
                  background: palette.surfaceMuted,
                  border: `1px solid ${palette.border}`,
                  color: palette.textPrimary,
                  borderRadius: '999px',
                  padding: '0.45rem 1rem',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Retry
              </button>
            </div>
          ) : messages.length === 0 ? (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.85rem', textAlign: 'center', padding: '2rem 1.25rem' }}>
              <div
                style={{
                  width: 62,
                  height: 62,
                  borderRadius: '20px',
                  background: palette.accentSoft,
                  border: `1.5px solid ${palette.accentBorder}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <MessageSquare size={26} color={palette.accent} />
              </div>
              <div>
                <div style={{ fontFamily: 'var(--font-heading, Plus Jakarta Sans)', fontWeight: 800, fontSize: '1rem', color: palette.textPrimary, marginBottom: '0.35rem' }}>
                  Message {otherParty}
                </div>
                <div style={{ fontFamily: 'var(--font-body, Inter)', fontSize: '0.8rem', color: palette.textSecondary, lineHeight: 1.55, maxWidth: 290 }}>
                  Coordinate timing, studio directions, or prep notes for your {booking.service || 'appointment'}.
                </div>
              </div>
            </div>
          ) : (
            groupedItems.map((item, idx) => {
              if (item.type === 'date-divider') {
                return (
                  <div key={`div-${idx}`} style={{ display: 'flex', justifyContent: 'center', margin: '0.75rem 0 0.5rem' }}>
                    <span
                      style={{
                        background: palette.surfaceMuted,
                        border: `1px solid ${palette.border}`,
                        borderRadius: '999px',
                        padding: '0.2rem 0.7rem',
                        fontSize: '0.67rem',
                        fontWeight: 700,
                        color: palette.textSecondary,
                        fontFamily: 'var(--font-heading, Plus Jakarta Sans)',
                      }}
                    >
                      {item.label}
                    </span>
                  </div>
                );
              }

              const msg = item;
              const isSystem = msg.senderRole === 'system';
              const isSelf = (isCustomer && msg.senderRole === 'customer') || (!isCustomer && msg.senderRole === 'specialist');

              if (isSystem) {
                return (
                  <div key={msg._id || idx} style={{ display: 'flex', justifyContent: 'center', margin: '0.4rem 0' }}>
                    <div
                      style={{
                        background: palette.systemBg,
                        border: `1px solid ${palette.systemBorder}`,
                        borderRadius: '12px',
                        padding: '0.45rem 0.8rem',
                        maxWidth: '88%',
                        fontSize: '0.74rem',
                        color: palette.systemText,
                        fontWeight: 600,
                        textAlign: 'center',
                        lineHeight: 1.5,
                      }}
                    >
                      {msg.text}
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={msg._id || idx}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: isSelf ? 'flex-end' : 'flex-start',
                    marginBottom: '0.3rem',
                  }}
                >
                  {!isSelf && (
                    <span
                      style={{
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        color: palette.textMuted,
                        marginBottom: '0.2rem',
                        marginLeft: '0.35rem',
                        fontFamily: 'var(--font-heading, Plus Jakarta Sans)',
                      }}
                    >
                      {msg.sender || otherParty}
                    </span>
                  )}

                  <div
                    className={!isDark && isSelf ? 'keep-white' : undefined}
                    style={{
                      maxWidth: isMobile ? '84%' : '78%',
                      padding: '0.65rem 0.9rem',
                      borderRadius: isSelf ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                      background: isSelf ? palette.bubbleSentBg : palette.bubbleReceivedBg,
                      border: isSelf ? 'none' : `1px solid ${palette.bubbleReceivedBorder}`,
                      color: isSelf ? palette.bubbleSentText : palette.textPrimary,
                      fontSize: '0.88rem',
                      fontFamily: 'var(--font-body, Inter)',
                      lineHeight: 1.48,
                      wordBreak: 'break-word',
                      boxShadow: isSelf
                        ? '0 4px 14px rgba(212, 175, 55, 0.25)'
                        : isDark
                        ? '0 2px 8px rgba(0, 0, 0, 0.25)'
                        : '0 2px 8px rgba(15, 23, 42, 0.05)',
                    }}
                  >
                    <div>{msg.text}</div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'flex-end',
                        gap: '0.25rem',
                        marginTop: '0.25rem',
                        fontSize: '0.63rem',
                        fontWeight: 600,
                        color: isSelf ? palette.bubbleSentMeta : palette.textMuted,
                      }}
                    >
                      <span>{formatTime(msg.createdAt)}</span>
                      {isSelf && <Check size={11} strokeWidth={2.8} />}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
          </div>

          {/* ── Scroll-to-bottom FAB (anchored inside thread wrapper so it never overlaps quick replies) ── */}
          {showScrollBtn && (
            <button
              type="button"
              className={!isDark ? 'keep-white' : undefined}
              onClick={() => scrollToBottom()}
              aria-label="Scroll to latest message"
              style={{
                position: 'absolute',
                bottom: 14,
                right: 14,
                width: 38,
                height: 38,
                borderRadius: '50%',
                background: palette.bubbleSentBg,
                border: 'none',
                color: palette.bubbleSentText,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 6px 18px rgba(212, 175, 55, 0.35)',
                zIndex: 4,
                touchAction: 'manipulation',
              }}
            >
              <ChevronDown size={18} />
            </button>
          )}
        </div>

        {/* ── QUICK REPLIES + INPUT DOCK ── */}
        <div
          style={{
            borderTop: `1px solid ${palette.border}`,
            background: palette.composerBg,
            flexShrink: 0,
            paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
          }}
        >
          {/* Quick Suggestion Chips */}
          <div
            style={{
              display: 'flex',
              gap: '0.45rem',
              overflowX: 'auto',
              scrollbarWidth: 'none',
              padding: '0.55rem 0.9rem 0.35rem',
              WebkitOverflowScrolling: 'touch',
            }}
          >
            {quickReplies.map((reply) => (
              <button
                key={reply}
                type="button"
                onClick={() => handleSend(reply)}
                disabled={sending || loading}
                style={{
                  background: palette.chipBg,
                  border: `1px solid ${palette.border}`,
                  borderRadius: '999px',
                  padding: '0.32rem 0.72rem',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  color: palette.textSecondary,
                  whiteSpace: 'nowrap',
                  cursor: sending || loading ? 'not-allowed' : 'pointer',
                  flexShrink: 0,
                  touchAction: 'manipulation',
                }}
              >
                {reply}
              </button>
            ))}
          </div>

          {/* Input Row */}
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.5rem', padding: isMobile ? '0.3rem 0.75rem 0' : '0.35rem 0.9rem 0' }}>
            <textarea
              ref={inputRef}
              className="bcs-composer-input"
              value={inputText}
              onChange={(e) => {
                setInputText(e.target.value);
                e.target.style.height = 'auto';
                e.target.style.height = `${Math.min(e.target.scrollHeight, 110)}px`;
              }}
              onKeyDown={handleKeyDown}
              placeholder={`Message ${otherParty}…`}
              rows={1}
              disabled={sending || loading}
              style={{
                flex: 1,
                background: palette.inputBg,
                border: `1.5px solid ${palette.border}`,
                borderRadius: '20px',
                padding: '0.68rem 1rem',
                color: palette.textPrimary,
                fontSize: '16px',
                fontFamily: 'var(--font-body, Inter)',
                outline: 'none',
                resize: 'none',
                maxHeight: '110px',
                overflowY: 'auto',
                lineHeight: 1.4,
              }}
              onFocus={(e) => { e.target.style.borderColor = palette.accentBorder; }}
              onBlur={(e) => { e.target.style.borderColor = palette.border; }}
            />
            <button
              type="button"
              className={!isDark && inputText.trim() && !sending ? 'keep-white' : undefined}
              onClick={() => handleSend()}
              disabled={!inputText.trim() || sending || loading}
              aria-label="Send message"
              style={{
                width: 44,
                height: 44,
                borderRadius: '50%',
                background: inputText.trim() && !sending ? palette.bubbleSentBg : palette.surfaceMuted,
                border: inputText.trim() && !sending ? 'none' : `1px solid ${palette.border}`,
                color: inputText.trim() && !sending ? palette.bubbleSentText : palette.textMuted,
                cursor: inputText.trim() && !sending ? 'pointer' : 'not-allowed',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                boxShadow: inputText.trim() && !sending ? '0 4px 14px rgba(212, 175, 55, 0.35)' : 'none',
                transition: 'transform 0.12s ease',
              }}
            >
              {sending ? <Loader2 size={18} style={{ animation: 'bcsSpin 1s linear infinite' }} /> : <Send size={18} />}
            </button>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes bcsPanelEnter { from { opacity: 0; transform: translate3d(0, 14px, 0); } to { opacity: 1; transform: none; } }
        @keyframes bcsSpin       { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );

  if (typeof document === 'undefined') return panelContent;
  return createPortal(panelContent, document.body);
};
