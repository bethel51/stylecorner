import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  ShoppingBag,
  Sparkles,
  User,
  LogOut,
  Edit,
  Clock,
  ChevronRight,
  Plus,
  RefreshCw,
  Award,
  ShieldCheck,
  Star,
  CheckCircle,
  Phone,
  ArrowRight,
  Download,
  Truck,
  Trash2,
  AlertTriangle,
  Eye,
  MessageSquare,
  History,
  Activity,
  Wallet,
  ArrowUpRight,
  Scissors,
  Sun,
  Moon,
  MapPin,
  QrCode,
  Gift,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api } from '../services/api';
import { uploadToCloudinary } from '../services/cloudinary';
import { PageContainer } from '../components/common/PageContainer';
import { StatusBadge } from '../components/common/StatusBadge';
import { StyleCornerLoader } from '../components/common/StyleCornerLoader';
import { FacultyGreetingCard } from '../components/common/FacultyGreetingCard';
import { FACULTIES } from '../utils/faculties';
import { BottomSheet } from '../components/common/BottomSheet';
import { PopupModal } from '../components/common/PopupModal';
import { WithdrawFundsModal } from '../components/common/WithdrawFundsModal';
import { ImagePreviewModal } from '../components/common/ImagePreviewModal';
import { Avatar } from '../components/common/Avatar';
import { LocationSelector } from '../components/store/LocationSelector';
import { downloadBookingHistoryCSV, printBookingHistoryReport } from '../utils/bookingHistoryExport';
import { OptimizedImage } from '../components/common/OptimizedImage';
import { BookingChatSheet } from '../components/booking/BookingChatSheet';
import { AppointmentPassModal } from '../components/booking/AppointmentPassModal';

export const CustomerDashboard = () => {
  const navigate = useNavigate();
  const { user, logout, updateProfile, deleteAccount, showToast } = useAuth();
  const { theme, toggleTheme, isDark } = useTheme();

  const [bookings, setBookings] = useState([]);
  const [orders, setOrders] = useState([]);
  const [localExperts, setLocalExperts] = useState([]);
  const [loadingExperts, setLoadingExperts] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('bookings'); // 'bookings' | 'orders'
  const [chatBooking, setChatBooking] = useState(null); // booking opened in chat sheet
  const [passBooking, setPassBooking] = useState(null); // booking opened in pass & calendar modal

  // Dedicated Sheet/Page Navigation States
  const [showHistorySheet, setShowHistorySheet] = useState(false);
  const [showActivitySheet, setShowActivitySheet] = useState(false);

  const [showProfileSheet, setShowProfileSheet] = useState(false);
  const [showCampusSheet, setShowCampusSheet] = useState(false);
  const [campusForm, setCampusForm] = useState({
    faculty: user?.faculty || '',
    department: user?.department || '',
  });
  const [savingCampus, setSavingCampus] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showEnlargedAvatar, setShowEnlargedAvatar] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [walletBalance, setWalletBalance] = useState(user?.walletBalance ?? 0);

  const [profileForm, setProfileForm] = useState({
    firstname: user?.firstname || '',
    lastname: user?.lastname || '',
    phone: user?.phone || '',
    avatarUrl: user?.avatarUrl || '',
    faculty: user?.faculty || '',
    department: user?.department || '',
  });

  const [location, setLocation] = useState({
    state: user?.state || 'Lagos',
    lga: user?.lga || 'Ikeja',
    street: user?.street || '',
    houseNumber: user?.houseNumber || '',
  });

  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const handlePhotoChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file (PNG, JPG, WEBP).', 'error');
      return;
    }
    const previewUrl = URL.createObjectURL(file);
    setProfileForm((prev) => ({ ...prev, avatarUrl: previewUrl }));
    setUploadingPhoto(true);
    try {
      const url = await uploadToCloudinary(file);
      setProfileForm((prev) => ({ ...prev, avatarUrl: url }));
      await updateProfile({ avatarUrl: url });
      showToast('Profile photo updated & saved!', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to upload photo. Please try again.', 'error');
      setProfileForm((prev) => ({ ...prev, avatarUrl: user?.avatarUrl || '' }));
    } finally {
      setUploadingPhoto(false);
    }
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

  const handleDownloadHistory = () => {
    if (bookings.length === 0) {
      showToast('No booking history available to download.', 'error');
      return;
    }
    const success = downloadBookingHistoryCSV(bookings, `Customer_Booking_History_${user?.firstname || 'VIP'}.csv`);
    printBookingHistoryReport(bookings, `${user?.firstname || 'Customer'}'s Booking History Statement`);
    if (success) showToast('Booking history downloaded & printable statement opened!', 'success');
  };

  const handleClearHistory = async () => {
    if (bookings.length === 0) {
      showToast('No booking history to clear.', 'accent');
      return;
    }
    if (!window.confirm('Are you sure you want to clear and delete all your booking history?')) return;
    try {
      setLoading(true);
      await api.clearBookingHistory();
      setBookings([]);
      showToast('All booking history cleared successfully.', 'success');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteOrder = async (orderId, trackingStatus) => {
    const shipped = ['shipped', 'out for delivery', 'delivered'].includes(
      (trackingStatus || '').toLowerCase()
    );
    if (shipped) {
      showToast('This order has already shipped and cannot be deleted.', 'error');
      return;
    }
    if (!window.confirm('Delete this order? This cannot be undone.')) return;
    try {
      await api.deleteOrder(orderId);
      setOrders((prev) => prev.filter((o) => o._id !== orderId));
      showToast('Order deleted successfully.', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to delete order.', 'error');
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
    setLoading(true);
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
    } finally {
      setLoading(false);
    }
  };

  // Fetch activated & verified experts for the customer's location
  const fetchLocalExperts = async () => {
    setLoadingExperts(true);
    try {
      const data = await api.getSpecialists();
      if (Array.isArray(data) && data.length > 0) {
        const userState = (user?.state || '').toLowerCase();
        const userLga = (user?.lga || '').toLowerCase();
        const nearby = data
          .filter(s => {
            if (!userState) return true;
            const sState = (s.state || '').toLowerCase();
            const sLga = (s.lga || '').toLowerCase();
            const sLoc = (s.location || '').toLowerCase();
            return sState === userState || sLga === userLga ||
              sLoc.includes(userState) || sLoc.includes(userLga);
          })
          .slice(0, 8)
          .map(s => ({
            id: s._id,
            name: `${s.firstname || ''} ${s.lastname || ''}`.trim() || 'Verified Specialist',
            title: s.title || (s.services?.[0]?.name) || (s.specialties?.[0]) || 'Specialist',
            avatar: s.avatarUrl || '',
            location: s.lga ? `${s.lga}, ${s.state}` : (s.location || s.state || 'Lagos'),
            rating: s.rating || 5.0,
          }));
        setLocalExperts(nearby.length > 0 ? nearby : data.slice(0, 6).map(s => ({
          id: s._id,
          name: `${s.firstname || ''} ${s.lastname || ''}`.trim() || 'Verified Specialist',
          title: s.title || (s.services?.[0]?.name) || 'Specialist',
          avatar: s.avatarUrl || '',
          location: s.lga ? `${s.lga}, ${s.state}` : (s.location || 'Lagos'),
          rating: s.rating || 5.0,
        })));
      }
    } catch (err) {
      console.warn('Local experts fetch notice:', err.message);
    } finally {
      setLoadingExperts(false);
    }
  };

  useEffect(() => { fetchData(); fetchLocalExperts(); }, []);

  useEffect(() => {
    if (user) {
      setProfileForm({
        firstname: user.firstname || '',
        lastname: user.lastname || '',
        phone: user.phone || '',
        avatarUrl: user.avatarUrl || '',
        faculty: user.faculty || '',
        department: user.department || '',
      });
      setLocation({
        state: user.state || 'Lagos',
        lga: user.lga || 'Ikeja',
        street: user.street || '',
        houseNumber: user.houseNumber || '',
      });
    }
  }, [user]);

  const openCampusSheet = () => {
    setCampusForm({
      faculty: user?.faculty || '',
      department: user?.department || '',
    });
    setShowCampusSheet(true);
  };

  const handleCampusSave = async (e) => {
    e.preventDefault();
    if (!campusForm.faculty.trim()) {
      showToast('Please choose your faculty first.', 'error');
      return;
    }
    setSavingCampus(true);
    try {
      await updateProfile({
        faculty: campusForm.faculty.trim(),
        department: (campusForm.department || '').trim(),
      });
      setShowCampusSheet(false);
    } catch (err) {
      showToast(err.message || 'Failed to save faculty & department', 'error');
    } finally {
      setSavingCampus(false);
    }
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    if (!profileForm.firstname.trim()) {
      showToast('First name is required.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      await updateProfile({
        ...profileForm,
        firstname: profileForm.firstname.trim(),
        lastname: (profileForm.lastname || '').trim(),
        phone: (profileForm.phone || '').trim(),
        faculty: (profileForm.faculty || '').trim(),
        department: (profileForm.department || '').trim(),
        state: location.state,
        lga: location.lga,
        street: (location.street || '').trim(),
        houseNumber: (location.houseNumber || '').trim(),
        location: [location.lga, location.state].filter(Boolean).join(', '),
      });
      setShowProfileSheet(false);
    } catch (err) {
      showToast(err.message || 'Failed to update profile', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  // Stats
  const completedCount = bookings.filter((b) => b.status === 'completed').length;
  // Only DELIVERED orders earn points — placing an order alone doesn't count
  const deliveredOrdersCount = orders.filter(
    (o) => o.trackingStatus === 'delivered' || o.status === 'delivered'
  ).length;
  // Harder tier: 100pts/completed booking, 45pts/delivered order, 150pt welcome bonus
  // First voucher requires ~25 completed bookings or a mix of ~28+ total actions
  const LOYALTY_TIER_SIZE = 3000;
  const rewardPoints = (completedCount * 100) + (deliveredOrdersCount * 45);
  const pointsToNextReward = LOYALTY_TIER_SIZE - (rewardPoints % LOYALTY_TIER_SIZE);
  const tiersEarned = Math.floor(rewardPoints / LOYALTY_TIER_SIZE);

  // Nearest upcoming appointment for prominent countdown display
  const upcomingBooking = bookings
    .filter(b => ['confirmed', 'accepted', 'pending'].includes((b.status || '').toLowerCase()))
    .sort((a, b) => new Date(a.date || a.createdAt) - new Date(b.date || b.createdAt))[0];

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
    <PageContainer title="Style Corner" onOpenAiMatcher={() => navigate('/ai-matcher')}>
      <div className="customer-dashboard-container">

        {/* ── Top Utility Bar (Profile & Theme Switcher controlling site-wide Light/Dark mode) ── */}
        <div style={{ marginBottom: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
          <span
            style={{
              fontFamily: 'var(--font-heading)',
              fontSize: '0.74rem',
              fontWeight: 800,
              color: 'var(--color-text-secondary)',
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
            }}
          >
            Dashboard
          </span>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => {
                if (user) {
                  setProfileForm({
                    firstname: user.firstname || '',
                    lastname: user.lastname || '',
                    phone: user.phone || '',
                    avatarUrl: user.avatarUrl || '',
                    faculty: user.faculty || '',
                    department: user.department || '',
                  });
                  setLocation({
                    state: user.state || 'Lagos',
                    lga: user.lga || 'Ikeja',
                    street: user.street || '',
                    houseNumber: user.houseNumber || '',
                  });
                }
                setShowProfileSheet(true);
              }}
              style={{
                background: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
                borderRadius: '20px',
                padding: '0.4rem 0.75rem',
                minHeight: '38px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                color: 'var(--color-text-primary)',
                fontSize: '0.74rem',
                fontFamily: 'var(--font-heading)',
                fontWeight: 700,
                cursor: 'pointer',
                flexShrink: 0,
                boxShadow: 'var(--shadow-sm)',
                touchAction: 'manipulation',
                WebkitTapHighlightColor: 'transparent',
              }}
              title="Edit Profile"
            >
              <Edit size={13} color="var(--color-accent)" />
              <span>Profile</span>
            </button>

            <button
              onClick={toggleTheme}
              style={{
                background: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
                borderRadius: '20px',
                padding: '0.4rem 0.85rem',
                minHeight: '38px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                color: 'var(--color-text-secondary)',
                fontSize: '0.74rem',
                fontFamily: 'var(--font-heading)',
                fontWeight: 600,
                cursor: 'pointer',
                flexShrink: 0,
                boxShadow: 'var(--shadow-sm)',
                touchAction: 'manipulation',
                WebkitTapHighlightColor: 'transparent',
              }}
            >
              {isDark ? <Sun size={14} color="var(--color-accent)" /> : <Moon size={14} color="var(--color-accent)" />}
              <span>{isDark ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </div>

        {/* ── Blue Faculty Hero Greeting Card ── */}
        <FacultyGreetingCard
          firstname={user?.firstname}
          email={user?.email}
          faculty={user?.faculty}
          department={user?.department}
          isDark={isDark}
          onPrimaryAction={() => navigate('/booking')}
          onEditFaculty={openCampusSheet}
          primaryLabel="Book a Service"
        />

        {/* Quick 1-Tap Setup Prompt for Already-Registered Accounts without a Faculty yet */}
        {!user?.faculty && (
          <div
            onClick={openCampusSheet}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openCampusSheet();
              }
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              padding: '0.85rem 1rem',
              borderRadius: '16px',
              marginTop: '-0.65rem',
              marginBottom: '1.15rem',
              cursor: 'pointer',
              background: isDark
                ? 'linear-gradient(135deg, rgba(37, 99, 235, 0.14), rgba(59, 130, 246, 0.06))'
                : 'linear-gradient(135deg, #eff6ff, #f8fbff)',
              border: isDark
                ? '1px dashed rgba(96, 165, 250, 0.45)'
                : '1px dashed rgba(37, 99, 235, 0.35)',
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div style={{ fontFamily: 'var(--font-heading)', fontSize: '0.82rem', fontWeight: 800, color: isDark ? '#93c5fd' : '#1d4ed8', marginBottom: '0.12rem' }}>
                Add Your Faculty &amp; Department
              </div>
              <div style={{ fontFamily: 'var(--font-body)', fontSize: '0.73rem', color: 'var(--color-text-secondary)' }}>
                Already registered? Tap here to display your faculty building on your card above.
              </div>
            </div>
            <span
              style={{
                flexShrink: 0,
                padding: '0.42rem 0.8rem',
                borderRadius: '50px',
                background: '#2563eb',
                color: '#ffffff',
                fontSize: '0.73rem',
                fontWeight: 800,
                fontFamily: 'Plus Jakarta Sans',
              }}
            >
              Set Now
            </span>
          </div>
        )}


        {/* ── Upcoming Appointment Card (Real Data & Live Status Sync) ── */}
        {(() => {
          const upcoming = bookings.find((b) => b.status === 'pending' || b.status === 'accepted' || b.status === 'confirmed');
          if (upcoming) {
            const isPending = upcoming.status === 'pending';
            const isAccepted = upcoming.status === 'accepted' || upcoming.status === 'confirmed';

            return (
              <div
                style={{
                  background: isPending
                    ? 'linear-gradient(135deg, rgba(245, 185, 66, 0.08) 0%, var(--color-surface) 100%)'
                    : 'linear-gradient(135deg, rgba(16, 185, 129, 0.08) 0%, var(--color-surface) 100%)',
                  borderRadius: '22px',
                  padding: '1.25rem',
                  border: `1.5px solid ${isPending ? 'rgba(245, 185, 66, 0.35)' : 'rgba(16, 185, 129, 0.4)'}`,
                  marginBottom: '1.25rem',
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
                        localExperts.find(
                          (e) =>
                            (upcoming.stylistId && String(e.id) === String(upcoming.stylistId)) ||
                            (upcoming.stylist && e.name.toLowerCase() === upcoming.stylist.toLowerCase())
                        )?.avatar ||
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
          }
          return (
            <div
              style={{
                background: 'var(--color-surface)',
                borderRadius: '20px',
                padding: '1.15rem',
                border: '1px solid var(--color-border)',
                marginBottom: '1.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '1rem',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: 'var(--color-text-secondary)', fontFamily: 'var(--font-heading)', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.25rem' }}>
                  <Calendar size={15} color="var(--color-accent)" />
                  <span>Appointments</span>
                </div>
                <h4 style={{ fontFamily: 'var(--font-heading)', fontSize: '0.94rem', fontWeight: 700, color: 'var(--color-text-primary)', margin: '0 0 0.35rem' }}>
                  No upcoming appointments
                </h4>
                <button
                  onClick={() => navigate('/booking')}
                  style={{
                    background: 'var(--color-accent)',
                    color: '#0c0e14',
                    border: 'none',
                    borderRadius: '50px',
                    padding: '0.5rem 1.15rem',
                    minHeight: '44px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: 'var(--font-heading)',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    touchAction: 'manipulation',
                    WebkitTapHighlightColor: 'transparent',
                  }}
                >
                  Book a Service
                </button>
              </div>
              <div
                style={{
                  width: '50px',
                  height: '50px',
                  borderRadius: '16px',
                  backgroundColor: 'var(--color-accent-soft)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--color-accent)',
                  flexShrink: 0,
                }}
              >
                <Scissors size={22} />
              </div>
            </div>
          );
        })()}



        {/* ── Beauty Store Promo Banner ── */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => navigate('/store')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              navigate('/store');
            }
          }}
          style={{
            background: 'var(--color-surface)',
            borderRadius: '20px',
            padding: '1.15rem 1.25rem',
            border: '1px solid var(--color-border)',
            marginBottom: '1rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
            position: 'relative',
            overflow: 'hidden',
            boxShadow: 'var(--shadow-sm)',
            touchAction: 'manipulation',
            WebkitTapHighlightColor: 'transparent',
          }}
        >
          <div style={{ position: 'absolute', top: '-20px', right: '-20px', width: '100px', height: '100px', borderRadius: '50%', background: 'var(--color-accent-soft)', pointerEvents: 'none' }} />
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.3rem' }}>
              <ShoppingBag size={14} color="var(--color-accent)" />
              <span style={{ fontFamily: 'var(--font-heading)', fontSize: '0.72rem', fontWeight: 700, color: 'var(--color-accent)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Beauty Store</span>
            </div>
            <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '0.98rem', fontWeight: 700, color: 'var(--color-text-primary)', margin: '0 0 0.2rem' }}>Hair, Nails & Grooming</h3>
            <p style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', margin: 0 }}>Shop premium beauty products &rarr;</p>
          </div>
          <div style={{
            width: '46px', height: '46px', borderRadius: '14px',
            background: 'var(--color-accent-soft)', border: '1px solid var(--color-border-accent)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
          }}>
            <Sparkles size={20} color="var(--color-accent)" />
          </div>
        </div>

        {/* ══════════════════════════════════════════════
            SECTION 2 — STATS TILES
        ══════════════════════════════════════════════ */}
        <div style={{ marginBottom: '1rem' }}>
          <div style={sectionLabel}>
            <div style={sectionIcon('var(--color-accent-soft)', 'var(--color-accent)')}><Star size={13} /></div>
            <span style={sectionTitle}>Overview</span>
          </div>
          <div className="dashboard-stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '0.65rem' }}>
            {[
              { label: 'Bookings', value: bookings.length, color: 'var(--color-accent)', icon: Calendar, action: () => navigate('/my-bookings') },
              {
                label: 'Orders',
                value: orders.length,
                color: '#38bdf8',
                icon: ShoppingBag,
                action: () => {
                  if (orders.length > 0) {
                    const firstId = orders[0]._id || orders[0].id || '';
                    navigate(firstId ? `/order-tracking/${firstId}` : '/order-tracking');
                  } else {
                    showToast('No active orders. Visit the store first.', 'accent');
                    navigate('/store');
                  }
                },
              },
              { label: 'Completed', value: completedCount, color: '#10b981', icon: CheckCircle, action: () => navigate('/my-bookings?tab=history') },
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
                    background: 'var(--color-surface)',
                    border: '1px solid var(--color-border)',
                    borderRadius: '18px',
                    padding: '0.9rem 0.5rem',
                    textAlign: 'center',
                    cursor: 'pointer',
                    minHeight: '88px',
                    boxShadow: 'var(--shadow-sm)',
                    transition: 'transform 0.15s ease',
                    touchAction: 'manipulation',
                    WebkitTapHighlightColor: 'transparent',
                  }}
                >
                  <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '26px', height: '26px', borderRadius: '50%', background: 'var(--color-card-surface)', color: stat.color, marginBottom: '0.35rem' }}>
                    <Icon size={13} />
                  </div>
                  <div style={{
                    fontFamily: 'var(--font-mono, var(--font-heading))', fontSize: '1.65rem', fontWeight: 800, color: stat.color, lineHeight: 1, letterSpacing: '-0.025em',
                  }}>
                    {stat.value}
                  </div>
                  <div style={{ fontSize: '0.68rem', fontFamily: 'var(--font-heading)', fontWeight: 700, color: 'var(--color-text-secondary)', marginTop: '0.35rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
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
        <div style={{
          background: 'var(--color-surface)',
          borderRadius: '22px',
          padding: '1.1rem 1rem',
          marginBottom: '1rem',
          border: '1px solid var(--color-border)',
          boxShadow: 'var(--shadow-sm)',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
            <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '1rem', fontWeight: 700, color: 'var(--color-text-primary)', margin: 0 }}>
              Categories
            </h3>
            <button
              onClick={() => navigate('/services')}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--color-accent)',
                fontFamily: 'var(--font-heading)',
                fontWeight: 700,
                fontSize: '0.84rem',
                cursor: 'pointer',
                minHeight: '44px',
                padding: '0.4rem 0.6rem',
                display: 'inline-flex',
                alignItems: 'center',
                touchAction: 'manipulation',
                WebkitTapHighlightColor: 'transparent',
              }}
            >
              View all &gt;
            </button>
          </div>

          <div
            className="filter-pills-scroll"
            style={{
              display: 'flex',
              gap: '1rem',
              overflowX: 'auto',
              paddingBottom: '0.5rem',
              scrollbarWidth: 'none',
              WebkitOverflowScrolling: 'touch',
            }}
          >
            {[
              {
                label: 'Barber',
                service: 'Barber',
                image: '/images/categories/barber.jpg',
              },
              {
                label: 'Hair',
                service: 'Hair Stylist (Braider)',
                image: '/images/categories/hair.jpg',
              },
              {
                label: 'Nails',
                service: 'Nail Tech',
                image: '/images/categories/nails.jpg',
              },
              {
                label: 'Lashes',
                service: 'Lash Tech',
                image: '/images/categories/lashes.jpg',
              },
              {
                label: 'Makeup',
                service: 'Makeup Artist',
                image: '/images/categories/makeup.jpg',
              },
              {
                label: 'Wigs',
                service: 'Wig Installer',
                image: '/images/categories/wigs.jpg',
              },
            ].map((cat) => (
              <div
                key={cat.label}
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/booking?service=${encodeURIComponent(cat.service)}`)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(`/booking?service=${encodeURIComponent(cat.service)}`);
                  }
                }}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.5rem',
                  cursor: 'pointer',
                  flexShrink: 0,
                  touchAction: 'manipulation',
                  WebkitTapHighlightColor: 'transparent',
                }}
              >
                <div
                  style={{
                    width: '74px',
                    height: '74px',
                    borderRadius: '22px',
                    overflow: 'hidden',
                    background: '#FAF6EF',
                    border: '1.5px solid rgba(245, 185, 66, 0.28)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all 0.18s cubic-bezier(0.16, 1, 0.3, 1)',
                    boxShadow: '0 4px 14px rgba(0, 0, 0, 0.06)',
                  }}
                  onMouseEnter={e => {
                    e.currentTarget.style.transform = 'translateY(-3px)';
                    e.currentTarget.style.borderColor = 'var(--color-accent, #F5B942)';
                    e.currentTarget.style.boxShadow = '0 8px 22px rgba(245, 185, 66, 0.25)';
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.transform = '';
                    e.currentTarget.style.borderColor = 'rgba(245, 185, 66, 0.28)';
                    e.currentTarget.style.boxShadow = '0 4px 14px rgba(0, 0, 0, 0.06)';
                  }}
                >
                  <img
                    src={cat.image}
                    alt={cat.label}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      display: 'block',
                    }}
                  />
                </div>
                <span style={{ fontFamily: 'Outfit, var(--font-heading)', fontSize: '0.84rem', fontWeight: 700, color: 'var(--color-text-primary)', letterSpacing: '-0.01em' }}>
                  {cat.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* ══════════════════════════════════════════════
            SECTION 4 — QUICK ACTION SHORTCUTS
        ══════════════════════════════════════════════ */}
        <div style={{
          background: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
          borderRadius: '22px',
          padding: '1.1rem',
          marginBottom: '1rem',
          boxShadow: 'var(--shadow-sm)',
        }}>
          <div style={sectionLabel}>
            <div style={sectionIcon('var(--color-accent-soft)', 'var(--color-accent)')}><Sparkles size={13} /></div>
            <span style={sectionTitle}>Quick Shortcuts</span>
          </div>

          <div className="dashboard-quick-actions" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
            {[
              {
                icon: <History size={20} />, label: 'My Bookings',
                sub: `${bookings.length} visits & orders`,
                iconColor: 'var(--color-accent)', action: () => navigate('/my-bookings'),
              },
              {
                icon: <Activity size={20} />, label: 'Recent Activity',
                sub: 'Live activity timeline',
                iconColor: '#10b981', action: () => setShowActivitySheet(true),
              },
              {
                icon: <Calendar size={20} />, label: 'Book a Visit',
                sub: 'Hair, Nails, Braids',
                iconColor: 'var(--color-accent)', action: () => navigate('/booking'),
              },
              {
                icon: <Sparkles size={20} />, label: 'AI Matcher',
                sub: 'Find matched artist',
                iconColor: 'var(--color-accent)', action: () => navigate('/ai-matcher'),
              },
              {
                icon: <Truck size={20} />, label: 'Track Delivery',
                sub: 'Order status & items',
                iconColor: '#38bdf8',
                action: () => {
                  if (orders.length > 0) navigate(`/order-tracking/${orders[0]._id}`);
                  else { showToast('No active orders. Visit the store first.', 'accent'); navigate('/store'); }
                },
              },
              {
                icon: <ShoppingBag size={20} />, label: 'Visit Store',
                sub: 'Beauty & hair care',
                iconColor: '#ec4899', action: () => navigate('/store'),
              },
            ].map((item) => (
              <button
                key={item.label}
                onClick={item.action}
                style={{
                  background: 'var(--color-card-surface)',
                  border: '1px solid var(--color-border)',
                  borderRadius: '16px',
                  padding: '0.95rem 0.85rem',
                  cursor: 'pointer',
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.45rem',
                  transition: 'transform 0.15s ease, box-shadow 0.15s ease',
                  minHeight: '94px',
                  touchAction: 'manipulation',
                  WebkitTapHighlightColor: 'transparent',
                }}
                onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = 'var(--shadow-sm)'; }}
                onMouseLeave={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}
              >
                <div style={{
                  width: '36px', height: '36px', borderRadius: '10px',
                  background: 'var(--color-surface)',
                  color: item.iconColor,
                  border: '1px solid var(--color-border)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  {item.icon}
                </div>
                <div>
                  <h4 style={{ fontFamily: 'var(--font-heading)', fontSize: '0.86rem', fontWeight: 700, color: 'var(--color-text-primary)', margin: 0 }}>
                    {item.label}
                  </h4>
                  <p style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)', margin: '0.15rem 0 0' }}>
                    {item.sub}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* ── REFERRAL & REWARDS PROMO BANNER ── */}
        <div
          style={{
            background: 'linear-gradient(135deg, rgba(245, 185, 66, 0.12) 0%, rgba(13, 15, 22, 0.6) 100%)',
            border: '1.5px solid rgba(245, 185, 66, 0.35)',
            borderRadius: '20px',
            padding: '1.15rem',
            marginBottom: '1.5rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.85rem',
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.15)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '12px',
                background: 'rgba(245, 185, 66, 0.2)',
                color: '#F5B942',
                border: '1px solid rgba(245, 185, 66, 0.4)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Gift size={22} />
            </div>
            <div>
              <h4 style={{ fontFamily: 'var(--font-heading)', fontSize: '0.94rem', fontWeight: 800, color: 'var(--color-text-primary)', margin: 0 }}>
                Invite Friends, Earn ₦100 Each
              </h4>
              <p style={{ fontSize: '0.76rem', color: 'var(--color-text-secondary)', margin: '0.15rem 0 0' }}>
                Your code: <strong style={{ color: '#F5B942', fontFamily: 'Space Grotesk, monospace' }}>{user?.referralCode || 'SC-STYLE-VIP'}</strong> · ₦100 credited to your wallet
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/wallet')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.45rem 0.95rem',
              borderRadius: '50px',
              background: 'linear-gradient(135deg, #F5B942 0%, #E8912D 100%)',
              color: '#08090C',
              border: 'none',
              fontFamily: 'var(--font-heading)',
              fontSize: '0.8rem',
              fontWeight: 800,
              cursor: 'pointer',
              boxShadow: '0 4px 14px rgba(245, 185, 66, 0.3)',
            }}
          >
            <span>View Rewards Hub</span>
            <ArrowRight size={14} strokeWidth={2.6} />
          </button>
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
                  {user?.lga ? `${user.lga}, ${user.state}` : user?.state || 'Your Area'}
                </span>
              </div>
            </div>
            <button
              onClick={() => navigate('/experts')}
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
                  onClick={() => navigate(`/expert-profile?id=${encodeURIComponent(expert.id)}&name=${encodeURIComponent(expert.name)}`)}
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
                    {expert.name.split(' ')[0]}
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
            SECTION 6 — ACCOUNT SETTINGS
        ══════════════════════════════════════════════ */}

        <div style={{
          background: '#151822', border: '1px solid rgba(239,68,68,0.2)',
          borderRadius: '22px', padding: '1.1rem',
        }}>
          <div style={sectionLabel}>
            <div style={sectionIcon('rgba(239,68,68,0.15)', '#ef4444')}><AlertTriangle size={13} /></div>
            <span style={{ ...sectionTitle, color: '#94a3b8' }}>Account Settings</span>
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

      {/* ═══ DEDICATED FULL-PAGE BOTTOM SHEETS FOR MY HISTORY & RECENT ACTIVITY ═══ */}

      {/* ── 1. DEDICATED MY HISTORY & BOOKINGS PAGE SHEET ── */}
      <BottomSheet
        isOpen={showHistorySheet}
        onClose={() => setShowHistorySheet(false)}
        title="My History & Bookings"
      >
        <div style={{ paddingBottom: '1rem', maxWidth: '100%', overflow: 'hidden' }}>

          {/* Export & Clear Actions Toolbar */}
          <div className="history-toolbar" style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
            <button
              onClick={handleDownloadHistory}
              style={{
                flex: '1 1 auto', minWidth: '120px', background: 'rgba(212,175,55,0.12)', border: '1px solid rgba(212,175,55,0.35)',
                color: '#b5952f', padding: '0.6rem 0.5rem', borderRadius: '12px',
                fontFamily: 'Plus Jakarta Sans', fontWeight: 800, fontSize: '0.78rem',
                cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem',
                minHeight: '44px',
                touchAction: 'manipulation',
                WebkitTapHighlightColor: 'transparent',
              }}
            >
              <Download size={14} /> Export CSV
            </button>
            <button
              onClick={handleClearHistory}
              style={{
                flex: '1 1 auto', minWidth: '120px', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)',
                color: '#ef4444', padding: '0.6rem 0.5rem', borderRadius: '12px',
                fontFamily: 'Plus Jakarta Sans', fontWeight: 800, fontSize: '0.78rem',
                cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem',
                minHeight: '44px',
                touchAction: 'manipulation',
                WebkitTapHighlightColor: 'transparent',
              }}
            >
              <Trash2 size={14} /> Clear History
            </button>
          </div>

          {/* Tab Switcher */}
          <div style={{
            display: 'flex', background: '#1c202d',
            borderRadius: '14px', padding: '4px', gap: '4px', marginBottom: '1.1rem',
            border: '1px solid rgba(255,255,255,0.06)',
          }}>
            {[
              { id: 'bookings', label: 'Appointments', icon: <Calendar size={14} />, count: bookings.length },
              { id: 'orders', label: 'Orders', icon: <ShoppingBag size={14} />, count: orders.length },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                style={{
                  flex: 1, padding: '0.6rem', borderRadius: '11px', border: 'none',
                  fontFamily: 'Plus Jakarta Sans', fontWeight: 800, fontSize: '0.84rem',
                  cursor: 'pointer', transition: 'all 0.2s ease',
                  background: activeTab === tab.id ? '#151822' : 'transparent',
                  color: activeTab === tab.id ? '#ffffff' : '#64748b',
                  boxShadow: activeTab === tab.id ? '0 2px 10px rgba(0,0,0,0.3)' : 'none',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem',
                  minHeight: '44px',
                  touchAction: 'manipulation',
                  WebkitTapHighlightColor: 'transparent',
                }}
              >
                {tab.icon}
                {tab.label}
                <span style={{
                  background: activeTab === tab.id ? 'rgba(245,185,66,0.2)' : 'rgba(255,255,255,0.08)',
                  color: activeTab === tab.id ? '#f5b942' : '#64748b',
                  borderRadius: '50px', padding: '0 0.4rem', fontSize: '0.7rem', fontWeight: 900,
                }}>
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          {/* ── APPOINTMENTS TAB ── */}
          {activeTab === 'bookings' && (
            <div>
              {loading ? (
                <StyleCornerLoader
                  size="sm"
                  label="StyleCorner"
                  sublabel="Loading bookings"
                  showBar={true}
                  minHeight="28vh"
                />
              ) : bookings.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '2.5rem 1rem' }}>
                  <Calendar size={40} color="#e5e7eb" style={{ marginBottom: '0.75rem' }} />
                  <h4 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1rem', fontWeight: 800, color: 'var(--color-text-primary, #ffffff)', marginBottom: '0.4rem' }}>
                    No Bookings Yet
                  </h4>
                  <p style={{ color: '#9ca3af', fontSize: '0.82rem', marginBottom: '1.25rem' }}>
                    Book your first visit — hair cuts, braids, or nails.
                  </p>
                  <button onClick={() => { setShowHistorySheet(false); navigate('/booking'); }} className="app-btn app-btn-primary"
                    style={{ maxWidth: '160px', margin: '0 auto', minHeight: '44px', fontSize: '0.84rem', touchAction: 'manipulation' }}>
                    Book Now
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {bookings.map((b) => (
                    <div key={b._id} style={{
                      border: '1px solid var(--color-border, rgba(255,255,255,0.08))', borderRadius: '16px',
                      padding: '0.9rem', background: 'var(--color-card-surface, #151822)', overflow: 'hidden',
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.55rem', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <div style={{ flex: '1 1 0%', minWidth: 0 }}>
                          <h4 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.92rem', fontWeight: 800, color: 'var(--color-text-primary, #ffffff)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {b.service}
                          </h4>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginTop: '0.25rem', fontSize: '0.74rem', color: '#64748b' }}>
                            <Avatar
                              src={
                                b.stylistAvatar ||
                                b.stylistId?.avatarUrl ||
                                localExperts.find(
                                  (e) =>
                                    (b.stylistId && String(e.id) === String(b.stylistId)) ||
                                    (b.stylist && e.name.toLowerCase() === b.stylist.toLowerCase())
                                )?.avatar ||
                                ''
                              }
                              name={b.stylist || 'Specialist'}
                              size={20}
                              borderRadius="50%"
                            />
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              Specialist: <strong style={{ color: 'var(--color-text-primary, #ffffff)' }}>{b.stylist}</strong>
                            </span>
                          </div>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.25rem', flexShrink: 0 }}>
                          <StatusBadge status={b.status} />
                          {/* Payment status pill */}
                          {b.status === 'completed' ? (
                            <span style={{
                              display: 'inline-flex', alignItems: 'center', gap: '0.25rem',
                              background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.3)',
                              color: '#10b981', borderRadius: '6px', padding: '0.12rem 0.45rem',
                              fontSize: '0.64rem', fontFamily: 'Plus Jakarta Sans', fontWeight: 800,
                            }}>
                              🛡️ ESCROW RELEASED
                            </span>
                          ) : b.status === 'cancelled' || b.status === 'rejected' ? (
                            <span style={{
                              display: 'inline-flex', alignItems: 'center', gap: '0.25rem',
                              background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)',
                              color: '#f87171', borderRadius: '6px', padding: '0.12rem 0.45rem',
                              fontSize: '0.64rem', fontFamily: 'Plus Jakarta Sans', fontWeight: 800,
                            }}>
                              ↩️ ESCROW REFUNDED
                            </span>
                          ) : b.paymentStatus && b.paymentStatus !== 'unpaid' && b.paymentStatus !== 'pending_payment' ? (
                            <span style={{
                              display: 'inline-flex', alignItems: 'center', gap: '0.25rem',
                              background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.3)',
                              color: '#10b981', borderRadius: '6px', padding: '0.12rem 0.45rem',
                              fontSize: '0.64rem', fontFamily: 'Plus Jakarta Sans', fontWeight: 800,
                            }}>
                              🛡️ ESCROW HELD
                            </span>
                          ) : b.paymentStatus === 'pending_payment' || (!b.paymentStatus && b.status !== 'rejected' && b.status !== 'cancelled') ? (
                            <span style={{
                              display: 'inline-flex', alignItems: 'center', gap: '0.25rem',
                              background: 'rgba(245,185,66,0.1)', border: '1px solid rgba(245,185,66,0.25)',
                              color: '#f5b942', borderRadius: '6px', padding: '0.12rem 0.45rem',
                              fontSize: '0.64rem', fontFamily: 'Plus Jakarta Sans', fontWeight: 800,
                            }}>
                              ⏳ AWAITING PAY
                            </span>
                          ) : null}
                          <span style={{ fontFamily: 'Plus Jakarta Sans', fontWeight: 900, fontSize: '0.92rem', color: '#b5952f', whiteSpace: 'nowrap' }}>
                            ₦{Number(b.price).toLocaleString()}
                          </span>
                        </div>
                      </div>

                      <div style={{
                        display: 'flex', alignItems: 'center', gap: '0.35rem',
                        background: 'rgba(245,185,66,0.08)', border: '1px solid rgba(245,185,66,0.18)',
                        borderRadius: '10px', padding: '0.45rem 0.65rem', marginBottom: '0.55rem',
                        fontSize: '0.75rem', color: 'var(--color-text-primary, #ffffff)', fontWeight: 700, overflow: 'hidden',
                      }}>
                        <Clock size={12} color="#d4af37" style={{ flexShrink: 0 }} />
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.date} at {b.time}</span>
                      </div>

                      {b.status === 'accepted' && (
                        <div style={{ padding: '0.4rem 0.65rem', background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.25)', borderRadius: '10px', fontSize: '0.72rem', color: '#10b981', fontWeight: 700, marginBottom: '0.45rem' }}>
                          ✓ Accepted by {b.stylist}
                        </div>
                      )}
                      {b.status === 'completed' && (
                        <div style={{ padding: '0.4rem 0.65rem', background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.25)', borderRadius: '10px', fontSize: '0.72rem', color: '#10b981', fontWeight: 700, marginBottom: '0.45rem' }}>
                          ✓ Service rendered successfully
                        </div>
                      )}

                      {b.status !== 'rejected' && (
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', flexWrap: 'wrap' }}>
                          {b.status === 'completed' && (
                            <button
                              onClick={() => {
                                setReviewModalBooking(b);
                                setReviewRating(5);
                                setReviewComment('');
                              }}
                              style={{
                                background: 'rgba(212,175,55,0.15)',
                                border: '1px solid rgba(212,175,55,0.4)',
                                color: '#b5952f',
                                minHeight: '44px', width: 'auto', fontSize: '0.78rem', padding: '0.45rem 0.95rem', borderRadius: '12px',
                                fontFamily: 'Plus Jakarta Sans', fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.35rem',
                                touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent',
                              }}
                            >
                              <Star size={13} fill="#b5952f" /> Rate Specialist
                            </button>
                          )}
                          {(b.status === 'accepted' || b.status === 'completed') && String(b.paymentStatus || '').startsWith('paid') && (
                            <button
                              onClick={() => { setShowHistorySheet(false); setChatBooking(b); }}
                              style={{
                                background: 'linear-gradient(135deg, rgba(167,139,250,0.15), rgba(124,58,237,0.15))',
                                border: '1px solid rgba(167,139,250,0.35)',
                                color: '#c4b5fd',
                                minHeight: '44px', width: 'auto', fontSize: '0.78rem', padding: '0.45rem 0.95rem', borderRadius: '12px',
                                fontFamily: 'Plus Jakarta Sans', fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.35rem',
                                touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent',
                              }}
                            >
                              <MessageSquare size={13} /> Chat Expert
                            </button>
                          )}
                          <button
                            onClick={() => { setShowHistorySheet(false); setPassBooking(b); }}
                            style={{
                              background: 'rgba(245,185,66,0.12)',
                              border: '1px solid rgba(245,185,66,0.35)',
                              color: '#f5b942',
                              minHeight: '44px', width: 'auto', fontSize: '0.78rem', padding: '0.45rem 0.95rem', borderRadius: '12px',
                              fontFamily: 'Plus Jakarta Sans', fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.35rem',
                              touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent',
                            }}
                          >
                            <QrCode size={13} /> Pass & Calendar
                          </button>
                          {/* Complete Payment — shown for unpaid bookings */}
                          {(b.paymentStatus === 'pending_payment' || !b.paymentStatus) && b.status !== 'cancelled' && b.status !== 'rejected' && (
                            <button
                              onClick={() => {
                                setShowHistorySheet(false);
                                navigate('/payment', {
                                  state: {
                                    bookingId: b._id,
                                    title: `Booking: ${b.service || 'Atelier Service'}`,
                                    description: `With ${b.stylist || 'Specialist'} on ${b.date}`,
                                    amount: Number(b.price || 0),
                                  }
                                });
                              }}
                              style={{
                                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                                border: 'none',
                                color: '#fff',
                                minHeight: '44px', width: 'auto', fontSize: '0.78rem', padding: '0.45rem 0.95rem', borderRadius: '12px',
                                fontFamily: 'Plus Jakarta Sans', fontWeight: 800, cursor: 'pointer',
                                display: 'inline-flex', alignItems: 'center', gap: '0.35rem',
                                touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent',
                              }}
                            >
                              💳 Complete Payment
                            </button>
                          )}
                          <button
                            onClick={() => { setShowHistorySheet(false); navigate(`/booking?stylist=${encodeURIComponent(b.stylist)}&service=${encodeURIComponent(b.service)}`); }}
                            className="app-btn app-btn-outline"
                            style={{ minHeight: '44px', width: 'auto', fontSize: '0.78rem', padding: '0.45rem 0.95rem', borderRadius: '12px', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent' }}
                          >
                            <RefreshCw size={13} /> Rebook
                          </button>
                        </div>
                      )}

                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── ORDERS TAB ── */}
          {activeTab === 'orders' && (
            <div>
              {loading ? (
                <StyleCornerLoader
                  size="sm"
                  label="StyleCorner"
                  sublabel="Loading orders"
                  showBar={true}
                  minHeight="28vh"
                />
              ) : orders.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '2.5rem 1rem' }}>
                  <ShoppingBag size={40} color="#e5e7eb" style={{ marginBottom: '0.75rem' }} />
                  <h4 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1rem', fontWeight: 800, color: 'var(--color-text-primary, #ffffff)', marginBottom: '0.4rem' }}>
                    No Orders Yet
                  </h4>
                  <p style={{ color: '#9ca3af', fontSize: '0.82rem', marginBottom: '1.25rem' }}>
                    Shop hair products, beard kits, and more.
                  </p>
                  <button onClick={() => { setShowHistorySheet(false); navigate('/store'); }} className="app-btn app-btn-accent"
                    style={{ maxWidth: '160px', margin: '0 auto', minHeight: '44px', fontSize: '0.84rem', touchAction: 'manipulation' }}>
                    Browse Store
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {orders.map((o) => (
                    <div key={o._id} style={{
                      border: '1px solid var(--color-border, rgba(255,255,255,0.08))', borderRadius: '16px',
                      padding: '0.9rem', background: 'var(--color-card-surface, #151822)', overflow: 'hidden',
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.55rem', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <div style={{ flex: '1 1 0%', minWidth: 0 }}>
                          <h4 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.92rem', fontWeight: 800, color: 'var(--color-text-primary, #ffffff)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {o.item || 'Grooming Product'}
                          </h4>
                          <p style={{ color: '#64748b', fontSize: '0.7rem', margin: '0.15rem 0 0' }}>
                            Order #{String(o._id).slice(-6).toUpperCase()}
                          </p>
                          {o.address && (
                            <p style={{ color: '#6b7280', fontSize: '0.7rem', marginTop: '0.15rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              📍 {o.address}
                            </p>
                          )}
                        </div>
                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <StatusBadge status={o.trackingStatus || o.status || 'processing'} />
                          <div style={{ fontFamily: 'Plus Jakarta Sans', fontWeight: 900, fontSize: '0.95rem', color: '#f5b942', marginTop: '0.25rem', whiteSpace: 'nowrap' }}>
                            ₦{Number(o.totalPrice || o.price || 0).toLocaleString()}
                          </div>
                        </div>
                      </div>
                      <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '0.55rem', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                        <button
                          onClick={() => { setShowHistorySheet(false); navigate(`/order-tracking/${o._id || o.id}`); }}
                          className="app-btn app-btn-accent"
                          style={{ flex: 1, minHeight: '44px', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent' }}
                        >
                          <Truck size={14} /> Track Delivery
                        </button>
                        <button
                          onClick={() => handleDeleteOrder(o._id, o.trackingStatus || o.status)}
                          style={{
                            background: 'rgba(239,68,68,0.08)',
                            border: '1px solid rgba(239,68,68,0.25)',
                            color: '#ef4444',
                            borderRadius: '10px',
                            minHeight: '44px',
                            minWidth: '44px',
                            padding: '0 0.75rem',
                            cursor: 'pointer',
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                            transition: 'all 0.2s ease',
                            touchAction: 'manipulation',
                            WebkitTapHighlightColor: 'transparent',
                          }}
                          title="Delete order"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>
      </BottomSheet>

      {/* ── 2. DEDICATED RECENT ACTIVITY STREAM PAGE SHEET ── */}
      <BottomSheet
        isOpen={showActivitySheet}
        onClose={() => setShowActivitySheet(false)}
        title="Recent Activity Stream"
      >
        <div style={{ paddingBottom: '1.5rem' }}>
          <p style={{ fontSize: '0.82rem', color: '#6b7280', marginBottom: '1rem' }}>
            Live stream timeline of all your recent visits, appointments, and store orders.
          </p>

          {bookings.length === 0 && orders.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: '#9ca3af', fontSize: '0.85rem' }}>
              No recent activity found. Book a visit or order products to build your stream!
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {[
                ...bookings.map(b => ({
                  type: 'booking', icon: <Calendar size={16} />,
                  title: b.service || 'Grooming Service',
                  sub: `${b.date || ''} @ ${b.time || ''} · Specialist: ${b.stylist || 'VIP Expert'}`,
                  status: b.status, date: b.createdAt || new Date().toISOString(),
                  iconBg: 'rgba(212,175,55,0.15)', iconColor: '#d4af37',
                })),
                ...orders.map(o => ({
                  type: 'order', icon: <ShoppingBag size={16} />,
                  title: o.item || `Store Order #${String(o._id).slice(-6).toUpperCase()}`,
                  sub: `Total: ₦${Number(o.totalPrice || o.price || 0).toLocaleString()} · Tracking: ${o.trackingStatus || o.status || 'Processing'}`,
                  status: o.status || 'processing', date: o.createdAt || new Date().toISOString(),
                  iconBg: 'rgba(16,185,129,0.12)', iconColor: '#10b981',
                })),
              ]
                .sort((a, b) => new Date(b.date) - new Date(a.date))
                .map((item, idx) => (
                  <div key={idx} style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '0.7rem 0.75rem', borderRadius: '14px',
                    background: 'var(--color-card-surface, #151822)', border: '1px solid var(--color-border, rgba(255,255,255,0.08))',
                    gap: '0.5rem', overflow: 'hidden',
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flex: '1 1 0%', minWidth: 0, overflow: 'hidden' }}>
                      <div style={{
                        width: '36px', height: '36px', minWidth: '36px', borderRadius: '10px',
                        background: item.iconBg, color: item.iconColor, flexShrink: 0,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}>
                        {item.icon}
                      </div>
                      <div style={{ minWidth: 0, overflow: 'hidden' }}>
                        <div style={{
                          fontFamily: 'Plus Jakarta Sans', fontSize: '0.82rem', fontWeight: 800, color: 'var(--color-text-primary, #ffffff)',
                          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                        }}>{item.title}</div>
                        <div style={{ fontSize: '0.68rem', color: '#64748b', marginTop: '0.1rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.sub}</div>
                      </div>
                    </div>
                    <div style={{ flexShrink: 0 }}>
                      <StatusBadge status={item.status} />
                    </div>
                  </div>
                ))
              }
            </div>
          )}
        </div>
      </BottomSheet>

      {/* Profile Edit Sheet */}
      <BottomSheet isOpen={showProfileSheet} onClose={() => setShowProfileSheet(false)} title="Edit Profile">
        <form onSubmit={handleProfileSubmit} noValidate>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '1.25rem', gap: '0.75rem' }}>
            <label htmlFor="customer-avatar-upload" style={{ cursor: uploadingPhoto ? 'wait' : 'pointer', position: 'relative', display: 'inline-block' }}>
              <div style={{
                width: '94px', height: '94px', borderRadius: '50%',
                background: profileForm.avatarUrl ? `url(${profileForm.avatarUrl}) center/cover no-repeat` : 'linear-gradient(135deg, #d4af37, #b5952f)',
                border: '3px solid #d4af37', display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '2.2rem', fontFamily: 'Plus Jakarta Sans', fontWeight: 900, color: '#fff',
                boxShadow: '0 6px 20px rgba(212,175,55,0.3)', position: 'relative', overflow: 'hidden',
              }}>
                {!profileForm.avatarUrl && (profileForm.firstname?.[0]?.toUpperCase() || 'C')}
                {uploadingPhoto ? (
                  <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(2px)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.2rem' }}>
                    <RefreshCw size={18} color="#d4af37" style={{ animation: 'spin 1s linear infinite' }} />
                    <span style={{ color: '#d4af37', fontSize: '0.65rem', fontFamily: 'Plus Jakarta Sans', fontWeight: 800 }}>Saving...</span>
                  </div>
                ) : (
                  <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: 'rgba(0,0,0,0.45)', padding: '2px 0', display: 'flex', justifyContent: 'center' }}>
                    <Edit size={12} color="#fff" />
                  </div>
                )}
              </div>
            </label>
            <label htmlFor="customer-avatar-upload" style={{
              cursor: uploadingPhoto ? 'not-allowed' : 'pointer',
              background: uploadingPhoto ? 'rgba(212,175,55,0.3)' : 'rgba(212,175,55,0.15)',
              border: '1px solid rgba(212,175,55,0.4)', color: '#d4af37',
              padding: '0.45rem 1.1rem', borderRadius: '50px',
              fontSize: '0.8rem', fontFamily: 'Plus Jakarta Sans', fontWeight: 800,
              display: 'inline-flex', alignItems: 'center', gap: '0.4rem',
            }}>
              <Edit size={13} />
              {uploadingPhoto ? 'Uploading...' : profileForm.avatarUrl ? 'Change Photo' : 'Upload Photo'}
            </label>
            <input id="customer-avatar-upload" type="file" accept="image/*" style={{ display: 'none' }} disabled={uploadingPhoto} onChange={handlePhotoChange} />
          </div>

          <div className="app-input-group">
            <label className="app-label">First Name *</label>
            <input type="text" value={profileForm.firstname} onChange={(e) => setProfileForm({ ...profileForm, firstname: e.target.value })} className="app-input" style={{ fontSize: '16px' }} required />
          </div>
          <div className="app-input-group">
            <label className="app-label">Last Name</label>
            <input type="text" value={profileForm.lastname} onChange={(e) => setProfileForm({ ...profileForm, lastname: e.target.value })} className="app-input" style={{ fontSize: '16px' }} />
          </div>
          <div className="app-input-group">
            <label className="app-label">Phone Number</label>
            <input type="tel" value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} className="app-input" style={{ fontSize: '16px' }} />
          </div>

          <div className="app-input-group">
            <label className="app-label">Faculty</label>
            <select
              value={profileForm.faculty || ''}
              onChange={(e) => setProfileForm({ ...profileForm, faculty: e.target.value })}
              className="app-input"
              style={{ fontSize: '15px' }}
            >
              <option value="">-- Select your Faculty --</option>
              {FACULTIES.map((fac) => (
                <option key={fac.id} value={fac.name}>{fac.name}</option>
              ))}
            </select>
          </div>

          <div className="app-input-group">
            <label className="app-label">Department (Type Manually)</label>
            <input
              type="text"
              value={profileForm.department || ''}
              onChange={(e) => setProfileForm({ ...profileForm, department: e.target.value })}
              placeholder="e.g. Computer Science, Nursing, Law"
              className="app-input"
              style={{ fontSize: '16px' }}
            />
          </div>

          {/* Delivery Location Section */}
          <div style={{ background: isDark ? 'rgba(245, 185, 66, 0.06)' : '#faf9f5', borderRadius: '16px', padding: '0.85rem', border: '1px solid rgba(212,175,55,0.3)', marginBottom: '1rem' }}>
            <label className="app-label" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: isDark ? '#ffffff' : '#171717', fontWeight: 800, marginBottom: '0.65rem' }}>
              Default Delivery Location
            </label>
            <LocationSelector location={location} onChange={setLocation} requireStreet={false} />
          </div>

          <button type="submit" disabled={savingProfile} className="app-btn app-btn-primary" style={{ marginTop: '0.5rem', minHeight: '48px', touchAction: 'manipulation' }}>
            {savingProfile ? 'Saving Profile & Location...' : 'Save Profile & Location'}
          </button>
        </form>
      </BottomSheet>

      {/* Dedicated Fast Faculty & Department Sheet (ideal for existing student accounts) */}
      <BottomSheet isOpen={showCampusSheet} onClose={() => setShowCampusSheet(false)} title="Campus Faculty & Department">
        <form onSubmit={handleCampusSave} noValidate>
          <p style={{ fontSize: '0.78rem', color: 'var(--color-text-secondary)', margin: '0 0 0.9rem', lineHeight: 1.45 }}>
            Select your faculty and manually type your department to update your dashboard hero card.
          </p>

          <div className="app-input-group">
            <label className="app-label">Select Faculty *</label>
            <select
              value={campusForm.faculty}
              onChange={(e) => setCampusForm({ ...campusForm, faculty: e.target.value })}
              className="app-input"
              style={{ fontSize: '15px' }}
              required
            >
              <option value="">-- Choose your Faculty --</option>
              {FACULTIES.map((fac) => (
                <option key={fac.id} value={fac.name}>{fac.name}</option>
              ))}
            </select>
          </div>

          <div className="app-input-group">
            <label className="app-label">Department (Type Manually)</label>
            <input
              type="text"
              value={campusForm.department}
              onChange={(e) => setCampusForm({ ...campusForm, department: e.target.value })}
              placeholder="e.g. Computer Science, Nursing, Law"
              className="app-input"
              style={{ fontSize: '16px' }}
            />
          </div>

          {campusForm.faculty && (
            <div style={{ marginBottom: '1rem' }}>
              <div style={{ fontSize: '0.68rem', fontWeight: 800, color: isDark ? '#93c5fd' : '#1d4ed8', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.4rem' }}>
                Card Preview
              </div>
              <FacultyGreetingCard
                firstname={user?.firstname}
                email={user?.email}
                faculty={campusForm.faculty}
                department={campusForm.department}
                isDark={isDark}
                primaryLabel="Book a Service"
                previewMode
              />
            </div>
          )}

          <button
            type="submit"
            disabled={savingCampus}
            style={{
              width: '100%',
              minHeight: '48px',
              borderRadius: '14px',
              border: 'none',
              background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
              color: '#ffffff',
              fontFamily: 'Plus Jakarta Sans',
              fontSize: '0.92rem',
              fontWeight: 800,
              cursor: savingCampus ? 'wait' : 'pointer',
              boxShadow: '0 8px 20px rgba(37, 99, 235, 0.3)',
            }}
          >
            {savingCampus ? 'Saving Campus Card...' : 'Save Faculty & Department'}
          </button>
        </form>
      </BottomSheet>

      {/* Delete Confirmation Modal */}
      <PopupModal isOpen={showDeleteModal} onClose={() => setShowDeleteModal(false)} title="Delete Account?">
        <div style={{ textAlign: 'center', padding: '0.5rem 0' }}>
          <div style={{ width: '54px', height: '54px', borderRadius: '50%', background: 'rgba(239,68,68,0.12)', color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem' }}>
            <AlertTriangle size={28} />
          </div>
          <h4 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.1rem', fontWeight: 800, color: '#171717', marginBottom: '0.5rem' }}>
            Permanent Account Deletion
          </h4>
          <p style={{ color: '#6b7280', fontSize: '0.85rem', lineHeight: 1.5, marginBottom: '1.5rem' }}>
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


      {/* Avatar Full Size */}
      <ImagePreviewModal isOpen={showEnlargedAvatar} onClose={() => setShowEnlargedAvatar(false)} imageUrl={user?.avatarUrl} title={`${user?.firstname || 'User'}'s Profile Picture`} />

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
              <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.15rem', fontWeight: 900, color: '#171717', margin: '0.2rem 0' }}>
                How was your session with {reviewModalBooking.stylist}?
              </h3>
              <p style={{ color: '#6b7280', fontSize: '0.8rem', margin: 0 }}>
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
      <WithdrawFundsModal
        isOpen={showWithdrawModal}
        onClose={() => setShowWithdrawModal(false)}
        walletBalance={walletBalance}
        onSuccess={(newBal) => {
          if (updateProfile) updateProfile({ walletBalance: newBal });
        }}
      />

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
    </PageContainer>
  );
};
