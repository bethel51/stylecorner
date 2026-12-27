import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { User, Scissors, Lock, Mail, LogIn, Sparkles, Store, UtensilsCrossed } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PageContainer } from '../components/common/PageContainer';

export const Login = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectPath = searchParams.get('redirect') || '';
  const initialRole = searchParams.get('role');

  const { login, showToast } = useAuth();

  // If someone lands here with role=admin in URL, redirect them to dedicated admin portal
  useEffect(() => {
    if (initialRole === 'admin') {
      const redirectUrl = redirectPath ? `/admin/login?redirect=${encodeURIComponent(redirectPath)}` : '/admin/login';
      navigate(redirectUrl, { replace: true });
    }
  }, [initialRole, redirectPath, navigate]);

  const [activeRole, setActiveRole] = useState(
    initialRole === 'staff'
      ? 'staff'
      : initialRole === 'vendor'
      ? 'vendor'
      : initialRole === 'food_vendor'
      ? 'food_vendor'
      : 'customer'
  ); // 'customer' | 'staff' | 'vendor' | 'food_vendor'

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      showToast('Please enter both email and password.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const loggedUser = await login(email, password, activeRole);
      const decoded = redirectPath ? decodeURIComponent(redirectPath) : null;
      if (loggedUser?.role === 'admin') {
        navigate('/admin');
      } else if (loggedUser?.role === 'vendor') {
        navigate('/vendor-dashboard');
      } else if (loggedUser?.role === 'food_vendor') {
        navigate('/food-dashboard');
      } else if (decoded && decoded.startsWith('/')) {
        navigate(decoded);
      } else if (loggedUser?.role === 'staff' || loggedUser?.role === 'expert') {
        navigate('/expert-dashboard');
      } else {
        navigate('/customer-dashboard');
      }
    } catch (err) {
      if (err.isUnverified && err.email) {
        showToast(err.message || 'Please verify your email address.', 'error');
        navigate(`/verify?email=${encodeURIComponent(err.email)}`);
      } else {
        showToast(err.message || 'Login failed', 'error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageContainer title="Sign In">
      <div style={{ maxWidth: '440px', margin: '0.5rem auto 2rem' }}>
        <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
          <div
            style={{
              width: '68px',
              height: '68px',
              borderRadius: '18px',
              overflow: 'hidden',
              margin: '0 auto 1.1rem',
              border: '2px solid rgba(245, 185, 66, 0.45)',
              boxShadow: '0 10px 30px rgba(245,185,66,0.25)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <img
              src="/pwa-icon-192.png"
              alt="StyleCorner Official Logo"
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </div>

          <h2
            style={{
              fontFamily: 'Plus Jakarta Sans',
              fontSize: '1.75rem',
              fontWeight: 800,
              color: 'var(--color-text-primary, #FFFFFF)',
            }}
          >
            Welcome Back
          </h2>
          <p style={{ color: 'var(--color-text-secondary, #9AA2B3)', fontSize: '0.88rem', marginTop: '0.25rem' }}>
            Access your appointments, profile & grooming dashboard
          </p>
        </div>

        {/* Role Segmented Controller (4 Strictly Gated Roles) */}
        <div
          style={{
            background: 'var(--color-surface, #151822)',
            borderRadius: '16px',
            padding: '4px',
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 1fr)',
            marginBottom: '1.25rem',
            gap: '4px',
            border: '1px solid var(--color-border, rgba(255,255,255,0.08))',
          }}
        >
          {[
            { id: 'customer', label: 'Customer', Icon: User },
            { id: 'staff', label: 'Expert', Icon: Scissors },
            { id: 'vendor', label: 'Store Vendor', Icon: Store },
            { id: 'food_vendor', label: 'Food Vendor', Icon: UtensilsCrossed },
          ].map(({ id, label, Icon }) => {
            const active = activeRole === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveRole(id)}
                style={{
                  padding: '0.68rem 0.45rem',
                  borderRadius: '12px',
                  border: 'none',
                  fontFamily: 'Plus Jakarta Sans',
                  fontWeight: 700,
                  fontSize: '0.8rem',
                  cursor: 'pointer',
                  background: active ? '#F5B942' : 'transparent',
                  color: active ? '#0C0E14' : 'var(--color-text-secondary, #9AA2B3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.35rem',
                  transition: 'all 0.2s ease',
                  touchAction: 'manipulation',
                  WebkitTapHighlightColor: 'transparent',
                }}
              >
                <Icon size={15} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Form Card */}
        <div style={{ background: 'var(--color-surface, #151822)', borderRadius: '24px', padding: '1.5rem', border: '1px solid var(--color-border, rgba(255,255,255,0.06))', marginBottom: '1.5rem' }}>
          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom: '1rem' }}>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: 'var(--color-text-secondary, #9AA2B3)', marginBottom: '0.5rem', fontFamily: 'Plus Jakarta Sans' }}>Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                required
                style={{
                  width: '100%', padding: '0.85rem 1rem', borderRadius: '14px',
                  background: 'var(--color-bg, #0C0E14)', border: '1px solid var(--color-border, rgba(255,255,255,0.1))',
                  color: 'var(--color-text-primary, #FFFFFF)', fontFamily: 'Plus Jakarta Sans', fontSize: '0.92rem', outline: 'none'
                }}
              />
            </div>

            <div style={{ marginBottom: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#9AA2B3', fontFamily: 'Plus Jakarta Sans' }}>Password</label>
                <button
                  type="button"
                  onClick={() => navigate('/forgot-password')}
                  style={{
                    background: 'none',
                    border: 'none',
                    fontSize: '0.78rem',
                    color: '#F5B942',
                    fontWeight: 600,
                    cursor: 'pointer',
                    padding: '0.25rem 0.1rem',
                    minHeight: '44px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    fontFamily: 'Plus Jakarta Sans',
                    touchAction: 'manipulation',
                    WebkitTapHighlightColor: 'transparent',
                  }}
                >
                  Forgot Password?
                </button>
              </div>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                style={{
                  width: '100%', padding: '0.85rem 1rem', borderRadius: '14px',
                  background: 'var(--color-bg, #0C0E14)', border: '1px solid var(--color-border, rgba(255,255,255,0.1))',
                  color: 'var(--color-text-primary, #FFFFFF)', fontFamily: 'Plus Jakarta Sans', fontSize: '0.92rem', outline: 'none'
                }}
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              style={{
                width: '100%', padding: '1rem', borderRadius: '16px',
                background: submitting ? 'rgba(245,185,66,0.6)' : '#F5B942',
                color: '#0C0E14', fontFamily: 'Plus Jakarta Sans', fontWeight: 800,
                fontSize: '0.95rem', border: 'none', cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                minHeight: '54px',
                touchAction: 'manipulation',
                WebkitTapHighlightColor: 'transparent',
              }}
            >
              {submitting ? (
                <span>Authenticating...</span>
              ) : (
                <>
                  <LogIn size={18} />
                  <span>
                    Sign In as{' '}
                    {activeRole === 'staff'
                      ? 'Expert'
                      : activeRole === 'vendor'
                      ? 'Store Vendor'
                      : activeRole === 'food_vendor'
                      ? 'Food Vendor'
                      : 'Customer'}
                  </span>
                </>
              )}
            </button>
          </form>
        </div>

        <div style={{ textAlign: 'center' }}>
          <p style={{ color: '#9AA2B3', fontSize: '0.88rem' }}>
            New to Style Corner?{' '}
            <button
              type="button"
              onClick={() => navigate('/role-selection')}
              style={{
                background: 'none', border: 'none',
                color: '#F5B942', fontWeight: 700, cursor: 'pointer',
                fontSize: '0.88rem', fontFamily: 'Plus Jakarta Sans',
                padding: '0.25rem 0.1rem',
                touchAction: 'manipulation',
                WebkitTapHighlightColor: 'transparent',
              }}
            >
              Create an Account
            </button>
          </p>
        </div>
      </div>
    </PageContainer>
  );
};

