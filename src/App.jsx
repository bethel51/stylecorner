import React, { Suspense, lazy, useEffect, useRef } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { ThemeProvider } from './context/ThemeContext';
import { ProtectedRoute } from './components/common/ProtectedRoute';
import { ScrollToTop } from './components/common/ScrollToTop';
import { TermsAcceptanceGate } from './components/common/TermsAcceptanceGate';
import { StyleCornerLoader } from './components/common/StyleCornerLoader';
import { PwaInstallPrompt } from './components/common/PwaInstallPrompt';


// Eager load Home & RoleSelection for instant initial render
import { Home } from './pages/Home';
import { RoleSelection } from './pages/RoleSelection';

// Route loader dictionary for instant prefetching
const routeLoaders = {
  '/services': () => import('./pages/Services'),
  '/experts': () => import('./pages/Experts'),
  '/expert-profile': () => import('./pages/ExpertProfile'),
  '/gallery': () => import('./pages/Gallery'),
  '/store': () => import('./pages/Store'),
  '/food-menu': () => import('./pages/FoodMenu'),
  '/vendors': () => import('./pages/VendorsMarketplace'),
  '/vendor': () => import('./pages/VendorProfileMenuPage'),
  '/vendor-dashboard': () => import('./pages/VendorDashboard'),
  '/vendor-dashboard/product': () => import('./pages/VendorProductFormPage'),
  '/food-dashboard': () => import('./pages/FoodVendorDashboard'),
  '/food-dashboard/item': () => import('./pages/FoodVendorItemFormPage'),
  '/product': () => import('./pages/ProductDetail'),
  '/cart': () => import('./pages/Cart'),
  '/booking': () => import('./pages/Booking'),
  '/my-bookings': () => import('./pages/MyBookings'),
  '/booking-history': () => import('./pages/MyBookings'),
  '/history': () => import('./pages/MyBookings'),
  '/about': () => import('./pages/About'),
  '/contact': () => import('./pages/Contact'),
  '/role-selection': () => Promise.resolve({ default: RoleSelection }),
  '/signup': () => import('./pages/Signup'),
  '/verify': () => import('./pages/VerifyOTP'),
  '/login': () => import('./pages/Login'),
  '/forgot-password': () => import('./pages/ForgotPassword'),
  '/customer-dashboard': () => import('./pages/CustomerDashboard'),
  '/expert-dashboard': () => import('./pages/ExpertDashboard'),
  '/payment': () => import('./pages/Payment'),
  '/policies': () => import('./pages/Policies'),
  '/profile': () => import('./pages/Profile'),
  '/ai-matcher': () => import('./pages/AiStylistFinder'),
  '/ai-stylist-finder': () => import('./pages/AiStylistFinder'),
  '/wallet': () => import('./pages/Wallet'),
  '/withdraw': () => import('./pages/WithdrawPage'),
  '/notifications': () => import('./pages/Notifications'),
  '/expert/reviews': () => import('./pages/ExpertReviewsPage'),
  '/expert-reviews': () => import('./pages/ExpertReviewsPage'),
  '/expert/transactions': () => import('./pages/ExpertTransactionsPage'),
  '/wallet/transactions': () => import('./pages/ExpertTransactionsPage'),
  '/expert/profile-edit': () => import('./pages/ExpertProfileEditPage'),
  '/expert/portfolio': () => import('./pages/ExpertPortfolioPage'),
  '/expert/lookbook': () => import('./pages/ExpertPortfolioPage'),
  '/expert/appointments': () => import('./pages/ExpertAppointmentsPage'),
  '/expert-appointments': () => import('./pages/ExpertAppointmentsPage'),
  '/expert/check-in': () => import('./pages/ExpertCheckInPage'),
  '/expert-check-in': () => import('./pages/ExpertCheckInPage'),
  '/expert/chat': () => import('./pages/ExpertChatPage'),
  '/expert-chat': () => import('./pages/ExpertChatPage'),
  '/expert/withdraw': () => import('./pages/ExpertWithdrawPage'),
  '/expert-withdraw': () => import('./pages/ExpertWithdrawPage'),
  '/expert/topup': () => import('./pages/ExpertTopUpPage'),
  '/expert-topup': () => import('./pages/ExpertTopUpPage'),
  '/order-tracking': () => import('./pages/OrderTrackingPage'),
};

// Global helper to prefetch route JavaScript chunk on hover/touchstart
export const preloadRoute = (path) => {
  if (!path) return;
  const basePath = path.split('?')[0].split('#')[0];
  let loader = routeLoaders[basePath];
  if (!loader) {
    if (basePath.startsWith('/vendor/')) loader = routeLoaders['/vendor'];
    else if (basePath.startsWith('/product/')) loader = routeLoaders['/product'];
    else if (basePath.startsWith('/order-tracking/')) loader = routeLoaders['/order-tracking'];
    else if (basePath.startsWith('/vendor-dashboard/product/')) loader = routeLoaders['/vendor-dashboard/product'];
    else if (basePath.startsWith('/food-dashboard/item/')) loader = routeLoaders['/food-dashboard/item'];
  }
  if (loader) {
    loader().catch(() => {});
  }
};

// Helper to safely import lazy components with automatic page reload retry if chunk hash changes after deployment
const safeLazy = (importFn) =>
  lazy(async () => {
    try {
      return await importFn();
    } catch (error) {
      console.warn('[PWA] Module script import failed after deployment update. Reloading for fresh build...', error);
      const hasReloaded = sessionStorage.getItem('chunk_reload_retry');
      if (!hasReloaded) {
        sessionStorage.setItem('chunk_reload_retry', 'true');
        window.location.reload();
      }
      throw error;
    }
  });

// Lazy load remaining routes with ultra-fast bundle splitting
const Services = safeLazy(() => import('./pages/Services').then(m => ({ default: m.Services })));
const Experts = safeLazy(() => import('./pages/Experts').then(m => ({ default: m.Experts })));
const Gallery = safeLazy(() => import('./pages/Gallery').then(m => ({ default: m.Gallery })));
const Store = safeLazy(() => import('./pages/Store').then(m => ({ default: m.Store })));
const Booking = safeLazy(() => import('./pages/Booking').then(m => ({ default: m.Booking })));
const MyBookings = safeLazy(() => import('./pages/MyBookings').then(m => ({ default: m.MyBookings || m.default })));
const About = safeLazy(() => import('./pages/About').then(m => ({ default: m.About })));
const Contact = safeLazy(() => import('./pages/Contact').then(m => ({ default: m.Contact })));
const Signup = safeLazy(() => import('./pages/Signup').then(m => ({ default: m.Signup })));
const VerifyOTP = safeLazy(() => import('./pages/VerifyOTP').then(m => ({ default: m.VerifyOTP })));
const Login = safeLazy(() => import('./pages/Login').then(m => ({ default: m.Login })));
const ForgotPassword = safeLazy(() => import('./pages/ForgotPassword').then(m => ({ default: m.ForgotPassword })));
const CustomerDashboard = safeLazy(() => import('./pages/CustomerDashboard').then(m => ({ default: m.CustomerDashboard })));
const ExpertDashboard = safeLazy(() => import('./pages/ExpertDashboard').then(m => ({ default: m.ExpertDashboard })));
const Payment = safeLazy(() => import('./pages/Payment').then(m => ({ default: m.Payment })));
const Policies = safeLazy(() => import('./pages/Policies').then(m => ({ default: m.Policies })));
const Profile = safeLazy(() => import('./pages/Profile').then(m => ({ default: m.Profile })));
const ExpertProfile = safeLazy(() => import('./pages/ExpertProfile').then(m => ({ default: m.ExpertProfile || m.default })));
const ProductDetail = safeLazy(() => import('./pages/ProductDetail').then(m => ({ default: m.ProductDetail })));
const Cart = safeLazy(() => import('./pages/Cart').then(m => ({ default: m.Cart })));
const AiStylistFinder = safeLazy(() => import('./pages/AiStylistFinder').then(m => ({ default: m.AiStylistFinder })));
const Wallet = safeLazy(() => import('./pages/Wallet').then(m => ({ default: m.Wallet })));
const Notifications = safeLazy(() => import('./pages/Notifications').then(m => ({ default: m.Notifications })));
const AdminLogin = safeLazy(() => import('./pages/AdminLogin').then(m => ({ default: m.AdminLogin })));
const AdminDashboard = safeLazy(() => import('./pages/AdminDashboard').then(m => ({ default: m.AdminDashboard })));
const BillboardFlyersPage = safeLazy(() => import('./pages/BillboardFlyersPage').then(m => ({ default: m.BillboardFlyersPage || m.default })));
const ExpertReviewsPage = safeLazy(() => import('./pages/ExpertReviewsPage').then(m => ({ default: m.ExpertReviewsPage || m.default })));
const ExpertTransactionsPage = safeLazy(() => import('./pages/ExpertTransactionsPage').then(m => ({ default: m.ExpertTransactionsPage || m.default })));
const ExpertProfileEditPage = safeLazy(() => import('./pages/ExpertProfileEditPage').then(m => ({ default: m.ExpertProfileEditPage || m.default })));
const ExpertPortfolioPage = safeLazy(() => import('./pages/ExpertPortfolioPage').then(m => ({ default: m.ExpertPortfolioPage || m.default })));
const ExpertAppointmentsPage = safeLazy(() => import('./pages/ExpertAppointmentsPage').then(m => ({ default: m.ExpertAppointmentsPage || m.default })));
const ExpertCheckInPage = safeLazy(() => import('./pages/ExpertCheckInPage').then(m => ({ default: m.ExpertCheckInPage || m.default })));
const ExpertChatPage = safeLazy(() => import('./pages/ExpertChatPage').then(m => ({ default: m.ExpertChatPage || m.default })));
const ExpertWithdrawPage = safeLazy(() => import('./pages/ExpertWithdrawPage').then(m => ({ default: m.ExpertWithdrawPage || m.default })));
const WithdrawPage = safeLazy(() => import('./pages/WithdrawPage').then(m => ({ default: m.WithdrawPage || m.default })));
const ExpertTopUpPage = safeLazy(() => import('./pages/ExpertTopUpPage').then(m => ({ default: m.ExpertTopUpPage || m.default })));
const OrderTrackingPage = safeLazy(() => import('./pages/OrderTrackingPage').then(m => ({ default: m.OrderTrackingPage || m.default })));
const VendorDashboard = safeLazy(() => import('./pages/VendorDashboard').then(m => ({ default: m.VendorDashboard || m.default })));
const VendorProductFormPage = safeLazy(() => import('./pages/VendorProductFormPage').then(m => ({ default: m.VendorProductFormPage || m.default })));
const FoodVendorDashboard = safeLazy(() => import('./pages/FoodVendorDashboard').then(m => ({ default: m.FoodVendorDashboard || m.default })));
const FoodVendorItemFormPage = safeLazy(() => import('./pages/FoodVendorItemFormPage').then(m => ({ default: m.FoodVendorItemFormPage || m.default })));
const FoodMenu = safeLazy(() => import('./pages/FoodMenu').then(m => ({ default: m.FoodMenu || m.default })));
const VendorsMarketplace = safeLazy(() => import('./pages/VendorsMarketplace').then(m => ({ default: m.VendorsMarketplace || m.default })));
const VendorProfileMenuPage = safeLazy(() => import('./pages/VendorProfileMenuPage').then(m => ({ default: m.VendorProfileMenuPage || m.default })));

// High-Performance Smooth PageLoader (Theme Responsive & 60fps)
export const PageLoader = () => (
  <>
    <div className="top-nav-loader" />
    <StyleCornerLoader
      size="md"
      label="StyleCorner"
      sublabel="Atelier Experience"
      showBar={true}
      minHeight="60vh"
    />
  </>
);

/**
 * PageTransition — wraps all routes so each pathname change gets a
 * smooth iOS-style slide-in sweep (new page sweeps from right),
 * replacing the old "pop & stick" snap behaviour.
 */
const PageTransition = ({ children }) => {
  const location = useLocation();

  const prevPath = useRef(location.pathname);

  // Detect if we're going "back" by checking history state
  const isBack = typeof window !== 'undefined' &&
    window.history.state && window.history.state.idx !== undefined
    ? window.history.state.idx < (PageTransition._lastIdx ?? window.history.state.idx)
    : false;

  if (typeof window !== 'undefined' && window.history.state?.idx !== undefined) {
    PageTransition._lastIdx = window.history.state.idx;
  }

  return (
    <div
      key={location.pathname}
      className={isBack ? 'page-sweep-back' : 'page-sweep-forward'}
    >
      {children}
    </div>
  );
};
PageTransition._lastIdx = undefined;

export const App = () => {
  // Warm core tab chunks when browser is idle (skipping when user enabled Data Saver)
  useEffect(() => {
    if (navigator?.connection?.saveData) return;
    const warm = () => {
      ['/customer-dashboard', '/services', '/store', '/booking', '/experts', '/vendors', '/food-menu'].forEach(preloadRoute);
    };
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      const idleId = window.requestIdleCallback(warm, { timeout: 2000 });
      return () => window.cancelIdleCallback(idleId);
    }
    const timer = setTimeout(warm, 1400);
    return () => clearTimeout(timer);
  }, []);

  return (
    <ThemeProvider>
      <AuthProvider>
        <CartProvider>
          <BrowserRouter>
            <ScrollToTop />
            <TermsAcceptanceGate />
            <Suspense fallback={<PageLoader />}>
            <PageTransition>
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<Home />} />
              <Route path="/services" element={<Services />} />
              <Route path="/experts" element={<Experts />} />
              <Route path="/expert-profile" element={<ExpertProfile />} />
              <Route path="/gallery" element={<Gallery />} />
              <Route path="/store" element={<Store />} />
              <Route path="/food-menu" element={<FoodMenu />} />
              <Route path="/vendors" element={<VendorsMarketplace />} />
              <Route path="/vendor/:id" element={<VendorProfileMenuPage />} />
              <Route path="/cart" element={<Cart />} />
              <Route path="/product/:id" element={<ProductDetail />} />
              <Route path="/booking" element={<Booking />} />
              <Route path="/ai-matcher" element={<AiStylistFinder />} />
              <Route path="/ai-stylist-finder" element={<AiStylistFinder />} />
              <Route path="/notifications" element={<Notifications />} />
              <Route path="/about" element={<About />} />
              <Route path="/contact" element={<Contact />} />

              {/* Auth Routes */}
              <Route path="/role-selection" element={<RoleSelection />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/verify" element={<VerifyOTP />} />
              <Route path="/login" element={<Login />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />

              {/* User Profile & Bookings Routes */}
              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <Profile />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/my-bookings"
                element={
                  <ProtectedRoute>
                    <MyBookings />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/booking-history"
                element={
                  <ProtectedRoute>
                    <MyBookings />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/history"
                element={
                  <ProtectedRoute>
                    <MyBookings />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/wallet"
                element={
                  <ProtectedRoute>
                    <Wallet />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/withdraw"
                element={
                  <ProtectedRoute>
                    <WithdrawPage />
                  </ProtectedRoute>
                }
              />

              {/* Role Protected Routes */}
              <Route
                path="/customer-dashboard"
                element={
                  <ProtectedRoute requiredRole="customer">
                    <CustomerDashboard />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/vendor-dashboard"
                element={
                  <ProtectedRoute requiredRole="vendor">
                    <VendorDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/vendor-dashboard/product"
                element={
                  <ProtectedRoute requiredRole="vendor">
                    <VendorProductFormPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/vendor-dashboard/product/:id"
                element={
                  <ProtectedRoute requiredRole="vendor">
                    <VendorProductFormPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/food-dashboard"
                element={
                  <ProtectedRoute requiredRole="food_vendor">
                    <FoodVendorDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/food-dashboard/item"
                element={
                  <ProtectedRoute requiredRole="food_vendor">
                    <FoodVendorItemFormPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/food-dashboard/item/:id"
                element={
                  <ProtectedRoute requiredRole="food_vendor">
                    <FoodVendorItemFormPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/expert-dashboard"
                element={
                  <ProtectedRoute requiredRole="staff">
                    <ExpertDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/expert/reviews"
                element={
                  <ProtectedRoute requiredRole="staff">
                    <ExpertReviewsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/expert-reviews"
                element={
                  <ProtectedRoute requiredRole="staff">
                    <ExpertReviewsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/expert/transactions"
                element={
                  <ProtectedRoute>
                    <ExpertTransactionsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/wallet/transactions"
                element={
                  <ProtectedRoute>
                    <ExpertTransactionsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/transactions"
                element={
                  <ProtectedRoute>
                    <ExpertTransactionsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/expert/profile-edit"
                element={
                  <ProtectedRoute requiredRole="staff">
                    <ExpertProfileEditPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/expert-edit-profile"
                element={
                  <ProtectedRoute requiredRole="staff">
                    <ExpertProfileEditPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/expert/portfolio"
                element={
                  <ProtectedRoute requiredRole="staff">
                    <ExpertPortfolioPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/expert/lookbook"
                element={
                  <ProtectedRoute requiredRole="staff">
                    <ExpertPortfolioPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/expert/appointments"
                element={
                  <ProtectedRoute requiredRole="staff">
                    <ExpertAppointmentsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/expert-appointments"
                element={
                  <ProtectedRoute requiredRole="staff">
                    <ExpertAppointmentsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/expert/check-in"
                element={
                  <ProtectedRoute requiredRole="staff">
                    <ExpertCheckInPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/expert-check-in"
                element={
                  <ProtectedRoute requiredRole="staff">
                    <ExpertCheckInPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/expert/chat"
                element={
                  <ProtectedRoute requiredRole="staff">
                    <ExpertChatPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/expert-chat"
                element={
                  <ProtectedRoute requiredRole="staff">
                    <ExpertChatPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/expert-withdraw"
                element={
                  <ProtectedRoute requiredRole="staff">
                    <ExpertWithdrawPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/expert/withdraw"
                element={
                  <ProtectedRoute requiredRole="staff">
                    <ExpertWithdrawPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/expert-topup"
                element={
                  <ProtectedRoute requiredRole="staff">
                    <ExpertTopUpPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/expert/topup"
                element={
                  <ProtectedRoute requiredRole="staff">
                    <ExpertTopUpPage />
                  </ProtectedRoute>
                }
              />

              {/* Order Tracking Standalone Route */}
              <Route
                path="/order-tracking"
                element={
                  <ProtectedRoute>
                    <OrderTrackingPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/order-tracking/:orderId"
                element={
                  <ProtectedRoute>
                    <OrderTrackingPage />
                  </ProtectedRoute>
                }
              />

              {/* Marketing & Billboard Flyers Routes (Must be before /admin/* catch-all) */}
              <Route path="/admin/marketing-flyers" element={<BillboardFlyersPage />} />
              <Route path="/billboard-flyers" element={<BillboardFlyersPage />} />
              <Route path="/billboard-flyers.html" element={<BillboardFlyersPage />} />

              {/* Admin Routes */}
              <Route path="/admin/login" element={<AdminLogin />} />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/*"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />

              {/* Checkout & Policy Routes */}
              <Route
                path="/payment"
                element={
                  <ProtectedRoute>
                    <Payment />
                  </ProtectedRoute>
                }
              />
              <Route path="/policies" element={<Policies />} />

              {/* Fallback Catch-all */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            </PageTransition>
          </Suspense>
          <PwaInstallPrompt />
        </BrowserRouter>
      </CartProvider>
    </AuthProvider>
  </ThemeProvider>
  );
};
