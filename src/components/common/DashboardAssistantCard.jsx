import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  Lock,
  CheckCircle2,
  Send,
  Clock,
  RefreshCw,
  ArrowRight,
  Crown,
  AlertCircle,
  HeartHandshake,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

const ASSISTANT_PRICE_USD = 5;

const getTimePeriod = () => {
  const hour = new Date().getHours();
  if (hour < 12) return { greeting: 'Good morning', mood: 'Wishing you a bright start' };
  if (hour < 17) return { greeting: 'Good afternoon', mood: 'Hope your afternoon is flowing smoothly' };
  return { greeting: 'Good evening', mood: 'Winding down smoothly this evening' };
};

const buildWarmGreeting = (role, user, metrics = {}) => {
  const firstName = user?.firstname || user?.email?.split('@')[0] || 'friend';
  const brandName = user?.businessName || firstName;
  const { greeting, mood } = getTimePeriod();

  if (role === 'customer') {
    const bookingsCount = Number(metrics.bookingsCount || 0);
    const pendingBooking = metrics.upcomingBooking;
    const activeOrdersCount = Number(metrics.activeOrdersCount || 0);
    const completedCount = Number(metrics.completedCount || 0);

    if (pendingBooking) {
      const isAccepted = ['accepted', 'confirmed'].includes((pendingBooking.status || '').toLowerCase());
      return {
        eyebrow: `${greeting}, ${firstName}`,
        headline: isAccepted
          ? `Your ${pendingBooking.service || 'session'} with ${pendingBooking.stylist || 'your expert'} is confirmed ✨`
          : `We're holding your ${pendingBooking.service || 'appointment'} request cleanly`,
        note: isAccepted
          ? `Your QR Check-In Pass is ready and escrow stays protected until you arrive.`
          : `As soon as ${pendingBooking.stylist || 'your specialist'} accepts, your pass & live chat unlock.`,
        tone: isAccepted ? '#10b981' : '#f5b942',
      };
    }

    if (activeOrdersCount > 0) {
      return {
        eyebrow: `${greeting}, ${firstName}`,
        headline: `You have ${activeOrdersCount} active order${activeOrdersCount > 1 ? 's' : ''} on the way 🛍️`,
        note: `${mood} — track your delivery live or browse fresh meals whenever you're hungry.`,
        tone: '#3b82f6',
      };
    }

    if (completedCount > 0) {
      return {
        eyebrow: `${greeting}, ${firstName}`,
        headline: `Always lovely having you back, ${firstName} 💛`,
        note: `You've enjoyed ${completedCount} StyleCorner session${completedCount > 1 ? 's' : ''}. Ready for your next glow-up or warm meal?`,
        tone: '#f5b942',
      };
    }

    return {
      eyebrow: `${greeting}, ${firstName}`,
      headline: `Welcome home to StyleCorner, ${firstName} ✨`,
      note: bookingsCount > 0
        ? `${mood} — check your overview or match with verified experts near you.`
        : `Discover vetted barbers, braiders, lash techs, tailors & verified kitchens near you.`,
      tone: '#f5b942',
    };
  }

  if (role === 'staff' || role === 'expert') {
    const pendingCount = Number(metrics.pendingCount || 0);
    const acceptedCount = Number(metrics.acceptedCount || 0);
    const unpricedCount = Number(metrics.unpricedCount || 0);
    const completedCount = Number(metrics.completedCount || 0);

    if (pendingCount > 0) {
      return {
        eyebrow: `${greeting}, ${firstName}`,
        headline: `${pendingCount} client request${pendingCount > 1 ? 's are' : ' is'} waiting at ${brandName} 🔔`,
        note: `Respond promptly to lock in escrow bookings and keep your studio response score glowing.`,
        tone: '#f59e0b',
      };
    }

    if (unpricedCount > 0) {
      return {
        eyebrow: `${greeting}, ${firstName}`,
        headline: `${brandName} looks sharp — ${unpricedCount} service${unpricedCount > 1 ? 's need' : ' needs'} prices`,
        note: `Add clear prices in your Studio Menu so clients can check out with zero friction.`,
        tone: '#f5b942',
      };
    }

    if (acceptedCount > 0) {
      return {
        eyebrow: `${greeting}, ${firstName}`,
        headline: `You have ${acceptedCount} confirmed appointment${acceptedCount > 1 ? 's' : ''} queued up ✂️`,
        note: `${mood} — remember to validate each client's QR Check-In Pass for instant wallet credit.`,
        tone: '#10b981',
      };
    }

    return {
      eyebrow: `${greeting}, ${firstName}`,
      headline: `${brandName} is verified & open for bookings ✨`,
      note: completedCount > 0
        ? `Proud of your ${completedCount} completed sessions! Fresh Lookbook photos attract even more matches.`
        : `${mood} — add your best portfolio photos so AI Matcher introduces new local clients to you.`,
      tone: '#10b981',
    };
  }

  if (role === 'vendor') {
    const pendingOrders = Number(metrics.pendingOrders || 0);
    const lowStockCount = Number(metrics.lowStockCount || 0);
    const productsCount = Number(metrics.productsCount || 0);

    if (pendingOrders > 0) {
      return {
        eyebrow: `${greeting}, ${firstName}`,
        headline: `${pendingOrders} store order${pendingOrders > 1 ? 's need' : ' needs'} dispatch at ${brandName} 📦`,
        note: `Mark orders Shipped / Delivered on time so your escrow balance releases right into your wallet.`,
        tone: '#f5b942',
      };
    }

    if (lowStockCount > 0) {
      return {
        eyebrow: `${greeting}, ${firstName}`,
        headline: `${lowStockCount} product${lowStockCount > 1 ? 's are' : ' is'} running low at ${brandName}`,
        note: `Quickly top up quantities in your Stock tab so eager shoppers can keep buying.`,
        tone: '#f59e0b',
      };
    }

    return {
      eyebrow: `${greeting}, ${firstName}`,
      headline: `${brandName} is open & looking boutique-ready ✨`,
      note: productsCount > 0
        ? `${productsCount} curated product${productsCount > 1 ? 's live' : ' live'} in Store — every sale stays protected in escrow.`
        : `${mood} — publish your first store product so shoppers can discover ${brandName}.`,
      tone: '#10b981',
    };
  }

  // food_vendor
  const activeTickets = Number(metrics.activeOrders || 0);
  const soldOutCount = Number(metrics.soldOutCount || 0);
  const menuCount = Number(metrics.menuCount || 0);

  if (activeTickets > 0) {
    return {
      eyebrow: `${greeting}, Chef ${firstName}`,
      headline: `${activeTickets} live meal ticket${activeTickets > 1 ? 's' : ''} sizzling at ${brandName} 🍲`,
      note: `Update tickets from Preparing to Out for Delivery & Delivered to release kitchen payouts instantly.`,
      tone: '#fb923c',
    };
  }

  if (soldOutCount > 0) {
    return {
      eyebrow: `${greeting}, Chef ${firstName}`,
      headline: `${soldOutCount} dish${soldOutCount > 1 ? 'es are' : ' is'} paused as Sold Out`,
      note: `Hit Restock in Dishes & Menu the moment fresh trays are ready to serve!`,
      tone: '#f59e0b',
    };
  }

  return {
    eyebrow: `${greeting}, Chef ${firstName}`,
    headline: `${brandName} is verified & taking orders 🔥`,
    note: menuCount > 0
      ? `${menuCount} tasty item${menuCount > 1 ? 's' : ''} live on Food Menu — hungry customers can order straight from your kitchen.`
      : `${mood} — publish your signature dishes, grills, or small chops to start filling kitchen tickets.`,
    tone: '#fb923c',
  };
};

const ROLE_ASSISTANT_META = {
  customer: {
    name: 'Personal Style Concierge',
    tagline: 'Tailored beauty prep, order tracking & smart look suggestions',
    perks: [
      'Live appointment prep & QR pass reminders',
      'Instant booking & order status summaries in USD',
      'Personalized style & food pairing suggestions',
    ],
    prompts: [
      { label: 'Appointment Prep', prompt: 'Prep for my next appointment' },
      { label: 'Order Status', prompt: 'Check my order delivery status' },
      { label: 'Account Summary', prompt: 'Summarize my bookings and balance' },
    ],
  },
  staff: {
    name: 'Studio Growth Assistant',
    tagline: 'Client reply scripts, pricing audit & payout reminders',
    perks: [
      'Ready-to-send client welcome & care messages',
      'Live unpriced service & Lookbook gap alerts',
      'USD earnings digest & 3rd-Friday payout reminders',
    ],
    prompts: [
      { label: 'Audit My Prices', prompt: 'Check my unpriced services' },
      { label: 'Draft Client Reply', prompt: 'Draft a warm welcome message for a client' },
      { label: 'Payout Briefing', prompt: 'Summarize my earnings and payout rules' },
    ],
  },
  vendor: {
    name: 'Boutique Merchant Assistant',
    tagline: 'Stock alerts, promo copywriter & escrow intelligence',
    perks: [
      'Low-stock & out-of-stock alerts before sales drop',
      'Ready-to-share store promo descriptions',
      'Real-time escrow & USD wallet performance summary',
    ],
    prompts: [
      { label: 'Stock Audit', prompt: 'Audit my low stock inventory' },
      { label: 'Promo Caption', prompt: 'Write a promo pitch for my store' },
      { label: 'Escrow Summary', prompt: 'Summarize my orders and escrow balance' },
    ],
  },
  food_vendor: {
    name: 'Culinary Kitchen Assistant',
    tagline: 'Ticket rush checklist, sold-out watch & kitchen briefing',
    perks: [
      'Live prep-queue & delivery milestone watch',
      'Instant sold-out dish & menu balance alerts',
      'Daily kitchen revenue & USD payout insights',
    ],
    prompts: [
      { label: 'Rush Checklist', prompt: 'Check my active kitchen prep tickets' },
      { label: 'Menu Watch', prompt: 'Check sold out dishes on my menu' },
      { label: 'Kitchen Briefing', prompt: 'Give me my kitchen earnings briefing' },
    ],
  },
};

export const DashboardAssistantCard = ({ role = 'customer', metrics = {} }) => {
  const navigate = useNavigate();
  const { user, updateUser, showToast } = useAuth();
  const { isDark } = useTheme();

  const normalizedRole = role === 'expert' ? 'staff' : role;
  const meta = ROLE_ASSISTANT_META[normalizedRole] || ROLE_ASSISTANT_META.customer;
  const isFood = normalizedRole === 'food_vendor';
  const accent = isFood ? '#fb923c' : '#f5b942';
  const accentText = isDark ? (isFood ? '#fb923c' : '#f5b942') : isFood ? '#c2410c' : '#9a6b07';

  const [subStatus, setSubStatus] = useState(() => {
    const sub = user?.assistantSubscription || {};
    const expMs = sub.expiresAt ? new Date(sub.expiresAt).getTime() : 0;
    const active = Boolean(sub.active && expMs > Date.now());
    const wasPrev = Boolean(sub.startedAt || sub.expiresAt || sub.deactivatedAt || sub.lastReference);
    return {
      active,
      expired: !active && wasPrev,
      priceUsd: ASSISTANT_PRICE_USD,
      currency: 'USD',
      billingDays: 30,
      expiresAt: sub.expiresAt || null,
      daysRemaining: active ? Math.max(1, Math.ceil((expMs - Date.now()) / (1000 * 60 * 60 * 24))) : 0,
      paystackUsdEnabled: false,
      usdToNgnRate: 1600,
    };
  });

  const [expanded, setExpanded] = useState(false);
  const [subscribing, setSubscribing] = useState(false);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [assistantReply, setAssistantReply] = useState(null);

  const syncStatus = useCallback(async () => {
    try {
      const data = await api.getAssistantStatus();
      if (data) {
        setSubStatus(data);
        if (user && user.assistantSubscription?.active !== data.active) {
          updateUser?.({
            ...user,
            assistantSubscription: {
              ...(user.assistantSubscription || {}),
              active: data.active,
              expiresAt: data.expiresAt,
              deactivatedAt: data.deactivatedAt,
            },
          });
        }
      }
    } catch (_) {
      // Keep local fallback state silently
    }
  }, [user, updateUser]);

  useEffect(() => {
    syncStatus();
  }, []);

  // Immediate deactivation check if client clock crosses the 30-day expiresAt timestamp
  useEffect(() => {
    if (!subStatus.active || !subStatus.expiresAt) return;
    const remainingMs = new Date(subStatus.expiresAt).getTime() - Date.now();
    if (remainingMs <= 0) {
      setSubStatus((prev) => ({ ...prev, active: false, expired: true, daysRemaining: 0 }));
      setAssistantReply(null);
      return;
    }
    const timer = window.setTimeout(() => {
      syncStatus();
    }, Math.min(remainingMs + 1000, 6 * 60 * 60 * 1000));
    return () => window.clearTimeout(timer);
  }, [subStatus.active, subStatus.expiresAt, syncStatus]);

  const warm = useMemo(() => buildWarmGreeting(normalizedRole, user, metrics), [normalizedRole, user, metrics]);

  const walletUsd = useMemo(() => {
    const rate = Number(subStatus.usdToNgnRate || 1600);
    const ngnWallet = Number(metrics.walletBalance ?? user?.walletBalance ?? 0);
    return (ngnWallet / rate).toFixed(2);
  }, [metrics.walletBalance, user?.walletBalance, subStatus.usdToNgnRate]);

  const handleSubscribe = async () => {
    if (subscribing) return;
    setSubscribing(true);
    try {
      const config = await api.getPaystackConfig();
      const pKey = config.publicKey;
      if (!window.PaystackPop || !pKey) {
        showToast('Paystack checkout is loading. Please try again in a moment.', 'error');
        setSubscribing(false);
        return;
      }

      const useUsd = Boolean(subStatus.paystackUsdEnabled);
      const rate = Number(subStatus.usdToNgnRate || 1600);
      const chargeCurrency = useUsd ? 'USD' : 'NGN';
      const chargeMinorAmount = useUsd ? ASSISTANT_PRICE_USD * 100 : Math.round(ASSISTANT_PRICE_USD * rate * 100);

      const handler = window.PaystackPop.setup({
        key: pKey,
        email: user?.email || 'member@stylecorner.world',
        amount: chargeMinorAmount,
        currency: chargeCurrency,
        ref: `PA5USD-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        metadata: {
          plan: 'personal_assistant_30_days',
          price_usd: ASSISTANT_PRICE_USD,
          role: normalizedRole,
        },
        callback: (response) => {
          (async () => {
            try {
              const res = await api.subscribeAssistant(response.reference);
              if (res?.status) setSubStatus(res.status);
              if (res?.user && updateUser) updateUser(res.user);
              setExpanded(true);
              showToast('Personal Assistant unlocked for 30 days ($5.00 USD/mo)!', 'success');
            } catch (err) {
              showToast(err.message || 'Could not verify subscription payment.', 'error');
            } finally {
              setSubscribing(false);
            }
          })();
        },
        onClose: () => {
          setSubscribing(false);
        },
      });
      handler.openIframe();
    } catch (err) {
      showToast(err.message || 'Could not launch Paystack checkout.', 'error');
      setSubscribing(false);
    }
  };

  const handleAsk = async (promptText) => {
    const clean = (promptText || question || '').trim();
    if (!clean || asking) return;
    setAsking(true);
    try {
      const res = await api.askAssistant(clean);
      if (res?.status) setSubStatus(res.status);
      setAssistantReply({
        question: clean,
        text: res.reply,
        action: res.suggestedAction || null,
      });
      setQuestion('');
    } catch (err) {
      if (err.subscriptionRequired) {
        setSubStatus(err.assistantStatus || { ...subStatus, active: false, expired: true, daysRemaining: 0 });
        setAssistantReply(null);
      }
      showToast(err.message || 'Personal Assistant unavailable right now.', 'error');
    } finally {
      setAsking(false);
    }
  };

  const surfaceBg = isDark ? '#151824' : '#ffffff';
  const subtleBg = isDark ? 'rgba(255,255,255,0.04)' : '#f8fafc';
  const hairline = isDark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.08)';
  const textPrimary = isDark ? '#f8fafc' : '#0f172a';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: 'easeOut' }}
      style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
    >
      {/* ── 1. Warm Contextual Gesture Strip (Free for all users, reflects live dashboard status) ── */}
      <div
        style={{
          background: isDark
            ? `linear-gradient(135deg, ${warm.tone}16 0%, rgba(21,24,36,0.96) 100%)`
            : `linear-gradient(135deg, ${warm.tone}14 0%, #ffffff 100%)`,
          border: `1px solid ${warm.tone}38`,
          borderRadius: '20px',
          padding: '0.95rem 1.05rem',
          display: 'flex',
          alignItems: 'flex-start',
          gap: '0.78rem',
          boxShadow: isDark ? '0 8px 24px rgba(0,0,0,0.22)' : '0 6px 20px rgba(15,23,42,0.04)',
        }}
      >
        <div
          style={{
            width: '38px',
            height: '38px',
            borderRadius: '12px',
            background: `${warm.tone}22`,
            color: warm.tone,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            marginTop: '1px',
          }}
        >
          <HeartHandshake size={19} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: '0.68rem', fontWeight: 800, color: accentText, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.16rem' }}>
            {warm.eyebrow}
          </div>
          <div style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', fontSize: '0.92rem', fontWeight: 800, color: textPrimary, lineHeight: 1.3 }}>
            {warm.headline}
          </div>
          <p style={{ margin: '0.22rem 0 0', fontSize: '0.76rem', color: textSecondary, lineHeight: 1.45 }}>
            {warm.note}
          </p>
        </div>
      </div>

      {/* ── 2. Tailored Personal Assistant Card ($5.00 USD / 30-Day Subscription) ── */}
      <div
        style={{
          background: surfaceBg,
          border: subStatus.active
            ? `1.5px solid ${accent}55`
            : subStatus.expired
            ? '1.5px solid rgba(239,68,68,0.35)'
            : `1px solid ${hairline}`,
          borderRadius: '22px',
          padding: '1rem 1.05rem',
          boxShadow: isDark ? '0 10px 28px rgba(0,0,0,0.28)' : '0 8px 24px rgba(15,23,42,0.05)',
        }}
      >
        {/* Header Toggle Row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.65rem',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', minWidth: 0, flex: '1 1 200px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '13px',
                background: subStatus.active
                  ? `linear-gradient(135deg, ${accent} 0%, ${isFood ? '#ea580c' : '#d4af37'} 100%)`
                  : `${accent}1c`,
                color: subStatus.active ? (isFood ? '#ffffff' : '#0c0e14') : accentText,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {subStatus.active ? <Sparkles size={18} /> : <Crown size={18} />}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                <span style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', fontSize: '0.92rem', fontWeight: 900, color: textPrimary }}>
                  {meta.name}
                </span>
                {subStatus.active ? (
                  <span
                    style={{
                      fontSize: '0.64rem',
                      fontWeight: 900,
                      color: '#10b981',
                      background: 'rgba(16,185,129,0.14)',
                      border: '1px solid rgba(16,185,129,0.3)',
                      padding: '0.14rem 0.5rem',
                      borderRadius: '999px',
                    }}
                  >
                    Active · {subStatus.daysRemaining}d left
                  </span>
                ) : subStatus.expired ? (
                  <span
                    style={{
                      fontSize: '0.64rem',
                      fontWeight: 900,
                      color: '#ef4444',
                      background: 'rgba(239,68,68,0.12)',
                      border: '1px solid rgba(239,68,68,0.3)',
                      padding: '0.14rem 0.5rem',
                      borderRadius: '999px',
                    }}
                  >
                    Expired (30d) · Paused
                  </span>
                ) : (
                  <span
                    style={{
                      fontSize: '0.64rem',
                      fontWeight: 900,
                      color: accentText,
                      background: `${accent}1a`,
                      border: `1px solid ${accent}40`,
                      padding: '0.14rem 0.5rem',
                      borderRadius: '999px',
                    }}
                  >
                    $5.00 USD / mo
                  </span>
                )}
              </div>
              <p style={{ margin: '0.15rem 0 0', fontSize: '0.73rem', color: textSecondary }}>
                {meta.tagline}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
            {!subStatus.active ? (
              <button
                type="button"
                onClick={handleSubscribe}
                disabled={subscribing}
                style={{
                  background: isFood
                    ? 'linear-gradient(135deg, #fb923c 0%, #ea580c 100%)'
                    : 'linear-gradient(135deg, #f5b942 0%, #d4af37 100%)',
                  color: isFood ? '#ffffff' : '#0c0e14',
                  border: 'none',
                  borderRadius: '999px',
                  padding: '0.52rem 0.95rem',
                  fontFamily: 'Plus Jakarta Sans, sans-serif',
                  fontWeight: 900,
                  fontSize: '0.76rem',
                  cursor: subscribing ? 'wait' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.32rem',
                  boxShadow: `0 6px 16px ${accent}33`,
                }}
              >
                {subscribing ? <RefreshCw size={13} className="spin" /> : <Lock size={12} />}
                <span>
                  {subscribing
                    ? 'Opening...'
                    : subStatus.expired
                    ? 'Renew · $5/mo'
                    : 'Unlock · $5/mo'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                style={{
                  background: subtleBg,
                  border: `1px solid ${hairline}`,
                  color: textPrimary,
                  borderRadius: '999px',
                  padding: '0.44rem 0.8rem',
                  fontSize: '0.74rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.28rem',
                }}
              >
                <span>{expanded ? 'Hide Assistant' : 'Open Assistant'}</span>
                {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
            )}

            {!subStatus.active && (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                aria-label="Toggle Assistant Details"
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  background: subtleBg,
                  border: `1px solid ${hairline}`,
                  color: textSecondary,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Details / Active Workspace */}
        <AnimatePresence initial={false}>
          {(expanded || subStatus.active) && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22 }}
              style={{ overflow: 'hidden' }}
            >
              {!subStatus.active ? (
                /* Locked / Expired Plan Details in USD */
                <div style={{ marginTop: '0.9rem', paddingTop: '0.85rem', borderTop: `1px solid ${hairline}`, display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
                  {subStatus.expired && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        padding: '0.62rem 0.78rem',
                        borderRadius: '12px',
                        background: 'rgba(239,68,68,0.1)',
                        border: '1px solid rgba(239,68,68,0.28)',
                        color: isDark ? '#fca5a5' : '#b91c1c',
                        fontSize: '0.74rem',
                        fontWeight: 700,
                      }}
                    >
                      <AlertCircle size={15} style={{ flexShrink: 0 }} />
                      <span>Your 30-day cycle ended and your Personal Assistant paused. Renew for $5.00 USD to reactivate immediately.</span>
                    </div>
                  )}

                  <div style={{ display: 'grid', gap: '0.42rem' }}>
                    {meta.perks.map((perk) => (
                      <div key={perk} style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.76rem', color: textSecondary }}>
                        <CheckCircle2 size={14} color="#10b981" style={{ flexShrink: 0 }} />
                        <span>{perk}</span>
                      </div>
                    ))}
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '0.5rem',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '14px',
                      background: subtleBg,
                      border: `1px solid ${hairline}`,
                      fontSize: '0.73rem',
                      color: textSecondary,
                    }}
                  >
                    <span>
                      Monthly Plan: <strong style={{ color: textPrimary }}>$5.00 USD / 30 days</strong> (auto-pauses after 30 days unless renewed)
                    </span>
                    <span style={{ fontWeight: 800, color: accentText }}>USD Billing</span>
                  </div>
                </div>
              ) : (
                /* Active 30-Day Tailored Assistant Workspace */
                expanded && (
                  <div style={{ marginTop: '0.9rem', paddingTop: '0.85rem', borderTop: `1px solid ${hairline}`, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {/* USD Snapshot Row */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '0.5rem',
                        padding: '0.62rem 0.8rem',
                        borderRadius: '14px',
                        background: subtleBg,
                        border: `1px solid ${hairline}`,
                        fontSize: '0.73rem',
                      }}
                    >
                      <span style={{ color: textSecondary }}>
                        Wallet (USD view): <strong style={{ color: textPrimary }}>${walletUsd} USD</strong>
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.28rem', color: '#10b981', fontWeight: 800 }}>
                        <Clock size={12} />
                        Renews {subStatus.expiresAt ? new Date(subStatus.expiresAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'in 30 days'} · $5.00/mo
                      </span>
                    </div>

                    {/* Role-Tailored Quick Action Chips */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.42rem' }}>
                      {meta.prompts.map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          disabled={asking}
                          onClick={() => handleAsk(p.prompt)}
                          style={{
                            padding: '0.42rem 0.72rem',
                            borderRadius: '999px',
                            border: `1px solid ${accent}45`,
                            background: `${accent}16`,
                            color: accentText,
                            fontSize: '0.73rem',
                            fontWeight: 800,
                            cursor: 'pointer',
                          }}
                        >
                          ✨ {p.label}
                        </button>
                      ))}
                    </div>

                    {/* Live Assistant Response Box */}
                    {assistantReply && (
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        style={{
                          padding: '0.82rem 0.9rem',
                          borderRadius: '14px',
                          background: subtleBg,
                          border: `1px solid ${accent}40`,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.45rem',
                        }}
                      >
                        <div style={{ fontSize: '0.68rem', fontWeight: 800, color: accentText, textTransform: 'uppercase' }}>
                          Assistant Response
                        </div>
                        <p style={{ margin: 0, fontSize: '0.8rem', color: textPrimary, lineHeight: 1.5, whiteSpace: 'pre-line' }}>
                          {assistantReply.text}
                        </p>
                        {assistantReply.action && (
                          <button
                            type="button"
                            onClick={() => navigate(assistantReply.action.path)}
                            style={{
                              alignSelf: 'flex-start',
                              background: 'none',
                              border: 'none',
                              padding: 0,
                              color: accentText,
                              fontSize: '0.75rem',
                              fontWeight: 800,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.25rem',
                            }}
                          >
                            <span>{assistantReply.action.label}</span>
                            <ArrowRight size={13} />
                          </button>
                        )}
                      </motion.div>
                    )}

                    {/* Custom Question Input */}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleAsk(question);
                      }}
                      style={{ display: 'flex', gap: '0.45rem' }}
                    >
                      <input
                        type="text"
                        value={question}
                        onChange={(e) => setQuestion(e.target.value)}
                        placeholder={`Ask your ${meta.name}...`}
                        className="app-input"
                        style={{ flex: 1, fontSize: '16px', padding: '0.62rem 0.85rem' }}
                      />
                      <button
                        type="submit"
                        disabled={asking || !question.trim()}
                        style={{
                          padding: '0 0.95rem',
                          borderRadius: '12px',
                          border: 'none',
                          background: isFood
                            ? 'linear-gradient(135deg, #fb923c 0%, #ea580c 100%)'
                            : 'linear-gradient(135deg, #f5b942 0%, #d4af37 100%)',
                          color: isFood ? '#ffffff' : '#0c0e14',
                          fontWeight: 900,
                          cursor: asking ? 'wait' : 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {asking ? <RefreshCw size={15} className="spin" /> : <Send size={15} />}
                      </button>
                    </form>
                  </div>
                )
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
};
