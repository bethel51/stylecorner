import React, { useEffect } from 'react';
import { SEOHead } from '../components/common/SEOHead';
import { ShieldCheck, FileText, Lock, RefreshCw, Sparkles } from 'lucide-react';
import { PageContainer } from '../components/common/PageContainer';

const POLICY_SECTIONS = [
  {
    icon: ShieldCheck,
    iconBg: 'rgba(16, 185, 129, 0.1)',
    iconColor: '#047857',
    badge: 'Escrow Vault',
    title: 'Escrow Protection & Digital Check-In',
    body: 'All service bookings and deposits are held safely in the Style Corner Escrow Vault. Funds are only released to your specialist after you arrive and verify your digital appointment pass.',
  },
  {
    icon: RefreshCw,
    iconBg: 'rgba(245, 185, 66, 0.16)',
    iconColor: '#9a6b06',
    badge: 'Booking Rules',
    title: 'Cancellation & Rescheduling Policy',
    body: 'Clients may cancel or reschedule appointments with at least 2 hours advance notice at zero charge. Late cancellations under 2 hours or unexcused no-shows may incur a 20% slot reservation fee.',
  },
  {
    icon: Lock,
    iconBg: 'rgba(59, 130, 246, 0.1)',
    iconColor: '#1d4ed8',
    badge: 'Data Protection',
    title: 'Privacy & Account Security',
    body: 'Your account credentials, contact information, delivery addresses, and booking histories are encrypted and protected. Style Corner never sells or exposes your personal details to third parties.',
  },
  {
    icon: FileText,
    iconBg: 'rgba(168, 85, 247, 0.1)',
    iconColor: '#7e22ce',
    badge: 'Platform Integrity',
    title: 'Terms of Service & Store Orders',
    body: 'All grooming store orders and salon appointments must be completed through Style Corner checkout to retain payment verification, dispute resolution, and delivery tracking protections.',
  },
];

export const Policies = () => {
  // Enforce Light Mode Only while the Terms & Policies page is active
  useEffect(() => {
    const html = document.documentElement;
    const prevTheme = html.getAttribute('data-theme');
    html.setAttribute('data-theme', 'light');
    html.style.backgroundColor = '#f4f6fb';
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', '#f4f6fb');

    return () => {
      const savedTheme = localStorage.getItem('style_corner_theme') || prevTheme || 'light';
      html.setAttribute('data-theme', savedTheme);
      html.style.backgroundColor = savedTheme === 'light' ? '#f8f9fc' : '#0c0e14';
      if (metaTheme) metaTheme.setAttribute('content', savedTheme === 'light' ? '#f8f9fc' : '#0c0e14');
    };
  }, []);

  return (
    <PageContainer title="Terms & Policies" showBack={true}>
      <SEOHead
        title="Terms of Service & Privacy Policy | Style Corner"
        description="Review Style Corner terms of service, customer booking policies, cancellation guidelines, and privacy protections."
        canonicalPath="/policies"
        keywords="style corner terms, cancellation policy, privacy policy, salon booking rules"
      />
      <div style={{ maxWidth: '580px', margin: '0 auto', paddingBottom: '3rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {/* Clean Light Header Banner */}
        <div
          style={{
            background: '#ffffff',
            border: '1px solid rgba(15, 23, 42, 0.08)',
            borderRadius: '22px',
            padding: '1.4rem 1.35rem',
            boxShadow: '0 8px 24px rgba(15, 23, 42, 0.05)',
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.25rem 0.7rem',
              borderRadius: '999px',
              background: 'rgba(245, 185, 66, 0.16)',
              border: '1px solid rgba(217, 154, 30, 0.35)',
              color: '#9a6b06',
              fontFamily: 'Plus Jakarta Sans, sans-serif',
              fontSize: '0.7rem',
              fontWeight: 800,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              marginBottom: '0.6rem',
            }}
          >
            <Sparkles size={12} />
            <span>Atelier Legal &amp; Trust</span>
          </div>
          <h1
            style={{
              fontFamily: 'Plus Jakarta Sans, sans-serif',
              fontSize: '1.45rem',
              fontWeight: 900,
              color: '#0f172a',
              margin: '0 0 0.35rem',
              letterSpacing: '-0.02em',
            }}
          >
            Terms of Service &amp; Agreement Policies
          </h1>
          <p
            style={{
              fontFamily: 'Plus Jakarta Sans, sans-serif',
              fontSize: '0.84rem',
              color: '#475569',
              margin: 0,
              lineHeight: 1.55,
            }}
          >
            Clear, transparent protections governing bookings, store orders, escrow payouts, and account privacy across Style Corner.
          </p>
        </div>

        {/* Policy Sections */}
        {POLICY_SECTIONS.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              style={{
                background: '#ffffff',
                border: '1px solid rgba(15, 23, 42, 0.08)',
                borderRadius: '20px',
                padding: '1.2rem 1.25rem',
                boxShadow: '0 6px 20px rgba(15, 23, 42, 0.04)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '0.6rem', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  <div
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '10px',
                      background: item.iconBg,
                      color: item.iconColor,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Icon size={18} />
                  </div>
                  <h3
                    style={{
                      fontFamily: 'Plus Jakarta Sans, sans-serif',
                      fontSize: '1.02rem',
                      fontWeight: 800,
                      color: '#0f172a',
                      margin: 0,
                    }}
                  >
                    {item.title}
                  </h3>
                </div>
                <span
                  style={{
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    color: item.iconColor,
                    background: item.iconBg,
                    padding: '0.2rem 0.6rem',
                    borderRadius: '999px',
                    fontFamily: 'Plus Jakarta Sans, sans-serif',
                  }}
                >
                  {item.badge}
                </span>
              </div>
              <p
                style={{
                  color: '#334155',
                  fontSize: '0.85rem',
                  lineHeight: 1.6,
                  margin: 0,
                  fontFamily: 'Plus Jakarta Sans, sans-serif',
                }}
              >
                {item.body}
              </p>
            </div>
          );
        })}
      </div>
    </PageContainer>
  );
};
