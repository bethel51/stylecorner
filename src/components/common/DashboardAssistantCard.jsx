import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Lock,
  CheckCircle2,
  RefreshCw,
  MessageSquare,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  ScanSearch,
  Wallet,
  CreditCard,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { CoraChatPanel } from './CoraChatPanel';
import { StyleCornerLoadingOverlay } from './StyleCornerLoader';

const ASSISTANT_PRICE_NGN = 5200;
const DISMISS_ITEM_COOLDOWN_MS = 12 * 60 * 60 * 1000; // 12 hours before same card can reappear
const SESSION_HIDE_COOLDOWN_MS = 25 * 60 * 1000; // Keep warm slot clear for 25 min after acting on a prompt

const getTimePeriod = () => {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) {
    return {
      slot: 'morning',
      greeting: 'Good morning',
      slotLabel: 'Opening Hours',
      mood: 'Opening hours — wishing you a bright, energized start today',
    };
  }
  if (hour >= 12 && hour < 17) {
    return {
      slot: 'afternoon',
      greeting: 'Good afternoon',
      slotLabel: 'Midday Flow',
      mood: 'Hope your afternoon is flowing smoothly',
    };
  }
  return {
    slot: 'closing',
    greeting: 'Good evening',
    slotLabel: hour >= 20 || hour < 5 ? 'Closing Hours' : 'Evening Check-In',
    mood: hour >= 20 || hour < 5 ? 'Closing hours — wrapping up today cleanly' : 'Winding down smoothly this evening',
  };
};

const readDismissedMap = (storageKey) => {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const now = Date.now();
    const fresh = {};
    for (const [id, ts] of Object.entries(parsed)) {
      if (typeof ts === 'number' && now - ts < DISMISS_ITEM_COOLDOWN_MS) {
        fresh[id] = ts;
      }
    }
    return fresh;
  } catch {
    return {};
  }
};

const isSessionActedRecently = (sessionKey) => {
  try {
    const ts = Number(sessionStorage.getItem(sessionKey) || 0);
    return ts > 0 && Date.now() - ts < SESSION_HIDE_COOLDOWN_MS;
  } catch {
    return false;
  }
};

const buildWarmMessagePool = (role, user, metrics = {}, timeMeta = getTimePeriod()) => {
  const firstName = user?.firstname || user?.email?.split('@')[0] || 'friend';
  const brandName = user?.businessName || firstName;
  const vendorId = user?._id || user?.id;
  const { slot, greeting, slotLabel, mood } = timeMeta;

  if (role === 'customer') {
    const bookingsCount = Number(metrics.bookingsCount || 0);
    const pendingBooking = metrics.upcomingBooking;
    const activeOrdersCount = Number(metrics.activeOrdersCount || 0);
    const completedCount = Number(metrics.completedCount || 0);
    const walletBalance = Number(metrics.walletBalance || 0);
    const firstActiveOrderId = metrics.firstActiveOrderId || '';
    const isAccepted = pendingBooking && ['accepted', 'confirmed'].includes((pendingBooking.status || '').toLowerCase());

    return [
      {
        id: 'cust_confirmed_booking',
        eligible: Boolean(pendingBooking && isAccepted),
        periods: ['morning', 'afternoon', 'closing'],
        weight: 5,
        emoji: '✨',
        eyebrow: `${greeting}, ${firstName}`,
        headline: `Your ${pendingBooking?.service || 'session'} with ${pendingBooking?.stylist || 'your expert'} is confirmed ✨`,
        note: 'Your QR Check-In Pass is ready and escrow stays protected until you arrive.',
        actionHint: 'Tap to open My Bookings',
        tone: '#10b981',
        path: '/my-bookings',
      },
      {
        id: 'cust_pending_booking',
        eligible: Boolean(pendingBooking && !isAccepted),
        periods: ['morning', 'afternoon', 'closing'],
        weight: 5,
        emoji: '⏳',
        eyebrow: `${greeting}, ${firstName}`,
        headline: `We're holding your ${pendingBooking?.service || 'appointment'} request cleanly ⏳`,
        note: `Check back on your request — as soon as ${pendingBooking?.stylist || 'your specialist'} accepts, chat & pass unlock.`,
        actionHint: 'Tap to view booking status',
        tone: '#f5b942',
        path: '/my-bookings',
      },
      {
        id: 'cust_active_orders',
        eligible: activeOrdersCount > 0,
        periods: ['morning', 'afternoon', 'closing'],
        weight: 5,
        emoji: '🛍️',
        eyebrow: `${greeting}, ${firstName}`,
        headline: `You have ${activeOrdersCount} active order${activeOrdersCount > 1 ? 's' : ''} on the way 🛍️`,
        note: `${mood} — inspect live delivery updates right from your tracker.`,
        actionHint: 'Tap to track delivery',
        tone: '#3b82f6',
        path: firstActiveOrderId ? `/order-tracking/${firstActiveOrderId}` : '/order-tracking',
      },
      {
        id: 'cust_morning_start_look',
        eligible: true,
        periods: ['morning'],
        weight: 4,
        emoji: '☀️',
        eyebrow: `${greeting} · ${slotLabel}, ${firstName}`,
        headline: `Start your morning fresh — lock in today's style early ☀️`,
        note: `Studios are opening up! Match with a top-rated barber, braider, or lash tech near you.`,
        actionHint: 'Tap to launch AI Matcher',
        tone: '#f5b942',
        path: '/ai-matcher',
      },
      {
        id: 'cust_morning_breakfast',
        eligible: true,
        periods: ['morning'],
        weight: 4,
        emoji: '🥐',
        eyebrow: `${greeting} · ${slotLabel}, ${firstName}`,
        headline: `Good morning! Freshly opened kitchens are serving breakfast & snacks 🥐`,
        note: `Ease your morning rush — browse verified food vendors near ${user?.city || 'your area'}.`,
        actionHint: 'Tap to browse Food Menu',
        tone: '#fb923c',
        path: '/food-menu',
      },
      {
        id: 'cust_midday_cravings',
        eligible: true,
        periods: ['afternoon'],
        weight: 3,
        emoji: '🍲',
        eyebrow: `${greeting}, ${firstName}`,
        headline: `Midday hunger check — verified kitchens & snack plugs are live 🔥`,
        note: `Every meal order stays protected in escrow until your dish reaches your hands.`,
        actionHint: 'Tap to explore Vendors & Food',
        tone: '#fb923c',
        path: '/vendors',
      },
      {
        id: 'cust_closing_unwind',
        eligible: true,
        periods: ['closing'],
        weight: 4,
        emoji: '🌙',
        eyebrow: `${greeting} · ${slotLabel}, ${firstName}`,
        headline: `Wrapping up the day? Reserve tomorrow's self-care slot early 🌙`,
        note: `${mood} — pick your preferred time before weekend slots fill up.`,
        actionHint: 'Tap to browse Services',
        tone: '#8b5cf6',
        path: '/services',
      },
      {
        id: 'cust_wallet_check',
        eligible: true,
        periods: ['morning', 'afternoon', 'closing'],
        weight: walletBalance > 0 ? 4 : 2,
        emoji: '💳',
        eyebrow: `${greeting}, ${firstName}`,
        headline:
          walletBalance > 0
            ? `Your wallet holds ₦${walletBalance.toLocaleString()} ready to use 💳`
            : `Review your StyleCorner Wallet & payment protection 💳`,
        note: `See recent receipts, escrow status, and your 3rd-Friday withdrawal schedule anytime.`,
        actionHint: 'Tap to open Wallet',
        tone: '#10b981',
        path: '/wallet',
      },
      {
        id: 'cust_store_essentials',
        eligible: true,
        periods: ['afternoon', 'closing'],
        weight: 2,
        emoji: '🧴',
        eyebrow: `${greeting}, ${firstName}`,
        headline: `Restock grooming kits, hair care & boutique essentials in Store ✨`,
        note: completedCount > 0
          ? `After ${completedCount} completed sessions, treat yourself to verified care products.`
          : `Browse curated items from StyleCorner Atelier & verified store vendors.`,
        actionHint: 'Tap to shop Store',
        tone: '#f5b942',
        path: '/store',
      },
      {
        id: 'cust_profile_polish',
        eligible: bookingsCount >= 0,
        periods: ['morning', 'afternoon', 'closing'],
        weight: 2,
        emoji: '🪪',
        eyebrow: `${greeting}, ${firstName}`,
        headline: `Keep your profile & area updated for faster local matches 🪪`,
        note: `Updated location & contact details help nearby specialists and kitchens deliver faster.`,
        actionHint: 'Tap to update My Profile',
        tone: '#3b82f6',
        path: '/profile',
      },
    ];
  }

  if (role === 'staff' || role === 'expert') {
    const pendingCount = Number(metrics.pendingCount || 0);
    const acceptedCount = Number(metrics.acceptedCount || 0);
    const unpricedCount = Number(metrics.unpricedCount || 0);
    const completedCount = Number(metrics.completedCount || 0);
    const walletBalance = Number(metrics.walletBalance || 0);

    return [
      {
        id: 'exp_pending_req',
        eligible: pendingCount > 0,
        periods: ['morning', 'afternoon', 'closing'],
        weight: 6,
        emoji: '🔔',
        eyebrow: `${greeting}, ${firstName}`,
        headline: `${pendingCount} client request${pendingCount > 1 ? 's are' : ' is'} waiting at ${brandName} 🔔`,
        note: 'Respond promptly to lock in escrow bookings and keep your studio response score high.',
        actionHint: 'Tap to review Pending Requests',
        tone: '#f59e0b',
        path: '/expert/appointments?status=pending',
      },
      {
        id: 'exp_unpriced_menu',
        eligible: unpricedCount > 0,
        periods: ['morning', 'afternoon', 'closing'],
        weight: 5,
        emoji: '🏷️',
        eyebrow: `${greeting}, ${firstName}`,
        headline: `${brandName} looks sharp — ${unpricedCount} service${unpricedCount > 1 ? 's need' : ' needs'} prices 🏷️`,
        note: 'Add clear Naira prices in your Studio Menu so clients can pay and confirm in one tap.',
        actionHint: 'Tap to update Studio Pricing',
        tone: '#f5b942',
        tab: 'pricing',
        path: '/expert-dashboard',
      },
      {
        id: 'exp_confirmed_checkin',
        eligible: acceptedCount > 0,
        periods: ['morning', 'afternoon', 'closing'],
        weight: 5,
        emoji: '✂️',
        eyebrow: `${greeting}, ${firstName}`,
        headline: `You have ${acceptedCount} confirmed appointment${acceptedCount > 1 ? 's' : ''} queued up ✂️`,
        note: 'Verify each client QR Check-In Pass when they sit in your chair to release funds instantly.',
        actionHint: 'Tap to open QR Check-In',
        tone: '#10b981',
        path: '/expert/check-in',
      },
      {
        id: 'exp_morning_opening',
        eligible: true,
        periods: ['morning'],
        weight: 4,
        emoji: '☀️',
        eyebrow: `${greeting} · ${slotLabel}, ${firstName}`,
        headline: `Start your studio day bright at ${brandName} ☀️`,
        note: `Doors are open! Inspect today's bookings and prep your station before your first guest arrives.`,
        actionHint: 'Tap to see Today\'s Appointments',
        tone: '#f5b942',
        path: '/expert/appointments?status=today',
      },
      {
        id: 'exp_morning_client_chat',
        eligible: true,
        periods: ['morning', 'afternoon'],
        weight: 3,
        emoji: '💬',
        eyebrow: `${greeting}, ${firstName}`,
        headline: `Send a warm check-in to upcoming clients in Chat 💬`,
        note: `Fast, thoughtful communication turns first-time bookings into loyal repeat guests.`,
        actionHint: 'Tap to open Client Chat',
        tone: '#8b5cf6',
        path: '/expert/chat',
      },
      {
        id: 'exp_lookbook_showcase',
        eligible: true,
        periods: ['morning', 'afternoon', 'closing'],
        weight: 3,
        emoji: '📸',
        eyebrow: `${greeting}, ${firstName}`,
        headline: `Fresh Lookbook shots help AI Matcher spotlight ${brandName} 📸`,
        note: completedCount > 0
          ? `After ${completedCount} completed sessions, upload your cleanest recent transformations!`
          : `${mood} — show off your signature work to win more matches nearby.`,
        actionHint: 'Tap to update Portfolio',
        tone: '#f5b942',
        path: '/expert/portfolio',
      },
      {
        id: 'exp_closing_transactions',
        eligible: true,
        periods: ['closing'],
        weight: 4,
        emoji: '💰',
        eyebrow: `${greeting} · ${slotLabel}, ${firstName}`,
        headline: `Closing hours wrap-up — inspect today's studio earnings 💰`,
        note: `${mood} — review completed escrow releases and your running ₦${walletBalance.toLocaleString()} balance.`,
        actionHint: 'Tap to view Transactions',
        tone: '#10b981',
        path: '/expert/transactions',
      },
      {
        id: 'exp_closing_reviews',
        eligible: true,
        periods: ['afternoon', 'closing'],
        weight: 3,
        emoji: '⭐',
        eyebrow: `${greeting}, ${firstName}`,
        headline: `Check your latest client feedback & star rating ⭐`,
        note: `Verified reviews build instant trust for shoppers comparing specialists in your area.`,
        actionHint: 'Tap to view Reviews',
        tone: '#f5b942',
        path: '/expert/reviews',
      },
      {
        id: 'exp_withdraw_window',
        eligible: true,
        periods: ['closing', 'afternoon'],
        weight: walletBalance >= 1000 ? 4 : 2,
        emoji: '🏦',
        eyebrow: `${greeting}, ${firstName}`,
        headline: `Plan your Naira bank payout on the 3rd Friday schedule 🏦`,
        note: `Review your verified bank details and withdrawable balance cleanly on Payouts.`,
        actionHint: 'Tap to open Withdrawals',
        tone: '#10b981',
        path: '/expert-withdraw',
      },
      {
        id: 'exp_studio_location',
        eligible: true,
        periods: ['morning', 'afternoon', 'closing'],
        weight: 2,
        emoji: '📍',
        eyebrow: `${greeting}, ${firstName}`,
        headline: `Make sure your State & Address are sharp for AI Matcher 📍`,
        note: `Clear location details help nearby StyleCorner customers find ${brandName} immediately.`,
        actionHint: 'Tap to edit Studio Profile',
        tone: '#3b82f6',
        path: '/expert/profile-edit',
      },
    ];
  }

  if (role === 'vendor') {
    const pendingOrders = Number(metrics.pendingOrders || 0);
    const lowStockCount = Number(metrics.lowStockCount || 0);
    const productsCount = Number(metrics.productsCount || 0);
    const walletBalance = Number(metrics.walletBalance || 0);

    return [
      {
        id: 'vnd_pending_dispatch',
        eligible: pendingOrders > 0,
        periods: ['morning', 'afternoon', 'closing'],
        weight: 6,
        emoji: '📦',
        eyebrow: `${greeting}, ${firstName}`,
        headline: `${pendingOrders} store order${pendingOrders > 1 ? 's need' : ' needs'} dispatch at ${brandName} 📦`,
        note: 'Update shipping & delivery milestones promptly so escrow releases into your wallet.',
        actionHint: 'Tap to manage Orders',
        tone: '#f5b942',
        tab: 'orders',
        path: '/vendor-dashboard',
      },
      {
        id: 'vnd_low_stock',
        eligible: lowStockCount > 0,
        periods: ['morning', 'afternoon', 'closing'],
        weight: 5,
        emoji: '⚠️',
        eyebrow: `${greeting}, ${firstName}`,
        headline: `${lowStockCount} item${lowStockCount > 1 ? 's are' : ' is'} running low in ${brandName} Stock ⚠️`,
        note: 'Restock quantities right now so ready buyers never hit an out-of-stock button.',
        actionHint: 'Tap to update Stock',
        tone: '#f59e0b',
        tab: 'stock',
        path: '/vendor-dashboard',
      },
      {
        id: 'vnd_morning_open',
        eligible: true,
        periods: ['morning'],
        weight: 4,
        emoji: '☀️',
        eyebrow: `${greeting} · ${slotLabel}, ${firstName}`,
        headline: `Good morning! Open ${brandName} bright for today's shoppers ☀️`,
        note: `Review overnight orders and get packages prepped early for smooth delivery.`,
        actionHint: 'Tap to inspect Orders',
        tone: '#f5b942',
        tab: 'orders',
        path: '/vendor-dashboard',
      },
      {
        id: 'vnd_add_product',
        eligible: true,
        periods: ['morning', 'afternoon'],
        weight: productsCount === 0 ? 5 : 3,
        emoji: '✨',
        eyebrow: `${greeting}, ${firstName}`,
        headline:
          productsCount === 0
            ? `Publish your first curated product in Store today ✨`
            : `Add a fresh bestseller to ${brandName} while buyers browse ✨`,
        note: `Crisp photos and clear descriptions convert browsers into verified escrow orders.`,
        actionHint: 'Tap to open Product Studio',
        tone: '#10b981',
        path: '/vendor-dashboard/product',
      },
      {
        id: 'vnd_catalog_audit',
        eligible: true,
        periods: ['morning', 'afternoon', 'closing'],
        weight: 3,
        emoji: '🏷️',
        eyebrow: `${greeting}, ${firstName}`,
        headline: `${productsCount} curated item${productsCount === 1 ? '' : 's'} live in your boutique Catalog 🏷️`,
        note: `${mood} — review pricing & stock visibility across your active store listings.`,
        actionHint: 'Tap to view Catalog',
        tone: '#f5b942',
        tab: 'catalog',
        path: '/vendor-dashboard',
      },
      {
        id: 'vnd_closing_escrow',
        eligible: true,
        periods: ['closing'],
        weight: 4,
        emoji: '🌙',
        eyebrow: `${greeting} · ${slotLabel}, ${firstName}`,
        headline: `Closing hours wrap-up — confirm today's delivered orders 🌙`,
        note: `${mood} — closing delivered orders moves held escrow straight to your Naira wallet.`,
        actionHint: 'Tap to review Orders',
        tone: '#8b5cf6',
        tab: 'orders',
        path: '/vendor-dashboard',
      },
      {
        id: 'vnd_payouts_tab',
        eligible: true,
        periods: ['afternoon', 'closing'],
        weight: 3,
        emoji: '💳',
        eyebrow: `${greeting}, ${firstName}`,
        headline: `Inspect boutique revenue, escrow & commission summary 💳`,
        note: `Current available wallet: ₦${walletBalance.toLocaleString()}. Stay on top of every payout.`,
        actionHint: 'Tap to open Payouts',
        tone: '#10b981',
        tab: 'payouts',
        path: '/vendor-dashboard',
      },
      {
        id: 'vnd_withdraw_page',
        eligible: true,
        periods: ['afternoon', 'closing'],
        weight: walletBalance >= 1000 ? 4 : 2,
        emoji: '🏦',
        eyebrow: `${greeting}, ${firstName}`,
        headline: `Check your 3rd-Friday Nigerian bank withdrawal window 🏦`,
        note: `Verify your destination account so payouts arrive seamlessly when the window opens.`,
        actionHint: 'Tap to open Withdrawals',
        tone: '#10b981',
        path: '/withdraw',
      },
      {
        id: 'vnd_public_storefront',
        eligible: Boolean(vendorId),
        periods: ['morning', 'afternoon', 'closing'],
        weight: 2,
        emoji: '🛍️',
        eyebrow: `${greeting}, ${firstName}`,
        headline: `Preview how customers see ${brandName} on Storefront 👀`,
        note: `Check your avatar badge, bio & product shelf before sharing your link with shoppers.`,
        actionHint: 'Tap to view Storefront',
        tone: '#3b82f6',
        path: vendorId ? `/vendor/${vendorId}` : '/store',
      },
    ];
  }

  // food_vendor
  const activeTickets = Number(metrics.activeOrders || 0);
  const soldOutCount = Number(metrics.soldOutCount || 0);
  const menuCount = Number(metrics.menuCount || 0);
  const walletBalance = Number(metrics.walletBalance || 0);

  return [
    {
      id: 'fv_live_tickets',
      eligible: activeTickets > 0,
      periods: ['morning', 'afternoon', 'closing'],
      weight: 6,
      emoji: '🍲',
      eyebrow: `${greeting}, Chef ${firstName}`,
      headline: `${activeTickets} live meal ticket${activeTickets > 1 ? 's' : ''} sizzling at ${brandName} 🍲`,
      note: 'Advance tickets from Preparing to Out for Delivery & Delivered for instant escrow release.',
      actionHint: 'Tap to open Kitchen Queue',
      tone: '#fb923c',
      tab: 'queue',
      path: '/food-dashboard',
    },
    {
      id: 'fv_sold_out_items',
      eligible: soldOutCount > 0,
      periods: ['morning', 'afternoon', 'closing'],
      weight: 5,
      emoji: '🍽️',
      eyebrow: `${greeting}, Chef ${firstName}`,
      headline: `${soldOutCount} dish${soldOutCount > 1 ? 'es are' : ' is'} paused as Sold Out 🍽️`,
      note: 'Hit Restock the moment fresh trays are ready so hungry customers can order right away!',
      actionHint: 'Tap to update Dishes & Menu',
      tone: '#f59e0b',
      tab: 'menu',
      path: '/food-dashboard',
    },
    {
      id: 'fv_morning_prep',
      eligible: true,
      periods: ['morning'],
      weight: 4,
      emoji: '☀️',
      eyebrow: `${greeting} · ${slotLabel}, Chef ${firstName}`,
      headline: `Good morning, Chef! Open ${brandName} with fresh morning trays ☀️`,
      note: `Toggle available breakfast dishes or snacks live so early risers can order hot meals.`,
      actionHint: 'Tap to inspect Dishes & Menu',
      tone: '#fb923c',
      tab: 'menu',
      path: '/food-dashboard',
    },
    {
      id: 'fv_add_dish_rush',
      eligible: true,
      periods: ['morning', 'afternoon'],
      weight: menuCount === 0 ? 5 : 3,
      emoji: '🔥',
      eyebrow: `${greeting}, Chef ${firstName}`,
      headline:
        menuCount === 0
          ? `Publish your first dish or snack combo to start filling tickets 🔥`
          : `Drop a fresh midday platter or snack special for hungry buyers 🥐`,
      note: `Mouth-watering photos on Food Menu bring steady orders throughout the day.`,
      actionHint: 'Tap to add Dish / Snack',
      tone: '#fb923c',
      path: '/food-dashboard/item',
    },
    {
      id: 'fv_closing_clear',
      eligible: true,
      periods: ['closing'],
      weight: 4,
      emoji: '🌙',
      eyebrow: `${greeting} · ${slotLabel}, Chef ${firstName}`,
      headline: `Closing hours check — clear final meal deliveries cleanly 🌙`,
      note: `${mood} — mark completed deliveries done so kitchen escrow lands in your wallet.`,
      actionHint: 'Tap to check Kitchen Queue',
      tone: '#f59e0b',
      tab: 'queue',
      path: '/food-dashboard',
    },
    {
      id: 'fv_earnings_audit',
      eligible: true,
      periods: ['afternoon', 'closing'],
      weight: 3,
      emoji: '📊',
      eyebrow: `${greeting}, Chef ${firstName}`,
      headline: `Track kitchen sales, escrow held & net payouts 📊`,
      note: `Available kitchen balance: ₦${walletBalance.toLocaleString()}. Review every transaction clearly.`,
      actionHint: 'Tap to view Earnings',
      tone: '#10b981',
      tab: 'earnings',
      path: '/food-dashboard',
    },
    {
      id: 'fv_instant_withdraw',
      eligible: true,
      periods: ['afternoon', 'closing'],
      weight: walletBalance >= 1000 ? 4 : 2,
      emoji: '🏦',
      eyebrow: `${greeting}, Chef ${firstName}`,
      headline: `Manage your 3rd-Friday bank payout & account setup 🏦`,
      note: `Keep your NUBAN account ready so kitchen profits transfer seamlessly when the window opens.`,
      actionHint: 'Tap to open Withdrawals',
      tone: '#10b981',
      path: '/withdraw',
    },
    {
      id: 'fv_food_marketplace',
      eligible: true,
      periods: ['morning', 'afternoon', 'closing'],
      weight: 2,
      emoji: '🥐',
      eyebrow: `${greeting}, Chef ${firstName}`,
      headline: `See where ${brandName} shines on the live Food Menu ✨`,
      note: `Preview how hungry customers browse meals, snacks & chef specials across StyleCorner.`,
      actionHint: 'Tap to open Food Menu',
      tone: '#fb923c',
      path: '/food-menu',
    },
    {
      id: 'fv_public_kitchen',
      eligible: Boolean(vendorId),
      periods: ['morning', 'afternoon', 'closing'],
      weight: 2,
      emoji: '💛',
      eyebrow: `${greeting}, Chef ${firstName}`,
      headline: `Preview your public kitchen profile before sharing with regulars 💛`,
      note: `Check your kitchen badge, dishes, and hours on your standalone customer menu link.`,
      actionHint: 'Tap to open Kitchen Page',
      tone: '#10b981',
      path: vendorId ? `/vendor/${vendorId}` : '/vendors',
    },
  ];
};

const pickMixedWarmMessage = (role, user, metrics, dismissedMap, seedFloat) => {
  const timeMeta = getTimePeriod();
  const pool = buildWarmMessagePool(role, user, metrics, timeMeta).filter((item) => item.eligible);
  if (pool.length === 0) return null;

  const nonDismissed = pool.filter((item) => !dismissedMap[item.id]);
  const candidates = nonDismissed.length > 0 ? nonDismissed : pool;

  // Prefer messages matching current time period (morning / afternoon / closing), falling back cleanly
  const slotMatches = candidates.filter((item) => !item.periods || item.periods.includes(timeMeta.slot));
  const finalPool = slotMatches.length > 0 ? slotMatches : candidates;

  // Weighted random pick using the stable per-mount seed so it mixes cleanly without flickering
  const totalWeight = finalPool.reduce((sum, item) => sum + Number(item.weight || 1), 0);
  let target = (seedFloat % 1) * totalWeight;
  for (const item of finalPool) {
    target -= Number(item.weight || 1);
    if (target <= 0) return item;
  }
  return finalPool[0];
};

const CORA_ROLE_CONFIG = {
  customer: {
    subtitle: 'Smart Discovery, Bookings & Concierge Care',
    perks: [
      'Finds verified hair stylists, barbers, nail techs, MUAs & tailors',
      'Helps manage/cancel bookings & remembers your personal preferences',
      'Instant help with payments, subscriptions, complaints & app navigation',
    ],
  },
  staff: {
    subtitle: 'Your Studio Detection & Client Growth Assistant',
    perks: [
      'Detects unpriced services, pending requests & Lookbook gaps',
      'Writes warm client welcome & chat scripts in 1 tap',
      '₦ Naira wallet digest & 3rd-Friday payout reminders',
    ],
  },
  vendor: {
    subtitle: 'Your Boutique Stock & Escrow Assistant',
    perks: [
      'Detects low/out-of-stock SKUs & unshipped orders',
      'Writes promo captions for your live store products',
      'Tracks held ₦ escrow & withdrawable Naira balance',
    ],
  },
  food_vendor: {
    subtitle: 'Your Kitchen Queue & Menu Assistant',
    perks: [
      'Detects active meal tickets & sold-out menu items',
      'Drafts appetizing food promos to boost daily orders',
      'Tracks kitchen ₦ escrow & instant payout releases',
    ],
  },
};

export const DashboardAssistantCard = ({
  role = 'customer',
  metrics = {},
  mode = 'both', // 'both' | 'greeting' | 'assistant'
  onAction,
  containerStyle = undefined,
}) => {
  const navigate = useNavigate();
  const { user, updateUser, showToast } = useAuth();
  const { isDark } = useTheme();

  const normalizedRole = role === 'expert' ? 'staff' : role;
  const userId = user?._id || user?.id || user?.email || 'member';
  const dismissedStorageKey = `sc_warm_dismissed_${userId}_${normalizedRole}`;
  const sessionActedKey = `sc_warm_acted_${userId}_${normalizedRole}`;

  const meta = CORA_ROLE_CONFIG[normalizedRole] || CORA_ROLE_CONFIG.customer;
  const isFood = normalizedRole === 'food_vendor';
  const accent = isFood ? '#fb923c' : '#f5b942';
  const accentText = isDark ? (isFood ? '#fb923c' : '#f5b942') : isFood ? '#c2410c' : '#9a6b07';

  // Stable random seed per component mount so messages mix cleanly across visits without jitter
  const [mountSeed] = useState(() => Math.random());
  const [dismissedMap, setDismissedMap] = useState(() => readDismissedMap(dismissedStorageKey));
  const [hiddenForVisit, setHiddenForVisit] = useState(() => isSessionActedRecently(sessionActedKey));

  // Reset per-user dismissal map cleanly if user changes
  useEffect(() => {
    setDismissedMap(readDismissedMap(dismissedStorageKey));
    setHiddenForVisit(isSessionActedRecently(sessionActedKey));
  }, [dismissedStorageKey, sessionActedKey]);

  const [subStatus, setSubStatus] = useState(() => {
    const sub = user?.assistantSubscription || {};
    const expMs = sub.expiresAt ? new Date(sub.expiresAt).getTime() : 0;
    const active = Boolean(sub.active && expMs > Date.now());
    const wasPrev = Boolean(sub.startedAt || sub.expiresAt || sub.deactivatedAt || sub.lastReference);
    return {
      active,
      expired: !active && wasPrev,
      plan: 'monthly_5200_ngn',
      priceNgn: ASSISTANT_PRICE_NGN,
      currency: 'NGN',
      billingDays: 30,
      expiresAt: sub.expiresAt || null,
      daysRemaining: active ? Math.max(1, Math.ceil((expMs - Date.now()) / (1000 * 60 * 60 * 24))) : 0,
    };
  });

  const [showDetails, setShowDetails] = useState(false);
  const [showPayChoice, setShowPayChoice] = useState(false);
  const [showChatPanel, setShowChatPanel] = useState(false);
  const [subscribing, setSubscribing] = useState(false);
  const [coraLoading, setCoraLoading] = useState({ visible: false, sublabel: 'Opening CORA Concierge...' });

  const openCoraWithLoader = useCallback(async (sublabel = 'Connecting to CORA Concierge...') => {
    if (coraLoading.visible) return;
    setCoraLoading({ visible: true, sublabel });
    await new Promise((r) => setTimeout(r, 1350));
    setCoraLoading({ visible: false, sublabel: '' });
    setShowChatPanel(true);
  }, [coraLoading.visible]);

  const navigateWithWarmLoader = useCallback(
    async (path, sublabel = 'Loading section...') => {
      if (coraLoading.visible) return;
      setCoraLoading({ visible: true, sublabel });
      await new Promise((r) => setTimeout(r, 1350));
      setCoraLoading({ visible: false, sublabel: '' });
      navigate(path);
    },
    [coraLoading.visible, navigate]
  );

  const availableWallet = Number(metrics?.walletBalance ?? user?.walletBalance ?? 0);
  const canPayWithWallet = availableWallet >= ASSISTANT_PRICE_NGN;

  const showGreeting = mode === 'both' || mode === 'greeting';
  const showAssistant = mode === 'both' || mode === 'assistant';

  const syncStatus = useCallback(async () => {
    if (!showAssistant) return;
    try {
      const data = await api.getAssistantStatus();
      if (data) {
        setSubStatus(data);
        if (user && user.assistantSubscription?.active !== data.active) {
          updateUser?.({
            ...user,
            assistantSubscription: {
              ...(user.assistantSubscription || {}),
              active: data.active,
              expiresAt: data.expiresAt,
              deactivatedAt: data.deactivatedAt,
            },
          });
        }
      }
    } catch (_) {
      // Keep local fallback state silently
    }
  }, [showAssistant, user, updateUser]);

  useEffect(() => {
    if (!showAssistant) return;
    syncStatus();
  }, [showAssistant]);

  // Immediate expiry check after 30 days
  useEffect(() => {
    if (!showAssistant || !subStatus.active || !subStatus.expiresAt) return;
    const remainingMs = new Date(subStatus.expiresAt).getTime() - Date.now();
    if (remainingMs <= 0) {
      setSubStatus((prev) => ({ ...prev, active: false, expired: true, daysRemaining: 0 }));
      setShowChatPanel(false);
      return;
    }
    const timer = window.setTimeout(() => {
      syncStatus();
    }, Math.min(remainingMs + 1000, 6 * 60 * 60 * 1000));
    return () => window.clearTimeout(timer);
  }, [showAssistant, subStatus.active, subStatus.expiresAt, syncStatus]);

  const activeWarmMsg = useMemo(() => {
    if (!showGreeting || hiddenForVisit) return null;
    return pickMixedWarmMessage(normalizedRole, user, metrics, dismissedMap, mountSeed);
  }, [showGreeting, hiddenForVisit, normalizedRole, user, metrics, dismissedMap, mountSeed]);

  const handleWarmClick = () => {
    if (!activeWarmMsg) return;

    const updatedMap = {
      ...dismissedMap,
      [activeWarmMsg.id]: Date.now(),
    };
    setDismissedMap(updatedMap);
    setHiddenForVisit(true);

    try {
      localStorage.setItem(dismissedStorageKey, JSON.stringify(updatedMap));
      sessionStorage.setItem(sessionActedKey, String(Date.now()));
    } catch (_) {}

    if (activeWarmMsg.tab && typeof onAction === 'function') {
      onAction(activeWarmMsg);
      return;
    }

    if (activeWarmMsg.path) {
      const hintLabel = String(activeWarmMsg.actionHint || '').replace(/^Tap to\s+/i, '').trim();
      navigateWithWarmLoader(activeWarmMsg.path, hintLabel ? `${hintLabel.charAt(0).toUpperCase() + hintLabel.slice(1)}...` : 'Opening section...');
    }
  };

  const launchPaystackCheckout = async () => {
    if (subscribing) return;
    setShowPayChoice(false);
    setSubscribing(true);
    try {
      const config = await api.getPaystackConfig();
      const pKey = config.publicKey;
      if (!window.PaystackPop || !pKey) {
        showToast('Paystack checkout is loading. Please try again in a moment.', 'error');
        setSubscribing(false);
        return;
      }

      const handler = window.PaystackPop.setup({
        key: pKey,
        email: user?.email || 'member@stylecorner.world',
        amount: ASSISTANT_PRICE_NGN * 100,
        currency: 'NGN',
        ref: `CORA5200-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        metadata: {
          plan: 'monthly_5200_ngn',
          price_ngn: ASSISTANT_PRICE_NGN,
          role: normalizedRole,
        },
        callback: (response) => {
          (async () => {
            try {
              const res = await api.subscribeAssistant(response.reference, 'paystack');
              if (res?.status) setSubStatus(res.status);
              if (res?.user && updateUser) updateUser(res.user);
              showToast('CORA unlocked for 30 days (₦5,200/mo)!', 'success');
              await openCoraWithLoader('Activating CORA Personal Assistant...');
            } catch (err) {
              showToast(err.message || 'Could not verify CORA subscription payment.', 'error');
            } finally {
              setSubscribing(false);
            }
          })();
        },
        onClose: () => {
          setSubscribing(false);
        },
      });
      handler.openIframe();
    } catch (err) {
      showToast(err.message || 'Could not launch Paystack checkout.', 'error');
      setSubscribing(false);
    }
  };

  const handleWalletSubscribe = async () => {
    if (subscribing) return;
    setShowPayChoice(false);
    setSubscribing(true);
    try {
      const res = await api.subscribeAssistant('', 'wallet');
      if (res?.status) setSubStatus(res.status);
      if (res?.user && updateUser) updateUser(res.user);
      showToast('CORA unlocked via Wallet (₦5,200 deducted) for 30 days!', 'success');
      await openCoraWithLoader('Activating CORA Personal Assistant...');
    } catch (err) {
      showToast(err.message || 'Could not activate CORA from wallet.', 'error');
    } finally {
      setSubscribing(false);
    }
  };

  const handleSubscribe = () => {
    if (subscribing) return;
    if (canPayWithWallet) {
      setShowPayChoice((prev) => !prev);
      return;
    }
    launchPaystackCheckout();
  };

  const surfaceBg = isDark ? '#151824' : '#ffffff';
  const subtleBg = isDark ? 'rgba(255,255,255,0.04)' : '#f8fafc';
  const hairline = isDark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.08)';
  const textPrimary = isDark ? '#f8fafc' : '#0f172a';
  const textSecondary = isDark ? '#94a3b8' : '#64748b';

  if (showGreeting && !showAssistant && !activeWarmMsg) {
    return null;
  }

  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', minWidth: 0, maxWidth: '100%', ...(containerStyle || {}) }}>
        {/* ── 1. Interactive Clickable Warm Message Banner (auto-disappears on click & opens target page) ── */}
        <AnimatePresence>
          {showGreeting && activeWarmMsg && (
            <motion.button
              key={activeWarmMsg.id}
              type="button"
              onClick={handleWarmClick}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, height: 0, marginTop: 0, marginBottom: 0, scale: 0.97 }}
              whileTap={{ scale: 0.985 }}
              transition={{ duration: 0.24, ease: 'easeOut' }}
              style={{
                width: '100%',
                textAlign: 'left',
                cursor: 'pointer',
                background: isDark
                  ? `linear-gradient(135deg, ${activeWarmMsg.tone}18 0%, rgba(21,24,36,0.96) 100%)`
                  : `linear-gradient(135deg, ${activeWarmMsg.tone}14 0%, #ffffff 100%)`,
                border: `1px solid ${activeWarmMsg.tone}42`,
                borderRadius: '20px',
                padding: '0.9rem 1rem',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.75rem',
                minWidth: 0,
                boxShadow: isDark ? '0 8px 24px rgba(0,0,0,0.22)' : '0 6px 20px rgba(15,23,42,0.04)',
                touchAction: 'manipulation',
                WebkitTapHighlightColor: 'transparent',
              }}
            >
              <div
                aria-hidden="true"
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '14px',
                  flexShrink: 0,
                  background: isDark ? `${activeWarmMsg.tone}22` : `${activeWarmMsg.tone}18`,
                  border: `1px solid ${activeWarmMsg.tone}38`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.35rem',
                  lineHeight: 1,
                }}
              >
                {activeWarmMsg.emoji || '✨'}
              </div>

              <div style={{ minWidth: 0, flex: 1 }}>
                <span
                  style={{
                    display: 'inline-block',
                    fontSize: '0.66rem',
                    fontWeight: 800,
                    textTransform: 'uppercase',
                    letterSpacing: '0.07em',
                    color: isDark ? activeWarmMsg.tone : accentText,
                    marginBottom: '0.16rem',
                  }}
                >
                  {activeWarmMsg.eyebrow}
                </span>

                <h3
                  style={{
                    margin: 0,
                    fontSize: '0.95rem',
                    fontWeight: 800,
                    lineHeight: 1.3,
                    color: textPrimary,
                    overflowWrap: 'anywhere',
                  }}
                >
                  {activeWarmMsg.headline}
                </h3>

                <p
                  style={{
                    margin: '0.24rem 0 0',
                    fontSize: '0.77rem',
                    lineHeight: 1.4,
                    color: textSecondary,
                    overflowWrap: 'anywhere',
                  }}
                >
                  {activeWarmMsg.note}
                </p>

                <div
                  style={{
                    marginTop: '0.45rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.25rem',
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    color: isDark ? activeWarmMsg.tone : accentText,
                  }}
                >
                  <span>{activeWarmMsg.actionHint} →</span>
                </div>
              </div>
            </motion.button>
          )}
        </AnimatePresence>

        {/* ── 2. CORA Personal Assistant Card (₦5,200/mo · placed cleanly above Overview) ── */}
        {showAssistant && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: 'easeOut' }}
            style={{
              background: surfaceBg,
              border: `1px solid ${subStatus.active ? `${accent}48` : subStatus.expired ? 'rgba(239,68,68,0.35)' : hairline}`,
              borderRadius: '20px',
              padding: '0.95rem 1rem',
              minWidth: 0,
              boxShadow: isDark ? '0 10px 28px rgba(0,0,0,0.24)' : '0 8px 24px rgba(15,23,42,0.05)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.65rem',
                flexWrap: 'wrap',
                minWidth: 0,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0, flex: '1 1 200px' }}>
                <div
                  style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '13px',
                    overflow: 'hidden',
                    border: `1.5px solid ${accent}55`,
                    flexShrink: 0,
                    background: '#fdf8ef',
                  }}
                >
                  <img
                    src="/images/cora-avatar.jpg"
                    alt="CORA Assistant"
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 800, fontSize: '0.92rem', color: textPrimary }}>CORA Assistant</span>
                    {subStatus.active ? (
                      <span
                        style={{
                          fontSize: '0.64rem',
                          fontWeight: 800,
                          padding: '2px 7px',
                          borderRadius: '999px',
                          background: 'rgba(16,185,129,0.14)',
                          color: isDark ? '#34d399' : '#047857',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <CheckCircle2 size={10} />
                        {subStatus.daysRemaining}d left
                      </span>
                    ) : (
                      <span
                        style={{
                          fontSize: '0.64rem',
                          fontWeight: 800,
                          padding: '2px 7px',
                          borderRadius: '999px',
                          background: subStatus.expired ? 'rgba(239,68,68,0.14)' : `${accent}20`,
                          color: subStatus.expired ? '#ef4444' : accentText,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {subStatus.expired ? 'Expired' : '₦5,200/mo'}
                      </span>
                    )}
                  </div>
                  <p
                    style={{
                      margin: '0.12rem 0 0',
                      fontSize: '0.73rem',
                      color: textSecondary,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {meta.subtitle}
                  </p>
                </div>
              </div>

              {subStatus.active ? (
                <button
                  type="button"
                  onClick={() => openCoraWithLoader('Opening CORA Concierge...')}
                  disabled={coraLoading.visible}
                  style={{
                    minHeight: '44px',
                    padding: '0.55rem 0.95rem',
                    borderRadius: '13px',
                    border: 'none',
                    background: `linear-gradient(135deg, ${accent} 0%, #d99b1e 100%)`,
                    color: '#0f172a',
                    fontWeight: 800,
                    fontSize: '0.8rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.4rem',
                    cursor: 'pointer',
                    flexShrink: 0,
                    whiteSpace: 'nowrap',
                    touchAction: 'manipulation',
                    WebkitTapHighlightColor: 'transparent',
                  }}
                >
                  <MessageSquare size={15} />
                  Open CORA Chat
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSubscribe}
                  disabled={subscribing}
                  style={{
                    minHeight: '44px',
                    padding: '0.55rem 0.95rem',
                    borderRadius: '13px',
                    border: 'none',
                    background: subStatus.expired
                      ? 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)'
                      : `linear-gradient(135deg, ${accent} 0%, #d99b1e 100%)`,
                    color: subStatus.expired ? '#ffffff' : '#0f172a',
                    fontWeight: 800,
                    fontSize: '0.8rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.4rem',
                    cursor: subscribing ? 'wait' : 'pointer',
                    flexShrink: 0,
                    whiteSpace: 'nowrap',
                    opacity: subscribing ? 0.85 : 1,
                    touchAction: 'manipulation',
                    WebkitTapHighlightColor: 'transparent',
                  }}
                >
                  {subscribing ? (
                    <RefreshCw size={15} style={{ animation: 'spin 1s linear infinite' }} />
                  ) : subStatus.expired ? (
                    <RefreshCw size={15} />
                  ) : (
                    <Lock size={14} />
                  )}
                  {subscribing
                    ? 'Activating…'
                    : subStatus.expired
                      ? 'Renew ₦5,200/mo'
                      : 'Subscribe ₦5,200/mo'}
                </button>
              )}
            </div>

            {!subStatus.active && (
              <>
                <AnimatePresence>
                  {showPayChoice && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      style={{ overflow: 'hidden' }}
                    >
                      <div
                        style={{
                          marginTop: '0.65rem',
                          padding: '0.65rem',
                          borderRadius: '14px',
                          background: subtleBg,
                          border: `1px solid ${hairline}`,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.45rem',
                        }}
                      >
                        <div style={{ fontSize: '0.73rem', fontWeight: 700, color: textPrimary }}>
                          Choose how to pay ₦5,200 for 30 days:
                        </div>
                        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            disabled={subscribing}
                            onClick={handleWalletSubscribe}
                            style={{
                              flex: '1 1 150px',
                              minHeight: '44px',
                              padding: '0.5rem 0.8rem',
                              borderRadius: '12px',
                              border: `1px solid ${accent}55`,
                              background: `${accent}20`,
                              color: textPrimary,
                              fontWeight: 800,
                              fontSize: '0.77rem',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '0.35rem',
                              cursor: 'pointer',
                              touchAction: 'manipulation',
                            }}
                          >
                            <Wallet size={14} color={accentText} />
                            <span>Wallet (₦{availableWallet.toLocaleString()})</span>
                          </button>
                          <button
                            type="button"
                            disabled={subscribing}
                            onClick={launchPaystackCheckout}
                            style={{
                              flex: '1 1 150px',
                              minHeight: '44px',
                              padding: '0.5rem 0.8rem',
                              borderRadius: '12px',
                              border: `1px solid ${hairline}`,
                              background: surfaceBg,
                              color: textPrimary,
                              fontWeight: 800,
                              fontSize: '0.77rem',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '0.35rem',
                              cursor: 'pointer',
                              touchAction: 'manipulation',
                            }}
                          >
                            <CreditCard size={14} color={accentText} />
                            <span>Card / Paystack</span>
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div style={{ marginTop: '0.6rem', paddingTop: '0.55rem', borderTop: `1px solid ${hairline}` }}>
                <button
                  type="button"
                  onClick={() => setShowDetails((prev) => !prev)}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    padding: 0,
                    minHeight: '32px',
                    color: accentText,
                    fontSize: '0.73rem',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    cursor: 'pointer',
                    touchAction: 'manipulation',
                  }}
                >
                  <ScanSearch size={13} />
                  {showDetails ? 'Hide CORA capabilities' : 'See what CORA detects & automates'}
                  {showDetails ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                </button>

                <AnimatePresence>
                  {showDetails && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      style={{ overflow: 'hidden' }}
                    >
                      <div
                        style={{
                          marginTop: '0.5rem',
                          background: subtleBg,
                          borderRadius: '13px',
                          padding: '0.68rem 0.8rem',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.35rem',
                        }}
                      >
                        {subStatus.expired && (
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.4rem',
                              fontSize: '0.72rem',
                              color: '#ef4444',
                              fontWeight: 700,
                              marginBottom: '0.2rem',
                            }}
                          >
                            <AlertCircle size={13} style={{ flexShrink: 0 }} />
                            <span>30-day cycle ended — CORA paused automatically until renewed.</span>
                          </div>
                        )}
                        {meta.perks.map((perk) => (
                          <div
                            key={perk}
                            style={{
                              display: 'flex',
                              alignItems: 'flex-start',
                              gap: '0.4rem',
                              fontSize: '0.74rem',
                              color: textSecondary,
                              lineHeight: 1.38,
                            }}
                          >
                            <CheckCircle2 size={13} color={accent} style={{ flexShrink: 0, marginTop: '2px' }} />
                            <span>{perk}</span>
                          </div>
                        ))}
                        <div style={{ fontSize: '0.7rem', color: textSecondary, marginTop: '0.2rem' }}>
                          Monthly ₦5,200 Naira plan (Wallet or Paystack) · runs 30 days with 3-day reminder before auto-pause.
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              </>
            )}
          </motion.div>
        )}
      </div>

      {showAssistant && (
        <CoraChatPanel
          isOpen={showChatPanel}
          onClose={() => setShowChatPanel(false)}
          role={normalizedRole}
          subStatus={subStatus}
          walletBalance={metrics.walletBalance}
          onSubscriptionExpired={(latest) => {
            setShowChatPanel(false);
            if (latest) setSubStatus(latest);
            syncStatus();
          }}
        />
      )}
      {typeof document !== 'undefined' &&
        coraLoading.visible &&
        createPortal(
          <StyleCornerLoadingOverlay
            visible={coraLoading.visible}
            label="StyleCorner"
            sublabel={coraLoading.sublabel}
            durationMs={1350}
          />,
          document.body
        )}
    </>
  );
};
