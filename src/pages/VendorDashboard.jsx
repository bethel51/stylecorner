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
  Share2,
  Layers,
  BarChart3,
  BadgeCheck,
  ArrowUpRight,
  ExternalLink,
  Store,
  Box,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { PageContainer } from '../components/common/PageContainer';
import { BottomSheet } from '../components/common/BottomSheet';
import { StyleCornerLoader, StyleCornerLoadingOverlay } from '../components/common/StyleCornerLoader';
import { VendorActivationGate, isVendorAccountActivated } from '../components/vendor/VendorActivationGate';
import { VendorAvatarUpload } from '../components/vendor/VendorAvatarUpload';
import { DashboardAssistantCard } from '../components/common/DashboardAssistantCard';

const getTimeGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
};

export const VendorDashboard = () => {
  const navigate = useNavigate();
  const { user, logout, updateUser, updateProfile, showToast } = useAuth();
  const { isDark } = useTheme();

  const [activatedOverride, setActivatedOverride] = useState(false);
  const isActivated = activatedOverride || isVendorAccountActivated(user);

  const [activeTab, setActiveTab] = useState('orders'); // 'orders' | 'catalog' | 'stock' | 'payouts'
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [walletBalance, setWalletBalance] = useState(user?.walletBalance ?? 0);
  const [loading, setLoading] = useState(true);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const [updatingStockId, setUpdatingStockId] = useState(null);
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

  const navigateWithLoader = async (path, sublabel, state = undefined) => {
    if (navLoading.visible) return;
    setNavLoading({ visible: true, sublabel });
    await new Promise((r) => setTimeout(r, 1500));
    setNavLoading({ visible: false, sublabel: '' });
    navigate(path, state ? { state } : undefined);
  };

  const openAddProduct = () => navigateWithLoader('/vendor-dashboard/product', 'Opening Product Studio...');
  const openEditProduct = (prod) =>
    navigateWithLoader(`/vendor-dashboard/product/${prod._id}`, `Loading ${prod.title || 'Product'}...`, { product: prod });
  const openWithdrawPage = () => navigateWithLoader('/withdraw', 'Opening Instant Payouts...');
  const openStorefront = () => vendorId && navigateWithLoader(`/vendor/${vendorId}`, 'Opening Public Storefront...');

  const vendorId = user?._id || user?.id;

  const handleShareStore = async () => {
    if (!vendorId) return;
    const storeUrl = `${window.location.origin}/vendor/${vendorId}`;
    const storeTitle = user?.businessName || `${user?.firstname || 'Boutique'}'s Store`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${storeTitle} · StyleCorner`,
          text: `Shop curated products from ${storeTitle} on StyleCorner`,
          url: storeUrl,
        });
        return;
      } catch {
        // Fallback to clipboard copy
      }
    }
    try {
      await navigator.clipboard.writeText(storeUrl);
      showToast('Storefront link copied to clipboard!', 'accent');
    } catch {
      showToast('Unable to copy link on this device.', 'info');
    }
  };

  const handleDeleteProduct = async (prod) => {
    try {
      await api.deleteVendorProduct(prod._id);
      setProducts((prev) => prev.filter((p) => p._id !== prod._id));
      showToast(`"${prod.title}" removed from catalog.`, 'accent');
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
      showToast(`Stock for "${prod.title}" updated to ${nextStock}.`, 'success');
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
        showToast('Order delivered & escrow payout released to your wallet!', 'success');
        const wal = await api.getWalletBalance().catch(() => null);
        if (wal && typeof wal.walletBalance === 'number') setWalletBalance(wal.walletBalance);
      } else {
        showToast(`Order moved to "${nextTracking}".`, 'success');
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

  const cardSurface = isDark ? '#141724' : '#ffffff';
  const subtleSurface = isDark ? 'rgba(255,255,255,0.035)' : '#f8fafc';
  const hairline = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
  const cardShadow = isDark
    ? '0 14px 32px -12px rgba(0, 0, 0, 0.55)'
    : '0 10px 28px -12px rgba(15, 23, 42, 0.08)';
  const textPrimary = isDark ? '#f8fafc' : '#0f172a';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';
  const champagne = '#d4af37';
  const champagneText = isDark ? '#f5b942' : '#9a6b07';

  const totalRevenue = orders.reduce((s, o) => s + (Number(o.totalPrice ?? o.price) || 0), 0);
  const escrowHeldAmount = orders
    .filter((o) => !o.escrowReleased && (o.status || '').toLowerCase() !== 'delivered')
    .reduce((s, o) => s + (Number(o.totalPrice ?? o.price) || 0), 0);
  const pendingCount = orders.filter((o) => (o.status || '').toLowerCase() !== 'delivered').length;
  const lowStockCount = products.filter((p) => Number(p.stock ?? 20) <= 5).length;

  const firstName = user?.firstname || user?.email?.split('@')[0] || 'Merchant';
  const storeName = user?.businessName || `${firstName}'s Boutique`;
  const locationText =
    [user?.businessAddress || user?.address, user?.state].filter(Boolean).join(', ') || 'Store Location Not Set';

  const tabs = [
    { id: 'orders', label: 'Orders', badge: orders.length, icon: ShoppingBag },
    { id: 'catalog', label: 'Catalog', badge: products.length, icon: Package },
    { id: 'stock', label: 'Stock', badge: lowStockCount > 0 ? `${lowStockCount} low` : undefined, icon: Layers },
    { id: 'payouts', label: 'Payouts', icon: BarChart3 },
  ];

  const getOrderStageColor = (order) => {
    const t = (order.trackingStatus || order.status || '').toLowerCase();
    if (t === 'delivered') return { color: '#10b981', bg: 'rgba(16,185,129,0.12)' };
    if (t.includes('transit') || t === 'shipped') return { color: '#3b82f6', bg: 'rgba(59,130,246,0.12)' };
    if (t === 'processing') return { color: '#f59e0b', bg: 'rgba(245,158,11,0.12)' };
    return { color: champagneText, bg: 'rgba(212,175,55,0.14)' };
  };

  return (
    <PageContainer title="Store Merchant Hub">
      <div
        style={{
          maxWidth: '920px',
          margin: '0 auto',
          padding: '0.5rem 0 calc(5.5rem + env(safe-area-inset-bottom, 0px))',
          display: 'flex',
          flexDirection: 'column',
          gap: '1.1rem',
        }}
      >
        {/* ── 1. Atelier Merchant Identity Card ── */}
        <section
          style={{
            background: cardSurface,
            borderRadius: '24px',
            border: `1px solid ${isDark ? 'rgba(212,175,55,0.2)' : hairline}`,
            boxShadow: cardShadow,
            padding: '1.2rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '1rem',
          }}
        >
          {/* Top Utility Row */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
              <span
                style={{
                  background: isDark ? 'rgba(212,175,55,0.14)' : 'rgba(212,175,55,0.15)',
                  color: champagneText,
                  border: '1px solid rgba(212,175,55,0.3)',
                  borderRadius: '999px',
                  padding: '0.24rem 0.68rem',
                  fontSize: '0.67rem',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.28rem',
                }}
              >
                <ShieldCheck size={12} /> Verified Store Merchant
              </span>
              <span
                style={{
                  background: 'rgba(16,185,129,0.12)',
                  color: isDark ? '#34d399' : '#047857',
                  border: '1px solid rgba(16,185,129,0.26)',
                  borderRadius: '999px',
                  padding: '0.24rem 0.65rem',
                  fontSize: '0.67rem',
                  fontWeight: 800,
                }}
              >
                Store Open
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <button
                type="button"
                onClick={handleShareStore}
                style={{
                  background: subtleSurface,
                  border: `1px solid ${hairline}`,
                  color: textPrimary,
                  borderRadius: '999px',
                  padding: '0.32rem 0.72rem',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.28rem',
                }}
              >
                <Share2 size={12} color={champagneText} />
                <span>Share</span>
              </button>
              <button
                type="button"
                onClick={() => setShowEditStore(true)}
                style={{
                  background: subtleSurface,
                  border: `1px solid ${hairline}`,
                  color: textPrimary,
                  borderRadius: '999px',
                  padding: '0.32rem 0.72rem',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.28rem',
                }}
              >
                <Edit3 size={12} color={champagneText} />
                <span>Edit Store</span>
              </button>
              <button
                type="button"
                onClick={loadDashboardData}
                aria-label="Refresh Store Dashboard"
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  background: subtleSurface,
                  border: `1px solid ${hairline}`,
                  color: textSecondary,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <RefreshCw size={13} className={loading ? 'spin' : ''} />
              </button>
            </div>
          </div>

          {/* Identity Row */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.9rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', minWidth: 0, flex: '1 1 240px' }}>
              <VendorAvatarUpload accent={champagne} label="Store Logo" />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 600, color: textSecondary, marginBottom: '0.12rem' }}>
                  {getTimeGreeting()}, {firstName}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.38rem' }}>
                  <h1
                    style={{
                      fontFamily: 'var(--font-heading, Plus Jakarta Sans, sans-serif)',
                      fontSize: 'clamp(1.22rem, 4vw, 1.5rem)',
                      fontWeight: 900,
                      color: textPrimary,
                      margin: 0,
                      letterSpacing: '-0.02em',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {storeName}
                  </h1>
                  <BadgeCheck size={17} color="#ffffff" fill={champagne} style={{ flexShrink: 0 }} />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.32rem', color: textSecondary, fontSize: '0.76rem', marginTop: '0.22rem' }}>
                  <MapPin size={12} color={champagne} style={{ flexShrink: 0 }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{locationText}</span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', flex: '1 1 260px', width: '100%' }}>
              <button
                type="button"
                onClick={openAddProduct}
                style={{
                  flex: '1 1 150px',
                  background: 'linear-gradient(135deg, #f5b942 0%, #d4af37 100%)',
                  color: '#0c0e14',
                  border: 'none',
                  borderRadius: '14px',
                  padding: '0.74rem 0.95rem',
                  fontFamily: 'Plus Jakarta Sans, sans-serif',
                  fontWeight: 900,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.38rem',
                  boxShadow: '0 8px 20px rgba(212,175,55,0.24)',
                }}
              >
                <Plus size={15} strokeWidth={2.6} />
                <span>Add Product</span>
              </button>
              <button
                type="button"
                onClick={openStorefront}
                style={{
                  flex: '0 1 auto',
                  background: subtleSurface,
                  color: textPrimary,
                  border: `1px solid ${hairline}`,
                  borderRadius: '14px',
                  padding: '0.74rem 0.95rem',
                  fontFamily: 'Plus Jakarta Sans, sans-serif',
                  fontWeight: 800,
                  fontSize: '0.8rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.35rem',
                }}
              >
                <Store size={14} color={champagneText} />
                <span>Storefront</span>
                <ExternalLink size={12} color={textSecondary} />
              </button>
            </div>
          </div>
        </section>

        {/* ── Clickable Warm Store Message (disappears on click & switches to exact tab/page) ── */}
        <DashboardAssistantCard
          mode="greeting"
          role="vendor"
          metrics={{
            pendingOrders: pendingCount,
            lowStockCount,
            productsCount: products.length,
            walletBalance,
          }}
          onAction={(item) => {
            if (item?.tab) {
              setActiveTab(item.tab);
              window.setTimeout(() => {
                document.getElementById('vendor-workspace-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }, 80);
            }
          }}
        />

        {/* ── 2. Merchant Financial Wallet Card ── */}
        <section>
          {/* Obsidian Atelier Wallet & Escrow Card */}
          <div
            className="keep-white"
            style={{
              background: 'linear-gradient(135deg, #11131b 0%, #1b1f2e 100%)',
              borderRadius: '22px',
              padding: '1.2rem',
              border: '1px solid rgba(212,175,55,0.28)',
              color: '#ffffff',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '0.9rem',
              boxShadow: '0 14px 32px rgba(15,23,42,0.22)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
              <div>
                <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#94a3b8', letterSpacing: '0.07em', textTransform: 'uppercase' }}>
                  Merchant Wallet
                </div>
                <div
                  style={{
                    fontFamily: 'var(--font-heading, Plus Jakarta Sans, sans-serif)',
                    fontSize: 'clamp(1.75rem, 5vw, 2.15rem)',
                    fontWeight: 900,
                    color: '#f5b942',
                    margin: '0.2rem 0 0.25rem',
                    lineHeight: 1.1,
                  }}
                >
                  ₦{Number(walletBalance).toLocaleString()}
                </div>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.32rem', fontSize: '0.73rem', color: '#34d399', fontWeight: 700 }}>
                  <ShieldCheck size={13} />
                  <span>₦{escrowHeldAmount.toLocaleString()} in Escrow</span>
                </div>
              </div>
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '12px',
                  background: 'rgba(245,185,66,0.14)',
                  border: '1px solid rgba(245,185,66,0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Wallet size={18} color="#f5b942" />
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.6rem', flexWrap: 'wrap', paddingTop: '0.65rem', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
              <span style={{ fontSize: '0.74rem', color: '#cbd5e1', fontWeight: 600 }}>
                Gross Sales: <strong style={{ color: '#ffffff' }}>₦{totalRevenue.toLocaleString()}</strong>
              </span>
              <button
                type="button"
                onClick={openWithdrawPage}
                style={{
                  background: 'rgba(245,185,66,0.16)',
                  border: '1px solid rgba(245,185,66,0.45)',
                  color: '#f5b942',
                  borderRadius: '999px',
                  padding: '0.45rem 0.9rem',
                  fontSize: '0.75rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                }}
              >
                <span>Withdraw</span>
                <ArrowUpRight size={13} />
              </button>
            </div>
          </div>
        </section>

        {/* ── CORA Personal Boutique Assistant (₦5,200/mo · neatly above Store Overview) ── */}
        <DashboardAssistantCard
          mode="assistant"
          role="vendor"
          metrics={{
            pendingOrders: pendingCount,
            lowStockCount,
            productsCount: products.length,
            walletBalance,
          }}
        />

        {/* ── Store Overview Operational Metric Cards ── */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          <h3
            style={{
              margin: 0,
              fontFamily: 'var(--font-heading, Plus Jakarta Sans, sans-serif)',
              fontSize: '0.92rem',
              fontWeight: 800,
              color: textPrimary,
              letterSpacing: '-0.01em',
            }}
          >
            Overview
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.85rem' }}>
            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              style={{
                background: cardSurface,
                border: `1px solid ${hairline}`,
                borderRadius: '22px',
                padding: '1.1rem',
                textAlign: 'left',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                boxShadow: cardShadow,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                <span style={{ fontSize: '0.7rem', fontWeight: 800, color: textSecondary, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Orders
                </span>
                <div style={{ width: '32px', height: '32px', borderRadius: '10px', background: 'rgba(59,130,246,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <ShoppingBag size={15} color="#3b82f6" />
                </div>
              </div>
              <div>
                <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.75rem', fontWeight: 900, color: textPrimary, lineHeight: 1.1, margin: '0.5rem 0 0.2rem' }}>
                  {orders.length}
                </div>
                <div style={{ fontSize: '0.73rem', fontWeight: 700, color: pendingCount > 0 ? '#f59e0b' : '#10b981' }}>
                  {pendingCount > 0 ? `${pendingCount} awaiting dispatch` : 'All caught up'}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('catalog')}
              style={{
                background: cardSurface,
                border: `1px solid ${hairline}`,
                borderRadius: '22px',
                padding: '1.1rem',
                textAlign: 'left',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                boxShadow: cardShadow,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                <span style={{ fontSize: '0.7rem', fontWeight: 800, color: textSecondary, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Catalog
                </span>
                <div style={{ width: '32px', height: '32px', borderRadius: '10px', background: 'rgba(212,175,55,0.14)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Box size={15} color={champagneText} />
                </div>
              </div>
              <div>
                <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.75rem', fontWeight: 900, color: textPrimary, lineHeight: 1.1, margin: '0.5rem 0 0.2rem' }}>
                  {products.length}
                </div>
                <div style={{ fontSize: '0.73rem', fontWeight: 700, color: lowStockCount > 0 ? '#f59e0b' : textSecondary }}>
                  {lowStockCount > 0 ? `${lowStockCount} low stock` : 'Live in Store'}
                </div>
              </div>
            </button>
          </div>
        </section>

        {/* ── 3. Clean Workspace Tab Switcher ── */}
        <div
          id="vendor-workspace-tabs"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: '0.35rem',
            background: cardSurface,
            padding: '0.35rem',
            borderRadius: '16px',
            border: `1px solid ${hairline}`,
          }}
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            const TabIcon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                style={{
                  padding: '0.62rem 0.35rem',
                  borderRadius: '12px',
                  border: 'none',
                  background: active ? 'linear-gradient(135deg, #f5b942 0%, #d4af37 100%)' : 'transparent',
                  color: active ? '#0c0e14' : textSecondary,
                  fontFamily: 'Plus Jakarta Sans, sans-serif',
                  fontWeight: active ? 900 : 700,
                  fontSize: '0.76rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.3rem',
                  minWidth: 0,
                  whiteSpace: 'nowrap',
                }}
              >
                <TabIcon size={14} />
                <span>{tab.label}</span>
                {tab.badge !== undefined && tab.badge !== 0 && (
                  <span
                    style={{
                      fontSize: '0.64rem',
                      fontWeight: 900,
                      padding: '0.08rem 0.38rem',
                      borderRadius: '999px',
                      background: active ? 'rgba(12,14,20,0.16)' : subtleSurface,
                      color: active ? '#0c0e14' : textPrimary,
                    }}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* ── 4. Workspace Content ── */}
        {loading ? (
          <StyleCornerLoader size="md" label="StyleCorner" sublabel="Loading Store Merchant Hub" minHeight="32vh" />
        ) : activeTab === 'orders' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {orders.length === 0 ? (
              <div
                style={{
                  background: cardSurface,
                  border: `1px solid ${hairline}`,
                  borderRadius: '22px',
                  padding: '2.6rem 1.25rem',
                  textAlign: 'center',
                }}
              >
                <div
                  style={{
                    width: '56px',
                    height: '56px',
                    borderRadius: '16px',
                    background: 'rgba(212,175,55,0.12)',
                    border: '1px solid rgba(212,175,55,0.28)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 0.85rem',
                  }}
                >
                  <ShoppingBag size={26} color={champagneText} />
                </div>
                <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.05rem', fontWeight: 900, color: textPrimary, margin: '0 0 0.35rem' }}>
                  No Store Orders Yet
                </h3>
                <p style={{ fontSize: '0.82rem', color: textSecondary, maxWidth: '340px', margin: '0 auto 1.15rem', lineHeight: 1.55 }}>
                  Paid customer orders for products in your store will appear right here with buyer chat &amp; escrow tracking.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('catalog')}
                  style={{
                    background: subtleSurface,
                    color: textPrimary,
                    border: `1px solid ${hairline}`,
                    borderRadius: '12px',
                    padding: '0.62rem 1.1rem',
                    fontWeight: 800,
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                  }}
                >
                  Manage Catalog ({products.length})
                </button>
              </div>
            ) : (
              orders.map((ord) => {
                const shortId = String(ord._id).slice(-6).toUpperCase();
                const isDelivered =
                  (ord.status || '').toLowerCase() === 'delivered' ||
                  (ord.trackingStatus || '').toLowerCase() === 'delivered';
                const busy = updatingOrderId === ord._id;
                const badge = getOrderStageColor(ord);

                return (
                  <div
                    key={ord._id}
                    style={{
                      background: cardSurface,
                      border: `1px solid ${hairline}`,
                      borderRadius: '20px',
                      padding: '1.15rem',
                      boxShadow: cardShadow,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.85rem' }}>
                      <div style={{ minWidth: 0, flex: '1 1 220px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '0.35rem' }}>
                          <span style={{ fontSize: '0.7rem', fontWeight: 900, color: champagneText, letterSpacing: '0.04em' }}>
                            ORDER #{shortId}
                          </span>
                          <span
                            style={{
                              fontSize: '0.68rem',
                              fontWeight: 800,
                              color: badge.color,
                              background: badge.bg,
                              padding: '0.16rem 0.55rem',
                              borderRadius: '999px',
                            }}
                          >
                            {ord.trackingStatus || ord.status || 'Order Placed'}
                          </span>
                        </div>
                        <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1rem', fontWeight: 800, color: textPrimary, margin: '0 0 0.25rem' }}>
                          {ord.item}
                        </h3>
                        <p style={{ fontSize: '0.78rem', color: textSecondary, margin: 0 }}>
                          Buyer: <strong style={{ color: textPrimary }}>{ord.name}</strong> · {ord.phone}
                        </p>
                        <p style={{ fontSize: '0.76rem', color: textSecondary, margin: '0.18rem 0 0' }}>
                          📍 {ord.address}
                        </p>
                      </div>

                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.2rem', fontWeight: 900, color: champagneText }}>
                          ₦{Number(ord.totalPrice ?? ord.price ?? 0).toLocaleString()}
                        </div>
                        <span style={{ fontSize: '0.68rem', fontWeight: 800, color: ord.escrowReleased ? '#10b981' : '#f59e0b' }}>
                          {ord.escrowReleased ? 'Payout Released ✓' : 'Held in Escrow'}
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', borderTop: `1px solid ${hairline}`, paddingTop: '0.8rem' }}>
                      {!isDelivered && (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleUpdateOrderStage(ord._id, 'processing', 'Processing')}
                            style={{
                              padding: '0.48rem 0.8rem',
                              borderRadius: '10px',
                              border: `1px solid ${hairline}`,
                              background: subtleSurface,
                              color: textPrimary,
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            Pack Order
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleUpdateOrderStage(ord._id, 'shipped', 'In Transit')}
                            style={{
                              padding: '0.48rem 0.8rem',
                              borderRadius: '10px',
                              border: '1px solid rgba(59,130,246,0.32)',
                              background: 'rgba(59,130,246,0.1)',
                              color: '#3b82f6',
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.3rem',
                            }}
                          >
                            <Truck size={13} /> Dispatch
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleUpdateOrderStage(ord._id, 'delivered', 'Delivered')}
                            style={{
                              padding: '0.48rem 0.85rem',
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
                          padding: '0.48rem 0.85rem',
                          borderRadius: '10px',
                          border: '1px solid rgba(212,175,55,0.35)',
                          background: 'rgba(212,175,55,0.12)',
                          color: champagneText,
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
              })
            )}
          </div>
        ) : activeTab === 'catalog' ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '0.9rem' }}>
            {products.length === 0 ? (
              <div style={{ gridColumn: '1 / -1', background: cardSurface, border: `1px solid ${hairline}`, borderRadius: '22px', padding: '2.6rem 1.25rem', textAlign: 'center' }}>
                <Package size={32} color={champagneText} style={{ marginBottom: '0.6rem', opacity: 0.85 }} />
                <h3 style={{ fontFamily: 'Plus Jakarta Sans', color: textPrimary, margin: '0 0 0.35rem', fontSize: '1.05rem', fontWeight: 900 }}>
                  Your Store Catalog is Empty
                </h3>
                <p style={{ margin: '0 auto 1.15rem', fontSize: '0.82rem', color: textSecondary, maxWidth: '340px' }}>
                  Publish beauty products, tools, or snacks to go live with your verified store badge.
                </p>
                <button
                  type="button"
                  onClick={openAddProduct}
                  style={{
                    background: 'linear-gradient(135deg, #f5b942 0%, #d4af37 100%)',
                    color: '#0c0e14',
                    border: 'none',
                    borderRadius: '12px',
                    padding: '0.68rem 1.2rem',
                    fontWeight: 900,
                    cursor: 'pointer',
                  }}
                >
                  + Add First Product
                </button>
              </div>
            ) : (
              products.map((p) => (
                <div
                  key={p._id}
                  style={{
                    background: cardSurface,
                    border: `1px solid ${hairline}`,
                    borderRadius: '20px',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    boxShadow: cardShadow,
                  }}
                >
                  <div style={{ aspectRatio: '4 / 3', background: '#0e111a', position: 'relative', overflow: 'hidden' }}>
                    <img src={p.image} alt={p.title} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                    <span
                      style={{
                        position: 'absolute',
                        top: '10px',
                        left: '10px',
                        background: 'rgba(12,14,20,0.78)',
                        color: '#f8fafc',
                        fontSize: '0.64rem',
                        fontWeight: 800,
                        padding: '0.18rem 0.55rem',
                        borderRadius: '999px',
                        backdropFilter: 'blur(6px)',
                      }}
                    >
                      {p.category}
                    </span>
                  </div>
                  <div style={{ padding: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.4rem', flex: 1 }}>
                    <h4 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.94rem', fontWeight: 800, color: textPrimary, margin: 0 }}>
                      {p.title}
                    </h4>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.05rem', fontWeight: 900, color: champagneText }}>
                        ₦{Number(p.price).toLocaleString()}
                      </span>
                      <span style={{ fontSize: '0.7rem', fontWeight: 700, color: Number(p.stock ?? 20) <= 5 ? '#f59e0b' : '#10b981' }}>
                        {p.stock ?? 20} in stock
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: '0.4rem', marginTop: 'auto', paddingTop: '0.45rem' }}>
                      <button
                        type="button"
                        onClick={() => openEditProduct(p)}
                        style={{
                          flex: 1,
                          padding: '0.48rem',
                          borderRadius: '10px',
                          border: `1px solid ${hairline}`,
                          background: subtleSurface,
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
                          padding: '0.48rem 0.62rem',
                          borderRadius: '10px',
                          border: `1px solid ${hairline}`,
                          background: subtleSurface,
                          color: textSecondary,
                          cursor: 'pointer',
                        }}
                        aria-label="View product page"
                        title="View product page"
                      >
                        <ExternalLink size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(p)}
                        style={{
                          padding: '0.48rem 0.62rem',
                          borderRadius: '10px',
                          border: '1px solid rgba(239,68,68,0.28)',
                          background: 'rgba(239,68,68,0.08)',
                          color: '#ef4444',
                          cursor: 'pointer',
                        }}
                        aria-label="Delete product"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : activeTab === 'stock' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {products.length === 0 ? (
              <div style={{ background: cardSurface, border: `1px solid ${hairline}`, borderRadius: '20px', padding: '2.2rem', textAlign: 'center', color: textSecondary }}>
                Add products to your catalog to manage stock quantities here.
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
                      background: cardSurface,
                      border: `1px solid ${hairline}`,
                      borderRadius: '18px',
                      padding: '0.9rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '0.75rem',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0, flex: '1 1 200px' }}>
                      <img src={p.image} alt={p.title} style={{ width: '52px', height: '52px', borderRadius: '12px', objectFit: 'cover', flexShrink: 0 }} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '0.88rem', fontWeight: 800, color: textPrimary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {p.title}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginTop: '0.2rem' }}>
                          <span style={{ fontSize: '0.74rem', fontWeight: 800, color: champagneText }}>₦{Number(p.price).toLocaleString()}</span>
                          <span style={{ fontSize: '0.66rem', fontWeight: 800, color: stockColor, background: `${stockColor}18`, padding: '0.12rem 0.5rem', borderRadius: '999px' }}>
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
                        style={{ padding: '0.42rem 0.72rem', borderRadius: '10px', border: `1px solid ${hairline}`, background: subtleSurface, color: textPrimary, fontWeight: 800, fontSize: '0.76rem', cursor: 'pointer' }}
                      >
                        -1
                      </button>
                      <button
                        type="button"
                        disabled={stockBusy}
                        onClick={() => handleAdjustStock(p, 5)}
                        style={{ padding: '0.42rem 0.78rem', borderRadius: '10px', border: '1px solid rgba(16,185,129,0.32)', background: 'rgba(16,185,129,0.1)', color: '#10b981', fontWeight: 800, fontSize: '0.76rem', cursor: 'pointer' }}
                      >
                        +5 Restock
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <div style={{ background: cardSurface, border: `1px solid ${hairline}`, borderRadius: '22px', padding: '1.15rem', boxShadow: cardShadow }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.9rem' }}>
              <div>
                <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.98rem', fontWeight: 900, color: textPrimary, margin: 0 }}>
                  Escrow &amp; Settlement Ledger
                </h3>
                <p style={{ margin: '0.15rem 0 0', fontSize: '0.76rem', color: textSecondary }}>
                  Funds held securely in escrow move to your withdrawable wallet once orders are delivered.
                </p>
              </div>
              <button
                type="button"
                onClick={openWithdrawPage}
                style={{
                  background: 'linear-gradient(135deg, #f5b942 0%, #d4af37 100%)',
                  color: '#0c0e14',
                  border: 'none',
                  borderRadius: '10px',
                  padding: '0.48rem 0.85rem',
                  fontSize: '0.75rem',
                  fontWeight: 900,
                  cursor: 'pointer',
                }}
              >
                Withdraw ₦{Number(walletBalance).toLocaleString()}
              </button>
            </div>

            {orders.length === 0 ? (
              <p style={{ margin: 0, fontSize: '0.8rem', color: textSecondary }}>
                No transactions yet. Completed &amp; escrow-backed orders appear here.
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
                      padding: '0.7rem 0.85rem',
                      borderRadius: '14px',
                      background: subtleSurface,
                      border: `1px solid ${hairline}`,
                      gap: '0.6rem',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.83rem', fontWeight: 800, color: textPrimary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {ord.item}
                      </div>
                      <div style={{ fontSize: '0.71rem', color: textSecondary }}>
                        #{String(ord._id).slice(-6).toUpperCase()} · {ord.name}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div style={{ fontSize: '0.88rem', fontWeight: 900, color: champagneText }}>
                        ₦{Number(ord.totalPrice ?? ord.price ?? 0).toLocaleString()}
                      </div>
                      <div style={{ fontSize: '0.67rem', fontWeight: 800, color: ord.escrowReleased ? '#10b981' : '#f59e0b' }}>
                        {ord.escrowReleased ? 'Credited ✓' : 'In Escrow'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={logout}
          style={{
            marginTop: '0.25rem',
            padding: '0.78rem',
            borderRadius: '14px',
            background: cardSurface,
            border: `1px solid ${hairline}`,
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
              placeholder="Describe what your store specializes in..."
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

      <StyleCornerLoadingOverlay
        visible={navLoading.visible}
        label="StyleCorner"
        sublabel={navLoading.sublabel}
        durationMs={1500}
      />
    </PageContainer>
  );
};
