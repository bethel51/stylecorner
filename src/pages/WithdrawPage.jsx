import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageContainer } from '../components/common/PageContainer';
import { StyleCornerLoadingOverlay } from '../components/common/StyleCornerLoader';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  ArrowLeft,
  CheckCircle,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Calendar,
  Lock,
  ArrowUpRight,
  ShieldCheck,
  History,
  Wallet,
  Zap,
  Building2,
} from 'lucide-react';

const getRoleDashboardConfig = (role) => {
  switch (role) {
    case 'staff':
    case 'expert':
      return {
        badge: 'Specialist Payouts',
        title: 'Withdraw Service Earnings',
        subtitle: 'Instant Paystack bank transfer of your confirmed specialist earnings.',
        backPath: '/expert-dashboard',
        backLabel: 'Back to Studio',
        ledgerPath: '/expert/transactions',
        accent: '#d4af37',
        accentText: '#b47806',
        accentDarkText: '#f5b942',
      };
    case 'vendor':
      return {
        badge: 'Store Merchant Payouts',
        title: 'Withdraw Store Earnings',
        subtitle: 'Instant automated Paystack bank transfer of your released store escrow balance.',
        backPath: '/vendor-dashboard',
        backLabel: 'Back to Store Hub',
        ledgerPath: '/wallet/transactions',
        accent: '#d4af37',
        accentText: '#9a6b07',
        accentDarkText: '#f5b942',
      };
    case 'food_vendor':
      return {
        badge: 'Culinary Kitchen Payouts',
        title: 'Withdraw Kitchen Earnings',
        subtitle: 'Instant automated Paystack bank transfer of your delivered food order payouts.',
        backPath: '/food-dashboard',
        backLabel: 'Back to Kitchen Hub',
        ledgerPath: '/wallet/transactions',
        accent: '#ea580c',
        accentText: '#c2410c',
        accentDarkText: '#fb923c',
      };
    default:
      return {
        badge: 'Customer Wallet Payout',
        title: 'Withdraw Wallet Balance',
        subtitle: 'Instant automated transfer of your wallet funds or referral rewards to any Nigerian bank.',
        backPath: '/wallet',
        backLabel: 'Back to Wallet',
        ledgerPath: '/wallet/transactions',
        accent: '#d4af37',
        accentText: '#b47806',
        accentDarkText: '#f5b942',
      };
  }
};

export const WithdrawPage = () => {
  const navigate = useNavigate();
  const { user, updateUser, showToast } = useAuth();
  const { isDark } = useTheme();

  const roleCfg = getRoleDashboardConfig(user?.role);
  const isFood = user?.role === 'food_vendor';
  const brandColor = isDark ? roleCfg.accentDarkText : roleCfg.accentText;

  const [walletBalance, setWalletBalance] = useState(Number(user?.walletBalance ?? 0));
  const [loadingBalance, setLoadingBalance] = useState(true);
  const [withdrawals, setWithdrawals] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [banksList, setBanksList] = useState([]);
  const [selectedBankCode, setSelectedBankCode] = useState('');
  const [selectedBankName, setSelectedBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [resolvingAccount, setResolvingAccount] = useState(false);
  const [resolveError, setResolveError] = useState('');
  const [withdrawSubmitting, setWithdrawSubmitting] = useState(false);
  const [completedReceipt, setCompletedReceipt] = useState(null);

  const [windowInfo, setWindowInfo] = useState({
    isOpen: false,
    nextThirdFriday: 'Loading schedule...',
    daysUntilNext: 0,
    message: '',
  });

  const loadData = useCallback(async () => {
    setLoadingBalance(true);
    setLoadingHistory(true);
    try {
      const [balRes, winRes, bankRes, histRes] = await Promise.all([
        api.getWalletBalance().catch(() => null),
        api.getWithdrawalWindow().catch(() => null),
        api.getBanksList().catch(() => []),
        api.getWalletWithdrawals().catch(() => []),
      ]);
      if (balRes && typeof balRes.walletBalance === 'number') {
        setWalletBalance(balRes.walletBalance);
        if (updateUser && user) updateUser({ ...user, walletBalance: balRes.walletBalance });
      }
      if (winRes) setWindowInfo(winRes);
      if (Array.isArray(bankRes)) setBanksList(bankRes);
      if (Array.isArray(histRes)) setWithdrawals(histRes);
    } finally {
      setLoadingBalance(false);
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleBankChange = (e) => {
    const code = e.target.value;
    setSelectedBankCode(code);
    const bankObj = banksList.find((b) => b.code === code);
    setSelectedBankName(bankObj ? bankObj.name : '');
    setAccountName('');
    setResolveError('');
    if (accountNumber.trim().length === 10 && code) {
      resolveAccount(accountNumber.trim(), code);
    }
  };

  const handleAccountNumberChange = (e) => {
    const val = e.target.value.replace(/\D/g, '').slice(0, 10);
    setAccountNumber(val);
    setAccountName('');
    setResolveError('');
    if (val.length === 10 && selectedBankCode) {
      resolveAccount(val, selectedBankCode);
    }
  };

  const resolveAccount = async (accNum, bCode) => {
    setResolvingAccount(true);
    setResolveError('');
    try {
      const result = await api.resolveBankAccount(accNum, bCode);
      if (result && result.accountName) {
        setAccountName(result.accountName);
      } else {
        setResolveError('Could not verify account name. Please check bank and number.');
      }
    } catch (err) {
      setResolveError(err.message || 'Account verification failed. Please verify bank & account number.');
    } finally {
      setResolvingAccount(false);
    }
  };

  const handlePresetPercent = (pct) => {
    if (!walletBalance || walletBalance <= 0) return;
    const calculated = Math.floor((walletBalance * pct) / 100);
    setWithdrawAmount(String(calculated));
  };

  const nextFridayLabel = windowInfo.nextThirdFriday || windowInfo.nextThirdSaturday || 'the 3rd Friday of the month';
  const isWindowClosed = !windowInfo.isOpen && user?.role !== 'admin';

  const handleSubmit = async (e) => {
    e.preventDefault();
    const amt = Number(withdrawAmount);

    if (!amt || amt < 1000) {
      showToast('Minimum withdrawal amount is ₦1,000.', 'error');
      return;
    }
    if (amt > walletBalance) {
      showToast(`Insufficient balance. Maximum withdrawable: ₦${Number(walletBalance).toLocaleString()}`, 'error');
      return;
    }
    if (!accountName || !selectedBankName || !selectedBankCode || !accountNumber) {
      showToast('Please select a bank and verify your 10-digit NUBAN account first.', 'error');
      return;
    }
    if (isWindowClosed) {
      showToast(
        `Withdrawals open on the 3rd Friday of every month. Next window: ${nextFridayLabel}.`,
        'error'
      );
      return;
    }

    const startMs = Date.now();
    setWithdrawSubmitting(true);
    try {
      const res = await api.requestWithdrawal({
        amount: amt,
        bankName: selectedBankName,
        bankCode: selectedBankCode,
        accountNumber: accountNumber.trim(),
        accountName: accountName.trim(),
      });

      const remaining = Math.max(0, 1450 - (Date.now() - startMs));
      if (remaining > 0) await new Promise((r) => setTimeout(r, remaining));

      const updatedBal =
        res && typeof res.walletBalance === 'number'
          ? res.walletBalance
          : Math.max(0, walletBalance - amt);
      setWalletBalance(updatedBal);
      if (updateUser && user) updateUser({ ...user, walletBalance: updatedBal });
      if (res?.withdrawal) {
        setWithdrawals((prev) => [res.withdrawal, ...prev]);
      }

      setCompletedReceipt({
        amount: amt,
        bankName: selectedBankName,
        accountNumber: accountNumber.trim(),
        accountName: accountName.trim(),
        reference: res?.withdrawal?.reference || `WD-${Date.now()}`,
        status: res?.withdrawal?.status || 'completed',
        message: res?.message || `₦${amt.toLocaleString()} instant transfer dispatched!`,
      });
      setWithdrawAmount('');
      showToast(res?.message || `₦${amt.toLocaleString()} instant transfer dispatched!`, 'success');
    } catch (err) {
      showToast(err.message || 'Withdrawal failed. Please try again.', 'error');
    } finally {
      setWithdrawSubmitting(false);
    }
  };

  const cardBg = isDark ? '#151824' : '#ffffff';
  const subtleBg = isDark ? 'rgba(255,255,255,0.035)' : '#f8fafc';
  const borderCol = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
  const textPrimary = isDark ? '#f8fafc' : '#0f172a';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';

  return (
    <PageContainer title="Instant Payouts" showBack={false}>
      <div style={{ maxWidth: '660px', margin: '0 auto', padding: '0.35rem 0 calc(5.5rem + env(safe-area-inset-bottom, 0px))', display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
        {/* Top Bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => navigate(roleCfg.backPath)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              background: cardBg,
              border: `1px solid ${borderCol}`,
              borderRadius: '12px',
              padding: '0.52rem 0.92rem',
              color: textPrimary,
              fontFamily: 'Plus Jakarta Sans, sans-serif',
              fontSize: '0.82rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <ArrowLeft size={15} />
            <span>{roleCfg.backLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => navigate(roleCfg.ledgerPath)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.38rem',
              background: subtleBg,
              border: `1px solid ${borderCol}`,
              borderRadius: '12px',
              padding: '0.52rem 0.9rem',
              color: brandColor,
              fontFamily: 'Plus Jakarta Sans, sans-serif',
              fontSize: '0.8rem',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            <History size={14} />
            <span>Statements</span>
          </button>
        </div>

        {/* Heading */}
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.38rem', color: brandColor, fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '0.3rem' }}>
            <Zap size={13} />
            <span>{roleCfg.badge} · Direct Paystack Bank Transfer</span>
          </div>
          <h1 style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', fontSize: 'clamp(1.5rem, 5vw, 1.9rem)', fontWeight: 900, color: textPrimary, margin: 0, lineHeight: 1.18 }}>
            {roleCfg.title}
          </h1>
          <p style={{ color: textSecondary, fontSize: '0.84rem', margin: '0.32rem 0 0', lineHeight: 1.5 }}>
            {roleCfg.subtitle}
          </p>
        </div>

        {/* Monthly Withdrawal Window: 3rd Friday */}
        <div
          style={{
            borderRadius: '18px',
            padding: '1rem 1.1rem',
            border: windowInfo.isOpen
              ? '1.5px solid rgba(16,185,129,0.38)'
              : '1.5px solid rgba(212,175,55,0.36)',
            backgroundColor: windowInfo.isOpen
              ? isDark ? 'rgba(16,185,129,0.1)' : '#f0fdf4'
              : isDark ? 'rgba(212,175,55,0.1)' : '#fefce8',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.8rem',
          }}
        >
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              backgroundColor: windowInfo.isOpen ? '#16a34a' : '#ca8a04',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {windowInfo.isOpen ? <CheckCircle size={17} /> : <Calendar size={17} />}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '0.84rem', fontWeight: 800, color: windowInfo.isOpen ? (isDark ? '#34d399' : '#15803d') : (isDark ? '#f5b942' : '#92400e') }}>
              {windowInfo.isOpen
                ? '🟢 Instant Payout Window OPEN Today (3rd Friday)!'
                : '🗓️ Monthly Withdrawal Window: 3rd Friday'}
            </div>
            <div style={{ fontSize: '0.76rem', color: windowInfo.isOpen ? (isDark ? '#a7f3d0' : '#166534') : (isDark ? '#cbd5e1' : '#78350f'), marginTop: '0.2rem', lineHeight: 1.45 }}>
              {windowInfo.isOpen
                ? 'Automated Paystack bank transfers are active right now. Funds arrive straight into your verified bank account without manual admin delay.'
                : `Automated instant withdrawals unlock exclusively on the 3rd Friday of every month. Next Window: ${nextFridayLabel}${windowInfo.daysUntilNext ? ` (${windowInfo.daysUntilNext} day${windowInfo.daysUntilNext === 1 ? '' : 's'} away)` : ''}.`}
            </div>
          </div>
        </div>

        {/* Success Receipt State */}
        {completedReceipt && (
          <div
            style={{
              background: isDark ? 'rgba(16,185,129,0.1)' : '#ecfdf5',
              border: '1.5px solid rgba(16,185,129,0.4)',
              borderRadius: '22px',
              padding: '1.35rem',
              textAlign: 'center',
            }}
          >
            <div
              style={{
                width: '54px',
                height: '54px',
                borderRadius: '50%',
                background: '#10b981',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 0.75rem',
              }}
            >
              <CheckCircle2 size={28} />
            </div>
            <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.15rem', fontWeight: 900, color: textPrimary, margin: '0 0 0.3rem' }}>
              ₦{Number(completedReceipt.amount).toLocaleString()} {completedReceipt.status === 'completed' ? 'Sent Instantly!' : 'Transfer Dispatched!'}
            </h3>
            <p style={{ fontSize: '0.8rem', color: textSecondary, margin: '0 0 0.85rem', lineHeight: 1.5 }}>
              {completedReceipt.message}
            </p>
            <div
              style={{
                background: cardBg,
                border: `1px solid ${borderCol}`,
                borderRadius: '14px',
                padding: '0.75rem 0.9rem',
                fontSize: '0.76rem',
                color: textSecondary,
                display: 'grid',
                gap: '0.28rem',
                textAlign: 'left',
                marginBottom: '0.9rem',
              }}
            >
              <div><strong style={{ color: textPrimary }}>Bank:</strong> {completedReceipt.bankName}</div>
              <div><strong style={{ color: textPrimary }}>Account:</strong> {completedReceipt.accountNumber} · {completedReceipt.accountName}</div>
              <div><strong style={{ color: textPrimary }}>Reference:</strong> <span style={{ fontFamily: 'monospace' }}>{completedReceipt.reference}</span></div>
            </div>
            <button
              type="button"
              onClick={() => setCompletedReceipt(null)}
              style={{
                background: '#10b981',
                color: '#ffffff',
                border: 'none',
                borderRadius: '12px',
                padding: '0.58rem 1.1rem',
                fontWeight: 800,
                fontSize: '0.8rem',
                cursor: 'pointer',
              }}
            >
              Make Another Withdrawal
            </button>
          </div>
        )}

        {/* Withdrawable Balance Card */}
        <div
          className="keep-white"
          style={{
            background: isFood
              ? 'linear-gradient(135deg, #171412 0%, #261b14 100%)'
              : 'linear-gradient(135deg, #11131b 0%, #1b1f2e 100%)',
            border: `1px solid ${isFood ? 'rgba(251,146,60,0.34)' : 'rgba(212,175,55,0.32)'}`,
            borderRadius: '22px',
            padding: '1.25rem',
            color: '#ffffff',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.9rem',
            boxShadow: '0 14px 32px rgba(15,23,42,0.22)',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: isFood ? '#fb923c' : '#f5b942', fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.07em' }}>
              <Wallet size={13} /> Withdrawable Balance
            </div>
            <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '2.15rem', fontWeight: 900, color: '#ffffff', marginTop: '0.2rem', lineHeight: 1.1 }}>
              {loadingBalance ? '...' : `₦${Number(walletBalance).toLocaleString()}`}
            </div>
            <div style={{ fontSize: '0.73rem', color: '#34d399', marginTop: '0.28rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <Zap size={12} /> Instant Automated Transfer · No Admin Wait
            </div>
          </div>

          <button
            type="button"
            onClick={() => setWithdrawAmount(String(walletBalance))}
            disabled={walletBalance <= 0}
            style={{
              background: isFood ? 'rgba(251,146,60,0.18)' : 'rgba(245,185,66,0.16)',
              border: `1.5px solid ${isFood ? 'rgba(251,146,60,0.48)' : 'rgba(245,185,66,0.48)'}`,
              color: isFood ? '#fdba74' : '#f5b942',
              padding: '0.58rem 1rem',
              borderRadius: '999px',
              fontSize: '0.8rem',
              fontFamily: 'Plus Jakarta Sans',
              fontWeight: 800,
              cursor: walletBalance > 0 ? 'pointer' : 'not-allowed',
            }}
          >
            Withdraw All (100%)
          </button>
        </div>

        {/* Payout Form */}
        <form
          onSubmit={handleSubmit}
          style={{
            background: cardBg,
            borderRadius: '22px',
            border: `1px solid ${borderCol}`,
            padding: '1.3rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '1rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <Building2 size={17} color={brandColor} />
            <h2 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.02rem', fontWeight: 800, color: textPrimary, margin: 0 }}>
              Destination Nigerian Bank
            </h2>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem', flexWrap: 'wrap', gap: '0.35rem' }}>
              <label className="app-label" style={{ marginBottom: 0 }}>Withdrawal Amount (₦) *</label>
              <div style={{ display: 'flex', gap: '0.32rem' }}>
                {[25, 50, 75, 100].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => handlePresetPercent(pct)}
                    style={{
                      background: subtleBg,
                      border: `1px solid ${borderCol}`,
                      borderRadius: '8px',
                      padding: '0.2rem 0.48rem',
                      fontSize: '0.7rem',
                      fontWeight: 800,
                      color: textSecondary,
                      cursor: 'pointer',
                    }}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            </div>
            <input
              type="number"
              min="1000"
              max={walletBalance || undefined}
              required
              value={withdrawAmount}
              onChange={(e) => setWithdrawAmount(e.target.value)}
              placeholder="Minimum ₦1,000"
              className="app-input"
              style={{ fontSize: '16px', fontWeight: 800 }}
            />
          </div>

          <div>
            <label className="app-label">Select Nigerian Bank *</label>
            <select
              value={selectedBankCode}
              onChange={handleBankChange}
              required
              className="app-input"
              style={{ fontSize: '16px', fontWeight: 700, appearance: 'auto' }}
            >
              <option value="">Select a Nigerian Bank...</option>
              {banksList.map((b, idx) => (
                <option key={`${b.code}-${idx}`} value={b.code}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="app-label">10-Digit NUBAN Account Number *</label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={10}
              required
              value={accountNumber}
              onChange={handleAccountNumberChange}
              placeholder="0123456789"
              className="app-input"
              style={{ fontFamily: 'monospace', fontSize: '16px', fontWeight: 800, letterSpacing: '0.08em' }}
            />
          </div>

          {resolvingAccount && (
            <div style={{ background: subtleBg, border: '1px dashed rgba(212,175,55,0.45)', borderRadius: '12px', padding: '0.78rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem', color: textSecondary }}>
              <Clock size={15} className="spin" />
              <span>Verifying NUBAN account name with Paystack...</span>
            </div>
          )}

          {accountName && !resolvingAccount && (
            <div style={{ background: isDark ? 'rgba(16,185,129,0.1)' : '#f0fdf4', border: '1.5px solid rgba(16,185,129,0.4)', borderRadius: '14px', padding: '0.8rem 1rem', display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <ShieldCheck size={22} color="#10b981" />
              <div>
                <div style={{ fontSize: '0.66rem', color: '#10b981', fontWeight: 800, textTransform: 'uppercase' }}>
                  Verified Beneficiary
                </div>
                <div style={{ fontFamily: 'Plus Jakarta Sans', fontWeight: 900, color: textPrimary, fontSize: '0.96rem' }}>
                  {accountName}
                </div>
              </div>
            </div>
          )}

          {resolveError && (
            <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.28)', borderRadius: '12px', padding: '0.72rem 0.9rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#ef4444', fontSize: '0.78rem' }}>
              <AlertTriangle size={15} />
              <span>{resolveError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={
              withdrawSubmitting ||
              !accountName ||
              !withdrawAmount ||
              Number(withdrawAmount) < 1000 ||
              Number(withdrawAmount) > walletBalance ||
              isWindowClosed
            }
            style={{
              width: '100%',
              minHeight: '52px',
              borderRadius: '14px',
              border: 'none',
              background: isWindowClosed
                ? isDark ? '#334155' : '#94a3b8'
                : isFood
                ? 'linear-gradient(135deg, #fb923c 0%, #ea580c 100%)'
                : 'linear-gradient(135deg, #f5b942 0%, #d4af37 100%)',
              color: isWindowClosed ? '#e2e8f0' : isFood ? '#ffffff' : '#0c0e14',
              fontFamily: 'Plus Jakarta Sans, sans-serif',
              fontWeight: 900,
              fontSize: '0.92rem',
              cursor: isWindowClosed ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.45rem',
            }}
          >
            {isWindowClosed ? (
              <>
                <Lock size={15} />
                <span>Opens on 3rd Friday ({nextFridayLabel})</span>
              </>
            ) : (
              <>
                <ArrowUpRight size={17} />
                <span>
                  {withdrawSubmitting
                    ? 'Initiating Instant Bank Transfer...'
                    : `Send ₦${Number(withdrawAmount || 0).toLocaleString()} Instantly to Bank`}
                </span>
              </>
            )}
          </button>
        </form>

        {/* Recent Instant Withdrawals */}
        <section style={{ background: cardBg, borderRadius: '22px', border: `1px solid ${borderCol}`, padding: '1.15rem' }}>
          <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.96rem', fontWeight: 900, color: textPrimary, margin: '0 0 0.75rem' }}>
            Recent Bank Withdrawals
          </h3>
          {loadingHistory ? (
            <p style={{ margin: 0, fontSize: '0.8rem', color: textSecondary }}>Loading withdrawal history...</p>
          ) : withdrawals.length === 0 ? (
            <p style={{ margin: 0, fontSize: '0.8rem', color: textSecondary }}>
              Your instant bank transfers will appear here with real-time status &amp; Paystack reference.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              {withdrawals.slice(0, 8).map((w) => {
                const st = (w.status || 'processing').toLowerCase();
                const stColor =
                  st === 'completed' ? '#10b981' : st === 'failed' || st === 'rejected' ? '#ef4444' : '#f59e0b';
                const stLabel =
                  st === 'completed'
                    ? 'Sent ✓'
                    : st === 'failed'
                    ? 'Failed (Refunded)'
                    : st === 'rejected'
                    ? 'Declined'
                    : 'In Transit';
                return (
                  <div
                    key={w._id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '0.6rem',
                      padding: '0.7rem 0.85rem',
                      borderRadius: '14px',
                      background: subtleBg,
                      border: `1px solid ${borderCol}`,
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.82rem', fontWeight: 800, color: textPrimary }}>
                        {w.bankName} · {w.accountNumber}
                      </div>
                      <div style={{ fontSize: '0.7rem', color: textSecondary }}>
                        {w.accountName} · <span style={{ fontFamily: 'monospace' }}>{w.reference}</span>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div style={{ fontSize: '0.88rem', fontWeight: 900, color: textPrimary }}>
                        ₦{Number(w.amount || 0).toLocaleString()}
                      </div>
                      <span style={{ fontSize: '0.67rem', fontWeight: 800, color: stColor }}>{stLabel}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <StyleCornerLoadingOverlay
        visible={withdrawSubmitting}
        label="StyleCorner"
        sublabel="Sending Instant Bank Payout..."
        durationMs={1450}
      />
    </PageContainer>
  );
};

export default WithdrawPage;
