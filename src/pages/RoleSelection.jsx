import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User,
  Scissors,
  Store,
  UtensilsCrossed,
  ChevronRight,
  ChevronDown,
  Sparkles,
  Compass,
  ShieldCheck,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';

export const RoleSelection = () => {
  const navigate = useNavigate();
  const { isDark } = useTheme();
  const { isAuthenticated, role: userRole } = useAuth();
  const [vendorExpanded, setVendorExpanded] = useState(false);

  const dashboardPath =
    userRole === 'vendor'
      ? '/vendor-dashboard'
      : userRole === 'food_vendor'
      ? '/food-dashboard'
      : userRole === 'staff' || userRole === 'expert'
      ? '/expert-dashboard'
      : userRole === 'admin'
      ? '/admin'
      : '/customer-dashboard';

  return (
    <div
      style={{
        minHeight: '100dvh',
        width: '100%',
        backgroundColor: isDark ? '#08090C' : '#FBF9F4',
        color: isDark ? '#FFFFFF' : '#0F172A',
        fontFamily: "'Plus Jakarta Sans', sans-serif",
        display: 'flex',
        flexDirection: 'column',
        overflowX: 'hidden',
        boxSizing: 'border-box',
      }}
    >
      <style>{`
        .cya-option-card {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 0.95rem;
          padding: 0.95rem 1rem;
          border-radius: 18px;
          border: 1px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(212,175,55,0.22)'};
          background: ${isDark ? 'rgba(22, 27, 39, 0.92)' : '#FFFFFF'};
          box-shadow: ${
            isDark
              ? '0 8px 20px -10px rgba(0, 0, 0, 0.55)'
              : '0 6px 18px -8px rgba(15, 23, 42, 0.08)'
          };
          text-align: left;
          cursor: pointer;
          transition: transform 0.18s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.18s ease, box-shadow 0.18s ease;
          -webkit-tap-highlight-color: transparent;
          touch-action: manipulation;
          box-sizing: border-box;
        }

        .cya-option-card:hover {
          transform: translateY(-2px);
          border-color: ${isDark ? 'rgba(245,185,66,0.45)' : 'rgba(212,175,55,0.55)'};
          box-shadow: ${
            isDark
              ? '0 12px 26px -10px rgba(245, 185, 66, 0.2)'
              : '0 10px 24px -8px rgba(212, 175, 55, 0.2)'
          };
        }

        .cya-option-card:active {
          transform: scale(0.985);
        }

        .cya-sub-card {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.75rem;
          padding: 0.8rem 0.95rem;
          border-radius: 14px;
          border: 1px solid ${isDark ? 'rgba(245,185,66,0.22)' : 'rgba(212,175,55,0.3)'};
          background: ${isDark ? 'rgba(245,185,66,0.08)' : '#FFFDF6'};
          text-align: left;
          cursor: pointer;
          transition: transform 0.15s ease, background 0.15s ease;
          -webkit-tap-highlight-color: transparent;
          touch-action: manipulation;
          box-sizing: border-box;
        }

        .cya-sub-card:hover {
          background: ${isDark ? 'rgba(245,185,66,0.14)' : '#FEF6DD'};
        }

        .cya-sub-card:active {
          transform: scale(0.985);
        }

        @keyframes cyaFadeSlide {
          from { opacity: 0; transform: translateY(-6px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      {/* Clean Minimal Top Header (theme controlled from User Dashboard) */}
      <header
        style={{
          width: '100%',
          maxWidth: '960px',
          margin: '0 auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: 'calc(env(safe-area-inset-top, 0px) + 0.9rem) 1.15rem 0.75rem',
          boxSizing: 'border-box',
        }}
      >
        <div
          onClick={() => navigate('/')}
          style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', cursor: 'pointer' }}
        >
          <div
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '10px',
              overflow: 'hidden',
              border: '1.5px solid rgba(245, 185, 66, 0.55)',
              background: '#08090C',
              flexShrink: 0,
              boxShadow: '0 3px 10px rgba(245, 185, 66, 0.2)',
            }}
          >
            <img
              src="/pwa-icon-192.png"
              alt="Style Corner"
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </div>
          <span
            style={{
              fontSize: '0.98rem',
              fontWeight: 900,
              letterSpacing: '0.02em',
              color: isDark ? '#FFFFFF' : '#0F172A',
            }}
          >
            STYLE<span style={{ color: '#C89216' }}>CORNER</span>
          </span>
        </div>

        <button
          type="button"
          onClick={() => navigate(isAuthenticated ? dashboardPath : '/login')}
          style={{
            height: '36px',
            padding: '0 0.95rem',
            borderRadius: '999px',
            border: `1px solid ${isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)'}`,
            background: isDark ? 'rgba(255,255,255,0.05)' : '#FFFFFF',
            color: isDark ? '#E2E8F0' : '#0F172A',
            fontSize: '0.8rem',
            fontWeight: 700,
            cursor: 'pointer',
            WebkitTapHighlightColor: 'transparent',
          }}
        >
          {isAuthenticated ? 'Dashboard' : 'Sign In'}
        </button>
      </header>

      {/* Main Centered Create Your Account Card */}
      <main
        style={{
          flex: 1,
          width: '100%',
          maxWidth: '500px',
          margin: '0 auto',
          padding: '0.5rem 1rem calc(env(safe-area-inset-bottom, 0px) + 2.25rem)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          boxSizing: 'border-box',
        }}
      >
        <div
          style={{
            position: 'relative',
            borderRadius: '26px',
            padding: '2.15rem 1.35rem 2.9rem',
            background: isDark
              ? 'radial-gradient(circle at 50% 8%, rgba(245,185,66,0.12) 0%, #111520 55%, #0D1017 100%)'
              : 'linear-gradient(180deg, #FFFDF7 0%, #FDF8EB 100%)',
            border: `1px solid ${isDark ? 'rgba(245,185,66,0.2)' : 'rgba(212,175,55,0.26)'}`,
            boxShadow: isDark
              ? '0 24px 56px -18px rgba(0,0,0,0.75)'
              : '0 22px 48px -18px rgba(180, 120, 6, 0.16)',
            overflow: 'hidden',
          }}
        >
          {/* Decorative Corner Gold Arcs */}
          <svg
            viewBox="0 0 120 120"
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '92px',
              height: '92px',
              pointerEvents: 'none',
              opacity: isDark ? 0.25 : 0.45,
            }}
          >
            <path d="M 0 88 C 44 82, 74 52, 86 0" fill="none" stroke="#D4AF37" strokeWidth="1.2" />
            <path d="M 0 54 C 24 48, 44 28, 52 0" fill="none" stroke="#D4AF37" strokeWidth="1" />
          </svg>

          <svg
            viewBox="0 0 120 120"
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: 0,
              right: 0,
              width: '92px',
              height: '92px',
              pointerEvents: 'none',
              opacity: isDark ? 0.25 : 0.45,
            }}
          >
            <path d="M 120 96 C 72 86, 42 54, 28 0" fill="none" stroke="#D4AF37" strokeWidth="1.2" />
          </svg>

          {/* Bottom Gold Wave Ribbon */}
          <svg
            viewBox="0 0 500 64"
            preserveAspectRatio="none"
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              width: '100%',
              height: '44px',
              pointerEvents: 'none',
            }}
          >
            <defs>
              <linearGradient id="cyaGoldWave" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#E6B94D" stopOpacity={isDark ? '0.42' : '0.85'} />
                <stop offset="50%" stopColor="#F6D77E" stopOpacity={isDark ? '0.28' : '0.7'} />
                <stop offset="100%" stopColor="#D69A24" stopOpacity={isDark ? '0.45' : '0.9'} />
              </linearGradient>
            </defs>
            <path
              d="M0,20 C130,55 340,-10 500,32 L500,64 L0,64 Z"
              fill="url(#cyaGoldWave)"
            />
          </svg>

          {/* Centered Brand Emblem & Heading */}
          <div style={{ position: 'relative', zIndex: 2, textAlign: 'center', marginBottom: '1.5rem' }}>
            <div
              style={{
                width: '66px',
                height: '66px',
                borderRadius: '18px',
                overflow: 'hidden',
                margin: '0 auto 0.9rem',
                background: '#08090C',
                border: '1.5px solid rgba(245, 185, 66, 0.45)',
                boxShadow: '0 10px 26px -6px rgba(200, 140, 20, 0.35)',
              }}
            >
              <img
                src="/pwa-icon-192.png"
                alt="StyleCorner Atelier"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>

            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.3rem 0.85rem',
                borderRadius: '999px',
                background: isDark ? 'rgba(245,185,66,0.12)' : '#FDF1D2',
                border: `1px solid ${isDark ? 'rgba(245,185,66,0.3)' : 'rgba(212,175,55,0.45)'}`,
                marginBottom: '0.75rem',
              }}
            >
              <Sparkles size={12} color="#B87D0B" />
              <span
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 800,
                  letterSpacing: '0.09em',
                  textTransform: 'uppercase',
                  color: isDark ? '#F5B942' : '#946206',
                }}
              >
                StyleCorner Atelier
              </span>
            </div>

            <h1
              style={{
                fontSize: 'clamp(1.6rem, 5vw, 1.95rem)',
                fontWeight: 800,
                color: isDark ? '#FFFFFF' : '#0F172A',
                margin: '0 0 0.4rem',
                letterSpacing: '-0.025em',
                lineHeight: 1.18,
              }}
            >
              Create Your Account
            </h1>

            <p
              style={{
                fontSize: '0.88rem',
                color: isDark ? '#94A3B8' : '#475569',
                margin: 0,
                lineHeight: 1.45,
              }}
            >
              Choose the account type that best fits you.
            </p>
          </div>

          {/* Role Option Cards */}
          <div style={{ position: 'relative', zIndex: 2, display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
            {/* 1. Client */}
            <button
              type="button"
              onClick={() => navigate('/signup?role=customer')}
              className="cya-option-card"
            >
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '14px',
                  background: isDark ? 'rgba(245,185,66,0.16)' : '#FDEFB2',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: isDark ? '#F5B942' : '#8A5B06',
                  flexShrink: 0,
                }}
              >
                <User size={22} strokeWidth={2} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    fontSize: '1.02rem',
                    fontWeight: 800,
                    color: isDark ? '#FFFFFF' : '#0F172A',
                    marginBottom: '0.16rem',
                  }}
                >
                  Client
                </div>
                <div
                  style={{
                    fontSize: '0.8rem',
                    color: isDark ? '#94A3B8' : '#475569',
                    lineHeight: 1.4,
                  }}
                >
                  Book services, discover experts and earn rewards.
                </div>
              </div>
              <ChevronRight size={18} color={isDark ? '#94A3B8' : '#334155'} style={{ flexShrink: 0 }} />
            </button>

            {/* 2. Expert */}
            <button
              type="button"
              onClick={() => navigate('/signup?role=staff')}
              className="cya-option-card"
            >
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '14px',
                  background: isDark ? 'rgba(236,72,153,0.16)' : '#F8DFEB',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: isDark ? '#F472B6' : '#831843',
                  flexShrink: 0,
                }}
              >
                <Scissors size={22} strokeWidth={2} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    fontSize: '1.02rem',
                    fontWeight: 800,
                    color: isDark ? '#FFFFFF' : '#0F172A',
                    marginBottom: '0.16rem',
                  }}
                >
                  Expert
                </div>
                <div
                  style={{
                    fontSize: '0.8rem',
                    color: isDark ? '#94A3B8' : '#475569',
                    lineHeight: 1.4,
                  }}
                >
                  Offer your skills, get bookings and grow your brand.
                </div>
              </div>
              <ChevronRight size={18} color={isDark ? '#94A3B8' : '#334155'} style={{ flexShrink: 0 }} />
            </button>

            {/* 3. Vendor Space */}
            <button
              type="button"
              onClick={() => setVendorExpanded((prev) => !prev)}
              aria-expanded={vendorExpanded}
              className="cya-option-card"
              style={
                vendorExpanded
                  ? {
                      borderColor: isDark ? 'rgba(245,185,66,0.5)' : 'rgba(212,175,55,0.6)',
                    }
                  : undefined
              }
            >
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '14px',
                  background: isDark ? 'rgba(139,92,246,0.18)' : '#E4E2FA',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: isDark ? '#A78BFA' : '#312E81',
                  flexShrink: 0,
                }}
              >
                <Store size={22} strokeWidth={2} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    fontSize: '1.02rem',
                    fontWeight: 800,
                    color: isDark ? '#FFFFFF' : '#0F172A',
                    marginBottom: '0.16rem',
                  }}
                >
                  Vendor Space
                </div>
                <div
                  style={{
                    fontSize: '0.8rem',
                    color: isDark ? '#94A3B8' : '#475569',
                    lineHeight: 1.4,
                  }}
                >
                  Run your store, sell products and reach more customers.
                </div>
              </div>
              {vendorExpanded ? (
                <ChevronDown size={18} color="#C89216" style={{ flexShrink: 0 }} />
              ) : (
                <ChevronRight size={18} color={isDark ? '#94A3B8' : '#334155'} style={{ flexShrink: 0 }} />
              )}
            </button>

            {/* Expandable Vendor Type Selector (Store Vendor vs Food Vendor) */}
            {vendorExpanded && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.55rem',
                  padding: '0.75rem',
                  borderRadius: '16px',
                  background: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.75)',
                  border: `1px solid ${isDark ? 'rgba(245,185,66,0.2)' : 'rgba(212,175,55,0.28)'}`,
                  animation: 'cyaFadeSlide 0.2s ease',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: '0.7rem',
                    fontWeight: 800,
                    color: isDark ? '#F5B942' : '#946206',
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    padding: '0 0.2rem',
                  }}
                >
                  <span>Select Vendor Type</span>
                  <span>₦4,000 Activation</span>
                </div>

                <button
                  type="button"
                  onClick={() => navigate('/signup?role=vendor')}
                  className="cya-sub-card"
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '10px',
                        background: 'rgba(245,185,66,0.16)',
                        color: isDark ? '#F5B942' : '#B47806',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <Store size={17} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.88rem', fontWeight: 800, color: isDark ? '#FFFFFF' : '#0F172A' }}>
                        Store Vendor
                      </div>
                      <div style={{ fontSize: '0.73rem', color: isDark ? '#94A3B8' : '#64748B' }}>
                        Post beauty items &amp; snacks directly to the Store
                      </div>
                    </div>
                  </div>
                  <ChevronRight size={16} color="#C89216" style={{ flexShrink: 0 }} />
                </button>

                <button
                  type="button"
                  onClick={() => navigate('/signup?role=food_vendor')}
                  className="cya-sub-card"
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '10px',
                        background: 'rgba(251,146,60,0.16)',
                        color: '#EA580C',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <UtensilsCrossed size={17} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.88rem', fontWeight: 800, color: isDark ? '#FFFFFF' : '#0F172A' }}>
                        Food Vendor
                      </div>
                      <div style={{ fontSize: '0.73rem', color: isDark ? '#94A3B8' : '#64748B' }}>
                        Publish hot meals, small chops &amp; drinks on Food Menu
                      </div>
                    </div>
                  </div>
                  <ChevronRight size={16} color="#EA580C" style={{ flexShrink: 0 }} />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Footer Links Below Card */}
        <div style={{ marginTop: '1.25rem', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <p
            style={{
              margin: 0,
              fontSize: '0.86rem',
              color: isDark ? '#94A3B8' : '#64748B',
            }}
          >
            Already have an account?{' '}
            <span
              onClick={() => navigate('/login')}
              style={{
                color: '#C89216',
                fontWeight: 800,
                cursor: 'pointer',
                textDecoration: 'underline',
                textUnderlineOffset: '3px',
              }}
            >
              Sign In
            </span>
          </p>

          <button
            type="button"
            onClick={() => navigate('/services')}
            style={{
              width: '100%',
              minHeight: '46px',
              borderRadius: '14px',
              border: `1px solid ${isDark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.1)'}`,
              background: isDark ? 'rgba(255,255,255,0.04)' : '#FFFFFF',
              color: isDark ? '#E2E8F0' : '#0F172A',
              fontSize: '0.86rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
            }}
          >
            <Compass size={16} color="#C89216" />
            <span>Explore Services &amp; Food Menu as Guest</span>
          </button>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.35rem',
              fontSize: '0.72rem',
              color: isDark ? '#64748B' : '#94A3B8',
            }}
          >
            <ShieldCheck size={13} color="#10B981" />
            <span>Escrow-protected payments &amp; verified specialists</span>
          </div>
        </div>
      </main>
    </div>
  );
};

export default RoleSelection;
