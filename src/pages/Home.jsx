import React, { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Scissors,
  User,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  QrCode,
  Wallet,
  Layers,
  Sun,
  Moon,
  Compass,
  Check,
} from "lucide-react";
import { SEOHead } from "../components/common/SEOHead";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { PageContainer } from "../components/common/PageContainer";
import { PushNotificationManager } from "../components/common/PushNotificationManager";
import { preloadRoute } from "../App";
import { useEffect } from "react";

/* ─── Role data ───────────────────────────────────────────────── */
const ROLES = [
  {
    id: "customer",
    label: "Client",
    sub: "Book & Discover",
    tagline: "Your personal beauty concierge.",
    description:
      "Browse verified specialists, book appointments and get matched by AI — all from one place.",
    badge: { text: "Book Sessions", color: "#10b981", bg: "rgba(16,185,129,0.14)", border: "rgba(16,185,129,0.3)" },
    icon: User,
    accentColor: "#F5B942",
    pills: [
      { icon: ShieldCheck, color: "#10b981", label: "Escrow Protected" },
      { icon: QrCode,      color: "#F5B942", label: "Digital Check‑In" },
    ],
    cta: "Continue as Client",
    // Gradient backgrounds per theme
    bgDark:  "radial-gradient(ellipse 85% 70% at 50% 0%, rgba(245,185,66,0.09) 0%, #07080B 65%)",
    bgLight: "radial-gradient(ellipse 85% 70% at 50% 0%, rgba(245,185,66,0.12) 0%, #F9F5EE 65%)",
    illustrationBg: "linear-gradient(135deg, rgba(245,185,66,0.18) 0%, rgba(232,145,45,0.08) 100%)",
  },
  {
    id: "staff",
    label: "Specialist",
    sub: "Earn & Grow",
    tagline: "Build your brand. Get paid.",
    description:
      "Showcase your portfolio, receive booking requests and collect payments directly to your wallet.",
    badge: { text: "Earn & Grow", color: "#F5B942", bg: "rgba(245,185,66,0.14)", border: "rgba(245,185,66,0.35)" },
    icon: Scissors,
    accentColor: "#F5B942",
    pills: [
      { icon: Layers, color: "#a855f7", label: "Lookbook Showcase" },
      { icon: Wallet, color: "#10b981", label: "Direct Wallet Payout" },
    ],
    cta: "Continue as Specialist",
    bgDark:  "radial-gradient(ellipse 85% 70% at 50% 0%, rgba(168,85,247,0.07) 0%, #07080B 65%)",
    bgLight: "radial-gradient(ellipse 85% 70% at 50% 0%, rgba(168,85,247,0.07) 0%, #F9F5EE 65%)",
    illustrationBg: "linear-gradient(135deg, rgba(168,85,247,0.15) 0%, rgba(245,185,66,0.08) 100%)",
  },
];

export const Home = () => {
  const navigate = useNavigate();
  const { isAuthenticated, role, user } = useAuth();
  const { toggleTheme, isDark } = useTheme();

  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState(null); // "left" | "right"
  const [animating, setAnimating] = useState(false);
  const touchStartX = useRef(null);
  const touchStartY = useRef(null);

  useEffect(() => {
    preloadRoute("/signup");
    preloadRoute("/login");
    preloadRoute("/services");
    preloadRoute("/experts");
    preloadRoute("/ai-matcher");
  }, []);

  const activeRole = ROLES[activeIndex];

  const goTo = (nextIndex, dir) => {
    if (animating || nextIndex === activeIndex) return;
    setDirection(dir);
    setAnimating(true);
    setTimeout(() => {
      setActiveIndex(nextIndex);
      setAnimating(false);
      setDirection(null);
    }, 320);
  };

  const goLeft  = () => goTo((activeIndex - 1 + ROLES.length) % ROLES.length, "right");
  const goRight = () => goTo((activeIndex + 1) % ROLES.length, "left");

  /* Touch swipe */
  const onTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };
  const onTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = Math.abs(e.changedTouches[0].clientY - touchStartY.current);
    if (Math.abs(dx) > 50 && dy < 60) {
      dx < 0 ? goRight() : goLeft();
    }
    touchStartX.current = null;
    touchStartY.current = null;
  };

  const handleProceed = () => navigate(`/signup?role=${activeRole.id}`);
  const handleGuest   = () => navigate("/services");

  /* ─── Slide animation offsets ─────────────────────────────── */
  const slideOut = direction === "left"  ? "-8%"  : direction === "right" ? "8%"  : "0%";

  const cardStyle = {
    position: "absolute",
    inset: 0,
    display: "flex",
    flexDirection: "column",
    transition: animating ? "none" : "opacity 0.32s ease, transform 0.32s cubic-bezier(0.16,1,0.3,1)",
  };

  return (
    <PageContainer hideHeader hideNav noPadding>
      <SEOHead
        title="Book Barbers, Hairstylists, Nail Techs & Lash Artists"
        description="Book top-rated beauty professionals on Style Corner. Connect with verified barbers, hairstylists, wig installers, nail technicians, and lash artists."
        canonicalPath="/"
        keywords="beauty professionals, nail technicians, lash artists, hairstylists, barbers, wig installers, salon booking"
      />

      <style>{`
        @keyframes floatUp {
          0%,100% { transform: translateY(0); }
          50%      { transform: translateY(-8px); }
        }
        @keyframes fadeSlideUp {
          from { opacity: 0; transform: translateY(18px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes shimmerGold {
          0%   { background-position: -200% 0; }
          100% { background-position:  200% 0; }
        }
        .role-cta-btn {
          position: relative;
          background: linear-gradient(135deg, #F5B942 0%, #E8912D 100%);
          border: none;
          border-radius: 18px;
          width: 100%;
          min-height: 56px;
          color: #08090C;
          font-family: Outfit, sans-serif;
          font-size: 1.05rem;
          font-weight: 900;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.55rem;
          box-shadow: 0 10px 30px -6px rgba(245,185,66,0.5);
          transition: transform 0.18s cubic-bezier(0.16,1,0.3,1), box-shadow 0.18s ease;
          -webkit-tap-highlight-color: transparent;
          letter-spacing: -0.01em;
        }
        .role-cta-btn:hover  { transform: translateY(-2px); box-shadow: 0 16px 36px -6px rgba(245,185,66,0.65); }
        .role-cta-btn:active { transform: scale(0.985); }

        .ghost-btn {
          background: transparent;
          border: 1.5px solid;
          border-radius: 16px;
          width: 100%;
          min-height: 48px;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          font-family: Outfit, sans-serif;
          font-size: 0.9rem;
          font-weight: 700;
          transition: transform 0.18s ease, background 0.18s ease, border-color 0.18s ease;
          -webkit-tap-highlight-color: transparent;
        }
        .ghost-btn:hover  { transform: translateY(-2px); }
        .ghost-btn:active { transform: scale(0.985); }

        .nav-arrow {
          width: 44px;
          height: 44px;
          border-radius: 50%;
          border: 1.5px solid;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: transform 0.18s ease, background 0.18s ease;
          -webkit-tap-highlight-color: transparent;
          flex-shrink: 0;
        }
        .nav-arrow:hover  { transform: scale(1.08); }
        .nav-arrow:active { transform: scale(0.95); }

        .pill-tag {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          padding: 0.25rem 0.65rem;
          border-radius: 50px;
          font-size: 0.72rem;
          font-weight: 700;
          font-family: 'Plus Jakarta Sans', sans-serif;
          letter-spacing: 0.01em;
        }
      `}</style>

      {/* ── Full viewport wrapper ── */}
      <div
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        style={{
          minHeight: "100vh",
          height: "100dvh",
          width: "100%",
          background: isDark
            ? "radial-gradient(circle at 50% 10%, #0E1118 0%, #07080B 90%)"
            : "radial-gradient(circle at 50% 10%, #FFFFFF 0%, #F8F5EE 100%)",
          display: "flex",
          flexDirection: "column",
          overflowX: "hidden",
          overflowY: "auto",
          WebkitOverflowScrolling: "touch",
          position: "relative",
          boxSizing: "border-box",
        }}
      >
        {/* ── Top Bar ── */}
        <header
          style={{
            width: "100%",
            maxWidth: "480px",
            margin: "0 auto",
            padding: "calc(env(safe-area-inset-top,0px) + 0.9rem) 1.25rem 0",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            boxSizing: "border-box",
            flexShrink: 0,
            zIndex: 20,
            position: "relative",
          }}
        >
          {/* Brand mark */}
          <div
            onClick={() => navigate("/")}
            style={{ display: "flex", alignItems: "center", gap: "0.6rem", cursor: "pointer", userSelect: "none" }}
          >
            <div
              style={{
                width: "36px", height: "36px", borderRadius: "11px", overflow: "hidden",
                border: "1.5px solid rgba(245,185,66,0.4)",
                boxShadow: "0 4px 14px rgba(245,185,66,0.2)",
                background: "#08090C", flexShrink: 0,
              }}
            >
              <img src="/pwa-icon-192.png" alt="Style Corner" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontFamily: "Outfit,sans-serif", fontSize: "0.95rem", fontWeight: 900, letterSpacing: "-0.015em", color: isDark ? "#FFF" : "#0F172A", lineHeight: 1.1 }}>
                Style Corner
              </span>
              <span style={{ fontSize: "0.62rem", fontWeight: 800, color: "#F5B942", letterSpacing: "0.08em", textTransform: "uppercase" }}>
                Atelier
              </span>
            </div>
          </div>

          {/* Theme + Notifications */}
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <PushNotificationManager />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              style={{
                background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)",
                border: `1.5px solid ${isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)"}`,
                borderRadius: "12px", width: "38px", height: "38px",
                display: "flex", alignItems: "center", justifyContent: "center",
                cursor: "pointer", color: "#F5B942",
                backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)",
                transition: "all 0.18s ease",
              }}
            >
              {isDark ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
        </header>

        {/* ── Authenticated fast-track banner ── */}
        {isAuthenticated && (
          <div style={{ width: "100%", maxWidth: "480px", margin: "0.75rem auto 0", padding: "0 1.25rem", boxSizing: "border-box", zIndex: 10, position: "relative" }}>
            <div
              onClick={() => navigate(role === "staff" ? "/expert-dashboard" : "/customer-dashboard")}
              style={{
                background: isDark
                  ? "linear-gradient(135deg, rgba(16,185,129,0.12) 0%, rgba(245,185,66,0.08) 100%)"
                  : "linear-gradient(135deg, rgba(16,185,129,0.10) 0%, rgba(245,185,66,0.12) 100%)",
                border: `1.5px solid ${isDark ? "rgba(16,185,129,0.35)" : "rgba(16,185,129,0.45)"}`,
                borderRadius: "16px", padding: "0.85rem 1.1rem",
                display: "flex", alignItems: "center", justifyContent: "space-between",
                cursor: "pointer", boxSizing: "border-box",
                boxShadow: "0 6px 20px -4px rgba(16,185,129,0.15)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "0.7rem" }}>
                <div style={{ width: "34px", height: "34px", borderRadius: "10px", background: "rgba(16,185,129,0.18)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Check size={18} color="#10b981" strokeWidth={2.8} />
                </div>
                <div>
                  <div style={{ fontSize: "0.84rem", fontWeight: 800, color: isDark ? "#FFF" : "#0F172A", fontFamily: "Outfit,sans-serif" }}>
                    Signed in as <span style={{ color: "#F5B942" }}>{user?.firstname || user?.fullName || "Member"}</span>
                  </div>
                  <div style={{ fontSize: "0.73rem", color: isDark ? "#94a3b8" : "#64748b", marginTop: "1px" }}>
                    Tap to open your {role === "staff" ? "Expert" : "Customer"} Dashboard
                  </div>
                </div>
              </div>
              <ArrowRight size={15} color="#F5B942" strokeWidth={2.5} />
            </div>
          </div>
        )}

        {/* ── Carousel hero section ── */}
        <div
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "1.25rem 1.25rem 0.75rem",
            boxSizing: "border-box",
            position: "relative",
            minHeight: 0,
          }}
        >
          {/* Ambient glow that changes per role */}
          <div
            key={`glow-${activeIndex}`}
            style={{
              position: "absolute",
              top: "-5%",
              left: "50%",
              transform: "translateX(-50%)",
              width: "clamp(260px, 70vw, 600px)",
              height: "clamp(260px, 70vw, 600px)",
              borderRadius: "50%",
              background: activeIndex === 0
                ? "radial-gradient(circle, rgba(245,185,66,0.14) 0%, transparent 70%)"
                : "radial-gradient(circle, rgba(168,85,247,0.10) 0%, transparent 70%)",
              filter: "blur(70px)",
              pointerEvents: "none",
              transition: "background 0.5s ease",
            }}
          />

          {/* ── Card container ── */}
          <div
            style={{
              width: "100%",
              maxWidth: "420px",
              position: "relative",
              minHeight: "clamp(300px, 55vw, 420px)",
            }}
          >
            {ROLES.map((r, i) => {
              const isActive = i === activeIndex;
              const RoleIcon = r.icon;

              // Slide positions
              let translateX = "0%";
              let opacity = 1;
              if (!isActive) {
                // inactive cards sit off to the right (or left during animation)
                translateX = i > activeIndex ? "100%" : "-100%";
                if (animating) {
                  translateX = direction === "left" ? "-100%" : "100%";
                }
                opacity = 0;
              } else if (animating) {
                translateX = slideOut;
                opacity = 0;
              }

              return (
                <div
                  key={r.id}
                  style={{
                    ...cardStyle,
                    transform: `translateX(${translateX})`,
                    opacity,
                    pointerEvents: isActive && !animating ? "auto" : "none",
                  }}
                >
                  {/* ── The Card ── */}
                  <div
                    style={{
                      background: isDark
                        ? `linear-gradient(160deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0.01) 100%)`
                        : `linear-gradient(160deg, rgba(255,255,255,0.95) 0%, rgba(248,245,238,0.6) 100%)`,
                      border: `1.5px solid ${isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.07)"}`,
                      borderRadius: "28px",
                      padding: "clamp(1.25rem, 4vw, 2rem) clamp(1rem, 4vw, 1.75rem) clamp(1.25rem, 4vw, 1.75rem)",
                      backdropFilter: "blur(16px)",
                      WebkitBackdropFilter: "blur(16px)",
                      boxShadow: isDark
                        ? "0 24px 60px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.06)"
                        : "0 16px 48px rgba(0,0,0,0.08), inset 0 1px 0 rgba(255,255,255,0.9)",
                      boxSizing: "border-box",
                      overflow: "hidden",
                      display: "flex",
                      flexDirection: "column",
                      gap: "1.1rem",
                    }}
                  >
                    {/* Top row: icon + badge */}
                    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
                      {/* Floating icon */}
                      <div
                        style={{
                          width: "72px", height: "72px", borderRadius: "22px",
                          background: r.illustrationBg,
                          border: `1.5px solid ${isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)"}`,
                          display: "flex", alignItems: "center", justifyContent: "center",
                          animation: "floatUp 4s ease-in-out infinite",
                          boxShadow: `0 12px 30px rgba(0,0,0,0.12)`,
                        }}
                      >
                        <RoleIcon size={32} color="#F5B942" strokeWidth={1.6} />
                      </div>

                      {/* Badge */}
                      <span
                        style={{
                          display: "inline-flex", alignItems: "center", gap: "0.35rem",
                          fontSize: "0.7rem", fontWeight: 800,
                          padding: "0.22rem 0.75rem", borderRadius: "50px",
                          background: r.badge.bg, color: r.badge.color,
                          border: `1px solid ${r.badge.border}`,
                          fontFamily: "Outfit,sans-serif", letterSpacing: "0.04em",
                        }}
                      >
                        {r.badge.text}
                      </span>
                    </div>

                    {/* Title block */}
                    <div>
                      <p
                        style={{
                          margin: "0 0 0.3rem",
                          fontSize: "0.78rem", fontWeight: 800,
                          color: "#F5B942", letterSpacing: "0.1em",
                          textTransform: "uppercase", fontFamily: "Plus Jakarta Sans,sans-serif",
                        }}
                      >
                        {r.sub}
                      </p>
                      <h2
                        style={{
                          margin: "0 0 0.5rem",
                          fontFamily: "Outfit,sans-serif",
                          fontSize: "clamp(2rem, 7vw, 2.6rem)",
                          fontWeight: 900,
                          letterSpacing: "-0.03em",
                          color: isDark ? "#FFFFFF" : "#0F172A",
                          lineHeight: 1.05,
                        }}
                      >
                        {r.label}
                      </h2>
                      <p
                        style={{
                          margin: 0,
                          fontSize: "1rem", fontWeight: 600, fontStyle: "italic",
                          color: isDark ? "#94a3b8" : "#64748b",
                          fontFamily: "Plus Jakarta Sans,sans-serif",
                          lineHeight: 1.4,
                        }}
                      >
                        {r.tagline}
                      </p>
                    </div>

                    {/* Description */}
                    <p
                      style={{
                        margin: 0, fontSize: "0.9rem", lineHeight: 1.6,
                        color: isDark ? "#94a3b8" : "#64748b",
                        fontFamily: "Plus Jakarta Sans,sans-serif",
                      }}
                    >
                      {r.description}
                    </p>

                    {/* Feature pills */}
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                      {r.pills.map((pill) => {
                        const PillIcon = pill.icon;
                        return (
                          <span
                            key={pill.label}
                            className="pill-tag"
                            style={{
                              background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
                              border: `1px solid ${isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.07)"}`,
                              color: isDark ? "#cbd5e1" : "#475569",
                            }}
                          >
                            <PillIcon size={12} color={pill.color} />
                            {pill.label}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* ── Navigation row: arrows + dots ── */}
          <div
            style={{
              display: "flex", alignItems: "center", justifyContent: "space-between",
              width: "100%", maxWidth: "420px",
              marginTop: "1.5rem",
              gap: "0.75rem",
            }}
          >
            {/* Left arrow */}
            <button
              type="button"
              onClick={goLeft}
              className="nav-arrow"
              aria-label="Previous role"
              style={{
                background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
                borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)",
                color: isDark ? "#94a3b8" : "#64748b",
              }}
            >
              <ChevronLeft size={20} />
            </button>

            {/* Dot indicators */}
            <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
              {ROLES.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => goTo(i, i > activeIndex ? "left" : "right")}
                  aria-label={`Select role ${i + 1}`}
                  style={{
                    width: i === activeIndex ? "24px" : "8px",
                    height: "8px",
                    borderRadius: "50px",
                    background: i === activeIndex ? "#F5B942" : isDark ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.15)",
                    border: "none",
                    cursor: "pointer",
                    padding: 0,
                    transition: "all 0.3s cubic-bezier(0.16,1,0.3,1)",
                    boxShadow: i === activeIndex ? "0 0 0 3px rgba(245,185,66,0.2)" : "none",
                  }}
                />
              ))}
            </div>

            {/* Right arrow */}
            <button
              type="button"
              onClick={goRight}
              className="nav-arrow"
              aria-label="Next role"
              style={{
                background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
                borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)",
                color: isDark ? "#94a3b8" : "#64748b",
              }}
            >
              <ChevronRight size={20} />
            </button>
          </div>

          {/* Swipe hint (shown once) */}
          <p
            style={{
              marginTop: "0.65rem",
              fontSize: "0.73rem", fontWeight: 600,
              color: isDark ? "#475569" : "#94a3b8",
              fontFamily: "Plus Jakarta Sans,sans-serif",
              letterSpacing: "0.02em",
              textAlign: "center",
            }}
          >
            Swipe or tap arrows to switch role
          </p>
        </div>

        {/* ── Bottom action panel ── */}
        <div
          style={{
            width: "100%",
            maxWidth: "480px",
            margin: "0 auto",
            padding: "0 1.25rem calc(env(safe-area-inset-bottom,0px) + 1.5rem)",
            boxSizing: "border-box",
            display: "flex",
            flexDirection: "column",
            gap: "0.75rem",
            flexShrink: 0,
          }}
        >
          {/* Primary CTA */}
          <button
            type="button"
            onClick={handleProceed}
            className="role-cta-btn"
          >
            <span>{activeRole.cta}</span>
            <ArrowRight size={19} strokeWidth={2.8} />
          </button>

          {/* Sign in row */}
          <div
            style={{
              display: "flex", alignItems: "center", justifyContent: "center",
              gap: "0.3rem", fontSize: "0.87rem",
              color: isDark ? "#64748b" : "#94a3b8",
              fontFamily: "Plus Jakarta Sans,sans-serif",
            }}
          >
            <span>Already have an account?</span>
            <button
              type="button"
              onClick={() => navigate("/login")}
              style={{
                background: "none", border: "none",
                color: "#F5B942", fontWeight: 800, cursor: "pointer",
                fontFamily: "Outfit,sans-serif",
                fontSize: "0.87rem", padding: "0.2rem 0.3rem",
              }}
            >
              Sign In
            </button>
          </div>

          {/* Divider */}
          <div style={{ display: "flex", alignItems: "center", gap: "0.85rem" }}>
            <div style={{ flex: 1, height: "1px", background: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.07)" }} />
            <span style={{ fontSize: "0.68rem", fontWeight: 800, color: isDark ? "#334155" : "#94a3b8", textTransform: "uppercase", letterSpacing: "0.08em" }}>
              or
            </span>
            <div style={{ flex: 1, height: "1px", background: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.07)" }} />
          </div>

          {/* Guest button */}
          <button
            type="button"
            onClick={handleGuest}
            className="ghost-btn"
            style={{
              borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)",
              color: isDark ? "#cbd5e1" : "#475569",
            }}
          >
            <Compass size={17} color="#F5B942" />
            <span>Explore as Guest</span>
          </button>

          {/* Footer nav links */}
          <div
            style={{
              display: "flex", alignItems: "center", justifyContent: "center",
              flexWrap: "wrap", gap: "0.4rem 1rem",
              paddingTop: "0.75rem",
              borderTop: `1px solid ${isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)"}`,
            }}
          >
            {[
              { label: "Services", path: "/services" },
              { label: "Specialists", path: "/experts" },
              { label: "Lookbook", path: "/gallery" },
              { label: "Store", path: "/store" },
              { label: "AI Matcher", path: "/ai-matcher" },
            ].map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => navigate(item.path)}
                style={{
                  background: "none", border: "none",
                  color: isDark ? "#475569" : "#94a3b8",
                  fontSize: "0.75rem", fontWeight: 600, cursor: "pointer",
                  fontFamily: "Plus Jakarta Sans,sans-serif",
                  padding: "0.15rem",
                  transition: "color 0.15s ease",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.color = "#F5B942")}
                onMouseLeave={(e) => (e.currentTarget.style.color = isDark ? "#475569" : "#94a3b8")}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </PageContainer>
  );
};
