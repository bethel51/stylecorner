import React, { useState, useEffect } from 'react';
import { Camera, Loader2 } from 'lucide-react';
import { Avatar } from '../common/Avatar';
import { uploadToCloudinary } from '../../services/cloudinary';
import { useAuth } from '../../context/AuthContext';

/**
 * Displays a vendor's store/kitchen profile picture with a one-tap camera upload badge.
 * Immediately syncs the uploaded Cloudinary URL to the user's profile (`avatarUrl`).
 */
export const VendorAvatarUpload = ({ accent = '#f5b942', label = 'Brand Logo' }) => {
  const { user, updateProfile, showToast } = useAuth();
  const [previewUrl, setPreviewUrl] = useState(user?.avatarUrl || '');
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!uploading) {
      setPreviewUrl(user?.avatarUrl || '');
    }
  }, [user?.avatarUrl, uploading]);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file.', 'error');
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    setUploading(true);
    try {
      const url = await uploadToCloudinary(file);
      setPreviewUrl(url);
      await updateProfile({ avatarUrl: url });
    } catch (err) {
      setPreviewUrl(user?.avatarUrl || '');
      showToast(err.message || 'Failed to upload profile photo.', 'error');
    } finally {
      URL.revokeObjectURL(objectUrl);
      setUploading(false);
    }
  };

  const displayName = user?.businessName || user?.firstname || 'Vendor';

  return (
    <div style={{ position: 'relative', flexShrink: 0 }} title={`Update ${label}`}>
      <Avatar
        src={previewUrl || user?.avatarUrl || ''}
        name={displayName}
        size={64}
        borderRadius="18px"
      />
      <label
        style={{
          position: 'absolute',
          right: '-4px',
          bottom: '-4px',
          width: '28px',
          height: '28px',
          borderRadius: '50%',
          background: accent,
          color: '#0c0e14',
          border: '2px solid #0c0e14',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: uploading ? 'wait' : 'pointer',
          boxShadow: '0 4px 12px rgba(0,0,0,0.35)',
        }}
        aria-label={`Upload ${label}`}
      >
        {uploading ? (
          <Loader2 size={13} className="spin" />
        ) : (
          <Camera size={13} strokeWidth={2.4} />
        )}
        <input
          type="file"
          accept="image/*"
          disabled={uploading}
          onChange={handleFileChange}
          style={{ display: 'none' }}
        />
      </label>
    </div>
  );
};
