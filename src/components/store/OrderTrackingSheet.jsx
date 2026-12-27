import React, { useState, useEffect } from 'react';
import {
  Truck,
  CheckCircle2,
  Clock,
  MapPin,
  Building,
  Home,
  Send,
  MessageSquare,
  Package,
  ShieldCheck,
  Calendar,
  AlertCircle,
  Download
} from 'lucide-react';
import { BottomSheet } from '../common/BottomSheet';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { printOrderInvoice } from '../../utils/orderInvoiceExport';

const TRACKING_STAGES = [
  { id: 'Order Placed', label: 'Order Placed', icon: Package },
  { id: 'Processing', label: 'Processing', icon: Clock },
  { id: 'In Transit', label: 'In Transit', icon: Truck },
  { id: 'Out for Delivery', label: 'Out for Delivery', icon: MapPin },
  { id: 'Delivered', label: 'Delivered', icon: CheckCircle2 }
];

export const OrderTrackingSheet = ({ isOpen, onClose, order, onOrderUpdated, isAdmin = false }) => {
  const { user, showToast } = useAuth();
  const { isDark } = useTheme();
  const [messageText, setMessageText] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const [updatingTracking, setUpdatingTracking] = useState(false);
  const [confirmingDelivery, setConfirmingDelivery] = useState(false);

  const isThirdPartyVendor = order?.sellerType === 'vendor' || order?.sellerType === 'food_vendor';
  const isFoodOrder = order?.orderChannel === 'food' || order?.sellerType === 'food_vendor';
  const sellerLabel = isThirdPartyVendor ? (order?.vendorName || 'Vendor') : 'admin';

  // Admin edit tracking fields
  const [adminTrackingStatus, setAdminTrackingStatus] = useState(order?.trackingStatus || order?.status || 'Order Placed');
  const [adminTrackingNumber, setAdminTrackingNumber] = useState(order?.trackingNumber || '');
  const [adminEstDelivery, setAdminEstDelivery] = useState(order?.estimatedDelivery || '');

  // Keep Admin tracking fields synced when switching between different orders
  useEffect(() => {
    if (!order) return;
    setAdminTrackingStatus(order.trackingStatus || order.status || 'Order Placed');
    setAdminTrackingNumber(order.trackingNumber || '');
    setAdminEstDelivery(order.estimatedDelivery || '');
    setMessageText('');
  }, [order?._id, order?.trackingStatus, order?.status, order?.trackingNumber, order?.estimatedDelivery]);

  if (!order) return null;

  const currentStatus = order.trackingStatus || order.status || 'Order Placed';
  
  // Calculate active stage index
  let activeIndex = TRACKING_STAGES.findIndex(s => s.id.toLowerCase() === currentStatus.toLowerCase());
  if (activeIndex === -1) {
    if (currentStatus.toLowerCase() === 'pending' || currentStatus.toLowerCase() === 'order placed') activeIndex = 0;
    else if (currentStatus.toLowerCase() === 'processing') activeIndex = 1;
    else if (currentStatus.toLowerCase() === 'shipped') activeIndex = 2;
    else if (currentStatus.toLowerCase() === 'out_for_delivery') activeIndex = 3;
    else if (currentStatus.toLowerCase() === 'delivered' || currentStatus.toLowerCase() === 'completed') activeIndex = 4;
    else activeIndex = 0;
  }

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!messageText.trim()) return;

    setSendingMsg(true);
    try {
      const updatedOrder = await api.addOrderMessage(order._id, messageText.trim());
      setMessageText('');
      showToast('Message sent to ' + (isAdmin ? 'customer' : sellerLabel) + '!', 'success');
      if (onOrderUpdated) onOrderUpdated(updatedOrder);
    } catch (err) {
      showToast(err.message || 'Failed to send message', 'error');
    } finally {
      setSendingMsg(false);
    }
  };

  const handleConfirmDelivery = async () => {
    if (!order?._id || confirmingDelivery) return;
    setConfirmingDelivery(true);
    try {
      const updatedOrder = await api.confirmOrderDelivery(order._id);
      showToast('Delivery confirmed! Escrow funds released to vendor.', 'success');
      if (onOrderUpdated && updatedOrder) onOrderUpdated(updatedOrder);
    } catch (err) {
      showToast(err.message || 'Could not confirm delivery', 'error');
    } finally {
      setConfirmingDelivery(false);
    }
  };

  const handleUpdateTracking = async (e) => {
    e.preventDefault();
    setUpdatingTracking(true);
    try {
      const updatedOrder = await api.updateOrderTracking(order._id, {
        trackingStatus: adminTrackingStatus,
        trackingNumber: adminTrackingNumber,
        estimatedDelivery: adminEstDelivery,
        status: adminTrackingStatus === 'Delivered' ? 'delivered' : 'processing'
      });
      showToast('Order tracking updated!', 'success');
      if (onOrderUpdated) onOrderUpdated(updatedOrder);
    } catch (err) {
      showToast(err.message || 'Failed to update tracking', 'error');
    } finally {
      setUpdatingTracking(false);
    }
  };

  return (
    <BottomSheet isOpen={isOpen} onClose={onClose} title={`Order Tracking #${String(order._id).slice(-6).toUpperCase()}`}>
      <div style={{ paddingBottom: '1rem' }}>
        
        {/* Order Header Summary */}
        <div
          style={{
            background: 'linear-gradient(135deg, #171717, #0d0d0d)',
            color: '#ffffff',
            borderRadius: '16px',
            padding: '1.1rem 1rem',
            marginBottom: '1.25rem',
            border: '1px solid rgba(212,175,55,0.3)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <span style={{ fontSize: '0.7rem', color: isFoodOrder ? '#fb923c' : '#d4af37', fontFamily: 'Plus Jakarta Sans', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                {isFoodOrder ? '🍽️ PAID FOOD ORDER' : '📦 PAID ORDER'}
              </span>
              <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.1rem', fontWeight: 800, marginTop: '0.2rem' }}>
                {order.item || 'Grooming Products'}
              </h3>
              {order.vendorName && (
                <p style={{ margin: '0.25rem 0 0', fontSize: '0.74rem', color: '#cbd5e1', fontWeight: 600 }}>
                  Sold by {order.vendorName}
                </p>
              )}
            </div>
            <div style={{ textAlign: 'right' }}>
              <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.25rem', fontWeight: 900, color: '#d4af37' }}>
                ₦{Number(order.totalPrice || order.price || 0).toLocaleString()}
              </span>
            </div>
          </div>

          {!isAdmin && isThirdPartyVendor && (
            <div style={{ marginTop: '0.7rem', paddingTop: '0.65rem', borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 700, color: order.escrowReleased ? '#10b981' : '#f5b942', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <ShieldCheck size={14} />
                {order.escrowReleased ? 'Escrow Released ✓' : 'Protected by StyleCorner Escrow'}
              </span>
              {!order.escrowReleased && currentStatus.toLowerCase() !== 'delivered' && (
                <button
                  type="button"
                  disabled={confirmingDelivery}
                  onClick={handleConfirmDelivery}
                  style={{
                    background: '#10b981',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '9px',
                    padding: '0.38rem 0.75rem',
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    cursor: confirmingDelivery ? 'wait' : 'pointer',
                  }}
                >
                  {confirmingDelivery ? 'Confirming...' : 'Confirm Received (Release Escrow)'}
                </button>
              )}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.75rem', fontSize: '0.78rem', color: '#a1a1aa', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '0.65rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div>
              <span style={{ color: '#6b7280' }}>Tracking #: </span>
              <strong style={{ color: '#ffffff' }}>{order.trackingNumber || 'SC-' + String(order._id).slice(-8).toUpperCase()}</strong>
            </div>
            <button
              type="button"
              onClick={() => printOrderInvoice(order)}
              style={{
                background: 'rgba(212,175,55,0.18)',
                border: '1px solid rgba(212,175,55,0.4)',
                color: '#d4af37',
                padding: '0.35rem 0.75rem',
                borderRadius: '50px',
                fontSize: '0.72rem',
                fontFamily: 'Plus Jakarta Sans',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.3rem'
              }}
            >
              <Download size={12} /> Download PDF / Receipt
            </button>
          </div>
        </div>

        {/* Visual Tracking Progress Bar */}
        <div className="app-card" style={{ marginBottom: '1.25rem', padding: '1.1rem' }}>
          <h4 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.95rem', fontWeight: 800, color: 'var(--color-text-primary, #171717)', marginBottom: '1rem' }}>
            Delivery Progress
          </h4>

          <div style={{ display: 'flex', justifyContent: 'space-between', position: 'relative', marginBottom: '0.75rem', gap: '0.25rem' }}>
            {/* Background Line */}
            <div
              style={{
                position: 'absolute',
                top: '16px',
                left: '10%',
                right: '10%',
                height: '3px',
                background: 'var(--color-border, #e5e7eb)',
                zIndex: 1,
              }}
            />
            {/* Active Progress Line */}
            <div
              style={{
                position: 'absolute',
                top: '16px',
                left: '10%',
                width: `${(activeIndex / (TRACKING_STAGES.length - 1)) * 80}%`,
                height: '3px',
                background: '#d4af37',
                zIndex: 2,
                transition: 'width 0.3s ease',
              }}
            />

            {TRACKING_STAGES.map((stage, idx) => {
              const IconComp = stage.icon;
              const isCompleted = idx <= activeIndex;
              const isCurrent = idx === activeIndex;

              return (
                <div
                  key={stage.id}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    zIndex: 3,
                    flex: 1,
                    minWidth: 0,
                  }}
                >
                  <div
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '50%',
                      background: isCompleted ? 'var(--color-surface, #171717)' : 'var(--color-surface-hover, #ffffff)',
                      border: isCurrent ? '2.5px solid #d4af37' : isCompleted ? '2px solid #d4af37' : '2px solid var(--color-border, #d1d5db)',
                      color: isCompleted ? '#d4af37' : '#9ca3af',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: isCurrent ? '0 0 10px rgba(212,175,55,0.5)' : 'none',
                    }}
                  >
                    <IconComp size={15} />
                  </div>
                  <span
                    style={{
                      fontSize: '0.65rem',
                      fontFamily: 'Plus Jakarta Sans',
                      fontWeight: isCurrent ? 800 : 600,
                      color: isCurrent ? 'var(--color-text-primary, #171717)' : isCompleted ? 'var(--color-text-secondary, #4b5563)' : '#9ca3af',
                      marginTop: '0.35rem',
                      textAlign: 'center',
                    }}
                  >
                    {stage.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Delivery Location Breakdown */}
        <div className="app-card" style={{ marginBottom: '1.25rem', padding: '1.1rem' }}>
          <h4 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.95rem', fontWeight: 800, color: 'var(--color-text-primary, #171717)', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <MapPin size={16} color="#d4af37" /> Delivery Location Details
          </h4>

          <div style={{ background: 'var(--color-surface-hover, rgba(212,175,55,0.06))', padding: '0.85rem', borderRadius: '12px', border: '1px solid rgba(212,175,55,0.2)' }}>
            {order.state && (
              <div style={{ marginBottom: '0.45rem' }}>
                <span style={{ fontSize: '0.7rem', color: 'var(--color-text-muted, #6b7280)', display: 'block' }}>State</span>
                <strong style={{ fontSize: '0.85rem', color: 'var(--color-text-primary, #171717)', fontFamily: 'Plus Jakarta Sans' }}>
                  {order.state}
                </strong>
              </div>
            )}
            <div>
              <span style={{ fontSize: '0.7rem', color: 'var(--color-text-muted, #6b7280)', display: 'block' }}>Delivery Address</span>
              <strong style={{ fontSize: '0.85rem', color: 'var(--color-text-primary, #171717)', fontFamily: 'Plus Jakarta Sans', lineHeight: 1.4, display: 'block' }}>
                {order.address ||
                  [order.houseNumber, order.street, order.lga, order.state]
                    .map((v) => String(v || '').trim())
                    .filter(Boolean)
                    .join(', ') ||
                  'Address provided at checkout'}
              </strong>
            </div>
          </div>
          {order.phone && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '0.65rem', flexWrap: 'wrap', gap: '0.5rem', borderTop: '1px solid var(--color-border, #e5e7eb)', paddingTop: '0.65rem' }}>
              <span style={{ color: 'var(--color-text-secondary, #4b5563)', fontSize: '0.78rem' }}>
                📞 <strong>Recipient:</strong> {order.phone} ({order.name || order.email})
              </span>
              <a
                href={`https://wa.me/${(() => {
                  const clean = String(order.phone || '').replace(/[^0-9+]/g, '');
                  return clean.startsWith('+') ? clean.slice(1) : clean.startsWith('0') ? `234${clean.slice(1)}` : clean;
                })()}?text=${encodeURIComponent(`Hello ${order.name || 'Customer'}, regarding your Style Corner order #${String(order._id).slice(-6).toUpperCase()} (${order.trackingStatus || order.status}).`)}`}
                target="_blank"
                rel="noreferrer"
                style={{
                  background: 'rgba(34, 197, 94, 0.15)',
                  border: '1px solid rgba(34, 197, 94, 0.4)',
                  color: '#16a34a',
                  borderRadius: '10px',
                  padding: '0.35rem 0.75rem',
                  fontSize: '0.74rem',
                  fontWeight: 800,
                  fontFamily: 'Plus Jakarta Sans',
                  textDecoration: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                }}
              >
                <span>WhatsApp Delivery Update</span>
              </a>
            </div>
          )}
        </div>

        {/* Admin Tracking Controls (Visible to Admin only) */}
        {isAdmin && (
          <form onSubmit={handleUpdateTracking} className="app-card" style={{ marginBottom: '1.25rem', padding: '1.1rem', background: 'rgba(212,175,55,0.06)', border: '1.5px solid rgba(212,175,55,0.4)' }}>
            <h4 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.95rem', fontWeight: 800, color: 'var(--color-text-primary)', marginBottom: '0.75rem' }}>
              🛠️ Admin Tracking Controls
            </h4>

            <div className="app-input-group">
              <label className="app-label">Tracking Stage</label>
              <select
                value={adminTrackingStatus}
                onChange={(e) => setAdminTrackingStatus(e.target.value)}
                className="app-input"
                style={{ appearance: 'auto', background: 'var(--color-surface)' }}
              >
                {TRACKING_STAGES.map((s) => (
                  <option key={s.id} value={s.id}>{s.label}</option>
                ))}
              </select>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
              <div className="app-input-group" style={{ marginBottom: 0 }}>
                <label className="app-label">Tracking Number</label>
                <input
                  type="text"
                  value={adminTrackingNumber}
                  onChange={(e) => setAdminTrackingNumber(e.target.value)}
                  placeholder="SC-TRK-98765"
                  className="app-input"
                />
              </div>

              <div className="app-input-group" style={{ marginBottom: 0 }}>
                <label className="app-label">Estimated Delivery</label>
                <input
                  type="text"
                  value={adminEstDelivery}
                  onChange={(e) => setAdminEstDelivery(e.target.value)}
                  placeholder="e.g. Aug 25, 2026"
                  className="app-input"
                />
              </div>
            </div>

            <button type="submit" disabled={updatingTracking} className="app-btn app-btn-primary" style={{ marginTop: '0.85rem' }}>
              {updatingTracking ? 'Saving Changes...' : 'Update Tracking Status'}
            </button>
          </form>
        )}

        {/* Live Admin <-> Customer Communication Thread */}
        <div className="app-card" style={{ marginBottom: 0, padding: '1.1rem' }}>
          <h4 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.95rem', fontWeight: 800, color: 'var(--color-text-primary)', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <MessageSquare size={16} color="#d4af37" /> Order Communication & Support
          </h4>

          {/* Messages Feed */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', maxHeight: '200px', overflowY: 'auto', paddingRight: '4px', marginBottom: '0.85rem' }}>
            {(!order.messages || order.messages.length === 0) ? (
              <div style={{ textAlign: 'center', padding: '1rem', color: '#9ca3af', fontSize: '0.8rem' }}>
                No messages yet. Send a note to {isAdmin ? 'the customer' : sellerLabel} below.
              </div>
            ) : (
              order.messages.map((msg, idx) => {
                const isMe = (isAdmin && msg.senderRole === 'admin') || (!isAdmin && msg.senderRole !== 'admin');
                return (
                  <div
                    key={idx}
                    style={{
                      alignSelf: isMe ? 'flex-end' : 'flex-start',
                      maxWidth: '85%',
                      background: isMe
                        ? (isDark ? 'linear-gradient(135deg, #f5b942 0%, #d4af37 100%)' : '#171717')
                        : (isDark ? '#1e2230' : '#f3f4f6'),
                      color: isMe
                        ? (isDark ? '#0c0e14' : '#ffffff')
                        : (isDark ? '#f8fafc' : '#171717'),
                      border: isDark && !isMe ? '1px solid rgba(255,255,255,0.08)' : 'none',
                      padding: '0.65rem 0.85rem',
                      borderRadius: isMe ? '14px 14px 2px 14px' : '14px 14px 14px 2px',
                      fontSize: '0.82rem',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginBottom: '0.2rem' }}>
                      <span style={{ fontWeight: 800, fontSize: '0.7rem', color: isMe ? (isDark ? '#0c0e14' : '#d4af37') : (isDark ? '#f5b942' : '#4b5563') }}>
                        {msg.sender} ({msg.senderRole?.toUpperCase() || 'USER'})
                      </span>
                      <span style={{ fontSize: '0.65rem', opacity: 0.7 }}>
                        {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p style={{ margin: 0, lineHeight: 1.35 }}>{msg.text}</p>
                  </div>
                );
              })
            )}
          </div>

          {/* Send Message Input Form */}
          <form onSubmit={handleSendMessage} style={{ display: 'flex', gap: '0.5rem' }}>
            <input
              type="text"
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder={`Write a message to ${isAdmin ? 'customer' : sellerLabel}...`}
              className="app-input"
              style={{ flex: 1, minHeight: '42px', fontSize: '16px' }}
            />
            <button
              type="submit"
              disabled={sendingMsg || !messageText.trim()}
              className="app-btn app-btn-accent"
              style={{ width: 'auto', minHeight: '40px', padding: '0 1rem', borderRadius: '12px' }}
            >
              <Send size={15} />
            </button>
          </form>
        </div>

      </div>
    </BottomSheet>
  );
};
