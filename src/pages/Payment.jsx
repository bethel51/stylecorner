import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Wallet, CreditCard, Landmark, ShieldCheck, CheckCircle2, Lock, Plus, Sparkles, PackageCheck, ArrowRight, ShoppingBag, CalendarCheck } from 'lucide-react';
import { PageContainer } from '../components/common/PageContainer';
import { StyleCornerLoadingOverlay } from '../components/common/StyleCornerLoader';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useTheme } from '../context/ThemeContext';
import { api } from '../services/api';

const safeReadSessionJson = (key) => {
  try {
    const raw = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(key) : null;
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const clearPendingCheckoutStorage = () => {
  try {
    if (typeof sessionStorage === 'undefined') return;
    sessionStorage.removeItem('sc_pending_booking_id');
    sessionStorage.removeItem('sc_pending_booking_payload');
    sessionStorage.removeItem('sc_pending_booking_amount');
    sessionStorage.removeItem('sc_pending_booking_title');
    sessionStorage.removeItem('sc_pending_order_payload');
    sessionStorage.removeItem('sc_pending_order_amount');
    sessionStorage.removeItem('sc_pending_order_title');
  } catch (_) {}
};

export const Payment = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { showToast, user } = useAuth();
  const { clearCart = () => {} } = useCart() || {};
  const { isDark } = useTheme();

  const checkoutData = location.state || {
    title: 'Grooming Store Checkout',
    amount: 0,
    description: 'Style Corner Atelier Order',
  };

  // Recover booking or store order context from sessionStorage if page is refreshed or returning from Paystack redirect
  const savedBookingId = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('sc_pending_booking_id') : null;
  const savedBookingPayload = safeReadSessionJson('sc_pending_booking_payload');
  const savedBookingAmount = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('sc_pending_booking_amount') : null;
  const savedBookingTitle = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('sc_pending_booking_title') : null;

  const savedOrderPayload = safeReadSessionJson('sc_pending_order_payload');
  const savedOrderAmount = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('sc_pending_order_amount') : null;
  const savedOrderTitle = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('sc_pending_order_title') : null;

  const effectiveBookingId = checkoutData.bookingId || savedBookingId || undefined;
  const effectiveBookingData = checkoutData.pendingBookingPayload || (!effectiveBookingId ? savedBookingPayload : null) || null;
  const effectiveOrderId = checkoutData.orderId || undefined;
  const effectiveOrderData = checkoutData.pendingOrderPayload || (!effectiveOrderId ? savedOrderPayload : null) || null;

  const isBooking = Boolean(effectiveBookingId || effectiveBookingData);
  const isOrder = Boolean(effectiveOrderId || effectiveOrderData);
  const isTopup = Boolean(checkoutData.isTopup || checkoutData.title === 'Wallet Funding');
  const amount = Number(
    checkoutData.amount ||
      checkoutData.totalPrice ||
      (isBooking && savedBookingAmount ? savedBookingAmount : 0) ||
      (isOrder && savedOrderAmount ? savedOrderAmount : 0)
  );
  const displayTitle =
    checkoutData.title ||
    (isBooking ? savedBookingTitle : isOrder ? savedOrderTitle : null) ||
    'Style Corner Checkout';
  const [activeMethod, setActiveMethod] = useState(isTopup ? 'card' : 'wallet'); // 'wallet' | 'card' | 'transfer'

  // Reference State (for fallback manual reference verification)
  const [bookingRefInput, setBookingRefInput] = useState('');

  // Sync booking / order payload to sessionStorage for resilient return from Paystack redirects
  useEffect(() => {
    if (checkoutData.bookingId) {
      sessionStorage.setItem('sc_pending_booking_id', checkoutData.bookingId);
      if (amount) sessionStorage.setItem('sc_pending_booking_amount', String(amount));
      if (checkoutData.title) sessionStorage.setItem('sc_pending_booking_title', checkoutData.title);
    }
    if (checkoutData.pendingBookingPayload) {
      try {
        sessionStorage.setItem('sc_pending_booking_payload', JSON.stringify(checkoutData.pendingBookingPayload));
        if (amount) sessionStorage.setItem('sc_pending_booking_amount', String(amount));
        if (checkoutData.title) sessionStorage.setItem('sc_pending_booking_title', checkoutData.title);
      } catch (_) {}
    }
    if (checkoutData.pendingOrderPayload) {
      try {
        sessionStorage.setItem('sc_pending_order_payload', JSON.stringify(checkoutData.pendingOrderPayload));
        if (amount) sessionStorage.setItem('sc_pending_order_amount', String(amount));
        if (checkoutData.title) sessionStorage.setItem('sc_pending_order_title', checkoutData.title);
      } catch (_) {}
    }
  }, [checkoutData.bookingId, checkoutData.pendingBookingPayload, checkoutData.pendingOrderPayload, amount, checkoutData.title]);

  // Wallet State
  const [walletBalance, setWalletBalance] = useState(0);
  const [topupAmount, setTopupAmount] = useState('');
  const [showTopupModal, setShowTopupModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Card State
  const [cardHolder, setCardHolder] = useState(`${user?.firstname || ''} ${user?.lastname || ''}`.trim() || 'Cardholder Name');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');

  // Unified Purchase & Booking Thank-You Confirmation State
  const [paymentSuccess, setPaymentSuccess] = useState(null);
  const [verifyingPayment, setVerifyingPayment] = useState(false);

  const shouldClearStoreCart =
    isOrder &&
    effectiveOrderData?.orderChannel !== 'food' &&
    checkoutData?.title !== 'Food & Snacks Order';

  const showSuccessThankYouScreen = ({ res = null, reference = null, paymentMethod = 'Paystack', type = 'order' } = {}) => {
    const isBkg = type === 'booking';
    setPaymentSuccess({
      type: isBkg ? 'booking' : 'order',
      orderId: !isBkg ? (res?.orderId || res?.order?._id || effectiveOrderId || null) : null,
      bookingId: isBkg ? (res?.bookingId || res?.booking?._id || effectiveBookingId || null) : null,
      reference: res?.reference || reference || null,
      amount,
      itemsDescription: isBkg
        ? (effectiveBookingData?.service || checkoutData.description || displayTitle || 'Atelier Service Booking')
        : (effectiveOrderData?.item || checkoutData.description || displayTitle || 'Atelier Store Order'),
      specialistName: isBkg ? (effectiveBookingData?.stylist || '') : '',
      vendorName: !isBkg ? (effectiveOrderData?.vendorName || '') : '',
      orderChannel: !isBkg ? (effectiveOrderData?.orderChannel || 'store') : 'store',
      isVendorEscrow: !isBkg && (effectiveOrderData?.sellerType === 'vendor' || effectiveOrderData?.sellerType === 'food_vendor'),
      appointmentSchedule: isBkg && effectiveBookingData?.date
        ? `${effectiveBookingData.date}${effectiveBookingData?.time ? ` • ${effectiveBookingData.time}` : ''}`
        : '',
      deliveryAddress: isBkg
        ? (effectiveBookingData?.address || effectiveBookingData?.location || '')
        : (effectiveOrderData?.address || ''),
      paymentMethod,
      paidAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });
    setSubmitting(false);
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (_) {}
  };

  const fetchWallet = async () => {
    try {
      const data = await api.getWalletBalance();
      setWalletBalance(data.walletBalance ?? 0);
    } catch (e) {
      setWalletBalance(0);
    }
  };

  useEffect(() => {
    fetchWallet();
  }, []);

  // Dedicated Checkout Reference Verification (Fallback for bank transfer or Paystack redirect)
  const handleVerifyBookingReference = async (refParam) => {
    const cleanRef = (refParam || bookingRefInput || '').trim();
    if (!cleanRef) {
      showToast('Please enter your Paystack transaction reference from your payment receipt.', 'error');
      return;
    }
    setSubmitting(true);
    setVerifyingPayment(true);
    const startMs = Date.now();
    try {
      const res = await api.verifyPaystackPayment({
        reference: cleanRef,
        bookingId: effectiveBookingId,
        bookingData: effectiveBookingData,
        orderId: effectiveOrderId,
        orderData: effectiveOrderData,
        amount,
      });
      const remaining = Math.max(0, 1650 - (Date.now() - startMs));
      if (remaining > 0) await new Promise((r) => setTimeout(r, remaining));
      if (shouldClearStoreCart) clearCart();
      clearPendingCheckoutStorage();
      try {
        window.history.replaceState({}, document.title, window.location.pathname);
      } catch (e) {}
      if (isBooking) {
        showToast('🎉 Booking payment verified via Paystack! Request sent to specialist.', 'success');
        showSuccessThankYouScreen({ res, reference: cleanRef, paymentMethod: 'Paystack', type: 'booking' });
      } else {
        showToast('🎉 Payment verified completely! Thank you for your purchase.', 'success');
        showSuccessThankYouScreen({ res, reference: cleanRef, paymentMethod: 'Paystack', type: 'order' });
      }
    } catch (err) {
      showToast(err.message || 'Payment verification failed. Please check the reference or contact support.', 'error');
    } finally {
      setVerifyingPayment(false);
      setSubmitting(false);
    }
  };

  // Auto-verify if returning from Paystack redirect with reference / trxref
  useEffect(() => {
    if (isBooking || isOrder) {
      const params = new URLSearchParams(location.search);
      const queryRef = params.get('reference') || params.get('trxref');
      if (queryRef) {
        handleVerifyBookingReference(queryRef);
      }
    }
  }, [location.search, isBooking, isOrder]);

  const handleWalletPay = async () => {
    if (walletBalance < amount) {
      showToast(`Insufficient balance (₦${walletBalance.toLocaleString()}). Please top up first.`, 'error');
      setShowTopupModal(true);
      return;
    }

    setSubmitting(true);
    setVerifyingPayment(true);
    const startMs = Date.now();
    try {
      const res = await api.payWithWallet(
        amount,
        effectiveOrderId,
        effectiveBookingId,
        checkoutData.description || displayTitle,
        {
          bookingData: effectiveBookingData,
          orderData: effectiveOrderData,
        }
      );
      const remaining = Math.max(0, 1650 - (Date.now() - startMs));
      if (remaining > 0) await new Promise((r) => setTimeout(r, remaining));
      if (shouldClearStoreCart) clearCart();
      clearPendingCheckoutStorage();
      if (isBooking) {
        showToast('Payment verified! Request sent to specialist to accept.', 'success');
        showSuccessThankYouScreen({ res, reference: res?.reference, paymentMethod: 'Atelier Wallet', type: 'booking' });
      } else {
        showToast('Order payment verified via Atelier Wallet! 🎉', 'success');
        showSuccessThankYouScreen({ res, reference: res?.reference, paymentMethod: 'Atelier Wallet', type: 'order' });
      }
    } catch (err) {
      showToast(err.message || 'Payment failed', 'error');
    } finally {
      setVerifyingPayment(false);
      setSubmitting(false);
    }
  };

  const handlePaystackCheckout = async (e) => {
    if (e) e.preventDefault();
    if (!amount || amount <= 0) {
      showToast('No valid checkout amount found. Please return to Store or Bookings.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const config = await api.getPaystackConfig();
      const pKey = config.publicKey;

      if (!window.PaystackPop || !pKey) {
        showToast('Paystack payment gateway is not loaded. Please refresh or check your internet connection.', 'error');
        setSubmitting(false);
        return;
      }

      const prefix = isBooking ? 'BKG-' : isOrder ? 'ORD-' : 'SC-';
      const handler = window.PaystackPop.setup({
        key: pKey,
        email: user?.email || 'customer@stylecorner.com',
        amount: Math.round(amount * 100),
        currency: 'NGN',
        ref: prefix + Date.now() + '-' + Math.floor(Math.random() * 1000),
        callback: function(response) {
          (async () => {
            setVerifyingPayment(true);
            const startMs = Date.now();
            try {
              const res = await api.verifyPaystackPayment({
                reference: response.reference,
                bookingId: effectiveBookingId,
                bookingData: effectiveBookingData,
                orderId: effectiveOrderId,
                orderData: effectiveOrderData,
                isTopup,
                amount
              });
              const remaining = Math.max(0, 1650 - (Date.now() - startMs));
              if (remaining > 0) await new Promise((r) => setTimeout(r, remaining));
              if (shouldClearStoreCart) clearCart();
              clearPendingCheckoutStorage();
              if (isTopup) {
                showToast(`Wallet credited with ₦${amount.toLocaleString()} via Paystack! 🎉`, 'success');
                navigate('/wallet', { replace: true });
              } else if (isBooking) {
                showToast('🎉 Booking payment verified via Paystack! Request sent to specialist to accept.', 'success');
                showSuccessThankYouScreen({ res, reference: response.reference, paymentMethod: 'Paystack', type: 'booking' });
              } else {
                showToast('Order payment verified via Paystack! Sent to store admin. 🎉', 'success');
                showSuccessThankYouScreen({ res, reference: response.reference, paymentMethod: 'Paystack', type: 'order' });
              }
            } catch (err) {
              showToast(err.message || 'Payment verification failed', 'error');
              setSubmitting(false);
            } finally {
              setVerifyingPayment(false);
            }
          })();
        },
        onClose: () => {
          showToast('Payment was cancelled — no booking or order was submitted.', 'accent');
          setSubmitting(false);
        }
      });
      handler.openIframe();
    } catch (err) {
      showToast(err.message || 'Payment processing failed', 'error');
      setSubmitting(false);
    }
  };

  const handleTopUpSubmit = async (e) => {
    e.preventDefault();
    const addVal = Number(topupAmount);
    if (!addVal || addVal <= 0) {
      showToast('Please enter a valid top-up amount.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const config = await api.getPaystackConfig();
      const pKey = config.publicKey;

      if (!window.PaystackPop || !pKey) {
        showToast('Paystack gateway is currently unavailable. Please try again shortly.', 'error');
        setSubmitting(false);
        return;
      }

      const handler = window.PaystackPop.setup({
        key: pKey,
        email: user?.email || 'customer@stylecorner.com',
        amount: Math.round(addVal * 100),
        currency: 'NGN',
        ref: 'TOPUP-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
        callback: function(response) {
          (async () => {
            try {
              const res = await api.verifyPaystackPayment({
                reference: response.reference,
                isTopup: true,
                amount: addVal
              });
              setWalletBalance(res.walletBalance);
              showToast(`Wallet credited with ₦${addVal.toLocaleString()} via Paystack! 🎉`, 'success');
              setShowTopupModal(false);
              setTopupAmount('');
            } catch (err) {
              showToast(err.message || 'Top-up verification failed', 'error');
            } finally {
              setSubmitting(false);
            }
          })();
        },
        onClose: () => {
          showToast('Top-up cancelled', 'accent');
          setSubmitting(false);
        }
      });
      handler.openIframe();
    } catch (err) {
      showToast(err.message || 'Top-up failed', 'error');
      setSubmitting(false);
    }
  };

  if (paymentSuccess) {
    const isBookingReceipt = paymentSuccess.type === 'booking';
    const rawCodeId = paymentSuccess.bookingId || paymentSuccess.orderId;
    const shortReceiptCode = rawCodeId
      ? `#SC-${String(rawCodeId).slice(-6).toUpperCase()}`
      : paymentSuccess.reference
      ? `#${String(paymentSuccess.reference).slice(-8).toUpperCase()}`
      : 'CONFIRMED';

    return (
      <PageContainer title={isBookingReceipt ? 'Booking Confirmed' : 'Order Confirmed'} showBack={false}>
        <style>{`
          @keyframes scThankYouFadeUp {
            from { opacity: 0; transform: translate3d(0, 14px, 0) scale(0.97); }
            to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
          }
          @keyframes scCheckBadgePop {
            0% { opacity: 0; transform: scale(0.55) translateZ(0); }
            70% { opacity: 1; transform: scale(1.06) translateZ(0); }
            100% { opacity: 1; transform: scale(1) translateZ(0); }
          }
          @keyframes scCheckHalo {
            0% { opacity: 0.55; transform: scale(0.88) translateZ(0); }
            100% { opacity: 0; transform: scale(1.42) translateZ(0); }
          }
          @keyframes scCheckStrokeDraw {
            from { stroke-dashoffset: 48; }
            to { stroke-dashoffset: 0; }
          }
        `}</style>

        <div
          style={{
            maxWidth: '460px',
            margin: '0 auto',
            paddingTop: '0.85rem',
            paddingBottom: 'calc(6.5rem + env(safe-area-inset-bottom, 0px))',
            animation: 'scThankYouFadeUp 0.42s cubic-bezier(0.22, 1, 0.36, 1) forwards',
            willChange: 'transform, opacity',
          }}
        >
          {/* Main Celebration Card */}
          <div
            style={{
              background: isDark ? '#151822' : '#ffffff',
              borderRadius: '28px',
              padding: '2.1rem 1.45rem 1.65rem',
              border: isDark ? '1px solid rgba(16, 185, 129, 0.25)' : '1px solid rgba(16, 185, 129, 0.22)',
              boxShadow: isDark
                ? '0 22px 48px rgba(0, 0, 0, 0.42)'
                : '0 18px 42px rgba(15, 23, 42, 0.08)',
              textAlign: 'center',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            {/* Subtle top radial emerald glow */}
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                top: '-50px',
                left: '50%',
                transform: 'translateX(-50%)',
                width: '260px',
                height: '160px',
                background: 'radial-gradient(circle, rgba(16, 185, 129, 0.16) 0%, rgba(16, 185, 129, 0) 72%)',
                pointerEvents: 'none',
              }}
            />

            {/* Animated Green Check Good Mark */}
            <div
              style={{
                position: 'relative',
                width: '86px',
                height: '86px',
                margin: '0 auto 1.2rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: '50%',
                  border: '2px solid rgba(16, 185, 129, 0.45)',
                  animation: 'scCheckHalo 1.5s cubic-bezier(0.22, 1, 0.36, 1) forwards',
                }}
              />
              <div
                style={{
                  position: 'relative',
                  width: '78px',
                  height: '78px',
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  boxShadow: '0 12px 28px rgba(16, 185, 129, 0.36), inset 0 1px 1px rgba(255, 255, 255, 0.35)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  animation: 'scCheckBadgePop 0.48s cubic-bezier(0.22, 1, 0.36, 1) forwards',
                  willChange: 'transform, opacity',
                }}
              >
                <svg width="38" height="38" viewBox="0 0 38 38" fill="none" aria-label="Payment Successful">
                  <path
                    d="M9.5 19.5L16 26L28.5 13"
                    stroke="#ffffff"
                    strokeWidth="3.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray="48"
                    style={{
                      animation: 'scCheckStrokeDraw 0.46s 0.16s cubic-bezier(0.22, 1, 0.36, 1) both',
                    }}
                  />
                </svg>
              </div>
            </div>

            {/* Verified Payment Pill */}
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.32rem 0.85rem',
                borderRadius: '999px',
                background: isDark ? 'rgba(16, 185, 129, 0.14)' : 'rgba(16, 185, 129, 0.1)',
                border: '1px solid rgba(16, 185, 129, 0.28)',
                color: '#10b981',
                fontFamily: 'Plus Jakarta Sans',
                fontSize: '0.72rem',
                fontWeight: 800,
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
                marginBottom: '0.85rem',
              }}
            >
              <ShieldCheck size={13} />
              <span>{isBookingReceipt ? 'Booking Paid & Escrow Protected' : 'Payment Verified & Complete'}</span>
            </div>

            {/* Thank You Headline */}
            <h1
              style={{
                fontFamily: 'Plus Jakarta Sans',
                fontSize: '1.58rem',
                fontWeight: 900,
                color: isDark ? '#ffffff' : '#0f172a',
                margin: '0 0 0.5rem',
                letterSpacing: '-0.025em',
                lineHeight: 1.2,
              }}
            >
              {isBookingReceipt ? 'Thank You! Booking Paid' : 'Thank You for Your Purchase!'}
            </h1>

            <p
              style={{
                fontSize: '0.86rem',
                color: isDark ? '#94a3b8' : '#64748b',
                margin: '0 auto 1.45rem',
                maxWidth: '340px',
                lineHeight: 1.55,
              }}
            >
              {isBookingReceipt
                ? 'Your payment is secured and your appointment request has been sent to your specialist to accept.'
                : 'Your order has been paid completely and dispatched to our atelier team. You can track live delivery progress anytime.'}
            </p>

            {/* Clean Receipt Breakdown Card */}
            <div
              style={{
                background: isDark ? 'rgba(255, 255, 255, 0.035)' : '#f8fafc',
                border: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid rgba(15, 23, 42, 0.08)',
                borderRadius: '20px',
                padding: '1.1rem',
                textAlign: 'left',
                marginBottom: '1.4rem',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingBottom: '0.7rem',
                  marginBottom: '0.75rem',
                  borderBottom: isDark ? '1px solid rgba(255, 255, 255, 0.07)' : '1px solid rgba(15, 23, 42, 0.07)',
                }}
              >
                <span style={{ fontSize: '0.72rem', fontWeight: 800, color: isDark ? '#94a3b8' : '#64748b', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                  {isBookingReceipt ? 'Booking Receipt' : 'Order Receipt'}
                </span>
                <span
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    color: '#10b981',
                    background: 'rgba(16, 185, 129, 0.12)',
                    padding: '0.2rem 0.6rem',
                    borderRadius: '999px',
                  }}
                >
                  {shortReceiptCode}
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.62rem', fontSize: '0.82rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', alignItems: 'flex-start' }}>
                  <span style={{ color: isDark ? '#94a3b8' : '#64748b', flexShrink: 0 }}>
                    {isBookingReceipt ? 'Service' : 'Items'}
                  </span>
                  <span style={{ color: isDark ? '#f8fafc' : '#0f172a', fontWeight: 700, textAlign: 'right', lineHeight: 1.35 }}>
                    {paymentSuccess.itemsDescription}
                  </span>
                </div>

                {paymentSuccess.specialistName && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', alignItems: 'center' }}>
                    <span style={{ color: isDark ? '#94a3b8' : '#64748b' }}>Specialist</span>
                    <span style={{ color: isDark ? '#f8fafc' : '#0f172a', fontWeight: 700 }}>
                      {paymentSuccess.specialistName}
                    </span>
                  </div>
                )}

                {paymentSuccess.vendorName && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', alignItems: 'center' }}>
                    <span style={{ color: isDark ? '#94a3b8' : '#64748b' }}>
                      {paymentSuccess.orderChannel === 'food' ? 'Kitchen / Food Vendor' : 'Seller / Store'}
                    </span>
                    <span style={{ color: isDark ? '#f8fafc' : '#0f172a', fontWeight: 700 }}>
                      {paymentSuccess.vendorName}
                      {paymentSuccess.isVendorEscrow ? ' (Escrow)' : ''}
                    </span>
                  </div>
                )}

                {paymentSuccess.appointmentSchedule && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', alignItems: 'center' }}>
                    <span style={{ color: isDark ? '#94a3b8' : '#64748b' }}>Schedule</span>
                    <span style={{ color: isDark ? '#f8fafc' : '#0f172a', fontWeight: 700 }}>
                      {paymentSuccess.appointmentSchedule}
                    </span>
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', alignItems: 'center' }}>
                  <span style={{ color: isDark ? '#94a3b8' : '#64748b' }}>Payment Method</span>
                  <span style={{ color: isDark ? '#f8fafc' : '#0f172a', fontWeight: 700 }}>
                    {paymentSuccess.paymentMethod}
                  </span>
                </div>

                {paymentSuccess.deliveryAddress && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', alignItems: 'flex-start' }}>
                    <span style={{ color: isDark ? '#94a3b8' : '#64748b', flexShrink: 0 }}>
                      {isBookingReceipt ? 'Location' : 'Delivery To'}
                    </span>
                    <span style={{ color: isDark ? '#cbd5e1' : '#334155', fontWeight: 600, textAlign: 'right', lineHeight: 1.35 }}>
                      {paymentSuccess.deliveryAddress}
                    </span>
                  </div>
                )}

                {paymentSuccess.reference && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', alignItems: 'center' }}>
                    <span style={{ color: isDark ? '#94a3b8' : '#64748b' }}>Reference</span>
                    <span style={{ color: isDark ? '#cbd5e1' : '#475569', fontWeight: 600, fontFamily: 'monospace', fontSize: '0.76rem' }}>
                      {paymentSuccess.reference}
                    </span>
                  </div>
                )}

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    paddingTop: '0.68rem',
                    marginTop: '0.2rem',
                    borderTop: isDark ? '1px dashed rgba(255, 255, 255, 0.1)' : '1px dashed rgba(15, 23, 42, 0.1)',
                  }}
                >
                  <span style={{ color: isDark ? '#ffffff' : '#0f172a', fontWeight: 800, fontSize: '0.88rem' }}>Total Paid</span>
                  <span style={{ fontFamily: 'Plus Jakarta Sans', fontWeight: 900, fontSize: '1.22rem', color: '#10b981' }}>
                    ₦{Number(paymentSuccess.amount || 0).toLocaleString()}
                  </span>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              <button
                type="button"
                onClick={() => {
                  if (isBookingReceipt) {
                    navigate('/my-bookings', { replace: true });
                  } else {
                    navigate(
                      paymentSuccess.orderId ? `/order-tracking/${paymentSuccess.orderId}` : '/order-tracking',
                      { replace: true }
                    );
                  }
                }}
                style={{
                  width: '100%',
                  padding: '0.95rem 1.2rem',
                  borderRadius: '16px',
                  background: '#F5B942',
                  color: '#0C0E14',
                  border: 'none',
                  fontFamily: 'Plus Jakarta Sans',
                  fontWeight: 800,
                  fontSize: '0.92rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  boxShadow: '0 8px 22px rgba(245, 185, 66, 0.25)',
                }}
              >
                {isBookingReceipt ? <CalendarCheck size={18} /> : <PackageCheck size={18} />}
                <span>{isBookingReceipt ? 'View My Bookings' : 'Track My Order'}</span>
                <ArrowRight size={16} />
              </button>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                <button
                  type="button"
                  onClick={() => navigate(isBookingReceipt ? '/services' : '/store', { replace: true })}
                  style={{
                    padding: '0.8rem 0.75rem',
                    borderRadius: '14px',
                    background: isDark ? 'rgba(255, 255, 255, 0.05)' : '#f1f5f9',
                    border: isDark ? '1px solid rgba(255, 255, 255, 0.09)' : '1px solid rgba(15, 23, 42, 0.08)',
                    color: isDark ? '#ffffff' : '#0f172a',
                    fontFamily: 'Plus Jakarta Sans',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.35rem',
                  }}
                >
                  {isBookingReceipt ? <Sparkles size={15} /> : <ShoppingBag size={15} />}
                  <span>{isBookingReceipt ? 'Services' : 'Shop More'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => navigate('/customer-dashboard', { replace: true })}
                  style={{
                    padding: '0.8rem 0.75rem',
                    borderRadius: '14px',
                    background: isDark ? 'rgba(255, 255, 255, 0.05)' : '#f1f5f9',
                    border: isDark ? '1px solid rgba(255, 255, 255, 0.09)' : '1px solid rgba(15, 23, 42, 0.08)',
                    color: isDark ? '#ffffff' : '#0f172a',
                    fontFamily: 'Plus Jakarta Sans',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.35rem',
                  }}
                >
                  <span>Dashboard</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </PageContainer>
    );
  }

  if (!amount || amount <= 0) {
    return (
      <PageContainer title="Secure Checkout" showBack={true}>
        <div style={{ maxWidth: '440px', margin: '1.5rem auto', background: isDark ? '#151822' : '#ffffff', borderRadius: '24px', padding: '2rem 1.4rem', textAlign: 'center', border: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(15,23,42,0.08)' }}>
          <ShieldCheck size={38} color="#F5B942" style={{ marginBottom: '0.75rem' }} />
          <h2 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.25rem', fontWeight: 900, color: isDark ? '#ffffff' : '#0f172a', margin: '0 0 0.45rem' }}>
            No Active Checkout Session
          </h2>
          <p style={{ fontSize: '0.84rem', color: isDark ? '#94a3b8' : '#64748b', lineHeight: 1.5, marginBottom: '1.25rem' }}>
            Your checkout session expired or no items were selected. Pick a service, food dish, or store item to continue.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
            <button type="button" onClick={() => navigate('/store', { replace: true })} className="app-btn app-btn-accent" style={{ minHeight: '44px', borderRadius: '12px', fontSize: '0.84rem' }}>
              Beauty Store
            </button>
            <button type="button" onClick={() => navigate('/food-menu', { replace: true })} className="app-btn app-btn-outline" style={{ minHeight: '44px', borderRadius: '12px', fontSize: '0.84rem' }}>
              Food Menu
            </button>
          </div>
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer title="Secure Checkout Payment" showBack={true}>
      <div style={{ maxWidth: '460px', margin: '0 auto', paddingBottom: 'calc(6.5rem + env(safe-area-inset-bottom, 0px))' }}>
        
        {/* Order Summary Box */}
        <div
          className="keep-white"
          style={{
            background: 'linear-gradient(135deg, #151822 0%, #0C0E14 100%)',
            borderRadius: '24px',
            padding: '1.35rem',
            marginBottom: '1.25rem',
            border: '1px solid rgba(245,185,66,0.25)',
            color: '#ffffff',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.85rem' }}>
            <div>
              <span style={{ fontSize: '0.65rem', fontFamily: 'Plus Jakarta Sans', fontWeight: 800, color: '#F5B942', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                SUMMARY RECEIPT
              </span>
              <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.1rem', fontWeight: 800, margin: '0.25rem 0 0', color: '#FFFFFF' }}>
                {displayTitle}
              </h3>
              <p style={{ color: '#9AA2B3', fontSize: '0.78rem', margin: '0.2rem 0 0' }}>
                {checkoutData.description || 'Verified Atelier Service / Order'}
              </p>
            </div>

            <div style={{ textAlign: 'right' }}>
              <span style={{ fontSize: '0.65rem', color: '#9AA2B3', display: 'block', fontWeight: 700 }}>PAYABLE</span>
              <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.6rem', fontWeight: 900, color: '#F5B942' }}>
                ₦{amount.toLocaleString()}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', background: 'rgba(16,185,129,0.08)', borderRadius: '10px', padding: '0.45rem 0.85rem', fontSize: '0.72rem', color: '#10b981', border: '1px solid rgba(16,185,129,0.2)' }}>
            <Lock size={12} /> 256-bit Bank Grade Encrypted Payment
          </div>
        </div>

        {/* Payment Methods Selector Tabs */}
        <div style={{ display: 'flex', background: 'var(--color-surface, #151822)', borderRadius: '16px', padding: '4px', gap: '4px', marginBottom: '1.25rem', border: '1px solid var(--color-border, rgba(255,255,255,0.06))' }}>
          {[
            ...(!isTopup ? [{ id: 'wallet', label: '₦ Wallet', icon: Wallet }] : []),
            { id: 'card', label: 'Card / Paystack', icon: CreditCard },
            { id: 'transfer', label: 'Bank Transfer', icon: Landmark },
          ].map((m) => (
            <button
              key={m.id}
              onClick={() => setActiveMethod(m.id)}
              style={{
                flex: 1, padding: '0.65rem 0.2rem', borderRadius: '12px', border: 'none',
                fontFamily: 'Plus Jakarta Sans', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer',
                transition: 'all 0.2s ease',
                background: activeMethod === m.id ? '#F5B942' : 'transparent',
                color: activeMethod === m.id ? '#0C0E14' : '#9AA2B3',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem'
              }}
            >
              <m.icon size={14} />
              <span>{m.label}</span>
            </button>
          ))}
        </div>

        {/* ── METHOD 1: ATELIER DIGITAL WALLET ── */}
        {activeMethod === 'wallet' && (
          <div style={{ background: 'var(--color-surface, #151822)', borderRadius: '24px', padding: '1.35rem', border: '1px solid var(--color-border, rgba(255,255,255,0.06))' }}>
            <div style={{ background: 'var(--color-card-surface, rgba(255,255,255,0.04))', border: '1px solid rgba(245,185,66,0.28)', borderRadius: '18px', padding: '1.15rem', marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.8rem', fontWeight: 700, color: '#9AA2B3', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Wallet size={15} color="#F5B942" /> Atelier Wallet Balance
                </span>
                <button
                  type="button"
                  onClick={() => setShowTopupModal(true)}
                  style={{
                    background: 'rgba(245,185,66,0.12)', border: '1px solid rgba(245,185,66,0.3)',
                    color: '#F5B942', padding: '0.3rem 0.75rem', borderRadius: '50px',
                    fontSize: '0.72rem', fontFamily: 'Plus Jakarta Sans', fontWeight: 700, cursor: 'pointer',
                    display: 'flex', alignItems: 'center', gap: '0.25rem'
                  }}
                >
                  <Plus size={12} /> Top Up
                </button>
              </div>

              <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.9rem', fontWeight: 900, color: '#F5B942' }}>
                ₦{walletBalance.toLocaleString()}
              </div>

              {walletBalance < amount ? (
                <div style={{ marginTop: '0.5rem', color: '#ef4444', fontSize: '0.75rem', fontWeight: 700 }}>
                  ⚠️ Insufficient balance. Tap Top Up to add funds!
                </div>
              ) : (
                <div style={{ marginTop: '0.5rem', color: '#10b981', fontSize: '0.75rem', fontWeight: 700 }}>
                  ✓ Sufficient balance — instant 1-tap checkout ready.
                </div>
              )}
            </div>

            <button
              onClick={handleWalletPay}
              disabled={submitting}
              style={{ width: '100%', padding: '1rem', borderRadius: '16px', background: '#F5B942', color: '#0C0E14', fontFamily: 'Plus Jakarta Sans', fontWeight: 800, fontSize: '0.95rem', border: 'none', cursor: 'pointer' }}
            >
              {submitting ? 'Verifying...' : `Pay ₦${amount.toLocaleString()} from Wallet`}
            </button>
          </div>
        )}

        {/* ── METHOD 2: DEBIT / CREDIT CARD (PAYSTACK) ── */}
        {activeMethod === 'card' && (
          <div style={{ background: 'var(--color-surface, #151822)', borderRadius: '24px', padding: '1.5rem', border: '1px solid var(--color-border, rgba(255,255,255,0.06))', textAlign: 'center' }}>
            <div style={{
              width: '56px', height: '56px', borderRadius: '50%',
              background: 'rgba(9,165,219,0.12)',
              border: '1px solid rgba(9,165,219,0.3)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 1rem', color: '#09a5db'
            }}>
              <CreditCard size={28} />
            </div>

            <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.2rem', fontWeight: 800, color: 'var(--color-text-primary, #FFFFFF)', margin: '0 0 0.4rem' }}>
              Pay via Paystack
            </h3>
            <p style={{ color: '#9AA2B3', fontSize: '0.82rem', maxWidth: '320px', margin: '0 auto 1.25rem', lineHeight: 1.5 }}>
              Mastercard, Visa, Verve, Apple Pay, Bank Transfer & USSD — encrypted & secure.
            </p>

            <div style={{
              background: 'var(--color-surface-hover, rgba(255,255,255,0.04))', border: '1px solid var(--color-border, rgba(255,255,255,0.06))',
              borderRadius: '14px', padding: '0.85rem 1rem', marginBottom: '1.25rem',
              display: 'flex', justifyContent: 'space-between', alignItems: 'center'
            }}>
              <span style={{ fontSize: '0.82rem', color: '#9AA2B3', fontWeight: 600 }}>Amount Due</span>
              <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.25rem', fontWeight: 900, color: 'var(--color-text-primary, #FFFFFF)' }}>
                ₦{amount.toLocaleString()}
              </span>
            </div>

            <button
              type="button" className="keep-white" onClick={handlePaystackCheckout} disabled={submitting}
              style={{
                width: '100%', padding: '1rem', borderRadius: '16px', fontSize: '0.95rem', fontWeight: 800,
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                background: 'linear-gradient(135deg, #09a5db 0%, #00c3aa 100%)',
                color: '#fff', border: 'none', cursor: submitting ? 'not-allowed' : 'pointer',
              }}
            >
              <ShieldCheck size={20} />
              <span>{submitting ? 'Connecting to Paystack...' : `Pay ₦${amount.toLocaleString()} with Paystack`}</span>
            </button>

            {/* Fallback Reference Input for Bookings & Orders */}
            {(isBooking || isOrder) && (
              <div style={{
                marginTop: '1.25rem',
                background: 'var(--color-card-surface, rgba(255,255,255,0.03))',
                border: '1px solid var(--color-border, rgba(255,255,255,0.08))',
                borderRadius: '16px', padding: '1rem', textAlign: 'left'
              }}>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--color-text-primary, #ffffff)', marginBottom: '0.35rem' }}>
                  Already Paid? Enter Paystack Reference:
                </label>
                <p style={{ fontSize: '0.72rem', color: '#94a3b8', margin: '0 0 0.65rem', lineHeight: 1.4 }}>
                  If you completed payment via bank transfer or redirect, paste your reference to confirm:
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', width: '100%' }}>
                  <input
                    type="text"
                    placeholder="e.g. BKG-xxxx or Paystack ref"
                    value={bookingRefInput}
                    onChange={(e) => setBookingRefInput(e.target.value)}
                    style={{
                      width: '100%', minHeight: '44px', boxSizing: 'border-box', minWidth: 0,
                      background: 'var(--color-surface, #10131b)',
                      border: '1px solid var(--color-border, rgba(255,255,255,0.15))',
                      borderRadius: '12px', padding: '0.6rem 0.75rem',
                      color: 'var(--color-text-primary, #ffffff)',
                      fontSize: '0.85rem', fontFamily: 'Plus Jakarta Sans', outline: 'none'
                    }}
                  />
                  <button
                    type="button"
                    className="keep-white"
                    onClick={() => handleVerifyBookingReference()}
                    disabled={submitting || !bookingRefInput.trim()}
                    style={{
                      width: '100%', minHeight: '44px', padding: '0 1rem', borderRadius: '12px',
                      background: (submitting || !bookingRefInput.trim()) ? 'rgba(9,165,219,0.3)' : '#09a5db',
                      color: '#ffffff', fontWeight: 800, fontSize: '0.84rem',
                      border: 'none', cursor: (submitting || !bookingRefInput.trim()) ? 'not-allowed' : 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem',
                      boxSizing: 'border-box'
                    }}
                  >
                    {submitting ? 'Verifying...' : 'Confirm Reference'}
                  </button>
                </div>
              </div>
            )}

            <div style={{ marginTop: '0.85rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', color: '#64748b', fontSize: '0.72rem' }}>
              <Lock size={12} />
              <span>256-Bit SSL Encrypted & PCI-DSS Certified</span>
            </div>
          </div>
        )}

        {/* ── METHOD 3: BANK TRANSFER / USSD ── */}
        {activeMethod === 'transfer' && (
          <div style={{ background: 'var(--color-surface, #151822)', borderRadius: '24px', padding: '1.5rem', border: '1px solid var(--color-border, rgba(255,255,255,0.06))', textAlign: 'center' }}>
            <div style={{
              width: '56px', height: '56px', borderRadius: '50%',
              background: 'rgba(245,185,66,0.1)',
              border: '1px solid rgba(245,185,66,0.25)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem',
            }}>
              <Landmark size={28} color="#F5B942" />
            </div>

            <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.2rem', fontWeight: 800, color: 'var(--color-text-primary, #FFFFFF)', margin: '0 0 0.5rem' }}>
              Bank Transfer & USSD
            </h3>
            <p style={{ color: '#9AA2B3', fontSize: '0.82rem', maxWidth: '300px', margin: '0 auto 1.25rem', lineHeight: 1.5 }}>
              Pay via instant bank transfer, USSD, or mobile banking — powered by Paystack.
            </p>

            <div style={{ background: 'var(--color-surface-hover, rgba(255,255,255,0.04))', border: '1px solid var(--color-border, rgba(255,255,255,0.06))', borderRadius: '14px', padding: '0.85rem 1rem', marginBottom: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.82rem', color: '#9AA2B3', fontWeight: 600 }}>Amount Due</span>
              <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.25rem', fontWeight: 900, color: 'var(--color-text-primary, #FFFFFF)' }}>
                ₦{amount.toLocaleString()}
              </span>
            </div>

            <button
              type="button" className="keep-white" onClick={handlePaystackCheckout} disabled={submitting}
              style={{
                width: '100%', padding: '1rem', borderRadius: '16px', fontSize: '0.95rem', fontWeight: 800,
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                background: 'linear-gradient(135deg, #F5B942 0%, #d4941a 100%)',
                color: '#0C0E14', border: 'none', cursor: submitting ? 'not-allowed' : 'pointer',
              }}
            >
              <Landmark size={20} />
              <span>{submitting ? 'Opening Paystack...' : `Pay ₦${amount.toLocaleString()} via Paystack`}</span>
            </button>

            {/* Fallback Reference Input for Bookings & Orders */}
            {(isBooking || isOrder) && (
              <div style={{
                marginTop: '1.25rem',
                background: 'var(--color-card-surface, rgba(255,255,255,0.03))',
                border: '1px solid var(--color-border, rgba(255,255,255,0.08))',
                borderRadius: '16px', padding: '1rem', textAlign: 'left'
              }}>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--color-text-primary, #ffffff)', marginBottom: '0.35rem' }}>
                  Already Paid? Enter Paystack Reference:
                </label>
                <p style={{ fontSize: '0.72rem', color: '#94a3b8', margin: '0 0 0.65rem', lineHeight: 1.4 }}>
                  If you paid via bank transfer or USSD, enter your transaction reference:
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', width: '100%' }}>
                  <input
                    type="text"
                    placeholder="e.g. BKG-xxxx or Paystack ref"
                    value={bookingRefInput}
                    onChange={(e) => setBookingRefInput(e.target.value)}
                    style={{
                      width: '100%', minHeight: '44px', boxSizing: 'border-box', minWidth: 0,
                      background: 'var(--color-surface, #10131b)',
                      border: '1px solid var(--color-border, rgba(255,255,255,0.15))',
                      borderRadius: '12px', padding: '0.6rem 0.75rem',
                      color: 'var(--color-text-primary, #ffffff)',
                      fontSize: '0.85rem', fontFamily: 'Plus Jakarta Sans', outline: 'none'
                    }}
                  />
                  <button
                    type="button"
                    className="keep-white"
                    onClick={() => handleVerifyBookingReference()}
                    disabled={submitting || !bookingRefInput.trim()}
                    style={{
                      width: '100%', minHeight: '44px', padding: '0 1rem', borderRadius: '12px',
                      background: (submitting || !bookingRefInput.trim()) ? 'rgba(245,185,66,0.3)' : '#F5B942',
                      color: '#0C0E14', fontWeight: 800, fontSize: '0.84rem',
                      border: 'none', cursor: (submitting || !bookingRefInput.trim()) ? 'not-allowed' : 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem',
                      boxSizing: 'border-box'
                    }}
                  >
                    {submitting ? 'Verifying...' : 'Confirm Reference'}
                  </button>
                </div>
              </div>
            )}

            <div style={{ marginTop: '0.85rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', color: '#64748b', fontSize: '0.72rem' }}>
              <Lock size={12} />
              <span>GTBank, UBA, Zenith, Access & all major banks supported</span>
            </div>
          </div>
        )}
      </div>

      {/* Top-Up Wallet Modal Form */}
      {showTopupModal && (
        <div
          onClick={() => setShowTopupModal(false)}
          style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ background: 'var(--color-surface, #151822)', border: '1px solid var(--color-border, rgba(255,255,255,0.08))', borderRadius: '24px', padding: '1.5rem', width: '100%', maxWidth: '400px' }}
          >
            <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.15rem', fontWeight: 800, color: 'var(--color-text-primary, #FFFFFF)', margin: '0 0 0.3rem' }}>
              💳 Top Up Atelier Wallet
            </h3>
            <p style={{ color: '#9AA2B3', fontSize: '0.8rem', margin: '0 0 1.1rem' }}>
              Credit your digital wallet for instant 1-tap checkout.
            </p>

            <form onSubmit={handleTopUpSubmit}>
              {/* Quick Chip Selection */}
              <div style={{ display: 'flex', gap: '0.4rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
                {[5000, 10000, 20000, 50000].map((chip) => (
                  <button
                    type="button" key={chip}
                    onClick={() => setTopupAmount(String(chip))}
                    style={{
                      flex: 1, minWidth: '70px', padding: '0.5rem 0.3rem', borderRadius: '10px',
                      border: topupAmount === String(chip) ? '1.5px solid #F5B942' : '1px solid var(--color-border, rgba(255,255,255,0.1))',
                      background: topupAmount === String(chip) ? '#F5B942' : 'var(--color-card-surface, rgba(255,255,255,0.04))',
                      color: topupAmount === String(chip) ? '#0C0E14' : 'var(--color-text-primary, #FFFFFF)',
                      fontFamily: 'Plus Jakarta Sans', fontWeight: 800, fontSize: '0.78rem', cursor: 'pointer'
                    }}
                  >
                    +₦{chip.toLocaleString()}
                  </button>
                ))}
              </div>

              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#9AA2B3', marginBottom: '0.4rem', fontFamily: 'Plus Jakarta Sans' }}>Top Up Amount (₦)</label>
                <input
                  type="number"
                  inputMode="numeric"
                  placeholder="e.g. 20000"
                  value={topupAmount}
                  onChange={(e) => setTopupAmount(e.target.value)}
                  required
                  style={{
                    width: '100%', padding: '0.75rem 1rem', borderRadius: '12px',
                    background: 'var(--color-bg, #0C0E14)', border: '1px solid var(--color-border, rgba(255,255,255,0.1))',
                    color: 'var(--color-text-primary, #FFFFFF)', fontFamily: 'Plus Jakarta Sans', fontSize: '1rem', outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div style={{ display: 'flex', gap: '0.65rem' }}>
                <button
                  type="button" onClick={() => setShowTopupModal(false)}
                  style={{ flex: 1, padding: '0.85rem', borderRadius: '14px', background: 'transparent', border: '1px solid var(--color-border, rgba(255,255,255,0.12))', color: 'var(--color-text-primary, #FFFFFF)', fontFamily: 'Plus Jakarta Sans', fontWeight: 700, cursor: 'pointer', fontSize: '0.9rem' }}
                >
                  Cancel
                </button>
                <button
                  type="submit" disabled={submitting}
                  style={{ flex: 1, padding: '0.85rem', borderRadius: '14px', background: '#F5B942', color: '#0C0E14', fontFamily: 'Plus Jakarta Sans', fontWeight: 800, border: 'none', cursor: 'pointer', fontSize: '0.9rem' }}
                >
                  {submitting ? 'Crediting...' : 'Confirm Top-Up'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <StyleCornerLoadingOverlay
        visible={verifyingPayment}
        label="StyleCorner"
        sublabel="Verifying & confirming payment..."
        durationMs={1650}
      />
    </PageContainer>
  );
};
