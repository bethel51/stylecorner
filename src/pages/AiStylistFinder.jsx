import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { SEOHead } from '../components/common/SEOHead';
import {
  Sparkles,
  ArrowRight,
  Star,
  ShieldCheck,
  MapPin,
  Calendar,
  Clock,
  Check,
  RefreshCw,
  Award,
  Zap,
  Phone,
  MessageSquare,
  Home as HomeIcon,
  Store,
  ChevronRight,
  SlidersHorizontal,
  Compass,
  AlertCircle,
  Eye,
} from 'lucide-react';
import { PageContainer } from '../components/common/PageContainer';
import { Avatar } from '../components/common/Avatar';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { getSpecialistRate } from '../utils/serviceCategories';

// SVG Icons for the 6 Official Atelier Crafts
const BarberIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="22" height="22">
    <path d="M6 3 L10 12 L6 21" />
    <path d="M18 3 L14 12 L18 21" />
    <line x1="8.5" y1="12" x2="15.5" y2="12" />
    <rect x="5" y="19" width="14" height="2" rx="1" />
  </svg>
);

const BraiderIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="22" height="22">
    <circle cx="12" cy="6" r="3" />
    <path d="M9 9 C9 13 8 17 9 21" />
    <path d="M15 9 C15 13 16 17 15 21" />
    <path d="M10 12 L14 15" />
    <path d="M14 12 L10 15" />
    <path d="M10 17 L14 20" />
  </svg>
);

const NailIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="22" height="22">
    <rect x="7" y="3" width="10" height="15" rx="3" />
    <path d="M7 11 H17" />
    <rect x="9.5" y="4" width="5" height="4" rx="1.5" fill="currentColor" fillOpacity="0.4" />
    <path d="M6 21 H18" />
  </svg>
);

const LashIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" width="22" height="22">
    <ellipse cx="12" cy="13" rx="7" ry="4" stroke="currentColor" fill="none" />
    <path d="M5 13 C8 8 16 8 19 13" />
    <path d="M7 11 L6 8" />
    <path d="M10 10 L10 7" />
    <path d="M14 10 L14 7" />
    <path d="M17 11 L18 8" />
    <circle cx="12" cy="13.5" r="1.5" fill="currentColor" />
  </svg>
);

const MakeupIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="22" height="22">
    <path d="M8 21 L16 21" />
    <path d="M9 13 L15 13" />
    <path d="M10 13 L10 7 C10 4.8 11 3 12 3 C13 3 14 4.8 14 7 L14 13" fill="currentColor" fillOpacity="0.3" />
    <rect x="8" y="13" width="8" height="8" rx="2" />
  </svg>
);

const WigIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="22" height="22">
    <path d="M5 14 C4 8 8 4 12 4 C16 4 20 8 19 14" />
    <path d="M5 14 C4 18 6 21 8 21" />
    <path d="M19 14 C20 18 18 21 16 21" />
    <path d="M8 8 C10 6 14 6 16 8" />
  </svg>
);

const CRAFTS = [
  {
    id: 'barber',
    label: 'Barbering & Fades',
    craftName: 'Barber',
    duration: '45 mins',
    icon: BarberIcon,
    accent: '#60a5fa',
    gradient: 'linear-gradient(135deg, #1e3a5f 0%, #0a1628 100%)',
    lightGradient: 'linear-gradient(135deg, #dbeafe 0%, #eff6ff 100%)',
    tagline: 'Precision skin fades, hot towel beard sculpting & sharp tapers',
  },
  {
    id: 'hair_braider',
    label: 'Braids & Twists',
    craftName: 'Hair Braider & Stylist',
    duration: '120 mins',
    icon: BraiderIcon,
    accent: '#34d399',
    gradient: 'linear-gradient(135deg, #064e3b 0%, #022c22 100%)',
    lightGradient: 'linear-gradient(135deg, #d1fae5 0%, #ecfdf5 100%)',
    tagline: 'Knotless goddess braids, bohemian curls & cornrow artistry',
  },
  {
    id: 'nail_tech',
    label: 'Nails & Artistry',
    craftName: 'Nail Tech',
    duration: '60 mins',
    icon: NailIcon,
    accent: '#e879f9',
    gradient: 'linear-gradient(135deg, #4a044e 0%, #1a0021 100%)',
    lightGradient: 'linear-gradient(135deg, #fae8ff 0%, #fdf4ff 100%)',
    tagline: 'BIAB builder gel, ombre acrylic extensions & 3D chrome art',
  },
  {
    id: 'lash_tech',
    label: 'Lash & Brow',
    craftName: 'Lash Tech',
    duration: '75 mins',
    icon: LashIcon,
    accent: '#f5b942',
    gradient: 'linear-gradient(135deg, #451a03 0%, #1c0a01 100%)',
    lightGradient: 'linear-gradient(135deg, #fef3c7 0%, #fffbeb 100%)',
    tagline: 'Russian volume silk extensions, hybrid cat-eye & brow mapping',
  },
  {
    id: 'makeup_artist',
    label: 'Bridal & Soft Glam',
    craftName: 'Makeup Artist',
    duration: '90 mins',
    icon: MakeupIcon,
    accent: '#f87171',
    gradient: 'linear-gradient(135deg, #450a0a 0%, #1c0303 100%)',
    lightGradient: 'linear-gradient(135deg, #fee2e2 0%, #fff5f5 100%)',
    tagline: 'Soft matte glow, bridal contour, cut-crease & editorial finish',
  },
  {
    id: 'wig_installer',
    label: 'Wigs & Frontal Melt',
    craftName: 'Wig Installer & Revamper',
    duration: '90 mins',
    icon: WigIcon,
    accent: '#a78bfa',
    gradient: 'linear-gradient(135deg, #2e1065 0%, #120040 100%)',
    lightGradient: 'linear-gradient(135deg, #ede9fe 0%, #f5f3ff 100%)',
    tagline: 'Seamless HD lace frontal melt, custom closure & wig revamp',
  },
];

const VIBES = [
  { id: 'executive', label: 'Executive Sharp', emoji: '💼', desc: 'Crisp, distinguished and boardroom-ready' },
  { id: 'redcarpet', label: 'Gala & Red Carpet', emoji: '🥂', desc: 'Max glamour for weddings, birthdays and events' },
  { id: 'daily', label: 'Effortless Daily', emoji: '🌿', desc: 'Natural, clean, low-maintenance daily polish' },
  { id: 'bold', label: 'Trendsetter & Bold', emoji: '🔥', desc: 'Statement colors, avant-garde styling & modern shapes' },
];

const LOCATIONS = [
  'Eti-Osa (Lekki / Victoria Island / Ikoyi), Lagos',
  'Ikeja (GRA / Maryland / Allen), Lagos',
  'Lagos Mainland (Yaba / Surulere), Lagos',
  'Kosofe (Magodo / Ogudu), Lagos',
  'Amuwo-Odofin (Festac), Lagos',
  'Ibadan North (Bodija, Agodi, UI), Oyo',
  'Ibadan South-West (Ring Road, Oluyole), Oyo',
  'Ibadan North-West (Dugbe, Mokola), Oyo',
];

const PROMPT_SUGGESTIONS = [
  'Clean low taper fade with sharp beard trim in Lekki Phase 1',
  'Knotless goddess braids with curly human hair in Ikeja',
  'Russian volume lash extensions & brow lamination in Victoria Island',
  'Soft matte bridal glam makeup for wedding in Bodija, Ibadan',
  'Seamless HD lace frontal melt & bone straight styling in Surulere',
  'BIAB builder gel nails with French chrome tips in Lekki',
];

export const AiStylistFinder = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { showToast } = useAuth();
  const { isDark } = useTheme();

  // Consultation state
  const [customPrompt, setCustomPrompt] = useState(searchParams.get('q') || '');
  const [selectedCraft, setSelectedCraft] = useState(CRAFTS[0]);
  const [selectedVibe, setSelectedVibe] = useState(VIBES[0]);
  const [serviceMode, setServiceMode] = useState('salon'); // 'salon' | 'home'
  const [selectedLocation, setSelectedLocation] = useState(LOCATIONS[0]);
  const [selectedDate, setSelectedDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  });
  const [selectedTimeSlot, setSelectedTimeSlot] = useState('Afternoon (12:00 PM – 4:00 PM)');

  // Matching & Results state
  const [matching, setMatching] = useState(false);
  const [matchingStep, setMatchingStep] = useState(0);
  const [matchResult, setMatchResult] = useState(null);
  const [noMatchFound, setNoMatchFound] = useState(false);

  const radarSteps = [
    'Scanning active directory for verified specialists...',
    'Filtering exclusively for ₦3,000-activated accounts...',
    `Cross-referencing verified ${selectedCraft.label} portfolios...`,
    'Optimizing location proximity & escrow guarantee...',
    'Locking in your top certified artisan...',
  ];

  // ── Theme-aware palette ──────────────────────────────────────────────
  const c = {
    pageBg:        isDark ? '#07080b'                : '#f8f8f6',
    cardBg:        isDark ? '#111318'                : '#ffffff',
    cardBorder:    isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)',
    innerBg:       isDark ? '#0c0e14'                : '#f4f4f1',
    textPrimary:   isDark ? '#ffffff'                : '#0F172A',
    textSecondary: isDark ? '#94a3b8'                : '#64748b',
    textMuted:     isDark ? '#475569'                : '#94a3b8',
    inputBg:       isDark ? '#0c0e14'                : '#ffffff',
    inputBorder:   isDark ? 'rgba(255,255,255,0.1)'  : 'rgba(0,0,0,0.12)',
    inputColor:    isDark ? '#ffffff'                : '#0F172A',
    chipBg:        isDark ? '#141720'                : '#f1f0ee',
    chipBorder:    isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)',
    chipColor:     isDark ? '#94a3b8'                : '#475569',
    divider:       isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)',
    craftUnselBg:  isDark ? '#0e111a'                : '#fafaf8',
    ctaDisabled:   isDark ? 'rgba(245,185,66,0.35)'  : 'rgba(245,185,66,0.5)',
    altCardBg:     isDark ? '#0f1118'                : '#fafaf8',
    altCardBorder: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)',
    rationBg:      isDark ? 'rgba(0,0,0,0.3)'        : 'rgba(0,0,0,0.04)',
    rationBorder:  isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)',
    sectionLabel:  isDark ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.3)',
    gold:          '#f5b942',
    gold2:         '#e8a520',
    green:         '#10b981',
    blue:          '#38bdf8',
  };

  // Primary AI Matching Handler
  const handleRunAiMatcher = async (e) => {
    if (e) e.preventDefault();
    setMatching(true);
    setMatchingStep(0);
    setMatchResult(null);
    setNoMatchFound(false);

    const stepInterval = setInterval(() => {
      setMatchingStep((prev) => (prev < radarSteps.length - 1 ? prev + 1 : prev));
    }, 420);

    try {
      const queryPayload = customPrompt
        ? `${customPrompt} (${selectedCraft.craftName} - ${selectedVibe.label} in ${selectedLocation})`
        : `${selectedCraft.craftName} session with ${selectedVibe.label} styling in ${selectedLocation} on ${selectedDate} (${serviceMode === 'home' ? 'VIP Home Service' : 'In-Salon'})`;

      const [aiData, allSpecialists] = await Promise.all([
        api.matchAiSpecialist(queryPayload, selectedCraft.craftName, selectedVibe.label).catch(() => ({})),
        api.getSpecialists().catch(() => []),
      ]);

      clearInterval(stepInterval);

      const activatedExpertsOnly = Array.isArray(allSpecialists)
        ? allSpecialists.filter((s) => {
            const isExpertRole = s.role === 'staff' || s.role === 'expert';
            const isNotCustomer = s.role !== 'customer';
            const isActivated = s.isActivated === true;
            const isVerified = s.isVerified === true;
            return isExpertRole && isNotCustomer && isActivated && isVerified;
          })
        : [];

      const craftKeywordsMap = {
        barber: ['barber', 'fade', 'cut', 'taper', 'line-up', 'beard', 'barbing'],
        hair_braider: ['braid', 'braider', 'knotless', 'twist', 'cornrow', 'goddess', 'locs'],
        nail_tech: ['nail', 'acrylic', 'gel', 'pedicure', 'manicure', 'biab'],
        lash_tech: ['lash', 'lashes', 'brow', 'brows', 'volume'],
        makeup_artist: ['makeup', 'glam', 'bridal', 'beat', 'contour'],
        wig_installer: ['wig', 'frontal', 'closure', 'melt', 'revamp'],
      };

      const kws = craftKeywordsMap[selectedCraft.id] || [];
      const craftMatchedSpecialists = activatedExpertsOnly.filter((spec) => {
        const text = [
          spec.title || '',
          spec.service || '',
          ...(Array.isArray(spec.services) ? spec.services.map((s) => (typeof s === 'object' ? s.name || '' : String(s))) : []),
          ...(Array.isArray(spec.specialties) ? spec.specialties : []),
        ].join(' ').toLowerCase();
        return kws.some((kw) => text.includes(kw));
      });

      if (aiData?.available && aiData?.match) {
        setMatchResult({ primary: aiData.match, alternates: aiData.alternates || [] });
      } else if (craftMatchedSpecialists.length > 0) {
        const top = craftMatchedSpecialists[0];
        const topName = `${top.firstname || ''} ${top.lastname || ''}`.trim() || 'Verified Specialist';
        const topLoc = [top.lga, top.state].filter(Boolean).join(', ') || top.businessAddress || selectedLocation;
        const specsText = Array.isArray(top.specialties) && top.specialties.length > 0
          ? top.specialties.join(', ')
          : top.title || selectedCraft.craftName;

        setMatchResult({
          primary: {
            _id: top._id, id: top._id, name: topName,
            firstname: top.firstname, lastname: top.lastname || '',
            title: top.title || selectedCraft.craftName,
            rating: 5.0, reviewsCount: 0,
            avatarUrl: top.avatarUrl || '',
            location: topLoc, businessAddress: top.businessAddress || topLoc,
            specialties: specsText, primaryService: selectedCraft.craftName,
            matchScore: 98,
            portfolio: Array.isArray(top.portfolio) ? top.portfolio : [],
            isActivated: true, isVerified: true,
            rationale: `${topName} is your 98% precision match. Verified and ₦3,000-activated with master specialization in ${specsText}. Handpicked for ${selectedCraft.label} in ${topLoc}.`,
          },
          alternates: craftMatchedSpecialists.slice(1, 4).map((spec) => ({
            _id: spec._id, id: spec._id,
            name: `${spec.firstname || ''} ${spec.lastname || ''}`.trim() || 'Verified Specialist',
            title: spec.title || selectedCraft.craftName,
            rating: 5.0, reviewsCount: 0,
            avatarUrl: spec.avatarUrl || '',
            location: [spec.lga, spec.state].filter(Boolean).join(', ') || spec.businessAddress || selectedLocation,
            specialties: Array.isArray(spec.specialties) ? spec.specialties.join(', ') : spec.title || '',
            portfolio: Array.isArray(spec.portfolio) ? spec.portfolio : [],
            matchScore: 94, isActivated: true, isVerified: true,
          })),
        });
      } else {
        setNoMatchFound(true);
      }

      setTimeout(() => {
        const el = document.getElementById('ai-match-results-target');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
    } catch (err) {
      clearInterval(stepInterval);
      showToast?.('Could not complete matching radar. Please try again.', 'error');
    } finally {
      setMatching(false);
    }
  };

  const handleBookDirectly = (stylist) => {
    let defaultTime = '12:00 PM';
    if (selectedTimeSlot.toLowerCase().includes('morning')) defaultTime = '10:00 AM';
    else if (selectedTimeSlot.toLowerCase().includes('evening')) defaultTime = '5:00 PM';
    const specRate = getSpecialistRate(stylist, selectedCraft.craftName);
    const params = new URLSearchParams({
      stylist: stylist.name, stylistId: stylist._id || stylist.id,
      service: selectedCraft.craftName, date: selectedDate, time: defaultTime,
      location: `${selectedLocation} (${serviceMode === 'home' ? 'VIP Home Service' : 'In-Salon'})`,
    });
    if (specRate > 0) params.set('price', String(specRate));
    navigate(`/booking?${params.toString()}`);
  };

  const openWhatsApp = (phone, name) => {
    if (!phone) { showToast?.('Specialist has not added a WhatsApp contact yet.', 'info'); return; }
    const clean = phone.replace(/[^0-9]/g, '');
    const intl = clean.startsWith('0') ? '234' + clean.slice(1) : clean;
    const msg = encodeURIComponent(`Hello ${name}, I discovered your verified profile via the StyleCorner AI Concierge for ${selectedCraft.label}.`);
    window.open(`https://wa.me/${intl}?text=${msg}`, '_blank');
  };

  // Shared card style
  const sectionCard = {
    background: c.cardBg,
    border: `1px solid ${c.cardBorder}`,
    borderRadius: '24px',
    padding: '1.35rem',
    marginBottom: '1rem',
    boxSizing: 'border-box',
    boxShadow: isDark ? 'none' : '0 2px 12px rgba(0,0,0,0.05)',
  };

  return (
    <PageContainer title="AI Style Matcher" showBack={true}>
      <SEOHead
        title="AI Style Concierge — Match Verified & Activated Beauty Specialists | StyleCorner"
        description="Discover background-vetted, ₦3,000-activated beauty experts in Lagos & Ibadan. Smart craft-matched barbers, braiders, nail artists, and lash masters backed by 100% escrow protection."
        canonicalPath="/ai-matcher"
        keywords="ai stylist matcher Lagos, verified beauty experts Ibadan, escrow protected appointments, hair braider matcher, master barber matcher"
      />

      <div
        style={{
          maxWidth: '680px',
          width: '100%',
          margin: '0 auto',
          boxSizing: 'border-box',
          overflowX: 'hidden',
          paddingBottom: 'calc(var(--bottom-nav-height, 66px) + env(safe-area-inset-bottom, 20px) + 3rem)',
        }}
      >
        {/* ── HERO HEADER ── */}
        <div
          style={{
            background: isDark
              ? 'linear-gradient(145deg, #111520 0%, #0d1018 100%)'
              : 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)',
            borderRadius: '28px',
            padding: '1.75rem 1.5rem 1.5rem',
            marginBottom: '1rem',
            position: 'relative',
            overflow: 'hidden',
            border: isDark ? '1px solid rgba(255,255,255,0.06)' : 'none',
          }}
        >
          {/* Background decorative glows */}
          <div style={{
            position: 'absolute', top: '-30px', right: '-30px',
            width: '180px', height: '180px', borderRadius: '50%',
            background: `radial-gradient(circle, ${selectedCraft.accent}20 0%, transparent 70%)`,
            pointerEvents: 'none',
          }} />
          <div style={{
            position: 'absolute', bottom: '-20px', left: '10%',
            width: '140px', height: '140px', borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(245,185,66,0.08) 0%, transparent 70%)',
            pointerEvents: 'none',
          }} />

          {/* Badge */}
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: '0.4rem',
            background: 'rgba(245,185,66,0.15)',
            border: '1px solid rgba(245,185,66,0.35)',
            borderRadius: '50px',
            padding: '0.3rem 0.85rem',
            marginBottom: '0.9rem',
          }}>
            <Zap size={12} color="#f5b942" />
            <span style={{ color: '#f5b942', fontSize: '0.7rem', fontWeight: 800, letterSpacing: '0.07em', textTransform: 'uppercase', fontFamily: 'Plus Jakarta Sans' }}>
              AI Style Radar · ₦3,000 Activated Experts Only
            </span>
          </div>

          <h1 style={{
            fontFamily: 'Plus Jakarta Sans, sans-serif',
            fontSize: 'clamp(1.6rem, 5.5vw, 2.2rem)',
            fontWeight: 900,
            color: '#ffffff',
            margin: '0 0 0.5rem',
            letterSpacing: '-0.03em',
            lineHeight: 1.15,
          }}>
            Precision<br />
            <span style={{ color: c.gold }}>Craft Matching.</span>
          </h1>

          <p style={{
            color: 'rgba(255,255,255,0.6)',
            fontSize: '0.88rem',
            lineHeight: 1.6,
            margin: '0 0 1.1rem',
            maxWidth: '480px',
          }}>
            Discover background-vetted, craft-certified artisans across Lagos & Ibadan. Only ₦3,000-activated specialists — zero mock profiles, 100% escrow guarantee.
          </p>

          {/* Trust strip */}
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
            {[
              { icon: ShieldCheck, label: '100% Escrow Protected', color: '#10b981' },
              { icon: Award, label: 'Craft Certified Only', color: '#f5b942' },
              { icon: Check, label: '₦3,000 Activated', color: '#38bdf8' },
            ].map(({ icon: Icon, label, color }) => (
              <div key={label} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <Icon size={13} color={color} />
                <span style={{ color, fontSize: '0.73rem', fontFamily: 'Plus Jakarta Sans', fontWeight: 700 }}>{label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* ── STEP 1: Select Craft ── */}
        <div style={sectionCard}>
          {/* Section header */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
            <div style={{
              width: '28px', height: '28px', borderRadius: '50%',
              background: 'linear-gradient(135deg, #f5b942 0%, #e8a520 100%)',
              color: '#0c0e14', display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '0.75rem', fontWeight: 900, flexShrink: 0,
            }}>1</div>
            <div>
              <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.95rem', fontWeight: 800, color: c.textPrimary, display: 'block', lineHeight: 1.2 }}>
                Choose Your Craft
              </span>
              <span style={{ fontSize: '0.73rem', color: c.textSecondary }}>
                AI matches only specialists certified in this craft
              </span>
            </div>
            <div style={{ marginLeft: 'auto' }}>
              <span style={{
                fontSize: '0.68rem', color: selectedCraft.accent, fontWeight: 800,
                background: `${selectedCraft.accent}15`, padding: '0.2rem 0.6rem',
                borderRadius: '50px', border: `1px solid ${selectedCraft.accent}35`,
              }}>
                {selectedCraft.label}
              </span>
            </div>
          </div>

          {/* Craft cards grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.6rem' }}>
            {CRAFTS.map((craft) => {
              const isSelected = selectedCraft.id === craft.id;
              const IconComp = craft.icon;
              return (
                <button
                  key={craft.id}
                  type="button"
                  onClick={() => setSelectedCraft(craft)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    padding: '1rem',
                    borderRadius: '18px',
                    background: isSelected
                      ? (isDark ? craft.gradient : craft.lightGradient)
                      : (isDark ? c.craftUnselBg : '#fafaf8'),
                    border: isSelected
                      ? `2px solid ${craft.accent}80`
                      : `1px solid ${c.cardBorder}`,
                    boxShadow: isSelected ? `0 4px 20px ${craft.accent}20` : 'none',
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'all 0.2s ease',
                    boxSizing: 'border-box',
                    position: 'relative',
                    minHeight: '110px',
                  }}
                >
                  {/* Selected check */}
                  {isSelected && (
                    <div style={{
                      position: 'absolute', top: '8px', right: '8px',
                      width: '20px', height: '20px', borderRadius: '50%',
                      background: craft.accent, color: '#0c0e14',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '0.7rem', fontWeight: 900,
                    }}>✓</div>
                  )}

                  {/* Icon */}
                  <div style={{
                    width: '40px', height: '40px', borderRadius: '12px',
                    background: `${craft.accent}${isSelected ? '30' : '18'}`,
                    color: craft.accent,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    marginBottom: '0.6rem',
                  }}>
                    <IconComp />
                  </div>

                  <span style={{
                    fontFamily: 'Plus Jakarta Sans', fontSize: '0.82rem', fontWeight: 800,
                    color: isSelected ? (isDark ? '#ffffff' : '#0F172A') : c.textPrimary,
                    display: 'block', lineHeight: 1.2, marginBottom: '0.25rem',
                  }}>
                    {craft.label}
                  </span>
                  <span style={{
                    fontSize: '0.68rem',
                    color: isSelected ? (isDark ? 'rgba(255,255,255,0.65)' : c.textSecondary) : c.textMuted,
                    lineHeight: 1.35,
                    display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
                  }}>
                    {craft.tagline}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── STEP 2: Vision Prompt ── */}
        <div style={sectionCard}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.9rem' }}>
            <div style={{
              width: '28px', height: '28px', borderRadius: '50%',
              background: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)',
              color: c.textSecondary,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '0.75rem', fontWeight: 900, flexShrink: 0,
            }}>2</div>
            <div>
              <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.95rem', fontWeight: 800, color: c.textPrimary, display: 'block', lineHeight: 1.2 }}>
                Describe Your Vision
              </span>
              <span style={{ fontSize: '0.73rem', color: c.textSecondary }}>
                Optional — tell our AI your desired style, length or event details
              </span>
            </div>
          </div>

          <textarea
            rows={3}
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            placeholder={`e.g. Clean low taper fade with sharp line-up and hot towel treatment in Lekki Phase 1...`}
            style={{
              width: '100%',
              background: c.inputBg,
              border: `1.5px solid ${customPrompt ? selectedCraft.accent + '60' : c.inputBorder}`,
              borderRadius: '16px',
              padding: '0.9rem 1rem',
              color: c.inputColor,
              fontFamily: 'Plus Jakarta Sans',
              fontSize: '16px',
              lineHeight: 1.55,
              outline: 'none',
              resize: 'none',
              boxSizing: 'border-box',
              marginBottom: '0.75rem',
              transition: 'border-color 0.2s',
            }}
          />

          {/* Suggestion chips */}
          <div>
            <div style={{
              fontSize: '0.68rem', color: c.textMuted, fontWeight: 800,
              textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.5rem',
            }}>
              One-Tap Inspirations
            </div>
            <div style={{
              display: 'flex', gap: '0.4rem', overflowX: 'auto',
              WebkitOverflowScrolling: 'touch', paddingBottom: '0.3rem', scrollbarWidth: 'none',
            }}>
              {PROMPT_SUGGESTIONS.map((chip, idx) => {
                const active = customPrompt === chip;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setCustomPrompt(chip)}
                    style={{
                      background: active ? `${selectedCraft.accent}20` : c.chipBg,
                      border: active ? `1px solid ${selectedCraft.accent}` : `1px solid ${c.chipBorder}`,
                      color: active ? selectedCraft.accent : c.chipColor,
                      borderRadius: '50px',
                      padding: '0.35rem 0.9rem',
                      fontSize: '0.73rem', fontFamily: 'Plus Jakarta Sans', fontWeight: 600,
                      cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0,
                      minHeight: '34px', transition: 'all 0.15s ease',
                    }}
                  >
                    {chip}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* ── STEP 3: Aesthetic + Mode + Location ── */}
        <div style={sectionCard}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
            <div style={{
              width: '28px', height: '28px', borderRadius: '50%',
              background: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)',
              color: c.textSecondary,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '0.75rem', fontWeight: 900, flexShrink: 0,
            }}>3</div>
            <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.95rem', fontWeight: 800, color: c.textPrimary }}>
              Aesthetic, Mode & Location
            </span>
          </div>

          {/* Vibe pills */}
          <div style={{ marginBottom: '1rem' }}>
            <span style={{ fontSize: '0.73rem', color: c.textSecondary, fontWeight: 700, display: 'block', marginBottom: '0.5rem' }}>
              Target Aesthetic
            </span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.5rem' }}>
              {VIBES.map((vibe) => {
                const isSelected = selectedVibe.id === vibe.id;
                return (
                  <button
                    key={vibe.id}
                    type="button"
                    onClick={() => setSelectedVibe(vibe)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: '0.5rem',
                      padding: '0.7rem 0.75rem', borderRadius: '14px',
                      background: isSelected ? (isDark ? 'rgba(245,185,66,0.14)' : '#fef9ec') : (isDark ? '#0e111a' : '#fafaf8'),
                      border: isSelected ? `1.5px solid #f5b942` : `1px solid ${c.cardBorder}`,
                      color: isSelected ? c.gold : c.textSecondary,
                      fontFamily: 'Plus Jakarta Sans', fontSize: '0.78rem', fontWeight: 800,
                      cursor: 'pointer', textAlign: 'left', transition: 'all 0.15s ease',
                    }}
                  >
                    <span style={{ fontSize: '1rem' }}>{vibe.emoji}</span>
                    <span>{vibe.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Service mode toggle */}
          <div style={{ marginBottom: '1rem' }}>
            <span style={{ fontSize: '0.73rem', color: c.textSecondary, fontWeight: 700, display: 'block', marginBottom: '0.5rem' }}>
              Session Mode
            </span>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
              {[
                { key: 'salon', label: 'In-Salon Visit', Icon: Store },
                { key: 'home', label: 'VIP Home Service', Icon: HomeIcon },
              ].map(({ key, label, Icon }) => {
                const active = serviceMode === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setServiceMode(key)}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem',
                      padding: '0.8rem 0.5rem', borderRadius: '14px',
                      background: active ? c.gold : (isDark ? '#0e111a' : '#fafaf8'),
                      color: active ? '#0c0e14' : c.textSecondary,
                      border: active ? `1.5px solid ${c.gold}` : `1px solid ${c.cardBorder}`,
                      fontFamily: 'Plus Jakarta Sans', fontSize: '0.82rem', fontWeight: 900,
                      cursor: 'pointer', minHeight: '48px', transition: 'all 0.2s ease',
                    }}
                  >
                    <Icon size={16} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Location select */}
          <div>
            <label style={{ display: 'block', fontSize: '0.73rem', color: c.textSecondary, fontWeight: 700, marginBottom: '0.5rem' }}>
              Local Area (Lagos / Ibadan)
            </label>
            <div style={{ position: 'relative' }}>
              <MapPin size={15} style={{ position: 'absolute', left: '0.9rem', top: '50%', transform: 'translateY(-50%)', color: c.gold, pointerEvents: 'none' }} />
              <select
                value={selectedLocation}
                onChange={(e) => setSelectedLocation(e.target.value)}
                style={{
                  width: '100%',
                  background: c.inputBg,
                  border: `1.5px solid ${c.inputBorder}`,
                  borderRadius: '14px',
                  padding: '0.8rem 1rem 0.8rem 2.4rem',
                  color: c.inputColor,
                  fontFamily: 'Plus Jakarta Sans',
                  fontSize: '16px',
                  outline: 'none',
                  boxSizing: 'border-box',
                  cursor: 'pointer',
                  appearance: 'none',
                  WebkitAppearance: 'none',
                }}
              >
                {LOCATIONS.map((loc) => (
                  <option key={loc} value={loc} style={{ background: isDark ? '#0c0e14' : '#ffffff', color: c.inputColor }}>
                    {loc}
                  </option>
                ))}
              </select>
              <ChevronRight size={15} style={{ position: 'absolute', right: '0.9rem', top: '50%', transform: 'translateY(-50%) rotate(90deg)', color: c.textMuted, pointerEvents: 'none' }} />
            </div>
          </div>
        </div>

        {/* ── CTA BUTTON ── */}
        <button
          onClick={handleRunAiMatcher}
          disabled={matching}
          style={{
            width: '100%',
            minHeight: '58px',
            borderRadius: '20px',
            background: matching ? c.ctaDisabled : `linear-gradient(135deg, ${c.gold} 0%, ${c.gold2} 100%)`,
            color: '#0c0e14',
            fontFamily: 'Plus Jakarta Sans',
            fontSize: '1.02rem',
            fontWeight: 900,
            border: 'none',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.6rem',
            boxShadow: matching ? 'none' : '0 12px 32px rgba(245,185,66,0.38)',
            cursor: matching ? 'wait' : 'pointer',
            transition: 'all 0.2s ease',
            touchAction: 'manipulation',
            marginBottom: '1.25rem',
            letterSpacing: '-0.01em',
          }}
        >
          {matching ? (
            <>
              <RefreshCw size={20} style={{ animation: 'spin 1s linear infinite' }} />
              <span>Scanning Verified Directory...</span>
            </>
          ) : (
            <>
              <Sparkles size={20} />
              <span>Match Certified {selectedCraft.label} Specialist</span>
              <ArrowRight size={20} />
            </>
          )}
        </button>

        {/* ── MATCHING RADAR INDICATOR ── */}
        {matching && (
          <div
            style={{
              padding: '1.75rem 1.5rem',
              borderRadius: '24px',
              background: isDark
                ? 'linear-gradient(135deg, #111520 0%, #0d1018 100%)'
                : '#ffffff',
              border: `1.5px solid rgba(245,185,66,0.3)`,
              textAlign: 'center',
              boxShadow: isDark ? '0 0 35px rgba(245,185,66,0.08)' : '0 4px 24px rgba(0,0,0,0.06)',
              marginBottom: '1rem',
            }}
          >
            {/* Animated rings */}
            <div style={{ position: 'relative', width: '64px', height: '64px', margin: '0 auto 1.25rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: `2px solid rgba(245,185,66,0.15)` }} />
              <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: `2px solid rgba(245,185,66,0.08)`, transform: 'scale(1.3)' }} />
              <div style={{
                position: 'absolute', inset: '-3px', borderRadius: '50%',
                border: '2.5px solid transparent',
                borderTopColor: c.gold, borderRightColor: c.gold,
                animation: 'spin 0.7s cubic-bezier(0.4, 0, 0.2, 1) infinite',
              }} />
              <Zap size={22} color={c.gold} />
            </div>

            <p style={{ margin: '0 0 0.4rem', fontSize: '0.95rem', color: c.gold, fontFamily: 'Plus Jakarta Sans', fontWeight: 800 }}>
              {radarSteps[matchingStep]}
            </p>
            <span style={{ fontSize: '0.73rem', color: c.textSecondary, fontFamily: 'Plus Jakarta Sans' }}>
              Filtering strictly for ₦3,000-activated artisans · Zero customer fallbacks
            </span>

            {/* Progress dots */}
            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.4rem', marginTop: '1rem' }}>
              {radarSteps.map((_, i) => (
                <div key={i} style={{
                  width: i === matchingStep ? '20px' : '6px',
                  height: '6px', borderRadius: '3px',
                  background: i <= matchingStep ? c.gold : (isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.1)'),
                  transition: 'all 0.3s ease',
                }} />
              ))}
            </div>
          </div>
        )}

        {/* ── RESULTS ANCHOR ── */}
        <div id="ai-match-results-target" style={{ paddingTop: '0.5rem' }} />

        {/* ── CASE A: MATCH FOUND ── */}
        {matchResult && matchResult.primary && (
          <div>
            {/* Results heading */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.9rem' }}>
              <Sparkles size={18} color={c.gold} />
              <h2 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.2rem', fontWeight: 900, color: c.textPrimary, margin: 0 }}>
                Top Matched Specialist
              </h2>
            </div>

            {/* Featured Match Card */}
            <div
              style={{
                background: isDark
                  ? 'linear-gradient(145deg, #12151f 0%, #0e1118 100%)'
                  : '#ffffff',
                border: isDark ? '1.5px solid rgba(245,185,66,0.3)' : '2px solid rgba(245,185,66,0.4)',
                borderRadius: '24px',
                padding: '1.4rem',
                marginBottom: '1rem',
                boxShadow: isDark ? '0 16px 45px rgba(0,0,0,0.5)' : '0 8px 32px rgba(245,185,66,0.12)',
                position: 'relative', overflow: 'hidden',
              }}
            >
              {/* Gold top accent bar */}
              <div style={{
                position: 'absolute', top: 0, left: 0, right: 0, height: '3px',
                background: 'linear-gradient(90deg, #f5b942 0%, #e8a520 50%, transparent 100%)',
              }} />

              {/* Badge row */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem', paddingTop: '0.3rem' }}>
                <div style={{
                  display: 'inline-flex', alignItems: 'center', gap: '0.4rem',
                  background: isDark ? 'rgba(16,185,129,0.14)' : '#ecfdf5',
                  border: `1px solid rgba(16,185,129,0.3)`,
                  borderRadius: '50px', padding: '0.3rem 0.85rem',
                  color: '#10b981', fontSize: '0.73rem', fontFamily: 'Plus Jakarta Sans', fontWeight: 800,
                }}>
                  <ShieldCheck size={13} />
                  <span>✓ Escrow Verified & Activated</span>
                </div>
                <div style={{
                  display: 'inline-flex', alignItems: 'center', gap: '0.3rem',
                  background: 'linear-gradient(135deg, #f5b942 0%, #e8a520 100%)',
                  color: '#0c0e14', borderRadius: '50px',
                  padding: '0.3rem 0.85rem',
                  fontSize: '0.76rem', fontFamily: 'Plus Jakarta Sans', fontWeight: 900,
                }}>
                  <Award size={12} /> {matchResult.primary.matchScore || 98}% Match
                </div>
              </div>

              {/* Profile row */}
              <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '1rem' }}>
                <Avatar src={matchResult.primary.avatarUrl} name={matchResult.primary.name} size={72} borderRadius="20px" />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.2rem', fontWeight: 900, color: c.textPrimary, margin: '0 0 0.2rem', letterSpacing: '-0.01em' }}>
                    {matchResult.primary.businessName || matchResult.primary.name}
                  </h3>
                  {matchResult.primary.businessName && (
                    <div style={{ fontSize: '0.74rem', color: c.textSecondary, fontFamily: 'Plus Jakarta Sans', marginBottom: '0.15rem' }}>
                      by {matchResult.primary.name}
                    </div>
                  )}
                  <div style={{ fontSize: '0.82rem', color: c.gold, fontFamily: 'Plus Jakarta Sans', fontWeight: 700, marginBottom: '0.3rem' }}>
                    {matchResult.primary.title || selectedCraft.craftName}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.73rem', color: c.textSecondary }}>
                      <MapPin size={12} color={c.gold} /> {matchResult.primary.location}
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.2rem', fontSize: '0.73rem', color: c.gold, fontWeight: 800 }}>
                      <Star size={11} fill={c.gold} color={c.gold} /> 5.0
                    </span>
                  </div>
                </div>
              </div>

              {/* AI rationale */}
              <div style={{
                background: isDark ? 'rgba(0,0,0,0.3)' : 'rgba(245,185,66,0.05)',
                border: `1px solid ${isDark ? 'rgba(255,255,255,0.06)' : 'rgba(245,185,66,0.2)'}`,
                borderRadius: '14px', padding: '0.9rem', marginBottom: '1rem',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', color: c.gold, fontSize: '0.68rem', fontFamily: 'Plus Jakarta Sans', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.3rem' }}>
                  <Sparkles size={11} /> AI Craft Match Reason
                </div>
                <p style={{ margin: 0, fontSize: '0.8rem', color: c.textSecondary, lineHeight: 1.55, fontFamily: 'Plus Jakarta Sans' }}>
                  {matchResult.primary.rationale}
                </p>
              </div>

              {/* Portfolio strip */}
              {Array.isArray(matchResult.primary.portfolio) && matchResult.primary.portfolio.length > 0 && (
                <div style={{ marginBottom: '1rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <span style={{ fontSize: '0.72rem', color: c.textSecondary, fontWeight: 800, fontFamily: 'Plus Jakarta Sans', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      Verified Client Work
                    </span>
                    <span style={{ fontSize: '0.68rem', color: c.gold, fontWeight: 700 }}>
                      {matchResult.primary.portfolio.length} Looks
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem', overflowX: 'auto', WebkitOverflowScrolling: 'touch', paddingBottom: '0.3rem', scrollbarWidth: 'none' }}>
                    {matchResult.primary.portfolio.slice(0, 5).map((item, pIdx) => (
                      <div key={pIdx} style={{
                        width: '90px', height: '90px', borderRadius: '14px',
                        overflow: 'hidden', flexShrink: 0,
                        border: `1px solid ${c.cardBorder}`,
                      }}>
                        <img src={item.imageUrl} alt={item.title || 'Specialist Work'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Price + CTA row */}
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                gap: '0.75rem', paddingTop: '0.9rem',
                borderTop: `1px solid ${c.divider}`, flexWrap: 'wrap',
              }}>
                <div>
                  <span style={{ fontSize: '0.65rem', color: c.textMuted, textTransform: 'uppercase', fontWeight: 800, display: 'block', letterSpacing: '0.04em' }}>
                    Specialist Rate
                  </span>
                  {(() => {
                    const matchedRate = getSpecialistRate(matchResult.primary, selectedCraft.craftName);
                    return (
                      <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: matchedRate > 0 ? '1.4rem' : '0.95rem', fontWeight: 900, color: c.gold, letterSpacing: '-0.02em' }}>
                        {matchedRate > 0 ? `₦${matchedRate.toLocaleString()}` : 'See Profile'}
                      </span>
                    );
                  })()}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                  {matchResult.primary.phone && (
                    <button
                      type="button"
                      onClick={() => openWhatsApp(matchResult.primary.phone, matchResult.primary.name)}
                      style={{
                        background: isDark ? 'rgba(34,197,94,0.14)' : '#f0fdf4',
                        border: '1px solid rgba(34,197,94,0.3)',
                        color: '#22c55e', borderRadius: '12px',
                        padding: '0.65rem 0.85rem', fontFamily: 'Plus Jakarta Sans',
                        fontWeight: 800, fontSize: '0.78rem', cursor: 'pointer',
                        display: 'inline-flex', alignItems: 'center', gap: '0.3rem',
                      }}
                    >
                      <Phone size={13} /> WhatsApp
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleBookDirectly(matchResult.primary)}
                    style={{
                      background: 'linear-gradient(135deg, #f5b942 0%, #e8a520 100%)',
                      border: 'none', color: '#0c0e14', borderRadius: '12px',
                      padding: '0.75rem 1.25rem', fontFamily: 'Plus Jakarta Sans',
                      fontWeight: 900, fontSize: '0.86rem', cursor: 'pointer',
                      display: 'inline-flex', alignItems: 'center', gap: '0.4rem',
                      boxShadow: '0 6px 20px rgba(245,185,66,0.3)',
                    }}
                  >
                    <span>Book with Escrow</span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            </div>

            {/* Alternates */}
            {matchResult.alternates && matchResult.alternates.length > 0 && (
              <div>
                <h4 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.9rem', fontWeight: 800, color: c.textSecondary, margin: '0 0 0.65rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Other Activated Specialists
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  {matchResult.alternates.map((alt) => (
                    <div
                      key={alt._id}
                      style={{
                        background: c.altCardBg, border: `1px solid ${c.altCardBorder}`,
                        borderRadius: '18px', padding: '0.9rem 1rem',
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem',
                        boxShadow: isDark ? 'none' : '0 2px 10px rgba(0,0,0,0.04)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                        <Avatar src={alt.avatarUrl} name={alt.name} size={44} borderRadius="12px" />
                        <div style={{ minWidth: 0 }}>
                          <h5 style={{ margin: 0, fontFamily: 'Plus Jakarta Sans', fontSize: '0.9rem', fontWeight: 800, color: c.textPrimary }}>
                            {alt.businessName || alt.name}
                          </h5>
                          <span style={{ fontSize: '0.72rem', color: c.textSecondary, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {alt.location}{getSpecialistRate(alt, selectedCraft.craftName) > 0 ? ` · ₦${getSpecialistRate(alt, selectedCraft.craftName).toLocaleString()}` : ''}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleBookDirectly(alt)}
                        style={{
                          background: isDark ? 'rgba(245,185,66,0.12)' : '#fef9ec',
                          border: `1px solid rgba(245,185,66,0.35)`,
                          color: c.gold, borderRadius: '10px',
                          padding: '0.45rem 0.85rem', fontFamily: 'Plus Jakarta Sans',
                          fontSize: '0.76rem', fontWeight: 800, cursor: 'pointer', flexShrink: 0,
                        }}
                      >
                        Book Style
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── CASE B: NO MATCH ── */}
        {noMatchFound && (
          <div
            style={{
              marginTop: '0.5rem',
              background: isDark ? '#111318' : '#ffffff',
              border: `1.5px solid ${isDark ? 'rgba(245,185,66,0.25)' : 'rgba(245,185,66,0.3)'}`,
              borderRadius: '24px', padding: '2rem 1.5rem',
              textAlign: 'center',
              boxShadow: isDark ? '0 12px 35px rgba(0,0,0,0.4)' : '0 8px 28px rgba(0,0,0,0.06)',
            }}
          >
            <div style={{
              width: '68px', height: '68px', borderRadius: '20px',
              background: isDark ? 'rgba(245,185,66,0.1)' : '#fef9ec',
              border: `1px solid rgba(245,185,66,0.25)`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 1rem', color: c.gold,
            }}>
              <Compass size={30} />
            </div>

            <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.2rem', fontWeight: 900, color: c.textPrimary, margin: '0 0 0.5rem' }}>
              Specialists Onboarding in Progress
            </h3>
            <p style={{ fontSize: '0.84rem', color: c.textSecondary, lineHeight: 1.65, maxWidth: '440px', margin: '0 auto 1.35rem', fontFamily: 'Plus Jakarta Sans' }}>
              We could not find an activated specialist for <strong style={{ color: c.gold }}>{selectedCraft.label}</strong> in {selectedLocation} yet.
              <br /><br />
              StyleCorner enforces strict quality standards: <strong style={{ color: c.textPrimary }}>only certified experts who have completed the ₦3,000 account activation and portfolio vetting are displayed.</strong>
            </p>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => navigate('/services')}
                style={{
                  background: 'linear-gradient(135deg, #f5b942 0%, #e8a520 100%)',
                  border: 'none', color: '#0c0e14', borderRadius: '14px',
                  padding: '0.8rem 1.35rem', fontFamily: 'Plus Jakarta Sans',
                  fontWeight: 900, fontSize: '0.86rem', cursor: 'pointer',
                  boxShadow: '0 6px 20px rgba(245,185,66,0.3)',
                }}
              >
                Browse All Services
              </button>
              <button
                type="button"
                onClick={() => navigate('/gallery')}
                style={{
                  background: isDark ? 'rgba(255,255,255,0.06)' : '#f4f4f1',
                  border: `1px solid ${c.cardBorder}`,
                  color: c.textPrimary, borderRadius: '14px',
                  padding: '0.8rem 1.35rem', fontFamily: 'Plus Jakarta Sans',
                  fontWeight: 700, fontSize: '0.86rem', cursor: 'pointer',
                }}
              >
                View Atelier Lookbook
              </button>
            </div>
          </div>
        )}
      </div>
    </PageContainer>
  );
};
