import React, { useState, useEffect } from 'react';
import { SEOHead } from '../components/common/SEOHead';
import { useNavigate } from 'react-router-dom';
import { Sparkles, ChevronRight, ArrowRight } from 'lucide-react';
import { PageContainer } from '../components/common/PageContainer';
import { preloadRoute } from '../App';
import { useTheme } from '../context/ThemeContext';
import { api } from '../services/api';
import { detectSpecialistCategories, getSpecialistRate } from '../utils/serviceCategories';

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
];

export const Services = () => {
  const navigate = useNavigate();
  const { isDark } = useTheme();
  const [categoryMinRates, setCategoryMinRates] = useState({});

  useEffect(() => {
    api.getSpecialists()
      .then((data) => {
        if (!Array.isArray(data)) return;
        const verified = data.filter(
          (s) =>
            (s.role === 'staff' || s.role === 'expert') &&
            s.role !== 'customer' &&
            s.isActivated === true &&
            s.isVerified === true
        );
        const minMap = {};
        SERVICES_LIST.forEach((svc) => {
          const rates = verified
            .filter((sp) => detectSpecialistCategories(sp).includes(svc.categoryName))
            .map((sp) => getSpecialistRate(sp, svc.categoryName))
            .filter((r) => r > 0);
          if (rates.length > 0) {
            minMap[svc.id] = Math.min(...rates);
          }
        });
        setCategoryMinRates(minMap);
      })
      .catch(() => {});
  }, []);

  const handleSelectService = (categoryKey) => {
    // Direct navigation to registered specialists matching this category (no modal popup)
    navigate(`/experts?category=${encodeURIComponent(categoryKey)}`);
  };

  return (
    <PageContainer showBack={true} onOpenAiMatcher={() => navigate('/ai-matcher')}>
      <SEOHead
        title="Salon & Grooming Services"
        description="Explore professional salon and grooming services at Style Corner. Choose from precision barbering, wig installation, knotless braids, luxury nail art, lash extensions, and makeup."
        canonicalPath="/services"
        keywords="salon services, haircut, wig installation, knotless braids, luxury nail art, lash extensions, barbering"
      />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <h1 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.65rem', fontWeight: 800, color: 'var(--color-text-primary, #ffffff)', margin: '0 0 0.25rem' }}>
              Atelier Services
            </h1>
            <p style={{ color: '#94a3b8', fontSize: '0.84rem', margin: 0 }}>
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
              padding: '0.5rem 0.95rem', color: '#f5b942', fontFamily: 'Plus Jakarta Sans',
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
              <h4 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.94rem', fontWeight: 800, color: isDark ? '#ffffff' : '#0F172A', margin: '0 0 0.2rem' }}>
                Need Personalized Recommendations?
              </h4>
              <p style={{ color: isDark ? '#94a3b8' : '#64748b', fontSize: '0.76rem', margin: 0 }}>
                Let our AI Matcher pair your exact look, vibe & location with top verified artists.
              </p>
            </div>
          </div>
          <span style={{ color: isDark ? '#f5b942' : '#b47806', fontSize: '0.82rem', fontWeight: 800, fontFamily: 'Plus Jakarta Sans', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '0.3rem', flexShrink: 0 }}>
            Match Now <ArrowRight size={14} />
          </span>
        </div>

        {/* Section Label */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '0.72rem', fontFamily: 'Plus Jakarta Sans', fontWeight: 800, color: '#F5B942', textTransform: 'uppercase', letterSpacing: '0.12em' }}>
            Select Service Category
          </span>
          <span style={{ fontSize: '0.72rem', color: '#64748b', fontFamily: 'Plus Jakarta Sans' }}>
            6 Specialized Fields
          </span>
        </div>

        {/* Services Grid — single column on mobile, 3 columns on desktop */}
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
              {/* Accent top border highlight */}
              <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: `linear-gradient(90deg, transparent, ${service.color}, transparent)` }} />

              {/* Service Photo & Title Row */}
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
                  <p style={{ fontSize: '0.78rem', color: service.color, fontWeight: 800, fontFamily: 'Plus Jakarta Sans', margin: 0 }}>
                    {categoryMinRates[service.id]
                      ? `From ₦${categoryMinRates[service.id].toLocaleString()}`
                      : 'Rates set by specialist'}
                  </p>
                </div>
              </div>

              {/* Description */}
              <p style={{ fontSize: '0.76rem', color: isDark ? '#94a3b8' : '#64748b', margin: 0, lineHeight: 1.45 }}>
                {service.desc}
              </p>

              {/* Action Footer */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 'auto', paddingTop: '0.5rem', borderTop: isDark ? '1px solid rgba(255,255,255,0.05)' : '1px solid rgba(0,0,0,0.06)' }}>
                <span style={{ fontSize: '0.7rem', color: '#64748b', fontFamily: 'Plus Jakarta Sans', background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)', padding: '0.2rem 0.55rem', borderRadius: '6px' }}>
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

      </div>
    </PageContainer>
  );
};

export default Services;
