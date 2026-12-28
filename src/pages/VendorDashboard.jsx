import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Package,
  Plus,
  Edit3,
  Trash2,
  Wallet,
  ShoppingBag,
  Truck,
  CheckCircle2,
  RefreshCw,
  LogOut,
  MapPin,
  ShieldCheck,
  MessageSquare,
  Send,
  Home,
  Box,
  Layers,
  BarChart3,
  BadgeCheck,
  ArrowRight,
  Coins,
  ExternalLink,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { PageContainer } from '../components/common/PageContainer';
import { BottomSheet } from '../components/common/BottomSheet';
import { WithdrawFundsModal } from '../components/common/WithdrawFundsModal';
import { StyleCornerLoader, StyleCornerLoadingOverlay } from '../components/common/StyleCornerLoader';
import { VendorActivationGate, isVendorAccountActivated } from '../components/vendor/VendorActivationGate';
import { VendorAvatarUpload } from '../components/vendor/VendorAvatarUpload';

const getTimeGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
};

export const VendorDashboard = () => {
  const navigate = useNavigate();
  const { user, logout, updateUser, updateProfile, showToast } = useAuth();
  const { isDark } = useTheme();

  const [activatedOverride, setActivatedOverride] = useState(false);
  const isActivated = activatedOverride || isVendorAccountActivated(user);

  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'orders' | 'products' | 'inventory' | 'sales'
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [walletBalance, setWalletBalance] = useState(user?.walletBalance ?? 0);
  const [loading, setLoading] = useState(true);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const [updatingStockId, setUpdatingStockId] = useState(null);
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [navLoading, setNavLoading] = useState({ visible: false, sublabel: '' });

  // Edit Store Sheet
  const [showEditStore, setShowEditStore] = useState(false);
  const [savingStore, setSavingStore] = useState(false);
  const [storeForm, setStoreForm] = useState({
    businessName: user?.businessName || '',
    businessAddress: user?.businessAddress || user?.address || '',
    state: user?.state || '',
    phone: user?.phone || '',
    bio: user?.bio || '',
  });

  // Order Chat Sheet
  const [chatOrder, setChatOrder] = useState(null);
  const [chatText, setChatText] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      const [prods, ords, wal] = await Promise.all([
        api.getVendorProducts().catch(() => []),
        api.getOrders().catch(() => []),
        api.getWalletBalance().catch(() => ({ walletBalance: 0 })),
      ]);
      setProducts(Array.isArray(prods) ? prods : []);
      setOrders(Array.isArray(ords) ? ords : []);
      setWalletBalance(wal?.walletBalance ?? 0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isActivated) {
      loadDashboardData();
    }
  }, [isActivated, loadDashboardData]);

  useEffect(() => {
    if (user) {
      setStoreForm({
        businessName: user.businessName || '',
        businessAddress: user.businessAddress || user.address || '',
        state: user.state || '',
        phone: user.phone || '',
        bio: user.bio || '',
      });
    }
  }, [user]);

  if (!isActivated) {
    return (
      <VendorActivationGate
        onActivated={(u) => {
          setActivatedOverride(true);
          if (u && updateUser) updateUser(u);
        }}
      />
    );
  }

  const openAddProduct = async () => {
    if (navLoading.visible) return;
    setNavLoading({ visible: true, sublabel: 'Opening Product Builder...' });
    await new Promise((r) => setTimeout(r, 1500));
    setNavLoading({ visible: false, sublabel: '' });
    navigate('/vendor-dashboard/product');
  };

  const openEditProduct = async (prod) => {
    if (navLoading.visible) return;
    setNavLoading({ visible: true, sublabel: `Loading ${prod.title || 'Product'}...` });
    await new Promise((r) => setTimeout(r, 1500));
    setNavLoading({ visible: false, sublabel: '' });
    navigate(`/vendor-dashboard/product/${prod._id}`, { state: { product: prod } });
  };

  const handleDeleteProduct = async (prod) => {
    try {
      await api.deleteVendorProduct(prod._id);
      setProducts((prev) => prev.filter((p) => p._id !== prod._id));
      showToast(`"${prod.title}" removed from Store.`, 'accent');
    } catch (err) {
      showToast(err.message || 'Failed to remove item', 'error');
    }
  };

  const handleAdjustStock = async (prod, delta) => {
    const currentStock = Number(prod.stock ?? 20);
    const nextStock = Math.max(0, currentStock + delta);
    setUpdatingStockId(prod._id);
    try {
      const updated = await api.updateVendorProduct(prod._id, { stock: nextStock });
      setProducts((prev) => prev.map((p) => (p._id === prod._id ? { ...p, ...updated, stock: nextStock } : p)));
      showToast(`Stock for "${prod.title}" set to ${nextStock}.`, 'success');
    } catch (err) {
      showToast(err.message || 'Failed to update stock', 'error');
    } finally {
      setUpdatingStockId(null);
    }
  };

  const handleSaveStoreProfile = async (e) => {
    e.preventDefault();
    if (!storeForm.businessName.trim()) {
      showToast('Store name is required.', 'error');
      return;
    }
    setSavingStore(true);
    try {
      await updateProfile({
        businessName: storeForm.businessName.trim(),
        businessAddress: storeForm.businessAddress.trim(),
        address: storeForm.businessAddress.trim(),
        state: storeForm.state.trim(),
        phone: storeForm.phone.trim(),
        bio: storeForm.bio.trim(),
      });
      setShowEditStore(false);
    } catch (err) {
      showToast(err.message || 'Failed to update store info', 'error');
    } finally {
      setSavingStore(false);
    }
  };

  const handleUpdateOrderStage = async (orderId, nextStatus, nextTracking) => {
    setUpdatingOrderId(orderId);
    try {
      const updated = await api.updateOrderTracking(orderId, {
        status: nextStatus,
        trackingStatus: nextTracking,
      });
      setOrders((prev) => prev.map((o) => (o._id === orderId ? updated : o)));
      if (nextStatus === 'delivered') {
        showToast('Order marked delivered & payout credited to your wallet!', 'success');
        const wal = await api.getWalletBalance().catch(() => null);
        if (wal && typeof wal.walletBalance === 'number') setWalletBalance(wal.walletBalance);
      } else {
        showToast(`Order updated to ${nextTracking}.`, 'success');
      }
    } catch (err) {
      showToast(err.message || 'Failed to update order status', 'error');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleSendChatMessage = async (e) => {
    e.preventDefault();
    if (!chatText.trim() || !chatOrder) return;
    setSendingMsg(true);
    try {
      const updatedOrder = await api.addOrderMessage(chatOrder._id, chatText.trim());
      setChatOrder(updatedOrder);
      setOrders((prev) => prev.map((o) => (o._id === updatedOrder._id ? updatedOrder : o)));
      setChatText('');
      showToast('Message sent to buyer!', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to send message', 'error');
    } finally {
      setSendingMsg(false);
    }
  };

  const cardBg = isDark ? '#151824' : '#ffffff';
  const cardBorder = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)';
  const textPrimary = isDark ? '#ffffff' : '#0f172a';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';

  const totalRevenue = orders.reduce((s, o) => s + (Number(o.totalPrice ?? o.price) || 0), 0);
  const escrowHeldAmount = orders
    .filter((o) => !o.escrowReleased && (o.status || '').toLowerCase() !== 'delivered')
    .reduce((s, o) => s + (Number(o.totalPrice ?? o.price) || 0), 0);
  const pendingCount = orders.filter((o) => (o.status || '').toLowerCase() !== 'delivered').length;

  const firstName = user?.firstname || user?.email?.split('@')[0] || 'Vendor';
  const storeTitle = user?.businessName || `${firstName}'s Store`;
  const locationText =
    [user?.businessAddress || user?.address, user?.state].filter(Boolean).join(', ') || 'Store Address Set';

  const navTabs = [
    { id: 'overview', label: 'Overview', icon: Home },
    { id: 'orders', label: 'Orders', icon: Box },
    { id: 'products', label: 'Products', icon: ShoppingBag },
    { id: 'inventory', label: 'Inventory', icon: Layers },
    { id: 'sales', label: 'Sales', icon: BarChart3 },
  ];

  const renderOrderCard = (ord) => {
    const shortId = String(ord._id).slice(-6).toUpperCase();
    const isDelivered =
      (ord.status || '').toLowerCase() === 'delivered' ||
      (ord.trackingStatus || '').toLowerCase() === 'delivered';
    const busy = updatingOrderId === ord._id;

    return (
      <div
        key={ord._id}
        style={{
          background: cardBg,
          border: `1px solid ${cardBorder}`,
          borderRadius: '20px',
          padding: '1.1rem',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
            gap: '0.6rem',
            marginBottom: '0.75rem',
          }}
        >
          <div>
            <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#eab308', letterSpacing: '0.05em' }}>
              ORDER #{shortId} · {ord.trackingStatus || ord.status || 'Order Placed'}
            </span>
            <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.98rem', fontWeight: 800, color: textPrimary, margin: '0.2rem 0' }}>
              {ord.item}
            </h3>
            <p style={{ fontSize: '0.76rem', color: textSecondary, margin: 0 }}>
              Buyer: <strong style={{ color: textPrimary }}>{ord.name}</strong> · {ord.phone}
            </p>
            <p style={{ fontSize: '0.75rem', color: textSecondary, margin: '0.15rem 0 0' }}>📍 {ord.address}</p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.15rem', fontWeight: 900, color: '#eab308' }}>
              ₦{Number(ord.totalPrice ?? ord.price ?? 0).toLocaleString()}
            </div>
            <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#10b981' }}>
              {ord.escrowReleased ? 'Payout Released ✓' : 'Paid Escrow'}
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', borderTop: `1px solid ${cardBorder}`, paddingTop: '0.75rem' }}>
          {!isDelivered && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleUpdateOrderStage(ord._id, 'processing', 'Processing')}
                style={{
                  padding: '0.45rem 0.75rem',
                  borderRadius: '10px',
                  border: `1px solid ${cardBorder}`,
                  background: isDark ? '#1e2230' : '#f1f5f9',
                  color: textPrimary,
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Pack / Process
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleUpdateOrderStage(ord._id, 'shipped', 'In Transit')}
                style={{
                  padding: '0.45rem 0.75rem',
                  borderRadius: '10px',
                  border: '1px solid rgba(59,130,246,0.35)',
                  background: 'rgba(59,130,246,0.12)',
                  color: '#3b82f6',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                }}
              >
                <Truck size={13} /> Ship / Dispatch
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleUpdateOrderStage(ord._id, 'delivered', 'Delivered')}
                style={{
                  padding: '0.45rem 0.85rem',
                  borderRadius: '10px',
                  border: 'none',
                  background: '#10b981',
                  color: '#ffffff',
                  fontSize: '0.74rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                }}
              >
                <CheckCircle2 size={13} /> Mark Delivered
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setChatOrder(ord)}
            style={{
              marginLeft: 'auto',
              padding: '0.45rem 0.8rem',
              borderRadius: '10px',
              border: '1px solid rgba(245,185,66,0.35)',
              background: 'rgba(245,185,66,0.12)',
              color: isDark ? '#f5b942' : '#b45309',
              fontSize: '0.74rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.3rem',
            }}
          >
            <MessageSquare size={13} /> Chat Buyer ({ord.messages?.length || 0})
          </button>
        </div>
      </div>
    );
  };

  return (
    <PageContainer title="Store Vendor Dashboard">
      <div
        style={{
          maxWidth: '920px',
          margin: '0 auto',
          padding: '0.45rem 0 4.5rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.95rem',
        }}
      >
        {/* Top Greeting Row */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
          <div style={{ minWidth: 0 }}>
            <h1
              style={{
                fontFamily: 'Plus Jakarta Sans, sans-serif',
                fontSize: 'clamp(1.38rem, 4.8vw, 1.75rem)',
                fontWeight: 900,
                color: textPrimary,
                margin: '0 0 0.2rem',
                letterSpacing: '-0.025em',
                lineHeight: 1.18,
              }}
            >
              {getTimeGreeting()}, {firstName} 👋
            </h1>
            <p style={{ margin: 0, fontSize: '0.84rem', color: textSecondary, fontWeight: 500 }}>
              Manage your store and track your performance.
            </p>
          </div>

          <button
            type="button"
            onClick={loadDashboardData}
            aria-label="Refresh Store Data"
            title="Refresh"
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '50%',
              background: cardBg,
              border: `1px solid ${cardBorder}`,
              color: textPrimary,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
              boxShadow: isDark ? 'none' : '0 4px 12px rgba(15,23,42,0.05)',
            }}
          >
            <RefreshCw size={15} className={loading ? 'spin' : ''} />
          </button>
        </div>

        {/* Store Identity Card (matches Store Vendor mockup) */}
        <div
          style={{
            background: cardBg,
            borderRadius: '22px',
            border: `1px solid ${cardBorder}`,
            padding: '1rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.8rem',
            boxShadow: isDark ? '0 12px 28px rgba(0,0,0,0.28)' : '0 8px 24px rgba(15,23,42,0.05)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', minWidth: 0, flex: '1 1 220px' }}>
            <VendorAvatarUpload accent="#f5b942" label="Store Profile Picture" />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                <h2
                  style={{
                    fontFamily: 'Plus Jakarta Sans, sans-serif',
                    fontSize: 'clamp(1rem, 3.6vw, 1.24rem)',
                    fontWeight: 900,
                    color: textPrimary,
                    margin: 0,
                    letterSpacing: '-0.015em',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {storeTitle}
                </h2>
                <BadgeCheck size={17} color="#ffffff" fill="#f5b942" style={{ flexShrink: 0 }} />
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  color: textSecondary,
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  marginTop: '0.2rem',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                <MapPin size={12} color="#eab308" style={{ flexShrink: 0 }} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{locationText}</span>
              </div>

              <div style={{ marginTop: '0.45rem' }}>
                <span
                  style={{
                    background: isDark ? 'rgba(16, 185, 129, 0.16)' : '#e7f8ef',
                    border: `1px solid ${isDark ? 'rgba(16, 185, 129, 0.35)' : '#bbf7d0'}`,
                    color: isDark ? '#34d399' : '#047857',
                    fontSize: '0.67rem',
                    fontWeight: 800,
                    padding: '0.22rem 0.62rem',
                    borderRadius: '999px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.28rem',
                  }}
                >
                  <ShieldCheck size={12} /> Verified Store Vendor
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowEditStore(true)}
            style={{
              background: isDark ? 'rgba(255,255,255,0.04)' : '#ffffff',
              color: textPrimary,
              border: `1.5px solid ${cardBorder}`,
              borderRadius: '999px',
              padding: '0.5rem 0.9rem',
              fontFamily: 'Plus Jakarta Sans, sans-serif',
              fontWeight: 800,
              fontSize: '0.76rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              flexShrink: 0,
              WebkitTapHighlightColor: 'transparent',
            }}
          >
            <Edit3 size={13} />
            <span>Edit Store</span>
          </button>
        </div>

        {/* 5-Tab Horizontal Bar (Overview | Orders | Products | Inventory | Sales) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
            gap: '0.3rem',
            background: cardBg,
            padding: '0.32rem',
            borderRadius: '18px',
            border: `1px solid ${cardBorder}`,
            boxShadow: isDark ? 'none' : '0 4px 12px rgba(15,23,42,0.04)',
          }}
        >
          {navTabs.map((tab) => {
            const active = activeTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                style={{
                  padding: '0.56rem 0.2rem',
                  borderRadius: '14px',
                  border: 'none',
                  background: active ? 'linear-gradient(135deg, #f5b942 0%, #eab308 100%)' : 'transparent',
                  color: active ? '#0c0e14' : textSecondary,
                  fontFamily: 'Plus Jakarta Sans, sans-serif',
                  fontWeight: active ? 900 : 700,
                  fontSize: '0.67rem',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.24rem',
                  minWidth: 0,
                  WebkitTapHighlightColor: 'transparent',
                }}
              >
                <Icon size={16} strokeWidth={active ? 2.4 : 2} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>

        {loading ? (
          <StyleCornerLoader size="md" label="StyleCorner" sublabel="Loading Store Vendor Hub" minHeight="32vh" />
        ) : activeTab === 'overview' ? (
          /* Overview Tab — matching Store Vendor Mockup */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            {/* Dark Gold Wallet Hero Card */}
            <div
              className="keep-white"
              style={{
                position: 'relative',
                overflow: 'hidden',
                background: 'linear-gradient(135deg, #20212a 0%, #0f1015 100%)',
                borderRadius: '22px',
                padding: '1.25rem 1.2rem',
                border: '1px solid rgba(245, 185, 66, 0.28)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                boxShadow: '0 16px 34px rgba(15, 23, 42, 0.22)',
              }}
            >
              <div style={{ position: 'relative', zIndex: 2, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.3rem' }}>
                  <span
                    style={{
                      width: '22px',
                      height: '22px',
                      borderRadius: '7px',
                      background: 'rgba(245, 185, 66, 0.16)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Wallet size={13} color="#f5b942" />
                  </span>
                  <span style={{ fontSize: '0.86rem', fontWeight: 700, color: '#e2e8f0' }}>Wallet Balance</span>
                </div>

                <div
                  style={{
                    fontFamily: 'Plus Jakarta Sans, sans-serif',
                    fontSize: 'clamp(1.85rem, 6vw, 2.3rem)',
                    fontWeight: 900,
                    color: '#f5b942',
                    lineHeight: 1.1,
                    marginBottom: '0.4rem',
                  }}
                >
                  ₦{Number(walletBalance).toLocaleString()}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.74rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.95rem' }}>
                  <ShieldCheck size={13} color="#94a3b8" />
                  <span>₦{escrowHeldAmount.toLocaleString()} held in Escrow</span>
                </div>

                <button
                  type="button"
                  onClick={() => setShowWithdrawModal(true)}
                  style={{
                    background: 'rgba(245, 185, 66, 0.14)',
                    border: '1.5px solid #f5b942',
                    color: '#f5b942',
                    borderRadius: '999px',
                    padding: '0.52rem 1.05rem',
                    fontFamily: 'Plus Jakarta Sans, sans-serif',
                    fontWeight: 800,
                    fontSize: '0.78rem',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.38rem',
                    WebkitTapHighlightColor: 'transparent',
                  }}
                >
                  <span>Withdraw Earnings</span>
                  <ArrowRight size={14} />
                </button>
              </div>

              {/* Stylized Gold Wallet Illustration */}
              <div style={{ position: 'relative', zIndex: 1, flexShrink: 0, width: 'clamp(88px, 24vw, 128px)', opacity: 0.96 }}>
                <svg viewBox="0 0 120 110" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ width: '100%', height: 'auto', display: 'block' }}>
                  <path d="M22 24L88 8L96 34L26 42L22 24Z" fill="#f5b942" />
                  <path d="M34 30L96 18L102 38L34 46V30Z" fill="#fbbf24" />
                  <rect x="12" y="28" width="90" height="66" rx="16" fill="#272936" stroke="rgba(255,255,255,0.12)" strokeWidth="2" />
                  <rect x="74" y="49" width="32" height="22" rx="11" fill="#181a22" stroke="#f5b942" strokeWidth="2" />
                  <circle cx="85" cy="60" r="4.5" fill="#f5b942" />
                </svg>
              </div>
            </div>

            {/* 2-Column Metrics Row: Store Orders | Gross Sales */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <button
                type="button"
                onClick={() => setActiveTab('orders')}
                style={{
                  position: 'relative',
                  overflow: 'hidden',
                  textAlign: 'left',
                  background: cardBg,
                  border: `1px solid ${cardBorder}`,
                  borderRadius: '20px',
                  padding: '1rem',
                  cursor: 'pointer',
                  boxShadow: isDark ? 'none' : '0 4px 16px rgba(15,23,42,0.04)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.45rem' }}>
                  <ShoppingBag size={16} color="#eab308" />
                  <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.8rem', fontWeight: 800, color: textPrimary }}>
                    Store Orders
                  </span>
                </div>
                <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.65rem', fontWeight: 900, color: textPrimary, lineHeight: 1.1 }}>
                  {orders.length}
                </div>
                <span style={{ fontSize: '0.7rem', color: textSecondary, fontWeight: 600 }}>
                  {pendingCount} active to fulfill
                </span>
                <ShoppingBag
                  size={44}
                  color="#eab308"
                  style={{ position: 'absolute', right: '10px', bottom: '8px', opacity: 0.12, pointerEvents: 'none' }}
                />
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('sales')}
                style={{
                  position: 'relative',
                  overflow: 'hidden',
                  textAlign: 'left',
                  background: cardBg,
                  border: `1px solid ${cardBorder}`,
                  borderRadius: '20px',
                  padding: '1rem',
                  cursor: 'pointer',
                  boxShadow: isDark ? 'none' : '0 4px 16px rgba(15,23,42,0.04)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.45rem' }}>
                  <Coins size={16} color="#eab308" />
                  <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.8rem', fontWeight: 800, color: textPrimary }}>
                    Gross Sales
                  </span>
                </div>
                <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.55rem', fontWeight: 900, color: textPrimary, lineHeight: 1.1 }}>
                  ₦{totalRevenue.toLocaleString()}
                </div>
                <span style={{ fontSize: '0.7rem', color: textSecondary, fontWeight: 600 }}>
                  Total sales from your store
                </span>
                <svg
                  viewBox="0 0 160 40"
                  preserveAspectRatio="none"
                  style={{ position: 'absolute', left: 0, right: 0, bottom: 0, width: '100%', height: '26px', opacity: 0.25, pointerEvents: 'none' }}
                >
                  <path d="M0 32 Q 55 38 95 20 T 160 6 L 160 40 L 0 40 Z" fill="#f5b942" />
                </svg>
              </button>
            </div>

            {/* Horizontal My Products Strip */}
            <div
              style={{
                background: cardBg,
                border: `1px solid ${cardBorder}`,
                borderRadius: '20px',
                padding: '0.95rem 1.05rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                boxShadow: isDark ? 'none' : '0 4px 16px rgba(15,23,42,0.04)',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.38rem', marginBottom: '0.28rem' }}>
                  <Box size={15} color="#eab308" />
                  <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.82rem', fontWeight: 800, color: textPrimary }}>
                    My Products
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem' }}>
                  <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.5rem', fontWeight: 900, color: textPrimary }}>
                    {products.length}
                  </span>
                  <span style={{ fontSize: '0.74rem', color: textSecondary, fontWeight: 600 }}>Live in Store</span>
                </div>
              </div>

              <button
                type="button"
                onClick={openAddProduct}
                style={{
                  background: isDark ? 'rgba(245,185,66,0.14)' : '#fff8e6',
                  color: isDark ? '#f5b942' : '#0f172a',
                  border: '1.5px solid rgba(245, 185, 66, 0.55)',
                  borderRadius: '999px',
                  padding: '0.55rem 1rem',
                  fontFamily: 'Plus Jakarta Sans, sans-serif',
                  fontWeight: 800,
                  fontSize: '0.78rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  flexShrink: 0,
                  WebkitTapHighlightColor: 'transparent',
                }}
              >
                <span>Add Product</span>
                <Plus size={14} strokeWidth={2.5} />
              </button>
            </div>

            {/* Recent Store Orders / Empty State Card */}
            {orders.length === 0 ? (
              <div
                style={{
                  background: cardBg,
                  border: `1px solid ${cardBorder}`,
                  borderRadius: '22px',
                  padding: '2.2rem 1.25rem',
                  textAlign: 'center',
                  boxShadow: isDark ? 'none' : '0 8px 24px rgba(15,23,42,0.04)',
                }}
              >
                <div
                  style={{
                    width: '64px',
                    height: '64px',
                    margin: '0 auto 0.75rem',
                    borderRadius: '18px',
                    background: isDark ? 'rgba(245,185,66,0.12)' : 'rgba(245,185,66,0.14)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Box size={34} color="#eab308" />
                </div>

                <h3
                  style={{
                    fontFamily: 'Plus Jakarta Sans, sans-serif',
                    fontSize: '1.1rem',
                    fontWeight: 900,
                    color: textPrimary,
                    margin: '0 0 0.35rem',
                  }}
                >
                  No Store Orders Yet
                </h3>
                <p style={{ fontSize: '0.82rem', color: textSecondary, maxWidth: '320px', margin: '0 auto 1.15rem', lineHeight: 1.5 }}>
                  Paid orders containing your store products will appear here.
                </p>

                <button
                  type="button"
                  onClick={() => setActiveTab('products')}
                  style={{
                    background: isDark ? 'rgba(245,185,66,0.14)' : '#fffaf0',
                    color: isDark ? '#f5b942' : '#0f172a',
                    border: '1.5px solid rgba(245, 185, 66, 0.55)',
                    borderRadius: '999px',
                    padding: '0.62rem 1.25rem',
                    fontFamily: 'Plus Jakarta Sans, sans-serif',
                    fontWeight: 800,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.38rem',
                  }}
                >
                  <span>View My Product</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.96rem', fontWeight: 900, color: textPrimary, margin: 0 }}>
                    Recent Store Orders ({orders.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab('orders')}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#eab308',
                      fontWeight: 800,
                      fontSize: '0.78rem',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                    }}
                  >
                    <span>View All</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
                {orders.slice(0, 3).map(renderOrderCard)}
              </div>
            )}
          </div>
        ) : activeTab === 'orders' ? (
          /* Orders Tab */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {orders.length === 0 ? (
              <div style={{ background: cardBg, border: `1px solid ${cardBorder}`, borderRadius: '20px', padding: '2.5rem 1.25rem', textAlign: 'center', color: textSecondary }}>
                <ShoppingBag size={36} color="#eab308" style={{ opacity: 0.75, marginBottom: '0.6rem' }} />
                <h3 style={{ fontFamily: 'Plus Jakarta Sans', color: textPrimary, margin: '0 0 0.3rem', fontSize: '1.05rem' }}>
                  No Store Orders Yet
                </h3>
                <p style={{ margin: 0, fontSize: '0.82rem' }}>
                  Paid orders containing your Store products appear exclusively here — never mixed with Admin or other Vendors.
                </p>
              </div>
            ) : (
              orders.map(renderOrderCard)
            )}
          </div>
        ) : activeTab === 'products' ? (
          /* Products Tab */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem' }}>
              <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1rem', fontWeight: 900, color: textPrimary, margin: 0 }}>
                Live Store Products ({products.length})
              </h3>
              <button
                type="button"
                onClick={openAddProduct}
                style={{
                  background: 'linear-gradient(135deg, #f5b942 0%, #eab308 100%)',
                  color: '#0c0e14',
                  border: 'none',
                  borderRadius: '999px',
                  padding: '0.52rem 0.95rem',
                  fontWeight: 900,
                  fontSize: '0.78rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                }}
              >
                <Plus size={14} /> Add Product
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: '0.85rem' }}>
              {products.length === 0 ? (
                <div style={{ gridColumn: '1 / -1', background: cardBg, border: `1px solid ${cardBorder}`, borderRadius: '20px', padding: '2.5rem 1.25rem', textAlign: 'center', color: textSecondary }}>
                  <Package size={36} color="#eab308" style={{ opacity: 0.75, marginBottom: '0.6rem' }} />
                  <h3 style={{ fontFamily: 'Plus Jakarta Sans', color: textPrimary, margin: '0 0 0.3rem', fontSize: '1.05rem' }}>
                    Your Store Catalog is Empty
                  </h3>
                  <p style={{ margin: '0 0 1rem', fontSize: '0.82rem' }}>
                    Post hair essentials, snacks, beauty kits, or tools — customers see them on Store with your verified vendor badge.
                  </p>
                  <button
                    type="button"
                    onClick={openAddProduct}
                    style={{ background: '#f5b942', color: '#0c0e14', border: 'none', borderRadius: '999px', padding: '0.65rem 1.15rem', fontWeight: 900, cursor: 'pointer' }}
                  >
                    + Post Your First Store Item
                  </button>
                </div>
              ) : (
                products.map((p) => (
                  <div key={p._id} style={{ background: cardBg, border: `1px solid ${cardBorder}`, borderRadius: '18px', padding: '0.8rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <div style={{ height: '140px', borderRadius: '12px', overflow: 'hidden', background: '#0e111a' }}>
                      <img src={p.image} alt={p.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    </div>
                    <div style={{ fontSize: '0.66rem', fontWeight: 800, color: '#eab308', textTransform: 'uppercase' }}>
                      {p.category} · Stock: {p.stock ?? 20}
                    </div>
                    <h4 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.92rem', fontWeight: 800, color: textPrimary, margin: 0 }}>
                      {p.title}
                    </h4>
                    <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1rem', fontWeight: 900, color: '#eab308' }}>
                      ₦{Number(p.price).toLocaleString()}
                    </div>
                    <div style={{ display: 'flex', gap: '0.45rem', marginTop: 'auto', paddingTop: '0.35rem' }}>
                      <button
                        type="button"
                        onClick={() => openEditProduct(p)}
                        style={{
                          flex: 1,
                          padding: '0.45rem',
                          borderRadius: '10px',
                          border: `1px solid ${cardBorder}`,
                          background: 'transparent',
                          color: textPrimary,
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.25rem',
                        }}
                      >
                        <Edit3 size={13} /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate(`/product/${p._id}`)}
                        style={{
                          padding: '0.45rem 0.6rem',
                          borderRadius: '10px',
                          border: `1px solid ${cardBorder}`,
                          background: 'transparent',
                          color: textSecondary,
                          cursor: 'pointer',
                        }}
                        aria-label="View in Store"
                        title="View in Store"
                      >
                        <ExternalLink size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(p)}
                        style={{
                          padding: '0.45rem 0.6rem',
                          borderRadius: '10px',
                          border: '1px solid rgba(239,68,68,0.3)',
                          background: 'rgba(239,68,68,0.08)',
                          color: '#ef4444',
                          cursor: 'pointer',
                        }}
                        aria-label="Delete item"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : activeTab === 'inventory' ? (
          /* Inventory Tab — Quick Stock Tracking */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1rem', fontWeight: 900, color: textPrimary, margin: 0 }}>
                Stock &amp; Inventory Manager ({products.length})
              </h3>
              <button
                type="button"
                onClick={openAddProduct}
                style={{
                  background: 'rgba(245,185,66,0.14)',
                  border: '1px solid rgba(245,185,66,0.45)',
                  color: isDark ? '#f5b942' : '#b45309',
                  borderRadius: '999px',
                  padding: '0.42rem 0.85rem',
                  fontSize: '0.75rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                + New SKU
              </button>
            </div>

            {products.length === 0 ? (
              <div style={{ background: cardBg, border: `1px solid ${cardBorder}`, borderRadius: '20px', padding: '2rem', textAlign: 'center', color: textSecondary }}>
                No inventory items added yet.
              </div>
            ) : (
              products.map((p) => {
                const stockCount = Number(p.stock ?? 20);
                const stockBusy = updatingStockId === p._id;
                const stockColor = stockCount <= 0 ? '#ef4444' : stockCount <= 5 ? '#f59e0b' : '#10b981';
                const stockLabel = stockCount <= 0 ? 'Out of Stock' : stockCount <= 5 ? 'Low Stock' : 'In Stock';

                return (
                  <div
                    key={p._id}
                    style={{
                      background: cardBg,
                      border: `1px solid ${cardBorder}`,
                      borderRadius: '18px',
                      padding: '0.85rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '0.75rem',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0, flex: '1 1 200px' }}>
                      <img
                        src={p.image}
                        alt={p.title}
                        style={{ width: '52px', height: '52px', borderRadius: '12px', objectFit: 'cover', flexShrink: 0 }}
                      />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '0.88rem', fontWeight: 800, color: textPrimary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {p.title}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginTop: '0.18rem' }}>
                          <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#eab308' }}>₦{Number(p.price).toLocaleString()}</span>
                          <span
                            style={{
                              fontSize: '0.66rem',
                              fontWeight: 800,
                              color: stockColor,
                              background: `${stockColor}18`,
                              padding: '0.12rem 0.5rem',
                              borderRadius: '999px',
                            }}
                          >
                            {stockLabel}: {stockCount}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <button
                        type="button"
                        disabled={stockBusy || stockCount <= 0}
                        onClick={() => handleAdjustStock(p, -1)}
                        style={{
                          padding: '0.4rem 0.7rem',
                          borderRadius: '10px',
                          border: `1px solid ${cardBorder}`,
                          background: isDark ? '#1e2230' : '#f8fafc',
                          color: textPrimary,
                          fontWeight: 800,
                          fontSize: '0.76rem',
                          cursor: 'pointer',
                        }}
                      >
                        -1
                      </button>
                      <button
                        type="button"
                        disabled={stockBusy}
                        onClick={() => handleAdjustStock(p, 5)}
                        style={{
                          padding: '0.4rem 0.75rem',
                          borderRadius: '10px',
                          border: '1px solid rgba(16,185,129,0.35)',
                          background: 'rgba(16,185,129,0.12)',
                          color: '#10b981',
                          fontWeight: 800,
                          fontSize: '0.76rem',
                          cursor: 'pointer',
                        }}
                      >
                        +5 Restock
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditProduct(p)}
                        style={{
                          padding: '0.4rem 0.65rem',
                          borderRadius: '10px',
                          border: `1px solid ${cardBorder}`,
                          background: 'transparent',
                          color: textPrimary,
                          cursor: 'pointer',
                        }}
                        aria-label="Edit Product"
                      >
                        <Edit3 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          /* Sales & Payouts Tab */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div
              className="keep-white"
              style={{
                background: 'linear-gradient(135deg, #20212a 0%, #0f1015 100%)',
                borderRadius: '22px',
                padding: '1.25rem',
                border: '1px solid rgba(245,185,66,0.28)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '1rem',
              }}
            >
              <div>
                <div style={{ fontSize: '0.78rem', color: '#cbd5e1', fontWeight: 700 }}>Available for Withdrawal</div>
                <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '2rem', fontWeight: 900, color: '#f5b942', margin: '0.25rem 0' }}>
                  ₦{Number(walletBalance).toLocaleString()}
                </div>
                <div style={{ fontSize: '0.74rem', color: '#34d399', fontWeight: 700 }}>
                  🛡️ ₦{escrowHeldAmount.toLocaleString()} in Escrow · Gross Sales: ₦{totalRevenue.toLocaleString()}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowWithdrawModal(true)}
                style={{
                  background: 'linear-gradient(135deg, #f5b942 0%, #eab308 100%)',
                  color: '#0c0e14',
                  border: 'none',
                  borderRadius: '999px',
                  padding: '0.68rem 1.15rem',
                  fontWeight: 900,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                <span>Withdraw Earnings</span>
                <ArrowRight size={14} />
              </button>
            </div>

            <div style={{ background: cardBg, border: `1px solid ${cardBorder}`, borderRadius: '20px', padding: '1rem' }}>
              <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.95rem', fontWeight: 800, color: textPrimary, margin: '0 0 0.75rem' }}>
                Store Payout Ledger
              </h3>
              {orders.length === 0 ? (
                <p style={{ margin: 0, fontSize: '0.8rem', color: textSecondary }}>
                  No store sales recorded yet. Orders paid by buyers will show their escrow status and release amount here.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                  {orders.map((ord) => (
                    <div
                      key={ord._id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '0.65rem 0.75rem',
                        borderRadius: '12px',
                        border: `1px solid ${cardBorder}`,
                        gap: '0.5rem',
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '0.82rem', fontWeight: 800, color: textPrimary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {ord.item}
                        </div>
                        <div style={{ fontSize: '0.7rem', color: textSecondary }}>
                          #{String(ord._id).slice(-6).toUpperCase()} · {ord.name}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        <div style={{ fontSize: '0.86rem', fontWeight: 900, color: '#eab308' }}>
                          ₦{Number(ord.totalPrice ?? ord.price ?? 0).toLocaleString()}
                        </div>
                        <div style={{ fontSize: '0.66rem', fontWeight: 800, color: ord.escrowReleased ? '#10b981' : '#f59e0b' }}>
                          {ord.escrowReleased ? 'Credited ✓' : 'In Escrow'}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={logout}
          style={{
            marginTop: '0.25rem',
            padding: '0.75rem',
            borderRadius: '14px',
            background: cardBg,
            border: `1px solid ${cardBorder}`,
            color: textSecondary,
            fontWeight: 700,
            fontSize: '0.84rem',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.4rem',
          }}
        >
          <LogOut size={15} /> Sign Out
        </button>
      </div>

      {/* Edit Store Details Bottom Sheet */}
      <BottomSheet isOpen={showEditStore} onClose={() => setShowEditStore(false)} title="Edit Store Profile">
        <form onSubmit={handleSaveStoreProfile} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', paddingBottom: '1rem' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 800, color: textSecondary, marginBottom: '0.3rem' }}>
              Store Name *
            </label>
            <input
              type="text"
              className="app-input"
              value={storeForm.businessName}
              onChange={(e) => setStoreForm((p) => ({ ...p, businessName: e.target.value }))}
              placeholder="e.g. Berry Store"
              required
              style={{ fontSize: '16px' }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 800, color: textSecondary, marginBottom: '0.3rem' }}>
                State
              </label>
              <input
                type="text"
                className="app-input"
                value={storeForm.state}
                onChange={(e) => setStoreForm((p) => ({ ...p, state: e.target.value }))}
                placeholder="e.g. Oyo"
                style={{ fontSize: '16px' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 800, color: textSecondary, marginBottom: '0.3rem' }}>
                Phone Number
              </label>
              <input
                type="tel"
                className="app-input"
                value={storeForm.phone}
                onChange={(e) => setStoreForm((p) => ({ ...p, phone: e.target.value }))}
                placeholder="080..."
                style={{ fontSize: '16px' }}
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 800, color: textSecondary, marginBottom: '0.3rem' }}>
              Store Address
            </label>
            <input
              type="text"
              className="app-input"
              value={storeForm.businessAddress}
              onChange={(e) => setStoreForm((p) => ({ ...p, businessAddress: e.target.value }))}
              placeholder="e.g. Leadcity, Ibadan"
              style={{ fontSize: '16px' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 800, color: textSecondary, marginBottom: '0.3rem' }}>
              Store Bio
            </label>
            <textarea
              rows={3}
              className="app-input"
              value={storeForm.bio}
              onChange={(e) => setStoreForm((p) => ({ ...p, bio: e.target.value }))}
              placeholder="Tell buyers what your store specializes in..."
              style={{ fontSize: '16px', resize: 'vertical' }}
            />
          </div>

          <button type="submit" disabled={savingStore} className="app-btn app-btn-accent" style={{ marginTop: '0.25rem' }}>
            {savingStore ? 'Saving Changes...' : 'Save Store Profile'}
          </button>
        </form>
      </BottomSheet>

      {/* Buyer Message Sheet */}
      <BottomSheet
        isOpen={!!chatOrder}
        onClose={() => setChatOrder(null)}
        title={chatOrder ? `Order #${String(chatOrder._id).slice(-6).toUpperCase()} Chat` : 'Chat'}
      >
        {chatOrder && (
          <div style={{ paddingBottom: '1rem' }}>
            <div style={{ maxHeight: '240px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.55rem', marginBottom: '0.85rem' }}>
              {!chatOrder.messages || chatOrder.messages.length === 0 ? (
                <p style={{ textAlign: 'center', color: textSecondary, fontSize: '0.8rem' }}>
                  No messages yet. Message {chatOrder.name} below.
                </p>
              ) : (
                chatOrder.messages.map((m, i) => (
                  <div
                    key={i}
                    style={{
                      alignSelf: m.senderRole === 'vendor' ? 'flex-end' : 'flex-start',
                      background: m.senderRole === 'vendor' ? '#f5b942' : isDark ? '#1e2230' : '#f1f5f9',
                      color: m.senderRole === 'vendor' ? '#0c0e14' : textPrimary,
                      padding: '0.55rem 0.85rem',
                      borderRadius: '14px',
                      maxWidth: '82%',
                      fontSize: '0.82rem',
                    }}
                  >
                    <div style={{ fontSize: '0.68rem', fontWeight: 800, opacity: 0.75 }}>{m.sender}</div>
                    <div>{m.text}</div>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={handleSendChatMessage} style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Write a dispatch update..."
                className="app-input"
                style={{ flex: 1, fontSize: '16px' }}
              />
              <button type="submit" disabled={sendingMsg || !chatText.trim()} className="app-btn app-btn-accent" style={{ width: 'auto', padding: '0 1rem' }}>
                <Send size={15} />
              </button>
            </form>
          </div>
        )}
      </BottomSheet>

      <WithdrawFundsModal
        isOpen={showWithdrawModal}
        onClose={() => setShowWithdrawModal(false)}
        walletBalance={walletBalance}
        onSuccess={(newBal) => setWalletBalance(newBal)}
      />

      <StyleCornerLoadingOverlay
        visible={navLoading.visible}
        label="StyleCorner"
        sublabel={navLoading.sublabel}
        durationMs={1500}
      />
    </PageContainer>
  );
};
