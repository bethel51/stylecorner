import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Wallet as WalletIcon,
  Eye,
  EyeOff,
  Plus,
  CreditCard,
  ChevronRight,
  CheckCircle2,
  ArrowUpRight,
  History,
  Gift,
  Clock,
  ShieldCheck,
  Copy,
  Share2,
  Users,
} from 'lucide-react';
import { PageContainer } from '../components/common/PageContainer';
import { StyleCornerLoader } from '../components/common/StyleCornerLoader';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { WithdrawFundsModal } from '../components/common/WithdrawFundsModal';
import { PopupModal } from '../components/common/PopupModal';

export const Wallet = () => {
  const navigate = useNavigate();
  const { user, showToast } = useAuth();

  const [walletBalance, setWalletBalance] = useState(user?.walletBalance ?? 0);
  const [showBalance, setShowBalance] = useState(true);
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [showFundModal, setShowFundModal] = useState(false);
  const [showTransactionsModal, setShowTransactionsModal] = useState(false);
  const [showRewardsModal, setShowRewardsModal] = useState(false);
  const [fundAmount, setFundAmount] = useState('5000');
  const [transactions, setTransactions] = useState([]);
  const [loadingTx, setLoadingTx] = useState(false);
  const [referralStats, setReferralStats] = useState(null);
  const [loadingRef, setLoadingRef] = useState(false);

  const fetchReferralStats = async () => {
    setLoadingRef(true);
    try {
      const data = await api.getMyReferralStats();
      setReferralStats(data);
    } catch (err) {
      console.warn('Failed to fetch referral stats:', err);
    } finally {
      setLoadingRef(false);
    }
  };

  useEffect(() => {
    if (showRewardsModal) {
      fetchReferralStats();
    }
  }, [showRewardsModal]);

  const fetchBalance = async () => {
    try {
      const data = await api.getWalletBalance();
      if (data && typeof data.walletBalance === 'number') {
        setWalletBalance(data.walletBalance);
      }
    } catch (e) {}
  };

  const fetchTransactions = async () => {
    setLoadingTx(true);
    try {
      const data = await api.getWalletTransactions();
      setTransactions(Array.isArray(data) ? data : []);
    } catch (e) {
      setTransactions([]);
    } finally {
      setLoadingTx(false);
    }
  };

  useEffect(() => {
    fetchBalance();
    fetchTransactions();
  }, []);

  const handleFundWallet = (e) => {
    e.preventDefault();
    const amt = Number(fundAmount);
    if (!amt || amt < 500) {
      showToast('Minimum deposit is ₦500', 'error');
      return;
    }
    setShowFundModal(false);
    navigate('/payment', {
      state: {
        title: 'Wallet Funding',
        amount: amt,
        description: 'Direct Deposit to Atelier Wallet',
        isTopup: true,
      },
    });
  };

  return (
    <PageContainer showBack={true}>
      <div style={{ maxWidth: '480px', margin: '0 auto', paddingBottom: '3rem' }}>
        
        {/* Screen 10: Header */}
        <div style={{ marginBottom: '1.25rem' }}>
          <h1 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.65rem', fontWeight: 800, color: 'var(--color-text-primary)', margin: 0 }}>
            Wallet & Payments
          </h1>
        </div>

        {/* Screen 10: Wallet Balance Card */}
        <div
          style={{
            background: 'var(--color-surface)',
            borderRadius: '22px',
            padding: '1.25rem',
            border: '1px solid var(--color-border)',
            marginBottom: '1.5rem',
            position: 'relative',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem' }}>
            <span style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', fontFamily: 'Plus Jakarta Sans', fontWeight: 600 }}>
              Wallet Balance
            </span>
            <button
              onClick={() => setShowBalance(!showBalance)}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--color-text-secondary)',
                cursor: 'pointer',
                /* 44px tap target */
                width: '44px',
                height: '44px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '50%',
                margin: '-10px -10px -10px 0',
                touchAction: 'manipulation',
                WebkitTapHighlightColor: 'transparent',
              }}
              aria-label="Toggle balance visibility"
            >
              {showBalance ? <Eye size={18} /> : <EyeOff size={18} />}
            </button>
          </div>

          <div
            style={{
              fontFamily: 'Plus Jakarta Sans',
              fontSize: '2.1rem',
              fontWeight: 900,
              color: 'var(--color-text-primary)',
              marginBottom: '1.15rem',
              letterSpacing: '-0.02em',
            }}
          >
            {showBalance ? `₦${Number(walletBalance).toLocaleString()}` : '••••••••'}
          </div>

          <div style={{ display: 'flex', gap: '0.65rem' }}>
            <button
              onClick={() => setShowFundModal(true)}
              className="app-btn app-btn-accent"
              style={{
                flex: 1,
                minHeight: '44px',
                height: '44px',
                borderRadius: '12px',
                fontSize: '0.85rem',
                fontWeight: 800,
                touchAction: 'manipulation',
                WebkitTapHighlightColor: 'transparent',
              }}
            >
              <Plus size={16} strokeWidth={2.5} />
              <span>Fund Wallet</span>
            </button>

            <button
              onClick={() => setShowWithdrawModal(true)}
              className="app-btn app-btn-outline"
              style={{
                flex: 1,
                minHeight: '44px',
                height: '44px',
                borderRadius: '12px',
                fontSize: '0.85rem',
                fontWeight: 700,
                touchAction: 'manipulation',
                WebkitTapHighlightColor: 'transparent',
              }}
            >
              <ArrowUpRight size={16} />
              <span>Withdraw</span>
            </button>
          </div>
        </div>

        {/* Payment Methods Section */}
        <div style={{ marginBottom: '1.5rem' }}>
          <h2 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.05rem', fontWeight: 800, color: 'var(--color-text-primary)', marginBottom: '0.85rem' }}>
            Payment Methods
          </h2>

          {/* Paystack Card */}
          <div
            style={{
              background: 'var(--color-surface)',
              borderRadius: '16px',
              padding: '1rem',
              border: '1.5px solid #f5b942',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '0.65rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '10px',
                  background: 'var(--color-surface-hover)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#f5b942',
                }}
              >
                <CreditCard size={20} />
              </div>
              <div>
                <h4 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.92rem', fontWeight: 800, color: 'var(--color-text-primary)', margin: 0 }}>
                  Paystack Secured Gateway
                </h4>
                <span style={{ fontSize: '0.76rem', color: 'var(--color-text-secondary)' }}>Cards, Bank Transfer & USSD</span>
              </div>
            </div>

            <div
              style={{
                width: '22px',
                height: '22px',
                borderRadius: '50%',
                background: '#f5b942',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#0c0e14',
              }}
            >
              <CheckCircle2 size={16} />
            </div>
          </div>

          {/* + Add Card */}
          <button
            onClick={() => setShowFundModal(true)}
            style={{
              width: '100%',
              background: 'var(--color-surface)',
              borderRadius: '16px',
              padding: '0.85rem 1rem',
              border: '1px dashed var(--color-border-accent)',
              display: 'flex',
              alignItems: 'center',
              gap: '0.65rem',
              color: '#f5b942',
              fontFamily: 'Plus Jakarta Sans',
              fontSize: '0.88rem',
              fontWeight: 700,
              cursor: 'pointer',
              minHeight: '52px',
              touchAction: 'manipulation',
              WebkitTapHighlightColor: 'transparent',
            }}
          >
            <Plus size={16} />
            <span>Fund Wallet via Card / Transfer</span>
          </button>
        </div>

        {/* Navigation Rows matching Screen 10 */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
          <div
            role="button"
            tabIndex={0}
            onClick={() => navigate('/wallet/transactions')}
            onKeyDown={e => e.key === 'Enter' && navigate('/wallet/transactions')}
            style={{
              background: 'var(--color-surface)',
              borderRadius: '16px',
              padding: '1rem',
              border: '1px solid var(--color-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              cursor: 'pointer',
              touchAction: 'manipulation',
              WebkitTapHighlightColor: 'transparent',
              minHeight: '56px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <History size={18} color="var(--color-text-secondary)" />
              <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.92rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                Transaction History
              </span>
            </div>
            <ChevronRight size={18} color="var(--color-text-muted)" />
          </div>

          <div
            role="button"
            tabIndex={0}
            onClick={() => setShowRewardsModal(true)}
            onKeyDown={e => e.key === 'Enter' && setShowRewardsModal(true)}
            style={{
              background: 'var(--color-surface)',
              borderRadius: '16px',
              padding: '1rem',
              border: '1px solid var(--color-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              cursor: 'pointer',
              touchAction: 'manipulation',
              WebkitTapHighlightColor: 'transparent',
              minHeight: '56px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <Gift size={18} color="#f5b942" />
              <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.92rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                Referral & Rewards
              </span>
            </div>
            <ChevronRight size={18} color="var(--color-text-muted)" />
          </div>
        </div>

      </div>

      {/* Fund Wallet Modal */}
      <PopupModal
        isOpen={showFundModal}
        onClose={() => setShowFundModal(false)}
        title="Fund Atelier Wallet"
      >
        <form onSubmit={handleFundWallet}>
          <div className="app-input-group">
            <label className="app-label">Deposit Amount (₦)</label>
            <input
              type="number"
              className="app-input"
              value={fundAmount}
              onChange={(e) => setFundAmount(e.target.value)}
              placeholder="e.g. 5000"
              min="500"
              required
            />
          </div>

          <div style={{ display: 'flex', gap: '0.45rem', marginBottom: '1.25rem' }}>
            {[2000, 5000, 10000, 20000].map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setFundAmount(String(amt))}
                style={{
                  flex: 1,
                  padding: '0.45rem',
                  borderRadius: '10px',
                  background: fundAmount === String(amt) ? '#f5b942' : 'var(--color-card-surface, #1c202d)',
                  color: fundAmount === String(amt) ? '#0c0e14' : 'var(--color-text-primary, #ffffff)',
                  border: '1px solid var(--color-border, rgba(255, 255, 255, 0.08))',
                  fontSize: '0.75rem',
                  fontFamily: 'Plus Jakarta Sans',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                ₦{amt.toLocaleString()}
              </button>
            ))}
          </div>

          <button
            type="submit"
            className="app-btn app-btn-accent"
            style={{ borderRadius: '12px' }}
          >
            Proceed to Secure Payment
          </button>
        </form>
      </PopupModal>

      {/* Transaction History Modal */}
      <PopupModal
        isOpen={showTransactionsModal}
        onClose={() => setShowTransactionsModal(false)}
        title="Transaction History"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          {loadingTx ? (
            <StyleCornerLoader
              size="sm"
              label="StyleCorner"
              sublabel="Loading transactions"
              showBar={true}
              inline
            />
          ) : transactions.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2rem' }}>
              <History size={32} color="#64748b" style={{ marginBottom: '0.65rem', opacity: 0.6 }} />
              <p style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.88rem', color: '#64748b', margin: 0 }}>
                No transactions yet
              </p>
              <p style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.78rem', color: '#475569', marginTop: '0.25rem' }}>
                Fund your wallet or book a service to get started
              </p>
            </div>
          ) : (
            transactions.map((tx, idx) => {
              const debitTypes = ['withdrawal', 'expert_activation', 'vendor_activation', 'store_purchase', 'food_purchase', 'service_payment', 'debit'];
              const isCredit = tx.direction === 'credit'
                ? true
                : tx.direction === 'debit' || debitTypes.includes(tx.type)
                ? false
                : Number(tx.amount || 0) > 0;
              return (
              <div
                key={tx._id || tx.id || idx}
                style={{
                  background: 'var(--color-surface-hover)',
                  padding: '0.85rem',
                  borderRadius: '12px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  border: '1px solid var(--color-border)',
                }}
              >
                <div>
                  <h4 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.88rem', fontWeight: 800, color: 'var(--color-text-primary)', margin: '0 0 0.15rem' }}>
                    {tx.description || tx.type || 'Transaction'}
                  </h4>
                  <span style={{ fontSize: '0.72rem', color: 'var(--color-text-secondary)' }}>
                    {tx.date || (tx.createdAt ? new Date(tx.createdAt).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' }) : '')}
                  </span>
                </div>
                <span
                  style={{
                    fontFamily: 'Plus Jakarta Sans',
                    fontSize: '0.92rem',
                    fontWeight: 800,
                    color: isCredit ? '#10b981' : '#f87171',
                  }}
                >
                  {isCredit ? `+₦${Math.abs(Number(tx.amount || 0)).toLocaleString()}` : `-₦${Math.abs(Number(tx.amount || 0)).toLocaleString()}`}
                </span>
              </div>
            );})
          )}
        </div>
      </PopupModal>

      {/* Rewards Modal */}
      <PopupModal
        isOpen={showRewardsModal}
        onClose={() => setShowRewardsModal(false)}
        title="Referral & Rewards"
      >
        <div style={{ textAlign: 'center', padding: '0.25rem 0 0.75rem' }}>
          <div
            style={{
              width: '54px',
              height: '54px',
              borderRadius: '50%',
              background: 'rgba(245, 185, 66, 0.15)',
              color: '#f5b942',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 0.75rem',
              boxShadow: '0 4px 16px rgba(245, 185, 66, 0.25)',
            }}
          >
            <Gift size={26} />
          </div>
          <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.15rem', fontWeight: 800, color: 'var(--color-text-primary, #ffffff)', marginBottom: '0.35rem' }}>
            Earn ₦100 on Every Friend You Invite
          </h3>
          <p style={{ fontSize: '0.82rem', color: '#94a3b8', lineHeight: 1.5, marginBottom: '1.25rem' }}>
            Share your unique atelier link. When your friend signs up and completes their first appointment, you automatically receive <strong style={{ color: '#f5b942' }}>₦100 wallet credit</strong> and they enjoy verified luxury styling!
          </p>

          {/* Stats Bar */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '0.75rem',
              marginBottom: '1.25rem',
            }}
          >
            <div
              style={{
                background: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '12px',
                padding: '0.75rem',
                textAlign: 'center',
              }}
            >
              <span style={{ display: 'block', fontSize: '0.72rem', color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Friends Joined
              </span>
              <span style={{ display: 'block', fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-text-primary, #FFFFFF)', marginTop: '2px', fontFamily: 'Space Grotesk, monospace' }}>
                {referralStats?.referralsCount || 0}
              </span>
            </div>

            <div
              style={{
                background: 'rgba(245, 185, 66, 0.08)',
                border: '1px solid rgba(245, 185, 66, 0.25)',
                borderRadius: '12px',
                padding: '0.75rem',
                textAlign: 'center',
              }}
            >
              <span style={{ display: 'block', fontSize: '0.72rem', color: '#f5b942', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Total Earned
              </span>
              <span style={{ display: 'block', fontSize: '1.25rem', fontWeight: 800, color: '#f5b942', marginTop: '2px', fontFamily: 'Space Grotesk, monospace' }}>
                ₦{(referralStats?.totalEarned || 0).toLocaleString()}
              </span>
            </div>
          </div>

          {/* Referral Code Display */}
          <div
            style={{
              background: '#141721',
              borderRadius: '14px',
              padding: '0.85rem 1rem',
              border: '1.5px dashed #f5b942',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '1rem',
            }}
          >
            <div style={{ textAlign: 'left' }}>
              <span style={{ display: 'block', fontSize: '0.68rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                Your Unique Invite Code
              </span>
              <span
                style={{
                  fontFamily: 'Space Grotesk, monospace',
                  fontWeight: 800,
                  fontSize: '1.05rem',
                  color: '#f5b942',
                  letterSpacing: '0.08em',
                }}
              >
                {referralStats?.referralCode || user?.referralCode || 'SC-STYLE-VIP'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                const code = referralStats?.referralCode || user?.referralCode || 'SC-STYLE-VIP';
                try {
                  navigator.clipboard.writeText(`https://stylecorner.world/signup?ref=${code}`);
                  showToast('Referral link copied to clipboard! 📋', 'success');
                } catch (e) {
                  showToast('Code is: ' + code, 'accent');
                }
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.45rem 0.85rem',
                borderRadius: '8px',
                background: 'rgba(245, 185, 66, 0.15)',
                border: '1px solid rgba(245, 185, 66, 0.35)',
                color: '#f5b942',
                fontSize: '0.78rem',
                fontWeight: 700,
                cursor: 'pointer',
                fontFamily: 'Plus Jakarta Sans',
              }}
            >
              <Copy size={13} />
              <span>Copy Link</span>
            </button>
          </div>

          {/* Direct Share Button */}
          <button
            type="button"
            onClick={async () => {
              const code = referralStats?.referralCode || user?.referralCode || 'SC-STYLE-VIP';
              const link = `https://stylecorner.world/signup?ref=${code}`;
              if (navigator.share) {
                try {
                  await navigator.share({
                    title: 'Style Corner Atelier',
                    text: `Book verified beauty specialists near you on Style Corner! Use my code ${code} for your appointment:`,
                    url: link,
                  });
                } catch (e) {}
              } else {
                try {
                  navigator.clipboard.writeText(link);
                  showToast('Referral link copied! 📋', 'success');
                } catch (err) {
                  showToast('Link: ' + link, 'accent');
                }
              }
            }}
            style={{
              width: '100%',
              minHeight: '44px',
              borderRadius: '12px',
              border: 'none',
              background: 'linear-gradient(135deg, #F5B942 0%, #E8912D 100%)',
              color: '#08090C',
              fontFamily: 'Plus Jakarta Sans',
              fontSize: '0.88rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
              boxShadow: '0 8px 20px rgba(245, 185, 66, 0.3)',
              marginBottom: '1.25rem',
            }}
          >
            <Share2 size={16} />
            <span>Share Link with Friends</span>
          </button>

          {/* Invited Friends List */}
          <div style={{ textAlign: 'left', borderTop: '1px solid rgba(255, 255, 255, 0.08)', paddingTop: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.65rem' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--color-text-primary, #ffffff)', fontFamily: 'Plus Jakarta Sans' }}>
                Invited Friends ({referralStats?.referrals?.length || 0})
              </span>
              <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
                Reward on 1st session
              </span>
            </div>

            {loadingRef ? (
              <p style={{ fontSize: '0.8rem', color: '#64748b', textAlign: 'center', padding: '0.5rem 0' }}>
                Loading invite history...
              </p>
            ) : referralStats?.referrals && referralStats.referrals.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '180px', overflowY: 'auto' }}>
                {referralStats.referrals.map((ref) => (
                  <div
                    key={ref.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.55rem 0.75rem',
                      borderRadius: '10px',
                      background: 'rgba(255, 255, 255, 0.03)',
                      border: '1px solid rgba(255, 255, 255, 0.06)',
                    }}
                  >
                    <div>
                      <span style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: 'var(--color-text-primary, #FFFFFF)', fontFamily: 'Plus Jakarta Sans' }}>
                        {ref.refereeName}
                      </span>
                      <span style={{ display: 'block', fontSize: '0.68rem', color: '#64748b' }}>
                        {new Date(ref.createdAt).toLocaleDateString()}
                      </span>
                    </div>

                    <span
                      style={{
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        padding: '0.2rem 0.55rem',
                        borderRadius: '50px',
                        background: ref.status === 'completed' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 185, 66, 0.12)',
                        color: ref.status === 'completed' ? '#10b981' : '#f5b942',
                        border: `1px solid ${ref.status === 'completed' ? 'rgba(16, 185, 129, 0.35)' : 'rgba(245, 185, 66, 0.3)'}`,
                        fontFamily: 'Plus Jakarta Sans',
                      }}
                    >
                      {ref.status === 'completed' ? '₦100 Credited ✅' : 'Joined · Awaiting Session'}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div
                style={{
                  padding: '1rem',
                  borderRadius: '10px',
                  background: 'rgba(255, 255, 255, 0.02)',
                  border: '1px dashed rgba(255, 255, 255, 0.08)',
                  textAlign: 'center',
                }}
              >
                <Users size={20} color="#64748b" style={{ margin: '0 auto 0.35rem', display: 'block' }} />
                <p style={{ margin: 0, fontSize: '0.76rem', color: '#64748b', fontFamily: 'Plus Jakarta Sans' }}>
                  No friends joined yet. Share your code above to start earning ₦100 for each friend!
                </p>
              </div>
            )}
          </div>
        </div>
      </PopupModal>

      {/* 3rd Saturday Withdraw Modal */}
      <WithdrawFundsModal
        isOpen={showWithdrawModal}
        onClose={() => setShowWithdrawModal(false)}
        walletBalance={walletBalance}
        onSuccess={() => fetchBalance()}
      />

    </PageContainer>
  );
};
