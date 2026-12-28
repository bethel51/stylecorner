import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  ShoppingBag,
  LogOut,
  ChevronRight,
  ShieldCheck,
  Star,
  CheckCircle,
  ArrowRight,
  Trash2,
  AlertTriangle,
  MessageSquare,
  MapPin,
  QrCode,
  Gift,
  Scissors,
  Crown,
  UtensilsCrossed,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api } from '../services/api';
import { PageContainer } from '../components/common/PageContainer';
import { BottomSheet } from '../components/common/BottomSheet';
import { PopupModal } from '../components/common/PopupModal';
import { StyleCornerLoadingOverlay } from '../components/common/StyleCornerLoader';
import { preloadRoute } from '../App';
import { Avatar } from '../components/common/Avatar';
import { formatUserAddress, isMatchingAddress } from '../utils/locations';
import { BookingChatSheet } from '../components/booking/BookingChatSheet';
import { AppointmentPassModal } from '../components/booking/AppointmentPassModal';
import { DashboardAssistantCard } from '../components/common/DashboardAssistantCard';

export const CustomerDashboard = () => {
  const navigate = useNavigate();
  const { user, logout, updateProfile, deleteAccount, showToast } = useAuth();
  const { isDark } = useTheme();

  const [bookings, setBookings] = useState([]);
  const [orders, setOrders] = useState([]);
  const [localExperts, setLocalExperts] = useState([]);
  const [loadingExperts, setLoadingExperts] = useState(false);
  const [chatBooking, setChatBooking] = useState(null); // booking opened in chat sheet
  const [passBooking, setPassBooking] = useState(null); // booking opened in pass & calendar modal

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [navigatingToExpert, setNavigatingToExpert] = useState(false);
  const [navigatingToVendors, setNavigatingToVendors] = useState(false);
  const [navLoader, setNavLoader] = useState({ visible: false, sublabel: '' });
  const [walletBalance, setWalletBalance] = useState(user?.walletBalance ?? 0);

  const navigateWithLoader = async (path, sublabel, duration = 1400) => {
    if (navLoader.visible || navigatingToExpert || navigatingToVendors) return;
    preloadRoute(path.split('?')[0]);
    setNavLoader({ visible: true, sublabel });
    await new Promise((r) => setTimeout(r, duration));
    setNavLoader({ visible: false, sublabel: '' });
    navigate(path);
  };

  const handleBecomeExpertClick = async () => {
    if (navigatingToExpert || navigatingToVendors || navLoader.visible) return;
    preloadRoute('/signup');
    setNavigatingToExpert(true);
    await new Promise((r) => setTimeout(r, 1550));
    setNavigatingToExpert(false);
    navigate('/signup?role=staff');
  };

  const handleHungryVendorsClick = async () => {
    if (navigatingToVendors || navigatingToExpert || navLoader.visible) return;
    preloadRoute('/vendors');
    setNavigatingToVendors(true);
    await new Promise((r) => setTimeout(r, 1550));
    setNavigatingToVendors(false);
    navigate('/vendors');
  };

  const handleDeleteAccount = async () => {
    setDeletingAccount(true);
    try {
      await deleteAccount();
      setShowDeleteModal(false);
      navigate('/', { replace: true });
    } catch (err) {
      showToast(err.message || 'Failed to delete account', 'error');
    } finally {
      setDeletingAccount(false);
    }
  };

  const [reviewModalBooking, setReviewModalBooking] = useState(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  // Track which completed bookings we've already prompted this session
  const promptedReviewsKey = 'sc_prompted_reviews';
  const getPromptedSet = () => new Set(JSON.parse(sessionStorage.getItem(promptedReviewsKey) || '[]'));
  const markPrompted = (id) => {
    const s = getPromptedSet();
    s.add(id);
    sessionStorage.setItem(promptedReviewsKey, JSON.stringify([...s]));
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!reviewModalBooking) return;
    setSubmittingReview(true);
    try {
      await api.postReview({
        bookingId: reviewModalBooking._id,
        stylistName: reviewModalBooking.stylist,
        serviceName: reviewModalBooking.service,
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
      markPrompted(reviewModalBooking._id);
      showToast(`Thank you! Your ${reviewRating}-star review for ${reviewModalBooking.stylist} has been posted. ⭐`, 'success');
      setReviewModalBooking(null);
      setReviewComment('');
    } catch (err) {
      showToast(err.message || 'Failed to submit review', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  const fetchData = async () => {
    try {
      const [bookingsResult, ordersResult, walletResult] = await Promise.allSettled([
        api.getBookings(),
        api.getOrders(),
        api.getWalletBalance(),
      ]);
      if (bookingsResult.status === 'fulfilled') {
        const loaded = Array.isArray(bookingsResult.value) ? bookingsResult.value : [];
        setBookings(loaded);
      }
      if (ordersResult.status === 'fulfilled') {
        setOrders(Array.isArray(ordersResult.value) ? ordersResult.value : []);
      }
      if (walletResult.status === 'fulfilled') {
        setWalletBalance(walletResult.value.walletBalance ?? 0);
      }
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    }
  };

  // Fetch activated & verified experts matching the customer's address
  const fetchLocalExperts = async () => {
    setLoadingExperts(true);
    try {
      const data = await api.getSpecialists();
      if (Array.isArray(data) && data.length > 0) {
        const userAddress = formatUserAddress(user);
        const userState = (user?.state || '').toLowerCase();
        const userLga = (user?.lga || '').toLowerCase();
        const mapExpert = (s) => ({
          id: s._id,
          name: `${s.firstname || ''} ${s.lastname || ''}`.trim() || 'Verified Specialist',
          businessName: s.businessName || '',
          title: s.title || (s.services?.[0]?.name) || (s.specialties?.[0]) || 'Specialist',
          avatar: s.avatarUrl || s.profileImage || s.avatar || '',
          location: formatUserAddress(s) || 'Verified Studio',
          rating: s.rating || 5.0,
        });
        const nearby = data
          .filter(s => {
            if (!userAddress && !userState) return true;
            const sAddress = formatUserAddress(s);
            if (userAddress && sAddress && isMatchingAddress(userAddress, sAddress)) {
              return true;
            }
            const sState = (s.state || '').toLowerCase();
            const sLga = (s.lga || '').toLowerCase();
            const sLoc = (sAddress || s.location || '').toLowerCase();
            return (userState && (sState === userState || sLoc.includes(userState))) ||
              (userLga && (sLga === userLga || sLoc.includes(userLga)));
          })
          .slice(0, 8)
          .map(mapExpert);
        setLocalExperts(nearby.length > 0 ? nearby : data.slice(0, 6).map(mapExpert));
      }
    } catch (err) {
      console.warn('Local experts fetch notice:', err.message);
    } finally {
      setLoadingExperts(false);
    }
  };

  useEffect(() => { fetchData(); fetchLocalExperts(); }, []);

  const completedCount = bookings.filter((b) => b.status === 'completed').length;

  // Section label style helper
  const sectionLabel = {
    display: 'flex', alignItems: 'center', gap: '0.5rem',
    marginBottom: '0.85rem',
  };
  const sectionTitle = {
    fontFamily: 'var(--font-heading)', fontSize: '0.76rem', fontWeight: 800,
    color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.08em',
  };
  const sectionIcon = (bg, color) => ({
    width: '26px', height: '26px', borderRadius: '8px',
    background: bg, color, display: 'flex', alignItems: 'center', justifyContent: 'center',
  });

  return (
    <PageContainer title="Style Corner" onOpenAiMatcher={() => navigateWithLoader('/ai-matcher', 'Launching AI Style Matcher...')}>
      <div className="customer-dashboard-container">

        {/* ── Greeting Header ── */}
        <div style={{ marginBottom: '1.15rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.85rem' }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <h1 style={{
              fontFamily: 'var(--font-heading)',
              fontSize: 'clamp(1.42rem, 5vw, 1.72rem)',
              fontWeight: 800,
              color: 'var(--color-text-primary)',
              margin: '0 0 0.25rem',
              letterSpacing: '-0.03em',
              lineHeight: 1.2,
            }}>
              {(() => {
                const hour = new Date().getHours();
                const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
                const name = user?.firstname || user?.email?.split('@')[0] || 'there';
                return `${greeting}, ${name} 👋`;
              })()}
            </h1>
            <p style={{
              fontFamily: 'var(--font-body)',
              color: 'var(--color-text-secondary)',
              fontSize: '0.86rem',
              margin: 0,
              fontWeight: 400,
              lineHeight: 1.45,
            }}>
              Here's what's happening with your StyleCorner.
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate('/profile')}
            aria-label="My Profile"
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              cursor: 'pointer',
              flexShrink: 0,
              borderRadius: '50%',
            }}
          >
            <Avatar
              src={user?.avatarUrl || user?.profileImage || ''}
              name={`${user?.firstname || ''} ${user?.lastname || ''}`.trim() || user?.email || 'Member'}
              size={46}
              borderRadius="50%"
            />
          </button>
        </div>

        {/* ── Clickable Warm Contextual Message (disappears on click & routes cleanly) ── */}
        <DashboardAssistantCard
          mode="greeting"
          role="customer"
          containerStyle={{ marginBottom: '0.95rem' }}
          metrics={{
            bookingsCount: bookings.length,
            upcomingBooking: bookings.find((b) => ['pending', 'accepted', 'confirmed'].includes((b.status || '').toLowerCase())),
            activeOrdersCount: orders.filter((o) => (o.status || '').toLowerCase() !== 'delivered').length,
            firstActiveOrderId:
              orders.find((o) => (o.status || '').toLowerCase() !== 'delivered')?._id ||
              orders.find((o) => (o.status || '').toLowerCase() !== 'delivered')?.id ||
              '',
            completedCount,
            walletBalance,
          }}
        />

        {/* ── Upcoming Appointment Card (shown only when an active booking exists) ── */}
        {(() => {
          const upcoming = bookings.find((b) => b.status === 'pending' || b.status === 'accepted' || b.status === 'confirmed');
          if (!upcoming) return null;
          const isPending = upcoming.status === 'pending';
          const isAccepted = upcoming.status === 'accepted' || upcoming.status === 'confirmed';

          return (
            <div
              style={{
                background: isPending
                  ? 'linear-gradient(135deg, rgba(245, 185, 66, 0.08) 0%, var(--color-surface) 100%)'
                  : 'linear-gradient(135deg, rgba(16, 185, 129, 0.08) 0%, var(--color-surface) 100%)',
                borderRadius: '22px',
                padding: '1.15rem',
                border: `1.5px solid ${isPending ? 'rgba(245, 185, 66, 0.35)' : 'rgba(16, 185, 129, 0.4)'}`,
                marginBottom: '1rem',
                position: 'relative',
                boxShadow: 'var(--shadow-md)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: isPending ? '#f5b942' : '#10b981', fontFamily: 'var(--font-heading)', fontSize: '0.8rem', fontWeight: 800 }}>
                  <Calendar size={16} />
                  <span>{isPending ? 'Appointment Request Awaiting Specialist' : 'Confirmed Appointment'}</span>
                </div>
                <span
                  style={{
                    background: isPending ? 'rgba(245, 185, 66, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                    color: isPending ? '#f5b942' : '#10b981',
                    border: `1px solid ${isPending ? 'rgba(245, 185, 66, 0.3)' : 'rgba(16, 185, 129, 0.3)'}`,
                    padding: '0.25rem 0.75rem',
                    borderRadius: '50px',
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    fontFamily: 'Plus Jakarta Sans',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                  }}
                >
                  {isPending ? (
                    <>
                      <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#f5b942', animation: 'pulse 1.5s infinite' }} />
                      Awaiting Specialist
                    </>
                  ) : (
                    <>
                      <ShieldCheck size={13} />
                      Specialist Accepted
                    </>
                  )}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.85rem' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontFamily: 'var(--font-heading)', fontSize: '1.08rem', fontWeight: 800, color: 'var(--color-text-primary)', marginBottom: '0.2rem', lineHeight: 1.25 }}>
                    {upcoming.service || 'Bespoke Atelier Service'}
                  </div>

                  <p style={{ fontSize: '0.84rem', color: 'var(--color-text-secondary)', margin: '0 0 0.5rem', display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                    <span style={{ color: 'var(--color-text-primary)', fontWeight: 700 }}>
                      {upcoming.date}
                    </span>
                    {upcoming.time && (
                      <>
                        <span>•</span>
                        <span style={{ color: 'var(--color-accent)', fontWeight: 700 }}>{upcoming.time}</span>
                      </>
                    )}
                    <span>•</span>
                    <span>With {upcoming.stylist || 'Verified Specialist'}</span>
                  </p>

                  {upcoming.location && (
                    <div style={{ fontSize: '0.76rem', color: 'var(--color-text-muted)', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      <MapPin size={12} color="var(--color-accent)" />
                      <span>{upcoming.location}</span>
                      <span style={{ margin: '0 0.2rem' }}>•</span>
                      <span style={{ fontWeight: 800, color: 'var(--color-accent)' }}>₦{Number(upcoming.price || 0).toLocaleString()}</span>
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    <button
                      onClick={() => navigate('/my-bookings')}
                      style={{
                        background: 'var(--color-card-surface)',
                        border: '1px solid var(--color-border)',
                        color: 'var(--color-text-primary)',
                        borderRadius: '12px',
                        padding: '0.5rem 0.95rem',
                        minHeight: '44px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontFamily: 'var(--font-heading)',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        touchAction: 'manipulation',
                        WebkitTapHighlightColor: 'transparent',
                      }}
                    >
                      Session Details
                    </button>

                    <button
                      onClick={() => setPassBooking(upcoming)}
                      style={{
                        background: 'linear-gradient(135deg, rgba(245,185,66,0.18), rgba(212,175,55,0.18))',
                        border: '1px solid rgba(245,185,66,0.4)',
                        color: '#f5b942',
                        borderRadius: '12px',
                        padding: '0.5rem 0.95rem',
                        minHeight: '44px',
                        fontFamily: 'var(--font-heading)',
                        fontSize: '0.78rem',
                        fontWeight: 800,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.35rem',
                        cursor: 'pointer',
                        touchAction: 'manipulation',
                        WebkitTapHighlightColor: 'transparent',
                      }}
                    >
                      <QrCode size={14} /> Pass & Calendar
                    </button>

                    {/* Complete Payment button — shown when payment not yet done */}
                    {!String(upcoming.paymentStatus || '').startsWith('paid') && upcoming.status !== 'cancelled' && upcoming.status !== 'rejected' && (
                      <button
                        className="keep-white"
                        onClick={() => navigate('/payment', {
                          state: {
                            bookingId: upcoming._id,
                            title: `Booking: ${upcoming.service || 'Atelier Service'}`,
                            description: `With ${upcoming.stylist || 'Specialist'} on ${upcoming.date}`,
                            amount: Number(upcoming.price || 0),
                          }
                        })}
                        style={{
                          background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                          border: 'none',
                          color: '#fff',
                          borderRadius: '12px',
                          padding: '0.5rem 0.95rem',
                          minHeight: '44px',
                          fontFamily: 'var(--font-heading)',
                          fontSize: '0.78rem',
                          fontWeight: 800,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.35rem',
                          cursor: 'pointer',
                          touchAction: 'manipulation',
                          WebkitTapHighlightColor: 'transparent',
                        }}
                      >
                        💳 Complete Payment
                      </button>
                    )}

                    {isAccepted && String(upcoming.paymentStatus || '').startsWith('paid') && upcoming.stylist && (
                      <button
                        onClick={() => setChatBooking(upcoming)}
                        style={{
                          background: 'linear-gradient(135deg, rgba(167,139,250,0.18), rgba(124,58,237,0.18))',
                          border: '1px solid rgba(167,139,250,0.4)',
                          color: '#c4b5fd',
                          borderRadius: '12px',
                          padding: '0.5rem 0.95rem',
                          minHeight: '44px',
                          fontFamily: 'var(--font-heading)',
                          fontSize: '0.78rem',
                          fontWeight: 800,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.35rem',
                          cursor: 'pointer',
                          touchAction: 'manipulation',
                          WebkitTapHighlightColor: 'transparent',
                        }}
                      >
                        <MessageSquare size={14} /> Chat Expert
                      </button>
                    )}
                  </div>
                </div>

                <div
                  style={{
                    width: '60px',
                    height: '60px',
                    borderRadius: '18px',
                    overflow: 'hidden',
                    backgroundColor: 'var(--color-card-surface)',
                    flexShrink: 0,
                    border: '2px solid var(--color-border)',
                    boxShadow: 'var(--shadow-sm)',
                  }}
                >
                  <Avatar
                    src={
                      upcoming.stylistAvatar ||
                      upcoming.stylistImage ||
                      upcoming.stylistId?.avatarUrl ||
                      localExperts.find((e) => {
                        const upcomingSid =
                          upcoming.stylistId && typeof upcoming.stylistId === 'object'
                            ? upcoming.stylistId._id
                            : upcoming.stylistId;
                        const targetStylist = (upcoming.stylist || '').trim().toLowerCase();
                        return (
                          (upcomingSid && String(e.id) === String(upcomingSid)) ||
                          (targetStylist &&
                            (e.name.toLowerCase() === targetStylist ||
                              (e.businessName || '').trim().toLowerCase() === targetStylist))
                        );
                      })?.avatar ||
                      ''
                    }
                    name={upcoming.stylist || 'Stylist'}
                    size={60}
                    borderRadius="18px"
                    style={{ width: '100%', height: '100%' }}
                  />
                </div>
              </div>
            </div>
          );
        })()}

        {/* ── Book a Beauty Service Editorial Hero Card ── */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => navigateWithLoader('/booking', 'Opening Service Booking...')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              navigateWithLoader('/booking', 'Opening Service Booking...');
            }
          }}
          style={{
            position: 'relative',
            borderRadius: '22px',
            overflow: 'hidden',
            marginBottom: '0.9rem',
            minHeight: '148px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            cursor: 'pointer',
            background: isDark
              ? 'linear-gradient(125deg, #1b1813 0%, #262016 58%, #2e2518 100%)'
              : 'linear-gradient(125deg, #fffcf6 0%, #f6ebd4 58%, #edd9b4 100%)',
            border: isDark ? '1px solid rgba(245, 185, 66, 0.25)' : '1px solid rgba(212, 175, 55, 0.24)',
            boxShadow: isDark ? '0 10px 28px rgba(0, 0, 0, 0.35)' : '0 8px 24px rgba(180, 138, 60, 0.12)',
            touchAction: 'manipulation',
            WebkitTapHighlightColor: 'transparent',
          }}
        >
          <div style={{
            position: 'relative',
            zIndex: 2,
            padding: '1.15rem 1.2rem',
            maxWidth: '62%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
          }}>
            <h2 style={{
              fontFamily: 'var(--font-heading)',
              fontSize: 'clamp(1.06rem, 3.9vw, 1.32rem)',
              fontWeight: 800,
              color: isDark ? '#ffffff' : '#111827',
              margin: '0 0 0.3rem',
              lineHeight: 1.2,
              letterSpacing: '-0.025em',
            }}>
              Book a Beauty Service
            </h2>
            <p style={{
              fontFamily: 'var(--font-body)',
              fontSize: '0.78rem',
              color: isDark ? '#cbd5e1' : '#57534e',
              margin: '0 0 0.85rem',
              lineHeight: 1.4,
            }}>
              Hair, nails, lashes, barber and more.
            </p>
            <button
              type="button"
              className="keep-white"
              onClick={(e) => {
                e.stopPropagation();
                navigateWithLoader('/booking', 'Opening Service Booking...');
              }}
              style={{
                background: isDark ? 'linear-gradient(135deg, #f5b942 0%, #d4af37 100%)' : '#0f1117',
                color: isDark ? '#0c0e14' : '#ffffff',
                border: 'none',
                borderRadius: '999px',
                padding: '0.52rem 1rem',
                fontFamily: 'var(--font-heading)',
                fontSize: '0.76rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                cursor: 'pointer',
                boxShadow: isDark ? '0 4px 14px rgba(245, 185, 66, 0.25)' : '0 4px 12px rgba(15, 17, 23, 0.18)',
                touchAction: 'manipulation',
              }}
            >
              <span>Book a Service</span>
              <ArrowRight size={13} strokeWidth={2.5} />
            </button>
          </div>

          <div style={{
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            width: '48%',
            pointerEvents: 'none',
          }}>
            <img
              src="/images/hero-beauty-service.jpg"
              alt="Book a Beauty Service"
              decoding="async"
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                objectPosition: 'center center',
                display: 'block',
                opacity: isDark ? 0.82 : 0.96,
              }}
            />
            <div style={{
              position: 'absolute',
              inset: 0,
              background: isDark
                ? 'linear-gradient(90deg, #241e15 0%, rgba(36, 30, 21, 0.72) 28%, rgba(36, 30, 21, 0) 68%)'
                : 'linear-gradient(90deg, #f6ebd4 0%, rgba(246, 235, 212, 0.65) 26%, rgba(246, 235, 212, 0) 64%)',
            }} />
          </div>
        </div>


        {/* ── Beauty Store Promo Banner ── */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => navigateWithLoader('/store', 'Loading StyleCorner Store...')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              navigateWithLoader('/store', 'Loading StyleCorner Store...');
            }
          }}
          style={{
            background: 'var(--color-surface)',
            borderRadius: '22px',
            padding: '0.85rem 0.9rem 0.85rem 1.15rem',
            border: '1px solid var(--color-border)',
            marginBottom: '1.25rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.85rem',
            position: 'relative',
            overflow: 'hidden',
            boxShadow: 'var(--shadow-sm)',
            touchAction: 'manipulation',
            WebkitTapHighlightColor: 'transparent',
          }}
        >
          <div style={{ flex: 1, minWidth: 0, zIndex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.38rem', marginBottom: '0.32rem' }}>
              <ShoppingBag size={13} color="var(--color-accent)" />
              <span style={{
                fontFamily: 'var(--font-heading)',
                fontSize: '0.68rem',
                fontWeight: 800,
                color: 'var(--color-accent)',
                textTransform: 'uppercase',
                letterSpacing: '0.07em',
              }}>
                Beauty Store
              </span>
            </div>
            <h3 style={{
              fontFamily: 'var(--font-heading)',
              fontSize: '1.02rem',
              fontWeight: 800,
              color: 'var(--color-text-primary)',
              margin: '0 0 0.22rem',
              lineHeight: 1.25,
              letterSpacing: '-0.015em',
            }}>
              Hair, Nails &amp; Grooming
            </h3>
            <p style={{ fontSize: '0.76rem', color: 'var(--color-text-muted)', margin: 0 }}>
              Shop premium beauty products &rarr;
            </p>
          </div>
          <div style={{
            width: '108px',
            height: '74px',
            borderRadius: '14px',
            background: isDark ? 'rgba(245, 185, 66, 0.08)' : '#f8ecef',
            border: '1px solid var(--color-border)',
            flexShrink: 0,
            overflow: 'hidden',
          }}>
            <img
              src="/images/store-beauty-banner.jpg"
              alt="Beauty Store Collection"
              decoding="async"
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                display: 'block',
              }}
            />
          </div>
        </div>

        {/* ── CORA Personal Assistant (₦5,200/mo · neatly positioned above Overview) ── */}
        <div style={{ marginBottom: '1.15rem' }}>
          <DashboardAssistantCard
            mode="assistant"
            role="customer"
            metrics={{
              bookingsCount: bookings.length,
              upcomingBooking: bookings.find((b) => ['pending', 'accepted', 'confirmed'].includes((b.status || '').toLowerCase())),
              activeOrdersCount: orders.filter((o) => (o.status || '').toLowerCase() !== 'delivered').length,
              completedCount,
              walletBalance,
            }}
          />
        </div>

        {/* ══════════════════════════════════════════════
            SECTION 2 — OVERVIEW STATS TILES
        ══════════════════════════════════════════════ */}
        <div style={{ marginBottom: '1.35rem' }}>
          <h3 style={{
            fontFamily: 'var(--font-heading)',
            fontSize: '1.08rem',
            fontWeight: 800,
            color: 'var(--color-text-primary)',
            margin: '0 0 0.8rem',
            letterSpacing: '-0.02em',
          }}>
            Overview
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.6rem' }}>
            {[
              {
                label: 'Bookings',
                value: bookings.length,
                bg: isDark ? 'rgba(245, 185, 66, 0.08)' : '#fcf5ea',
                border: isDark ? 'rgba(245, 185, 66, 0.18)' : 'rgba(217, 154, 30, 0.14)',
                iconBg: isDark ? 'rgba(245, 185, 66, 0.16)' : '#f8ead2',
                iconColor: isDark ? '#f5b942' : '#c68419',
                valueColor: isDark ? '#ffffff' : '#111827',
                icon: Calendar,
                action: () => navigateWithLoader('/my-bookings', 'Loading My Bookings...'),
              },
              {
                label: 'Orders',
                value: orders.length,
                bg: isDark ? 'rgba(56, 189, 248, 0.08)' : '#eef5fc',
                border: isDark ? 'rgba(56, 189, 248, 0.18)' : 'rgba(56, 189, 248, 0.16)',
                iconBg: isDark ? 'rgba(56, 189, 248, 0.16)' : '#dbeafe',
                iconColor: isDark ? '#38bdf8' : '#2563eb',
                valueColor: isDark ? '#ffffff' : '#111827',
                icon: ShoppingBag,
                action: () => {
                  if (orders.length > 0) {
                    const firstId = orders[0]._id || orders[0].id || '';
                    navigateWithLoader(firstId ? `/order-tracking/${firstId}` : '/order-tracking', 'Loading Live Order Tracker...');
                  } else {
                    showToast('No active orders. Visit the store first.', 'accent');
                    navigateWithLoader('/store', 'Loading StyleCorner Store...');
                  }
                },
              },
              {
                label: 'Completed',
                value: completedCount,
                bg: isDark ? 'rgba(16, 185, 129, 0.09)' : '#eaf8ef',
                border: isDark ? 'rgba(16, 185, 129, 0.22)' : 'rgba(16, 185, 129, 0.16)',
                iconBg: isDark ? 'rgba(16, 185, 129, 0.18)' : '#d1fae5',
                iconColor: isDark ? '#34d399' : '#059669',
                valueColor: isDark ? '#34d399' : '#059669',
                icon: CheckCircle,
                action: () => navigateWithLoader('/my-bookings?tab=history', 'Loading Session History...'),
              },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.label}
                  role="button"
                  tabIndex={0}
                  onClick={stat.action}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      stat.action();
                    }
                  }}
                  style={{
                    background: stat.bg,
                    border: `1px solid ${stat.border}`,
                    borderRadius: '18px',
                    padding: '0.85rem 0.85rem',
                    textAlign: 'left',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    transition: 'transform 0.15s ease',
                    touchAction: 'manipulation',
                    WebkitTapHighlightColor: 'transparent',
                  }}
                >
                  <div style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '28px',
                    height: '28px',
                    borderRadius: '9px',
                    background: stat.iconBg,
                    color: stat.iconColor,
                    marginBottom: '0.55rem',
                  }}>
                    <Icon size={14} strokeWidth={2.2} />
                  </div>
                  <div style={{
                    fontFamily: 'var(--font-mono, var(--font-heading))',
                    fontSize: '1.5rem',
                    fontWeight: 800,
                    color: stat.valueColor,
                    lineHeight: 1.05,
                    letterSpacing: '-0.025em',
                  }}>
                    {stat.value}
                  </div>
                  <div style={{
                    fontSize: '0.72rem',
                    fontFamily: 'var(--font-body)',
                    fontWeight: 500,
                    color: 'var(--color-text-secondary)',
                    marginTop: '0.28rem',
                  }}>
                    {stat.label}
                  </div>
                </div>
              );
            })}
          </div>
        </div>


        {/* ══════════════════════════════════════════════
            SECTION 3 — CATEGORIES
        ══════════════════════════════════════════════ */}
        <div style={{ marginBottom: '1.2rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <h3 style={{
              fontFamily: 'var(--font-heading)',
              fontSize: '1.08rem',
              fontWeight: 800,
              color: 'var(--color-text-primary)',
              margin: 0,
              letterSpacing: '-0.02em',
            }}>
              Categories
            </h3>
            <button
              onClick={() => navigateWithLoader('/services', 'Loading Services & Vendors...')}
              style={{
                background: 'none',
                border: 'none',
                color: isDark ? '#f5b942' : '#b88212',
                fontFamily: 'var(--font-heading)',
                fontWeight: 700,
                fontSize: '0.82rem',
                cursor: 'pointer',
                padding: '0.35rem 0.25rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
                touchAction: 'manipulation',
                WebkitTapHighlightColor: 'transparent',
              }}
            >
              <span>View all</span>
              <ArrowRight size={13} strokeWidth={2.4} />
            </button>
          </div>

          <div
            className="filter-pills-scroll"
            style={{
              display: 'flex',
              gap: '0.65rem',
              overflowX: 'auto',
              paddingBottom: '0.35rem',
              scrollbarWidth: 'none',
              WebkitOverflowScrolling: 'touch',
            }}
          >
            {[
              { label: 'Barber', service: 'Barber', image: '/images/categories/barber.jpg' },
              { label: 'Hair', service: 'Hair Stylist (Braider)', image: '/images/categories/hair.jpg' },
              { label: 'Nails', service: 'Nail Tech', image: '/images/categories/nails.jpg' },
              { label: 'Lashes', service: 'Lash Tech', image: '/images/categories/lashes.jpg' },
              { label: 'Makeup', service: 'Makeup Artist', image: '/images/categories/makeup.jpg' },
              { label: 'Wigs', service: 'Wig Installer', image: '/images/categories/wigs.jpg' },
              { label: 'Tailor', service: 'Tailor', image: '/images/categories/tailor.jpg' },
            ].map((cat) => (
              <div
                key={cat.label}
                role="button"
                tabIndex={0}
                onClick={() => navigateWithLoader(`/booking?service=${encodeURIComponent(cat.service)}`, `Finding ${cat.label} specialists...`)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigateWithLoader(`/booking?service=${encodeURIComponent(cat.service)}`, `Finding ${cat.label} specialists...`);
                  }
                }}
                style={{
                  flex: '1 0 78px',
                  minWidth: '78px',
                  maxWidth: '112px',
                  background: 'var(--color-surface)',
                  border: '1px solid var(--color-border)',
                  borderRadius: '18px',
                  padding: '0.45rem 0.45rem 0.6rem',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.48rem',
                  cursor: 'pointer',
                  boxShadow: 'var(--shadow-sm)',
                  transition: 'transform 0.16s ease, border-color 0.16s ease',
                  touchAction: 'manipulation',
                  WebkitTapHighlightColor: 'transparent',
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.transform = 'translateY(-2px)';
                  e.currentTarget.style.borderColor = 'rgba(245, 185, 66, 0.5)';
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.transform = '';
                  e.currentTarget.style.borderColor = 'var(--color-border)';
                }}
              >
                <div
                  style={{
                    width: '100%',
                    aspectRatio: '1 / 1',
                    borderRadius: '13px',
                    overflow: 'hidden',
                    background: '#FAF6EF',
                  }}
                >
                  <img
                    src={cat.image}
                    alt={cat.label}
                    decoding="async"
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      display: 'block',
                    }}
                  />
                </div>
                <span style={{
                  fontFamily: 'var(--font-heading)',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  color: 'var(--color-text-primary)',
                  letterSpacing: '-0.01em',
                }}>
                  {cat.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* ── REFERRAL & REWARDS PROMO BANNER ── */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => navigateWithLoader('/wallet', 'Loading StyleCorner Wallet...')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              navigateWithLoader('/wallet', 'Loading StyleCorner Wallet...');
            }
          }}
          style={{
            background: isDark ? 'rgba(245, 185, 66, 0.09)' : '#fbf3e4',
            border: isDark ? '1px solid rgba(245, 185, 66, 0.28)' : '1px solid rgba(217, 154, 30, 0.2)',
            borderRadius: '20px',
            padding: '0.9rem 1rem',
            marginBottom: '1.35rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            cursor: 'pointer',
            boxShadow: 'var(--shadow-sm)',
            touchAction: 'manipulation',
            WebkitTapHighlightColor: 'transparent',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: 0 }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                background: isDark ? 'rgba(245, 185, 66, 0.16)' : '#ffffff',
                color: isDark ? '#f5b942' : '#c68419',
                border: isDark ? '1px solid rgba(245, 185, 66, 0.3)' : '1px solid rgba(217, 154, 30, 0.16)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Gift size={20} />
            </div>
            <div style={{ minWidth: 0 }}>
              <h4 style={{
                fontFamily: 'var(--font-heading)',
                fontSize: '0.9rem',
                fontWeight: 800,
                color: 'var(--color-text-primary)',
                margin: 0,
              }}>
                Invite Friends, Earn ₦100 Each
              </h4>
              <p style={{
                fontSize: '0.74rem',
                color: 'var(--color-text-secondary)',
                margin: '0.16rem 0 0',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}>
                Your code: <strong style={{ color: isDark ? '#F5B942' : '#b88212', fontFamily: 'Space Grotesk, monospace' }}>{user?.referralCode || 'SC-STYLE-VIP'}</strong> · ₦100 credited to your wallet
              </p>
            </div>
          </div>

          <div
            aria-hidden="true"
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '50%',
              background: isDark ? 'rgba(255, 255, 255, 0.08)' : '#ffffff',
              border: '1px solid var(--color-border)',
              color: 'var(--color-text-secondary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <ChevronRight size={16} />
          </div>
        </div>

        {/* ══════════════════════════════════════════════
            SECTION 5 — VERIFIED EXPERTS NEAR YOU
        ══════════════════════════════════════════════ */}
        <div style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '22px', padding: '1.1rem', boxShadow: 'var(--shadow-sm)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
            <div style={sectionLabel}>
              <div style={sectionIcon('rgba(245,185,66,0.12)', '#f5b942')}><ShieldCheck size={13} /></div>
              <div>
                <span style={sectionTitle}>Verified Experts Near You</span>
                <span style={{ fontFamily: 'var(--font-heading)', fontSize: '0.7rem', color: 'var(--color-text-muted)', marginLeft: '0.5rem' }}>
                  {formatUserAddress(user) || 'Your Area'}
                </span>
              </div>
            </div>
            <button
              onClick={() => navigateWithLoader('/experts', 'Loading Verified Experts...')}
              style={{ background: 'none', border: 'none', display: 'flex', alignItems: 'center', gap: '0.2rem', color: 'var(--color-accent)', fontFamily: 'Plus Jakarta Sans', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', padding: '0.25rem', touchAction: 'manipulation' }}
            >
              See All <ArrowRight size={13} />
            </button>
          </div>

          {loadingExperts ? (
            <div style={{ display: 'flex', gap: '0.75rem', overflowX: 'auto', paddingBottom: '0.5rem' }}>
              {[1, 2, 3].map(i => (
                <div key={i} style={{ flexShrink: 0, width: '130px', background: 'var(--color-card-surface)', borderRadius: '16px', padding: '0.85rem 0.7rem', border: '1px solid var(--color-border)', animation: 'shimmer 1.5s infinite' }}>
                  <div style={{ width: '50px', height: '50px', borderRadius: '50%', background: 'var(--color-border)', margin: '0 auto 0.6rem' }} />
                  <div style={{ height: '10px', background: 'var(--color-border)', borderRadius: '6px', marginBottom: '0.4rem' }} />
                  <div style={{ height: '8px', background: 'var(--color-border)', borderRadius: '6px', width: '70%', margin: '0 auto' }} />
                </div>
              ))}
            </div>
          ) : localExperts.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '1.5rem 1rem', color: 'var(--color-text-muted)', fontFamily: 'Plus Jakarta Sans', fontSize: '0.84rem' }}>
              <ShieldCheck size={32} style={{ opacity: 0.3, marginBottom: '0.5rem' }} />
              <p style={{ margin: 0 }}>No verified experts in your area yet.<br />Check back soon!</p>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: '0.75rem', overflowX: 'auto', paddingBottom: '0.5rem', scrollbarWidth: 'none' }}>
              {localExperts.map(expert => (
                <button
                  key={expert.id}
                  onClick={() => navigateWithLoader(`/expert-profile?id=${encodeURIComponent(expert.id)}&name=${encodeURIComponent(expert.name)}`, `Opening ${expert.name}'s studio...`)}
                  style={{
                    flexShrink: 0, width: '130px',
                    background: 'var(--color-card-surface)',
                    border: '1px solid var(--color-border)',
                    borderRadius: '18px', padding: '0.9rem 0.7rem',
                    cursor: 'pointer', textAlign: 'center',
                    transition: 'transform 0.15s ease, box-shadow 0.15s ease',
                    touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent',
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = 'var(--shadow-md)'; }}
                  onMouseLeave={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}
                >
                  {/* Avatar */}
                  <div style={{ position: 'relative', marginBottom: '0.15rem' }}>
                    <Avatar src={expert.avatar} name={expert.name} size={52} borderRadius="50%" />
                    <div style={{ position: 'absolute', bottom: 0, right: 0, width: '14px', height: '14px', background: '#10b981', border: '2px solid var(--color-card-surface)', borderRadius: '50%' }} />
                  </div>
                  {/* Verified badge */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.2rem', background: 'rgba(245,185,66,0.12)', border: '1px solid rgba(245,185,66,0.25)', borderRadius: '50px', padding: '0.1rem 0.4rem' }}>
                    <ShieldCheck size={9} color="#f5b942" />
                    <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.6rem', fontWeight: 700, color: '#f5b942' }}>Verified</span>
                  </div>
                  {/* Name */}
                  <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.8rem', fontWeight: 700, color: 'var(--color-text-primary)', lineHeight: 1.2, wordBreak: 'break-word' }}>
                    {expert.businessName || expert.name}
                  </span>
                  {/* Title */}
                  <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.68rem', color: 'var(--color-text-muted)', lineHeight: 1.3, wordBreak: 'break-word' }}>
                    {expert.title}
                  </span>
                  {/* Rating */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                    <Star size={9} color="#f5b942" fill="#f5b942" />
                    <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.68rem', fontWeight: 700, color: 'var(--color-text-secondary)' }}>{Number(expert.rating).toFixed(1)}</span>
                  </div>
                  {/* Location */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                    <MapPin size={9} color="var(--color-text-muted)" />
                    <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.63rem', color: 'var(--color-text-muted)', maxWidth: '90px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {expert.location}
                    </span>
                  </div>
                  {/* Book CTA */}
                  <div style={{ marginTop: '0.2rem', background: 'var(--color-accent)', color: '#0c0e14', borderRadius: '8px', padding: '0.3rem 0.6rem', fontFamily: 'Plus Jakarta Sans', fontSize: '0.67rem', fontWeight: 800 }}>
                    Book Now
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* ══════════════════════════════════════════════
            SECTION 5A — ARE YOU HUNGRY? RESTAURANTS & VENDORS
        ══════════════════════════════════════════════ */}
        <div
          style={{
            marginTop: '1.15rem',
            background: isDark
              ? 'linear-gradient(135deg, rgba(251, 146, 60, 0.16) 0%, rgba(20, 24, 36, 0.96) 100%)'
              : 'linear-gradient(135deg, #fff7ed 0%, #ffedd5 100%)',
            border: isDark ? '1px solid rgba(251, 146, 60, 0.4)' : '1px solid rgba(234, 88, 12, 0.28)',
            borderRadius: '22px',
            padding: '1.15rem',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.85rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flex: '1 1 220px', minWidth: 0 }}>
              <div
                style={{
                  width: '46px',
                  height: '46px',
                  borderRadius: '14px',
                  background: 'linear-gradient(135deg, #fb923c 0%, #ea580c 100%)',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  boxShadow: '0 6px 16px rgba(251, 146, 60, 0.32)',
                }}
              >
                <UtensilsCrossed size={21} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.28rem',
                    fontSize: '0.66rem',
                    fontWeight: 800,
                    letterSpacing: '0.07em',
                    textTransform: 'uppercase',
                    color: isDark ? '#fdba74' : '#c2410c',
                    fontFamily: 'var(--font-heading)',
                    marginBottom: '0.18rem',
                  }}
                >
                  <ShieldCheck size={11} />
                  <span>Escrow-Protected Food &amp; Vendors</span>
                </div>
                <h4
                  style={{
                    fontFamily: 'var(--font-heading)',
                    fontSize: '1.02rem',
                    fontWeight: 900,
                    color: 'var(--color-text-primary)',
                    margin: '0 0 0.2rem',
                  }}
                >
                  Are you hungry?
                </h4>
                <p
                  style={{
                    fontSize: '0.75rem',
                    color: 'var(--color-text-secondary)',
                    margin: 0,
                    lineHeight: 1.4,
                  }}
                >
                  Browse verified restaurants, food kitchens, snacks &amp; StyleCorner vendor stores, open their menu &amp; order safely via escrow.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleHungryVendorsClick}
              style={{
                background: 'linear-gradient(135deg, #fb923c 0%, #ea580c 100%)',
                color: '#ffffff',
                border: 'none',
                borderRadius: '12px',
                padding: '0.65rem 1rem',
                fontFamily: 'var(--font-heading)',
                fontSize: '0.8rem',
                fontWeight: 900,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                flexShrink: 0,
                cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(234, 88, 12, 0.28)',
                touchAction: 'manipulation',
              }}
            >
              <span>Explore Food &amp; Vendors</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>

        {/* ══════════════════════════════════════════════
            SECTION 5B — DO YOU WANT TO BECOME AN EXPERT?
        ══════════════════════════════════════════════ */}
        <div
          role="button"
          tabIndex={0}
          onClick={handleBecomeExpertClick}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleBecomeExpertClick();
            }
          }}
          style={{
            marginTop: '1.15rem',
            background: isDark
              ? 'linear-gradient(135deg, rgba(245, 185, 66, 0.14) 0%, rgba(20, 24, 36, 0.96) 100%)'
              : 'linear-gradient(135deg, #fffdf7 0%, #fef3c7 100%)',
            border: isDark ? '1px solid rgba(245, 185, 66, 0.38)' : '1px solid rgba(217, 154, 30, 0.34)',
            borderRadius: '22px',
            padding: '1.15rem',
            boxShadow: 'var(--shadow-sm)',
            cursor: 'pointer',
            touchAction: 'manipulation',
            WebkitTapHighlightColor: 'transparent',
            transition: 'transform 0.16s ease, box-shadow 0.16s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'translateY(-2px)';
            e.currentTarget.style.boxShadow = '0 10px 24px rgba(245, 185, 66, 0.16)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = '';
            e.currentTarget.style.boxShadow = 'var(--shadow-sm)';
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.85rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flex: '1 1 220px', minWidth: 0 }}>
              <div
                style={{
                  width: '46px',
                  height: '46px',
                  borderRadius: '14px',
                  background: 'linear-gradient(135deg, #f5b942 0%, #d49617 100%)',
                  color: '#0c0e14',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  boxShadow: '0 6px 16px rgba(245, 185, 66, 0.28)',
                }}
              >
                <Scissors size={21} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.28rem',
                    fontSize: '0.66rem',
                    fontWeight: 800,
                    letterSpacing: '0.07em',
                    textTransform: 'uppercase',
                    color: isDark ? '#f5b942' : '#b45309',
                    fontFamily: 'var(--font-heading)',
                    marginBottom: '0.18rem',
                  }}
                >
                  <Crown size={11} />
                  <span>Earn as a Verified Specialist</span>
                </div>
                <h4
                  style={{
                    fontFamily: 'var(--font-heading)',
                    fontSize: '0.98rem',
                    fontWeight: 900,
                    color: 'var(--color-text-primary)',
                    margin: '0 0 0.2rem',
                  }}
                >
                  Do you want to become an Expert?
                </h4>
                <p
                  style={{
                    fontSize: '0.75rem',
                    color: 'var(--color-text-secondary)',
                    margin: 0,
                    lineHeight: 1.4,
                  }}
                >
                  Take a quick 5-step expert assessment, set your own prices, and receive paid bookings on StyleCorner.
                </p>
              </div>
            </div>

            <div
              style={{
                background: 'linear-gradient(135deg, #f5b942 0%, #d49617 100%)',
                color: '#0c0e14',
                borderRadius: '12px',
                padding: '0.62rem 1rem',
                minHeight: '42px',
                fontFamily: 'var(--font-heading)',
                fontSize: '0.8rem',
                fontWeight: 900,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.35rem',
                flexShrink: 0,
                boxShadow: '0 4px 12px rgba(245, 185, 66, 0.26)',
              }}
            >
              <span>Become an Expert</span>
              <ArrowRight size={14} />
            </div>
          </div>
        </div>

        {/* ══════════════════════════════════════════════
            SECTION 6 — ACCOUNT SETTINGS
        ══════════════════════════════════════════════ */}

        <div style={{
          background: 'var(--color-surface)', border: '1px solid rgba(239,68,68,0.2)',
          borderRadius: '22px', padding: '1.1rem', boxShadow: 'var(--shadow-sm)', marginTop: '1rem',
        }}>
          <div style={sectionLabel}>
            <div style={sectionIcon('rgba(239,68,68,0.15)', '#ef4444')}><AlertTriangle size={13} /></div>
            <span style={sectionTitle}>Account Settings</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            <button
              onClick={logout}
              className="app-btn app-btn-outline"
              style={{ justifyContent: 'center', gap: '0.4rem', minHeight: '46px', borderRadius: '14px', fontSize: '0.85rem', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent' }}
            >
              <LogOut size={15} /> Sign Out of Account
            </button>
            <button
              onClick={() => setShowDeleteModal(true)}
              className="app-btn"
              style={{
                background: 'rgba(239,68,68,0.07)', color: '#ef4444',
                border: '1px solid rgba(239,68,68,0.22)',
                justifyContent: 'center', gap: '0.4rem', minHeight: '46px', borderRadius: '14px', fontSize: '0.85rem',
                touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent',
              }}
            >
              <Trash2 size={15} /> Delete My Account
            </button>
          </div>
        </div>

      </div>

      {/* Delete Confirmation Modal */}
      <PopupModal isOpen={showDeleteModal} onClose={() => setShowDeleteModal(false)} title="Delete Account?">
        <div style={{ textAlign: 'center', padding: '0.5rem 0' }}>
          <div style={{ width: '54px', height: '54px', borderRadius: '50%', background: 'rgba(239,68,68,0.12)', color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem' }}>
            <AlertTriangle size={28} />
          </div>
          <h4 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.1rem', fontWeight: 800, color: 'var(--color-text-primary)', marginBottom: '0.5rem' }}>
            Permanent Account Deletion
          </h4>
          <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.85rem', lineHeight: 1.5, marginBottom: '1.5rem' }}>
            This will permanently erase your account and all data. This cannot be undone.
          </p>
          <div style={{ display: 'flex', gap: '0.65rem' }}>
            <button onClick={() => setShowDeleteModal(false)} className="app-btn app-btn-outline" style={{ flex: 1, minHeight: '46px', touchAction: 'manipulation' }}>Cancel</button>
            <button onClick={handleDeleteAccount} disabled={deletingAccount} className="app-btn" style={{ flex: 1, background: '#ef4444', color: '#fff', border: 'none', minHeight: '46px', touchAction: 'manipulation' }}>
              {deletingAccount ? 'Deleting...' : 'Delete Permanently'}
            </button>
          </div>
        </div>
      </PopupModal>

      {/* Rate & Review Specialist Sheet */}
      <BottomSheet
        isOpen={!!reviewModalBooking}
        onClose={() => {
          if (reviewModalBooking) markPrompted(reviewModalBooking._id);
          setReviewModalBooking(null);
        }}
        title="Rate & Review Specialist"
      >
        {reviewModalBooking && (
          <form onSubmit={handleSubmitReview} style={{ paddingBottom: '1rem' }}>
            <div style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
              <span style={{ fontSize: '0.78rem', fontFamily: 'Plus Jakarta Sans', fontWeight: 800, color: '#d4af37', textTransform: 'uppercase' }}>
                {reviewModalBooking.service}
              </span>
              <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.15rem', fontWeight: 900, color: 'var(--color-text-primary)', margin: '0.2rem 0' }}>
                How was your session with {reviewModalBooking.stylist}?
              </h3>
              <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.8rem', margin: 0 }}>
                Your feedback helps us maintain verified luxury standards.
              </p>
            </div>

            {/* Star Selection */}
            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginBottom: '1.25rem' }}>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  type="button"
                  key={star}
                  onClick={() => setReviewRating(star)}
                  style={{
                    background: 'none', border: 'none', cursor: 'pointer', padding: '0.2rem',
                    minWidth: '44px', minHeight: '44px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    transition: 'transform 0.15s ease',
                    touchAction: 'manipulation',
                    WebkitTapHighlightColor: 'transparent',
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.2)'}
                  onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
                >
                  <Star
                    size={32}
                    fill={star <= reviewRating ? '#f59e0b' : 'none'}
                    color={star <= reviewRating ? '#f59e0b' : '#d1d5db'}
                  />
                </button>
              ))}
            </div>

            <div className="app-input-group" style={{ marginBottom: '1.25rem' }}>
              <label className="app-label">Your Experience & Feedback <span style={{ color: '#9ca3af', fontWeight: 600 }}>(optional)</span></label>
              <textarea
                rows={3}
                placeholder="Share your thoughts about the service..."
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                className="app-textarea"
                style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid rgba(0,0,0,0.12)', fontFamily: 'Plus Jakarta Sans', fontSize: '16px', boxSizing: 'border-box' }}
              />
            </div>

            <div style={{ display: 'flex', gap: '0.65rem' }}>
              <button
                type="button"
                onClick={() => { markPrompted(reviewModalBooking._id); setReviewModalBooking(null); }}
                style={{
                  flex: 1,
                  background: 'transparent',
                  border: '1px solid rgba(0,0,0,0.12)',
                  color: '#9ca3af',
                  borderRadius: '14px',
                  minHeight: '48px',
                  fontFamily: 'Plus Jakarta Sans',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  touchAction: 'manipulation',
                }}
              >
                Skip
              </button>
              <button
                type="submit"
                disabled={submittingReview}
                className="app-btn app-btn-accent"
                style={{ flex: 2, minHeight: '48px', borderRadius: '14px', fontSize: '0.9rem', fontWeight: 800, touchAction: 'manipulation' }}
              >
                {submittingReview ? 'Submitting...' : `Submit ${reviewRating}★ Review`}
              </button>
            </div>
          </form>
        )}
      </BottomSheet>

      {/* ── Booking Chat Sheet (Customer <-> Specialist, paid bookings only) ── */}
      <BookingChatSheet
        booking={chatBooking}
        currentUserEmail={user?.email}
        viewerRole="customer"
        isOpen={!!chatBooking}
        onClose={() => setChatBooking(null)}
      />

      {/* ── Luxury Appointment Pass & Calendar Integration Modal ── */}
      <AppointmentPassModal
        booking={passBooking}
        isOpen={!!passBooking}
        onClose={() => setPassBooking(null)}
        onCheckInSuccess={(bkgId) => {
          setBookings((prev) =>
            prev.map((b) => (b._id === bkgId ? { ...b, checkInStatus: 'checked_in' } : b))
          );
          showToast('Arrival verified! Enjoy your session.', 'success');
        }}
      />
      <StyleCornerLoadingOverlay
        visible={navigatingToExpert || navigatingToVendors || navLoader.visible}
        label="StyleCorner"
        sublabel={
          navigatingToVendors
            ? 'Loading Restaurants & Vendors...'
            : navigatingToExpert
              ? 'Preparing Expert Assessment...'
              : navLoader.sublabel || 'Please wait...'
        }
        durationMs={1400}
      />
    </PageContainer>
  );
};
