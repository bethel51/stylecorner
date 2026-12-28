import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  UtensilsCrossed,
  Plus,
  Edit3,
  Trash2,
  Wallet,
  ChefHat,
  Clock,
  CheckCircle2,
  RefreshCw,
  LogOut,
  MapPin,
  ShieldCheck,
  MessageSquare,
  Send,
  Phone,
  Truck,
  Share2,
  BadgeCheck,
  ArrowUpRight,
  BarChart3,
  ExternalLink,
  Flame,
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

export const FoodVendorDashboard = () => {
  const navigate = useNavigate();
  const { user, logout, updateUser, updateProfile, showToast } = useAuth();
  const { isDark } = useTheme();

  const [activatedOverride, setActivatedOverride] = useState(false);
  const isActivated = activatedOverride || isVendorAccountActivated(user);

  const [activeTab, setActiveTab] = useState('queue'); // 'queue' | 'menu' | 'earnings'
  const [menuItems, setMenuItems] = useState([]);
  const [orders, setOrders] = useState([]);
  const [walletBalance, setWalletBalance] = useState(user?.walletBalance ?? 0);
  const [loading, setLoading] = useState(true);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const [navLoading, setNavLoading] = useState({ visible: false, sublabel: '' });

  // Edit Kitchen Profile Sheet
  const [showEditKitchen, setShowEditKitchen] = useState(false);
  const [savingKitchen, setSavingKitchen] = useState(false);
  const [kitchenForm, setKitchenForm] = useState({
    businessName: user?.businessName || '',
    businessAddress: user?.businessAddress || user?.address || '',
    state: user?.state || '',
    phone: user?.phone || '',
    bio: user?.bio || '',
  });

  const [chatOrder, setChatOrder] = useState(null);
  const [chatText, setChatText] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [menu, ords, wal] = await Promise.all([
        api.getVendorFoodItems().catch(() => []),
        api.getOrders().catch(() => []),
        api.getWalletBalance().catch(() => ({ walletBalance: 0 })),
      ]);
      setMenuItems(Array.isArray(menu) ? menu : []);
      setOrders(Array.isArray(ords) ? ords : []);
      setWalletBalance(wal?.walletBalance ?? 0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isActivated) {
      loadData();
    }
  }, [isActivated, loadData]);

  useEffect(() => {
    if (user) {
      setKitchenForm({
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

  const openAddDish = () => navigateWithLoader('/food-dashboard/item', 'Opening Culinary Studio...');
  const openEditDish = (item) =>
    navigateWithLoader(`/food-dashboard/item/${item._id}`, `Loading ${item.title || 'Dish'}...`, { item });
  const openFoodMarketplace = () => navigateWithLoader('/food-menu', 'Opening Food Menu...');
  const openWithdrawPage = () => navigateWithLoader('/withdraw', 'Opening Instant Payouts...');

  const vendorId = user?._id || user?.id;

  const handleShareKitchen = async () => {
    if (!vendorId) return;
    const kitchenUrl = `${window.location.origin}/vendor/${vendorId}`;
    const kitchenTitle = user?.businessName || `${user?.firstname || 'Culinary'}'s Kitchen`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${kitchenTitle} · StyleCorner`,
          text: `Order fresh dishes & snacks from ${kitchenTitle} on StyleCorner`,
          url: kitchenUrl,
        });
        return;
      } catch {
        // Fallback to clipboard copy
      }
    }
    try {
      await navigator.clipboard.writeText(kitchenUrl);
      showToast('Kitchen menu link copied to clipboard!', 'accent');
    } catch {
      showToast('Unable to copy link on this device.', 'info');
    }
  };

  const handleSaveKitchenProfile = async (e) => {
    e.preventDefault();
    if (!kitchenForm.businessName.trim()) {
      showToast('Kitchen name is required.', 'error');
      return;
    }
    setSavingKitchen(true);
    try {
      await updateProfile({
        businessName: kitchenForm.businessName.trim(),
        businessAddress: kitchenForm.businessAddress.trim(),
        address: kitchenForm.businessAddress.trim(),
        state: kitchenForm.state.trim(),
        phone: kitchenForm.phone.trim(),
        bio: kitchenForm.bio.trim(),
      });
      setShowEditKitchen(false);
    } catch (err) {
      showToast(err.message || 'Failed to update kitchen info', 'error');
    } finally {
      setSavingKitchen(false);
    }
  };

  const handleToggleAvailability = async (item) => {
    try {
      const updated = await api.updateFoodItem(item._id, { isAvailable: !(item.isAvailable !== false) });
      setMenuItems((prev) => prev.map((it) => (it._id === updated._id ? updated : it)));
      showToast(
        updated.isAvailable ? `"${updated.title}" is now Available` : `"${updated.title}" marked Sold Out`,
        'accent'
      );
    } catch (err) {
      showToast(err.message || 'Failed to update availability', 'error');
    }
  };

  const handleDeleteDish = async (item) => {
    try {
      await api.deleteFoodItem(item._id);
      setMenuItems((prev) => prev.filter((it) => it._id !== item._id));
      showToast(`"${item.title}" removed from menu.`, 'accent');
    } catch (err) {
      showToast(err.message || 'Failed to delete item', 'error');
    }
  };

  const handleKitchenOrderStage = async (orderId, nextStatus, nextTracking) => {
    setUpdatingOrderId(orderId);
    try {
      const updated = await api.updateOrderTracking(orderId, {
        status: nextStatus,
        trackingStatus: nextTracking,
      });
      setOrders((prev) => prev.map((o) => (o._id === orderId ? updated : o)));
      if (nextStatus === 'delivered') {
        showToast('Food order delivered & payout credited to your wallet!', 'success');
        const wal = await api.getWalletBalance().catch(() => null);
        if (wal && typeof wal.walletBalance === 'number') setWalletBalance(wal.walletBalance);
      } else {
        showToast(`Order moved to "${nextTracking}".`, 'success');
      }
    } catch (err) {
      showToast(err.message || 'Failed to update order', 'error');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleSendChat = async (e) => {
    e.preventDefault();
    if (!chatText.trim() || !chatOrder) return;
    setSendingMsg(true);
    try {
      const updatedOrder = await api.addOrderMessage(chatOrder._id, chatText.trim());
      setChatOrder(updatedOrder);
      setOrders((prev) => prev.map((o) => (o._id === updatedOrder._id ? updatedOrder : o)));
      setChatText('');
      showToast('Message sent to customer!', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to send message', 'error');
    } finally {
      setSendingMsg(false);
    }
  };

  const cardSurface = isDark ? '#151621' : '#ffffff';
  const subtleSurface = isDark ? 'rgba(255,255,255,0.035)' : '#f8fafc';
  const hairline = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
  const cardShadow = isDark
    ? '0 14px 32px -12px rgba(0, 0, 0, 0.55)'
    : '0 10px 28px -12px rgba(15, 23, 42, 0.08)';
  const textPrimary = isDark ? '#f8fafc' : '#0f172a';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';
  const amber = '#fb923c';
  const amberText = isDark ? '#fb923c' : '#c2410c';

  const totalSales = orders.reduce((s, o) => s + (Number(o.totalPrice ?? o.price) || 0), 0);
  const escrowHeldAmount = orders
    .filter((o) => !o.escrowReleased && (o.status || '').toLowerCase() !== 'delivered')
    .reduce((s, o) => s + (Number(o.totalPrice ?? o.price) || 0), 0);
  const activeOrdersCount = orders.filter((o) => (o.status || '').toLowerCase() !== 'delivered').length;
  const availableCount = menuItems.filter((it) => it.isAvailable !== false).length;

  const firstName = user?.firstname || user?.email?.split('@')[0] || 'Chef';
  const kitchenTitle = user?.businessName || `${firstName}'s Kitchen`;
  const locationText =
    [user?.businessAddress || user?.address, user?.state].filter(Boolean).join(', ') || 'Kitchen Address Not Set';

  const tabs = [
    { id: 'queue', label: 'Kitchen Queue', badge: activeOrdersCount > 0 ? activeOrdersCount : orders.length, icon: ChefHat },
    { id: 'menu', label: 'Dishes & Menu', badge: menuItems.length, icon: UtensilsCrossed },
    { id: 'earnings', label: 'Earnings', icon: BarChart3 },
  ];

  const getTicketBadge = (ord) => {
    const t = (ord.trackingStatus || ord.status || '').toLowerCase();
    if (t === 'delivered') return { color: '#10b981', bg: 'rgba(16,185,129,0.12)' };
    if (t.includes('delivery') || t === 'shipped') return { color: '#3b82f6', bg: 'rgba(59,130,246,0.12)' };
    return { color: amberText, bg: 'rgba(251,146,60,0.14)' };
  };

  return (
    <PageContainer title="Culinary Kitchen Hub">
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
        {/* ── 1. Culinary Studio Header Card ── */}
        <section
          style={{
            background: cardSurface,
            borderRadius: '24px',
            border: `1px solid ${isDark ? 'rgba(251,146,60,0.24)' : hairline}`,
            boxShadow: cardShadow,
            padding: '1.2rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '1rem',
          }}
        >
          {/* Top Status & Utility Bar */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
              <span
                style={{
                  background: isDark ? 'rgba(251,146,60,0.16)' : 'rgba(251,146,60,0.14)',
                  color: amberText,
                  border: '1px solid rgba(251,146,60,0.34)',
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
                <ShieldCheck size={12} /> Verified Culinary Kitchen
              </span>
              <span
                style={{
                  background: 'rgba(16,185,129,0.13)',
                  color: isDark ? '#34d399' : '#047857',
                  border: '1px solid rgba(16,185,129,0.26)',
                  borderRadius: '999px',
                  padding: '0.24rem 0.65rem',
                  fontSize: '0.67rem',
                  fontWeight: 800,
                }}
              >
                Taking Orders
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <button
                type="button"
                onClick={handleShareKitchen}
                style={{
                  background: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.88)',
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
                <Share2 size={12} color={amberText} />
                <span>Share</span>
              </button>
              <button
                type="button"
                onClick={() => setShowEditKitchen(true)}
                style={{
                  background: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.88)',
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
                <Edit3 size={12} color={amberText} />
                <span>Edit Kitchen</span>
              </button>
              <button
                type="button"
                onClick={loadData}
                aria-label="Refresh Kitchen Data"
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  background: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.88)',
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

          {/* Identity + Actions */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.9rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', minWidth: 0, flex: '1 1 240px' }}>
              <VendorAvatarUpload accent={amber} label="Kitchen Profile Picture" />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 600, color: textSecondary, marginBottom: '0.12rem' }}>
                  {getTimeGreeting()}, Chef {firstName}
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
                    {kitchenTitle}
                  </h1>
                  <BadgeCheck size={17} color="#ffffff" fill={amber} style={{ flexShrink: 0 }} />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.32rem', color: textSecondary, fontSize: '0.76rem', marginTop: '0.22rem' }}>
                  <MapPin size={12} color={amber} style={{ flexShrink: 0 }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{locationText}</span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', flex: '1 1 260px', width: '100%' }}>
              <button
                type="button"
                onClick={openAddDish}
                style={{
                  flex: '1 1 160px',
                  background: 'linear-gradient(135deg, #fb923c 0%, #ea580c 100%)',
                  color: '#ffffff',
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
                  boxShadow: '0 8px 20px rgba(234,88,12,0.28)',
                }}
              >
                <Plus size={15} strokeWidth={2.6} />
                <span>Add Dish / Snack</span>
              </button>
              <button
                type="button"
                onClick={openFoodMarketplace}
                style={{
                  flex: '0 1 auto',
                  background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.9)',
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
                <UtensilsCrossed size={14} color={amberText} />
                <span>Food Menu</span>
                <ExternalLink size={12} color={textSecondary} />
              </button>
            </div>
          </div>
        </section>

        {/* ── Clickable Warm Kitchen Message (disappears on click & opens exact queue/menu/page) ── */}
        <DashboardAssistantCard
          mode="greeting"
          role="food_vendor"
          metrics={{
            activeOrders: activeOrdersCount,
            soldOutCount: menuItems.filter((it) => it.isAvailable === false).length,
            menuCount: menuItems.length,
            walletBalance,
          }}
          onAction={(item) => {
            if (item?.tab) {
              setActiveTab(item.tab);
              window.setTimeout(() => {
                document.getElementById('food-workspace-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }, 80);
            }
          }}
        />

        {/* ── 2. Culinary Financial Wallet Card ── */}
        <section>
          {/* Warm Espresso Kitchen Wallet Card */}
          <div
            className="keep-white"
            style={{
              background: 'linear-gradient(135deg, #171412 0%, #261b14 100%)',
              borderRadius: '22px',
              padding: '1.2rem',
              border: '1px solid rgba(251,146,60,0.32)',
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
                <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#cbd5e1', letterSpacing: '0.07em', textTransform: 'uppercase' }}>
                  Kitchen Payout Wallet
                </div>
                <div
                  style={{
                    fontFamily: 'var(--font-heading, Plus Jakarta Sans, sans-serif)',
                    fontSize: 'clamp(1.75rem, 5vw, 2.15rem)',
                    fontWeight: 900,
                    color: '#fb923c',
                    margin: '0.2rem 0 0.25rem',
                    lineHeight: 1.1,
                  }}
                >
                  ₦{Number(walletBalance).toLocaleString()}
                </div>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.32rem', fontSize: '0.73rem', color: '#34d399', fontWeight: 700 }}>
                  <ShieldCheck size={13} />
                  <span>₦{escrowHeldAmount.toLocaleString()} held in Escrow</span>
                </div>
              </div>
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '12px',
                  background: 'rgba(251,146,60,0.16)',
                  border: '1px solid rgba(251,146,60,0.32)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Wallet size={18} color="#fb923c" />
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.6rem', flexWrap: 'wrap', paddingTop: '0.65rem', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
              <span style={{ fontSize: '0.74rem', color: '#cbd5e1', fontWeight: 600 }}>
                Food Sales: <strong style={{ color: '#ffffff' }}>₦{totalSales.toLocaleString()}</strong>
              </span>
              <button
                type="button"
                onClick={openWithdrawPage}
                style={{
                  background: 'rgba(251,146,60,0.18)',
                  border: '1px solid rgba(251,146,60,0.45)',
                  color: '#fdba74',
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

        {/* ── CORA Personal Kitchen Assistant (₦5,200/mo · neatly above Kitchen Overview) ── */}
        <DashboardAssistantCard
          mode="assistant"
          role="food_vendor"
          metrics={{
            activeOrders: activeOrdersCount,
            soldOutCount: menuItems.filter((it) => it.isAvailable === false).length,
            menuCount: menuItems.length,
            walletBalance,
          }}
        />

        {/* ── Kitchen Overview Summary Tiles ── */}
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
              onClick={() => setActiveTab('queue')}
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
                  Prep Queue
                </span>
                <div style={{ width: '32px', height: '32px', borderRadius: '10px', background: 'rgba(251,146,60,0.14)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Flame size={15} color={amberText} />
                </div>
              </div>
              <div>
                <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.75rem', fontWeight: 900, color: textPrimary, lineHeight: 1.1, margin: '0.5rem 0 0.2rem' }}>
                  {activeOrdersCount}
                </div>
                <div style={{ fontSize: '0.73rem', fontWeight: 700, color: activeOrdersCount > 0 ? amberText : '#10b981' }}>
                  {orders.length} total orders
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('menu')}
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
                  Menu Dishes
                </span>
                <div style={{ width: '32px', height: '32px', borderRadius: '10px', background: 'rgba(16,185,129,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <UtensilsCrossed size={15} color="#10b981" />
                </div>
              </div>
              <div>
                <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.75rem', fontWeight: 900, color: textPrimary, lineHeight: 1.1, margin: '0.5rem 0 0.2rem' }}>
                  {menuItems.length}
                </div>
                <div style={{ fontSize: '0.73rem', fontWeight: 700, color: textSecondary }}>
                  {availableCount} available now
                </div>
              </div>
            </button>
          </div>
        </section>

        {/* ── 3. Culinary Tabs ── */}
        <div
          id="food-workspace-tabs"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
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
                  padding: '0.64rem 0.4rem',
                  borderRadius: '12px',
                  border: 'none',
                  background: active ? 'linear-gradient(135deg, #fb923c 0%, #ea580c 100%)' : 'transparent',
                  color: active ? '#ffffff' : textSecondary,
                  fontFamily: 'Plus Jakarta Sans, sans-serif',
                  fontWeight: active ? 900 : 700,
                  fontSize: '0.78rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.34rem',
                  minWidth: 0,
                  whiteSpace: 'nowrap',
                }}
              >
                <TabIcon size={14} />
                <span>{tab.label}</span>
                {tab.badge !== undefined && tab.badge !== 0 && (
                  <span
                    style={{
                      fontSize: '0.65rem',
                      fontWeight: 900,
                      padding: '0.08rem 0.4rem',
                      borderRadius: '999px',
                      background: active ? 'rgba(255,255,255,0.22)' : subtleSurface,
                      color: active ? '#ffffff' : textPrimary,
                    }}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* ── 4. Active Workspace Content ── */}
        {loading ? (
          <StyleCornerLoader size="md" label="StyleCorner" sublabel="Loading Culinary Kitchen Hub" minHeight="32vh" />
        ) : activeTab === 'queue' ? (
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
                    background: 'rgba(251,146,60,0.12)',
                    border: '1px solid rgba(251,146,60,0.28)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 0.85rem',
                  }}
                >
                  <ChefHat size={26} color={amberText} />
                </div>
                <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.05rem', fontWeight: 900, color: textPrimary, margin: '0 0 0.35rem' }}>
                  No Paid Food Orders Yet
                </h3>
                <p style={{ fontSize: '0.82rem', color: textSecondary, maxWidth: '340px', margin: '0 auto 1.15rem', lineHeight: 1.55 }}>
                  When customers order your meals or snacks, kitchen prep tickets appear right here with live status controls.
                </p>
                <button
                  type="button"
                  onClick={openFoodMarketplace}
                  style={{
                    background: subtleSurface,
                    color: textPrimary,
                    border: `1px solid ${hairline}`,
                    borderRadius: '12px',
                    padding: '0.62rem 1.1rem',
                    fontWeight: 800,
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                  }}
                >
                  <span>Browse Live Food Menu</span>
                  <ExternalLink size={13} color={amberText} />
                </button>
              </div>
            ) : (
              orders.map((ord) => {
                const shortId = String(ord._id).slice(-6).toUpperCase();
                const isDelivered =
                  (ord.status || '').toLowerCase() === 'delivered' ||
                  (ord.trackingStatus || '').toLowerCase() === 'delivered';
                const busy = updatingOrderId === ord._id;
                const badge = getTicketBadge(ord);
                const cleanPhone = (ord.phone || '').replace(/[^0-9+]/g, '');
                const waDigits = cleanPhone.startsWith('+')
                  ? cleanPhone.slice(1)
                  : cleanPhone.startsWith('0')
                  ? `234${cleanPhone.slice(1)}`
                  : cleanPhone;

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
                          <span style={{ fontSize: '0.7rem', fontWeight: 900, color: amberText, letterSpacing: '0.04em' }}>
                            TICKET #{shortId}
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
                          Customer: <strong style={{ color: textPrimary }}>{ord.name}</strong> · {ord.phone}
                        </p>
                        <p style={{ fontSize: '0.76rem', color: textSecondary, margin: '0.18rem 0 0' }}>
                          📍 {ord.address}
                        </p>
                      </div>

                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.2rem', fontWeight: 900, color: amberText }}>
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
                            onClick={() => handleKitchenOrderStage(ord._id, 'preparing', 'Preparing')}
                            style={{
                              padding: '0.48rem 0.8rem',
                              borderRadius: '10px',
                              border: '1px solid rgba(251,146,60,0.34)',
                              background: 'rgba(251,146,60,0.12)',
                              color: amberText,
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.28rem',
                            }}
                          >
                            <Clock size={13} /> Preparing
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleKitchenOrderStage(ord._id, 'shipped', 'Out for Delivery')}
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
                              gap: '0.28rem',
                            }}
                          >
                            <Truck size={13} /> Out for Delivery
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleKitchenOrderStage(ord._id, 'delivered', 'Delivered')}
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
                              gap: '0.28rem',
                            }}
                          >
                            <CheckCircle2 size={13} /> Delivered
                          </button>
                        </>
                      )}
                      {waDigits && (
                        <a
                          href={`https://wa.me/${waDigits}`}
                          target="_blank"
                          rel="noreferrer"
                          style={{
                            padding: '0.48rem 0.78rem',
                            borderRadius: '10px',
                            border: '1px solid rgba(16,185,129,0.32)',
                            background: 'rgba(16,185,129,0.1)',
                            color: '#10b981',
                            fontSize: '0.74rem',
                            fontWeight: 700,
                            textDecoration: 'none',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                          }}
                        >
                          <Phone size={12} /> WhatsApp
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => setChatOrder(ord)}
                        style={{
                          marginLeft: 'auto',
                          padding: '0.48rem 0.85rem',
                          borderRadius: '10px',
                          border: '1px solid rgba(251,146,60,0.34)',
                          background: 'rgba(251,146,60,0.12)',
                          color: amberText,
                          fontSize: '0.74rem',
                          fontWeight: 800,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                        }}
                      >
                        <MessageSquare size={13} /> Chat ({ord.messages?.length || 0})
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : activeTab === 'menu' ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '0.9rem' }}>
            {menuItems.length === 0 ? (
              <div style={{ gridColumn: '1 / -1', background: cardSurface, border: `1px solid ${hairline}`, borderRadius: '22px', padding: '2.6rem 1.25rem', textAlign: 'center' }}>
                <UtensilsCrossed size={32} color={amberText} style={{ marginBottom: '0.6rem', opacity: 0.85 }} />
                <h3 style={{ fontFamily: 'Plus Jakarta Sans', color: textPrimary, margin: '0 0 0.35rem', fontSize: '1.05rem', fontWeight: 900 }}>
                  Your Kitchen Menu is Empty
                </h3>
                <p style={{ margin: '0 auto 1.15rem', fontSize: '0.82rem', color: textSecondary, maxWidth: '340px' }}>
                  Add smoky jollof, small chops, grills, pastries, or smoothies to go live on the Food Menu page.
                </p>
                <button
                  type="button"
                  onClick={openAddDish}
                  style={{
                    background: 'linear-gradient(135deg, #fb923c 0%, #ea580c 100%)',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '12px',
                    padding: '0.68rem 1.2rem',
                    fontWeight: 900,
                    cursor: 'pointer',
                  }}
                >
                  + Add Your First Dish / Snack
                </button>
              </div>
            ) : (
              menuItems.map((it) => {
                const avail = it.isAvailable !== false;
                return (
                  <div
                    key={it._id}
                    style={{
                      background: cardSurface,
                      border: `1px solid ${hairline}`,
                      borderRadius: '20px',
                      overflow: 'hidden',
                      display: 'flex',
                      flexDirection: 'column',
                      opacity: avail ? 1 : 0.72,
                      boxShadow: cardShadow,
                    }}
                  >
                    <div style={{ aspectRatio: '4 / 3', background: '#0e111a', position: 'relative', overflow: 'hidden' }}>
                      <img src={it.image} alt={it.title} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                      <span
                        style={{
                          position: 'absolute',
                          top: '10px',
                          left: '10px',
                          background: avail ? 'rgba(16,185,129,0.92)' : 'rgba(239,68,68,0.92)',
                          color: '#ffffff',
                          fontSize: '0.64rem',
                          fontWeight: 800,
                          padding: '0.18rem 0.55rem',
                          borderRadius: '999px',
                        }}
                      >
                        {avail ? 'Available' : 'Sold Out'}
                      </span>
                      <span
                        style={{
                          position: 'absolute',
                          bottom: '10px',
                          right: '10px',
                          background: 'rgba(12,14,20,0.78)',
                          color: '#f8fafc',
                          fontSize: '0.64rem',
                          fontWeight: 800,
                          padding: '0.18rem 0.5rem',
                          borderRadius: '999px',
                          backdropFilter: 'blur(6px)',
                        }}
                      >
                        ⏱ {it.prepTime || '25 mins'}
                      </span>
                    </div>

                    <div style={{ padding: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.35rem', flex: 1 }}>
                      <div style={{ fontSize: '0.66rem', fontWeight: 800, color: amberText, textTransform: 'uppercase' }}>
                        {it.category}
                      </div>
                      <h4 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.94rem', fontWeight: 800, color: textPrimary, margin: 0 }}>
                        {it.title}
                      </h4>
                      <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.05rem', fontWeight: 900, color: amberText }}>
                        ₦{Number(it.price).toLocaleString()}
                      </div>
                      <div style={{ display: 'flex', gap: '0.4rem', marginTop: 'auto', paddingTop: '0.45rem' }}>
                        <button
                          type="button"
                          onClick={() => handleToggleAvailability(it)}
                          style={{
                            flex: 1,
                            padding: '0.46rem',
                            borderRadius: '10px',
                            border: `1px solid ${hairline}`,
                            background: subtleSurface,
                            color: avail ? '#f59e0b' : '#10b981',
                            fontSize: '0.72rem',
                            fontWeight: 800,
                            cursor: 'pointer',
                          }}
                        >
                          {avail ? 'Mark Sold Out' : 'Restock'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditDish(it)}
                          style={{
                            padding: '0.46rem 0.58rem',
                            borderRadius: '10px',
                            border: `1px solid ${hairline}`,
                            background: subtleSurface,
                            color: textPrimary,
                            cursor: 'pointer',
                          }}
                          aria-label="Edit dish"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDish(it)}
                          style={{
                            padding: '0.46rem 0.58rem',
                            borderRadius: '10px',
                            border: '1px solid rgba(239,68,68,0.28)',
                            background: 'rgba(239,68,68,0.08)',
                            color: '#ef4444',
                            cursor: 'pointer',
                          }}
                          aria-label="Delete dish"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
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
                  Kitchen Payout &amp; Escrow Ledger
                </h3>
                <p style={{ margin: '0.15rem 0 0', fontSize: '0.76rem', color: textSecondary }}>
                  Track held escrow orders and released food earnings credited to your wallet.
                </p>
              </div>
              <button
                type="button"
                onClick={openWithdrawPage}
                style={{
                  background: 'linear-gradient(135deg, #fb923c 0%, #ea580c 100%)',
                  color: '#ffffff',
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
                No kitchen transactions yet. Paid customer food orders appear here automatically.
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
                      <div style={{ fontSize: '0.88rem', fontWeight: 900, color: amberText }}>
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

      {/* Edit Kitchen Details Bottom Sheet */}
      <BottomSheet isOpen={showEditKitchen} onClose={() => setShowEditKitchen(false)} title="Edit Kitchen Profile">
        <form onSubmit={handleSaveKitchenProfile} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', paddingBottom: '1rem' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 800, color: textSecondary, marginBottom: '0.3rem' }}>
              Kitchen / Brand Name *
            </label>
            <input
              type="text"
              className="app-input"
              value={kitchenForm.businessName}
              onChange={(e) => setKitchenForm((p) => ({ ...p, businessName: e.target.value }))}
              placeholder="e.g. Bethel Kitchen"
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
                value={kitchenForm.state}
                onChange={(e) => setKitchenForm((p) => ({ ...p, state: e.target.value }))}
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
                value={kitchenForm.phone}
                onChange={(e) => setKitchenForm((p) => ({ ...p, phone: e.target.value }))}
                placeholder="080..."
                style={{ fontSize: '16px' }}
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 800, color: textSecondary, marginBottom: '0.3rem' }}>
              Kitchen Address
            </label>
            <input
              type="text"
              className="app-input"
              value={kitchenForm.businessAddress}
              onChange={(e) => setKitchenForm((p) => ({ ...p, businessAddress: e.target.value }))}
              placeholder="e.g. Leadcity, Ibadan"
              style={{ fontSize: '16px' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 800, color: textSecondary, marginBottom: '0.3rem' }}>
              Kitchen Specialty Bio
            </label>
            <textarea
              rows={3}
              className="app-input"
              value={kitchenForm.bio}
              onChange={(e) => setKitchenForm((p) => ({ ...p, bio: e.target.value }))}
              placeholder="e.g. Smoky Jollof, Small Chops, Fresh Smoothies..."
              style={{ fontSize: '16px', resize: 'vertical' }}
            />
          </div>

          <button type="submit" disabled={savingKitchen} className="app-btn app-btn-accent" style={{ marginTop: '0.25rem' }}>
            {savingKitchen ? 'Saving Changes...' : 'Save Kitchen Profile'}
          </button>
        </form>
      </BottomSheet>

      {/* Customer Chat Sheet */}
      <BottomSheet
        isOpen={!!chatOrder}
        onClose={() => setChatOrder(null)}
        title={chatOrder ? `Ticket #${String(chatOrder._id).slice(-6).toUpperCase()} Chat` : 'Chat'}
      >
        {chatOrder && (
          <div style={{ paddingBottom: '1rem' }}>
            <div style={{ maxHeight: '240px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.55rem', marginBottom: '0.85rem' }}>
              {!chatOrder.messages || chatOrder.messages.length === 0 ? (
                <p style={{ textAlign: 'center', color: textSecondary, fontSize: '0.8rem' }}>
                  No messages yet. Update {chatOrder.name} below.
                </p>
              ) : (
                chatOrder.messages.map((m, i) => (
                  <div
                    key={i}
                    style={{
                      alignSelf: m.senderRole === 'food_vendor' ? 'flex-end' : 'flex-start',
                      background: m.senderRole === 'food_vendor' ? '#fb923c' : isDark ? '#1e2230' : '#f1f5f9',
                      color: m.senderRole === 'food_vendor' ? '#ffffff' : textPrimary,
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
            <form onSubmit={handleSendChat} style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Write a kitchen or rider update..."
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
