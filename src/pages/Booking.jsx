import React, { useState, useEffect, useMemo } from 'react';
import { SEOHead } from '../components/common/SEOHead';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Calendar as CalendarIcon,
  Clock,
  Scissors,
  Sparkles,
  User,
  CheckCircle2,
  Check,
  Star,
  ShieldCheck,
  ChevronRight,
  ArrowLeft,
  ArrowRight,
  MapPin,
  Info,
  CalendarDays,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api } from '../services/api';
import { PageContainer } from '../components/common/PageContainer';
import { OptimizedImage } from '../components/common/OptimizedImage';
import { Avatar } from '../components/common/Avatar';
import { StyleCornerLoader, StyleCornerLoadingOverlay } from '../components/common/StyleCornerLoader';
import { isSameLga, isSameState, isMatchingAddress, formatUserAddress } from '../utils/locations';
import {
  getServiceCategory,
  detectSpecialistCategories,
  specialistMatchesService,
  getSpecialistRate,
  getSpecialistServiceEntry,
  normalizeExpertServices,
  parsePriceNumber,
} from '../utils/serviceCategories';

const SERVICES = [
  {
    id: 'lash_tech',
    title: 'Lash Tech & Eye Aesthetics',
    category: 'Lash Tech',
    tags: ['Lashes', 'Skincare', 'Beauty', 'Eyes'],
    duration: '75 mins',
    desc: 'Classic, hybrid & volume silk lash extensions — tailored to your eye shape.',
    image: '/images/crafts/lash_tech.jpg',
  },
  {
    id: 'nail_tech',
    title: 'Nail Tech',
    category: 'Nail Tech',
    tags: ['Nails', 'Manicure', 'Pedicure', 'Art'],
    duration: '60 mins',
    desc: 'Gel extensions, nail architecture & 3D nail art — precision finish every time.',
    image: '/images/crafts/nail_tech.jpg',
  },
  {
    id: 'hair_braider',
    title: 'Hair Braider & Stylist',
    category: 'Hair Braider & Stylist',
    tags: ['Hair', 'Braids', 'Styling', 'Twists'],
    duration: '120 mins',
    desc: 'Knotless box braids, goddess braids, twists & protective stylist services.',
    image: '/images/crafts/hair_braider.jpg',
  },
  {
    id: 'barber',
    title: 'Barber & Men Grooming',
    category: 'Barber',
    tags: ['Hair', 'Barber', 'Grooming', 'Fades'],
    duration: '45 mins',
    desc: 'Precision fades, line-ups & beard sculpting — sharp, clean & fresh.',
    image: '/images/crafts/barber.jpg',
  },
  {
    id: 'makeup_artist',
    title: 'Makeup Artist',
    category: 'Makeup Artist',
    tags: ['Makeup', 'Beauty', 'Glam', 'Bridal'],
    duration: '90 mins',
    desc: 'Bridal glam, soft natural beat, photoshoot makeup & brow sculpting.',
    image: '/images/crafts/makeup_artist.jpg',
  },
  {
    id: 'wig_installer',
    title: 'Wig Installer & Revamper',
    category: 'Wig Installer & Revamper',
    tags: ['Hair', 'Wigs', 'Lace', 'Revamp'],
    duration: '90 mins',
    desc: 'Lace melting, custom frontal install, deep washing & hot-comb revamp.',
    image: '/images/crafts/wig_installer.jpg',
  },
  {
    id: 'tailor',
    title: 'Tailor & Bespoke Fitting',
    category: 'Tailor',
    tags: ['Tailor', 'Bespoke', 'Fashion', 'Alterations'],
    duration: '120 mins',
    desc: 'Bespoke native & corporate tailoring, measurements & outfit alterations.',
    image: '/images/crafts/tailor.jpg',
  },
];

const serviceMatchesCategory = (s, cat) => {
  if (!cat || cat === 'All') return true;
  const c = cat.toLowerCase().trim();
  const title = (s.title || '').toLowerCase();
  const category = (s.category || '').toLowerCase();
  const desc = (s.desc || '').toLowerCase();
  const tags = (s.tags || []).map((t) => t.toLowerCase());

  if (tags.some((t) => t === c || t.includes(c) || c.includes(t))) return true;

  if (c === 'hair') {
    return (
      category.includes('hair') ||
      category.includes('barber') ||
      category.includes('wig') ||
      title.includes('hair') ||
      title.includes('barber') ||
      title.includes('wig') ||
      title.includes('braid')
    );
  }
  if (c === 'braids') {
    return category.includes('braid') || title.includes('braid') || desc.includes('braid');
  }
  if (c === 'nails') {
    return category.includes('nail') || title.includes('nail');
  }
  if (c === 'skincare') {
    return (
      category.includes('skin') ||
      category.includes('lash') ||
      title.includes('skin') ||
      title.includes('lash') ||
      desc.includes('skin') ||
      desc.includes('lash')
    );
  }
  if (c === 'makeup') {
    return category.includes('makeup') || title.includes('makeup');
  }
  if (c === 'tailor') {
    return category.includes('tailor') || title.includes('tailor') || desc.includes('tailor');
  }
  return category.includes(c) || title.includes(c);
};

// Helper to generate dynamic upcoming dates starting from today
const generateUpcomingDates = (count = 14) => {
  const dates = [];
  const today = new Date();
  const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  for (let i = 0; i < count; i++) {
    const d = new Date();
    d.setDate(today.getDate() + i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const full = `${yyyy}-${mm}-${dd}`;

    let dayLabel = daysOfWeek[d.getDay()];
    if (i === 0) dayLabel = 'Today';
    else if (i === 1) dayLabel = 'Tmrw';

    dates.push({
      day: dayLabel,
      date: String(d.getDate()),
      month: months[d.getMonth()],
      weekday: daysOfWeek[d.getDay()],
      full: full,
      isToday: i === 0,
    });
  }
  return dates;
};

// Comprehensive time slots grouped by session period
const TIME_SLOT_GROUPS = [
  {
    label: 'Morning',
    slots: ['9:00 AM', '10:00 AM', '11:00 AM'],
  },
  {
    label: 'Afternoon',
    slots: ['12:00 PM', '1:00 PM', '2:00 PM', '3:00 PM', '4:00 PM'],
  },
  {
    label: 'Evening',
    slots: ['5:00 PM', '6:00 PM', '7:00 PM', '8:00 PM'],
  },
];

// Helper to check if a timeslot on today's date is already past
const isSlotPastToday = (slotTimeStr, selectedDateStr) => {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const todayStr = `${yyyy}-${mm}-${dd}`;

  if (selectedDateStr !== todayStr) return false;

  const match = slotTimeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);
  if (!match) return false;
  let [_, hours, minutes, ampm] = match;
  let h = parseInt(hours, 10);
  let m = parseInt(minutes, 10);
  if (ampm.toUpperCase() === 'PM' && h < 12) h += 12;
  if (ampm.toUpperCase() === 'AM' && h === 12) h = 0;

  const slotTime = new Date();
  slotTime.setHours(h, m, 0, 0);

  return slotTime <= now;
};

export const Booking = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const queryService = searchParams.get('service') || '';
  const queryStylist = searchParams.get('stylist') || '';
  const queryLocation = searchParams.get('location') || '';
  const queryStylistId = searchParams.get('stylistId') || '';
  const queryDate = searchParams.get('date') || '';
  const queryTime = searchParams.get('time') || '';
  const queryPrice = searchParams.get('price') || '';

  const { user, isAuthenticated, showToast, role } = useAuth();
  const { isDark } = useTheme();

  useEffect(() => {
    if (isAuthenticated && role !== 'customer') {
      const target =
        role === 'vendor'
          ? '/vendor-dashboard'
          : role === 'food_vendor'
          ? '/food-dashboard'
          : role === 'admin'
          ? '/admin'
          : '/expert-dashboard';
      showToast('Only Customer accounts can book services.', 'error');
      navigate(target, { replace: true });
    }
  }, [isAuthenticated, role, navigate]);

  // Generate dynamic date range
  const dynamicDates = useMemo(() => generateUpcomingDates(14), []);
  const todayISO = dynamicDates[0]?.full || new Date().toISOString().split('T')[0];

  // Steps: 1: Service, 2: Stylist, 3: Date & Time + Location, 4: Confirm
  const [activeStep, setActiveStep] = useState(
    queryStylist && queryService ? 3 : queryService ? 2 : 1
  );
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedService, setSelectedService] = useState(SERVICES[0].title);
  const [selectedDate, setSelectedDate] = useState(queryDate || todayISO);
  const [selectedTime, setSelectedTime] = useState(queryTime || '11:00 AM');
  const [stylist, setStylist] = useState(queryStylist || '');
  const [selectedSpecialist, setSelectedSpecialist] = useState(null);
  const [selectedSpecialistService, setSelectedSpecialistService] = useState(null);
  const [specialistsList, setSpecialistsList] = useState([]);
  const [loadingSpecialists, setLoadingSpecialists] = useState(true);
  const [busySlots, setBusySlots] = useState([]);
  const [loadingBusySlots, setLoadingBusySlots] = useState(false);
  const [location, setLocation] = useState(queryLocation || formatUserAddress(user) || 'At Specialist Studio');
  const [appliedVoucher, setAppliedVoucher] = useState(false);
  const [voucherCode, setVoucherCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [isAiMatched, setIsAiMatched] = useState(Boolean(queryStylist && queryService));
  const [walletBalance, setWalletBalance] = useState(0);

  const currentCategory = useMemo(() => {
    return getServiceCategory(selectedService);
  }, [selectedService]);

  const matchingSpecialists = useMemo(() => {
    if (!currentCategory) return specialistsList;
    return specialistsList.filter((sp) => specialistMatchesService(sp, currentCategory));
  }, [specialistsList, currentCategory]);

  const displayedSpecialists = useMemo(() => {
    return matchingSpecialists;
  }, [matchingSpecialists]);

  // Fetch wallet balance so we can gate booking before it's created
  useEffect(() => {
    if (isAuthenticated) {
      api.getWalletBalance()
        .then((data) => { if (data && typeof data.walletBalance === 'number') setWalletBalance(data.walletBalance); })
        .catch(() => { });
    }
  }, [isAuthenticated]);

  // Sync service from query
  useEffect(() => {
    if (queryService) {
      const match = SERVICES.find(
        (s) =>
          s.title.toLowerCase().includes(queryService.toLowerCase()) ||
          queryService.toLowerCase().includes(s.title.toLowerCase())
      );
      if (match) setSelectedService(match.title);
      else setSelectedService(queryService);
    }
  }, [queryService]);

  // Sync location from query
  useEffect(() => {
    if (queryLocation) {
      setLocation(queryLocation);
    }
  }, [queryLocation]);

  // Sync date from query
  useEffect(() => {
    if (queryDate) {
      setSelectedDate(queryDate);
    }
  }, [queryDate]);

  // Sync time from query
  useEffect(() => {
    if (queryTime) {
      setSelectedTime(queryTime);
    }
  }, [queryTime]);

  // Proximity rank helper — returns 0 (closest) → 2 (farthest)
  const proximityRank = (specialist) => {
    if (!user) return 2;
    if (isSameLga(user.lga, specialist.lga)) return 0;
    if (isSameState(user.state, specialist.state)) return 1;
    return 2;
  };

  // Load specialists from database/API
  useEffect(() => {
    setLoadingSpecialists(true);
    api.getSpecialists()
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          // Strictly verified and ₦3,000-activated experts only (never customers)
          const pool = data.filter(
            (s) =>
              (s.role === 'staff' || s.role === 'expert') &&
              s.role !== 'customer' &&
              s.isActivated === true &&
              s.isVerified === true &&
              (s.manualAccessGranted === true ||
                s.activationAmount === undefined ||
                s.activationAmount === null ||
                Number(s.activationAmount) === 0 ||
                Number(s.activationAmount) >= 3000)
          );
          const mapped = pool.map((s) => {
            const categories = detectSpecialistCategories(s);
            const primaryCategory = categories[0] || 'Certified Stylist';
            return {
              id: s._id,
              name: `${s.firstname || ''} ${s.lastname || ''}`.trim() || 'Verified Specialist',
              businessName: s.businessName || '',
              role: s.title || s.roleTitle || primaryCategory,
              title: s.title || '',
              rating: s.rating || 5.0,
              image: s.avatarUrl || s.profileImage || s.avatar || '',
              state: s.state || '',
              lga: s.lga || '',
              address: s.businessAddress || s.address || s.location || '',
              services: s.services || [],
              specialties: s.specialties || [],
              categories: categories,
            };
          });

          // Sort by proximity: matching manual address or same area
          const userAddr = formatUserAddress(user);
          const sorted = [...mapped].sort((a, b) => {
            const rankA = (() => {
              if (!user) return 2;
              if (isMatchingAddress(userAddr, a.address || a.lga) || isSameLga(user.lga, a.lga)) return 0;
              if (isSameState(user.state, a.state)) return 1;
              return 2;
            })();
            const rankB = (() => {
              if (!user) return 2;
              if (isMatchingAddress(userAddr, b.address || b.lga) || isSameLga(user.lga, b.lga)) return 0;
              if (isSameState(user.state, b.state)) return 1;
              return 2;
            })();
            return rankA - rankB;
          });

          setSpecialistsList(sorted);

          let target = null;
          if (queryStylistId) {
            target = sorted.find((m) => String(m.id) === String(queryStylistId));
          }
          if (!target && queryStylist) {
            const qLower = queryStylist.trim().toLowerCase();
            // 1. Exact full name or businessName match
            target = sorted.find(
              (m) =>
                m.name.toLowerCase() === qLower ||
                (m.businessName && m.businessName.trim().toLowerCase() === qLower)
            );
            // 2. Exact first name match if unambiguous
            if (!target) {
              target = sorted.find((m) => m.name.toLowerCase().split(' ')[0] === qLower);
            }
            // 3. Fallback word match
            if (!target) {
              target = sorted.find((m) => {
                const words = `${m.name} ${m.businessName || ''}`.toLowerCase().split(/\s+/);
                return words.includes(qLower);
              });
            }
          }
          if (!target && sorted.length > 0) {
            // Find specialist strictly matching the selected service category
            const matchingSpec = sorted.find((m) => specialistMatchesService(m, currentCategory));
            target = matchingSpec || null;
          }

          if (target) {
            setStylist(target.name);
            setSelectedSpecialist(target);
          } else {
            setStylist('');
            setSelectedSpecialist(null);
          }
        } else {
          setSpecialistsList([]);
          setStylist('');
          setSelectedSpecialist(null);
        }
      })
      .catch(() => {
        setSpecialistsList([]);
      })
      .finally(() => setLoadingSpecialists(false));
  }, [queryStylist, queryStylistId, currentCategory]);

  // Keep selected specialist aligned with the chosen service category
  useEffect(() => {
    if (loadingSpecialists || specialistsList.length === 0) return;

    if (queryStylistId || queryStylist) {
      const explicit = specialistsList.find(
        (sp) => String(sp.id) === String(queryStylistId) || sp.name.toLowerCase() === queryStylist.toLowerCase()
      );
      if (explicit) {
        if (!selectedSpecialist || String(selectedSpecialist.id) !== String(explicit.id)) {
          setSelectedSpecialist(explicit);
          setStylist(explicit.name);
        }
        return;
      }
    }

    const isCurrentSpecialistValid =
      selectedSpecialist && specialistMatchesService(selectedSpecialist, currentCategory);

    if (!isCurrentSpecialistValid) {
      if (matchingSpecialists.length > 0) {
        const best = matchingSpecialists[0];
        setSelectedSpecialist(best);
        setStylist(best.name);
      } else {
        setSelectedSpecialist(null);
        setStylist('');
      }
    }
  }, [currentCategory, matchingSpecialists, specialistsList, loadingSpecialists, queryStylist, queryStylistId]);

  // Fetch busy slots whenever selected date or specialist changes
  useEffect(() => {
    if (!selectedDate || !stylist) {
      setBusySlots([]);
      return;
    }
    setLoadingBusySlots(true);
    const specId = selectedSpecialist?.id;
    api.getBusySlots(stylist, specId, selectedDate)
      .then((slots) => {
        setBusySlots(Array.isArray(slots) ? slots : []);
      })
      .catch(() => {
        setBusySlots([]);
      })
      .finally(() => setLoadingBusySlots(false));
  }, [selectedDate, stylist, selectedSpecialist]);

  // Adjust selectedTime if currently selected slot is past or booked
  useEffect(() => {
    const isPast = isSlotPastToday(selectedTime, selectedDate);
    const isBooked = busySlots.includes(selectedTime);

    if (isPast || isBooked) {
      // Find the next available slot
      const allSlots = TIME_SLOT_GROUPS.flatMap((g) => g.slots);
      const nextAvailable = allSlots.find(
        (slot) => !isSlotPastToday(slot, selectedDate) && !busySlots.includes(slot)
      );
      if (nextAvailable) {
        setSelectedTime(nextAvailable);
      }
    }
  }, [selectedDate, busySlots]);

  // Sync chosen specialist's offered service item when specialist or requested service changes
  useEffect(() => {
    if (!selectedSpecialist) {
      setSelectedSpecialistService(null);
      return;
    }
    const normalized = normalizeExpertServices(selectedSpecialist.services, selectedSpecialist.specialties);
    if (normalized.length === 0) {
      setSelectedSpecialistService(null);
      return;
    }
    const matched = getSpecialistServiceEntry(selectedSpecialist, queryService || selectedService || currentCategory);
    setSelectedSpecialistService(matched || normalized[0]);
  }, [selectedSpecialist, selectedService, currentCategory, queryService]);

  const rawTotalPrice = useMemo(() => {
    if (selectedSpecialistService && selectedSpecialistService.numericPrice > 0) {
      return selectedSpecialistService.numericPrice;
    }
    if (selectedSpecialist) {
      const rate = getSpecialistRate(selectedSpecialist, selectedService || currentCategory);
      if (rate > 0) return rate;
    }
    const paramPrice = parsePriceNumber(queryPrice);
    return paramPrice > 0 ? paramPrice : 0;
  }, [selectedSpecialistService, selectedSpecialist, selectedService, currentCategory, queryPrice]);

  const discountAmount = appliedVoucher && rawTotalPrice > 0 ? Math.min(2000, rawTotalPrice) : 0;
  const totalPrice = Math.max(0, rawTotalPrice - discountAmount);
  const effectiveServiceName = selectedSpecialistService?.name || selectedService;

  const handleNextStep = () => {
    if (activeStep === 2) {
      if (!selectedSpecialist || !stylist) {
        showToast(`Please select a verified ${currentCategory || 'service'} specialist to continue.`, 'error');
        return;
      }
      if (!specialistMatchesService(selectedSpecialist, currentCategory)) {
        showToast(`Selected specialist does not offer ${currentCategory || selectedService}. Please select a verified specialist.`, 'error');
        return;
      }
    }
    if (activeStep < 4) {
      setActiveStep((prev) => prev + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handlePrevStep = () => {
    if (activeStep > 1) {
      setActiveStep((prev) => prev - 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      navigate(-1);
    }
  };

  const handleApplyVoucher = (e) => {
    e.preventDefault();
    if (!voucherCode.trim()) return;
    if (voucherCode.trim().toUpperCase() === 'STYLE2000' || voucherCode.trim().toUpperCase() === 'WELCOME20') {
      setAppliedVoucher(true);
      showToast('₦2,000 voucher discount applied!', 'success');
    } else {
      showToast('Invalid promo code. Try STYLE2000', 'error');
    }
  };

  const handleBookingSubmit = async (e) => {
    if (e) e.preventDefault();

    if (!isAuthenticated) {
      showToast('Please sign in to complete your booking session.', 'error');
      navigate('/login?redirect=booking');
      return;
    }

    if (role === 'staff') {
      showToast('Experts cannot book services.', 'error');
      navigate('/expert-dashboard');
      return;
    }


    if (rawTotalPrice <= 0) {
      showToast('This specialist has not set a price for this service yet. Please select a priced service or contact them first.', 'error');
      return;
    }

    const currentSpecialist =
      selectedSpecialist ||
      specialistsList.find((s) => s.name === stylist) || { name: stylist || 'Specialist' };

    const bookingPayload = {
      clientName: `${user.firstname || ''} ${user.lastname || ''}`.trim() || 'Client',
      clientEmail: user.email,
      clientPhone: (user.phone || '').trim(),
      stylist: currentSpecialist.name,
      stylistId: currentSpecialist.id || undefined,
      stylistAvatar: currentSpecialist.image || currentSpecialist.avatarUrl || '',
      service: appliedVoucher ? `${effectiveServiceName} [Voucher Applied]` : effectiveServiceName,
      location: location,
      price: totalPrice,
      discountApplied: discountAmount,
      date: selectedDate,
      time: selectedTime,
      status: 'pending',
    };

    setSubmitting(true);
    try {
      // Do NOT save an unpaid booking before payment; pass payload cleanly to checkout and save ONLY after verified payment
      try {
        sessionStorage.setItem('sc_pending_booking_payload', JSON.stringify(bookingPayload));
        sessionStorage.setItem('sc_pending_booking_amount', String(totalPrice));
        sessionStorage.setItem('sc_pending_booking_title', `Booking: ${effectiveServiceName}`);
        sessionStorage.removeItem('sc_pending_booking_id');
        sessionStorage.removeItem('sc_pending_order_payload');
        sessionStorage.removeItem('sc_pending_order_amount');
        sessionStorage.removeItem('sc_pending_order_title');
      } catch (_) { }

      // Smooth 1.6s transition before entering checkout
      await new Promise((r) => setTimeout(r, 1600));
      showToast('Slot selected! Complete payment to submit your booking.', 'success');
      navigate('/payment', {
        state: {
          pendingBookingPayload: bookingPayload,
          title: `Booking: ${effectiveServiceName}`,
          amount: totalPrice,
          description: `Specialist: ${currentSpecialist.name} · Date: ${selectedDate} at ${selectedTime}`,
        },
      });
    } catch (err) {
      showToast(err.message || 'Failed to prepare booking checkout', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Human readable date format for summary
  const readableDate = useMemo(() => {
    if (!selectedDate) return '';
    try {
      const parts = selectedDate.split('-');
      if (parts.length === 3) {
        const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
        return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
      }
    } catch { }
    return selectedDate;
  }, [selectedDate]);

  return (
    <PageContainer showBack={true} onOpenAiMatcher={() => navigate('/ai-matcher')}>
      <SEOHead
        title="Book Salon & Grooming Appointments Online"
        description="Schedule your grooming and beauty appointments in minutes. Select your preferred specialist, service category, date, and time with seamless digital confirmation."
        canonicalPath="/booking"
        keywords="book haircut, salon appointment, book braider, nail appointment, lash appointment, book stylist online"
      />
      <div style={{ maxWidth: '520px', margin: '0 auto', paddingBottom: 'calc(var(--bottom-nav-height, 70px) + env(safe-area-inset-bottom, 24px) + 3.5rem)' }}>

        {/* Top Header */}
        <div style={{ marginBottom: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h1 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.65rem', fontWeight: 800, color: 'var(--color-text-primary, #ffffff)', margin: '0 0 0.2rem' }}>
              Book Appointment
            </h1>
            <p style={{ color: '#94a3b8', fontSize: '0.8rem', margin: 0 }}>
              Tailored beauty & grooming sessions with verified specialists.
            </p>
          </div>

          {/* Header Quick AI Matcher Action */}
          <button
            onClick={() => navigate('/ai-matcher')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
              background: 'linear-gradient(135deg, rgba(245, 185, 66, 0.15), rgba(245, 185, 66, 0.05))',
              border: '1.5px solid rgba(245, 185, 66, 0.4)',
              borderRadius: '20px',
              padding: '0.45rem 0.75rem',
              color: '#f5b942',
              fontFamily: 'Plus Jakarta Sans',
              fontSize: '0.74rem',
              fontWeight: 800,
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <Sparkles size={14} />
            <span>AI Matcher</span>
          </button>
        </div>

        {/* AI Matched Active Badge Banner */}
        {isAiMatched && (
          <div
            style={{
              background: 'linear-gradient(135deg, rgba(245, 185, 66, 0.15) 0%, rgba(20, 24, 34, 0.95) 100%)',
              border: '1px solid rgba(245, 185, 66, 0.45)',
              borderRadius: '16px',
              padding: '0.75rem 1rem',
              marginBottom: '1.25rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '10px',
                  background: 'rgba(245, 185, 66, 0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#f5b942',
                  flexShrink: 0,
                }}
              >
                <Sparkles size={16} />
              </div>
              <div>
                <p style={{ margin: 0, fontFamily: 'Plus Jakarta Sans', fontWeight: 800, fontSize: '0.84rem', color: '#ffffff' }}>
                  AI Match Applied
                </p>
                <p style={{ margin: 0, fontSize: '0.74rem', color: '#f5b942' }}>
                  {stylist} for {selectedService}
                </p>
              </div>
            </div>

            <button
              onClick={() => navigate('/ai-matcher')}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#94a3b8',
                fontSize: '0.72rem',
                textDecoration: 'underline',
                cursor: 'pointer',
                fontFamily: 'Plus Jakarta Sans',
                fontWeight: 600,
              }}
            >
              Change
            </button>
          </div>
        )}

        {/* 4-Step Stepper Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            position: 'relative',
            marginBottom: '1.75rem',
            padding: '0 0.5rem',
          }}
        >
          {/* Background Connecting Line */}
          <div
            style={{
              position: 'absolute',
              top: '14px',
              left: '30px',
              right: '30px',
              height: '2px',
              background: '#232736',
              zIndex: 1,
            }}
          />

          {[
            { step: 1, label: 'Service' },
            { step: 2, label: 'Stylist' },
            { step: 3, label: 'Date & Time' },
            { step: 4, label: 'Confirm' },
          ].map((s) => {
            const isCurrent = activeStep === s.step;
            const isCompleted = activeStep > s.step;
            return (
              <div
                key={s.step}
                onClick={() => setActiveStep(s.step)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.35rem',
                  zIndex: 2,
                  cursor: 'pointer',
                }}
              >
                <div
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '50%',
                    background: isCurrent ? '#f5b942' : isCompleted ? (isDark ? '#272b3a' : '#fdf6e7') : (isDark ? '#151822' : '#ffffff'),
                    border: `1.5px solid ${isCurrent ? '#f5b942' : isCompleted ? '#f5b942' : (isDark ? '#2a2f40' : '#cbd5e1')}`,
                    color: isCurrent ? '#0c0e14' : isCompleted ? (isDark ? '#f5b942' : '#b47806') : (isDark ? '#64748b' : '#94a3b8'),
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.78rem',
                    fontFamily: 'Plus Jakarta Sans',
                    fontWeight: 800,
                    transition: 'all 0.2s ease',
                  }}
                >
                  {isCompleted ? <Check size={14} strokeWidth={3} /> : s.step}
                </div>
                <span
                  style={{
                    fontFamily: 'Plus Jakarta Sans',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    color: isCurrent ? (isDark ? '#f5b942' : '#b47806') : isCompleted ? (isDark ? '#ffffff' : '#0F172A') : (isDark ? '#94a3b8' : '#64748b'),
                  }}
                >
                  {s.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* ── STEP 1: SELECT SERVICE ── */}
        {activeStep === 1 && (
          <div>
            {/* Header with AI trigger CTA */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
              <h2 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.1rem', fontWeight: 800, color: 'var(--color-text-primary, #ffffff)', margin: 0 }}>
                Select Service
              </h2>
              <button
                onClick={() => navigate('/services')}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#f5b942',
                  fontFamily: 'Plus Jakarta Sans',
                  fontWeight: 700,
                  fontSize: '0.78rem',
                  cursor: 'pointer',
                }}
              >
                View Catalog &gt;
              </button>
            </div>

            {/* AI Assistant Callout Box */}
            <div
              onClick={() => navigate('/ai-matcher')}
              style={{
                background: 'linear-gradient(135deg, rgba(245, 185, 66, 0.1) 0%, rgba(26, 31, 46, 0.7) 100%)',
                border: '1px solid rgba(245, 185, 66, 0.3)',
                borderRadius: '16px',
                padding: '0.85rem 1rem',
                marginBottom: '1.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: 'pointer',
                transition: 'border-color 0.2s ease',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <Sparkles size={18} color="#f5b942" />
                <div>
                  <p style={{ margin: 0, fontFamily: 'Plus Jakarta Sans', fontWeight: 800, fontSize: '0.85rem', color: '#ffffff' }}>
                    Not sure what you need?
                  </p>
                  <p style={{ margin: 0, fontSize: '0.74rem', color: '#94a3b8' }}>
                    Let our AI Matcher recommend the best service and artist.
                  </p>
                </div>
              </div>
              <ChevronRight size={16} color="#f5b942" />
            </div>

            {/* Category Pills */}
            <div
              style={{
                display: 'flex',
                gap: '0.45rem',
                overflowX: 'auto',
                paddingBottom: '0.75rem',
                marginBottom: '0.75rem',
                WebkitOverflowScrolling: 'touch',
                scrollbarWidth: 'none',
              }}
            >
              {['All', 'Hair', 'Braids', 'Nails', 'Skincare', 'Makeup', 'Tailor'].map((cat) => {
                const count = SERVICES.filter((s) => serviceMatchesCategory(s, cat)).length;
                const isCatActive = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    style={{
                      padding: '0.42rem 0.9rem',
                      borderRadius: '20px',
                      fontFamily: 'Plus Jakarta Sans, sans-serif',
                      fontSize: '0.75rem',
                      fontWeight: isCatActive ? 800 : 600,
                      cursor: 'pointer',
                      background: isCatActive ? '#f5b942' : (isDark ? '#151822' : '#ffffff'),
                      color: isCatActive ? '#0c0e14' : (isDark ? '#94a3b8' : '#64748b'),
                      border: `1.5px solid ${isCatActive ? '#f5b942' : (isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)')}`,
                      whiteSpace: 'nowrap',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      transition: 'all 0.18s ease',
                      flexShrink: 0,
                    }}
                  >
                    <span>{cat}</span>
                    {cat !== 'All' && count > 0 && (
                      <span
                        style={{
                          fontSize: '0.66rem',
                          padding: '0.1rem 0.35rem',
                          borderRadius: '10px',
                          background: isCatActive ? 'rgba(12,14,20,0.2)' : (isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'),
                          color: isCatActive ? '#0c0e14' : (isDark ? '#f5b942' : '#b47806'),
                          fontWeight: 800,
                        }}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Service Selection Cards */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.5rem' }}>
              {SERVICES.filter((s) => serviceMatchesCategory(s, selectedCategory)).map((s) => {
                const isSelected =
                  selectedService.toLowerCase().includes(s.title.toLowerCase()) ||
                  s.title.toLowerCase().includes(selectedService.toLowerCase()) ||
                  getServiceCategory(selectedService) === s.category;

                return (
                  <div
                    key={s.id}
                    onClick={() => {
                      setSelectedService(s.title);
                    }}
                    style={{
                      background: isDark ? '#151822' : '#ffffff',
                      borderRadius: '16px',
                      padding: '1rem',
                      border: `1.5px solid ${isSelected ? '#f5b942' : (isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)')}`,
                      boxShadow: isDark ? '0 4px 16px rgba(0,0,0,0.3)' : '0 4px 16px rgba(0,0,0,0.05)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.85rem',
                      cursor: 'pointer',
                      transition: 'border-color 0.15s ease, background 0.15s ease',
                    }}
                  >
                    <img
                      src={s.image}
                      alt={s.title}
                      decoding="async"
                      style={{
                        width: '56px',
                        height: '56px',
                        borderRadius: '14px',
                        objectFit: 'cover',
                        flexShrink: 0,
                        border: isDark ? '1px solid rgba(255, 255, 255, 0.1)' : '1px solid rgba(0, 0, 0, 0.08)',
                        background: isDark ? '#1c202d' : '#fdfbf7',
                      }}
                    />

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.96rem', fontWeight: 800, color: isDark ? '#ffffff' : '#0F172A', margin: 0 }}>
                          {s.title}
                        </h3>
                        <span style={{ fontSize: '0.72rem', color: isDark ? '#94a3b8' : '#64748b', fontFamily: 'Plus Jakarta Sans' }}>
                          {s.duration}
                        </span>
                      </div>
                      <p style={{ fontSize: '0.74rem', color: isDark ? '#94a3b8' : '#64748b', margin: '0.2rem 0 0.4rem', lineHeight: 1.35 }}>
                        {s.desc}
                      </p>
                      <span style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.8rem', fontWeight: 700, color: isDark ? '#f5b942' : '#b47806' }}>
                        Pricing set by each specialist
                      </span>
                    </div>

                    <div
                      style={{
                        width: '22px',
                        height: '22px',
                        borderRadius: '50%',
                        border: `1.5px solid ${isSelected ? '#f5b942' : (isDark ? '#394056' : '#cbd5e1')}`,
                        background: isSelected ? '#f5b942' : 'transparent',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {isSelected && <Check size={13} color="#0c0e14" strokeWidth={3} />}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Next Button */}
            <div style={{ marginTop: '1.5rem', paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 1rem)' }}>
              <button
                onClick={() => setActiveStep(2)}
                className="app-btn app-btn-accent"
                style={{
                  width: '100%',
                  minHeight: '48px',
                  borderRadius: '16px',
                  padding: '0.95rem',
                  fontSize: '0.92rem',
                  boxShadow: '0 8px 24px rgba(245, 185, 66, 0.35)',
                  touchAction: 'manipulation',
                }}
              >
                <span>Next: Select Specialist</span>
                <ArrowRight size={18} />
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 2: SELECT STYLIST ── */}
        {activeStep === 2 && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.85rem', gap: '0.75rem' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.2rem', flexWrap: 'wrap' }}>
                  <h2 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.1rem', fontWeight: 800, color: 'var(--color-text-primary, #ffffff)', margin: 0 }}>
                    Select Specialist
                  </h2>
                  <span
                    style={{
                      background: 'rgba(245, 185, 66, 0.15)',
                      border: '1px solid rgba(245, 185, 66, 0.38)',
                      borderRadius: '8px',
                      padding: '0.12rem 0.5rem',
                      fontSize: '0.68rem',
                      fontFamily: 'Plus Jakarta Sans',
                      fontWeight: 800,
                      color: '#f5b942',
                    }}
                  >
                    ✦ {currentCategory}
                  </span>
                </div>
                <p style={{ color: '#94a3b8', fontSize: '0.78rem', margin: 0 }}>
                  {matchingSpecialists.length > 0
                    ? `Showing verified ${currentCategory} artists for ${selectedService} (${matchingSpecialists.length} available)`
                    : formatUserAddress(user)
                      ? `Showing verified artists near you · ${formatUserAddress(user)}`
                      : `Choose your preferred artist for ${selectedService}`}
                </p>
              </div>

              <button
                onClick={() => navigate('/ai-matcher')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  background: 'rgba(245, 185, 66, 0.15)',
                  border: '1px solid rgba(245, 185, 66, 0.4)',
                  borderRadius: '12px',
                  padding: '0.4rem 0.7rem',
                  color: '#f5b942',
                  fontFamily: 'Plus Jakarta Sans',
                  fontSize: '0.74rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                <Sparkles size={13} />
                <span>AI Match</span>
              </button>
            </div>

            {/* Category Focus Indicator */}
            {matchingSpecialists.length > 0 && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  marginBottom: '1rem',
                }}
              >
                <div
                  style={{
                    padding: '0.38rem 0.85rem',
                    borderRadius: '20px',
                    fontFamily: 'Plus Jakarta Sans, sans-serif',
                    fontSize: '0.74rem',
                    fontWeight: 800,
                    background: '#f5b942',
                    color: '#0c0e14',
                    border: '1.5px solid #f5b942',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                  }}
                >
                  <span>✦ Certified {currentCategory} Experts</span>
                  <span
                    style={{
                      fontSize: '0.66rem',
                      padding: '0.08rem 0.35rem',
                      borderRadius: '10px',
                      background: 'rgba(12,14,20,0.2)',
                      color: '#0c0e14',
                      fontWeight: 800,
                    }}
                  >
                    {matchingSpecialists.length} available
                  </span>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.5rem' }}>
              {displayedSpecialists.length === 0 ? (
                <div style={{
                  textAlign: 'center',
                  padding: '2.5rem 1.25rem',
                  background: isDark ? '#151822' : '#ffffff',
                  borderRadius: '20px',
                  border: isDark ? '1.5px dashed rgba(245, 185, 66, 0.3)' : '1.5px dashed rgba(245, 185, 66, 0.45)',
                  boxShadow: isDark ? '0 8px 24px -10px rgba(0, 0, 0, 0.5)' : '0 8px 24px -10px rgba(0, 0, 0, 0.06)',
                }}>
                  {loadingSpecialists ? (
                    <StyleCornerLoader
                      size="md"
                      label="StyleCorner"
                      sublabel="Checking specialist availability"
                      showBar={true}
                      inline
                    />
                  ) : (
                    <>
                      <div style={{
                        width: '56px',
                        height: '56px',
                        borderRadius: '50%',
                        background: 'rgba(245, 185, 66, 0.12)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: isDark ? '#f5b942' : '#b47806',
                        marginBottom: '1rem',
                      }}>
                        <Scissors size={26} />
                      </div>
                      <h3 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.15rem', fontWeight: 800, color: isDark ? '#ffffff' : '#0F172A', margin: '0 0 0.45rem' }}>
                        {`No Verified ${currentCategory} Specialists Available`}
                      </h3>
                      <p style={{ color: '#94a3b8', fontSize: '0.84rem', margin: '0 auto 1.35rem', maxWidth: '380px', lineHeight: 1.5 }}>
                        {`Currently, no verified ${currentCategory} artists have registered or activated their profile yet. We are actively vetting new specialists. Please choose another service or check back soon!`}
                      </p>
                    </>
                  )}
                  {!loadingSpecialists && (
                    <button
                      type="button"
                      onClick={() => setActiveStep(1)}
                      style={{
                        background: 'linear-gradient(135deg, #f5b942 0%, #e0a32d 100%)',
                        color: '#0c0e14',
                        border: 'none',
                        borderRadius: '50px',
                        padding: '0.6rem 1.4rem',
                        fontFamily: 'Plus Jakarta Sans',
                        fontSize: '0.82rem',
                        fontWeight: 800,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        boxShadow: '0 4px 14px rgba(245, 185, 66, 0.3)',
                      }}
                    >
                      <ArrowLeft size={14} /> Choose Another Service
                    </button>
                  )}
                </div>
              ) : (
                displayedSpecialists.map((sp) => {
                  const isSelected = selectedSpecialist
                    ? String(selectedSpecialist.id) === String(sp.id)
                    : (Boolean(stylist) && stylist.trim().toLowerCase() === sp.name.trim().toLowerCase());

                  const isMatchingCategory = specialistMatchesService(sp, currentCategory);

                  // Compute proximity label from manual address / area & state
                  const userAddress = formatUserAddress(user);
                  const spBaseAddr = sp.address || '';
                  const spState = (sp.state || '').trim();
                  const spAddress = spBaseAddr
                    ? (spState && !spBaseAddr.toLowerCase().includes(spState.toLowerCase()) ? `${spBaseAddr}, ${spState}` : spBaseAddr)
                    : ([sp.lga, spState].filter(Boolean).join(', ') || '');
                  const isNearestLga = Boolean(user && (isMatchingAddress(userAddress, spAddress) || (sp.lga && isSameLga(user.lga, sp.lga))));
                  const isNearestState = !isNearestLga && user && sp.state && isSameState(user.state, sp.state);
                  const proximityLabel = isNearestLga ? 'Near You' : isNearestState ? 'Same State' : null;
                  const locationDisplay = spAddress;

                  return (
                    <div
                      key={sp.id}
                      onClick={() => {
                        setSelectedSpecialist(sp);
                        setStylist(sp.name);
                      }}
                      style={{
                        background: isDark ? '#151822' : '#ffffff',
                        borderRadius: '16px',
                        padding: '0.95rem 1rem',
                        border: `1.5px solid ${isSelected ? '#f5b942' : isNearestLga ? 'rgba(34,197,94,0.35)' : (isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)')}`,
                        boxShadow: isDark ? '0 4px 16px rgba(0,0,0,0.3)' : '0 4px 16px rgba(0,0,0,0.05)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        cursor: 'pointer',
                        transition: 'border-color 0.15s ease',
                        position: 'relative',
                      }}
                    >
                      {/* Proximity badge */}
                      {proximityLabel && (
                        <div
                          style={{
                            position: 'absolute',
                            top: '0.55rem',
                            right: '0.65rem',
                            background: isNearestLga ? 'rgba(34,197,94,0.18)' : 'rgba(59,130,246,0.18)',
                            border: `1px solid ${isNearestLga ? 'rgba(34,197,94,0.45)' : 'rgba(59,130,246,0.45)'}`,
                            borderRadius: '8px',
                            padding: '0.18rem 0.5rem',
                            fontSize: '0.64rem',
                            fontFamily: 'Plus Jakarta Sans',
                            fontWeight: 800,
                            color: isNearestLga ? '#4ade80' : '#93c5fd',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            zIndex: 1,
                          }}
                        >
                          <MapPin size={9} />
                          {proximityLabel}
                        </div>
                      )}

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flex: 1, minWidth: 0 }}>
                        <Avatar
                          src={sp.image}
                          name={sp.name}
                          size={48}
                          borderRadius="50%"
                        />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                            <h4 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '0.96rem', fontWeight: 800, color: isDark ? '#ffffff' : '#0F172A', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {sp.businessName || sp.name}
                            </h4>
                            <ShieldCheck size={14} color="#f5b942" style={{ flexShrink: 0 }} />
                          </div>
                          {sp.businessName && (
                            <div style={{ fontSize: '0.74rem', color: isDark ? '#94a3b8' : '#64748b', marginTop: '0.05rem', fontFamily: 'Plus Jakarta Sans' }}>
                              by {sp.name}
                            </div>
                          )}

                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.15rem', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '0.74rem', color: '#94a3b8' }}>{sp.role}</span>
                            {isMatchingCategory && (
                              <span
                                style={{
                                  background: 'rgba(245, 185, 66, 0.12)',
                                  border: '1px solid rgba(245, 185, 66, 0.3)',
                                  borderRadius: '6px',
                                  padding: '0.06rem 0.38rem',
                                  fontSize: '0.66rem',
                                  color: '#f5b942',
                                  fontWeight: 800,
                                }}
                              >
                                ✦ Verified {currentCategory}
                              </span>
                            )}
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.25rem', flexWrap: 'wrap' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                              <Star size={11} fill="#f5b942" color="#f5b942" />
                              <span style={{ fontSize: '0.72rem', color: '#f5b942', fontWeight: 800 }}>
                                {sp.rating || 4.95}
                              </span>
                            </div>
                            {(() => {
                              const specRate = getSpecialistRate(sp, currentCategory);
                              return (
                                <span style={{
                                  fontSize: '0.72rem',
                                  fontWeight: 800,
                                  color: specRate > 0 ? (isDark ? '#34d399' : '#047857') : '#94a3b8',
                                }}>
                                  {specRate > 0 ? `From ₦${specRate.toLocaleString()}` : 'Rate not set'}
                                </span>
                              );
                            })()}
                            {locationDisplay ? (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                                <MapPin size={10} color="#64748b" />
                                <span style={{ fontSize: '0.68rem', color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '120px' }}>
                                  {locationDisplay}
                                </span>
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      <div
                        style={{
                          width: '22px',
                          height: '22px',
                          borderRadius: '50%',
                          border: `1.5px solid ${isSelected ? '#f5b942' : '#394056'}`,
                          background: isSelected ? '#f5b942' : 'transparent',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          transition: 'all 0.15s ease',
                          marginLeft: '0.5rem',
                        }}
                      >
                        {isSelected && <Check size={13} color="#0c0e14" strokeWidth={3} />}
                      </div>
                    </div>
                  );
                }))}
            </div>

            {/* Specialist Offered Services & Rates Picker */}
            {selectedSpecialist && (() => {
              const offered = normalizeExpertServices(selectedSpecialist.services, selectedSpecialist.specialties);
              if (offered.length === 0) return null;
              return (
                <div
                  style={{
                    background: isDark ? '#151822' : '#ffffff',
                    borderRadius: '18px',
                    padding: '1rem',
                    border: '1px solid rgba(245, 185, 66, 0.25)',
                    marginBottom: '1.25rem',
                  }}
                >
                  <div style={{ fontSize: '0.78rem', fontWeight: 800, color: isDark ? '#f5b942' : '#b47806', fontFamily: 'Plus Jakarta Sans', marginBottom: '0.6rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Choose Service & Rate from {selectedSpecialist.businessName || selectedSpecialist.name}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                    {offered.map((svc, idx) => {
                      const active = selectedSpecialistService?.name === svc.name;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSelectedSpecialistService(svc)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '0.65rem 0.85rem',
                            borderRadius: '12px',
                            background: active ? 'rgba(245, 185, 66, 0.1)' : (isDark ? 'rgba(255,255,255,0.03)' : '#f8fafc'),
                            border: active ? '1.5px solid #f5b942' : (isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.08)'),
                            cursor: 'pointer',
                            textAlign: 'left',
                          }}
                        >
                          <span style={{ fontSize: '0.84rem', fontWeight: 700, color: isDark ? '#ffffff' : '#0F172A', fontFamily: 'Plus Jakarta Sans' }}>
                            {svc.name}
                          </span>
                          <span style={{ fontSize: '0.86rem', fontWeight: 900, color: svc.numericPrice > 0 ? (isDark ? '#f5b942' : '#b47806') : '#94a3b8', fontFamily: 'Plus Jakarta Sans' }}>
                            {svc.price || 'Price not set'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            <div
              style={{
                display: 'flex',
                gap: '0.65rem',
                marginTop: '1.5rem',
                paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 1rem)',
              }}
            >
              <button
                onClick={handlePrevStep}
                className="app-btn app-btn-outline"
                style={{ flex: 1, minHeight: '48px', borderRadius: '14px', touchAction: 'manipulation' }}
              >
                Back
              </button>
              <button
                onClick={handleNextStep}
                disabled={!selectedSpecialist || !specialistMatchesService(selectedSpecialist, currentCategory)}
                className="app-btn app-btn-accent"
                style={{
                  flex: 2,
                  minHeight: '48px',
                  borderRadius: '14px',
                  touchAction: 'manipulation',
                  opacity: (!selectedSpecialist || !specialistMatchesService(selectedSpecialist, currentCategory)) ? 0.45 : 1,
                  cursor: (!selectedSpecialist || !specialistMatchesService(selectedSpecialist, currentCategory)) ? 'not-allowed' : 'pointer',
                }}
              >
                <span>Next: Date & Time</span>
                <ArrowRight size={18} />
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 3: SELECT DATE & TIME + LOCATION ── */}
        {activeStep === 3 && (
          <div>
            <div style={{ marginBottom: '1.25rem' }}>
              <h2 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.1rem', fontWeight: 800, color: 'var(--color-text-primary, #ffffff)', margin: 0 }}>
                Select Date & Time
              </h2>
              <p style={{ color: '#94a3b8', fontSize: '0.78rem', margin: '0.15rem 0 0' }}>
                Pick an available slot for {stylist}
              </p>
            </div>

            {/* Date Header + Custom Date Picker Input */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <span style={{ fontSize: '0.82rem', fontFamily: 'Plus Jakarta Sans', fontWeight: 700, color: '#ffffff' }}>
                Upcoming Available Dates
              </span>

              {/* Native Date Picker trigger */}
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  fontSize: '0.74rem',
                  fontFamily: 'Plus Jakarta Sans',
                  fontWeight: 700,
                  color: '#f5b942',
                  cursor: 'pointer',
                  position: 'relative',
                }}
              >
                <CalendarDays size={15} />
                <span>Choose Date</span>
                <input
                  type="date"
                  min={todayISO}
                  value={selectedDate}
                  onChange={(e) => {
                    if (e.target.value) setSelectedDate(e.target.value);
                  }}
                  style={{
                    position: 'absolute',
                    opacity: 0,
                    width: '100%',
                    height: '100%',
                    left: 0,
                    top: 0,
                    cursor: 'pointer',
                  }}
                />
              </label>
            </div>

            {/* Dynamic Date Horizontal Scroll Carousel */}
            <div
              style={{
                display: 'flex',
                gap: '0.55rem',
                overflowX: 'auto',
                paddingBottom: '0.85rem',
                marginBottom: '1.25rem',
                WebkitOverflowScrolling: 'touch',
              }}
            >
              {dynamicDates.map((item) => {
                const isSelected = selectedDate === item.full;
                return (
                  <button
                    key={item.full}
                    onClick={() => setSelectedDate(item.full)}
                    style={{
                      flex: '0 0 60px',
                      height: '76px',
                      borderRadius: '16px',
                      background: isSelected ? '#f5b942' : (isDark ? '#151822' : '#ffffff'),
                      border: `1.5px solid ${isSelected ? '#f5b942' : (isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)')}`,
                      color: isSelected ? '#0c0e14' : (isDark ? '#ffffff' : '#0F172A'),
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.15rem',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                      boxShadow: isSelected ? '0 4px 14px rgba(245, 185, 66, 0.3)' : 'none',
                    }}
                  >
                    <span
                      style={{
                        fontSize: '0.68rem',
                        fontFamily: 'Plus Jakarta Sans',
                        fontWeight: 700,
                        color: isSelected ? '#0c0e14' : '#94a3b8',
                        textTransform: 'uppercase',
                      }}
                    >
                      {item.day}
                    </span>
                    <span
                      style={{
                        fontSize: '1.15rem',
                        fontFamily: 'Plus Jakarta Sans',
                        fontWeight: 900,
                        lineHeight: 1.1,
                      }}
                    >
                      {item.date}
                    </span>
                    <span
                      style={{
                        fontSize: '0.66rem',
                        fontFamily: 'Plus Jakarta Sans',
                        fontWeight: 600,
                        color: isSelected ? '#0c0e14' : '#64748b',
                      }}
                    >
                      {item.month}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Selected Date Indicator */}
            <div
              style={{
                background: 'rgba(245, 185, 66, 0.06)',
                border: '1px solid rgba(245, 185, 66, 0.2)',
                borderRadius: '12px',
                padding: '0.65rem 0.85rem',
                marginBottom: '1.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: '#f5b942' }}>
                <CalendarIcon size={14} />
                <span style={{ fontSize: '0.8rem', fontFamily: 'Plus Jakarta Sans', fontWeight: 800 }}>
                  {readableDate}
                </span>
              </div>
              <span style={{ fontSize: '0.74rem', color: '#cbd5e1', fontFamily: 'Plus Jakarta Sans' }}>
                Time: <strong style={{ color: '#ffffff' }}>{selectedTime}</strong>
              </span>
            </div>

            {/* Time Slot Selection by Periods */}
            <div style={{ marginBottom: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
                <span style={{ fontSize: '0.82rem', fontFamily: 'Plus Jakarta Sans', fontWeight: 700, color: '#ffffff' }}>
                  Available Time Slots
                </span>
                {loadingBusySlots && (
                  <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>Checking live schedule...</span>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {TIME_SLOT_GROUPS.map((group) => (
                  <div key={group.label}>
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontFamily: 'Plus Jakarta Sans',
                        fontWeight: 800,
                        color: '#94a3b8',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        display: 'block',
                        marginBottom: '0.4rem',
                      }}
                    >
                      {group.label}
                    </span>

                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(3, 1fr)',
                        gap: '0.5rem',
                      }}
                    >
                      {group.slots.map((slot) => {
                        const isSelected = selectedTime === slot;
                        const isPast = isSlotPastToday(slot, selectedDate);
                        const isBooked = busySlots.includes(slot);
                        const isDisabled = isPast || isBooked;

                        return (
                          <button
                            key={slot}
                            type="button"
                            disabled={isDisabled}
                            onClick={() => setSelectedTime(slot)}
                            style={{
                              padding: '0.7rem 0.35rem',
                              borderRadius: '12px',
                              background: isSelected ? '#f5b942' : isDisabled ? (isDark ? 'rgba(21, 24, 34, 0.4)' : 'rgba(0, 0, 0, 0.04)') : (isDark ? '#151822' : '#ffffff'),
                              border: `1.5px solid ${isSelected
                                ? '#f5b942'
                                : isDisabled
                                  ? (isDark ? 'rgba(255, 255, 255, 0.04)' : 'rgba(0, 0, 0, 0.04)')
                                  : (isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)')
                                }`,
                              color: isSelected ? '#0c0e14' : isDisabled ? (isDark ? '#475569' : '#94a3b8') : (isDark ? '#ffffff' : '#0F172A'),
                              fontFamily: 'Plus Jakarta Sans',
                              fontSize: '0.8rem',
                              fontWeight: 800,
                              cursor: isDisabled ? 'not-allowed' : 'pointer',
                              transition: 'all 0.15s ease',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              gap: '0.1rem',
                            }}
                          >
                            <span>{slot}</span>
                            {isBooked ? (
                              <span style={{ fontSize: '0.62rem', color: '#ef4444', fontWeight: 700 }}>
                                Booked
                              </span>
                            ) : isPast ? (
                              <span style={{ fontSize: '0.62rem', color: '#64748b', fontWeight: 600 }}>
                                Past
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Service Location / Address */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label className="app-label">Service Address / Preference</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.6rem' }}>
                <button
                  type="button"
                  onClick={() => setLocation('At Specialist Studio')}
                  style={{
                    padding: '0.35rem 0.75rem',
                    borderRadius: '999px',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    border: location === 'At Specialist Studio' ? '1px solid #C59B27' : '1px solid rgba(148,163,184,0.35)',
                    background: location === 'At Specialist Studio' ? 'rgba(197,155,39,0.16)' : 'transparent',
                    color: location === 'At Specialist Studio' ? '#C59B27' : 'inherit',
                  }}
                >
                  At Specialist Studio
                </button>
                {formatUserAddress(user) && (
                  <button
                    type="button"
                    onClick={() => setLocation(formatUserAddress(user))}
                    style={{
                      padding: '0.35rem 0.75rem',
                      borderRadius: '999px',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      border: location === formatUserAddress(user) ? '1px solid #C59B27' : '1px solid rgba(148,163,184,0.35)',
                      background: location === formatUserAddress(user) ? 'rgba(197,155,39,0.16)' : 'transparent',
                      color: location === formatUserAddress(user) ? '#C59B27' : 'inherit',
                    }}
                  >
                    Use My Saved Address
                  </button>
                )}
              </div>
              <input
                type="text"
                className="app-input"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Type your service address or leave At Specialist Studio"
              />
            </div>

            {/* Navigation Buttons */}
            <div
              style={{
                display: 'flex',
                gap: '0.65rem',
                marginTop: '1.5rem',
                paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 1rem)',
              }}
            >
              <button
                onClick={handlePrevStep}
                className="app-btn app-btn-outline"
                style={{ flex: 1, minHeight: '48px', borderRadius: '14px', touchAction: 'manipulation' }}
              >
                Back
              </button>
              <button
                onClick={handleNextStep}
                className="app-btn app-btn-accent"
                style={{ flex: 2, minHeight: '48px', borderRadius: '14px', touchAction: 'manipulation' }}
              >
                <span>Review & Confirm</span>
                <ArrowRight size={18} />
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 4: REVIEW & CONFIRM BOOKING ── */}
        {activeStep === 4 && (
          <div>
            <h2 style={{ fontFamily: 'Plus Jakarta Sans', fontSize: '1.1rem', fontWeight: 800, color: 'var(--color-text-primary, #ffffff)', marginBottom: '0.85rem' }}>
              Appointment Summary
            </h2>

            <div
              style={{
                background: 'var(--color-surface, #151822)',
                borderRadius: '18px',
                padding: '1.25rem',
                border: '1px solid var(--color-border, rgba(255, 255, 255, 0.08))',
                marginBottom: '1.25rem',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                <span style={{ color: 'var(--color-text-secondary, #94a3b8)', fontSize: '0.82rem' }}>Service:</span>
                <span style={{ color: 'var(--color-text-primary, #ffffff)', fontWeight: 800, fontSize: '0.88rem' }}>{effectiveServiceName}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <span style={{ color: 'var(--color-text-secondary, #94a3b8)', fontSize: '0.82rem' }}>Specialist:</span>
                <span style={{ color: 'var(--color-text-primary, #ffffff)', fontWeight: 800, fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <Avatar
                    src={selectedSpecialist?.image || selectedSpecialist?.avatarUrl || ''}
                    name={stylist}
                    size={24}
                    borderRadius="50%"
                  />
                  <span>{selectedSpecialist?.businessName ? `${selectedSpecialist.businessName} (${stylist})` : stylist}</span>
                  <ShieldCheck size={14} color="#f5b942" />
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                <span style={{ color: 'var(--color-text-secondary, #94a3b8)', fontSize: '0.82rem' }}>Date:</span>
                <span style={{ color: 'var(--color-text-primary, #ffffff)', fontWeight: 800, fontSize: '0.88rem' }}>{readableDate}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                <span style={{ color: 'var(--color-text-secondary, #94a3b8)', fontSize: '0.82rem' }}>Time Slot:</span>
                <span style={{ color: '#f5b942', fontWeight: 800, fontSize: '0.88rem' }}>{selectedTime}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                <span style={{ color: 'var(--color-text-secondary, #94a3b8)', fontSize: '0.82rem' }}>Location:</span>
                <span style={{ color: 'var(--color-text-primary, #ffffff)', fontWeight: 800, fontSize: '0.88rem' }}>{location}</span>
              </div>

              <div style={{ borderTop: '1px solid var(--color-border, rgba(255, 255, 255, 0.08))', paddingTop: '0.75rem', marginTop: '0.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                  <span style={{ color: 'var(--color-text-secondary, #94a3b8)', fontSize: '0.82rem' }}>Subtotal:</span>
                  <span style={{ color: 'var(--color-text-primary, #ffffff)', fontWeight: 700, fontSize: '0.88rem' }}>
                    {rawTotalPrice > 0 ? `₦${rawTotalPrice.toLocaleString()}` : 'Not set yet'}
                  </span>
                </div>

                {appliedVoucher && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem', color: '#10b981' }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 700 }}>Voucher Discount:</span>
                    <span style={{ fontSize: '0.88rem', fontWeight: 800 }}>-₦{discountAmount.toLocaleString()}</span>
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.65rem' }}>
                  <span style={{ color: 'var(--color-text-primary, #ffffff)', fontWeight: 800, fontSize: '1rem' }}>Total Fee:</span>
                  <span style={{ color: '#f5b942', fontWeight: 900, fontSize: '1.25rem' }}>
                    {rawTotalPrice > 0 ? `₦${totalPrice.toLocaleString()}` : 'Price not set'}
                  </span>
                </div>
              </div>
            </div>

            {rawTotalPrice <= 0 && (
              <div style={{
                background: isDark ? 'rgba(245, 185, 66, 0.1)' : '#fffbeb',
                border: '1px solid rgba(245, 185, 66, 0.35)',
                borderRadius: '14px',
                padding: '0.85rem 1rem',
                marginBottom: '1rem',
                fontSize: '0.8rem',
                color: isDark ? '#fde68a' : '#92400e',
                fontWeight: 600,
                lineHeight: 1.45,
              }}>
                This specialist has not set a rate for <strong>{effectiveServiceName}</strong> yet. Message them from their profile or pick another specialist with a listed price.
              </div>
            )}

            {/* Promo Code Input */}
            <form onSubmit={handleApplyVoucher} style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem' }}>
              <input
                type="text"
                placeholder="Promo Code (e.g. STYLE2000)"
                value={voucherCode}
                onChange={(e) => setVoucherCode(e.target.value)}
                className="app-input"
                style={{ flex: 1, textTransform: 'uppercase' }}
              />
              <button
                type="submit"
                className="app-btn app-btn-outline"
                style={{ borderRadius: '14px', padding: '0 1rem' }}
              >
                Apply
              </button>
            </form>

            <div
              style={{
                display: 'flex',
                gap: '0.65rem',
                marginTop: '1.5rem',
                paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 1rem)',
              }}
            >
              <button
                onClick={handlePrevStep}
                className="app-btn app-btn-outline"
                style={{ flex: 1, minHeight: '48px', borderRadius: '14px', touchAction: 'manipulation' }}
              >
                Back
              </button>
              <button
                onClick={handleBookingSubmit}
                disabled={submitting || rawTotalPrice <= 0}
                className="app-btn app-btn-accent"
                style={{
                  flex: 2,
                  minHeight: '48px',
                  borderRadius: '14px',
                  touchAction: 'manipulation',
                  opacity: (submitting || rawTotalPrice <= 0) ? 0.5 : 1,
                  cursor: (submitting || rawTotalPrice <= 0) ? 'not-allowed' : 'pointer',
                }}
              >
                {submitting ? 'Scheduling Session...' : 'Proceed to Payment'}
              </button>
            </div>
          </div>
        )}

      </div>
      <StyleCornerLoadingOverlay
        visible={submitting}
        label="StyleCorner"
        sublabel="Preparing your booking checkout..."
        durationMs={1600}
      />
    </PageContainer>
  );
};
