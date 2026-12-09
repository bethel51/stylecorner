import React from 'react';
import { Plus, GraduationCap } from 'lucide-react';
import { getFacultyImage, getFacultyMeta } from '../../utils/faculties';

/**
 * Hero greeting card styled after the campus blue card reference:
 * - Soft blue diagonal gradient canvas (light & dark mode)
 * - Selected faculty's building photograph blended softly on the right
 * - Leaves the image zone cleanly blank when no photo exists for a faculty
 */
export const FacultyGreetingCard = ({
  firstname = '',
  email = '',
  faculty = '',
  department = '',
  isDark = false,
  onPrimaryAction = null,
  onEditFaculty = null,
  primaryLabel = 'Book a Service',
  previewMode = false,
}) => {
  const facultyMeta = getFacultyMeta(faculty);
  const facultyImage = getFacultyImage(faculty);
  const displayName = firstname?.trim() || email?.split('@')[0] || 'there';

  const hour = new Date().getHours();
  const timeGreeting = hour < 12 ? 'Good Morning,' : hour < 17 ? 'Good Afternoon,' : 'Good Evening,';

  const hasPhoto = Boolean(facultyImage);

  return (
    <div
      style={{
        position: 'relative',
        borderRadius: previewMode ? '20px' : '24px',
        padding: previewMode ? '1.05rem 1.1rem' : '1.35rem 1.25rem 1.2rem',
        background: isDark
          ? 'linear-gradient(135deg, #0b1326 0%, #101e3b 58%, #162a52 100%)'
          : 'linear-gradient(135deg, #f8fbff 0%, #eaf2ff 56%, #dbeafe 100%)',
        border: isDark
          ? '1px solid rgba(59, 130, 246, 0.28)'
          : '1px solid rgba(59, 130, 246, 0.16)',
        boxShadow: isDark
          ? '0 14px 34px -10px rgba(0, 0, 0, 0.6)'
          : '0 12px 30px -10px rgba(37, 99, 235, 0.14)',
        overflow: 'hidden',
        marginBottom: previewMode ? 0 : '1.25rem',
      }}
    >
      {/* Subtle sweeping curved ambient glow behind card content */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: '-35%',
          right: '-12%',
          width: '72%',
          height: '150%',
          borderRadius: '50%',
          background: isDark
            ? 'radial-gradient(circle, rgba(59, 130, 246, 0.16) 0%, rgba(37, 99, 235, 0) 70%)'
            : 'radial-gradient(circle, rgba(147, 197, 253, 0.42) 0%, rgba(219, 234, 254, 0) 72%)',
          pointerEvents: 'none',
          zIndex: 0,
        }}
      />

      {/* Right-hand Faculty Building Photo (ONLY rendered when this faculty has a real building photo; left blank otherwise) */}
      {hasPhoto && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            width: previewMode ? '52%' : '56%',
            pointerEvents: 'none',
            zIndex: 0,
            overflow: 'hidden',
          }}
        >
          <img
            src={facultyImage}
            alt={facultyMeta?.name || faculty}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: 'center center',
              opacity: isDark ? 0.68 : 0.94,
              display: 'block',
            }}
          />
          {/* Left diagonal fade blending the building seamlessly into the blue card */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: isDark
                ? 'linear-gradient(102deg, #0d172d 4%, rgba(13, 23, 45, 0.92) 24%, rgba(16, 30, 59, 0.48) 54%, rgba(22, 42, 82, 0.08) 100%), linear-gradient(180deg, rgba(16, 30, 59, 0.05) 55%, rgba(16, 30, 59, 0.65) 100%)'
                : 'linear-gradient(102deg, #eef5ff 4%, rgba(238, 245, 255, 0.92) 24%, rgba(227, 238, 255, 0.5) 54%, rgba(219, 234, 254, 0.06) 100%), linear-gradient(180deg, rgba(238, 245, 255, 0) 58%, rgba(230, 240, 255, 0.68) 100%)',
            }}
          />
        </div>
      )}

      {/* Foreground Content */}
      <div style={{ position: 'relative', zIndex: 2 }}>
        <div style={{ maxWidth: hasPhoto ? '64%' : '100%' }}>
          <div
            style={{
              fontFamily: 'var(--font-body, "Plus Jakarta Sans", sans-serif)',
              fontSize: previewMode ? '0.78rem' : '0.92rem',
              fontWeight: 600,
              color: isDark ? '#93c5fd' : '#64748b',
              marginBottom: '0.1rem',
              lineHeight: 1.25,
            }}
          >
            {timeGreeting}
          </div>

          <h1
            style={{
              fontFamily: 'var(--font-heading, "Plus Jakarta Sans", sans-serif)',
              fontSize: previewMode ? '1.35rem' : 'clamp(1.65rem, 5vw, 2.05rem)',
              fontWeight: 900,
              color: isDark ? '#ffffff' : '#0b1c48',
              margin: '0 0 0.4rem',
              letterSpacing: '-0.03em',
              lineHeight: 1.08,
            }}
          >
            {displayName}
          </h1>

          <p
            style={{
              fontFamily: 'var(--font-body, "Plus Jakarta Sans", sans-serif)',
              color: isDark ? '#cbd5e1' : '#475569',
              fontSize: previewMode ? '0.73rem' : '0.84rem',
              margin: '0 0 0.7rem',
              fontWeight: 500,
              lineHeight: 1.45,
            }}
          >
            Here&apos;s what&apos;s happening with your StyleCorner account today.
          </p>

          {(faculty || department) ? (
            <div
              onClick={!previewMode && onEditFaculty ? onEditFaculty : undefined}
              role={!previewMode && onEditFaculty ? 'button' : undefined}
              tabIndex={!previewMode && onEditFaculty ? 0 : undefined}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.26rem 0.62rem',
                borderRadius: '50px',
                background: isDark ? 'rgba(15, 23, 42, 0.72)' : 'rgba(255, 255, 255, 0.86)',
                border: isDark ? '1px solid rgba(96, 165, 250, 0.3)' : '1px solid rgba(37, 99, 235, 0.18)',
                color: isDark ? '#bfdbfe' : '#1e3a8a',
                fontSize: previewMode ? '0.64rem' : '0.7rem',
                fontWeight: 700,
                fontFamily: 'Plus Jakarta Sans, sans-serif',
                backdropFilter: 'blur(6px)',
                marginBottom: previewMode ? '0.75rem' : '0.95rem',
                cursor: !previewMode && onEditFaculty ? 'pointer' : 'default',
                maxWidth: '100%',
              }}
            >
              <GraduationCap size={12} style={{ flexShrink: 0, color: isDark ? '#60a5fa' : '#2563eb' }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {[facultyMeta?.shortName || faculty, department].filter(Boolean).join(' · ')}
              </span>
            </div>
          ) : !previewMode && onEditFaculty ? (
            <button
              type="button"
              onClick={onEditFaculty}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.26rem 0.65rem',
                borderRadius: '50px',
                background: isDark ? 'rgba(59, 130, 246, 0.14)' : 'rgba(255, 255, 255, 0.85)',
                border: isDark ? '1px dashed rgba(96, 165, 250, 0.45)' : '1px dashed rgba(37, 99, 235, 0.35)',
                color: isDark ? '#93c5fd' : '#1d4ed8',
                fontSize: '0.7rem',
                fontWeight: 700,
                fontFamily: 'Plus Jakarta Sans, sans-serif',
                marginBottom: '0.95rem',
                cursor: 'pointer',
              }}
            >
              <GraduationCap size={12} />
              <span>+ Select Faculty &amp; Department</span>
            </button>
          ) : (
            <div style={{ height: previewMode ? '0.4rem' : '0.6rem' }} />
          )}
        </div>

        {/* Bright Blue Gradient Pill CTA Button */}
        <button
          type="button"
          onClick={previewMode ? undefined : onPrimaryAction}
          style={{
            width: '100%',
            minHeight: previewMode ? '38px' : '46px',
            borderRadius: '50px',
            border: 'none',
            background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
            color: '#ffffff',
            fontFamily: 'var(--font-heading, "Plus Jakarta Sans", sans-serif)',
            fontSize: previewMode ? '0.78rem' : '0.88rem',
            fontWeight: 800,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.45rem',
            cursor: previewMode ? 'default' : 'pointer',
            boxShadow: isDark
              ? '0 8px 22px rgba(37, 99, 235, 0.4)'
              : '0 8px 22px rgba(37, 99, 235, 0.3)',
            pointerEvents: previewMode ? 'none' : 'auto',
            touchAction: 'manipulation',
            WebkitTapHighlightColor: 'transparent',
          }}
        >
          <Plus size={previewMode ? 15 : 17} strokeWidth={2.8} />
          <span>{primaryLabel}</span>
        </button>
      </div>
    </div>
  );
};
