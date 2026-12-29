import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import {
  Scissors,
  Sparkles,
  ArrowLeft,
  ArrowRight,
  Check,
  Gift,
  User,
  Mail,
  Phone,
  Lock,
  Eye,
  EyeOff,
  MapPin,
  ShieldCheck,
  Store,
  UtensilsCrossed,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api } from '../services/api';
import { PageContainer } from '../components/common/PageContainer';
import { StyleCornerLoadingOverlay } from '../components/common/StyleCornerLoader';
import { ExpertQualificationQuiz } from '../components/auth/ExpertQualificationQuiz';

const EXPERT_SERVICES = [
  {
    id: 'lash_tech',
    label: 'Lash Tech',
    image: '/images/crafts/lash_tech.jpg',
    desc: 'Classic, hybrid & volume silk lash extensions',
  },
  {
    id: 'nail_tech',
    label: 'Nail Tech',
    image: '/images/crafts/nail_tech.jpg',
    desc: 'Gel extensions, nail architecture & 3D art',
  },
  {
    id: 'hair_braider',
    label: 'Hair Braider & Stylist',
    image: '/images/crafts/hair_braider.jpg',
    desc: 'Knotless box braids, goddess braids & twists',
  },
  {
    id: 'barber',
    label: 'Barber',
    image: '/images/crafts/barber.jpg',
    desc: 'Precision fades, line-ups & beard sculpting',
  },
  {
    id: 'makeup_artist',
    label: 'Makeup Artist',
    image: '/images/crafts/makeup_artist.jpg',
    desc: 'Bridal glam, soft natural beat & sculpted brows',
  },
  {
    id: 'wig_installer',
    label: 'Wig Installer & Revamper',
    image: '/images/crafts/wig_installer.jpg',
    desc: 'Lace melting, custom frontal install & revamp',
  },
  {
    id: 'tailor',
    label: 'Tailor',
    image: '/images/crafts/tailor.jpg',
    desc: 'Bespoke outfits, precision fittings & alterations',
  },
];

export const Signup = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawParamRole = searchParams.get('role');
  const initialRole =
    rawParamRole === 'staff'
      ? 'staff'
      : rawParamRole === 'vendor'
      ? 'vendor'
      : rawParamRole === 'food_vendor'
      ? 'food_vendor'
      : 'customer';
  const [accountRole, setAccountRole] = useState(initialRole);
  const { register, showToast } = useAuth();
  const { isDark } = useTheme();

  useEffect(() => {
    const paramRole = searchParams.get('role');
    if (['staff', 'customer', 'vendor', 'food_vendor'].includes(paramRole)) {
      setAccountRole(paramRole);
    }
  }, [searchParams]);

  const isVendorRole = accountRole === 'vendor' || accountRole === 'food_vendor';

  const handleRoleSwitch = (nextRole) => {
    setAccountRole(nextRole);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('role', nextRole);
    setSearchParams(nextParams, { replace: true });
  };

  const [form, setForm] = useState({
    firstname: '',
    lastname: '',
    email: '',
    phone: '',
    password: '',
  });

  const [showPassword, setShowPassword] = useState(false);
  const [selectedServices, setSelectedServices] = useState([]);
  const [expertQuizAnswers, setExpertQuizAnswers] = useState(null);
  const [expertQuizPassed, setExpertQuizPassed] = useState(false);
  const [businessName, setBusinessName] = useState('');
  const [vendorCategory, setVendorCategory] = useState('');
  const [stateName, setStateName] = useState('');
  const [businessAddress, setBusinessAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleQuizComplete = (completedAnswers) => {
    if (completedAnswers) {
      setExpertQuizAnswers(completedAnswers);
      if (completedAnswers.craft) {
        setSelectedServices([completedAnswers.craft]);
      }
    }
    setExpertQuizPassed(true);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Referral code state
  const refQueryParam = searchParams.get('ref') || searchParams.get('referral') || '';
  const [referralCode, setReferralCode] = useState(refQueryParam.toUpperCase());
  const [referrerInfo, setReferrerInfo] = useState(null);

  useEffect(() => {
    if (!referralCode || referralCode.length < 4) {
      setReferrerInfo(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await api.validateReferralCode(referralCode.trim());
        if (res?.valid) {
          setReferrerInfo(res);
        } else {
          setReferrerInfo(null);
        }
      } catch (err) {
        setReferrerInfo(null);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [referralCode]);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const toggleService = (label) => {
    setSelectedServices([label]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.firstname.trim() || !form.email.trim() || !form.password) {
      showToast('Please fill out your first name, email, and password.', 'error');
      return;
    }
    if (form.password.length < 6) {
      showToast('Password should be at least 6 characters long.', 'error');
      return;
    }

    if ((accountRole === 'staff' || isVendorRole) && !stateName.trim()) {
      showToast('Please enter the state where your business is located.', 'error');
      return;
    }

    if (isVendorRole && !businessName.trim()) {
      showToast(
        accountRole === 'food_vendor'
          ? 'Please enter your Food Kitchen / Restaurant name.'
          : 'Please enter your Vendor Store / Brand name.',
        'error'
      );
      return;
    }

    if (!businessAddress.trim()) {
      showToast(
        accountRole === 'staff'
          ? 'Please enter the address of your salon or studio.'
          : isVendorRole
          ? 'Please enter your pickup / dispatch address.'
          : 'Please enter your street / delivery address.',
        'error'
      );
      return;
    }

    if (accountRole === 'staff') {
      if (selectedServices.length === 0) {
        showToast('Please select your specialty craft.', 'error');
        return;
      }
    }

    const typedState = (accountRole === 'staff' || isVendorRole) ? stateName.trim() : '';
    const typedAddress = businessAddress.trim();
    const combinedLocation = [typedAddress, typedState].filter(Boolean).join(', ');
    const startMs = Date.now();
    setSubmitting(true);
    try {
      await register({
        ...form,
        firstname: form.firstname.trim(),
        lastname: form.lastname.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        role: accountRole,
        businessName: isVendorRole ? businessName.trim() : '',
        vendorCategory: isVendorRole ? (vendorCategory.trim() || (accountRole === 'food_vendor' ? 'Meals & Snacks' : 'Store Essentials & Snacks')) : '',
        services: accountRole === 'staff' ? selectedServices : [],
        service: accountRole === 'staff' ? selectedServices[0] : '',
        title: accountRole === 'staff' ? selectedServices[0] : '',
        state: typedState,
        lga: '',
        street: typedAddress,
        address: typedAddress,
        businessAddress: typedAddress,
        location: combinedLocation || typedAddress,
        referralCode: referralCode.trim(),
      });
      const remaining = Math.max(0, 1650 - (Date.now() - startMs));
      if (remaining > 0) await new Promise((r) => setTimeout(r, remaining));
      showToast('Registration successful! Check your email for OTP code.', 'success');
      navigate(`/verify?email=${encodeURIComponent(form.email.trim())}`);
    } catch (err) {
      showToast(err.message || 'Registration failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Theme-aware tokens matching the upgraded Create Your Account gold-wave card
  const surfaceBg = isDark
    ? 'radial-gradient(circle at 50% 6%, rgba(245,185,66,0.12) 0%, #111520 50%, #0D1017 100%)'
    : 'linear-gradient(180deg, #FFFDF7 0%, #FDF8EB 100%)';
  const cardBorder = isDark ? 'rgba(245, 185, 66, 0.22)' : 'rgba(212, 175, 55, 0.28)';
  const inputBg = isDark ? '#0b0d14' : '#ffffff';
  const inputBorder = isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(212, 175, 55, 0.26)';
  const textPrimary = isDark ? '#ffffff' : '#0F172A';
  const textSecondary = isDark ? '#94a3b8' : '#475569';
  const goldText = isDark ? '#f5b942' : '#946206';
  const innerCardBg = isDark ? 'rgba(255, 255, 255, 0.03)' : 'rgba(255, 255, 255, 0.78)';
  const innerCardBorder = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(212, 175, 55, 0.24)';

  const labelStyle = {
    display: 'block',
    fontSize: '0.75rem',
    fontWeight: 700,
    color: textSecondary,
    marginBottom: '0.38rem',
    fontFamily: 'Plus Jakarta Sans',
    letterSpacing: '0.01em',
  };

  const inputBaseStyle = {
    width: '100%',
    padding: '0.78rem 0.9rem 0.78rem 2.35rem',
    borderRadius: '13px',
    background: inputBg,
    border: `1px solid ${inputBorder}`,
    color: textPrimary,
    fontFamily: 'Plus Jakarta Sans',
    fontSize: '16px',
    outline: 'none',
    boxSizing: 'border-box',
    transition: 'border-color 0.15s ease',
  };

  const inputIconStyle = {
    position: 'absolute',
    left: '0.82rem',
    top: '50%',
    transform: 'translateY(-50%)',
    color: textSecondary,
    pointerEvents: 'none',
  };

  const roleBadgeMeta =
    accountRole === 'staff'
      ? { label: 'Beauty Expert · ₦3,000 Activation', Icon: Scissors }
      : accountRole === 'vendor'
      ? { label: 'Store Vendor · ₦4,000 Activation', Icon: Store }
      : accountRole === 'food_vendor'
      ? { label: 'Food Vendor · ₦4,000 Activation', Icon: UtensilsCrossed }
      : { label: 'Client Account', Icon: User };

  return (
    <PageContainer
      title={`Register as ${
        accountRole === 'staff'
          ? 'Expert'
          : accountRole === 'vendor'
          ? 'Store Vendor'
          : accountRole === 'food_vendor'
          ? 'Food Vendor'
          : 'Client'
      }`}
    >
      <div style={{ maxWidth: '500px', margin: '0.25rem auto 2.5rem' }}>
        {/* Main Elevated Gold-Wave Signup Card */}
        <div
          style={{
            position: 'relative',
            background: surfaceBg,
            borderRadius: '26px',
            border: `1px solid ${cardBorder}`,
            boxShadow: isDark
              ? '0 24px 56px -18px rgba(0, 0, 0, 0.75)'
              : '0 22px 48px -18px rgba(180, 120, 6, 0.16)',
            overflow: 'hidden',
            marginBottom: '1.25rem',
            paddingBottom: '1.65rem',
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
              width: '88px',
              height: '88px',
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
              width: '88px',
              height: '88px',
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
              height: '38px',
              pointerEvents: 'none',
            }}
          >
            <defs>
              <linearGradient id="scSignupGoldWave" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#E6B94D" stopOpacity={isDark ? '0.35' : '0.85'} />
                <stop offset="50%" stopColor="#F6D77E" stopOpacity={isDark ? '0.24' : '0.7'} />
                <stop offset="100%" stopColor="#D69A24" stopOpacity={isDark ? '0.38' : '0.9'} />
              </linearGradient>
            </defs>
            <path
              d="M0,20 C130,55 340,-10 500,32 L500,64 L0,64 Z"
              fill="url(#scSignupGoldWave)"
            />
          </svg>

          {/* Card Header Banner (No legacy Client/Expert/Vendor tab bar) */}
          <div
            style={{
              position: 'relative',
              zIndex: 2,
              padding: '1.75rem 1.35rem 1.15rem',
              textAlign: 'center',
              borderBottom: `1px solid ${innerCardBorder}`,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: '0.5rem' }}>
              <button
                type="button"
                onClick={() => navigate('/role-selection')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  background: isDark ? 'rgba(255,255,255,0.05)' : '#FFFFFF',
                  border: `1px solid ${innerCardBorder}`,
                  borderRadius: '999px',
                  padding: '0.32rem 0.72rem',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  color: textPrimary,
                  cursor: 'pointer',
                  fontFamily: 'Plus Jakarta Sans',
                }}
              >
                <ArrowLeft size={13} color="#C89216" />
                <span>Change Role</span>
              </button>
            </div>

            <div
              style={{
                width: '62px',
                height: '62px',
                borderRadius: '18px',
                overflow: 'hidden',
                margin: '0 auto 0.85rem',
                border: '1.5px solid rgba(245, 185, 66, 0.45)',
                boxShadow: '0 10px 26px -6px rgba(200, 140, 20, 0.35)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: '#08090C',
              }}
            >
              <img
                src="/pwa-icon-192.png"
                alt="StyleCorner Official Logo"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>

            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                background: isDark ? 'rgba(245, 185, 66, 0.12)' : '#FDF1D2',
                border: `1px solid ${isDark ? 'rgba(245, 185, 66, 0.3)' : 'rgba(212, 175, 55, 0.45)'}`,
                borderRadius: '999px',
                padding: '0.26rem 0.8rem',
                fontSize: '0.68rem',
                fontWeight: 800,
                color: goldText,
                fontFamily: 'Plus Jakarta Sans',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                marginBottom: '0.65rem',
              }}
            >
              <Sparkles size={11} /> StyleCorner Atelier
            </div>

            <h2
              style={{
                fontFamily: 'Plus Jakarta Sans',
                fontSize: '1.55rem',
                fontWeight: 800,
                color: textPrimary,
                margin: '0 0 0.32rem',
                letterSpacing: '-0.025em',
              }}
            >
              {accountRole === 'staff'
                ? 'Join as a Beauty Expert'
                : accountRole === 'vendor'
                ? 'Open Store Vendor Account'
                : accountRole === 'food_vendor'
                ? 'Open Food Vendor Account'
                : 'Create Client Account'}
            </h2>
            <p style={{ color: textSecondary, fontSize: '0.84rem', margin: '0 auto 0.75rem', maxWidth: '350px', lineHeight: 1.45 }}>
              {accountRole === 'staff'
                ? 'Showcase your craft, set your own prices, and receive escrow-backed bookings.'
                : accountRole === 'vendor'
                ? 'Post beauty products, tools, and snacks directly to StyleCorner Store.'
                : accountRole === 'food_vendor'
                ? 'Publish hot meals, pastries, small chops & drinks on the Food Menu page.'
                : 'Book verified specialists near you with protected payments & rewards.'}
            </p>

            {/* Selected Role Indicator Pill */}
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.38rem',
                padding: '0.32rem 0.8rem',
                borderRadius: '999px',
                background: isDark ? 'rgba(255,255,255,0.05)' : '#FFFFFF',
                border: `1px solid ${innerCardBorder}`,
                fontSize: '0.73rem',
                fontWeight: 800,
                color: textPrimary,
                boxShadow: isDark ? 'none' : '0 3px 10px rgba(15, 23, 42, 0.05)',
              }}
            >
              <roleBadgeMeta.Icon size={13} color="#C89216" />
              <span>{roleBadgeMeta.label}</span>
            </div>
          </div>

          {/* 5-Stage Animated Quiz Gate for Beauty Experts OR Full Signup Form */}
          <div style={{ position: 'relative', zIndex: 2 }}>
          {accountRole === 'staff' && !expertQuizPassed ? (
            <ExpertQualificationQuiz
              services={EXPERT_SERVICES}
              initialCraft={selectedServices[0] || ''}
              initialAnswers={expertQuizAnswers}
              startAtSummary={Boolean(expertQuizAnswers?.agreement)}
              onAnswersChange={setExpertQuizAnswers}
              onComplete={handleQuizComplete}
            />
          ) : (
          <motion.form
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: 'easeOut' }}
            onSubmit={handleSubmit}
            noValidate
            style={{ padding: '1.35rem 1.4rem 1.5rem' }}
          >
            {accountRole === 'staff' && expertQuizPassed && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem',
                  padding: '0.68rem 0.85rem',
                  borderRadius: '14px',
                  background: isDark ? 'rgba(16, 185, 129, 0.12)' : '#ecfdf5',
                  border: '1px solid rgba(16, 185, 129, 0.32)',
                  marginBottom: '1rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0 }}>
                  <ShieldCheck size={16} color="#10b981" style={{ flexShrink: 0 }} />
                  <span style={{ fontSize: '0.76rem', fontWeight: 800, color: isDark ? '#6ee7b7' : '#065f46', fontFamily: 'Plus Jakarta Sans' }}>
                    5-Stage Expert Check Passed ✓
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setExpertQuizPassed(false)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: goldText,
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    fontFamily: 'Plus Jakarta Sans',
                    cursor: 'pointer',
                    textDecoration: 'underline',
                    flexShrink: 0,
                  }}
                >
                  Edit Answers
                </button>
              </div>
            )}
            {/* Vendor Space Type Choice + Business Name (when Vendor Space is selected) */}
            {isVendorRole && (
              <div
                style={{
                  padding: '1rem',
                  borderRadius: '18px',
                  background: isDark ? 'rgba(245, 185, 66, 0.05)' : '#fffbeb',
                  border: '1px solid rgba(245, 185, 66, 0.32)',
                  marginBottom: '1rem',
                }}
              >
                <span style={{ display: 'block', color: textPrimary, fontWeight: 800, fontSize: '0.82rem', fontFamily: 'Plus Jakarta Sans', marginBottom: '0.55rem' }}>
                  Select Vendor Space Type *
                </span>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.55rem', marginBottom: '0.85rem' }}>
                  {[
                    {
                      id: 'vendor',
                      title: 'Normal Store Vendor',
                      desc: 'List hair, beauty, snacks & lifestyle products on Store page',
                      Icon: Store,
                    },
                    {
                      id: 'food_vendor',
                      title: 'Food & Snacks Vendor',
                      desc: 'Post hot meals, pastries & drinks on dedicated Food Menu',
                      Icon: UtensilsCrossed,
                    },
                  ].map(({ id, title, desc, Icon }) => {
                    const selected = accountRole === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => handleRoleSwitch(id)}
                        style={{
                          padding: '0.72rem 0.65rem',
                          borderRadius: '14px',
                          border: selected ? '2px solid #f5b942' : `1px solid ${innerCardBorder}`,
                          background: selected ? (isDark ? 'rgba(245,185,66,0.14)' : 'rgba(245,185,66,0.12)') : (isDark ? '#0e111a' : '#ffffff'),
                          color: textPrimary,
                          textAlign: 'left',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.25rem' }}>
                          <Icon size={15} color={selected ? '#f5b942' : textSecondary} />
                          <span style={{ fontSize: '0.76rem', fontWeight: 800, color: selected ? goldText : textPrimary, fontFamily: 'Plus Jakarta Sans' }}>
                            {title}
                          </span>
                        </div>
                        <p style={{ margin: 0, fontSize: '0.66rem', color: textSecondary, lineHeight: 1.35 }}>
                          {desc}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div style={{ marginBottom: '0.75rem' }}>
                  <label style={labelStyle}>
                    {accountRole === 'food_vendor' ? 'Kitchen / Food Brand Name *' : 'Store / Business Name *'}
                  </label>
                  <div style={{ position: 'relative' }}>
                    <Store size={15} style={inputIconStyle} />
                    <input
                      type="text"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder={accountRole === 'food_vendor' ? "e.g. Mama Tee's Kitchen & Grill" : 'e.g. Luxe Glow Mart & Snacks'}
                      required
                      style={inputBaseStyle}
                    />
                  </div>
                </div>

                <div style={{ marginBottom: '0.45rem' }}>
                  <label style={labelStyle}>What do you primarily sell? (Optional)</label>
                  <input
                    type="text"
                    value={vendorCategory}
                    onChange={(e) => setVendorCategory(e.target.value)}
                    placeholder={accountRole === 'food_vendor' ? 'e.g. Jollof Rice, Small Chops, Pastries & Smoothies' : 'e.g. Skincare, Wigs, Packaged Snacks & Tools'}
                    style={{ ...inputBaseStyle, paddingLeft: '0.9rem' }}
                  />
                </div>

                <div style={{ fontSize: '0.7rem', fontWeight: 700, color: goldText, marginTop: '0.45rem' }}>
                  ⚡ Note: One-time ₦4,000 Vendor Activation Fee applies after registration before your items go live.
                </div>
              </div>
            )}

            {/* Name Row */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.7rem', marginBottom: '0.9rem' }}>
              <div>
                <label style={labelStyle}>First Name *</label>
                <div style={{ position: 'relative' }}>
                  <User size={15} style={inputIconStyle} />
                  <input
                    type="text"
                    name="firstname"
                    value={form.firstname}
                    onChange={handleChange}
                    placeholder="Alex"
                    required
                    style={inputBaseStyle}
                  />
                </div>
              </div>
              <div>
                <label style={labelStyle}>Last Name</label>
                <div style={{ position: 'relative' }}>
                  <User size={15} style={inputIconStyle} />
                  <input
                    type="text"
                    name="lastname"
                    value={form.lastname}
                    onChange={handleChange}
                    placeholder="Morgan"
                    style={inputBaseStyle}
                  />
                </div>
              </div>
            </div>

            {/* Email */}
            <div style={{ marginBottom: '0.9rem' }}>
              <label style={labelStyle}>Email Address *</label>
              <div style={{ position: 'relative' }}>
                <Mail size={15} style={inputIconStyle} />
                <input
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="alex@example.com"
                  required
                  style={inputBaseStyle}
                />
              </div>
            </div>

            {/* Phone */}
            <div style={{ marginBottom: '0.9rem' }}>
              <label style={labelStyle}>Phone / WhatsApp Number</label>
              <div style={{ position: 'relative' }}>
                <Phone size={15} style={inputIconStyle} />
                <input
                  type="tel"
                  name="phone"
                  value={form.phone}
                  onChange={handleChange}
                  placeholder="+234 800 000 0000"
                  style={inputBaseStyle}
                />
              </div>
            </div>

            {/* Password with Show/Hide toggle */}
            <div style={{ marginBottom: '1.1rem' }}>
              <label style={labelStyle}>Password *</label>
              <div style={{ position: 'relative' }}>
                <Lock size={15} style={inputIconStyle} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="At least 6 characters"
                  required
                  style={{ ...inputBaseStyle, paddingRight: '2.6rem' }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  style={{
                    position: 'absolute',
                    right: '0.6rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: textSecondary,
                    cursor: 'pointer',
                    padding: '0.25rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* Location & Operating Base */}
            <div
              style={{
                padding: '1.05rem',
                borderRadius: '18px',
                background: innerCardBg,
                border: `1px solid ${innerCardBorder}`,
                marginBottom: '1rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem', gap: '0.5rem' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: textPrimary, fontWeight: 800, fontSize: '0.84rem', fontFamily: 'Plus Jakarta Sans' }}>
                  <MapPin size={14} color="#f5b942" />
                  {accountRole === 'staff'
                    ? 'State & Studio Address *'
                    : isVendorRole
                    ? 'State & Dispatch Address *'
                    : 'Your Address *'}
                </span>
              </div>
              <p style={{ fontSize: '0.74rem', color: textSecondary, margin: '0 0 0.75rem', lineHeight: 1.4 }}>
                {accountRole === 'staff'
                  ? 'Type your state and full salon or studio address so AI Matcher and clients can find you by location.'
                  : isVendorRole
                  ? 'Type your state and full store/kitchen pickup address so customers know where items ship from.'
                  : 'Type your street, city, or delivery address for bookings and store orders.'}
              </p>

              {(accountRole === 'staff' || isVendorRole) && (
                <div style={{ marginBottom: '0.75rem' }}>
                  <label style={labelStyle}>State *</label>
                  <div style={{ position: 'relative' }}>
                    <MapPin size={15} style={inputIconStyle} />
                    <input
                      type="text"
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      placeholder="e.g. Lagos, Oyo, FCT Abuja"
                      required
                      style={inputBaseStyle}
                    />
                  </div>
                </div>
              )}

              <div>
                <label style={labelStyle}>
                  {accountRole === 'staff'
                    ? 'Studio / Salon Address *'
                    : accountRole === 'food_vendor'
                    ? 'Kitchen / Dispatch Address *'
                    : accountRole === 'vendor'
                    ? 'Store / Warehouse Address *'
                    : 'Full Street / Home Address *'}
                </label>
                <div style={{ position: 'relative' }}>
                  <MapPin size={15} style={inputIconStyle} />
                  <input
                    type="text"
                    value={businessAddress}
                    onChange={(e) => setBusinessAddress(e.target.value)}
                    placeholder={
                      accountRole === 'staff'
                        ? 'e.g. Suite 4B, 23 Allen Avenue, Ikeja'
                        : isVendorRole
                        ? 'e.g. Shop 12, Admiralty Plaza, Lekki Phase 1'
                        : 'e.g. 14 Admiralty Way, Lekki Phase 1, Lagos'
                    }
                    required
                    style={inputBaseStyle}
                  />
                </div>
              </div>
            </div>

            {/* Specialty Craft Selector for Experts */}
            {accountRole === 'staff' && (
              <div
                style={{
                  padding: '1.1rem',
                  borderRadius: '18px',
                  background: isDark ? 'rgba(245, 185, 66, 0.04)' : '#fffbeb',
                  border: '1px solid rgba(245, 185, 66, 0.3)',
                  marginBottom: '1rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem', gap: '0.5rem' }}>
                  <span style={{ color: textPrimary, fontWeight: 800, fontSize: '0.86rem', fontFamily: 'Plus Jakarta Sans' }}>
                    Select Your Specialty Craft *
                  </span>
                  <span
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 800,
                      color: selectedServices.length === 1 ? '#10b981' : goldText,
                      fontFamily: 'Plus Jakarta Sans',
                      background: selectedServices.length === 1 ? 'rgba(16,185,129,0.12)' : 'rgba(245,185,66,0.16)',
                      padding: '0.18rem 0.65rem',
                      borderRadius: '50px',
                      border: selectedServices.length === 1 ? '1px solid rgba(16,185,129,0.35)' : '1px solid rgba(245,185,66,0.35)',
                    }}
                  >
                    {selectedServices.length === 1 ? 'Selected ✓' : 'Pick 1 Craft'}
                  </span>
                </div>

                <p style={{ fontSize: '0.74rem', color: textSecondary, margin: '0 0 0.8rem', lineHeight: 1.4 }}>
                  Pick your primary craft below — you can set your custom service prices in your dashboard after signup.
                </p>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.55rem' }}>
                  {EXPERT_SERVICES.map((service) => {
                    const isSelected = selectedServices.includes(service.label);

                    return (
                      <button
                        key={service.id}
                        type="button"
                        onClick={() => toggleService(service.label)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.75rem',
                          padding: '0.58rem 0.78rem',
                          borderRadius: '15px',
                          border: isSelected ? '2px solid #F5B942' : `1px solid ${innerCardBorder}`,
                          backgroundColor: isSelected
                            ? (isDark ? 'rgba(245,185,66,0.14)' : 'rgba(245,185,66,0.12)')
                            : (isDark ? 'rgba(255,255,255,0.03)' : '#ffffff'),
                          cursor: 'pointer',
                          textAlign: 'left',
                          transition: 'all 0.16s ease',
                          boxShadow: isSelected ? '0 6px 18px rgba(245,185,66,0.18)' : 'none',
                          WebkitTapHighlightColor: 'transparent',
                        }}
                      >
                        <div
                          style={{
                            width: '54px',
                            height: '48px',
                            borderRadius: '12px',
                            overflow: 'hidden',
                            background: '#FAF6EF',
                            border: isSelected ? '1.5px solid #F5B942' : '1px solid rgba(245, 185, 66, 0.25)',
                            flexShrink: 0,
                          }}
                        >
                          <img
                            src={service.image}
                            alt={service.label}
                            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                          />
                        </div>

                        <div style={{ flex: 1, minWidth: 0 }}>
                          <span
                            style={{
                              display: 'block',
                              fontSize: '0.85rem',
                              fontWeight: isSelected ? 800 : 700,
                              color: isSelected ? goldText : textPrimary,
                              fontFamily: 'Plus Jakarta Sans',
                              lineHeight: 1.25,
                              marginBottom: '0.15rem',
                            }}
                          >
                            {service.label}
                          </span>
                          <span
                            style={{
                              display: 'block',
                              fontSize: '0.71rem',
                              color: textSecondary,
                              lineHeight: 1.32,
                              fontFamily: 'Plus Jakarta Sans',
                            }}
                          >
                            {service.desc}
                          </span>
                        </div>

                        <div
                          style={{
                            width: '21px',
                            height: '21px',
                            borderRadius: '50%',
                            border: isSelected ? '2px solid #F5B942' : `1.5px solid ${inputBorder}`,
                            background: isSelected ? '#F5B942' : 'transparent',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          {isSelected && <Check size={12} color="#08090C" strokeWidth={3.2} />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Optional Referral Code */}
            <div style={{ marginBottom: '1.15rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                <label style={{ ...labelStyle, display: 'inline-flex', alignItems: 'center', gap: '0.35rem', marginBottom: 0 }}>
                  <Gift size={13} color="#F5B942" />
                  <span>Referral Code (Optional)</span>
                </label>
                {referrerInfo && (
                  <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#10b981', background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.3)', padding: '0.15rem 0.55rem', borderRadius: '50px' }}>
                    Invited by {referrerInfo.referrerName} ✨
                  </span>
                )}
              </div>
              <div style={{ position: 'relative' }}>
                <Gift size={15} style={inputIconStyle} />
                <input
                  type="text"
                  value={referralCode}
                  onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                  placeholder="e.g. SC-BETHEL-842"
                  style={{
                    ...inputBaseStyle,
                    border: referrerInfo ? '1.5px solid #10b981' : `1px solid ${inputBorder}`,
                    fontFamily: 'Space Grotesk, monospace',
                    fontSize: '16px',
                    letterSpacing: '0.05em',
                  }}
                />
              </div>
            </div>

            {/* Submit CTA */}
            <button
              type="submit"
              disabled={submitting}
              style={{
                width: '100%',
                minHeight: '50px',
                borderRadius: '15px',
                border: 'none',
                background: 'linear-gradient(135deg, #f5b942 0%, #e0a32d 100%)',
                color: '#0c0e14',
                fontFamily: 'Plus Jakarta Sans',
                fontSize: '0.96rem',
                fontWeight: 900,
                cursor: submitting ? 'wait' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.45rem',
                boxShadow: '0 8px 24px rgba(245, 185, 66, 0.32)',
                transition: 'transform 0.15s ease',
              }}
            >
              <span>
                {submitting
                  ? 'Creating Account…'
                  : accountRole === 'staff'
                  ? 'Create Expert Account'
                  : accountRole === 'vendor'
                  ? 'Create Store Vendor Account'
                  : accountRole === 'food_vendor'
                  ? 'Create Food Vendor Account'
                  : 'Create Account'}
              </span>
              {!submitting && <ArrowRight size={18} />}
            </button>

            {/* Trust Micro-Footer inside card */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.4rem',
                marginTop: '0.9rem',
                fontSize: '0.72rem',
                color: textSecondary,
                fontFamily: 'Plus Jakarta Sans',
              }}
            >
              <ShieldCheck size={13} color="#10b981" />
              <span>OTP verified signup · 100% escrow-protected bookings</span>
            </div>
          </motion.form>
          )}
          </div>
        </div>

        {/* Bottom Login Link */}
        <div style={{ textAlign: 'center' }}>
          <p style={{ color: textSecondary, fontSize: '0.86rem', margin: 0 }}>
            Already have an account?{' '}
            <Link to={`/login?role=${accountRole}`} style={{ color: goldText, fontWeight: 800, textDecoration: 'none' }}>
              Sign In
            </Link>
          </p>
        </div>
      </div>
      <StyleCornerLoadingOverlay
        visible={submitting}
        label="StyleCorner"
        sublabel="Creating your StyleCorner account..."
        durationMs={1650}
      />
    </PageContainer>
  );
};

export default Signup;
