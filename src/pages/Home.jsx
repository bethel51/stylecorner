import React, { useState, useRef, useEffect } from "react";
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
  Sparkles,
} from "lucide-react";
import { SEOHead } from "../components/common/SEOHead";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { PageContainer } from "../components/common/PageContainer";
import { PushNotificationManager } from "../components/common/PushNotificationManager";
import { preloadRoute } from "../App";

/* ─── Role data ───────────────────────────────────────────────── */
const ROLES = [
  {
    id: "customer",
    label: "Client",
    sub: "Book & Discover",
    tagline: "Your personal beauty concierge.",
    description:
      "Browse verified specialists, book appointments and get matched by AI — all from one place.",
    badge: {
      text: "Book Sessions",
      color: "#10b981",
      bg: "rgba(16, 185, 129, 0.12)",
      border: "rgba(16, 185, 129, 0.3)",
    },
    icon: User,
    accentColor: "#F5B942",
    pills: [
      { icon: ShieldCheck, color: "#10b981", label: "Escrow Protected" },
      { icon: QrCode, color: "#F5B942", label: "Digital Check‑In" },
    ],
    cta: "Continue as Client",
    ambientColor: "rgba(245, 185, 66, 0.14)",
    illustrationBg:
      "linear-gradient(135deg, rgba(245,185,66,0.22) 0%, rgba(232,145,45,0.12) 100%)",
  },
  {
    id: "staff",
    label: "Specialist",
    sub: "Earn & Grow",
    tagline: "Build your brand. Get paid.",
    description:
      "Showcase your portfolio, receive booking requests and collect payments directly to your wallet.",
    badge: {
      text: "Earn & Grow",
      color: "#F5B942",
      bg: "rgba(245, 185, 66, 0.14)",
      border: "rgba(245, 185, 66, 0.35)",
    },
    icon: Scissors,
    accentColor: "#F5B942",
    pills: [
      { icon: Layers, color: "#c084fc", label: "Lookbook Showcase" },
      { icon: Wallet, color: "#10b981", label: "Direct Wallet Payout" },
    ],
    cta: "Continue as Specialist",
    ambientColor: "rgba(168, 85, 247, 0.12)",
    illustrationBg:
      "linear-gradient(135deg, rgba(168,85,247,0.20) 0%, rgba(245,185,66,0.12) 100%)",
  },
];

export const Home = () => {
  const navigate = useNavigate();
  const { isAuthenticated, role, user } = useAuth();
  const { toggleTheme, isDark } = useTheme();

  const [activeIndex, setActiveIndex] = useState(0);
  const [slideDirection, setSlideDirection] = useState("none"); // "left" | "right" | "none"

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
  const RoleIcon = activeRole.icon;

  const goTo = (nextIndex, dir) => {
    if (nextIndex === activeIndex) return;
    setSlideDirection(dir);
    setActiveIndex(nextIndex);
  };

  const goLeft = () =>
    goTo((activeIndex - 1 + ROLES.length) % ROLES.length, "right");
  const goRight = () => goTo((activeIndex + 1) % ROLES.length, "left");

  /* Touch swipe handler on card */
  const onTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const onTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = Math.abs(e.changedTouches[0].clientY - touchStartY.current);

    // Require predominantly horizontal swipe
    if (Math.abs(dx) > 42 && dy < 70) {
      if (dx < 0) {
        goRight();
      } else {
        goLeft();
      }
    }
    touchStartX.current = null;
    touchStartY.current = null;
  };

  const handleProceed = () => navigate(`/signup?role=${activeRole.id}`);
  const handleGuest = () => navigate("/services");

  return (
    <PageContainer hideHeader hideNav noPadding>
      <SEOHead
        title="Book Barbers, Hairstylists, Nail Techs & Lash Artists"
        description="Book top-rated beauty professionals on Style Corner. Connect with verified barbers, hairstylists, wig installers, nail technicians, and lash artists."
        canonicalPath="/"
        keywords="beauty professionals, nail technicians, lash artists, hairstylists, barbers, wig installers, salon booking"
      />

      <style>{`
        @keyframes slideInFromRight {
          from {
            opacity: 0;
            transform: translate3d(24px, 0, 0) scale(0.98);
          }
          to {
            opacity: 1;
            transform: translate3d(0, 0, 0) scale(1);
          }
        }
        @keyframes slideInFromLeft {
          from {
            opacity: 0;
            transform: translate3d(-24px, 0, 0) scale(0.98);
          }
          to {
            opacity: 1;
            transform: translate3d(0, 0, 0) scale(1);
          }
        }
        @keyframes cardFadeIn {
          from {
            opacity: 0;
            transform: translate3d(0, 8px, 0);
          }
          to {
            opacity: 1;
            transform: translate3d(0, 0, 0);
          }
        }
        @keyframes subtleFloat {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-5px); }
        }

        .role-card-motion {
          animation: ${
            slideDirection === "left"
              ? "slideInFromRight 0.28s cubic-bezier(0.16, 1, 0.3, 1) forwards"
              : slideDirection === "right"
              ? "slideInFromLeft 0.28s cubic-bezier(0.16, 1, 0.3, 1) forwards"
              : "cardFadeIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards"
          };
          will-change: transform, opacity;
        }

        .role-cta-btn {
          position: relative;
          background: linear-gradient(135deg, #F5B942 0%, #E8912D 100%);
          border: none;
          border-radius: 16px;
          width: 100%;
          min-height: 52px;
          color: #08090C;
          font-family: Outfit, sans-serif;
          font-size: 1rem;
          font-weight: 900;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.55rem;
          box-shadow: 0 10px 28px -6px rgba(245, 185, 66, 0.45);
          transition: transform 0.18s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.18s ease;
          -webkit-tap-highlight-color: transparent;
          letter-spacing: -0.01em;
        }
        .role-cta-btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 14px 32px -4px rgba(245, 185, 66, 0.6);
        }
        .role-cta-btn:active {
          transform: scale(0.985);
        }

        .ghost-btn {
          background: transparent;
          border: 1.5px solid;
          border-radius: 15px;
          width: 100%;
          min-height: 46px;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          font-family: Outfit, sans-serif;
          font-size: 0.88rem;
          font-weight: 700;
          transition: transform 0.18s ease, background 0.18s ease, border-color 0.18s ease;
          -webkit-tap-highlight-color: transparent;
        }
        .ghost-btn:hover {
          transform: translateY(-1px);
        }
        .ghost-btn:active {
          transform: scale(0.985);
        }

        .nav-arrow-btn {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          border: 1.5px solid;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: transform 0.16s ease, background 0.16s ease;
          -webkit-tap-highlight-color: transparent;
          flex-shrink: 0;
        }
        .nav-arrow-btn:hover {
          transform: scale(1.08);
        }
        .nav-arrow-btn:active {
          transform: scale(0.94);
        }

        .pill-chip {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          padding: 0.28rem 0.65rem;
          border-radius: 50px;
          font-size: 0.72rem;
          font-weight: 700;
          font-family: 'Plus Jakarta Sans', sans-serif;
          letter-spacing: 0.01em;
        }
      `}</style>

      {/* ── Main Viewport Container (Standard in-flow scrolling, never clips header) ── */}
      <div
        style={{
          minHeight: "100vh",
          width: "100%",
          background: isDark
            ? "radial-gradient(ellipse 90% 60% at 50% 0%, #121622 0%, #07080B 85%)"
            : "radial-gradient(ellipse 90% 60% at 50% 0%, #FFFFFF 0%, #F8F5EE 100%)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "flex-start",
          position: "relative",
          boxSizing: "border-box",
          overflowX: "hidden",
          overflowY: "auto",
          WebkitOverflowScrolling: "touch",
          paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 2rem)",
        }}
      >
        {/* Dynamic ambient backdrop glow */}
        <div
          style={{
            position: "absolute",
            top: "-8%",
            left: "50%",
            transform: "translateX(-50%)",
            width: "clamp(280px, 80vw, 650px)",
            height: "clamp(280px, 80vw, 650px)",
            borderRadius: "50%",
            background: `radial-gradient(circle, ${activeRole.ambientColor} 0%, transparent 68%)`,
            filter: "blur(75px)",
            pointerEvents: "none",
            zIndex: 0,
            transition: "background 0.4s ease",
          }}
        />

        {/* ── Top Bar (Always at the very top, never covered) ── */}
        <header
          style={{
            width: "100%",
            maxWidth: "440px",
            padding: "calc(env(safe-area-inset-top, 0px) + 0.85rem) 1.25rem 0.6rem",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            boxSizing: "border-box",
            zIndex: 20,
            position: "relative",
          }}
        >
          {/* Brand mark */}
          <div
            onClick={() => navigate("/")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.6rem",
              cursor: "pointer",
              userSelect: "none",
            }}
          >
            <div
              style={{
                width: "36px",
                height: "36px",
                borderRadius: "11px",
                overflow: "hidden",
                border: "1.5px solid rgba(245, 185, 66, 0.45)",
                boxShadow: "0 4px 14px rgba(245, 185, 66, 0.22)",
                background: "#08090C",
                flexShrink: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <img
                src="/pwa-icon-192.png"
                alt="Style Corner"
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span
                style={{
                  fontFamily: "Outfit, sans-serif",
                  fontSize: "0.96rem",
                  fontWeight: 900,
                  letterSpacing: "-0.015em",
                  color: isDark ? "#FFFFFF" : "#0F172A",
                  lineHeight: 1.1,
                }}
              >
                Style Corner
              </span>
              <span
                style={{
                  fontSize: "0.62rem",
                  fontWeight: 800,
                  color: "#F5B942",
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                }}
              >
                Atelier
              </span>
            </div>
          </div>

          {/* Theme & Notifications */}
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <PushNotificationManager />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              style={{
                background: isDark
                  ? "rgba(255, 255, 255, 0.06)"
                  : "rgba(0, 0, 0, 0.05)",
                border: `1.5px solid ${
                  isDark ? "rgba(255, 255, 255, 0.12)" : "rgba(0, 0, 0, 0.08)"
                }`,
                borderRadius: "12px",
                width: "38px",
                height: "38px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                color: "#F5B942",
                backdropFilter: "blur(12px)",
                WebkitBackdropFilter: "blur(12px)",
                transition: "all 0.18s ease",
              }}
            >
              {isDark ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
        </header>

        {/* ── Authenticated Fast Banner ── */}
        {isAuthenticated && (
          <div
            style={{
              width: "100%",
              maxWidth: "440px",
              padding: "0.5rem 1.25rem 0.25rem",
              boxSizing: "border-box",
              zIndex: 10,
              position: "relative",
            }}
          >
            <div
              onClick={() =>
                navigate(
                  role === "staff"
                    ? "/expert-dashboard"
                    : "/customer-dashboard"
                )
              }
              style={{
                background: isDark
                  ? "linear-gradient(135deg, rgba(16, 185, 129, 0.12) 0%, rgba(245, 185, 66, 0.08) 100%)"
                  : "linear-gradient(135deg, rgba(16, 185, 129, 0.10) 0%, rgba(245, 185, 66, 0.12) 100%)",
                border: `1.5px solid ${
                  isDark
                    ? "rgba(16, 185, 129, 0.35)"
                    : "rgba(16, 185, 129, 0.45)"
                }`,
                borderRadius: "16px",
                padding: "0.8rem 1rem",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                cursor: "pointer",
                boxSizing: "border-box",
                boxShadow: "0 6px 20px -4px rgba(16, 185, 129, 0.16)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.7rem",
                }}
              >
                <div
                  style={{
                    width: "32px",
                    height: "32px",
                    borderRadius: "10px",
                    background: "rgba(16, 185, 129, 0.18)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Check size={17} color="#10b981" strokeWidth={2.8} />
                </div>
                <div>
                  <div
                    style={{
                      fontSize: "0.82rem",
                      fontWeight: 800,
                      color: isDark ? "#FFFFFF" : "#0F172A",
                      fontFamily: "Outfit, sans-serif",
                    }}
                  >
                    Signed in as{" "}
                    <span style={{ color: "#F5B942" }}>
                      {user?.firstname || user?.fullName || "Member"}
                    </span>
                  </div>
                  <div
                    style={{
                      fontSize: "0.71rem",
                      color: isDark ? "#94a3b8" : "#64748b",
                    }}
                  >
                    Tap to open your {role === "staff" ? "Expert" : "Customer"}{" "}
                    Dashboard
                  </div>
                </div>
              </div>
              <ArrowRight size={15} color="#F5B942" strokeWidth={2.5} />
            </div>
          </div>
        )}

        {/* ── Role Card Container & Carousel Controls ── */}
        <main
          style={{
            width: "100%",
            maxWidth: "440px",
            padding: "0.75rem 1.25rem 0",
            boxSizing: "border-box",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            position: "relative",
            zIndex: 10,
          }}
        >
          {/* Main In-Flow Card (Natural height, touch swipe enabled) */}
          <div
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
            style={{
              width: "100%",
              position: "relative",
              userSelect: "none",
            }}
          >
            <div
              key={activeRole.id}
              className="role-card-motion"
              style={{
                background: isDark
                  ? "linear-gradient(160deg, rgba(22, 27, 38, 0.94) 0%, rgba(13, 16, 24, 0.98) 100%)"
                  : "linear-gradient(160deg, rgba(255, 255, 255, 0.98) 0%, rgba(248, 245, 238, 0.95) 100%)",
                border: `1.5px solid ${
                  isDark
                    ? "rgba(245, 185, 66, 0.28)"
                    : "rgba(245, 185, 66, 0.45)"
                }`,
                borderRadius: "24px",
                padding: "1.45rem 1.35rem 1.35rem",
                backdropFilter: "blur(20px)",
                WebkitBackdropFilter: "blur(20px)",
                boxShadow: isDark
                  ? "0 18px 45px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.08)"
                  : "0 14px 38px rgba(0, 0, 0, 0.07), inset 0 1px 0 rgba(255, 255, 255, 0.9)",
                boxSizing: "border-box",
                display: "flex",
                flexDirection: "column",
                gap: "0.95rem",
              }}
            >
              {/* Header row: Icon & Status Badge */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                {/* Floating Icon badge */}
                <div
                  style={{
                    width: "56px",
                    height: "56px",
                    borderRadius: "18px",
                    background: activeRole.illustrationBg,
                    border: `1.5px solid ${
                      isDark
                        ? "rgba(255, 255, 255, 0.10)"
                        : "rgba(0, 0, 0, 0.06)"
                    }`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    animation: "subtleFloat 3.8s ease-in-out infinite",
                    boxShadow: "0 8px 22px rgba(0, 0, 0, 0.12)",
                    flexShrink: 0,
                  }}
                >
                  <RoleIcon size={26} color="#F5B942" strokeWidth={1.8} />
                </div>

                {/* Role Status Tag */}
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.35rem",
                    fontSize: "0.7rem",
                    fontWeight: 800,
                    padding: "0.24rem 0.75rem",
                    borderRadius: "50px",
                    background: activeRole.badge.bg,
                    color: activeRole.badge.color,
                    border: `1px solid ${activeRole.badge.border}`,
                    fontFamily: "Outfit, sans-serif",
                    letterSpacing: "0.04em",
                    textTransform: "uppercase",
                  }}
                >
                  <Sparkles size={11} color={activeRole.badge.color} />
                  {activeRole.badge.text}
                </span>
              </div>

              {/* Title Block */}
              <div>
                <p
                  style={{
                    margin: "0 0 0.2rem",
                    fontSize: "0.74rem",
                    fontWeight: 800,
                    color: "#F5B942",
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    fontFamily: "Plus Jakarta Sans, sans-serif",
                  }}
                >
                  {activeRole.sub}
                </p>
                <h2
                  style={{
                    margin: "0 0 0.35rem",
                    fontFamily: "Outfit, sans-serif",
                    fontSize: "clamp(1.75rem, 5.5vw, 2.15rem)",
                    fontWeight: 900,
                    letterSpacing: "-0.025em",
                    color: isDark ? "#FFFFFF" : "#0F172A",
                    lineHeight: 1.1,
                  }}
                >
                  {activeRole.label}
                </h2>
                <p
                  style={{
                    margin: 0,
                    fontSize: "0.92rem",
                    fontWeight: 600,
                    fontStyle: "italic",
                    color: isDark ? "#94a3b8" : "#64748b",
                    fontFamily: "Plus Jakarta Sans, sans-serif",
                    lineHeight: 1.35,
                  }}
                >
                  {activeRole.tagline}
                </p>
              </div>

              {/* Description Body */}
              <p
                style={{
                  margin: 0,
                  fontSize: "0.86rem",
                  lineHeight: 1.55,
                  color: isDark ? "#94a3b8" : "#475569",
                  fontFamily: "Plus Jakarta Sans, sans-serif",
                }}
              >
                {activeRole.description}
              </p>

              {/* Verified Feature Micro-Pills */}
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "0.45rem",
                  paddingTop: "0.2rem",
                }}
              >
                {activeRole.pills.map((pill) => {
                  const PillIcon = pill.icon;
                  return (
                    <span
                      key={pill.label}
                      className="pill-chip"
                      style={{
                        background: isDark
                          ? "rgba(255, 255, 255, 0.05)"
                          : "rgba(0, 0, 0, 0.04)",
                        border: `1px solid ${
                          isDark
                            ? "rgba(255, 255, 255, 0.08)"
                            : "rgba(0, 0, 0, 0.07)"
                        }`,
                        color: isDark ? "#cbd5e1" : "#475569",
                      }}
                    >
                      <PillIcon size={12} color={pill.color} strokeWidth={2.4} />
                      {pill.label}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ── Carousel Switcher Controls (Directly below card, zero dead space) ── */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              width: "100%",
              marginTop: "0.9rem",
              marginBottom: "0.35rem",
            }}
          >
            {/* Left Nav Arrow */}
            <button
              type="button"
              onClick={goLeft}
              className="nav-arrow-btn"
              aria-label="Previous role"
              style={{
                background: isDark
                  ? "rgba(255, 255, 255, 0.05)"
                  : "rgba(0, 0, 0, 0.04)",
                borderColor: isDark
                  ? "rgba(255, 255, 255, 0.12)"
                  : "rgba(0, 0, 0, 0.08)",
                color: isDark ? "#94a3b8" : "#64748b",
              }}
            >
              <ChevronLeft size={19} />
            </button>

            {/* Dot Pill Indicators */}
            <div
              style={{
                display: "flex",
                gap: "0.5rem",
                alignItems: "center",
              }}
            >
              {ROLES.map((r, i) => {
                const isSelected = i === activeIndex;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => goTo(i, i > activeIndex ? "left" : "right")}
                    aria-label={`Select ${r.label}`}
                    style={{
                      width: isSelected ? "26px" : "8px",
                      height: "8px",
                      borderRadius: "50px",
                      background: isSelected
                        ? "#F5B942"
                        : isDark
                        ? "rgba(255, 255, 255, 0.2)"
                        : "rgba(0, 0, 0, 0.18)",
                      border: "none",
                      cursor: "pointer",
                      padding: 0,
                      transition: "all 0.28s cubic-bezier(0.16, 1, 0.3, 1)",
                      boxShadow: isSelected
                        ? "0 0 0 3px rgba(245, 185, 66, 0.25)"
                        : "none",
                    }}
                  />
                );
              })}
            </div>

            {/* Right Nav Arrow */}
            <button
              type="button"
              onClick={goRight}
              className="nav-arrow-btn"
              aria-label="Next role"
              style={{
                background: isDark
                  ? "rgba(255, 255, 255, 0.05)"
                  : "rgba(0, 0, 0, 0.04)",
                borderColor: isDark
                  ? "rgba(255, 255, 255, 0.12)"
                  : "rgba(0, 0, 0, 0.08)",
                color: isDark ? "#94a3b8" : "#64748b",
              }}
            >
              <ChevronRight size={19} />
            </button>
          </div>

          {/* Swipe helper caption */}
          <span
            style={{
              fontSize: "0.72rem",
              fontWeight: 600,
              color: isDark ? "#64748b" : "#94a3b8",
              fontFamily: "Plus Jakarta Sans, sans-serif",
              letterSpacing: "0.02em",
              textAlign: "center",
              marginBottom: "1rem",
            }}
          >
            Swipe card or tap arrows to switch
          </span>
        </main>

        {/* ── Actions Panel (Buttons, Guest Link, Footers) ── */}
        <footer
          style={{
            width: "100%",
            maxWidth: "440px",
            padding: "0 1.25rem",
            boxSizing: "border-box",
            display: "flex",
            flexDirection: "column",
            gap: "0.75rem",
            zIndex: 10,
            position: "relative",
          }}
        >
          {/* Primary CTA */}
          <button
            type="button"
            onClick={handleProceed}
            className="role-cta-btn"
          >
            <span>{activeRole.cta}</span>
            <ArrowRight size={18} strokeWidth={2.8} />
          </button>

          {/* Sign In Secondary */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.3rem",
              fontSize: "0.86rem",
              color: isDark ? "#64748b" : "#94a3b8",
              fontFamily: "Plus Jakarta Sans, sans-serif",
            }}
          >
            <span>Already have an account?</span>
            <button
              type="button"
              onClick={() => navigate("/login")}
              style={{
                background: "none",
                border: "none",
                color: "#F5B942",
                fontWeight: 800,
                cursor: "pointer",
                fontFamily: "Outfit, sans-serif",
                fontSize: "0.86rem",
                padding: "0.2rem 0.3rem",
              }}
            >
              Sign In
            </button>
          </div>

          {/* Minimal Divider */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.85rem",
              margin: "0.15rem 0",
            }}
          >
            <div
              style={{
                flex: 1,
                height: "1px",
                background: isDark
                  ? "rgba(255, 255, 255, 0.08)"
                  : "rgba(0, 0, 0, 0.08)",
              }}
            />
            <span
              style={{
                fontSize: "0.66rem",
                fontWeight: 800,
                color: isDark ? "#475569" : "#94a3b8",
                textTransform: "uppercase",
                letterSpacing: "0.08em",
              }}
            >
              or
            </span>
            <div
              style={{
                flex: 1,
                height: "1px",
                background: isDark
                  ? "rgba(255, 255, 255, 0.08)"
                  : "rgba(0, 0, 0, 0.08)",
              }}
            />
          </div>

          {/* Guest Link Button */}
          <button
            type="button"
            onClick={handleGuest}
            className="ghost-btn"
            style={{
              borderColor: isDark
                ? "rgba(255, 255, 255, 0.12)"
                : "rgba(0, 0, 0, 0.09)",
              color: isDark ? "#cbd5e1" : "#475569",
            }}
          >
            <Compass size={17} color="#F5B942" />
            <span>Explore Atelier as Guest</span>
          </button>

          {/* Bottom Quick Links */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexWrap: "wrap",
              gap: "0.4rem 1rem",
              paddingTop: "0.75rem",
              borderTop: `1px solid ${
                isDark
                  ? "rgba(255, 255, 255, 0.06)"
                  : "rgba(0, 0, 0, 0.06)"
              }`,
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
                  background: "none",
                  border: "none",
                  color: isDark ? "#475569" : "#94a3b8",
                  fontSize: "0.74rem",
                  fontWeight: 600,
                  cursor: "pointer",
                  fontFamily: "Plus Jakarta Sans, sans-serif",
                  padding: "0.15rem",
                  transition: "color 0.15s ease",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.color = "#F5B942")}
                onMouseLeave={(e) =>
                  (e.currentTarget.style.color = isDark ? "#475569" : "#94a3b8")
                }
              >
                {item.label}
              </button>
            ))}
          </div>
        </footer>
      </div>
    </PageContainer>
  );
};
