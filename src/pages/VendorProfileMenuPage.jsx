import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  UtensilsCrossed,
  Store,
  MapPin,
  Phone,
  ShieldCheck,
  Clock,
  Plus,
  Minus,
  ArrowRight,
  Lock,
  ShoppingBag,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { PageContainer } from '../components/common/PageContainer';
import { BottomSheet } from '../components/common/BottomSheet';
import { Avatar } from '../components/common/Avatar';
import { StyleCornerLoader, StyleCornerLoadingOverlay } from '../components/common/StyleCornerLoader';
import { SEOHead } from '../components/common/SEOHead';
import { formatUserAddress } from '../utils/locations';

export const VendorProfileMenuPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated, role, showToast } = useAuth();
  const { isDark } = useTheme();

  const [vendor, setVendor] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');

  // Dedicated checkout bag for this specific vendor so payments go straight to THIS vendor's wallet (escrow)
  const [bag, setBag] = useState([]);
  const [showCheckoutSheet, setShowCheckoutSheet] = useState(false);
  const [deliveryAddress, setDeliveryAddress] = useState(() => formatUserAddress(user));
  const [submitting, setSubmitting] = useState(false);

  const isCustomer = isAuthenticated && role === 'customer';

  useEffect(() => {
    const addr = formatUserAddress(user);
    if (addr && !deliveryAddress) setDeliveryAddress(addr);
  }, [user]);

  useEffect(() => {
    setLoading(true);
    setError('');
    api.getVendorMenuById(id)
      .then((res) => {
        setVendor(res?.vendor || null);
        setItems(Array.isArray(res?.items) ? res.items : []);
      })
      .catch((err) => {
        setError(err.message || 'Vendor storefront unavailable');
      })
      .finally(() => setLoading(false));
  }, [id]);

  const isFoodVendor = vendor?.role === 'food_vendor';

  const categories = useMemo(() => {
    const unique = Array.from(new Set(items.map((i) => i.category).filter(Boolean)));
    return ['All', ...unique];
  }, [items]);

  const filteredItems = useMemo(() => {
    return items.filter(
      (i) => activeCategory === 'All' || (i.category || '').toLowerCase() === activeCategory.toLowerCase()
    );
  }, [items, activeCategory]);

  const addToBag = (item) => {
    if (!isAuthenticated) {
      showToast('Please sign in with a Customer account to order from this vendor.', 'error');
      navigate(`/login?redirect=${encodeURIComponent(`/vendor/${id}`)}`);
      return;
    }
    if (!isCustomer) {
      showToast('Strict Role Gate: Only Customer accounts can place orders.', 'error');
      return;
    }
    if (item.isAvailable === false) {
      showToast('This item is currently sold out.', 'error');
      return;
    }
    setBag((prev) => {
      const existing = prev.find((b) => String(b._id) === String(item._id));
      if (existing) {
        return prev.map((b) => (String(b._id) === String(item._id) ? { ...b, quantity: b.quantity + 1 } : b));
      }
      return [...prev, { ...item, quantity: 1 }];
    });
    showToast(`Added "${item.title}" to order!`, 'success');
  };

  const updateBagQty = (itemId, delta) => {
    setBag((prev) =>
      prev
        .map((b) => (String(b._id) === String(itemId) ? { ...b, quantity: b.quantity + delta } : b))
        .filter((b) => b.quantity > 0)
    );
  };

  const bagCount = bag.reduce((s, b) => s + b.quantity, 0);
  const bagTotal = bag.reduce((s, b) => s + Number(b.price) * b.quantity, 0);

  const handlePlaceVendorOrder = async (e) => {
    e.preventDefault();
    if (!isCustomer || !vendor || bag.length === 0) return;
    const cleanAddr = (deliveryAddress || '').trim();
    if (!cleanAddr) {
      showToast('Please enter your delivery address.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const itemsText = bag.map((b) => `${b.title} (x${b.quantity})`).join(', ');
      const channel = isFoodVendor ? 'food' : 'store';
      const sellerType = isFoodVendor ? 'food_vendor' : 'vendor';

      const payload = {
        name: `${user.firstname || ''} ${user.lastname || ''}`.trim() || 'Customer',
        email: user.email,
        phone: user.phone || 'N/A',
        item: itemsText,
        items: bag.map((b) => ({
          productId: b._id,
          title: b.title,
          price: Number(b.price),
          quantity: b.quantity,
          image: b.image,
          orderChannel: channel,
          sellerType,
          vendorId: vendor._id,
          vendorName: vendor.businessName,
        })),
        orderChannel: channel,
        sellerType,
        vendorId: vendor._id,
        vendorName: vendor.businessName,
        price: bagTotal,
        totalPrice: bagTotal,
        address: cleanAddr,
        state: user.state || '',
        street: cleanAddr,
        status: 'processing',
        trackingStatus: 'Order Placed',
      };

      const titleLabel = isFoodVendor
        ? `${vendor.businessName} · Food Order`
        : `${vendor.businessName} · Store Order`;

      try {
        sessionStorage.setItem('sc_pending_order_payload', JSON.stringify(payload));
        sessionStorage.setItem('sc_pending_order_amount', String(bagTotal));
        sessionStorage.setItem('sc_pending_order_title', titleLabel);
        sessionStorage.removeItem('sc_pending_booking_payload');
        sessionStorage.removeItem('sc_pending_booking_id');
      } catch (_) {}

      await new Promise((r) => setTimeout(r, 1500));
      setShowCheckoutSheet(false);
      navigate('/payment', {
        state: {
          pendingOrderPayload: payload,
          title: titleLabel,
          amount: bagTotal,
          description: itemsText,
        },
      });
    } finally {
      setSubmitting(false);
    }
  };

  const cardBg = isDark ? '#151822' : '#ffffff';
  const cardBorder = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
  const textPrimary = isDark ? '#ffffff' : '#0F172A';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';

  if (loading) {
    return (
      <PageContainer showBack={true}>
        <StyleCornerLoader size="md" label="StyleCorner" sublabel="Loading Vendor Menu..." minHeight="55vh" />
      </PageContainer>
    );
  }

  if (error || !vendor) {
    return (
      <PageContainer showBack={true}>
        <div style={{ maxWidth: '520px', margin: '2rem auto', textAlign: 'center', background: cardBg, border: `1px solid ${cardBorder}`, borderRadius: '22px', padding: '2.5rem 1.5rem' }}>
          <Store size={38} color="#f5b942" style={{ marginBottom: '0.75rem' }} />
          <h2 style={{ fontFamily: 'Plus Jakarta Sans', color: textPrimary, margin: '0 0 0.4rem' }}>Storefront Unavailable</h2>
          <p style={{ color: textSecondary, fontSize: '0.84rem', marginBottom: '1.25rem' }}>
            {error || 'This vendor has not completed their ₦4,000 activation yet.'}
          </p>
          <button type="button" onClick={() => navigate('/vendors')} className="app-btn app-btn-accent" style={{ width: 'auto', padding: '0.65rem 1.25rem' }}>
            Browse Active Vendors
          </button>
        </div>
      </PageContainer>
    );
  }

  const accent = isFoodVendor ? '#fb923c' : '#f5b942';

  return (
    <PageContainer showBack={true}>
      <SEOHead
        title={`${vendor.businessName} — ${isFoodVendor ? 'Food Menu' : 'Vendor Storefront'}`}
        description={`Order directly from ${vendor.businessName} with StyleCorner Escrow protection.`}
        canonicalPath={`/vendor/${vendor.id}`}
      />

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem', paddingBottom: bagCount > 0 ? '6.5rem' : '3rem' }}>
        {/* Back Button */}
        <div>
          <button
            type="button"
            onClick={() => navigate('/vendors')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              background: cardBg,
              border: `1px solid ${cardBorder}`,
              color: textPrimary,
              borderRadius: '12px',
              padding: '0.48rem 0.85rem',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <ArrowLeft size={15} /> All Vendors &amp; Kitchens
          </button>
        </div>

        {/* Vendor Header Banner */}
        <div
          style={{
            background: isDark
              ? `linear-gradient(135deg, ${isFoodVendor ? 'rgba(251,146,60,0.16)' : 'rgba(245,185,66,0.16)'} 0%, #151822 100%)`
              : `linear-gradient(135deg, ${isFoodVendor ? '#fff7ed' : '#fffbeb'} 0%, #ffffff 100%)`,
            border: `1px solid ${isFoodVendor ? 'rgba(251,146,60,0.35)' : 'rgba(245,185,66,0.35)'}`,
            borderRadius: '24px',
            padding: '1.25rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', flexWrap: 'wrap', marginBottom: '0.85rem' }}>
            <Avatar src={vendor.avatarUrl || vendor.coverImage} name={vendor.businessName} size={64} borderRadius="18px" />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.25rem' }}>
                <span
                  style={{
                    fontSize: '0.66rem',
                    fontWeight: 800,
                    padding: '0.16rem 0.55rem',
                    borderRadius: '999px',
                    background: isFoodVendor ? 'rgba(251,146,60,0.16)' : 'rgba(245,185,66,0.16)',
                    color: accent,
                    border: `1px solid ${isFoodVendor ? 'rgba(251,146,60,0.35)' : 'rgba(245,185,66,0.35)'}`,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.24rem',
                  }}
                >
                  {isFoodVendor ? <UtensilsCrossed size={11} /> : <Store size={11} />}
                  {isFoodVendor ? 'Verified Food Vendor' : 'Verified Store Vendor'}
                </span>
                <span style={{ fontSize: '0.66rem', fontWeight: 800, color: '#10b981', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                  <ShieldCheck size={12} /> Escrow Protected
                </span>
              </div>

              <h1 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.45rem', fontWeight: 900, color: textPrimary, margin: '0 0 0.2rem' }}>
                {vendor.businessName}
              </h1>
              <p style={{ fontSize: '0.78rem', color: textSecondary, margin: 0 }}>{vendor.vendorCategory}</p>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem 1.1rem', fontSize: '0.76rem', color: textSecondary }}>
            {vendor.businessAddress && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <MapPin size={13} color={accent} /> {[vendor.businessAddress, vendor.state].filter(Boolean).join(', ')}
              </span>
            )}
            {vendor.phone && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <Phone size={13} color="#10b981" /> {vendor.phone}
              </span>
            )}
          </div>
        </div>

        {/* Strict Customer Role Notice */}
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
            <span>Preview Mode: Only Customer accounts can place orders from this vendor menu.</span>
          </div>
        )}

        {/* Categories */}
        {categories.length > 1 && (
          <div style={{ display: 'flex', gap: '0.45rem', overflowX: 'auto', paddingBottom: '0.2rem', scrollbarWidth: 'none' }}>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`category-chip ${activeCategory === cat ? 'active' : ''}`}
                style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {/* Menu / Storefront Items */}
        {filteredItems.length === 0 ? (
          <div style={{ background: cardBg, border: `1px solid ${cardBorder}`, borderRadius: '20px', padding: '2.5rem 1.25rem', textAlign: 'center', color: textSecondary }}>
            <ShoppingBag size={36} color={accent} style={{ opacity: 0.75, marginBottom: '0.5rem' }} />
            <p style={{ margin: 0, fontSize: '0.84rem' }}>This vendor hasn&apos;t added menu items yet. Check back shortly!</p>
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
                    borderRadius: '18px',
                    padding: '0.8rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.46rem',
                    opacity: avail ? 1 : 0.7,
                  }}
                >
                  <div style={{ height: '140px', borderRadius: '13px', overflow: 'hidden', position: 'relative', background: isDark ? '#0e111a' : '#f1f5f9' }}>
                    <img src={item.image} alt={item.title} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    {item.prepTime && (
                      <span style={{ position: 'absolute', bottom: '8px', right: '8px', background: 'rgba(12,14,20,0.8)', color: '#fff', fontSize: '0.64rem', fontWeight: 700, padding: '0.16rem 0.45rem', borderRadius: '999px', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                        <Clock size={10} color="#f5b942" /> {item.prepTime}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.65rem', fontWeight: 800, color: accent, textTransform: 'uppercase' }}>{item.category}</div>
                  <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.93rem', fontWeight: 800, color: textPrimary, margin: 0 }}>{item.title}</h3>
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
                      onClick={() => addToBag(item)}
                      style={{
                        padding: '0.45rem 0.85rem',
                        borderRadius: '10px',
                        border: 'none',
                        background: avail ? 'linear-gradient(135deg, #f5b942 0%, #d49617 100%)' : 'rgba(148,163,184,0.25)',
                        color: avail ? '#0c0e14' : textSecondary,
                        fontWeight: 800,
                        fontSize: '0.76rem',
                        cursor: avail ? 'pointer' : 'not-allowed',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                      }}
                    >
                      <Plus size={14} /> {avail ? 'Select' : 'Sold Out'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Floating Escrow Checkout Bar */}
      {bagCount > 0 && (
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
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: '0.7rem', color: '#f5b942', fontWeight: 800, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              🛡️ ESCROW ORDER TO {vendor.businessName.toUpperCase()} ({bagCount})
            </div>
            <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.08rem', fontWeight: 900 }}>
              ₦{bagTotal.toLocaleString()}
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
              flexShrink: 0,
            }}
          >
            Pay &amp; Order <ArrowRight size={15} />
          </button>
        </div>
      )}

      <BottomSheet
        isOpen={showCheckoutSheet}
        onClose={() => setShowCheckoutSheet(false)}
        title={`Order from ${vendor.businessName}`}
      >
        <form onSubmit={handlePlaceVendorOrder} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem', paddingBottom: '1rem' }}>
          <div style={{ padding: '0.65rem 0.85rem', borderRadius: '12px', background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.28)', fontSize: '0.74rem', color: isDark ? '#6ee7b7' : '#065f46', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <ShieldCheck size={15} style={{ flexShrink: 0 }} />
            <span>Escrow Protected: Funds release directly to {vendor.businessName}&apos;s wallet upon delivery.</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '200px', overflowY: 'auto' }}>
            {bag.map((item) => (
              <div key={item._id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.55rem 0.7rem', borderRadius: '12px', background: isDark ? '#1a1e2e' : '#f8fafc', border: `1px solid ${cardBorder}` }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: '0.84rem', fontWeight: 800, color: textPrimary }}>{item.title}</div>
                  <div style={{ fontSize: '0.7rem', color: textSecondary }}>₦{Number(item.price).toLocaleString()} each</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <button type="button" onClick={() => updateBagQty(item._id, -1)} aria-label="Decrease quantity" style={{ width: '36px', height: '36px', borderRadius: '10px', border: `1px solid ${cardBorder}`, background: 'transparent', color: textPrimary, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', touchAction: 'manipulation' }}>
                    <Minus size={14} />
                  </button>
                  <span style={{ fontWeight: 800, fontSize: '0.9rem', minWidth: '22px', textAlign: 'center', color: textPrimary }}>{item.quantity}</span>
                  <button type="button" onClick={() => updateBagQty(item._id, 1)} aria-label="Increase quantity" style={{ width: '36px', height: '36px', borderRadius: '10px', border: `1px solid ${cardBorder}`, background: 'transparent', color: textPrimary, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', touchAction: 'manipulation' }}>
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
              placeholder="Enter street, hostel, estate, or landmark..."
              className="app-input"
              style={{ fontSize: '16px' }}
            />
          </div>

          <button type="submit" disabled={submitting} className="app-btn app-btn-accent" style={{ minHeight: '50px', borderRadius: '14px', fontWeight: 900 }}>
            Pay ₦{bagTotal.toLocaleString()} via Escrow
          </button>
        </form>
      </BottomSheet>

      <StyleCornerLoadingOverlay
        visible={submitting}
        label="StyleCorner"
        sublabel="Preparing Escrow Payment..."
        durationMs={1500}
      />
    </PageContainer>
  );
};

export default VendorProfileMenuPage;
