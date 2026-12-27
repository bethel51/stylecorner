import React, { useState, useEffect, useMemo } from 'react';
import { SEOHead } from '../components/common/SEOHead';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  ChevronRight,
  ArrowRight,
  Store,
  UtensilsCrossed,
  ShieldCheck,
  MapPin,
  Package,
} from 'lucide-react';
import { PageContainer } from '../components/common/PageContainer';
import { Avatar } from '../components/common/Avatar';
import { StyleCornerLoadingOverlay } from '../components/common/StyleCornerLoader';
import { preloadRoute } from '../App';
import { useTheme } from '../context/ThemeContext';
import { api } from '../services/api';

const SERVICES_LIST = [
  {
    id: 'lash_tech',
    categoryKey: 'lash_tech',
    categoryName: 'Lash Tech',
    title: 'Lash Tech',
    duration: '75 mins',
    desc: 'Classic, hybrid & volume silk lash extensions — tailored to your eye shape.',
    image: '/images/crafts/lash_tech.jpg',
    color: '#F5B942',
    bg: 'rgba(245,185,66,0.12)',
  },
  {
    id: 'nail_tech',
    categoryKey: 'nail_tech',
    categoryName: 'Nail Tech',
    title: 'Nail Tech',
    duration: '60 mins',
    desc: 'Gel extensions, nail architecture & 3D nail art — precision finish every time.',
    image: '/images/crafts/nail_tech.jpg',
    color: '#e879f9',
    bg: 'rgba(232,121,249,0.12)',
  },
  {
    id: 'hair_braider',
    categoryKey: 'hair_braider',
    categoryName: 'Hair Braider & Stylist',
    title: 'Hair Braider & Stylist',
    duration: '120 mins',
    desc: 'Knotless box braids, goddess braids, twists & protective styles done by skilled hands.',
    image: '/images/crafts/hair_braider.jpg',
    color: '#34d399',
    bg: 'rgba(52,211,153,0.12)',
  },
  {
    id: 'barber',
    categoryKey: 'barber',
    categoryName: 'Barber',
    title: 'Barber',
    duration: '45 mins',
    desc: 'Precision fades, sharp line-ups & beard sculpting — always clean, always fresh.',
    image: '/images/crafts/barber.jpg',
    color: '#60a5fa',
    bg: 'rgba(96,165,250,0.12)',
  },
  {
    id: 'makeup_artist',
    categoryKey: 'makeup_artist',
    categoryName: 'Makeup Artist',
    title: 'Makeup Artist',
    duration: '90 mins',
    desc: 'Bridal glam, soft natural beat, photoshoot makeup & sculpted brows by certified artists.',
    image: '/images/crafts/makeup_artist.jpg',
    color: '#f87171',
    bg: 'rgba(248,113,113,0.12)',
  },
  {
    id: 'wig_installer',
    categoryKey: 'wig_installer',
    categoryName: 'Wig Installer & Revamper',
    title: 'Wig Installer & Revamper',
    duration: '90 mins',
    desc: 'Lace melting, custom frontal install, deep washing & hot-comb wig revival services.',
    image: '/images/crafts/wig_installer.jpg',
    color: '#a78bfa',
    bg: 'rgba(167,139,250,0.12)',
  },
  {
    id: 'tailor',
    categoryKey: 'tailor',
    categoryName: 'Tailor',
    title: 'Tailor',
    duration: '120 mins',
    desc: 'Bespoke native & corporate outfits, precision measurements, alterations & custom fittings.',
    image: '/images/crafts/tailor.jpg',
    color: '#fb923c',
    bg: 'rgba(251,146,60,0.12)',
  },
];

export const Services = () => {
  const navigate = useNavigate();
  const { isDark } = useTheme();

  const [vendors, setVendors] = useState([]);
  const [loadingVendors, setLoadingVendors] = useState(true);
  const [vendorFilter, setVendorFilter] = useState('all'); // 'all' | 'food_vendor' | 'vendor'
  const [openingHungryHub, setOpeningHungryHub] = useState(false);

  useEffect(() => {
    setLoadingVendors(true);
    api.getVendors()
      .then((list) => setVendors(Array.isArray(list) ? list : []))
      .catch(() => setVendors([]))
      .finally(() => setLoadingVendors(false));
  }, []);

  const filteredVendors = useMemo(() => {
    if (vendorFilter === 'all') return vendors;
    return vendors.filter((v) => v.role === vendorFilter);
  }, [vendors, vendorFilter]);

  const handleSelectService = (categoryKey) => {
    navigate(`/experts?category=${encodeURIComponent(categoryKey)}`);
  };

  const handleBrowseHungryVendors = async () => {
    if (openingHungryHub) return;
    setOpeningHungryHub(true);
    preloadRoute('/vendors');
    await new Promise((r) => setTimeout(r, 1500));
    setOpeningHungryHub(false);
    navigate('/vendors');
  };

  const cardBg = isDark ? '#151822' : '#ffffff';
  const cardBorder = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
  const textPrimary = isDark ? '#ffffff' : '#0F172A';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';

  return (
    <PageContainer showBack={true} onOpenAiMatcher={() => navigate('/ai-matcher')}>
      <SEOHead
        title="Salon, Grooming Services & Verified Vendor Space"
        description="Explore professional salon and grooming services, verified StyleCorner vendors, and food kitchens to satisfy your cravings."
        canonicalPath="/services"
        keywords="salon services, haircut, wig installation, knotless braids, luxury nail art, lash extensions, barbering, food vendors, vendor space"
      />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', paddingBottom: '2.5rem' }}>

        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <h1 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.65rem', fontWeight: 800, color: 'var(--color-text-primary, #ffffff)', margin: '0 0 0.25rem' }}>
              Atelier Services
            </h1>
            <p style={{ color: textSecondary, fontSize: '0.84rem', margin: 0 }}>
              Tap any service to view registered & verified specialists near you.
            </p>
          </div>
          <button
            onClick={() => navigate('/ai-matcher')}
            onMouseEnter={() => preloadRoute('/ai-matcher')}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.4rem',
              background: 'linear-gradient(135deg, rgba(245,185,66,0.18), rgba(245,185,66,0.06))',
              border: '1.5px solid rgba(245,185,66,0.45)', borderRadius: '50px',
              padding: '0.5rem 0.95rem', color: isDark ? '#f5b942' : '#b45309', fontFamily: 'Plus Jakarta Sans',
              fontSize: '0.78rem', fontWeight: 800, cursor: 'pointer', minHeight: '44px', touchAction: 'manipulation',
            }}
          >
            <Sparkles size={15} /><span>AI Matcher</span>
          </button>
        </div>

        {/* AI Matcher Hero Banner */}
        <div
          onClick={() => navigate('/ai-matcher')}
          onMouseEnter={() => preloadRoute('/ai-matcher')}
          style={{
            background: isDark
              ? 'linear-gradient(135deg, rgba(245,185,66,0.12), rgba(20,24,34,0.95))'
              : 'linear-gradient(135deg, rgba(245,185,66,0.14), #ffffff)',
            border: '1px solid rgba(245,185,66,0.35)', borderRadius: '18px',
            padding: '1.1rem 1.25rem', display: 'flex', alignItems: 'center',
            justifyContent: 'space-between', gap: '1rem', cursor: 'pointer', touchAction: 'manipulation',
            boxShadow: isDark ? '0 8px 24px rgba(0,0,0,0.25)' : '0 6px 20px rgba(0,0,0,0.06)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: 'rgba(245,185,66,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#f5b942', flexShrink: 0 }}>
              <Sparkles size={22} />
            </div>
            <div>
              <h4 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.94rem', fontWeight: 800, color: textPrimary, margin: '0 0 0.2rem' }}>
                Need Personalized Recommendations?
              </h4>
              <p style={{ color: textSecondary, fontSize: '0.76rem', margin: 0 }}>
                Let our AI Matcher pair your exact look, vibe &amp; location with top verified artists.
              </p>
            </div>
          </div>
          <span style={{ color: isDark ? '#f5b942' : '#b47806', fontSize: '0.82rem', fontWeight: 800, fontFamily: 'Plus Jakarta Sans', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '0.3rem', flexShrink: 0 }}>
            Match Now <ArrowRight size={14} />
          </span>
        </div>

        {/* Section Label */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '0.72rem', fontFamily: 'Plus Jakarta Sans', fontWeight: 800, color: isDark ? '#F5B942' : '#b45309', textTransform: 'uppercase', letterSpacing: '0.12em' }}>
            Select Service Category
          </span>
          <span style={{ fontSize: '0.72rem', color: textSecondary, fontFamily: 'Plus Jakarta Sans' }}>
            7 Specialized Fields
          </span>
        </div>

        {/* Services Grid */}
        <div className="services-grid" style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '1rem' }}>
          {SERVICES_LIST.map((service) => (
            <div
              key={service.id}
              onClick={() => handleSelectService(service.categoryKey)}
              onMouseEnter={() => preloadRoute('/experts')}
              style={{
                background: 'var(--color-surface, #151822)',
                borderRadius: '20px',
                padding: '1.25rem',
                border: '1px solid var(--color-border, rgba(255,255,255,0.08))',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                touchAction: 'manipulation',
                position: 'relative',
                overflow: 'hidden',
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.transform = 'translateY(-3px)';
                e.currentTarget.style.borderColor = service.color + '66';
                e.currentTarget.style.boxShadow = `0 10px 28px ${service.color}1a`;
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.borderColor = 'var(--color-border, rgba(255,255,255,0.08))';
                e.currentTarget.style.boxShadow = 'none';
              }}
            >
              <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: `linear-gradient(90deg, transparent, ${service.color}, transparent)` }} />

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                <div
                  style={{
                    width: '60px',
                    height: '60px',
                    borderRadius: '14px',
                    overflow: 'hidden',
                    background: '#FAF6EF',
                    border: `1.5px solid ${service.color}45`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.14)',
                  }}
                >
                  <img
                    src={service.image}
                    alt={service.title}
                    decoding="async"
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      display: 'block',
                    }}
                  />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1rem', fontWeight: 800, color: 'var(--color-text-primary, #ffffff)', margin: '0 0 0.2rem' }}>
                    {service.title}
                  </h3>
                  <p style={{ fontSize: '0.76rem', color: service.color, fontWeight: 700, fontFamily: 'Plus Jakarta Sans', margin: 0 }}>
                    Pricing set by each specialist
                  </p>
                </div>
              </div>

              <p style={{ fontSize: '0.76rem', color: textSecondary, margin: 0, lineHeight: 1.45 }}>
                {service.desc}
              </p>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 'auto', paddingTop: '0.5rem', borderTop: isDark ? '1px solid rgba(255,255,255,0.05)' : '1px solid rgba(0,0,0,0.06)' }}>
                <span style={{ fontSize: '0.7rem', color: textSecondary, fontFamily: 'Plus Jakarta Sans', background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)', padding: '0.2rem 0.55rem', borderRadius: '6px' }}>
                  ⏱ {service.duration}
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: service.color, fontSize: '0.76rem', fontWeight: 800, fontFamily: 'Plus Jakarta Sans' }}>
                  <span>Find Specialists</span>
                  <div style={{ width: '24px', height: '24px', borderRadius: '8px', background: service.bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <ChevronRight size={14} color={service.color} />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* ══════════════════════════════════════════════
            ARE YOU HUNGRY? PLAYFUL CRAVING BANNER
        ══════════════════════════════════════════════ */}
        <div
          style={{
            marginTop: '0.5rem',
            position: 'relative',
            overflow: 'hidden',
            borderRadius: '24px',
            padding: '1.35rem 1.25rem',
            background: isDark
              ? 'radial-gradient(circle at 90% 15%, rgba(251, 146, 60, 0.25) 0%, rgba(245, 185, 66, 0.1) 45%, #151822 100%)'
              : 'linear-gradient(135deg, #FFF5EB 0%, #FFE8D1 55%, #FFFDF5 100%)',
            border: isDark ? '1.5px solid rgba(251, 146, 60, 0.45)' : '1.5px solid rgba(234, 88, 12, 0.3)',
            boxShadow: isDark
              ? '0 16px 36px -14px rgba(0, 0, 0, 0.65)'
              : '0 14px 32px -12px rgba(234, 88, 12, 0.18)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.9rem', flex: '1 1 260px', minWidth: 0 }}>
              <div
                aria-hidden="true"
                style={{
                  width: '58px',
                  height: '58px',
                  borderRadius: '18px',
                  background: 'linear-gradient(135deg, #fb923c 0%, #ea580c 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.85rem',
                  flexShrink: 0,
                  boxShadow: '0 10px 24px rgba(234, 88, 12, 0.34)',
                  transform: 'rotate(-4deg)',
                }}
              >
                🤤
              </div>

              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    padding: '0.2rem 0.62rem',
                    borderRadius: '999px',
                    background: isDark ? 'rgba(251, 146, 60, 0.18)' : 'rgba(234, 88, 12, 0.12)',
                    border: '1px solid rgba(251, 146, 60, 0.38)',
                    color: isDark ? '#fdba74' : '#c2410c',
                    fontSize: '0.67rem',
                    fontWeight: 800,
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    marginBottom: '0.35rem',
                  }}
                >
                  <span>🍔 Craving Alert · Escrow Safe</span>
                </div>

                <h2
                  style={{
                    fontFamily: 'Plus Jakarta Sans',
                    fontSize: '1.28rem',
                    fontWeight: 900,
                    color: textPrimary,
                    margin: '0 0 0.3rem',
                    letterSpacing: '-0.02em',
                  }}
                >
                  Are You Hungry? 😋🍗🔥
                </h2>

                <p
                  style={{
                    fontSize: '0.82rem',
                    color: isDark ? '#cbd5e1' : '#475569',
                    margin: 0,
                    lineHeight: 1.5,
                  }}
                >
                  Your belly just whispered our name! 😄 Check or browse verified StyleCorner food vendors, hot kitchens &amp; snack plugs to ease your satisfaction right now.
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                type="button"
                onClick={handleBrowseHungryVendors}
                style={{
                  background: 'linear-gradient(135deg, #fb923c 0%, #ea580c 100%)',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '13px',
                  padding: '0.72rem 1.05rem',
                  fontFamily: 'Plus Jakarta Sans',
                  fontSize: '0.82rem',
                  fontWeight: 900,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.38rem',
                  boxShadow: '0 8px 20px rgba(234, 88, 12, 0.32)',
                  touchAction: 'manipulation',
                }}
              >
                <span>Browse Vendors &amp; Food</span>
                <ArrowRight size={14} />
              </button>

              <button
                type="button"
                onClick={() => navigate('/food-menu')}
                onMouseEnter={() => preloadRoute('/food-menu')}
                style={{
                  background: isDark ? 'rgba(255,255,255,0.06)' : '#ffffff',
                  color: isDark ? '#fdba74' : '#c2410c',
                  border: `1px solid ${isDark ? 'rgba(251,146,60,0.4)' : 'rgba(234,88,12,0.32)'}`,
                  borderRadius: '13px',
                  padding: '0.7rem 0.95rem',
                  fontFamily: 'Plus Jakarta Sans',
                  fontSize: '0.8rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  touchAction: 'manipulation',
                }}
              >
                <UtensilsCrossed size={14} />
                <span>Food Menu 🍽️</span>
              </button>
            </div>
          </div>
        </div>

        {/* ══════════════════════════════════════════════
            VERIFIED VENDOR SPACE (ONLY VERIFIED, PAID & ACTIVATED VENDORS)
        ══════════════════════════════════════════════ */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', marginTop: '0.35rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '0.6rem' }}>
            <div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.7rem', fontWeight: 800, color: '#10b981', textTransform: 'uppercase', letterSpacing: '0.09em', marginBottom: '0.2rem' }}>
                <ShieldCheck size={13} />
                <span>Verified &amp; Activated Vendor Space</span>
              </div>
              <h2 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.22rem', fontWeight: 900, color: textPrimary, margin: 0 }}>
                Verified Store &amp; Food Vendors
              </h2>
            </div>

            <button
              type="button"
              onClick={handleBrowseHungryVendors}
              style={{
                background: 'none',
                border: 'none',
                color: isDark ? '#f5b942' : '#b45309',
                fontFamily: 'Plus Jakarta Sans',
                fontSize: '0.8rem',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
                padding: 0,
              }}
            >
              <span>View All ({vendors.length})</span>
              <ArrowRight size={14} />
            </button>
          </div>

          {/* Filter Pills */}
          <div style={{ display: 'flex', gap: '0.45rem', overflowX: 'auto', paddingBottom: '0.15rem', scrollbarWidth: 'none' }}>
            {[
              { id: 'all', label: `All Verified (${vendors.length})` },
              { id: 'food_vendor', label: `Food Vendors 😋 (${vendors.filter((v) => v.role === 'food_vendor').length})` },
              { id: 'vendor', label: `Store Vendors (${vendors.filter((v) => v.role === 'vendor').length})` },
            ].map((chip) => {
              const active = vendorFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setVendorFilter(chip.id)}
                  className={`category-chip ${active ? 'active' : ''}`}
                  style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          {loadingVendors ? (
            <div style={{ padding: '1.25rem', borderRadius: '18px', background: cardBg, border: `1px solid ${cardBorder}`, textAlign: 'center', color: textSecondary, fontSize: '0.82rem' }}>
              Loading verified &amp; activated vendors...
            </div>
          ) : filteredVendors.length === 0 ? (
            <div style={{ padding: '1.5rem 1.25rem', borderRadius: '18px', background: cardBg, border: `1px solid ${cardBorder}`, textAlign: 'center' }}>
              <Store size={30} color="#f5b942" style={{ opacity: 0.75, marginBottom: '0.45rem' }} />
              <h4 style={{ fontFamily: 'Plus Jakarta Sans', color: textPrimary, margin: '0 0 0.25rem', fontSize: '0.96rem', fontWeight: 800 }}>
                No Activated Vendors in This Category Yet
              </h4>
              <p style={{ color: textSecondary, fontSize: '0.78rem', margin: 0 }}>
                Only verified vendors who have completed activation appear here for your safety.
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '0.9rem' }}>
              {filteredVendors.map((v) => {
                const isFood = v.role === 'food_vendor';
                const accent = isFood ? '#fb923c' : '#f5b942';
                const accentText = isFood ? (isDark ? '#fb923c' : '#c2410c') : (isDark ? '#f5b942' : '#b45309');
                return (
                  <div
                    key={v.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => navigate(`/vendor/${v.id}`)}
                    onKeyDown={(e) => e.key === 'Enter' && navigate(`/vendor/${v.id}`)}
                    style={{
                      background: cardBg,
                      border: `1px solid ${cardBorder}`,
                      borderRadius: '20px',
                      padding: '1rem',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.65rem',
                      transition: 'transform 0.16s ease, border-color 0.16s ease',
                      boxShadow: isDark ? '0 8px 22px rgba(0,0,0,0.28)' : '0 4px 14px rgba(15,23,42,0.05)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <Avatar src={v.avatarUrl || v.previewImage} name={v.businessName} size={50} borderRadius="14px" />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap', marginBottom: '0.18rem' }}>
                          <span
                            style={{
                              fontSize: '0.64rem',
                              fontWeight: 800,
                              padding: '0.13rem 0.5rem',
                              borderRadius: '999px',
                              background: isFood ? 'rgba(251,146,60,0.14)' : 'rgba(245,185,66,0.14)',
                              color: accentText,
                              border: `1px solid ${isFood ? 'rgba(251,146,60,0.32)' : 'rgba(245,185,66,0.35)'}`,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.22rem',
                            }}
                          >
                            {isFood ? <UtensilsCrossed size={10} /> : <Store size={10} />}
                            {isFood ? 'Food Vendor' : 'Store Vendor'}
                          </span>
                          <ShieldCheck size={13} color="#10b981" />
                        </div>
                        <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.96rem', fontWeight: 900, color: textPrimary, margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {v.businessName}
                        </h3>
                      </div>
                    </div>

                    <p style={{ fontSize: '0.74rem', color: textSecondary, margin: 0, lineHeight: 1.4 }}>
                      {v.vendorCategory}
                    </p>

                    {v.businessAddress && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.28rem', fontSize: '0.71rem', color: textSecondary }}>
                        <MapPin size={12} color={accent} style={{ flexShrink: 0 }} />
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {[v.businessAddress, v.state].filter(Boolean).join(', ')}
                        </span>
                      </div>
                    )}

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 'auto', paddingTop: '0.5rem', borderTop: `1px solid ${cardBorder}` }}>
                      <span style={{ fontSize: '0.71rem', fontWeight: 700, color: textSecondary, display: 'inline-flex', alignItems: 'center', gap: '0.24rem' }}>
                        <Package size={12} color={accent} /> {v.itemCount} {v.itemCount === 1 ? 'item' : 'items'}
                      </span>
                      <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.76rem', fontWeight: 900, color: accentText, display: 'inline-flex', alignItems: 'center', gap: '0.24rem' }}>
                        {isFood ? 'Open Menu' : 'Visit Store'} <ArrowRight size={13} />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

      </div>

      <StyleCornerLoadingOverlay
        visible={openingHungryHub}
        label="StyleCorner"
        sublabel="Loading Verified Food & Vendors..."
        durationMs={1500}
      />
    </PageContainer>
  );
};

export default Services;
