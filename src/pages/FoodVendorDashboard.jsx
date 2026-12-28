import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  UtensilsCrossed,
  Plus,
  Edit3,
  Trash2,
  Wallet,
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
  ShoppingBag,
  Coins,
  BarChart3,
  BadgeCheck,
  Store,
  ExternalLink,
  ArrowUpRight,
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

const FALLBACK_DISH_PHOTO =
  'https://images.unsplash.com/photo-1604329760661-e71dc83f8f26?auto=format&fit=crop&w=640&q=80';

const getTimeGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
};

export const FoodVendorDashboard = () => {
  const navigate = useNavigate();
  const { user, logout, updateUser, updateProfile, showToast } = useAuth();
  const { isDark } = useTheme();

  const [activatedOverride, setActivatedOverride] = useState(false);
  const isActivated = activatedOverride || isVendorAccountActivated(user);

  const [activeTab, setActiveTab] = useState('orders'); // 'orders' | 'menu' | 'revenue'
  const [menuItems, setMenuItems] = useState([]);
  const [orders, setOrders] = useState([]);
  const [walletBalance, setWalletBalance] = useState(user?.walletBalance ?? 0);
  const [loading, setLoading] = useState(true);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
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

  const navigateWithLoader = async (path, sublabel, state = undefined) => {
    if (navLoading.visible) return;
    setNavLoading({ visible: true, sublabel });
    await new Promise((r) => setTimeout(r, 1500));
    setNavLoading({ visible: false, sublabel: '' });
    navigate(path, state ? { state } : undefined);
  };

  const openAddDish = () => navigateWithLoader('/food-dashboard/item', 'Opening Dish Builder...');
  const openEditDish = (item) =>
    navigateWithLoader(`/food-dashboard/item/${item._id}`, `Loading ${item.title || 'Dish'}...`, { item });
  const openMarketplace = () => navigateWithLoader('/food-menu', 'Loading Food Marketplace...');

  const handleToggleAvailability = async (item) => {
    try {
      const updated = await api.updateFoodItem(item._id, { isAvailable: !(item.isAvailable !== false) });
      setMenuItems((prev) => prev.map((it) => (it._id === updated._id ? updated : it)));
      showToast(
        updated.isAvailable ? `"${updated.title}" marked Available` : `"${updated.title}" marked Sold Out`,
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

  const cardBg = isDark ? '#151824' : '#ffffff';
  const cardBorder = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)';
  const textPrimary = isDark ? '#ffffff' : '#0f172a';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';
  const pillGold = '#f5b942';

  const totalSales = orders.reduce((s, o) => s + (Number(o.totalPrice ?? o.price) || 0), 0);
  const escrowHeldAmount = orders
    .filter((o) => !o.escrowReleased && (o.status || '').toLowerCase() !== 'delivered')
    .reduce((s, o) => s + (Number(o.totalPrice ?? o.price) || 0), 0);

  const firstName = user?.firstname || user?.email?.split('@')[0] || 'Chef';
  const kitchenTitle = user?.businessName || `${firstName}'s Kitchen`;
  const locationText =
    [user?.businessAddress || user?.address, user?.state].filter(Boolean).join(', ') || 'Kitchen Location';
  const showcaseDishPhoto = menuItems.find((m) => m?.image)?.image || FALLBACK_DISH_PHOTO;

  const statTiles = [
    {
      key: 'orders',
      label: 'Orders',
      value: orders.length,
      icon: ShoppingBag,
      highlighted: true,
      onClick: () => setActiveTab('orders'),
    },
    {
      key: 'menu',
      label: 'Menu Items',
      value: menuItems.length,
      icon: UtensilsCrossed,
      highlighted: false,
      onClick: () => setActiveTab('menu'),
    },
    {
      key: 'revenue',
      label: 'Revenue',
      value: `₦${totalSales.toLocaleString()}`,
      icon: Coins,
      highlighted: false,
      onClick: () => setActiveTab('revenue'),
    },
    {
      key: 'wallet',
      label: 'Wallet',
      value: `₦${Number(walletBalance).toLocaleString()}`,
      icon: Wallet,
      highlighted: false,
      onClick: () => setActiveTab('revenue'),
    },
  ];

  return (
    <PageContainer title="Food Vendor Kitchen">
      <div
        style={{
          maxWidth: '920px',
          margin: '0 auto',
          padding: '0.45rem 0 4.5rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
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
              Here&apos;s your food business overview today.
            </p>
          </div>

          <button
            type="button"
            onClick={loadData}
            aria-label="Refresh Kitchen Data"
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

        {/* Kitchen Profile Banner Card (matches Food Vendor mockup) */}
        <div
          style={{
            position: 'relative',
            overflow: 'hidden',
            background: isDark
              ? 'linear-gradient(135deg, #1b1d2b 0%, #131622 100%)'
              : 'linear-gradient(135deg, #ffffff 0%, #fffdf7 100%)',
            borderRadius: '22px',
            border: `1px solid ${isDark ? 'rgba(245,185,66,0.22)' : 'rgba(15,23,42,0.08)'}`,
            boxShadow: isDark ? '0 14px 32px rgba(0,0,0,0.28)' : '0 10px 28px rgba(15,23,42,0.06)',
            minHeight: '116px',
            display: 'flex',
            alignItems: 'stretch',
            justifyContent: 'space-between',
          }}
        >
          {/* Left Identity Content */}
          <div
            style={{
              position: 'relative',
              zIndex: 2,
              display: 'flex',
              alignItems: 'center',
              gap: '0.85rem',
              padding: '1rem 0.65rem 1rem 1rem',
              flex: '1 1 62%',
              minWidth: 0,
            }}
          >
            <VendorAvatarUpload accent={pillGold} label="Kitchen Profile Picture" />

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
                  {kitchenTitle}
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
                <MapPin size={12} color="#d97706" style={{ flexShrink: 0 }} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{locationText}</span>
              </div>

              <div style={{ marginTop: '0.45rem', display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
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
                  <ShieldCheck size={12} /> Verified Food Vendor
                </span>
                <button
                  type="button"
                  onClick={() => setShowEditKitchen(true)}
                  style={{
                    background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.05)',
                    border: `1px solid ${cardBorder}`,
                    color: textPrimary,
                    fontSize: '0.67rem',
                    fontWeight: 800,
                    padding: '0.22rem 0.55rem',
                    borderRadius: '999px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.24rem',
                    cursor: 'pointer',
                  }}
                >
                  <Edit3 size={10} /> Edit Kitchen
                </button>
              </div>
            </div>
          </div>

          {/* Right Curved Golden Accent + Dish Preview */}
          <div
            style={{
              position: 'relative',
              width: 'clamp(108px, 31vw, 185px)',
              flexShrink: 0,
              overflow: 'hidden',
              borderTopLeftRadius: '64px',
              borderBottomLeftRadius: '80px',
              background: '#f5b942',
              paddingLeft: '7px',
              display: 'flex',
            }}
          >
            <img
              src={showcaseDishPhoto}
              alt="Kitchen Signature Dish"
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                borderTopLeftRadius: '58px',
                borderBottomLeftRadius: '74px',
                display: 'block',
              }}
            />
          </div>
        </div>

        {/* 4 Compact Stat Cards (Orders | Menu Items | Revenue | Wallet) */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '0.55rem' }}>
          {statTiles.map((tile) => {
            const Icon = tile.icon;
            return (
              <button
                key={tile.key}
                type="button"
                onClick={tile.onClick}
                style={{
                  background: tile.highlighted
                    ? isDark
                      ? 'linear-gradient(180deg, rgba(245,185,66,0.20) 0%, rgba(245,185,66,0.08) 100%)'
                      : 'linear-gradient(180deg, #fff5d9 0%, #fffbef 100%)'
                    : cardBg,
                  border: `1px solid ${
                    tile.highlighted
                      ? isDark
                        ? 'rgba(245,185,66,0.35)'
                        : 'rgba(245,185,66,0.45)'
                      : cardBorder
                  }`,
                  borderRadius: '18px',
                  padding: '0.78rem 0.35rem',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.28rem',
                  cursor: 'pointer',
                  boxShadow: isDark ? 'none' : '0 4px 12px rgba(15,23,42,0.04)',
                  minWidth: 0,
                  WebkitTapHighlightColor: 'transparent',
                }}
              >
                <div
                  style={{
                    width: '30px',
                    height: '30px',
                    borderRadius: '10px',
                    background: isDark ? 'rgba(245,185,66,0.12)' : 'rgba(245,185,66,0.14)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon size={15} color="#eab308" />
                </div>
                <div
                  style={{
                    fontFamily: 'Plus Jakarta Sans, sans-serif',
                    fontSize: 'clamp(0.88rem, 3vw, 1.15rem)',
                    fontWeight: 900,
                    color: textPrimary,
                    lineHeight: 1.15,
                    maxWidth: '100%',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {tile.value}
                </div>
                <span
                  style={{
                    fontSize: '0.66rem',
                    fontWeight: 700,
                    color: textSecondary,
                    lineHeight: 1.1,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {tile.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Two Pill Action Buttons (+ Add Dish / Snack | Manage Menu) */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.7rem' }}>
          <button
            type="button"
            onClick={openAddDish}
            style={{
              background: 'linear-gradient(135deg, #f5b942 0%, #eab308 100%)',
              color: '#0c0e14',
              border: 'none',
              borderRadius: '999px',
              padding: '0.82rem 0.85rem',
              fontFamily: 'Plus Jakarta Sans, sans-serif',
              fontWeight: 900,
              fontSize: '0.86rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem',
              boxShadow: '0 8px 20px rgba(245, 185, 66, 0.28)',
              WebkitTapHighlightColor: 'transparent',
            }}
          >
            <Plus size={16} strokeWidth={2.7} />
            <span>Add Dish / Snack</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('menu')}
            style={{
              background: cardBg,
              color: textPrimary,
              border: `1.5px solid ${cardBorder}`,
              borderRadius: '999px',
              padding: '0.82rem 0.85rem',
              fontFamily: 'Plus Jakarta Sans, sans-serif',
              fontWeight: 800,
              fontSize: '0.86rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem',
              boxShadow: isDark ? 'none' : '0 4px 12px rgba(15,23,42,0.04)',
              WebkitTapHighlightColor: 'transparent',
            }}
          >
            <Edit3 size={15} />
            <span>Manage Menu</span>
          </button>
        </div>

        {/* 3-Tab Pill Bar (Orders | Menu | Revenue) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '0.35rem',
            background: cardBg,
            padding: '0.32rem',
            borderRadius: '999px',
            border: `1px solid ${cardBorder}`,
            boxShadow: isDark ? 'none' : '0 4px 14px rgba(15,23,42,0.04)',
          }}
        >
          {[
            { id: 'orders', label: 'Orders', count: orders.length, icon: ShoppingBag },
            { id: 'menu', label: 'Menu', count: menuItems.length, icon: UtensilsCrossed },
            { id: 'revenue', label: 'Revenue', icon: BarChart3 },
          ].map((tab) => {
            const active = activeTab === tab.id;
            const TabIcon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                style={{
                  padding: '0.66rem 0.5rem',
                  borderRadius: '999px',
                  border: 'none',
                  background: active ? (isDark ? '#f5b942' : '#151822') : 'transparent',
                  color: active ? (isDark ? '#0c0e14' : '#ffffff') : textSecondary,
                  fontFamily: 'Plus Jakarta Sans, sans-serif',
                  fontWeight: 800,
                  fontSize: '0.8rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.35rem',
                  transition: 'background 0.2s ease, color 0.2s ease',
                  WebkitTapHighlightColor: 'transparent',
                }}
              >
                <TabIcon size={14} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Active Tab Content */}
        {loading ? (
          <StyleCornerLoader size="md" label="StyleCorner" sublabel="Loading Kitchen Hub" minHeight="32vh" />
        ) : activeTab === 'orders' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {orders.length === 0 ? (
              <div
                style={{
                  background: cardBg,
                  border: `1px solid ${cardBorder}`,
                  borderRadius: '22px',
                  padding: '2.4rem 1.25rem',
                  textAlign: 'center',
                  boxShadow: isDark ? 'none' : '0 8px 24px rgba(15,23,42,0.04)',
                }}
              >
                {/* Golden Food Cloche Illustration */}
                <div
                  style={{
                    width: '68px',
                    height: '68px',
                    margin: '0 auto 0.85rem',
                    borderRadius: '50%',
                    background: isDark ? 'rgba(245,185,66,0.12)' : 'rgba(245,185,66,0.14)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="#eab308" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 17h18" />
                    <path d="M5 17a7 7 0 0 1 14 0" fill="rgba(245,185,66,0.22)" />
                    <path d="M12 7V5" />
                    <path d="M2 17h20v1.5a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 2 18.5V17z" />
                  </svg>
                </div>

                <h3
                  style={{
                    fontFamily: 'Plus Jakarta Sans, sans-serif',
                    fontSize: '1.12rem',
                    fontWeight: 900,
                    color: textPrimary,
                    margin: '0 0 0.4rem',
                  }}
                >
                  No Paid Food Orders Yet
                </h3>
                <p
                  style={{
                    fontSize: '0.82rem',
                    color: textSecondary,
                    maxWidth: '330px',
                    margin: '0 auto 1.2rem',
                    lineHeight: 1.5,
                  }}
                >
                  When verified customers order dishes or snacks from the marketplace, they&apos;ll appear here.
                </p>

                <button
                  type="button"
                  onClick={openMarketplace}
                  style={{
                    background: cardBg,
                    color: textPrimary,
                    border: '1.5px solid rgba(245, 185, 66, 0.5)',
                    borderRadius: '999px',
                    padding: '0.68rem 1.25rem',
                    fontFamily: 'Plus Jakarta Sans, sans-serif',
                    fontWeight: 800,
                    fontSize: '0.84rem',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                  }}
                >
                  <Store size={15} color="#eab308" />
                  <span>Explore Marketplace</span>
                  <ExternalLink size={13} color="#eab308" />
                </button>
              </div>
            ) : (
              orders.map((ord) => {
                const shortId = String(ord._id).slice(-6).toUpperCase();
                const isDelivered =
                  (ord.status || '').toLowerCase() === 'delivered' ||
                  (ord.trackingStatus || '').toLowerCase() === 'delivered';
                const busy = updatingOrderId === ord._id;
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
                        <span
                          style={{
                            fontSize: '0.68rem',
                            fontWeight: 800,
                            color: '#d97706',
                            letterSpacing: '0.05em',
                          }}
                        >
                          FOOD ORDER #{shortId} · {ord.trackingStatus || ord.status || 'Order Placed'}
                        </span>
                        <h3
                          style={{
                            fontFamily: 'Plus Jakarta Sans, sans-serif',
                            fontSize: '0.98rem',
                            fontWeight: 800,
                            color: textPrimary,
                            margin: '0.2rem 0',
                          }}
                        >
                          {ord.item}
                        </h3>
                        <p style={{ fontSize: '0.76rem', color: textSecondary, margin: 0 }}>
                          Customer: <strong style={{ color: textPrimary }}>{ord.name}</strong> · {ord.phone}
                        </p>
                        <p style={{ fontSize: '0.75rem', color: textSecondary, margin: '0.15rem 0 0' }}>
                          📍 {ord.address}
                        </p>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div
                          style={{
                            fontFamily: 'Plus Jakarta Sans, sans-serif',
                            fontSize: '1.15rem',
                            fontWeight: 900,
                            color: '#eab308',
                          }}
                        >
                          ₦{Number(ord.totalPrice ?? ord.price ?? 0).toLocaleString()}
                        </div>
                        <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#10b981' }}>
                          {ord.escrowReleased ? 'Payout Released ✓' : 'Held in Escrow'}
                        </span>
                      </div>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '0.45rem',
                        borderTop: `1px solid ${cardBorder}`,
                        paddingTop: '0.75rem',
                      }}
                    >
                      {!isDelivered && (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleKitchenOrderStage(ord._id, 'preparing', 'Preparing')}
                            style={{
                              padding: '0.45rem 0.75rem',
                              borderRadius: '10px',
                              border: '1px solid rgba(251,146,60,0.35)',
                              background: 'rgba(251,146,60,0.12)',
                              color: '#ea580c',
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.25rem',
                            }}
                          >
                            <Clock size={13} /> Preparing
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleKitchenOrderStage(ord._id, 'shipped', 'Out for Delivery')}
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
                              gap: '0.25rem',
                            }}
                          >
                            <Truck size={13} /> Out for Delivery
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleKitchenOrderStage(ord._id, 'delivered', 'Delivered')}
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
                              gap: '0.25rem',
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
                            padding: '0.45rem 0.75rem',
                            borderRadius: '10px',
                            border: '1px solid rgba(16,185,129,0.35)',
                            background: 'rgba(16,185,129,0.12)',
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
                        <MessageSquare size={13} /> Chat ({ord.messages?.length || 0})
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : activeTab === 'menu' ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(215px, 1fr))', gap: '0.85rem' }}>
            {menuItems.length === 0 ? (
              <div
                style={{
                  gridColumn: '1 / -1',
                  background: cardBg,
                  border: `1px solid ${cardBorder}`,
                  borderRadius: '22px',
                  padding: '2.5rem 1.25rem',
                  textAlign: 'center',
                  color: textSecondary,
                }}
              >
                <UtensilsCrossed size={36} color="#eab308" style={{ opacity: 0.78, marginBottom: '0.6rem' }} />
                <h3 style={{ fontFamily: 'Plus Jakarta Sans', color: textPrimary, margin: '0 0 0.3rem', fontSize: '1.05rem' }}>
                  Your Food Menu is Empty
                </h3>
                <p style={{ margin: '0 0 1rem', fontSize: '0.82rem' }}>
                  Add jollof meals, meat pies, small chops, grills, or smoothies to go live on the Food Menu page.
                </p>
                <button
                  type="button"
                  onClick={openAddDish}
                  style={{
                    background: 'linear-gradient(135deg, #f5b942 0%, #eab308 100%)',
                    color: '#0c0e14',
                    border: 'none',
                    borderRadius: '999px',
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
                      background: cardBg,
                      border: `1px solid ${cardBorder}`,
                      borderRadius: '18px',
                      padding: '0.8rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.45rem',
                      opacity: avail ? 1 : 0.72,
                    }}
                  >
                    <div
                      style={{
                        height: '140px',
                        borderRadius: '12px',
                        overflow: 'hidden',
                        background: '#0e111a',
                        position: 'relative',
                      }}
                    >
                      <img src={it.image} alt={it.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      <span
                        style={{
                          position: 'absolute',
                          top: '8px',
                          left: '8px',
                          background: avail ? 'rgba(16,185,129,0.92)' : 'rgba(239,68,68,0.92)',
                          color: '#ffffff',
                          fontSize: '0.64rem',
                          fontWeight: 800,
                          padding: '0.16rem 0.5rem',
                          borderRadius: '999px',
                        }}
                      >
                        {avail ? 'Available' : 'Sold Out'}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.66rem', fontWeight: 800, color: '#d97706', textTransform: 'uppercase' }}>
                      {it.category} · ⏱ {it.prepTime || '25 mins'}
                    </div>
                    <h4 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.92rem', fontWeight: 800, color: textPrimary, margin: 0 }}>
                      {it.title}
                    </h4>
                    <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1rem', fontWeight: 900, color: '#eab308' }}>
                      ₦{Number(it.price).toLocaleString()}
                    </div>
                    <div style={{ display: 'flex', gap: '0.4rem', marginTop: 'auto', paddingTop: '0.35rem' }}>
                      <button
                        type="button"
                        onClick={() => handleToggleAvailability(it)}
                        style={{
                          flex: 1,
                          padding: '0.42rem',
                          borderRadius: '10px',
                          border: `1px solid ${cardBorder}`,
                          background: 'transparent',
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
                          padding: '0.42rem 0.55rem',
                          borderRadius: '10px',
                          border: `1px solid ${cardBorder}`,
                          background: 'transparent',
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
                          padding: '0.42rem 0.55rem',
                          borderRadius: '10px',
                          border: '1px solid rgba(239,68,68,0.3)',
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
                );
              })
            )}
          </div>
        ) : (
          /* Revenue & Wallet Tab */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div
              className="keep-white"
              style={{
                background: 'linear-gradient(135deg, #1b1d26 0%, #101116 100%)',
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
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', color: '#cbd5e1', fontWeight: 700 }}>
                  <Wallet size={15} color="#f5b942" />
                  <span>Kitchen Wallet Balance</span>
                </div>
                <div
                  style={{
                    fontFamily: 'Plus Jakarta Sans, sans-serif',
                    fontSize: '2rem',
                    fontWeight: 900,
                    color: '#f5b942',
                    margin: '0.25rem 0',
                  }}
                >
                  ₦{Number(walletBalance).toLocaleString()}
                </div>
                <div style={{ fontSize: '0.75rem', color: '#34d399', fontWeight: 700 }}>
                  🛡️ ₦{escrowHeldAmount.toLocaleString()} held in Escrow until delivered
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
                  padding: '0.7rem 1.2rem',
                  fontFamily: 'Plus Jakarta Sans, sans-serif',
                  fontWeight: 900,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                <span>Withdraw Earnings</span>
                <ArrowUpRight size={15} />
              </button>
            </div>

            <div style={{ background: cardBg, border: `1px solid ${cardBorder}`, borderRadius: '20px', padding: '1rem' }}>
              <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.95rem', fontWeight: 800, color: textPrimary, margin: '0 0 0.75rem' }}>
                Order Earnings Breakdown
              </h3>
              {orders.length === 0 ? (
                <p style={{ margin: 0, fontSize: '0.8rem', color: textSecondary }}>
                  Completed &amp; paid food orders will show your gross sales and escrow release ledger here.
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
        title={chatOrder ? `Food Order #${String(chatOrder._id).slice(-6).toUpperCase()} Chat` : 'Chat'}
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
                      background: m.senderRole === 'food_vendor' ? '#f5b942' : isDark ? '#1e2230' : '#f1f5f9',
                      color: m.senderRole === 'food_vendor' ? '#0c0e14' : textPrimary,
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
