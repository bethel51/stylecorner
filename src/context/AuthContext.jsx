import React, { createContext, useContext, useState, useEffect } from 'react';
import { CheckCircle2, AlertTriangle, Info } from 'lucide-react';
import { api } from '../services/api';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token') || null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  // Tracks if user was set directly (login/verifyOtp) so we skip redundant fetchUser
  const userSetDirectly = React.useRef(false);
  const isInitialBoot = React.useRef(true);

  const showToast = (message, type = 'accent') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 4000);
  };

  const fetchUser = async () => {
    if (!token) {
      isInitialBoot.current = false;
      setUser(null);
      setLoading(false);
      return;
    }
    // Skip fetch if user was set directly by login/verifyOtp to prevent race condition
    if (userSetDirectly.current) {
      userSetDirectly.current = false;
      isInitialBoot.current = false;
      setLoading(false);
      return;
    }
    const shouldPadBootSplash = isInitialBoot.current;
    isInitialBoot.current = false;
    const startMs = Date.now();
    let capTimer = null;
    let settled = false;

    if (shouldPadBootSplash) {
      capTimer = setTimeout(() => {
        if (settled) return;
        try {
          const cachedRaw = localStorage.getItem('mockUser');
          if (cachedRaw) {
            const cachedUser = JSON.parse(cachedRaw);
            if (cachedUser && cachedUser._id) {
              if (localStorage.getItem(`sc_terms_accepted_${cachedUser._id}`) === 'true') {
                cachedUser.hasAcceptedTerms = true;
              }
              setUser(cachedUser);
              setLoading(false);
            }
          }
        } catch (_) {}
      }, 2000);
    }

    try {
      const userData = await api.getMe();
      settled = true;
      if (capTimer) clearTimeout(capTimer);
      if (userData?._id && localStorage.getItem(`sc_terms_accepted_${userData._id}`) === 'true') {
        userData.hasAcceptedTerms = true;
      }
      if (shouldPadBootSplash) {
        const remaining = Math.max(0, 1600 - (Date.now() - startMs));
        if (remaining > 0) await new Promise((r) => setTimeout(r, remaining));
      }
      setUser(userData);
      localStorage.setItem('mockUser', JSON.stringify(userData));
    } catch (err) {
      settled = true;
      if (capTimer) clearTimeout(capTimer);
      console.warn('Auth token invalid or expired:', err.message);
      logout(true);
    } finally {
      settled = true;
      if (capTimer) clearTimeout(capTimer);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUser();
  }, [token]);

  const login = async (email, password, role) => {
    const data = await api.login({ email, password, role });
    userSetDirectly.current = true;
    localStorage.setItem('token', data.token);
    localStorage.setItem('mockUser', JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
    showToast(`Welcome back, ${data.user?.firstname || 'User'}!`, 'success');
    return data.user;
  };

  const logout = (silent = false) => {
    localStorage.removeItem('token');
    localStorage.removeItem('mockUser');
    setToken(null);
    setUser(null);
    if (!silent) {
      showToast('Signed out successfully', 'accent');
    }
  };

  const register = async (userData) => {
    return await api.register(userData);
  };

  const verifyOtp = async (email, code) => {
    const data = await api.verifyOtp(email, code);
    userSetDirectly.current = true;
    localStorage.setItem('token', data.token);
    localStorage.setItem('mockUser', JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
    showToast('Account verified successfully!', 'success');
    return data.user;
  };

  const updateProfile = async (profileData) => {
    const updated = await api.updateProfile(profileData);
    setUser(updated);
    localStorage.setItem('mockUser', JSON.stringify(updated));
    showToast('Profile updated!', 'success');
    return updated;
  };

  const deleteAccount = async () => {
    // Grab the token BEFORE we clear state so the API call is authenticated
    const currentToken = localStorage.getItem('token');
    const res = await fetch('/api/users/account', {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        ...(currentToken ? { Authorization: `Bearer ${currentToken}` } : {}),
      },
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data?.error || 'Failed to delete account');
    }
    // Only clear state after confirmed server deletion
    localStorage.removeItem('token');
    localStorage.removeItem('mockUser');
    setToken(null);
    setUser(null);
    showToast('Your account has been permanently deleted.', 'accent');
  };

  const updateUser = (userData) => {
    setUser(userData);
    localStorage.setItem('mockUser', JSON.stringify(userData));
  };

  const acceptTerms = async () => {
    try {
      const updatedUser = await api.acceptTerms();
      const nextUser = {
        ...(user || {}),
        ...(updatedUser || {}),
        hasAcceptedTerms: true,
        termsAcceptedAt: new Date().toISOString(),
      };
      setUser(nextUser);
      localStorage.setItem('mockUser', JSON.stringify(nextUser));
      if (nextUser?._id) {
        localStorage.setItem(`sc_terms_accepted_${nextUser._id}`, 'true');
      }
      if (nextUser?.email) {
        localStorage.setItem(`sc_terms_accepted_${nextUser.email}`, 'true');
      }
      showToast('Terms & Conditions accepted. Welcome!', 'success');
      return nextUser;
    } catch (err) {
      console.warn('Accept terms server sync fallback:', err.message);
      const nextUser = {
        ...(user || {}),
        hasAcceptedTerms: true,
        termsAcceptedAt: new Date().toISOString(),
      };
      setUser(nextUser);
      localStorage.setItem('mockUser', JSON.stringify(nextUser));
      if (user?._id) {
        localStorage.setItem(`sc_terms_accepted_${user._id}`, 'true');
      }
      if (user?.email) {
        localStorage.setItem(`sc_terms_accepted_${user.email}`, 'true');
      }
      showToast('Terms & Conditions accepted. Welcome!', 'success');
      return nextUser;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        logout,
        register,
        verifyOtp,
        updateProfile,
        updateUser,
        deleteAccount,
        acceptTerms,
        showToast,
        isAuthenticated: !!user,
        role: user?.role || 'customer',
      }}
    >
      {children}
      {toast && (
        <div className="app-toast">
          {toast.type === 'success' ? (
            <CheckCircle2 size={18} color="#10b981" style={{ flexShrink: 0 }} />
          ) : toast.type === 'error' ? (
            <AlertTriangle size={18} color="#ef4444" style={{ flexShrink: 0 }} />
          ) : (
            <Info size={18} color="#d4af37" style={{ flexShrink: 0 }} />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
