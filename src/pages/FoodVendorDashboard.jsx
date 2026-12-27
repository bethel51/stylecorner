import React, { useState, useEffect, useCallback } from 'react';
import {
  UtensilsCrossed,
  Plus,
  Edit3,
  Trash2,
  Wallet,
  ChefHat,
  Clock,
  CheckCircle2,
  Upload,
  RefreshCw,
  LogOut,
  MapPin,
  ShieldCheck,
  MessageSquare,
  Send,
  Phone,
  Truck,
} from 'lucide-react';
import { api } from '../services/api';
import { uploadToCloudinary } from '../services/cloudinary';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { PageContainer } from '../components/common/PageContainer';
import { BottomSheet } from '../components/common/BottomSheet';
import { WithdrawFundsModal } from '../components/common/WithdrawFundsModal';
import { StyleCornerLoader } from '../components/common/StyleCornerLoader';
import { VendorActivationGate, isVendorAccountActivated } from '../components/vendor/VendorActivationGate';
import { VendorAvatarUpload } from '../components/vendor/VendorAvatarUpload';

const FOOD_CATEGORIES = [
  'Meals',
  'Snacks & Pastries',
  'Small Chops',
  'Drinks & Smoothies',
  'Grill & Protein',
  'Combos',
];

export const FoodVendorDashboard = () => {
  const { user, logout, updateUser, showToast } = useAuth();
  const { isDark } = useTheme();

  const [activatedOverride, setActivatedOverride] = useState(false);
  const isActivated = activatedOverride || isVendorAccountActivated(user);

  const [activeTab, setActiveTab] = useState('orders'); // 'orders' | 'menu'
  const [menuItems, setMenuItems] = useState([]);
  const [orders, setOrders] = useState([]);
  const [walletBalance, setWalletBalance] = useState(user?.walletBalance ?? 0);
  const [loading, setLoading] = useState(true);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);

  const [showFoodSheet, setShowFoodSheet] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [savingItem, setSavingItem] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [foodForm, setFoodForm] = useState({
    title: '',
    category: 'Meals',
    price: '',
    prepTime: '25 mins',
    desc: '',
    image: '',
    isAvailable: true,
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

  const openAddDish = () => {
    setEditingItem(null);
    setFoodForm({
      title: '',
      category: 'Meals',
      price: '',
      prepTime: '25 mins',
      desc: '',
      image: '',
      isAvailable: true,
    });
    setShowFoodSheet(true);
  };

  const openEditDish = (item) => {
    setEditingItem(item);
    setFoodForm({
      title: item.title || '',
      category: item.category || 'Meals',
      price: String(item.price || ''),
      prepTime: item.prepTime || '25 mins',
      desc: item.desc || '',
      image: item.image || '',
      isAvailable: item.isAvailable !== false,
    });
    setShowFoodSheet(true);
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const url = await uploadToCloudinary(file);
      setFoodForm((p) => ({ ...p, image: url }));
      showToast('Food photo uploaded!', 'success');
    } catch (err) {
      showToast(err.message || 'Upload failed', 'error');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSaveFoodItem = async (e) => {
    e.preventDefault();
    if (!foodForm.title.trim() || !foodForm.price || Number(foodForm.price) <= 0 || !foodForm.image.trim()) {
      showToast('Please enter dish name, price, and photo.', 'error');
      return;
    }
    setSavingItem(true);
    try {
      const payload = {
        title: foodForm.title.trim(),
        category: foodForm.category,
        price: Number(foodForm.price),
        prepTime: foodForm.prepTime.trim() || '25 mins',
        desc: foodForm.desc.trim(),
        image: foodForm.image.trim(),
        isAvailable: foodForm.isAvailable,
      };
      if (editingItem) {
        const updated = await api.updateFoodItem(editingItem._id, payload);
        setMenuItems((prev) => prev.map((it) => (it._id === updated._id ? updated : it)));
        showToast('Food menu item updated!', 'success');
      } else {
        const created = await api.createFoodItem(payload);
        setMenuItems((prev) => [created, ...prev]);
        showToast('Dish published live to the Food Menu page!', 'success');
      }
      setShowFoodSheet(false);
    } catch (err) {
      showToast(err.message || 'Failed to save menu item', 'error');
    } finally {
      setSavingItem(false);
    }
  };

  const handleToggleAvailability = async (item) => {
    try {
      const updated = await api.updateFoodItem(item._id, { isAvailable: !(item.isAvailable !== false) });
      setMenuItems((prev) => prev.map((it) => (it._id === updated._id ? updated : it)));
      showToast(updated.isAvailable ? `"${updated.title}" marked Available` : `"${updated.title}" marked Sold Out`, 'accent');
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
  const cardBorder = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
  const textPrimary = isDark ? '#ffffff' : '#0F172A';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';
  const totalSales = orders.reduce((s, o) => s + (Number(o.totalPrice ?? o.price) || 0), 0);
  const escrowHeldAmount = orders
    .filter((o) => !o.escrowReleased && (o.status || '').toLowerCase() !== 'delivered')
    .reduce((s, o) => s + (Number(o.totalPrice ?? o.price) || 0), 0);
  const activeOrdersCount = orders.filter((o) => (o.status || '').toLowerCase() !== 'delivered').length;

  return (
    <PageContainer title="Food Vendor Kitchen">
      <div style={{ maxWidth: '960px', margin: '0 auto', padding: '0.5rem 0 4.5rem', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
        {/* Kitchen Header */}
        <div
          style={{
            background: isDark
              ? 'linear-gradient(135deg, #1b1724 0%, #10131e 100%)'
              : 'linear-gradient(135deg, #ffffff 0%, #fff7ed 100%)',
            borderRadius: '22px',
            border: '1px solid rgba(251, 146, 60, 0.35)',
            padding: '1.25rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.9rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', minWidth: 0, flex: '1 1 240px' }}>
            <VendorAvatarUpload accent="#fb923c" label="Kitchen Profile Picture" />
            <div style={{ minWidth: 0 }}>
              <span
                style={{
                  background: 'rgba(16, 185, 129, 0.14)',
                  border: '1px solid rgba(16, 185, 129, 0.35)',
                  color: '#10b981',
                  fontSize: '0.68rem',
                  fontWeight: 800,
                  padding: '0.18rem 0.6rem',
                  borderRadius: '999px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  marginBottom: '0.35rem',
                }}
              >
                <ShieldCheck size={12} /> ₦4,000 Verified Food Vendor
              </span>
              <h1 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.45rem', fontWeight: 900, color: textPrimary, margin: '0 0 0.2rem' }}>
                {user?.businessName || `${user?.firstname || 'Kitchen'}'s Food Hub`}
              </h1>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: textSecondary, fontSize: '0.78rem' }}>
                <MapPin size={13} color="#fb923c" />
                <span>{[user?.businessAddress || user?.address, user?.state].filter(Boolean).join(', ') || 'Kitchen Location'}</span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={openAddDish}
              style={{
                background: 'linear-gradient(135deg, #f5b942 0%, #d49617 100%)',
                color: '#0c0e14',
                border: 'none',
                borderRadius: '12px',
                padding: '0.6rem 0.95rem',
                fontFamily: 'Plus Jakarta Sans',
                fontWeight: 800,
                fontSize: '0.82rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
              }}
            >
              <Plus size={15} /> Add Dish / Snack
            </button>
            <button
              type="button"
              onClick={loadData}
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '12px',
                background: isDark ? '#1e2230' : '#f1f5f9',
                border: `1px solid ${cardBorder}`,
                color: textPrimary,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
              title="Refresh"
            >
              <RefreshCw size={15} />
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem' }}>
          <div style={{ background: cardBg, border: `1px solid ${cardBorder}`, borderRadius: '18px', padding: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
              <span style={{ fontSize: '0.7rem', fontWeight: 700, color: textSecondary }}>KITCHEN WALLET</span>
              <Wallet size={15} color="#f5b942" />
            </div>
            <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.35rem', fontWeight: 900, color: isDark ? '#f5b942' : '#b45309', marginBottom: '0.2rem' }}>
              ₦{Number(walletBalance).toLocaleString()}
            </div>
            <div style={{ fontSize: '0.68rem', color: isDark ? '#10b981' : '#047857', fontWeight: 700, marginBottom: '0.45rem' }}>
              🛡️ ₦{escrowHeldAmount.toLocaleString()} held in Escrow
            </div>
            <button
              type="button"
              onClick={() => setShowWithdrawModal(true)}
              style={{
                background: 'rgba(245, 185, 66, 0.14)',
                border: '1px solid rgba(245, 185, 66, 0.35)',
                color: isDark ? '#f5b942' : '#b45309',
                borderRadius: '8px',
                padding: '0.28rem 0.65rem',
                fontSize: '0.7rem',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              Withdraw
            </button>
          </div>

          <div style={{ background: cardBg, border: `1px solid ${cardBorder}`, borderRadius: '18px', padding: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
              <span style={{ fontSize: '0.7rem', fontWeight: 700, color: textSecondary }}>FOOD ORDERS</span>
              <ChefHat size={15} color="#fb923c" />
            </div>
            <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.35rem', fontWeight: 900, color: textPrimary }}>
              {orders.length}
            </div>
            <span style={{ fontSize: '0.72rem', color: activeOrdersCount > 0 ? '#fb923c' : '#10b981', fontWeight: 700 }}>
              {activeOrdersCount} awaiting prep/delivery
            </span>
          </div>

          <div style={{ background: cardBg, border: `1px solid ${cardBorder}`, borderRadius: '18px', padding: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
              <span style={{ fontSize: '0.7rem', fontWeight: 700, color: textSecondary }}>MENU ITEMS</span>
              <UtensilsCrossed size={15} color="#10b981" />
            </div>
            <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.35rem', fontWeight: 900, color: textPrimary }}>
              {menuItems.length}
            </div>
            <span style={{ fontSize: '0.72rem', color: textSecondary }}>Live on Food Menu</span>
          </div>

          <div style={{ background: cardBg, border: `1px solid ${cardBorder}`, borderRadius: '18px', padding: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
              <span style={{ fontSize: '0.7rem', fontWeight: 700, color: textSecondary }}>FOOD REVENUE</span>
              <Wallet size={15} color="#3b82f6" />
            </div>
            <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.35rem', fontWeight: 900, color: textPrimary }}>
              ₦{totalSales.toLocaleString()}
            </div>
            <span style={{ fontSize: '0.72rem', color: textSecondary }}>Customer-only orders</span>
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.45rem', background: cardBg, padding: '0.35rem', borderRadius: '16px', border: `1px solid ${cardBorder}` }}>
          {[
            { id: 'orders', label: `Live Food Orders (${orders.length})` },
            { id: 'menu', label: `Food & Snacks Menu (${menuItems.length})` },
          ].map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                style={{
                  padding: '0.7rem 0.6rem',
                  borderRadius: '12px',
                  border: 'none',
                  background: active ? 'linear-gradient(135deg, #f5b942 0%, #d49617 100%)' : 'transparent',
                  color: active ? '#0c0e14' : textSecondary,
                  fontFamily: 'Plus Jakarta Sans',
                  fontWeight: 800,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                }}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {loading ? (
          <StyleCornerLoader size="md" label="StyleCorner" sublabel="Loading Kitchen Hub" minHeight="32vh" />
        ) : activeTab === 'orders' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {orders.length === 0 ? (
              <div style={{ background: cardBg, border: `1px solid ${cardBorder}`, borderRadius: '20px', padding: '2.5rem 1.25rem', textAlign: 'center', color: textSecondary }}>
                <ChefHat size={36} color="#fb923c" style={{ opacity: 0.75, marginBottom: '0.6rem' }} />
                <h3 style={{ fontFamily: 'Plus Jakarta Sans', color: textPrimary, margin: '0 0 0.3rem', fontSize: '1.05rem' }}>No Paid Food Orders Yet</h3>
                <p style={{ margin: 0, fontSize: '0.82rem' }}>When verified Customers order dishes or snacks from the Food Menu page, they arrive exclusively here.</p>
              </div>
            ) : (
              orders.map((ord) => {
                const shortId = String(ord._id).slice(-6).toUpperCase();
                const isDelivered = (ord.status || '').toLowerCase() === 'delivered' || (ord.trackingStatus || '').toLowerCase() === 'delivered';
                const busy = updatingOrderId === ord._id;
                const cleanPhone = (ord.phone || '').replace(/[^0-9+]/g, '');
                const waDigits = cleanPhone.startsWith('+') ? cleanPhone.slice(1) : cleanPhone.startsWith('0') ? `234${cleanPhone.slice(1)}` : cleanPhone;

                return (
                  <div key={ord._id} style={{ background: cardBg, border: `1px solid ${cardBorder}`, borderRadius: '20px', padding: '1.1rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.6rem', marginBottom: '0.75rem' }}>
                      <div>
                        <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#fb923c', letterSpacing: '0.05em' }}>
                          FOOD ORDER #{shortId} · {ord.trackingStatus || ord.status || 'Order Placed'}
                        </span>
                        <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.98rem', fontWeight: 800, color: textPrimary, margin: '0.2rem 0' }}>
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
                        <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.15rem', fontWeight: 900, color: '#f5b942' }}>
                          ₦{Number(ord.totalPrice ?? ord.price ?? 0).toLocaleString()}
                        </div>
                        <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#10b981' }}>
                          {ord.escrowReleased ? 'Payout Released ✓' : 'Paid'}
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', borderTop: `1px solid ${cardBorder}`, paddingTop: '0.75rem' }}>
                      {!isDelivered && (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleKitchenOrderStage(ord._id, 'preparing', 'Preparing')}
                            style={{ padding: '0.45rem 0.75rem', borderRadius: '10px', border: '1px solid rgba(251,146,60,0.35)', background: 'rgba(251,146,60,0.12)', color: '#fb923c', fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                          >
                            <Clock size={13} /> Preparing
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleKitchenOrderStage(ord._id, 'shipped', 'Out for Delivery')}
                            style={{ padding: '0.45rem 0.75rem', borderRadius: '10px', border: '1px solid rgba(59,130,246,0.35)', background: 'rgba(59,130,246,0.12)', color: '#60a5fa', fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                          >
                            <Truck size={13} /> Out for Delivery
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleKitchenOrderStage(ord._id, 'delivered', 'Delivered')}
                            style={{ padding: '0.45rem 0.85rem', borderRadius: '10px', border: 'none', background: '#10b981', color: '#ffffff', fontSize: '0.74rem', fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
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
                          style={{ padding: '0.45rem 0.75rem', borderRadius: '10px', border: '1px solid rgba(16,185,129,0.35)', background: 'rgba(16,185,129,0.12)', color: '#10b981', fontSize: '0.74rem', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                        >
                          <Phone size={12} /> WhatsApp
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => setChatOrder(ord)}
                        style={{ marginLeft: 'auto', padding: '0.45rem 0.8rem', borderRadius: '10px', border: '1px solid rgba(245,185,66,0.35)', background: 'rgba(245,185,66,0.12)', color: isDark ? '#f5b942' : '#b45309', fontSize: '0.74rem', fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                      >
                        <MessageSquare size={13} /> Chat ({ord.messages?.length || 0})
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(215px, 1fr))', gap: '0.85rem' }}>
            {menuItems.length === 0 ? (
              <div style={{ gridColumn: '1 / -1', background: cardBg, border: `1px solid ${cardBorder}`, borderRadius: '20px', padding: '2.5rem 1.25rem', textAlign: 'center', color: textSecondary }}>
                <UtensilsCrossed size={36} color="#fb923c" style={{ opacity: 0.75, marginBottom: '0.6rem' }} />
                <h3 style={{ fontFamily: 'Plus Jakarta Sans', color: textPrimary, margin: '0 0 0.3rem', fontSize: '1.05rem' }}>Your Food Menu is Empty</h3>
                <p style={{ margin: '0 0 1rem', fontSize: '0.82rem' }}>Add jollof meals, meat pies, small chops, grills, or smoothies to go live on the dedicated Food Menu page.</p>
                <button
                  type="button"
                  onClick={openAddDish}
                  style={{ background: '#f5b942', color: '#0c0e14', border: 'none', borderRadius: '12px', padding: '0.65rem 1.1rem', fontWeight: 800, cursor: 'pointer' }}
                >
                  + Add Your First Dish / Snack
                </button>
              </div>
            ) : (
              menuItems.map((it) => {
                const avail = it.isAvailable !== false;
                return (
                  <div key={it._id} style={{ background: cardBg, border: `1px solid ${cardBorder}`, borderRadius: '18px', padding: '0.8rem', display: 'flex', flexDirection: 'column', gap: '0.45rem', opacity: avail ? 1 : 0.72 }}>
                    <div style={{ height: '140px', borderRadius: '12px', overflow: 'hidden', background: '#0e111a', position: 'relative' }}>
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
                    <div style={{ fontSize: '0.66rem', fontWeight: 800, color: '#fb923c', textTransform: 'uppercase' }}>
                      {it.category} · ⏱ {it.prepTime || '25 mins'}
                    </div>
                    <h4 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.92rem', fontWeight: 800, color: textPrimary, margin: 0 }}>{it.title}</h4>
                    <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1rem', fontWeight: 900, color: '#f5b942' }}>
                      ₦{Number(it.price).toLocaleString()}
                    </div>
                    <div style={{ display: 'flex', gap: '0.4rem', marginTop: 'auto', paddingTop: '0.35rem' }}>
                      <button
                        type="button"
                        onClick={() => handleToggleAvailability(it)}
                        style={{ flex: 1, padding: '0.42rem', borderRadius: '10px', border: `1px solid ${cardBorder}`, background: 'transparent', color: avail ? '#f59e0b' : '#10b981', fontSize: '0.72rem', fontWeight: 800, cursor: 'pointer' }}
                      >
                        {avail ? 'Mark Sold Out' : 'Restock'}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditDish(it)}
                        style={{ padding: '0.42rem 0.55rem', borderRadius: '10px', border: `1px solid ${cardBorder}`, background: 'transparent', color: textPrimary, cursor: 'pointer' }}
                        aria-label="Edit dish"
                      >
                        <Edit3 size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDish(it)}
                        style={{ padding: '0.42rem 0.55rem', borderRadius: '10px', border: '1px solid rgba(239,68,68,0.3)', background: 'rgba(239,68,68,0.08)', color: '#ef4444', cursor: 'pointer' }}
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
        )}

        <button
          type="button"
          onClick={logout}
          style={{
            marginTop: '0.5rem',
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

      {/* Add / Edit Food Dish Sheet */}
      <BottomSheet
        isOpen={showFoodSheet}
        onClose={() => setShowFoodSheet(false)}
        title={editingItem ? 'Edit Food / Snack Item' : 'Add Dish / Snack to Menu'}
      >
        <form onSubmit={handleSaveFoodItem} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', paddingBottom: '1rem' }}>
          <div>
            <label className="app-label">Dish or Snack Name *</label>
            <input
              type="text"
              required
              value={foodForm.title}
              onChange={(e) => setFoodForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g. Smokey Jollof & Peppered Chicken, Meat Pie Box"
              className="app-input"
              style={{ fontSize: '16px' }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
            <div>
              <label className="app-label">Category *</label>
              <select
                value={foodForm.category}
                onChange={(e) => setFoodForm((p) => ({ ...p, category: e.target.value }))}
                className="app-input"
                style={{ fontSize: '16px', appearance: 'auto' }}
              >
                {FOOD_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="app-label">Price (₦) *</label>
              <input
                type="number"
                required
                min="50"
                value={foodForm.price}
                onChange={(e) => setFoodForm((p) => ({ ...p, price: e.target.value }))}
                placeholder="3500"
                className="app-input"
                style={{ fontSize: '16px' }}
              />
            </div>
          </div>

          <div>
            <label className="app-label">Prep Time</label>
            <input
              type="text"
              value={foodForm.prepTime}
              onChange={(e) => setFoodForm((p) => ({ ...p, prepTime: e.target.value }))}
              placeholder="e.g. 20 mins"
              className="app-input"
              style={{ fontSize: '16px' }}
            />
          </div>

          <div>
            <label className="app-label">Food Photo *</label>
            <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
              <label
                style={{
                  padding: '0.65rem 0.95rem',
                  borderRadius: '12px',
                  background: '#f5b942',
                  color: '#0c0e14',
                  fontWeight: 800,
                  fontSize: '0.78rem',
                  cursor: uploadingPhoto ? 'wait' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                <Upload size={14} /> {uploadingPhoto ? 'Uploading...' : 'Upload Photo'}
                <input type="file" accept="image/*" onChange={handlePhotoUpload} disabled={uploadingPhoto} style={{ display: 'none' }} />
              </label>
              {foodForm.image && (
                <img src={foodForm.image} alt="Preview" style={{ width: '44px', height: '44px', borderRadius: '10px', objectFit: 'cover' }} />
              )}
            </div>
          </div>

          <div>
            <label className="app-label">Menu Description</label>
            <textarea
              rows={3}
              value={foodForm.desc}
              onChange={(e) => setFoodForm((p) => ({ ...p, desc: e.target.value }))}
              placeholder="Portion size, spice level, sides included..."
              className="app-textarea"
              style={{ width: '100%', padding: '0.7rem', borderRadius: '12px', fontSize: '16px', boxSizing: 'border-box' }}
            />
          </div>

          <button
            type="submit"
            disabled={savingItem || uploadingPhoto}
            className="app-btn app-btn-accent"
            style={{ minHeight: '48px', borderRadius: '14px', fontWeight: 900 }}
          >
            {savingItem ? 'Saving...' : editingItem ? 'Save Menu Changes' : 'Publish to Food Menu'}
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
              {(!chatOrder.messages || chatOrder.messages.length === 0) ? (
                <p style={{ textAlign: 'center', color: textSecondary, fontSize: '0.8rem' }}>No messages yet. Update {chatOrder.name} below.</p>
              ) : (
                chatOrder.messages.map((m, i) => (
                  <div
                    key={i}
                    style={{
                      alignSelf: m.senderRole === 'food_vendor' ? 'flex-end' : 'flex-start',
                      background: m.senderRole === 'food_vendor' ? '#f5b942' : (isDark ? '#1e2230' : '#f1f5f9'),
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
    </PageContainer>
  );
};
