import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Shield,
  ShoppingBag,
  Calendar,
  Users,
  DollarSign,
  TrendingUp,
  CheckCircle,
  Clock,
  Truck,
  XCircle,
  RefreshCw,
  LogOut,
  Search,
  Sparkles,
  Package,
  Home,
  BarChart3,
  Eye,
  ChevronRight,
  Menu,
  X,
  Trash2,
  AlertTriangle,
  UserCheck,
  Tag,
  Plus,
  Edit3,
  Star,
  Upload,
  MessageSquare,
  Send,
  Bell,
  Download,
  Phone,
  CreditCard,
  Copy,
  Check,
  Printer,
  ExternalLink,
  QrCode,
  Video,
  Play,
  Film,
  Image as ImageIcon,
  KeyRound,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { uploadToCloudinary } from '../services/cloudinary';
import { StatusBadge } from '../components/common/StatusBadge';
import { Avatar } from '../components/common/Avatar';
import { OrderTrackingSheet } from '../components/store/OrderTrackingSheet';
import { NotificationSheet } from '../components/common/NotificationSheet';
import { exportOrdersToCSV, exportBookingsToCSV } from '../utils/exportUtils';
import { QrWorldSvg, QrRecruitSvg } from '../components/common/QrCodeSvgs';
import { CheckInScannerModal } from '../components/booking/CheckInScannerModal';
import { VideoAdsStudio, DEFAULT_AD_VIDEOS } from '../components/admin/VideoAdsStudio';
import { downloadElementAsImage } from '../utils/flyerPdfExport';

export const AdminDashboard = () => {
  const navigate = useNavigate();
  const { user, logout, showToast } = useAuth();

  const [activeTab, setActiveTab] = useState('orders'); // 'orders' | 'messages' | 'bookings' | 'users' | 'products' | 'payouts'
  const [bookings, setBookings] = useState([]);
  const [orders, setOrders] = useState([]);
  const [usersList, setUsersList] = useState([]);
  const [productsList, setProductsList] = useState([]);
  const [withdrawalsList, setWithdrawalsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [showAdminCheckInDesk, setShowAdminCheckInDesk] = useState(false);

  // Filters & Modals
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [bookingStatusFilter, setBookingStatusFilter] = useState('all');
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [payoutStatusFilter, setPayoutStatusFilter] = useState('all');
  const [datePeriodFilter, setDatePeriodFilter] = useState('all'); // 'all' | 'today' | 'week' | 'month'
  const [searchQuery, setSearchQuery] = useState('');
  
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [selectedOrderForTracking, setSelectedOrderForTracking] = useState(null);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [userToDelete, setUserToDelete] = useState(null);
  const [grantingAccessId, setGrantingAccessId] = useState(null);
  const [grantingCoraId, setGrantingCoraId] = useState(null);
  const [secretAccessUnlocked, setSecretAccessUnlocked] = useState(() => {
    try {
      return sessionStorage.getItem('sc_admin_secret_access') === '1';
    } catch {
      return false;
    }
  });
  const secretTapStateRef = useRef({ count: 0, timer: null });

  const toggleSecretAccessMode = (forceState) => {
    setSecretAccessUnlocked((prev) => {
      const next = typeof forceState === 'boolean' ? forceState : !prev;
      try {
        if (next) sessionStorage.setItem('sc_admin_secret_access', '1');
        else sessionStorage.removeItem('sc_admin_secret_access');
      } catch (_) {}
      showToast(next ? 'Unlocked manual access override' : 'Hidden access override locked', 'info');
      return next;
    });
  };

  const handleSecretTapTrigger = () => {
    const s = secretTapStateRef.current;
    s.count += 1;
    if (s.timer) clearTimeout(s.timer);
    if (s.count >= 5) {
      s.count = 0;
      s.timer = null;
      toggleSecretAccessMode();
      return;
    }
    s.timer = setTimeout(() => {
      s.count = 0;
      s.timer = null;
    }, 2200);
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        toggleSecretAccessMode();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleToggleManualAccess = async (targetUser, grant) => {
    if (!targetUser?._id || grantingAccessId) return;
    setGrantingAccessId(targetUser._id);
    try {
      const res = await api.setAdminUserManualAccess(targetUser._id, grant);
      if (res?.user) {
        setUsersList((prev) => prev.map((item) => (item._id === targetUser._id ? res.user : item)));
      }
      showToast(res?.message || (grant ? 'Access granted!' : 'Access revoked.'), 'success');
    } catch (err) {
      showToast(err.message || 'Failed to update access', 'error');
    } finally {
      setGrantingAccessId(null);
    }
  };

  const handleToggleManualCora = async (targetUser, grant) => {
    if (!targetUser?._id || grantingCoraId) return;
    setGrantingCoraId(targetUser._id);
    try {
      const res = await api.setAdminUserCoraAccess(targetUser._id, grant, 30);
      if (res?.user) {
        setUsersList((prev) => prev.map((item) => (item._id === targetUser._id ? res.user : item)));
      }
      showToast(res?.message || (grant ? 'CORA activated for 30 days!' : 'CORA access revoked.'), 'success');
    } catch (err) {
      showToast(err.message || 'Failed to update CORA access', 'error');
    } finally {
      setGrantingCoraId(null);
    }
  };
  const [rejectionModalWithdrawal, setRejectionModalWithdrawal] = useState(null);
  const [rejectionReasonInput, setRejectionReasonInput] = useState('');
  const [copiedWithdrawalId, setCopiedWithdrawalId] = useState(null);
  const [marketingFilter, setMarketingFilter] = useState('all');
  const [videoCategoryFilter, setVideoCategoryFilter] = useState('all');
  const [generatingVideo, setGeneratingVideo] = useState(false);
  const [customVideoPrompt, setCustomVideoPrompt] = useState('');
  const [videoFormat, setVideoFormat] = useState('9:16');
  const [selectedVideoToPlay, setSelectedVideoToPlay] = useState(null);
  const [downloadingVideoId, setDownloadingVideoId] = useState(null);
  const [adVideos, setAdVideos] = useState(DEFAULT_AD_VIDEOS); // 5 real ads: 2 voice + 3 music
  const [copiedMarketingUrl, setCopiedMarketingUrl] = useState(null);
  const [activeBannerModal, setActiveBannerModal] = useState(null); // 'billboard' | 'portrait' | 'recruit' | null
  const bannerModalRef = useRef(null);
  const exportBillboardRef = useRef(null);
  const exportStreetRef = useRef(null);
  const exportRecruitRef = useRef(null);

  const handleDownloadBannerPng = async (type) => {
    try {
      showToast('Rendering official high-definition PNG...', 'info');

      // 1. If modal is open, export from active modal
      if (activeBannerModal && bannerModalRef.current) {
        const filename = `StyleCorner_${(activeBannerModal || 'flyer').toUpperCase()}_Banner.png`;
        await downloadElementAsImage(bannerModalRef.current, filename);
        showToast('Official PNG downloaded!', 'success');
        return;
      }

      // 2. Direct offscreen reference export
      const targetRef = type === 'billboard' ? exportBillboardRef.current
        : type === 'street' ? exportStreetRef.current
        : type === 'recruit' ? exportRecruitRef.current
        : null;

      if (targetRef) {
        const filename = `StyleCorner_${(type || 'flyer').toUpperCase()}_Banner.png`;
        await downloadElementAsImage(targetRef, filename);
        showToast('Official PNG downloaded!', 'success');
        return;
      }

      if (type === 'all') {
        let count = 0;
        if (exportBillboardRef.current) {
          await downloadElementAsImage(exportBillboardRef.current, 'StyleCorner_BILLBOARD_Banner.png');
          count++;
          await new Promise(r => setTimeout(r, 600));
        }
        if (exportStreetRef.current) {
          await downloadElementAsImage(exportStreetRef.current, 'StyleCorner_STREET_Flyer.png');
          count++;
          await new Promise(r => setTimeout(r, 600));
        }
        if (exportRecruitRef.current) {
          await downloadElementAsImage(exportRecruitRef.current, 'StyleCorner_RECRUITMENT_Poster.png');
          count++;
        }
        if (count > 0) {
          showToast('All 3 flyer PNGs downloaded!', 'success');
          return;
        }
      }

      window.open(`/billboard-flyers?design=${type || 'all'}&download=png`, '_blank');
    } catch (err) {
      console.warn('PNG export fallback to viewer:', err);
      window.open(`/billboard-flyers?design=${type || 'all'}`, '_blank');
    }
  };

  // Product Modals State
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productToDelete, setProductToDelete] = useState(null);
  const [uploadingProductImage, setUploadingProductImage] = useState(false);
  const [uploadingSecondaryImage, setUploadingSecondaryImage] = useState(false);
  const [productForm, setProductForm] = useState({
    title: '',
    price: '',
    rating: 4.8,
    desc: '',
    badge: '',
    image: '',
  });

  // Mobile sidebar state
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  // Notification Sheet & Inquiries Reply State
  const [showNotificationSheet, setShowNotificationSheet] = useState(false);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [replyInputMap, setReplyInputMap] = useState({});
  const [sendingReplyId, setSendingReplyId] = useState(null);

  const fetchUnreadNotifs = async () => {
    try {
      const data = await api.getNotifications();
      setUnreadNotifCount(data.unreadCount || 0);
    } catch (e) {}
  };

  useEffect(() => {
    fetchUnreadNotifs();
    const timer = setInterval(fetchUnreadNotifs, 20000);
    return () => clearInterval(timer);
  }, []);

  const handleSendAdminReply = async (orderId) => {
    const text = (replyInputMap[orderId] || '').trim();
    if (!text) return;
    setSendingReplyId(orderId);
    try {
      const updatedOrder = await api.addOrderMessage(orderId, text);
      setOrders(prev => prev.map(o => o._id === orderId ? updatedOrder : o));
      setReplyInputMap(prev => ({ ...prev, [orderId]: '' }));
      showToast('Reply sent and customer notified in real-time!', 'success');
      fetchUnreadNotifs();
    } catch (err) {
      showToast(err.message || 'Failed to send reply', 'error');
    } finally {
      setSendingReplyId(null);
    }
  };

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (!mobile) setIsMobileOpen(false);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    fetchAdminData();
  }, []);

  // Force Light Mode strictly on Admin Dashboard regardless of user theme preference
  useEffect(() => {
    const html = document.documentElement;
    const prevTheme = html.getAttribute('data-theme') || 'light';
    const prevBg = html.style.backgroundColor;
    html.setAttribute('data-theme', 'light');
    html.style.backgroundColor = '#f4f6fb';
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    const prevMeta = metaTheme ? metaTheme.getAttribute('content') : null;
    if (metaTheme) metaTheme.setAttribute('content', '#f4f6fb');
    return () => {
      const saved = localStorage.getItem('style_corner_theme') || prevTheme || 'light';
      html.setAttribute('data-theme', saved);
      html.style.backgroundColor = prevBg || (saved === 'dark' ? '#07080b' : '#ffffff');
      if (metaTheme && prevMeta !== null) {
        metaTheme.setAttribute('content', saved === 'dark' ? '#0c0e14' : '#f8f9fc');
      }
    };
  }, []);

  const fetchAdminData = async () => {
    setLoading(true);
    try {
      const [bookingsData, ordersData, usersData, productsData, withdrawalsData] = await Promise.all([
        api.getBookings().catch(() => []),
        api.getOrders().catch(() => []),
        api.getAdminUsers().catch(() => []),
        api.getProducts().catch(() => []),
        api.getAdminWithdrawals().catch(() => []),
      ]);
      setBookings(Array.isArray(bookingsData) ? bookingsData : []);
      setOrders(Array.isArray(ordersData) ? ordersData : []);
      setUsersList(Array.isArray(usersData) ? usersData : []);
      setProductsList(Array.isArray(productsData) ? productsData : []);
      setWithdrawalsList(Array.isArray(withdrawalsData) ? withdrawalsData : []);
    } catch (err) {
      showToast('Failed to load admin data', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateOrderStatus = async (orderId, newStatus, e) => {
    if (e) e.stopPropagation();
    setUpdatingId(orderId);
    try {
      await api.updateOrderStatus(orderId, { status: newStatus });
      setOrders(prev => prev.map(o => o._id === orderId ? { ...o, status: newStatus } : o));
      if (selectedOrder?._id === orderId) setSelectedOrder(prev => ({ ...prev, status: newStatus }));
      showToast(`Order marked as ${newStatus}`, 'success');
    } catch (err) {
      showToast(err.message || 'Failed to update order', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleUpdateBookingStatus = async (bookingId, newStatus, e) => {
    if (e) e.stopPropagation();
    setUpdatingId(bookingId);
    try {
      await api.updateBookingStatus(bookingId, { status: newStatus });
      setBookings(prev => prev.map(b => b._id === bookingId ? { ...b, status: newStatus } : b));
      if (selectedBooking?._id === bookingId) setSelectedBooking(prev => ({ ...prev, status: newStatus }));
      showToast(`Booking marked as ${newStatus}`, 'success');
    } catch (err) {
      showToast(err.message || 'Failed to update booking', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDeleteUserAccount = async (targetUser) => {
    if (!targetUser?._id) return;
    setUpdatingId(targetUser._id);
    try {
      await api.deleteAdminUser(targetUser._id);
      setUsersList(prev => prev.filter(u => u._id !== targetUser._id));
      setUserToDelete(null);
      showToast(`Account for ${targetUser.firstname || targetUser.email} deleted`, 'success');
    } catch (err) {
      showToast(err.message || 'Failed to delete user account', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  // Payout / Withdrawal Actions
  const handleSettlePayout = async (withdrawalId) => {
    setUpdatingId(withdrawalId);
    try {
      await api.updateWithdrawalStatus(withdrawalId, { status: 'completed' });
      setWithdrawalsList(prev => prev.map(w => w._id === withdrawalId ? { ...w, status: 'completed', settledAt: new Date() } : w));
      showToast('Payout marked as settled & transferred!', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to settle payout', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmRejectPayout = async () => {
    if (!rejectionModalWithdrawal) return;
    const withdrawalId = rejectionModalWithdrawal._id;
    setUpdatingId(withdrawalId);
    try {
      await api.updateWithdrawalStatus(withdrawalId, {
        status: 'rejected',
        rejectionReason: rejectionReasonInput.trim() || 'Declined by administrator'
      });
      setWithdrawalsList(prev => prev.map(w => w._id === withdrawalId ? {
        ...w,
        status: 'rejected',
        rejectionReason: rejectionReasonInput.trim() || 'Declined by administrator'
      } : w));
      setRejectionModalWithdrawal(null);
      setRejectionReasonInput('');
      showToast('Payout request declined and funds refunded to expert wallet.', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to decline payout', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCopyBankDetails = (w) => {
    const text = `Bank: ${w.bankName}\nAccount Number: ${w.accountNumber}\nAccount Name: ${w.accountName}\nAmount: ₦${Number(w.amount).toLocaleString()}\nReference: ${w.reference}`;
    navigator.clipboard.writeText(text);
    setCopiedWithdrawalId(w._id);
    showToast('Bank details copied to clipboard!', 'success');
    setTimeout(() => setCopiedWithdrawalId(null), 2500);
  };

  // Product Actions
  const handleOpenAddProduct = () => {
    setEditingProduct(null);
    setProductForm({
      title: '',
      price: '',
      rating: 4.8,
      desc: '',
      badge: '',
      image: '',
      secondaryImage: '',
    });
    setShowProductModal(true);
  };

  const handleOpenEditProduct = (prod) => {
    setEditingProduct(prod);
    setProductForm({
      title: prod.title || '',
      price: prod.price !== undefined ? prod.price : '',
      rating: prod.rating || 4.8,
      desc: prod.desc || '',
      badge: prod.badge || '',
      image: prod.image || '',
      secondaryImage: prod.secondaryImage || '',
    });
    setShowProductModal(true);
  };

  const handleProductImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploadingProductImage(true);
    try {
      const url = await uploadToCloudinary(file);
      setProductForm(prev => ({ ...prev, image: url }));
      showToast('Main product photo uploaded!', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to upload photo', 'error');
    } finally {
      setUploadingProductImage(false);
    }
  };

  const handleSecondaryProductImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploadingSecondaryImage(true);
    try {
      const url = await uploadToCloudinary(file);
      setProductForm(prev => ({ ...prev, secondaryImage: url }));
      showToast('Secondary product photo uploaded!', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to upload photo', 'error');
    } finally {
      setUploadingSecondaryImage(false);
    }
  };

  const handleProductSubmit = async (e) => {
    e.preventDefault();
    if (!productForm.title || productForm.price === '' || !productForm.image) {
      showToast('Title, price, and primary product image are required.', 'error');
      return;
    }

    setUpdatingId('product_submit');
    try {
      const payload = {
        title: productForm.title.trim(),
        price: Number(productForm.price),
        rating: Number(productForm.rating || 4.8),
        desc: productForm.desc.trim(),
        badge: productForm.badge.trim(),
        image: productForm.image.trim(),
        secondaryImage: productForm.secondaryImage.trim(),
      };

      if (editingProduct) {
        const targetId = editingProduct._id || editingProduct.id;
        const updated = await api.updateProduct(targetId, payload);
        setProductsList(prev => prev.map(p => (p._id === targetId || p.id === targetId) ? updated : p));
        showToast(`Product "${updated.title}" updated!`, 'success');
      } else {
        const created = await api.createProduct(payload);
        setProductsList(prev => [created, ...prev]);
        showToast(`Product "${created.title}" added to store!`, 'success');
      }
      setShowProductModal(false);
    } catch (err) {
      showToast(err.message || 'Failed to save product', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDeleteProduct = async (product) => {
    if (!product?._id) return;
    setUpdatingId(product._id);
    try {
      await api.deleteProduct(product._id);
      setProductsList(prev => prev.filter(p => p._id !== product._id));
      setProductToDelete(null);
      showToast(`Product "${product.title}" removed from store`, 'success');
    } catch (err) {
      showToast(err.message || 'Failed to delete product', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const filterByDatePeriod = (dateVal) => {
    if (datePeriodFilter === 'all' || !dateVal) return true;
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return true;
    const now = new Date();
    if (datePeriodFilter === 'today') {
      return d.toDateString() === now.toDateString();
    }
    if (datePeriodFilter === 'week') {
      const pastWeek = new Date();
      pastWeek.setDate(now.getDate() - 7);
      return d >= pastWeek;
    }
    if (datePeriodFilter === 'month') {
      const pastMonth = new Date();
      pastMonth.setDate(now.getDate() - 30);
      return d >= pastMonth;
    }
    return true;
  };

  const getCleanPhone = (phone) => (phone || '').replace(/[^0-9+]/g, '');
  const openWhatsApp = (phone, name = 'Customer') => {
    const clean = getCleanPhone(phone);
    if (!clean) {
      showToast('No valid phone number for WhatsApp', 'error');
      return;
    }
    const intl = clean.startsWith('+') ? clean.slice(1) : clean.startsWith('0') ? '234' + clean.slice(1) : clean;
    const msg = encodeURIComponent(`Hello ${name}, this is Style Corner Salon & Atelier regarding your order/booking.`);
    window.open(`https://wa.me/${intl}?text=${msg}`, '_blank');
  };

  const handleToggleProductStock = async (product, e) => {
    e.stopPropagation();
    const isOut = product.badge === 'Out of Stock';
    const newBadge = isOut ? '' : 'Out of Stock';
    setUpdatingId(product._id || product.id);
    try {
      const updated = await api.updateProduct(product._id || product.id, {
        ...product,
        badge: newBadge,
      });
      setProductsList(prev => prev.map(p => (p._id === product._id || p.id === product._id) ? updated : p));
      showToast(`"${product.title}" marked as ${newBadge ? 'Out of Stock' : 'In Stock'}`, 'success');
    } catch (err) {
      showToast(err.message || 'Failed to update stock status', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const periodOrders = orders.filter(o => filterByDatePeriod(o.createdAt));
  const totalRevenue = periodOrders.reduce((sum, o) => sum + (o.totalPrice || o.price || 0), 0);
  const pendingOrdersCount = periodOrders.filter(o => {
    const st = (o.status || 'pending').toLowerCase();
    return st === 'pending' || st === 'processing';
  }).length;
  const periodBookings = bookings.filter(b => filterByDatePeriod(b.date || b.createdAt));
  const pendingBookingsCount = periodBookings.filter(b => (b.status || 'pending').toLowerCase() === 'pending').length;

  const orderCounts = {
    all: periodOrders.length,
    pending: periodOrders.filter(o => (o.status || 'pending').toLowerCase() === 'pending').length,
    processing: periodOrders.filter(o => (o.status || '').toLowerCase() === 'processing').length,
    shipped: periodOrders.filter(o => (o.status || '').toLowerCase() === 'shipped').length,
    completed: periodOrders.filter(o => (o.status || '').toLowerCase() === 'completed').length,
  };

  const bookingCounts = {
    all: periodBookings.length,
    pending: periodBookings.filter(b => (b.status || 'pending').toLowerCase() === 'pending').length,
    confirmed: periodBookings.filter(b => ['confirmed', 'accepted'].includes((b.status || '').toLowerCase())).length,
    completed: periodBookings.filter(b => (b.status || '').toLowerCase() === 'completed').length,
    cancelled: periodBookings.filter(b => ['cancelled', 'rejected'].includes((b.status || '').toLowerCase())).length,
  };

  const userCounts = {
    all: usersList.length,
    customer: usersList.filter(u => u.role === 'customer' || !u.role).length,
    staff: usersList.filter(u => u.role === 'staff' || u.role === 'expert').length,
    vendor: usersList.filter(u => u.role === 'vendor').length,
    food_vendor: usersList.filter(u => u.role === 'food_vendor').length,
  };

  const filteredOrders = periodOrders.filter(o => {
    const orderStatus = (o.status || 'pending').toLowerCase();
    const matchesStatus = orderStatusFilter === 'all' || orderStatus === orderStatusFilter.toLowerCase();
    const q = searchQuery.trim().toLowerCase();
    const nameStr = (o.name || o.customerInfo?.name || '').toLowerCase();
    const emailStr = (o.email || o.customerInfo?.email || '').toLowerCase();
    const itemStr = (o.item || (Array.isArray(o.items) ? o.items.map(i => i.name || i.title).join(' ') : '')).toLowerCase();
    const phoneStr = (o.phone || o.customerInfo?.phone || '').toLowerCase();
    const idStr = (o._id || '').toLowerCase();

    const matchesSearch = !q ||
      nameStr.includes(q) ||
      emailStr.includes(q) ||
      itemStr.includes(q) ||
      phoneStr.includes(q) ||
      idStr.includes(q);

    return matchesStatus && matchesSearch;
  });

  const filteredBookings = periodBookings.filter(b => {
    const bookingStatus = (b.status || 'pending').toLowerCase();
    let matchesStatus = bookingStatusFilter === 'all';
    if (!matchesStatus) {
      if (bookingStatusFilter === 'confirmed') {
        matchesStatus = bookingStatus === 'confirmed' || bookingStatus === 'accepted';
      } else if (bookingStatusFilter === 'cancelled') {
        matchesStatus = bookingStatus === 'cancelled' || bookingStatus === 'rejected';
      } else {
        matchesStatus = bookingStatus === bookingStatusFilter.toLowerCase();
      }
    }
    const q = searchQuery.trim().toLowerCase();
    const nameStr = (b.clientName || b.user?.firstname || '').toLowerCase();
    const emailStr = (b.clientEmail || b.email || '').toLowerCase();
    const serviceStr = (b.serviceName || b.service || '').toLowerCase();
    const stylistStr = (b.stylist || '').toLowerCase();
    const phoneStr = (b.phone || b.clientPhone || '').toLowerCase();
    const idStr = (b._id || '').toLowerCase();

    const matchesSearch = !q ||
      nameStr.includes(q) ||
      emailStr.includes(q) ||
      serviceStr.includes(q) ||
      stylistStr.includes(q) ||
      phoneStr.includes(q) ||
      idStr.includes(q);

    return matchesStatus && matchesSearch;
  });

  const filteredUsers = usersList.filter(u => {
    const matchesRole = userRoleFilter === 'all' ||
      (userRoleFilter === 'staff'
        ? (u.role === 'staff' || u.role === 'expert')
        : userRoleFilter === 'vendor'
        ? u.role === 'vendor'
        : userRoleFilter === 'food_vendor'
        ? u.role === 'food_vendor'
        : (u.role === 'customer' || !u.role));
    const q = searchQuery.trim().toLowerCase();
    const fullName = `${u.firstname || ''} ${u.lastname || ''} ${u.businessName || ''}`.toLowerCase();
    const matchesSearch = !q ||
      fullName.includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.phone || '').toLowerCase().includes(q);
    return matchesRole && matchesSearch;
  });

  const filteredProducts = productsList.filter(p => {
    const q = searchQuery.trim().toLowerCase();
    return !q ||
      (p.title || '').toLowerCase().includes(q) ||
      (p.desc || '').toLowerCase().includes(q) ||
      (p.badge || '').toLowerCase().includes(q);
  });

  const pendingPayoutsCount = withdrawalsList.filter(w => (w.status || 'processing') === 'processing').length;
  const completedPayoutsCount = withdrawalsList.filter(w => w.status === 'completed').length;
  const rejectedPayoutsCount = withdrawalsList.filter(w => w.status === 'rejected').length;

  const totalPayoutsVolume = withdrawalsList
    .filter(w => w.status === 'completed')
    .reduce((sum, w) => sum + (Number(w.amount) || 0), 0);
  const pendingPayoutsVolume = withdrawalsList
    .filter(w => (w.status || 'processing') === 'processing')
    .reduce((sum, w) => sum + (Number(w.amount) || 0), 0);

  const filteredWithdrawals = withdrawalsList.filter(w => {
    const status = (w.status || 'processing').toLowerCase();
    const matchesStatus = payoutStatusFilter === 'all' || status === payoutStatusFilter.toLowerCase();
    const q = searchQuery.trim().toLowerCase();
    const expertStr = (w.expertName || '').toLowerCase();
    const emailStr = (w.userEmail || '').toLowerCase();
    const bankStr = (w.bankName || '').toLowerCase();
    const accStr = (w.accountNumber || '').toLowerCase();
    const accNameStr = (w.accountName || '').toLowerCase();
    const refStr = (w.reference || '').toLowerCase();

    const matchesSearch = !q ||
      expertStr.includes(q) ||
      emailStr.includes(q) ||
      bankStr.includes(q) ||
      accStr.includes(q) ||
      accNameStr.includes(q) ||
      refStr.includes(q);

    return matchesStatus && matchesSearch;
  });

  const coraMetrics = usersList.reduce(
    (acc, u) => {
      const sub = u?.assistantSubscription || {};
      const expMs = sub.expiresAt ? new Date(sub.expiresAt).getTime() : 0;
      const isActive = Boolean(sub.active && expMs > Date.now());
      const isAdminFree = String(sub.lastReference || '').startsWith('ADMIN-CORA-');
      if (isActive) {
        if (isAdminFree) acc.adminActive += 1;
        else acc.paidActive += 1;
      }
      const paidCycles = Array.isArray(sub.history)
        ? sub.history.filter((h) => !String(h?.reference || '').startsWith('ADMIN-CORA-'))
        : [];
      acc.revenueNgn += paidCycles.reduce((s, h) => s + (Number(h?.priceNgn) || 5200), 0);
      return acc;
    },
    { paidActive: 0, adminActive: 0, revenueNgn: 0 }
  );
  const coraTotalActive = coraMetrics.paidActive + coraMetrics.adminActive;

  const kpiCards = [
    { label: datePeriodFilter === 'all' ? 'Store Revenue' : `Revenue (${datePeriodFilter})`, value: `₦${Number(totalRevenue).toLocaleString()}`, icon: DollarSign, color: '#d4af37', bg: 'rgba(212,175,55,0.1)' },
    { label: 'Total Orders', value: periodOrders.length, sub: `${pendingOrdersCount} pending`, icon: ShoppingBag, color: '#3b82f6', bg: 'rgba(59,130,246,0.1)' },
    { label: 'Bookings Queue', value: periodBookings.length, sub: `${pendingBookingsCount} pending`, icon: Calendar, color: '#10b981', bg: 'rgba(16,185,129,0.1)' },
    { label: 'Store Products', value: productsList.length, sub: 'Active in store', icon: Tag, color: '#a855f7', bg: 'rgba(168,85,247,0.1)' },
    {
      label: 'CORA Active (₦5.2k)',
      value: `${coraTotalActive} Active`,
      sub: `${coraMetrics.paidActive} paid (₦${coraMetrics.revenueNgn.toLocaleString()}) · ${coraMetrics.adminActive} admin free`,
      icon: Sparkles,
      color: '#b47806',
      bg: 'rgba(245,185,66,0.14)',
    },
  ];

  const ordersWithMessages = orders.filter(o => Array.isArray(o.messages) && o.messages.length > 0);

  const navItems = [
    { id: 'orders', label: 'Store Orders', icon: ShoppingBag, count: orders.length },
    { id: 'messages', label: 'Order Inquiries', icon: MessageSquare, count: ordersWithMessages.length },
    { id: 'bookings', label: 'Salon Bookings', icon: Calendar, count: bookings.length },
    { id: 'users', label: 'User Accounts', icon: Users, count: usersList.length },
    { id: 'products', label: 'Manage Products', icon: Tag, count: productsList.length },
    { id: 'payouts', label: 'Expert Payouts', icon: DollarSign, count: pendingPayoutsCount },
    { id: 'marketing', label: 'Billboards & Flyers', icon: Sparkles, count: 3 },
    { id: 'video_ads', label: 'Video Ads Generator', icon: Video, count: 'AI' },
  ];

  return (
    <div style={{
      minHeight: '100vh',
      width: '100%',
      maxWidth: '100vw',
      overflowX: 'hidden',
      backgroundColor: '#f4f6fb',
      display: 'flex',
      flexDirection: isMobile ? 'column' : 'row',
      fontFamily: 'Plus Jakarta Sans, sans-serif',
      color: '#0f172a',
      boxSizing: 'border-box',
    }}>

      {/* Mobile Drawer Backdrop */}
      {isMobile && isMobileOpen && (
        <div
          onClick={() => setIsMobileOpen(false)}
          style={{
            position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.45)', backdropFilter: 'blur(6px)',
            zIndex: 40, transition: 'opacity 0.2s ease',
          }}
        />
      )}

      {/* ── Sidebar (Desktop Fixed / Mobile Slide-Over Drawer) ── */}
      <aside style={{
        width: '260px',
        flexShrink: 0,
        backgroundColor: '#ffffff',
        borderRight: '1px solid rgba(15, 23, 42, 0.08)',
        display: 'flex',
        flexDirection: 'column',
        position: 'fixed',
        top: 0,
        left: 0,
        bottom: 0,
        zIndex: 50,
        transform: isMobile && !isMobileOpen ? 'translateX(-100%)' : 'translateX(0)',
        transition: 'transform 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
        boxShadow: isMobile && isMobileOpen ? '0 0 40px rgba(15, 23, 42, 0.16)' : '0 4px 20px rgba(15, 23, 42, 0.03)',
      }}>
        {/* Brand Header */}
        <div style={{ padding: '1.25rem 1.25rem 1rem', borderBottom: '1px solid rgba(15, 23, 42, 0.07)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <img
              src="/pwa-icon-192.png"
              alt="StyleCorner Logo"
              style={{
                width: '36px', height: '36px', borderRadius: '10px',
                objectFit: 'cover', display: 'block', flexShrink: 0,
              }}
            />
            <div>
              <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#0f172a', lineHeight: 1 }}>Style Corner</div>
              <div style={{ fontSize: '0.65rem', color: '#b47806', fontWeight: 700, letterSpacing: '1px', textTransform: 'uppercase' }}>Admin Portal</div>
            </div>
          </div>
          {isMobile && (
            <button
              onClick={() => setIsMobileOpen(false)}
              style={{ background: 'none', border: 'none', color: '#64748b', padding: '0.25rem', cursor: 'pointer' }}
            >
              <X size={20} />
            </button>
          )}
        </div>

        {/* Admin User Card */}
        <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid rgba(15, 23, 42, 0.07)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{
              width: '40px', height: '40px', borderRadius: '50%', flexShrink: 0,
              background: user?.avatarUrl ? `url(${user.avatarUrl}) center/cover no-repeat` : 'linear-gradient(135deg, #f5b942, #b5952f)',
              border: '2px solid rgba(212, 175, 55, 0.5)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              {!user?.avatarUrl && <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0f172a' }}>{user?.firstname?.charAt(0) || 'A'}</span>}
            </div>
            <div style={{ overflow: 'hidden' }}>
              <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user?.firstname || 'Admin'} {user?.lastname || ''}
              </div>
              <div
                onClick={handleSecretTapTrigger}
                style={{ fontSize: '0.68rem', color: '#16a34a', fontWeight: 700, cursor: 'default', userSelect: 'none' }}
              >
                ● System Admin
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Items */}
        <nav style={{ flex: 1, padding: '0.75rem 0.75rem', display: 'flex', flexDirection: 'column', gap: '0.25rem', overflowY: 'auto' }}>
          {navItems.map(item => (
            <button
              key={item.id}
              onClick={() => {
                setActiveTab(item.id);
                if (isMobile) setIsMobileOpen(false);
              }}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '0.75rem 0.85rem', borderRadius: '12px', width: '100%',
                border: activeTab === item.id ? '1px solid rgba(212, 175, 55, 0.45)' : '1px solid transparent',
                backgroundColor: activeTab === item.id ? 'rgba(245, 185, 66, 0.14)' : 'transparent',
                color: activeTab === item.id ? '#9a6404' : '#475569',
                cursor: 'pointer', textAlign: 'left', transition: 'all 0.15s ease',
                fontFamily: 'Plus Jakarta Sans', fontWeight: activeTab === item.id ? 700 : 600, fontSize: '0.88rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <item.icon size={17} />
                {item.label}
              </div>
              <span style={{
                fontSize: '0.72rem', fontWeight: 700, padding: '0.1rem 0.5rem',
                borderRadius: '50px', backgroundColor: activeTab === item.id ? '#f5b942' : '#f1f5f9',
                color: activeTab === item.id ? '#0f172a' : '#475569',
              }}>
                {item.count}
              </span>
            </button>
          ))}
        </nav>

        {/* Sidebar Footer Controls */}
        <div style={{ padding: '0.75rem', borderTop: '1px solid rgba(15, 23, 42, 0.07)', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          <button
            onClick={() => { fetchAdminData(); if (isMobile) setIsMobileOpen(false); }}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.6rem',
              padding: '0.65rem 0.85rem', borderRadius: '10px', width: '100%',
              backgroundColor: '#f8fafc', border: '1px solid rgba(15, 23, 42, 0.08)',
              color: '#334155', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans', fontSize: '0.82rem', fontWeight: 600,
            }}
          >
            <RefreshCw size={14} /> Refresh Data
          </button>
          <button
            onClick={() => navigate('/')}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.6rem',
              padding: '0.65rem 0.85rem', borderRadius: '10px', width: '100%',
              backgroundColor: '#f8fafc', border: '1px solid rgba(15, 23, 42, 0.08)',
              color: '#334155', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans', fontSize: '0.82rem', fontWeight: 600,
            }}
          >
            <Home size={14} /> Public Site
          </button>
          <button
            onClick={async () => { await logout(); navigate('/login'); }}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.6rem',
              padding: '0.65rem 0.85rem', borderRadius: '10px', width: '100%',
              backgroundColor: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)',
              color: '#dc2626', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans', fontSize: '0.82rem', fontWeight: 700,
            }}
          >
            <LogOut size={14} /> Sign Out
          </button>
        </div>
      </aside>

      {/* ── Main Content Container ── */}
      <main style={{
        marginLeft: isMobile ? 0 : '260px',
        flex: 1,
        minWidth: 0,
        maxWidth: '100%',
        width: isMobile ? '100%' : 'calc(100% - 260px)',
        overflowX: 'hidden',
        overflowY: 'auto',
        minHeight: '100vh',
        boxSizing: 'border-box',
        backgroundColor: '#f4f6fb',
      }}>

        {/* Top Header Bar */}
        <div style={{
          position: 'sticky', top: 0, zIndex: 10,
          backgroundColor: 'rgba(255, 255, 255, 0.94)', backdropFilter: 'blur(14px)',
          borderBottom: '1px solid rgba(15, 23, 42, 0.08)',
          padding: isMobile ? '0.75rem 0.85rem' : '1rem 2rem',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          gap: '0.5rem',
          maxWidth: '100%',
          boxSizing: 'border-box',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0, flex: 1 }}>
            {isMobile && (
              <button
                onClick={() => setIsMobileOpen(true)}
                style={{
                  background: '#f8fafc', border: '1px solid rgba(15, 23, 42, 0.1)',
                  color: '#b47806', padding: '0.45rem', borderRadius: '10px', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                }}
              >
                <Menu size={20} />
              </button>
            )}
            <div style={{ minWidth: 0, overflow: 'hidden' }}>
              <h1 style={{ fontFamily: 'Plus Jakarta Sans', fontWeight: 800, fontSize: isMobile ? '1rem' : '1.3rem', color: '#0f172a', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {activeTab === 'orders' ? 'Store Orders' : activeTab === 'messages' ? 'Order Inquiries' : activeTab === 'bookings' ? 'Salon Bookings' : activeTab === 'users' ? 'User Accounts' : activeTab === 'products' ? 'Store Products' : activeTab === 'payouts' ? 'Expert Payouts' : activeTab === 'video_ads' ? 'AI Video Ads Generator' : 'Billboards & Marketing Flyers'}
              </h1>
              <p style={{ color: '#64748b', fontSize: '0.75rem', margin: '0.1rem 0 0 0', display: isMobile ? 'none' : 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {activeTab === 'orders' ? 'Manage customer orders in real-time' : activeTab === 'messages' ? 'Reply to customer inquiries and send instant real-time notifications' : activeTab === 'bookings' ? 'Manage appointment bookings' : activeTab === 'users' ? 'Manage registered client and expert accounts' : activeTab === 'products' ? 'Upload and manage products displayed on the public store page' : activeTab === 'payouts' ? 'Review and settle expert earnings withdrawals' : activeTab === 'video_ads' ? 'Generate descriptive promotional video commercials and download MP4s directly to your device' : 'View, preview, and print official billboard and promotional flyer assets with live QR codes'}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
            {activeTab === 'products' && (
              <button
                onClick={handleOpenAddProduct}
                style={{
                  backgroundColor: '#f5b942', border: 'none', color: '#0f172a',
                  padding: isMobile ? '0.45rem 0.65rem' : '0.45rem 0.85rem', borderRadius: '10px', fontWeight: 800,
                  fontSize: isMobile ? '0.75rem' : '0.8rem', fontFamily: 'Plus Jakarta Sans', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: '0.3rem',
                  boxShadow: '0 4px 14px rgba(245,185,66,0.28)', flexShrink: 0,
                }}
              >
                <Plus size={15} /> {isMobile ? 'Add' : 'Add Product'}
              </button>
            )}
            <button
              onClick={() => setShowNotificationSheet(true)}
              title="Notifications"
              style={{
                background: '#f8fafc', border: '1px solid rgba(15, 23, 42, 0.1)',
                color: unreadNotifCount > 0 ? '#b47806' : '#334155', padding: '0.45rem', borderRadius: '10px', cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', flexShrink: 0,
              }}
            >
              <Bell size={15} />
              {unreadNotifCount > 0 && (
                <span className="keep-white" style={{
                  position: 'absolute', top: '-3px', right: '-3px',
                  backgroundColor: '#ef4444', color: '#fff', fontSize: '0.58rem',
                  fontWeight: 900, borderRadius: '50%', width: '15px', height: '15px',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  boxShadow: '0 0 6px rgba(239,68,68,0.4)'
                }}>
                  {unreadNotifCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                if (activeTab !== 'users') {
                  setActiveTab('users');
                  toggleSecretAccessMode(true);
                } else {
                  toggleSecretAccessMode();
                }
              }}
              title="Manual Account Activation (Admin Extra Tool)"
              aria-label="Manual Account Activation"
              style={{
                background: secretAccessUnlocked ? '#0f172a' : '#f8fafc',
                border: secretAccessUnlocked ? '1px solid #d4af37' : '1px solid rgba(15, 23, 42, 0.1)',
                color: secretAccessUnlocked ? '#f5b942' : '#475569',
                padding: '0.45rem',
                borderRadius: '10px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <KeyRound size={15} />
            </button>
            <button
              onClick={fetchAdminData}
              title="Refresh"
              style={{
                background: '#f8fafc', border: '1px solid rgba(15, 23, 42, 0.1)',
                color: '#334155', padding: '0.45rem', borderRadius: '10px', cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
              }}
            >
              <RefreshCw size={15} />
            </button>
            <div
              onClick={handleSecretTapTrigger}
              style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', backgroundColor: 'rgba(22, 163, 74, 0.1)', padding: '0.3rem 0.5rem', borderRadius: '50px', border: '1px solid rgba(22, 163, 74, 0.25)', flexShrink: 0, userSelect: 'none' }}
            >
              <div style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#16a34a', boxShadow: '0 0 6px rgba(22, 163, 74, 0.45)' }} />
              <span style={{ fontSize: '0.68rem', color: '#15803d', fontWeight: 700 }}>Live</span>
            </div>
          </div>
        </div>

        {/* Dashboard Content */}
        <div style={{ padding: isMobile ? '0.85rem 0.85rem calc(1.5rem + env(safe-area-inset-bottom, 0px))' : '2rem', boxSizing: 'border-box' }}>

          {/* KPI Metrics Cards Grid */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: isMobile ? 'repeat(2, minmax(0, 1fr))' : 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: isMobile ? '0.65rem' : '1rem',
            marginBottom: '1.25rem',
            width: '100%',
            boxSizing: 'border-box',
          }}>
            {kpiCards.map((card, i) => (
              <div key={i} style={{
                backgroundColor: '#ffffff', borderRadius: isMobile ? '14px' : '16px',
                padding: isMobile ? '0.85rem 0.75rem' : '1.25rem',
                border: '1px solid rgba(15, 23, 42, 0.08)',
                boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)',
                overflow: 'hidden',
                boxSizing: 'border-box',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                  <span style={{ fontSize: isMobile ? '0.66rem' : '0.75rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.4px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{card.label}</span>
                  <div style={{ width: isMobile ? '28px' : '32px', height: isMobile ? '28px' : '32px', borderRadius: '8px', backgroundColor: card.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <card.icon size={isMobile ? 14 : 16} color={card.color} />
                  </div>
                </div>
                <div style={{ fontSize: isMobile ? '1.2rem' : '1.6rem', fontWeight: 800, color: card.color === '#d4af37' ? '#b47806' : card.color, fontFamily: 'Plus Jakarta Sans', lineHeight: 1.1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{card.value}</div>
                {card.sub && <div style={{ fontSize: '0.68rem', color: '#64748b', marginTop: '0.25rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{card.sub}</div>}
              </div>
            ))}
          </div>

          {/* Mobile Fast Navigation Scroller */}
          {isMobile && (
            <div
              style={{
                display: 'flex', gap: '0.4rem', overflowX: 'auto', paddingBottom: '0.5rem',
                marginBottom: '0.85rem', WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none'
              }}
            >
              {navItems.map(item => (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '0.35rem',
                    padding: '0.5rem 0.85rem', borderRadius: '50px', flexShrink: 0,
                    border: activeTab === item.id ? '1.5px solid #d4af37' : '1px solid rgba(15, 23, 42, 0.1)',
                    backgroundColor: activeTab === item.id ? '#f5b942' : '#ffffff',
                    color: activeTab === item.id ? '#0f172a' : '#475569',
                    fontFamily: 'Plus Jakarta Sans', fontWeight: 800, fontSize: '0.78rem',
                    cursor: 'pointer', boxShadow: activeTab === item.id ? '0 4px 14px rgba(245,185,66,0.28)' : '0 2px 6px rgba(15, 23, 42, 0.04)',
                    minHeight: '38px',
                  }}
                >
                  <item.icon size={13} />
                  <span>{item.label}</span>
                  <span style={{
                    fontSize: '0.68rem', fontWeight: 900, padding: '0.05rem 0.4rem',
                    borderRadius: '50px', backgroundColor: activeTab === item.id ? '#0f172a' : '#f1f5f9',
                    color: activeTab === item.id ? '#f5b942' : '#475569',
                  }}>
                    {item.count}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Search Bar + Filter Chips Row */}
          {activeTab !== 'marketing' && activeTab !== 'video_ads' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.25rem' }}>
            <div style={{ position: 'relative', width: '100%' }}>
              <Search size={16} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
              <input
                type="text"
                placeholder={
                  activeTab === 'orders'
                    ? 'Search name, email, order ID...'
                    : activeTab === 'bookings'
                    ? 'Search client, service, stylist...'
                    : activeTab === 'users'
                    ? 'Search name, email, phone...'
                    : activeTab === 'products'
                    ? 'Search product title, badge, desc...'
                    : 'Search expert, email, bank, account number, ref...'
                }
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                style={{
                  width: '100%', padding: '0.65rem 0.85rem 0.65rem 2.5rem', borderRadius: '10px',
                  backgroundColor: '#ffffff', border: '1px solid rgba(15, 23, 42, 0.12)',
                  color: '#0f172a', fontSize: isMobile ? '16px' : '0.83rem', outline: 'none', fontFamily: 'Plus Jakarta Sans',
                  boxSizing: 'border-box', minHeight: '44px',
                }}
              />
            </div>

            {/* Period Selector & CSV Export Action Bar */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div style={{ display: 'flex', gap: '0.35rem', overflowX: 'auto', WebkitOverflowScrolling: 'touch', paddingBottom: '2px' }}>
                {[
                  { id: 'all', label: 'All Time' },
                  { id: 'today', label: 'Today' },
                  { id: 'week', label: 'This Week' },
                  { id: 'month', label: 'This Month' },
                ].map((period) => (
                  <button
                    key={period.id}
                    onClick={() => setDatePeriodFilter(period.id)}
                    style={{
                      padding: '0.35rem 0.65rem',
                      borderRadius: '50px',
                      fontSize: '0.72rem',
                      fontWeight: datePeriodFilter === period.id ? 800 : 600,
                      backgroundColor: datePeriodFilter === period.id ? '#f5b942' : '#ffffff',
                      color: datePeriodFilter === period.id ? '#0f172a' : '#475569',
                      border: datePeriodFilter === period.id ? '1px solid #d4af37' : '1px solid rgba(15, 23, 42, 0.12)',
                      cursor: 'pointer',
                      fontFamily: 'Plus Jakarta Sans',
                      flexShrink: 0,
                    }}
                  >
                    {period.label}
                  </button>
                ))}
              </div>

              {activeTab === 'users' && (
                <button
                  type="button"
                  onClick={() => toggleSecretAccessMode()}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '0.38rem 0.75rem',
                    borderRadius: '8px',
                    backgroundColor: secretAccessUnlocked ? '#0f172a' : 'rgba(15,23,42,0.05)',
                    border: secretAccessUnlocked ? '1px solid #d4af37' : '1px solid rgba(15,23,42,0.12)',
                    color: secretAccessUnlocked ? '#f5b942' : '#475569',
                    fontSize: '0.73rem',
                    fontWeight: 700,
                    fontFamily: 'Plus Jakarta Sans',
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                  title="Extra Admin tool: manually activate unpaid or unverified accounts"
                >
                  <KeyRound size={12} />
                  <span>{secretAccessUnlocked ? 'Manual Activation: ON' : 'Manual Activation'}</span>
                </button>
              )}

              {activeTab === 'bookings' && (
                <button
                  onClick={() => setShowAdminCheckInDesk(true)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '0.38rem 0.75rem',
                    borderRadius: '8px',
                    backgroundColor: 'rgba(245,185,66,0.16)',
                    border: '1px solid rgba(212,175,55,0.45)',
                    color: '#9a6404',
                    fontSize: '0.75rem',
                    fontWeight: 800,
                    fontFamily: 'Plus Jakarta Sans',
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  <QrCode size={13} /> Check-In Desk
                </button>
              )}

              {(activeTab === 'orders' || activeTab === 'bookings') && (
                <button
                  onClick={() => {
                    if (activeTab === 'orders') {
                      exportOrdersToCSV(filteredOrders);
                      showToast(`Exported ${filteredOrders.length} orders to CSV`, 'success');
                    } else {
                      exportBookingsToCSV(filteredBookings);
                      showToast(`Exported ${filteredBookings.length} bookings to CSV`, 'success');
                    }
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '0.38rem 0.75rem',
                    borderRadius: '8px',
                    backgroundColor: 'rgba(245,185,66,0.14)',
                    border: '1px solid rgba(212,175,55,0.38)',
                    color: '#9a6404',
                    fontSize: '0.75rem',
                    fontWeight: 800,
                    fontFamily: 'Plus Jakarta Sans',
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  <Download size={13} /> Export CSV
                </button>
              )}
            </div>

            {/* Scrollable Filter Chips with Live Counts */}
            {activeTab !== 'products' && activeTab !== 'messages' && (
              <div style={{ display: 'flex', gap: '0.4rem', overflowX: 'auto', paddingBottom: '0.2rem', WebkitOverflowScrolling: 'touch' }}>
                {(activeTab === 'orders'
                  ? ['all', 'pending', 'processing', 'shipped', 'completed']
                  : activeTab === 'bookings'
                  ? ['all', 'pending', 'confirmed', 'completed', 'cancelled']
                  : activeTab === 'users'
                  ? ['all', 'customer', 'staff', 'vendor', 'food_vendor']
                  : ['all', 'processing', 'completed', 'rejected']
                ).map(status => {
                  const active =
                    activeTab === 'orders'
                      ? orderStatusFilter === status
                      : activeTab === 'bookings'
                      ? bookingStatusFilter === status
                      : activeTab === 'users'
                      ? userRoleFilter === status
                      : payoutStatusFilter === status;

                  const labelDisplay =
                    activeTab === 'payouts'
                      ? (status === 'processing' ? 'Pending Transfer' : status === 'completed' ? 'Settled' : status === 'rejected' ? 'Declined' : 'All Requests')
                      : status === 'staff'
                      ? 'experts'
                      : status === 'vendor'
                      ? 'store vendors'
                      : status === 'food_vendor'
                      ? 'food vendors'
                      : status;

                  const countVal =
                    activeTab === 'orders'
                      ? (orderCounts[status] || 0)
                      : activeTab === 'bookings'
                      ? (bookingCounts[status] || 0)
                      : activeTab === 'users'
                      ? (userCounts[status] || 0)
                      : status === 'all'
                      ? withdrawalsList.length
                      : status === 'processing'
                      ? pendingPayoutsCount
                      : status === 'completed'
                      ? completedPayoutsCount
                      : rejectedPayoutsCount;

                  return (
                    <button
                      key={status}
                      onClick={() => {
                        if (activeTab === 'orders') setOrderStatusFilter(status);
                        else if (activeTab === 'bookings') setBookingStatusFilter(status);
                        else if (activeTab === 'users') setUserRoleFilter(status);
                        else setPayoutStatusFilter(status);
                      }}
                      style={{
                        padding: '0.45rem 0.85rem', borderRadius: '8px', fontSize: '0.75rem', fontWeight: 600,
                        textTransform: 'capitalize', cursor: 'pointer', flexShrink: 0,
                        backgroundColor: active ? '#f5b942' : '#ffffff',
                        color: active ? '#0f172a' : '#475569',
                        border: active ? '1px solid #d4af37' : '1px solid rgba(15, 23, 42, 0.1)',
                        fontFamily: 'Plus Jakarta Sans', transition: 'all 0.15s ease',
                        display: 'inline-flex', alignItems: 'center', gap: '0.35rem',
                      }}
                    >
                      <span>{labelDisplay}</span>
                      <span style={{
                        fontSize: '0.66rem', fontWeight: 800, padding: '0.05rem 0.4rem', borderRadius: '50px',
                        backgroundColor: active ? '#0f172a' : '#f1f5f9',
                        color: active ? '#f5b942' : '#475569',
                      }}>
                        {countVal}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          )}

          {/* Dynamic Content List */}
          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {[1, 2, 3].map(i => (
                <div key={i} style={{ backgroundColor: '#ffffff', borderRadius: '14px', height: '110px', border: '1px solid rgba(15, 23, 42, 0.08)' }} />
              ))}
            </div>
          ) : activeTab === 'orders' ? (
            filteredOrders.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '3rem 1.5rem', backgroundColor: '#ffffff', borderRadius: '18px', border: '1px dashed rgba(15, 23, 42, 0.15)' }}>
                <Package size={40} color="#64748b" style={{ marginBottom: '0.75rem' }} />
                <h3 style={{ color: '#0f172a', fontFamily: 'Plus Jakarta Sans', margin: '0 0 0.25rem', fontSize: '1.05rem' }}>No Orders Found</h3>
                <p style={{ color: '#64748b', fontSize: '0.8rem' }}>{searchQuery || orderStatusFilter !== 'all' ? 'Try clearing your filters.' : 'Store orders will appear here once placed.'}</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                {filteredOrders.map(order => (
                  <div
                    key={order._id}
                    onClick={() => setSelectedOrder(order)}
                    style={{
                      backgroundColor: '#ffffff', borderRadius: '16px', padding: isMobile ? '1rem' : '1.25rem',
                      border: '1px solid rgba(15, 23, 42, 0.08)', cursor: 'pointer',
                      boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)',
                      transition: 'border-color 0.2s ease, transform 0.15s ease',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.2rem' }}>
                          <span style={{ fontSize: '0.7rem', color: '#64748b', fontFamily: 'monospace' }}>
                            ORDER #{(order._id || '').slice(-6).toUpperCase()}
                          </span>
                          <span
                            style={{
                              fontSize: '0.62rem',
                              fontWeight: 800,
                              padding: '0.12rem 0.5rem',
                              borderRadius: '999px',
                              backgroundColor: order.sellerType === 'food_vendor'
                                ? 'rgba(234, 88, 12, 0.12)'
                                : order.sellerType === 'vendor'
                                ? 'rgba(16, 185, 129, 0.12)'
                                : 'rgba(245, 185, 66, 0.18)',
                              color: order.sellerType === 'food_vendor'
                                ? '#c2410c'
                                : order.sellerType === 'vendor'
                                ? '#15803d'
                                : '#9a6404',
                            }}
                          >
                            {order.sellerType === 'food_vendor'
                              ? `Food Vendor: ${order.vendorName || 'Kitchen'}`
                              : order.sellerType === 'vendor'
                              ? `Store Vendor: ${order.vendorName || 'Vendor'}`
                              : 'Official Atelier Store'}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.98rem', fontWeight: 700, color: '#0f172a', fontFamily: 'Plus Jakarta Sans' }}>
                          {order.name || order.customerInfo?.name || 'Store Customer'}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.1rem', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
                          <span>{order.email || order.customerInfo?.email || ''} {(order.phone || order.customerInfo?.phone) ? `· ${order.phone || order.customerInfo?.phone}` : ''}</span>
                          {(order.phone || order.customerInfo?.phone) && (
                            <span style={{ display: 'inline-flex', gap: '0.3rem' }}>
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); openWhatsApp(order.phone || order.customerInfo?.phone, order.name || order.customerInfo?.name); }}
                                style={{ background: 'rgba(22,163,74,0.1)', border: '1px solid rgba(22,163,74,0.3)', color: '#15803d', padding: '0.15rem 0.45rem', borderRadius: '6px', cursor: 'pointer', fontSize: '0.66rem', fontWeight: 700, fontFamily: 'Plus Jakarta Sans', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}
                                title="Chat on WhatsApp"
                              >
                                <MessageSquare size={10} /> WhatsApp
                              </button>
                              <a
                                href={`tel:${order.phone || order.customerInfo?.phone}`}
                                onClick={e => e.stopPropagation()}
                                style={{ background: 'rgba(37,99,235,0.1)', border: '1px solid rgba(37,99,235,0.28)', color: '#2563eb', padding: '0.15rem 0.45rem', borderRadius: '6px', cursor: 'pointer', fontSize: '0.66rem', fontWeight: 700, fontFamily: 'Plus Jakarta Sans', display: 'inline-flex', alignItems: 'center', gap: '0.2rem', textDecoration: 'none' }}
                                title="Call customer"
                              >
                                <Phone size={10} /> Call
                              </a>
                            </span>
                          )}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <span style={{ fontSize: '1.05rem', fontWeight: 800, color: '#b47806', fontFamily: 'Plus Jakarta Sans' }}>
                          ₦{Number(order.totalPrice || order.price || 0).toLocaleString()}
                        </span>
                        <StatusBadge status={order.status || 'pending'} />
                      </div>
                    </div>

                    <div style={{ fontSize: '0.76rem', color: '#475569', marginBottom: '0.85rem' }}>
                      {Array.isArray(order.items) && order.items.length > 0 ? (
                        <>
                          {order.items.slice(0, 3).map((item, idx) => (
                            <span key={idx} style={{ marginRight: '0.6rem', display: 'inline-block' }}>
                              • {item.name || item.title || 'Product'} ×{item.quantity || 1}
                            </span>
                          ))}
                          {order.items.length > 3 && <span style={{ color: '#b47806', fontWeight: 700 }}>+{order.items.length - 3} more</span>}
                        </>
                      ) : (
                        <span>• {order.item || 'Store Item'}</span>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', paddingTop: '0.65rem', borderTop: '1px solid rgba(15, 23, 42, 0.08)' }}>
                      {(order.sellerType === 'vendor' || order.sellerType === 'food_vendor') ? (
                        <div style={{ flex: '1 1 220px', minHeight: '44px', padding: '0.55rem 0.85rem', borderRadius: '10px', backgroundColor: '#f8fafc', color: '#475569', fontWeight: 700, fontSize: '0.74rem', border: '1px solid rgba(15, 23, 42, 0.08)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                          Managed strictly by {order.vendorName || 'Vendor'} ({order.escrowReleased ? 'Escrow Released' : 'In Escrow'})
                        </div>
                      ) : (
                        <>
                          {order.status !== 'shipped' && order.status !== 'completed' && (
                            <button
                              disabled={updatingId === order._id}
                              onClick={(e) => handleUpdateOrderStatus(order._id, 'shipped', e)}
                              style={{ flex: isMobile ? '1 1 calc(50% - 0.45rem)' : '1 1 120px', minHeight: '44px', padding: '0.55rem 0.85rem', borderRadius: '10px', backgroundColor: '#f5b942', color: '#0f172a', fontWeight: 800, fontSize: '0.78rem', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', fontFamily: 'Plus Jakarta Sans' }}
                            >
                              <Truck size={13} /> Mark Shipped
                            </button>
                          )}
                          {order.status === 'shipped' && (
                            <button
                              disabled={updatingId === order._id}
                              onClick={(e) => handleUpdateOrderStatus(order._id, 'completed', e)}
                              className="keep-white"
                              style={{ flex: isMobile ? '1 1 calc(50% - 0.45rem)' : '1 1 120px', minHeight: '44px', padding: '0.55rem 0.85rem', borderRadius: '10px', backgroundColor: '#16a34a', color: '#ffffff', fontWeight: 800, fontSize: '0.78rem', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', fontFamily: 'Plus Jakarta Sans' }}
                            >
                              <CheckCircle size={13} /> Mark Completed
                            </button>
                          )}
                          <button
                            onClick={(e) => { e.stopPropagation(); setSelectedOrderForTracking(order); }}
                            style={{ flex: isMobile ? '1 1 calc(50% - 0.45rem)' : '1 1 140px', minHeight: '44px', padding: '0.55rem 0.85rem', borderRadius: '10px', backgroundColor: 'rgba(245,185,66,0.14)', color: '#9a6404', fontWeight: 800, fontSize: '0.78rem', border: '1px solid rgba(212,175,55,0.35)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', fontFamily: 'Plus Jakarta Sans' }}
                          >
                            <Truck size={13} /> Track & Manage
                          </button>
                        </>
                      )}

                      <button
                        onClick={(e) => { e.stopPropagation(); setSelectedOrder(order); }}
                        style={{ flex: isMobile ? '1 1 100%' : '0 0 auto', minHeight: '44px', padding: '0.55rem 0.85rem', borderRadius: '10px', backgroundColor: '#f8fafc', color: '#334155', fontWeight: 700, fontSize: '0.78rem', border: '1px solid rgba(15, 23, 42, 0.1)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', fontFamily: 'Plus Jakarta Sans' }}
                      >
                        <Eye size={13} /> Details
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : activeTab === 'messages' ? (
            /* --- TAB 2: CUSTOMER ORDER MESSAGES & INQUIRIES --- */
            ordersWithMessages.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '3.5rem 1.5rem', backgroundColor: '#ffffff', borderRadius: '18px', border: '1px dashed rgba(15, 23, 42, 0.15)' }}>
                <MessageSquare size={42} color="#64748b" style={{ marginBottom: '0.75rem' }} />
                <h3 style={{ color: '#0f172a', fontFamily: 'Plus Jakarta Sans', margin: '0 0 0.25rem', fontSize: '1.05rem', fontWeight: 800 }}>No Order Messages Yet</h3>
                <p style={{ color: '#64748b', fontSize: '0.8rem' }}>When customers message about their store orders, their conversations and inquiries will appear here.</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {ordersWithMessages.map(order => {
                  const msgs = order.messages || [];
                  const replyText = replyInputMap[order._id] || '';

                  return (
                    <div
                      key={order._id}
                      style={{
                        backgroundColor: '#ffffff',
                        borderRadius: '18px',
                        padding: isMobile ? '1rem' : '1.35rem',
                        border: '1px solid rgba(15, 23, 42, 0.08)',
                        boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)'
                      }}
                    >
                      {/* Customer & Order Header */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.85rem', paddingBottom: '0.75rem', borderBottom: '1px solid rgba(15, 23, 42, 0.08)' }}>
                        <div>
                          <div style={{ fontSize: '0.7rem', color: '#64748b', fontFamily: 'monospace', marginBottom: '0.15rem' }}>
                            ORDER #{(order._id || '').slice(-6).toUpperCase()}
                          </div>
                          <h4 style={{ fontFamily: 'Plus Jakarta Sans', fontWeight: 800, fontSize: '1rem', color: '#0f172a', margin: 0 }}>
                            {order.name || order.customerInfo?.name || 'Store Customer'}
                          </h4>
                          <div style={{ fontSize: '0.76rem', color: '#64748b', marginTop: '0.1rem', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
                            <span>{order.email} {order.phone ? `· ${order.phone}` : ''}</span>
                            {order.phone && (
                              <span style={{ display: 'inline-flex', gap: '0.3rem' }}>
                                <button
                                  type="button"
                                  onClick={() => openWhatsApp(order.phone, order.name || order.customerInfo?.name)}
                                  style={{ background: 'rgba(22,163,74,0.1)', border: '1px solid rgba(22,163,74,0.3)', color: '#15803d', padding: '0.15rem 0.45rem', borderRadius: '6px', cursor: 'pointer', fontSize: '0.66rem', fontWeight: 700, fontFamily: 'Plus Jakarta Sans', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}
                                  title="Chat on WhatsApp"
                                >
                                  <MessageSquare size={10} /> WhatsApp
                                </button>
                                <a
                                  href={`tel:${order.phone}`}
                                  style={{ background: 'rgba(37,99,235,0.1)', border: '1px solid rgba(37,99,235,0.28)', color: '#2563eb', padding: '0.15rem 0.45rem', borderRadius: '6px', cursor: 'pointer', fontSize: '0.66rem', fontWeight: 700, fontFamily: 'Plus Jakarta Sans', display: 'inline-flex', alignItems: 'center', gap: '0.2rem', textDecoration: 'none' }}
                                  title="Call customer"
                                >
                                  <Phone size={10} /> Call
                                </a>
                              </span>
                            )}
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <span style={{ fontSize: '0.95rem', fontWeight: 900, color: '#b47806', fontFamily: 'Plus Jakarta Sans' }}>
                            ₦{Number(order.totalPrice || order.price || 0).toLocaleString()}
                          </span>
                          <StatusBadge status={order.status || 'pending'} />
                        </div>
                      </div>

                      {/* Items Purchased Summary */}
                      <div style={{ fontSize: '0.76rem', color: '#334155', backgroundColor: '#f8fafc', padding: '0.5rem 0.75rem', borderRadius: '10px', marginBottom: '1rem', border: '1px solid rgba(15, 23, 42, 0.08)' }}>
                        <strong style={{ color: '#9a6404' }}>Purchased Items: </strong>
                        {Array.isArray(order.items) && order.items.length > 0 ? (
                          order.items.map(i => `${i.name || i.title} (x${i.quantity || 1})`).join(', ')
                        ) : (
                          order.item || 'Grooming Products'
                        )}
                      </div>

                      {/* Conversation Message Thread */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1rem', maxHeight: '260px', overflowY: 'auto', paddingRight: '4px' }}>
                        {msgs.map((m, idx) => {
                          const isAdminSender = m.senderRole === 'admin' || m.senderRole === 'staff';
                          return (
                            <div
                              key={idx}
                              style={{
                                alignSelf: isAdminSender ? 'flex-end' : 'flex-start',
                                maxWidth: '85%',
                                padding: '0.6rem 0.85rem',
                                borderRadius: isAdminSender ? '14px 14px 2px 14px' : '14px 14px 14px 2px',
                                backgroundColor: isAdminSender ? '#fef7e4' : '#f1f5f9',
                                color: '#0f172a',
                                border: isAdminSender ? '1px solid rgba(212, 175, 55, 0.4)' : '1px solid rgba(15, 23, 42, 0.08)'
                              }}
                            >
                              <div style={{ fontSize: '0.65rem', fontWeight: 800, color: isAdminSender ? '#9a6404' : '#475569', marginBottom: '0.15rem' }}>
                                {isAdminSender ? '👑 Admin Support' : `👤 ${m.sender || 'Customer'}`}
                              </div>
                              <div style={{ fontSize: '0.82rem', lineHeight: 1.35, color: '#0f172a' }}>{m.text}</div>
                              <div style={{ fontSize: '0.62rem', color: '#64748b', marginTop: '0.2rem', textAlign: 'right' }}>
                                {m.createdAt ? new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Admin Quick Reply Input */}
                      <form
                        onSubmit={(e) => { e.preventDefault(); handleSendAdminReply(order._id); }}
                        style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: isMobile ? 'wrap' : 'nowrap' }}
                      >
                        <input
                          type="text"
                          placeholder={`Reply to ${order.name || 'customer'}...`}
                          value={replyText}
                          onChange={(e) => setReplyInputMap({ ...replyInputMap, [order._id]: e.target.value })}
                          style={{
                            flex: isMobile ? '1 1 100%' : 1, padding: '0.65rem 0.85rem', borderRadius: '10px',
                            backgroundColor: '#f8fafc', border: '1px solid rgba(15, 23, 42, 0.12)', color: '#0f172a',
                            fontSize: isMobile ? '16px' : '0.82rem',
                            outline: 'none', fontFamily: 'Plus Jakarta Sans', minHeight: '44px', boxSizing: 'border-box'
                          }}
                        />
                        <button
                          type="submit"
                          disabled={sendingReplyId === order._id || !replyText.trim()}
                          style={{
                            backgroundColor: '#f5b942', color: '#0f172a', border: 'none',
                            padding: '0.65rem 1rem', borderRadius: '10px', fontWeight: 800,
                            fontSize: '0.82rem', fontFamily: 'Plus Jakarta Sans', cursor: replyText.trim() ? 'pointer' : 'not-allowed',
                            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem',
                            flex: isMobile ? 1 : '0 0 auto', minHeight: '44px'
                          }}
                        >
                          <Send size={14} /> Reply & Notify
                        </button>

                        <button
                          type="button"
                          onClick={() => setSelectedOrderForTracking(order)}
                          style={{
                            backgroundColor: '#f8fafc', color: '#334155', border: '1px solid rgba(15, 23, 42, 0.12)',
                            padding: '0.65rem 0.85rem', borderRadius: '10px', fontWeight: 600,
                            fontSize: '0.82rem', fontFamily: 'Plus Jakarta Sans', cursor: 'pointer',
                            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem',
                            flex: isMobile ? '0 0 auto' : '0 0 auto', minHeight: '44px'
                          }}
                        >
                          <Truck size={14} /> Track
                        </button>
                      </form>
                    </div>
                  );
                })}
              </div>
            )
          ) : activeTab === 'bookings' ? (
            filteredBookings.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '3rem 1.5rem', backgroundColor: '#ffffff', borderRadius: '18px', border: '1px dashed rgba(212,175,55,0.4)' }}>
                <Calendar size={40} color="#b47806" style={{ marginBottom: '0.75rem' }} />
                <h3 style={{ color: '#0f172a', fontFamily: 'Plus Jakarta Sans', margin: '0 0 0.25rem', fontSize: '1.05rem', fontWeight: 800 }}>No Bookings Found</h3>
                <p style={{ color: '#64748b', fontSize: '0.8rem' }}>{searchQuery || bookingStatusFilter !== 'all' ? 'Try clearing your filters.' : 'Customer appointments will appear here.'}</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                {filteredBookings.map(b => (
                  <div
                    key={b._id}
                    onClick={() => setSelectedBooking(b)}
                    style={{
                      backgroundColor: '#ffffff', borderRadius: '16px', padding: isMobile ? '1rem' : '1.25rem',
                      border: '1px solid rgba(15, 23, 42, 0.08)', cursor: 'pointer',
                      boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)',
                      transition: 'border-color 0.2s ease, transform 0.15s ease',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '0.65rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                        <Avatar
                          src={b.clientAvatar || b.user?.avatarUrl || ''}
                          name={b.clientName || b.user?.firstname || 'Guest'}
                          size={42}
                          borderRadius="50%"
                        />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: '0.98rem', fontWeight: 700, color: '#0f172a', fontFamily: 'Plus Jakarta Sans' }}>
                            {b.serviceName || b.service || 'Grooming Service'}
                          </div>
                          <div style={{ fontSize: '0.76rem', color: '#9a6404', fontWeight: 600, marginTop: '0.15rem', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                              <Users size={12} /> {b.clientName || b.user?.firstname || 'Guest'} {b.phone || b.clientPhone ? `· ${b.phone || b.clientPhone}` : ''}
                            </span>
                          {(b.phone || b.clientPhone) && (
                            <span style={{ display: 'inline-flex', gap: '0.3rem' }}>
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); openWhatsApp(b.phone || b.clientPhone, b.clientName || b.user?.firstname); }}
                                style={{ background: 'rgba(22,163,74,0.1)', border: '1px solid rgba(22,163,74,0.3)', color: '#15803d', padding: '0.15rem 0.45rem', borderRadius: '6px', cursor: 'pointer', fontSize: '0.66rem', fontWeight: 700, fontFamily: 'Plus Jakarta Sans', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}
                                title="Chat on WhatsApp"
                              >
                                <MessageSquare size={10} /> WhatsApp
                              </button>
                              <a
                                href={`tel:${b.phone || b.clientPhone}`}
                                onClick={e => e.stopPropagation()}
                                style={{ background: 'rgba(37,99,235,0.1)', border: '1px solid rgba(37,99,235,0.28)', color: '#2563eb', padding: '0.15rem 0.45rem', borderRadius: '6px', cursor: 'pointer', fontSize: '0.66rem', fontWeight: 700, fontFamily: 'Plus Jakarta Sans', display: 'inline-flex', alignItems: 'center', gap: '0.2rem', textDecoration: 'none' }}
                                title="Call client"
                              >
                                <Phone size={10} /> Call
                              </a>
                            </span>
                          )}
                        </div>
                        </div>
                      </div>
                      <StatusBadge status={b.status || 'pending'} />
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', fontSize: '0.76rem', color: '#475569', marginBottom: '0.85rem', flexWrap: 'wrap' }}>
                      <span><Clock size={12} style={{ verticalAlign: 'middle', marginRight: '3px', color: '#b47806' }} />{b.date || 'TBD'} at {b.time || 'TBD'}</span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                        <Avatar
                          src={b.stylistAvatar || b.stylistId?.avatarUrl || ''}
                          name={b.stylist || 'Stylist'}
                          size={22}
                          borderRadius="50%"
                        />
                        <span>Stylist: {b.stylist || 'Any'}</span>
                      </span>
                    </div>

                    <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', paddingTop: '0.65rem', borderTop: '1px solid rgba(15, 23, 42, 0.08)' }}>
                      {b.status !== 'confirmed' && b.status !== 'completed' && b.status !== 'cancelled' && (
                        <button
                          disabled={updatingId === b._id}
                          onClick={(e) => handleUpdateBookingStatus(b._id, 'confirmed', e)}
                          style={{ flex: 1, minHeight: '44px', padding: '0.55rem 0.85rem', borderRadius: '8px', backgroundColor: '#f5b942', color: '#0f172a', fontWeight: 800, fontSize: '0.78rem', border: 'none', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                        >
                          Confirm
                        </button>
                      )}
                      {b.status === 'confirmed' && (
                        <button
                          disabled={updatingId === b._id}
                          onClick={(e) => handleUpdateBookingStatus(b._id, 'completed', e)}
                          className="keep-white"
                          style={{ flex: 1, minHeight: '44px', padding: '0.55rem 0.85rem', borderRadius: '8px', backgroundColor: '#16a34a', color: '#ffffff', fontWeight: 700, fontSize: '0.78rem', border: 'none', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                        >
                          Complete
                        </button>
                      )}
                      {b.status !== 'cancelled' && b.status !== 'completed' && (
                        <button
                          disabled={updatingId === b._id}
                          onClick={(e) => handleUpdateBookingStatus(b._id, 'cancelled', e)}
                          style={{ minHeight: '44px', padding: '0.55rem 0.85rem', borderRadius: '8px', backgroundColor: 'rgba(239,68,68,0.08)', color: '#dc2626', fontWeight: 700, fontSize: '0.78rem', border: '1px solid rgba(239,68,68,0.28)', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                        >
                          Cancel
                        </button>
                      )}
                      <button
                        onClick={(e) => { e.stopPropagation(); setSelectedBooking(b); }}
                        style={{ minHeight: '44px', padding: '0.55rem 0.85rem', borderRadius: '8px', backgroundColor: '#f8fafc', color: '#334155', fontWeight: 700, fontSize: '0.78rem', border: '1px solid rgba(15, 23, 42, 0.1)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', fontFamily: 'Plus Jakarta Sans' }}
                      >
                        <Eye size={13} /> View Details
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : activeTab === 'users' ? (
            /* --- TAB 3: USER ACCOUNTS MANAGEMENT --- */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.6rem',
                  flexWrap: 'wrap',
                  padding: '0.75rem 1rem',
                  borderRadius: '14px',
                  backgroundColor: secretAccessUnlocked ? '#0f172a' : '#ffffff',
                  border: secretAccessUnlocked ? '1px solid #d4af37' : '1px solid rgba(15, 23, 42, 0.08)',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '0.82rem', fontWeight: 800, color: secretAccessUnlocked ? '#f5b942' : '#0f172a', fontFamily: 'Plus Jakarta Sans', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <KeyRound size={14} />
                    <span>Manual Activation Override</span>
                  </div>
                  <div style={{ fontSize: '0.72rem', color: secretAccessUnlocked ? '#cbd5e1' : '#64748b' }}>
                    {secretAccessUnlocked
                      ? 'Active — tap "Grant Access" or "Activate CORA (30d)" on any user card below.'
                      : 'Hidden extra tool — turn on to activate unpaid accounts or manually grant 30-day CORA access.'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleSecretAccessMode()}
                  style={{
                    padding: '0.48rem 0.9rem',
                    borderRadius: '10px',
                    border: 'none',
                    backgroundColor: secretAccessUnlocked ? '#f5b942' : '#0f172a',
                    color: secretAccessUnlocked ? '#0f172a' : '#ffffff',
                    fontSize: '0.76rem',
                    fontWeight: 800,
                    fontFamily: 'Plus Jakarta Sans',
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  {secretAccessUnlocked ? 'Hide Buttons' : 'Show Grant Access'}
                </button>
              </div>

            {filteredUsers.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '3rem 1.5rem', backgroundColor: '#ffffff', borderRadius: '18px', border: '1px dashed rgba(212,175,55,0.4)' }}>
                <Users size={40} color="#b47806" style={{ marginBottom: '0.75rem' }} />
                <h3 style={{ color: '#0f172a', fontFamily: 'Plus Jakarta Sans', margin: '0 0 0.25rem', fontSize: '1.05rem', fontWeight: 800 }}>No Accounts Found</h3>
                <p style={{ color: '#64748b', fontSize: '0.8rem' }}>{searchQuery || userRoleFilter !== 'all' ? 'Try clearing your search or role filter.' : 'Registered user accounts will appear here.'}</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                {filteredUsers.map(u => {
                  const isStaff = u.role === 'staff' || u.role === 'expert';
                  const isStoreVendor = u.role === 'vendor';
                  const isFoodVendor = u.role === 'food_vendor';
                  const fullName = `${u.firstname || ''} ${u.lastname || ''}`.trim() || 'User Account';
                  return (
                    <div key={u._id} style={{
                      backgroundColor: '#ffffff', borderRadius: '16px', padding: isMobile ? '1rem' : '1.25rem',
                      border: '1px solid rgba(15, 23, 42, 0.08)', boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)',
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                          <Avatar
                            src={u.avatarUrl || ''}
                            name={u.businessName || fullName}
                            size={46}
                            borderRadius="50%"
                            border={isStaff || isStoreVendor || isFoodVendor ? '2px solid #d4af37' : '1px solid rgba(15, 23, 42, 0.12)'}
                          />
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                              <h4 style={{ color: '#0f172a', fontFamily: 'Plus Jakarta Sans', fontWeight: 800, margin: 0, fontSize: '0.98rem' }}>
                                {u.businessName ? `${u.businessName} (${fullName})` : fullName}
                              </h4>
                              <span style={{
                                fontSize: '0.65rem', fontWeight: 800, padding: '0.15rem 0.5rem', borderRadius: '50px',
                                textTransform: 'uppercase', letterSpacing: '0.5px',
                                backgroundColor: isFoodVendor
                                  ? 'rgba(234,88,12,0.12)'
                                  : isStoreVendor
                                  ? 'rgba(16,185,129,0.12)'
                                  : isStaff
                                  ? 'rgba(245,185,66,0.16)'
                                  : 'rgba(37,99,235,0.1)',
                                color: isFoodVendor
                                  ? '#c2410c'
                                  : isStoreVendor
                                  ? '#15803d'
                                  : isStaff
                                  ? '#9a6404'
                                  : '#2563eb',
                                border: isFoodVendor
                                  ? '1px solid rgba(234,88,12,0.3)'
                                  : isStoreVendor
                                  ? '1px solid rgba(16,185,129,0.3)'
                                  : isStaff
                                  ? '1px solid rgba(212,175,55,0.38)'
                                  : '1px solid rgba(37,99,235,0.25)',
                              }}>
                                {isFoodVendor ? 'Food Vendor' : isStoreVendor ? 'Store Vendor' : isStaff ? 'Expert Stylist' : 'Customer'}
                              </span>
                              {u.isVerified ? (
                                <span style={{ fontSize: '0.65rem', color: '#15803d', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                                  <UserCheck size={11} /> Verified
                                </span>
                              ) : (
                                <span style={{ fontSize: '0.64rem', color: '#b45309', backgroundColor: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.3)', borderRadius: '50px', padding: '0.1rem 0.45rem', fontWeight: 700 }}>
                                  Unverified
                                </span>
                              )}
                              {(isStaff || isStoreVendor || isFoodVendor) && (
                                <span style={{
                                  fontSize: '0.64rem',
                                  borderRadius: '50px',
                                  padding: '0.1rem 0.45rem',
                                  fontWeight: 700,
                                  color: u.isActivated ? '#047857' : '#dc2626',
                                  backgroundColor: u.isActivated ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.08)',
                                  border: u.isActivated ? '1px solid rgba(16,185,129,0.28)' : '1px solid rgba(239,68,68,0.25)',
                                }}>
                                  {u.isActivated ? (u.manualAccessGranted ? 'Activated (Free Access)' : 'Paid & Activated') : 'Unpaid / Locked'}
                                </span>
                              )}
                              {(() => {
                                const coraSub = u.assistantSubscription || {};
                                const coraExp = coraSub.expiresAt ? new Date(coraSub.expiresAt).getTime() : 0;
                                const coraActive = Boolean(coraSub.active && coraExp > Date.now());
                                if (!coraActive) return null;
                                return (
                                  <span style={{
                                    fontSize: '0.64rem',
                                    borderRadius: '50px',
                                    padding: '0.1rem 0.45rem',
                                    fontWeight: 800,
                                    color: '#9a6404',
                                    backgroundColor: 'rgba(245,185,66,0.16)',
                                    border: '1px solid rgba(212,175,55,0.4)',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.25rem',
                                  }}>
                                    <Sparkles size={10} />
                                    {String(coraSub.lastReference || '').startsWith('ADMIN-CORA-') ? 'CORA (Admin Free)' : 'CORA Active'}
                                  </span>
                                );
                              })()}
                            </div>
                            <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '0.15rem', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
                              <span>{u.email || 'No email'} {u.phone ? `· ${u.phone}` : ''}</span>
                              {u.phone && (
                                <span style={{ display: 'inline-flex', gap: '0.3rem' }}>
                                  <button
                                    type="button"
                                    onClick={() => openWhatsApp(u.phone, fullName)}
                                    style={{ background: 'rgba(22,163,74,0.1)', border: '1px solid rgba(22,163,74,0.3)', color: '#15803d', padding: '0.15rem 0.45rem', borderRadius: '6px', cursor: 'pointer', fontSize: '0.66rem', fontWeight: 700, fontFamily: 'Plus Jakarta Sans', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}
                                    title="Chat on WhatsApp"
                                  >
                                    <MessageSquare size={10} /> WhatsApp
                                  </button>
                                  <a
                                    href={`tel:${u.phone}`}
                                    style={{ background: 'rgba(37,99,235,0.1)', border: '1px solid rgba(37,99,235,0.28)', color: '#2563eb', padding: '0.15rem 0.45rem', borderRadius: '6px', cursor: 'pointer', fontSize: '0.66rem', fontWeight: 700, fontFamily: 'Plus Jakarta Sans', display: 'inline-flex', alignItems: 'center', gap: '0.2rem', textDecoration: 'none' }}
                                    title="Call user"
                                  >
                                    <Phone size={10} /> Call
                                  </a>
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0, flexWrap: 'wrap' }}>
                          {secretAccessUnlocked && u.role !== 'admin' && (() => {
                            const hasPaidEnough = isFoodVendor || isStoreVendor
                              ? u.isActivated === true && Number(u.activationAmount || 0) >= 4000
                              : isStaff
                              ? u.isActivated === true && Number(u.activationAmount || 0) >= 3000
                              : u.isVerified === true;
                            const hasManual = u.manualAccessGranted === true;
                            const busy = grantingAccessId === u._id;
                            const coraSub = u.assistantSubscription || {};
                            const coraExp = coraSub.expiresAt ? new Date(coraSub.expiresAt).getTime() : 0;
                            const coraActive = Boolean(coraSub.active && coraExp > Date.now());
                            const busyCora = grantingCoraId === u._id;
                            return (
                              <>
                                {(!hasPaidEnough || hasManual) && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleToggleManualAccess(u, !hasManual)}
                                    style={{
                                      padding: '0.55rem 0.85rem',
                                      borderRadius: '10px',
                                      minHeight: '44px',
                                      backgroundColor: hasManual ? 'rgba(245,158,11,0.12)' : 'rgba(16,185,129,0.12)',
                                      border: hasManual ? '1px solid rgba(245,158,11,0.4)' : '1px solid rgba(16,185,129,0.35)',
                                      color: hasManual ? '#b45309' : '#047857',
                                      fontWeight: 800,
                                      fontSize: '0.76rem',
                                      cursor: busy ? 'wait' : 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      gap: '0.3rem',
                                      fontFamily: 'Plus Jakarta Sans',
                                    }}
                                  >
                                    <UserCheck size={13} />
                                    <span>{busy ? 'Saving...' : hasManual ? 'Revoke Access' : 'Grant Access'}</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={busyCora}
                                  onClick={() => handleToggleManualCora(u, !coraActive)}
                                  style={{
                                    padding: '0.55rem 0.85rem',
                                    borderRadius: '10px',
                                    minHeight: '44px',
                                    backgroundColor: coraActive ? 'rgba(245,158,11,0.12)' : 'rgba(212,175,55,0.14)',
                                    border: coraActive ? '1px solid rgba(245,158,11,0.4)' : '1px solid rgba(212,175,55,0.45)',
                                    color: '#9a6404',
                                    fontWeight: 800,
                                    fontSize: '0.76rem',
                                    cursor: busyCora ? 'wait' : 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '0.3rem',
                                    fontFamily: 'Plus Jakarta Sans',
                                  }}
                                >
                                  <Sparkles size={13} />
                                  <span>{busyCora ? 'Saving...' : coraActive ? 'Revoke CORA' : 'Activate CORA (30d)'}</span>
                                </button>
                              </>
                            );
                          })()}

                          <button
                            onClick={() => setUserToDelete(u)}
                            style={{
                              padding: '0.55rem 0.85rem', borderRadius: '10px', minHeight: '44px',
                              backgroundColor: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.28)',
                              color: '#dc2626', fontWeight: 700, fontSize: '0.78rem',
                              cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem',
                              fontFamily: 'Plus Jakarta Sans', transition: 'all 0.15s ease', flexShrink: 0,
                            }}
                          >
                            <Trash2 size={13} /> Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            </div>
          ) : activeTab === 'products' ? (
            /* --- TAB 4: STORE PRODUCTS MANAGEMENT --- */
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div>
                  <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontWeight: 800, fontSize: '1.1rem', color: '#0f172a', margin: 0 }}>
                    Manage Store Products ({filteredProducts.length})
                  </h3>
                  <p style={{ fontSize: '0.78rem', color: '#64748b', margin: '0.15rem 0 0' }}>
                    Products added here are live on the public store page.
                  </p>
                </div>
                <button
                  onClick={handleOpenAddProduct}
                  style={{
                    backgroundColor: '#f5b942', border: 'none', color: '#0f172a',
                    padding: '0.6rem 1.1rem', borderRadius: '10px', fontWeight: 800,
                    fontSize: '0.82rem', fontFamily: 'Plus Jakarta Sans', cursor: 'pointer',
                    display: 'inline-flex', alignItems: 'center', gap: '0.4rem',
                    boxShadow: '0 4px 14px rgba(212,175,55,0.28)'
                  }}
                >
                  <Plus size={16} /> Add Product
                </button>
              </div>

              {filteredProducts.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3.5rem 1.5rem', backgroundColor: '#ffffff', borderRadius: '18px', border: '1px dashed rgba(212,175,55,0.4)' }}>
                  <Tag size={42} color="#b47806" style={{ marginBottom: '0.75rem' }} />
                  <h3 style={{ color: '#0f172a', fontFamily: 'Plus Jakarta Sans', margin: '0 0 0.25rem', fontSize: '1.05rem', fontWeight: 800 }}>No Products Found</h3>
                  <p style={{ color: '#64748b', fontSize: '0.8rem', marginBottom: '1.25rem' }}>{searchQuery ? 'Try clearing your search term.' : 'Click below to upload products to your public store page.'}</p>
                  <button
                    onClick={handleOpenAddProduct}
                    style={{ backgroundColor: '#f5b942', color: '#0f172a', border: 'none', padding: '0.65rem 1.25rem', borderRadius: '10px', fontWeight: 800, fontSize: '0.85rem', fontFamily: 'Plus Jakarta Sans', cursor: 'pointer' }}
                  >
                    + Add Product Now
                  </button>
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : 'repeat(auto-fill, minmax(280px, 1fr))', gap: isMobile ? '0.65rem' : '1rem' }}>
                  {filteredProducts.map(p => (
                    <div
                      key={p._id || p.id}
                      style={{
                        backgroundColor: '#ffffff', borderRadius: '16px', padding: '1rem',
                        border: '1px solid rgba(15, 23, 42, 0.08)', boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)',
                        display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
                      }}
                    >
                      <div>
                        {/* Product Image preview */}
                        <div style={{ position: 'relative', width: '100%', height: '140px', borderRadius: '12px', overflow: 'hidden', marginBottom: '0.75rem', backgroundColor: '#f1f5f9' }}>
                          <img src={p.image} alt={p.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          {p.badge && (
                            <span style={{
                              position: 'absolute', top: '8px', left: '8px',
                              backgroundColor: 'rgba(255, 255, 255, 0.94)', backdropFilter: 'blur(4px)',
                              color: '#9a6404', fontSize: '0.65rem', fontWeight: 800,
                              padding: '0.15rem 0.55rem', borderRadius: '50px',
                              border: '1px solid rgba(212,175,55,0.45)', fontFamily: 'Plus Jakarta Sans'
                            }}>
                              {p.badge}
                            </span>
                          )}
                          <span style={{
                            position: 'absolute', bottom: '8px', right: '8px',
                            backgroundColor: '#ffffff', color: '#0f172a', fontWeight: 900,
                            fontSize: '0.95rem', padding: '0.2rem 0.6rem', borderRadius: '8px',
                            boxShadow: '0 2px 10px rgba(15, 23, 42, 0.14)', fontFamily: 'Plus Jakarta Sans',
                            border: '1px solid rgba(212,175,55,0.4)'
                          }}>
                            ₦{Number(p.price).toLocaleString()}
                          </span>
                        </div>

                        <h4 style={{ fontFamily: 'Plus Jakarta Sans', fontWeight: 800, color: '#0f172a', fontSize: '0.98rem', margin: '0 0 0.25rem' }}>
                          {p.title}
                        </h4>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: '#b47806', fontSize: '0.75rem', fontWeight: 700, marginBottom: '0.4rem' }}>
                          <Star size={12} fill="#f5b942" color="#f5b942" />
                          <span>{p.rating || 4.8}</span>
                        </div>

                        <p style={{ color: '#64748b', fontSize: '0.78rem', margin: '0 0 0.85rem', lineHeight: 1.35, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                          {p.desc || 'No description provided.'}
                        </p>
                      </div>

                      {/* Action buttons */}
                      <div style={{ display: 'flex', gap: '0.35rem', paddingTop: '0.65rem', borderTop: '1px solid rgba(15, 23, 42, 0.08)' }}>
                        <button
                          type="button"
                          onClick={(e) => handleToggleProductStock(p, e)}
                          disabled={updatingId === (p._id || p.id)}
                          style={{
                            flex: 1, padding: '0.45rem 0.4rem', borderRadius: '8px', minHeight: '44px',
                            backgroundColor: p.badge === 'Out of Stock' ? 'rgba(239,68,68,0.1)' : 'rgba(22,163,74,0.1)',
                            border: p.badge === 'Out of Stock' ? '1px solid rgba(239,68,68,0.3)' : '1px solid rgba(22,163,74,0.3)',
                            color: p.badge === 'Out of Stock' ? '#dc2626' : '#15803d',
                            fontWeight: 800, fontSize: '0.72rem',
                            cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontFamily: 'Plus Jakarta Sans', whiteSpace: 'nowrap'
                          }}
                          title="Toggle Stock Availability"
                        >
                          {p.badge === 'Out of Stock' ? 'Out of Stock' : 'In Stock'}
                        </button>
                        <button
                          onClick={() => handleOpenEditProduct(p)}
                          style={{
                            padding: '0.5rem 0.75rem', borderRadius: '8px', minHeight: '44px',
                            backgroundColor: 'rgba(245,185,66,0.14)', border: '1px solid rgba(212,175,55,0.38)',
                            color: '#9a6404', fontWeight: 700, fontSize: '0.75rem',
                            cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.25rem',
                            fontFamily: 'Plus Jakarta Sans'
                          }}
                          title="Edit Product"
                        >
                          <Edit3 size={12} /> Edit
                        </button>
                        <button
                          onClick={() => setProductToDelete(p)}
                          style={{
                            padding: '0.5rem 0.65rem', borderRadius: '8px', minHeight: '44px',
                            backgroundColor: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.28)',
                            color: '#dc2626', fontWeight: 700, fontSize: '0.75rem',
                            cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.25rem',
                            fontFamily: 'Plus Jakarta Sans'
                          }}
                          title="Delete Product"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : activeTab === 'payouts' ? (
            /* --- TAB 6: EXPERT PAYOUTS & WITHDRAWALS --- */
            <div>
              {/* Header & Metrics Banner */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                  <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontWeight: 800, fontSize: '1.1rem', color: '#0f172a', margin: 0 }}>
                    Expert Payouts & Withdrawals ({filteredWithdrawals.length})
                  </h3>
                  <p style={{ fontSize: '0.78rem', color: '#64748b', margin: '0.15rem 0 0' }}>
                    Review, transfer, and settle earnings requested by customers and specialists to their verified bank accounts.
                  </p>
                  <div style={{
                    marginTop: '0.35rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    fontSize: '0.72rem',
                    color: '#9a6404',
                    fontWeight: 700,
                    backgroundColor: 'rgba(245,185,66,0.14)',
                    border: '1px solid rgba(212,175,55,0.35)',
                    padding: '0.2rem 0.6rem',
                    borderRadius: '50px'
                  }}>
                    🗓️ Standard Payout Window: Every 3rd Friday of the Month (Instant Automated Paystack Transfers Active)
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                  <div style={{
                    backgroundColor: '#fef9ec', border: '1px solid rgba(212,175,55,0.35)',
                    padding: '0.45rem 0.85rem', borderRadius: '12px', display: 'flex', flexDirection: 'column'
                  }}>
                    <span style={{ fontSize: '0.65rem', color: '#9a6404', fontWeight: 700, textTransform: 'uppercase' }}>Awaiting Transfer</span>
                    <span style={{ fontSize: '0.92rem', fontWeight: 900, color: '#0f172a', fontFamily: 'Plus Jakarta Sans' }}>
                      ₦{pendingPayoutsVolume.toLocaleString()} ({pendingPayoutsCount})
                    </span>
                  </div>
                  <div style={{
                    backgroundColor: '#ecfdf5', border: '1px solid rgba(22,163,74,0.3)',
                    padding: '0.45rem 0.85rem', borderRadius: '12px', display: 'flex', flexDirection: 'column'
                  }}>
                    <span style={{ fontSize: '0.65rem', color: '#15803d', fontWeight: 700, textTransform: 'uppercase' }}>Settled Volume</span>
                    <span style={{ fontSize: '0.92rem', fontWeight: 900, color: '#0f172a', fontFamily: 'Plus Jakarta Sans' }}>
                      ₦{totalPayoutsVolume.toLocaleString()} ({completedPayoutsCount})
                    </span>
                  </div>
                </div>
              </div>

              {filteredWithdrawals.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3.5rem 1.5rem', backgroundColor: '#ffffff', borderRadius: '18px', border: '1px dashed rgba(212,175,55,0.4)' }}>
                  <DollarSign size={42} color="#b47806" style={{ marginBottom: '0.75rem' }} />
                  <h3 style={{ color: '#0f172a', fontFamily: 'Plus Jakarta Sans', margin: '0 0 0.25rem', fontSize: '1.05rem', fontWeight: 800 }}>No Payout Requests Found</h3>
                  <p style={{ color: '#64748b', fontSize: '0.8rem' }}>
                    {searchQuery || payoutStatusFilter !== 'all' ? 'Try changing your search or status filter.' : 'When specialists withdraw their earnings, payout requests will appear here.'}
                  </p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {filteredWithdrawals.map(w => {
                    const isProcessing = (w.status || 'processing') === 'processing';
                    const isCompleted = w.status === 'completed';
                    const isRejected = w.status === 'rejected';
                    const isCopied = copiedWithdrawalId === w._id;

                    return (
                      <div
                        key={w._id}
                        style={{
                          backgroundColor: '#ffffff',
                          borderRadius: '16px',
                          padding: isMobile ? '1rem' : '1.35rem',
                          border: isProcessing ? '1.5px solid rgba(212,175,55,0.45)' : '1px solid rgba(15, 23, 42, 0.08)',
                          boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)',
                          position: 'relative',
                        }}
                      >
                        {/* Top Header Row */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.85rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <div style={{
                              width: '42px', height: '42px', borderRadius: '12px', flexShrink: 0,
                              background: 'linear-gradient(135deg, #f5b942, #d4af37)',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              color: '#0f172a', fontWeight: 800, fontSize: '0.9rem'
                            }}>
                              {w.expertName?.charAt(0) || 'E'}
                            </div>
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                                <h4 style={{ fontFamily: 'Plus Jakarta Sans', fontWeight: 800, fontSize: '0.98rem', color: '#0f172a', margin: 0 }}>
                                  {w.expertName || 'Specialist'}
                                </h4>
                                <span style={{
                                  fontSize: '0.62rem', fontWeight: 800, padding: '0.1rem 0.45rem', borderRadius: '50px',
                                  textTransform: 'uppercase', letterSpacing: '0.5px',
                                  backgroundColor: 'rgba(245,185,66,0.16)', color: '#9a6404',
                                  border: '1px solid rgba(212,175,55,0.38)'
                                }}>
                                  Specialist Payout
                                </span>
                              </div>
                              <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.1rem' }}>
                                {w.userEmail} · Ref: <span style={{ fontFamily: 'monospace', color: '#9a6404', fontWeight: 700 }}>{w.reference || w._id.slice(-6).toUpperCase()}</span>
                              </div>
                            </div>
                          </div>

                          <div style={{ textAlign: isMobile ? 'left' : 'right' }}>
                            <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#0f172a', fontFamily: 'Plus Jakarta Sans' }}>
                              ₦{Number(w.amount).toLocaleString()}
                            </div>
                            <div style={{ marginTop: '0.2rem' }}>
                              {isProcessing && (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.68rem', fontWeight: 800, padding: '0.2rem 0.6rem', borderRadius: '50px', backgroundColor: 'rgba(234,179,8,0.14)', color: '#a16207', border: '1px solid rgba(234,179,8,0.38)' }}>
                                  <Clock size={11} /> Pending Transfer
                                </span>
                              )}
                              {isCompleted && (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.68rem', fontWeight: 800, padding: '0.2rem 0.6rem', borderRadius: '50px', backgroundColor: 'rgba(22,163,74,0.12)', color: '#15803d', border: '1px solid rgba(22,163,74,0.3)' }}>
                                  <CheckCircle size={11} /> Settled & Transferred
                                </span>
                              )}
                              {isRejected && (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.68rem', fontWeight: 800, padding: '0.2rem 0.6rem', borderRadius: '50px', backgroundColor: 'rgba(239,68,68,0.1)', color: '#dc2626', border: '1px solid rgba(239,68,68,0.28)' }}>
                                  <XCircle size={11} /> Declined & Refunded
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Bank Account Details Card */}
                        <div style={{
                          backgroundColor: '#f8fafc',
                          border: '1px solid rgba(15, 23, 42, 0.08)',
                          borderRadius: '12px',
                          padding: '0.85rem 1rem',
                          marginBottom: '0.85rem',
                          display: 'grid',
                          gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, 1fr)',
                          gap: '0.75rem',
                          fontSize: '0.8rem'
                        }}>
                          <div>
                            <span style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.4px' }}>Bank Name</span>
                            <div style={{ fontWeight: 700, color: '#0f172a', marginTop: '0.15rem' }}>{w.bankName || 'N/A'}</div>
                          </div>
                          <div>
                            <span style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.4px' }}>NUBAN Account Number</span>
                            <div style={{ fontWeight: 800, color: '#9a6404', marginTop: '0.15rem', fontFamily: 'monospace', letterSpacing: '1px' }}>{w.accountNumber}</div>
                          </div>
                          <div>
                            <span style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.4px' }}>Account Holder Name</span>
                            <div style={{ fontWeight: 700, color: '#0f172a', marginTop: '0.15rem' }}>{w.accountName}</div>
                          </div>
                        </div>

                        {/* Settlement / Decline Notes */}
                        {w.rejectionReason && (
                          <div style={{ fontSize: '0.76rem', color: '#dc2626', backgroundColor: 'rgba(239,68,68,0.08)', padding: '0.5rem 0.75rem', borderRadius: '8px', border: '1px solid rgba(239,68,68,0.22)', marginBottom: '0.85rem' }}>
                            <strong>Decline Reason:</strong> {w.rejectionReason} (₦{Number(w.amount).toLocaleString()} refunded to expert wallet)
                          </div>
                        )}
                        {w.settledAt && (
                          <div style={{ fontSize: '0.72rem', color: '#64748b', marginBottom: '0.85rem' }}>
                            Settled on {new Date(w.settledAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </div>
                        )}

                        {/* Action Buttons Bar */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', gap: '0.5rem' }}>
                          <button
                            type="button"
                            onClick={() => handleCopyBankDetails(w)}
                            style={{
                              padding: '0.45rem 0.85rem', borderRadius: '8px', fontSize: '0.75rem', fontWeight: 700,
                              backgroundColor: isCopied ? 'rgba(22,163,74,0.12)' : '#f8fafc',
                              color: isCopied ? '#15803d' : '#334155',
                              border: isCopied ? '1px solid rgba(22,163,74,0.3)' : '1px solid rgba(15, 23, 42, 0.12)',
                              cursor: 'pointer', fontFamily: 'Plus Jakarta Sans', display: 'inline-flex', alignItems: 'center', gap: '0.35rem'
                            }}
                          >
                            {isCopied ? <Check size={13} /> : <Copy size={13} />}
                            {isCopied ? 'Bank Details Copied!' : 'Copy Bank Details'}
                          </button>

                          {isProcessing && (
                            <>
                              <button
                                type="button"
                                disabled={updatingId === w._id}
                                onClick={() => {
                                  setRejectionModalWithdrawal(w);
                                  setRejectionReasonInput('');
                                }}
                                style={{
                                  padding: '0.45rem 0.85rem', borderRadius: '8px', fontSize: '0.75rem', fontWeight: 700,
                                  backgroundColor: 'rgba(239,68,68,0.08)', color: '#dc2626',
                                  border: '1px solid rgba(239,68,68,0.28)', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans',
                                  display: 'inline-flex', alignItems: 'center', gap: '0.35rem'
                                }}
                              >
                                <XCircle size={13} /> Decline & Refund
                              </button>

                              <button
                                type="button"
                                disabled={updatingId === w._id}
                                onClick={() => handleSettlePayout(w._id)}
                                className="keep-white"
                                style={{
                                  padding: '0.45rem 1rem', borderRadius: '8px', fontSize: '0.75rem', fontWeight: 800,
                                  backgroundColor: '#16a34a', color: '#ffffff',
                                  border: 'none', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans',
                                  display: 'inline-flex', alignItems: 'center', gap: '0.35rem',
                                  boxShadow: '0 2px 8px rgba(22,163,74,0.25)'
                                }}
                              >
                                <CheckCircle size={13} /> {updatingId === w._id ? 'Updating...' : 'Mark Settled & Transferred'}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : activeTab === 'video_ads' ? (
            /* --- TAB: AI VIDEO ADS STUDIO --- */
            <div style={{ paddingBottom: '2rem' }}>
              <VideoAdsStudio
                adVideos={adVideos}
                onAddCustomVideo={(ad) => setAdVideos(prev => [...prev, ad])}
                showToast={showToast}
                isMobile={isMobile}
              />
            </div>
          ) : activeTab === 'marketing' ? (
            /* --- TAB 7: BILLBOARDS & MARKETING FLYERS --- */
            <div>
              {/* Hero Banner */}
              <div style={{
                background: 'linear-gradient(135deg, #fffaf0 0%, #f5f3ff 55%, #fef9ec 100%)',
                border: '1px solid rgba(212,175,55,0.3)',
                borderRadius: '20px',
                padding: isMobile ? '1.25rem' : '1.75rem 2rem',
                marginBottom: '1.5rem',
                position: 'relative',
                overflow: 'hidden',
              }}>
                <div style={{ position: 'absolute', top: '-30px', right: '-30px', width: '120px', height: '120px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(212,175,55,0.16) 0%, transparent 70%)', pointerEvents: 'none' }} />
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.4rem' }}>
                      <div style={{ width: '32px', height: '32px', borderRadius: '10px', background: 'linear-gradient(135deg, #d4af37, #f5b942)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Sparkles size={16} color="#0f172a" />
                      </div>
                      <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontWeight: 900, fontSize: isMobile ? '1rem' : '1.2rem', color: '#0f172a', margin: 0 }}>
                        Billboard & Marketing Assets
                      </h3>
                    </div>
                    <p style={{ color: '#475569', fontSize: '0.8rem', margin: 0, maxWidth: '520px' }}>
                      Official promotional templates with live QR codes pointing to <strong style={{ color: '#9a6404' }}>www.stylecorner.world</strong>. View full screen, save high-resolution PNGs, or print for outdoor advertising and social media.
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => window.open('/billboard-flyers', '_blank')}
                      style={{
                        display: 'inline-flex', alignItems: 'center', gap: '0.35rem',
                        padding: '0.55rem 1rem', borderRadius: '10px', fontSize: '0.8rem', fontWeight: 800,
                        background: 'linear-gradient(135deg, #d4af37, #f5b942)',
                        border: 'none',
                        color: '#0f172a', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans',
                        boxShadow: '0 4px 14px rgba(212,175,55,0.28)',
                      }}
                    >
                      <ExternalLink size={13} /> View Marketing Flyers
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadBannerPng('all')}
                      style={{
                        display: 'inline-flex', alignItems: 'center', gap: '0.35rem',
                        padding: '0.55rem 1rem', borderRadius: '10px', fontSize: '0.8rem', fontWeight: 800,
                        background: 'linear-gradient(135deg, #d4af37, #f5b942)', border: 'none',
                        color: '#0f172a', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans',
                        boxShadow: '0 4px 14px rgba(212,175,55,0.28)',
                      }}
                    >
                      <ImageIcon size={13} /> Save PNG
                    </button>
                  </div>
                </div>
              </div>

              {/* Filter Pills */}
              <div style={{ display: 'flex', gap: '0.4rem', overflowX: 'auto', paddingBottom: '0.4rem', marginBottom: '1.25rem', WebkitOverflowScrolling: 'touch' }}>
                {[
                  { id: 'all', label: 'All 3 Templates', count: 3 },
                  { id: 'billboard', label: '1. Landscape Billboard', count: 1 },
                  { id: 'street', label: '2. Street Flyer', count: 1 },
                  { id: 'recruit', label: '3. Recruitment Poster', count: 1 },
                ].map(f => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setMarketingFilter(f.id)}
                    style={{
                      padding: '0.4rem 0.95rem', borderRadius: '8px', fontSize: '0.76rem', fontWeight: 700,
                      backgroundColor: marketingFilter === f.id ? '#f5b942' : '#ffffff',
                      color: marketingFilter === f.id ? '#0f172a' : '#475569',
                      border: marketingFilter === f.id ? '1px solid #d4af37' : '1px solid rgba(15, 23, 42, 0.1)',
                      cursor: 'pointer', flexShrink: 0, fontFamily: 'Plus Jakarta Sans', transition: 'all 0.15s ease',
                      display: 'inline-flex', alignItems: 'center', gap: '0.4rem',
                    }}
                  >
                    {f.label}
                    <span style={{
                      fontSize: '0.64rem', fontWeight: 800, padding: '0.05rem 0.38rem', borderRadius: '50px',
                      backgroundColor: marketingFilter === f.id ? '#0f172a' : '#f1f5f9',
                      color: marketingFilter === f.id ? '#f5b942' : '#475569',
                    }}>{f.count}</span>
                  </button>
                ))}
              </div>

              {/* Template Cards Grid */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fill, minmax(330px, 1fr))',
                gap: '1.4rem',
              }}>

                {/* CARD 1 — Landscape Billboard */}
                {(marketingFilter === 'all' || marketingFilter === 'billboard') && (
                  <div style={{
                    backgroundColor: '#ffffff', borderRadius: '20px',
                    border: '1px solid rgba(212,175,55,0.4)',
                    boxShadow: '0 8px 28px rgba(15, 23, 42, 0.06)',
                    overflow: 'hidden', display: 'flex', flexDirection: 'column',
                  }}>
                    {/* Preview Photo Header */}
                    <div
                      className="keep-white"
                      onClick={() => setActiveBannerModal('billboard')}
                      title="Click to view full banner & scannable QR code"
                      style={{
                        position: 'relative', height: '170px', overflow: 'hidden', cursor: 'pointer',
                        display: 'flex', alignItems: 'flex-end', padding: '1rem', boxSizing: 'border-box',
                      }}
                    >
                      <img src="/banner-braider.jpg" alt="Landscape Billboard" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 20%' }} />
                      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(15,18,26,0.95) 0%, rgba(15,18,26,0.4) 60%, transparent 100%)' }} />
                      <div style={{ position: 'relative', zIndex: 1, width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div>
                          <div style={{ fontSize: '0.55rem', fontWeight: 900, color: '#f5b942', letterSpacing: '2px', textTransform: 'uppercase', marginBottom: '0.2rem' }}>STYLECORNER NIGERIA</div>
                          <div style={{ fontSize: '1.05rem', fontWeight: 900, color: '#ffffff', lineHeight: 1.15 }}>Book Verified Stylists, In Seconds.</div>
                        </div>
                        <div style={{ backgroundColor: 'rgba(245,185,66,0.2)', border: '1px solid rgba(245,185,66,0.4)', padding: '0.2rem 0.55rem', borderRadius: '50px', fontSize: '0.62rem', fontWeight: 800, color: '#f5b942' }}>
                          16:9 Landscape
                        </div>
                      </div>
                    </div>

                    {/* Card Footer */}
                    <div style={{ padding: '1.1rem 1.25rem', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                        <div>
                          <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0f172a', fontFamily: 'Plus Jakarta Sans' }}>1. Landscape Billboard</div>
                          <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Outdoor billboard, salon screens & website hero</div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', backgroundColor: 'rgba(245,185,66,0.14)', border: '1px solid rgba(212,175,55,0.35)', padding: '0.2rem 0.55rem', borderRadius: '50px' }}>
                          <div style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#16a34a' }} />
                          <span style={{ fontSize: '0.65rem', color: '#9a6404', fontWeight: 800 }}>Live QR</span>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText('https://www.stylecorner.world');
                            setCopiedMarketingUrl('billboard');
                            setTimeout(() => setCopiedMarketingUrl(null), 2000);
                          }}
                          style={{
                            flex: 1, minWidth: '90px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem',
                            padding: '0.55rem', borderRadius: '8px', fontSize: '0.73rem', fontWeight: 700,
                            backgroundColor: copiedMarketingUrl === 'billboard' ? 'rgba(22,163,74,0.1)' : '#f8fafc',
                            border: copiedMarketingUrl === 'billboard' ? '1px solid rgba(22,163,74,0.35)' : '1px solid rgba(15, 23, 42, 0.1)',
                            color: copiedMarketingUrl === 'billboard' ? '#15803d' : '#475569',
                            cursor: 'pointer', fontFamily: 'Plus Jakarta Sans',
                          }}
                        >
                          {copiedMarketingUrl === 'billboard' ? <Check size={12} /> : <Copy size={12} />}
                          {copiedMarketingUrl === 'billboard' ? 'Copied!' : 'Copy URL'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveBannerModal('billboard')}
                          style={{
                            flex: 1.2, minWidth: '110px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem',
                            padding: '0.55rem', borderRadius: '8px', fontSize: '0.73rem', fontWeight: 800,
                            backgroundColor: 'rgba(245,185,66,0.16)', border: '1px solid rgba(212,175,55,0.42)',
                            color: '#9a6404', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans',
                          }}
                        >
                          <Eye size={12} /> View Flyer &amp; QR
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadBannerPng('billboard')}
                          style={{
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.25rem',
                            padding: '0.55rem 0.8rem', borderRadius: '8px', fontSize: '0.73rem', fontWeight: 700,
                            backgroundColor: 'rgba(245,185,66,0.12)', border: '1px solid rgba(212,175,55,0.35)',
                            color: '#9a6404', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans',
                          }}
                        >
                          <ImageIcon size={12} /> Save PNG
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* CARD 2 — Street Flyer (Purple Accent) */}
                {(marketingFilter === 'all' || marketingFilter === 'street') && (
                  <div style={{
                    backgroundColor: '#ffffff', borderRadius: '20px',
                    border: '1px solid rgba(147,51,234,0.3)',
                    boxShadow: '0 8px 28px rgba(15, 23, 42, 0.06)',
                    overflow: 'hidden', display: 'flex', flexDirection: 'column',
                  }}>
                    {/* Preview Photo Header */}
                    <div
                      className="keep-white"
                      onClick={() => setActiveBannerModal('street')}
                      title="Click to view full street flyer & scannable QR code"
                      style={{
                        position: 'relative', height: '170px', overflow: 'hidden', cursor: 'pointer',
                        display: 'flex', alignItems: 'flex-end', padding: '1rem', boxSizing: 'border-box',
                      }}
                    >
                      <img src="/banner-barber.jpg" alt="Street Flyer" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 20%' }} />
                      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(15,18,26,0.95) 0%, rgba(15,18,26,0.4) 60%, transparent 100%)' }} />
                      <div style={{ position: 'relative', zIndex: 1, width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div>
                          <div style={{ fontSize: '0.55rem', fontWeight: 900, color: '#c084fc', letterSpacing: '2px', textTransform: 'uppercase', marginBottom: '0.2rem' }}>SMART BEAUTY NETWORK</div>
                          <div style={{ fontSize: '1.05rem', fontWeight: 900, color: '#ffffff', lineHeight: 1.15 }}>Your Next Look. Booked In 30s.</div>
                        </div>
                        <div style={{ backgroundColor: 'rgba(168,85,247,0.2)', border: '1px solid rgba(168,85,247,0.4)', padding: '0.2rem 0.55rem', borderRadius: '50px', fontSize: '0.62rem', fontWeight: 800, color: '#c084fc' }}>
                          4:5 / 9:16 Portrait
                        </div>
                      </div>
                    </div>

                    {/* Card Footer */}
                    <div style={{ padding: '1.1rem 1.25rem', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                        <div>
                          <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0f172a', fontFamily: 'Plus Jakarta Sans' }}>2. Street Flyer</div>
                          <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Salons, malls, street posters & Instagram stories</div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', backgroundColor: 'rgba(147,51,234,0.1)', border: '1px solid rgba(147,51,234,0.28)', padding: '0.2rem 0.55rem', borderRadius: '50px' }}>
                          <div style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#9333ea' }} />
                          <span style={{ fontSize: '0.65rem', color: '#7e22ce', fontWeight: 800 }}>Live QR</span>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText('https://www.stylecorner.world');
                            setCopiedMarketingUrl('street');
                            setTimeout(() => setCopiedMarketingUrl(null), 2000);
                          }}
                          style={{
                            flex: 1, minWidth: '90px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem',
                            padding: '0.55rem', borderRadius: '8px', fontSize: '0.73rem', fontWeight: 700,
                            backgroundColor: copiedMarketingUrl === 'street' ? 'rgba(22,163,74,0.1)' : '#f8fafc',
                            border: copiedMarketingUrl === 'street' ? '1px solid rgba(22,163,74,0.35)' : '1px solid rgba(15, 23, 42, 0.1)',
                            color: copiedMarketingUrl === 'street' ? '#15803d' : '#475569',
                            cursor: 'pointer', fontFamily: 'Plus Jakarta Sans',
                          }}
                        >
                          {copiedMarketingUrl === 'street' ? <Check size={12} /> : <Copy size={12} />}
                          {copiedMarketingUrl === 'street' ? 'Copied!' : 'Copy URL'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveBannerModal('street')}
                          style={{
                            flex: 1.2, minWidth: '110px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem',
                            padding: '0.55rem', borderRadius: '8px', fontSize: '0.73rem', fontWeight: 800,
                            backgroundColor: 'rgba(147,51,234,0.1)', border: '1px solid rgba(147,51,234,0.35)',
                            color: '#7e22ce', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans',
                          }}
                        >
                          <Eye size={12} /> View Flyer &amp; QR
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadBannerPng('street')}
                          style={{
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.25rem',
                            padding: '0.55rem 0.8rem', borderRadius: '8px', fontSize: '0.73rem', fontWeight: 700,
                            backgroundColor: 'rgba(147,51,234,0.08)', border: '1px solid rgba(147,51,234,0.3)',
                            color: '#7e22ce', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans',
                          }}
                        >
                          <ImageIcon size={12} /> Save PNG
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* CARD 3 — Recruitment Poster (Green Accent) */}
                {(marketingFilter === 'all' || marketingFilter === 'recruit') && (
                  <div style={{
                    backgroundColor: '#ffffff', borderRadius: '20px',
                    border: '1px solid rgba(22,163,74,0.3)',
                    boxShadow: '0 8px 28px rgba(15, 23, 42, 0.06)',
                    overflow: 'hidden', display: 'flex', flexDirection: 'column',
                  }}>
                    {/* Preview Photo Header */}
                    <div
                      className="keep-white"
                      onClick={() => setActiveBannerModal('recruit')}
                      title="Click to view full recruitment poster & scannable QR code"
                      style={{
                        position: 'relative', height: '170px', overflow: 'hidden', cursor: 'pointer',
                        display: 'flex', alignItems: 'flex-end', padding: '1rem', boxSizing: 'border-box',
                      }}
                    >
                      <img src="/banner-beauty-team.jpg" alt="Recruitment Poster" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 20%' }} />
                      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(15,18,26,0.95) 0%, rgba(15,18,26,0.4) 60%, transparent 100%)' }} />
                      <div style={{ position: 'relative', zIndex: 1, width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div>
                          <div style={{ fontSize: '0.55rem', fontWeight: 900, color: '#4ade80', letterSpacing: '2px', textTransform: 'uppercase', marginBottom: '0.2rem' }}>STYLECORNER PRO</div>
                          <div style={{ fontSize: '1.05rem', fontWeight: 900, color: '#ffffff', lineHeight: 1.15 }}>Barbers &amp; Braiders: Get Booked.</div>
                        </div>
                        <div style={{ backgroundColor: 'rgba(16,185,129,0.2)', border: '1px solid rgba(16,185,129,0.4)', padding: '0.2rem 0.55rem', borderRadius: '50px', fontSize: '0.62rem', fontWeight: 800, color: '#4ade80' }}>
                          Expert Onboarding
                        </div>
                      </div>
                    </div>

                    {/* Card Footer */}
                    <div style={{ padding: '1.1rem 1.25rem', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                        <div>
                          <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0f172a', fontFamily: 'Plus Jakarta Sans' }}>3. Recruitment Poster</div>
                          <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Barbers, braiders, lash techs &amp; nail artists signup</div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', backgroundColor: 'rgba(22,163,74,0.1)', border: '1px solid rgba(22,163,74,0.28)', padding: '0.2rem 0.55rem', borderRadius: '50px' }}>
                          <div style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#16a34a' }} />
                          <span style={{ fontSize: '0.65rem', color: '#15803d', fontWeight: 800 }}>Live QR</span>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText('https://www.stylecorner.world/role-selection');
                            setCopiedMarketingUrl('recruit');
                            setTimeout(() => setCopiedMarketingUrl(null), 2000);
                          }}
                          style={{
                            flex: 1, minWidth: '90px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem',
                            padding: '0.55rem', borderRadius: '8px', fontSize: '0.73rem', fontWeight: 700,
                            backgroundColor: copiedMarketingUrl === 'recruit' ? 'rgba(22,163,74,0.1)' : '#f8fafc',
                            border: copiedMarketingUrl === 'recruit' ? '1px solid rgba(22,163,74,0.35)' : '1px solid rgba(15, 23, 42, 0.1)',
                            color: copiedMarketingUrl === 'recruit' ? '#15803d' : '#475569',
                            cursor: 'pointer', fontFamily: 'Plus Jakarta Sans',
                          }}
                        >
                          {copiedMarketingUrl === 'recruit' ? <Check size={12} /> : <Copy size={12} />}
                          {copiedMarketingUrl === 'recruit' ? 'Copied!' : 'Copy URL'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveBannerModal('recruit')}
                          style={{
                            flex: 1.2, minWidth: '110px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem',
                            padding: '0.55rem', borderRadius: '8px', fontSize: '0.73rem', fontWeight: 800,
                            backgroundColor: 'rgba(22,163,74,0.1)', border: '1px solid rgba(22,163,74,0.35)',
                            color: '#15803d', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans',
                          }}
                        >
                          <Eye size={12} /> View Flyer &amp; QR
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadBannerPng('recruit')}
                          style={{
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.25rem',
                            padding: '0.55rem 0.8rem', borderRadius: '8px', fontSize: '0.73rem', fontWeight: 700,
                            backgroundColor: 'rgba(22,163,74,0.08)', border: '1px solid rgba(22,163,74,0.3)',
                            color: '#15803d', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans',
                          }}
                        >
                          <ImageIcon size={12} /> Save PNG
                        </button>
                      </div>
                    </div>
                  </div>
                )}

              </div>

              {/* Info Footer Note */}
              <div style={{
                marginTop: '1.5rem', padding: '1rem 1.25rem',
                backgroundColor: '#ffffff',
                border: '1px solid rgba(15, 23, 42, 0.08)',
                borderRadius: '14px',
                display: 'flex', alignItems: 'flex-start', gap: '0.75rem',
              }}>
                <Shield size={15} color="#b47806" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
                <p style={{ fontSize: '0.75rem', color: '#475569', margin: 0, lineHeight: 1.6 }}>
                  <strong style={{ color: '#9a6404' }}>Admin Only</strong> — These marketing assets are private and only visible inside the admin portal. The standalone flyer page (<code style={{ color: '#9a6404', fontSize: '0.72rem', fontWeight: 700 }}>/billboard-flyers</code>) is accessible directly or via print mode. QR codes encode live URLs and are always scannable.
                </p>
              </div>
            </div>
          ) : null}
        </div>
        {/* iOS safe area bottom spacer */}
        <div style={{ height: 'env(safe-area-inset-bottom, 0px)', minHeight: isMobile ? '1rem' : 0 }} />
      </main>

      {/* Order Details Modal */}
      {selectedOrder && (
        <div
          onClick={() => setSelectedOrder(null)}
          style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.48)', backdropFilter: 'blur(8px)', zIndex: 9999, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', padding: isMobile ? '0' : '1rem' }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              backgroundColor: '#ffffff',
              borderRadius: isMobile ? '20px 20px 0 0' : '20px',
              border: '1px solid rgba(15, 23, 42, 0.1)',
              width: '100%', maxWidth: isMobile ? '100%' : '480px',
              maxHeight: isMobile ? '92vh' : '85vh',
              overflowY: 'auto',
              padding: isMobile ? '1.25rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom, 0px))' : '1.5rem',
              boxShadow: '0 -8px 40px rgba(15, 23, 42, 0.16)',
            }}
          >
            {/* Drag handle on mobile */}
            {isMobile && <div style={{ width: '36px', height: '4px', borderRadius: '2px', backgroundColor: 'rgba(15, 23, 42, 0.18)', margin: '0 auto 1rem' }} />}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3 style={{ color: '#0f172a', fontFamily: 'Plus Jakarta Sans', fontWeight: 800, margin: 0, fontSize: '1.1rem' }}>Order Details</h3>
              <button
                onClick={() => setSelectedOrder(null)}
                style={{ background: '#f1f5f9', border: 'none', color: '#475569', cursor: 'pointer', borderRadius: '50%', width: '36px', height: '36px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.1rem' }}
              >✕</button>
            </div>

            <div style={{ fontSize: '0.7rem', color: '#9a6404', fontWeight: 700, fontFamily: 'monospace', marginBottom: '0.85rem' }}>
              ORDER #{(selectedOrder._id || '').slice(-6).toUpperCase()}
            </div>

            <div style={{ display: 'grid', gap: '0.45rem', fontSize: '0.83rem', color: '#334155', marginBottom: '1rem', backgroundColor: '#f8fafc', padding: '0.85rem', borderRadius: '12px', border: '1px solid rgba(15, 23, 42, 0.08)' }}>
              <div><span style={{ color: '#64748b', fontSize: '0.72rem', fontWeight: 600, textTransform: 'uppercase' }}>Customer</span><br /><strong style={{ color: '#0f172a' }}>{selectedOrder.customerInfo?.name || selectedOrder.name || 'N/A'}</strong></div>
              <div><span style={{ color: '#64748b', fontSize: '0.72rem', fontWeight: 600, textTransform: 'uppercase' }}>Email</span><br />{selectedOrder.customerInfo?.email || selectedOrder.email || 'N/A'}</div>
              <div><span style={{ color: '#64748b', fontSize: '0.72rem', fontWeight: 600, textTransform: 'uppercase' }}>Phone</span><br />{selectedOrder.customerInfo?.phone || selectedOrder.phone || 'N/A'}</div>
              <div><span style={{ color: '#64748b', fontSize: '0.72rem', fontWeight: 600, textTransform: 'uppercase' }}>Address</span><br />{selectedOrder.customerInfo?.address || selectedOrder.address || 'N/A'}</div>
            </div>

            <div style={{ borderTop: '1px solid rgba(15, 23, 42, 0.08)', paddingTop: '0.85rem', marginBottom: '0.85rem' }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#9a6404', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '0.5rem' }}>Items Ordered</div>
              {Array.isArray(selectedOrder.items) && selectedOrder.items.length > 0 ? (
                selectedOrder.items.map((item, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.45rem 0', fontSize: '0.82rem', color: '#475569', borderBottom: '1px solid rgba(15, 23, 42, 0.06)' }}>
                    <span>{item.name || item.title} × {item.quantity || 1}</span>
                    <span style={{ color: '#0f172a', fontWeight: 700 }}>₦{Number((item.price || 0) * (item.quantity || 1)).toLocaleString()}</span>
                  </div>
                ))
              ) : (
                <div style={{ padding: '0.45rem 0', fontSize: '0.82rem', color: '#0f172a' }}>
                  {selectedOrder.item || 'Grooming Products'}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1rem', fontWeight: 800, color: '#0f172a', paddingTop: '0.65rem', borderTop: '1px solid rgba(15, 23, 42, 0.08)', marginBottom: '1rem' }}>
              <span>Total Paid</span>
              <span style={{ color: '#b47806' }}>₦{Number(selectedOrder.totalPrice || selectedOrder.price || 0).toLocaleString()}</span>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem' }}>
              {selectedOrder.status !== 'shipped' && selectedOrder.status !== 'completed' && (
                <button
                  onClick={(e) => handleUpdateOrderStatus(selectedOrder._id, 'shipped', e)}
                  style={{ flex: 1, minHeight: '48px', borderRadius: '12px', backgroundColor: '#f5b942', color: '#0f172a', fontWeight: 800, fontSize: '0.85rem', border: 'none', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans' }}
                >
                  Mark Shipped
                </button>
              )}
              {selectedOrder.status === 'shipped' && (
                <button
                  onClick={(e) => handleUpdateOrderStatus(selectedOrder._id, 'completed', e)}
                  className="keep-white"
                  style={{ flex: 1, minHeight: '48px', borderRadius: '12px', backgroundColor: '#16a34a', color: '#fff', fontWeight: 800, fontSize: '0.85rem', border: 'none', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans' }}
                >
                  Mark Completed
                </button>
              )}
              <button
                onClick={() => setSelectedOrder(null)}
                style={{ minHeight: '48px', padding: '0.6rem 1rem', borderRadius: '12px', backgroundColor: '#f8fafc', color: '#475569', fontWeight: 700, fontSize: '0.85rem', border: '1px solid rgba(15, 23, 42, 0.1)', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans' }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Booking Details Modal */}
      {selectedBooking && (
        <div
          onClick={() => setSelectedBooking(null)}
          style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.48)', backdropFilter: 'blur(8px)', zIndex: 9999, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', padding: isMobile ? '0' : '1rem' }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              backgroundColor: '#ffffff',
              borderRadius: isMobile ? '20px 20px 0 0' : '20px',
              border: '1px solid rgba(15, 23, 42, 0.1)',
              width: '100%', maxWidth: isMobile ? '100%' : '480px',
              maxHeight: isMobile ? '92vh' : '85vh',
              overflowY: 'auto',
              padding: isMobile ? '1.25rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom, 0px))' : '1.5rem',
              boxShadow: '0 -8px 40px rgba(15, 23, 42, 0.16)',
            }}
          >
            {isMobile && <div style={{ width: '36px', height: '4px', borderRadius: '2px', backgroundColor: 'rgba(15, 23, 42, 0.18)', margin: '0 auto 1rem' }} />}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3 style={{ color: '#0f172a', fontFamily: 'Plus Jakarta Sans', fontWeight: 800, margin: 0, fontSize: '1.1rem' }}>Booking Details</h3>
              <button
                onClick={() => setSelectedBooking(null)}
                style={{ background: '#f1f5f9', border: 'none', color: '#475569', cursor: 'pointer', borderRadius: '50%', width: '36px', height: '36px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.1rem' }}
              >✕</button>
            </div>

            <div style={{ fontSize: '0.7rem', color: '#9a6404', fontWeight: 700, fontFamily: 'monospace', marginBottom: '0.85rem' }}>
              BOOKING #{(selectedBooking._id || '').slice(-6).toUpperCase()}
            </div>

            <div style={{ display: 'grid', gap: '0.5rem', fontSize: '0.83rem', color: '#334155', marginBottom: '1rem', backgroundColor: '#f8fafc', padding: '0.85rem', borderRadius: '12px', border: '1px solid rgba(15, 23, 42, 0.08)' }}>
              <div><span style={{ color: '#64748b', fontSize: '0.72rem', fontWeight: 600, textTransform: 'uppercase' }}>Service</span><br /><strong style={{ color: '#0f172a' }}>{selectedBooking.serviceName || selectedBooking.service}</strong></div>
              <div>
                <span style={{ color: '#64748b', fontSize: '0.72rem', fontWeight: 600, textTransform: 'uppercase' }}>Client</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginTop: '0.2rem' }}>
                  <Avatar
                    src={selectedBooking.clientAvatar || selectedBooking.user?.avatarUrl || ''}
                    name={selectedBooking.clientName || selectedBooking.user?.firstname || 'Guest'}
                    size={26}
                    borderRadius="50%"
                  />
                  <span>{selectedBooking.clientName || selectedBooking.user?.firstname || 'Guest'}</span>
                </div>
              </div>
              <div><span style={{ color: '#64748b', fontSize: '0.72rem', fontWeight: 600, textTransform: 'uppercase' }}>Email</span><br />{selectedBooking.clientEmail || selectedBooking.email || 'N/A'}</div>
              <div><span style={{ color: '#64748b', fontSize: '0.72rem', fontWeight: 600, textTransform: 'uppercase' }}>Phone</span><br />{selectedBooking.phone || selectedBooking.clientPhone || 'N/A'}</div>
              <div>
                <span style={{ color: '#64748b', fontSize: '0.72rem', fontWeight: 600, textTransform: 'uppercase' }}>Stylist</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginTop: '0.2rem' }}>
                  <Avatar
                    src={selectedBooking.stylistAvatar || selectedBooking.stylistId?.avatarUrl || ''}
                    name={selectedBooking.stylist || 'Verified Specialist'}
                    size={26}
                    borderRadius="50%"
                  />
                  <span style={{ color: '#9a6404', fontWeight: 700 }}>{selectedBooking.stylist || 'Verified Specialist'}</span>
                </div>
              </div>
              <div><span style={{ color: '#64748b', fontSize: '0.72rem', fontWeight: 600, textTransform: 'uppercase' }}>Date & Time</span><br />{selectedBooking.date || 'TBD'} at {selectedBooking.time || 'TBD'}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><span style={{ color: '#64748b', fontSize: '0.72rem', fontWeight: 600, textTransform: 'uppercase' }}>Status: </span><StatusBadge status={selectedBooking.status || 'pending'} /></div>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', paddingTop: '0.5rem' }}>
              {selectedBooking.status !== 'confirmed' && selectedBooking.status !== 'completed' && selectedBooking.status !== 'cancelled' && (
                <button
                  onClick={(e) => handleUpdateBookingStatus(selectedBooking._id, 'confirmed', e)}
                  style={{ flex: 1, minHeight: '48px', borderRadius: '12px', backgroundColor: '#f5b942', color: '#0f172a', fontWeight: 800, fontSize: '0.85rem', border: 'none', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans' }}
                >
                  Confirm Booking
                </button>
              )}
              {selectedBooking.status === 'confirmed' && (
                <button
                  onClick={(e) => handleUpdateBookingStatus(selectedBooking._id, 'completed', e)}
                  className="keep-white"
                  style={{ flex: 1, minHeight: '48px', borderRadius: '12px', backgroundColor: '#16a34a', color: '#fff', fontWeight: 800, fontSize: '0.85rem', border: 'none', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans' }}
                >
                  Complete Service
                </button>
              )}
              <button
                onClick={() => setSelectedBooking(null)}
                style={{ minHeight: '48px', padding: '0.6rem 1rem', borderRadius: '12px', backgroundColor: '#f8fafc', color: '#475569', fontWeight: 700, fontSize: '0.85rem', border: '1px solid rgba(15, 23, 42, 0.1)', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans' }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Delete User Confirmation Modal */}
      {userToDelete && (
        <div
          onClick={() => setUserToDelete(null)}
          style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.48)', backdropFilter: 'blur(8px)', zIndex: 9999, display: 'flex', alignItems: isMobile ? 'flex-end' : 'center', justifyContent: 'center', padding: isMobile ? '0' : '1rem' }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              backgroundColor: '#ffffff',
              borderRadius: isMobile ? '20px 20px 0 0' : '20px',
              border: '1px solid rgba(239,68,68,0.28)',
              width: '100%', maxWidth: isMobile ? '100%' : '420px',
              padding: isMobile ? '1.5rem 1.5rem calc(1.5rem + env(safe-area-inset-bottom, 0px))' : '1.5rem',
              textAlign: 'center', boxShadow: '0 -8px 40px rgba(15, 23, 42, 0.16)',
            }}
          >
            {isMobile && <div style={{ width: '36px', height: '4px', borderRadius: '2px', backgroundColor: 'rgba(15, 23, 42, 0.18)', margin: '0 auto 1.25rem' }} />}

            <div style={{ width: '54px', height: '54px', borderRadius: '50%', backgroundColor: 'rgba(239,68,68,0.1)', color: '#dc2626', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem' }}>
              <AlertTriangle size={28} />
            </div>

            <h3 style={{ color: '#0f172a', fontFamily: 'Plus Jakarta Sans', fontWeight: 800, margin: '0 0 0.5rem', fontSize: '1.15rem' }}>
              Delete User Account?
            </h3>

            <p style={{ color: '#475569', fontSize: '0.85rem', lineHeight: 1.6, marginBottom: '1.5rem' }}>
              Are you sure you want to delete <strong style={{ color: '#0f172a' }}>{userToDelete.firstname} ({userToDelete.email})</strong>? All their profile data and bookings will be wiped.
            </p>

            <div style={{ display: 'flex', gap: '0.65rem' }}>
              <button
                onClick={() => setUserToDelete(null)}
                style={{ flex: 1, minHeight: '50px', borderRadius: '12px', backgroundColor: '#f8fafc', border: '1px solid rgba(15, 23, 42, 0.12)', color: '#475569', fontWeight: 700, fontSize: '0.88rem', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans' }}
              >
                Cancel
              </button>
              <button
                disabled={updatingId === userToDelete._id}
                onClick={() => handleDeleteUserAccount(userToDelete)}
                className="keep-white"
                style={{ flex: 1, minHeight: '50px', borderRadius: '12px', backgroundColor: '#ef4444', border: 'none', color: '#ffffff', fontWeight: 800, fontSize: '0.88rem', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans' }}
              >
                {updatingId === userToDelete._id ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Product Add/Edit Modal */}
      {showProductModal && (
        <div
          onClick={() => setShowProductModal(false)}
          style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.48)', backdropFilter: 'blur(8px)', zIndex: 9999, display: 'flex', alignItems: isMobile ? 'flex-end' : 'center', justifyContent: 'center', padding: isMobile ? '0' : '1rem' }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              backgroundColor: '#ffffff',
              borderRadius: isMobile ? '20px 20px 0 0' : '20px',
              border: '1px solid rgba(15, 23, 42, 0.1)',
              width: '100%', maxWidth: isMobile ? '100%' : '480px',
              maxHeight: isMobile ? '95vh' : '90vh',
              overflowY: 'auto',
              padding: isMobile ? '1.25rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom, 0px))' : '1.5rem',
              boxShadow: '0 -8px 40px rgba(15, 23, 42, 0.16)',
            }}
          >
            {isMobile && <div style={{ width: '36px', height: '4px', borderRadius: '2px', backgroundColor: 'rgba(15, 23, 42, 0.18)', margin: '0 auto 1rem' }} />}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3 style={{ color: '#0f172a', fontFamily: 'Plus Jakarta Sans', fontWeight: 800, margin: 0, fontSize: '1.15rem' }}>
                {editingProduct ? 'Edit Product' : 'Add New Product'}
              </h3>
              <button
                onClick={() => setShowProductModal(false)}
                style={{ background: '#f1f5f9', border: 'none', color: '#475569', cursor: 'pointer', borderRadius: '50%', width: '36px', height: '36px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.1rem' }}
              >✕</button>
            </div>

            <form onSubmit={handleProductSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              {/* Dual Product Photos Section */}
              <div style={{ background: '#fffcf5', padding: '0.85rem', borderRadius: '12px', border: '1px solid rgba(212,175,55,0.35)' }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#9a6404', marginBottom: '0.65rem', fontFamily: 'Plus Jakarta Sans' }}>
                  📸 Product Photos (Up to 2 Photos)
                </div>

                {/* Photo 1: Primary Image */}
                <div style={{ marginBottom: '0.85rem' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: '0.25rem', fontFamily: 'Plus Jakarta Sans' }}>
                    Photo 1: Primary Main Image *
                  </label>

                  {productForm.image && (
                    <div style={{ position: 'relative', width: '100%', height: '110px', borderRadius: '8px', overflow: 'hidden', marginBottom: '0.4rem', border: '1px solid rgba(15, 23, 42, 0.1)' }}>
                      <img src={productForm.image} alt="Main Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                    <input
                      type="url"
                      placeholder="Primary image URL..."
                      value={productForm.image}
                      onChange={e => setProductForm({ ...productForm, image: e.target.value })}
                      style={{ flex: 1, padding: '0.6rem 0.75rem', borderRadius: '8px', border: '1px solid rgba(15, 23, 42, 0.14)', backgroundColor: '#ffffff', color: '#0f172a', fontSize: '16px', fontFamily: 'Plus Jakarta Sans', outline: 'none', minHeight: '44px', boxSizing: 'border-box' }}
                    />
                    <label
                      htmlFor="product-image-upload-1"
                      style={{
                        cursor: uploadingProductImage ? 'not-allowed' : 'pointer',
                        backgroundColor: 'rgba(245,185,66,0.16)', border: '1px solid rgba(212,175,55,0.4)',
                        color: '#9a6404', padding: '0.6rem 0.75rem', borderRadius: '8px', minHeight: '44px',
                        fontSize: '0.75rem', fontWeight: 800, fontFamily: 'Plus Jakarta Sans',
                        display: 'inline-flex', alignItems: 'center', gap: '0.3rem', flexShrink: 0, boxSizing: 'border-box'
                      }}
                    >
                      <Upload size={13} />
                      {uploadingProductImage ? 'Uploading...' : 'Upload'}
                    </label>
                    <input
                      id="product-image-upload-1"
                      type="file"
                      accept="image/*"
                      onChange={handleProductImageUpload}
                      disabled={uploadingProductImage}
                      style={{ display: 'none' }}
                    />
                  </div>
                </div>

                {/* Photo 2: Secondary Image */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: '0.25rem', fontFamily: 'Plus Jakarta Sans' }}>
                    Photo 2: Secondary / Detail Image (Optional)
                  </label>

                  {productForm.secondaryImage && (
                    <div style={{ position: 'relative', width: '100%', height: '110px', borderRadius: '8px', overflow: 'hidden', marginBottom: '0.4rem', border: '1px solid rgba(15, 23, 42, 0.1)' }}>
                      <img src={productForm.secondaryImage} alt="Secondary Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                    <input
                      type="url"
                      placeholder="Secondary image URL..."
                      value={productForm.secondaryImage}
                      onChange={e => setProductForm({ ...productForm, secondaryImage: e.target.value })}
                      style={{ flex: 1, padding: '0.6rem 0.75rem', borderRadius: '8px', border: '1px solid rgba(15, 23, 42, 0.14)', backgroundColor: '#ffffff', color: '#0f172a', fontSize: '16px', fontFamily: 'Plus Jakarta Sans', outline: 'none', minHeight: '44px', boxSizing: 'border-box' }}
                    />
                    <label
                      htmlFor="product-image-upload-2"
                      style={{
                        cursor: uploadingSecondaryImage ? 'not-allowed' : 'pointer',
                        backgroundColor: 'rgba(37,99,235,0.1)', border: '1px solid rgba(37,99,235,0.3)',
                        color: '#2563eb', padding: '0.6rem 0.75rem', borderRadius: '8px', minHeight: '44px',
                        fontSize: '0.75rem', fontWeight: 800, fontFamily: 'Plus Jakarta Sans',
                        display: 'inline-flex', alignItems: 'center', gap: '0.3rem', flexShrink: 0, boxSizing: 'border-box'
                      }}
                    >
                      <Upload size={13} />
                      {uploadingSecondaryImage ? 'Uploading...' : 'Upload'}
                    </label>
                    <input
                      id="product-image-upload-2"
                      type="file"
                      accept="image/*"
                      onChange={handleSecondaryProductImageUpload}
                      disabled={uploadingSecondaryImage}
                      style={{ display: 'none' }}
                    />
                  </div>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem', fontFamily: 'Plus Jakarta Sans' }}>Product Title *</label>
                <input
                  type="text"
                  placeholder="e.g. Atelier Gold Pomade"
                  value={productForm.title}
                  onChange={e => setProductForm({ ...productForm, title: e.target.value })}
                  required
                  style={{ width: '100%', padding: '0.7rem 0.85rem', borderRadius: '10px', border: '1px solid rgba(15, 23, 42, 0.14)', backgroundColor: '#f8fafc', color: '#0f172a', fontSize: '16px', fontFamily: 'Plus Jakarta Sans', outline: 'none', boxSizing: 'border-box', minHeight: '48px' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem', fontFamily: 'Plus Jakarta Sans' }}>Price (₦) *</label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    placeholder="12000"
                    value={productForm.price}
                    onChange={e => setProductForm({ ...productForm, price: e.target.value })}
                    required
                    style={{ width: '100%', padding: '0.7rem 0.85rem', borderRadius: '10px', border: '1px solid rgba(15, 23, 42, 0.14)', backgroundColor: '#f8fafc', color: '#0f172a', fontSize: '16px', fontFamily: 'Plus Jakarta Sans', outline: 'none', boxSizing: 'border-box', minHeight: '48px' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem', fontFamily: 'Plus Jakarta Sans' }}>Badge</label>
                  <input
                    type="text"
                    placeholder="Bestseller / New"
                    value={productForm.badge}
                    onChange={e => setProductForm({ ...productForm, badge: e.target.value })}
                    style={{ width: '100%', padding: '0.7rem 0.85rem', borderRadius: '10px', border: '1px solid rgba(15, 23, 42, 0.14)', backgroundColor: '#f8fafc', color: '#0f172a', fontSize: '16px', fontFamily: 'Plus Jakarta Sans', outline: 'none', boxSizing: 'border-box', minHeight: '48px' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem', fontFamily: 'Plus Jakarta Sans' }}>Rating (1.0 – 5.0)</label>
                <input
                  type="number"
                  step="0.1"
                  min="1"
                  max="5"
                  value={productForm.rating}
                  onChange={e => setProductForm({ ...productForm, rating: e.target.value })}
                  style={{ width: '100%', padding: '0.7rem 0.85rem', borderRadius: '10px', border: '1px solid rgba(15, 23, 42, 0.14)', backgroundColor: '#f8fafc', color: '#0f172a', fontSize: '16px', fontFamily: 'Plus Jakarta Sans', outline: 'none', boxSizing: 'border-box', minHeight: '48px' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem', fontFamily: 'Plus Jakarta Sans' }}>Description</label>
                <textarea
                  rows="3"
                  placeholder="Short product description..."
                  value={productForm.desc}
                  onChange={e => setProductForm({ ...productForm, desc: e.target.value })}
                  style={{ width: '100%', padding: '0.7rem 0.85rem', borderRadius: '10px', border: '1px solid rgba(15, 23, 42, 0.14)', backgroundColor: '#f8fafc', color: '#0f172a', fontSize: '16px', fontFamily: 'Plus Jakarta Sans', outline: 'none', boxSizing: 'border-box', resize: 'vertical' }}
                />
              </div>

              <div style={{ display: 'flex', gap: '0.65rem', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => setShowProductModal(false)}
                  style={{ flex: 1, minHeight: '50px', borderRadius: '12px', backgroundColor: '#f8fafc', border: '1px solid rgba(15, 23, 42, 0.12)', color: '#475569', fontWeight: 700, fontSize: '0.88rem', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updatingId === 'product_submit'}
                  style={{ flex: 1, minHeight: '50px', borderRadius: '12px', backgroundColor: '#f5b942', border: 'none', color: '#0f172a', fontWeight: 800, fontSize: '0.88rem', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans' }}
                >
                  {updatingId === 'product_submit' ? 'Saving...' : editingProduct ? 'Save Changes' : 'Upload Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Product Modal */}
      {productToDelete && (
        <div
          onClick={() => setProductToDelete(null)}
          style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.48)', backdropFilter: 'blur(8px)', zIndex: 9999, display: 'flex', alignItems: isMobile ? 'flex-end' : 'center', justifyContent: 'center', padding: isMobile ? '0' : '1rem' }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              backgroundColor: '#ffffff',
              borderRadius: isMobile ? '20px 20px 0 0' : '20px',
              border: '1px solid rgba(239,68,68,0.28)',
              width: '100%', maxWidth: isMobile ? '100%' : '420px',
              padding: isMobile ? '1.5rem 1.5rem calc(1.5rem + env(safe-area-inset-bottom, 0px))' : '1.5rem',
              textAlign: 'center', boxShadow: '0 -8px 40px rgba(15, 23, 42, 0.16)',
            }}
          >
            {isMobile && <div style={{ width: '36px', height: '4px', borderRadius: '2px', backgroundColor: 'rgba(15, 23, 42, 0.18)', margin: '0 auto 1.25rem' }} />}

            <div style={{ width: '54px', height: '54px', borderRadius: '50%', backgroundColor: 'rgba(239,68,68,0.1)', color: '#dc2626', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem' }}>
              <AlertTriangle size={28} />
            </div>

            <h3 style={{ color: '#0f172a', fontFamily: 'Plus Jakarta Sans', fontWeight: 800, margin: '0 0 0.5rem', fontSize: '1.15rem' }}>
              Delete Product?
            </h3>

            <p style={{ color: '#475569', fontSize: '0.85rem', lineHeight: 1.6, marginBottom: '1.5rem' }}>
              Are you sure you want to remove <strong style={{ color: '#0f172a' }}>"{productToDelete.title}"</strong> from the public store page?
            </p>

            <div style={{ display: 'flex', gap: '0.65rem' }}>
              <button
                onClick={() => setProductToDelete(null)}
                style={{ flex: 1, minHeight: '50px', borderRadius: '12px', backgroundColor: '#f8fafc', border: '1px solid rgba(15, 23, 42, 0.12)', color: '#475569', fontWeight: 700, fontSize: '0.88rem', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans' }}
              >
                Cancel
              </button>
              <button
                disabled={updatingId === productToDelete._id}
                onClick={() => handleDeleteProduct(productToDelete)}
                className="keep-white"
                style={{ flex: 1, minHeight: '50px', borderRadius: '12px', backgroundColor: '#ef4444', border: 'none', color: '#ffffff', fontWeight: 800, fontSize: '0.88rem', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans' }}
              >
                {updatingId === productToDelete._id ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Order Tracking & Communication Sheet (Admin Mode) */}
      <OrderTrackingSheet
        isOpen={!!selectedOrderForTracking}
        onClose={() => setSelectedOrderForTracking(null)}
        order={selectedOrderForTracking}
        isAdmin={true}
        onOrderUpdated={(updated) => {
          setOrders(prev => prev.map(o => o._id === updated._id ? updated : o));
          setSelectedOrderForTracking(updated);
        }}
      />

      <NotificationSheet
        isOpen={showNotificationSheet}
        onClose={() => { setShowNotificationSheet(false); fetchUnreadNotifs(); }}
        onSelectNotification={(notif) => {
          if (notif.orderId) {
            const foundOrder = orders.find(o => o._id === notif.orderId);
            if (foundOrder) setSelectedOrderForTracking(foundOrder);
          }
        }}
      />

      {/* Decline Payout Modal with Auto-Refund Notice */}
      {rejectionModalWithdrawal && (
        <div
          onClick={() => setRejectionModalWithdrawal(null)}
          style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.48)', backdropFilter: 'blur(8px)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              backgroundColor: '#ffffff', borderRadius: '20px', border: '1px solid rgba(15, 23, 42, 0.1)',
              width: '100%', maxWidth: '460px', padding: '1.5rem', boxShadow: '0 20px 40px rgba(15, 23, 42, 0.18)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <div style={{ width: '36px', height: '36px', borderRadius: '10px', backgroundColor: 'rgba(239,68,68,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <AlertTriangle size={18} color="#dc2626" />
                </div>
                <h3 style={{ color: '#0f172a', fontFamily: 'Plus Jakarta Sans', fontWeight: 800, margin: 0, fontSize: '1.1rem' }}>Decline Payout Request</h3>
              </div>
              <button
                onClick={() => setRejectionModalWithdrawal(null)}
                style={{ background: '#f1f5f9', border: 'none', color: '#475569', cursor: 'pointer', borderRadius: '50%', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >✕</button>
            </div>

            <p style={{ fontSize: '0.84rem', color: '#475569', lineHeight: 1.5, margin: '0 0 1rem' }}>
              You are declining the payout of <strong style={{ color: '#9a6404' }}>₦{Number(rejectionModalWithdrawal.amount).toLocaleString()}</strong> for <strong style={{ color: '#0f172a' }}>{rejectionModalWithdrawal.expertName}</strong>.
            </p>

            <div style={{ backgroundColor: '#ecfdf5', border: '1px solid rgba(22,163,74,0.28)', padding: '0.75rem', borderRadius: '10px', marginBottom: '1rem', fontSize: '0.78rem', color: '#15803d' }}>
              💡 <strong>Automatic Wallet Refund:</strong> ₦{Number(rejectionModalWithdrawal.amount).toLocaleString()} will be automatically credited back into their Atelier Wallet balance immediately.
            </div>

            <label className="app-label" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#9a6404', marginBottom: '0.35rem' }}>
              Reason for Declining (Sent to Expert)
            </label>
            <textarea
              rows={3}
              value={rejectionReasonInput}
              onChange={e => setRejectionReasonInput(e.target.value)}
              placeholder="e.g. Account name mismatch with NUBAN, incorrect bank, or specialist cancelled request..."
              style={{
                width: '100%', padding: '0.65rem 0.85rem', borderRadius: '10px',
                border: '1px solid rgba(15, 23, 42, 0.14)', backgroundColor: '#f8fafc', color: '#0f172a',
                fontSize: '0.82rem', fontFamily: 'Plus Jakarta Sans', outline: 'none', boxSizing: 'border-box', resize: 'vertical', marginBottom: '1.25rem'
              }}
            />

            <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setRejectionModalWithdrawal(null)}
                style={{
                  padding: '0.6rem 1.1rem', borderRadius: '10px', backgroundColor: '#f8fafc',
                  border: '1px solid rgba(15, 23, 42, 0.12)', color: '#475569', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans'
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={updatingId === rejectionModalWithdrawal._id}
                onClick={handleConfirmRejectPayout}
                className="keep-white"
                style={{
                  padding: '0.6rem 1.1rem', borderRadius: '10px', backgroundColor: '#ef4444',
                  border: 'none', color: '#ffffff', fontWeight: 800, fontSize: '0.82rem', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans',
                  boxShadow: '0 4px 12px rgba(239,68,68,0.25)'
                }}
              >
                {updatingId === rejectionModalWithdrawal._id ? 'Declining...' : 'Confirm Decline & Refund'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MARKETING BANNER & QR PREVIEW MODAL ── */}
      {activeBannerModal && (
        <div
          onClick={() => setActiveBannerModal(null)}
          style={{
            position: 'fixed', inset: 0, zIndex: 9999,
            backgroundColor: 'rgba(15, 23, 42, 0.52)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: isMobile ? '0.35rem 0.25rem' : '1.5rem',
            boxSizing: 'border-box',
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              backgroundColor: '#ffffff',
              border: '1.5px solid rgba(212, 175, 55, 0.45)',
              borderRadius: isMobile ? '16px' : '28px',
              width: '100%',
              maxWidth: activeBannerModal === 'billboard' ? '820px' : '520px',
              maxHeight: isMobile ? '96vh' : '90vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              boxShadow: '0 25px 60px rgba(15, 23, 42, 0.22)',
              boxSizing: 'border-box',
            }}
          >
            {/* Modal Header */}
            <div style={{
              padding: isMobile ? '0.65rem 0.85rem' : '1rem 1.4rem',
              borderBottom: '1px solid rgba(15, 23, 42, 0.08)',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              backgroundColor: '#f8fafc',
              flexShrink: 0,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
                <img
                  src="/pwa-icon-192.png"
                  alt="StyleCorner Logo"
                  style={{ width: isMobile ? '24px' : '28px', height: isMobile ? '24px' : '28px', borderRadius: '6px', objectFit: 'cover', flexShrink: 0 }}
                />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: isMobile ? '0.82rem' : '1rem', fontWeight: 800, color: '#0f172a', fontFamily: 'Plus Jakarta Sans', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {activeBannerModal === 'billboard' && '1. Landscape Billboard (16:9 Format)'}
                    {activeBannerModal === 'street' && '2. Street Flyer (4:5 / 9:16 Portrait)'}
                    {activeBannerModal === 'recruit' && '3. Recruitment Poster (Pro Onboarding)'}
                  </div>
                  <div style={{
                    fontSize: '0.65rem',
                    color: activeBannerModal === 'street' ? '#7e22ce' : activeBannerModal === 'recruit' ? '#15803d' : '#9a6404',
                    fontWeight: 600
                  }}>
                    {activeBannerModal === 'recruit' ? 'stylecorner.world/role-selection' : 'www.stylecorner.world'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveBannerModal(null)}
                style={{
                  background: '#e2e8f0', border: 'none', color: '#475569',
                  cursor: 'pointer', borderRadius: '50%', width: '30px', height: '30px',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                }}
              >✕</button>
            </div>

            {/* Modal Body / Scrollable Banner Display */}
            <div ref={bannerModalRef} className="keep-white" style={{ padding: isMobile ? '0.4rem 0.3rem' : '1.5rem', overflowY: 'auto', overflowX: 'hidden', flex: 1, boxSizing: 'border-box', backgroundColor: '#f4f6fb' }}>
              {/* 1. Landscape Billboard */}
              {activeBannerModal === 'billboard' && (
                <div style={{
                  backgroundColor: '#08090d',
                  border: '1.5px solid rgba(245, 185, 66, 0.35)',
                  borderRadius: isMobile ? '20px' : '28px',
                  overflow: 'hidden',
                  position: 'relative',
                  display: 'grid',
                  gridTemplateColumns: isMobile ? '1fr' : '1.2fr 1fr',
                  boxSizing: 'border-box',
                }}>
                  <div style={{ padding: isMobile ? '1.25rem 0.95rem' : '2.2rem 2rem', position: 'relative', zIndex: 2, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', backgroundColor: 'rgba(245,185,66,0.1)', border: '1px solid rgba(245,185,66,0.35)', borderRadius: '50px', padding: '0.35rem 0.85rem', marginBottom: '1.1rem', width: 'fit-content' }}>
                      <img src="/pwa-icon-192.png" alt="SC" style={{ width: '16px', height: '16px', borderRadius: '4px', objectFit: 'cover' }} />
                      <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#F5B942', letterSpacing: '0.06em', textTransform: 'uppercase' }}>StyleCorner Nigeria · Verified Network</span>
                    </div>
                    <h2 style={{ fontSize: isMobile ? '1.3rem' : '2rem', fontWeight: 900, color: '#ffffff', lineHeight: 1.1, letterSpacing: '-0.03em', margin: '0 0 0.8rem', fontFamily: 'Plus Jakarta Sans' }}>
                      Book Verified Stylists,<br />Barbers &amp; Braiders.<br />
                      <span style={{ color: '#F5B942' }}>In Seconds.</span>
                    </h2>
                    <p style={{ fontSize: '0.82rem', color: '#94a3b8', lineHeight: 1.55, margin: '0 0 1.1rem', maxWidth: '360px' }}>
                      Nigeria's premier beauty network. AI matches you with top-rated barbers, braiders, lash techs &amp; nail artists near your address.
                    </p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '1.1rem' }}>
                      {['✓ Braiders', '✓ Barbers', '✓ Lash Techs', '✓ Nail Art', '✓ Makeup'].map(p => (
                        <span key={p} style={{ backgroundColor: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '50px', padding: '0.3rem 0.75rem', fontSize: '0.72rem', fontWeight: 700, color: '#e2e8f0' }}>{p}</span>
                      ))}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', color: '#94a3b8', fontSize: '0.78rem', fontWeight: 700 }}>
                      <div>🛡️ 100% Escrow Protected</div>
                      <div>⭐ 4.9★ Community Rated</div>
                      <div>📍 Across Nigeria</div>
                    </div>
                  </div>

                  <div style={{ position: 'relative', minHeight: isMobile ? '220px' : '360px' }}>
                    <img src="/banner-braider.jpg" alt="Braider" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center top' }} />
                    <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(8,9,13,0.95) 0%, transparent 60%)' }} />
                    <div style={{
                      position: 'absolute', bottom: isMobile ? '0.6rem' : '1rem', right: isMobile ? '0.6rem' : '1rem',
                      backgroundColor: 'rgba(8,9,13,0.92)', border: '1.5px solid rgba(245,185,66,0.45)',
                      borderRadius: isMobile ? '14px' : '16px', padding: isMobile ? '0.6rem' : '0.85rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.3rem',
                      width: isMobile ? '125px' : '145px', textAlign: 'center',
                    }}>
                      <div style={{ width: isMobile ? '76px' : '90px', height: isMobile ? '76px' : '90px', backgroundColor: '#fff', borderRadius: '10px', padding: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <QrWorldSvg size={isMobile ? 68 : 82} logoSize={isMobile ? 15 : 18} />
                      </div>
                      <div style={{ fontSize: '0.62rem', fontWeight: 900, color: '#F5B942', textTransform: 'uppercase' }}>Scan to Book</div>
                      <div style={{ fontSize: '0.58rem', fontWeight: 700, color: '#ffffff' }}>www.stylecorner.world</div>
                    </div>
                  </div>
                </div>
              )}

              {/* 2. Street Flyer */}
              {activeBannerModal === 'street' && (
                <div style={{
                  backgroundColor: '#0a0812',
                  border: '2px solid rgba(168,85,247,0.4)',
                  borderRadius: isMobile ? '20px' : '28px',
                  overflow: 'hidden',
                  position: 'relative',
                  display: 'flex', flexDirection: 'column',
                  maxWidth: '520px', margin: '0 auto',
                  boxSizing: 'border-box',
                }}>
                  <div style={{ position: 'relative', height: isMobile ? '200px' : '240px' }}>
                    <img src="/banner-barber.jpg" alt="Barbershop" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 20%' }} />
                    <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, rgba(10,8,18,0.2) 0%, rgba(10,8,18,0.7) 65%, #0a0812 100%)' }} />
                    <div style={{ position: 'absolute', bottom: '1rem', left: '1.25rem', right: '1.25rem', textAlign: 'center' }}>
                      <h2 style={{ fontSize: isMobile ? '1.3rem' : '1.7rem', fontWeight: 900, color: '#ffffff', margin: 0, textShadow: '0 2px 14px rgba(0,0,0,0.8)' }}>
                        Your Next Look.<br />
                        <span style={{ color: '#c084fc' }}>Verified Stylist.</span> Booked In 30s.
                      </h2>
                    </div>
                  </div>
                  <div style={{ padding: isMobile ? '1rem 0.85rem 1.4rem' : '1.25rem 1.5rem 1.8rem', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
                    <div style={{ backgroundColor: 'rgba(168,85,247,0.12)', border: '1px solid rgba(168,85,247,0.4)', borderRadius: '50px', padding: '0.3rem 0.8rem', fontSize: '0.68rem', fontWeight: 800, color: '#c084fc', textTransform: 'uppercase', marginBottom: '0.9rem' }}>
                      ✨ Nigeria's Smart Beauty Network
                    </div>
                    <p style={{ fontSize: '0.82rem', color: '#94a3b8', lineHeight: 1.5, margin: '0 0 1.1rem', maxWidth: '380px' }}>
                      Browse top-rated braiders, barbers, lash techs &amp; makeup artists near your address.
                    </p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0.4rem', marginBottom: '1.25rem' }}>
                      {['Knotless Braids', 'Fades & Beard', 'Volume Lashes', 'Acrylic Nails', 'Soft Glam'].map(t => (
                        <span key={t} style={{ backgroundColor: 'rgba(168,85,247,0.1)', border: '1px solid rgba(168,85,247,0.3)', borderRadius: '50px', padding: '0.3rem 0.75rem', fontSize: '0.72rem', fontWeight: 700, color: '#e9d5ff' }}>{t}</span>
                      ))}
                    </div>
                    <div style={{
                      backgroundColor: 'rgba(168,85,247,0.08)', border: '1.5px solid rgba(168,85,247,0.5)',
                      borderRadius: '20px', padding: '1.1rem 1.5rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem',
                      width: '100%', maxWidth: '260px',
                    }}>
                      <div style={{ width: '120px', height: '120px', backgroundColor: '#fff', borderRadius: '12px', padding: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <QrWorldSvg size={110} logoSize={24} />
                      </div>
                      <div style={{ fontSize: '0.76rem', fontWeight: 900, color: '#c084fc', textTransform: 'uppercase' }}>Scan to Book</div>
                      <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#ffffff' }}>www.stylecorner.world</div>
                    </div>
                  </div>
                </div>
              )}

              {/* 3. Recruitment Poster */}
              {activeBannerModal === 'recruit' && (
                <div style={{
                  backgroundColor: '#060f0a',
                  border: '2px solid rgba(16,185,129,0.4)',
                  borderRadius: isMobile ? '20px' : '28px',
                  overflow: 'hidden',
                  position: 'relative',
                  display: 'flex', flexDirection: 'column',
                  maxWidth: '520px', margin: '0 auto',
                  boxSizing: 'border-box',
                }}>
                  <div style={{ position: 'relative', height: isMobile ? '200px' : '240px' }}>
                    <img src="/banner-beauty-team.jpg" alt="Beauty Team" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 20%' }} />
                    <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, rgba(6,15,10,0.2) 0%, rgba(6,15,10,0.7) 65%, #060f0a 100%)' }} />
                    <div style={{
                      position: 'absolute', bottom: isMobile ? '0.55rem' : '0.85rem', left: isMobile ? '0.4rem' : '1rem', right: isMobile ? '0.4rem' : '1rem',
                      display: 'flex', justifyContent: 'center', gap: isMobile ? '0.35rem' : '0.5rem', zIndex: 2,
                    }}>
                      {[
                        { num: '2,400+', label: 'Active Clients' },
                        { num: '₦0', label: 'Joining Fee' },
                        { num: '24h', label: 'Fast Payouts' },
                      ].map(s => (
                        <div key={s.label} style={{ backgroundColor: 'rgba(6,15,10,0.85)', border: '1px solid rgba(16,185,129,0.3)', borderRadius: '10px', padding: '0.35rem 0.65rem', textAlign: 'center', flex: 1 }}>
                          <div style={{ fontSize: '0.88rem', fontWeight: 900, color: '#4ade80', lineHeight: 1.1 }}>{s.num}</div>
                          <div style={{ fontSize: '0.55rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase' }}>{s.label}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div style={{ padding: '1.25rem 1.5rem 1.8rem', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
                    <div style={{ backgroundColor: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.4)', borderRadius: '50px', padding: '0.3rem 0.8rem', fontSize: '0.68rem', fontWeight: 800, color: '#4ade80', textTransform: 'uppercase', marginBottom: '0.85rem' }}>
                      📢 Calling All Beauty Professionals
                    </div>
                    <h2 style={{ fontSize: isMobile ? '1.3rem' : '1.7rem', fontWeight: 900, color: '#ffffff', margin: '0 0 0.8rem' }}>
                      Are You a Barber, Braider or Stylist?<br />
                      <span style={{ color: '#4ade80' }}>Get Booked. Get Paid.</span>
                    </h2>
                    <p style={{ fontSize: '0.82rem', color: '#94a3b8', lineHeight: 1.5, margin: '0 0 1.1rem', maxWidth: '380px' }}>
                      Join StyleCorner's verified beauty network across Nigeria. Fill your open calendar slots with high-value clients — zero commission for first 3 months.
                    </p>
                    <div style={{
                      backgroundColor: 'rgba(16,185,129,0.07)', border: '1.5px solid rgba(16,185,129,0.5)',
                      borderRadius: '20px', padding: '1.1rem 1.5rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem',
                      width: '100%', maxWidth: '260px',
                    }}>
                      <div style={{ width: '120px', height: '120px', backgroundColor: '#fff', borderRadius: '12px', padding: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <QrRecruitSvg size={110} logoSize={24} />
                      </div>
                      <div style={{ fontSize: '0.76rem', fontWeight: 900, color: '#4ade80', textTransform: 'uppercase' }}>Scan to Join as Expert</div>
                      <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#ffffff' }}>stylecorner.world/role-selection</div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Actions Footer */}
            <div style={{
              padding: isMobile ? '0.7rem 0.85rem' : '1rem 1.4rem',
              borderTop: '1px solid rgba(15, 23, 42, 0.08)',
              display: 'flex', gap: '0.5rem', flexWrap: 'wrap',
              backgroundColor: '#f8fafc',
              justifyContent: 'flex-end',
              flexShrink: 0,
            }}>
              <button
                type="button"
                onClick={() => {
                  const targetUrl = activeBannerModal === 'recruit' ? 'https://www.stylecorner.world/role-selection' : 'https://www.stylecorner.world';
                  navigator.clipboard.writeText(targetUrl);
                  showToast('URL copied to clipboard!', 'success');
                }}
                style={{
                  flex: isMobile ? '1 1 calc(50% - 0.25rem)' : 'none',
                  minHeight: '40px',
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem',
                  padding: '0.5rem 0.85rem', borderRadius: '10px', fontSize: '0.75rem', fontWeight: 700,
                  backgroundColor: '#ffffff', border: '1px solid rgba(15, 23, 42, 0.12)',
                  color: '#475569', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans',
                }}
              >
                <Copy size={13} /> Copy Link
              </button>

              <button
                type="button"
                onClick={() => {
                  const targetDesign = activeBannerModal;
                  window.open(`/billboard-flyers?design=${targetDesign}`, '_blank');
                }}
                style={{
                  flex: isMobile ? '1 1 calc(50% - 0.25rem)' : 'none',
                  minHeight: '40px',
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem',
                  padding: '0.5rem 0.85rem', borderRadius: '10px', fontSize: '0.75rem', fontWeight: 700,
                  backgroundColor: '#ffffff', border: '1px solid rgba(15, 23, 42, 0.12)',
                  color: '#0f172a', cursor: 'pointer', fontFamily: 'Plus Jakarta Sans',
                }}
              >
                <ExternalLink size={13} /> View Full Screen
              </button>

              <button
                type="button"
                onClick={() => handleDownloadBannerPng(activeBannerModal)}
                style={{
                  flex: isMobile ? '1 1 100%' : 'none',
                  minHeight: '44px', width: isMobile ? '100%' : 'auto',
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem',
                  padding: '0.55rem 1.15rem', borderRadius: '10px', fontSize: '0.8rem', fontWeight: 800,
                  background: 'linear-gradient(135deg, #d4af37, #f5b942)',
                  border: 'none',
                  color: '#0f172a',
                  cursor: 'pointer', fontFamily: 'Plus Jakarta Sans',
                  boxShadow: '0 4px 14px rgba(245,185,66,0.28)',
                }}
              >
                <ImageIcon size={14} /> Save PNG
              </button>
            </div>
          </div>
        </div>
      )}


      {/* ── Offscreen High-Definition Flyer Renderers for One-Click PNG Export ── */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          left: '-99999px',
          top: 0,
          pointerEvents: 'none',
          opacity: 0,
          zIndex: -9999,
          display: 'flex',
          flexDirection: 'column',
          gap: '2rem',
        }}
      >
        {/* Billboard (1100px wide, landscape) */}
        <div
          ref={exportBillboardRef}
          style={{
            width: '1100px',
            backgroundColor: '#08090d',
            border: '2px solid rgba(245, 185, 66, 0.45)',
            borderRadius: '28px',
            overflow: 'hidden',
            display: 'grid',
            gridTemplateColumns: '1.2fr 1fr',
            fontFamily: "'Plus Jakarta Sans', sans-serif",
            color: '#ffffff',
            boxSizing: 'border-box',
          }}
        >
          <div style={{ padding: '3rem 2.5rem', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.55rem', backgroundColor: 'rgba(245,185,66,0.1)', border: '1px solid rgba(245,185,66,0.35)', borderRadius: '50px', padding: '0.35rem 0.95rem', marginBottom: '1.3rem', width: 'fit-content' }}>
              <img src="/pwa-icon-192.png" alt="SC" style={{ width: '18px', height: '18px', borderRadius: '5px', objectFit: 'cover' }} />
              <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#F5B942', letterSpacing: '0.08em', textTransform: 'uppercase' }}>StyleCorner Nigeria • Verified Network</span>
            </div>
            <h1 style={{ fontSize: '2.5rem', fontWeight: 900, lineHeight: 1.08, letterSpacing: '-0.03em', margin: '0 0 1rem', color: '#ffffff' }}>
              Book Verified Stylists,<br />Barbers & Braiders.<br />
              <span style={{ color: '#F5B942' }}>In Seconds.</span>
            </h1>
            <p style={{ fontSize: '0.92rem', color: '#94a3b8', lineHeight: 1.6, margin: '0 0 1.4rem', maxWidth: '440px' }}>
              Nigeria's premier beauty network. AI matches you with top-rated barbers, braiders, lash techs & nail artists near your address.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1.4rem' }}>
              {['✔ Braiders', '✔ Barbers', '✔ Lash Techs', '✔ Nail Art', '✔ Makeup'].map(p => (
                <span key={p} style={{ backgroundColor: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '50px', padding: '0.35rem 0.85rem', fontSize: '0.75rem', fontWeight: 700, color: '#e2e8f0' }}>{p}</span>
              ))}
            </div>
            <div style={{ display: 'flex', gap: '1.5rem', color: '#94a3b8', fontSize: '0.8rem', fontWeight: 700 }}>
              <div>🛡️ 100% Escrow Protected</div>
              <div>⭐ 4.9★ Community Rated</div>
              <div>📍 Across Nigeria</div>
            </div>
          </div>
          <div style={{ position: 'relative', minHeight: '440px' }}>
            <img src="/banner-braider.jpg" alt="Braider" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center top' }} />
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(8,9,13,0.95) 0%, transparent 60%)' }} />
            <div style={{
              position: 'absolute', bottom: '1.5rem', right: '1.5rem',
              backgroundColor: 'rgba(8,9,13,0.95)', border: '1.5px solid rgba(245,185,66,0.45)',
              borderRadius: '20px', padding: '1rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem',
              width: '160px', textAlign: 'center',
            }}>
              <div style={{ width: '105px', height: '105px', backgroundColor: '#fff', borderRadius: '12px', padding: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <QrWorldSvg size={95} logoSize={22} />
              </div>
              <div style={{ fontSize: '0.72rem', fontWeight: 900, color: '#F5B942', textTransform: 'uppercase' }}>Scan to Book</div>
              <div style={{ fontSize: '0.64rem', fontWeight: 700, color: '#ffffff' }}>www.stylecorner.world</div>
            </div>
          </div>
        </div>

        {/* Street Flyer (560px wide, portrait) */}
        <div
          ref={exportStreetRef}
          style={{
            width: '560px',
            backgroundColor: '#0a0812',
            border: '2px solid rgba(168,85,247,0.4)',
            borderRadius: '28px',
            overflow: 'hidden',
            fontFamily: "'Plus Jakarta Sans', sans-serif",
            color: '#ffffff',
            boxSizing: 'border-box',
          }}
        >
          <div style={{ position: 'relative', height: '280px' }}>
            <img src="/banner-barber.jpg" alt="Barber" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 20%' }} />
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, rgba(10,8,18,0.2) 0%, rgba(10,8,18,0.7) 65%, #0a0812 100%)' }} />
            <div style={{ position: 'absolute', bottom: '1.2rem', left: '1.5rem', right: '1.5rem', textAlign: 'center' }}>
              <h2 style={{ fontSize: '1.85rem', fontWeight: 900, color: '#ffffff', margin: 0 }}>
                Your Next Look.<br />
                <span style={{ color: '#c084fc' }}>Verified Stylist.</span> Booked In 30s.
              </h2>
            </div>
          </div>
          <div style={{ padding: '1.5rem 2rem 2.2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
            <div style={{ backgroundColor: 'rgba(168,85,247,0.12)', border: '1px solid rgba(168,85,247,0.4)', borderRadius: '50px', padding: '0.35rem 0.9rem', fontSize: '0.72rem', fontWeight: 800, color: '#c084fc', textTransform: 'uppercase', marginBottom: '1rem' }}>
              ⚡ Nigeria's Smart Beauty Network
            </div>
            <p style={{ fontSize: '0.88rem', color: '#94a3b8', lineHeight: 1.55, margin: '0 0 1.25rem', maxWidth: '420px' }}>
              Browse top-rated braiders, barbers, lash techs & makeup artists near your address.
            </p>
            <div style={{
              backgroundColor: 'rgba(168,85,247,0.08)', border: '1.5px solid rgba(168,85,247,0.5)',
              borderRadius: '22px', padding: '1.25rem 1.8rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.45rem',
              width: '100%', maxWidth: '280px',
            }}>
              <div style={{ width: '130px', height: '130px', backgroundColor: '#fff', borderRadius: '14px', padding: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <QrWorldSvg size={118} logoSize={26} />
              </div>
              <div style={{ fontSize: '0.82rem', fontWeight: 900, color: '#c084fc', textTransform: 'uppercase' }}>Scan to Book</div>
              <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#ffffff' }}>www.stylecorner.world</div>
            </div>
          </div>
        </div>

        {/* Recruitment Poster (560px wide, portrait) */}
        <div
          ref={exportRecruitRef}
          style={{
            width: '560px',
            backgroundColor: '#060f0a',
            border: '2px solid rgba(16,185,129,0.4)',
            borderRadius: '28px',
            overflow: 'hidden',
            fontFamily: "'Plus Jakarta Sans', sans-serif",
            color: '#ffffff',
            boxSizing: 'border-box',
          }}
        >
          <div style={{ position: 'relative', height: '280px' }}>
            <img src="/banner-beauty-team.jpg" alt="Beauty Team" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 20%' }} />
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, rgba(6,15,10,0.2) 0%, rgba(6,15,10,0.7) 65%, #060f0a 100%)' }} />
            <div style={{
              position: 'absolute', bottom: '1rem', left: '1.2rem', right: '1.2rem',
              display: 'flex', justifyContent: 'center', gap: '0.6rem', zIndex: 2,
            }}>
              {[
                { num: '2,400+', label: 'Active Clients' },
                { num: '₦0', label: 'Joining Fee' },
                { num: '24h', label: 'Fast Payouts' },
              ].map(s => (
                <div key={s.label} style={{ backgroundColor: 'rgba(6,15,10,0.85)', border: '1px solid rgba(16,185,129,0.3)', borderRadius: '10px', padding: '0.4rem 0.75rem', textAlign: 'center', flex: 1 }}>
                  <div style={{ fontSize: '0.95rem', fontWeight: 900, color: '#4ade80', lineHeight: 1.1 }}>{s.num}</div>
                  <div style={{ fontSize: '0.58rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase' }}>{s.label}</div>
                </div>
              ))}
            </div>
          </div>
          <div style={{ padding: '1.5rem 2rem 2.2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
            <div style={{ backgroundColor: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.4)', borderRadius: '50px', padding: '0.35rem 0.9rem', fontSize: '0.72rem', fontWeight: 800, color: '#4ade80', textTransform: 'uppercase', marginBottom: '0.9rem' }}>
              📢 Calling All Beauty Professionals
            </div>
            <h2 style={{ fontSize: '1.85rem', fontWeight: 900, color: '#ffffff', margin: '0 0 0.8rem' }}>
              Are You a Barber, Braider or Stylist?<br />
              <span style={{ color: '#4ade80' }}>Get Booked. Get Paid.</span>
            </h2>
            <p style={{ fontSize: '0.88rem', color: '#94a3b8', lineHeight: 1.55, margin: '0 0 1.25rem', maxWidth: '420px' }}>
              Join StyleCorner's verified beauty network across Nigeria. Fill your open calendar slots with high-value clients — zero commission for first 3 months.
            </p>
            <div style={{
              backgroundColor: 'rgba(16,185,129,0.07)', border: '1.5px solid rgba(16,185,129,0.5)',
              borderRadius: '22px', padding: '1.25rem 1.8rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.45rem',
              width: '100%', maxWidth: '280px',
            }}>
              <div style={{ width: '130px', height: '130px', backgroundColor: '#fff', borderRadius: '14px', padding: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <QrRecruitSvg size={118} logoSize={26} />
              </div>
              <div style={{ fontSize: '0.82rem', fontWeight: 900, color: '#4ade80', textTransform: 'uppercase' }}>Scan to Join as Expert</div>
              <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#ffffff' }}>stylecorner.world/role-selection</div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Admin Atelier Check-In Desk Modal ── */}
      <CheckInScannerModal
        isOpen={showAdminCheckInDesk}
        onClose={() => setShowAdminCheckInDesk(false)}
        onCheckInComplete={(b) => {
          setBookings(prev => prev.map(item => item._id === b._id ? { ...item, ...b } : item));
          showToast('Client arrival confirmed & verified!', 'success');
        }}
      />
    </div>
  );
};
