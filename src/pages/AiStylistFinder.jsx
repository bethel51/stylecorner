import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { SEOHead } from '../components/common/SEOHead';
import {
  ArrowRight,
  ArrowLeft,
  Star,
  ShieldCheck,
  MapPin,
  Check,
  RefreshCw,
  Award,
  Zap,
  Phone,
  Home as HomeIcon,
  Store,
  ChevronRight,
  AlertCircle,
  Eye,
  RotateCcw,
  Crown,
  Feather,
  Wand2,
  Lock,
  Wallet,
  CreditCard,
  CheckCircle2,
} from 'lucide-react';
import { PageContainer } from '../components/common/PageContainer';
import { Avatar } from '../components/common/Avatar';
import { StyleCornerLoader, StyleCornerLoadingOverlay } from '../components/common/StyleCornerLoader';
import { CoraIcon } from '../components/common/CoraIcon';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  getSpecialistRate,
  specialistMatchesService,
} from '../utils/serviceCategories';

const SERVICE_OPTIONS = [
  {
    id: 'barber',
    label: 'Barber',
    craftName: 'Barber',
    image: '/images/crafts/barber.jpg',
    accent: '#60a5fa',
    tagline: 'Precision skin fades, sharp line-ups & beard sculpting',
  },
  {
    id: 'hair_braider',
    label: 'Hair Braider & Stylist',
    craftName: 'Hair Braider & Stylist',
    image: '/images/crafts/hair_braider.jpg',
    accent: '#34d399',
    tagline: 'Knotless box braids, goddess braids & twists',
  },
  {
    id: 'nail_tech',
    label: 'Nail Tech',
    craftName: 'Nail Tech',
    image: '/images/crafts/nail_tech.jpg',
    accent: '#e879f9',
    tagline: 'BIAB builder gel, acrylic extensions & 3D nail art',
  },
  {
    id: 'lash_tech',
    label: 'Lash Tech',
    craftName: 'Lash Tech',
    image: '/images/crafts/lash_tech.jpg',
    accent: '#f5b942',
    tagline: 'Classic, hybrid & volume silk lash extensions',
  },
  {
    id: 'makeup_artist',
    label: 'Makeup Artist',
    craftName: 'Makeup Artist',
    image: '/images/crafts/makeup_artist.jpg',
    accent: '#f87171',
    tagline: 'Soft matte glam, bridal beat & sculpted brows',
  },
  {
    id: 'wig_installer',
    label: 'Wig Installer & Revamper',
    craftName: 'Wig Installer & Revamper',
    image: '/images/crafts/wig_installer.jpg',
    accent: '#a78bfa',
    tagline: 'HD lace melting, frontal install & custom revamp',
  },
  {
    id: 'tailor',
    label: 'Tailor',
    craftName: 'Tailor',
    image: '/images/crafts/tailor.jpg',
    accent: '#fb923c',
    tagline: 'Bespoke native & corporate outfits, fittings & alterations',
  },
];

const LOOK_LEVELS = [
  {
    id: 'simple',
    label: 'Simple',
    subtitle: 'Clean & Everyday Minimal',
    desc: 'Neat, natural, and effortless styling tailored for daily confidence and quick upkeep.',
    Icon: Feather,
    accent: '#34d399',
  },
  {
    id: 'attractive',
    label: 'Attractive',
    subtitle: 'Elevated & Standout Finish',
    desc: 'Sharp detailing, camera-ready polish, and sculpted precision made to turn heads.',
    Icon: Wand2,
    accent: '#f5b942',
  },
  {
    id: 'event',
    label: 'Event & Occasion',
    subtitle: 'Wedding, Gala & VIP Glam',
    desc: 'Full luxury execution crafted for weddings, birthdays, photoshoots, and special events.',
    Icon: Crown,
    accent: '#a78bfa',
  },
];

const isStrictlyActivatedExpert = (spec) => {
  if (!spec) return false;
  const isExpertRole = spec.role === 'staff' || spec.role === 'expert';
  const isNotCustomer = spec.role !== 'customer';
  const isActivated = spec.isActivated === true;
  const isVerified = spec.isVerified === true;
  const activationPaidEnough =
    spec.activationAmount === undefined ||
    spec.activationAmount === null ||
    Number(spec.activationAmount) === 0 ||
    Number(spec.activationAmount) >= 3000;
  return isExpertRole && isNotCustomer && isActivated && isVerified && activationPaidEnough;
};

const ASSISTANT_PRICE_NGN = 5200;

export const AiStylistFinder = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, isAuthenticated, updateUser, showToast } = useAuth();
  const { isDark } = useTheme();

  // Joint CORA + AI Matcher 30-day subscription state
  const [subStatus, setSubStatus] = useState(() => {
    const sub = user?.assistantSubscription || {};
    const expMs = sub.expiresAt ? new Date(sub.expiresAt).getTime() : 0;
    const active = Boolean(sub.active && expMs > Date.now());
    const wasPrev = Boolean(sub.startedAt || sub.expiresAt || sub.deactivatedAt || sub.lastReference);
    return {
      active,
      expired: !active && wasPrev,
      priceNgn: ASSISTANT_PRICE_NGN,
      expiresAt: sub.expiresAt || null,
      daysRemaining: active ? Math.max(1, Math.ceil((expMs - Date.now()) / (1000 * 60 * 60 * 24))) : 0,
    };
  });
  const [checkingSub, setCheckingSub] = useState(Boolean(isAuthenticated));
  const [subscribing, setSubscribing] = useState(false);
  const [unlockOverlay, setUnlockOverlay] = useState(false);

  const syncSubscription = React.useCallback(async () => {
    if (!isAuthenticated) {
      setSubStatus((prev) => ({ ...prev, active: false, daysRemaining: 0 }));
      setCheckingSub(false);
      return;
    }
    try {
      const data = await api.getAssistantStatus();
      if (data) {
        setSubStatus(data);
        if (user && user.assistantSubscription?.active !== data.active) {
          updateUser?.({
            ...user,
            assistantSubscription: {
              ...(user.assistantSubscription || {}),
              active: data.active,
              expiresAt: data.expiresAt,
              deactivatedAt: data.deactivatedAt,
            },
          });
        }
      }
    } catch (_) {
      // keep local state silently
    } finally {
      setCheckingSub(false);
    }
  }, [isAuthenticated, user, updateUser]);

  useEffect(() => {
    syncSubscription();
  }, [isAuthenticated]);

  // Immediate deactivation watch when 30 days end
  useEffect(() => {
    if (!subStatus.active || !subStatus.expiresAt) return undefined;
    const remainingMs = new Date(subStatus.expiresAt).getTime() - Date.now();
    if (remainingMs <= 0) {
      setSubStatus((prev) => ({ ...prev, active: false, expired: true, daysRemaining: 0 }));
      return undefined;
    }
    const timer = window.setTimeout(() => {
      syncSubscription();
    }, Math.min(remainingMs + 1000, 6 * 60 * 60 * 1000));
    return () => window.clearTimeout(timer);
  }, [subStatus.active, subStatus.expiresAt, syncSubscription]);

  const availableWallet = Number(user?.walletBalance ?? 0);
  const canPayWallet = availableWallet >= ASSISTANT_PRICE_NGN;

  const activateWithPaystack = async () => {
    if (subscribing) return;
    setSubscribing(true);
    try {
      const config = await api.getPaystackConfig();
      const pKey = config.publicKey;
      if (!window.PaystackPop || !pKey) {
        showToast?.('Paystack checkout is loading. Please try again in a moment.', 'error');
        setSubscribing(false);
        return;
      }
      const handler = window.PaystackPop.setup({
        key: pKey,
        email: user?.email || 'member@stylecorner.world',
        amount: ASSISTANT_PRICE_NGN * 100,
        currency: 'NGN',
        ref: `CORA5200-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        metadata: {
          plan: 'monthly_5200_ngn',
          price_ngn: ASSISTANT_PRICE_NGN,
          source: 'ai_matcher',
        },
        callback: (response) => {
          (async () => {
            try {
              setUnlockOverlay(true);
              const res = await api.subscribeAssistant(response.reference, 'paystack');
              if (res?.status) setSubStatus(res.status);
              if (res?.user && updateUser) updateUser(res.user);
              await new Promise((r) => setTimeout(r, 1300));
              showToast?.('CORA + AI Matcher unlocked for 30 days (₦5,200/mo)!', 'success');
            } catch (err) {
              showToast?.(err.message || 'Could not verify CORA subscription payment.', 'error');
            } finally {
              setUnlockOverlay(false);
              setSubscribing(false);
            }
          })();
        },
        onClose: () => setSubscribing(false),
      });
      handler.openIframe();
    } catch (err) {
      showToast?.(err.message || 'Could not launch Paystack checkout.', 'error');
      setSubscribing(false);
    }
  };

  const activateWithWallet = async () => {
    if (subscribing) return;
    setSubscribing(true);
    try {
      setUnlockOverlay(true);
      const res = await api.subscribeAssistant('', 'wallet');
      if (res?.status) setSubStatus(res.status);
      if (res?.user && updateUser) updateUser(res.user);
      await new Promise((r) => setTimeout(r, 1300));
      showToast?.('CORA + AI Matcher unlocked via Wallet (₦5,200) for 30 days!', 'success');
    } catch (err) {
      showToast?.(err.message || 'Could not activate from wallet.', 'error');
    } finally {
      setUnlockOverlay(false);
      setSubscribing(false);
    }
  };

  // Simulation stages: 'q1' | 'q2' | 'q3' | 'simulating' | 'results'
  const [stage, setStage] = useState('q1');
  const [selectedService, setSelectedService] = useState(null);
  const [selectedLevel, setSelectedLevel] = useState(null);
  const [serviceMode, setServiceMode] = useState('salon');
  const [selectedState, setSelectedState] = useState(user?.coraPreferences?.preferredArea || user?.state || '');
  const [selectedLocation, setSelectedLocation] = useState('');
  const [customNote, setCustomNote] = useState(searchParams.get('q') || '');

  // Simulation progress & match states
  const [simStep, setSimStep] = useState(0);
  const [matchResult, setMatchResult] = useState(null);
  const [noMatchFound, setNoMatchFound] = useState(false);

  // Inject CSS keyframes once
  useEffect(() => {
    const id = 'sc-ai-sim-styles';
    if (!document.getElementById(id)) {
      const style = document.createElement('style');
      style.id = id;
      style.textContent = `
        @keyframes scAiFadeSlide {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `;
      document.head.appendChild(style);
    }
  }, []);

  const simSteps = [
    `Scanning activated specialists for ${selectedService?.label || 'your service'}...`,
    'Verifying ₦3,000 account activation & verified status...',
    'Filtering out unactivated accounts & mismatched crafts...',
    `Ranking best match for "${selectedLevel?.label || 'custom'}" level...`,
  ];

  // Theme-aware tokens
  const c = {
    cardBg: isDark ? '#141724' : '#ffffff',
    cardBorder: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)',
    innerBg: isDark ? '#0e111a' : '#f8fafc',
    textPrimary: isDark ? '#ffffff' : '#0F172A',
    textSecondary: isDark ? '#94a3b8' : '#64748b',
    textMuted: isDark ? '#64748b' : '#94a3b8',
    gold: '#f5b942',
    goldText: isDark ? '#f5b942' : '#b47806',
    goldSoft: isDark ? 'rgba(245,185,66,0.12)' : 'rgba(245,185,66,0.16)',
    divider: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)',
  };

  const handleRestart = () => {
    setStage('q1');
    setSelectedService(null);
    setSelectedLevel(null);
    setMatchResult(null);
    setNoMatchFound(false);
    setSimStep(0);
  };

  const handlePickService = (svc) => {
    setSelectedService(svc);
    setMatchResult(null);
    setNoMatchFound(false);
    setTimeout(() => setStage('q2'), 160);
  };

  const handlePickLevel = (lvl) => {
    setSelectedLevel(lvl);
    setMatchResult(null);
    setNoMatchFound(false);
    setTimeout(() => setStage('q3'), 160);
  };

  const scoreExpertForLevelAndLocation = (spec, svc, lvl, locText, stateText = '') => {
    let score = 84;
    const staffState = (spec.state || '').toLowerCase();
    const staffLoc = [spec.lga, spec.state, spec.location, spec.businessAddress, spec.address]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    const stateLower = (stateText || '').trim().toLowerCase();
    const locLower = (locText || '').trim().toLowerCase();

    if (stateLower) {
      const stateTokens = stateLower.split(/[\s,/()-]+/).filter((t) => t.length >= 2 && t !== 'state' && t !== 'fct');
      const matchesExactState =
        (staffState && (staffState === stateLower || staffState.includes(stateLower) || stateLower.includes(staffState))) ||
        (stateTokens.length > 0 && stateTokens.some((tok) => staffState.includes(tok) || staffLoc.includes(tok)));
      if (matchesExactState) {
        score += 8;
      }
    }

    if (locLower && !locLower.startsWith('any area')) {
      const areaTokens = locLower.split(/[\s,/()]+/).filter((t) => t.length >= 3);
      const matchedAreaCount = areaTokens.filter((tok) => staffLoc.includes(tok)).length;
      if (matchedAreaCount > 0) {
        score += Math.min(8, matchedAreaCount * 5);
      }
    }

    const portfolioCount = Array.isArray(spec.portfolio) ? spec.portfolio.length : 0;
    const hasBio = Boolean((spec.bio || '').trim());
    const hasCustomPrice = getSpecialistRate(spec, svc.craftName) > 0;

    if (lvl?.id === 'event') {
      if (portfolioCount >= 2) score += 5;
      else if (portfolioCount >= 1) score += 3;
      if (hasBio) score += 2;
    } else if (lvl?.id === 'attractive') {
      if (portfolioCount >= 1) score += 4;
      if (hasCustomPrice) score += 2;
    } else {
      if (hasCustomPrice) score += 3;
      if (portfolioCount >= 1) score += 2;
    }

    return Math.min(99, score);
  };

  const runMatchSimulation = async () => {
    if (!isAuthenticated || !subStatus.active) {
      showToast?.('Please activate your CORA + AI Matcher plan (₦5,200/mo) to run matches.', 'info');
      return;
    }
    if (!selectedService || !selectedLevel) {
      setStage('q1');
      return;
    }

    setStage('simulating');
    setSimStep(0);
    setMatchResult(null);
    setNoMatchFound(false);

    const simStartTime = Date.now();
    const stepInterval = setInterval(() => {
      setSimStep((prev) => (prev < simSteps.length - 1 ? prev + 1 : prev));
    }, 410);

    try {
      const cleanState = selectedState.trim();
      const cleanArea = selectedLocation.trim();
      const queryPayload = [
        selectedService.craftName,
        `Level: ${selectedLevel.label} (${selectedLevel.subtitle})`,
        serviceMode === 'home' ? 'VIP Home Service' : 'In-Salon Visit',
        cleanState ? `State: ${cleanState}` : '',
        cleanArea,
        customNote.trim(),
      ]
        .filter(Boolean)
        .join(' · ');

      let subscriptionError = null;
      const [aiData, allUsers] = await Promise.all([
        api
          .matchAiSpecialist(queryPayload, selectedService.craftName, selectedLevel.label, {
            state: cleanState,
            location: [cleanArea, cleanState].filter(Boolean).join(', '),
            address: cleanArea,
          })
          .catch((err) => {
            if (err?.subscriptionRequired || err?.status === 403 || err?.status === 401) {
              subscriptionError = err;
            }
            return null;
          }),
        api.getSpecialists().catch(() => []),
      ]);

      if (subscriptionError) {
        clearInterval(stepInterval);
        if (subscriptionError.assistantStatus) {
          setSubStatus(subscriptionError.assistantStatus);
        } else {
          setSubStatus((prev) => ({ ...prev, active: false, expired: true }));
        }
        showToast?.(subscriptionError.message || 'CORA subscription required for AI Matcher.', 'error');
        setStage('q1');
        return;
      }

      // Smooth 1.7-second (1700ms) simulation duration (1.6s–2.0s window)
      const elapsed = Date.now() - simStartTime;
      const remainingMs = Math.max(0, 1700 - elapsed);
      if (remainingMs > 0) {
        await new Promise((r) => setTimeout(r, remainingMs));
      }
      clearInterval(stepInterval);

      // STRICT FILTER 1: Only ₦3,000-activated & verified experts (NEVER unactivated or customers)
      const activatedExperts = Array.isArray(allUsers)
        ? allUsers.filter(isStrictlyActivatedExpert)
        : [];

      // STRICT FILTER 2: Must specifically render the user's chosen service
      const craftMatchedExperts = activatedExperts.filter((spec) =>
        specialistMatchesService(spec, selectedService.craftName)
      );

      // Map + rank candidates accurately
      const ranked = craftMatchedExperts
        .map((spec) => {
          const score = scoreExpertForLevelAndLocation(spec, selectedService, selectedLevel, selectedLocation, selectedState);
          const fullName = `${spec.firstname || ''} ${spec.lastname || ''}`.trim() || 'Verified Specialist';
          const rawAddr = spec.businessAddress || spec.address || spec.location || '';
          const locDisplay = rawAddr
            ? (spec.state && !rawAddr.toLowerCase().includes(spec.state.toLowerCase()) ? `${rawAddr}, ${spec.state}` : rawAddr)
            : ([spec.lga, spec.state].filter(Boolean).join(', ') || 'Studio Address Provided');
          const specsDisplay =
            Array.isArray(spec.specialties) && spec.specialties.length > 0
              ? spec.specialties.join(', ')
              : spec.title || selectedService.craftName;

          return {
            _id: spec._id,
            id: spec._id,
            name: fullName,
            businessName: spec.businessName || '',
            firstname: spec.firstname,
            lastname: spec.lastname || '',
            title: spec.title || selectedService.craftName,
            phone: spec.phone || '',
            avatarUrl: spec.avatarUrl || '',
            state: spec.state || '',
            location: locDisplay,
            businessAddress: spec.businessAddress || locDisplay,
            services: Array.isArray(spec.services) ? spec.services : [],
            specialties: specsDisplay,
            portfolio: Array.isArray(spec.portfolio) ? spec.portfolio : [],
            rating: spec.rating || 5.0,
            reviewsCount: spec.reviewsCount || 0,
            matchScore: score,
            isActivated: true,
            isVerified: true,
            rationale: `${spec.businessName || fullName} is a ${score}% precision match for ${selectedService.label} (${selectedLevel.label}). Confirmed ₦3,000 account activation and verified specialist in ${specsDisplay}${locDisplay ? ` (${locDisplay})` : ''}.`,
          };
        })
        .sort((a, b) => b.matchScore - a.matchScore);

      // Only trust backend aiData.match if it ALSO passes strict activation + service check and matches an activated specialist
      let primary = ranked[0] || null;
      let alternates = ranked.slice(1, 4);

      if (!primary && aiData?.available && aiData?.match) {
        const candidate = aiData.match;
        const candidateActivated = candidate.isActivated === true && candidate.isVerified === true;
        const candidateCraftOk = specialistMatchesService(candidate, selectedService.craftName);
        if (candidateActivated && candidateCraftOk) {
          primary = candidate;
          alternates = (aiData.alternates || []).filter(
            (alt) => alt.isActivated === true && alt.isVerified === true && specialistMatchesService(alt, selectedService.craftName)
          );
        }
      }

      if (primary) {
        setMatchResult({ primary, alternates });
        setNoMatchFound(false);
      } else {
        setMatchResult(null);
        setNoMatchFound(true);
      }

      setStage('results');
    } catch (err) {
      clearInterval(stepInterval);
      showToast?.('Could not complete AI matching. Please try again.', 'error');
      setStage('q3');
    }
  };

  const handleBookDirectly = (stylist) => {
    const rate = getSpecialistRate(stylist, selectedService?.craftName || '');
    const combinedPreferredLoc = [selectedLocation.trim(), selectedState.trim()].filter(Boolean).join(', ');
    const params = new URLSearchParams({
      stylist: stylist.name,
      stylistId: stylist._id || stylist.id,
      service: selectedService?.craftName || '',
      location:
        combinedPreferredLoc
          ? `${combinedPreferredLoc} (${serviceMode === 'home' ? 'VIP Home Service' : 'In-Salon'})`
          : serviceMode === 'home'
            ? 'At-Home VIP Service'
            : 'In-Salon Studio',
    });
    if (rate > 0) params.set('price', String(rate));
    navigate(`/booking?${params.toString()}`);
  };

  const openWhatsApp = (phone, name) => {
    if (!phone) {
      showToast?.('Specialist has not added a WhatsApp contact yet.', 'info');
      return;
    }
    const clean = phone.replace(/[^0-9]/g, '');
    const intl = clean.startsWith('0') ? '234' + clean.slice(1) : clean;
    const msg = encodeURIComponent(
      `Hello ${name}, I was matched with you on StyleCorner AI Concierge for ${selectedService?.label} (${selectedLevel?.label} style).`
    );
    window.open(`https://wa.me/${intl}?text=${msg}`, '_blank');
  };

  const stepNumber = stage === 'q1' ? 1 : stage === 'q2' ? 2 : 3;
  const progressPct = stage === 'q1' ? 33 : stage === 'q2' ? 66 : 100;

  return (
    <PageContainer title="AI Style Concierge" showBack={true}>
      <SEOHead
        title="AI Style Concierge — Guided Specialist Matcher | StyleCorner"
        description="Answer quick questions to match with ₦3,000-activated, verified experts for Barbering, Braids, Nails, Lashes, Makeup, Wig Installation, or Tailoring."
        canonicalPath="/ai-matcher"
      />

      <div
        style={{
          maxWidth: '640px',
          width: '100%',
          margin: '0 auto',
          paddingBottom: 'calc(var(--bottom-nav-height, 66px) + env(safe-area-inset-bottom, 20px) + 3rem)',
          boxSizing: 'border-box',
        }}
      >
        {/* ── CONCIERGE TOP BAR & PROGRESS ── */}
        <div
          style={{
            background: c.cardBg,
            border: `1px solid ${c.cardBorder}`,
            borderRadius: '22px',
            padding: '1.1rem 1.2rem',
            marginBottom: '1rem',
            boxShadow: isDark ? '0 10px 28px rgba(0,0,0,0.35)' : '0 4px 18px rgba(15,23,42,0.06)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
              <CoraIcon
                size={42}
                radius="13px"
                border="1.5px solid rgba(245, 185, 66, 0.6)"
                style={{ boxShadow: '0 4px 12px rgba(245, 185, 66, 0.28)' }}
              />
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                  <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.96rem', fontWeight: 900, color: c.textPrimary }}>
                    CORA AI Concierge Matcher
                  </span>
                  {subStatus.active && (
                    <span
                      style={{
                        fontSize: '0.62rem',
                        fontWeight: 800,
                        padding: '2px 7px',
                        borderRadius: '999px',
                        background: 'rgba(16,185,129,0.14)',
                        color: isDark ? '#34d399' : '#047857',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '3px',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      <CheckCircle2 size={10} />
                      {subStatus.daysRemaining}d left
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '0.72rem', color: c.textSecondary, fontWeight: 600 }}>
                  {!isAuthenticated || !subStatus.active
                    ? 'Included in CORA ₦5,200/mo Plan · Auto-pauses after 30 days'
                    : stage === 'simulating'
                      ? 'CORA is matching activated specialists…'
                      : stage === 'results'
                        ? 'CORA Activated Match Ready'
                        : `Question ${stepNumber} of 3 · ₦3,000-Activated Experts Only`}
                </div>
              </div>
            </div>

            {(selectedService || stage !== 'q1') && (
              <button
                type="button"
                onClick={handleRestart}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  background: c.innerBg,
                  border: `1px solid ${c.cardBorder}`,
                  borderRadius: '50px',
                  padding: '0.38rem 0.75rem',
                  color: c.textSecondary,
                  fontSize: '0.74rem',
                  fontFamily: 'Plus Jakarta Sans',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <RotateCcw size={13} /> Reset
              </button>
            )}
          </div>

          {/* Smooth Progress Bar */}
          <div style={{ height: '6px', borderRadius: '999px', background: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)', overflow: 'hidden' }}>
            <div
              style={{
                width: `${progressPct}%`,
                height: '100%',
                borderRadius: '999px',
                background: 'linear-gradient(90deg, #f5b942 0%, #e8a520 100%)',
                transition: 'width 0.35s ease',
              }}
            />
          </div>

          {/* Interactive Answered Trail Pills */}
          {(selectedService || selectedLevel) && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginTop: '0.8rem' }}>
              {selectedService && (
                <button
                  type="button"
                  onClick={() => setStage('q1')}
                  style={{
                    background: c.goldSoft,
                    border: '1px solid rgba(245, 185, 66, 0.35)',
                    color: c.goldText,
                    borderRadius: '50px',
                    padding: '0.24rem 0.7rem',
                    fontSize: '0.72rem',
                    fontFamily: 'Plus Jakarta Sans',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                  }}
                >
                  <Check size={12} /> Service: {selectedService.label}
                </button>
              )}
              {selectedLevel && (
                <button
                  type="button"
                  onClick={() => setStage('q2')}
                  style={{
                    background: isDark ? 'rgba(167, 139, 250, 0.14)' : 'rgba(139, 92, 246, 0.1)',
                    border: '1px solid rgba(167, 139, 250, 0.35)',
                    color: isDark ? '#c4b5fd' : '#6d28d9',
                    borderRadius: '50px',
                    padding: '0.24rem 0.7rem',
                    fontSize: '0.72rem',
                    fontFamily: 'Plus Jakarta Sans',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                  }}
                >
                  <Check size={12} /> Level: {selectedLevel.label}
                </button>
              )}
            </div>
          )}
        </div>

        {/* ══════════════════════════════════════════════
            SUBSCRIPTION GATE: CORA + AI MATCHER (₦5,200/mo)
        ══════════════════════════════════════════════ */}
        {checkingSub ? (
          <div
            style={{
              background: c.cardBg,
              border: `1px solid ${c.cardBorder}`,
              borderRadius: '22px',
              padding: '2rem 1rem',
            }}
          >
            <StyleCornerLoader size="md" label="StyleCorner" sublabel="Verifying CORA + AI Matcher Pass..." inline />
          </div>
        ) : !isAuthenticated || !subStatus.active ? (
          <div
            style={{
              background: c.cardBg,
              border: subStatus.expired ? '1.5px solid rgba(239,68,68,0.4)' : `1.5px solid rgba(245,185,66,0.4)`,
              borderRadius: '24px',
              padding: '1.5rem 1.25rem',
              animation: 'scAiFadeSlide 0.25s ease',
              boxShadow: isDark ? '0 14px 36px rgba(0,0,0,0.4)' : '0 8px 26px rgba(15,23,42,0.06)',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
              <CoraIcon size={54} radius="16px" border="2px solid rgba(245,185,66,0.6)" />
              <div style={{ minWidth: 0, flex: 1 }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.28rem',
                    fontSize: '0.66rem',
                    fontWeight: 800,
                    padding: '3px 9px',
                    borderRadius: '999px',
                    background: subStatus.expired ? 'rgba(239,68,68,0.14)' : c.goldSoft,
                    color: subStatus.expired ? '#ef4444' : c.goldText,
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    marginBottom: '0.3rem',
                  }}
                >
                  <Lock size={11} />
                  {subStatus.expired ? '30-Day Plan Expired' : 'CORA + AI Matcher Pass'}
                </span>
                <h2 style={{ margin: 0, fontFamily: 'Plus Jakarta Sans', fontSize: '1.12rem', fontWeight: 900, color: c.textPrimary, lineHeight: 1.25 }}>
                  {subStatus.expired
                    ? 'Your 30-day CORA & AI Matcher plan has ended'
                    : 'Unlock CORA Concierge + AI Specialist Matcher'}
                </h2>
              </div>
            </div>

            <p style={{ margin: 0, fontSize: '0.82rem', color: c.textSecondary, lineHeight: 1.5 }}>
              {subStatus.expired
                ? 'CORA & AI Specialist Matcher automatically pause after 30 days until renewed. Renew for ₦5,200/month to re-activate smart specialist matching, preference memory & CORA Chat together.'
                : 'AI Specialist Matcher works directly inside your CORA ₦5,200/mo plan — unlock precision craft & location matching, real-rating rankings, preference memory, and full CORA Concierge Chat for 30 days.'}
            </p>

            <div
              style={{
                background: c.innerBg,
                border: `1px solid ${c.cardBorder}`,
                borderRadius: '16px',
                padding: '0.85rem 0.95rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.42rem',
              }}
            >
              {[
                'Full 30-day access to BOTH AI Specialist Matcher & CORA Chat',
                'Matches verified ₦3,000-activated pros using your area & preferences',
                'Auto-deactivates cleanly after 30 days unless you renew (₦5,200/mo)',
              ].map((line) => (
                <div key={line} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.45rem', fontSize: '0.76rem', color: c.textSecondary, lineHeight: 1.4 }}>
                  <CheckCircle2 size={14} color={c.gold} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>{line}</span>
                </div>
              ))}
            </div>

            {!isAuthenticated ? (
              <button
                type="button"
                onClick={() => navigate('/login?redirect=/ai-matcher')}
                style={{
                  minHeight: '46px',
                  width: '100%',
                  borderRadius: '14px',
                  border: 'none',
                  background: 'linear-gradient(135deg, #f5b942 0%, #d99b1e 100%)',
                  color: '#0f172a',
                  fontFamily: 'Plus Jakarta Sans',
                  fontWeight: 900,
                  fontSize: '0.88rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  touchAction: 'manipulation',
                }}
              >
                <Lock size={15} />
                <span>Sign In to Subscribe (₦5,200/mo)</span>
              </button>
            ) : (
              <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
                {canPayWallet && (
                  <button
                    type="button"
                    disabled={subscribing}
                    onClick={activateWithWallet}
                    style={{
                      flex: '1 1 170px',
                      minHeight: '46px',
                      padding: '0.65rem 1rem',
                      borderRadius: '14px',
                      border: '1px solid rgba(245,185,66,0.5)',
                      background: c.goldSoft,
                      color: c.textPrimary,
                      fontFamily: 'Plus Jakarta Sans',
                      fontWeight: 800,
                      fontSize: '0.82rem',
                      cursor: subscribing ? 'wait' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.4rem',
                      touchAction: 'manipulation',
                    }}
                  >
                    <Wallet size={15} color={c.gold} />
                    <span>Pay via Wallet (₦{availableWallet.toLocaleString()})</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={subscribing}
                  onClick={activateWithPaystack}
                  style={{
                    flex: '1 1 185px',
                    minHeight: '46px',
                    padding: '0.65rem 1.05rem',
                    borderRadius: '14px',
                    border: 'none',
                    background: subStatus.expired
                      ? 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)'
                      : 'linear-gradient(135deg, #f5b942 0%, #d99b1e 100%)',
                    color: subStatus.expired ? '#ffffff' : '#0f172a',
                    fontFamily: 'Plus Jakarta Sans',
                    fontWeight: 900,
                    fontSize: '0.84rem',
                    cursor: subscribing ? 'wait' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.42rem',
                    touchAction: 'manipulation',
                  }}
                >
                  <CreditCard size={15} />
                  <span>
                    {subscribing
                      ? 'Activating...'
                      : subStatus.expired
                        ? 'Renew via Paystack (₦5,200)'
                        : 'Unlock via Paystack (₦5,200/mo)'}
                  </span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
        {/* ══════════════════════════════════════════════
            QUESTION 1: WHICH SERVICE DO YOU WANT?
        ══════════════════════════════════════════════ */}
        {stage === 'q1' && (
          <div
            style={{
              background: c.cardBg,
              border: `1px solid ${c.cardBorder}`,
              borderRadius: '24px',
              padding: '1.35rem',
              animation: 'scAiFadeSlide 0.25s ease',
              boxShadow: isDark ? 'none' : '0 4px 20px rgba(15,23,42,0.05)',
            }}
          >
            <span style={{ fontSize: '0.72rem', fontWeight: 800, color: c.goldText, fontFamily: 'Plus Jakarta Sans', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              Question 1
            </span>
            <h2 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.25rem', fontWeight: 900, color: c.textPrimary, margin: '0.25rem 0 0.35rem', lineHeight: 1.25 }}>
              Which of the services do you want to book?
            </h2>
            <p style={{ fontSize: '0.8rem', color: c.textSecondary, margin: '0 0 1.1rem', lineHeight: 1.45 }}>
              Tap your desired service below to continue — we only match experts who provide this service and have completed their ₦3,000 activation.
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.65rem' }}>
              {SERVICE_OPTIONS.map((svc) => {
                const active = selectedService?.id === svc.id;
                return (
                  <button
                    key={svc.id}
                    type="button"
                    onClick={() => handlePickService(svc)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.85rem',
                      padding: '0.75rem 0.9rem',
                      borderRadius: '18px',
                      background: active ? c.goldSoft : c.innerBg,
                      border: active ? `2px solid ${svc.accent}` : `1px solid ${c.cardBorder}`,
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'all 0.16s ease',
                      boxShadow: active ? `0 6px 20px ${svc.accent}22` : 'none',
                    }}
                  >
                    <div
                      style={{
                        width: '58px',
                        height: '58px',
                        borderRadius: '14px',
                        overflow: 'hidden',
                        flexShrink: 0,
                        border: `1.5px solid ${svc.accent}55`,
                        background: '#FAF6EF',
                      }}
                    >
                      <img src={svc.image} alt={svc.label} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.96rem', fontWeight: 800, color: c.textPrimary, marginBottom: '0.15rem' }}>
                        {svc.label}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: c.textSecondary, lineHeight: 1.35 }}>
                        {svc.tagline}
                      </div>
                    </div>
                    <div
                      style={{
                        width: '30px',
                        height: '30px',
                        borderRadius: '50%',
                        background: active ? svc.accent : (isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)'),
                        color: active ? '#0c0e14' : c.textSecondary,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <ChevronRight size={16} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════
            QUESTION 2: WHAT LEVEL / OCCASION?
        ══════════════════════════════════════════════ */}
        {stage === 'q2' && selectedService && (
          <div
            style={{
              background: c.cardBg,
              border: `1px solid ${c.cardBorder}`,
              borderRadius: '24px',
              padding: '1.35rem',
              animation: 'scAiFadeSlide 0.25s ease',
              boxShadow: isDark ? 'none' : '0 4px 20px rgba(15,23,42,0.05)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, color: c.goldText, fontFamily: 'Plus Jakarta Sans', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                Question 2
              </span>
              <button
                type="button"
                onClick={() => setStage('q1')}
                style={{ background: 'none', border: 'none', color: c.textSecondary, fontSize: '0.76rem', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
              >
                <ArrowLeft size={13} /> Change Service
              </button>
            </div>

            <h2 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.25rem', fontWeight: 900, color: c.textPrimary, margin: '0.25rem 0 0.35rem', lineHeight: 1.25 }}>
              What level of {selectedService.label} finish do you want?
            </h2>
            <p style={{ fontSize: '0.8rem', color: c.textSecondary, margin: '0 0 1.1rem', lineHeight: 1.45 }}>
              Choose your look tier — simple daily elegance, attractive standout glow, or full event & occasion glam.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
              {LOOK_LEVELS.map((lvl) => {
                const active = selectedLevel?.id === lvl.id;
                const IconComp = lvl.Icon;
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => handlePickLevel(lvl)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.9rem',
                      padding: '0.95rem 1rem',
                      borderRadius: '18px',
                      background: active ? `${lvl.accent}18` : c.innerBg,
                      border: active ? `2px solid ${lvl.accent}` : `1px solid ${c.cardBorder}`,
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'all 0.16s ease',
                    }}
                  >
                    <div
                      style={{
                        width: '46px',
                        height: '46px',
                        borderRadius: '14px',
                        background: `${lvl.accent}20`,
                        border: `1px solid ${lvl.accent}44`,
                        color: lvl.accent,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <IconComp size={22} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '0.18rem' }}>
                        <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1rem', fontWeight: 900, color: c.textPrimary }}>
                          {lvl.label}
                        </span>
                        <span
                          style={{
                            fontSize: '0.68rem',
                            fontWeight: 800,
                            color: lvl.accent,
                            background: `${lvl.accent}18`,
                            padding: '0.12rem 0.5rem',
                            borderRadius: '50px',
                          }}
                        >
                          {lvl.subtitle}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.76rem', color: c.textSecondary, lineHeight: 1.4 }}>
                        {lvl.desc}
                      </div>
                    </div>
                    <ChevronRight size={18} color={active ? lvl.accent : c.textMuted} />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════
            QUESTION 3: MODE, LOCATION & OPTIONAL NOTE
        ══════════════════════════════════════════════ */}
        {stage === 'q3' && selectedService && selectedLevel && (
          <div
            style={{
              background: c.cardBg,
              border: `1px solid ${c.cardBorder}`,
              borderRadius: '24px',
              padding: '1.35rem',
              animation: 'scAiFadeSlide 0.25s ease',
              boxShadow: isDark ? 'none' : '0 4px 20px rgba(15,23,42,0.05)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, color: c.goldText, fontFamily: 'Plus Jakarta Sans', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                Question 3
              </span>
              <button
                type="button"
                onClick={() => setStage('q2')}
                style={{ background: 'none', border: 'none', color: c.textSecondary, fontSize: '0.76rem', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
              >
                <ArrowLeft size={13} /> Change Level
              </button>
            </div>

            <h2 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.22rem', fontWeight: 900, color: c.textPrimary, margin: '0.25rem 0 0.35rem', lineHeight: 1.25 }}>
              Where should we match your {selectedService.label} expert?
            </h2>
            <p style={{ fontSize: '0.8rem', color: c.textSecondary, margin: '0 0 1.1rem', lineHeight: 1.45 }}>
              Pick your preferred session mode and area, then start matching.
            </p>

            {/* Session Mode */}
            <div style={{ marginBottom: '1rem' }}>
              <span style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: c.textSecondary, marginBottom: '0.45rem' }}>
                Session Mode
              </span>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.55rem' }}>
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
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.4rem',
                        padding: '0.8rem 0.5rem',
                        borderRadius: '14px',
                        background: active ? c.gold : c.innerBg,
                        color: active ? '#0c0e14' : c.textSecondary,
                        border: active ? `1.5px solid ${c.gold}` : `1px solid ${c.cardBorder}`,
                        fontFamily: 'Plus Jakarta Sans',
                        fontSize: '0.82rem',
                        fontWeight: 900,
                        cursor: 'pointer',
                      }}
                    >
                      <Icon size={16} />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Manual State & Area / Address Inputs */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem', marginBottom: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: c.textSecondary, marginBottom: '0.45rem' }}>
                  Your State (Optional)
                </label>
                <div style={{ position: 'relative' }}>
                  <MapPin size={15} style={{ position: 'absolute', left: '0.9rem', top: '50%', transform: 'translateY(-50%)', color: c.gold, pointerEvents: 'none' }} />
                  <input
                    type="text"
                    value={selectedState}
                    onChange={(e) => setSelectedState(e.target.value)}
                    placeholder="e.g. Lagos, Oyo, Abuja"
                    style={{
                      width: '100%',
                      background: c.innerBg,
                      border: `1.5px solid ${c.cardBorder}`,
                      borderRadius: '14px',
                      padding: '0.82rem 1rem 0.82rem 2.4rem',
                      color: c.textPrimary,
                      fontFamily: 'Plus Jakarta Sans',
                      fontSize: '15px',
                      fontWeight: 600,
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: c.textSecondary, marginBottom: '0.45rem' }}>
                  Area / Street Address (Optional)
                </label>
                <div style={{ position: 'relative' }}>
                  <MapPin size={15} style={{ position: 'absolute', left: '0.9rem', top: '50%', transform: 'translateY(-50%)', color: c.gold, pointerEvents: 'none' }} />
                  <input
                    type="text"
                    value={selectedLocation}
                    onChange={(e) => setSelectedLocation(e.target.value)}
                    placeholder="e.g. Ikeja, Lekki, Allen Avenue"
                    style={{
                      width: '100%',
                      background: c.innerBg,
                      border: `1.5px solid ${c.cardBorder}`,
                      borderRadius: '14px',
                      padding: '0.82rem 1rem 0.82rem 2.4rem',
                      color: c.textPrimary,
                      fontFamily: 'Plus Jakarta Sans',
                      fontSize: '15px',
                      fontWeight: 600,
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Optional Note */}
            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: c.textSecondary, marginBottom: '0.45rem' }}>
                Extra Style Note (Optional)
              </label>
              <input
                type="text"
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                placeholder={`e.g. ${selectedLevel.label} ${selectedService.label} look for Saturday...`}
                style={{
                  width: '100%',
                  background: c.innerBg,
                  border: `1.5px solid ${c.cardBorder}`,
                  borderRadius: '14px',
                  padding: '0.82rem 0.95rem',
                  color: c.textPrimary,
                  fontFamily: 'Plus Jakarta Sans',
                  fontSize: '15px',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            <button
              type="button"
              onClick={runMatchSimulation}
              style={{
                width: '100%',
                minHeight: '54px',
                borderRadius: '16px',
                border: 'none',
                background: 'linear-gradient(135deg, #f5b942 0%, #e0a32d 100%)',
                color: '#0c0e14',
                fontFamily: 'Plus Jakarta Sans',
                fontSize: '0.98rem',
                fontWeight: 900,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                boxShadow: '0 10px 26px rgba(245, 185, 66, 0.34)',
              }}
            >
              <CoraIcon size={20} radius="6px" />
              <span>Find Activated {selectedService.label} Experts</span>
              <ArrowRight size={18} />
            </button>
          </div>
        )}

        {/* ══════════════════════════════════════════════
            SIMULATING RADAR STAGE
        ══════════════════════════════════════════════ */}
        {stage === 'simulating' && (
          <div
            style={{
              padding: '2.5rem 1.5rem',
              borderRadius: '24px',
              background: c.cardBg,
              border: '1.5px solid rgba(245,185,66,0.35)',
              textAlign: 'center',
              animation: 'scAiFadeSlide 0.25s ease',
              boxShadow: isDark ? '0 16px 40px rgba(0,0,0,0.45)' : '0 8px 28px rgba(245,185,66,0.12)',
            }}
          >
            <StyleCornerLoader
              size="lg"
              label="StyleCorner"
              sublabel={simSteps[simStep]}
              showBar={true}
              durationMs={1700}
              inline
            />

            <p style={{ margin: '1rem 0 0', fontSize: '0.76rem', color: c.textSecondary, fontFamily: 'Plus Jakarta Sans' }}>
              Checking service match ({selectedService?.label}) · Enforcing ₦3,000 activation check
            </p>

            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.4rem', marginTop: '0.9rem' }}>
              {simSteps.map((_, i) => (
                <div
                  key={i}
                  style={{
                    width: i === simStep ? '22px' : '7px',
                    height: '7px',
                    borderRadius: '999px',
                    background: i <= simStep ? c.gold : (isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)'),
                    transition: 'all 0.3s ease',
                  }}
                />
              ))}
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════
            RESULTS STAGE — STRICT ACTIVATED EXPERTS ONLY
        ══════════════════════════════════════════════ */}
        {stage === 'results' && matchResult?.primary && (
          <div style={{ animation: 'scAiFadeSlide 0.25s ease' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.9rem', gap: '0.5rem', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <CoraIcon size={24} radius="8px" />
                <h2 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.18rem', fontWeight: 900, color: c.textPrimary, margin: 0 }}>
                  Matched {selectedService?.label} Expert
                </h2>
              </div>
              <button
                type="button"
                onClick={handleRestart}
                style={{
                  background: c.innerBg,
                  border: `1px solid ${c.cardBorder}`,
                  borderRadius: '50px',
                  padding: '0.38rem 0.8rem',
                  color: c.goldText,
                  fontSize: '0.74rem',
                  fontFamily: 'Plus Jakarta Sans',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                }}
              >
                <RefreshCw size={12} /> Run New Match
              </button>
            </div>

            {/* Featured Primary Activated Specialist Card */}
            <div
              style={{
                background: c.cardBg,
                border: '1.5px solid rgba(245,185,66,0.4)',
                borderRadius: '24px',
                padding: '1.4rem',
                marginBottom: '1rem',
                boxShadow: isDark ? '0 16px 42px rgba(0,0,0,0.45)' : '0 8px 30px rgba(245,185,66,0.12)',
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: 'linear-gradient(90deg, #f5b942 0%, #e8a520 60%, transparent 100%)' }} />

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    background: isDark ? 'rgba(16,185,129,0.14)' : '#ecfdf5',
                    border: '1px solid rgba(16,185,129,0.35)',
                    borderRadius: '50px',
                    padding: '0.28rem 0.8rem',
                    color: '#10b981',
                    fontSize: '0.72rem',
                    fontFamily: 'Plus Jakarta Sans',
                    fontWeight: 800,
                  }}
                >
                  <ShieldCheck size={13} />
                  <span>₦3,000 Account Activated & Verified</span>
                </div>

                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    background: 'linear-gradient(135deg, #f5b942 0%, #e8a520 100%)',
                    color: '#0c0e14',
                    borderRadius: '50px',
                    padding: '0.28rem 0.8rem',
                    fontSize: '0.74rem',
                    fontFamily: 'Plus Jakarta Sans',
                    fontWeight: 900,
                  }}
                >
                  <Award size={12} /> {matchResult.primary.matchScore || 98}% Match
                </div>
              </div>

              <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '1rem' }}>
                <Avatar src={matchResult.primary.avatarUrl} name={matchResult.primary.name} size={70} borderRadius="20px" />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.18rem', fontWeight: 900, color: c.textPrimary, margin: '0 0 0.15rem' }}>
                    {matchResult.primary.businessName || matchResult.primary.name}
                  </h3>
                  {matchResult.primary.businessName && (
                    <div style={{ fontSize: '0.74rem', color: c.textSecondary, marginBottom: '0.15rem' }}>
                      by {matchResult.primary.name}
                    </div>
                  )}
                  <div style={{ fontSize: '0.8rem', color: c.goldText, fontFamily: 'Plus Jakarta Sans', fontWeight: 800, marginBottom: '0.28rem' }}>
                    {matchResult.primary.title || selectedService?.craftName}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.73rem', color: c.textSecondary }}>
                      <MapPin size={12} color={c.gold} /> {matchResult.primary.location}
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', fontSize: '0.73rem', color: c.goldText, fontWeight: 800 }}>
                      <Star size={11} fill={c.gold} color={c.gold} /> {matchResult.primary.rating || 5.0}
                    </span>
                  </div>
                </div>
              </div>

              {/* Match Rationale */}
              <div
                style={{
                  background: c.innerBg,
                  border: `1px solid ${c.cardBorder}`,
                  borderRadius: '14px',
                  padding: '0.85rem 0.95rem',
                  marginBottom: '1rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: c.goldText, fontSize: '0.68rem', fontFamily: 'Plus Jakarta Sans', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.28rem' }}>
                  <CoraIcon size={15} radius="4px" /> CORA AI Concierge Selection · {selectedLevel?.label}
                </div>
                <p style={{ margin: 0, fontSize: '0.79rem', color: c.textSecondary, lineHeight: 1.5 }}>
                  {matchResult.primary.rationale}
                </p>
              </div>

              {/* Portfolio Strip */}
              {Array.isArray(matchResult.primary.portfolio) && matchResult.primary.portfolio.length > 0 && (
                <div style={{ marginBottom: '1rem' }}>
                  <div style={{ fontSize: '0.7rem', color: c.textSecondary, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.45rem' }}>
                    Verified Work Samples ({matchResult.primary.portfolio.length})
                  </div>
                  <div style={{ display: 'flex', gap: '0.45rem', overflowX: 'auto', paddingBottom: '0.25rem' }}>
                    {matchResult.primary.portfolio.slice(0, 5).map((item, idx) => (
                      <div key={idx} style={{ width: '82px', height: '82px', borderRadius: '12px', overflow: 'hidden', flexShrink: 0, border: `1px solid ${c.cardBorder}` }}>
                        <img src={item.imageUrl} alt={item.title || 'Sample'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Rate + Actions Row */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  paddingTop: '0.9rem',
                  borderTop: `1px solid ${c.divider}`,
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <span style={{ fontSize: '0.66rem', color: c.textMuted, textTransform: 'uppercase', fontWeight: 800, display: 'block' }}>
                    Specialist Rate
                  </span>
                  {(() => {
                    const rate = getSpecialistRate(matchResult.primary, selectedService?.craftName || '');
                    return (
                      <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: rate > 0 ? '1.35rem' : '0.92rem', fontWeight: 900, color: c.goldText }}>
                        {rate > 0 ? `₦${rate.toLocaleString()}` : 'See Profile'}
                      </span>
                    );
                  })()}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => navigate(`/expert-profile?id=${encodeURIComponent(matchResult.primary._id || matchResult.primary.id)}&name=${encodeURIComponent(matchResult.primary.name)}`)}
                    style={{
                      background: c.innerBg,
                      border: `1px solid ${c.cardBorder}`,
                      color: c.textPrimary,
                      borderRadius: '12px',
                      padding: '0.62rem 0.8rem',
                      fontFamily: 'Plus Jakarta Sans',
                      fontWeight: 700,
                      fontSize: '0.76rem',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                    }}
                  >
                    <Eye size={13} /> Profile
                  </button>

                  {matchResult.primary.phone && (
                    <button
                      type="button"
                      onClick={() => openWhatsApp(matchResult.primary.phone, matchResult.primary.name)}
                      style={{
                        background: isDark ? 'rgba(34,197,94,0.14)' : '#ecfdf5',
                        border: '1px solid rgba(34,197,94,0.3)',
                        color: isDark ? '#4ade80' : '#059669',
                        borderRadius: '12px',
                        padding: '0.62rem 0.8rem',
                        fontFamily: 'Plus Jakarta Sans',
                        fontWeight: 800,
                        fontSize: '0.76rem',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                      }}
                    >
                      <Phone size={13} /> WhatsApp
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleBookDirectly(matchResult.primary)}
                    style={{
                      background: 'linear-gradient(135deg, #f5b942 0%, #e0a32d 100%)',
                      border: 'none',
                      color: '#0c0e14',
                      borderRadius: '12px',
                      padding: '0.68rem 1.1rem',
                      fontFamily: 'Plus Jakarta Sans',
                      fontWeight: 900,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      boxShadow: '0 6px 18px rgba(245,185,66,0.3)',
                    }}
                  >
                    <span>Book Now</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            </div>

            {/* Alternates */}
            {matchResult.alternates && matchResult.alternates.length > 0 && (
              <div>
                <h4 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.82rem', fontWeight: 800, color: c.textSecondary, margin: '0 0 0.6rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  More Activated {selectedService?.label} Specialists
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                  {matchResult.alternates.map((alt) => {
                    const altRate = getSpecialistRate(alt, selectedService?.craftName || '');
                    return (
                      <div
                        key={alt._id}
                        style={{
                          background: c.cardBg,
                          border: `1px solid ${c.cardBorder}`,
                          borderRadius: '18px',
                          padding: '0.85rem 1rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.75rem',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                          <Avatar src={alt.avatarUrl} name={alt.name} size={44} borderRadius="12px" />
                          <div style={{ minWidth: 0 }}>
                            <h5 style={{ margin: 0, fontFamily: 'Plus Jakarta Sans', fontSize: '0.9rem', fontWeight: 800, color: c.textPrimary }}>
                              {alt.businessName || alt.name}
                            </h5>
                            <span style={{ fontSize: '0.72rem', color: c.textSecondary, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {alt.location}{altRate > 0 ? ` · ₦${altRate.toLocaleString()}` : ''}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleBookDirectly(alt)}
                          style={{
                            background: c.goldSoft,
                            border: '1px solid rgba(245,185,66,0.35)',
                            color: c.goldText,
                            borderRadius: '10px',
                            padding: '0.45rem 0.85rem',
                            fontFamily: 'Plus Jakarta Sans',
                            fontSize: '0.76rem',
                            fontWeight: 800,
                            cursor: 'pointer',
                            flexShrink: 0,
                          }}
                        >
                          Book
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ══════════════════════════════════════════════
            NO ACTIVATED SPECIALIST FOR SELECTED SERVICE
        ══════════════════════════════════════════════ */}
        {stage === 'results' && noMatchFound && (
          <div
            style={{
              background: c.cardBg,
              border: `1.5px dashed rgba(245,185,66,0.4)`,
              borderRadius: '24px',
              padding: '2rem 1.4rem',
              textAlign: 'center',
              animation: 'scAiFadeSlide 0.25s ease',
            }}
          >
            <div
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '18px',
                background: c.goldSoft,
                color: c.goldText,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '1rem',
              }}
            >
              <AlertCircle size={26} />
            </div>

            <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.12rem', fontWeight: 900, color: c.textPrimary, margin: '0 0 0.45rem' }}>
              No Activated {selectedService?.label} Experts Live Yet
            </h3>
            <p style={{ fontSize: '0.82rem', color: c.textSecondary, maxWidth: '420px', margin: '0 auto 1.35rem', lineHeight: 1.55 }}>
              StyleCorner strictly displays specialists who have paid the <strong style={{ color: c.textPrimary }}>₦3,000 account activation</strong> and specifically offer <strong style={{ color: c.textPrimary }}>{selectedService?.label}</strong>. Unactivated accounts are never shown.
            </p>

            <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={handleRestart}
                style={{
                  background: 'linear-gradient(135deg, #f5b942 0%, #e0a32d 100%)',
                  color: '#0c0e14',
                  border: 'none',
                  borderRadius: '12px',
                  padding: '0.68rem 1.15rem',
                  fontFamily: 'Plus Jakarta Sans',
                  fontSize: '0.82rem',
                  fontWeight: 900,
                  cursor: 'pointer',
                }}
              >
                Choose Another Service
              </button>
              <button
                type="button"
                onClick={() => navigate('/experts')}
                style={{
                  background: c.innerBg,
                  color: c.textPrimary,
                  border: `1px solid ${c.cardBorder}`,
                  borderRadius: '12px',
                  padding: '0.68rem 1.15rem',
                  fontFamily: 'Plus Jakarta Sans',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                View All Activated Experts
              </button>
            </div>
          </div>
        )}
          </>
        )}
      </div>
      <StyleCornerLoadingOverlay
        visible={unlockOverlay}
        label="StyleCorner"
        sublabel="Activating CORA + AI Matcher..."
        durationMs={1300}
      />
    </PageContainer>
  );
};

export default AiStylistFinder;
