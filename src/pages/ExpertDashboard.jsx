import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Scissors,
  CheckCircle,
  Clock,
  Calendar,
  LogOut,
  RefreshCw,
  Sparkles,
  TrendingUp,
  Star,
  Check,
  Edit,
  MapPin,
  Trash2,
  History,
  Activity,
  MessageSquare,
  Wallet,
  ArrowUpRight,
  ShieldCheck,
  Building2,
  ChevronRight,
  Camera,
  X,
  Plus,
  BookOpen,
  Eye,
  FileText,
  QrCode,
  AlertCircle,
  ArrowRight,
  Phone,
  Share2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { uploadToCloudinary } from '../services/cloudinary';
import { Avatar } from '../components/common/Avatar';
import { PageContainer } from '../components/common/PageContainer';
import { StyleCornerLoader, StyleCornerLoadingOverlay } from '../components/common/StyleCornerLoader';
import { preloadRoute } from '../App';
import { StatusBadge } from '../components/common/StatusBadge';
import { PopupModal } from '../components/common/PopupModal';
import { BottomSheet } from '../components/common/BottomSheet';
import { BookingChatSheet } from '../components/booking/BookingChatSheet';
import { DashboardAssistantCard } from '../components/common/DashboardAssistantCard';
import { useTheme } from '../context/ThemeContext';
import { parsePriceNumber } from '../utils/serviceCategories';

// ─── Main Expert Dashboard Component ─────────────────────────────────────────
export const ExpertDashboard = () => {
  const navigate = useNavigate();
  const routeLocation = useLocation();
  const { theme, isDark } = useTheme();
  const { user, logout, updateProfile, updateUser, deleteAccount, showToast } = useAuth();

  const [bookings, setBookings] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [showReviewsSheet, setShowReviewsSheet] = useState(false);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [isAvailable, setIsAvailable] = useState(true);
  const [filterTab, setFilterTab] = useState('all'); // 'all' | 'pending' | 'accepted' | 'completed' | 'today'
  const [workspaceTab, setWorkspaceTab] = useState('appointments'); // 'appointments' | 'pricing' | 'lookbook'
  const [chatBooking, setChatBooking] = useState(null); // booking opened in chat sheet

  // Wallet & Payout States
  const [navLoading, setNavLoading] = useState({ visible: false, sublabel: '' });
  const [walletBalance, setWalletBalance] = useState(0);

  const navigateWithLoader = async (path, sublabel, duration = 1400) => {
    if (navLoading.visible) return;
    preloadRoute(path.split('?')[0]);
    setNavLoading({ visible: true, sublabel });
    await new Promise((r) => setTimeout(r, duration));
    setNavLoading({ visible: false, sublabel: '' });
    navigate(path);
  };
  const [transactions, setTransactions] = useState([]);
  const [showTopupModal, setShowTopupModal] = useState(false);
  const [topupAmount, setTopupAmount] = useState('');
  const [topupSubmitting, setTopupSubmitting] = useState(false);
  const [showWalletHistorySheet, setShowWalletHistorySheet] = useState(false);

  // Account Activation States
  const [activating, setActivating] = useState(false);
  const [localActivated, setLocalActivated] = useState(false);
  const [activationRefInput, setActivationRefInput] = useState('');
  const [showManualRefInput, setShowManualRefInput] = useState(false);
  const isActivated = (user?.isActivated === true) || localActivated;

  // Profile Photos & Modals
  const [showAvatarSheet, setShowAvatarSheet] = useState(false);
  const [showProfileEditSheet, setShowProfileEditSheet] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  // Specialist Offered Services & Custom Pricing State
  const [serviceMenu, setServiceMenu] = useState(() => {
    const raw = Array.isArray(user?.services) && user.services.length > 0
      ? user.services
      : (Array.isArray(user?.specialties) ? user.specialties.map((s) => ({ name: s, price: '' })) : []);
    return raw.map((item) => {
      if (typeof item === 'string') return { name: item, price: '' };
      const num = parsePriceNumber(item?.price);
      return { name: item?.name || '', price: num > 0 ? String(num) : '' };
    });
  });
  const [savingServicesMenu, setSavingServicesMenu] = useState(false);
  const servicesHydratedRef = useRef(null);

  useEffect(() => {
    if (!user?._id || servicesHydratedRef.current === user._id) return;
    servicesHydratedRef.current = user._id;
    const raw = Array.isArray(user.services) && user.services.length > 0
      ? user.services
      : (Array.isArray(user.specialties) ? user.specialties.map((s) => ({ name: s, price: '' })) : []);
    setServiceMenu(
      raw.map((item) => {
        if (typeof item === 'string') return { name: item, price: '' };
        const num = parsePriceNumber(item?.price);
        return { name: item?.name || '', price: num > 0 ? String(num) : '' };
      })
    );
  }, [user]);

  useEffect(() => {
    if (routeLocation.hash) {
      const targetId = routeLocation.hash.replace('#', '');
      setTimeout(() => {
        const el = document.getElementById(targetId);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
    }
  }, [routeLocation.hash]);

  const handleServiceRowChange = (index, field, value) => {
    setServiceMenu((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    );
  };

  const handleAddServiceRow = () => {
    setServiceMenu((prev) => [...prev, { name: '', price: '' }]);
  };

  const handleRemoveServiceRow = (index) => {
    setServiceMenu((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSaveServicesMenu = async (e) => {
    if (e) e.preventDefault();
    const cleaned = serviceMenu
      .map((item) => ({
        name: (item.name || '').trim(),
        price: parsePriceNumber(item.price) > 0 ? String(parsePriceNumber(item.price)) : '',
      }))
      .filter((item) => item.name.length > 0);

    if (cleaned.length === 0) {
      showToast('Please add at least one service before saving.', 'error');
      return;
    }

    const missingPrice = cleaned.some((item) => !item.price);
    if (missingPrice) {
      showToast('Please enter your desired price (₦) for each service.', 'error');
      return;
    }

    setSavingServicesMenu(true);
    try {
      const updated = await updateProfile({ services: cleaned });
      if (user?._id) {
        localStorage.removeItem(`expert_profile_custom_${user._id}`);
      }
      setServiceMenu(
        (updated?.services || cleaned).map((s) => ({
          name: s.name || '',
          price: parsePriceNumber(s.price) > 0 ? String(parsePriceNumber(s.price)) : '',
        }))
      );
      showToast('Your service prices are now live across your profile and booking pages!', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to save service prices', 'error');
    } finally {
      setSavingServicesMenu(false);
    }
  };

  // Expert profile edit form state
  const [expertProfileForm, setExpertProfileForm] = useState({
    firstname: user?.firstname || '',
    lastname: user?.lastname || '',
    phone: user?.phone || '',
    title: user?.title || '',
    businessAddress: user?.businessAddress || '',
  });
  const [expertLocation, setExpertLocation] = useState({
    address: user?.businessAddress || user?.address || user?.location || '',
    houseNumber: user?.houseNumber || '',
    state: '',
    lga: '',
  });

  const handleOpenProfileEdit = () => {
    setExpertProfileForm({
      firstname: user?.firstname || '',
      lastname: user?.lastname || '',
      phone: user?.phone || '',
      title: user?.title || '',
      businessAddress: user?.businessAddress || user?.address || '',
    });
    setExpertLocation({
      address: user?.businessAddress || user?.address || user?.location || '',
      houseNumber: user?.houseNumber || '',
      state: '',
      lga: '',
    });
    setShowProfileEditSheet(true);
  };

  const handleExpertProfileSave = async (e) => {
    e.preventDefault();
    if (!expertProfileForm.firstname.trim()) {
      showToast('First name is required.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      const cleanAddress = (expertProfileForm.businessAddress || expertLocation.address || '').trim();
      await updateProfile({
        ...expertProfileForm,
        firstname: expertProfileForm.firstname.trim(),
        lastname: (expertProfileForm.lastname || '').trim(),
        state: '',
        lga: '',
        address: cleanAddress,
        street: cleanAddress,
        houseNumber: (expertLocation.houseNumber || '').trim(),
        businessAddress: cleanAddress,
        location: cleanAddress,
      });
      showToast('Profile & location updated!', 'success');
      setShowProfileEditSheet(false);
    } catch (err) {
      showToast(err.message || 'Failed to update profile', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  // Portfolio / Lookbook & Work Logbook State
  const [portfolio, setPortfolio] = useState([]);
  const [portfolioServices, setPortfolioServices] = useState(['All']);
  const [activePortfolioService, setActivePortfolioService] = useState('All');
  const [portfolioView, setPortfolioView] = useState('lookbook'); // 'lookbook' | 'logbook'
  const [showAddWorkModal, setShowAddWorkModal] = useState(false);
  const [selectedLogDetail, setSelectedLogDetail] = useState(null);
  const [uploadingPortfolio, setUploadingPortfolio] = useState(false);
  const [deletingPortfolioId, setDeletingPortfolioId] = useState(null);
  const [workForm, setWorkForm] = useState({
    title: '',
    service: '',
    duration: '',
    price: '',
    clientNote: '',
    imageFile: null,
    imagePreview: '',
  });
  const portfolioUploadRef = useRef(null);

  const fetchWalletData = async () => {
    try {
      const [balRes, txRes] = await Promise.allSettled([
        api.getWalletBalance(),
        api.getWalletTransactions(),
      ]);
      if (balRes.status === 'fulfilled') {
        setWalletBalance(balRes.value?.walletBalance ?? 0);
      }
      if (txRes.status === 'fulfilled') {
        setTransactions(Array.isArray(txRes.value) ? txRes.value : []);
      }
    } catch (e) {
      console.warn('Wallet fetch notice:', e);
    }
  };

  const fetchPortfolio = useCallback(async () => {
    const OFFICIAL_SERVICES = [
      'Lash Tech',
      'Nail Tech',
      'Hair Braider & Stylist',
      'Barber',
      'Makeup Artist',
      'Wig Installer & Revamper',
      'Tailor',
    ];
    try {
      const data = await api.getPortfolio();
      const loadedPortfolio = data.portfolio || [];
      setPortfolio(loadedPortfolio);
      const svcList = (data.services || []).map(s => s.name || s).filter(Boolean);
      const fallback = data.specialties || [];
      const userList = [...svcList, ...fallback];
      const merged = Array.from(new Set([...OFFICIAL_SERVICES, ...userList]));
      setPortfolioServices(['All', ...merged]);
    } catch (err) {
      console.warn('Portfolio fetch notice:', err.message);
      if (user?.portfolio) {
        setPortfolio(user.portfolio);
      }
      const userServices = (user?.services || []).map(s => s.name || s).filter(Boolean);
      const merged = Array.from(new Set([...OFFICIAL_SERVICES, ...userServices]));
      setPortfolioServices(['All', ...merged]);
    }
  }, [user]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const fullName = `${user?.firstname || ''} ${user?.lastname || ''}`.trim() || user?.firstname || '';
      const [bookingsData, reviewsData] = await Promise.all([
        api.getBookings().catch(() => []),
        fullName ? api.getSpecialistReviews(fullName).catch(() => []) : Promise.resolve([]),
        fetchWalletData(),
      ]);
      setBookings(Array.isArray(bookingsData) ? bookingsData : []);
      setReviews(Array.isArray(reviewsData) ? reviewsData : []);
    } catch (err) {
      showToast(err.message || 'Failed to load dashboard data', 'error');
    } finally {
      setLoading(false);
    }
  };


  useEffect(() => {
    fetchDashboardData();
    fetchPortfolio();
  }, []);

  // Photo uploads via Cloudinary
  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file.', 'error');
      return;
    }
    setUploadingPhoto(true);
    try {
      const url = await uploadToCloudinary(file);
      await updateProfile({ avatarUrl: url });
      showToast('Profile photo updated successfully!', 'success');
      setShowAvatarSheet(false);
    } catch (err) {
      showToast(err.message || 'Failed to upload photo.', 'error');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleCoverUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file.', 'error');
      return;
    }
    setUploadingCover(true);
    try {
      const url = await uploadToCloudinary(file);
      await updateProfile({ coverImage: url });
      showToast('Cover banner updated successfully!', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to upload cover.', 'error');
    } finally {
      setUploadingCover(false);
    }
  };

  // Portfolio & Work Logbook Handlers
  const handleOpenAddWorkModal = (preselectedService = null) => {
    const defaultSvc = preselectedService && preselectedService !== 'All'
      ? preselectedService
      : (portfolioServices.find(s => s !== 'All') || 'General');
    setWorkForm({
      title: '',
      service: defaultSvc,
      duration: '',
      price: '',
      clientNote: '',
      imageFile: null,
      imagePreview: '',
    });
    setShowAddWorkModal(true);
  };

  const handleWorkImageSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file.', 'error');
      return;
    }
    const preview = URL.createObjectURL(file);
    setWorkForm(prev => ({ ...prev, imageFile: file, imagePreview: preview }));
  };

  const handleSaveWorkLog = async (e) => {
    if (e) e.preventDefault();
    if (!workForm.imageFile && !workForm.imagePreview) {
      showToast('Please select a photo for this work entry.', 'error');
      return;
    }
    if (!workForm.title.trim()) {
      showToast('Please enter a title / style name for this work.', 'error');
      return;
    }

    setUploadingPortfolio(true);
    try {
      let imageUrl = workForm.imagePreview;
      if (workForm.imageFile) {
        imageUrl = await uploadToCloudinary(workForm.imageFile);
      }

      const updatedUser = await api.addPortfolioSample({
        imageUrl,
        service: workForm.service || 'General',
        title: workForm.title.trim(),
        description: workForm.clientNote.trim(),
        duration: workForm.duration.trim(),
        price: workForm.price.trim(),
        clientNote: workForm.clientNote.trim()
      });

      setPortfolio(updatedUser.portfolio || []);
      if (updateUser) updateUser(updatedUser);
      setShowAddWorkModal(false);
      showToast('Work entry successfully logged to lookbook & portfolio!', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to save work log.', 'error');
    } finally {
      setUploadingPortfolio(false);
    }
  };

  const handlePortfolioDelete = async (sampleId) => {
    setDeletingPortfolioId(sampleId);
    try {
      const updatedUser = await api.deletePortfolioSample(sampleId);
      setPortfolio(updatedUser.portfolio || []);
      if (updateUser) updateUser(updatedUser);
      if (selectedLogDetail?._id === sampleId) {
        setSelectedLogDetail(null);
      }
      showToast('Portfolio entry removed.', 'accent');
    } catch (err) {
      showToast(err.message || 'Failed to delete sample.', 'error');
    } finally {
      setDeletingPortfolioId(null);
    }
  };

  // Status Transitions
  const handleUpdateStatus = async (id, newStatus) => {
    if (newStatus === 'accepted' && !isActivated) {
      showToast('Please complete your ₦3,000 specialist account activation before accepting bookings.', 'error');
      return;
    }
    setUpdatingId(id);
    try {
      await api.updateBookingStatus(id, { status: newStatus });
      setBookings((prev) =>
        prev.map((item) => (item._id === id ? { ...item, status: newStatus } : item))
      );
      if (newStatus === 'accepted') {
        showToast('Appointment request accepted!', 'success');
      } else if (newStatus === 'rejected') {
        showToast('Appointment request declined.', 'accent');
      } else if (newStatus === 'completed') {
        showToast('Service marked as completed! Earnings credited to wallet.', 'success');
        fetchWalletData();
      }
    } catch (err) {
      showToast(err.message || 'Failed to update booking status', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  // Top Up Submission (Paystack)
  const handleTopupSubmit = async (e) => {
    if (e) e.preventDefault();
    const amt = Number(topupAmount);
    if (!amt || amt <= 0) {
      showToast('Please enter a valid amount.', 'error');
      return;
    }
    setTopupSubmitting(true);
    try {
      const config = await api.getPaystackConfig();
      const pKey = config.publicKey;
      if (!window.PaystackPop || !pKey) {
        showToast('Payment gateway temporarily unavailable.', 'error');
        setTopupSubmitting(false);
        return;
      }
      const handler = window.PaystackPop.setup({
        key: pKey,
        email: user?.email || 'expert@stylecorner.com',
        amount: Math.round(amt * 100),
        currency: 'NGN',
        ref: 'TOPUP-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
        callback: function (response) {
          (async () => {
            try {
              const res = await api.verifyPaystackPayment({
                reference: response.reference,
                isTopup: true,
                amount: amt,
              });
              setWalletBalance(res.walletBalance);
              showToast(`Wallet credited with ₦${amt.toLocaleString()}!`, 'success');
              setShowTopupModal(false);
              setTopupAmount('');
              fetchWalletData();
            } catch (err) {
              showToast(err.message || 'Payment verification failed', 'error');
            } finally {
              setTopupSubmitting(false);
            }
          })();
        },
        onClose: function () {
          showToast('Transaction cancelled', 'accent');
          setTopupSubmitting(false);
        },
      });
      handler.openIframe();
    } catch (err) {
      showToast(err.message || 'Top-up failed', 'error');
      setTopupSubmitting(false);
    }
  };

  const isToday = (dateVal) => {
    if (!dateVal) return false;
    const d = new Date(dateVal);
    return !isNaN(d.getTime()) && d.toDateString() === new Date().toDateString();
  };

  // Metrics (100% Real Values)
  const pendingBookings = useMemo(() => bookings.filter((b) => b.status === 'pending'), [bookings]);
  const acceptedBookings = useMemo(() => bookings.filter((b) => b.status === 'accepted'), [bookings]);
  const completedBookings = useMemo(() => bookings.filter((b) => b.status === 'completed'), [bookings]);
  const totalRevenue = useMemo(
    () => completedBookings.reduce((sum, b) => sum + (Number(b.price) || 0), 0),
    [completedBookings]
  );
  const averageRating = useMemo(() => {
    if (!reviews || reviews.length === 0) return user?.rating ? Number(user.rating).toFixed(1) : null;
    const sum = reviews.reduce((acc, r) => acc + (Number(r.rating) || 5), 0);
    return (sum / reviews.length).toFixed(1);
  }, [reviews, user]);


  const filteredBookings = useMemo(() => {
    if (filterTab === 'today') return bookings.filter((b) => isToday(b.date || b.createdAt));
    if (filterTab === 'pending') return pendingBookings;
    if (filterTab === 'accepted') return acceptedBookings;
    if (filterTab === 'completed') return completedBookings;
    return bookings;
  }, [bookings, filterTab, pendingBookings, acceptedBookings, completedBookings]);

  const openClientWhatsApp = (phone, name = 'Client') => {
    const clean = (phone || '').replace(/[^0-9+]/g, '');
    if (!clean) {
      showToast('No phone number registered for WhatsApp', 'error');
      return;
    }
    const intl = clean.startsWith('+') ? clean.slice(1) : clean.startsWith('0') ? '234' + clean.slice(1) : clean;
    const msg = encodeURIComponent(`Hello ${name}, this is ${user?.firstname || 'your Stylist'} from Style Corner regarding your booking.`);
    window.open(`https://wa.me/${intl}?text=${msg}`, '_blank');
  };

  // ── Account Activation Handlers (₦3,000 via dedicated Paystack Page) ──────────────
  const handleVerifyActivationReference = async (refParam) => {
    const cleanRef = (refParam || activationRefInput || '').trim();
    if (!cleanRef) {
      showToast('Please enter your Paystack transaction reference from your payment receipt.', 'error');
      return;
    }
    setActivating(true);
    try {
      const res = await api.activateExpertAccount({
        reference: cleanRef,
        amount: 3000,
      });
      setLocalActivated(true);
      if (updateUser) updateUser(res.user);
      showToast('🎉 Account activated! You are now live and visible to customers!', 'success');
      try {
        window.history.replaceState({}, document.title, window.location.pathname);
      } catch (e) {}
    } catch (err) {
      showToast(err.message || 'Activation verification failed. Please verify your reference or contact support.', 'error');
    } finally {
      setActivating(false);
    }
  };

  const handleActivateAccount = async () => {
    setActivating(true);
    try {
      const config = await api.getPaystackConfig();
      const pKey = config.publicKey;

      if (!window.PaystackPop || !pKey) {
        showToast('Paystack payment gateway is not loaded. Please refresh or check your internet connection.', 'error');
        setActivating(false);
        return;
      }

      const handler = window.PaystackPop.setup({
        key: pKey,
        email: user?.email || 'expert@stylecorner.com',
        amount: 3000 * 100, // ₦3,000 in kobo
        currency: 'NGN',
        ref: 'ACT-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
        callback: function(response) {
          handleVerifyActivationReference(response.reference);
        },
        onClose: () => {
          showToast('Payment window closed.', 'accent');
          setActivating(false);
        }
      });
      handler.openIframe();
    } catch (err) {
      showToast(err.message || 'Payment initialization failed. Please try again.', 'error');
      setActivating(false);
    }
  };

  // Auto-verify if returning from Paystack redirect OR if Admin granted access manually
  useEffect(() => {
    if (!isActivated) {
      const params = new URLSearchParams(window.location.search);
      const queryRef = params.get('reference') || params.get('trxref');
      if (queryRef) {
        handleVerifyActivationReference(queryRef);
      }

      const syncExpertActivation = async () => {
        try {
          const fresh = await api.getMe();
          if (fresh?.isActivated) {
            updateUser?.(fresh);
            setLocalActivated(true);
          }
        } catch (_) {}
      };
      syncExpertActivation();
      window.addEventListener('focus', syncExpertActivation);
      return () => window.removeEventListener('focus', syncExpertActivation);
    }
  }, [isActivated]);

  // ── Activation Lock Screen (shown to unactivated experts) ──────────────────
  if (!isActivated) {
    return (
      <PageContainer title="Activate Your Expert Account">
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'flex-start',
          minHeight: '75vh',
          width: '100%',
          maxWidth: '440px',
          margin: '0 auto',
          padding: '1.25rem 1rem calc(7rem + env(safe-area-inset-bottom, 0px)) 1rem',
          boxSizing: 'border-box',
          textAlign: 'center',
        }}>
          {/* Glowing Lock Emblem */}
          <div style={{
            width: '84px',
            height: '84px',
            borderRadius: '24px',
            background: 'linear-gradient(135deg, rgba(245,185,66,0.2) 0%, rgba(245,185,66,0.05) 100%)',
            border: '1.5px solid rgba(245,185,66,0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: '1.25rem',
            boxShadow: '0 12px 35px rgba(245,185,66,0.2)',
            position: 'relative',
          }}>
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#f5b942" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            <div style={{
              position: 'absolute',
              bottom: '-6px',
              right: '-6px',
              background: '#f5b942',
              color: '#0c0e14',
              borderRadius: '50%',
              width: '26px',
              height: '26px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: `2px solid ${isDark ? '#0c0e14' : '#ffffff'}`,
              boxShadow: isDark ? '0 2px 8px rgba(0,0,0,0.5)' : '0 2px 8px rgba(15,23,42,0.12)',
            }}>
              <Sparkles size={14} />
            </div>
          </div>

          {/* Pro Pill */}
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            background: isDark ? 'rgba(245,185,66,0.12)' : 'rgba(245,185,66,0.16)',
            border: '1px solid rgba(245,185,66,0.32)',
            borderRadius: '50px',
            padding: '0.35rem 0.95rem',
            marginBottom: '0.85rem',
          }}>
            <ShieldCheck size={14} color={isDark ? '#f5b942' : '#b47806'} />
            <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.74rem', fontWeight: 800, color: isDark ? '#f5b942' : '#b47806', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Verified Expert Onboarding
            </span>
          </div>

          <h2 style={{
            fontFamily: 'Plus Jakarta Sans',
            fontSize: '1.5rem',
            fontWeight: 900,
            color: 'var(--color-text-primary, #ffffff)',
            marginBottom: '0.5rem',
            lineHeight: 1.25,
            letterSpacing: '-0.02em',
          }}>
            Unlock Your Expert Atelier
          </h2>
          <p style={{
            fontSize: '0.86rem',
            color: 'var(--color-text-muted, #94a3b8)',
            maxWidth: '360px',
            lineHeight: 1.55,
            marginBottom: '1.5rem',
            margin: '0 auto 1.5rem auto',
          }}>
            Complete your one-time verification to go live across Style Corner, accept bookings, and receive direct client payouts.
          </p>

          {/* Atelier Benefits Card */}
          <div style={{
            background: isDark ? '#141724' : '#ffffff',
            border: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(15,23,42,0.08)',
            borderRadius: '20px',
            padding: '1.15rem 1.25rem',
            width: '100%',
            maxWidth: '380px',
            marginBottom: '1.25rem',
            textAlign: 'left',
            boxSizing: 'border-box',
            boxShadow: isDark ? '0 8px 30px rgba(0,0,0,0.28)' : '0 8px 24px rgba(15,23,42,0.06)',
          }}>
            <div style={{
              fontSize: '0.72rem',
              fontFamily: 'Plus Jakarta Sans',
              fontWeight: 800,
              color: isDark ? '#f5b942' : '#b47806',
              textTransform: 'uppercase',
              letterSpacing: '0.07em',
              marginBottom: '0.75rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
            }}>
              <CheckCircle size={13} color={isDark ? '#f5b942' : '#b47806'} /> What You Unlock:
            </div>
            {[
              { title: 'Appear in Search & Explore', desc: 'Clients discover you when browsing nearby stylists.' },
              { title: 'AI Specialist Matcher', desc: 'Get direct matches matching your niche and pricing.' },
              { title: 'Accept Client Appointments', desc: 'Full automated calendar booking & notifications.' },
              { title: 'Atelier Wallet & Payouts', desc: 'Secure escrow earnings with 1-tap bank withdrawal.' },
              { title: 'Verified Pro Badge & Reviews', desc: 'Build trusted reputation with client ratings.' },
            ].map((item, i, arr) => (
              <div
                key={i}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.75rem',
                  padding: '0.55rem 0',
                  borderBottom: i < arr.length - 1 ? '1px solid var(--color-border, rgba(255,255,255,0.06))' : 'none',
                }}
              >
                <div style={{
                  width: '20px',
                  height: '20px',
                  borderRadius: '50%',
                  background: 'rgba(245,185,66,0.15)',
                  border: '1px solid rgba(245,185,66,0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  marginTop: '2px',
                }}>
                  <Check size={12} color="#f5b942" strokeWidth={3} />
                </div>
                <div>
                  <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.84rem', color: 'var(--color-text-primary, #ffffff)', fontWeight: 700, lineHeight: 1.3 }}>
                    {item.title}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted, #94a3b8)', lineHeight: 1.35, marginTop: '2px' }}>
                    {item.desc}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Transparent Pricing Card */}
          <div style={{
            background: isDark
              ? 'linear-gradient(135deg, rgba(245,185,66,0.12) 0%, rgba(245,185,66,0.03) 100%)'
              : 'linear-gradient(135deg, #fffbeb 0%, #fef9e7 100%)',
            border: '1.5px solid rgba(245,185,66,0.35)',
            borderRadius: '18px',
            padding: '1.1rem 1.25rem',
            width: '100%',
            maxWidth: '380px',
            marginBottom: '1rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            boxSizing: 'border-box',
            boxShadow: isDark ? '0 4px 20px rgba(0,0,0,0.18)' : '0 4px 16px rgba(245,185,66,0.12)',
          }}>
            <div style={{ textAlign: 'left' }}>
              <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.75rem', color: 'var(--color-text-muted, #9ca3af)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                One-Time Activation
              </div>
              <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.95rem', fontWeight: 900, color: isDark ? '#f5b942' : '#b47806', lineHeight: 1.1 }}>
                ₦3,000
              </div>
              <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.72rem', color: 'var(--color-text-muted, #6b7280)', marginTop: '0.2rem' }}>
                Zero monthly renewal fees • Lifetime access
              </div>
            </div>
            <div style={{
              background: 'rgba(16,185,129,0.12)',
              border: '1px solid rgba(16,185,129,0.35)',
              borderRadius: '12px',
              padding: '0.45rem 0.8rem',
              textAlign: 'center',
            }}>
              <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.75rem', fontWeight: 800, color: isDark ? '#10b981' : '#059669' }}>
                Lifetime
              </div>
              <div style={{ fontSize: '0.65rem', color: isDark ? '#6ee7b7' : '#047857', fontWeight: 600 }}>Access</div>
            </div>
          </div>

          {/* Action Step 1: Pay ₦3,000 via Paystack */}
          <button
            id="expert-activate-btn"
            onClick={handleActivateAccount}
            disabled={activating}
            style={{
              width: '100%',
              maxWidth: '380px',
              background: 'linear-gradient(135deg, #f5b942 0%, #e8a520 100%)',
              color: '#0c0e14',
              border: 'none',
              borderRadius: '16px',
              padding: '1rem 1.25rem',
              fontFamily: 'Plus Jakarta Sans',
              fontWeight: 900,
              fontSize: '0.98rem',
              cursor: activating ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.6rem',
              minHeight: '52px',
              boxShadow: '0 8px 28px rgba(245,185,66,0.35)',
              touchAction: 'manipulation',
              marginBottom: '1rem',
              boxSizing: 'border-box',
            }}
          >
            {activating ? (
              <RefreshCw size={18} style={{ animation: 'spin 1s linear infinite' }} />
            ) : (
              <ShieldCheck size={18} />
            )}
            <span>{activating ? 'Connecting to Paystack...' : 'Pay ₦3,000 & Activate Account'}</span>
          </button>

          {/* Action Step 2: Instant Reference Confirmation (Fallback for Transfer / USSD) */}
          <div style={{
            width: '100%',
            maxWidth: '380px',
            background: 'var(--color-surface, #141724)',
            border: '1px solid var(--color-border, rgba(255,255,255,0.08))',
            borderRadius: '16px',
            padding: '1rem 1.15rem',
            marginBottom: '1.25rem',
            textAlign: 'left',
            boxSizing: 'border-box',
          }}>
            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 800, color: 'var(--color-text-primary, #ffffff)', marginBottom: '0.3rem', fontFamily: 'Plus Jakarta Sans' }}>
              Already Paid? Enter Paystack Reference:
            </label>
            <p style={{ fontSize: '0.72rem', color: 'var(--color-text-muted, #94a3b8)', margin: '0 0 0.75rem', lineHeight: 1.45 }}>
              If you completed payment via bank transfer, USSD, or direct receipt, verify here to unlock immediately:
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', width: '100%' }}>
              <input
                type="text"
                placeholder="e.g. ACT-xxxx or Paystack ref"
                value={activationRefInput}
                onChange={(e) => setActivationRefInput(e.target.value)}
                style={{
                  width: '100%',
                  minWidth: 0,
                  minHeight: '46px',
                  background: 'var(--color-card-surface, #0f121a)',
                  border: '1px solid var(--color-border, rgba(255,255,255,0.15))',
                  borderRadius: '12px',
                  padding: '0.65rem 0.85rem',
                  color: 'var(--color-text-primary, #ffffff)',
                  fontSize: '0.85rem',
                  fontFamily: 'Plus Jakarta Sans',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
              <button
                type="button"
                onClick={() => handleVerifyActivationReference()}
                disabled={activating || !activationRefInput.trim()}
                style={{
                  width: '100%',
                  minHeight: '46px',
                  padding: '0 1rem',
                  borderRadius: '12px',
                  background: (activating || !activationRefInput.trim()) ? 'rgba(245,185,66,0.25)' : '#f5b942',
                  color: (activating || !activationRefInput.trim()) ? '#94a3b8' : '#0c0e14',
                  fontWeight: 800,
                  fontSize: '0.84rem',
                  fontFamily: 'Plus Jakarta Sans',
                  border: 'none',
                  cursor: (activating || !activationRefInput.trim()) ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  boxSizing: 'border-box',
                  transition: 'all 0.15s ease',
                }}
              >
                {activating ? <RefreshCw size={15} style={{ animation: 'spin 1s linear infinite' }} /> : <Check size={15} strokeWidth={2.5} />}
                <span>Verify Reference & Unlock</span>
              </button>
            </div>
          </div>

          {/* User Status & Sign Out */}
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.35rem',
            marginTop: '0.25rem',
          }}>
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.35rem 0.85rem',
              borderRadius: '50px',
              background: isDark ? 'rgba(255,255,255,0.04)' : '#ffffff',
              border: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(15,23,42,0.08)',
            }}>
              <Avatar
                src={user?.avatarUrl || ''}
                name={`${user?.firstname || ''} ${user?.lastname || ''}`}
                size={22}
                borderRadius="50%"
              />
              <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.76rem', color: 'var(--color-text-muted, #94a3b8)' }}>
                Signed in as <strong style={{ color: 'var(--color-text-primary, #ffffff)' }}>{user?.firstname} {user?.lastname}</strong>
              </span>
            </div>

            <button
              onClick={logout}
              style={{
                background: 'none',
                border: 'none',
                color: '#94a3b8',
                cursor: 'pointer',
                fontFamily: 'Plus Jakarta Sans',
                fontSize: '0.8rem',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                minHeight: '44px',
                padding: '0.5rem 1rem',
                touchAction: 'manipulation',
              }}
            >
              <LogOut size={14} /> Sign out / Switch Account
            </button>
          </div>
        </div>
      </PageContainer>
    );
  }

  const handleShareStudio = async () => {
    const nameParam = encodeURIComponent(`${user?.firstname || ''} ${user?.lastname || ''}`.trim() || 'Specialist');
    const studioUrl = `${window.location.origin}/expert-profile?name=${nameParam}`;
    const displayName = user?.businessName || `${user?.firstname || 'Specialist'}'s Atelier`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${displayName} on StyleCorner`,
          text: `Book an appointment with ${displayName} on StyleCorner`,
          url: studioUrl,
        });
        return;
      } catch {
        // Fall through to clipboard copy if user dismissed share dialog
      }
    }
    try {
      await navigator.clipboard.writeText(studioUrl);
      showToast('Studio booking link copied to clipboard!', 'accent');
    } catch {
      showToast('Share unavailable on this device.', 'info');
    }
  };

  if (loading) {
    return (
      <PageContainer title="Expert Dashboard">
        <StyleCornerLoader
          size="md"
          label="StyleCorner"
          sublabel="Loading your atelier studio"
          showBar={true}
          minHeight="65vh"
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer title="Expert Dashboard">
      <div className="expert-dashboard-container" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', paddingBottom: 'calc(6rem + env(safe-area-inset-bottom, 0px))' }}>

        {/* ── 1. Clean Identity Header Card ── */}
        {(() => {
          const cardSurface = isDark ? '#141724' : '#ffffff';
          const innerSurface = isDark ? 'rgba(255, 255, 255, 0.035)' : '#f8fafc';
          const hairline = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.08)';
          const cardShadow = isDark
            ? '0 10px 28px -10px rgba(0, 0, 0, 0.55)'
            : '0 8px 24px -10px rgba(15, 23, 42, 0.06)';
          const goldColor = '#f5b942';
          const goldTextColor = isDark ? '#f5b942' : '#b47806';
          const textPrimary = isDark ? '#ffffff' : '#0f172a';
          const textSecondary = isDark ? '#94a3b8' : '#64748b';
          const unpricedCount = serviceMenu.filter((s) => !s.price || parsePriceNumber(s.price) <= 0).length;

          return (
            <>
              <div
                style={{
                  background: user?.coverImage
                    ? isDark
                      ? `linear-gradient(180deg, rgba(10, 12, 18, 0.55) 0%, rgba(16, 19, 30, 0.96) 100%), url(${user.coverImage}) center/cover no-repeat`
                      : `linear-gradient(180deg, rgba(255, 255, 255, 0.55) 0%, rgba(255, 255, 255, 0.97) 100%), url(${user.coverImage}) center/cover no-repeat`
                    : cardSurface,
                  borderRadius: '22px',
                  padding: '1.25rem',
                  border: `1px solid ${isDark ? 'rgba(245, 185, 66, 0.2)' : 'rgba(15, 23, 42, 0.08)'}`,
                  boxShadow: cardShadow,
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                {/* Top row: status badges + cover + sign out */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                    <span
                      style={{
                        background: isDark ? 'rgba(245, 185, 66, 0.14)' : 'rgba(245, 185, 66, 0.16)',
                        color: goldTextColor,
                        border: '1px solid rgba(245, 185, 66, 0.32)',
                        borderRadius: '50px',
                        padding: '0.24rem 0.68rem',
                        fontSize: '0.68rem',
                        fontFamily: 'Plus Jakarta Sans',
                        fontWeight: 800,
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                      }}
                    >
                      <ShieldCheck size={12} /> Verified Studio
                    </span>

                    <button
                      type="button"
                      onClick={() => {
                        const next = !isAvailable;
                        setIsAvailable(next);
                        showToast(next ? 'Status set to: Accepting Bookings' : 'Status set to: On Break', 'accent');
                      }}
                      style={{
                        background: isAvailable ? 'rgba(16, 185, 129, 0.13)' : 'rgba(239, 68, 68, 0.13)',
                        border: isAvailable ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(239, 68, 68, 0.3)',
                        color: isAvailable ? (isDark ? '#34d399' : '#059669') : '#ef4444',
                        fontSize: '0.68rem',
                        fontFamily: 'Plus Jakarta Sans',
                        fontWeight: 800,
                        padding: '0.24rem 0.68rem',
                        borderRadius: '50px',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                      }}
                    >
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: isAvailable ? '#10b981' : '#ef4444' }} />
                      <span>{isAvailable ? 'Accepting Bookings' : 'On Break'}</span>
                    </button>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <button
                      type="button"
                      onClick={handleShareStudio}
                      title="Share public booking link"
                      style={{
                        background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.04)',
                        color: textPrimary,
                        border: `1px solid ${hairline}`,
                        borderRadius: '50px',
                        padding: '0.28rem 0.68rem',
                        fontSize: '0.7rem',
                        fontFamily: 'Plus Jakarta Sans',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.28rem',
                      }}
                    >
                      <Share2 size={11} color={goldTextColor} />
                      <span>Share</span>
                    </button>

                    <label
                      style={{
                        background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.04)',
                        color: textSecondary,
                        border: `1px solid ${hairline}`,
                        borderRadius: '50px',
                        padding: '0.28rem 0.7rem',
                        fontSize: '0.7rem',
                        fontFamily: 'Plus Jakarta Sans',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                      }}
                    >
                      <Camera size={12} color={goldTextColor} />
                      <span>{uploadingCover ? 'Saving...' : 'Cover'}</span>
                      <input type="file" accept="image/*" onChange={handleCoverUpload} style={{ display: 'none' }} />
                    </label>

                    <button
                      type="button"
                      onClick={logout}
                      title="Sign Out"
                      style={{
                        background: 'rgba(239, 68, 68, 0.08)',
                        border: '1px solid rgba(239, 68, 68, 0.2)',
                        color: '#ef4444',
                        borderRadius: '50px',
                        padding: '0.28rem 0.65rem',
                        fontSize: '0.7rem',
                        fontFamily: 'Plus Jakarta Sans',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                      }}
                    >
                      <LogOut size={12} />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>

                {/* Specialist Identity Row */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.1rem' }}>
                  <label
                    style={{ position: 'relative', flexShrink: 0, cursor: 'pointer', display: 'block' }}
                    title="Tap to update profile avatar"
                  >
                    <input type="file" accept="image/*" onChange={handlePhotoUpload} style={{ display: 'none' }} />
                    <Avatar
                      src={user?.avatarUrl || ''}
                      name={`${user?.firstname || 'S'} ${user?.lastname || ''}`}
                      size={68}
                      borderRadius="50%"
                      style={{
                        border: `2.5px solid ${goldColor}`,
                        boxShadow: '0 6px 18px rgba(245, 185, 66, 0.25)',
                      }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        bottom: 0,
                        right: 0,
                        width: '22px',
                        height: '22px',
                        borderRadius: '50%',
                        background: goldColor,
                        color: '#0c0e14',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        border: `2px solid ${cardSurface}`,
                      }}
                    >
                      <Edit size={10} />
                    </div>
                  </label>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <h2 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.28rem', fontWeight: 900, color: textPrimary, margin: 0, lineHeight: 1.2 }}>
                      {user?.firstname || 'Specialist'} {user?.lastname || ''}
                    </h2>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.28rem' }}>
                      {user?.businessName ? (
                        <span style={{ fontSize: '0.72rem', color: goldTextColor, fontFamily: 'Plus Jakarta Sans', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '0.28rem' }}>
                          <Building2 size={12} /> {user.businessName}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => navigateWithLoader('/expert/profile-edit', 'Opening Studio Editor...')}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            padding: 0,
                            color: goldTextColor,
                            fontSize: '0.72rem',
                            fontFamily: 'Plus Jakarta Sans',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                          }}
                        >
                          <Building2 size={11} /> + Add Studio Name
                        </button>
                      )}

                      <span style={{ color: textSecondary, fontSize: '0.7rem' }}>•</span>
                      <span style={{ fontSize: '0.72rem', color: textSecondary, fontWeight: 700 }}>
                        {user?.title || 'Beauty Specialist'}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', marginTop: '0.45rem' }}>
                      {(() => {
                        const craftLabel =
                          (Array.isArray(user?.specialties) && user.specialties.length > 0
                            ? user.specialties.filter(Boolean).join(' • ')
                            : '') ||
                          (Array.isArray(user?.services) && user.services.length > 0
                            ? user.services.map((s) => (typeof s === 'string' ? s : s?.name)).filter(Boolean).join(' • ')
                            : '') ||
                          user?.title ||
                          '';
                        if (!craftLabel) return null;
                        return (
                          <span
                            style={{
                              background: isDark ? 'rgba(16, 185, 129, 0.12)' : 'rgba(16, 185, 129, 0.1)',
                              border: '1px solid rgba(16, 185, 129, 0.25)',
                              color: isDark ? '#34d399' : '#047857',
                              fontSize: '0.68rem',
                              fontFamily: 'Plus Jakarta Sans',
                              fontWeight: 800,
                              padding: '0.18rem 0.55rem',
                              borderRadius: '50px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.25rem',
                            }}
                          >
                            <Scissors size={10} />
                            <span>{craftLabel}</span>
                          </span>
                        );
                      })()}

                      <button
                        type="button"
                        onClick={() => navigateWithLoader('/expert/reviews', 'Loading Client Reviews...')}
                        style={{
                          background: innerSurface,
                          border: `1px solid ${hairline}`,
                          color: goldTextColor,
                          fontSize: '0.68rem',
                          fontFamily: 'Plus Jakarta Sans',
                          fontWeight: 800,
                          padding: '0.18rem 0.55rem',
                          borderRadius: '50px',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.25rem',
                        }}
                      >
                        <Star size={10} fill={goldTextColor} />
                        <span>{averageRating ? `${averageRating} (${reviews.length})` : `${reviews.length} reviews`}</span>
                      </button>

                      {(user?.businessAddress || user?.address || user?.location || user?.lga) && (
                        <span style={{ fontSize: '0.68rem', color: textSecondary, display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                          <MapPin size={10} color={goldTextColor} />
                          <span>{user?.businessAddress || user?.address || user?.location || user?.lga}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Clean 3-Action Studio Bar */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                    gap: '0.55rem',
                    borderTop: `1px solid ${hairline}`,
                    paddingTop: '0.9rem',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => navigateWithLoader(`/expert-profile?name=${encodeURIComponent(`${user?.firstname || ''} ${user?.lastname || ''}`.trim() || 'Specialist')}`, 'Opening Public Studio Page...')}
                    style={{
                      background: isDark ? 'rgba(245, 185, 66, 0.14)' : 'rgba(245, 185, 66, 0.16)',
                      border: '1px solid rgba(245, 185, 66, 0.32)',
                      color: goldTextColor,
                      padding: '0.58rem 0.5rem',
                      borderRadius: '12px',
                      fontSize: '0.74rem',
                      fontFamily: 'Plus Jakarta Sans',
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.35rem',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <Sparkles size={13} /> Public Page
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateWithLoader('/expert/profile-edit', 'Opening Studio Editor...')}
                    style={{
                      background: innerSurface,
                      border: `1px solid ${hairline}`,
                      color: textPrimary,
                      padding: '0.58rem 0.5rem',
                      borderRadius: '12px',
                      fontSize: '0.74rem',
                      fontFamily: 'Plus Jakarta Sans',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.35rem',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <Edit size={13} color={textSecondary} /> Edit Studio
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateWithLoader('/expert/chat', 'Loading Client Messages...')}
                    style={{
                      background: innerSurface,
                      border: `1px solid ${hairline}`,
                      color: textPrimary,
                      padding: '0.58rem 0.5rem',
                      borderRadius: '12px',
                      fontSize: '0.74rem',
                      fontFamily: 'Plus Jakarta Sans',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.35rem',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <MessageSquare size={13} color={isDark ? '#a78bfa' : '#7c3aed'} /> Client Chat
                  </button>
                </div>
              </div>

              {/* ── Clickable Warm Studio Message (disappears on click & opens exact destination) ── */}
              <DashboardAssistantCard
                mode="greeting"
                role="staff"
                metrics={{
                  pendingCount: pendingBookings.length,
                  acceptedCount: acceptedBookings.length,
                  unpricedCount,
                  completedCount: completedBookings.length,
                  walletBalance,
                }}
                onAction={(item) => {
                  if (item?.tab) {
                    setWorkspaceTab(item.tab);
                    window.scrollTo({ top: document.body.scrollHeight * 0.48, behavior: 'smooth' });
                  }
                }}
              />

              {/* ── 2. Minimalist Wallet & Payouts Card ── */}
              <div
                style={{
                  background: cardSurface,
                  borderRadius: '22px',
                  padding: '1.25rem',
                  border: `1px solid ${hairline}`,
                  boxShadow: cardShadow,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.55rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                    <div style={{ width: '34px', height: '34px', borderRadius: '11px', background: isDark ? 'rgba(245, 185, 66, 0.14)' : 'rgba(245, 185, 66, 0.16)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: goldTextColor }}>
                      <Wallet size={16} />
                    </div>
                    <div>
                      <span style={{ color: textSecondary, fontSize: '0.7rem', fontFamily: 'Plus Jakarta Sans', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                        Available Balance
                      </span>
                      <div style={{ fontSize: '0.68rem', color: '#10b981', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                        <ShieldCheck size={11} /> Bank Payout Ready
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigateWithLoader('/expert/transactions', 'Loading Transaction Ledger...')}
                    style={{
                      background: innerSurface,
                      border: `1px solid ${hairline}`,
                      color: goldTextColor,
                      fontFamily: 'Plus Jakarta Sans',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.28rem',
                      padding: '0.32rem 0.72rem',
                      borderRadius: '50px',
                    }}
                  >
                    <History size={12} /> Statements <ChevronRight size={12} />
                  </button>
                </div>

                <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '2.05rem', fontWeight: 900, color: textPrimary, margin: '0.25rem 0 1rem', letterSpacing: '-0.02em', display: 'flex', alignItems: 'baseline', gap: '0.35rem' }}>
                  <span>₦{Number(walletBalance || 0).toLocaleString()}</span>
                  <span style={{ fontSize: '0.78rem', color: textSecondary, fontWeight: 700 }}>NGN</span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.65rem' }}>
                  <button
                    type="button"
                    onClick={() => navigateWithLoader('/expert-withdraw', 'Opening Instant Payouts...')}
                    style={{
                      background: 'linear-gradient(135deg, #f5b942 0%, #e0a32d 100%)',
                      color: '#0c0e14',
                      border: 'none',
                      borderRadius: '13px',
                      height: '44px',
                      fontFamily: 'Plus Jakarta Sans',
                      fontWeight: 900,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.4rem',
                      boxShadow: '0 6px 16px rgba(245, 185, 66, 0.25)',
                    }}
                  >
                    <Building2 size={15} /> Request Payout
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateWithLoader('/expert-topup', 'Loading Wallet Top-Up...')}
                    style={{
                      background: innerSurface,
                      color: textPrimary,
                      border: `1px solid ${hairline}`,
                      borderRadius: '13px',
                      height: '44px',
                      fontFamily: 'Plus Jakarta Sans',
                      fontWeight: 700,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.4rem',
                    }}
                  >
                    <ArrowUpRight size={15} color={goldTextColor} /> Top Up Wallet
                  </button>
                </div>
              </div>

              {/* ── 3. Editorial Studio Spotlight Banner (Screenshot Aesthetic) ── */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => navigateWithLoader('/expert/check-in', 'Opening QR Check-In Studio...')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigateWithLoader('/expert/check-in', 'Opening QR Check-In Studio...');
                  }
                }}
                style={{
                  background: cardSurface,
                  borderRadius: '22px',
                  padding: '1.05rem 1.15rem',
                  border: `1px solid ${hairline}`,
                  boxShadow: cardShadow,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '1rem',
                  position: 'relative',
                  overflow: 'hidden',
                  touchAction: 'manipulation',
                  WebkitTapHighlightColor: 'transparent',
                }}
              >
                <div style={{ flex: 1, minWidth: 0, zIndex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.38rem', marginBottom: '0.28rem' }}>
                    <QrCode size={14} color={goldTextColor} />
                    <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.72rem', fontWeight: 800, color: goldTextColor, textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                      ATELIER CLIENT DESK
                    </span>
                  </div>
                  <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.02rem', fontWeight: 900, color: textPrimary, margin: '0 0 0.2rem', lineHeight: 1.25 }}>
                    {pendingBookings.length > 0
                      ? `${pendingBookings.length} Client Request${pendingBookings.length === 1 ? '' : 's'} Waiting`
                      : acceptedBookings.length > 0
                        ? `${acceptedBookings.length} Confirmed Session${acceptedBookings.length === 1 ? '' : 's'} Ready`
                        : 'QR Check-In & Studio Desk'}
                  </h3>
                  <p style={{ fontSize: '0.78rem', color: textSecondary, margin: 0, fontWeight: 500 }}>
                    Open QR Check-In scanner &amp; verify passes &rarr;
                  </p>
                </div>

                {/* Soft Studio Photo Cutout inside Organic Circle Halo */}
                <div
                  style={{
                    position: 'relative',
                    width: '80px',
                    height: '80px',
                    borderRadius: '50%',
                    background: isDark ? 'rgba(245, 185, 66, 0.1)' : '#f9f5eb',
                    border: `1px solid ${isDark ? 'rgba(245, 185, 66, 0.22)' : 'rgba(200, 147, 10, 0.16)'}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    overflow: 'hidden',
                  }}
                >
                  <img
                    src="/images/elite-nail-care.jpg"
                    alt="Atelier Studio"
                    style={{
                      width: '66px',
                      height: '66px',
                      borderRadius: '50%',
                      objectFit: 'cover',
                      boxShadow: isDark ? '0 4px 14px rgba(0,0,0,0.45)' : '0 4px 12px rgba(15,23,42,0.1)',
                    }}
                  />
                </div>
              </div>

              {/* ── CORA Personal Studio Assistant (₦5,200/mo · neatly positioned above Overview) ── */}
              <DashboardAssistantCard
                mode="assistant"
                role="staff"
                metrics={{
                  pendingCount: pendingBookings.length,
                  acceptedCount: acceptedBookings.length,
                  unpricedCount,
                  completedCount: completedBookings.length,
                  walletBalance,
                }}
              />

              {/* ── 4. Compact Overview Strip ── */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.7rem' }}>
                  <Activity size={14} color={goldTextColor} />
                  <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.74rem', fontWeight: 800, color: textSecondary, textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                    Overview
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.65rem' }}>
                  {[
                    {
                      key: 'pending',
                      label: 'Pending',
                      value: pendingBookings.length,
                      caption: pendingBookings.length === 1 ? '1 awaiting reply' : `${pendingBookings.length} awaiting reply`,
                      color: goldTextColor,
                      iconBg: 'rgba(245, 185, 66, 0.14)',
                      icon: Clock,
                      active: workspaceTab === 'appointments' && filterTab === 'pending',
                      onClick: () => {
                        setWorkspaceTab('appointments');
                        setFilterTab('pending');
                      },
                    },
                    {
                      key: 'accepted',
                      label: 'Confirmed',
                      value: acceptedBookings.length,
                      caption: 'Scheduled sessions',
                      color: '#10b981',
                      iconBg: 'rgba(16, 185, 129, 0.14)',
                      icon: CheckCircle,
                      active: workspaceTab === 'appointments' && filterTab === 'accepted',
                      onClick: () => {
                        setWorkspaceTab('appointments');
                        setFilterTab('accepted');
                      },
                    },
                    {
                      key: 'completed',
                      label: 'Completed',
                      value: completedBookings.length,
                      caption: 'Delivered visits',
                      color: '#3b82f6',
                      iconBg: 'rgba(59, 130, 246, 0.14)',
                      icon: Sparkles,
                      active: workspaceTab === 'appointments' && filterTab === 'completed',
                      onClick: () => {
                        setWorkspaceTab('appointments');
                        setFilterTab('completed');
                      },
                    },
                    {
                      key: 'revenue',
                      label: 'Total Revenue',
                      value: `₦${Number(totalRevenue).toLocaleString()}`,
                      caption: 'Lifetime earnings',
                      color: goldTextColor,
                      iconBg: 'rgba(245, 185, 66, 0.14)',
                      icon: TrendingUp,
                      active: false,
                      onClick: () => navigateWithLoader('/expert/transactions', 'Loading Transaction Ledger...'),
                    },
                  ].map((tile) => {
                    const IconComp = tile.icon;
                    return (
                      <div
                        key={tile.key}
                        onClick={tile.onClick}
                        style={{
                          background: cardSurface,
                          borderRadius: '18px',
                          padding: '1rem',
                          cursor: 'pointer',
                          border: tile.active ? `1.5px solid ${tile.color}` : `1px solid ${hairline}`,
                          boxShadow: cardShadow,
                          transition: 'transform 0.16s ease, border-color 0.16s ease',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                          <span style={{ fontSize: '0.68rem', fontFamily: 'Plus Jakarta Sans', fontWeight: 800, color: textSecondary, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                            {tile.label}
                          </span>
                          <div style={{ width: '26px', height: '26px', borderRadius: '8px', background: tile.iconBg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: tile.color }}>
                            <IconComp size={13} />
                          </div>
                        </div>
                        <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: tile.key === 'revenue' ? '1.35rem' : '1.65rem', fontWeight: 900, color: tile.color, lineHeight: 1.1 }}>
                          {tile.value}
                        </div>
                        <div style={{ fontSize: '0.68rem', color: textSecondary, marginTop: '0.3rem', fontWeight: 600 }}>
                          {tile.caption}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* ── 5. Segmented Workspace Tabs ── */}
              <div
                id="workspace-tabs"
                style={{
                  background: isDark ? 'rgba(255, 255, 255, 0.04)' : '#f1f5f9',
                  border: `1px solid ${hairline}`,
                  borderRadius: '16px',
                  padding: '4px',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                  gap: '4px',
                }}
              >
                {[
                  {
                    id: 'appointments',
                    label: 'Appointments',
                    badge: pendingBookings.length > 0 ? pendingBookings.length : null,
                    badgeColor: '#ef4444',
                  },
                  {
                    id: 'pricing',
                    label: 'My Pricing',
                    badge: unpricedCount > 0 ? '!' : null,
                    badgeColor: goldColor,
                  },
                  {
                    id: 'lookbook',
                    label: `Lookbook (${portfolio.length})`,
                    badge: null,
                  },
                ].map((tab) => {
                  const active = workspaceTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setWorkspaceTab(tab.id)}
                      style={{
                        background: active ? cardSurface : 'transparent',
                        color: active ? textPrimary : textSecondary,
                        border: active ? `1px solid ${hairline}` : '1px solid transparent',
                        boxShadow: active ? (isDark ? '0 2px 8px rgba(0,0,0,0.4)' : '0 2px 8px rgba(15,23,42,0.06)') : 'none',
                        borderRadius: '12px',
                        padding: '0.62rem 0.45rem',
                        fontFamily: 'Plus Jakarta Sans',
                        fontSize: '0.76rem',
                        fontWeight: active ? 800 : 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.35rem',
                        whiteSpace: 'nowrap',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <span>{tab.label}</span>
                      {tab.badge !== null && (
                        <span
                          style={{
                            minWidth: '17px',
                            height: '17px',
                            padding: '0 4px',
                            borderRadius: '50px',
                            background: tab.badgeColor,
                            color: tab.badgeColor === goldColor ? '#0c0e14' : '#ffffff',
                            fontSize: '0.64rem',
                            fontWeight: 900,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          {tab.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* ── TAB PANEL A: Appointments & Client Desk ── */}
              {workspaceTab === 'appointments' && (
                <div
                  style={{
                    background: cardSurface,
                    border: `1px solid ${hairline}`,
                    borderRadius: '22px',
                    padding: '1.25rem',
                    boxShadow: cardShadow,
                    position: 'relative',
                    overflow: 'hidden',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.65rem' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                        <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.08rem', fontWeight: 800, color: textPrimary, margin: 0 }}>
                          Appointments &amp; Schedule
                        </h3>
                        {pendingBookings.length > 0 && (
                          <span style={{
                            background: '#ef4444',
                            color: '#ffffff',
                            borderRadius: '50px',
                            padding: '0.1rem 0.5rem',
                            fontSize: '0.66rem',
                            fontWeight: 800,
                            fontFamily: 'Plus Jakarta Sans',
                          }}>
                            {pendingBookings.length} Action Needed
                          </span>
                        )}
                      </div>
                      <p style={{ color: textSecondary, fontSize: '0.76rem', margin: '0.15rem 0 0' }}>
                        {bookings.length} total client bookings · {completedBookings.length} completed
                      </p>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => navigateWithLoader('/expert/check-in', 'Opening QR Check-In Studio...')}
                        style={{
                          background: innerSurface,
                          border: `1px solid ${hairline}`,
                          color: goldTextColor,
                          borderRadius: '11px',
                          padding: '0.46rem 0.78rem',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          fontSize: '0.74rem',
                          fontFamily: 'Plus Jakarta Sans',
                          fontWeight: 800,
                        }}
                      >
                        <QrCode size={13} /> Check-In Desk
                      </button>

                      <button
                        type="button"
                        onClick={() => navigateWithLoader('/expert/appointments', 'Loading Appointments Workspace...')}
                        style={{
                          background: 'linear-gradient(135deg, #f5b942 0%, #e0a32d 100%)',
                          border: 'none',
                          color: '#0c0e14',
                          borderRadius: '11px',
                          padding: '0.46rem 0.88rem',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.32rem',
                          fontSize: '0.75rem',
                          fontFamily: 'Plus Jakarta Sans',
                          fontWeight: 800,
                        }}
                      >
                        <span>Manage All</span>
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>

                  {/* Quick Counter Row */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '0.5rem', marginBottom: '1rem' }}>
                    <div
                      onClick={() => navigateWithLoader('/expert/appointments?status=today', "Loading Today's Schedule...")}
                      style={{ background: innerSurface, border: `1px solid ${hairline}`, borderRadius: '14px', padding: '0.7rem 0.6rem', cursor: 'pointer' }}
                    >
                      <div style={{ fontSize: '0.64rem', color: textSecondary, fontWeight: 700, fontFamily: 'Plus Jakarta Sans' }}>TODAY</div>
                      <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.25rem', fontWeight: 900, color: goldTextColor, marginTop: '0.15rem' }}>
                        {bookings.filter((b) => isToday(b.date || b.createdAt)).length}
                      </div>
                    </div>

                    <div
                      onClick={() => navigateWithLoader('/expert/appointments?status=pending', 'Loading Pending Requests...')}
                      style={{
                        background: pendingBookings.length > 0 ? 'rgba(239, 68, 68, 0.08)' : innerSurface,
                        border: `1px solid ${pendingBookings.length > 0 ? 'rgba(239, 68, 68, 0.28)' : hairline}`,
                        borderRadius: '14px',
                        padding: '0.7rem 0.6rem',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ fontSize: '0.64rem', color: pendingBookings.length > 0 ? '#ef4444' : textSecondary, fontWeight: 700, fontFamily: 'Plus Jakarta Sans' }}>PENDING</div>
                      <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.25rem', fontWeight: 900, color: pendingBookings.length > 0 ? '#ef4444' : textPrimary, marginTop: '0.15rem' }}>
                        {pendingBookings.length}
                      </div>
                    </div>

                    <div
                      onClick={() => navigateWithLoader('/expert/appointments?status=accepted', 'Loading Confirmed Sessions...')}
                      style={{ background: innerSurface, border: `1px solid ${hairline}`, borderRadius: '14px', padding: '0.7rem 0.6rem', cursor: 'pointer' }}
                    >
                      <div style={{ fontSize: '0.64rem', color: textSecondary, fontWeight: 700, fontFamily: 'Plus Jakarta Sans' }}>CONFIRMED</div>
                      <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.25rem', fontWeight: 900, color: '#10b981', marginTop: '0.15rem' }}>
                        {acceptedBookings.length}
                      </div>
                    </div>

                    <div
                      onClick={() => navigateWithLoader('/expert/appointments?status=completed', 'Loading Completed History...')}
                      style={{ background: innerSurface, border: `1px solid ${hairline}`, borderRadius: '14px', padding: '0.7rem 0.6rem', cursor: 'pointer' }}
                    >
                      <div style={{ fontSize: '0.64rem', color: textSecondary, fontWeight: 700, fontFamily: 'Plus Jakarta Sans' }}>DONE</div>
                      <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.25rem', fontWeight: 900, color: '#3b82f6', marginTop: '0.15rem' }}>
                        {completedBookings.length}
                      </div>
                    </div>
                  </div>

                  {/* Pending Action Highlight or Next Confirmed Preview */}
                  {pendingBookings.length > 0 ? (
                    <div
                      style={{
                        background: isDark ? 'rgba(245, 185, 66, 0.08)' : '#fffbeb',
                        border: '1px solid rgba(245, 185, 66, 0.35)',
                        borderRadius: '16px',
                        padding: '1rem',
                        marginBottom: '0.9rem',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.55rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0 }}>
                          <Avatar
                            src={pendingBookings[0].clientAvatar || ''}
                            name={pendingBookings[0].clientName || 'New Client Booking'}
                            size={36}
                            borderRadius="50%"
                          />
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', minWidth: 0 }}>
                            <span style={{
                              background: goldColor,
                              color: '#0c0e14',
                              borderRadius: '50px',
                              padding: '0.15rem 0.55rem',
                              fontSize: '0.68rem',
                              fontWeight: 800,
                              fontFamily: 'Plus Jakarta Sans',
                            }}>
                              Action Required
                            </span>
                            <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.92rem', fontWeight: 800, color: textPrimary }}>
                              {pendingBookings[0].clientName || 'New Client Booking'}
                            </span>
                          </div>
                        </div>
                        <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1rem', fontWeight: 900, color: goldTextColor }}>
                          ₦{Number(pendingBookings[0].price || 0).toLocaleString()}
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap', fontSize: '0.76rem', color: textSecondary, marginBottom: '0.85rem' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                          <Scissors size={12} color={goldTextColor} /> {pendingBookings[0].service || 'Specialist Session'}
                        </span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                          <Calendar size={12} color={goldTextColor} /> {pendingBookings[0].date} at {pendingBookings[0].time}
                        </span>
                        {pendingBookings[0].clientPhone && pendingBookings[0].clientPhone !== 'N/A' && (
                          <a
                            href={`tel:${String(pendingBookings[0].clientPhone).replace(/[^0-9+]/g, '')}`}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.28rem', color: isDark ? '#60a5fa' : '#0284c7', textDecoration: 'none', fontWeight: 700 }}
                          >
                            <Phone size={12} /> {pendingBookings[0].clientPhone}
                          </a>
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        <button
                          type="button"
                          disabled={updatingId === pendingBookings[0]._id}
                          onClick={() => handleUpdateStatus(pendingBookings[0]._id, 'accepted')}
                          style={{
                            flex: 1,
                            background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                            border: 'none',
                            color: '#ffffff',
                            borderRadius: '10px',
                            padding: '0.58rem',
                            fontFamily: 'Plus Jakarta Sans',
                            fontSize: '0.78rem',
                            fontWeight: 800,
                            cursor: 'pointer',
                          }}
                        >
                          {updatingId === pendingBookings[0]._id ? 'Updating…' : '✓ Accept Booking'}
                        </button>
                        <button
                          type="button"
                          disabled={updatingId === pendingBookings[0]._id}
                          onClick={() => handleUpdateStatus(pendingBookings[0]._id, 'rejected')}
                          style={{
                            background: 'rgba(239, 68, 68, 0.1)',
                            border: '1px solid rgba(239, 68, 68, 0.28)',
                            color: '#ef4444',
                            borderRadius: '10px',
                            padding: '0.58rem 0.95rem',
                            fontFamily: 'Plus Jakarta Sans',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ) : acceptedBookings.length > 0 ? (
                    <div
                      style={{
                        background: innerSurface,
                        border: `1px solid ${hairline}`,
                        borderRadius: '16px',
                        padding: '1rem',
                        marginBottom: '0.9rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '0.75rem',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', minWidth: 0 }}>
                        <Avatar
                          src={acceptedBookings[0].clientAvatar || ''}
                          name={acceptedBookings[0].clientName || 'Confirmed Client'}
                          size={42}
                          borderRadius="50%"
                        />
                        <div style={{ minWidth: 0 }}>
                          <span style={{ fontSize: '0.66rem', fontWeight: 800, color: '#10b981', textTransform: 'uppercase', letterSpacing: '0.06em', fontFamily: 'Plus Jakarta Sans' }}>
                            Next Upcoming Client
                          </span>
                          <h4 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.98rem', fontWeight: 800, color: textPrimary, margin: '0.18rem 0 0.22rem' }}>
                            {acceptedBookings[0].clientName || 'Confirmed Client'}
                          </h4>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.75rem', color: textSecondary, flexWrap: 'wrap' }}>
                            <span>{acceptedBookings[0].service}</span>
                            <span>•</span>
                            <span>{acceptedBookings[0].date} at {acceptedBookings[0].time}</span>
                            {acceptedBookings[0].checkInCode && (
                              <span style={{ color: goldTextColor, fontWeight: 800, fontFamily: 'monospace' }}>Pass: {acceptedBookings[0].checkInCode}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                        {acceptedBookings[0].clientPhone && acceptedBookings[0].clientPhone !== 'N/A' && (
                          <a
                            href={`tel:${String(acceptedBookings[0].clientPhone).replace(/[^0-9+]/g, '')}`}
                            style={{
                              background: isDark ? 'rgba(56, 189, 248, 0.14)' : '#eff6ff',
                              border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.35)' : 'rgba(56, 189, 248, 0.3)'}`,
                              color: isDark ? '#60a5fa' : '#0284c7',
                              borderRadius: '10px',
                              padding: '0.45rem 0.72rem',
                              fontSize: '0.74rem',
                              fontFamily: 'Plus Jakarta Sans',
                              fontWeight: 800,
                              textDecoration: 'none',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.28rem',
                            }}
                          >
                            <Phone size={12} /> Call
                          </a>
                        )}
                        {acceptedBookings[0].paymentStatus === 'paid' && (
                          <button
                            type="button"
                            onClick={() => navigateWithLoader(`/expert/chat?bookingId=${acceptedBookings[0]._id}`, 'Opening Client Chat...')}
                            style={{
                              background: isDark ? 'rgba(167, 139, 250, 0.15)' : '#f5f3ff',
                              border: `1px solid ${isDark ? 'rgba(167, 139, 250, 0.35)' : 'rgba(124, 58, 237, 0.25)'}`,
                              color: isDark ? '#c4b5fd' : '#6d28d9',
                              borderRadius: '10px',
                              padding: '0.45rem 0.78rem',
                              fontSize: '0.74rem',
                              fontFamily: 'Plus Jakarta Sans',
                              fontWeight: 800,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.3rem',
                            }}
                          >
                            <MessageSquare size={12} /> Chat
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => navigateWithLoader('/expert/appointments', 'Loading Appointment Details...')}
                          style={{
                            background: cardSurface,
                            border: `1px solid ${hairline}`,
                            color: textPrimary,
                            borderRadius: '10px',
                            padding: '0.45rem 0.8rem',
                            fontSize: '0.74rem',
                            fontFamily: 'Plus Jakarta Sans',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          View Details
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      style={{
                        background: innerSurface,
                        border: `1px dashed ${hairline}`,
                        borderRadius: '16px',
                        padding: '1.25rem',
                        textAlign: 'center',
                        marginBottom: '0.9rem',
                      }}
                    >
                      <p style={{ color: textSecondary, fontSize: '0.82rem', margin: '0 0 0.45rem' }}>
                        All caught up! No active pending bookings.
                      </p>
                      <button
                        type="button"
                        onClick={() => navigateWithLoader('/expert/appointments', 'Loading Appointments Workspace...')}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: goldTextColor,
                          fontSize: '0.76rem',
                          fontWeight: 800,
                          fontFamily: 'Plus Jakarta Sans',
                          cursor: 'pointer',
                          textDecoration: 'underline',
                        }}
                      >
                        Browse Past History &amp; Reports ({completedBookings.length} completed) &rarr;
                      </button>
                    </div>
                  )}

                  {/* Footer Link */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '0.8rem', borderTop: `1px solid ${hairline}`, flexWrap: 'wrap', gap: '0.5rem' }}>
                    <span style={{ fontSize: '0.72rem', color: textSecondary }}>
                      Full calendar, QR pass scanner, and client communication.
                    </span>
                    <button
                      type="button"
                      onClick={() => navigateWithLoader('/expert/appointments', 'Loading Appointments Workspace...')}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: goldTextColor,
                        fontSize: '0.76rem',
                        fontWeight: 800,
                        fontFamily: 'Plus Jakarta Sans',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                      }}
                    >
                      <span>Open Full Appointments</span>
                      <ArrowRight size={13} />
                    </button>
                  </div>
                </div>
              )}

              {/* ── TAB PANEL B: My Services & Desired Pricing Menu ── */}
              {workspaceTab === 'pricing' && (
                <div
                  id="services-menu"
                  style={{
                    background: cardSurface,
                    border: `1px solid ${hairline}`,
                    borderRadius: '22px',
                    padding: '1.25rem',
                    boxShadow: cardShadow,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.65rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <div style={{
                        width: '38px',
                        height: '38px',
                        borderRadius: '12px',
                        background: isDark ? 'rgba(245, 185, 66, 0.14)' : 'rgba(245, 185, 66, 0.16)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: goldTextColor,
                      }}>
                        <Scissors size={18} />
                      </div>
                      <div>
                        <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.05rem', fontWeight: 800, color: textPrimary, margin: 0 }}>
                          My Services &amp; Pricing
                        </h3>
                        <p style={{ color: textSecondary, fontSize: '0.74rem', margin: '0.12rem 0 0' }}>
                          Set your own desired prices shown on your public studio page.
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleAddServiceRow}
                      style={{
                        background: isDark ? 'rgba(245, 185, 66, 0.12)' : 'rgba(245, 185, 66, 0.16)',
                        border: '1px solid rgba(245, 185, 66, 0.35)',
                        color: goldTextColor,
                        borderRadius: '50px',
                        padding: '0.42rem 0.85rem',
                        fontSize: '0.74rem',
                        fontFamily: 'Plus Jakarta Sans',
                        fontWeight: 800,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.28rem',
                      }}
                    >
                      <Plus size={14} /> Add Service
                    </button>
                  </div>

                  {unpricedCount > 0 && (
                    <div style={{
                      background: isDark ? 'rgba(245, 185, 66, 0.1)' : '#fffbeb',
                      border: '1px solid rgba(245, 185, 66, 0.35)',
                      borderRadius: '12px',
                      padding: '0.65rem 0.85rem',
                      marginBottom: '0.9rem',
                      fontSize: '0.75rem',
                      color: isDark ? '#fde68a' : '#92400e',
                      fontWeight: 600,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                    }}>
                      <AlertCircle size={15} color={goldColor} style={{ flexShrink: 0 }} />
                      <span>Enter your desired price (₦) below so customers can view your rate and book you directly.</span>
                    </div>
                  )}

                  <form onSubmit={handleSaveServicesMenu} style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                    {serviceMenu.length === 0 ? (
                      <div style={{
                        padding: '1.25rem',
                        textAlign: 'center',
                        borderRadius: '14px',
                        border: `1px dashed ${hairline}`,
                        color: textSecondary,
                        fontSize: '0.8rem',
                      }}>
                        No services listed yet. Tap &quot;Add Service&quot; to set your service name and desired price.
                      </div>
                    ) : (
                      serviceMenu.map((row, idx) => (
                        <div
                          key={idx}
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1fr) auto',
                            gap: '0.55rem',
                            alignItems: 'center',
                            background: innerSurface,
                            border: `1px solid ${hairline}`,
                            borderRadius: '14px',
                            padding: '0.55rem',
                          }}
                        >
                          <input
                            type="text"
                            placeholder="Service name (e.g. Fade & Beard)"
                            value={row.name}
                            onChange={(e) => handleServiceRowChange(idx, 'name', e.target.value)}
                            style={{
                              width: '100%',
                              minWidth: 0,
                              background: cardSurface,
                              border: `1px solid ${hairline}`,
                              borderRadius: '10px',
                              padding: '0.52rem 0.68rem',
                              color: textPrimary,
                              fontSize: '0.82rem',
                              fontFamily: 'Plus Jakarta Sans',
                              fontWeight: 600,
                              boxSizing: 'border-box',
                            }}
                          />

                          <div style={{ position: 'relative', minWidth: 0 }}>
                            <span style={{
                              position: 'absolute',
                              left: '0.6rem',
                              top: '50%',
                              transform: 'translateY(-50%)',
                              color: goldTextColor,
                              fontWeight: 800,
                              fontSize: '0.82rem',
                              pointerEvents: 'none',
                            }}>
                              ₦
                            </span>
                            <input
                              type="number"
                              min="0"
                              inputMode="numeric"
                              placeholder="Desired price"
                              value={row.price}
                              onChange={(e) => handleServiceRowChange(idx, 'price', e.target.value)}
                              style={{
                                width: '100%',
                                minWidth: 0,
                                background: cardSurface,
                                border: `1px solid ${hairline}`,
                                borderRadius: '10px',
                                padding: '0.52rem 0.6rem 0.52rem 1.45rem',
                                color: textPrimary,
                                fontSize: '0.82rem',
                                fontFamily: 'Plus Jakarta Sans',
                                fontWeight: 700,
                                boxSizing: 'border-box',
                              }}
                            />
                          </div>

                          {serviceMenu.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveServiceRow(idx)}
                              style={{
                                width: '34px',
                                height: '34px',
                                borderRadius: '10px',
                                background: 'rgba(239, 68, 68, 0.1)',
                                border: '1px solid rgba(239, 68, 68, 0.25)',
                                color: '#ef4444',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                                flexShrink: 0,
                              }}
                              title="Remove service"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      ))
                    )}

                    <button
                      type="submit"
                      disabled={savingServicesMenu}
                      style={{
                        marginTop: '0.3rem',
                        background: 'linear-gradient(135deg, #f5b942 0%, #e0a32d 100%)',
                        color: '#0c0e14',
                        border: 'none',
                        borderRadius: '13px',
                        padding: '0.78rem 1.1rem',
                        fontFamily: 'Plus Jakarta Sans',
                        fontSize: '0.84rem',
                        fontWeight: 800,
                        cursor: savingServicesMenu ? 'wait' : 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.45rem',
                        boxShadow: '0 4px 14px rgba(245, 185, 66, 0.25)',
                      }}
                    >
                      <Check size={16} strokeWidth={2.5} />
                      <span>{savingServicesMenu ? 'Saving Service Prices…' : 'Save Services & Prices'}</span>
                    </button>
                  </form>
                </div>
              )}

              {/* ── TAB PANEL C: Portfolio Work & Lookbook ── */}
              {workspaceTab === 'lookbook' && (
                <div id="portfolio" style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <div style={{ width: '34px', height: '34px', borderRadius: '10px', background: isDark ? 'rgba(245, 185, 66, 0.14)' : 'rgba(245, 185, 66, 0.16)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: goldTextColor }}>
                        <BookOpen size={16} />
                      </div>
                      <div>
                        <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.05rem', fontWeight: 800, color: textPrimary, margin: 0 }}>
                          Portfolio Work &amp; Logbook
                        </h3>
                        <span style={{ fontSize: '0.72rem', color: textSecondary }}>
                          Document client styles, techniques &amp; lookbook showcase
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => navigateWithLoader('/expert/portfolio', 'Loading Studio Lookbook...')}
                      style={{
                        background: 'linear-gradient(135deg, #f5b942 0%, #e0a32d 100%)',
                        color: '#0c0e14',
                        border: 'none',
                        borderRadius: '50px',
                        padding: '0.44rem 0.92rem',
                        fontSize: '0.76rem',
                        fontFamily: 'Plus Jakarta Sans',
                        fontWeight: 800,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        boxShadow: '0 4px 12px rgba(245, 185, 66, 0.25)',
                      }}
                    >
                      <Plus size={14} /> Log Work Entry
                    </button>
                  </div>

                  {/* Controls Bar: Dual View Toggle + Service Filter Pills */}
                  <div
                    style={{
                      background: cardSurface,
                      borderRadius: '18px',
                      padding: '0.8rem 0.95rem',
                      border: `1px solid ${hairline}`,
                      boxShadow: cardShadow,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.7rem',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <div style={{ display: 'flex', background: innerSurface, padding: '4px', borderRadius: '11px', border: `1px solid ${hairline}` }}>
                        <button
                          type="button"
                          onClick={() => setPortfolioView('lookbook')}
                          style={{
                            background: portfolioView === 'lookbook' ? 'linear-gradient(135deg, #f5b942 0%, #e0a32d 100%)' : 'transparent',
                            color: portfolioView === 'lookbook' ? '#0c0e14' : textSecondary,
                            border: 'none',
                            borderRadius: '8px',
                            padding: '0.34rem 0.8rem',
                            fontFamily: 'Plus Jakarta Sans',
                            fontSize: '0.74rem',
                            fontWeight: portfolioView === 'lookbook' ? 800 : 600,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.32rem',
                          }}
                        >
                          <Camera size={12} /> Visual Lookbook
                        </button>
                        <button
                          type="button"
                          onClick={() => setPortfolioView('logbook')}
                          style={{
                            background: portfolioView === 'logbook' ? 'linear-gradient(135deg, #f5b942 0%, #e0a32d 100%)' : 'transparent',
                            color: portfolioView === 'logbook' ? '#0c0e14' : textSecondary,
                            border: 'none',
                            borderRadius: '8px',
                            padding: '0.34rem 0.8rem',
                            fontFamily: 'Plus Jakarta Sans',
                            fontSize: '0.74rem',
                            fontWeight: portfolioView === 'logbook' ? 800 : 600,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.32rem',
                          }}
                        >
                          <FileText size={12} /> Work Logbook ({portfolio.length})
                        </button>
                      </div>

                      <span style={{ fontSize: '0.72rem', color: textSecondary, fontWeight: 600 }}>
                        {portfolio.length} total logged {portfolio.length === 1 ? 'sample' : 'samples'}
                      </span>
                    </div>

                    {portfolioServices.length > 1 && (
                      <div style={{ display: 'flex', gap: '0.45rem', overflowX: 'auto', paddingBottom: '0.15rem', scrollbarWidth: 'none' }}>
                        {portfolioServices.map((svc) => {
                          const isActive = activePortfolioService === svc;
                          const count = svc === 'All'
                            ? portfolio.length
                            : portfolio.filter((p) => (p.service || 'General') === svc).length;

                          return (
                            <button
                              key={svc}
                              type="button"
                              onClick={() => setActivePortfolioService(svc)}
                              style={{
                                background: isActive ? 'linear-gradient(135deg, #f5b942 0%, #e0a32d 100%)' : innerSurface,
                                color: isActive ? '#0c0e14' : textSecondary,
                                border: `1px solid ${isActive ? goldColor : hairline}`,
                                borderRadius: '50px',
                                padding: '0.28rem 0.8rem',
                                fontFamily: 'Plus Jakarta Sans',
                                fontSize: '0.72rem',
                                fontWeight: isActive ? 800 : 600,
                                cursor: 'pointer',
                                whiteSpace: 'nowrap',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.32rem',
                                flexShrink: 0,
                              }}
                            >
                              <span>{svc}</span>
                              <span
                                style={{
                                  background: isActive ? 'rgba(12,14,20,0.2)' : (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)'),
                                  color: isActive ? '#0c0e14' : goldTextColor,
                                  padding: '0.06rem 0.38rem',
                                  borderRadius: '50px',
                                  fontSize: '0.64rem',
                                  fontWeight: 800,
                                }}
                              >
                                {count}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Content Rendering: Lookbook or Logbook */}
                  {(() => {
                    const displayedItems = activePortfolioService === 'All'
                      ? portfolio
                      : portfolio.filter((p) => (p.service || 'General') === activePortfolioService);

                    if (displayedItems.length === 0) {
                      return (
                        <div
                          style={{
                            background: cardSurface,
                            borderRadius: '22px',
                            padding: '2.5rem 1.25rem',
                            textAlign: 'center',
                            border: '1.5px dashed rgba(245, 185, 66, 0.35)',
                            boxShadow: cardShadow,
                          }}
                        >
                          <div style={{ width: '52px', height: '52px', borderRadius: '50%', background: 'rgba(245, 185, 66, 0.14)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: goldTextColor, marginBottom: '0.85rem' }}>
                            <BookOpen size={24} />
                          </div>
                          <h4 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.05rem', fontWeight: 800, color: textPrimary, margin: '0 0 0.35rem' }}>
                            No Work Logged {activePortfolioService !== 'All' ? `for "${activePortfolioService}"` : 'Yet'}
                          </h4>
                          <p style={{ fontSize: '0.8rem', color: textSecondary, maxWidth: '360px', margin: '0 auto 1.25rem', lineHeight: 1.45 }}>
                            Document client transformations, styling notes, duration, and photos to showcase your craft on your public profile.
                          </p>
                          <button
                            type="button"
                            onClick={() => navigateWithLoader('/expert/portfolio', 'Opening Lookbook Studio...')}
                            style={{
                              background: 'linear-gradient(135deg, #f5b942 0%, #e0a32d 100%)',
                              color: '#0c0e14',
                              border: 'none',
                              borderRadius: '50px',
                              padding: '0.62rem 1.3rem',
                              fontFamily: 'Plus Jakarta Sans',
                              fontSize: '0.82rem',
                              fontWeight: 800,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.4rem',
                              boxShadow: '0 4px 14px rgba(245, 185, 66, 0.25)',
                            }}
                          >
                            <Plus size={15} /> Log Your First Work Sample
                          </button>
                        </div>
                      );
                    }

                    if (portfolioView === 'lookbook') {
                      return (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: '0.75rem' }}>
                          <div
                            onClick={() => navigateWithLoader('/expert/portfolio', 'Opening Lookbook Studio...')}
                            style={{
                              aspectRatio: '1 / 1',
                              borderRadius: '16px',
                              border: '2px dashed rgba(245, 185, 66, 0.35)',
                              background: isDark ? 'rgba(245, 185, 66, 0.04)' : '#fffdf7',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              gap: '0.4rem',
                            }}
                          >
                            <div style={{ width: '34px', height: '34px', borderRadius: '50%', background: 'rgba(245, 185, 66, 0.16)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: goldTextColor }}>
                              <Plus size={18} />
                            </div>
                            <span style={{ fontSize: '0.72rem', color: goldTextColor, fontFamily: 'Plus Jakarta Sans', fontWeight: 800 }}>
                              Log Work
                            </span>
                          </div>

                          {displayedItems.map((item, idx) => {
                            const imgUrl = item.imageUrl || item.url || '';
                            return (
                              <div
                                key={item._id || idx}
                                style={{
                                  aspectRatio: '1 / 1',
                                  borderRadius: '16px',
                                  overflow: 'hidden',
                                  position: 'relative',
                                  border: `1px solid ${hairline}`,
                                  background: innerSurface,
                                  cursor: 'pointer',
                                  boxShadow: cardShadow,
                                }}
                                onClick={() => setSelectedLogDetail(item)}
                              >
                                <img
                                  src={imgUrl}
                                  alt={item.title || 'Work sample'}
                                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                                  loading="lazy"
                                />
                                <div
                                  style={{
                                    position: 'absolute',
                                    top: '6px',
                                    left: '6px',
                                    background: 'rgba(12, 14, 20, 0.75)',
                                    backdropFilter: 'blur(6px)',
                                    border: '1px solid rgba(255,255,255,0.15)',
                                    color: goldColor,
                                    fontSize: '0.62rem',
                                    fontWeight: 800,
                                    padding: '0.15rem 0.45rem',
                                    borderRadius: '50px',
                                    fontFamily: 'Plus Jakarta Sans',
                                    maxWidth: '75%',
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                  }}
                                >
                                  {item.service || 'General'}
                                </div>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handlePortfolioDelete(item._id);
                                  }}
                                  disabled={deletingPortfolioId === item._id}
                                  style={{
                                    position: 'absolute',
                                    top: '6px',
                                    right: '6px',
                                    width: '26px',
                                    height: '26px',
                                    borderRadius: '50%',
                                    background: deletingPortfolioId === item._id ? 'rgba(0,0,0,0.8)' : 'rgba(239,68,68,0.88)',
                                    border: 'none',
                                    color: '#ffffff',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    cursor: deletingPortfolioId === item._id ? 'not-allowed' : 'pointer',
                                    zIndex: 2,
                                  }}
                                >
                                  {deletingPortfolioId === item._id ? (
                                    <div style={{ width: '12px', height: '12px', borderRadius: '50%', border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', animation: 'spin 0.7s linear infinite' }} />
                                  ) : (
                                    <X size={13} />
                                  )}
                                </button>
                                <div
                                  style={{
                                    position: 'absolute',
                                    bottom: 0,
                                    left: 0,
                                    right: 0,
                                    padding: '1.25rem 0.5rem 0.45rem',
                                    background: 'linear-gradient(to top, rgba(12,14,20,0.94) 0%, rgba(12,14,20,0.58) 60%, transparent 100%)',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '0.15rem',
                                  }}
                                >
                                  <span style={{ color: '#ffffff', fontSize: '0.72rem', fontFamily: 'Plus Jakarta Sans', fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    {item.title || 'Client Transformation'}
                                  </span>
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.2rem' }}>
                                    <span style={{ color: '#cbd5e1', fontSize: '0.62rem' }}>
                                      {item.duration || (item.createdAt ? new Date(item.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'Logged')}
                                    </span>
                                    {item.price && (
                                      <span style={{ color: goldColor, fontSize: '0.64rem', fontWeight: 800 }}>
                                        {item.price.startsWith('₦') ? item.price : `₦${item.price}`}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    }

                    return (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        {displayedItems.map((item, idx) => {
                          const imgUrl = item.imageUrl || item.url || '';
                          const formattedDate = item.createdAt
                            ? new Date(item.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
                            : 'Recent Entry';

                          return (
                            <div
                              key={item._id || idx}
                              style={{
                                background: cardSurface,
                                borderRadius: '18px',
                                border: `1px solid ${hairline}`,
                                padding: '0.95rem',
                                display: 'flex',
                                gap: '0.9rem',
                                alignItems: 'center',
                                boxShadow: cardShadow,
                              }}
                            >
                              <div
                                onClick={() => setSelectedLogDetail(item)}
                                style={{
                                  width: '70px',
                                  height: '70px',
                                  borderRadius: '12px',
                                  overflow: 'hidden',
                                  flexShrink: 0,
                                  cursor: 'pointer',
                                  border: `1px solid ${hairline}`,
                                  background: innerSurface,
                                }}
                              >
                                <img src={imgUrl} alt={item.title || 'Work'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} loading="lazy" />
                              </div>

                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.2rem' }}>
                                  <span style={{ background: isDark ? 'rgba(245, 185, 66, 0.14)' : 'rgba(245, 185, 66, 0.16)', color: goldTextColor, fontSize: '0.64rem', fontWeight: 800, padding: '0.12rem 0.48rem', borderRadius: '50px', fontFamily: 'Plus Jakarta Sans' }}>
                                    {item.service || 'General'}
                                  </span>
                                  <span style={{ fontSize: '0.68rem', color: textSecondary }}>• {formattedDate}</span>
                                </div>
                                <h4 onClick={() => setSelectedLogDetail(item)} style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.92rem', fontWeight: 800, color: textPrimary, margin: '0 0 0.2rem', cursor: 'pointer', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                  {item.title || 'Client Transformation'}
                                </h4>
                                {item.clientNote || item.description ? (
                                  <p style={{ fontSize: '0.75rem', color: textSecondary, margin: '0 0 0.3rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontStyle: 'italic' }}>
                                    &quot;{item.clientNote || item.description}&quot;
                                  </p>
                                ) : null}
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', fontSize: '0.7rem', color: textSecondary }}>
                                  {item.duration && <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}><Clock size={11} color={goldTextColor} /> {item.duration}</span>}
                                  {item.price && <span style={{ color: goldTextColor, fontWeight: 800 }}>{item.price.startsWith('₦') ? item.price : `₦${item.price}`}</span>}
                                </div>
                              </div>

                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                                <button
                                  type="button"
                                  onClick={() => setSelectedLogDetail(item)}
                                  style={{ background: innerSurface, border: `1px solid ${hairline}`, color: goldTextColor, width: '32px', height: '32px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                                  title="View Full Log"
                                >
                                  <Eye size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handlePortfolioDelete(item._id)}
                                  disabled={deletingPortfolioId === item._id}
                                  style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.25)', color: '#ef4444', width: '32px', height: '32px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: deletingPortfolioId === item._id ? 'not-allowed' : 'pointer' }}
                                  title="Delete Entry"
                                >
                                  {deletingPortfolioId === item._id ? (
                                    <div style={{ width: '12px', height: '12px', borderRadius: '50%', border: '2px solid rgba(239,68,68,0.3)', borderTopColor: '#ef4444', animation: 'spin 0.7s linear infinite' }} />
                                  ) : (
                                    <Trash2 size={13} />
                                  )}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              )}
            </>
          );
        })()}

      </div >

  {/* ── MODALS & DRAWERS ── */ }

{/* Add Work to Lookbook & Portfolio Modal */ }
{
  showAddWorkModal && (
    <PopupModal
      isOpen={showAddWorkModal}
      onClose={() => {
        if (!uploadingPortfolio) setShowAddWorkModal(false);
      }}
      title="Log Client Work & Lookbook"
    >
      <form onSubmit={handleSaveWorkLog} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <p style={{ color: '#94a3b8', fontSize: '0.82rem', margin: 0, lineHeight: 1.4 }}>
          Document client styles, styling duration, technique notes, and publish directly to your lookbook showcase.
        </p>

        {/* Photo Selection / Preview Area */}
        <div>
          <label style={{ fontSize: '0.78rem', color: '#94a3b8', fontWeight: 600, display: 'block', marginBottom: '0.35rem' }}>
            Work Photo <span style={{ color: '#ef4444' }}>*</span>
          </label>

          {workForm.imagePreview ? (
            <div style={{ position: 'relative', width: '100%', height: '180px', borderRadius: '14px', overflow: 'hidden', border: '1px solid rgba(255,255,255,0.12)' }}>
              <img
                src={workForm.imagePreview}
                alt="Preview"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
              <label
                style={{
                  position: 'absolute',
                  bottom: '8px',
                  right: '8px',
                  background: 'rgba(12, 14, 20, 0.85)',
                  backdropFilter: 'blur(6px)',
                  color: '#f5b942',
                  border: '1px solid rgba(245, 185, 66, 0.35)',
                  padding: '0.3rem 0.65rem',
                  borderRadius: '50px',
                  fontSize: '0.72rem',
                  fontFamily: 'Plus Jakarta Sans',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                }}
              >
                <Camera size={12} /> Change Photo
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleWorkImageSelect}
                  style={{ display: 'none' }}
                  disabled={uploadingPortfolio}
                />
              </label>
            </div>
          ) : (
            <label
              style={{
                width: '100%',
                height: '140px',
                borderRadius: '14px',
                border: '2px dashed rgba(245, 185, 66, 0.35)',
                background: 'rgba(245, 185, 66, 0.04)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                gap: '0.45rem',
                transition: 'all 0.2s ease',
              }}
            >
              <div style={{ width: '38px', height: '38px', borderRadius: '50%', background: 'rgba(245, 185, 66, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#f5b942' }}>
                <Camera size={20} />
              </div>
              <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.82rem', fontWeight: 800, color: '#f5b942' }}>
                Select / Take Work Photo
              </span>
              <span style={{ fontSize: '0.68rem', color: '#64748b' }}>
                PNG, JPG, WEBP up to 10MB
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handleWorkImageSelect}
                style={{ display: 'none' }}
                disabled={uploadingPortfolio}
              />
            </label>
          )}
        </div>

        {/* Style / Work Title */}
        <div>
          <label style={{ fontSize: '0.78rem', color: '#94a3b8', fontWeight: 600, display: 'block', marginBottom: '0.35rem' }}>
            Style / Transformation Title <span style={{ color: '#ef4444' }}>*</span>
          </label>
          <input
            type="text"
            placeholder="e.g. Bohemian Knotless Braids, Razor Fade & Beard Sculpt"
            value={workForm.title}
            onChange={(e) => setWorkForm((p) => ({ ...p, title: e.target.value }))}
            style={{
              width: '100%',
              background: 'var(--color-surface, #ffffff)',
              border: '1px solid var(--color-border, rgba(255, 255, 255, 0.1))',
              borderRadius: '12px',
              padding: '0.75rem 0.85rem',
              minHeight: '46px',
              boxSizing: 'border-box',
              color: 'var(--color-text-primary, #ffffff)',
              fontFamily: 'Plus Jakarta Sans',
              fontSize: '16px',
              outline: 'none',
            }}
            required
          />

          {/* Quick Suggestion Chips */}
          <div style={{ display: 'flex', gap: '0.45rem', overflowX: 'auto', marginTop: '0.5rem', scrollbarWidth: 'none' }}>
            {['Silk Press & Steam', 'Skin Fade + Beard', 'Knotless Braids', 'Russian Almond Gel', 'Soft Glam Makeup'].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setWorkForm((p) => ({ ...p, title: chip }))}
                style={{
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  color: '#94a3b8',
                  fontSize: '0.72rem',
                  padding: '0.35rem 0.75rem',
                  minHeight: '34px',
                  borderRadius: '50px',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  touchAction: 'manipulation',
                  WebkitTapHighlightColor: 'transparent',
                }}
              >
                {chip}
              </button>
            ))}
          </div>
        </div>

        {/* Service Category Selection */}
        <div>
          <label style={{ fontSize: '0.78rem', color: '#94a3b8', fontWeight: 600, display: 'block', marginBottom: '0.35rem' }}>
            Service Category <span style={{ color: '#ef4444' }}>*</span>
          </label>
          <select
            value={workForm.service}
            onChange={(e) => setWorkForm((p) => ({ ...p, service: e.target.value }))}
            style={{
              width: '100%',
              background: 'var(--color-surface, #ffffff)',
              border: '1px solid var(--color-border, rgba(255, 255, 255, 0.1))',
              borderRadius: '12px',
              padding: '0.75rem 0.85rem',
              minHeight: '46px',
              boxSizing: 'border-box',
              color: 'var(--color-text-primary, #ffffff)',
              fontFamily: 'Plus Jakarta Sans',
              fontSize: '16px',
              outline: 'none',
            }}
          >
            {portfolioServices.filter((s) => s !== 'All').map((svc) => (
              <option key={svc} value={svc} style={{ background: isDark ? '#151822' : '#ffffff', color: isDark ? '#ffffff' : '#0F172A' }}>
                {svc}
              </option>
            ))}
            <option value="General" style={{ background: isDark ? '#151822' : '#ffffff', color: isDark ? '#ffffff' : '#0F172A' }}>
              General / Bespoke Styling
            </option>
          </select>
        </div>

        {/* Row: Duration & Price */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
          <div>
            <label style={{ fontSize: '0.78rem', color: '#94a3b8', fontWeight: 600, display: 'block', marginBottom: '0.35rem' }}>
              Duration
            </label>
            <input
              type="text"
              placeholder="e.g. 2 hrs, 45 mins"
              value={workForm.duration}
              onChange={(e) => setWorkForm((p) => ({ ...p, duration: e.target.value }))}
              style={{
                width: '100%',
                background: 'var(--color-surface, #ffffff)',
                border: '1px solid var(--color-border, rgba(255, 255, 255, 0.1))',
                borderRadius: '12px',
                padding: '0.75rem 0.85rem',
                minHeight: '46px',
                boxSizing: 'border-box',
                color: 'var(--color-text-primary, #ffffff)',
                fontFamily: 'Plus Jakarta Sans',
                fontSize: '16px',
                outline: 'none',
              }}
            />
          </div>

          <div>
            <label style={{ fontSize: '0.78rem', color: '#94a3b8', fontWeight: 600, display: 'block', marginBottom: '0.35rem' }}>
              Fee / Value (₦)
            </label>
            <input
              type="text"
              placeholder="e.g. ₦25,000"
              value={workForm.price}
              onChange={(e) => setWorkForm((p) => ({ ...p, price: e.target.value }))}
              style={{
                width: '100%',
                background: 'var(--color-surface, #ffffff)',
                border: '1px solid var(--color-border, rgba(255, 255, 255, 0.1))',
                borderRadius: '12px',
                padding: '0.75rem 0.85rem',
                minHeight: '46px',
                boxSizing: 'border-box',
                color: 'var(--color-text-primary, #ffffff)',
                fontFamily: 'Plus Jakarta Sans',
                fontSize: '16px',
                outline: 'none',
              }}
            />
          </div>
        </div>

        {/* Client & Technique Notes */}
        <div>
          <label style={{ fontSize: '0.78rem', color: '#94a3b8', fontWeight: 600, display: 'block', marginBottom: '0.35rem' }}>
            Technique, Products & Client Notes (Optional)
          </label>
          <textarea
            rows={3}
            placeholder="e.g. Used botanical scalp butter, straight razor finish. Client requested mid-back length with curly blonde ends."
            value={workForm.clientNote}
            onChange={(e) => setWorkForm((p) => ({ ...p, clientNote: e.target.value }))}
            style={{
              width: '100%',
              background: 'var(--color-surface, #ffffff)',
              border: '1px solid var(--color-border, rgba(255, 255, 255, 0.1))',
              borderRadius: '12px',
              padding: '0.75rem 0.85rem',
              color: 'var(--color-text-primary, #ffffff)',
              fontFamily: 'Plus Jakarta Sans',
              fontSize: '16px',
              boxSizing: 'border-box',
              outline: 'none',
              resize: 'none',
              lineHeight: 1.4,
            }}
          />
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={uploadingPortfolio}
          style={{
            background: 'linear-gradient(135deg, #f5b942 0%, #e0a32d 100%)',
            color: '#0c0e14',
            border: 'none',
            borderRadius: '14px',
            padding: '0.85rem',
            minHeight: '48px',
            fontFamily: 'Plus Jakarta Sans',
            fontSize: '0.94rem',
            fontWeight: 800,
            cursor: uploadingPortfolio ? 'not-allowed' : 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.45rem',
            boxShadow: '0 4px 15px rgba(245, 185, 66, 0.3)',
            marginTop: '0.5rem',
            touchAction: 'manipulation',
            WebkitTapHighlightColor: 'transparent',
          }}
        >
          {uploadingPortfolio ? (
            <>
              <div style={{ width: '18px', height: '18px', borderRadius: '50%', border: '2px solid rgba(12,14,20,0.3)', borderTopColor: '#0c0e14', animation: 'spin 0.7s linear infinite' }} />
              <span>Uploading & Publishing Work…</span>
            </>
          ) : (
            <>
              <Sparkles size={16} /> Save to Lookbook & Portfolio
            </>
          )}
        </button>
      </form>
    </PopupModal>
  )
}

{/* 6. Work Log Detail & Lightbox Modal */ }
{
  selectedLogDetail && (
    <PopupModal
      isOpen={!!selectedLogDetail}
      onClose={() => setSelectedLogDetail(null)}
      title={selectedLogDetail.title || 'Work Log Detail'}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {/* Full Preview Image */}
        <div
          style={{
            width: '100%',
            maxHeight: '300px',
            borderRadius: '16px',
            overflow: 'hidden',
            border: isDark ? '1px solid rgba(255, 255, 255, 0.1)' : '1px solid rgba(0, 0, 0, 0.08)',
            background: isDark ? '#10131b' : '#f8fafd',
          }}
        >
          <img
            src={selectedLogDetail.imageUrl || selectedLogDetail.url}
            alt={selectedLogDetail.title || 'Work detail'}
            style={{ width: '100%', height: '100%', maxHeight: '300px', objectFit: 'contain', display: 'block' }}
          />
        </div>

        {/* Title & Service Badges */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.4rem', flexWrap: 'wrap' }}>
            <span
              style={{
                background: 'rgba(245, 185, 66, 0.15)',
                color: '#f5b942',
                border: '1px solid rgba(245, 185, 66, 0.35)',
                borderRadius: '50px',
                padding: '0.15rem 0.6rem',
                fontSize: '0.72rem',
                fontFamily: 'Plus Jakarta Sans',
                fontWeight: 800,
              }}
            >
              {selectedLogDetail.service || 'General'}
            </span>
            <span style={{ fontSize: '0.74rem', color: '#64748b' }}>
              Logged {selectedLogDetail.createdAt ? new Date(selectedLogDetail.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : 'Recently'}
            </span>
          </div>

          <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.15rem', fontWeight: 800, color: 'var(--color-text-primary, #ffffff)', margin: 0 }}>
            {selectedLogDetail.title || 'Client Transformation'}
          </h3>
        </div>

        {/* Duration & Fee Pills */}
        {(selectedLogDetail.duration || selectedLogDetail.price) && (
          <div style={{ display: 'flex', gap: '0.75rem', background: 'var(--color-card-surface, #151822)', padding: '0.65rem 0.85rem', borderRadius: '12px', border: '1px solid var(--color-border, rgba(255,255,255,0.06))' }}>
            {selectedLogDetail.duration && (
              <div>
                <div style={{ fontSize: '0.66rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Duration</div>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--color-text-primary, #ffffff)', fontFamily: 'Plus Jakarta Sans' }}>{selectedLogDetail.duration}</div>
              </div>
            )}
            {selectedLogDetail.price && (
              <div style={{ marginLeft: selectedLogDetail.duration ? 'auto' : 0 }}>
                <div style={{ fontSize: '0.66rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Fee / Price</div>
                <div style={{ fontSize: '0.92rem', fontWeight: 900, color: '#f5b942', fontFamily: 'Plus Jakarta Sans' }}>
                  {selectedLogDetail.price.startsWith('₦') ? selectedLogDetail.price : `₦${selectedLogDetail.price}`}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Client & Technique Notes */}
        {(selectedLogDetail.clientNote || selectedLogDetail.description) && (
          <div style={{ background: 'rgba(255, 255, 255, 0.03)', borderRadius: '12px', padding: '0.85rem', border: '1px solid rgba(255,255,255,0.06)' }}>
            <div style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 700, marginBottom: '0.25rem' }}>
              Styling Notes & Technique
            </div>
            <p style={{ margin: 0, fontSize: '0.82rem', color: '#cbd5e1', lineHeight: 1.4, fontStyle: 'italic' }}>
              "{selectedLogDetail.clientNote || selectedLogDetail.description}"
            </p>
          </div>
        )}

        {/* Actions: Delete or Close */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', marginTop: '0.5rem' }}>
          <button
            type="button"
            onClick={() => handlePortfolioDelete(selectedLogDetail._id)}
            disabled={deletingPortfolioId === selectedLogDetail._id}
            style={{
              background: 'rgba(239, 68, 68, 0.12)',
              color: '#ef4444',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              borderRadius: '12px',
              padding: '0.65rem 1rem',
              fontFamily: 'Plus Jakarta Sans',
              fontSize: '0.82rem',
              fontWeight: 700,
              cursor: deletingPortfolioId === selectedLogDetail._id ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
            }}
          >
            <Trash2 size={14} /> Remove Entry
          </button>

          <button
            type="button"
            onClick={() => setSelectedLogDetail(null)}
            style={{
              background: 'var(--color-surface-hover, #1c202d)',
              color: 'var(--color-text-primary, #ffffff)',
              border: '1px solid var(--color-border, rgba(255, 255, 255, 0.12))',
              borderRadius: '12px',
              padding: '0.65rem 1.25rem',
              fontFamily: 'Plus Jakarta Sans',
              fontSize: '0.82rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Done
          </button>
        </div>
      </div>
    </PopupModal>
  )
}

{/* ── Booking Chat Sheet (Expert <-> Customer, paid bookings only) ── */ }
<BookingChatSheet
  booking={chatBooking}
  currentUserEmail={user?.email}
  viewerRole="specialist"
  isOpen={!!chatBooking}
  onClose={() => setChatBooking(null)}
/>

<StyleCornerLoadingOverlay
  visible={navLoading.visible}
  label="StyleCorner"
  sublabel={navLoading.sublabel}
  durationMs={1400}
/>

    </PageContainer >
  );
};

export default ExpertDashboard;
