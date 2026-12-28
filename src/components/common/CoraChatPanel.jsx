import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Send,
  RefreshCw,
  Copy,
  Check,
  ArrowRight,
  AlertTriangle,
  Sparkles,
  Trash2,
  Clock,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  MapPin,
  Calendar,
  Star,
  LifeBuoy,
  Mic,
  MicOff,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

const ROLE_PROMPTS = {
  customer: [
    { label: 'Find a barber', prompt: 'Find me a verified barber' },
    { label: 'Hair & nails', prompt: 'Recommend hair stylists and nail technicians' },
    { label: 'Manage bookings', prompt: 'Check and help me manage my bookings' },
    { label: 'Scan account', prompt: 'Scan everything on my account' },
    { label: 'Support & payment', prompt: 'I need help with payments or customer support' },
  ],
  staff: [
    { label: 'Scan studio', prompt: 'Scan everything on my studio dashboard' },
    { label: 'Unpriced services', prompt: 'Check my unpriced services' },
    { label: 'Draft client reply', prompt: 'Draft a warm welcome message for a client' },
    { label: '3rd-Friday payout', prompt: 'Summarize my earnings and payout schedule' },
  ],
  vendor: [
    { label: 'Scan store', prompt: 'Scan everything on my store dashboard' },
    { label: 'Check low stock', prompt: 'Audit my low stock inventory' },
    { label: 'Write promo caption', prompt: 'Write a promo caption for my store products' },
    { label: 'Escrow & payout', prompt: 'Summarize my escrow and orders' },
  ],
  food_vendor: [
    { label: 'Scan kitchen', prompt: 'Scan everything on my kitchen dashboard' },
    { label: 'Sold-out watch', prompt: 'Check sold out dishes on my menu' },
    { label: 'Kitchen rush tips', prompt: 'Check my active kitchen prep tickets and escrow' },
    { label: 'Draft food promo', prompt: 'Write a food promo caption for customers' },
  ],
};

const ROLE_INTRO = {
  customer:
    'Ask me naturally to find barbers, hair stylists, nail techs, makeup artists & tailors, manage your bookings, remember your preferences, track deliveries, or help with payments & support.',
  staff:
    'I scan for pending client requests, unpriced services, missing Lookbook samples, draft warm client replies, and track your ₦ Naira payouts.',
  vendor:
    'I monitor unshipped orders, detect low/out-of-stock SKUs, write product promo copy, and track your ₦ Naira escrow balance.',
  food_vendor:
    'I watch live prep tickets, flag sold-out menu items, write mouth-watering food promos, and track your kitchen ₦ Naira escrow releases.',
};

const formatNaira = (amount) => {
  const num = Number(amount || 0);
  if (Number.isNaN(num)) return '₦0';
  return `₦${num.toLocaleString('en-NG')}`;
};

const CORA_TIME_SLOTS = [
  '9:00 AM',
  '10:00 AM',
  '11:00 AM',
  '12:00 PM',
  '1:00 PM',
  '2:00 PM',
  '3:00 PM',
  '4:00 PM',
  '5:00 PM',
  '6:00 PM',
  '7:00 PM',
  '8:00 PM',
];

const getUpcomingSlotDates = (days = 14) => {
  const result = [];
  for (let i = 0; i < days; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const iso = `${yyyy}-${mm}-${dd}`;
    const label = i === 0 ? `Today (${iso})` : d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    result.push({ iso, label });
  }
  return result;
};

export const CoraChatPanel = ({
  isOpen,
  onClose,
  role = 'customer',
  subStatus = {},
  walletBalance = 0,
  onSubscriptionExpired,
}) => {
  const navigate = useNavigate();
  const { user, showToast } = useAuth();
  const { isDark } = useTheme();

  const normalizedRole = role === 'expert' ? 'staff' : role;
  const userId = user?._id || user?.id || user?.email || 'member';
  const storageKey = `sc_cora_chat_${userId}_${normalizedRole}`;
  const firstName = user?.firstname || user?.email?.split('@')[0] || 'there';

  const makeWelcomeMessage = useCallback(
    () => ({
      id: 'cora-welcome',
      sender: 'cora',
      text: `Hi ${firstName}! I'm CORA, your personal StyleCorner concierge ✨\n\n${ROLE_INTRO[normalizedRole] || ROLE_INTRO.customer}`,
      timestamp: Date.now(),
    }),
    [firstName, normalizedRole]
  );

  const [messages, setMessages] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (_) {}
    return [makeWelcomeMessage()];
  });

  const [detections, setDetections] = useState([]);
  const [preferences, setPreferences] = useState(user?.coraPreferences || null);
  const [walletFormatted, setWalletFormatted] = useState(() => formatNaira(walletBalance));
  const [nextPayoutWindow, setNextPayoutWindow] = useState('');
  const [payoutWindowOpen, setPayoutWindowOpen] = useState(false);
  const [showDetections, setShowDetections] = useState(true);
  const [loadingDiag, setLoadingDiag] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [confirmCancelId, setConfirmCancelId] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('11:00 AM');
  const [reschedulingId, setReschedulingId] = useState(null);
  const [sentSupportIds, setSentSupportIds] = useState({});
  const [sendingSupportId, setSendingSupportId] = useState(null);
  const [listening, setListening] = useState(false);

  const scrollRef = useRef(null);
  const recognitionRef = useRef(null);
  const voiceSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => {
    if (walletBalance !== undefined && walletBalance !== null) {
      setWalletFormatted((prev) => prev || formatNaira(walletBalance));
    }
  }, [walletBalance]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(messages.slice(-40)));
    } catch (_) {}
  }, [messages, storageKey]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  const fetchDiagnostics = useCallback(async () => {
    if (!isOpen) return;
    setLoadingDiag(true);
    try {
      const res = await api.getAssistantDiagnostics();
      if (Array.isArray(res?.detections)) {
        setDetections(res.detections);
        const hasUrgent = res.detections.some((d) => d.severity === 'urgent');
        setShowDetections(hasUrgent || res.detections.length <= 2);
      }
      if (res?.preferences) setPreferences(res.preferences);
      if (res?.walletFormatted) setWalletFormatted(res.walletFormatted);
      if (res?.nextPayoutWindow) setNextPayoutWindow(res.nextPayoutWindow);
      if (typeof res?.payoutWindowOpen === 'boolean') setPayoutWindowOpen(res.payoutWindowOpen);
    } catch (err) {
      if (err.subscriptionRequired) {
        onSubscriptionExpired?.(err.assistantStatus);
        showToast(err.message || 'CORA subscription expired. Renew (₦5,200/mo) to continue.', 'error');
        onClose?.();
      }
    } finally {
      setLoadingDiag(false);
    }
  }, [isOpen, onSubscriptionExpired, onClose, showToast]);

  useEffect(() => {
    if (isOpen) {
      fetchDiagnostics();
      api
        .getAssistantHistory()
        .then((res) => {
          if (Array.isArray(res?.messages) && res.messages.length > 0) {
            setMessages(res.messages);
          }
        })
        .catch(() => {});
    } else if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (_) {}
      setListening(false);
    }
  }, [isOpen, fetchDiagnostics]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (_) {}
      }
    };
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending, isOpen]);

  const toggleVoiceInput = () => {
    if (!voiceSupported) {
      showToast('Voice dictation works best on Chrome, Edge, or Safari.', 'info');
      return;
    }
    if (listening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (_) {}
      setListening(false);
      return;
    }

    try {
      const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      const rec = new SpeechRec();
      rec.lang = 'en-NG';
      rec.interimResults = true;
      rec.continuous = false;

      const basePrefix = input.trim() ? `${input.trim()} ` : '';
      rec.onstart = () => setListening(true);
      rec.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i += 1) {
          transcript += event.results[i][0]?.transcript || '';
        }
        setInput(`${basePrefix}${transcript}`.trimStart());
      };
      rec.onerror = (event) => {
        setListening(false);
        if (event?.error === 'not-allowed') {
          showToast('Microphone permission denied — allow mic access in browser settings.', 'error');
        }
      };
      rec.onend = () => {
        setListening(false);
      };
      recognitionRef.current = rec;
      rec.start();
    } catch (_) {
      setListening(false);
      showToast('Could not start voice microphone.', 'error');
    }
  };

  const handleSend = async (promptOverride) => {
    const text = (promptOverride || input || '').trim();
    if (!text || sending) return;

    if (listening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (_) {}
      setListening(false);
    }

    const historySlice = messages.slice(-6).map((m) => ({
      sender: m.sender,
      text: String(m.text || '').slice(0, 220),
    }));

    const userMsg = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, userMsg]);
    if (!promptOverride) setInput('');
    setSending(true);

    try {
      const res = await api.askAssistant(text, historySlice);
      if (Array.isArray(res?.detections)) setDetections(res.detections);
      if (res?.preferences) setPreferences(res.preferences);

      const coraMsg = {
        id: `c-${Date.now()}`,
        sender: 'cora',
        text: res?.reply || 'Everything looks synced cleanly!',
        copyDraft: res?.copyDraft || null,
        suggestedAction: res?.suggestedAction || null,
        expertCards: Array.isArray(res?.expertCards) ? res.expertCards : [],
        bookingCards: Array.isArray(res?.bookingCards) ? res.bookingCards : [],
        supportTicketPrompt: res?.supportTicketPrompt || null,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, coraMsg]);
    } catch (err) {
      if (err.subscriptionRequired) {
        onSubscriptionExpired?.(err.assistantStatus);
        showToast(err.message || 'CORA 30-day plan ended. Renew for ₦5,200/mo.', 'error');
        onClose?.();
        return;
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'cora',
          text: err.message || 'I hit a quick connection snag — please give me one more try and I will be right with you.',
          timestamp: Date.now(),
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleCancelBookingInChat = async (booking) => {
    if (!booking?.id || cancellingId) return;
    setCancellingId(booking.id);
    try {
      await api.updateBookingStatus(booking.id, 'cancelled');
      setConfirmCancelId(null);
      setMessages((prev) => [
        ...prev.map((m) =>
          Array.isArray(m.bookingCards)
            ? {
                ...m,
                bookingCards: m.bookingCards.map((b) =>
                  b.id === booking.id ? { ...b, status: 'cancelled', canCancel: false } : b
                ),
              }
            : m
        ),
        {
          id: `c-cancel-${Date.now()}`,
          sender: 'cora',
          text: `All done, ${firstName} — your booking for "${booking.service}" with ${booking.stylist} has been cancelled cleanly.${booking.isPaid ? ' Any paid escrow funds are marked for refund.' : ''} Let me know whenever you'd like to rebook another slot!`,
          suggestedAction: { label: 'Book a New Slot', path: '/booking' },
          timestamp: Date.now(),
        },
      ]);
      showToast('Booking cancelled smoothly', 'success');
      fetchDiagnostics();
    } catch (err) {
      showToast(err.message || 'Could not cancel booking right now.', 'error');
    } finally {
      setCancellingId(null);
    }
  };

  const openRescheduleForBooking = (booking) => {
    const upcomingDates = getUpcomingSlotDates(14);
    const fallbackDate = upcomingDates[1]?.iso || upcomingDates[0]?.iso || new Date().toISOString().split('T')[0];
    setRescheduleTarget(booking.id);
    setRescheduleDate(booking.date >= (upcomingDates[0]?.iso || '') ? booking.date : fallbackDate);
    setRescheduleTime(CORA_TIME_SLOTS.includes(booking.time) ? booking.time : '11:00 AM');
    setConfirmCancelId(null);
  };

  const handleConfirmRescheduleInChat = async (booking) => {
    if (!booking?.id || !rescheduleDate || !rescheduleTime || reschedulingId) return;
    setReschedulingId(booking.id);
    try {
      await api.rescheduleBooking(booking.id, rescheduleDate, rescheduleTime);
      setRescheduleTarget(null);
      setMessages((prev) => [
        ...prev.map((m) =>
          Array.isArray(m.bookingCards)
            ? {
                ...m,
                bookingCards: m.bookingCards.map((b) =>
                  b.id === booking.id ? { ...b, date: rescheduleDate, time: rescheduleTime } : b
                ),
              }
            : m
        ),
        {
          id: `c-resched-${Date.now()}`,
          sender: 'cora',
          text: `All updated, ${firstName}! Your **${booking.service}** session with **${booking.stylist}** has moved cleanly to **${rescheduleDate} at ${rescheduleTime}**. I also notified ${booking.stylist} right away!`,
          suggestedAction: { label: 'Open My Bookings', path: '/my-bookings' },
          timestamp: Date.now(),
        },
      ]);
      showToast(`Rescheduled to ${rescheduleDate} at ${rescheduleTime}`, 'success');
      fetchDiagnostics();
    } catch (err) {
      showToast(err.message || 'Could not reschedule this booking.', 'error');
    } finally {
      setReschedulingId(null);
    }
  };

  const handleSendSupportTicket = async (msgId, promptInfo) => {
    if (!promptInfo || sendingSupportId || sentSupportIds[msgId]) return;
    setSendingSupportId(msgId);
    try {
      const res = await api.submitAssistantSupport(promptInfo.subject, promptInfo.summary);
      setSentSupportIds((prev) => ({ ...prev, [msgId]: true }));
      showToast(res?.message || 'Priority support ticket logged!', 'success');
      setMessages((prev) => [
        ...prev,
        {
          id: `c-sup-${Date.now()}`,
          sender: 'cora',
          text: `Done, ${firstName}! I sent your priority note ("${promptInfo.subject}") straight to StyleCorner Concierge and dropped a confirmation inside your Notifications. We'll follow up with care shortly.`,
          suggestedAction: { label: 'Open Notifications', path: '/notifications' },
          timestamp: Date.now(),
        },
      ]);
    } catch (err) {
      showToast(err.message || 'Unable to send support note right now.', 'error');
    } finally {
      setSendingSupportId(null);
    }
  };

  const handleCopy = async (id, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      showToast('Copied text draft to clipboard', 'success');
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch (_) {
      showToast('Unable to copy automatically — please select the text.', 'error');
    }
  };

  const handleNavigate = (path) => {
    if (!path) return;
    onClose?.();
    navigate(path);
  };

  const handleClearChat = () => {
    setMessages([makeWelcomeMessage()]);
    api.clearAssistantHistory().catch(() => {});
    showToast('CORA chat cleared across devices', 'info');
  };

  if (!isOpen) return null;

  const isFood = normalizedRole === 'food_vendor';
  const accent = isFood ? '#fb923c' : '#f5b942';
  const bgPage = isDark ? '#0b0d14' : '#f8fafc';
  const bgSurface = isDark ? '#151824' : '#ffffff';
  const bgBubbleCora = isDark ? '#1a1f30' : '#ffffff';
  const hairline = isDark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.09)';
  const textPrimary = isDark ? '#f8fafc' : '#0f172a';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';
  const prompts = ROLE_PROMPTS[normalizedRole] || ROLE_PROMPTS.customer;
  const daysLeft = Number(subStatus?.daysRemaining || 30);

  const hasSavedPrefs =
    normalizedRole === 'customer' &&
    (preferences?.preferredArea || (Array.isArray(preferences?.favoriteServices) && preferences.favoriteServices.length > 0));

  return createPortal(
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 18 }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 9999,
          width: '100%',
          maxWidth: '100vw',
          height: '100dvh',
          maxHeight: '100dvh',
          overflow: 'hidden',
          background: bgPage,
          color: textPrimary,
          display: 'flex',
          flexDirection: 'column',
          boxSizing: 'border-box',
          paddingTop: 'env(safe-area-inset-top, 0px)',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
      >
        {/* ── Mobile-Swept Header ── */}
        <header
          style={{
            flexShrink: 0,
            background: bgSurface,
            borderBottom: `1px solid ${hairline}`,
            padding: '0.6rem 0.75rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem',
            minWidth: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0, flex: 1 }}>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close CORA chat"
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '12px',
                border: `1px solid ${hairline}`,
                background: isDark ? 'rgba(255,255,255,0.04)' : '#f1f5f9',
                color: textPrimary,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                flexShrink: 0,
                touchAction: 'manipulation',
                WebkitTapHighlightColor: 'transparent',
              }}
            >
              <ArrowLeft size={19} />
            </button>

            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '13px',
                overflow: 'hidden',
                border: `1.5px solid ${accent}66`,
                flexShrink: 0,
                background: '#fdf8ef',
              }}
            >
              <img
                src="/images/cora-avatar.jpg"
                alt="CORA"
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            </div>

            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                <span style={{ fontWeight: 800, fontSize: '0.96rem', letterSpacing: '-0.01em' }}>CORA</span>
                <span
                  style={{
                    fontSize: '0.62rem',
                    fontWeight: 800,
                    padding: '2px 7px',
                    borderRadius: '999px',
                    background: 'rgba(16,185,129,0.14)',
                    color: isDark ? '#34d399' : '#047857',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '3px',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <ShieldCheck size={10} />
                  {daysLeft}d left
                </span>
              </div>
              <p
                style={{
                  margin: 0,
                  fontSize: '0.7rem',
                  color: textSecondary,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {walletFormatted ? `Wallet · ${walletFormatted}` : 'Personal Concierge'}
                {hasSavedPrefs
                  ? ` · ${[
                      ...(preferences?.favoriteServices?.slice(0, 1) || []),
                      preferences?.preferredArea,
                    ]
                      .filter(Boolean)
                      .join(' · ')}`
                  : ''}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
            <button
              type="button"
              onClick={fetchDiagnostics}
              disabled={loadingDiag}
              title="Re-scan dashboard"
              aria-label="Re-scan dashboard"
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '12px',
                border: `1px solid ${hairline}`,
                background: isDark ? 'rgba(255,255,255,0.04)' : '#f1f5f9',
                color: textPrimary,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                touchAction: 'manipulation',
                WebkitTapHighlightColor: 'transparent',
              }}
            >
              <RefreshCw
                size={17}
                style={{
                  animation: loadingDiag ? 'spin 1s linear infinite' : 'none',
                }}
              />
            </button>

            <button
              type="button"
              onClick={handleClearChat}
              title="Clear chat history"
              aria-label="Clear chat history"
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '12px',
                border: `1px solid ${hairline}`,
                background: isDark ? 'rgba(255,255,255,0.04)' : '#f1f5f9',
                color: textSecondary,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                touchAction: 'manipulation',
                WebkitTapHighlightColor: 'transparent',
              }}
            >
              <Trash2 size={17} />
            </button>
          </div>
        </header>

        {/* ── Collapsible Live Detections Strip (bounded height on mobile) ── */}
        {detections.length > 0 && (
          <div
            style={{
              flexShrink: 0,
              background: isDark ? 'rgba(245,185,66,0.05)' : '#fffbeb',
              borderBottom: `1px solid ${hairline}`,
              padding: '0.45rem 0.75rem',
            }}
          >
            <button
              type="button"
              onClick={() => setShowDetections((v) => !v)}
              style={{
                width: '100%',
                minHeight: '34px',
                border: 'none',
                background: 'transparent',
                padding: 0,
                color: textPrimary,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5rem',
                cursor: 'pointer',
                textAlign: 'left',
                touchAction: 'manipulation',
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  fontSize: '0.73rem',
                  fontWeight: 800,
                  color: isDark ? '#f5b942' : '#9a6b07',
                  minWidth: 0,
                }}
              >
                <Sparkles size={13} style={{ flexShrink: 0 }} />
                Live Scan ({detections.length})
                {nextPayoutWindow && (
                  <span
                    style={{
                      fontWeight: 600,
                      color: textSecondary,
                      fontSize: '0.67rem',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    · {payoutWindowOpen ? 'Payout Open' : `Payout: ${nextPayoutWindow}`}
                  </span>
                )}
              </span>
              {showDetections ? <ChevronUp size={16} color={textSecondary} /> : <ChevronDown size={16} color={textSecondary} />}
            </button>

            <AnimatePresence initial={false}>
              {showDetections && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  style={{
                    overflowY: 'auto',
                    maxHeight: '24dvh',
                    WebkitOverflowScrolling: 'touch',
                    marginTop: '0.4rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.4rem',
                  }}
                >
                  {detections.map((item) => {
                    const isUrgent = item.severity === 'urgent';
                    const isGood = item.severity === 'good';
                    const pillColor = isUrgent ? '#ef4444' : isGood ? '#10b981' : accent;

                    return (
                      <div
                        key={item.id}
                        style={{
                          background: bgSurface,
                          border: `1px solid ${pillColor}40`,
                          borderRadius: '12px',
                          padding: '0.55rem 0.65rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.55rem',
                          minWidth: 0,
                        }}
                      >
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              fontSize: '0.76rem',
                              fontWeight: 800,
                              color: textPrimary,
                              overflowWrap: 'anywhere',
                            }}
                          >
                            {isUrgent ? (
                              <AlertTriangle size={13} color={pillColor} style={{ flexShrink: 0 }} />
                            ) : (
                              <Clock size={13} color={pillColor} style={{ flexShrink: 0 }} />
                            )}
                            <span>{item.title}</span>
                          </div>
                          {item.detail && (
                            <p
                              style={{
                                margin: '0.15rem 0 0',
                                fontSize: '0.71rem',
                                lineHeight: 1.35,
                                color: textSecondary,
                                overflowWrap: 'anywhere',
                              }}
                            >
                              {item.detail}
                            </p>
                          )}
                        </div>

                        {item.path && (
                          <button
                            type="button"
                            onClick={() => handleNavigate(item.path)}
                            style={{
                              minHeight: '34px',
                              padding: '0.35rem 0.65rem',
                              borderRadius: '999px',
                              border: `1px solid ${pillColor}55`,
                              background: `${pillColor}18`,
                              color: isDark ? '#ffffff' : '#0f172a',
                              fontSize: '0.71rem',
                              fontWeight: 800,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.25rem',
                              cursor: 'pointer',
                              flexShrink: 0,
                              whiteSpace: 'nowrap',
                              touchAction: 'manipulation',
                            }}
                          >
                            {item.actionLabel || 'Open'}
                            <ArrowRight size={12} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* ── Scrollable Conversation Stream ── */}
        <div
          ref={scrollRef}
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            overflowX: 'hidden',
            WebkitOverflowScrolling: 'touch',
            padding: '0.85rem 0.8rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem',
          }}
        >
          {messages.map((msg) => {
            const isUser = msg.sender === 'user';
            return (
              <div
                key={msg.id}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: isUser ? 'flex-end' : 'flex-start',
                  maxWidth: '100%',
                  minWidth: 0,
                }}
              >
                <div
                  style={{
                    maxWidth: isUser ? '86%' : '92%',
                    minWidth: 0,
                    background: isUser ? `linear-gradient(135deg, ${accent} 0%, #d99b1e 100%)` : bgBubbleCora,
                    color: isUser ? '#0f172a' : textPrimary,
                    border: isUser ? 'none' : `1px solid ${hairline}`,
                    borderRadius: isUser ? '18px 18px 5px 18px' : '18px 18px 18px 5px',
                    padding: '0.75rem 0.9rem',
                    fontSize: '0.86rem',
                    fontWeight: isUser ? 600 : 500,
                    lineHeight: 1.48,
                    whiteSpace: 'pre-wrap',
                    overflowWrap: 'anywhere',
                    wordBreak: 'break-word',
                    boxShadow: isDark ? '0 4px 14px rgba(0,0,0,0.18)' : '0 3px 12px rgba(15,23,42,0.04)',
                  }}
                >
                  {msg.text}

                  {/* Smart Service Discovery: Interactive Expert Cards */}
                  {!isUser && Array.isArray(msg.expertCards) && msg.expertCards.length > 0 && (
                    <div
                      style={{
                        marginTop: '0.7rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.5rem',
                        minWidth: 0,
                      }}
                    >
                      {msg.expertCards.map((exp) => (
                        <div
                          key={exp.id}
                          style={{
                            background: isDark ? 'rgba(255,255,255,0.04)' : '#f8fafc',
                            border: `1px solid ${hairline}`,
                            borderRadius: '14px',
                            padding: '0.65rem',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.45rem',
                            minWidth: 0,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0 }}>
                            {exp.avatarUrl ? (
                              <img
                                src={exp.avatarUrl}
                                alt={exp.name}
                                style={{
                                  width: '40px',
                                  height: '40px',
                                  borderRadius: '12px',
                                  objectFit: 'cover',
                                  flexShrink: 0,
                                }}
                              />
                            ) : (
                              <div
                                style={{
                                  width: '40px',
                                  height: '40px',
                                  borderRadius: '12px',
                                  background: `${accent}26`,
                                  color: isDark ? accent : '#9a6b07',
                                  fontWeight: 900,
                                  fontSize: '0.88rem',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  flexShrink: 0,
                                }}
                              >
                                {(exp.name || 'S').slice(0, 1).toUpperCase()}
                              </div>
                            )}

                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div style={{ fontWeight: 800, fontSize: '0.82rem', color: textPrimary, overflowWrap: 'anywhere' }}>
                                {exp.name}
                              </div>
                              <div style={{ fontSize: '0.71rem', color: textSecondary, display: 'flex', alignItems: 'center', gap: '0.3rem', flexWrap: 'wrap' }}>
                                <span>{exp.specialty}</span>
                                {exp.rating > 0 && (
                                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', color: '#f5b942', fontWeight: 700 }}>
                                    <Star size={10} fill="#f5b942" />
                                    {exp.rating.toFixed(1)}
                                  </span>
                                )}
                              </div>
                              <div style={{ fontSize: '0.69rem', color: textSecondary, display: 'flex', alignItems: 'center', gap: '0.25rem', marginTop: '2px' }}>
                                <MapPin size={10} style={{ flexShrink: 0 }} />
                                <span style={{ overflowWrap: 'anywhere' }}>{exp.location}</span>
                              </div>
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.45rem', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '0.72rem', fontWeight: 800, color: isDark ? accent : '#9a6b07' }}>
                              {exp.startingPrice > 0 ? `From ${formatNaira(exp.startingPrice)}` : exp.startingService}
                            </span>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                onClick={() => handleNavigate(exp.profilePath)}
                                style={{
                                  minHeight: '36px',
                                  padding: '0.35rem 0.65rem',
                                  borderRadius: '10px',
                                  border: `1px solid ${hairline}`,
                                  background: bgSurface,
                                  color: textPrimary,
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  touchAction: 'manipulation',
                                }}
                              >
                                Profile
                              </button>
                              <button
                                type="button"
                                onClick={() => handleNavigate(exp.bookPath)}
                                style={{
                                  minHeight: '36px',
                                  padding: '0.35rem 0.72rem',
                                  borderRadius: '10px',
                                  border: 'none',
                                  background: `linear-gradient(135deg, ${accent} 0%, #d99b1e 100%)`,
                                  color: '#0f172a',
                                  fontSize: '0.72rem',
                                  fontWeight: 800,
                                  cursor: 'pointer',
                                  touchAction: 'manipulation',
                                }}
                              >
                                Book Now
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Booking Management Cards */}
                  {!isUser && Array.isArray(msg.bookingCards) && msg.bookingCards.length > 0 && (
                    <div
                      style={{
                        marginTop: '0.7rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.5rem',
                        minWidth: 0,
                      }}
                    >
                      {msg.bookingCards.map((bk) => {
                        const isCancelled = bk.status === 'cancelled';
                        return (
                          <div
                            key={bk.id}
                            style={{
                              background: isDark ? 'rgba(255,255,255,0.04)' : '#f8fafc',
                              border: `1px solid ${hairline}`,
                              borderRadius: '14px',
                              padding: '0.68rem',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '0.4rem',
                              minWidth: 0,
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                              <span style={{ fontWeight: 800, fontSize: '0.8rem', color: textPrimary }}>
                                {bk.service}
                              </span>
                              <span
                                style={{
                                  fontSize: '0.64rem',
                                  fontWeight: 800,
                                  textTransform: 'uppercase',
                                  padding: '2px 7px',
                                  borderRadius: '999px',
                                  background: isCancelled
                                    ? 'rgba(239,68,68,0.14)'
                                    : bk.status === 'accepted' || bk.status === 'completed'
                                      ? 'rgba(16,185,129,0.15)'
                                      : `${accent}24`,
                                  color: isCancelled ? '#ef4444' : bk.status === 'accepted' || bk.status === 'completed' ? '#10b981' : isDark ? accent : '#9a6b07',
                                }}
                              >
                                {bk.status}
                              </span>
                            </div>

                            <div style={{ fontSize: '0.72rem', color: textSecondary, display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                              <Calendar size={11} />
                              <span>
                                {bk.stylist} · {bk.date}
                                {bk.time ? ` @ ${bk.time}` : ''}
                              </span>
                            </div>

                            <div style={{ fontSize: '0.71rem', color: textSecondary, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.35rem' }}>
                              <span>
                                {formatNaira(bk.price)} · {bk.isPaid ? 'Escrow Paid' : 'Unpaid'}
                              </span>
                              {bk.checkInCode && (
                                <span style={{ fontWeight: 800, color: '#10b981' }}>Pass: {bk.checkInCode}</span>
                              )}
                            </div>

                            {!isCancelled && (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.15rem' }}>
                                <button
                                  type="button"
                                  onClick={() => handleNavigate(bk.managePath)}
                                  style={{
                                    minHeight: '36px',
                                    padding: '0.35rem 0.7rem',
                                    borderRadius: '10px',
                                    border: `1px solid ${accent}55`,
                                    background: `${accent}18`,
                                    color: isDark ? accent : '#9a6b07',
                                    fontSize: '0.72rem',
                                    fontWeight: 800,
                                    cursor: 'pointer',
                                    touchAction: 'manipulation',
                                  }}
                                >
                                  {!bk.isPaid ? 'Pay & Confirm' : 'Open Pass & Chat'}
                                </button>

                                {(bk.status === 'pending' || bk.status === 'accepted') && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      rescheduleTarget === bk.id
                                        ? setRescheduleTarget(null)
                                        : openRescheduleForBooking(bk)
                                    }
                                    style={{
                                      minHeight: '36px',
                                      padding: '0.35rem 0.65rem',
                                      borderRadius: '10px',
                                      border: `1px solid ${hairline}`,
                                      background: bgSurface,
                                      color: textPrimary,
                                      fontSize: '0.72rem',
                                      fontWeight: 700,
                                      cursor: 'pointer',
                                      touchAction: 'manipulation',
                                    }}
                                  >
                                    {rescheduleTarget === bk.id ? 'Close' : 'Reschedule'}
                                  </button>
                                )}

                                {bk.canCancel && (
                                  confirmCancelId === bk.id ? (
                                    <button
                                      type="button"
                                      disabled={cancellingId === bk.id}
                                      onClick={() => handleCancelBookingInChat(bk)}
                                      style={{
                                        minHeight: '36px',
                                        padding: '0.35rem 0.7rem',
                                        borderRadius: '10px',
                                        border: 'none',
                                        background: '#ef4444',
                                        color: '#ffffff',
                                        fontSize: '0.72rem',
                                        fontWeight: 800,
                                        cursor: 'pointer',
                                        touchAction: 'manipulation',
                                      }}
                                    >
                                      {cancellingId === bk.id ? 'Cancelling...' : 'Confirm Cancel'}
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmCancelId(bk.id)}
                                      style={{
                                        minHeight: '36px',
                                        padding: '0.35rem 0.65rem',
                                        borderRadius: '10px',
                                        border: `1px solid rgba(239,68,68,0.35)`,
                                        background: 'transparent',
                                        color: '#ef4444',
                                        fontSize: '0.72rem',
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                        touchAction: 'manipulation',
                                      }}
                                    >
                                      Cancel Request
                                    </button>
                                  )
                                )}
                              </div>
                            )}

                            {!isCancelled && rescheduleTarget === bk.id && (
                              <div
                                style={{
                                  marginTop: '0.35rem',
                                  padding: '0.55rem',
                                  borderRadius: '11px',
                                  background: bgSurface,
                                  border: `1px solid ${accent}45`,
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '0.45rem',
                                }}
                              >
                                <div style={{ fontSize: '0.72rem', fontWeight: 800, color: textPrimary }}>
                                  Pick a new date & time slot:
                                </div>
                                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                                  <select
                                    value={rescheduleDate}
                                    onChange={(e) => setRescheduleDate(e.target.value)}
                                    style={{
                                      flex: '1 1 130px',
                                      minHeight: '38px',
                                      borderRadius: '9px',
                                      border: `1px solid ${hairline}`,
                                      background: bgPage,
                                      color: textPrimary,
                                      padding: '0.35rem 0.5rem',
                                      fontSize: '16px',
                                    }}
                                  >
                                    {getUpcomingSlotDates(14).map((d) => (
                                      <option key={d.iso} value={d.iso}>
                                        {d.label}
                                      </option>
                                    ))}
                                  </select>
                                  <select
                                    value={rescheduleTime}
                                    onChange={(e) => setRescheduleTime(e.target.value)}
                                    style={{
                                      flex: '1 1 105px',
                                      minHeight: '38px',
                                      borderRadius: '9px',
                                      border: `1px solid ${hairline}`,
                                      background: bgPage,
                                      color: textPrimary,
                                      padding: '0.35rem 0.5rem',
                                      fontSize: '16px',
                                    }}
                                  >
                                    {CORA_TIME_SLOTS.map((t) => (
                                      <option key={t} value={t}>
                                        {t}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <button
                                  type="button"
                                  disabled={reschedulingId === bk.id}
                                  onClick={() => handleConfirmRescheduleInChat(bk)}
                                  style={{
                                    minHeight: '38px',
                                    borderRadius: '10px',
                                    border: 'none',
                                    background: `linear-gradient(135deg, ${accent} 0%, #d99b1e 100%)`,
                                    color: '#0f172a',
                                    fontSize: '0.75rem',
                                    fontWeight: 800,
                                    cursor: reschedulingId === bk.id ? 'wait' : 'pointer',
                                    touchAction: 'manipulation',
                                  }}
                                >
                                  {reschedulingId === bk.id ? 'Saving New Slot...' : 'Save New Slot'}
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Copy Draft Block */}
                  {!isUser && msg.copyDraft && (
                    <div
                      style={{
                        marginTop: '0.65rem',
                        padding: '0.65rem',
                        borderRadius: '12px',
                        background: isDark ? 'rgba(255,255,255,0.04)' : '#f8fafc',
                        border: `1px dashed ${accent}66`,
                        fontSize: '0.78rem',
                        lineHeight: 1.45,
                        color: textPrimary,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      <div style={{ marginBottom: '0.45rem' }}>{msg.copyDraft}</div>
                      <button
                        type="button"
                        onClick={() => handleCopy(msg.id, msg.copyDraft)}
                        style={{
                          minHeight: '36px',
                          padding: '0.35rem 0.7rem',
                          borderRadius: '999px',
                          border: `1px solid ${hairline}`,
                          background: bgSurface,
                          color: textPrimary,
                          fontSize: '0.73rem',
                          fontWeight: 700,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          cursor: 'pointer',
                          touchAction: 'manipulation',
                        }}
                      >
                        {copiedId === msg.id ? <Check size={13} color="#10b981" /> : <Copy size={13} />}
                        {copiedId === msg.id ? 'Copied' : 'Copy draft'}
                      </button>
                    </div>
                  )}

                  {/* Priority Support Ticket & Navigation Actions */}
                  {!isUser && (msg.supportTicketPrompt || msg.suggestedAction?.path) && (
                    <div style={{ marginTop: '0.55rem', display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                      {msg.supportTicketPrompt && (
                        <button
                          type="button"
                          disabled={Boolean(sentSupportIds[msg.id] || sendingSupportId === msg.id)}
                          onClick={() => handleSendSupportTicket(msg.id, msg.supportTicketPrompt)}
                          style={{
                            minHeight: '38px',
                            padding: '0.4rem 0.8rem',
                            borderRadius: '999px',
                            border: 'none',
                            background: sentSupportIds[msg.id] ? 'rgba(16,185,129,0.18)' : 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
                            color: sentSupportIds[msg.id] ? '#10b981' : '#ffffff',
                            fontSize: '0.74rem',
                            fontWeight: 800,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            cursor: sentSupportIds[msg.id] ? 'default' : 'pointer',
                            touchAction: 'manipulation',
                          }}
                        >
                          <LifeBuoy size={13} />
                          {sentSupportIds[msg.id]
                            ? 'Support Ticket Sent'
                            : sendingSupportId === msg.id
                              ? 'Sending Ticket...'
                              : 'Send Support Ticket'}
                        </button>
                      )}

                      {msg.suggestedAction?.path && (
                        <button
                          type="button"
                          onClick={() => handleNavigate(msg.suggestedAction.path)}
                          style={{
                            minHeight: '38px',
                            padding: '0.4rem 0.8rem',
                            borderRadius: '999px',
                            border: `1px solid ${accent}66`,
                            background: `${accent}18`,
                            color: isDark ? accent : '#9a6b07',
                            fontSize: '0.75rem',
                            fontWeight: 800,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            cursor: 'pointer',
                            touchAction: 'manipulation',
                          }}
                        >
                          {msg.suggestedAction.label || 'Take Action'}
                          <ArrowRight size={13} />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {sending && (
            <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
              <div
                style={{
                  background: bgBubbleCora,
                  border: `1px solid ${hairline}`,
                  borderRadius: '18px 18px 18px 5px',
                  padding: '0.7rem 0.95rem',
                  fontSize: '0.82rem',
                  color: textSecondary,
                }}
              >
                CORA is thinking & checking live matches…
              </div>
            </div>
          )}
        </div>

        {/* ── Mobile-Swept Footer: Horizontal Quick Chips + 16px Input ── */}
        <footer
          style={{
            flexShrink: 0,
            background: bgSurface,
            borderTop: `1px solid ${hairline}`,
            padding: '0.55rem 0.75rem 0.75rem',
            minWidth: 0,
            width: '100%',
            boxSizing: 'border-box',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              overflowX: 'auto',
              maxWidth: '100%',
              WebkitOverflowScrolling: 'touch',
              scrollbarWidth: 'none',
              paddingBottom: '0.5rem',
            }}
          >
            {prompts.map((item) => (
              <button
                key={item.label}
                type="button"
                disabled={sending}
                onClick={() => handleSend(item.prompt)}
                style={{
                  flexShrink: 0,
                  minHeight: '34px',
                  padding: '0.35rem 0.75rem',
                  borderRadius: '999px',
                  border: `1px solid ${hairline}`,
                  background: isDark ? 'rgba(255,255,255,0.04)' : '#f1f5f9',
                  color: textPrimary,
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  cursor: sending ? 'default' : 'pointer',
                  whiteSpace: 'nowrap',
                  touchAction: 'manipulation',
                  WebkitTapHighlightColor: 'transparent',
                }}
              >
                {item.label}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              minWidth: 0,
              width: '100%',
            }}
          >
            <button
              type="button"
              onClick={toggleVoiceInput}
              disabled={sending}
              title={listening ? 'Stop listening' : 'Speak to CORA'}
              aria-label={listening ? 'Stop listening' : 'Speak to CORA'}
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '14px',
                border: listening ? '1.5px solid #ef4444' : `1px solid ${hairline}`,
                background: listening ? 'rgba(239,68,68,0.14)' : isDark ? 'rgba(255,255,255,0.04)' : '#f1f5f9',
                color: listening ? '#ef4444' : textPrimary,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: sending ? 'default' : 'pointer',
                flexShrink: 0,
                touchAction: 'manipulation',
                WebkitTapHighlightColor: 'transparent',
              }}
            >
              {listening ? <MicOff size={18} /> : <Mic size={18} />}
            </button>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={listening ? 'Listening — speak naturally...' : 'Ask CORA to find pros, manage bookings, or help...'}
              disabled={sending}
              style={{
                flex: 1,
                minWidth: 0,
                minHeight: '44px',
                borderRadius: '14px',
                border: listening ? '1.5px solid #ef4444' : `1px solid ${hairline}`,
                background: isDark ? 'rgba(255,255,255,0.04)' : '#f8fafc',
                color: textPrimary,
                padding: '0.6rem 0.8rem',
                fontSize: '16px',
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />

            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Send message to CORA"
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '14px',
                border: 'none',
                background: input.trim() && !sending ? `linear-gradient(135deg, ${accent} 0%, #d99b1e 100%)` : hairline,
                color: input.trim() && !sending ? '#0f172a' : textSecondary,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: input.trim() && !sending ? 'pointer' : 'default',
                flexShrink: 0,
                touchAction: 'manipulation',
                WebkitTapHighlightColor: 'transparent',
              }}
            >
              <Send size={18} />
            </button>
          </form>
        </footer>
      </motion.div>
    </AnimatePresence>,
    document.body
  );
};
