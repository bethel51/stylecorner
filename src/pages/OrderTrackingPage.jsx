import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Truck,
  CheckCircle2,
  Clock,
  MapPin,
  Home,
  Send,
  MessageSquare,
  Package,
  Download,
  ArrowLeft,
  Phone,
  ShieldCheck,
  AlertCircle,
  RefreshCw,
  Copy,
  Check,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { printOrderInvoice } from '../utils/orderInvoiceExport';
import { StyleCornerLoader } from '../components/common/StyleCornerLoader';

const TRACKING_STAGES = [
  { id: 'Order Placed', label: 'Order Placed', icon: Package },
  { id: 'Processing', label: 'Processing', icon: Clock },
  { id: 'In Transit', label: 'In Transit', icon: Truck },
  { id: 'Out for Delivery', label: 'Out for\nDelivery', icon: MapPin },
  { id: 'Delivered', label: 'Delivered', icon: CheckCircle2 },
];

const formatDate = (d) => {
  if (!d) return 'N/A';
  return new Date(d).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

export const OrderTrackingPage = () => {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const { user, showToast } = useAuth();
  const { isDark } = useTheme();

  const [order, setOrder] = useState(null);
  const [allOrders, setAllOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [messageText, setMessageText] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const [copiedTracking, setCopiedTracking] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [confirmingDelivery, setConfirmingDelivery] = useState(false);

  // Admin / assigned Vendor seller controls
  const isAdmin = user?.role === 'admin';
  const isVendorSeller = user?.role === 'vendor' || user?.role === 'food_vendor';
  const isSellerManagedVendorOrder = Boolean(order?.sellerType && order.sellerType !== 'admin' && order?.vendorId);
  const canUpdateTracking =
    (isAdmin && !isSellerManagedVendorOrder) ||
    (isVendorSeller && String(order?.vendorId) === String(user?._id || user?.id));
  const [adminTrackingStatus, setAdminTrackingStatus] = useState('Order Placed');
  const [adminTrackingNumber, setAdminTrackingNumber] = useState('');
  const [adminEstDelivery, setAdminEstDelivery] = useState('');
  const [updatingTracking, setUpdatingTracking] = useState(false);

  const handleBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      navigate(-1);
    } else if (isAdmin) {
      navigate('/admin');
    } else if (user?.role === 'vendor') {
      navigate('/vendor-dashboard');
    } else if (user?.role === 'food_vendor') {
      navigate('/food-dashboard');
    } else {
      navigate('/profile');
    }
  };

  const fetchOrder = async (showRefreshToast = false) => {
    try {
      if (showRefreshToast) setRefreshing(true);
      else setLoading(true);

      const data = await api.getOrders();
      const orders = Array.isArray(data) ? data : data?.orders || [];
      setAllOrders(orders);

      const targetId = orderId || (orders.length > 0 ? (orders[0]._id || orders[0].id) : null);
      const found =
        orders.find((o) => String(o._id || o.id) === String(targetId)) ||
        (orders.length > 0 ? orders[0] : null);

      if (found) {
        setOrder(found);
        setAdminTrackingStatus(found.trackingStatus || found.status || 'Order Placed');
        setAdminTrackingNumber(found.trackingNumber || '');
        setAdminEstDelivery(found.estimatedDelivery || '');
      } else {
        setOrder(null);
      }
      if (showRefreshToast) showToast('Order refreshed', 'success');
    } catch (err) {
      console.warn('Failed to fetch order:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchOrder();
  }, [orderId]);

  const currentStatus = order?.trackingStatus || order?.status || 'Order Placed';

  let activeIndex = TRACKING_STAGES.findIndex(
    (s) => s.id.toLowerCase() === currentStatus.toLowerCase()
  );
  if (activeIndex === -1) {
    const status = currentStatus.toLowerCase();
    if (status === 'pending' || status === 'order placed') activeIndex = 0;
    else if (status === 'processing') activeIndex = 1;
    else if (status === 'shipped') activeIndex = 2;
    else if (status === 'out_for_delivery') activeIndex = 3;
    else if (status === 'delivered' || status === 'completed') activeIndex = 4;
    else activeIndex = 0;
  }

  const trackingNumber =
    order?.trackingNumber || 'SC-' + String(order?._id || '').slice(-8).toUpperCase();

  const handleCopyTracking = () => {
    if (!navigator.clipboard?.writeText) {
      showToast?.(`Tracking #: ${trackingNumber}`, 'accent');
      return;
    }
    navigator.clipboard
      .writeText(trackingNumber)
      .then(() => {
        setCopiedTracking(true);
        setTimeout(() => setCopiedTracking(false), 2000);
      })
      .catch(() => {
        showToast?.(`Tracking #: ${trackingNumber}`, 'accent');
      });
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!messageText.trim()) return;
    setSendingMsg(true);
    try {
      const updated = await api.addOrderMessage(order._id, messageText.trim());
      setMessageText('');
      showToast('Message sent!', 'success');
      if (updated) setOrder(updated);
    } catch (err) {
      showToast(err.message || 'Failed to send', 'error');
    } finally {
      setSendingMsg(false);
    }
  };

  const handleConfirmDelivery = async () => {
    if (!order?._id || confirmingDelivery) return;
    setConfirmingDelivery(true);
    try {
      const updated = await api.confirmOrderDelivery(order._id);
      if (updated) {
        setOrder(updated);
        setAllOrders((prev) => prev.map((o) => (String(o._id) === String(updated._id) ? updated : o)));
      }
      showToast('Delivery confirmed! Escrow funds released to the vendor.', 'success');
    } catch (err) {
      showToast(err.message || 'Could not confirm delivery', 'error');
    } finally {
      setConfirmingDelivery(false);
    }
  };

  const handleUpdateTracking = async (e) => {
    e.preventDefault();
    setUpdatingTracking(true);
    try {
      const updated = await api.updateOrderTracking(order._id, {
        trackingStatus: adminTrackingStatus,
        trackingNumber: adminTrackingNumber,
        estimatedDelivery: adminEstDelivery,
        status: adminTrackingStatus === 'Delivered' ? 'delivered' : 'processing',
      });
      showToast('Tracking updated!', 'success');
      if (updated) setOrder(updated);
    } catch (err) {
      showToast(err.message || 'Failed to update', 'error');
    } finally {
      setUpdatingTracking(false);
    }
  };

  /* ─── STYLES ────────────────────────────────────── */
  const surface = isDark ? '#151822' : '#ffffff';
  const innerBg = isDark ? 'rgba(255,255,255,0.04)' : '#f8fafc';
  const border = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
  const accent = isDark ? '#f5b942' : '#c88a0b';
  const accentSoft = isDark ? 'rgba(245,185,66,0.12)' : 'rgba(245,185,66,0.16)';
  const textPrimary = isDark ? '#ffffff' : '#0f172a';
  const textSecondary = isDark ? '#94a3b8' : '#475569';
  const textMuted = isDark ? '#64748b' : '#64748b';
  const cardShadow = isDark
    ? '0 8px 24px -10px rgba(0,0,0,0.55)'
    : '0 8px 22px -10px rgba(15,23,42,0.06)';

  /* ─── LOADING ───────────────────────────────────── */
  if (loading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--color-bg, #0c0e14)',
        }}
      >
        <StyleCornerLoader
          size="md"
          label="StyleCorner"
          sublabel="Loading order details"
          showBar={true}
          inline
        />
      </div>
    );
  }

  /* ─── NOT FOUND OR EMPTY ─────────────────────────── */
  if (!order) {
    const hasAnyOrders = allOrders.length > 0;
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--color-bg, #0c0e14)',
          padding: '2rem',
        }}
      >
        <div
          style={{
            background: surface,
            border: `1px solid ${border}`,
            borderRadius: '24px',
            padding: '2.5rem 2rem',
            textAlign: 'center',
            maxWidth: '420px',
            width: '100%',
          }}
        >
          {hasAnyOrders ? (
            <AlertCircle size={44} style={{ color: '#ef4444', marginBottom: '1rem' }} />
          ) : (
            <Package size={44} style={{ color: accent, marginBottom: '1rem' }} />
          )}
          <h2
            style={{
              color: textPrimary,
              fontFamily: 'Plus Jakarta Sans',
              fontWeight: 800,
              fontSize: '1.25rem',
              marginBottom: '0.5rem',
            }}
          >
            {hasAnyOrders ? 'Order Not Found' : 'No Store Orders Yet'}
          </h2>
          <p style={{ color: textSecondary, fontSize: '0.85rem', marginBottom: '1.5rem', lineHeight: 1.5 }}>
            {hasAnyOrders
              ? "We couldn't locate this specific order. Select an order from your history or return to your account."
              : 'Browse our luxury collection of grooming essentials, styling kits, and premium hair products.'}
          </p>
          <div style={{ display: 'flex', gap: '0.65rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              onClick={() => navigate(hasAnyOrders ? '/customer-dashboard' : '/store')}
              style={{
                background: accent,
                color: '#0c0e14',
                border: 'none',
                borderRadius: '14px',
                padding: '0.75rem 1.75rem',
                fontWeight: 800,
                fontFamily: 'Plus Jakarta Sans',
                fontSize: '0.85rem',
                cursor: 'pointer',
              }}
            >
              {hasAnyOrders ? 'Go to Dashboard' : 'Visit Atelier Store'}
            </button>
            <button
              onClick={handleBack}
              style={{
                background: innerBg,
                color: textPrimary,
                border: `1px solid ${border}`,
                borderRadius: '14px',
                padding: '0.75rem 1.25rem',
                fontWeight: 700,
                fontFamily: 'Plus Jakarta Sans',
                fontSize: '0.85rem',
                cursor: 'pointer',
              }}
            >
              Back
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ─── MAIN RENDER ───────────────────────────────── */
  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--color-bg, #0c0e14)',
        fontFamily: 'Plus Jakarta Sans, sans-serif',
        overflowX: 'hidden',
      }}
    >
      {/* ─── Top Navigation Bar ─── */}
      <div
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 50,
          background: isDark ? 'rgba(12,14,20,0.9)' : 'rgba(255,255,255,0.92)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          borderBottom: `1px solid ${border}`,
          padding: '0.85rem 1rem',
        }}
      >
        <div
          style={{
            maxWidth: '620px',
            margin: '0 auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <button
            onClick={handleBack}
            style={{
              background: surface,
              border: `1px solid ${border}`,
              color: textPrimary,
              borderRadius: '12px',
              padding: '0.45rem 0.75rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontSize: '0.8rem',
              fontWeight: 700,
            }}
          >
            <ArrowLeft size={16} /> Back
          </button>

          <h1
            style={{
              fontSize: '1rem',
              fontWeight: 800,
              color: textPrimary,
              margin: 0,
              letterSpacing: '-0.01em',
            }}
          >
            Order #{String(order._id).slice(-6).toUpperCase()}
          </h1>

          <button
            onClick={() => fetchOrder(true)}
            disabled={refreshing}
            style={{
              background: accentSoft,
              border: `1px solid rgba(212,175,55,0.25)`,
              color: accent,
              borderRadius: '12px',
              padding: '0.45rem 0.75rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.3rem',
              fontSize: '0.78rem',
              fontWeight: 700,
            }}
          >
            <RefreshCw
              size={14}
              style={{
                animation: refreshing ? 'spin 1s linear infinite' : 'none',
              }}
            />
            {refreshing ? '…' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* ─── Content ─── */}
      <div style={{ maxWidth: '620px', margin: '0 auto', padding: '1.15rem 1rem calc(5.5rem + env(safe-area-inset-bottom, 0px))', boxSizing: 'border-box' }}>
        {/* Multi-Order Switcher Pill Row (If customer has multiple orders) */}
        {allOrders.length > 1 && (
          <div style={{ marginBottom: '1.15rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.45rem' }}>
              <span style={{ fontSize: '0.74rem', color: textSecondary, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Your Orders ({allOrders.length})
              </span>
              <span style={{ fontSize: '0.72rem', color: accent, fontWeight: 700 }}>
                Swipe to select
              </span>
            </div>
            <div
              style={{
                display: 'flex',
                gap: '0.45rem',
                overflowX: 'auto',
                WebkitOverflowScrolling: 'touch',
                scrollbarWidth: 'none',
                paddingBottom: '0.2rem',
              }}
            >
              {allOrders.map((o, idx) => {
                const isCur = String(o._id || o.id) === String(order._id || order.id);
                const orderCode = String(o._id || o.id || idx).slice(-6).toUpperCase();
                return (
                  <button
                    key={o._id || o.id || idx}
                    type="button"
                    onClick={() => {
                      setOrder(o);
                      setAdminTrackingStatus(o.trackingStatus || o.status || 'Order Placed');
                      setAdminTrackingNumber(o.trackingNumber || '');
                      setAdminEstDelivery(o.estimatedDelivery || '');
                      navigate(`/order-tracking/${o._id || o.id}`, { replace: true });
                    }}
                    style={{
                      flexShrink: 0,
                      padding: '0.45rem 0.8rem',
                      borderRadius: '12px',
                      background: isCur ? 'rgba(245, 185, 66, 0.18)' : surface,
                      border: isCur ? `1.5px solid ${accent}` : `1px solid ${border}`,
                      color: isCur ? accent : textSecondary,
                      fontFamily: 'Plus Jakarta Sans',
                      fontSize: '0.78rem',
                      fontWeight: isCur ? 800 : 600,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      whiteSpace: 'nowrap',
                      transition: 'all 0.15s ease',
                      touchAction: 'manipulation',
                    }}
                  >
                    <Package size={13} color={isCur ? accent : '#64748b'} />
                    <span>#{orderCode}</span>
                    {o.item && (
                      <span style={{ opacity: 0.85, maxWidth: '90px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        • {o.item}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ══════════════ ORDER SUMMARY CARD ══════════════ */}
        <div
          style={{
            background: surface,
            borderRadius: '22px',
            padding: '1.25rem',
            marginBottom: '1rem',
            border: `1px solid ${border}`,
            boxShadow: cardShadow,
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          {/* Glow accent */}
          <div
            style={{
              position: 'absolute',
              top: '-40px',
              right: '-40px',
              width: '120px',
              height: '120px',
              background: 'radial-gradient(circle, rgba(245,185,66,0.12), transparent 70%)',
              borderRadius: '50%',
              pointerEvents: 'none',
            }}
          />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', flexWrap: 'wrap', position: 'relative' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <span
                style={{
                  fontSize: '0.68rem',
                  color: accent,
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                }}
              >
                {currentStatus === 'Delivered' ? '✅ DELIVERED' : '📦 PAID ORDER'}
              </span>
              <h2
                style={{
                  fontSize: '1.12rem',
                  fontWeight: 800,
                  color: textPrimary,
                  margin: '0.3rem 0 0',
                  lineHeight: 1.3,
                  overflowWrap: 'break-word',
                }}
              >
                {order.item || 'Atelier Product'}
              </h2>
            </div>
            <span
              style={{
                fontSize: '1.32rem',
                fontWeight: 900,
                color: accent,
                letterSpacing: '-0.02em',
                whiteSpace: 'nowrap',
              }}
            >
              ₦{Number(order.totalPrice || order.price || 0).toLocaleString()}
            </span>
          </div>

          {/* Tracking # + Download */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginTop: '1rem',
              paddingTop: '0.85rem',
              borderTop: `1px solid ${border}`,
              flexWrap: 'wrap',
              gap: '0.65rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <span style={{ color: textMuted, fontSize: '0.75rem' }}>Tracking #:</span>
              <strong style={{ color: textPrimary, fontSize: '0.82rem' }}>
                {trackingNumber}
              </strong>
              <button
                onClick={handleCopyTracking}
                style={{
                  background: 'none',
                  border: 'none',
                  color: copiedTracking ? '#10b981' : textMuted,
                  cursor: 'pointer',
                  padding: '2px',
                  display: 'flex',
                  alignItems: 'center',
                }}
                title="Copy tracking number"
              >
                {copiedTracking ? <Check size={13} /> : <Copy size={13} />}
              </button>
            </div>

            <button
              type="button"
              onClick={() => printOrderInvoice(order)}
              style={{
                background: accentSoft,
                border: `1px solid rgba(212,175,55,0.35)`,
                color: accent,
                padding: '0.4rem 0.85rem',
                borderRadius: '50px',
                fontSize: '0.72rem',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.3rem',
              }}
            >
              <Download size={13} /> PDF / Receipt
            </button>
          </div>

          {/* Order date + Vendor Escrow Badge & Confirm Delivery */}
          {order.createdAt && (
            <p
              style={{
                color: textMuted,
                fontSize: '0.72rem',
                marginTop: '0.65rem',
                marginBottom: 0,
              }}
            >
              Ordered on {formatDate(order.createdAt)}
              {order.estimatedDelivery && ` · Est. delivery: ${order.estimatedDelivery}`}
              {order.vendorName && ` · Sold by ${order.vendorName}`}
            </p>
          )}

          {!isAdmin && !isVendorSeller && (order.sellerType === 'vendor' || order.sellerType === 'food_vendor') && (
            <div style={{ marginTop: '0.85rem', paddingTop: '0.8rem', borderTop: `1px solid ${border}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem' }}>
              <span style={{ fontSize: '0.73rem', fontWeight: 700, color: order.escrowReleased ? '#10b981' : accent, display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <ShieldCheck size={14} />
                {order.escrowReleased
                  ? `Escrow Released to ${order.vendorName || 'Vendor'} ✓`
                  : `Escrow Protected (${order.vendorName || 'Vendor'} gets paid on delivery)`}
              </span>
              {!order.escrowReleased && (order.status || '').toLowerCase() !== 'delivered' && (
                <button
                  type="button"
                  disabled={confirmingDelivery}
                  onClick={handleConfirmDelivery}
                  style={{
                    background: '#10b981',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '10px',
                    padding: '0.45rem 0.85rem',
                    fontSize: '0.74rem',
                    fontWeight: 800,
                    cursor: confirmingDelivery ? 'wait' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                  }}
                >
                  <CheckCircle2 size={13} />
                  <span>{confirmingDelivery ? 'Confirming...' : 'Confirm Received (Release Escrow)'}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* ══════════════ TRACKING PROGRESS ══════════════ */}
        <div
          style={{
            background: surface,
            border: `1px solid ${border}`,
            borderRadius: '22px',
            padding: '1.25rem 1rem',
            marginBottom: '1rem',
            boxShadow: cardShadow,
          }}
        >
          <h3
            style={{
              fontSize: '0.95rem',
              fontWeight: 800,
              color: textPrimary,
              marginBottom: '1.2rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
            }}
          >
            <Truck size={17} style={{ color: accent }} /> Delivery Progress
          </h3>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              position: 'relative',
              marginBottom: '0.5rem',
            }}
          >
            {/* Track container inset between first and last circle centers */}
            <div
              style={{
                position: 'absolute',
                top: '16px',
                left: '10%',
                right: '10%',
                height: '3px',
                background: border,
                borderRadius: '4px',
                zIndex: 1,
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${(activeIndex / (TRACKING_STAGES.length - 1)) * 100}%`,
                  height: '100%',
                  background: `linear-gradient(90deg, ${accent}, #f5b942)`,
                  borderRadius: '4px',
                  transition: 'width 0.45s ease',
                }}
              />
            </div>

            {TRACKING_STAGES.map((stage, idx) => {
              const IconComp = stage.icon;
              const isCompleted = idx <= activeIndex;
              const isCurrent = idx === activeIndex;

              return (
                <div
                  key={stage.id}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    zIndex: 3,
                    flex: 1,
                    minWidth: 0,
                  }}
                >
                  <div
                    style={{
                      width: '34px',
                      height: '34px',
                      borderRadius: '50%',
                      background: isCompleted
                        ? isDark
                          ? '#1d2233'
                          : '#fef3c7'
                        : surface,
                      border: isCurrent
                        ? `2.5px solid ${accent}`
                        : isCompleted
                        ? '2px solid rgba(245,185,66,0.6)'
                        : `2px solid ${border}`,
                      color: isCompleted ? accent : textMuted,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: isCurrent ? '0 0 12px rgba(245,185,66,0.35)' : 'none',
                      transition: 'all 0.3s ease',
                    }}
                  >
                    <IconComp size={15} />
                  </div>
                  <span
                    style={{
                      fontSize: '0.6rem',
                      fontWeight: isCurrent ? 800 : 600,
                      color: isCurrent ? accent : isCompleted ? textSecondary : textMuted,
                      marginTop: '0.4rem',
                      textAlign: 'center',
                      lineHeight: 1.2,
                      whiteSpace: 'pre-line',
                    }}
                  >
                    {stage.label}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Status badge */}
          <div
            style={{
              marginTop: '1rem',
              display: 'flex',
              justifyContent: 'center',
            }}
          >
            <span
              style={{
                background:
                  currentStatus === 'Delivered'
                    ? 'rgba(16,185,129,0.12)'
                    : accentSoft,
                color:
                  currentStatus === 'Delivered' ? '#10b981' : accent,
                border: `1px solid ${
                  currentStatus === 'Delivered'
                    ? 'rgba(16,185,129,0.3)'
                    : 'rgba(212,175,55,0.3)'
                }`,
                borderRadius: '999px',
                padding: '0.35rem 1rem',
                fontSize: '0.72rem',
                fontWeight: 800,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
              }}
            >
              {currentStatus === 'Delivered' ? '✅ ' : '📦 '}
              {currentStatus}
            </span>
          </div>
        </div>

        {/* ══════════════ DELIVERY LOCATION ══════════════ */}
        <div
          style={{
            background: surface,
            border: `1px solid ${border}`,
            borderRadius: '22px',
            padding: '1.25rem 1.15rem',
            marginBottom: '1rem',
            boxShadow: cardShadow,
          }}
        >
          <h3
            style={{
              fontSize: '0.95rem',
              fontWeight: 800,
              color: textPrimary,
              marginBottom: '1rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
            }}
          >
            <MapPin size={17} style={{ color: accent }} /> Delivery Location
          </h3>

          <div
            style={{
              background: innerBg,
              padding: '0.95rem 1rem',
              borderRadius: '16px',
              border: `1px solid ${border}`,
            }}
          >
            <span style={{ fontSize: '0.7rem', color: textMuted, display: 'block', marginBottom: '0.25rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Delivery Address
            </span>
            <p
              style={{
                color: textPrimary,
                fontSize: '0.88rem',
                fontWeight: 700,
                margin: 0,
                lineHeight: 1.45,
                overflowWrap: 'anywhere',
              }}
            >
              {order.address ||
                [order.houseNumber, order.street, order.lga, order.state]
                  .map((v) => String(v || '').trim())
                  .filter(Boolean)
                  .join(', ') ||
                'Address provided at checkout'}
            </p>
          </div>

          {/* Recipient phone + WhatsApp */}
          {order.phone && (
            <div
              style={{
                marginTop: '0.85rem',
                paddingTop: '0.85rem',
                borderTop: `1px solid ${border}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.5rem',
              }}
            >
              <span style={{ color: textSecondary, fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <Phone size={13} style={{ color: accent }} />
                <strong style={{ color: textPrimary }}>
                  {order.phone}
                </strong>
                <span style={{ color: textMuted }}>({order.name || order.email})</span>
              </span>

              <a
                href={`https://wa.me/${order.phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                  `Hello ${order.name || 'Customer'}, regarding your Style Corner order #${String(
                    order._id
                  )
                    .slice(-6)
                    .toUpperCase()} (${currentStatus}).`
                )}`}
                target="_blank"
                rel="noreferrer"
                style={{
                  background: 'rgba(34,197,94,0.12)',
                  border: '1px solid rgba(34,197,94,0.3)',
                  color: '#16a34a',
                  borderRadius: '12px',
                  padding: '0.4rem 0.85rem',
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  textDecoration: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                }}
              >
                💬 WhatsApp
              </a>
            </div>
          )}
        </div>

        {/* ══════════════ ADMIN / SELLER TRACKING CONTROLS ══════════════ */}
        {isAdmin && isSellerManagedVendorOrder && (
          <div
            style={{
              background: surface,
              border: `1px solid ${border}`,
              borderRadius: '22px',
              padding: '1.1rem 1.15rem',
              marginBottom: '1rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.65rem',
              color: textSecondary,
              fontSize: '0.82rem',
              lineHeight: 1.45,
            }}
          >
            <ShieldCheck size={18} style={{ color: accent, flexShrink: 0 }} />
            <span>
              Vendor Oversight Mode: Tracking updates for this order are managed directly by{' '}
              <strong style={{ color: textPrimary }}>{order.vendorName || 'the assigned vendor'}</strong> in their dashboard.
            </span>
          </div>
        )}

        {canUpdateTracking && (
          <form
            onSubmit={handleUpdateTracking}
            style={{
              background: surface,
              border: `1.5px solid rgba(212,175,55,0.35)`,
              borderRadius: '22px',
              padding: '1.35rem 1.15rem',
              marginBottom: '1rem',
            }}
          >
            <h3
              style={{
                fontSize: '0.95rem',
                fontWeight: 800,
                color: textPrimary,
                marginBottom: '1rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
              }}
            >
              <ShieldCheck size={17} style={{ color: accent }} /> {isVendorSeller ? 'Vendor Fulfillment Controls' : 'Admin Controls'}
            </h3>

            <div style={{ marginBottom: '0.85rem' }}>
              <label
                style={{
                  display: 'block',
                  fontSize: '0.72rem',
                  color: textMuted,
                  fontWeight: 700,
                  marginBottom: '0.3rem',
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                }}
              >
                Tracking Stage
              </label>
              <select
                value={adminTrackingStatus}
                onChange={(e) => setAdminTrackingStatus(e.target.value)}
                style={{
                  width: '100%',
                  background: innerBg,
                  border: `1px solid ${border}`,
                  borderRadius: '12px',
                  padding: '0.65rem 0.85rem',
                  color: textPrimary,
                  fontFamily: 'Plus Jakarta Sans',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  appearance: 'auto',
                  boxSizing: 'border-box',
                }}
              >
                {TRACKING_STAGES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label.replace('\n', ' ')}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem', marginBottom: '1rem' }}>
              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: '0.72rem',
                    color: textMuted,
                    fontWeight: 700,
                    marginBottom: '0.3rem',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                  }}
                >
                  Tracking Number
                </label>
                <input
                  type="text"
                  value={adminTrackingNumber}
                  onChange={(e) => setAdminTrackingNumber(e.target.value)}
                  placeholder="SC-TRK-98765"
                  style={{
                    width: '100%',
                    background: innerBg,
                    border: `1px solid ${border}`,
                    borderRadius: '12px',
                    padding: '0.65rem 0.85rem',
                    color: textPrimary,
                    fontFamily: 'Plus Jakarta Sans',
                    fontSize: '0.82rem',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: '0.72rem',
                    color: textMuted,
                    fontWeight: 700,
                    marginBottom: '0.3rem',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                  }}
                >
                  Est. Delivery
                </label>
                <input
                  type="text"
                  value={adminEstDelivery}
                  onChange={(e) => setAdminEstDelivery(e.target.value)}
                  placeholder="e.g. Nov 5, 2026"
                  style={{
                    width: '100%',
                    background: innerBg,
                    border: `1px solid ${border}`,
                    borderRadius: '12px',
                    padding: '0.65rem 0.85rem',
                    color: textPrimary,
                    fontFamily: 'Plus Jakarta Sans',
                    fontSize: '0.82rem',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={updatingTracking}
              style={{
                width: '100%',
                background: accent,
                color: '#0c0e14',
                border: 'none',
                borderRadius: '14px',
                padding: '0.75rem',
                fontWeight: 800,
                fontFamily: 'Plus Jakarta Sans',
                fontSize: '0.85rem',
                cursor: updatingTracking ? 'not-allowed' : 'pointer',
                opacity: updatingTracking ? 0.7 : 1,
              }}
            >
              {updatingTracking ? 'Saving…' : 'Update Tracking Status'}
            </button>
          </form>
        )}

        {/* ══════════════ COMMUNICATION THREAD ══════════════ */}
        <div
          style={{
            background: surface,
            border: `1px solid ${border}`,
            borderRadius: '22px',
            padding: '1.25rem 1.15rem',
            boxShadow: cardShadow,
          }}
        >
          <h3
            style={{
              fontSize: '0.95rem',
              fontWeight: 800,
              color: textPrimary,
              marginBottom: '1rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
            }}
          >
            <MessageSquare size={17} style={{ color: accent }} /> Order Communication
          </h3>

          {/* Messages Feed */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.6rem',
              maxHeight: '280px',
              overflowY: 'auto',
              paddingRight: '4px',
              marginBottom: '1rem',
            }}
          >
            {!order.messages || order.messages.length === 0 ? (
              <div
                style={{
                  textAlign: 'center',
                  padding: '1.5rem 1rem',
                  color: textMuted,
                  fontSize: '0.82rem',
                }}
              >
                <MessageSquare size={24} style={{ marginBottom: '0.5rem', opacity: 0.4 }} />
                <p style={{ margin: 0 }}>
                  No messages yet. Send a note to {isAdmin ? 'the customer' : 'admin'} below.
                </p>
              </div>
            ) : (
              order.messages.map((msg, idx) => {
                const isMe =
                  (isAdmin && msg.senderRole === 'admin') ||
                  (!isAdmin && msg.senderRole !== 'admin');
                const msgTime = msg.createdAt
                  ? new Date(msg.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : 'Now';
                return (
                  <div
                    key={idx}
                    style={{
                      alignSelf: isMe ? 'flex-end' : 'flex-start',
                      maxWidth: '85%',
                      background: isMe
                        ? isDark
                          ? 'rgba(245, 185, 66, 0.14)'
                          : '#fffbeb'
                        : innerBg,
                      color: textPrimary,
                      padding: '0.7rem 0.9rem',
                      borderRadius: isMe ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                      border: isMe
                        ? '1px solid rgba(245,185,66,0.32)'
                        : `1px solid ${border}`,
                      fontSize: '0.82rem',
                      overflowWrap: 'anywhere',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '0.5rem',
                        marginBottom: '0.2rem',
                      }}
                    >
                      <span
                        style={{
                          fontWeight: 800,
                          fontSize: '0.68rem',
                          color: isMe ? accent : textSecondary,
                        }}
                      >
                        {msg.sender} ({msg.senderRole?.toUpperCase() || 'USER'})
                      </span>
                      <span style={{ fontSize: '0.62rem', color: textMuted }}>
                        {msgTime}
                      </span>
                    </div>
                    <p style={{ margin: 0, lineHeight: 1.4 }}>
                      {msg.text}
                    </p>
                  </div>
                );
              })
            )}
          </div>

          {/* Send Message Input */}
          <form
            onSubmit={handleSendMessage}
            style={{
              display: 'flex',
              gap: '0.5rem',
              width: '100%',
            }}
          >
            <input
              type="text"
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder={`Message ${isAdmin ? 'customer' : 'admin'}…`}
              style={{
                flex: 1,
                minWidth: 0,
                background: innerBg,
                border: `1px solid ${border}`,
                borderRadius: '14px',
                padding: '0.65rem 0.85rem',
                color: textPrimary,
                fontFamily: 'Plus Jakarta Sans',
                fontSize: '0.82rem',
                minHeight: '44px',
                boxSizing: 'border-box',
              }}
            />
            <button
              type="submit"
              disabled={sendingMsg || !messageText.trim()}
              style={{
                background: accent,
                color: '#0c0e14',
                border: 'none',
                borderRadius: '14px',
                padding: '0 1rem',
                flexShrink: 0,
                cursor: sendingMsg || !messageText.trim() ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: '44px',
                opacity: sendingMsg || !messageText.trim() ? 0.5 : 1,
              }}
            >
              <Send size={16} />
            </button>
          </form>
        </div>
      </div>

      {/* Keyframe animations */}
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default OrderTrackingPage;

