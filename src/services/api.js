const API_BASE = '/api';

const getAuthHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

const fetchWithTimeout = async (url, options = {}, timeoutMs = 8000) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    clearTimeout(timer);
    return res;
  } catch (err) {
    clearTimeout(timer);
    if (err.name === 'AbortError') {
      throw new Error('Connection timed out. Please check your internet connection.');
    }
    throw err;
  }
};

// Safe JSON parser — returns null for empty/non-JSON responses
const safeJson = async (res) => {
  const text = await res.text();
  if (!text || !text.trim()) return null;
  try {
    return JSON.parse(text);
  } catch (err) {
    console.error('Non-JSON response from server:', text.substring(0, 200));
    return null;
  }
};

const cache = {
  specialists: null,
  products: null,
};
const cacheTime = {
  specialists: 0,
  products: 0,
};

// Generic in-memory TTL cache + in-flight request deduplication for hot read endpoints
const apiReadCache = new Map(); // key -> { data, time }
const apiInFlight = new Map(); // key -> Promise

const dedupeWithCache = async (key, ttlMs, fetcher, { forceRefresh = false } = {}) => {
  const now = Date.now();
  if (!forceRefresh) {
    const cached = apiReadCache.get(key);
    if (cached && now - cached.time < ttlMs) {
      return cached.data;
    }
    if (apiInFlight.has(key)) {
      return apiInFlight.get(key);
    }
  }

  const promise = Promise.resolve()
    .then(fetcher)
    .then((result) => {
      apiReadCache.set(key, { data: result, time: Date.now() });
      return result;
    })
    .finally(() => {
      apiInFlight.delete(key);
    });

  apiInFlight.set(key, promise);
  return promise;
};

const invalidatePublicCaches = (...prefixes) => {
  cache.specialists = null;
  cacheTime.specialists = 0;
  cache.products = null;
  cacheTime.products = 0;
  if (prefixes.length === 0) {
    apiReadCache.clear();
    return;
  }
  for (const key of apiReadCache.keys()) {
    if (prefixes.some((p) => key === p || key.startsWith(`${p}:`))) {
      apiReadCache.delete(key);
    }
  }
};

export const api = {
  // Authentication
  register: async (userData) => {
    const res = await fetchWithTimeout(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Registration failed');
    return data;
  },

  verifyOtp: async (email, code) => {
    const res = await fetchWithTimeout(`${API_BASE}/auth/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, code }),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Verification failed');
    return data;
  },

  resendOtp: async (email) => {
    const res = await fetchWithTimeout(`${API_BASE}/auth/resend-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Resend verification failed');
    return data;
  },

  forgotPassword: async (email) => {
    const res = await fetchWithTimeout(`${API_BASE}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to send reset code');
    return data;
  },

  verifyResetOtp: async (email, otpCode) => {
    const res = await fetchWithTimeout(`${API_BASE}/auth/verify-reset-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, otpCode }),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Invalid verification code');
    return data;
  },

  resetPassword: async (email, otpCode, newPassword) => {
    const res = await fetchWithTimeout(`${API_BASE}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, otpCode, newPassword }),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to reset password');
    return data;
  },

  login: async (credentials) => {
    const res = await fetchWithTimeout(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
    });
    const data = await safeJson(res);
    if (!data) {
      throw new Error('Server returned an empty response. Please make sure the backend server is running on port 5000.');
    }
    if (!res.ok) {
      if (data.error === 'unverified') {
        const errorObj = new Error(data.message || 'Please verify your email.');
        errorObj.isUnverified = true;
        errorObj.email = data.email;
        throw errorObj;
      }
      throw new Error(data.error || 'Login failed');
    }
    return data;
  },

  getMe: async () => {
    const res = await fetchWithTimeout(`${API_BASE}/auth/me`, {
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to fetch user');
    return data;
  },

  updateProfile: async (profileData) => {
    const res = await fetchWithTimeout(`${API_BASE}/users/profile`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(profileData),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to update profile');
    invalidatePublicCaches('specialists', 'gallery', 'vendors', 'vendor');
    return data;
  },

  // Portfolio / Lookbook Management
  getPortfolio: async () => {
    const res = await fetchWithTimeout(`${API_BASE}/users/portfolio`, {
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to fetch portfolio');
    return data || { portfolio: [], services: [], specialties: [] };
  },

  addPortfolioSample: async ({ imageUrl, service, title, description, duration, price, clientNote }) => {
    const res = await fetchWithTimeout(`${API_BASE}/users/portfolio`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ imageUrl, service, title, description, duration, price, clientNote }),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to add portfolio sample');
    invalidatePublicCaches('specialists', 'gallery');
    return data;
  },

  deletePortfolioSample: async (sampleId) => {
    const res = await fetchWithTimeout(`${API_BASE}/users/portfolio/${sampleId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to delete portfolio sample');
    invalidatePublicCaches('specialists', 'gallery');
    return data;
  },

  deleteAccount: async () => {
    const res = await fetchWithTimeout(`${API_BASE}/users/account`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to delete account');
    return data;
  },

  acceptTerms: async () => {
    const res = await fetchWithTimeout(`${API_BASE}/users/accept-terms`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to accept terms');
    return data?.user;
  },

  // Referrals & Rewards
  getMyReferralStats: async () => {
    const res = await fetchWithTimeout(`${API_BASE}/referrals/my-stats`, {
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to fetch referral stats');
    return data;
  },

  validateReferralCode: async (code) => {
    const res = await fetchWithTimeout(`${API_BASE}/referrals/validate/${encodeURIComponent(code)}`);
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Invalid referral code');
    return data;
  },

  // Specialists & AI Matcher (Deduplicated & Cached for instant navigation)
  getSpecialists: async (options = {}) => {
    try {
      const data = await dedupeWithCache(
        'specialists',
        20000,
        async () => {
          const res = await fetchWithTimeout(`${API_BASE}/specialists`);
          const json = await safeJson(res);
          if (!res.ok) throw new Error(json?.error || 'Failed to fetch specialists');
          const list = Array.isArray(json) ? json : [];
          cache.specialists = list;
          cacheTime.specialists = Date.now();
          if (list.length > 0) {
            try { localStorage.setItem('cached_specialists_offline', JSON.stringify(list)); } catch {}
          }
          return list;
        },
        options
      );
      return data;
    } catch (err) {
      if (cache.specialists) return cache.specialists;
      try {
        const saved = localStorage.getItem('cached_specialists_offline');
        if (saved) return JSON.parse(saved);
      } catch {}
      throw err;
    }
  },

  // Public Lookbook / Gallery Feed (authentic uploads from verified experts)
  getGalleryItems: async (options = {}) => {
    return dedupeWithCache(
      'gallery',
      20000,
      async () => {
        try {
          const res = await fetchWithTimeout(`${API_BASE}/gallery`);
          const data = await safeJson(res);
          if (res.ok && Array.isArray(data)) return data;
        } catch (e) {
          console.warn('Direct gallery API fetch notice:', e.message);
        }
        // Fallback: extract from specialists endpoint
        try {
          const specialists = await api.getSpecialists(options);
          const items = [];
          if (Array.isArray(specialists)) {
            specialists.forEach((spec) => {
              if (spec.isVerified && Array.isArray(spec.portfolio)) {
                const specName = spec.name || `${spec.firstname || ''} ${spec.lastname || ''}`.trim() || 'Verified Specialist';
                const loc = spec.businessAddress || spec.address || spec.location || [spec.lga, spec.state].filter(Boolean).join(', ') || 'Verified Studio';
                spec.portfolio.forEach((p, idx) => {
                  if (p && p.imageUrl) {
                    items.push({
                      id: p._id ? p._id.toString() : `${spec._id}-${idx}`,
                      expertId: spec._id,
                      stylist: specName,
                      expertAvatar: spec.avatarUrl || spec.profileImage || '',
                      studio: spec.businessAddress || `${specName}'s Studio`,
                      location: loc,
                      category: p.service || 'General',
                      title: p.title || `${p.service || 'Look'} by ${specName}`,
                      desc: p.description || p.clientNote || '',
                      duration: p.duration || 'Flexible',
                      price: p.price ? Number(String(p.price).replace(/[^0-9]/g, '')) || 0 : 0,
                      displayPrice: p.price ? String(p.price) : '',
                      image: p.imageUrl,
                      rating: spec.rating || 5.0,
                      reviewCount: Array.isArray(spec.reviews) ? spec.reviews.length : 0,
                      createdAt: p.createdAt || new Date(),
                    });
                  }
                });
              }
            });
          }
          return items;
        } catch {
          return [];
        }
      },
      options
    );
  },

  matchAiSpecialist: async (requestText, primaryService, secondaryService, locationDetails = {}) => {
    const res = await fetchWithTimeout(`${API_BASE}/ai/match-specialist`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        requestText,
        primaryService,
        secondaryService,
        state: locationDetails?.state || '',
        location: locationDetails?.location || '',
        address: locationDetails?.address || '',
      }),
    });
    const data = await safeJson(res);
    if (!res.ok) {
      const err = new Error(data?.error || 'AI Matcher failed');
      err.status = res.status;
      err.subscriptionRequired = Boolean(data?.subscriptionRequired || res.status === 401 || res.status === 403);
      err.assistantStatus = data?.status;
      throw err;
    }
    return data;
  },

  // Bookings
  getBookings: async () => {
    const res = await fetchWithTimeout(`${API_BASE}/bookings`, {
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to fetch bookings');
    return data;
  },

  getBusySlots: async (stylist, stylistId, date) => {
    try {
      const params = new URLSearchParams();
      if (stylist) params.append('stylist', stylist);
      if (stylistId) params.append('stylistId', stylistId);
      if (date) params.append('date', date);
      const res = await fetchWithTimeout(`${API_BASE}/bookings/busy-slots?${params.toString()}`);
      const data = await safeJson(res);
      return data?.busySlots || [];
    } catch {
      return [];
    }
  },

  createBooking: async (bookingData) => {
    const res = await fetchWithTimeout(`${API_BASE}/bookings`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(bookingData),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to save booking');
    return data;
  },

  updateBookingStatus: async (id, updateData) => {
    const payload = typeof updateData === 'string' ? { status: updateData } : updateData;
    const res = await fetchWithTimeout(`${API_BASE}/bookings/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to update booking');
    return data;
  },

  rescheduleBooking: async (id, date, time) => {
    const res = await fetchWithTimeout(`${API_BASE}/bookings/${encodeURIComponent(id)}/reschedule`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify({ date, time }),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to reschedule booking');
    return data;
  },

  verifyCheckIn: async ({ code, bookingId }) => {
    const res = await fetchWithTimeout(`${API_BASE}/bookings/verify-checkin`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ code, bookingId }),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to verify check-in');
    return data;
  },

  checkInBooking: async (id) => {
    const res = await fetchWithTimeout(`${API_BASE}/bookings/${id}/check-in`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to check in appointment');
    return data;
  },

  getCalendarIcsUrl: (id) => `${API_BASE}/bookings/${id}/calendar.ics`,

  deleteBooking: async (id) => {
    const res = await fetchWithTimeout(`${API_BASE}/bookings/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to delete booking');
    return data;
  },

  clearBookingHistory: async () => {
    const res = await fetchWithTimeout(`${API_BASE}/bookings/clear-history`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to clear booking history');
    return data;
  },

  // Booking Chat (Customer <-> Specialist, paid bookings only)
  getBookingMessages: async (bookingId) => {
    const res = await fetchWithTimeout(`${API_BASE}/bookings/${bookingId}/messages`, {
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to fetch booking messages');
    return data || { messages: [] };
  },

  sendBookingMessage: async (bookingId, text) => {
    const res = await fetchWithTimeout(`${API_BASE}/bookings/${bookingId}/messages`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ text }),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to send message');
    return data;
  },

  // Orders
  getOrders: async () => {
    const res = await fetchWithTimeout(`${API_BASE}/orders`, {
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to fetch orders');
    return data;
  },

  createOrder: async (orderData) => {
    const res = await fetchWithTimeout(`${API_BASE}/orders`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(orderData),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to place order');
    return data;
  },

  updateOrderStatus: async (id, updateData) => {
    const payload = typeof updateData === 'string' ? { status: updateData } : updateData;
    const res = await fetchWithTimeout(`${API_BASE}/orders/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to update order');
    return data;
  },

  updateOrderTracking: async (id, trackingData) => {
    const res = await fetchWithTimeout(`${API_BASE}/orders/${id}/tracking`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(trackingData),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to update order tracking');
    return data;
  },

  addOrderMessage: async (id, text) => {
    const res = await fetchWithTimeout(`${API_BASE}/orders/${id}/messages`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ text }),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to send message');
    return data;
  },


  // Admin User Management
  getAdminUsers: async () => {
    const res = await fetchWithTimeout(`${API_BASE}/admin/users`, {
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to fetch user accounts');
    return data;
  },

  setAdminUserManualAccess: async (userId, grant = true) => {
    const res = await fetchWithTimeout(`${API_BASE}/admin/users/${encodeURIComponent(userId)}/manual-access`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify({ grant }),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to update manual access');
    return data;
  },

  setAdminUserCoraAccess: async (userId, grant = true, days = 30) => {
    const res = await fetchWithTimeout(`${API_BASE}/admin/users/${encodeURIComponent(userId)}/manual-cora`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify({ grant, days }),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to update CORA access');
    return data;
  },

  deleteAdminUser: async (userId) => {
    const res = await fetchWithTimeout(`${API_BASE}/admin/users/${userId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to delete user account');
    return data;
  },

  // Products (Deduplicated, Cached & Offline-ready)
  getProducts: async (options = {}) => {
    try {
      return await dedupeWithCache(
        'products',
        15000,
        async () => {
          const res = await fetchWithTimeout(`${API_BASE}/products`);
          const data = await safeJson(res);
          if (!res.ok) throw new Error(data?.error || 'Failed to fetch products');
          if (Array.isArray(data) && data.length > 0) {
            try { localStorage.setItem('cached_products_offline', JSON.stringify(data)); } catch {}
          }
          return Array.isArray(data) ? data : [];
        },
        options
      );
    } catch (err) {
      console.warn('Network request failed for products, loading offline products cache:', err.message);
      const cached = localStorage.getItem('cached_products_offline');
      if (cached) {
        try {
          return JSON.parse(cached);
        } catch (e) { }
      }
      throw err;
    }
  },

  createProduct: async (productData) => {
    const res = await fetchWithTimeout(`${API_BASE}/products`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(productData),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to create product');
    invalidatePublicCaches('products', 'vendors');
    return data;
  },

  updateProduct: async (id, productData) => {
    const res = await fetchWithTimeout(`${API_BASE}/products/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(productData),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to update product');
    invalidatePublicCaches('products', 'vendors', 'vendor');
    return data;
  },

  deleteProduct: async (id) => {
    const res = await fetchWithTimeout(`${API_BASE}/products/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to delete product');
    invalidatePublicCaches('products', 'vendors', 'vendor');
    return data;
  },

  // Notifications API
  getNotifications: async () => {
    const res = await fetchWithTimeout(`${API_BASE}/notifications?_t=${Date.now()}`, {
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to fetch notifications');
    return data || { notifications: [], unreadCount: 0 };
  },

  markNotificationRead: async (id) => {
    const res = await fetchWithTimeout(`${API_BASE}/notifications/${id}/read`, {
      method: 'PUT',
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to update notification');
    return data;
  },

  markAllNotificationsRead: async () => {
    const res = await fetchWithTimeout(`${API_BASE}/notifications/read-all`, {
      method: 'PUT',
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to mark notifications read');
    return data;
  },

  deleteNotification: async (id) => {
    const res = await fetchWithTimeout(`${API_BASE}/notifications/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to delete notification');
    return data;
  },

  // Specialist Reviews API
  postReview: async (reviewData) => {
    const res = await fetchWithTimeout(`${API_BASE}/reviews`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(reviewData),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to submit review');
    return data;
  },

  getSpecialistReviews: async (stylistName) => {
    try {
      const res = await fetchWithTimeout(`${API_BASE}/reviews/specialist/${encodeURIComponent(stylistName)}`);
      const data = await safeJson(res);
      // 404 means no reviews yet — return empty array gracefully
      if (res.status === 404) return [];
      if (!res.ok) throw new Error(data?.error || 'Failed to fetch specialist reviews');
      return Array.isArray(data) ? data : [];
    } catch (err) {
      if (err.name === 'AbortError' || err.message?.includes('timed out')) throw err;
      return [];
    }
  },

  getMyReviews: async () => {
    const res = await fetchWithTimeout(`${API_BASE}/reviews/my`, {
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to fetch my reviews');
    return Array.isArray(data) ? data : [];
  },

  // Specialist Direct Inquiry / Message
  sendSpecialistInquiry: async ({ specialistName, specialistId, message, service }) => {
    const res = await fetchWithTimeout(`${API_BASE}/messages/inquiry`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ specialistName, specialistId, message, service }),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to send inquiry');
    return data;
  },


  submitContact: async ({ name, email, message }) => {
    const res = await fetchWithTimeout(`${API_BASE}/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, message }),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to submit message');
    return data;
  },

  // Wallet API
  getWalletBalance: async () => {
    const res = await fetchWithTimeout(`${API_BASE}/wallet`, {
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to fetch wallet');
    return data || { walletBalance: 0 };
  },

  // Direct wallet top-up requires verified Paystack gateway confirmation
  topupWallet: async () => {
    throw new Error('Direct demo top-up is disabled. Please fund your wallet securely via Paystack.');
  },

  payWithWallet: async (amount, orderId = null, bookingId = null, description = '', { bookingData = null, orderData = null } = {}) => {
    const res = await fetchWithTimeout(`${API_BASE}/wallet/pay`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ amount, orderId, bookingId, bookingData, orderData, description }),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Payment failed');
    return data;
  },

  // Expert Account Activation — ₦3,000 one-time payment
  activateExpertAccount: async ({ reference, amount }) => {
    const res = await fetchWithTimeout(`${API_BASE}/experts/activate`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ reference, amount }),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Activation failed');
    invalidatePublicCaches('specialists', 'gallery');
    return data;
  },

  // Vendor Account Activation — ₦4,000 one-time payment (Normal Store Vendor & Food Vendor)
  activateVendorAccount: async ({ reference, amount }) => {
    const res = await fetchWithTimeout(`${API_BASE}/vendors/activate`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ reference, amount }),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Vendor activation failed');
    invalidatePublicCaches('vendors', 'vendor', 'products', 'foodItems');
    return data;
  },

  // Normal Store Vendor Inventory (role === 'vendor' only)
  getVendorProducts: async () => {
    const res = await fetchWithTimeout(`${API_BASE}/vendor/products?_t=${Date.now()}`, {
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to load vendor products');
    return Array.isArray(data) ? data : [];
  },

  createVendorProduct: async (productData) => {
    const res = await fetchWithTimeout(`${API_BASE}/vendor/products`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(productData),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to create store item');
    invalidatePublicCaches('products', 'vendors', 'vendor');
    return data;
  },

  updateVendorProduct: async (id, productData) => {
    const res = await fetchWithTimeout(`${API_BASE}/vendor/products/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(productData),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to update store item');
    invalidatePublicCaches('products', 'vendors', 'vendor');
    return data;
  },

  deleteVendorProduct: async (id) => {
    const res = await fetchWithTimeout(`${API_BASE}/vendor/products/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to delete store item');
    invalidatePublicCaches('products', 'vendors', 'vendor');
    return data;
  },

  // Dedicated Food & Snacks Menu (Deduplicated & Cached)
  getFoodItems: async (options = {}) => {
    return dedupeWithCache(
      'foodItems',
      15000,
      async () => {
        const res = await fetchWithTimeout(`${API_BASE}/food-items`);
        const data = await safeJson(res);
        if (!res.ok) throw new Error(data?.error || 'Failed to load food menu');
        return Array.isArray(data) ? data : [];
      },
      options
    );
  },

  getVendorFoodItems: async () => {
    const res = await fetchWithTimeout(`${API_BASE}/food-vendor/items?_t=${Date.now()}`, {
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to load kitchen menu');
    return Array.isArray(data) ? data : [];
  },

  createFoodItem: async (itemData) => {
    const res = await fetchWithTimeout(`${API_BASE}/food-vendor/items`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(itemData),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to add menu item');
    invalidatePublicCaches('foodItems', 'vendors', 'vendor');
    return data;
  },

  updateFoodItem: async (id, itemData) => {
    const res = await fetchWithTimeout(`${API_BASE}/food-vendor/items/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(itemData),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to update menu item');
    invalidatePublicCaches('foodItems', 'vendors', 'vendor');
    return data;
  },

  deleteFoodItem: async (id) => {
    const res = await fetchWithTimeout(`${API_BASE}/food-vendor/items/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to remove menu item');
    invalidatePublicCaches('foodItems', 'vendors', 'vendor');
    return data;
  },

  // Public Vendors Directory & Individual Vendor Menu/Storefront (Deduplicated & Cached)
  getVendors: async (options = {}) => {
    try {
      return await dedupeWithCache(
        'vendors',
        15000,
        async () => {
          const res = await fetchWithTimeout(`${API_BASE}/vendors`);
          const data = await safeJson(res);
          if (!res.ok) throw new Error(data?.error || 'Failed to fetch vendors');
          const list = Array.isArray(data) ? data : [];
          if (list.length > 0) {
            try { localStorage.setItem('cached_vendors_offline', JSON.stringify(list)); } catch {}
          }
          return list;
        },
        options
      );
    } catch (err) {
      try {
        const cached = localStorage.getItem('cached_vendors_offline');
        if (cached) return JSON.parse(cached);
      } catch {}
      throw err;
    }
  },

  getVendorMenuById: async (id, options = {}) => {
    return dedupeWithCache(
      `vendor:${id}`,
      15000,
      async () => {
        const res = await fetchWithTimeout(`${API_BASE}/vendors/${encodeURIComponent(id)}`);
        const data = await safeJson(res);
        if (!res.ok) throw new Error(data?.error || 'Vendor not found');
        return data;
      },
      options
    );
  },

  confirmOrderDelivery: async (orderId) => {
    const res = await fetchWithTimeout(`${API_BASE}/orders/${encodeURIComponent(orderId)}/confirm-delivery`, {
      method: 'PUT',
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to confirm delivery');
    return data;
  },

  // Paystack & Withdrawal API (Static lookups cached for 5 minutes)
  getPaystackConfig: async () => {
    return dedupeWithCache('paystackConfig', 300000, async () => {
      const res = await fetchWithTimeout(`${API_BASE}/config/paystack`);
      const data = await safeJson(res);
      return data || { publicKey: '' };
    });
  },

  verifyPaystackPayment: async ({ reference, bookingId = null, orderId = null, bookingData = null, orderData = null, isTopup = false, amount = 0 }) => {
    const res = await fetchWithTimeout(`${API_BASE}/paystack/verify`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ reference, bookingId, orderId, bookingData, orderData, isTopup, amount }),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Payment verification failed');
    return data;
  },

  getBanksList: async () => {
    return dedupeWithCache('banksList', 600000, async () => {
      const res = await fetchWithTimeout(`${API_BASE}/paystack/banks`);
      const data = await safeJson(res);
      return Array.isArray(data) ? data : [];
    });
  },

  resolveBankAccount: async (accountNumber, bankCode) => {
    const res = await fetchWithTimeout(`${API_BASE}/paystack/resolve-account`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ accountNumber, bankCode }),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Could not verify account name');
    return data;
  },

  requestWithdrawal: async ({ amount, bankName, bankCode, accountNumber, accountName }) => {
    const res = await fetchWithTimeout(`${API_BASE}/wallet/withdraw`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ amount, bankName, bankCode, accountNumber, accountName }),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Withdrawal request failed');
    return data;
  },

  getWalletTransactions: async () => {
    const res = await fetchWithTimeout(`${API_BASE}/wallet/transactions`, {
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    return Array.isArray(data) ? data : [];
  },

  getWithdrawalWindow: async () => {
    const res = await fetchWithTimeout(`${API_BASE}/wallet/withdrawal-window`);
    const data = await safeJson(res);
    return data || { isOpen: false, nextThirdFriday: 'the 3rd Friday of the month' };
  },

  getWalletWithdrawals: async () => {
    const res = await fetchWithTimeout(`${API_BASE}/wallet/withdrawals`, {
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    return Array.isArray(data) ? data : [];
  },
  getAdminWithdrawals: async (status) => {
    const query = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
    const res = await fetchWithTimeout(`${API_BASE}/admin/withdrawals${query}`, {
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    return Array.isArray(data) ? data : [];
  },
  updateWithdrawalStatus: async (id, { status, rejectionReason }) => {
    const res = await fetchWithTimeout(`${API_BASE}/admin/withdrawals/${id}/status`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify({ status, rejectionReason }),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to update withdrawal status');
    return data;
  },
  deleteOrder: async (id) => {
    const res = await fetchWithTimeout(`${API_BASE}/orders/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to delete order');
    return data;
  },

  getProductById: async (id) => {
    try {
      const res = await fetchWithTimeout(`${API_BASE}/products/${id}`);
      const data = await safeJson(res);
      if (!res.ok) throw new Error(data?.error || 'Failed to fetch product');
      return data;
    } catch (err) {
      console.warn('Failed to fetch product by id:', err);
      return null;
    }
  },

  // Web Push Notifications (VAPID)
  getVapidPublicKey: async () => {
    const res = await fetchWithTimeout(`${API_BASE}/push/vapid-public-key`);
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to fetch VAPID key');
    return data || { publicKey: '', enabled: false };
  },

  subscribePush: async (subscription) => {
    const res = await fetchWithTimeout(`${API_BASE}/push/subscribe`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ subscription }),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to register push subscription');
    return data;
  },

  unsubscribePush: async (endpoint) => {
    const res = await fetchWithTimeout(`${API_BASE}/push/unsubscribe`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ endpoint }),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to unregister push subscription');
    return data;
  },

  sendTestPush: async () => {
    const res = await fetchWithTimeout(`${API_BASE}/push/test`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to send test push notification');
    return data;
  },

  // CORA Personal Assistant Monthly Subscription (₦5,200 NGN / 30 days)
  getAssistantStatus: async () => {
    const res = await fetchWithTimeout(`${API_BASE}/assistant/status?_t=${Date.now()}`, {
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to load CORA status');
    return data;
  },

  getAssistantDiagnostics: async () => {
    const res = await fetchWithTimeout(`${API_BASE}/assistant/diagnostics?_t=${Date.now()}`, {
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) {
      const err = new Error(data?.error || 'Failed to load CORA detections');
      err.status = res.status;
      err.subscriptionRequired = Boolean(data?.subscriptionRequired);
      err.assistantStatus = data?.status;
      throw err;
    }
    return data;
  },

  subscribeAssistant: async (reference, paymentMethod = 'paystack') => {
    const res = await fetchWithTimeout(`${API_BASE}/assistant/subscribe`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ reference, paymentMethod }),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Personal Assistant activation failed');
    return data;
  },

  getAssistantHistory: async () => {
    const res = await fetchWithTimeout(`${API_BASE}/assistant/history?_t=${Date.now()}`, {
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) {
      const err = new Error(data?.error || 'Failed to load CORA history');
      err.status = res.status;
      err.subscriptionRequired = Boolean(data?.subscriptionRequired);
      err.assistantStatus = data?.status;
      throw err;
    }
    return data;
  },

  clearAssistantHistory: async () => {
    const res = await fetchWithTimeout(`${API_BASE}/assistant/history`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Failed to clear CORA history');
    return data;
  },

  askAssistant: async (prompt, history = []) => {
    const res = await fetchWithTimeout(`${API_BASE}/assistant/ask`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ prompt, history }),
    });
    const data = await safeJson(res);
    if (!res.ok) {
      const err = new Error(data?.error || 'Assistant request failed');
      err.status = res.status;
      err.subscriptionRequired = Boolean(data?.subscriptionRequired);
      err.assistantStatus = data?.status;
      throw err;
    }
    return data;
  },

  submitAssistantSupport: async (subject, message) => {
    const res = await fetchWithTimeout(`${API_BASE}/assistant/support`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ subject, message }),
    });
    const data = await safeJson(res);
    if (!res.ok) throw new Error(data?.error || 'Could not submit concierge support request');
    return data;
  },
};

export default api;
