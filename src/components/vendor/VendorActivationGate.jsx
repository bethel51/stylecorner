import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  CreditCard,
  Check,
  RefreshCw,
  Store,
  UtensilsCrossed,
  Sparkles,
  LogOut,
  MapPin,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { PageContainer } from '../common/PageContainer';

export const VENDOR_ACTIVATION_FEE = 4000;

export const isVendorAccountActivated = (user) => {
  if (!user) return false;
  return (
    (user.role === 'vendor' || user.role === 'food_vendor') &&
    user.isVerified === true &&
    user.isActivated === true &&
    (Number(user.activationAmount || 0) >= VENDOR_ACTIVATION_FEE || user.manualAccessGranted === true)
  );
};

export const VendorActivationGate = ({ onActivated }) => {
  const { user, updateUser, showToast, logout } = useAuth();
  const { isDark } = useTheme();

  const [activating, setActivating] = useState(false);
  const [activationRefInput, setActivationRefInput] = useState('');

  const isFoodVendor = user?.role === 'food_vendor';
  const IconComp = isFoodVendor ? UtensilsCrossed : Store;

  const handleVerifyReference = async (refParam) => {
    const cleanRef = (refParam || activationRefInput || '').trim();
    if (!cleanRef) {
      showToast('Please enter your Paystack transaction reference.', 'error');
      return;
    }
    setActivating(true);
    try {
      const res = await api.activateVendorAccount({
        reference: cleanRef,
        amount: VENDOR_ACTIVATION_FEE,
      });
      if (updateUser && res?.user) updateUser(res.user);
      showToast(
        `🎉 Vendor account activated! Your ${isFoodVendor ? 'Food & Snacks Menu' : 'Store Products'} can now go live.`,
        'success'
      );
      try {
        window.history.replaceState({}, document.title, window.location.pathname);
      } catch (_) {}
      onActivated?.(res?.user);
    } catch (err) {
      showToast(err.message || 'Activation verification failed.', 'error');
    } finally {
      setActivating(false);
    }
  };

  const handleActivateNow = async () => {
    setActivating(true);
    try {
      const config = await api.getPaystackConfig();
      const pKey = config.publicKey;
      if (!window.PaystackPop || !pKey) {
        showToast('Paystack gateway is unavailable right now. Please refresh and try again.', 'error');
        setActivating(false);
        return;
      }
      const handler = window.PaystackPop.setup({
        key: pKey,
        email: user?.email || 'vendor@stylecorner.com',
        amount: VENDOR_ACTIVATION_FEE * 100,
        currency: 'NGN',
        ref: `VND-ACT-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        callback: (response) => {
          handleVerifyReference(response.reference);
        },
        onClose: () => {
          showToast('Payment window closed.', 'accent');
          setActivating(false);
        },
      });
      handler.openIframe();
    } catch (err) {
      showToast(err.message || 'Failed to launch Paystack.', 'error');
      setActivating(false);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const qRef = params.get('reference') || params.get('trxref');
    if (qRef) {
      handleVerifyReference(qRef);
    }

    const syncLiveActivation = async () => {
      try {
        const fresh = await api.getMe();
        if (fresh && isVendorAccountActivated(fresh)) {
          updateUser?.(fresh);
          onActivated?.(fresh);
        }
      } catch (_) {}
    };
    syncLiveActivation();
    window.addEventListener('focus', syncLiveActivation);
    return () => window.removeEventListener('focus', syncLiveActivation);
  }, []);

  const cardBg = isDark ? '#151824' : '#ffffff';
  const border = isDark ? 'rgba(245, 185, 66, 0.28)' : 'rgba(217, 154, 30, 0.28)';
  const textPrimary = isDark ? '#ffffff' : '#0F172A';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';

  return (
    <PageContainer title={isFoodVendor ? 'Activate Food Kitchen' : 'Activate Store Vendor'}>
      <div style={{ maxWidth: '520px', margin: '0.75rem auto 3rem' }}>
        <div
          style={{
            background: cardBg,
            borderRadius: '26px',
            border: `1.5px solid ${border}`,
            padding: '1.5rem 1.35rem',
            boxShadow: isDark ? '0 20px 50px rgba(0,0,0,0.6)' : '0 16px 40px rgba(15,23,42,0.08)',
          }}
        >
          <div style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
            <div
              style={{
                width: '60px',
                height: '60px',
                borderRadius: '18px',
                background: 'linear-gradient(135deg, #f5b942 0%, #d49617 100%)',
                color: '#0c0e14',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 0.85rem',
                boxShadow: '0 8px 24px rgba(245, 185, 66, 0.3)',
              }}
            >
              <IconComp size={28} />
            </div>

            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                background: 'rgba(245, 185, 66, 0.14)',
                border: '1px solid rgba(245, 185, 66, 0.35)',
                color: isDark ? '#f5b942' : '#b45309',
                borderRadius: '999px',
                padding: '0.22rem 0.7rem',
                fontSize: '0.68rem',
                fontWeight: 800,
                fontFamily: 'Plus Jakarta Sans',
                textTransform: 'uppercase',
                marginBottom: '0.55rem',
              }}
            >
              <Sparkles size={11} />
              <span>{isFoodVendor ? 'Food Vendor Space' : 'Store Vendor Space'}</span>
            </div>

            <h1 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.45rem', fontWeight: 900, color: textPrimary, margin: '0 0 0.35rem' }}>
              Activate {user?.businessName || (isFoodVendor ? 'Your Kitchen' : 'Your Store')}
            </h1>
            <p style={{ color: textSecondary, fontSize: '0.82rem', margin: 0, lineHeight: 1.5 }}>
              Complete the one-time <strong>₦4,000 Vendor Activation Fee</strong> so your{' '}
              {isFoodVendor
                ? 'dishes & snacks appear live on the Food Menu page and you can fulfill paid customer orders.'
                : 'products & snacks appear live on the Store page tagged with your vendor badge and you can fulfill paid orders.'}
            </p>
          </div>

          {/* Vendor Location Summary */}
          <div
            style={{
              background: isDark ? '#0e111a' : '#f8fafc',
              borderRadius: '14px',
              padding: '0.75rem 0.9rem',
              border: `1px solid ${isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)'}`,
              marginBottom: '1rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.55rem',
            }}
          >
            <MapPin size={15} color="#f5b942" style={{ flexShrink: 0 }} />
            <div style={{ fontSize: '0.76rem', color: textSecondary, lineHeight: 1.4 }}>
              <strong style={{ color: textPrimary }}>Dispatch Base:</strong>{' '}
              {[user?.businessAddress || user?.address, user?.state].filter(Boolean).join(', ') || 'Location set on profile'}
            </div>
          </div>

          {/* Fee Card */}
          <div
            style={{
              background: isDark ? 'rgba(245, 185, 66, 0.08)' : '#fffbeb',
              border: '1px solid rgba(245, 185, 66, 0.35)',
              borderRadius: '18px',
              padding: '1rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '1.15rem',
            }}
          >
            <div>
              <span style={{ fontSize: '0.68rem', fontWeight: 800, color: textSecondary, textTransform: 'uppercase', display: 'block' }}>
                One-Time Activation
              </span>
              <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.85rem', fontWeight: 900, color: isDark ? '#f5b942' : '#b45309' }}>
                ₦4,000
              </span>
              <span style={{ display: 'block', fontSize: '0.7rem', color: textSecondary }}>
                Zero monthly fees • Escrow payouts enabled
              </span>
            </div>
            <div
              style={{
                background: 'rgba(16,185,129,0.14)',
                border: '1px solid rgba(16,185,129,0.3)',
                borderRadius: '12px',
                padding: '0.45rem 0.7rem',
                color: '#10b981',
                fontSize: '0.72rem',
                fontWeight: 800,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
              }}
            >
              <ShieldCheck size={14} /> Verified
            </div>
          </div>

          <button
            type="button"
            onClick={handleActivateNow}
            disabled={activating}
            style={{
              width: '100%',
              minHeight: '50px',
              borderRadius: '14px',
              border: 'none',
              background: 'linear-gradient(135deg, #f5b942 0%, #d49617 100%)',
              color: '#0c0e14',
              fontFamily: 'Plus Jakarta Sans',
              fontSize: '0.95rem',
              fontWeight: 900,
              cursor: activating ? 'wait' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.45rem',
              boxShadow: '0 8px 22px rgba(245, 185, 66, 0.3)',
              marginBottom: '1rem',
            }}
          >
            {activating ? <RefreshCw size={17} className="animate-spin" /> : <CreditCard size={17} />}
            <span>{activating ? 'Verifying Activation...' : 'Pay ₦4,000 & Activate Now'}</span>
          </button>

          {/* Fallback Reference Verification */}
          <div style={{ borderTop: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'}`, paddingTop: '0.9rem' }}>
            <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: textSecondary, marginBottom: '0.4rem' }}>
              Already paid via Paystack? Verify Reference
            </label>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                type="text"
                value={activationRefInput}
                onChange={(e) => setActivationRefInput(e.target.value)}
                placeholder="e.g. VND-ACT-..."
                style={{
                  flex: 1,
                  minWidth: 0,
                  padding: '0.65rem 0.8rem',
                  borderRadius: '12px',
                  background: isDark ? '#0e111a' : '#f8fafc',
                  border: `1px solid ${isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.12)'}`,
                  color: textPrimary,
                  fontSize: '15px',
                  outline: 'none',
                }}
              />
              <button
                type="button"
                onClick={() => handleVerifyReference()}
                disabled={activating || !activationRefInput.trim()}
                style={{
                  padding: '0 0.9rem',
                  borderRadius: '12px',
                  border: 'none',
                  background: '#10b981',
                  color: '#ffffff',
                  fontWeight: 800,
                  fontSize: '0.78rem',
                  cursor: activating || !activationRefInput.trim() ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                }}
              >
                <Check size={14} /> Verify
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            style={{
              width: '100%',
              marginTop: '1rem',
              padding: '0.65rem',
              borderRadius: '12px',
              background: 'transparent',
              border: `1px solid ${isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'}`,
              color: textSecondary,
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem',
            }}
          >
            <LogOut size={14} /> Sign Out
          </button>
        </div>
      </div>
    </PageContainer>
  );
};
