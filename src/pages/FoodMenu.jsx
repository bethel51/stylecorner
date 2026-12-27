import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  UtensilsCrossed,
  Search,
  MapPin,
  Clock,
  Plus,
  Minus,
  ShoppingBag,
  ArrowRight,
  ShieldCheck,
  X,
  Lock,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { PageContainer } from '../components/common/PageContainer';
import { BottomSheet } from '../components/common/BottomSheet';
import { StyleCornerLoader, StyleCornerLoadingOverlay } from '../components/common/StyleCornerLoader';
import { SEOHead } from '../components/common/SEOHead';
import { formatUserAddress } from '../utils/locations';

const MENU_CATEGORIES = [
  'All',
  'Meals',
  'Snacks & Pastries',
  'Small Chops',
  'Drinks & Smoothies',
  'Grill & Protein',
  'Combos',
];

export const FoodMenu = () => {
  const navigate = useNavigate();
  const { user, isAuthenticated, role, showToast } = useAuth();
  const { isDark } = useTheme();

  const [foodItems, setFoodItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');

  // Dedicated Food Tray (strictly separate from Beauty Store Cart)
  const [tray, setTray] = useState([]);
  const [showCheckoutSheet, setShowCheckoutSheet] = useState(false);
  const [deliveryAddress, setDeliveryAddress] = useState(() => formatUserAddress(user));
  const [submittingCheckout, setSubmittingCheckout] = useState(false);

  const isCustomer = isAuthenticated && role === 'customer';

  useEffect(() => {
    const savedAddr = formatUserAddress(user);
    if (savedAddr && !deliveryAddress) setDeliveryAddress(savedAddr);
  }, [user]);

  useEffect(() => {
    setLoading(true);
    api.getFoodItems()
      .then((list) => setFoodItems(Array.isArray(list) ? list : []))
      .catch(() => setFoodItems([]))
      .finally(() => setLoading(false));
  }, []);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return foodItems.filter((item) => {
      const catOk = activeCategory === 'All' || (item.category || '').toLowerCase() === activeCategory.toLowerCase();
      const searchOk =
        !q ||
        (item.title || '').toLowerCase().includes(q) ||
        (item.desc || '').toLowerCase().includes(q) ||
        (item.vendorName || '').toLowerCase().includes(q) ||
        (item.vendorState || '').toLowerCase().includes(q) ||
        (item.vendorAddress || '').toLowerCase().includes(q);
      return catOk && searchOk;
    });
  }, [foodItems, activeCategory, searchQuery]);

  const addToTray = (item) => {
    if (!isAuthenticated) {
      showToast('Please sign in with a Customer account to order food & snacks.', 'error');
      navigate('/login?redirect=/food-menu');
      return;
    }
    if (!isCustomer) {
      showToast('Strict Role Gate: Only Customer accounts can place food orders.', 'error');
      return;
    }
    if (item.isAvailable === false) {
      showToast('This item is currently sold out.', 'error');
      return;
    }
    setTray((prev) => {
      const found = prev.find((t) => String(t._id) === String(item._id));
      if (found) {
        return prev.map((t) => (String(t._id) === String(item._id) ? { ...t, quantity: t.quantity + 1 } : t));
      }
      return [...prev, { ...item, quantity: 1 }];
    });
    showToast(`Added "${item.title}" to Food Tray!`, 'success');
  };

  const updateTrayQty = (id, delta) => {
    setTray((prev) =>
      prev
        .map((t) => (String(t._id) === String(id) ? { ...t, quantity: t.quantity + delta } : t))
        .filter((t) => t.quantity > 0)
    );
  };

  const trayCount = tray.reduce((s, t) => s + t.quantity, 0);
  const trayTotal = tray.reduce((s, t) => s + Number(t.price) * t.quantity, 0);

  const handleCheckoutFood = async (e) => {
    e.preventDefault();
    if (!isCustomer) {
      showToast('Only Customer accounts can order from the Food Menu.', 'error');
      return;
    }
    if (tray.length === 0) return;
    const cleanAddr = (deliveryAddress || '').trim();
    if (!cleanAddr) {
      showToast('Please enter your delivery address.', 'error');
      return;
    }

    setSubmittingCheckout(true);
    try {
      const itemsText = tray.map((t) => `${t.title} (x${t.quantity})`).join(', ');
      const uniqueKitchenNames = Array.from(
        new Set(tray.map((t) => t.vendorName || 'Verified Food Vendor'))
      );
      const uniqueKitchenIds = Array.from(new Set(tray.map((t) => String(t.vendorId || '')).filter(Boolean)));
      const kitchenSummary =
        uniqueKitchenIds.length > 1
          ? `${uniqueKitchenNames.join(' & ')} (${uniqueKitchenIds.length} split orders)`
          : uniqueKitchenNames[0] || 'Verified Food Vendor';
      const payload = {
        name: `${user.firstname || ''} ${user.lastname || ''}`.trim() || 'Customer',
        email: user.email,
        phone: user.phone || 'N/A',
        item: itemsText,
        items: tray.map((t) => ({
          productId: t._id,
          title: t.title,
          price: Number(t.price),
          quantity: t.quantity,
          image: t.image,
          orderChannel: 'food',
          sellerType: 'food_vendor',
          vendorId: t.vendorId,
          vendorName: t.vendorName,
        })),
        orderChannel: 'food',
        sellerType: 'food_vendor',
        vendorId: uniqueKitchenIds.length === 1 ? tray[0]?.vendorId : null,
        vendorName: kitchenSummary,
        price: trayTotal,
        totalPrice: trayTotal,
        address: cleanAddr,
        state: user.state || '',
        street: cleanAddr,
        status: 'processing',
        trackingStatus: 'Order Placed',
      };

      try {
        sessionStorage.setItem('sc_pending_order_payload', JSON.stringify(payload));
        sessionStorage.setItem('sc_pending_order_amount', String(trayTotal));
        sessionStorage.setItem('sc_pending_order_title', 'Food & Snacks Order');
        sessionStorage.removeItem('sc_pending_booking_payload');
        sessionStorage.removeItem('sc_pending_booking_id');
      } catch (_) {}

      await new Promise((r) => setTimeout(r, 1500));
      setShowCheckoutSheet(false);
      navigate('/payment', {
        state: {
          pendingOrderPayload: payload,
          title: 'Food & Snacks Order',
          amount: trayTotal,
          description: itemsText,
        },
      });
    } finally {
      setSubmittingCheckout(false);
    }
  };

  const cardBg = isDark ? '#151822' : '#ffffff';
  const cardBorder = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
  const textPrimary = isDark ? '#ffffff' : '#0F172A';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';

  return (
    <PageContainer showBack={true}>
      <SEOHead
        title="Food & Snacks Menu — Verified StyleCorner Kitchens"
        description="Order hot meals, snacks, pastries, small chops, grills, and drinks from verified Food Vendors on StyleCorner."
        canonicalPath="/food-menu"
      />

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem', paddingBottom: trayCount > 0 ? '6.5rem' : '2.5rem' }}>
        {/* Hero Banner */}
        <div
          style={{
            background: isDark
              ? 'linear-gradient(135deg, rgba(251, 146, 60, 0.16) 0%, #151822 100%)'
              : 'linear-gradient(135deg, #fff7ed 0%, #ffedd5 100%)',
            border: '1px solid rgba(251, 146, 60, 0.35)',
            borderRadius: '22px',
            padding: '1.2rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.85rem',
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#fb923c', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.25rem' }}>
              <UtensilsCrossed size={13} /> StyleCorner Food &amp; Snacks Hub
            </div>
            <h1 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.55rem', fontWeight: 900, color: textPrimary, margin: '0 0 0.25rem' }}>
              Food &amp; Snacks Menu
            </h1>
            <p style={{ fontSize: '0.8rem', color: textSecondary, margin: 0 }}>
              Fresh meals, pastries, small chops &amp; drinks from ₦4,000-verified Food Vendors. Customers only can order.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/store')}
            style={{
              background: isDark ? '#1e2230' : '#ffffff',
              border: `1px solid ${cardBorder}`,
              color: textPrimary,
              borderRadius: '12px',
              padding: '0.52rem 0.85rem',
              fontSize: '0.76rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.3rem',
            }}
          >
            <ShoppingBag size={14} color="#f5b942" /> Visit Beauty Store
          </button>
        </div>

        {/* Strict Customer-Only Notice if logged in as Expert/Vendor/Admin */}
        {isAuthenticated && !isCustomer && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.55rem',
              padding: '0.75rem 0.95rem',
              borderRadius: '14px',
              background: isDark ? 'rgba(239,68,68,0.1)' : '#fef2f2',
              border: '1px solid rgba(239,68,68,0.3)',
              color: isDark ? '#fca5a5' : '#b91c1c',
              fontSize: '0.78rem',
              fontWeight: 700,
            }}
          >
            <Lock size={15} style={{ flexShrink: 0 }} />
            <span>Browsing Mode: Only Customer accounts can place orders from the Food Menu.</span>
          </div>
        )}

        {/* Search Input */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            background: cardBg,
            border: `1px solid ${cardBorder}`,
            borderRadius: '50px',
            padding: '0.62rem 1rem',
          }}
        >
          <Search size={16} color={textSecondary} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search jollof, pastries, small chops, kitchen, or state..."
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: textPrimary,
              fontSize: '16px',
            }}
          />
          {searchQuery && (
            <button type="button" onClick={() => setSearchQuery('')} style={{ background: 'none', border: 'none', color: textSecondary, cursor: 'pointer' }}>
              <X size={15} />
            </button>
          )}
        </div>

        {/* Category Filter Pills */}
        <div style={{ display: 'flex', gap: '0.45rem', overflowX: 'auto', paddingBottom: '0.25rem', scrollbarWidth: 'none' }}>
          {MENU_CATEGORIES.map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`category-chip ${active ? 'active' : ''}`}
                style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Menu Grid */}
        {loading ? (
          <StyleCornerLoader size="md" label="StyleCorner" sublabel="Loading Kitchen Menus" minHeight="38vh" />
        ) : filteredItems.length === 0 ? (
          <div style={{ background: cardBg, border: `1px solid ${cardBorder}`, borderRadius: '20px', padding: '2.75rem 1.25rem', textAlign: 'center', color: textSecondary }}>
            <UtensilsCrossed size={40} color="#fb923c" style={{ opacity: 0.75, marginBottom: '0.65rem' }} />
            <h3 style={{ fontFamily: 'Plus Jakarta Sans', color: textPrimary, fontSize: '1.08rem', margin: '0 0 0.35rem' }}>
              No Food or Snack Items Found
            </h3>
            <p style={{ margin: 0, fontSize: '0.82rem' }}>
              Verified Food Vendors publish meals, pastries &amp; snacks here once their ₦4,000 activation is complete.
            </p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(168px, 1fr))', gap: '0.85rem' }}>
            {filteredItems.map((item) => {
              const avail = item.isAvailable !== false;
              return (
                <div
                  key={item._id}
                  style={{
                    background: cardBg,
                    border: `1px solid ${cardBorder}`,
                    borderRadius: '20px',
                    padding: '0.8rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.48rem',
                    opacity: avail ? 1 : 0.72,
                  }}
                >
                  <div style={{ height: '142px', borderRadius: '14px', overflow: 'hidden', position: 'relative', background: isDark ? '#0e111a' : '#f1f5f9' }}>
                    <img src={item.image} alt={item.title} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <span
                      style={{
                        position: 'absolute',
                        top: '8px',
                        left: '8px',
                        background: 'rgba(12,14,20,0.82)',
                        color: '#fb923c',
                        fontSize: '0.64rem',
                        fontWeight: 800,
                        padding: '0.18rem 0.52rem',
                        borderRadius: '999px',
                      }}
                    >
                      {item.category}
                    </span>
                    <span
                      style={{
                        position: 'absolute',
                        bottom: '8px',
                        right: '8px',
                        background: 'rgba(12,14,20,0.8)',
                        color: '#ffffff',
                        fontSize: '0.65rem',
                        fontWeight: 700,
                        padding: '0.16rem 0.48rem',
                        borderRadius: '999px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.22rem',
                      }}
                    >
                      <Clock size={10} color="#f5b942" /> {item.prepTime || '25 mins'}
                    </span>
                  </div>

                  {/* Food Vendor Tag + Location */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', flexWrap: 'wrap' }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.24rem',
                        fontSize: '0.67rem',
                        fontWeight: 800,
                        color: '#10b981',
                        background: 'rgba(16,185,129,0.12)',
                        border: '1px solid rgba(16,185,129,0.28)',
                        borderRadius: '999px',
                        padding: '0.12rem 0.48rem',
                      }}
                    >
                      <ShieldCheck size={10} /> {item.vendorName}
                    </span>
                    {item.vendorState && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.18rem', fontSize: '0.67rem', color: textSecondary }}>
                        <MapPin size={10} color="#f5b942" /> {item.vendorState}
                      </span>
                    )}
                  </div>

                  <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.94rem', fontWeight: 800, color: textPrimary, margin: 0 }}>
                    {item.title}
                  </h3>
                  {item.desc && (
                    <p
                      style={{
                        fontSize: '0.73rem',
                        color: textSecondary,
                        margin: 0,
                        lineHeight: 1.4,
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {item.desc}
                    </p>
                  )}

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 'auto', paddingTop: '0.4rem' }}>
                    <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.02rem', fontWeight: 900, color: isDark ? '#f5b942' : '#b45309' }}>
                      ₦{Number(item.price).toLocaleString()}
                    </span>
                    <button
                      type="button"
                      disabled={!avail}
                      onClick={() => addToTray(item)}
                      style={{
                        padding: '0.48rem 0.85rem',
                        borderRadius: '11px',
                        border: 'none',
                        background: avail ? 'linear-gradient(135deg, #f5b942 0%, #d49617 100%)' : 'rgba(148,163,184,0.25)',
                        color: avail ? '#0c0e14' : textSecondary,
                        fontFamily: 'Plus Jakarta Sans',
                        fontWeight: 800,
                        fontSize: '0.76rem',
                        cursor: avail ? 'pointer' : 'not-allowed',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.28rem',
                      }}
                    >
                      <Plus size={14} /> {avail ? 'Order' : 'Sold Out'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Floating Food Tray Checkout Bar */}
      {trayCount > 0 && (
        <div
          style={{
            position: 'fixed',
            bottom: 'calc(var(--bottom-nav-height, 70px) + env(safe-area-inset-bottom, 0px) + 12px)',
            left: '50%',
            transform: 'translateX(-50%)',
            width: 'min(520px, calc(100% - 24px))',
            background: isDark ? '#151824' : '#0f172a',
            color: '#ffffff',
            borderRadius: '18px',
            padding: '0.8rem 1rem',
            border: '1.5px solid rgba(245, 185, 66, 0.5)',
            boxShadow: '0 14px 36px rgba(0,0,0,0.45)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            zIndex: 999,
          }}
        >
          <div>
            <div style={{ fontSize: '0.72rem', color: '#f5b942', fontWeight: 800 }}>
              🍽️ FOOD TRAY · {trayCount} {trayCount === 1 ? 'ITEM' : 'ITEMS'}
            </div>
            <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.08rem', fontWeight: 900 }}>
              ₦{trayTotal.toLocaleString()}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowCheckoutSheet(true)}
            style={{
              background: '#f5b942',
              color: '#0c0e14',
              border: 'none',
              borderRadius: '12px',
              padding: '0.6rem 1rem',
              fontFamily: 'Plus Jakarta Sans',
              fontWeight: 900,
              fontSize: '0.84rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
            }}
          >
            Checkout <ArrowRight size={15} />
          </button>
        </div>
      )}

      {/* Food Tray Checkout BottomSheet */}
      <BottomSheet
        isOpen={showCheckoutSheet}
        onClose={() => setShowCheckoutSheet(false)}
        title="Confirm Food Order"
      >
        <form onSubmit={handleCheckoutFood} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem', paddingBottom: '1rem' }}>
          <div style={{ padding: '0.65rem 0.85rem', borderRadius: '12px', background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.28)', fontSize: '0.74rem', color: isDark ? '#6ee7b7' : '#065f46', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <ShieldCheck size={15} style={{ flexShrink: 0 }} />
            <span>Escrow Protected: Vendor gets paid only after food delivery is confirmed.</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '220px', overflowY: 'auto' }}>
            {tray.map((item) => (
              <div
                key={item._id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.6rem',
                  padding: '0.55rem 0.7rem',
                  borderRadius: '12px',
                  background: isDark ? '#1a1e2e' : '#f8fafc',
                  border: `1px solid ${cardBorder}`,
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: '0.84rem', fontWeight: 800, color: textPrimary }}>{item.title}</div>
                  <div style={{ fontSize: '0.7rem', color: textSecondary }}>{item.vendorName} · ₦{Number(item.price).toLocaleString()}</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <button type="button" onClick={() => updateTrayQty(item._id, -1)} aria-label="Decrease quantity" style={{ width: '36px', height: '36px', borderRadius: '10px', border: `1px solid ${cardBorder}`, background: 'transparent', color: textPrimary, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', touchAction: 'manipulation' }}>
                    <Minus size={14} />
                  </button>
                  <span style={{ fontWeight: 800, fontSize: '0.9rem', minWidth: '22px', textAlign: 'center', color: textPrimary }}>{item.quantity}</span>
                  <button type="button" onClick={() => updateTrayQty(item._id, 1)} aria-label="Increase quantity" style={{ width: '36px', height: '36px', borderRadius: '10px', border: `1px solid ${cardBorder}`, background: 'transparent', color: textPrimary, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', touchAction: 'manipulation' }}>
                    <Plus size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div>
            <label className="app-label">Delivery Address *</label>
            <input
              type="text"
              required
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
              placeholder="Enter street, estate, hostel, or landmark..."
              className="app-input"
              style={{ fontSize: '16px' }}
            />
          </div>

          <button
            type="submit"
            disabled={submittingCheckout}
            className="app-btn app-btn-accent"
            style={{ minHeight: '50px', borderRadius: '14px', fontWeight: 900 }}
          >
            Pay ₦{trayTotal.toLocaleString()} &amp; Place Food Order
          </button>
        </form>
      </BottomSheet>

      <StyleCornerLoadingOverlay
        visible={submittingCheckout}
        label="StyleCorner"
        sublabel="Opening Secure Food Checkout..."
        durationMs={1500}
      />
    </PageContainer>
  );
};

export default FoodMenu;
