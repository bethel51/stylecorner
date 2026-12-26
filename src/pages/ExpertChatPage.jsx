import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Search,
  Send,
  MessageSquare,
  Calendar,
  Clock,
  MapPin,
  Scissors,
  User,
  Phone,
  RefreshCw,
  CheckCircle,
  Hash,
  Sparkles,
  ChevronLeft,
  ChevronDown,
  Check,
  ShieldCheck,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api } from '../services/api';
import { PageContainer } from '../components/common/PageContainer';
import { Avatar } from '../components/common/Avatar';
import { StatusBadge } from '../components/common/StatusBadge';
import { StyleCornerLoader } from '../components/common/StyleCornerLoader';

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

const QUICK_REPLIES = [
  '👋 Hello! Looking forward to your session.',
  '📍 Please share your location or landmark.',
  '✅ Your booking is confirmed. See you soon!',
  '🔑 Please have your check-in pass code ready.',
  '⏳ Running about 5 minutes behind, on my way!',
];

export const ExpertChatPage = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryBookingId = searchParams.get('bookingId');
  const { user, showToast } = useAuth();
  const { isDark } = useTheme();

  const [bookings, setBookings] = useState([]);
  const [loadingBookings, setLoadingBookings] = useState(true);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Chat thread states
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [refreshingThread, setRefreshingThread] = useState(false);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [mobileView, setMobileView] = useState(() => (queryBookingId ? 'thread' : 'list')); // 'list' | 'thread'

  const messagesEndRef = useRef(null);
  const threadScrollRef = useRef(null);
  const composerRef = useRef(null);
  const pollingRef = useRef(null);

  // Track mobile breakpoint reactively across resize & orientation changes
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 767px)');
    const onChange = (e) => setIsMobile(e.matches);
    setIsMobile(mq.matches);
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else mq.addListener(onChange);
    return () => {
      if (mq.removeEventListener) mq.removeEventListener('change', onChange);
      else mq.removeListener(onChange);
    };
  }, []);

  const scrollToBottom = useCallback((smooth = true) => {
    messagesEndRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' });
  }, []);

  const handleThreadScroll = () => {
    const el = threadScrollRef.current;
    if (!el) return;
    setShowScrollBtn(el.scrollHeight - el.scrollTop - el.clientHeight > 140);
  };

  // Fetch expert bookings
  useEffect(() => {
    setLoadingBookings(true);
    api.getBookings()
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setBookings(list);
        if (queryBookingId) {
          const match = list.find((b) => String(b._id) === String(queryBookingId));
          if (match) {
            setSelectedBooking(match);
            setMobileView('thread');
          }
        } else if (list.length > 0 && window.innerWidth >= 768) {
          setSelectedBooking(list[0]);
        }
      })
      .catch((err) => {
        showToast(err.message || 'Failed to load bookings', 'error');
      })
      .finally(() => setLoadingBookings(false));
  }, [queryBookingId, showToast]);

  // Fetch messages for selected booking
  const fetchMessages = useCallback(async (silent = false) => {
    if (!selectedBooking?._id) return;
    if (!silent) setLoadingMessages(true);
    try {
      const data = await api.getBookingMessages(selectedBooking._id);
      setMessages(data.messages || []);
    } catch (err) {
      if (!silent) showToast(err.message || 'Failed to fetch messages', 'error');
    } finally {
      if (!silent) setLoadingMessages(false);
    }
  }, [selectedBooking?._id, showToast]);

  // Poll for new messages every 4 seconds
  useEffect(() => {
    if (!selectedBooking?._id) return;
    setMessages([]);
    setInputText('');
    fetchMessages(false).then(() => {
      setTimeout(() => scrollToBottom(false), 80);
    });

    pollingRef.current = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      fetchMessages(true);
    }, 4000);

    return () => clearInterval(pollingRef.current);
  }, [selectedBooking?._id, fetchMessages, scrollToBottom]);

  // Send message handler
  const handleSendMessage = async (textToSend) => {
    const text = (typeof textToSend === 'string' ? textToSend : inputText).trim();
    if (!text || sending || !selectedBooking?._id) return;

    setSending(true);
    setInputText('');
    if (composerRef.current) {
      composerRef.current.style.height = 'auto';
    }

    const tempId = `temp-${Date.now()}`;
    const optimisticMsg = {
      _id: tempId,
      text,
      sender: user?.firstname ? `${user.firstname} ${user.lastname || ''}`.trim() : 'Expert',
      senderRole: 'specialist',
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticMsg]);
    setTimeout(() => scrollToBottom(), 40);

    try {
      const data = await api.sendBookingMessage(selectedBooking._id, text);
      setMessages(data.messages || []);
      setTimeout(() => scrollToBottom(), 80);
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m._id !== tempId));
      setInputText(text);
      showToast('Failed to send message. Please retry.', 'error');
    } finally {
      setSending(false);
      composerRef.current?.focus();
    }
  };

  const handleManualThreadRefresh = async () => {
    if (refreshingThread || !selectedBooking?._id) return;
    setRefreshingThread(true);
    await fetchMessages(true);
    setRefreshingThread(false);
  };

  const handleBackToList = () => {
    setMobileView('list');
    if (queryBookingId) {
      setSearchParams({});
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // WhatsApp quick helper
  const openClientWhatsApp = (phone, name = 'Client') => {
    const clean = (phone || '').replace(/[^0-9+]/g, '');
    if (!clean) {
      showToast('No phone number registered for WhatsApp', 'error');
      return;
    }
    const intl = clean.startsWith('+') ? clean.slice(1) : clean.startsWith('0') ? '234' + clean.slice(1) : clean;
    const msg = encodeURIComponent(`Hello ${name}, this is ${user?.firstname || 'your Stylist'} from Style Corner regarding your booking.`);
    window.open(`https://wa.me/${intl}?text=${msg}`, '_blank');
  };

  // Filter client list
  const filteredClients = useMemo(() => {
    return bookings.filter((b) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      const name = (b.clientName || '').toLowerCase();
      const service = (b.service || '').toLowerCase();
      const code = (b.checkInCode || '').toLowerCase();
      return name.includes(q) || service.includes(q) || code.includes(q);
    });
  }, [bookings, searchQuery]);

  // Color tokens
  const cardBg = isDark ? '#151824' : '#ffffff';
  const cardBorder = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.08)';
  const textPrimary = isDark ? '#ffffff' : '#0f172a';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';
  const leftPanelBg = isDark ? '#10121c' : '#f8fafc';
  const activeItemBg = isDark ? 'rgba(245, 185, 66, 0.12)' : '#fef3c7';
  const groupedMessages = useMemo(() => groupMessagesByDate(messages), [messages]);
  const isMobileThreadActive = isMobile && mobileView === 'thread';

  return (
    <PageContainer
      hideNav={isMobile}
      hideFooter={isMobile}
      noPadding={isMobileThreadActive}
    >
      <div
        style={{
          maxWidth: '1100px',
          margin: '0 auto',
          padding: isMobile ? (isMobileThreadActive ? '0' : '0.25rem 0 0.5rem') : '0.75rem 0 2rem',
        }}
      >
        {/* Top Header (hidden while inside a full-screen mobile thread so messages & keyboard get max space) */}
        {!isMobileThreadActive && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: isMobile ? '0.75rem' : '1rem',
              flexWrap: 'wrap',
              gap: '0.5rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0, flex: '1 1 220px' }}>
              <button
                type="button"
                onClick={() => navigate('/expert-dashboard')}
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '12px',
                  background: isDark ? '#151824' : '#f1f5f9',
                  border: `1px solid ${cardBorder}`,
                  color: textPrimary,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0,
                  touchAction: 'manipulation',
                }}
                title="Back to Dashboard"
              >
                <ArrowLeft size={18} />
              </button>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                  <h1 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: isMobile ? '1.1rem' : '1.35rem', fontWeight: 900, color: textPrimary, margin: 0 }}>
                    Client Messages
                  </h1>
                  <span
                    style={{
                      background: 'rgba(16, 185, 129, 0.15)',
                      color: '#10b981',
                      border: '1px solid rgba(16, 185, 129, 0.3)',
                      borderRadius: '20px',
                      padding: '0.1rem 0.5rem',
                      fontSize: '0.66rem',
                      fontWeight: 800,
                      fontFamily: 'Plus Jakarta Sans',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                      flexShrink: 0,
                    }}
                  >
                    <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }} />
                    Live Desk
                  </span>
                </div>
                <p style={{ color: textSecondary, fontSize: '0.75rem', margin: '0.1rem 0 0' }}>
                  Chat directly with booked clients in real-time
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('/expert/appointments')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                background: isDark ? '#151824' : '#f1f5f9',
                border: `1px solid ${cardBorder}`,
                color: textPrimary,
                borderRadius: '12px',
                padding: isMobile ? '0.45rem 0.7rem' : '0.5rem 0.85rem',
                fontSize: '0.75rem',
                fontWeight: 800,
                fontFamily: 'Plus Jakarta Sans',
                cursor: 'pointer',
                flexShrink: 0,
                touchAction: 'manipulation',
              }}
            >
              <Calendar size={14} />
              <span>{isMobile ? 'Bookings' : 'My Appointments'}</span>
            </button>
          </div>
        )}

        {/* Chat Workspace (Responsive Two-Column Desktop / Full-Height Mobile View) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: isMobile ? '1fr' : '340px 1fr',
            height: isMobile
              ? (isMobileThreadActive
                  ? 'calc(100dvh - var(--header-height, 60px) - env(safe-area-inset-top, 0px))'
                  : 'calc(100dvh - var(--header-height, 60px) - env(safe-area-inset-top, 0px) - 82px)')
              : 'calc(100dvh - 175px)',
            minHeight: isMobile ? '420px' : '520px',
            background: cardBg,
            border: isMobileThreadActive ? 'none' : `1px solid ${cardBorder}`,
            borderRadius: isMobileThreadActive ? 0 : '20px',
            overflow: 'hidden',
            boxShadow: isMobileThreadActive
              ? 'none'
              : isDark
              ? '0 12px 32px -12px rgba(0, 0, 0, 0.6)'
              : '0 4px 24px -4px rgba(15, 23, 42, 0.08)',
          }}
        >
          {/* ── LEFT PANE: CLIENT BOOKINGS LIST ── */}
          <div
            style={{
              display: (mobileView === 'list' || !isMobile) ? 'flex' : 'none',
              flexDirection: 'column',
              background: leftPanelBg,
              borderRight: isMobile ? 'none' : `1px solid ${cardBorder}`,
              height: '100%',
              minHeight: 0,
              minWidth: 0,
            }}
          >
            {/* Search Box */}
            <div style={{ padding: isMobile ? '0.75rem' : '0.85rem', borderBottom: `1px solid ${cardBorder}`, flexShrink: 0 }}>
              <div style={{ position: 'relative' }}>
                <Search
                  size={15}
                  style={{
                    position: 'absolute',
                    left: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: textSecondary,
                    pointerEvents: 'none',
                  }}
                />
                <input
                  type="text"
                  placeholder="Search client, service, or pass code..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '0.68rem 0.75rem 0.68rem 2.3rem',
                    borderRadius: '12px',
                    background: isDark ? '#151824' : '#ffffff',
                    border: `1px solid ${cardBorder}`,
                    color: textPrimary,
                    fontSize: '16px',
                    fontFamily: 'Inter, sans-serif',
                    outline: 'none',
                  }}
                />
              </div>
            </div>

            {/* Client Items Scroll Area */}
            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                WebkitOverflowScrolling: 'touch',
                overscrollBehavior: 'contain',
                padding: '0.5rem',
              }}
            >
              {loadingBookings ? (
                <div style={{ padding: '2rem 1rem' }}>
                  <StyleCornerLoader
                    size="sm"
                    label="StyleCorner"
                    sublabel="Loading conversations"
                    showBar={true}
                    inline
                  />
                </div>
              ) : filteredClients.length === 0 ? (
                <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: textSecondary }}>
                  <MessageSquare size={28} style={{ opacity: 0.35, margin: '0 auto 0.5rem', display: 'block' }} />
                  <p style={{ fontSize: '0.82rem', margin: 0, fontWeight: 600 }}>No client chats found</p>
                </div>
              ) : (
                filteredClients.map((b) => {
                  const isSelected = selectedBooking?._id === b._id;
                  return (
                    <div
                      key={b._id}
                      onClick={() => {
                        setSelectedBooking(b);
                        setSearchParams({ bookingId: b._id });
                        setMobileView('thread');
                      }}
                      style={{
                        padding: '0.75rem 0.85rem',
                        borderRadius: '14px',
                        background: isSelected ? activeItemBg : 'transparent',
                        border: `1px solid ${isSelected ? (isDark ? 'rgba(245, 185, 66, 0.35)' : '#fde68a') : 'transparent'}`,
                        cursor: 'pointer',
                        marginBottom: '0.35rem',
                        transition: 'all 0.15s ease',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.65rem',
                      }}
                    >
                      <Avatar
                        src={b.clientAvatar || ''}
                        name={b.clientName || 'Client'}
                        size={38}
                        borderRadius="50%"
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.15rem' }}>
                          <h4
                            style={{
                              fontFamily: 'Plus Jakarta Sans',
                              fontSize: '0.88rem',
                              fontWeight: isSelected ? 800 : 700,
                              color: isSelected ? (isDark ? '#f5b942' : '#b45309') : textPrimary,
                              margin: 0,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {b.clientName || 'Client'}
                          </h4>
                          <span style={{ fontSize: '0.68rem', color: textSecondary, flexShrink: 0 }}>
                            {b.time || ''}
                          </span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem' }}>
                          <span
                            style={{
                              fontSize: '0.72rem',
                              color: textSecondary,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {b.service || 'Appointment'}
                          </span>
                          {b.checkInCode && (
                            <span
                              style={{
                                fontSize: '0.64rem',
                                color: isDark ? '#f5b942' : '#b45309',
                                background: isDark ? 'rgba(245,185,66,0.12)' : '#fef3c7',
                                borderRadius: '4px',
                                padding: '0.05rem 0.35rem',
                                fontFamily: 'monospace',
                                fontWeight: 800,
                                flexShrink: 0,
                              }}
                            >
                              {b.checkInCode}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* ── RIGHT PANE: ACTIVE LIVE CHAT ── */}
          <div
            style={{
              display: (mobileView === 'thread' || !isMobile) ? 'flex' : 'none',
              flexDirection: 'column',
              background: cardBg,
              height: '100%',
              minHeight: 0,
              minWidth: 0,
              position: 'relative',
            }}
          >
            {selectedBooking ? (
              <>
                {/* Thread Top Bar */}
                <div
                  style={{
                    padding: isMobile ? '0.65rem 0.75rem' : '0.85rem 1.15rem',
                    borderBottom: `1px solid ${cardBorder}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                    flexShrink: 0,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? '0.5rem' : '0.65rem', minWidth: 0, flex: 1 }}>
                    {/* Mobile back button */}
                    {isMobile && (
                      <button
                        type="button"
                        onClick={handleBackToList}
                        aria-label="Back to conversations"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: '36px',
                          height: '36px',
                          borderRadius: '11px',
                          background: isDark ? '#1e2230' : '#f1f5f9',
                          border: `1px solid ${cardBorder}`,
                          color: textPrimary,
                          cursor: 'pointer',
                          flexShrink: 0,
                          touchAction: 'manipulation',
                        }}
                      >
                        <ChevronLeft size={18} />
                      </button>
                    )}

                    <Avatar
                      src={selectedBooking.clientAvatar || ''}
                      name={selectedBooking.clientName || 'Client'}
                      size={isMobile ? 36 : 40}
                      borderRadius="50%"
                    />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', minWidth: 0 }}>
                        <h3
                          style={{
                            fontFamily: 'Plus Jakarta Sans',
                            fontSize: isMobile ? '0.92rem' : '0.98rem',
                            fontWeight: 800,
                            color: textPrimary,
                            margin: 0,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {selectedBooking.clientName || 'Client'}
                        </h3>
                        <StatusBadge status={selectedBooking.status} />
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          flexWrap: 'wrap',
                          fontSize: '0.7rem',
                          color: textSecondary,
                          marginTop: '0.1rem',
                        }}
                      >
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: isMobile ? '130px' : 'none' }}>
                          {selectedBooking.service || 'Service'}
                        </span>
                        {selectedBooking.date && (
                          <>
                            <span>•</span>
                            <span>{selectedBooking.date}{!isMobile && selectedBooking.time ? ` ${selectedBooking.time}` : ''}</span>
                          </>
                        )}
                        {selectedBooking.checkInCode && (
                          <span
                            style={{
                              color: '#f5b942',
                              background: 'rgba(245, 185, 66, 0.1)',
                              border: '1px solid rgba(245, 185, 66, 0.25)',
                              borderRadius: '4px',
                              padding: '0.04rem 0.35rem',
                              fontFamily: 'monospace',
                              fontWeight: 800,
                            }}
                          >
                            {selectedBooking.checkInCode}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Actions: WhatsApp / Call / Refresh */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                    {selectedBooking.clientPhone && (
                      <button
                        type="button"
                        onClick={() => openClientWhatsApp(selectedBooking.clientPhone, selectedBooking.clientName)}
                        aria-label="WhatsApp client"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.3rem',
                          background: isDark ? 'rgba(16, 185, 129, 0.15)' : '#ecfdf5',
                          border: `1px solid ${isDark ? 'rgba(16, 185, 129, 0.35)' : 'rgba(16, 185, 129, 0.25)'}`,
                          color: '#10b981',
                          borderRadius: '10px',
                          padding: isMobile ? '0.42rem 0.55rem' : '0.38rem 0.75rem',
                          fontSize: '0.73rem',
                          fontWeight: 700,
                          fontFamily: 'Plus Jakarta Sans',
                          cursor: 'pointer',
                          touchAction: 'manipulation',
                        }}
                      >
                        <MessageSquare size={13} />
                        {!isMobile && <span>WhatsApp</span>}
                      </button>
                    )}
                    {selectedBooking.clientPhone && (
                      <a
                        href={`tel:${selectedBooking.clientPhone}`}
                        aria-label="Call client"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.3rem',
                          background: isDark ? 'rgba(59, 130, 246, 0.14)' : '#eff6ff',
                          border: `1px solid ${isDark ? 'rgba(59, 130, 246, 0.35)' : 'rgba(59, 130, 246, 0.25)'}`,
                          color: isDark ? '#60a5fa' : '#2563eb',
                          borderRadius: '10px',
                          padding: isMobile ? '0.42rem 0.55rem' : '0.38rem 0.75rem',
                          fontSize: '0.73rem',
                          fontWeight: 700,
                          fontFamily: 'Plus Jakarta Sans',
                          textDecoration: 'none',
                          touchAction: 'manipulation',
                        }}
                      >
                        <Phone size={13} />
                        {!isMobile && <span>Call</span>}
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={handleManualThreadRefresh}
                      aria-label="Refresh thread"
                      style={{
                        width: '34px',
                        height: '34px',
                        borderRadius: '10px',
                        background: isDark ? '#1e2230' : '#f1f5f9',
                        border: `1px solid ${cardBorder}`,
                        color: textSecondary,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        touchAction: 'manipulation',
                      }}
                    >
                      <RefreshCw size={14} className={refreshingThread ? 'animate-spin' : ''} />
                    </button>
                  </div>
                </div>

                {/* Messages Scroll Thread + Scroll FAB Wrapper */}
                <div style={{ flex: 1, minHeight: 0, position: 'relative', display: 'flex', flexDirection: 'column' }}>
                  <div
                    ref={threadScrollRef}
                    onScroll={handleThreadScroll}
                    style={{
                      flex: 1,
                      overflowY: 'auto',
                      WebkitOverflowScrolling: 'touch',
                      overscrollBehavior: 'contain',
                      padding: isMobile ? '0.9rem 0.75rem' : '1.25rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.65rem',
                      background: isDark ? '#0d1017' : '#f8fafc',
                    }}
                  >
                    {loadingMessages && (
                      <div style={{ margin: 'auto 0', padding: '1rem' }}>
                        <StyleCornerLoader
                          size="sm"
                          label="StyleCorner"
                          sublabel="Syncing chat thread"
                          showBar={true}
                          inline
                        />
                      </div>
                    )}

                    {!loadingMessages && messages.length === 0 && (
                      <div style={{ textAlign: 'center', margin: 'auto 0', padding: '2rem 1rem' }}>
                        <div
                          style={{
                            width: '50px',
                            height: '50px',
                            borderRadius: '50%',
                            background: isDark ? 'rgba(245, 185, 66, 0.12)' : '#fef3c7',
                            color: '#f5b942',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            marginBottom: '0.75rem',
                          }}
                        >
                          <MessageSquare size={22} />
                        </div>
                        <h4 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.96rem', fontWeight: 800, color: textPrimary, margin: '0 0 0.25rem' }}>
                          Start Chatting with {selectedBooking.clientName || 'Client'}
                        </h4>
                        <p style={{ color: textSecondary, fontSize: '0.78rem', margin: 0 }}>
                          Send quick updates, directions, or confirm appointment details below.
                        </p>
                      </div>
                    )}

                    {groupedMessages.map((item, idx) => {
                      if (item.type === 'date-divider') {
                        return (
                          <div key={`div-${idx}`} style={{ display: 'flex', justifyContent: 'center', margin: '0.4rem 0 0.2rem' }}>
                            <span
                              style={{
                                background: isDark ? '#191d2b' : '#eef2f6',
                                border: `1px solid ${cardBorder}`,
                                borderRadius: '999px',
                                padding: '0.18rem 0.65rem',
                                fontSize: '0.66rem',
                                fontWeight: 700,
                                color: textSecondary,
                                fontFamily: 'Plus Jakarta Sans',
                              }}
                            >
                              {item.label}
                            </span>
                          </div>
                        );
                      }
                      const msg = item;
                      const isExpert = msg.senderRole === 'specialist';
                      return (
                        <div
                          key={msg._id || idx}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: isExpert ? 'flex-end' : 'flex-start',
                          }}
                        >
                          <div
                            style={{
                              maxWidth: isMobile ? '84%' : '75%',
                              padding: '0.7rem 0.95rem',
                              borderRadius: isExpert ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                              background: isExpert
                                ? 'linear-gradient(135deg, #f5b942 0%, #e0a32d 100%)'
                                : isDark
                                ? '#1e2230'
                                : '#ffffff',
                              color: isExpert ? '#0c0e14' : textPrimary,
                              border: isExpert
                                ? 'none'
                                : `1px solid ${cardBorder}`,
                              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
                              fontSize: '0.86rem',
                              lineHeight: 1.45,
                              wordBreak: 'break-word',
                            }}
                          >
                            <p style={{ margin: 0, color: 'inherit' }}>{msg.text}</p>
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'flex-end',
                                gap: '0.25rem',
                                marginTop: '0.3rem',
                                fontSize: '0.64rem',
                                color: isExpert ? 'rgba(12, 14, 20, 0.7)' : textSecondary,
                              }}
                            >
                              <span>{formatTime(msg.createdAt)}</span>
                              {isExpert && <Check size={11} strokeWidth={3} />}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    <div ref={messagesEndRef} />
                  </div>

                  {showScrollBtn && (
                    <button
                      type="button"
                      onClick={() => scrollToBottom()}
                      aria-label="Scroll to latest message"
                      style={{
                        position: 'absolute',
                        bottom: 14,
                        right: 14,
                        width: 36,
                        height: 36,
                        borderRadius: '50%',
                        background: 'linear-gradient(135deg, #f5b942 0%, #d4af37 100%)',
                        border: 'none',
                        color: '#0c0e14',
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

                {/* Quick Reply Chips */}
                <div
                  style={{
                    padding: isMobile ? '0.45rem 0.75rem' : '0.5rem 1rem',
                    borderTop: `1px solid ${cardBorder}`,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    overflowX: 'auto',
                    WebkitOverflowScrolling: 'touch',
                    scrollbarWidth: 'none',
                    background: cardBg,
                    flexShrink: 0,
                  }}
                >
                  {QUICK_REPLIES.map((reply, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => handleSendMessage(reply)}
                      style={{
                        padding: '0.34rem 0.72rem',
                        borderRadius: '20px',
                        background: isDark ? '#151824' : '#f1f5f9',
                        border: `1px solid ${cardBorder}`,
                        color: textSecondary,
                        fontSize: '0.72rem',
                        fontWeight: 600,
                        fontFamily: 'Inter, sans-serif',
                        whiteSpace: 'nowrap',
                        cursor: 'pointer',
                        flexShrink: 0,
                        touchAction: 'manipulation',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      {reply}
                    </button>
                  ))}
                </div>

                {/* Input Footer */}
                <div
                  style={{
                    padding: isMobile ? '0.6rem 0.75rem' : '0.75rem 1rem',
                    paddingBottom: isMobile ? 'max(0.65rem, env(safe-area-inset-bottom))' : '0.75rem',
                    borderTop: `1px solid ${cardBorder}`,
                    background: cardBg,
                    display: 'flex',
                    alignItems: 'flex-end',
                    gap: '0.55rem',
                    flexShrink: 0,
                  }}
                >
                  <textarea
                    ref={composerRef}
                    rows={1}
                    placeholder={`Message ${selectedBooking.clientName || 'client'}...`}
                    value={inputText}
                    onChange={(e) => {
                      setInputText(e.target.value);
                      e.target.style.height = 'auto';
                      e.target.style.height = `${Math.min(e.target.scrollHeight, 108)}px`;
                    }}
                    onKeyDown={handleKeyDown}
                    style={{
                      flex: 1,
                      padding: '0.68rem 0.95rem',
                      borderRadius: '18px',
                      background: isDark ? '#0d1017' : '#f8fafc',
                      border: `1px solid ${cardBorder}`,
                      color: textPrimary,
                      fontSize: '16px',
                      fontFamily: 'Inter, sans-serif',
                      outline: 'none',
                      resize: 'none',
                      maxHeight: '108px',
                      overflowY: 'auto',
                      lineHeight: 1.4,
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => handleSendMessage()}
                    disabled={!inputText.trim() || sending}
                    aria-label="Send message"
                    style={{
                      width: '44px',
                      height: '44px',
                      borderRadius: '50%',
                      background: 'linear-gradient(135deg, #f5b942 0%, #e0a32d 100%)',
                      border: 'none',
                      color: '#0c0e14',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: (!inputText.trim() || sending) ? 'not-allowed' : 'pointer',
                      opacity: (!inputText.trim() || sending) ? 0.5 : 1,
                      boxShadow: '0 4px 14px rgba(245, 185, 66, 0.35)',
                      flexShrink: 0,
                      touchAction: 'manipulation',
                    }}
                  >
                    {sending ? <Loader2 size={17} className="animate-spin" /> : <Send size={17} />}
                  </button>
                </div>
              </>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', padding: '2rem', textAlign: 'center' }}>
                <div
                  style={{
                    width: '64px',
                    height: '64px',
                    borderRadius: '50%',
                    background: isDark ? 'rgba(245, 185, 66, 0.12)' : '#fef3c7',
                    color: '#f5b942',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: '1rem',
                  }}
                >
                  <MessageSquare size={28} />
                </div>
                <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.15rem', fontWeight: 800, color: textPrimary, margin: '0 0 0.4rem' }}>
                  Select a Client Conversation
                </h3>
                <p style={{ color: textSecondary, fontSize: '0.82rem', margin: 0, maxWidth: '320px' }}>
                  Choose any client booking from the list on the left to start chatting in real-time.
                </p>
              </div>
            )}
          </div>
        </div>

      </div>
    </PageContainer>
  );
};
