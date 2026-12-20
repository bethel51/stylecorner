/**
 * Responsive CDN image URL optimizer.
 * Automatically rewrites Cloudinary & Unsplash URLs to serve lightweight
 * auto-formatted (WebP/AVIF) sized thumbnails instead of full-resolution uploads.
 */
export const optimizeImageUrl = (url, maxWidth = 600) => {
  if (!url || typeof url !== 'string') return url;
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('blob:') || trimmed.startsWith('/')) {
    return trimmed;
  }

  // Cloudinary CDN: inject f_auto,q_auto:good,w_<width>,c_limit after /image/upload/
  if (trimmed.includes('res.cloudinary.com') && trimmed.includes('/image/upload/')) {
    const [prefix, rest] = trimmed.split('/image/upload/');
    if (!rest) return trimmed;
    // Skip if explicit transform already applied
    if (/^(f_auto|q_auto|w_\d+|c_)/.test(rest)) return trimmed;
    return `${prefix}/image/upload/f_auto,q_auto:good,w_${maxWidth},c_limit/${rest}`;
  }

  // Unsplash CDN: clamp width & quality cleanly
  if (trimmed.includes('images.unsplash.com/')) {
    try {
      const parsed = new URL(trimmed);
      const currentW = parseInt(parsed.searchParams.get('w') || '0', 10);
      if (!currentW || currentW > maxWidth) {
        parsed.searchParams.set('w', String(maxWidth));
      }
      parsed.searchParams.set('auto', 'format');
      parsed.searchParams.set('q', '75');
      return parsed.toString();
    } catch {
      return trimmed;
    }
  }

  return trimmed;
};
