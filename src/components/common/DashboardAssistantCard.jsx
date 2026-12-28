import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Lock,
  CheckCircle2,
  RefreshCw,
  MessageSquare,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  ScanSearch,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { CoraChatPanel } from './CoraChatPanel';

const ASSISTANT_PRICE_NGN = 5200;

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
          ? 'Your QR Check-In Pass is ready and escrow stays protected until you arrive.'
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
      note:
        bookingsCount > 0
          ? `${mood} — check your overview or match with verified experts near you.`
          : 'Discover vetted barbers, braiders, lash techs, tailors & verified kitchens near you.',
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
        note: 'Respond promptly to lock in escrow bookings and keep your studio response score glowing.',
        tone: '#f59e0b',
      };
    }

    if (unpricedCount > 0) {
      return {
        eyebrow: `${greeting}, ${firstName}`,
        headline: `${brandName} looks sharp — ${unpricedCount} service${unpricedCount > 1 ? 's need' : ' needs'} prices`,
        note: 'Add clear prices in your Studio Menu so clients can check out with zero friction.',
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
      note:
        completedCount > 0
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
        note: 'Mark orders Shipped / Delivered on time so your escrow balance releases right into your wallet.',
        tone: '#f5b942',
      };
    }

    if (lowStockCount > 0) {
      return {
        eyebrow: `${greeting}, ${firstName}`,
        headline: `${lowStockCount} product${lowStockCount > 1 ? 's are' : ' is'} running low at ${brandName}`,
        note: 'Quickly top up quantities in your Stock tab so eager shoppers can keep buying.',
        tone: '#f59e0b',
      };
    }

    return {
      eyebrow: `${greeting}, ${firstName}`,
      headline: `${brandName} is open & looking boutique-ready ✨`,
      note:
        productsCount > 0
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
      note: 'Update tickets from Preparing to Out for Delivery & Delivered to release kitchen payouts instantly.',
      tone: '#fb923c',
    };
  }

  if (soldOutCount > 0) {
    return {
      eyebrow: `${greeting}, Chef ${firstName}`,
      headline: `${soldOutCount} dish${soldOutCount > 1 ? 'es are' : ' is'} paused as Sold Out`,
      note: 'Hit Restock in Dishes & Menu the moment fresh trays are ready to serve!',
      tone: '#f59e0b',
    };
  }

  return {
    eyebrow: `${greeting}, Chef ${firstName}`,
    headline: `${brandName} is verified & taking orders 🔥`,
    note:
      menuCount > 0
        ? `${menuCount} tasty item${menuCount > 1 ? 's' : ''} live on Food Menu — hungry customers can order straight from your kitchen.`
        : `${mood} — publish your signature dishes, grills, or small chops to start filling kitchen tickets.`,
    tone: '#fb923c',
  };
};

const CORA_ROLE_CONFIG = {
  customer: {
    subtitle: 'Your Personal Style & Booking Concierge',
    perks: [
      'Detects unpaid bookings & expiring passes automatically',
      'Live order & food delivery check inside CORA Chat',
      'Smart appointment prep & Naira wallet tracking',
    ],
  },
  staff: {
    subtitle: 'Your Studio Detection & Client Growth Assistant',
    perks: [
      'Detects unpriced services, pending requests & Lookbook gaps',
      'Writes warm client welcome & chat scripts in 1 tap',
      '₦ Naira wallet digest & 3rd-Friday payout reminders',
    ],
  },
  vendor: {
    subtitle: 'Your Boutique Stock & Escrow Assistant',
    perks: [
      'Detects low/out-of-stock SKUs & unshipped orders',
      'Writes promo captions for your live store products',
      'Tracks held ₦ escrow & withdrawable Naira balance',
    ],
  },
  food_vendor: {
    subtitle: 'Your Kitchen Queue & Menu Assistant',
    perks: [
      'Detects active meal tickets & sold-out menu items',
      'Drafts appetizing food promos to boost daily orders',
      'Tracks kitchen ₦ escrow & instant payout releases',
    ],
  },
};

export const DashboardAssistantCard = ({ role = 'customer', metrics = {} }) => {
  const { user, updateUser, showToast } = useAuth();
  const { isDark } = useTheme();

  const normalizedRole = role === 'expert' ? 'staff' : role;
  const meta = CORA_ROLE_CONFIG[normalizedRole] || CORA_ROLE_CONFIG.customer;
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
      plan: 'monthly_5200_ngn',
      priceNgn: ASSISTANT_PRICE_NGN,
      currency: 'NGN',
      billingDays: 30,
      expiresAt: sub.expiresAt || null,
      daysRemaining: active ? Math.max(1, Math.ceil((expMs - Date.now()) / (1000 * 60 * 60 * 24))) : 0,
    };
  });

  const [showDetails, setShowDetails] = useState(false);
  const [showChatPanel, setShowChatPanel] = useState(false);
  const [subscribing, setSubscribing] = useState(false);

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

  // Immediate expiry check after 30 days
  useEffect(() => {
    if (!subStatus.active || !subStatus.expiresAt) return;
    const remainingMs = new Date(subStatus.expiresAt).getTime() - Date.now();
    if (remainingMs <= 0) {
      setSubStatus((prev) => ({ ...prev, active: false, expired: true, daysRemaining: 0 }));
      setShowChatPanel(false);
      return;
    }
    const timer = window.setTimeout(() => {
      syncStatus();
    }, Math.min(remainingMs + 1000, 6 * 60 * 60 * 1000));
    return () => window.clearTimeout(timer);
  }, [subStatus.active, subStatus.expiresAt, syncStatus]);

  const warm = useMemo(() => buildWarmGreeting(normalizedRole, user, metrics), [normalizedRole, user, metrics]);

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

      const chargeMinorAmount = ASSISTANT_PRICE_NGN * 100;

      const handler = window.PaystackPop.setup({
        key: pKey,
        email: user?.email || 'member@stylecorner.world',
        amount: chargeMinorAmount,
        currency: 'NGN',
        ref: `CORA5200-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        metadata: {
          plan: 'monthly_5200_ngn',
          price_ngn: ASSISTANT_PRICE_NGN,
          role: normalizedRole,
        },
        callback: (response) => {
          (async () => {
            try {
              const res = await api.subscribeAssistant(response.reference);
              if (res?.status) setSubStatus(res.status);
              if (res?.user && updateUser) updateUser(res.user);
              setShowChatPanel(true);
              showToast('CORA unlocked for 30 days (₦5,200/mo)!', 'success');
            } catch (err) {
              showToast(err.message || 'Could not verify CORA subscription payment.', 'error');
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

  const surfaceBg = isDark ? '#151824' : '#ffffff';
  const subtleBg = isDark ? 'rgba(255,255,255,0.04)' : '#f8fafc';
  const hairline = isDark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.08)';
  const textPrimary = isDark ? '#f8fafc' : '#0f172a';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: 'easeOut' }}
        style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', minWidth: 0, maxWidth: '100%' }}
      >
        {/* ── 1. Warm Contextual Gesture Card (with CORA Mascot) ── */}
        <div
          style={{
            background: isDark
              ? `linear-gradient(135deg, ${warm.tone}16 0%, rgba(21,24,36,0.96) 100%)`
              : `linear-gradient(135deg, ${warm.tone}14 0%, #ffffff 100%)`,
            border: `1px solid ${warm.tone}38`,
            borderRadius: '20px',
            padding: '0.9rem 1rem',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.75rem',
            minWidth: 0,
            boxShadow: isDark ? '0 8px 24px rgba(0,0,0,0.22)' : '0 6px 20px rgba(15,23,42,0.04)',
          }}
        >
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '14px',
              overflow: 'hidden',
              flexShrink: 0,
              border: `1.5px solid ${warm.tone}55`,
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
            <span
              style={{
                display: 'inline-block',
                fontSize: '0.67rem',
                fontWeight: 800,
                textTransform: 'uppercase',
                letterSpacing: '0.07em',
                color: isDark ? warm.tone : accentText,
                marginBottom: '0.18rem',
              }}
            >
              {warm.eyebrow}
            </span>
            <h3
              style={{
                margin: 0,
                fontSize: '0.95rem',
                fontWeight: 800,
                lineHeight: 1.3,
                color: textPrimary,
                overflowWrap: 'anywhere',
              }}
            >
              {warm.headline}
            </h3>
            <p
              style={{
                margin: '0.25rem 0 0',
                fontSize: '0.78rem',
                lineHeight: 1.42,
                color: textSecondary,
                overflowWrap: 'anywhere',
              }}
            >
              {warm.note}
            </p>
          </div>
        </div>

        {/* ── 2. Compact CORA Personal Assistant Card (₦5,200/mo · 30-day cycle) ── */}
        <div
          style={{
            background: surfaceBg,
            border: `1px solid ${subStatus.active ? `${accent}48` : subStatus.expired ? 'rgba(239,68,68,0.35)' : hairline}`,
            borderRadius: '20px',
            padding: '0.95rem 1rem',
            minWidth: 0,
            boxShadow: isDark ? '0 10px 28px rgba(0,0,0,0.24)' : '0 8px 24px rgba(15,23,42,0.05)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.65rem',
              flexWrap: 'wrap',
              minWidth: 0,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0, flex: '1 1 200px' }}>
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '13px',
                  overflow: 'hidden',
                  border: `1.5px solid ${accent}55`,
                  flexShrink: 0,
                  background: '#fdf8ef',
                }}
              >
                <img
                  src="/images/cora-avatar.jpg"
                  alt="CORA Assistant"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              </div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 800, fontSize: '0.92rem', color: textPrimary }}>CORA</span>
                  {subStatus.active ? (
                    <span
                      style={{
                        fontSize: '0.64rem',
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
                      <CheckCircle2 size={10} />
                      {subStatus.daysRemaining}d left
                    </span>
                  ) : (
                    <span
                      style={{
                        fontSize: '0.64rem',
                        fontWeight: 800,
                        padding: '2px 7px',
                        borderRadius: '999px',
                        background: subStatus.expired ? 'rgba(239,68,68,0.14)' : `${accent}20`,
                        color: subStatus.expired ? '#ef4444' : accentText,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {subStatus.expired ? 'Expired' : '₦5,200/mo'}
                    </span>
                  )}
                </div>
                <p
                  style={{
                    margin: '0.12rem 0 0',
                    fontSize: '0.73rem',
                    color: textSecondary,
                    overflowWrap: 'anywhere',
                  }}
                >
                  {meta.subtitle}
                </p>
              </div>
            </div>

            {subStatus.active ? (
              <button
                type="button"
                onClick={() => setShowChatPanel(true)}
                style={{
                  minHeight: '44px',
                  padding: '0.55rem 0.95rem',
                  borderRadius: '13px',
                  border: 'none',
                  background: `linear-gradient(135deg, ${accent} 0%, #d99b1e 100%)`,
                  color: '#0f172a',
                  fontWeight: 800,
                  fontSize: '0.8rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.4rem',
                  cursor: 'pointer',
                  flexShrink: 0,
                  whiteSpace: 'nowrap',
                  touchAction: 'manipulation',
                  WebkitTapHighlightColor: 'transparent',
                }}
              >
                <MessageSquare size={15} />
                Open CORA Chat
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubscribe}
                disabled={subscribing}
                style={{
                  minHeight: '44px',
                  padding: '0.55rem 0.95rem',
                  borderRadius: '13px',
                  border: 'none',
                  background: subStatus.expired
                    ? 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)'
                    : `linear-gradient(135deg, ${accent} 0%, #d99b1e 100%)`,
                  color: subStatus.expired ? '#ffffff' : '#0f172a',
                  fontWeight: 800,
                  fontSize: '0.8rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.4rem',
                  cursor: subscribing ? 'wait' : 'pointer',
                  flexShrink: 0,
                  whiteSpace: 'nowrap',
                  opacity: subscribing ? 0.85 : 1,
                  touchAction: 'manipulation',
                  WebkitTapHighlightColor: 'transparent',
                }}
              >
                {subscribing ? (
                  <RefreshCw size={15} style={{ animation: 'spin 1s linear infinite' }} />
                ) : subStatus.expired ? (
                  <RefreshCw size={15} />
                ) : (
                  <Lock size={14} />
                )}
                {subscribing
                  ? 'Activating…'
                  : subStatus.expired
                    ? 'Renew ₦5,200/mo'
                    : 'Subscribe ₦5,200/mo'}
              </button>
            )}
          </div>

          {!subStatus.active && (
            <div style={{ marginTop: '0.6rem', paddingTop: '0.55rem', borderTop: `1px solid ${hairline}` }}>
              <button
                type="button"
                onClick={() => setShowDetails((prev) => !prev)}
                style={{
                  border: 'none',
                  background: 'transparent',
                  padding: 0,
                  minHeight: '32px',
                  color: accentText,
                  fontSize: '0.73rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  cursor: 'pointer',
                  touchAction: 'manipulation',
                }}
              >
                <ScanSearch size={13} />
                {showDetails ? 'Hide CORA capabilities' : 'See what CORA detects & automates'}
                {showDetails ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              </button>

              <AnimatePresence>
                {showDetails && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    style={{ overflow: 'hidden' }}
                  >
                    <div
                      style={{
                        marginTop: '0.5rem',
                        background: subtleBg,
                        borderRadius: '13px',
                        padding: '0.68rem 0.8rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.35rem',
                      }}
                    >
                      {subStatus.expired && (
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            fontSize: '0.72rem',
                            color: '#ef4444',
                            fontWeight: 700,
                            marginBottom: '0.2rem',
                          }}
                        >
                          <AlertCircle size={13} style={{ flexShrink: 0 }} />
                          <span>30-day cycle ended — CORA paused automatically until renewed.</span>
                        </div>
                      )}
                      {meta.perks.map((perk) => (
                        <div
                          key={perk}
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '0.4rem',
                            fontSize: '0.74rem',
                            color: textSecondary,
                            lineHeight: 1.38,
                          }}
                        >
                          <CheckCircle2 size={13} color={accent} style={{ flexShrink: 0, marginTop: '2px' }} />
                          <span>{perk}</span>
                        </div>
                      ))}
                      <div style={{ fontSize: '0.7rem', color: textSecondary, marginTop: '0.2rem' }}>
                        Monthly ₦5,200 Naira plan · runs for 30 days then auto-deactivates until renewed.
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      </motion.div>

      <CoraChatPanel
        isOpen={showChatPanel}
        onClose={() => setShowChatPanel(false)}
        role={normalizedRole}
        subStatus={subStatus}
        walletBalance={metrics.walletBalance}
        onSubscriptionExpired={(latest) => {
          setShowChatPanel(false);
          if (latest) setSubStatus(latest);
          syncStatus();
        }}
      />
    </>
  );
};
