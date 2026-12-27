import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  Store,
  Upload,
  ShieldCheck,
  Package,
} from 'lucide-react';
import { api } from '../services/api';
import { uploadToCloudinary } from '../services/cloudinary';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { PageContainer } from '../components/common/PageContainer';
import { StyleCornerLoader, StyleCornerLoadingOverlay } from '../components/common/StyleCornerLoader';
import { VendorActivationGate, isVendorAccountActivated } from '../components/vendor/VendorActivationGate';

const STORE_CATEGORIES = [
  'Hair',
  'Skincare',
  'Makeup',
  'Nails',
  'Tools',
  'Snacks',
  'Fashion',
  'Accessories',
  'Other',
];

export const VendorProductFormPage = () => {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, updateUser, showToast } = useAuth();
  const { isDark } = useTheme();

  const isEditing = Boolean(id);
  const [activatedOverride, setActivatedOverride] = useState(false);
  const isActivated = activatedOverride || isVendorAccountActivated(user);

  const initialProduct = location.state?.product || null;
  const [loadingProduct, setLoadingProduct] = useState(isEditing && !initialProduct);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: initialProduct?.title || '',
    category: initialProduct?.category || 'Hair',
    price: initialProduct?.price ? String(initialProduct.price) : '',
    stock: initialProduct?.stock !== undefined ? String(initialProduct.stock) : '20',
    badge: initialProduct?.badge || '',
    desc: initialProduct?.desc || '',
    image: initialProduct?.image || '',
  });

  useEffect(() => {
    if (!isEditing || initialProduct || !isActivated) return;
    setLoadingProduct(true);
    api.getVendorProducts()
      .then((list) => {
        const found = Array.isArray(list) ? list.find((x) => String(x._id) === String(id)) : null;
        if (found) {
          setForm({
            title: found.title || '',
            category: found.category || 'Hair',
            price: String(found.price || ''),
            stock: found.stock !== undefined ? String(found.stock) : '20',
            badge: found.badge || '',
            desc: found.desc || '',
            image: found.image || '',
          });
        } else {
          showToast('Store item not found.', 'error');
          navigate('/vendor-dashboard', { replace: true });
        }
      })
      .catch(() => {
        showToast('Could not load store item.', 'error');
        navigate('/vendor-dashboard', { replace: true });
      })
      .finally(() => setLoadingProduct(false));
  }, [id, isEditing, initialProduct, isActivated]);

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
      showToast('Product photo uploaded!', 'success');
    } catch (err) {
      showToast(err.message || 'Photo upload failed.', 'error');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.price || Number(form.price) <= 0 || !form.image.trim()) {
      showToast('Please enter item name, valid price, and upload a photo.', 'error');
      return;
    }
    const startMs = Date.now();
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        category: form.category,
        price: Number(form.price),
        stock: Number(form.stock || 20),
        badge: form.badge.trim(),
        desc: form.desc.trim(),
        image: form.image.trim(),
      };
      if (isEditing) {
        await api.updateVendorProduct(id, payload);
      } else {
        await api.createVendorProduct(payload);
      }
      const remaining = Math.max(0, 1500 - (Date.now() - startMs));
      if (remaining > 0) await new Promise((r) => setTimeout(r, remaining));
      showToast(isEditing ? 'Store item updated!' : 'Item published live to Store page!', 'success');
      navigate('/vendor-dashboard', { replace: true });
    } catch (err) {
      showToast(err.message || 'Failed to save product.', 'error');
      setSaving(false);
    }
  };

  const cardBg = isDark ? '#151824' : '#ffffff';
  const cardBorder = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
  const textPrimary = isDark ? '#ffffff' : '#0F172A';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';

  return (
    <PageContainer title={isEditing ? 'Edit Store Product' : 'Post Store Product'} showBack={true}>
      <div style={{ maxWidth: '580px', margin: '0.25rem auto 4.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
          <button
            type="button"
            onClick={() => navigate('/vendor-dashboard')}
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
            <ArrowLeft size={15} /> Back to Store Hub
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
            <ShieldCheck size={12} /> {user?.businessName || 'Store Vendor'}
          </span>
        </div>

        <div
          style={{
            background: isDark
              ? 'linear-gradient(135deg, rgba(245, 185, 66, 0.14) 0%, #151824 100%)'
              : 'linear-gradient(135deg, #fef9ec 0%, #ffffff 100%)',
            borderRadius: '22px',
            border: '1px solid rgba(245, 185, 66, 0.35)',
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
              background: 'linear-gradient(135deg, #f5b942 0%, #d49617 100%)',
              color: '#0c0e14',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Store size={23} />
          </div>
          <div>
            <h1 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.3rem', fontWeight: 900, color: textPrimary, margin: '0 0 0.2rem' }}>
              {isEditing ? 'Edit Store Product' : 'Post New Store Product'}
            </h1>
            <p style={{ fontSize: '0.78rem', color: textSecondary, margin: 0, lineHeight: 1.4 }}>
              Published items go live on the public Store tagged with your vendor badge and storefront link.
            </p>
          </div>
        </div>

        {loadingProduct ? (
          <StyleCornerLoader size="md" label="StyleCorner" sublabel="Loading product details..." minHeight="40vh" />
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
            <div>
              <label className="app-label">Product Photo *</label>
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
                    <img src={form.image} alt="Product Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </div>
                ) : (
                  <div style={{ padding: '1.25rem 0.5rem', textAlign: 'center', color: textSecondary }}>
                    <Package size={32} color="#f5b942" style={{ opacity: 0.75, marginBottom: '0.4rem' }} />
                    <div style={{ fontSize: '0.8rem', fontWeight: 700 }}>Upload a crisp product image</div>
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
                  <span>{uploadingPhoto ? 'Uploading Photo...' : form.image ? 'Change Product Photo' : 'Upload Product Photo'}</span>
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} disabled={uploadingPhoto} style={{ display: 'none' }} />
                </label>
              </div>
            </div>

            <div>
              <label className="app-label">Product Name *</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. Chin-Chin Jar, Shea Butter, Silk Scarf"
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
                  {STORE_CATEGORIES.map((c) => (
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
                  placeholder="4500"
                  className="app-input"
                  style={{ fontSize: '16px' }}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div>
                <label className="app-label">Stock Quantity</label>
                <input
                  type="number"
                  min="0"
                  value={form.stock}
                  onChange={(e) => setForm((p) => ({ ...p, stock: e.target.value }))}
                  className="app-input"
                  style={{ fontSize: '16px' }}
                />
              </div>
              <div>
                <label className="app-label">Tag Badge (Optional)</label>
                <input
                  type="text"
                  value={form.badge}
                  onChange={(e) => setForm((p) => ({ ...p, badge: e.target.value }))}
                  placeholder="e.g. Fresh, New, Popular"
                  className="app-input"
                  style={{ fontSize: '16px' }}
                />
              </div>
            </div>

            <div>
              <label className="app-label">Description</label>
              <textarea
                rows={4}
                value={form.desc}
                onChange={(e) => setForm((p) => ({ ...p, desc: e.target.value }))}
                placeholder="Describe ingredients, pack size, usage, or delivery notes..."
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
              {saving ? 'Publishing...' : isEditing ? 'Save Changes' : 'Publish Item to Store'}
            </button>
          </form>
        )}
      </div>

      <StyleCornerLoadingOverlay
        visible={saving}
        label="StyleCorner"
        sublabel={isEditing ? 'Updating Store Product...' : 'Publishing Item to Store...'}
        durationMs={1500}
      />
    </PageContainer>
  );
};

export default VendorProductFormPage;
