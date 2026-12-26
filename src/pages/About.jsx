import React from 'react';
import { SEOHead } from '../components/common/SEOHead';
import { useNavigate } from 'react-router-dom';
import { Sparkles, MapPin, Clock, Award, ShieldCheck, ArrowRight } from 'lucide-react';
import { PageContainer } from '../components/common/PageContainer';
import { useTheme } from '../context/ThemeContext';
import { preloadRoute } from '../App';

export const About = () => {
  const navigate = useNavigate();
  const { isDark } = useTheme();

  return (
    <PageContainer title="About Style Corner" showBack={true}>
      <SEOHead
        title="About Style Corner | Modern Grooming & Atelier Experience"
        description="Learn about Style Corner's mission to redefine salon appointments and groomer access with a curated collective of elite beauty artisans, secure digital payments, and luxury care."
        canonicalPath="/about"
        keywords="about style corner, modern grooming platform, beauty artisans, salon mission"
      />
      <div style={{ maxWidth: '1080px', margin: '0 auto', width: '100%' }}>
        {/* Atelier Hero Banner */}
        <div
          className="app-card"
          style={{
            background: isDark
              ? 'linear-gradient(135deg, #171717 0%, #0d0e14 100%)'
              : '#ffffff',
            color: isDark ? '#ffffff' : '#0f172a',
            borderRadius: '24px',
            padding: 'clamp(2rem, 5vw, 3rem) clamp(1.5rem, 4vw, 2.5rem)',
            textAlign: 'center',
            border: isDark
              ? '1.5px solid rgba(245, 185, 66, 0.35)'
              : '1.5px solid rgba(217, 154, 30, 0.25)',
            marginBottom: '2rem',
            boxShadow: isDark
              ? '0 20px 45px rgba(0,0,0,0.6)'
              : '0 10px 30px rgba(15, 23, 42, 0.06)',
          }}
        >
          {/* Official StyleCorner Square Logo */}
          <div
            style={{
              width: '72px',
              height: '72px',
              borderRadius: '20px',
              background: '#07080b',
              border: '2px solid rgba(245, 185, 66, 0.55)',
              overflow: 'hidden',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 1.25rem',
              boxShadow: isDark
                ? '0 10px 26px rgba(245, 185, 66, 0.24)'
                : '0 10px 26px rgba(15, 23, 42, 0.14)',
            }}
          >
            <img
              src="/pwa-icon-192.png"
              alt="StyleCorner Official Logo"
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                display: 'block',
              }}
            />
          </div>

          <h2
            style={{
              fontFamily: 'Plus Jakarta Sans',
              fontSize: 'clamp(1.8rem, 4vw, 2.5rem)',
              fontWeight: 900,
              marginBottom: '0.65rem',
              color: isDark ? '#ffffff' : '#0f172a',
            }}
          >
            STYLE<span style={{ color: isDark ? 'var(--color-accent)' : '#b47806' }}>CORNER</span> ATELIER
          </h2>

          <p
            style={{
              color: isDark ? '#a1a1aa' : '#475569',
              fontSize: 'clamp(0.95rem, 2vw, 1.1rem)',
              lineHeight: 1.65,
              maxWidth: '680px',
              margin: '0 auto 1.5rem',
            }}
          >
            Nigeria’s premier technology-driven sanctuary for modern haircut craftsmanship, braiding artistry, 
            lash extensions, nail architecture, and luxury beauty styling.
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0.75rem' }}>
            <button
              onClick={() => {
                preloadRoute('/services');
                navigate('/services');
              }}
              className="btn-cta-gold"
              style={{
                background: 'linear-gradient(135deg, #F5B942 0%, #e8912d 100%)',
                color: '#08090C',
                border: 'none',
                borderRadius: '50px',
                padding: '0.65rem 1.45rem',
                fontFamily: 'Plus Jakarta Sans',
                fontWeight: 900,
                fontSize: '0.88rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
              }}
            >
              <span>Explore Services</span>
              <ArrowRight size={16} />
            </button>
            <button
              onClick={() => {
                preloadRoute('/experts');
                navigate('/experts');
              }}
              style={{
                background: isDark ? 'rgba(255,255,255,0.06)' : '#f8fafc',
                border: isDark ? '1px solid rgba(255,255,255,0.12)' : '1px solid rgba(15, 23, 42, 0.14)',
                color: isDark ? '#ffffff' : '#0f172a',
                borderRadius: '50px',
                padding: '0.65rem 1.45rem',
                fontFamily: 'Plus Jakarta Sans',
                fontWeight: 700,
                fontSize: '0.88rem',
                cursor: 'pointer',
              }}
            >
              Meet Verified Artists
            </button>
          </div>
        </div>

        {/* 2-Column Desktop Grid for Promise & Locations */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
          <div className="app-card" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-text-primary)', marginBottom: '0.75rem' }}>
                Our Atelier Promise
              </h3>
              <p style={{ color: 'var(--color-text-muted)', fontSize: '0.88rem', lineHeight: 1.6, marginBottom: '1.5rem' }}>
                Founded in 2024, Style Corner pairs elite verified beauty specialists with seamless online appointment technology. 
                Whether booking an in-salon experience or a private VIP home visit, every session is backed by escrow protection.
              </p>
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.88rem', color: 'var(--color-text-primary)' }}>
                <Award size={19} color="var(--color-accent)" />
                <span style={{ fontWeight: 600 }}>100% Identity & Artistry Verified Specialists</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.88rem', color: 'var(--color-text-primary)' }}>
                <Sparkles size={19} color="var(--color-accent)" />
                <span style={{ fontWeight: 600 }}>Smart AI Stylist & Aesthetic Matcher</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.88rem', color: 'var(--color-text-primary)' }}>
                <ShieldCheck size={19} color="#10b981" />
                <span style={{ fontWeight: 600 }}>Digital Escrow Safe Checkout & Full Transparency</span>
              </div>
            </div>
          </div>

          <div className="app-card" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-text-primary)', marginBottom: '0.75rem' }}>
                Atelier Service Coverage
              </h3>
              <p style={{ color: 'var(--color-text-muted)', fontSize: '0.88rem', lineHeight: 1.6, marginBottom: '1.5rem' }}>
                We connect clients with verified specialists across Nigeria — book at an artist's studio or request mobile home visits right at your address.
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem', fontSize: '0.88rem', color: 'var(--color-text-muted)' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem' }}>
                <MapPin size={19} color="var(--color-accent)" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <strong style={{ color: 'var(--color-text-primary)', display: 'block' }}>Studio &amp; Home Service</strong>
                  <span>Enter your exact street address during booking to find nearby verified studios or request a VIP home session</span>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <Clock size={19} color="var(--color-accent)" style={{ flexShrink: 0 }} />
                <span>Operating Monday – Sunday: 8:00 AM – 9:00 PM</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </PageContainer>
  );
};
