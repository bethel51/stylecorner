import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  UtensilsCrossed,
  Upload,
  Clock,
  CheckCircle2,
  ShieldCheck,
  ChefHat,
} from 'lucide-react';
import { api } from '../services/api';
import { uploadToCloudinary } from '../services/cloudinary';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { PageContainer } from '../components/common/PageContainer';
import { StyleCornerLoader, StyleCornerLoadingOverlay } from '../components/common/StyleCornerLoader';
import { VendorActivationGate, isVendorAccountActivated } from '../components/vendor/VendorActivationGate';

const FOOD_CATEGORIES = [
  'Meals',
  'Snacks & Pastries',
  'Small Chops',
  'Drinks & Smoothies',
  'Grill & Protein',
  'Combos',
];

export const FoodVendorItemFormPage = () => {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, updateUser, showToast } = useAuth();
  const { isDark } = useTheme();

  const isEditing = Boolean(id);
  const [activatedOverride, setActivatedOverride] = useState(false);
  const isActivated = activatedOverride || isVendorAccountActivated(user);

  const initialItem = location.state?.item || null;
  const [loadingItem, setLoadingItem] = useState(isEditing && !initialItem);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: initialItem?.title || '',
    category: initialItem?.category || 'Meals',
    price: initialItem?.price ? String(initialItem.price) : '',
    prepTime: initialItem?.prepTime || '25 mins',
    desc: initialItem?.desc || '',
    image: initialItem?.image || '',
    isAvailable: initialItem?.isAvailable !== false,
  });

  useEffect(() => {
    if (!isEditing || initialItem || !isActivated) return;
    setLoadingItem(true);
    api.getVendorFoodItems()
      .then((list) => {
        const found = Array.isArray(list) ? list.find((x) => String(x._id) === String(id)) : null;
        if (found) {
          setForm({
            title: found.title || '',
            category: found.category || 'Meals',
            price: String(found.price || ''),
            prepTime: found.prepTime || '25 mins',
            desc: found.desc || '',
            image: found.image || '',
            isAvailable: found.isAvailable !== false,
          });
        } else {
          showToast('Dish not found on your menu.', 'error');
          navigate('/food-dashboard', { replace: true });
        }
      })
      .catch(() => {
        showToast('Could not load dish details.', 'error');
        navigate('/food-dashboard', { replace: true });
      })
      .finally(() => setLoadingItem(false));
  }, [id, isEditing, initialItem, isActivated]);

  if (!isActivated) {
    return (
      <VendorActivationGate
        onActivated={(u) => {
          setActivatedOverride(true);
          if (u && updateUser) updateUser(u);
        }}
      />
    );
  }

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select an image file.', 'error');
      return;
    }
    setUploadingPhoto(true);
    try {
      const url = await uploadToCloudinary(file);
      setForm((p) => ({ ...p, image: url }));
      showToast('Food photo uploaded!', 'success');
    } catch (err) {
      showToast(err.message || 'Photo upload failed.', 'error');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.price || Number(form.price) <= 0 || !form.image.trim()) {
      showToast('Please enter dish name, valid price, and upload a photo.', 'error');
      return;
    }
    const startMs = Date.now();
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        category: form.category,
        price: Number(form.price),
        prepTime: form.prepTime.trim() || '25 mins',
        desc: form.desc.trim(),
        image: form.image.trim(),
        isAvailable: form.isAvailable,
      };
      if (isEditing) {
        await api.updateFoodItem(id, payload);
      } else {
        await api.createFoodItem(payload);
      }
      const remaining = Math.max(0, 1500 - (Date.now() - startMs));
      if (remaining > 0) await new Promise((r) => setTimeout(r, remaining));
      showToast(isEditing ? 'Food menu item updated!' : 'Dish published live to the Food Menu page!', 'success');
      navigate('/food-dashboard', { replace: true });
    } catch (err) {
      showToast(err.message || 'Failed to save menu item.', 'error');
      setSaving(false);
    }
  };

  const cardBg = isDark ? '#151824' : '#ffffff';
  const cardBorder = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
  const textPrimary = isDark ? '#ffffff' : '#0F172A';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';

  return (
    <PageContainer title={isEditing ? 'Edit Menu Dish' : 'Add Dish / Snack'} showBack={true}>
      <div style={{ maxWidth: '580px', margin: '0.25rem auto 4.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
          <button
            type="button"
            onClick={() => navigate('/food-dashboard')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              background: cardBg,
              border: `1px solid ${cardBorder}`,
              color: textPrimary,
              borderRadius: '12px',
              padding: '0.5rem 0.9rem',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <ArrowLeft size={15} /> Back to Kitchen
          </button>

          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.3rem',
              fontSize: '0.7rem',
              fontWeight: 800,
              color: '#10b981',
              background: 'rgba(16,185,129,0.12)',
              border: '1px solid rgba(16,185,129,0.3)',
              borderRadius: '999px',
              padding: '0.22rem 0.65rem',
            }}
          >
            <ShieldCheck size={12} /> {user?.businessName || 'Food Kitchen'}
          </span>
        </div>

        {/* Hero Card */}
        <div
          style={{
            background: isDark
              ? 'linear-gradient(135deg, rgba(251, 146, 60, 0.14) 0%, #151824 100%)'
              : 'linear-gradient(135deg, #fff7ed 0%, #ffffff 100%)',
            borderRadius: '22px',
            border: '1px solid rgba(251, 146, 60, 0.35)',
            padding: '1.2rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.85rem',
          }}
        >
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '15px',
              background: 'linear-gradient(135deg, #fb923c 0%, #ea580c 100%)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              boxShadow: '0 8px 20px rgba(234, 88, 12, 0.28)',
            }}
          >
            <ChefHat size={23} />
          </div>
          <div>
            <h1 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.3rem', fontWeight: 900, color: textPrimary, margin: '0 0 0.2rem' }}>
              {isEditing ? 'Edit Dish / Snack Item' : 'Add Dish / Snack to Menu'}
            </h1>
            <p style={{ fontSize: '0.78rem', color: textSecondary, margin: 0, lineHeight: 1.4 }}>
              Published items appear immediately on the public Food Menu and your kitchen storefront.
            </p>
          </div>
        </div>

        {loadingItem ? (
          <StyleCornerLoader size="md" label="StyleCorner" sublabel="Loading dish details..." minHeight="40vh" />
        ) : (
          <form
            onSubmit={handleSubmit}
            style={{
              background: cardBg,
              border: `1px solid ${cardBorder}`,
              borderRadius: '24px',
              padding: '1.35rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
              boxShadow: isDark ? '0 14px 36px rgba(0,0,0,0.4)' : '0 8px 26px rgba(15,23,42,0.05)',
            }}
          >
            {/* Food Photo Showcase & Upload */}
            <div>
              <label className="app-label">Food / Snack Photo *</label>
              <div
                style={{
                  borderRadius: '18px',
                  border: `1.5px dashed ${form.image ? 'rgba(245, 185, 66, 0.55)' : cardBorder}`,
                  background: isDark ? '#0e111a' : '#f8fafc',
                  padding: '0.9rem',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.75rem',
                }}
              >
                {form.image ? (
                  <div style={{ width: '100%', height: '210px', borderRadius: '14px', overflow: 'hidden' }}>
                    <img src={form.image} alt="Dish Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </div>
                ) : (
                  <div style={{ padding: '1.25rem 0.5rem', textAlign: 'center', color: textSecondary }}>
                    <UtensilsCrossed size={32} color="#fb923c" style={{ opacity: 0.75, marginBottom: '0.4rem' }} />
                    <div style={{ fontSize: '0.8rem', fontWeight: 700 }}>Upload a mouth-watering photo of your dish</div>
                  </div>
                )}

                <label
                  style={{
                    padding: '0.68rem 1.15rem',
                    borderRadius: '12px',
                    background: 'linear-gradient(135deg, #f5b942 0%, #d49617 100%)',
                    color: '#0c0e14',
                    fontWeight: 800,
                    fontSize: '0.82rem',
                    cursor: uploadingPhoto ? 'wait' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                  }}
                >
                  <Upload size={15} />
                  <span>{uploadingPhoto ? 'Uploading Photo...' : form.image ? 'Change Food Photo' : 'Upload Food Photo'}</span>
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} disabled={uploadingPhoto} style={{ display: 'none' }} />
                </label>
              </div>
            </div>

            <div>
              <label className="app-label">Dish or Snack Name *</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. Smokey Jollof & Peppered Chicken, Meat Pie Box"
                className="app-input"
                style={{ fontSize: '16px' }}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div>
                <label className="app-label">Category *</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                  className="app-input"
                  style={{ fontSize: '16px', appearance: 'auto' }}
                >
                  {FOOD_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="app-label">Price (₦) *</label>
                <input
                  type="number"
                  required
                  min="50"
                  value={form.price}
                  onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))}
                  placeholder="3500"
                  className="app-input"
                  style={{ fontSize: '16px' }}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div>
                <label className="app-label" style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                  <Clock size={12} color="#fb923c" /> Prep Time
                </label>
                <input
                  type="text"
                  value={form.prepTime}
                  onChange={(e) => setForm((p) => ({ ...p, prepTime: e.target.value }))}
                  placeholder="25 mins"
                  className="app-input"
                  style={{ fontSize: '16px' }}
                />
              </div>

              <div>
                <label className="app-label">Availability</label>
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, isAvailable: !p.isAvailable }))}
                  style={{
                    width: '100%',
                    minHeight: '46px',
                    borderRadius: '12px',
                    border: form.isAvailable ? '1.5px solid rgba(16,185,129,0.45)' : '1.5px solid rgba(239,68,68,0.4)',
                    background: form.isAvailable ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.1)',
                    color: form.isAvailable ? '#10b981' : '#ef4444',
                    fontFamily: 'Plus Jakarta Sans',
                    fontWeight: 800,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.35rem',
                  }}
                >
                  <CheckCircle2 size={15} />
                  <span>{form.isAvailable ? 'Available Now' : 'Marked Sold Out'}</span>
                </button>
              </div>
            </div>

            <div>
              <label className="app-label">Menu Description</label>
              <textarea
                rows={4}
                value={form.desc}
                onChange={(e) => setForm((p) => ({ ...p, desc: e.target.value }))}
                placeholder="Portion size, spice level, sides included..."
                className="app-textarea"
                style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', fontSize: '16px', boxSizing: 'border-box' }}
              />
            </div>

            <button
              type="submit"
              disabled={saving || uploadingPhoto}
              className="app-btn app-btn-accent"
              style={{ minHeight: '52px', borderRadius: '15px', fontWeight: 900, fontSize: '0.96rem' }}
            >
              {saving ? 'Publishing...' : isEditing ? 'Save Menu Changes' : 'Publish to Food Menu'}
            </button>
          </form>
        )}
      </div>

      <StyleCornerLoadingOverlay
        visible={saving}
        label="StyleCorner"
        sublabel={isEditing ? 'Updating Food Menu...' : 'Publishing Dish to Food Menu...'}
        durationMs={1500}
      />
    </PageContainer>
  );
};

export default FoodVendorItemFormPage;
