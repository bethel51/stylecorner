import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  UtensilsCrossed,
  Store,
  Search,
  MapPin,
  ShieldCheck,
  ArrowRight,
  Package,
  ChefHat,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import { PageContainer } from '../components/common/PageContainer';
import { Avatar } from '../components/common/Avatar';
import { StyleCornerLoader } from '../components/common/StyleCornerLoader';
import { SEOHead } from '../components/common/SEOHead';

export const VendorsMarketplace = () => {
  const navigate = useNavigate();
  const { isDark } = useTheme();

  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState('all'); // 'all' | 'food_vendor' | 'vendor'
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    setLoading(true);
    api.getVendors()
      .then((list) => setVendors(Array.isArray(list) ? list : []))
      .catch(() => setVendors([]))
      .finally(() => setLoading(false));
  }, []);

  const filteredVendors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vendors.filter((v) => {
      const roleOk = filterType === 'all' || v.role === filterType;
      const searchOk =
        !q ||
        (v.businessName || '').toLowerCase().includes(q) ||
        (v.vendorCategory || '').toLowerCase().includes(q) ||
        (v.state || '').toLowerCase().includes(q) ||
        (v.businessAddress || '').toLowerCase().includes(q) ||
        (v.ownerName || '').toLowerCase().includes(q);
      return roleOk && searchOk;
    });
  }, [vendors, filterType, searchQuery]);

  const cardBg = isDark ? '#151822' : '#ffffff';
  const cardBorder = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
  const textPrimary = isDark ? '#ffffff' : '#0F172A';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';

  const foodCount = vendors.filter((v) => v.role === 'food_vendor').length;
  const storeCount = vendors.filter((v) => v.role === 'vendor').length;

  return (
    <PageContainer showBack={true}>
      <SEOHead
        title="Restaurants, Food Vendors & Verified StyleCorner Stores"
        description="Explore verified restaurants, food kitchens, snack vendors, and StyleCorner brand stores near you. Pay safely via escrow."
        canonicalPath="/vendors"
      />

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem', paddingBottom: '3.5rem' }}>
        {/* Header Hero */}
        <div
          style={{
            background: isDark
              ? 'linear-gradient(135deg, rgba(251,146,60,0.16) 0%, #151822 60%, rgba(245,185,66,0.12) 100%)'
              : 'linear-gradient(135deg, #fff7ed 0%, #ffffff 55%, #fef9ec 100%)',
            border: '1px solid rgba(245,185,66,0.35)',
            borderRadius: '22px',
            padding: '1.25rem',
          }}
        >
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#fb923c', fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.3rem' }}>
            <UtensilsCrossed size={13} /> Escrow-Protected Marketplace
          </div>
          <h1 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.55rem', fontWeight: 900, color: textPrimary, margin: '0 0 0.25rem' }}>
            Restaurants, Food &amp; Store Vendors
          </h1>
          <p style={{ fontSize: '0.82rem', color: textSecondary, margin: 0, lineHeight: 1.45 }}>
            Pick any verified restaurant, snack kitchen, or StyleCorner vendor below to open their menu, order &amp; pay with full escrow protection.
          </p>
        </div>

        {/* Search Input */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            background: cardBg,
            border: `1px solid ${cardBorder}`,
            borderRadius: '50px',
            padding: '0.65rem 1rem',
          }}
        >
          <Search size={16} color={textSecondary} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search kitchen, store name, food, state, or address..."
            style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', color: textPrimary, fontSize: '16px' }}
          />
          {searchQuery && (
            <button type="button" onClick={() => setSearchQuery('')} style={{ background: 'none', border: 'none', color: textSecondary, cursor: 'pointer' }}>
              <X size={15} />
            </button>
          )}
        </div>

        {/* Filter Chips */}
        <div style={{ display: 'flex', gap: '0.45rem', overflowX: 'auto', paddingBottom: '0.2rem', scrollbarWidth: 'none' }}>
          {[
            { id: 'all', label: `All Vendors (${vendors.length})` },
            { id: 'food_vendor', label: `Restaurants & Food (${foodCount})` },
            { id: 'vendor', label: `Store Vendors (${storeCount})` },
          ].map((tab) => {
            const active = filterType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterType(tab.id)}
                className={`category-chip ${active ? 'active' : ''}`}
                style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Directory List */}
        {loading ? (
          <StyleCornerLoader size="md" label="StyleCorner" sublabel="Loading Verified Kitchens & Stores" minHeight="38vh" />
        ) : filteredVendors.length === 0 ? (
          <div style={{ background: cardBg, border: `1px solid ${cardBorder}`, borderRadius: '20px', padding: '2.75rem 1.25rem', textAlign: 'center', color: textSecondary }}>
            <ChefHat size={40} color="#fb923c" style={{ opacity: 0.75, marginBottom: '0.65rem' }} />
            <h3 style={{ fontFamily: 'Plus Jakarta Sans', color: textPrimary, fontSize: '1.08rem', margin: '0 0 0.35rem' }}>
              No Verified Vendors Found
            </h3>
            <p style={{ margin: '0 0 1rem', fontSize: '0.82rem' }}>
              Only vendors who have completed their ₦4,000 activation fee appear here. You can also browse all food dishes or official store items.
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => navigate('/food-menu')}
                className="app-btn app-btn-accent"
                style={{ width: 'auto', padding: '0.55rem 1rem', borderRadius: '12px', fontSize: '0.8rem' }}
              >
                Browse Food Menu
              </button>
              <button
                type="button"
                onClick={() => navigate('/store')}
                className="app-btn app-btn-outline"
                style={{ width: 'auto', padding: '0.55rem 1rem', borderRadius: '12px', fontSize: '0.8rem' }}
              >
                Browse Beauty Store
              </button>
            </div>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '0.95rem' }}>
            {filteredVendors.map((v) => {
              const isFood = v.role === 'food_vendor';
              const accent = isFood ? '#fb923c' : '#f5b942';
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
                    gap: '0.7rem',
                    transition: 'transform 0.16s ease, border-color 0.16s ease',
                    boxShadow: isDark ? '0 8px 24px rgba(0,0,0,0.3)' : '0 4px 16px rgba(15,23,42,0.05)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <Avatar
                      src={v.avatarUrl || v.previewImage}
                      name={v.businessName}
                      size={52}
                      borderRadius="14px"
                    />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap', marginBottom: '0.2rem' }}>
                        <span
                          style={{
                            fontSize: '0.64rem',
                            fontWeight: 800,
                            padding: '0.14rem 0.5rem',
                            borderRadius: '999px',
                            background: isFood ? 'rgba(251,146,60,0.14)' : 'rgba(245,185,66,0.14)',
                            color: accent,
                            border: `1px solid ${isFood ? 'rgba(251,146,60,0.35)' : 'rgba(245,185,66,0.35)'}`,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.22rem',
                          }}
                        >
                          {isFood ? <UtensilsCrossed size={10} /> : <Store size={10} />}
                          {isFood ? 'Restaurant / Food' : 'Store Vendor'}
                        </span>
                        <ShieldCheck size={13} color="#10b981" />
                      </div>
                      <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1rem', fontWeight: 900, color: textPrimary, margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {v.businessName}
                      </h3>
                    </div>
                  </div>

                  <p style={{ fontSize: '0.75rem', color: textSecondary, margin: 0, lineHeight: 1.4 }}>
                    {v.vendorCategory}
                  </p>

                  {v.businessAddress && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.72rem', color: textSecondary }}>
                      <MapPin size={12} color="#f5b942" style={{ flexShrink: 0 }} />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {[v.businessAddress, v.state].filter(Boolean).join(', ')}
                      </span>
                    </div>
                  )}

                  {Array.isArray(v.sampleItems) && v.sampleItems.length > 0 && (
                    <div style={{ display: 'flex', gap: '0.45rem', paddingTop: '0.25rem' }}>
                      {v.sampleItems.map((s, idx) => (
                        <div key={idx} style={{ flex: 1, minWidth: 0, background: isDark ? '#0e111a' : '#f8fafc', borderRadius: '10px', padding: '0.35rem', border: `1px solid ${cardBorder}` }}>
                          <div style={{ height: '46px', borderRadius: '7px', overflow: 'hidden', marginBottom: '0.25rem', background: isDark ? '#151822' : '#e2e8f0' }}>
                            <img src={s.image} alt={s.title} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          </div>
                          <div style={{ fontSize: '0.64rem', fontWeight: 700, color: textPrimary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.title}</div>
                          <div style={{ fontSize: '0.64rem', fontWeight: 800, color: isDark ? '#f5b942' : '#b45309' }}>₦{Number(s.price).toLocaleString()}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 'auto', paddingTop: '0.55rem', borderTop: `1px solid ${cardBorder}` }}>
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: textSecondary, display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                      <Package size={12} color={accent} /> {v.itemCount} {v.itemCount === 1 ? 'item' : 'items'}
                    </span>
                    <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.78rem', fontWeight: 900, color: isFood ? (isDark ? '#fb923c' : '#c2410c') : (isDark ? '#f5b942' : '#b45309'), display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                      View Menu <ArrowRight size={13} />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </PageContainer>
  );
};

export default VendorsMarketplace;
