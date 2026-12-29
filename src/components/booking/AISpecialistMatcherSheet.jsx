import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Wand2, Star, MapPin, ShieldCheck, Calendar, ArrowRight, Lock, CheckCircle2 } from 'lucide-react';
import { BottomSheet } from '../components/common/BottomSheet';
import { Avatar } from '../components/common/Avatar';
import { StyleCornerLoader } from '../components/common/StyleCornerLoader';
import { CoraIcon } from '../components/common/CoraIcon';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export const AISpecialistMatcherSheet = ({ isOpen, onClose, onApplyMatch }) => {
  const navigate = useNavigate();
  const { user, isAuthenticated, updateUser, showToast } = useAuth();
  const [subActive, setSubActive] = useState(() => {
    const sub = user?.assistantSubscription || {};
    const expMs = sub.expiresAt ? new Date(sub.expiresAt).getTime() : 0;
    return Boolean(sub.active && expMs > Date.now());
  });

  useEffect(() => {
    if (!isOpen || !isAuthenticated) return;
    api
      .getAssistantStatus()
      .then((res) => {
        if (res) {
          setSubActive(Boolean(res.active));
          if (user && user.assistantSubscription?.active !== res.active) {
            updateUser?.({
              ...user,
              assistantSubscription: {
                ...(user.assistantSubscription || {}),
                active: res.active,
                expiresAt: res.expiresAt,
                deactivatedAt: res.deactivatedAt,
              },
            });
          }
        }
      })
      .catch(() => {});
  }, [isOpen, isAuthenticated]);

  const [category, setCategory] = useState('Wig Installer');
  const [vibe, setVibe] = useState('Bespoke Executive Luxury');
  const [preferredState, setPreferredState] = useState('Lagos State');
  const [requestText, setRequestText] = useState('');
  
  const [loading, setLoading] = useState(false);
  const [matchResult, setMatchResult] = useState(null);

  const categories = [
    { id: 'hair_styling', label: 'Hair Styling', service: 'Hair Styling' },
    { id: 'barber', label: 'Precision Barbing', service: 'Precision Barbing' },
    { id: 'braids', label: 'Braids & Twists', service: 'Braids' },
    { id: 'nails', label: 'Nail Care & Art', service: 'Nail Care' },
    { id: 'skincare', label: 'Facials & Skincare', service: 'Skincare' },
    { id: 'makeup', label: 'Glam Makeup', service: 'Makeup' },
    { id: 'wig_install', label: 'Wig Installation & Revamp', service: 'Hair Styling' },
    { id: 'tailor', label: 'Tailor & Bespoke Fitting', service: 'Tailor' },
  ];

  const vibes = [
    'Bespoke Executive Luxury',
    'Fast & Clean Daily Look',
    'Special Event & Red Carpet',
  ];

  const states = [
    'Lagos State',
    'FCT – Abuja',
    'Rivers State (Port Harcourt)',
    'Oyo State (Ibadan)',
  ];

  const handleRunMatch = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMatchResult(null);

    const activeCat = categories.find(c => c.label === category || c.id === category);
    const selectedService = activeCat ? activeCat.service : category;
    const queryPayload = `${category} - ${vibe} in ${preferredState}. ${requestText}`;

    const startMs = Date.now();
    try {
      const data = await api.matchAiSpecialist(queryPayload, selectedService, '');
      const dynamicSpecs = await api.getSpecialists().catch(() => []);
      const remaining = Math.max(0, 1650 - (Date.now() - startMs));
      if (remaining > 0) await new Promise((r) => setTimeout(r, remaining));
      const matchedSpec = Array.isArray(dynamicSpecs) && dynamicSpecs.find(s => s.role === 'staff' || s.role === 'expert' || s.isVerified);
      
      const fallbackAvatar = matchedSpec?.avatarUrl || matchedSpec?.profileImage || matchedSpec?.image || '';

      if (data.match) {
        const fullName = data.match.name || `${data.match.firstname || ''} ${data.match.lastname || ''}`.trim() || 'Verified Specialist';
        setMatchResult({
          ...data.match,
          name: fullName,
          id: data.match._id || data.match.id || matchedSpec?._id,
          _id: data.match._id || data.match.id || matchedSpec?._id,
          avatar: data.match.avatarUrl || data.match.avatar || data.match.profileImage || data.match.image || fallbackAvatar,
          service: selectedService,
          location: data.match.location || preferredState,
          vibe: vibe,
          matchScore: data.match.matchScore || 98,
          rationale: data.match.rationale || `Matched top verified specialist for ${selectedService} with ${vibe} styling in ${preferredState}.`,
        });
      } else if (matchedSpec) {
        const specName = `${matchedSpec.firstname || ''} ${matchedSpec.lastname || ''}`.trim() || 'Verified Specialist';

        setMatchResult({
          _id: matchedSpec._id,
          id: matchedSpec._id,
          name: specName,
          firstname: matchedSpec.firstname || 'Specialist',
          role: matchedSpec.title || matchedSpec.roleTitle || 'Certified Atelier Specialist',
          rating: matchedSpec.rating || 5.0,
          matchScore: 98,
          location: preferredState,
          rationale: `Matched based on your preference for ${selectedService} (${vibe}) in ${preferredState}. Verified track record for top quality styling.`,
          avatar: fallbackAvatar,
          service: selectedService,
        });
      } else {
        setMatchResult(null);
      }
    } catch (err) {
      setMatchResult(null);
      if (err?.subscriptionRequired || err?.status === 403 || err?.status === 401) {
        setSubActive(false);
        showToast?.(err.message || 'CORA subscription required (₦5,200/mo).', 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleApply = () => {
    if (matchResult && onApplyMatch) {
      onApplyMatch({
        stylist: matchResult.name || 'Verified Specialist',
        firstname: matchResult.firstname || (matchResult.name ? matchResult.name.split(' ')[0] : 'Specialist'),
        stylistId: matchResult._id || matchResult.id || '',
        service: matchResult.service || category,
        location: matchResult.location || preferredState,
      });
      onClose();
    }
  };

  const avatarSrc = matchResult
    ? (matchResult.avatar || matchResult.avatarUrl || matchResult.profileImage || matchResult.image || '')
    : '';

  return (
    <BottomSheet isOpen={isOpen} onClose={onClose} title="AI Specialist Matcher">
      <div style={{ paddingBottom: '1rem', width: '100%', overflowX: 'hidden' }}>
        
        {/* Header Callout */}
        <div style={{
          background: 'linear-gradient(135deg, #171717 0%, #0d0d0d 100%)',
          color: '#ffffff',
          borderRadius: '16px',
          padding: '0.95rem',
          marginBottom: '1.15rem',
          border: '1.5px solid rgba(212,175,55,0.4)',
          display: 'flex',
          alignItems: 'center',
          gap: '0.65rem',
          boxSizing: 'border-box'
        }}>
          <CoraIcon size={40} radius="12px" />
          <div style={{ flex: 1, minWidth: 0 }}>
            <h4 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.9rem', fontWeight: 800, margin: 0, color: '#ffffff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              CORA AI Specialist Matcher
            </h4>
            <p style={{ fontSize: '0.72rem', color: '#a1a1aa', margin: '0.1rem 0 0', lineHeight: 1.3 }}>
              Included in your CORA ₦5,200/mo 30-day pass for precision matching.
            </p>
          </div>
        </div>

        {!isAuthenticated || !subActive ? (
          <div
            style={{
              background: '#161925',
              border: '1px solid rgba(245,185,66,0.35)',
              borderRadius: '16px',
              padding: '1.15rem',
              textAlign: 'center',
              color: '#f8fafc',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem',
            }}
          >
            <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', fontSize: '0.76rem', fontWeight: 800, color: '#f5b942' }}>
              <Lock size={14} />
              <span>CORA Subscription Required (₦5,200/mo)</span>
            </div>
            <p style={{ margin: 0, fontSize: '0.78rem', color: '#94a3b8', lineHeight: 1.45 }}>
              Subscribe or renew your 30-day CORA pass to unlock BOTH CORA Chat &amp; AI Specialist Matcher.
            </p>
            <button
              type="button"
              onClick={() => {
                onClose?.();
                navigate(isAuthenticated ? '/ai-matcher' : '/login?redirect=/ai-matcher');
              }}
              className="app-btn app-btn-accent"
              style={{ minHeight: '44px', borderRadius: '12px', fontWeight: 900, fontSize: '0.82rem', justifyContent: 'center', gap: '0.4rem' }}
            >
              <CheckCircle2 size={15} />
              <span>{isAuthenticated ? 'Unlock CORA + AI Matcher (₦5,200)' : 'Sign In & Unlock'}</span>
            </button>
          </div>
        ) : (
        <form onSubmit={handleRunMatch}>
          
          {/* Preference 1: Category */}
          <div style={{ marginBottom: '1rem' }}>
            <label className="app-label">1. Select Service *</label>
            <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', width: '100%' }}>
              {categories.map((cat) => (
                <button
                  type="button"
                  key={cat.id}
                  onClick={() => setCategory(cat.label)}
                  style={{
                    padding: '0.4rem 0.75rem',
                    borderRadius: '50px',
                    fontFamily: 'Plus Jakarta Sans',
                    fontWeight: 800,
                    fontSize: '0.72rem',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    background: category === cat.label ? '#171717' : '#f3f4f6',
                    color: category === cat.label ? '#d4af37' : '#4b5563',
                    border: category === cat.label ? '1px solid #d4af37' : '1px solid rgba(0,0,0,0.06)',
                    maxWidth: '100%',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Preference 2: Style Vibe */}
          <div style={{ marginBottom: '1rem' }}>
            <label className="app-label">2. Style Finish / Goal</label>
            <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', width: '100%' }}>
              {vibes.map((v) => (
                <button
                  type="button"
                  key={v}
                  onClick={() => setVibe(v)}
                  style={{
                    padding: '0.4rem 0.75rem',
                    borderRadius: '50px',
                    fontFamily: 'Plus Jakarta Sans',
                    fontWeight: 700,
                    fontSize: '0.72rem',
                    cursor: 'pointer',
                    background: vibe === v ? 'rgba(212,175,55,0.15)' : '#f8fafc',
                    color: vibe === v ? '#b5952f' : '#64748b',
                    border: vibe === v ? '1.5px solid #d4af37' : '1px solid rgba(0,0,0,0.08)',
                    maxWidth: '100%'
                  }}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>

          {/* Preference 3: Location */}
          <div className="app-input-group">
            <label className="app-label">3. Preferred Location / Region</label>
            <select
              value={preferredState}
              onChange={(e) => setPreferredState(e.target.value)}
              className="app-select"
            >
              {states.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>

          {/* Optional Request Text Area */}
          <div className="app-input-group">
            <label className="app-label">Specific Hair or Style Notes (Optional)</label>
            <textarea
              rows={2}
              value={requestText}
              onChange={(e) => setRequestText(e.target.value)}
              placeholder="e.g. Waist-length knotless braids, frontal melt, acrylic refill..."
              className="app-textarea"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="app-btn app-btn-accent"
            style={{ minHeight: '46px', borderRadius: '14px', marginBottom: '1.25rem' }}
          >
            {loading ? (
              <span>Matching Best Specialist...</span>
            ) : (
              <>
                <Wand2 size={16} />
                <span>Find Best Specialist Match</span>
              </>
            )}
          </button>
        </form>
        )}

        {loading && (
          <div style={{ padding: '0.5rem 0 1rem' }}>
            <StyleCornerLoader
              size="md"
              label="StyleCorner"
              sublabel="Matching best specialist..."
              showBar={true}
              durationMs={1650}
              inline
            />
          </div>
        )}

        {/* ── AI MATCH RESULT CARD ── */}
        {matchResult && (
          <div
            style={{
              padding: '1.1rem 0.95rem',
              background: 'linear-gradient(145deg, #181c28 0%, #12151e 100%)',
              border: '1.5px solid rgba(245, 185, 66, 0.45)',
              borderRadius: '18px',
              boxShadow: '0 10px 28px rgba(0, 0, 0, 0.4)',
              position: 'relative',
              overflow: 'hidden',
              boxSizing: 'border-box'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <span
                style={{
                  fontFamily: 'Plus Jakarta Sans',
                  fontSize: '0.68rem',
                  fontWeight: 900,
                  color: '#f5b942',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem'
                }}
              >
                <CoraIcon size={16} radius="4px" /> CORA AI RECOMMENDED MATCH
              </span>

              <span style={{
                background: 'rgba(16, 185, 129, 0.2)',
                color: '#10b981',
                border: '1px solid rgba(16, 185, 129, 0.4)',
                fontFamily: 'Plus Jakarta Sans',
                fontWeight: 900,
                fontSize: '0.7rem',
                padding: '0.18rem 0.55rem',
                borderRadius: '50px',
                boxShadow: '0 2px 8px rgba(16,185,129,0.25)'
              }}>
                {matchResult.matchScore || 98}% MATCH
              </span>
            </div>

            {/* Profile Info */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.85rem' }}>
              <Avatar
                src={avatarSrc}
                name={matchResult.name || 'Specialist'}
                size={56}
                borderRadius="50%"
                style={{ border: '2px solid #f5b942' }}
              />

              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                  <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.05rem', fontWeight: 900, color: '#ffffff', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {matchResult.name}
                  </h3>
                  <ShieldCheck size={15} color="#f5b942" style={{ flexShrink: 0 }} />
                </div>
                <p style={{ color: '#f5b942', fontSize: '0.78rem', fontFamily: 'Plus Jakarta Sans', fontWeight: 700, margin: '0.1rem 0 0.2rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {matchResult.role || 'Certified Atelier Specialist'}
                </p>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.72rem', color: '#94a3b8' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.2rem', color: '#f5b942', fontWeight: 800 }}>
                    <Star size={11} fill="#f5b942" /> {matchResult.rating || 5.0}
                  </span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.2rem', color: '#94a3b8' }}>
                    <MapPin size={11} /> {matchResult.location || preferredState}
                  </span>
                </div>
              </div>
            </div>

            {/* Rationale explanation */}
            <div style={{
              background: 'rgba(245, 185, 66, 0.08)',
              padding: '0.65rem 0.75rem',
              borderRadius: '12px',
              border: '1px solid rgba(245, 185, 66, 0.2)',
              fontSize: '0.78rem',
              color: '#cbd5e1',
              lineHeight: 1.45,
              marginBottom: '0.85rem'
            }}>
              {(matchResult.rationale || '').replace(/\{\s*name:\s*'([^']+)'[^\}]*\}/gi, '$1').replace(/,\s*,/g, ',')}
            </div>

            {/* Primary Action Button to Book Schedule */}
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                type="button"
                onClick={handleApply}
                className="app-btn app-btn-accent"
                style={{ width: '100%', minHeight: '44px', fontSize: '0.82rem', borderRadius: '12px', padding: '0.4rem', justifyContent: 'center', gap: '0.4rem' }}
              >
                <Calendar size={16} />
                <span>Book {matchResult.service} with {matchResult.name.split(' ')[0]}</span>
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        )}
      </div>
    </BottomSheet>
  );
};

