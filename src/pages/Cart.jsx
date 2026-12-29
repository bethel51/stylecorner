import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Trash2,
  Plus,
  Minus,
  ChevronRight,
  ArrowRight,
  ShoppingBag,
  MapPin,
} from 'lucide-react';
import { PageContainer } from '../components/common/PageContainer';
import { OptimizedImage } from '../components/common/OptimizedImage';
import { StyleCornerLoadingOverlay } from '../components/common/StyleCornerLoader';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { formatUserAddress } from '../utils/locations';

export const Cart = () => {
  const navigate = useNavigate();
  const {
    cart = [],
    removeFromCart = () => {},
    updateQuantity = () => {},
    clearCart = () => {},
    subtotal = 0,
    addToCart = () => {},
  } = useCart() || {};
  const { user, isAuthenticated, updateProfile, showToast } = useAuth();

  const [promoCode, setPromoCode] = useState('');
  const [discount, setDiscount] = useState(0);
  const [deliveryAddress, setDeliveryAddress] = useState(() => formatUserAddress(user));
  const [submitting, setSubmitting] = useState(false);
  const [confirmingClear, setConfirmingClear] = useState(false);

  useEffect(() => {
    const saved = formatUserAddress(user);
    if (saved && !deliveryAddress) {
      setDeliveryAddress(saved);
    }
  }, [user]);

  // Delivery defaults to Free like in Screen 7
  const deliveryFee = 0;
  const total = Math.max(0, subtotal - discount + deliveryFee);

  const handleApplyPromo = () => {
    if (!promoCode.trim()) return;
    if (promoCode.trim().toUpperCase() === 'SC10' || promoCode.trim().toUpperCase() === 'GLOW') {
      const disc = Math.round(subtotal * 0.1);
      setDiscount(disc);
      showToast(`Promo applied! ₦${disc.toLocaleString()} saved.`, 'success');
    } else {
      showToast('Invalid promo code. Try "SC10" or "GLOW"', 'error');
    }
  };

  const handleProceedToCheckout = async (e) => {
    if (e) e.preventDefault();

    if (!isAuthenticated) {
      showToast('Please sign in to proceed to checkout.', 'error');
      navigate('/login?redirect=cart');
      return;
    }

    if (user?.role && user.role !== 'customer') {
      showToast('Strict Role Gate: Only Customer accounts can purchase store items.', 'error');
      return;
    }

    if (cart.length === 0) {
      showToast('Your cart is empty.', 'error');
      return;
    }

    const cleanAddress = (deliveryAddress || '').trim();
    if (!cleanAddress) {
      showToast('Please enter your delivery address before checkout.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const itemsList = cart.map((item) => `${item.title} (x${item.quantity})`).join(', ');
      const structuredItems = cart.map((item) => ({
        productId: item._id || item.id || '',
        title: item.title,
        price: Number(item.price) || 0,
        quantity: Number(item.quantity) || 1,
        image: item.image || '',
        orderChannel: 'store',
        sellerType: item.sellerType === 'vendor' ? 'vendor' : 'admin',
        vendorId: item.vendorId || null,
        vendorName: item.vendorName || 'StyleCorner Official Atelier',
      }));
      const uniqueSellerKeys = Array.from(
        new Set(
          structuredItems.map((i) =>
            i.sellerType === 'vendor' && i.vendorId ? `vendor:${i.vendorId}` : 'admin'
          )
        )
      );
      const isSingleVendor = uniqueSellerKeys.length === 1 && uniqueSellerKeys[0].startsWith('vendor:');
      const firstVendorItem = structuredItems.find((i) => i.sellerType === 'vendor' && i.vendorId);
      const summarySellerLabel = isSingleVendor
        ? firstVendorItem.vendorName
        : uniqueSellerKeys.length > 1
        ? `Multiple Sellers (${uniqueSellerKeys.length} split orders)`
        : 'StyleCorner Official Atelier';
      const orderPayload = {
        name: `${user.firstname || ''} ${user.lastname || ''}`.trim() || 'Customer',
        email: user.email,
        phone: user.phone || 'N/A',
        item: discount > 0 ? `${itemsList} [Promo Discount -₦${discount}]` : itemsList,
        items: structuredItems,
        orderChannel: 'store',
        sellerType: isSingleVendor ? 'vendor' : 'admin',
        vendorId: isSingleVendor ? firstVendorItem.vendorId : null,
        vendorName: summarySellerLabel,
        price: total,
        totalPrice: total,
        discountApplied: discount,
        address: cleanAddress,
        state: user.state || '',
        street: cleanAddress,
        status: 'processing',
        trackingStatus: 'Order Placed',
      };

      // Do NOT save an unpaid order, alert admin, or clear cart before payment is completed
      try {
        sessionStorage.setItem('sc_pending_order_payload', JSON.stringify(orderPayload));
        sessionStorage.setItem('sc_pending_order_amount', String(total));
        sessionStorage.setItem('sc_pending_order_title', 'Atelier Store Order');
        sessionStorage.removeItem('sc_pending_booking_payload');
        sessionStorage.removeItem('sc_pending_booking_id');
        sessionStorage.removeItem('sc_pending_booking_amount');
        sessionStorage.removeItem('sc_pending_booking_title');
      } catch (_) {}

      // Smooth 1.6s transition into secure checkout
      await new Promise((r) => setTimeout(r, 1600));
      showToast('Proceeding to payment...', 'success');
      navigate('/payment', {
        state: {
          pendingOrderPayload: orderPayload,
          title: 'Atelier Store Order',
          amount: total,
          description: itemsList,
        },
      });
    } catch (err) {
      showToast(err.message || 'Failed to prepare checkout', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageContainer showBack={true}>
      <div style={{ maxWidth: '480px', margin: '0 auto', paddingBottom: '3rem' }}>
        
        {/* Screen 7: Header with Trash Icon on Right */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <h1 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.65rem', fontWeight: 800, color: 'var(--color-text-primary, #ffffff)', margin: 0 }}>
            Your Cart
          </h1>

          {cart.length > 0 && (
            confirmingClear ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <button
                  type="button"
                  onClick={() => {
                    clearCart();
                    setConfirmingClear(false);
                    showToast('Cart cleared', 'info');
                  }}
                  style={{
                    background: 'rgba(239, 68, 68, 0.14)',
                    border: '1px solid rgba(239, 68, 68, 0.35)',
                    color: '#ef4444',
                    borderRadius: '10px',
                    padding: '0.38rem 0.7rem',
                    fontFamily: 'Plus Jakarta Sans',
                    fontSize: '0.74rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  Clear All
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingClear(false)}
                  style={{
                    background: 'var(--color-surface, #151822)',
                    border: '1px solid var(--color-border, rgba(255, 255, 255, 0.08))',
                    color: 'var(--color-text-secondary, #94a3b8)',
                    borderRadius: '10px',
                    padding: '0.38rem 0.65rem',
                    fontFamily: 'Plus Jakarta Sans',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingClear(true)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--color-text-secondary, #94a3b8)',
                  cursor: 'pointer',
                  padding: '6px',
                }}
                aria-label="Clear Cart"
              >
                <Trash2 size={20} />
              </button>
            )
          )}
        </div>

        {/* Cart Item Cards */}
        {cart.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3.5rem 1rem', color: 'var(--color-text-secondary, #94a3b8)' }}>
            <div
              style={{
                width: '60px',
                height: '60px',
                borderRadius: '50%',
                background: 'var(--color-surface, #151822)',
                border: '1px solid var(--color-border, rgba(255, 255, 255, 0.08))',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 1rem',
                color: '#f5b942',
              }}
            >
              <ShoppingBag size={26} />
            </div>
            <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.1rem', fontWeight: 800, color: 'var(--color-text-primary, #ffffff)', marginBottom: '0.35rem' }}>
              Your cart is empty
            </h3>
            <p style={{ fontSize: '0.84rem', color: 'var(--color-text-muted, #64748b)', marginBottom: '1.5rem' }}>
              Explore our boutique and add your favorite grooming essentials.
            </p>
            <button
              onClick={() => navigate('/store')}
              className="app-btn app-btn-accent"
              style={{ maxWidth: '200px', margin: '0 auto' }}
            >
              Shop Store
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.5rem' }}>
            {cart.map((item) => (
              <div
                key={item.id}
                style={{
                  background: 'var(--color-surface, #151822)',
                  borderRadius: '16px',
                  padding: '0.85rem 1rem 0.85rem 0.85rem',
                  border: '1px solid var(--color-border, rgba(255, 255, 255, 0.07))',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                  {/* Thumbnail */}
                  <div
                    style={{
                      width: '56px',
                      height: '56px',
                      borderRadius: '12px',
                      overflow: 'hidden',
                      backgroundColor: 'var(--color-surface-hover, #1c202d)',
                      flexShrink: 0,
                    }}
                  >
                    <OptimizedImage
                      src={item.image}
                      alt={item.title}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  </div>

                  {/* Title & Price & Quantity Stepper */}
                  <div>
                    <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.92rem', fontWeight: 800, color: 'var(--color-text-primary, #ffffff)', margin: '0 0 0.2rem' }}>
                      {item.title}
                    </h3>
                    <span style={{ fontSize: '0.88rem', color: 'var(--color-text-primary, #ffffff)', fontWeight: 800, display: 'block', marginBottom: '0.4rem' }}>
                      ₦{Number(item.price).toLocaleString()}
                    </span>

                    {/* Quantity Stepper [- 1 +] */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                      <button
                        onClick={() => {
                          if (item.quantity > 1) updateQuantity(item.id, item.quantity - 1);
                          else removeFromCart(item.id);
                        }}
                        style={{
                          width: '24px',
                          height: '24px',
                          borderRadius: '6px',
                          background: 'var(--color-surface-hover, #1d212f)',
                          border: '1px solid var(--color-border, rgba(255, 255, 255, 0.08))',
                          color: 'var(--color-text-primary, #ffffff)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                        }}
                        aria-label="Decrease quantity"
                      >
                        <Minus size={12} />
                      </button>

                      <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.85rem', fontWeight: 800, color: 'var(--color-text-primary, #ffffff)', minWidth: '16px', textAlign: 'center' }}>
                        {item.quantity}
                      </span>

                      <button
                        onClick={() => updateQuantity(item.id, item.quantity + 1)}
                        style={{
                          width: '24px',
                          height: '24px',
                          borderRadius: '6px',
                          background: 'var(--color-surface-hover, #1d212f)',
                          border: '1px solid var(--color-border, rgba(255, 255, 255, 0.08))',
                          color: 'var(--color-text-primary, #ffffff)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                        }}
                        aria-label="Increase quantity"
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                  </div>
                </div>

                <ChevronRight size={18} color="#64748b" />
              </div>
            ))}
          </div>
        )}

        {cart.length > 0 && (
          <>
            {/* Price Breakdown */}
            <div
              style={{
                background: 'var(--color-surface, #151822)',
                borderRadius: '18px',
                padding: '1.15rem',
                border: '1px solid var(--color-border, rgba(255, 255, 255, 0.07))',
                marginBottom: '1.25rem',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.65rem' }}>
                <span style={{ color: 'var(--color-text-secondary, #94a3b8)', fontSize: '0.84rem' }}>Subtotal</span>
                <span style={{ color: 'var(--color-text-primary, #ffffff)', fontWeight: 700, fontSize: '0.88rem' }}>
                  ₦{subtotal.toLocaleString()}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                <span style={{ color: 'var(--color-text-secondary, #94a3b8)', fontSize: '0.84rem' }}>Delivery</span>
                <span style={{ color: '#10b981', fontWeight: 800, fontSize: '0.85rem' }}>
                  Free
                </span>
              </div>

              {discount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                  <span style={{ color: 'var(--color-text-secondary, #94a3b8)', fontSize: '0.84rem' }}>Discount</span>
                  <span style={{ color: '#f5b942', fontWeight: 800, fontSize: '0.85rem' }}>
                    -₦{discount.toLocaleString()}
                  </span>
                </div>
              )}

              <div style={{ borderTop: '1px solid var(--color-border, rgba(255, 255, 255, 0.08))', paddingTop: '0.75rem', display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--color-text-primary, #ffffff)', fontWeight: 800, fontSize: '1rem' }}>Total</span>
                <span style={{ color: 'var(--color-text-primary, #ffffff)', fontWeight: 800, fontSize: '1.15rem' }}>
                  ₦{total.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Manual Delivery Address Input */}
            <div
              style={{
                background: 'var(--color-surface, #151822)',
                borderRadius: '18px',
                padding: '1rem 1.1rem',
                border: '1px solid var(--color-border, rgba(255, 255, 255, 0.08))',
                marginBottom: '1rem',
              }}
            >
              <label
                htmlFor="cart-delivery-address"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  fontSize: '0.8rem',
                  fontWeight: 800,
                  color: 'var(--color-text-primary, #ffffff)',
                  fontFamily: 'Plus Jakarta Sans',
                  marginBottom: '0.45rem',
                }}
              >
                <MapPin size={14} color="#f5b942" /> Delivery Address *
              </label>
              <input
                id="cart-delivery-address"
                type="text"
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="Type your street, flat/house #, and area (e.g. 23 Allen Ave, Ikeja)"
                style={{
                  width: '100%',
                  minWidth: 0,
                  background: 'var(--color-bg, #0c0e14)',
                  border: '1px solid var(--color-border, rgba(255, 255, 255, 0.12))',
                  borderRadius: '12px',
                  padding: '0.72rem 0.9rem',
                  color: 'var(--color-text-primary, #ffffff)',
                  fontFamily: 'Plus Jakarta Sans',
                  fontSize: '0.86rem',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            {/* Promo Code Input Box with Integrated "Apply" Button */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                background: 'var(--color-surface, #151822)',
                borderRadius: '16px',
                border: '1px solid var(--color-border, rgba(255, 255, 255, 0.08))',
                padding: '0.35rem 0.45rem 0.35rem 1rem',
                marginBottom: '1.5rem',
              }}
            >
              <input
                type="text"
                placeholder="Enter promo code"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: 'var(--color-text-primary, #ffffff)',
                  fontFamily: 'Plus Jakarta Sans',
                  fontSize: '0.88rem',
                  flex: 1,
                }}
              />
              <button
                onClick={handleApplyPromo}
                style={{
                  background: 'var(--color-surface-hover, #232736)',
                  color: 'var(--color-text-primary, #ffffff)',
                  border: '1px solid var(--color-border, rgba(255, 255, 255, 0.08))',
                  borderRadius: '12px',
                  padding: '0.65rem 1.15rem',
                  fontFamily: 'Plus Jakarta Sans',
                  fontWeight: 700,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                }}
              >
                Apply
              </button>
            </div>

            {/* Main Sticky Action: Proceed to Checkout -> */}
            <button
              onClick={handleProceedToCheckout}
              disabled={submitting}
              className="app-btn app-btn-accent"
              style={{
                borderRadius: '16px',
                padding: '1rem',
                fontSize: '0.94rem',
                boxShadow: '0 8px 24px rgba(245, 185, 66, 0.35)',
              }}
            >
              <span>{submitting ? 'Processing...' : 'Proceed to Checkout'}</span>
              <ArrowRight size={18} />
            </button>
          </>
        )}

      </div>
      <StyleCornerLoadingOverlay
        visible={submitting}
        label="StyleCorner"
        sublabel="Securing your order checkout..."
        durationMs={1600}
      />
    </PageContainer>
  );
};
