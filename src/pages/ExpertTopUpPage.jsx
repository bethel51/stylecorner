import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageContainer } from '../components/common/PageContainer';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  ArrowLeft,
  Wallet,
  ShieldCheck,
  CreditCard,
  Building,
  Sparkles,
  ArrowUpRight,
  History,
  CheckCircle2,
  Lock,
  Zap,
} from 'lucide-react';

const PRESET_AMOUNTS = [2000, 5000, 10000, 20000, 50000, 100000];

export const ExpertTopUpPage = () => {
  const navigate = useNavigate();
  const { user, showToast } = useAuth();
  const { isDark } = useTheme();

  const [walletBalance, setWalletBalance] = useState(0);
  const [loadingBalance, setLoadingBalance] = useState(true);
  const [topupAmount, setTopupAmount] = useState('5000');
  const [topupSubmitting, setTopupSubmitting] = useState(false);

  useEffect(() => {
    fetchWallet();
  }, []);

  const fetchWallet = async () => {
    setLoadingBalance(true);
    try {
      const data = await api.getWalletBalance();
      if (data && data.walletBalance !== undefined) {
        setWalletBalance(Number(data.walletBalance) || 0);
      }
    } catch (e) {
      console.warn('Could not fetch wallet balance', e);
    } finally {
      setLoadingBalance(false);
    }
  };

  const handleTopupSubmit = async (e) => {
    if (e) e.preventDefault();
    const amt = Number(topupAmount);
    if (!amt || amt < 500) {
      showToast('Minimum top-up amount is ₦500.', 'error');
      return;
    }

    setTopupSubmitting(true);
    try {
      // 1. Try Paystack direct popup if available
      let config = null;
      try {
        config = await api.getPaystackConfig();
      } catch (err) {
        console.warn('Could not fetch paystack config directly', err);
      }

      const pKey = config?.publicKey;
      if (window.PaystackPop && pKey) {
        const handler = window.PaystackPop.setup({
          key: pKey,
          email: user?.email || 'specialist@stylecorner.world',
          amount: Math.round(amt * 100),
          currency: 'NGN',
          ref: 'TOPUP-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
          callback: function (response) {
            (async () => {
              try {
                const res = await api.verifyPaystackPayment({
                  reference: response.reference,
                  isTopup: true,
                  amount: amt,
                });
                if (res && res.walletBalance !== undefined) {
                  setWalletBalance(res.walletBalance);
                } else {
                  setWalletBalance((prev) => prev + amt);
                }
                showToast(`Wallet credited with ₦${amt.toLocaleString()}!`, 'success');
                setTimeout(() => {
                  navigate('/expert-dashboard');
                }, 1200);
              } catch (err) {
                showToast(err.message || 'Payment verification failed', 'error');
              } finally {
                setTopupSubmitting(false);
              }
            })();
          },
          onClose: function () {
            showToast('Top-up transaction cancelled.', 'accent');
            setTopupSubmitting(false);
          },
        });
        handler.openIframe();
      } else {
        // Fallback: Seamlessly redirect to the standard Payment page configured for wallet top-up
        navigate('/payment', {
          state: {
            title: 'Specialist Wallet Funding',
            amount: amt,
            description: 'Direct Deposit to Atelier Specialist Wallet',
            isTopup: true,
            returnUrl: '/expert-dashboard',
          },
        });
      }
    } catch (err) {
      showToast(err.message || 'Failed to initiate top-up', 'error');
      setTopupSubmitting(false);
    }
  };

  const selectedNum = Number(topupAmount);

  return (
    <PageContainer showBack={false}>
      <div style={{ maxWidth: '640px', margin: '0 auto', paddingBottom: '4rem' }}>
        
        {/* Navigation Bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem', gap: '0.75rem' }}>
          <button
            onClick={() => navigate('/expert-dashboard')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              background: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0,0,0,0.04)',
              border: isDark ? '1px solid rgba(255, 255, 255, 0.1)' : '1px solid rgba(0,0,0,0.08)',
              borderRadius: '12px',
              padding: '0.55rem 0.95rem',
              color: isDark ? '#e2e8f0' : '#0F172A',
              fontFamily: 'Plus Jakarta Sans',
              fontSize: '0.84rem',
              fontWeight: 700,
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            <ArrowLeft size={16} /> Back to Dashboard
          </button>

          <button
            onClick={() => navigate('/expert/transactions')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              background: 'rgba(245, 185, 66, 0.1)',
              border: '1px solid rgba(245, 185, 66, 0.25)',
              borderRadius: '12px',
              padding: '0.55rem 0.95rem',
              color: isDark ? '#f5b942' : '#b47806',
              fontFamily: 'Plus Jakarta Sans',
              fontSize: '0.82rem',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            <History size={14} /> Transactions
          </button>
        </div>

        {/* Page Title */}
        <div style={{ marginBottom: '1.5rem' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', color: isDark ? '#f5b942' : '#b47806', fontSize: '0.76rem', fontWeight: 800, fontFamily: 'Plus Jakarta Sans', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.35rem' }}>
            <Sparkles size={13} /> Atelier Specialist Funds
          </div>
          <h1 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.9rem', fontWeight: 900, color: isDark ? '#ffffff' : '#0F172A', margin: 0, lineHeight: 1.2 }}>
            Top Up Wallet
          </h1>
          <p style={{ color: isDark ? '#94a3b8' : '#64748b', fontSize: '0.86rem', marginTop: '0.35rem', marginBottom: 0 }}>
            Instantly fund your specialist wallet balance via Paystack, bank transfer, card, or USSD.
          </p>
        </div>

        {/* Current Wallet Balance Card */}
        <div
          style={{
            background: isDark
              ? 'linear-gradient(135deg, rgba(245, 185, 66, 0.12) 0%, #151824 50%, #0f121a 100%)'
              : 'linear-gradient(135deg, rgba(245, 185, 66, 0.1) 0%, #ffffff 50%, #fdfbf7 100%)',
            border: '1.5px solid rgba(245, 185, 66, 0.35)',
            borderRadius: '24px',
            padding: '1.5rem',
            marginBottom: '1.5rem',
            boxShadow: isDark ? '0 12px 32px -8px rgba(0, 0, 0, 0.6)' : '0 6px 24px rgba(245, 185, 66, 0.12)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '1rem',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: isDark ? '#f5b942' : '#b47806', fontSize: '0.74rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              <Wallet size={14} /> Current Specialist Balance
            </div>
            <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '2.2rem', fontWeight: 900, color: isDark ? '#ffffff' : '#0F172A', marginTop: '0.25rem' }}>
              {loadingBalance ? '...' : `₦${Number(walletBalance).toLocaleString()}`}
            </div>
            <div style={{ fontSize: '0.74rem', color: isDark ? '#94a3b8' : '#64748b', marginTop: '0.2rem' }}>
              Available for withdrawals, client passes, and atelier services
            </div>
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              background: 'rgba(16, 185, 129, 0.12)',
              color: '#10b981',
              border: '1px solid rgba(16, 185, 129, 0.3)',
              padding: '0.4rem 0.85rem',
              borderRadius: '50px',
              fontSize: '0.75rem',
              fontWeight: 800,
              fontFamily: 'Plus Jakarta Sans',
            }}
          >
            <Zap size={13} /> Instant Credit
          </div>
        </div>

        {/* Top Up Form Card */}
        <form
          onSubmit={handleTopupSubmit}
          style={{
            background: isDark ? '#151824' : '#ffffff',
            borderRadius: '24px',
            border: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid rgba(0, 0, 0, 0.08)',
            padding: '1.5rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.25rem',
            boxShadow: isDark ? 'none' : '0 4px 20px rgba(0, 0, 0, 0.04)',
          }}
        >
          <div>
            <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.05rem', fontWeight: 800, color: isDark ? '#ffffff' : '#0F172A', margin: '0 0 0.35rem' }}>
              Select Amount to Deposit
            </h3>
            <p style={{ fontSize: '0.78rem', color: isDark ? '#94a3b8' : '#64748b', margin: 0 }}>
              Choose a quick preset or type any custom deposit amount.
            </p>
          </div>

          {/* Quick Preset Buttons */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.65rem' }}>
            {PRESET_AMOUNTS.map((amt) => {
              const active = selectedNum === amt;
              return (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setTopupAmount(String(amt))}
                  style={{
                    padding: '0.85rem 0.5rem',
                    borderRadius: '14px',
                    border: active
                      ? '2px solid #f5b942'
                      : (isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid rgba(0, 0, 0, 0.08)'),
                    background: active
                      ? 'rgba(245, 185, 66, 0.16)'
                      : (isDark ? '#0e111a' : '#f8fafc'),
                    color: active ? (isDark ? '#f5b942' : '#b47806') : (isDark ? '#ffffff' : '#0F172A'),
                    fontFamily: 'Plus Jakarta Sans',
                    fontSize: '0.94rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    transition: 'all 0.12s ease',
                    textAlign: 'center',
                  }}
                >
                  ₦{amt.toLocaleString()}
                </button>
              );
            })}
          </div>

          {/* Custom Amount Input */}
          <div className="app-input-group" style={{ marginBottom: 0 }}>
            <label className="app-label">Custom Deposit Amount (₦)</label>
            <input
              type="number"
              min="500"
              required
              value={topupAmount}
              onChange={(e) => setTopupAmount(e.target.value)}
              placeholder="e.g. 15,000"
              className="app-input"
              style={{
                fontFamily: 'Plus Jakarta Sans',
                fontSize: '1.15rem',
                fontWeight: 800,
                background: isDark ? '#0e111a' : '#f8fafc',
                border: isDark ? '1px solid rgba(255,255,255,0.1)' : '1px solid rgba(0,0,0,0.1)',
                color: isDark ? '#ffffff' : '#0F172A',
              }}
            />
          </div>

          {/* Payment Channels Grid */}
          <div
            style={{
              background: isDark ? '#0e111a' : '#f8fafc',
              border: isDark ? '1px solid rgba(255, 255, 255, 0.06)' : '1px solid rgba(0, 0, 0, 0.06)',
              borderRadius: '16px',
              padding: '1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.5rem',
            }}
          >
            <div style={{ fontSize: '0.72rem', fontWeight: 800, color: isDark ? '#cbd5e1' : '#475569', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Accepted Payment Channels
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
              {['Debit / Credit Card', 'Bank Transfer', 'USSD', 'Paystack Gateway'].map((ch) => (
                <div
                  key={ch}
                  style={{
                    background: isDark ? 'rgba(255, 255, 255, 0.05)' : '#ffffff',
                    border: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid rgba(0, 0, 0, 0.08)',
                    borderRadius: '8px',
                    padding: '0.25rem 0.55rem',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    color: isDark ? '#94a3b8' : '#64748b',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                  }}
                >
                  <CheckCircle2 size={11} color="#10b981" />
                  <span>{ch}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Security badge */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.74rem', color: isDark ? '#94a3b8' : '#64748b' }}>
            <ShieldCheck size={16} color="#10b981" />
            <span>256-bit encrypted gateway. Wallet updates instantly upon confirmation.</span>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={topupSubmitting || !topupAmount || Number(topupAmount) < 500}
            style={{
              width: '100%',
              padding: '0.95rem',
              minHeight: '52px',
              borderRadius: '14px',
              background: 'linear-gradient(135deg, #f5b942 0%, #e0a32d 100%)',
              color: '#0c0e14',
              fontWeight: 900,
              fontSize: '0.96rem',
              border: 'none',
              cursor: topupSubmitting ? 'wait' : 'pointer',
              fontFamily: 'Plus Jakarta Sans',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.45rem',
              boxShadow: '0 6px 20px rgba(245, 185, 66, 0.35)',
              transition: 'all 0.15s ease',
            }}
          >
            {topupSubmitting ? (
              <>
                <div style={{ width: '18px', height: '18px', borderRadius: '50%', border: '2px solid rgba(12,14,20,0.3)', borderTopColor: '#0c0e14', animation: 'spin 0.7s linear infinite' }} />
                <span>Opening Secure Gateway…</span>
              </>
            ) : (
              <>
                <ArrowUpRight size={17} />
                <span>
                  Deposit ₦{selectedNum ? selectedNum.toLocaleString() : '0'} to Wallet
                </span>
              </>
            )}
          </button>
        </form>

      </div>
    </PageContainer>
  );
};

export default ExpertTopUpPage;