import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageContainer } from '../components/common/PageContainer';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  ArrowLeft,
  CheckCircle,
  AlertTriangle,
  Clock,
  Building2,
  Calendar,
  Lock,
  ArrowUpRight,
  ShieldCheck,
  History,
  Sparkles,
  Wallet,
  Info,
} from 'lucide-react';

export const ExpertWithdrawPage = () => {
  const navigate = useNavigate();
  const { user, showToast } = useAuth();
  const { isDark } = useTheme();

  const [walletBalance, setWalletBalance] = useState(0);
  const [loadingBalance, setLoadingBalance] = useState(true);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [banksList, setBanksList] = useState([]);
  const [selectedBankCode, setSelectedBankCode] = useState('');
  const [selectedBankName, setSelectedBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [resolvingAccount, setResolvingAccount] = useState(false);
  const [resolveError, setResolveError] = useState('');
  const [withdrawSubmitting, setWithdrawSubmitting] = useState(false);

  // 3rd Saturday Schedule Info
  const [windowInfo, setWindowInfo] = useState({
    isOpen: false,
    nextThirdSaturday: 'Loading schedule...',
    daysUntilNext: 0,
    message: '',
  });
  const [loadingWindow, setLoadingWindow] = useState(true);

  useEffect(() => {
    fetchWallet();
    fetchWindowInfo();
    fetchBanks();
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

  const fetchWindowInfo = async () => {
    setLoadingWindow(true);
    try {
      const data = await api.getWithdrawalWindow();
      if (data) setWindowInfo(data);
    } catch (e) {
      console.warn('Could not fetch withdrawal window status', e);
    } finally {
      setLoadingWindow(false);
    }
  };

  const fetchBanks = async () => {
    try {
      const data = await api.getBanksList();
      if (Array.isArray(data) && data.length > 0) {
        setBanksList(data);
      }
    } catch (e) {
      console.warn('Failed to load banks list', e);
    }
  };

  // NUBAN Account Resolution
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
    if (!walletBalance) return;
    const calculated = Math.floor((walletBalance * pct) / 100);
    setWithdrawAmount(String(calculated));
  };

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
    if (!accountName || !selectedBankName || !accountNumber) {
      showToast('Please resolve and confirm your destination bank account first.', 'error');
      return;
    }

    // Check 3rd Saturday window (allow admin override)
    if (!windowInfo.isOpen && user?.role !== 'admin') {
      showToast(
        `Withdrawals are only accepted on the 3rd Saturday of the month. Next window: ${windowInfo.nextThirdSaturday}.`,
        'error'
      );
      return;
    }

    setWithdrawSubmitting(true);
    try {
      const res = await api.requestWithdrawal({
        amount: amt,
        bankName: selectedBankName,
        bankCode: selectedBankCode,
        accountNumber: accountNumber.trim(),
        accountName: accountName.trim(),
      });

      showToast(`Withdrawal of ₦${amt.toLocaleString()} submitted successfully! Admin will process transfer.`, 'success');
      if (res && res.walletBalance !== undefined) {
        setWalletBalance(res.walletBalance);
      } else {
        setWalletBalance((prev) => Math.max(0, prev - amt));
      }
      setTimeout(() => {
        navigate('/expert-dashboard');
      }, 1500);
    } catch (err) {
      showToast(err.message || 'Withdrawal failed. Please try again.', 'error');
    } finally {
      setWithdrawSubmitting(false);
    }
  };

  const isWindowClosed = !windowInfo.isOpen && user?.role !== 'admin';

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
            <History size={14} /> Payout Statements
          </button>
        </div>

        {/* Page Title */}
        <div style={{ marginBottom: '1.5rem' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', color: isDark ? '#f5b942' : '#b47806', fontSize: '0.76rem', fontWeight: 800, fontFamily: 'Plus Jakarta Sans', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.35rem' }}>
            <Sparkles size={13} /> Specialist Atelier Payout
          </div>
          <h1 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.9rem', fontWeight: 900, color: isDark ? '#ffffff' : '#0F172A', margin: 0, lineHeight: 1.2 }}>
            Withdraw Funds
          </h1>
          <p style={{ color: isDark ? '#94a3b8' : '#64748b', fontSize: '0.86rem', marginTop: '0.35rem', marginBottom: 0 }}>
            Authorize direct disbursement of your confirmed appointment earnings into your verified Nigerian bank account.
          </p>
        </div>

        {/* ── 3RD SATURDAY SCHEDULE NOTIFICATION BANNER ── */}
        <div
          style={{
            borderRadius: '18px',
            padding: '1.1rem 1.25rem',
            marginBottom: '1.25rem',
            border: windowInfo.isOpen
              ? '1.5px solid rgba(34,197,94,0.35)'
              : '1.5px solid rgba(234,179,8,0.35)',
            backgroundColor: windowInfo.isOpen
              ? (isDark ? 'rgba(34,197,94,0.1)' : '#f0fdf4')
              : (isDark ? 'rgba(234,179,8,0.1)' : '#fefce8'),
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.85rem',
            boxShadow: isDark ? 'none' : '0 4px 16px rgba(0,0,0,0.03)',
          }}
        >
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              backgroundColor: windowInfo.isOpen ? '#16a34a' : '#ca8a04',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {windowInfo.isOpen ? <CheckCircle size={18} /> : <Calendar size={18} />}
          </div>
          <div>
            <div
              style={{
                fontSize: '0.86rem',
                fontWeight: 800,
                fontFamily: 'Plus Jakarta Sans',
                color: windowInfo.isOpen
                  ? (isDark ? '#34d399' : '#15803d')
                  : (isDark ? '#f5b942' : '#b45309'),
              }}
            >
              {windowInfo.isOpen
                ? '🟢 Withdrawal Window OPEN Today!'
                : '🗓️ Monthly Withdrawal Window: 3rd Saturday'}
            </div>
            <div
              style={{
                fontSize: '0.78rem',
                color: windowInfo.isOpen
                  ? (isDark ? '#a7f3d0' : '#166534')
                  : (isDark ? '#cbd5e1' : '#78350f'),
                marginTop: '0.25rem',
                lineHeight: 1.45,
              }}
            >
              {windowInfo.isOpen
                ? 'Requests submitted today will be processed and disbursed directly to your verified destination bank account.'
                : `Withdrawals open exclusively on the 3rd Saturday of every month. Next Window: ${windowInfo.nextThirdSaturday}${windowInfo.daysUntilNext ? ` (${windowInfo.daysUntilNext} day${windowInfo.daysUntilNext === 1 ? '' : 's'} away)` : ''}.`}
            </div>
          </div>
        </div>

        {/* Current Withdrawable Balance Card */}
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
              <Wallet size={14} /> Withdrawable Balance
            </div>
            <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '2.2rem', fontWeight: 900, color: isDark ? '#ffffff' : '#0F172A', marginTop: '0.25rem' }}>
              {loadingBalance ? '...' : `₦${Number(walletBalance).toLocaleString()}`}
            </div>
            <div style={{ fontSize: '0.74rem', color: isDark ? '#94a3b8' : '#64748b', marginTop: '0.2rem' }}>
              100% verified completed bookings earnings
            </div>
          </div>

          <button
            type="button"
            onClick={() => setWithdrawAmount(String(walletBalance))}
            disabled={walletBalance <= 0}
            style={{
              background: 'rgba(245, 185, 66, 0.18)',
              border: '1.5px solid rgba(245, 185, 66, 0.45)',
              color: isDark ? '#f5b942' : '#b47806',
              padding: '0.6rem 1.15rem',
              borderRadius: '50px',
              fontSize: '0.82rem',
              fontFamily: 'Plus Jakarta Sans',
              fontWeight: 800,
              cursor: walletBalance > 0 ? 'pointer' : 'not-allowed',
              transition: 'all 0.15s ease',
            }}
          >
            Withdraw All (100%)
          </button>
        </div>

        {/* Withdrawal Form Card */}
        <form
          onSubmit={handleSubmit}
          style={{
            background: isDark ? '#151824' : '#ffffff',
            borderRadius: '24px',
            border: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid rgba(0, 0, 0, 0.08)',
            padding: '1.5rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.15rem',
            boxShadow: isDark ? 'none' : '0 4px 20px rgba(0, 0, 0, 0.04)',
          }}
        >
          <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.05rem', fontWeight: 800, color: isDark ? '#ffffff' : '#0F172A', margin: 0 }}>
            Payout Details
          </h3>

          {/* Amount to Withdraw */}
          <div className="app-input-group" style={{ marginBottom: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
              <label className="app-label" style={{ marginBottom: 0 }}>Withdrawal Amount (₦) *</label>
              <div style={{ display: 'flex', gap: '0.35rem' }}>
                {[25, 50, 75, 100].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => handlePresetPercent(pct)}
                    style={{
                      background: isDark ? 'rgba(255, 255, 255, 0.06)' : '#f1f5f9',
                      border: isDark ? '1px solid rgba(255, 255, 255, 0.1)' : '1px solid rgba(0, 0, 0, 0.08)',
                      borderRadius: '8px',
                      padding: '0.2rem 0.45rem',
                      fontSize: '0.7rem',
                      fontWeight: 800,
                      color: isDark ? '#cbd5e1' : '#475569',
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
              max={walletBalance}
              required
              value={withdrawAmount}
              onChange={(e) => setWithdrawAmount(e.target.value)}
              placeholder="Minimum ₦1,000"
              className="app-input"
              style={{
                fontFamily: 'Plus Jakarta Sans',
                fontSize: '1.1rem',
                fontWeight: 800,
                background: isDark ? '#0e111a' : '#f8fafc',
                border: isDark ? '1px solid rgba(255,255,255,0.1)' : '1px solid rgba(0,0,0,0.1)',
                color: isDark ? '#ffffff' : '#0F172A',
              }}
            />
          </div>

          {/* Destination Bank Select */}
          <div className="app-input-group" style={{ marginBottom: 0 }}>
            <label className="app-label">Select Destination Bank *</label>
            <select
              value={selectedBankCode}
              onChange={handleBankChange}
              required
              className="app-input"
              style={{
                fontFamily: 'Plus Jakarta Sans',
                fontSize: '0.9rem',
                fontWeight: 700,
                background: isDark ? '#0e111a' : '#f8fafc',
                border: isDark ? '1px solid rgba(255,255,255,0.1)' : '1px solid rgba(0,0,0,0.1)',
                color: isDark ? '#ffffff' : '#0F172A',
              }}
            >
              <option value="">Select a Nigerian Bank...</option>
              {banksList.map((b, idx) => (
                <option key={`${b.code}-${idx}`} value={b.code}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          {/* 10-Digit NUBAN Account Number */}
          <div className="app-input-group" style={{ marginBottom: 0 }}>
            <label className="app-label">10-Digit NUBAN Account Number *</label>
            <input
              type="text"
              maxLength={10}
              required
              value={accountNumber}
              onChange={handleAccountNumberChange}
              placeholder="0123456789"
              className="app-input"
              style={{
                fontFamily: 'monospace',
                fontSize: '1.15rem',
                fontWeight: 800,
                letterSpacing: '0.08em',
                background: isDark ? '#0e111a' : '#f8fafc',
                border: isDark ? '1px solid rgba(255,255,255,0.1)' : '1px solid rgba(0,0,0,0.1)',
                color: isDark ? '#ffffff' : '#0F172A',
              }}
            />
          </div>

          {/* Live Account Resolution Indicator */}
          {resolvingAccount && (
            <div
              style={{
                background: isDark ? '#0e111a' : '#fffbeb',
                border: '1px dashed rgba(245, 185, 66, 0.4)',
                borderRadius: '12px',
                padding: '0.85rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                fontSize: '0.82rem',
                color: isDark ? '#94a3b8' : '#854d0e',
              }}
            >
              <Clock size={16} className="spin-slow" />
              <span>Resolving official NUBAN account name live via Central Switch...</span>
            </div>
          )}

          {/* Verified Account Name Badge */}
          {accountName && !resolvingAccount && (
            <div
              style={{
                background: isDark ? 'rgba(16, 185, 129, 0.1)' : '#f0fdf4',
                border: '1.5px solid rgba(16, 185, 129, 0.4)',
                borderRadius: '14px',
                padding: '0.85rem 1.15rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
              }}
            >
              <ShieldCheck size={24} color="#10b981" />
              <div>
                <div style={{ fontSize: '0.68rem', color: '#10b981', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Verified Account Beneficiary
                </div>
                <div style={{ fontFamily: 'Plus Jakarta Sans', fontWeight: 900, color: isDark ? '#ffffff' : '#0F172A', fontSize: '1rem', marginTop: '0.1rem' }}>
                  {accountName}
                </div>
              </div>
            </div>
          )}

          {/* Resolution Error */}
          {resolveError && (
            <div
              style={{
                background: isDark ? 'rgba(239,68,68,0.08)' : '#fef2f2',
                border: '1px solid rgba(239,68,68,0.25)',
                borderRadius: '12px',
                padding: '0.75rem 0.95rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                color: '#ef4444',
                fontSize: '0.8rem',
              }}
            >
              <AlertTriangle size={16} />
              <span>{resolveError}</span>
            </div>
          )}

          {/* Security & Processing Info Note */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.74rem', color: isDark ? '#94a3b8' : '#64748b' }}>
            <Info size={14} color="#f5b942" />
            <span>0% platform withdrawal fee. Direct NIP bank transfer processed by authorized banking partners.</span>
          </div>

          {/* Submit Action Button */}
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
              padding: '0.95rem',
              minHeight: '52px',
              borderRadius: '14px',
              backgroundColor: isWindowClosed
                ? (isDark ? '#334155' : '#94a3b8')
                : '#f5b942',
              color: isWindowClosed ? '#94a3b8' : '#0c0e14',
              fontWeight: 900,
              fontSize: '0.96rem',
              border: 'none',
              cursor: isWindowClosed ? 'not-allowed' : 'pointer',
              fontFamily: 'Plus Jakarta Sans',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.45rem',
              boxShadow: isWindowClosed ? 'none' : '0 6px 20px rgba(245, 185, 66, 0.35)',
              transition: 'all 0.15s ease',
            }}
          >
            {isWindowClosed ? (
              <>
                <Lock size={16} />
                <span>Withdrawals Open on 3rd Saturday ({windowInfo.nextThirdSaturday})</span>
              </>
            ) : withdrawSubmitting ? (
              <>
                <div style={{ width: '18px', height: '18px', borderRadius: '50%', border: '2px solid rgba(12,14,20,0.3)', borderTopColor: '#0c0e14', animation: 'spin 0.7s linear infinite' }} />
                <span>Processing Payout Request...</span>
              </>
            ) : (
              <>
                <ArrowUpRight size={17} />
                <span>
                  Authorize ₦{Number(withdrawAmount || 0).toLocaleString()} Payout
                </span>
              </>
            )}
          </button>

          {isWindowClosed && (
            <div style={{ textAlign: 'center', fontSize: '0.74rem', color: isDark ? '#94a3b8' : '#64748b' }}>
              Specialist payouts unlock on the 3rd Saturday of every calendar month.
            </div>
          )}
        </form>

      </div>
    </PageContainer>
  );
};

export default ExpertWithdrawPage;