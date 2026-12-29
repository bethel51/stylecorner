import React, { useState, useEffect, useMemo } from 'react';
import { SEOHead } from '../components/common/SEOHead';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, Star, Heart, Users, Sparkles, MapPin } from 'lucide-react';
import { PageContainer } from '../components/common/PageContainer';
import { Avatar } from '../components/common/Avatar';
import { StyleCornerLoader } from '../components/common/StyleCornerLoader';
import { CoraIcon } from '../components/common/CoraIcon';
import { preloadRoute } from '../App';
import { api } from '../services/api';
import { getFavorites, toggleFavorite as toggleFavUtil, subscribeToFavorites } from '../utils/favorites';
import { useTheme } from '../context/ThemeContext';
import { getSpecialistLowestRate } from '../utils/serviceCategories';

export const EXPERT_CATEGORIES = [
  'All',
  'Lash Tech',
  'Nail Tech',
  'Hair Braider & Stylist',
  'Barber',
  'Makeup Artist',
  'Wig Installer & Revamper',
  'Tailor',
];

const CATEGORY_MAP = {
  lash_tech: 'Lash Tech',
  nail_tech: 'Nail Tech',
  hair_braider: 'Hair Braider & Stylist',
  barber: 'Barber',
  makeup_artist: 'Makeup Artist',
  wig_installer: 'Wig Installer & Revamper',
  tailor: 'Tailor',
};

export const Experts = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isDark } = useTheme();
  const categoryParam = searchParams.get('category');

  const [team, setTeam] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState(() => {
    if (categoryParam) {
      return CATEGORY_MAP[categoryParam] || categoryParam;
    }
    return 'All';
  });
  const [favorites, setFavorites] = useState(getFavorites());

  // Sync category param if URL changes
  useEffect(() => {
    if (categoryParam) {
      const mapped = CATEGORY_MAP[categoryParam] || categoryParam;
      if (EXPERT_CATEGORIES.includes(mapped)) {
        setActiveCategory(mapped);
      }
    }
  }, [categoryParam]);

  useEffect(() => {
    return subscribeToFavorites((newFavs) => {
      setFavorites({ ...newFavs });
    });
  }, []);

  useEffect(() => {
    setLoading(true);
    api.getSpecialists()
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          // Strictly verified and ₦3,000-activated experts only (never customers)
          const verifiedStaff = data.filter(
            (spec) =>
              (spec.role === 'staff' || spec.role === 'expert') &&
              spec.role !== 'customer' &&
              spec.isActivated === true &&
              spec.isVerified === true &&
              (spec.activationAmount === undefined ||
                spec.activationAmount === null ||
                Number(spec.activationAmount) === 0 ||
                Number(spec.activationAmount) >= 3000)
          );

          const registeredTeam = verifiedStaff.map((spec) => {
            const fullName = `${spec.firstname || ''} ${spec.lastname || ''}`.trim() || 'Verified Specialist';
            const baseAddr = (spec.businessAddress || spec.address || spec.location || '').trim();
            const stateStr = (spec.state || '').trim();
            const locationDisplay = baseAddr
              ? (stateStr && !baseAddr.toLowerCase().includes(stateStr.toLowerCase()) ? `${baseAddr}, ${stateStr}` : baseAddr)
              : ([spec.lga, stateStr].filter(Boolean).join(', ') || '');
            
            // Extract raw service strings
            const rawServices = Array.isArray(spec.services)
              ? spec.services.map((s) => (typeof s === 'object' ? (s.name || s.title || '') : String(s)))
              : (spec.services ? String(spec.services).split(',').map((s) => s.trim()) : []);
            
            const combinedText = [spec.title || '', ...rawServices].join(' ').toLowerCase();

            // Detect matched categories
            const detectedCategories = [];
            if (combinedText.includes('lash')) detectedCategories.push('Lash Tech');
            if (combinedText.includes('nail') || combinedText.includes('manicure') || combinedText.includes('pedicure')) detectedCategories.push('Nail Tech');
            if (combinedText.includes('braid') || combinedText.includes('twist') || combinedText.includes('stylist') || combinedText.includes('hair braider')) detectedCategories.push('Hair Braider & Stylist');
            if (combinedText.includes('barber') || combinedText.includes('fade') || combinedText.includes('beard') || combinedText.includes('barbing')) detectedCategories.push('Barber');
            if (combinedText.includes('makeup') || combinedText.includes('glam') || combinedText.includes('beat')) detectedCategories.push('Makeup Artist');
            if (combinedText.includes('wig') || combinedText.includes('frontal') || combinedText.includes('revamp') || combinedText.includes('lace')) detectedCategories.push('Wig Installer & Revamper');
            if (combinedText.includes('tailor') || combinedText.includes('sewing') || combinedText.includes('bespoke') || combinedText.includes('alteration') || combinedText.includes('agbada') || combinedText.includes('dressmak')) detectedCategories.push('Tailor');

            // Default fallback if no category matched
            if (detectedCategories.length === 0) {
              detectedCategories.push('Hair Braider & Stylist');
            }

            const firstSpec = rawServices[0] || spec.title || detectedCategories[0];

            return {
              id: spec._id,
              name: fullName,
              businessName: spec.businessName || '',
              state: stateStr,
              locationDisplay,
              categories: detectedCategories,
              specialty: spec.title || firstSpec,
              services: Array.isArray(spec.services) ? spec.services : [],
              minRate: getSpecialistLowestRate(spec),
              rating: spec.rating || 5.0,
              reviewsCount: `${spec.reviewsCount || 0}+`,
              image: spec.avatarUrl || spec.profileImage || '',
            };
          });

          setTeam(registeredTeam);
        } else {
          setTeam([]);
        }
      })
      .catch((err) => {
        console.warn('Specialists fetch notice:', err.message);
        setTeam([]);
      })
      .finally(() => setLoading(false));
  }, []);

  const toggleFavorite = (id, e) => {
    e.stopPropagation();
    toggleFavUtil(id);
  };

  const handleCategoryClick = (cat) => {
    setActiveCategory(cat);
    // Find reverse key for URL query
    const reverseKey = Object.keys(CATEGORY_MAP).find((k) => CATEGORY_MAP[k] === cat);
    if (reverseKey) {
      setSearchParams({ category: reverseKey });
    } else {
      setSearchParams({});
    }
  };

  const filteredStylists = useMemo(() => {
    return team.filter((s) => {
      const matchesCategory =
        activeCategory === 'All' ||
        (Array.isArray(s.categories) && s.categories.includes(activeCategory));
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        (s.businessName && s.businessName.toLowerCase().includes(q)) ||
        (s.state && s.state.toLowerCase().includes(q)) ||
        (s.locationDisplay && s.locationDisplay.toLowerCase().includes(q)) ||
        s.specialty.toLowerCase().includes(q) ||
        (Array.isArray(s.categories) && s.categories.some((c) => c.toLowerCase().includes(q)));
      return matchesCategory && matchesSearch;
    });
  }, [team, activeCategory, searchQuery]);

  return (
    <PageContainer showBack={true}>
      <SEOHead
        title="Verified Barbers, Stylists & Beauty Specialists"
        description="Discover certified and vetted beauty artisans at Style Corner. View specialist portfolios, customer reviews, pricing, and book your next session with top barbers and stylists."
        canonicalPath="/experts"
        keywords="verified barbers, hairstylists, braiders, lash technicians, nail artists, wig stylists, grooming specialists"
      />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
        
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <h1 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.65rem', fontWeight: 800, color: isDark ? '#ffffff' : '#0F172A', margin: '0 0 0.25rem' }}>
              Verified Specialists
            </h1>
            <p style={{ color: isDark ? '#94a3b8' : '#64748b', fontSize: '0.84rem', margin: 0 }}>
              {activeCategory === 'All' ? 'Browse all ₦3,000-verified artisans' : `Showing registered ${activeCategory} specialists`}
            </p>
          </div>
          <button
            onClick={() => navigate('/ai-matcher')}
            onMouseEnter={() => preloadRoute('/ai-matcher')}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.4rem',
              background: 'linear-gradient(135deg, rgba(245,185,66,0.18), rgba(245,185,66,0.06))',
              border: '1.5px solid rgba(245,185,66,0.45)', borderRadius: '50px',
              padding: '0.42rem 0.85rem', color: '#f5b942', fontFamily: 'Plus Jakarta Sans',
              fontSize: '0.76rem', fontWeight: 800, cursor: 'pointer', minHeight: '40px',
            }}
          >
            <CoraIcon size={20} radius="6px" /><span>AI Match</span>
          </button>
        </div>

        {/* Search Bar */}
        <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center' }}>
          <div className="search-pill-container" style={{ flex: 1 }}>
            <Search size={16} color="#64748b" />
            <input
              type="text"
              className="search-pill-input"
              placeholder="Search name, craft, state, or area..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <button
            onClick={() => setActiveCategory('All')}
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '12px',
              border: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid rgba(0,0,0,0.1)',
              background: isDark ? '#171a25' : '#ffffff',
              color: '#f5b942',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
            title="Reset Filters"
            aria-label="Reset Filters"
          >
            <SlidersHorizontal size={18} />
          </button>
        </div>

        {/* 6 Category Filter Chips */}
        <div
          style={{
            display: 'flex',
            gap: '0.45rem',
            overflowX: 'auto',
            paddingBottom: '0.35rem',
            WebkitOverflowScrolling: 'touch',
          }}
        >
          {EXPERT_CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => handleCategoryClick(cat)}
              className={`category-chip ${activeCategory === cat ? 'active' : ''}`}
              style={{ whiteSpace: 'nowrap' }}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Loading State */}
        {loading && (
          <StyleCornerLoader
            size="md"
            label="StyleCorner"
            sublabel="Loading specialists"
            showBar={true}
            minHeight="45vh"
          />
        )}

        {/* Specialists Grid */}
        {!loading && filteredStylists.length > 0 && (
          <div
            className="experts-grid"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
              gap: '0.85rem',
            }}
          >
            {filteredStylists.map((stylist) => (
              <div
                key={stylist.id}
                onClick={() => navigate(`/expert-profile?id=${encodeURIComponent(stylist.id)}&name=${encodeURIComponent(stylist.name)}`)}
                onMouseEnter={() => preloadRoute('/expert-profile')}
                style={{
                  background: isDark ? '#151822' : '#ffffff',
                  borderRadius: '18px',
                  padding: '0.75rem',
                  border: isDark ? '1px solid rgba(255, 255, 255, 0.07)' : '1px solid rgba(0,0,0,0.08)',
                  display: 'flex',
                  flexDirection: 'column',
                  cursor: 'pointer',
                  transition: 'all 0.18s ease',
                  position: 'relative',
                  boxShadow: isDark ? 'none' : '0 2px 12px rgba(0,0,0,0.05)',
                }}
                onMouseOver={(e) => {
                  e.currentTarget.style.transform = 'translateY(-2px)';
                  e.currentTarget.style.borderColor = 'rgba(245,185,66,0.3)';
                }}
                onMouseOut={(e) => {
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.borderColor = isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.08)';
                }}
              >
                {/* Image with Heart Favorite Icon */}
                <div
                  style={{
                    width: '100%',
                    height: '135px',
                    borderRadius: '14px',
                    overflow: 'hidden',
                    position: 'relative',
                    marginBottom: '0.65rem',
                    backgroundColor: isDark ? '#1c202d' : '#f1f5f9',
                  }}
                >
                  <Avatar
                    src={stylist.image}
                    name={stylist.name}
                    size={135}
                    borderRadius="14px"
                    fontSize="2.2rem"
                    style={{ width: '100%', height: '100%' }}
                  />
                  <button
                    className="keep-white"
                    onClick={(e) => toggleFavorite(stylist.id, e)}
                    style={{
                      position: 'absolute',
                      top: '8px',
                      right: '8px',
                      width: '30px',
                      height: '30px',
                      borderRadius: '50%',
                      background: 'rgba(0, 0, 0, 0.5)',
                      backdropFilter: 'blur(6px)',
                      border: 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      color: favorites[stylist.id] ? '#ef4444' : '#ffffff',
                    }}
                    aria-label="Favorite"
                  >
                    <Heart
                      size={15}
                      fill={favorites[stylist.id] ? '#ef4444' : 'none'}
                      strokeWidth={favorites[stylist.id] ? 0 : 2}
                    />
                  </button>
                </div>

                {/* Stylist Details */}
                <h3
                  style={{
                    fontFamily: 'Plus Jakarta Sans',
                    fontSize: '0.94rem',
                    fontWeight: 800,
                    color: isDark ? '#ffffff' : '#0F172A',
                    margin: '0 0 0.2rem',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {stylist.businessName || stylist.name}
                </h3>
                {stylist.businessName && (
                  <p
                    style={{
                      fontSize: '0.74rem',
                      color: isDark ? '#94a3b8' : '#64748b',
                      margin: '0 0 0.25rem',
                      fontFamily: 'Plus Jakarta Sans',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    by {stylist.name}
                  </p>
                )}

                {/* Star Rating & Review Count */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.25rem',
                    fontSize: '0.74rem',
                    marginBottom: '0.25rem',
                  }}
                >
                  <Star size={12} fill="#f5b942" color="#f5b942" />
                  <span style={{ fontWeight: 800, color: '#f5b942' }}>{stylist.rating}</span>
                  <span style={{ color: isDark ? '#94a3b8' : '#64748b' }}>({stylist.reviewsCount})</span>
                </div>

                {/* Specialty Tag */}
                <p
                  style={{
                    fontSize: '0.72rem',
                    color: isDark ? '#94a3b8' : '#64748b',
                    margin: '0 0 0.35rem',
                    fontFamily: 'Plus Jakarta Sans',
                    lineHeight: 1.3,
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                    height: '2rem',
                  }}
                >
                  {stylist.specialty}
                </p>

                {/* Location / State Tag */}
                {stylist.locationDisplay && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.28rem',
                      fontSize: '0.7rem',
                      color: isDark ? '#cbd5e1' : '#475569',
                      marginBottom: '0.35rem',
                    }}
                  >
                    <MapPin size={11} color="#f5b942" style={{ flexShrink: 0 }} />
                    <span
                      style={{
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {stylist.locationDisplay}
                    </span>
                  </div>
                )}

                {/* Specialist-Set Starting Rate */}
                <div
                  style={{
                    fontSize: '0.76rem',
                    fontWeight: 800,
                    fontFamily: 'Plus Jakarta Sans',
                    color: stylist.minRate > 0 ? (isDark ? '#f5b942' : '#b47806') : (isDark ? '#64748b' : '#94a3b8'),
                    marginBottom: '0.65rem',
                  }}
                >
                  {stylist.minRate > 0 ? `From ₦${stylist.minRate.toLocaleString()}` : 'Rate on profile'}
                </div>

                {/* Solid Gold "Book Now" Button */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    const primaryCategory = Array.isArray(stylist.categories) && stylist.categories.length > 0 ? stylist.categories[0] : '';
                    const priceParam = stylist.minRate > 0 ? `&price=${encodeURIComponent(stylist.minRate)}` : '';
                    navigate(`/booking?stylist=${encodeURIComponent(stylist.name)}&stylistId=${encodeURIComponent(stylist.id)}${primaryCategory ? `&service=${encodeURIComponent(primaryCategory)}` : ''}${priceParam}`);
                  }}
                  className="app-btn app-btn-accent"
                  style={{
                    minHeight: '38px',
                    height: '38px',
                    borderRadius: '12px',
                    fontSize: '0.82rem',
                    fontWeight: 800,
                    padding: '0 0.5rem',
                    marginTop: 'auto',
                    touchAction: 'manipulation',
                  }}
                >
                  Book Now
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Empty state */}
        {!loading && filteredStylists.length === 0 && (
          <div style={{ textAlign: 'center', padding: '3rem 1.5rem', background: isDark ? '#151822' : '#ffffff', borderRadius: '20px', border: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.08)', marginTop: '1rem' }}>
            <Users size={36} color="#f5b942" style={{ opacity: 0.8, marginBottom: '0.65rem' }} />
            <h4 style={{ fontFamily: 'Plus Jakarta Sans', fontWeight: 800, color: isDark ? '#ffffff' : '#0F172A', margin: '0 0 0.35rem', fontSize: '1rem' }}>
              {searchQuery ? `No specialists found for "${searchQuery}"` : `No ${activeCategory} Specialists Available`}
            </h4>
            <p style={{ color: isDark ? '#94a3b8' : '#64748b', fontSize: '0.82rem', margin: '0 0 1rem' }}>
              Try switching category or clear search to find more specialists.
            </p>
            <button
              onClick={() => setActiveCategory('All')}
              className="app-btn app-btn-outline"
              style={{ borderRadius: '12px', padding: '0.5rem 1rem', fontSize: '0.8rem' }}
            >
              View All Specialists
            </button>
          </div>
        )}

      </div>
    </PageContainer>
  );
};

export default Experts;
