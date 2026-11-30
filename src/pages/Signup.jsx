import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { Scissors, Sparkles, ArrowRight, Check, Gift } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { PageContainer } from '../components/common/PageContainer';
import { SUPPORTED_STATES } from '../utils/locations';

const EXPERT_SERVICES = [
  {
    id: 'lash_tech',
    label: 'Lash Tech',
    image: '/images/crafts/lash_tech.jpg',
    color: '#F5B942',
    desc: 'Classic, hybrid & volume silk lash extensions',
  },
  {
    id: 'nail_tech',
    label: 'Nail Tech',
    image: '/images/crafts/nail_tech.jpg',
    color: '#F5B942',
    desc: 'Gel extensions, nail architecture & 3D art',
  },
  {
    id: 'hair_braider',
    label: 'Hair Braider & Stylist',
    image: '/images/crafts/hair_braider.jpg',
    color: '#F5B942',
    desc: 'Knotless box braids, goddess braids & twists',
  },
  {
    id: 'barber',
    label: 'Barber',
    image: '/images/crafts/barber.jpg',
    color: '#F5B942',
    desc: 'Precision fades, line-ups & beard sculpting',
  },
  {
    id: 'makeup_artist',
    label: 'Makeup Artist',
    image: '/images/crafts/makeup_artist.jpg',
    color: '#F5B942',
    desc: 'Bridal glam, soft natural beat & sculpted brows',
  },
  {
    id: 'wig_installer',
    label: 'Wig Installer & Revamper',
    image: '/images/crafts/wig_installer.jpg',
    color: '#F5B942',
    desc: 'Lace melting, custom frontal install & revamp',
  },
];

const MAX_SERVICES = 1;

export const Signup = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const role = searchParams.get('role') || 'customer';
  const { register, showToast } = useAuth();

  const [form, setForm] = useState({
    firstname: '',
    lastname: '',
    email: '',
    phone: '',
    password: '',
  });

  const [selectedServices, setSelectedServices] = useState([]);
  const [selectedState, setSelectedState] = useState('Lagos');
  const [selectedLga, setSelectedLga] = useState('Ikeja');
  const [businessAddress, setBusinessAddress] = useState('');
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
    // Single service selection: an expert chooses a single primary specialty
    setSelectedServices([label]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.firstname || !form.email || !form.password) {
      showToast('Please fill out all required fields.', 'error');
      return;
    }

    if (role === 'staff') {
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
        role: role === 'staff' ? 'staff' : 'customer',
        services: role === 'staff' ? selectedServices : [],
        service: role === 'staff' ? selectedServices[0] : '',
        title: role === 'staff' ? selectedServices[0] : '',
        state: selectedState,
        lga: selectedLga,
        address: businessAddress.trim(),
        businessAddress: businessAddress.trim(),
        location: `${selectedLga}, ${selectedState}`,
        referralCode: referralCode.trim(),
      });
      showToast('Registration successful! Check your email for OTP code.', 'success');
      navigate(`/verify?email=${encodeURIComponent(form.email)}`);
    } catch (err) {
      showToast(err.message || 'Registration failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageContainer title={`Register as ${role === 'staff' ? 'Expert' : 'Client'}`}>
      <div style={{ maxWidth: '460px', margin: '0.5rem auto 2rem' }}>
        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          <div
            style={{
              width: '64px',
              height: '64px',
              borderRadius: '16px',
              overflow: 'hidden',
              margin: '0 auto 1rem',
              border: '2px solid rgba(245, 185, 66, 0.45)',
              boxShadow: '0 10px 25px rgba(245,185,66,0.25)',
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
          <h2 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.6rem', fontWeight: 800, color: 'var(--color-text-primary, #FFFFFF)' }}>
            Create Your Account
          </h2>
          <p style={{ color: '#9AA2B3', fontSize: '0.88rem', marginTop: '0.2rem' }}>
            {role === 'staff'
              ? 'Join our artisan squad of elite grooming experts'
              : 'Unlock seamless mobile booking and grooming rewards'}
          </p>
        </div>

        <div style={{ background: 'var(--color-surface, #151822)', borderRadius: '24px', padding: '1.5rem', border: '1px solid var(--color-border, rgba(255,255,255,0.06))', marginBottom: '1.25rem' }}>
          <form onSubmit={handleSubmit}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--color-text-secondary, #9AA2B3)', marginBottom: '0.4rem', fontFamily: 'Plus Jakarta Sans' }}>First Name *</label>
                <input
                  type="text"
                  name="firstname"
                  value={form.firstname}
                  onChange={handleChange}
                  placeholder="Alex"
                  required
                  style={{ width: '100%', padding: '0.8rem 0.9rem', borderRadius: '12px', background: 'var(--color-bg, #0C0E14)', border: '1px solid var(--color-border, rgba(255,255,255,0.1))', color: 'var(--color-text-primary, #FFFFFF)', fontFamily: 'Plus Jakarta Sans', fontSize: '16px', outline: 'none', boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--color-text-secondary, #9AA2B3)', marginBottom: '0.4rem', fontFamily: 'Plus Jakarta Sans' }}>Last Name</label>
                <input
                  type="text"
                  name="lastname"
                  value={form.lastname}
                  onChange={handleChange}
                  placeholder="Morgan"
                  style={{ width: '100%', padding: '0.8rem 0.9rem', borderRadius: '12px', background: 'var(--color-bg, #0C0E14)', border: '1px solid var(--color-border, rgba(255,255,255,0.1))', color: 'var(--color-text-primary, #FFFFFF)', fontFamily: 'Plus Jakarta Sans', fontSize: '16px', outline: 'none', boxSizing: 'border-box' }}
                />
              </div>
            </div>

            <div style={{ marginBottom: '1rem' }}>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--color-text-secondary, #9AA2B3)', marginBottom: '0.4rem', fontFamily: 'Plus Jakarta Sans' }}>Email Address *</label>
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                placeholder="alex@example.com"
                required
                style={{ width: '100%', padding: '0.8rem 0.9rem', borderRadius: '12px', background: 'var(--color-bg, #0C0E14)', border: '1px solid var(--color-border, rgba(255,255,255,0.1))', color: 'var(--color-text-primary, #FFFFFF)', fontFamily: 'Plus Jakarta Sans', fontSize: '16px', outline: 'none', boxSizing: 'border-box' }}
              />
            </div>

            <div style={{ marginBottom: '1rem' }}>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--color-text-secondary, #9AA2B3)', marginBottom: '0.4rem', fontFamily: 'Plus Jakarta Sans' }}>Phone Number</label>
              <input
                type="tel"
                name="phone"
                value={form.phone}
                onChange={handleChange}
                placeholder="+234 800 000 0000"
                style={{ width: '100%', padding: '0.8rem 0.9rem', borderRadius: '12px', background: 'var(--color-bg, #0C0E14)', border: '1px solid var(--color-border, rgba(255,255,255,0.1))', color: 'var(--color-text-primary, #FFFFFF)', fontFamily: 'Plus Jakarta Sans', fontSize: '16px', outline: 'none', boxSizing: 'border-box' }}
              />
            </div>

            <div style={{ marginBottom: '1rem' }}>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--color-text-secondary, #9AA2B3)', marginBottom: '0.4rem', fontFamily: 'Plus Jakarta Sans' }}>Password *</label>
              <input
                type="password"
                name="password"
                value={form.password}
                onChange={handleChange}
                placeholder="••••••••"
                required
                style={{ width: '100%', padding: '0.8rem 0.9rem', borderRadius: '12px', background: 'var(--color-bg, #0C0E14)', border: '1px solid var(--color-border, rgba(255,255,255,0.1))', color: 'var(--color-text-primary, #FFFFFF)', fontFamily: 'Plus Jakarta Sans', fontSize: '16px', outline: 'none', boxSizing: 'border-box' }}
              />
            </div>

            {/* Location & Operating Base */}
            <div
              style={{
                marginTop: '1.25rem',
                padding: '1.15rem',
                borderRadius: '18px',
                background: 'rgba(255,255,255,0.02)',
                border: '1px solid rgba(255,255,255,0.08)',
                marginBottom: '1rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                <label style={{ margin: 0, color: 'var(--color-text-primary, #FFFFFF)', fontWeight: 800, fontSize: '0.86rem', fontFamily: 'Plus Jakarta Sans' }}>
                  {role === 'staff' ? 'Business Location & Base *' : 'Your Location'}
                </label>
                <span style={{ fontSize: '0.72rem', color: '#F5B942', fontWeight: 800, fontFamily: 'Plus Jakarta Sans' }}>
                  Lagos & Ibadan Only
                </span>
              </div>
              <p style={{ fontSize: '0.76rem', color: '#9AA2B3', margin: '0 0 0.85rem', lineHeight: 1.4 }}>
                {role === 'staff'
                  ? 'Set your exact salon or studio base so nearby clients can find and book your services.'
                  : 'Select your state and area to find verified specialists nearest to you.'}
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, color: '#9AA2B3', marginBottom: '0.35rem', fontFamily: 'Plus Jakarta Sans' }}>
                    State *
                  </label>
                  <select
                    value={selectedState}
                    onChange={handleStateChange}
                    className="app-select"
                    style={{ width: '100%', background: '#0C0E14', padding: '0.75rem', fontSize: '15px' }}
                  >
                    {SUPPORTED_STATES.map((s) => (
                      <option key={s.name} value={s.name}>{s.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, color: '#9AA2B3', marginBottom: '0.35rem', fontFamily: 'Plus Jakarta Sans' }}>
                    LGA / Area *
                  </label>
                  <select
                    value={selectedLga}
                    onChange={(e) => setSelectedLga(e.target.value)}
                    className="app-select"
                    style={{ width: '100%', background: '#0C0E14', padding: '0.75rem', fontSize: '15px' }}
                  >
                    {(SUPPORTED_STATES.find((s) => s.name === selectedState)?.lgas || []).map((lga) => (
                      <option key={lga} value={lga}>{lga}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Exact Business / Atelier Address */}
              <div>
                <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, color: '#9AA2B3', marginBottom: '0.35rem', fontFamily: 'Plus Jakarta Sans' }}>
                  {role === 'staff' ? 'Studio / Salon Street Address *' : 'Street / Home Address'}
                </label>
                <input
                  type="text"
                  value={businessAddress}
                  onChange={(e) => setBusinessAddress(e.target.value)}
                  placeholder={role === 'staff' ? 'e.g. Suite 4B, Admiralty Way, Lekki Phase 1' : 'e.g. Victoria Island, Lagos'}
                  required={role === 'staff'}
                  style={{
                    width: '100%',
                    padding: '0.8rem 0.9rem',
                    borderRadius: '12px',
                    background: 'var(--color-bg, #0C0E14)',
                    border: '1px solid var(--color-border, rgba(255,255,255,0.1))',
                    color: 'var(--color-text-primary, #FFFFFF)',
                    fontFamily: 'Plus Jakarta Sans',
                    fontSize: '15px',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>

            {/* Service Selection for Experts (Single Specialty Craft) */}
            {role === 'staff' && (
              <div
                style={{
                  marginTop: '1.25rem',
                  padding: '1.2rem 1.1rem',
                  borderRadius: '20px',
                  background: 'rgba(245, 185, 66, 0.04)',
                  border: '1px solid rgba(245, 185, 66, 0.25)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                  <label style={{ margin: 0, color: 'var(--color-text-primary, #FFFFFF)', fontWeight: 800, fontSize: '0.88rem', fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
                    Select Your Specialty Craft *
                  </label>
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      color: selectedServices.length === 1 ? '#10b981' : '#B47806',
                      fontFamily: 'Plus Jakarta Sans, sans-serif',
                      background: selectedServices.length === 1 ? 'rgba(16,185,129,0.12)' : 'rgba(245,185,66,0.14)',
                      padding: '0.22rem 0.75rem',
                      borderRadius: '50px',
                      border: selectedServices.length === 1 ? '1px solid rgba(16,185,129,0.35)' : '1px solid rgba(245,185,66,0.35)',
                    }}
                  >
                    {selectedServices.length === 1 ? 'Specialty Selected ✓' : 'Choose 1 Service'}
                  </span>
                </div>

                <p style={{ fontSize: '0.76rem', color: 'var(--color-text-secondary, #9AA2B3)', margin: '0 0 0.85rem', lineHeight: 1.45 }}>
                  Choose the single primary service you provide as a StyleCorner expert:
                </p>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.65rem' }}>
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
                          gap: '0.85rem',
                          padding: '0.65rem 0.85rem',
                          borderRadius: '16px',
                          border: isSelected ? '2px solid #F5B942' : '1px solid var(--color-border, rgba(255,255,255,0.08))',
                          backgroundColor: isSelected ? 'rgba(245,185,66,0.12)' : 'rgba(255,255,255,0.03)',
                          cursor: 'pointer',
                          textAlign: 'left',
                          transition: 'all 0.18s cubic-bezier(0.16, 1, 0.3, 1)',
                          boxShadow: isSelected ? '0 6px 20px rgba(245,185,66,0.22)' : 'none',
                          WebkitTapHighlightColor: 'transparent',
                        }}
                      >
                        {/* Craft Image Badge */}
                        <div
                          style={{
                            width: '74px',
                            height: '52px',
                            borderRadius: '13px',
                            overflow: 'hidden',
                            background: '#FAF6EF',
                            border: isSelected ? '1.5px solid rgba(245, 185, 66, 0.45)' : '1px solid rgba(245, 185, 66, 0.2)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            boxShadow: '0 2px 6px rgba(0, 0, 0, 0.05)',
                          }}
                        >
                          <img
                            src={service.image}
                            alt={service.label}
                            style={{
                              width: '100%',
                              height: '100%',
                              objectFit: 'cover',
                              display: 'block',
                            }}
                          />
                        </div>

                        {/* Title & Description */}
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <span
                            style={{
                              display: 'block',
                              fontSize: '0.88rem',
                              fontWeight: isSelected ? 800 : 700,
                              color: isSelected ? '#F5B942' : 'var(--color-text-primary, #FFFFFF)',
                              fontFamily: 'Outfit, sans-serif',
                              lineHeight: 1.25,
                              marginBottom: '0.2rem',
                            }}
                          >
                            {service.label}
                          </span>
                          <span
                            style={{
                              display: 'block',
                              fontSize: '0.72rem',
                              color: 'var(--color-text-secondary, #9AA2B3)',
                              lineHeight: 1.35,
                              fontFamily: 'Plus Jakarta Sans, sans-serif',
                            }}
                          >
                            {service.desc}
                          </span>
                        </div>

                        {/* Radio selection circle */}
                        <div
                          style={{
                            width: '22px',
                            height: '22px',
                            borderRadius: '50%',
                            border: isSelected ? '2px solid #F5B942' : '1.5px solid var(--color-border, rgba(255,255,255,0.25))',
                            background: isSelected ? '#F5B942' : 'transparent',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            boxShadow: isSelected ? '0 0 0 3px rgba(245,185,66,0.25)' : 'none',
                            transition: 'all 0.18s ease',
                          }}
                        >
                          {isSelected && <Check size={13} color="#08090C" strokeWidth={3.2} />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Optional Referral Code Section */}
            <div style={{ marginTop: '1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.76rem', fontWeight: 700, color: '#9AA2B3', fontFamily: 'Plus Jakarta Sans', margin: 0 }}>
                  <Gift size={14} color="#F5B942" />
                  <span>Referral Code (Optional)</span>
                </label>
                {referrerInfo && (
                  <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#10b981', background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.3)', padding: '0.15rem 0.55rem', borderRadius: '50px' }}>
                    Invited by {referrerInfo.referrerName} ✨
                  </span>
                )}
              </div>
              <input
                type="text"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                placeholder="e.g. SC-BETHEL-842"
                style={{
                  width: '100%',
                  padding: '0.8rem 0.9rem',
                  borderRadius: '12px',
                  background: 'var(--color-bg, #0C0E14)',
                  border: referrerInfo
                    ? '1.5px solid #10b981'
                    : '1px solid var(--color-border, rgba(255,255,255,0.1))',
                  color: 'var(--color-text-primary, #FFFFFF)',
                  fontFamily: 'Space Grotesk, monospace',
                  fontSize: '14px',
                  letterSpacing: '0.05em',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
              <span style={{ display: 'block', fontSize: '0.72rem', color: '#64748b', marginTop: '0.3rem', fontFamily: 'Plus Jakarta Sans' }}>
                Invited by a friend? Enter their unique code to link rewards.
              </span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="app-btn app-btn-accent"
              style={{
                width: '100%',
                marginTop: '1.25rem',
                minHeight: '48px',
                borderRadius: '14px',
                fontSize: '0.95rem',
                fontWeight: 800,
              }}
            >
              {submitting ? 'Creating Account...' : 'Continue'}
              {!submitting && <ArrowRight size={18} />}
            </button>
          </form>
        </div>

        <div style={{ textAlign: 'center' }}>
          <p style={{ color: '#9AA2B3', fontSize: '0.85rem' }}>
            Already have an account?{' '}
            <Link to="/login" style={{ color: '#F5B942', fontWeight: 700, textDecoration: 'none' }}>
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </PageContainer>
  );
};

export default Signup;
