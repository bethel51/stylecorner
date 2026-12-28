import React from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useLocation } from 'react-router-dom';
import { Home, Scissors, Plus, ShoppingBag, User, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { preloadRoute } from '../../App';

export const BottomNavigation = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, role, showToast } = useAuth();

  // Only render the mobile bottom navigation bar after the user is logged in, and hide it on /profile
  if (!isAuthenticated || location.pathname === '/profile') return null;

  const homeDashboardPath =
    role === 'vendor'
      ? '/vendor-dashboard'
      : role === 'food_vendor'
      ? '/food-dashboard'
      : role === 'staff' || role === 'expert'
      ? '/expert-dashboard'
      : role === 'admin'
      ? '/admin'
      : '/customer-dashboard';

  const handleCenterCtaClick = () => {
    if (isAuthenticated && role !== 'customer') {
      if (role === 'admin') {
        navigate('/admin');
      } else if (role === 'vendor') {
        navigate('/vendor-dashboard/product');
      } else if (role === 'food_vendor') {
        navigate('/food-dashboard/item');
      } else {
        showToast('Experts cannot book services.', 'error');
        navigate('/expert-dashboard');
      }
      return;
    }
    navigate('/booking');
  };

  const centerCtaPath =
    role === 'vendor'
      ? '/vendor-dashboard/product'
      : role === 'food_vendor'
      ? '/food-dashboard/item'
      : '/booking';

  const centerCtaTitle =
    role === 'vendor'
      ? 'Add Store Product'
      : role === 'food_vendor'
      ? 'Add Dish / Snack'
      : 'Book Appointment';

  const isExpertsPath = location.pathname.startsWith('/experts');

  const navItems = [
    {
      label: 'Home',
      path: isAuthenticated ? homeDashboardPath : '/',
      matchPaths: ['/', '/customer-dashboard', '/expert-dashboard', '/vendor-dashboard', '/food-dashboard'],
      icon: Home,
    },
    { label: 'Services', path: '/services', icon: Scissors },
    { label: centerCtaTitle, path: centerCtaPath, icon: Plus, isCTA: true, onClick: handleCenterCtaClick },
    {
      label: isExpertsPath ? 'Stylists' : 'Store',
      path: isExpertsPath ? '/experts' : '/store',
      icon: isExpertsPath ? Users : ShoppingBag,
    },
    {
      label: 'Profile',
      path: isAuthenticated ? (role === 'admin' ? '/admin' : '/profile') : '/login',
      icon: User,
    },
  ];

  const navContent = (
    <nav className="bottom-nav" role="navigation" aria-label="Bottom Navigation">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = item.matchPaths
          ? item.matchPaths.includes(location.pathname)
          : location.pathname === item.path ||
            (item.path !== '/' && location.pathname.startsWith(item.path));

        const handlePrefetch = () => preloadRoute(item.path);

        if (item.isCTA) {
          return (
            <button
              key={item.path}
              onClick={item.onClick || (() => navigate(item.path))}
              onMouseEnter={handlePrefetch}
              onTouchStart={handlePrefetch}
              className="bottom-nav-cta"
              title={item.label}
              aria-label={item.label}
            >
              <Icon size={24} strokeWidth={2.8} />
            </button>
          );
        }

        return (
          <button
            key={item.path}
            onClick={() => navigate(item.path)}
            onMouseEnter={handlePrefetch}
            onTouchStart={handlePrefetch}
            className={`bottom-nav-item ${isActive ? 'active' : ''}`}
            style={{ background: 'none', border: 'none', cursor: 'pointer' }}
          >
            {isActive && <div className="bottom-nav-indicator" />}
            <Icon size={20} />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );

  // Mount directly into document.body to guarantee viewport-fixed positioning
  // outside any route transition wrapper, page transform, or scroll container
  if (typeof document === 'undefined') return navContent;
  return createPortal(navContent, document.body);
};
