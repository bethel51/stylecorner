import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import {
  Scissors,
  Sparkles,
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
  GraduationCap,
  Building2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api } from '../services/api';
import { PageContainer } from '../components/common/PageContainer';
import { SUPPORTED_STATES } from '../utils/locations';
import { FACULTIES, getFacultyMeta } from '../utils/faculties';
import { FacultyGreetingCard } from '../components/common/FacultyGreetingCard';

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
];

export const Signup = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'staff' ? 'staff' : 'customer';
  const [accountRole, setAccountRole] = useState(initialRole);
  const { register, showToast } = useAuth();
  const { isDark } = useTheme();

  useEffect(() => {
    const paramRole = searchParams.get('role');
    if (paramRole === 'staff' || paramRole === 'customer') {
      setAccountRole(paramRole);
    }
  }, [searchParams]);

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
  const [selectedState, setSelectedState] = useState('Lagos');
  const [selectedLga, setSelectedLga] = useState('Ikeja');
  const [businessAddress, setBusinessAddress] = useState('');
  const [selectedFaculty, setSelectedFaculty] = useState('');
  const [department, setDepartment] = useState('');
  const [submitting, setSubmitting] = useState(false);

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

  const handleStateChange = (e) => {
    const newState = e.target.value;
    setSelectedState(newState);
    const stateObj = SUPPORTED_STATES.find((s) => s.name === newState) || SUPPORTED_STATES[0];
    if (stateObj && stateObj.lgas.length > 0) {
      setSelectedLga(stateObj.lgas[0]);
    }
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

    if (accountRole === 'staff') {
      if (!businessAddress.trim()) {
        showToast('Please enter the street address of your salon or business atelier.', 'error');
        return;
      }
      if (selectedServices.length === 0) {
        showToast('Please select your specialty craft.', 'error');
        return;
      }
    }

    setSubmitting(true);
    try {
      await register({
        ...form,
        firstname: form.firstname.trim(),
        lastname: form.lastname.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        role: accountRole === 'staff' ? 'staff' : 'customer',
        services: accountRole === 'staff' ? selectedServices : [],
        service: accountRole === 'staff' ? selectedServices[0] : '',
        title: accountRole === 'staff' ? selectedServices[0] : '',
        state: selectedState,
        lga: selectedLga,
        address: businessAddress.trim(),
        businessAddress: businessAddress.trim(),
        location: `${selectedLga}, ${selectedState}`,
        faculty: selectedFaculty.trim(),
        department: department.trim(),
        referralCode: referralCode.trim(),
      });
      showToast('Registration successful! Check your email for OTP code.', 'success');
      navigate(`/verify?email=${encodeURIComponent(form.email.trim())}`);
    } catch (err) {
      showToast(err.message || 'Registration failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Theme-aware tokens
  const surfaceBg = isDark
    ? 'linear-gradient(160deg, #161926 0%, #10131d 100%)'
    : 'linear-gradient(160deg, #ffffff 0%, #fdfbf7 100%)';
  const cardBorder = isDark ? 'rgba(245, 185, 66, 0.22)' : 'rgba(245, 185, 66, 0.35)';
  const inputBg = isDark ? '#0b0d14' : '#f8fafc';
  const inputBorder = isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(15, 23, 42, 0.12)';
  const textPrimary = isDark ? '#ffffff' : '#0F172A';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';
  const goldText = isDark ? '#f5b942' : '#b47806';
  const innerCardBg = isDark ? 'rgba(255, 255, 255, 0.025)' : 'rgba(15, 23, 42, 0.025)';
  const innerCardBorder = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.08)';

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
    fontSize: '15px',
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

  return (
    <PageContainer title={`Register as ${accountRole === 'staff' ? 'Expert' : 'Client'}`}>
      <div style={{ maxWidth: '480px', margin: '0.25rem auto 2.5rem' }}>
        {/* Main Elevated Signup Card */}
        <div
          style={{
            position: 'relative',
            background: surfaceBg,
            borderRadius: '28px',
            border: `1px solid ${cardBorder}`,
            boxShadow: isDark
              ? '0 24px 56px -14px rgba(0, 0, 0, 0.75), 0 0 32px rgba(245, 185, 66, 0.06)'
              : '0 20px 48px -14px rgba(15, 23, 42, 0.1), 0 0 24px rgba(245, 185, 66, 0.08)',
            overflow: 'hidden',
            marginBottom: '1.25rem',
          }}
        >
          {/* Top Accent Shimmer Bar */}
          <div
            style={{
              height: '4px',
              width: '100%',
              background: 'linear-gradient(90deg, rgba(245,185,66,0.2), #f5b942, rgba(245,185,66,0.2))',
            }}
          />

          {/* Card Header Banner */}
          <div
            style={{
              padding: '1.5rem 1.4rem 1.15rem',
              textAlign: 'center',
              borderBottom: `1px solid ${innerCardBorder}`,
              background: isDark
                ? 'radial-gradient(circle at 50% 0%, rgba(245,185,66,0.12) 0%, transparent 75%)'
                : 'radial-gradient(circle at 50% 0%, rgba(245,185,66,0.14) 0%, transparent 75%)',
            }}
          >
            <div
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '16px',
                overflow: 'hidden',
                margin: '0 auto 0.85rem',
                border: '2px solid rgba(245, 185, 66, 0.5)',
                boxShadow: '0 8px 22px rgba(245, 185, 66, 0.25)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: '#0c0e14',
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
                background: isDark ? 'rgba(245, 185, 66, 0.12)' : 'rgba(245, 185, 66, 0.15)',
                border: '1px solid rgba(245, 185, 66, 0.3)',
                borderRadius: '50px',
                padding: '0.2rem 0.65rem',
                fontSize: '0.68rem',
                fontWeight: 800,
                color: goldText,
                fontFamily: 'Plus Jakarta Sans',
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                marginBottom: '0.55rem',
              }}
            >
              <Sparkles size={11} /> StyleCorner Atelier
            </div>

            <h2
              style={{
                fontFamily: 'Plus Jakarta Sans',
                fontSize: '1.5rem',
                fontWeight: 900,
                color: textPrimary,
                margin: '0 0 0.25rem',
                letterSpacing: '-0.02em',
              }}
            >
              {accountRole === 'staff' ? 'Join as a Beauty Expert' : 'Create Your Account'}
            </h2>
            <p style={{ color: textSecondary, fontSize: '0.82rem', margin: '0 auto 1rem', maxWidth: '330px', lineHeight: 1.45 }}>
              {accountRole === 'staff'
                ? 'Showcase your craft, set your own prices, and receive escrow-backed bookings.'
                : 'Book verified specialists near you with protected payments & rewards.'}
            </p>

            {/* Role Toggle Pill */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '0.35rem',
                background: isDark ? 'rgba(0, 0, 0, 0.35)' : 'rgba(15, 23, 42, 0.05)',
                border: `1px solid ${innerCardBorder}`,
                borderRadius: '14px',
                padding: '0.28rem',
              }}
            >
              <button
                type="button"
                onClick={() => handleRoleSwitch('customer')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.4rem',
                  padding: '0.55rem 0.75rem',
                  borderRadius: '11px',
                  border: 'none',
                  cursor: 'pointer',
                  fontFamily: 'Plus Jakarta Sans',
                  fontSize: '0.8rem',
                  fontWeight: 800,
                  background: accountRole === 'customer'
                    ? 'linear-gradient(135deg, #f5b942 0%, #e0a32d 100%)'
                    : 'transparent',
                  color: accountRole === 'customer' ? '#0c0e14' : textSecondary,
                  boxShadow: accountRole === 'customer' ? '0 4px 12px rgba(245, 185, 66, 0.28)' : 'none',
                  transition: 'all 0.18s ease',
                }}
              >
                <User size={14} /> Client
              </button>

              <button
                type="button"
                onClick={() => handleRoleSwitch('staff')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.4rem',
                  padding: '0.55rem 0.75rem',
                  borderRadius: '11px',
                  border: 'none',
                  cursor: 'pointer',
                  fontFamily: 'Plus Jakarta Sans',
                  fontSize: '0.8rem',
                  fontWeight: 800,
                  background: accountRole === 'staff'
                    ? 'linear-gradient(135deg, #f5b942 0%, #e0a32d 100%)'
                    : 'transparent',
                  color: accountRole === 'staff' ? '#0c0e14' : textSecondary,
                  boxShadow: accountRole === 'staff' ? '0 4px 12px rgba(245, 185, 66, 0.28)' : 'none',
                  transition: 'all 0.18s ease',
                }}
              >
                <Scissors size={14} /> Beauty Expert
              </button>
            </div>
          </div>

          {/* Form Body */}
          <form onSubmit={handleSubmit} noValidate style={{ padding: '1.35rem 1.4rem 1.5rem' }}>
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

            {/* Faculty & Department Selection + Live Card Preview */}
            <div
              style={{
                padding: '1.05rem',
                borderRadius: '18px',
                background: isDark ? 'rgba(37, 99, 235, 0.06)' : 'rgba(239, 246, 255, 0.72)',
                border: isDark ? '1px solid rgba(59, 130, 246, 0.25)' : '1px solid rgba(59, 130, 246, 0.22)',
                marginBottom: '1rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem', gap: '0.5rem' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.38rem', color: textPrimary, fontWeight: 800, fontSize: '0.84rem', fontFamily: 'Plus Jakarta Sans' }}>
                  <GraduationCap size={15} color={isDark ? '#60a5fa' : '#2563eb'} />
                  Faculty &amp; Department
                </span>
                <span style={{ fontSize: '0.66rem', color: isDark ? '#93c5fd' : '#1d4ed8', fontWeight: 800, fontFamily: 'Plus Jakarta Sans', background: isDark ? 'rgba(59,130,246,0.16)' : 'rgba(37,99,235,0.1)', padding: '0.16rem 0.55rem', borderRadius: '50px' }}>
                  Campus Card
                </span>
              </div>
              <p style={{ fontSize: '0.73rem', color: textSecondary, margin: '0 0 0.78rem', lineHeight: 1.4 }}>
                Choose your faculty and type your department manually to personalize your dashboard card.
              </p>

              <div style={{ marginBottom: '0.7rem' }}>
                <label style={labelStyle}>Select Faculty</label>
                <div style={{ position: 'relative' }}>
                  <Building2 size={15} style={inputIconStyle} />
                  <select
                    value={selectedFaculty}
                    onChange={(e) => setSelectedFaculty(e.target.value)}
                    style={{
                      width: '100%',
                      background: inputBg,
                      color: textPrimary,
                      border: `1px solid ${inputBorder}`,
                      borderRadius: '13px',
                      padding: '0.76rem 0.85rem 0.76rem 2.35rem',
                      fontSize: '14px',
                      fontFamily: 'Plus Jakarta Sans',
                      fontWeight: 600,
                      outline: 'none',
                    }}
                  >
                    <option value="">-- Choose your Faculty --</option>
                    {FACULTIES.map((fac) => (
                      <option key={fac.id} value={fac.name}>
                        {fac.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{ marginBottom: selectedFaculty ? '0.85rem' : 0 }}>
                <label style={labelStyle}>Department (Type Manually)</label>
                <div style={{ position: 'relative' }}>
                  <GraduationCap size={15} style={inputIconStyle} />
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="Type your department (e.g. Computer Science, Nursing, Law)"
                    style={inputBaseStyle}
                  />
                </div>
              </div>

              {selectedFaculty && (
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: '0.45rem',
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      color: isDark ? '#93c5fd' : '#1d4ed8',
                      fontFamily: 'Plus Jakarta Sans',
                      letterSpacing: '0.03em',
                      textTransform: 'uppercase',
                    }}
                  >
                    <span>Live Dashboard Card Preview</span>
                    <span>{getFacultyMeta(selectedFaculty)?.image ? 'Building Matched' : 'Image Pending'}</span>
                  </div>
                  <FacultyGreetingCard
                    firstname={form.firstname || 'You'}
                    email={form.email}
                    faculty={selectedFaculty}
                    department={department}
                    isDark={isDark}
                    primaryLabel="Book a Service"
                    previewMode
                  />
                </div>
              )}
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
                  {accountRole === 'staff' ? 'Studio Location & Base *' : 'Your Location'}
                </span>
                <span style={{ fontSize: '0.68rem', color: goldText, fontWeight: 800, fontFamily: 'Plus Jakarta Sans', background: 'rgba(245,185,66,0.12)', padding: '0.15rem 0.55rem', borderRadius: '50px' }}>
                  Lagos & Ibadan
                </span>
              </div>
              <p style={{ fontSize: '0.74rem', color: textSecondary, margin: '0 0 0.8rem', lineHeight: 1.4 }}>
                {accountRole === 'staff'
                  ? 'Set your salon or studio base so nearby clients can discover and book you.'
                  : 'Used to match you with verified specialists closest to your neighborhood.'}
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem', marginBottom: '0.7rem' }}>
                <div>
                  <label style={labelStyle}>State *</label>
                  <select
                    value={selectedState}
                    onChange={handleStateChange}
                    style={{
                      width: '100%',
                      background: inputBg,
                      color: textPrimary,
                      border: `1px solid ${inputBorder}`,
                      borderRadius: '12px',
                      padding: '0.72rem 0.65rem',
                      fontSize: '14px',
                      fontFamily: 'Plus Jakarta Sans',
                      fontWeight: 600,
                      outline: 'none',
                    }}
                  >
                    {SUPPORTED_STATES.map((s) => (
                      <option key={s.name} value={s.name}>{s.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>LGA / Area *</label>
                  <select
                    value={selectedLga}
                    onChange={(e) => setSelectedLga(e.target.value)}
                    style={{
                      width: '100%',
                      background: inputBg,
                      color: textPrimary,
                      border: `1px solid ${inputBorder}`,
                      borderRadius: '12px',
                      padding: '0.72rem 0.65rem',
                      fontSize: '14px',
                      fontFamily: 'Plus Jakarta Sans',
                      fontWeight: 600,
                      outline: 'none',
                    }}
                  >
                    {(SUPPORTED_STATES.find((s) => s.name === selectedState)?.lgas || []).map((lga) => (
                      <option key={lga} value={lga}>{lga}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label style={labelStyle}>
                  {accountRole === 'staff' ? 'Studio / Salon Street Address *' : 'Street / Home Address'}
                </label>
                <div style={{ position: 'relative' }}>
                  <MapPin size={15} style={inputIconStyle} />
                  <input
                    type="text"
                    value={businessAddress}
                    onChange={(e) => setBusinessAddress(e.target.value)}
                    placeholder={accountRole === 'staff' ? 'e.g. Suite 4B, Admiralty Way, Lekki' : 'e.g. Victoria Island, Lagos'}
                    required={accountRole === 'staff'}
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
                    fontSize: '14px',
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
          </form>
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
    </PageContainer>
  );
};

export default Signup;
