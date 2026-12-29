const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const compression = require('compression');
const crypto = require('crypto');
const mongoose = require('mongoose');
const cors = require('cors');

const Booking = require('./models/Booking');
const Order = require('./models/Order');
const User = require('./models/User');
const Product = require('./models/Product');
const FoodItem = require('./models/FoodItem');
const Notification = require('./models/Notification');
const Review = require('./models/Review');
const Transaction = require('./models/Transaction');
const Withdrawal = require('./models/Withdrawal');
const Referral = require('./models/Referral');
const PushSubscription = require('./models/PushSubscription');
const webpush = require('web-push');
const nodemailer = require('nodemailer');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const {
  buildBaseEmailLayout,
  getVerificationOtpEmail,
  getPasswordResetOtpEmail,
  getPasswordResetSuccessEmail,
  getBookingCreatedEmail,
  getSpecialistBookingAlertEmail,
  getBookingAcceptedEmail,
  getStoreOrderEmail,
  generateAutoHtmlFallback,
} = require('./utils/emailTemplates');

const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-prototype-key-12345';
const PAYSTACK_SECRET_KEY = (process.env.PAYSTACK_SECRET_KEY || '').trim();
const PAYSTACK_PUBLIC_KEY = (process.env.PAYSTACK_PUBLIC_KEY || '').trim();
const VAPID_PUBLIC_KEY = (process.env.VAPID_PUBLIC_KEY || process.env.VITE_VAPID_PUBLIC_KEY || '').trim();
const VAPID_PRIVATE_KEY = (process.env.VAPID_PRIVATE_KEY || '').trim();
const VAPID_SUBJECT = (process.env.VAPID_SUBJECT || 'mailto:1ststylecorner@gmail.com').trim();
const isWebPushConfigured = Boolean(VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY);

if (isWebPushConfigured) {
  try {
    webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
    console.log('Web Push (VAPID) configured.');
  } catch (err) {
    console.error('Web Push VAPID configuration failed:', err.message);
  }
}

let brevoTransporter = null;
let gmailTransporter = null;

if (process.env.BREVO_SMTP_HOST && process.env.BREVO_SMTP_KEY) {
  brevoTransporter = nodemailer.createTransport({
    host: process.env.BREVO_SMTP_HOST,
    port: parseInt(process.env.BREVO_SMTP_PORT) || 587,
    secure: parseInt(process.env.BREVO_SMTP_PORT) === 465,
    auth: {
      user: process.env.BREVO_SMTP_LOGIN,
      pass: process.env.BREVO_SMTP_KEY
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 10000
  });
  console.log('Brevo SMTP Transporter configured.');
}

if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
  gmailTransporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    },
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 5000
  });
  console.log('Gmail SMTP Transporter configured.');
}

if (!brevoTransporter && !gmailTransporter) {
  console.log('Email credentials not found in .env');
}

async function sendNotification(to, subject, text, html) {
  if (!brevoTransporter && !gmailTransporter) {
    throw new Error('Email transporter is not configured. Please check your .env credentials.');
  }

  // Use a valid sender address. Never use Brevo SMTP login (ad0edf001@smtp-brevo.com) as from address!
  const senderEmail = process.env.EMAIL_SENDER || process.env.EMAIL_USER || 'support@stylecorner.com';
  const mailOptions = {
    from: `"Style Corner Atelier" <${senderEmail}>`,
    to: to,
    subject: subject,
    text: text,
    html: html || generateAutoHtmlFallback(subject, text)
  };

  let lastError = null;

  // 1. Try Brevo SMTP first if configured
  if (brevoTransporter) {
    try {
      const info = await brevoTransporter.sendMail(mailOptions);
      console.log('Email successfully sent via Brevo to:', to);
      return info;
    } catch (brevoErr) {
      lastError = brevoErr;
      console.error('Brevo SMTP delivery failed:', brevoErr.message);
      if (brevoErr.message.includes('525') || brevoErr.message.includes('Unauthorized IP')) {
        console.warn('⚠️ [Brevo IP Restriction] Your server IP is not authorized in Brevo. In Brevo dashboard, navigate to Settings > Security > Authorized IPs and either deactivate IP restrictions or authorize your current IP.');
      }
    }
  }

  // 2. Fallback to Gmail SMTP if configured
  if (gmailTransporter) {
    try {
      console.log('Attempting fallback email delivery via Gmail...');
      const info = await gmailTransporter.sendMail(mailOptions);
      console.log('Email successfully sent via Gmail fallback to:', to);
      return info;
    } catch (gmailErr) {
      lastError = gmailErr;
      console.error('Gmail SMTP fallback delivery failed:', gmailErr.message);
      if (gmailErr.message.includes('535') || gmailErr.message.includes('BadCredentials')) {
        console.warn('⚠️ [Gmail Auth] Invalid Gmail credentials. Ensure EMAIL_PASS is a valid 16-character Google App Password (not your normal Google account password).');
      }
    }
  }

  throw lastError || new Error('All configured email transports failed.');
}

async function sendNotificationSafe(to, subject, text, html) {
  try {
    await sendNotification(to, subject, text, html);
  } catch (err) {
    console.error('Non-blocking notification email failed to send:', err.message);
  }
}

const resolvePushTargetUrl = ({ role, type, orderId }) => {
  const cleanRole = String(role || 'customer').toLowerCase();
  if (cleanRole === 'admin') return '/admin';
  if (cleanRole === 'vendor') return '/vendor-dashboard';
  if (cleanRole === 'food_vendor') return '/food-dashboard';
  if (cleanRole === 'staff' || cleanRole === 'expert') {
    if (type === 'message') return '/expert/chat';
    if (type === 'booking') return '/expert/appointments';
    return '/expert-dashboard';
  }
  if (type === 'order' && orderId) return `/order-tracking/${orderId}`;
  if (type === 'booking') return '/customer-dashboard';
  return '/notifications';
};

async function sendWebPushToEmail({ userEmail, title, message, type = 'order', orderId, bookingId }) {
  if (!isWebPushConfigured || !userEmail) return;
  try {
    const cleanEmail = String(userEmail).trim().toLowerCase();
    const subscriptions = await PushSubscription.find({ userEmail: cleanEmail });
    if (!subscriptions.length) return;

    await Promise.all(
      subscriptions.map(async (sub) => {
        const targetUrl = resolvePushTargetUrl({ role: sub.role, type, orderId });
        const payload = JSON.stringify({
          title: title || 'Style Corner',
          body: message || 'You have a new update.',
          icon: '/pwa-icon-192.png',
          badge: '/pwa-icon-192.png',
          tag: `sc-${type}-${orderId || bookingId || Date.now()}`,
          data: {
            url: targetUrl,
            type,
            orderId: orderId ? String(orderId) : undefined,
            bookingId: bookingId ? String(bookingId) : undefined,
          },
        });

        try {
          await webpush.sendNotification(
            { endpoint: sub.endpoint, keys: sub.keys },
            payload,
            { TTL: 86400 }
          );
        } catch (err) {
          if (err?.statusCode === 404 || err?.statusCode === 410) {
            await PushSubscription.deleteOne({ _id: sub._id }).catch(() => {});
          } else {
            console.warn('[WebPush] Delivery error:', err?.statusCode || '', err?.message || err);
          }
        }
      })
    );
  } catch (err) {
    console.warn('[WebPush] Lookup/send error:', err.message);
  }
}

const createInAppNotification = async ({ userEmail, title, message, type = 'order', orderId, bookingId }) => {
  try {
    if (!userEmail) return null;
    const cleanEmail = userEmail.trim().toLowerCase();
    const notif = new Notification({
      userEmail: cleanEmail,
      title,
      message,
      type,
      orderId: orderId ? String(orderId) : undefined,
      bookingId: bookingId ? String(bookingId) : undefined,
    });
    const saved = await notif.save();
    sendWebPushToEmail({
      userEmail: cleanEmail,
      title,
      message,
      type,
      orderId,
      bookingId,
    }).catch(() => {});
    return saved;
  } catch (err) {
    console.error('In-app notification creation error:', err.message);
    return null;
  }
};

function generateCheckInCode() {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code = 'SC-';
  for (let i = 0; i < 4; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

function isBookingPaid(paymentStatus) {
  if (!paymentStatus) return false;
  const ps = String(paymentStatus).toLowerCase().trim();
  return ps === 'paid' || ps.startsWith('paid_');
}

function escapeRegex(str = '') {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function notifySpecialistOfPaidBooking(booking) {
  try {
    let targetStylistEmail = booking.stylistEmail;
    const isValidStylistId = booking.stylistId && mongoose.Types.ObjectId.isValid(String(booking.stylistId));

    if (!targetStylistEmail && (booking.stylist || isValidStylistId)) {
      const cleanStylist = (booking.stylist || '').trim();
      const firstName = cleanStylist.split(' ')[0];
      const staffOrQueries = [];
      if (isValidStylistId) {
        staffOrQueries.push({ _id: booking.stylistId });
      }
      if (cleanStylist) {
        staffOrQueries.push({ businessName: new RegExp('^' + escapeRegex(cleanStylist) + '$', 'i'), role: { $in: ['staff', 'expert'] } });
        staffOrQueries.push({ firstname: new RegExp('^' + escapeRegex(firstName) + '$', 'i'), role: { $in: ['staff', 'expert'] } });
      }
      if (staffOrQueries.length > 0) {
        const staffUser = await User.findOne({ $or: staffOrQueries });
        targetStylistEmail = staffUser?.email;
      }
    }

    if (targetStylistEmail) {
      await sendNotificationSafe(
        targetStylistEmail,
        `⚡ New Paid Booking Request Alert: ${booking.clientName}`,
        `SPECIALIST NOTIFICATION\n\nYou have a new confirmed & paid booking request waiting for your acceptance!\n\nDetails:\n- Client: ${booking.clientName} (${booking.clientEmail})\n- Phone: ${booking.clientPhone || 'N/A'}\n- Service: ${booking.service}\n- Scheduled: ${booking.date} at ${booking.time}\n- Price: ₦${Number(booking.price).toLocaleString()}\n- Payment: Confirmed (${booking.paymentStatus})\n\nPlease log in to your Expert Dashboard to Accept or Decline this request.`,
        getSpecialistBookingAlertEmail({
          ...(booking.toObject ? booking.toObject() : booking),
          serviceName: booking.service
        })
      );
      await createInAppNotification({
        userEmail: targetStylistEmail,
        title: '⚡ New Paid Booking Request Awaiting Acceptance!',
        message: `${booking.clientName} booked and paid for ${booking.service} on ${booking.date} at ${booking.time}. Tap to Accept or Decline.`,
        type: 'booking',
        bookingId: booking._id
      });
    }

    // Notify Salon Admin / Manager
    const adminEmail = process.env.ADMIN_EMAIL || process.env.EMAIL_USER || process.env.BREVO_SMTP_LOGIN;
    if (adminEmail && adminEmail !== booking.clientEmail) {
      await sendNotificationSafe(
        adminEmail,
        `🔔 New Paid Salon Booking Alert: ${booking.clientName}`,
        `ADMIN NOTIFICATION\n\nNew Paid Booking Details:\n- Client: ${booking.clientName} (${booking.clientEmail})\n- Phone: ${booking.clientPhone || 'N/A'}\n- Service: ${booking.service}\n- Specialist: ${booking.stylist}\n- Date & Time: ${booking.date} at ${booking.time}\n- Price: ₦${Number(booking.price).toLocaleString()}\n- Payment: Confirmed (${booking.paymentStatus})`,
        getSpecialistBookingAlertEmail({
          ...(booking.toObject ? booking.toObject() : booking),
          serviceName: booking.service,
          stylist: 'Style Corner Atelier Manager'
        })
      );
    }
  } catch (err) {
    console.error('Error notifying specialist of paid booking:', err);
  }
}

async function createPaidBookingRecord(rawBookingData, reqUser, paymentStatus) {
  const { stylist, stylistId, stylistEmail, date, time, service } = rawBookingData || {};
  if (!stylist) {
    const err = new Error('Please select a preferred specialist.');
    err.statusCode = 400;
    throw err;
  }

  const isValidStylistId = stylistId && mongoose.Types.ObjectId.isValid(String(stylistId));
  const stylistOrQueries = [{ stylist }];
  if (isValidStylistId) {
    stylistOrQueries.push({ stylistId });
  }

  const existingPaidBooking = await Booking.findOne({
    $and: [
      { $or: stylistOrQueries },
      { date, time, status: { $in: ['pending', 'accepted', 'confirmed'] } },
      { paymentStatus: { $in: ['paid_wallet', 'paid_paystack', 'paid'] } }
    ]
  });
  if (existingPaidBooking) {
    const err = new Error('This specialist is already booked for that specific date and time.');
    err.statusCode = 400;
    throw err;
  }

  let resolvedStylistEmail = stylistEmail;
  let resolvedStylistId = isValidStylistId ? stylistId : undefined;

  if (!resolvedStylistEmail || !resolvedStylistId) {
    const stylistSearchQueries = [];
    if (isValidStylistId) stylistSearchQueries.push({ _id: stylistId });
    if (stylist) {
      const cleanStylist = stylist.trim();
      const firstName = cleanStylist.split(' ')[0];
      stylistSearchQueries.push({ businessName: new RegExp('^' + escapeRegex(cleanStylist) + '$', 'i') });
      stylistSearchQueries.push({ firstname: new RegExp('^' + escapeRegex(firstName) + '$', 'i') });
      stylistSearchQueries.push({ firstname: new RegExp(escapeRegex(cleanStylist), 'i') });
    }
    if (stylistSearchQueries.length > 0) {
      const matchedSpecialist = await User.findOne({
        $or: stylistSearchQueries,
        role: { $in: ['staff', 'expert'] }
      });
      if (matchedSpecialist) {
        const specActivationPaidEnough =
          matchedSpecialist.isActivated === true &&
          matchedSpecialist.isVerified === true &&
          (matchedSpecialist.manualAccessGranted === true ||
            matchedSpecialist.activationAmount === undefined ||
            matchedSpecialist.activationAmount === null ||
            Number(matchedSpecialist.activationAmount) === 0 ||
            Number(matchedSpecialist.activationAmount) >= 3000);
        if (!specActivationPaidEnough) {
          const err = new Error('This specialist has not completed their ₦3,000 account activation and cannot accept bookings yet.');
          err.statusCode = 403;
          throw err;
        }
        if (!resolvedStylistEmail) resolvedStylistEmail = matchedSpecialist.email;
        if (!resolvedStylistId) resolvedStylistId = matchedSpecialist._id;
        if (!rawBookingData.stylistAvatar && matchedSpecialist.avatarUrl) {
          rawBookingData.stylistAvatar = matchedSpecialist.avatarUrl;
        }
      }
    }
  }

  // Enforce ₦3,000 activation check even when stylistId / stylistEmail were passed directly
  let resolvedStylistAvatar = rawBookingData.stylistAvatar || '';
  if (resolvedStylistId || resolvedStylistEmail) {
    try {
      const targetSpec = resolvedStylistId
        ? await User.findById(resolvedStylistId).select('role isActivated isVerified activationAmount manualAccessGranted avatarUrl')
        : await User.findOne({ email: resolvedStylistEmail.toLowerCase(), role: { $in: ['staff', 'expert'] } }).select('role isActivated isVerified activationAmount manualAccessGranted avatarUrl');
      if (targetSpec && (targetSpec.role === 'staff' || targetSpec.role === 'expert')) {
        const paidActivation =
          targetSpec.isActivated === true &&
          targetSpec.isVerified === true &&
          (targetSpec.manualAccessGranted === true ||
            targetSpec.activationAmount === undefined ||
            targetSpec.activationAmount === null ||
            Number(targetSpec.activationAmount) === 0 ||
            Number(targetSpec.activationAmount) >= 3000);
        if (!paidActivation) {
          const err = new Error('This specialist has not completed their ₦3,000 account activation and cannot accept bookings yet.');
          err.statusCode = 403;
          throw err;
        }
        if (!resolvedStylistAvatar && targetSpec.avatarUrl) {
          resolvedStylistAvatar = targetSpec.avatarUrl;
        }
      }
    } catch (specErr) {
      if (specErr.statusCode === 403) throw specErr;
    }
  }

  const liveClientName = `${reqUser.firstname || ''} ${reqUser.lastname || ''}`.trim();
  const liveClientPhone =
    (reqUser.phone || '').trim() ||
    (rawBookingData.clientPhone && rawBookingData.clientPhone !== 'N/A' ? String(rawBookingData.clientPhone).trim() : '');

  const booking = new Booking({
    ...rawBookingData,
    service: service || 'Beauty Service',
    clientName: liveClientName || rawBookingData.clientName || 'Client',
    clientEmail: reqUser.email || rawBookingData.clientEmail,
    clientPhone: liveClientPhone,
    stylistId: resolvedStylistId,
    stylistEmail: resolvedStylistEmail,
    stylistAvatar: resolvedStylistAvatar,
    clientAvatar: reqUser.avatarUrl || rawBookingData.clientAvatar || '',
    checkInCode: rawBookingData.checkInCode || generateCheckInCode(),
    checkInStatus: 'pending',
    status: 'pending',
    paymentStatus,
    escrowStatus: 'held'
  });

  const savedBooking = await booking.save();

  await sendNotificationSafe(
    savedBooking.clientEmail,
    'Booking Request Submitted & Paid ✂️',
    `Hi ${savedBooking.clientName},\n\nYour appointment request for ${savedBooking.service} with ${savedBooking.stylist} on ${savedBooking.date} at ${savedBooking.time} has been submitted and paid.\n\nYour specialist will review and accept your booking shortly.`,
    getBookingCreatedEmail({
      ...savedBooking.toObject(),
      stylistName: savedBooking.stylist,
      serviceName: savedBooking.service
    })
  );

  await createInAppNotification({
    userEmail: savedBooking.clientEmail,
    title: 'Booking Request Submitted 📅',
    message: `Your booking for ${savedBooking.service} on ${savedBooking.date} at ${savedBooking.time} has been paid and sent to ${savedBooking.stylist}.`,
    type: 'booking',
    bookingId: savedBooking._id
  });

  await notifySpecialistOfPaidBooking(savedBooking);
  return savedBooking;
}

function isVendorActivatedUser(u) {
  if (!u) return false;
  if (u.role !== 'vendor' && u.role !== 'food_vendor') return false;
  return (
    u.isVerified === true &&
    u.isActivated === true &&
    (Number(u.activationAmount || 0) >= 4000 || u.manualAccessGranted === true)
  );
}

const ASSISTANT_MONTHLY_PRICE_NGN = 5200;
const ASSISTANT_DURATION_DAYS = 30;
const ASSISTANT_DURATION_MS = ASSISTANT_DURATION_DAYS * 24 * 60 * 60 * 1000;

function buildAssistantStatusPayload(userDoc) {
  const sub = userDoc?.assistantSubscription || {};
  const nowMs = Date.now();
  const expiresAtMs = sub.expiresAt ? new Date(sub.expiresAt).getTime() : 0;
  const isActive = Boolean(sub.active && expiresAtMs > nowMs);
  const wasPreviouslySubscribed = Boolean(sub.startedAt || sub.expiresAt || sub.deactivatedAt || sub.lastReference);
  const isExpired = !isActive && wasPreviouslySubscribed;
  const remainingMs = isActive ? Math.max(0, expiresAtMs - nowMs) : 0;

  return {
    active: isActive,
    expired: isExpired,
    plan: sub.plan || 'monthly_5200_ngn',
    priceNgn: ASSISTANT_MONTHLY_PRICE_NGN,
    currency: 'NGN',
    billingDays: ASSISTANT_DURATION_DAYS,
    startedAt: sub.startedAt || null,
    expiresAt: sub.expiresAt || null,
    deactivatedAt: sub.deactivatedAt || null,
    daysRemaining: isActive ? Math.ceil(remainingMs / (1000 * 60 * 60 * 24)) : 0,
    hoursRemaining: isActive ? Math.ceil(remainingMs / (1000 * 60 * 60)) : 0,
  };
}

async function sendCoraRenewalReminderIfDue(userDoc) {
  if (!userDoc?.assistantSubscription?.active || !userDoc.assistantSubscription.expiresAt) return false;
  const expiresAtDate = new Date(userDoc.assistantSubscription.expiresAt);
  const remainingMs = expiresAtDate.getTime() - Date.now();
  const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
  if (remainingMs <= 0 || remainingMs > threeDaysMs) return false;

  const sentFor = userDoc.assistantSubscription.renewalReminderSentForPeriod
    ? new Date(userDoc.assistantSubscription.renewalReminderSentForPeriod).getTime()
    : 0;
  if (sentFor && Math.abs(sentFor - expiresAtDate.getTime()) < 60 * 1000) {
    return false;
  }

  userDoc.assistantSubscription.renewalReminderSentForPeriod = expiresAtDate;
  await userDoc.save().catch(() => {});

  const daysLeft = Math.max(1, Math.ceil(remainingMs / (1000 * 60 * 60 * 24)));
  const expFormatted = expiresAtDate.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  if (userDoc.email) {
    await createInAppNotification({
      userEmail: userDoc.email,
      title: `CORA Renews in ${daysLeft} Day${daysLeft > 1 ? 's' : ''} ⏳`,
      message: `Your 30-day CORA Personal Assistant plan ends on ${expFormatted}. Renew for ₦${ASSISTANT_MONTHLY_PRICE_NGN.toLocaleString()} (Wallet or Paystack) to stay active with zero interruption.`,
      type: 'system',
    }).catch(() => {});

    await sendNotificationSafe(
      userDoc.email,
      `CORA Assistant Reminder: ${daysLeft} Day${daysLeft > 1 ? 's' : ''} Remaining ⏳`,
      `Hi ${userDoc.firstname || 'Member'},\n\nJust a friendly reminder that your StyleCorner CORA Personal Assistant 30-day plan expires on ${expFormatted} (${daysLeft} day${daysLeft > 1 ? 's' : ''} remaining).\n\nWhen it ends, CORA automatically pauses until renewed for ₦${ASSISTANT_MONTHLY_PRICE_NGN.toLocaleString()}/month via Paystack or your StyleCorner Wallet.\n\nOpen your dashboard anytime to keep CORA active!\n\nWarm regards,\nStyleCorner Atelier`
    ).catch(() => {});
  }
  return true;
}

async function syncAssistantSubscriptionStatus(userDoc) {
  if (!userDoc) return null;
  const sub = userDoc.assistantSubscription;
  if (sub && sub.active) {
    const expiresAtMs = sub.expiresAt ? new Date(sub.expiresAt).getTime() : 0;
    if (!expiresAtMs || expiresAtMs <= Date.now()) {
      userDoc.assistantSubscription.active = false;
      userDoc.assistantSubscription.deactivatedAt = new Date();
      await userDoc.save().catch(() => {});

      createInAppNotification({
        userEmail: userDoc.email,
        title: 'CORA Personal Assistant Plan Expired ⏳',
        message: 'Your 30-day ₦5,200/mo CORA Personal Assistant subscription has ended and paused automatically. Renew for ₦5,200 to reactivate.',
        type: 'system',
      }).catch(() => {});
    } else {
      await sendCoraRenewalReminderIfDue(userDoc);
    }
  }
  return buildAssistantStatusPayload(userDoc);
}

async function checkAndSendCoraRenewalReminders() {
  try {
    const now = new Date();
    const threeDaysFromNow = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
    const expiringUsers = await User.find({
      'assistantSubscription.active': true,
      'assistantSubscription.expiresAt': { $gt: now, $lte: threeDaysFromNow },
    }).select('-password -otpCode -otpExpiresAt');

    for (const u of expiringUsers) {
      await sendCoraRenewalReminderIfDue(u);
    }
  } catch (err) {
    console.error('CORA 3-day renewal reminder sweep error:', err);
  }
}

async function notifyPaidOrderAlerts(savedOrder) {
  try {
    const orderDoc = typeof savedOrder?.toObject === 'function' ? savedOrder.toObject() : savedOrder;
    const shortId = String(orderDoc._id || orderDoc.id || '').slice(-6).toUpperCase() || 'CONFIRMED';
    const orderItems = Array.isArray(orderDoc.items) && orderDoc.items.length > 0
      ? orderDoc.items.map((i) => `${i.title || i.name || 'Item'} (x${i.quantity || 1})`).join(', ')
      : (orderDoc.item || 'Atelier Store Items');
    const orderTotal = Number(orderDoc.totalPrice ?? orderDoc.price ?? 0);
    const channelLabel = orderDoc.orderChannel === 'food' ? 'Food & Snacks Menu' : 'Atelier Store';
    const sellerType = orderDoc.sellerType || (orderDoc.orderChannel === 'food' ? 'food_vendor' : 'admin');
    const vendorName = orderDoc.vendorName || 'StyleCorner Official Atelier';
    const emailPayload = {
      orderId: orderDoc._id || orderDoc.id,
      clientName: orderDoc.name || orderDoc.customerInfo?.name || 'Valued Customer',
      email: orderDoc.email || '',
      items: orderItems,
      totalPrice: orderTotal,
      deliveryAddress: orderDoc.address || orderDoc.customerInfo?.address || orderDoc.street || '',
      phone: orderDoc.phone || orderDoc.customerInfo?.phone || '',
      paymentMethod: orderDoc.paymentMethod || '',
      orderChannel: orderDoc.orderChannel || 'store',
      sellerType,
      vendorName,
    };

    if (orderDoc.email) {
      await sendNotificationSafe(
        orderDoc.email,
        `${orderDoc.orderChannel === 'food' ? 'Food Order' : 'Order'} #${shortId} Confirmed & Paid ${orderDoc.orderChannel === 'food' ? '🍽️' : '📦'}`,
        `Hi ${emailPayload.clientName},\n\nThank you for your order from ${vendorName}! Order #${shortId} for ${orderItems} (₦${orderTotal.toLocaleString()}) has been paid and is being processed.`,
        getStoreOrderEmail({ ...emailPayload, isAdmin: false })
      );

      await createInAppNotification({
        userEmail: orderDoc.email,
        title: `${orderDoc.orderChannel === 'food' ? 'Food Order' : 'Order'} Placed & Paid ${orderDoc.orderChannel === 'food' ? '🍽️' : '📦'}`,
        message: `Your order #${shortId} (${orderItems}) has been sent to ${vendorName}.`,
        type: 'order',
        orderId: orderDoc._id
      });
    }

    if ((sellerType === 'vendor' || sellerType === 'food_vendor') && orderDoc.vendorId) {
      const sellerUser = await User.findById(orderDoc.vendorId).select('email firstname businessName role').lean();
      if (sellerUser?.email) {
        const roleTag = sellerType === 'food_vendor' ? 'FOOD VENDOR' : 'STORE VENDOR';
        await createInAppNotification({
          userEmail: sellerUser.email,
          title: `New Paid ${sellerType === 'food_vendor' ? 'Food' : 'Store'} Order #${shortId} 💰`,
          message: `${emailPayload.clientName} paid ₦${orderTotal.toLocaleString()} for ${orderItems}. Open your dashboard to process.`,
          type: 'order',
          orderId: orderDoc._id
        });

        await sendNotificationSafe(
          sellerUser.email,
          `[${roleTag}] New Paid Order #${shortId} — ₦${orderTotal.toLocaleString()}`,
          `Hi ${sellerUser.businessName || sellerUser.firstname},\n\nYou have received a PAID order on StyleCorner (${channelLabel})!\n\n- Order ID: #${shortId}\n- Items: ${orderItems}\n- Customer: ${emailPayload.clientName}\n- Phone: ${emailPayload.phone || 'N/A'}\n- Delivery Address: ${emailPayload.deliveryAddress || 'N/A'}\n- Total Paid: ₦${orderTotal.toLocaleString()}\n\nLog in to your ${sellerType === 'food_vendor' ? 'Food Vendor' : 'Vendor'} Dashboard to prepare and update delivery tracking.`,
          getStoreOrderEmail({ ...emailPayload, isVendor: true })
        );
      }

      await createInAppNotification({
        userEmail: 'admin@stylecorner.com',
        title: `[${sellerType === 'food_vendor' ? 'Food Vendor' : 'Store Vendor'}] Paid Order #${shortId}`,
        message: `Handled by ${vendorName} · ${emailPayload.clientName} paid ₦${orderTotal.toLocaleString()}`,
        type: 'order',
        orderId: orderDoc._id
      });
    } else {
      await createInAppNotification({
        userEmail: 'admin@stylecorner.com',
        title: 'New Paid Official Store Order 🛒',
        message: `Order #${shortId} paid by ${emailPayload.clientName || orderDoc.email} (₦${orderTotal.toLocaleString()})`,
        type: 'order',
        orderId: orderDoc._id
      });

      const adminEmail = process.env.ADMIN_EMAIL || process.env.EMAIL_USER || process.env.BREVO_SMTP_LOGIN;
      if (adminEmail && adminEmail !== orderDoc.email) {
        await sendNotificationSafe(
          adminEmail,
          `📦 New Paid Official Store Order Alert: Order #${shortId}`,
          `ADMIN NOTIFICATION\n\nA new PAID order has been placed on the Official Atelier Store!\n\nOrder Details:\n- Order ID: #${shortId}\n- Items: ${orderItems}\n- Customer: ${emailPayload.clientName} (${orderDoc.email})\n- Phone: ${emailPayload.phone || 'N/A'}\n- Delivery Address: ${emailPayload.deliveryAddress || 'N/A'}\n- Total Paid: ₦${orderTotal.toLocaleString()}\n- Payment: Confirmed (${orderDoc.paymentStatus})`,
          getStoreOrderEmail({ ...emailPayload, isAdmin: true })
        );
      }
    }
  } catch (err) {
    console.error('Error notifying paid order alerts:', err);
  }
}

async function resolveNormalizedOrderGroups(rawOrderData) {
  const rawItems = Array.isArray(rawOrderData?.items) ? rawOrderData.items : [];
  const defaultChannel = rawOrderData?.orderChannel === 'food' ? 'food' : 'store';

  if (rawItems.length === 0) {
    const fallbackPrice = Math.max(0, Number(rawOrderData?.totalPrice ?? rawOrderData?.price ?? 0));
    return { groups: [], combinedSubtotal: fallbackPrice, safeDiscount: 0, expectedTotal: fallbackPrice };
  }

  const normalizedItems = [];
  for (const rawIt of rawItems) {
    const qty = Math.max(1, Number(rawIt.quantity) || 1);
    const itemChannel = rawIt.orderChannel === 'food' || defaultChannel === 'food' ? 'food' : 'store';
    const itemId = rawIt.productId || rawIt._id || rawIt.id;
    let resolvedSellerType = itemChannel === 'food' ? 'food_vendor' : 'admin';
    let resolvedVendorId = null;
    let resolvedVendorName = 'StyleCorner Official Atelier';
    let resolvedTitle = rawIt.title || rawIt.name || 'Item';
    let resolvedPrice = Math.max(0, Number(rawIt.price) || 0);
    let resolvedImage = rawIt.image || '';

    if (itemChannel === 'food') {
      if (itemId && mongoose.Types.ObjectId.isValid(String(itemId))) {
        const foodDoc = await FoodItem.findById(itemId).lean();
        if (!foodDoc) {
          const err = new Error(`Food item "${resolvedTitle}" is no longer available.`);
          err.statusCode = 404;
          throw err;
        }
        if (foodDoc.isAvailable === false) {
          const err = new Error(`"${foodDoc.title}" is currently marked sold out.`);
          err.statusCode = 400;
          throw err;
        }
        const fvUser = await User.findById(foodDoc.vendorId).lean();
        if (!isVendorActivatedUser(fvUser) || fvUser.role !== 'food_vendor') {
          const err = new Error(`Food vendor "${foodDoc.vendorName}" has not completed their ₦4,000 activation fee.`);
          err.statusCode = 403;
          throw err;
        }
        resolvedSellerType = 'food_vendor';
        resolvedVendorId = fvUser._id;
        resolvedVendorName = fvUser.businessName || foodDoc.vendorName || `${fvUser.firstname} ${fvUser.lastname || ''}`.trim();
        resolvedTitle = foodDoc.title;
        resolvedPrice = Number(foodDoc.price);
        resolvedImage = foodDoc.image || resolvedImage;
      }
    } else {
      if (itemId && mongoose.Types.ObjectId.isValid(String(itemId))) {
        const prodDoc = await Product.findById(itemId).lean();
        if (prodDoc) {
          resolvedTitle = prodDoc.title;
          resolvedPrice = Number(prodDoc.price);
          resolvedImage = prodDoc.image || resolvedImage;
          if (prodDoc.sellerType === 'vendor' && prodDoc.vendorId) {
            const vUser = await User.findById(prodDoc.vendorId).lean();
            if (!isVendorActivatedUser(vUser) || vUser.role !== 'vendor') {
              const err = new Error(`Vendor "${prodDoc.vendorName}" has not completed their ₦4,000 activation fee.`);
              err.statusCode = 403;
              throw err;
            }
            resolvedSellerType = 'vendor';
            resolvedVendorId = vUser._id;
            resolvedVendorName = vUser.businessName || prodDoc.vendorName || `${vUser.firstname} ${vUser.lastname || ''}`.trim();
          } else {
            resolvedSellerType = 'admin';
            resolvedVendorId = null;
            resolvedVendorName = 'StyleCorner Official Atelier';
          }
        }
      }
    }

    normalizedItems.push({
      productId: itemId ? String(itemId) : '',
      title: resolvedTitle,
      price: resolvedPrice,
      quantity: qty,
      image: resolvedImage,
      orderChannel: itemChannel,
      sellerType: resolvedSellerType,
      vendorId: resolvedVendorId,
      vendorName: resolvedVendorName,
    });
  }

  const groupMap = new Map();
  normalizedItems.forEach((it) => {
    const key = `${it.orderChannel}::${it.sellerType}::${it.vendorId ? String(it.vendorId) : 'admin'}`;
    if (!groupMap.has(key)) {
      groupMap.set(key, {
        orderChannel: it.orderChannel,
        sellerType: it.sellerType,
        vendorId: it.vendorId,
        vendorName: it.vendorName,
        items: [],
        subtotal: 0,
      });
    }
    const g = groupMap.get(key);
    g.items.push(it);
    g.subtotal += Number(it.price) * Number(it.quantity);
  });

  const groups = Array.from(groupMap.values());
  const combinedSubtotal = groups.reduce((s, g) => s + g.subtotal, 0);
  // Server-enforced promo cap (SC10 / GLOW max 10%)
  const maxAllowedDiscount = Math.round(combinedSubtotal * 0.1);
  const requestedDiscount = Math.max(0, Number(rawOrderData?.discountApplied || 0));
  const safeDiscount = Math.min(requestedDiscount, maxAllowedDiscount);
  const expectedTotal = Math.max(0, combinedSubtotal - safeDiscount);

  return { groups, combinedSubtotal, safeDiscount, expectedTotal };
}

async function createPaidOrderRecord(rawOrderData, reqUser, paymentStatus, paymentMethod, paymentRef) {
  if (reqUser?.role && reqUser.role !== 'customer') {
    const err = new Error('Only Customer accounts can place store or food orders. Please sign in as a Customer.');
    err.statusCode = 403;
    throw err;
  }

  const userEmail = (reqUser?.email || rawOrderData?.email || '').trim();
  const liveName = `${reqUser?.firstname || ''} ${reqUser?.lastname || ''}`.trim();
  const livePhone = (reqUser?.phone || '').trim() || rawOrderData?.phone || 'N/A';
  const defaultChannel = rawOrderData?.orderChannel === 'food' ? 'food' : 'store';

  const { groups, combinedSubtotal, safeDiscount } = await resolveNormalizedOrderGroups(rawOrderData);

  if (groups.length > 0) {
    const createdOrders = [];
    for (let i = 0; i < groups.length; i++) {
      const g = groups[i];
      const shareDiscount = combinedSubtotal > 0
        ? Math.round((g.subtotal / combinedSubtotal) * safeDiscount)
        : 0;
      const finalGroupTotal = Math.max(0, g.subtotal - shareDiscount);
      const summaryStr = g.items.map((x) => `${x.title} (x${x.quantity})`).join(', ');
      const uniqueRef = groups.length > 1 && paymentRef ? `${paymentRef}-${i + 1}` : (paymentRef || rawOrderData?.paymentRef || '');

      const orderDoc = new Order({
        ...rawOrderData,
        email: userEmail,
        name: liveName || rawOrderData?.name || 'Customer',
        phone: livePhone,
        item: shareDiscount > 0 ? `${summaryStr} [Discount -₦${shareDiscount}]` : summaryStr,
        items: g.items,
        price: finalGroupTotal,
        totalPrice: finalGroupTotal,
        orderChannel: g.orderChannel,
        sellerType: g.sellerType,
        vendorId: g.vendorId || null,
        vendorName: g.vendorName,
        status: 'processing',
        trackingStatus: 'Order Placed',
        paymentStatus,
        paymentMethod,
        paymentRef: uniqueRef,
        paymentGroupRef: paymentRef || rawOrderData?.paymentRef || '',
        escrowStatus: (g.sellerType === 'vendor' || g.sellerType === 'food_vendor') ? 'held' : 'none',
        escrowHeldAt: (g.sellerType === 'vendor' || g.sellerType === 'food_vendor') ? new Date() : undefined,
        escrowReleased: false,
      });
      const saved = await orderDoc.save();
      await notifyPaidOrderAlerts(saved);
      createdOrders.push(saved);
    }

    return createdOrders[0];
  }

  const fallbackSellerType = rawOrderData?.sellerType || 'admin';
  const order = new Order({
    ...rawOrderData,
    email: userEmail,
    name: liveName || rawOrderData?.name || 'Customer',
    phone: livePhone,
    orderChannel: defaultChannel,
    sellerType: fallbackSellerType,
    vendorId: rawOrderData?.vendorId || null,
    vendorName: rawOrderData?.vendorName || 'StyleCorner Official Atelier',
    status: 'processing',
    trackingStatus: 'Order Placed',
    paymentStatus,
    paymentMethod,
    paymentRef: paymentRef || rawOrderData?.paymentRef || '',
    escrowStatus: (fallbackSellerType === 'vendor' || fallbackSellerType === 'food_vendor') ? 'held' : 'none',
    escrowHeldAt: (fallbackSellerType === 'vendor' || fallbackSellerType === 'food_vendor') ? new Date() : undefined,
    escrowReleased: false,
  });

  const savedOrder = await order.save();
  await notifyPaidOrderAlerts(savedOrder);
  return savedOrder;
}

const app = express();
const PORT = process.env.PORT || 5000;

// Trust reverse proxy (Render, Heroku, Railway, Nginx) so req.ip and rate-limiting work properly
app.set('trust proxy', 1);

// Middleware
app.use(compression({ threshold: 1024 }));
app.use(cors());
app.use(
  express.json({
    verify: (req, res, buf) => {
      req.rawBody = buf;
    },
  })
);

// ── In-Memory Sliding-Window Rate Limiter Middleware ──────────────────────────
function createRateLimiter({ windowMs = 15 * 60 * 1000, max = 20, message = 'Too many requests. Please try again later.' }) {
  const store = new Map();

  const timer = setInterval(() => {
    const now = Date.now();
    for (const [key, item] of store.entries()) {
      if (now - item.resetTime > windowMs) {
        store.delete(key);
      }
    }
  }, 5 * 60 * 1000);
  if (timer.unref) timer.unref();

  return (req, res, next) => {
    const rawIp = req.ip || req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket?.remoteAddress || '127.0.0.1';
    const key = `${rawIp}:${req.baseUrl || ''}${req.path}`;
    const now = Date.now();

    let record = store.get(key);
    if (!record || now - record.resetTime > windowMs) {
      record = { count: 0, resetTime: now };
    }

    record.count += 1;
    store.set(key, record);

    if (record.count > max) {
      const retryAfterSeconds = Math.ceil((windowMs - (now - record.resetTime)) / 1000);
      res.setHeader('Retry-After', retryAfterSeconds);
      return res.status(429).json({
        error: message,
        retryAfter: retryAfterSeconds
      });
    }
    next();
  };
}

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: 'Too many authentication attempts. Please wait a few minutes before trying again.'
});

const otpLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many verification code attempts. Please wait 15 minutes before requesting a new code.'
});

const contactLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Too many messages sent. Please wait before submitting another contact inquiry.'
});

// Reservation slot hold window for unpaid bookings (15 minutes)
const UNPAID_BOOKING_HOLD_MS = 15 * 60 * 1000;

// MongoDB Connection
mongoose.set('bufferCommands', false); // Disable command buffering so queries fail fast if not connected
mongoose.connect(process.env.MONGODB_URI, {
  serverSelectionTimeoutMS: 5000, // Timeout after 5s instead of hanging
  maxPoolSize: 20,
  minPoolSize: 2,
  maxIdleTimeMS: 30000
})
  .then(async () => {
    console.log('Connected to MongoDB Atlas');
    try {
      // Auto-cleanup legacy dummy 50000 balances in DB for customer and expert accounts
      const resetResult = await User.updateMany({ walletBalance: 50000 }, { $set: { walletBalance: 0 } });
      if (resetResult && resetResult.modifiedCount > 0) {
        console.log(`Reset dummy 50000 wallet balance for ${resetResult.modifiedCount} account(s) to 0.`);
      }
      // Correct any legacy products seeded with dollar amounts
      const priceFixes = [
        { title: 'Atelier Gold Pomade', price: 12000 },
        { title: 'Botanical Beard Elixir', price: 8500 },
        { title: 'Sculpting Clay Wax', price: 9500 },
        { title: 'Scalp Revitalizing Shampoo', price: 11000 },
        { title: 'Wooden Comb Set', price: 6500 },
        { title: 'Silk Edge Wrap Scarf', price: 5000 },
      ];
      for (const item of priceFixes) {
        await Product.updateMany({ title: item.title, price: { $lte: 100 } }, { $set: { price: item.price } });
      }
    } catch (cleanErr) {
      console.warn('Initial cleanup notice:', cleanErr.message);
    }
  })
  .catch(err => console.error('MongoDB connection error. Check your network or IP whitelist:', err.message));

// --- API ROUTES ---

// Middleware to protect routes
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Access denied. No token provided.' });

  jwt.verify(token, JWT_SECRET, async (err, decoded) => {
    if (err) return res.status(403).json({ error: 'Invalid or expired token.' });
    try {
      const fullUser = await User.findById(decoded.id);
      if (!fullUser) return res.status(403).json({ error: 'User no longer exists.' });
      req.user = fullUser;
      next();
    } catch (e) {
      res.status(500).json({ error: 'Server error during authentication.' });
    }
  });
}

// Middleware to protect admin routes
function authenticateAdmin(req, res, next) {
  authenticateToken(req, res, () => {
    if (req.user?.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied. Administrator privileges required.' });
    }
    next();
  });
}


// Unique Referral Code Generator
async function getUniqueReferralCode(firstname) {
  const cleanName = (firstname || 'SC').replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 6) || 'VIP';
  let code = `SC-${cleanName}-${Math.floor(100 + Math.random() * 900)}`;
  while (await User.findOne({ referralCode: code })) {
    code = `SC-${cleanName}-${Math.floor(100 + Math.random() * 900)}`;
  }
  return code;
}

// Register User
app.post('/api/auth/register', authLimiter, async (req, res) => {
  try {
    const { firstname, lastname, email, password, phone, role, businessName, vendorCategory, services, state, lga, address, businessAddress, location, referralCode, ref } = req.body;
    const cleanEmail = (email || '').trim().toLowerCase();

    if (!cleanEmail || !password || !firstname) {
      return res.status(400).json({ error: 'Firstname, email, and password are required.' });
    }
    
    // Check if user exists (case-insensitive)
    const existingUser = await User.findOne({ email: cleanEmail });
    if (existingUser) {
      return res.status(400).json({ error: 'An account with this email address already exists.' });
    }

    // Check for optional referral code
    let referrerUser = null;
    const incomingRefCode = (referralCode || ref || '').toString().trim().toUpperCase();
    if (incomingRefCode) {
      referrerUser = await User.findOne({ referralCode: incomingRefCode });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Generate OTP
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString(); // 6 digit code
    const otpExpiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

    let expertSpecialties = [];
    if (role === 'staff' || role === 'expert') {
      expertSpecialties = services
        ? (Array.isArray(services) ? services : String(services).split(',').map(s => s.trim()).filter(Boolean))
        : [];
      if (expertSpecialties.length > 2) {
        return res.status(400).json({ error: 'Experts are strictly allowed to offer a maximum of 2 services.' });
      }
    }

    const assignedState = (state || '').trim();
    const assignedLga = (lga || '').trim();
    const resolvedAddress = (businessAddress || address || location || '').trim();

    const myReferralCode = await getUniqueReferralCode(firstname);

    const normalizedRole = (role === 'staff' || role === 'expert')
      ? 'staff'
      : role === 'vendor'
      ? 'vendor'
      : role === 'food_vendor'
      ? 'food_vendor'
      : 'customer';

    const user = new User({
      firstname: firstname.trim(),
      lastname: (lastname || '').trim(),
      email: cleanEmail,
      phone: (phone || '').trim(),
      password: hashedPassword,
      role: normalizedRole,
      businessName: (businessName || '').trim(),
      vendorCategory: (vendorCategory || '').trim(),
      state: assignedState,
      lga: assignedLga,
      street: resolvedAddress,
      address: resolvedAddress,
      businessAddress: resolvedAddress,
      location: (location || resolvedAddress || [assignedLga, assignedState].filter(Boolean).join(', ')).trim(),
      specialties: expertSpecialties,
      services: expertSpecialties.map(spec => ({ name: spec, price: '' })),
      isVerified: false,
      otpCode,
      otpExpiresAt,
      referralCode: myReferralCode,
      referredBy: referrerUser ? referrerUser._id : undefined
    });

    const savedUser = await user.save();

    if (referrerUser) {
      try {
        await Referral.create({
          referrer: referrerUser._id,
          referee: savedUser._id,
          referralCode: incomingRefCode,
          status: 'pending',
          rewardAmount: 100
        });
      } catch (refErr) {
        console.warn('Failed to record pending referral:', refErr.message);
      }
    }
    
    console.log(`\n==================================================\n[OTP DISPATCH - REGISTRATION]\nRecipient: ${savedUser.email} (${savedUser.firstname})\nCode: ${otpCode}\nExpires: 15 minutes\n==================================================\n`);

    // Send OTP Email safely without deleting the account if SMTP fails
    sendNotificationSafe(
      savedUser.email,
      "Style Corner - Verify Your Account",
      `Hi ${savedUser.firstname},\n\nYour verification code is: ${otpCode}\n\nThis code will expire in 15 minutes.`,
      getVerificationOtpEmail({ userName: savedUser.firstname, otpCode, expiresInMinutes: 15 })
    );
    
    res.status(201).json({ message: 'Registration successful. Please verify your email.', email: savedUser.email });
  } catch (error) {
    console.error('Registration backend error:', error);
    res.status(500).json({ error: error.message || 'Registration failed' });
  }
});

// Verify OTP
app.post('/api/auth/verify', otpLimiter, async (req, res) => {
  try {
    const { email, code } = req.body;
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanCode = (code || '').toString().trim();
    
    const user = await User.findOne({ email: cleanEmail });
    if (!user) return res.status(404).json({ error: 'Account not found. Please register.' });
    if (user.isVerified) return res.status(400).json({ error: 'Account is already verified. You can log in.' });

    if (user.otpCode !== cleanCode) {
      return res.status(400).json({ error: 'Invalid verification code.' });
    }
    
    if (user.otpExpiresAt && new Date() > new Date(user.otpExpiresAt)) {
      return res.status(400).json({ error: 'Verification code has expired. Please request a new code.' });
    }

    // Code is valid
    user.isVerified = true;
    user.otpCode = undefined;
    user.otpExpiresAt = undefined;
    await user.save();

    // Issue token
    const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
    await syncAssistantSubscriptionStatus(user);
    const safeUser = user.toObject();
    delete safeUser.password;
    delete safeUser.otpCode;
    delete safeUser.otpExpiresAt;
    res.status(200).json({ message: 'Verification successful', user: safeUser, token });
  } catch (error) {
    console.error('Verification error:', error);
    res.status(500).json({ error: error.message || 'Verification failed' });
  }
});

// Resend OTP Code
app.post('/api/auth/resend-otp', otpLimiter, async (req, res) => {
  try {
    const { email } = req.body;
    const cleanEmail = (email || '').trim().toLowerCase();
    const user = await User.findOne({ email: cleanEmail });
    if (!user) return res.status(404).json({ error: 'Account not found.' });
    if (user.isVerified) return res.status(400).json({ error: 'Account is already verified.' });

    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
    user.otpCode = otpCode;
    user.otpExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    console.log(`\n==================================================\n[OTP DISPATCH - RESEND]\nRecipient: ${user.email} (${user.firstname})\nCode: ${otpCode}\nExpires: 15 minutes\n==================================================\n`);

    await sendNotificationSafe(
      user.email,
      "Style Corner - Verification Code",
      `Hi ${user.firstname},\n\nYour new verification code is: ${otpCode}\n\nThis code will expire in 15 minutes.`,
      getVerificationOtpEmail({ userName: user.firstname, otpCode, expiresInMinutes: 15 })
    );

    res.status(200).json({ message: 'A new 6-digit verification code has been sent to your email.' });
  } catch (error) {
    console.error('Resend OTP error:', error);
    res.status(500).json({ error: error.message || 'Failed to resend verification code' });
  }
});

// Login User
app.post('/api/auth/login', authLimiter, async (req, res) => {
  try {
    const { email, password, role } = req.body;
    const cleanEmail = (email || '').trim().toLowerCase();
    
    const user = await User.findOne({ email: cleanEmail });
    if (!user) return res.status(400).json({ error: 'Invalid email or password.' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ error: 'Invalid email or password.' });

    // Strict Role Enforcement
    if (role) {
      const expectedRole = (role === 'staff' || role === 'expert')
        ? 'staff'
        : role === 'admin'
        ? 'admin'
        : role === 'vendor'
        ? 'vendor'
        : role === 'food_vendor'
        ? 'food_vendor'
        : 'customer';

      const userRoleNormalized = user.role === 'expert' ? 'staff' : user.role;

      if (expectedRole === 'admin') {
        if (user.role !== 'admin') {
          return res.status(403).json({ error: 'Access denied. Account does not have administrator privileges.' });
        }
      } else if (userRoleNormalized !== expectedRole && user.role !== 'admin') {
        const roleLabels = {
          customer: 'Customer',
          staff: 'Expert',
          vendor: 'Store Vendor',
          food_vendor: 'Food Vendor',
        };
        return res.status(403).json({
          error: `Access denied. This account is registered as a ${roleLabels[userRoleNormalized] || user.role}. Please select the ${roleLabels[userRoleNormalized] || user.role} tab to sign in.`
        });
      }
    }

    if (!user.isVerified) {
      // Generate and send a new OTP for unverified users
      const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
      user.otpCode = otpCode;
      user.otpExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
      await user.save();
      
      console.log(`\n==================================================\n[OTP DISPATCH - UNVERIFIED LOGIN]\nRecipient: ${user.email} (${user.firstname})\nCode: ${otpCode}\nExpires: 15 minutes\n==================================================\n`);

      sendNotificationSafe(
        user.email,
        "Style Corner - Verify Your Account",
        `Hi ${user.firstname},\n\nYour verification code is: ${otpCode}\n\nThis code will expire in 15 minutes.`,
        getVerificationOtpEmail({ userName: user.firstname, otpCode, expiresInMinutes: 15 })
      );

      return res.status(403).json({ error: 'unverified', message: 'Please verify your email address before logging in. A new verification code has been sent.', email: user.email });
    }

    const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
    await syncAssistantSubscriptionStatus(user);
    const safeUser = user.toObject();
    delete safeUser.password;
    delete safeUser.otpCode;
    delete safeUser.otpExpiresAt;
    res.status(200).json({ user: safeUser, token });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: error.message || 'Login failed' });
  }
});

// Request Password Reset OTP
app.post('/api/auth/forgot-password', authLimiter, async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'Email address is required' });

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) {
      return res.status(200).json({ message: 'If an account exists with this email, a reset code has been sent.' });
    }

    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
    user.otpCode = otpCode;
    user.otpExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    console.log(`\n==================================================\n[OTP DISPATCH - FORGOT PASSWORD]\nRecipient: ${user.email} (${user.firstname})\nCode: ${otpCode}\nExpires: 15 minutes\n==================================================\n`);

    await sendNotificationSafe(
      user.email,
      "Style Corner - Password Reset Code",
      `Hi ${user.firstname},\n\nYour password reset code is: ${otpCode}\n\nThis code will expire in 15 minutes.\nIf you did not request a password reset, please ignore this email.`,
      getPasswordResetOtpEmail({ userName: user.firstname, otpCode, expiresInMinutes: 15 })
    );

    res.status(200).json({ message: 'Password reset code sent to your email.' });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ error: 'Failed to process request. Please try again.' });
  }
});

// Verify Password Reset OTP
app.post('/api/auth/verify-reset-otp', otpLimiter, async (req, res) => {
  try {
    const { email, otpCode } = req.body;
    if (!email || !otpCode) return res.status(400).json({ error: 'Email and OTP code are required.' });

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) return res.status(400).json({ error: 'User not found.' });

    if (!user.otpCode || user.otpCode !== otpCode.toString().trim()) {
      return res.status(400).json({ error: 'Invalid verification code.' });
    }

    if (user.otpExpiresAt && new Date(user.otpExpiresAt) < new Date()) {
      return res.status(400).json({ error: 'Verification code has expired. Please request a new one.' });
    }

    res.status(200).json({ message: 'OTP verified successfully.' });
  } catch (error) {
    console.error('Verify reset OTP error:', error);
    res.status(500).json({ error: 'Failed to verify code.' });
  }
});

// Complete Password Reset
app.post('/api/auth/reset-password', otpLimiter, async (req, res) => {
  try {
    const { email, otpCode, newPassword } = req.body;
    if (!email || !otpCode || !newPassword) {
      return res.status(400).json({ error: 'All fields are required.' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) return res.status(400).json({ error: 'User not found.' });

    if (!user.otpCode || user.otpCode !== otpCode.toString().trim()) {
      return res.status(400).json({ error: 'Invalid or expired verification session.' });
    }

    if (user.otpExpiresAt && new Date(user.otpExpiresAt) < new Date()) {
      return res.status(400).json({ error: 'Verification code has expired. Please restart process.' });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    user.otpCode = undefined;
    user.otpExpiresAt = undefined;
    user.isVerified = true;
    await user.save();

    sendNotificationSafe(
      user.email,
      "Style Corner - Password Reset Successful",
      `Hi ${user.firstname},\n\nYour Style Corner account password has been successfully reset.\n\nYou can now log in using your new password.`,
      getPasswordResetSuccessEmail({ userName: user.firstname })
    );

    res.status(200).json({ message: 'Password reset successful! You can now log in.' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ error: 'Failed to reset password.' });
  }
});

// Get current user profile
app.get('/api/auth/me', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    if (!user) return res.status(404).json({ error: 'User not found' });
    let needsSave = false;
    if (!user.referralCode) {
      user.referralCode = await getUniqueReferralCode(user.firstname);
      needsSave = true;
    }
    await syncAssistantSubscriptionStatus(user);
    if (needsSave) await user.save();
    res.status(200).json(user);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch user profile' });
  }
});

// Update user profile
app.put('/api/users/profile', authenticateToken, async (req, res) => {
  try {
    const { firstname, lastname, phone, avatarUrl, coverImage, title, bio, location, state, lga, street, houseNumber, address, businessAddress, services, specialties, businessName } = req.body;
    
    const updatePayload = {};
    if (firstname !== undefined) {
      const cleanFirst = String(firstname).trim();
      if (!cleanFirst) {
        return res.status(400).json({ error: 'First name cannot be empty.' });
      }
      updatePayload.firstname = cleanFirst;
    }
    if (lastname !== undefined) updatePayload.lastname = String(lastname).trim();
    if (phone !== undefined) updatePayload.phone = String(phone).trim();
    if (avatarUrl !== undefined) updatePayload.avatarUrl = avatarUrl;
    if (coverImage !== undefined) updatePayload.coverImage = coverImage;
    if (title !== undefined) updatePayload.title = String(title).trim();
    if (bio !== undefined) updatePayload.bio = String(bio).trim();
    if (location !== undefined) updatePayload.location = String(location).trim();
    if (state !== undefined) updatePayload.state = String(state).trim();
    if (lga !== undefined) updatePayload.lga = String(lga).trim();
    if (street !== undefined) updatePayload.street = String(street).trim();
    if (houseNumber !== undefined) updatePayload.houseNumber = String(houseNumber).trim();
    if (address !== undefined) updatePayload.address = String(address).trim();
    if (businessAddress !== undefined) updatePayload.businessAddress = String(businessAddress).trim();
    if (services !== undefined) updatePayload.services = services;
    if (specialties !== undefined) updatePayload.specialties = specialties;
    if (businessName !== undefined) updatePayload.businessName = String(businessName).trim();

    if ((address !== undefined || businessAddress !== undefined) && location === undefined) {
      const nextAddr = String(businessAddress !== undefined ? businessAddress : address).trim();
      if (nextAddr) {
        updatePayload.location = nextAddr;
      }
    }
    if ((state !== undefined || lga !== undefined) && location === undefined && !updatePayload.location) {
      const nextLga = lga !== undefined ? lga : req.user?.lga;
      const nextState = state !== undefined ? state : req.user?.state;
      if (nextLga || nextState) {
        updatePayload.location = [nextLga, nextState].filter(Boolean).join(', ');
      }
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updatePayload },
      { returnDocument: 'after', runValidators: true }
    ).select('-password');

    // Keep existing bookings in sync when client or specialist updates phone/name/avatar
    if (updatedUser?.email) {
      const emailRegex = new RegExp('^' + escapeRegex(updatedUser.email.trim()) + '$', 'i');
      const fullName = `${updatedUser.firstname || ''} ${updatedUser.lastname || ''}`.trim();
      const bookingClientSync = {};
      if (fullName && (firstname !== undefined || lastname !== undefined)) {
        bookingClientSync.clientName = fullName;
      }
      if (phone !== undefined) {
        bookingClientSync.clientPhone = updatedUser.phone || '';
      }
      if (avatarUrl !== undefined) {
        bookingClientSync.clientAvatar = updatedUser.avatarUrl || '';
      }
      if (Object.keys(bookingClientSync).length > 0) {
        await Booking.updateMany({ clientEmail: emailRegex }, { $set: bookingClientSync }).catch(() => {});
      }

      if ((updatedUser.role === 'staff' || updatedUser.role === 'expert') && avatarUrl !== undefined) {
        const stylistOr = [{ stylistId: updatedUser._id }, { stylistEmail: emailRegex }];
        if (fullName) stylistOr.push({ stylist: new RegExp('^' + escapeRegex(fullName) + '$', 'i') });
        if (updatedUser.businessName) {
          stylistOr.push({ stylist: new RegExp('^' + escapeRegex(updatedUser.businessName.trim()) + '$', 'i') });
        }
        await Booking.updateMany(
          { $or: stylistOr },
          { $set: { stylistAvatar: updatedUser.avatarUrl || '' } }
        ).catch(() => {});
      }
    }
    
    // Also propagate vendor branding/location updates to their Product / FoodItem records
    if (updatedUser && (updatedUser.role === 'vendor' || updatedUser.role === 'food_vendor')) {
      const nextVendorName =
        updatedUser.businessName || `${updatedUser.firstname || ''} ${updatedUser.lastname || ''}`.trim();
      const vendorSync = {};
      if (businessName !== undefined || firstname !== undefined || lastname !== undefined) {
        vendorSync.vendorName = nextVendorName;
      }
      if (state !== undefined) vendorSync.vendorState = updatedUser.state || '';
      if (businessAddress !== undefined || address !== undefined) {
        vendorSync.vendorAddress = updatedUser.businessAddress || updatedUser.address || '';
      }
      if (phone !== undefined) vendorSync.vendorPhone = updatedUser.phone || '';
      if (Object.keys(vendorSync).length > 0) {
        if (updatedUser.role === 'vendor') {
          await Product.updateMany({ sellerType: 'vendor', vendorId: updatedUser._id }, { $set: vendorSync }).catch(() => {});
        } else {
          await FoodItem.updateMany({ vendorId: updatedUser._id }, { $set: vendorSync }).catch(() => {});
        }
      }
    }

    res.status(200).json(updatedUser);
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(error.name === 'ValidationError' ? 400 : 500).json({ error: error.message || 'Failed to update profile' });
  }
});

// Accept Terms & Conditions endpoint
app.post('/api/users/accept-terms', authenticateToken, async (req, res) => {
  try {
    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      {
        $set: {
          hasAcceptedTerms: true,
          termsAcceptedAt: new Date(),
        },
      },
      { returnDocument: 'after' }
    ).select('-password');

    if (!updatedUser) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.status(200).json({
      message: 'Terms & Conditions accepted successfully',
      user: updatedUser,
    });
  } catch (error) {
    console.error('Accept terms error:', error);
    res.status(500).json({ error: 'Failed to record terms acceptance' });
  }
});

// Get current user's referral stats and referrals list
app.get('/api/referrals/my-stats', authenticateToken, async (req, res) => {
  try {
    let user = await User.findById(req.user._id).select('-password');
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (!user.referralCode) {
      user.referralCode = await getUniqueReferralCode(user.firstname);
      await user.save();
    }

    const referrals = await Referral.find({ referrer: user._id })
      .populate('referee', 'firstname lastname email createdAt avatarUrl')
      .sort({ createdAt: -1 })
      .lean();

    const formatted = referrals.map(r => ({
      id: r._id,
      refereeName: r.referee ? `${r.referee.firstname || 'Member'}` : 'New Member',
      status: r.status,
      rewardAmount: r.rewardAmount || 100,
      rewardCredited: r.rewardCredited,
      rewardCreditedAt: r.rewardCreditedAt,
      createdAt: r.createdAt
    }));

    const totalEarned = referrals
      .filter(r => r.rewardCredited)
      .reduce((sum, r) => sum + (r.rewardAmount || 100), 0);

    res.status(200).json({
      referralCode: user.referralCode,
      referralsCount: referrals.length,
      successfulCount: referrals.filter(r => r.status === 'completed').length,
      totalEarned,
      referrals: formatted
    });
  } catch (error) {
    console.error('Error fetching referral stats:', error);
    res.status(500).json({ error: 'Failed to fetch referral stats' });
  }
});

// Validate referral code (Public)
app.get('/api/referrals/validate/:code', async (req, res) => {
  try {
    const cleanCode = (req.params.code || '').trim().toUpperCase();
    if (!cleanCode) {
      return res.status(400).json({ valid: false, error: 'Code is required' });
    }
    const referrer = await User.findOne({ referralCode: cleanCode }).select('firstname lastname referralCode');
    if (!referrer) {
      return res.status(404).json({ valid: false, error: 'Invalid referral code' });
    }
    res.status(200).json({
      valid: true,
      code: referrer.referralCode,
      referrerName: referrer.firstname
    });
  } catch (error) {
    res.status(500).json({ valid: false, error: 'Validation failed' });
  }
});

// ─── Portfolio / Lookbook Management ─────────────────────────────────────────

// GET — fetch expert's portfolio
app.get('/api/users/portfolio', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('portfolio specialties services');
    res.status(200).json({ portfolio: user.portfolio || [], services: user.services || [], specialties: user.specialties || [] });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch portfolio' });
  }
});

// POST — add a portfolio / work logbook sample
app.post('/api/users/portfolio', authenticateToken, async (req, res) => {
  try {
    const { imageUrl, service, title, description, duration, price, clientNote } = req.body;
    if (!imageUrl) return res.status(400).json({ error: 'Image URL is required.' });

    const user = await User.findById(req.user._id);
    const serviceName = (service || 'General').trim();

    // Enforce reasonable limit (max 10 samples per service)
    const existing = (user.portfolio || []).filter(p => p.service === serviceName);
    if (existing.length >= 10) {
      return res.status(400).json({ error: `You have reached the maximum of 10 samples for "${serviceName}". Delete an existing one to add a new sample.` });
    }

    user.portfolio.push({
      service: serviceName,
      imageUrl,
      title: (title || '').trim(),
      description: (description || '').trim(),
      duration: (duration || '').trim(),
      price: (price || '').trim(),
      clientNote: (clientNote || '').trim(),
      createdAt: new Date()
    });
    await user.save();

    const updatedUser = await User.findById(req.user._id).select('-password');
    // Also propagate vendor branding/location updates to their Product / FoodItem records
    if (updatedUser && (updatedUser.role === 'vendor' || updatedUser.role === 'food_vendor')) {
      const nextVendorName =
        updatedUser.businessName || `${updatedUser.firstname || ''} ${updatedUser.lastname || ''}`.trim();
      const vendorSync = {};
      if (businessName !== undefined || firstname !== undefined || lastname !== undefined) {
        vendorSync.vendorName = nextVendorName;
      }
      if (state !== undefined) vendorSync.vendorState = updatedUser.state || '';
      if (businessAddress !== undefined || address !== undefined) {
        vendorSync.vendorAddress = updatedUser.businessAddress || updatedUser.address || '';
      }
      if (phone !== undefined) vendorSync.vendorPhone = updatedUser.phone || '';
      if (Object.keys(vendorSync).length > 0) {
        if (updatedUser.role === 'vendor') {
          await Product.updateMany({ sellerType: 'vendor', vendorId: updatedUser._id }, { $set: vendorSync }).catch(() => {});
        } else {
          await FoodItem.updateMany({ vendorId: updatedUser._id }, { $set: vendorSync }).catch(() => {});
        }
      }
    }

    res.status(200).json(updatedUser);
  } catch (error) {
    console.error('Add portfolio error:', error);
    res.status(500).json({ error: 'Failed to add portfolio sample' });
  }
});

// DELETE — remove a portfolio sample by its MongoDB sub-document _id
app.delete('/api/users/portfolio/:sampleId', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    const { sampleId } = req.params;

    const before = user.portfolio.length;
    user.portfolio = user.portfolio.filter(p => p._id.toString() !== sampleId);
    if (user.portfolio.length === before) {
      return res.status(404).json({ error: 'Portfolio sample not found.' });
    }

    await user.save();
    const updatedUser = await User.findById(req.user._id).select('-password');
    // Also propagate vendor branding/location updates to their Product / FoodItem records
    if (updatedUser && (updatedUser.role === 'vendor' || updatedUser.role === 'food_vendor')) {
      const nextVendorName =
        updatedUser.businessName || `${updatedUser.firstname || ''} ${updatedUser.lastname || ''}`.trim();
      const vendorSync = {};
      if (businessName !== undefined || firstname !== undefined || lastname !== undefined) {
        vendorSync.vendorName = nextVendorName;
      }
      if (state !== undefined) vendorSync.vendorState = updatedUser.state || '';
      if (businessAddress !== undefined || address !== undefined) {
        vendorSync.vendorAddress = updatedUser.businessAddress || updatedUser.address || '';
      }
      if (phone !== undefined) vendorSync.vendorPhone = updatedUser.phone || '';
      if (Object.keys(vendorSync).length > 0) {
        if (updatedUser.role === 'vendor') {
          await Product.updateMany({ sellerType: 'vendor', vendorId: updatedUser._id }, { $set: vendorSync }).catch(() => {});
        } else {
          await FoodItem.updateMany({ vendorId: updatedUser._id }, { $set: vendorSync }).catch(() => {});
        }
      }
    }

    res.status(200).json(updatedUser);
  } catch (error) {
    console.error('Delete portfolio error:', error);
    res.status(500).json({ error: 'Failed to delete portfolio sample' });
  }
});

// Delete user account permanently
app.delete('/api/users/account', authenticateToken, async (req, res) => {
  try {
    const userEmail = (req.user.email || '').trim().toLowerCase();
    await Booking.deleteMany({
      $or: [
        { clientEmail: new RegExp('^' + userEmail + '$', 'i') },
        { user: req.user._id }
      ]
    });
    await User.findByIdAndDelete(req.user._id);
    res.status(200).json({ message: 'Account permanently deleted' });
  } catch (error) {
    console.error('Delete account error:', error);
    res.status(500).json({ error: 'Failed to delete account' });
  }
});

// Admin: Get all registered users
app.get('/api/admin/users', authenticateAdmin, async (req, res) => {
  try {
    const users = await User.find({}, '-password').sort({ createdAt: -1 });
    res.status(200).json(users);
  } catch (error) {
    console.error('Fetch users error:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// Admin: Hidden Manual Access Override (grant/revoke platform access without payment)
app.put('/api/admin/users/:id/manual-access', authenticateAdmin, async (req, res) => {
  try {
    const { grant = true } = req.body || {};
    const targetUser = await User.findById(req.params.id);
    if (!targetUser) return res.status(404).json({ error: 'User not found' });
    if (targetUser.role === 'admin') {
      return res.status(400).json({ error: 'Admin accounts cannot be modified here.' });
    }

    if (grant) {
      targetUser.isVerified = true;
      targetUser.isActivated = true;
      targetUser.manualAccessGranted = true;
      targetUser.manualAccessGrantedAt = new Date();
      targetUser.otpCode = undefined;
      targetUser.otpExpiresAt = undefined;
    } else {
      targetUser.manualAccessGranted = false;
      targetUser.manualAccessGrantedAt = undefined;
      const requiredFee =
        targetUser.role === 'vendor' || targetUser.role === 'food_vendor'
          ? 4000
          : targetUser.role === 'staff' || targetUser.role === 'expert'
          ? 3000
          : 0;
      const hasPaidFee =
        Number(targetUser.activationAmount || 0) >= requiredFee && Boolean(targetUser.activationReference);
      if (requiredFee > 0 && !hasPaidFee) {
        targetUser.isActivated = false;
      }
    }

    await targetUser.save();

    if (grant && targetUser.email) {
      await createInAppNotification({
        userEmail: targetUser.email,
        title: '✨ Account Access Enabled!',
        message: `Your StyleCorner ${targetUser.role === 'food_vendor' ? 'Food Vendor' : targetUser.role === 'vendor' ? 'Store Vendor' : targetUser.role === 'staff' || targetUser.role === 'expert' ? 'Expert' : 'Customer'} account access is now active.`,
        type: 'system',
      });
    }

    const safeUser = targetUser.toObject();
    delete safeUser.password;
    delete safeUser.otpCode;
    delete safeUser.otpExpiresAt;
    res.status(200).json({
      success: true,
      message: grant
        ? `Full access granted to ${safeUser.businessName || safeUser.firstname || safeUser.email}.`
        : `Manual access revoked for ${safeUser.businessName || safeUser.firstname || safeUser.email}.`,
      user: safeUser,
    });
  } catch (error) {
    console.error('Admin manual access override error:', error);
    res.status(500).json({ error: 'Failed to update user access' });
  }
});

// Admin: Hidden Manual CORA Personal Assistant Override (grant/revoke 30-day CORA without payment)
app.put('/api/admin/users/:id/manual-cora', authenticateAdmin, async (req, res) => {
  try {
    const { grant = true, days = 30 } = req.body || {};
    const targetUser = await User.findById(req.params.id);
    if (!targetUser) return res.status(404).json({ error: 'User not found' });
    if (targetUser.role === 'admin') {
      return res.status(400).json({ error: 'Admin accounts cannot be modified here.' });
    }

    const existingSub = targetUser.assistantSubscription || {};
    const existingHistory = Array.isArray(existingSub.history) ? existingSub.history : [];

    if (grant) {
      const durationDays = Math.max(1, Math.min(365, Number(days) || 30));
      const now = new Date();
      const expiresAt = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);
      const ref = `ADMIN-CORA-${Date.now()}`;

      targetUser.assistantSubscription = {
        active: true,
        plan: 'monthly_5200_ngn',
        priceNgn: ASSISTANT_MONTHLY_PRICE_NGN,
        currency: 'NGN',
        startedAt: now,
        expiresAt,
        deactivatedAt: undefined,
        lastReference: ref,
        history: [
          ...existingHistory.slice(-11),
          {
            reference: ref,
            priceNgn: ASSISTANT_MONTHLY_PRICE_NGN,
            currency: 'NGN',
            startedAt: now,
            expiresAt,
          },
        ],
      };
    } else {
      targetUser.assistantSubscription = {
        ...existingSub,
        active: false,
        deactivatedAt: new Date(),
        expiresAt: new Date(Date.now() - 1000),
        history: existingHistory,
      };
    }

    await targetUser.save();

    if (grant && targetUser.email) {
      const expText = targetUser.assistantSubscription.expiresAt.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
      await createInAppNotification({
        userEmail: targetUser.email,
        title: 'CORA Personal Assistant Activated! ✨',
        message: `Admin concierge has activated your CORA Personal Assistant for 30 days (active until ${expText}).`,
        type: 'system',
      });
      await sendNotificationSafe(
        targetUser.email,
        'CORA Personal Assistant Activated by Admin (30 Days) ✨',
        `Hi ${targetUser.firstname || 'Member'},\n\nGreat news! Your StyleCorner CORA Personal Assistant has been manually activated for 30 days (until ${expText}).\n\nOpen your dashboard to start chatting with CORA!\n\nWarm regards,\nStyleCorner Atelier`
      );
    }

    const safeUser = targetUser.toObject();
    delete safeUser.password;
    delete safeUser.otpCode;
    delete safeUser.otpExpiresAt;

    res.status(200).json({
      success: true,
      message: grant
        ? `CORA activated for 30 days for ${safeUser.businessName || safeUser.firstname || safeUser.email}.`
        : `CORA access revoked for ${safeUser.businessName || safeUser.firstname || safeUser.email}.`,
      user: safeUser,
    });
  } catch (error) {
    console.error('Admin manual CORA activation error:', error);
    res.status(500).json({ error: 'Failed to update CORA activation' });
  }
});

// Admin: Delete user account by ID
app.delete('/api/admin/users/:id', authenticateAdmin, async (req, res) => {
  try {
    const targetUser = await User.findById(req.params.id);
    if (!targetUser) return res.status(404).json({ error: 'User not found' });

    const userEmail = (targetUser.email || '').trim().toLowerCase();
    await User.findByIdAndDelete(req.params.id);
    if (userEmail) {
      await Booking.deleteMany({ clientEmail: new RegExp('^' + userEmail + '$', 'i') });
    }

    console.log(`🗑️ Admin deleted user: ${targetUser.email} (${req.params.id})`);
    res.status(200).json({ message: 'User account permanently deleted' });
  } catch (error) {
    console.error('Admin delete user error:', error);
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

// Admin Delete User by Email Utility
app.post('/api/admin/delete-user-by-email', authenticateAdmin, async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'Email is required' });
    const cleanEmail = email.trim().toLowerCase();
    const result = await User.deleteMany({ email: new RegExp('^' + cleanEmail + '$', 'i') });
    await Booking.deleteMany({ clientEmail: new RegExp('^' + cleanEmail + '$', 'i') });
    console.log(`🗑️ Admin deleted user account: ${cleanEmail}`);
    res.status(200).json({ message: `Deleted user matching ${cleanEmail}`, count: result.deletedCount });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Reusable Mongoose filter for verified & ₦3,000-activated (or admin-granted) experts
const ACTIVATED_EXPERT_QUERY = {
  role: { $in: ['staff', 'expert'] },
  isVerified: true,
  isActivated: true,
  $or: [
    { activationAmount: { $gte: 3000 } },
    { manualAccessGranted: true },
    { activationAmount: { $exists: false } },
    { activationAmount: 0 },
    { activationAmount: null }
  ]
};

// Get all specialists — only ₦3,000-activated experts are publicly visible
const PUBLIC_SPECIALIST_EXCLUDE = '-password -otpCode -otpExpiresAt -coraChatHistory -coraPreferences -assistantSubscription -termsAcceptedAt -activationReference';

app.get('/api/specialists', async (req, res) => {
  try {
    const specialists = await User.find(ACTIVATED_EXPERT_QUERY).select(PUBLIC_SPECIALIST_EXCLUDE).lean();
    res.status(200).json(specialists);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch specialists' });
  }
});

// Get a single specialist by ID (public profile page) — only ₦3,000-activated
app.get('/api/specialists/:id', async (req, res) => {
  try {
    const specialist = await User.findOne({
      _id: req.params.id,
      ...ACTIVATED_EXPERT_QUERY
    }).select(PUBLIC_SPECIALIST_EXCLUDE).lean();
    if (!specialist) return res.status(404).json({ error: 'Specialist not found or not yet activated' });
    res.status(200).json(specialist);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch specialist' });
  }
});

// Resolve specialist display address prioritizing manually typed studio/street address + state
const formatSpecialistAddress = (doc, fallback = 'Verified Studio') => {
  if (!doc) return fallback;
  const baseAddr = doc.businessAddress || doc.address || doc.location || '';
  const stateStr = (doc.state || '').trim();
  if (baseAddr) {
    if (stateStr && !baseAddr.toLowerCase().includes(stateStr.toLowerCase())) {
      return `${baseAddr}, ${stateStr}`;
    }
    return baseAddr;
  }
  return [doc.lga, stateStr].filter(Boolean).join(', ') || fallback;
};

// Public Lookbook / Gallery — returns authentic pictures uploaded by verified & ₦3,000-activated experts ONLY
app.get('/api/gallery', async (req, res) => {
  try {
    const verifiedExperts = await User.find({
      ...ACTIVATED_EXPERT_QUERY,
      'portfolio.0': { $exists: true }
    })
      .select('firstname lastname name businessAddress address location lga state avatarUrl portfolio rating reviews')
      .lean();

    const lookbookItems = [];
    verifiedExperts.forEach((expert) => {
      const expertName = expert.name || `${expert.firstname || ''} ${expert.lastname || ''}`.trim() || 'Verified Specialist';
      const location = formatSpecialistAddress(expert);
      const studio = expert.businessAddress || expert.address || `${expertName}'s Studio`;

      if (Array.isArray(expert.portfolio)) {
        expert.portfolio.forEach((item, idx) => {
          if (item && item.imageUrl) {
            lookbookItems.push({
              id: item._id ? item._id.toString() : `${expert._id}-${idx}`,
              expertId: expert._id,
              stylist: expertName,
              expertAvatar: expert.avatarUrl || '',
              studio: studio,
              location: location,
              category: item.service || 'General',
              title: item.title || `${item.service || 'Look'} by ${expertName}`,
              desc: item.description || item.clientNote || '',
              duration: item.duration || 'Flexible',
              price: item.price ? (typeof item.price === 'number' ? item.price : Number(String(item.price).replace(/[^0-9]/g, '')) || 0) : 0,
              displayPrice: item.price ? String(item.price) : '',
              image: item.imageUrl,
              rating: expert.rating || 5.0,
              reviewCount: Array.isArray(expert.reviews) ? expert.reviews.length : 0,
              createdAt: item.createdAt || new Date(),
            });
          }
        });
      }
    });

    lookbookItems.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.status(200).json(lookbookItems);
  } catch (error) {
    console.error('Gallery API error:', error);
    res.status(500).json({ error: 'Failed to fetch gallery items' });
  }
});

// Expert Account Activation — ₦3,000 one-time payment via Paystack
app.post('/api/experts/activate', authenticateToken, async (req, res) => {
  try {
    const { reference, amount } = req.body;
    if (!reference) return res.status(400).json({ error: 'Payment reference is required' });

    // Only staff/expert accounts can activate
    if (req.user.role !== 'staff' && req.user.role !== 'expert') {
      return res.status(403).json({ error: 'Only expert accounts can activate' });
    }

    // Already activated — idempotency check
    if (req.user.isActivated) {
      return res.status(400).json({ error: 'Your account is already activated.' });
    }

    // Replay-attack guard: reference already used?
    const existingTxn = await Transaction.findOne({ reference }).lean();
    if (existingTxn) {
      return res.status(400).json({ error: 'This payment reference has already been used.' });
    }

    const ACTIVATION_FEE = 3000;
    let verifiedAmount = Number(amount) || ACTIVATION_FEE;

    // Verify with Paystack using our normal secret key
    if (PAYSTACK_SECRET_KEY) {
      try {
        const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`,
            'Content-Type': 'application/json'
          }
        });
        const result = await response.json();
        if (response.ok && result.status && result.data?.status === 'success') {
          verifiedAmount = (result.data.amount || 0) / 100;
        } else {
          return res.status(400).json({ error: result?.message || 'Payment verification failed on Paystack' });
        }
      } catch (paystackErr) {
        console.error('Paystack activation verification error:', paystackErr.message);
        return res.status(502).json({ error: 'Unable to reach Paystack to verify payment. Please try again.' });
      }
    }

    if (verifiedAmount < ACTIVATION_FEE) {
      return res.status(400).json({ error: `Activation requires a payment of at least ₦${ACTIVATION_FEE.toLocaleString()}.` });
    }

    // Activate the expert account
    const expert = await User.findByIdAndUpdate(
      req.user._id,
      {
        $set: {
          isActivated: true,
          activationPaidAt: new Date(),
          activationAmount: verifiedAmount,
          activationReference: reference
        }
      },
      { new: true }
    );

    // Record activation transaction
    const txn = new Transaction({
      userId: req.user._id,
      userEmail: req.user.email,
      userName: `${req.user.firstname} ${req.user.lastname || ''}`.trim(),
      type: 'expert_activation',
      amount: verifiedAmount,
      direction: 'debit',
      reference: reference,
      status: 'success',
      description: `Expert account activation fee — ₦${verifiedAmount.toLocaleString()}`,
    });
    await txn.save();

    // Notify admin
    const adminEmail = process.env.ADMIN_EMAIL || process.env.EMAIL_USER || process.env.BREVO_SMTP_LOGIN;
    if (adminEmail) {
      sendNotificationSafe(
        adminEmail,
        `🎉 New Expert Account Activated: ${expert.firstname} ${expert.lastname || ''}`,
        `Expert ${expert.firstname} ${expert.lastname || ''} (${expert.email}) has paid the ₦${verifiedAmount.toLocaleString()} activation fee and their account is now active and visible to customers.`
      );
    }

    // In-app notification to the expert
    await createInAppNotification({
      userEmail: expert.email,
      title: '🎉 Account Activated! You\'re Now Live!',
      message: `Congratulations! Your expert account is now fully activated. Customers can now find you, book you, and the AI matcher will recommend you. Start earning today!`,
      type: 'booking'
    });

    // Send activation email
    sendNotificationSafe(
      expert.email,
      '✅ Your StyleCorner Expert Account is Now Activated!',
      `Hi ${expert.firstname},\n\nCongratulations! Your StyleCorner expert account has been successfully activated.\n\nYou are now visible to customers in your area and can start receiving bookings immediately!\n\nWelcome to the StyleCorner expert community!`
    );

    const safeExpert = expert.toObject();
    delete safeExpert.password;
    delete safeExpert.otpCode;
    delete safeExpert.otpExpiresAt;

    res.status(200).json({
      success: true,
      message: '🎉 Account activated! You are now live and visible to customers.',
      user: safeExpert
    });
  } catch (error) {
    console.error('Expert activation error:', error);
    res.status(500).json({ error: 'Activation failed. Please try again.' });
  }
});

// Vendor Account Activation — ₦4,000 one-time payment via Paystack (Normal Store Vendor & Food Vendor)
app.post('/api/vendors/activate', authenticateToken, async (req, res) => {
  try {
    const { reference, amount } = req.body;
    if (!reference) return res.status(400).json({ error: 'Payment reference is required' });

    if (req.user.role !== 'vendor' && req.user.role !== 'food_vendor') {
      return res.status(403).json({ error: 'Only vendor or food vendor accounts can activate here.' });
    }

    if (req.user.isActivated && (Number(req.user.activationAmount || 0) >= 4000 || req.user.manualAccessGranted)) {
      return res.status(400).json({ error: 'Your vendor account is already activated.' });
    }

    const existingTxn = await Transaction.findOne({ reference }).lean();
    if (existingTxn) {
      return res.status(400).json({ error: 'This payment reference has already been used.' });
    }

    const VENDOR_ACTIVATION_FEE = 4000;
    let verifiedAmount = Number(amount) || VENDOR_ACTIVATION_FEE;

    if (PAYSTACK_SECRET_KEY) {
      try {
        const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`,
            'Content-Type': 'application/json'
          }
        });
        const result = await response.json();
        if (response.ok && result.status && result.data?.status === 'success') {
          verifiedAmount = (result.data.amount || 0) / 100;
        } else {
          return res.status(400).json({ error: result?.message || 'Payment verification failed on Paystack' });
        }
      } catch (paystackErr) {
        console.error('Paystack vendor activation verification error:', paystackErr.message);
        return res.status(502).json({ error: 'Unable to reach Paystack to verify payment. Please try again.' });
      }
    }

    if (verifiedAmount < VENDOR_ACTIVATION_FEE) {
      return res.status(400).json({ error: `Vendor activation requires a payment of at least ₦${VENDOR_ACTIVATION_FEE.toLocaleString()}.` });
    }

    const vendor = await User.findByIdAndUpdate(
      req.user._id,
      {
        $set: {
          isActivated: true,
          activationPaidAt: new Date(),
          activationAmount: verifiedAmount,
          activationReference: reference
        }
      },
      { new: true }
    );

    const txn = new Transaction({
      userId: req.user._id,
      userEmail: req.user.email,
      userName: vendor.businessName || `${vendor.firstname} ${vendor.lastname || ''}`.trim(),
      type: 'vendor_activation',
      amount: verifiedAmount,
      direction: 'debit',
      reference: reference,
      status: 'success',
      description: `${vendor.role === 'food_vendor' ? 'Food Vendor' : 'Store Vendor'} account activation fee — ₦${verifiedAmount.toLocaleString()}`,
    });
    await txn.save();

    const adminEmail = process.env.ADMIN_EMAIL || process.env.EMAIL_USER || process.env.BREVO_SMTP_LOGIN;
    if (adminEmail) {
      sendNotificationSafe(
        adminEmail,
        `🎉 New Vendor Activated: ${vendor.businessName || vendor.firstname}`,
        `${vendor.role === 'food_vendor' ? 'Food Vendor' : 'Store Vendor'} ${vendor.businessName || vendor.firstname} (${vendor.email}) has paid the ₦${verifiedAmount.toLocaleString()} activation fee and is now live.`
      );
    }

    await createInAppNotification({
      userEmail: vendor.email,
      title: '🎉 Vendor Space Activated! You Are Live!',
      message: `Your ₦4,000 activation is confirmed. Customers can now see and purchase your ${vendor.role === 'food_vendor' ? 'Food & Snacks Menu' : 'Store Products'}!`,
      type: 'order'
    });

    const safeVendor = vendor.toObject();
    delete safeVendor.password;
    delete safeVendor.otpCode;
    delete safeVendor.otpExpiresAt;

    res.status(200).json({
      success: true,
      message: '🎉 Vendor account activated! You are now live.',
      user: safeVendor
    });
  } catch (error) {
    console.error('Vendor activation error:', error);
    res.status(500).json({ error: 'Activation failed. Please try again.' });
  }
});

// AI Specialist Matcher Route — strictly gated by active 30-day CORA subscription (₦5,200/mo)
// Matches verified & ₦3,000-activated experts, enhanced with real ratings, CORA preferences & proximity intelligence
app.post('/api/ai/match-specialist', authenticateToken, async (req, res) => {
  try {
    const requestingUser = await User.findById(req.user._id).select('-password -otpCode -otpExpiresAt');
    if (!requestingUser) return res.status(404).json({ error: 'User not found' });

    const subStatus = await syncAssistantSubscriptionStatus(requestingUser);
    if (!subStatus.active) {
      return res.status(403).json({
        error: subStatus.expired
          ? 'Your 30-day CORA + AI Matcher plan has expired. Renew for ₦5,200/mo to unlock AI Matching again.'
          : 'Subscribe to CORA (₦5,200/mo) to unlock the AI Specialist Matcher & CORA Personal Concierge.',
        subscriptionRequired: true,
        status: subStatus,
      });
    }

    const {
      requestText = '',
      primaryService = '',
      secondaryService = '',
      state: userState = '',
      location: userLocation = '',
      address: userAddress = ''
    } = req.body;

    // Query exclusively verified & ₦3,000-activated experts (strictly no customers or unpaid experts)
    const staffMembers = await User.find({
      role: { $in: ['staff', 'expert'] },
      isVerified: true,
      isActivated: true,
      $or: [
        { activationAmount: { $gte: 3000 } },
        { manualAccessGranted: true },
        { activationAmount: { $exists: false } },
        { activationAmount: 0 },
        { activationAmount: null }
      ]
    }).select('-password').lean();

    if (!staffMembers || staffMembers.length === 0) {
      return res.status(200).json({
        available: false,
        count: 0,
        message: 'No activated specialists are currently live in the directory. Only verified experts who have paid the ₦3,000 activation fee and completed portfolio onboarding are eligible for matching.',
        match: null,
        alternates: []
      });
    }

    const prefs = requestingUser.coraPreferences || {};
    const query = (requestText + ' ' + primaryService + ' ' + secondaryService).toLowerCase();
    const stateQuery = (userState || requestingUser.state || '').trim().toLowerCase();
    const fallbackSavedLoc = [userAddress, userLocation, userState, prefs.preferredArea, requestingUser.address, requestingUser.city, requestText]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    const locationQuery = fallbackSavedLoc;

    // Map query to the registered beauty craft
    function getTargetCraft(q) {
      if (q.includes('barber') || q.includes('fade') || q.includes('haircut') || q.includes('beard') || q.includes('line-up') || q.includes('taper')) return 'barber';
      if (q.includes('braid') || q.includes('twist') || q.includes('cornrow') || q.includes('knotless') || q.includes('hair braider') || q.includes('locs')) return 'braider';
      if (q.includes('nail') || q.includes('acrylic') || q.includes('pedicure') || q.includes('manicure') || q.includes('biab')) return 'nail';
      if (q.includes('lash') || q.includes('brow') || q.includes('lashes') || q.includes('brows')) return 'lash';
      if (q.includes('makeup') || q.includes('glam') || q.includes('bridal') || q.includes('beat')) return 'makeup';
      if (q.includes('wig') || q.includes('frontal') || q.includes('closure') || q.includes('melt') || q.includes('revamp')) return 'wig';
      if (q.includes('tailor') || q.includes('sewing') || q.includes('alteration') || q.includes('bespoke') || q.includes('agbada') || q.includes('aso') || q.includes('dressmak') || q.includes('seamstress')) return 'tailor';
      return null;
    }

    function expertMatchesCraft(expert, craft) {
      if (!craft) return true;
      const text = [
        expert.title || '',
        expert.service || '',
        ...(Array.isArray(expert.services) ? expert.services.map(s => typeof s === 'object' ? s.name || '' : String(s)) : []),
        ...(Array.isArray(expert.specialties) ? expert.specialties : [])
      ].join(' ').toLowerCase();

      const craftKeywords = {
        barber: ['barber', 'fade', 'cut', 'haircut', 'taper', 'line-up', 'beard', 'barbing'],
        braider: ['braid', 'braider', 'knotless', 'twist', 'cornrow', 'goddess', 'locs', 'dreads'],
        nail: ['nail', 'acrylic', 'gel', 'pedicure', 'manicure', 'biab', 'nail art'],
        lash: ['lash', 'lashes', 'brow', 'brows', 'volume', 'classic', 'hybrid', 'lamination'],
        makeup: ['makeup', 'glam', 'bridal', 'beat', 'contour', 'editorial'],
        wig: ['wig', 'frontal', 'closure', 'lace', 'melt', 'revamp', 'wig installer'],
        tailor: ['tailor', 'tailoring', 'sewing', 'alteration', 'bespoke', 'agbada', 'aso ebi', 'dressmaker', 'seamstress', 'fitting']
      };

      const kws = craftKeywords[craft] || [];
      return kws.some(kw => text.includes(kw));
    }

    const targetCraft = getTargetCraft(primaryService.toLowerCase()) || getTargetCraft(query);
    let eligibleExperts = staffMembers.filter(expert => expertMatchesCraft(expert, targetCraft));

    // If no expert registered in that specific craft yet, return honest craft notification
    if (eligibleExperts.length === 0) {
      return res.status(200).json({
        available: false,
        count: 0,
        craft: targetCraft,
        message: `No activated specialists in the "${primaryService || 'requested'}" category are currently live. Specialists are currently completing their ₦3,000 account activation.`,
        match: null,
        alternates: []
      });
    }

    // Score eligible experts
    const scoredExperts = eligibleExperts.map(staff => {
      let score = 84; // baseline score for verified & ₦3,000-activated expert
      const text = [
        staff.title || '',
        staff.service || '',
        staff.bio || '',
        ...(Array.isArray(staff.services) ? staff.services.map(s => typeof s === 'object' ? s.name || '' : String(s)) : []),
        ...(Array.isArray(staff.specialties) ? staff.specialties : [])
      ].join(' ').toLowerCase();

      // State + location proximity across manually typed state and address/area tokens
      const staffState = (staff.state || '').trim().toLowerCase();
      const staffLoc = [staff.businessAddress, staff.address, staff.location, staff.lga, staff.state].filter(Boolean).join(' ').toLowerCase();
      if (stateQuery) {
        const stateTokens = stateQuery.split(/[\s,/()-]+/).filter(t => t.length >= 2 && t !== 'state' && t !== 'fct');
        const matchesState =
          (staffState && (staffState === stateQuery || staffState.includes(stateQuery) || stateQuery.includes(staffState))) ||
          (stateTokens.length > 0 && stateTokens.some(t => staffState.includes(t) || staffLoc.includes(t)));
        if (matchesState) {
          score += 9;
        }
      }
      if (staffLoc && locationQuery) {
        const stopTokens = new Set(['street', 'road', 'avenue', 'close', 'lane', 'estate', 'phase', 'suite', 'floor', 'block', 'nigeria', 'service', 'looking', 'booking', 'appointment', 'available', 'state']);
        const locationTokens = locationQuery
          .replace(/[^a-z0-9\s-]/g, ' ')
          .split(/\s+/)
          .filter(t => t.length >= 3 && !stopTokens.has(t));
        const matchedTokens = [...new Set(locationTokens)].filter(t => staffLoc.includes(t));
        if (matchedTokens.length > 0) {
          score += Math.min(12, matchedTokens.length * 6);
        }
      }

      // Specific query keyword bonus
      const words = query.split(' ').filter(w => w.length > 3);
      words.forEach(w => {
        if (text.includes(w)) score += 3;
      });

      // Portfolio richness + CORA budget & rating bonus
      if (Array.isArray(staff.portfolio) && staff.portfolio.length > 0) score += Math.min(5, staff.portfolio.length + 2);
      const { startingPrice } = getLowestServicePrice(staff);
      if (startingPrice > 0) score += 2;
      if (prefs.budgetRange === 'budget' && startingPrice > 0 && startingPrice <= 15000) score += 4;
      if (prefs.budgetRange === 'luxury' && (staff.portfolio?.length || 0) >= 3) score += 4;

      score = Math.min(99, Math.max(88, score));
      return { staff, score, startingPrice };
    });

    scoredExperts.sort((a, b) => b.score - a.score);

    const best = scoredExperts[0].staff;
    const maxScore = scoredExperts[0].score;
    const fullName = `${best.firstname || ''} ${best.lastname || ''}`.trim() || 'Verified Specialist';

    // Pull real verified review metrics for matched candidates
    const topIds = scoredExperts.slice(0, 4).map((x) => x.staff._id);
    const reviewStats = await Review.aggregate([
      { $match: { stylistId: { $in: topIds } } },
      { $group: { _id: '$stylistId', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]).catch(() => []);
    const reviewMap = new Map(reviewStats.map((r) => [String(r._id), { avg: Number((r.avg || 5).toFixed(1)), count: r.count || 0 }]));
    const bestReviews = reviewMap.get(String(best._id)) || { avg: Number(best.rating || 5.0), count: 0 };

    const rawList = (best.services && best.services.length > 0)
      ? best.services
      : (best.specialties && best.specialties.length > 0)
        ? best.specialties
        : [best.title || 'Professional Styling'];

    const specsDisplay = rawList.map(s => {
      if (typeof s === 'string') return s;
      if (s && typeof s === 'object') return s.name || s.title || s.service || '';
      return String(s || '');
    }).filter(Boolean).join(', ') || best.title || 'Verified Craft Master';

    const locationDisplay = formatSpecialistAddress(best);
    const areaNote = stateQuery || prefs.preferredArea ? ` aligned with your area${prefs.budgetRange ? ` & ${prefs.budgetRange} style preference` : ''}` : '';
    const rationale = `CORA Concierge ${maxScore}% Match: ${best.businessName || fullName} (${locationDisplay}) is verified & ₦3,000-activated in ${specsDisplay}${areaNote}${scoredExperts[0].startingPrice > 0 ? ` — starting from ₦${scoredExperts[0].startingPrice.toLocaleString()}` : ''}.`;

    res.status(200).json({
      success: true,
      available: true,
      count: scoredExperts.length,
      status: subStatus,
      match: {
        _id: best._id,
        id: best._id,
        firstname: best.firstname,
        lastname: best.lastname || '',
        businessName: best.businessName || '',
        name: fullName,
        title: best.title || `${primaryService || 'Atelier'} Specialist`,
        rating: bestReviews.avg || 5.0,
        reviewsCount: bestReviews.count || 0,
        avatarUrl: best.avatarUrl || '',
        phone: best.phone || '',
        state: best.state || '',
        location: locationDisplay,
        businessAddress: best.businessAddress || best.address || locationDisplay,
        specialties: specsDisplay,
        services: Array.isArray(best.services) ? best.services : [],
        primaryService: primaryService || best.title || 'Atelier Styling',
        secondaryService: secondaryService || '',
        matchScore: maxScore,
        rationale: rationale,
        portfolio: Array.isArray(best.portfolio) ? best.portfolio : [],
        isActivated: true,
        isVerified: true
      },
      alternates: scoredExperts.slice(1, 4).map(({ staff, score }) => {
        const altRev = reviewMap.get(String(staff._id)) || { avg: Number(staff.rating || 5.0), count: 0 };
        return {
          _id: staff._id,
          id: staff._id,
          name: `${staff.firstname || ''} ${staff.lastname || ''}`.trim() || 'Verified Specialist',
          businessName: staff.businessName || '',
          title: staff.title || `${primaryService || 'Atelier'} Specialist`,
          rating: altRev.avg || 5.0,
          reviewsCount: altRev.count || 0,
          avatarUrl: staff.avatarUrl || '',
          state: staff.state || '',
          location: formatSpecialistAddress(staff),
          specialties: Array.isArray(staff.specialties) ? staff.specialties.join(', ') : (staff.title || ''),
          services: Array.isArray(staff.services) ? staff.services : [],
          portfolio: Array.isArray(staff.portfolio) ? staff.portfolio : [],
          matchScore: score,
          isActivated: true,
          isVerified: true
        };
      })
    });
  } catch (error) {
    console.error('AI Matcher Error:', error);
    res.status(500).json({ error: 'AI Specialist Matcher temporary error' });
  }
});

// Busy time slots checker for specialist on a given date (prevents double-booking conflicts upfront)
app.get('/api/bookings/busy-slots', async (req, res) => {
  try {
    const { stylist, stylistId, date } = req.query;
    if (!date) return res.status(200).json({ busySlots: [] });

    const conditions = [];
    if (stylistId && mongoose.Types.ObjectId.isValid(stylistId)) {
      conditions.push({ stylistId: stylistId });
    }
    if (stylist) {
      conditions.push({ stylist: new RegExp('^' + escapeRegex(stylist.trim()) + '$', 'i') });
      conditions.push({ stylist: new RegExp(escapeRegex(stylist.trim().split(' ')[0]), 'i') });
    }

    const query = {
      date: date,
      status: { $in: ['pending', 'accepted', 'confirmed'] },
      paymentStatus: { $in: ['paid_wallet', 'paid_paystack', 'paid'] }
    };

    if (conditions.length > 0) {
      query.$and = [{ $or: conditions }];
    }

    const bookings = await Booking.find(query).select('time');
    const busySlots = bookings.map(b => b.time).filter(Boolean);
    res.status(200).json({ busySlots });
  } catch (err) {
    res.status(200).json({ busySlots: [] });
  }
});

// Get all bookings (Filtered by Role: Experts only see their bookings; Customers see their bookings; Admin sees all)
app.get('/api/bookings', authenticateToken, async (req, res) => {
  try {
    let query = {};
    const paidFilter = { paymentStatus: { $in: ['paid_wallet', 'paid_paystack', 'paid'] } };
    if (req.user.role === 'customer') {
      const userEmail = (req.user.email || '').trim();
      query = {
        $and: [
          { clientEmail: new RegExp('^' + escapeRegex(userEmail) + '$', 'i') },
          paidFilter
        ]
      };
    } else if (req.user.role === 'staff' || req.user.role === 'expert') {
      const staffFirst = (req.user.firstname || '').trim();
      const staffLast = (req.user.lastname || '').trim();
      const staffFull = `${staffFirst} ${staffLast}`.trim();
      const staffBiz = (req.user.businessName || '').trim();
      const staffEmail = (req.user.email || '').trim().toLowerCase();

      const orClauses = [
        { stylistId: req.user._id },
        { stylistEmail: new RegExp('^' + escapeRegex(staffEmail) + '$', 'i') }
      ];
      if (staffFull) {
        orClauses.push({ stylist: new RegExp('^' + escapeRegex(staffFull) + '$', 'i') });
        orClauses.push({ staff: new RegExp('^' + escapeRegex(staffFull) + '$', 'i') });
      }
      if (staffBiz) {
        orClauses.push({ stylist: new RegExp('^' + escapeRegex(staffBiz) + '$', 'i') });
        orClauses.push({ staff: new RegExp('^' + escapeRegex(staffBiz) + '$', 'i') });
      }
      if (staffFirst && !staffLast) {
        orClauses.push({ stylist: new RegExp('^' + escapeRegex(staffFirst) + '$', 'i') });
        orClauses.push({ staff: new RegExp('^' + escapeRegex(staffFirst) + '$', 'i') });
      }
      // Experts only see booking requests that have been completely and successfully paid for
      query = {
        $and: [
          { $or: orClauses },
          paidFilter
        ]
      };
    } else if (req.user.role === 'admin') {
      // Admin only sees bookings that have completed payment
      query = paidFilter;
    }

    const bookings = await Booking.find(query).populate('stylistId', 'avatarUrl firstname lastname businessName').sort({ createdAt: -1 });

    // Batch-fetch live client & specialist user records so updated names, phones, and avatars always appear on bookings
    const uniqueClientEmails = [...new Set(
      bookings
        .map((b) => (b.clientEmail || '').trim().toLowerCase())
        .filter(Boolean)
    )];
    const clientUsersMap = new Map();
    if (uniqueClientEmails.length > 0) {
      const clientDocs = await User.find({
        email: { $in: uniqueClientEmails.map((em) => new RegExp('^' + escapeRegex(em) + '$', 'i')) }
      }).select('email phone firstname lastname avatarUrl').lean();
      clientDocs.forEach((u) => {
        if (u?.email) clientUsersMap.set(u.email.trim().toLowerCase(), u);
      });
    }

    const staffDocs = await User.find({ role: { $in: ['staff', 'expert'] } })
      .select('email firstname lastname businessName avatarUrl')
      .lean();
    const staffByEmail = new Map();
    const staffByName = new Map();
    staffDocs.forEach((st) => {
      if (st.email) staffByEmail.set(st.email.trim().toLowerCase(), st);
      const full = `${st.firstname || ''} ${st.lastname || ''}`.trim().toLowerCase();
      if (full) staffByName.set(full, st);
      if (st.businessName) staffByName.set(st.businessName.trim().toLowerCase(), st);
    });

    // Backfill any missing checkInCode and resolve live specialist & client details
    const enriched = await Promise.all(bookings.map(async (b) => {
      if (!b.checkInCode) {
        b.checkInCode = generateCheckInCode();
        if (!b.checkInStatus) b.checkInStatus = 'pending';
        try { await b.save(); } catch (_) {}
      }
      const bObj = b.toObject ? b.toObject() : { ...b };
      if (bObj.stylistId && typeof bObj.stylistId === 'object' && bObj.stylistId.avatarUrl) {
        bObj.stylistAvatar = bObj.stylistId.avatarUrl;
      } else {
        const matchedStaff =
          (bObj.stylistEmail && staffByEmail.get(String(bObj.stylistEmail).trim().toLowerCase())) ||
          (bObj.stylist && staffByName.get(String(bObj.stylist).trim().toLowerCase()));
        if (matchedStaff?.avatarUrl) {
          bObj.stylistAvatar = matchedStaff.avatarUrl;
        }
      }
      const clientUser = clientUsersMap.get((bObj.clientEmail || '').trim().toLowerCase());
      if (clientUser) {
        if (clientUser.phone) bObj.clientPhone = clientUser.phone;
        else if (bObj.clientPhone === 'N/A') bObj.clientPhone = '';
        const liveClientName = `${clientUser.firstname || ''} ${clientUser.lastname || ''}`.trim();
        if (liveClientName) bObj.clientName = liveClientName;
        if (clientUser.avatarUrl) bObj.clientAvatar = clientUser.avatarUrl;
      } else if (bObj.clientPhone === 'N/A') {
        bObj.clientPhone = '';
      }
      return bObj;
    }));
    res.status(200).json(enriched);
  } catch (error) {
    console.error('Fetch bookings error:', error);
    res.status(500).json({ error: error?.message || 'Failed to fetch bookings' });
  }
});

// Create a new booking (Restricted — customer checkouts must complete through Wallet or Paystack verification)
app.post('/api/bookings', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Bookings must be completed through Wallet or Paystack checkout.' });
    }
    if (!isBookingPaid(req.body?.paymentStatus)) {
      return res.status(400).json({ error: 'Payment must be completed before creating a booking request.' });
    }
    const savedBooking = await createPaidBookingRecord(req.body, req.user, req.body.paymentStatus);
    res.status(201).json(savedBooking);
  } catch (error) {
    console.error('Save booking error:', error);
    res.status(error.statusCode || 500).json({ error: error?.message || 'Failed to save booking' });
  }
});

// Update a booking status (Accept, Reject, Complete)
app.put('/api/bookings/:id', authenticateToken, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    const userEmail = (req.user.email || '').trim().toLowerCase();
    const isAdmin = req.user.role === 'admin';
    const isStaff = req.user.role === 'staff' || req.user.role === 'expert';
    const isClient = booking.clientEmail?.trim().toLowerCase() === userEmail;

    if (isStaff && !isAdmin) {
      const bStylistEmail = (booking.stylistEmail || '').trim().toLowerCase();
      const ownsById = booking.stylistId && String(booking.stylistId) === String(req.user._id);
      const ownsByEmail = bStylistEmail && bStylistEmail === userEmail;
      const myFullName = `${req.user.firstname || ''} ${req.user.lastname || ''}`.trim().toLowerCase();
      const ownsByName =
        !booking.stylistId &&
        !bStylistEmail &&
        booking.stylist &&
        myFullName &&
        booking.stylist.trim().toLowerCase() === myFullName;
      if (!ownsById && !ownsByEmail && !ownsByName) {
        return res.status(403).json({ error: 'Access denied. You can only manage bookings assigned to you.' });
      }
    }

    if (!isAdmin && !isStaff && !isClient) {
      return res.status(403).json({ error: 'Unauthorized to update this booking' });
    }

    const rawStatus = typeof req.body === 'string' ? req.body : req.body.status;
    const allowedStatuses = ['pending', 'accepted', 'completed', 'cancelled', 'rejected'];
    if (rawStatus && !allowedStatuses.includes(rawStatus)) {
      return res.status(400).json({ error: 'Invalid booking status' });
    }

    // Clients are only allowed to cancel bookings
    if (isClient && !isAdmin && !isStaff && rawStatus && rawStatus !== 'cancelled') {
      return res.status(403).json({ error: 'Clients are only permitted to cancel bookings' });
    }

    // Guard: If status is already the requested status, return early (idempotency)
    if (rawStatus && booking.status === rawStatus) {
      return res.status(200).json(booking);
    }

    // Guard: Completed appointments cannot be cancelled or altered
    if (booking.status === 'completed') {
      if (rawStatus === 'cancelled' || rawStatus === 'rejected') {
        return res.status(400).json({ error: 'Completed appointments cannot be cancelled. Please contact Style Corner support.' });
      }
      return res.status(400).json({ error: 'This appointment has already been completed.' });
    }

    // Guard: Terminal statuses cannot transition again
    if (booking.status === 'cancelled' || booking.status === 'rejected') {
      return res.status(400).json({ error: `This appointment has already been ${booking.status}.` });
    }

    // Enforce strict ₦3,000 activation rule: unactivated experts CANNOT accept bookings
    if (isStaff && !isAdmin && (rawStatus === 'accepted' || rawStatus === 'confirmed')) {
      const hasPaidActivation =
        req.user.isActivated === true &&
        req.user.isVerified === true &&
        (req.user.manualAccessGranted === true ||
          req.user.activationAmount === undefined ||
          req.user.activationAmount === null ||
          Number(req.user.activationAmount) === 0 ||
          Number(req.user.activationAmount) >= 3000);
      if (!hasPaidActivation) {
        return res.status(403).json({
          error: 'Account activation required: please pay the ₦3,000 activation fee before accepting bookings.'
        });
      }
    }

    const updateObj = {};
    if (rawStatus) updateObj.status = rawStatus;

    // If expert accepts, record their name as staff who accepted
    if (isStaff && (updateObj.status === 'accepted' || updateObj.status === 'confirmed')) {
      updateObj.staff = `${req.user.firstname || ''} ${req.user.lastname || ''}`.trim() || req.user.email;
    }

    // If cancelling or rejecting a paid booking, update payment status to refunded
    const wasPaid = isBookingPaid(booking.paymentStatus);
    const isTerminating = rawStatus === 'cancelled' || rawStatus === 'rejected';
    if (isTerminating && wasPaid && booking.paymentStatus !== 'refunded') {
      updateObj.paymentStatus = 'refunded';
      updateObj.escrowStatus = 'refunded';
      updateObj.escrowRefundedAt = new Date();
    }

    // BUG FIX: pre-set escrowStatus=released BEFORE findOneAndUpdate fires (was set after, so never saved)
    if (rawStatus === 'completed' && booking.status !== 'completed' && wasPaid) {
      updateObj.escrowStatus = 'released';
      updateObj.escrowReleasedAt = new Date();
    }

    // Atomic state-transition guard: prevents concurrent duplicate payouts or duplicate refunds
    const transitionFilter = rawStatus
      ? { _id: req.params.id, status: booking.status, ...(isTerminating ? { paymentStatus: { $ne: 'refunded' } } : {}) }
      : { _id: req.params.id };

    const updated = await Booking.findOneAndUpdate(transitionFilter, { $set: updateObj }, { new: true });
    if (!updated) {
      const latest = await Booking.findById(req.params.id);
      if (!latest) return res.status(404).json({ error: 'Booking not found' });
      return res.status(409).json({ error: `Booking status already transitioned to "${latest.status}".` });
    }

    const newStatus = updateObj.status || updated.status;
    if (newStatus === 'confirmed' || newStatus === 'accepted') {
      if (updated.clientEmail) {
        await sendNotificationSafe(
          updated.clientEmail,
          "Booking Accepted! ✂️",
          `Hi ${updated.clientName || 'Client'},\n\nGreat news! Your booking for ${updated.service} with ${updated.stylist} on ${updated.date} at ${updated.time} has been ACCEPTED!\n\nWe look forward to giving you an exceptional experience!`,
          getBookingAcceptedEmail({
            ...(updated.toObject ? updated.toObject() : updated),
            stylistName: updated.stylist,
            serviceName: updated.service,
          })
        );
        await createInAppNotification({
          userEmail: updated.clientEmail,
          title: 'Booking Accepted! 🎉',
          message: `Your specialist ${updated.stylist} has accepted your booking for ${updated.service} on ${updated.date} at ${updated.time}.`,
          type: 'booking',
          bookingId: updated._id
        });
      }
    } else if (newStatus === 'completed' && booking.status !== 'completed') {
      // escrowStatus already committed above in updateObj — no need to re-set here
      // 1. Credit Expert's Atelier Wallet with earnings for rendered service (only once, strictly if client paid into escrow)
      if (wasPaid) {
        try {
          let expertUser = null;
          if (updated.stylistId) {
            expertUser = await User.findById(updated.stylistId);
          }
          if (!expertUser && updated.stylist) {
            expertUser = await User.findOne({
              $or: [
                { firstname: new RegExp('^' + escapeRegex(updated.stylist.trim().split(' ')[0]) + '$', 'i'), role: { $in: ['staff', 'expert'] } },
                { firstname: new RegExp(escapeRegex(updated.stylist), 'i'), role: { $in: ['staff', 'expert'] } },
                { email: updated.stylistEmail }
              ]
            });
          }

          if (expertUser) {
            const earningAmount = Number(updated.price) || 0;
            await User.findByIdAndUpdate(expertUser._id, { $inc: { walletBalance: earningAmount } });

            const txn = new Transaction({
              userId: expertUser._id,
              userEmail: expertUser.email,
              userName: `${expertUser.firstname} ${expertUser.lastname || ''}`.trim(),
              type: 'service_earning',
              amount: earningAmount,
              direction: 'credit',
              reference: `EARN-${Date.now()}-${String(updated._id).slice(-4)}`,
              status: 'success',
              description: `Earnings for completed appointment: ${updated.service} (${updated.clientName})`,
              metadata: { bookingId: updated._id }
            });
            await txn.save();

            await createInAppNotification({
              userEmail: expertUser.email,
              title: '💰 Service Earnings Credited!',
              message: `₦${earningAmount.toLocaleString()} credited to your Atelier Wallet for completing ${updated.service} with ${updated.clientName}.`,
              type: 'booking',
              bookingId: updated._id
            });

            await sendNotificationSafe(
              expertUser.email,
              `Service Earnings Credited: ₦${earningAmount.toLocaleString()} 💰`,
              `Hi ${expertUser.firstname},\n\nCongratulations on completing your styling session for ${updated.clientName} (${updated.service})!\n\nYour Atelier Wallet has been credited with ₦${earningAmount.toLocaleString()}.\nYou can view your balance and withdraw directly to your Nigerian bank account anytime from your Expert Dashboard.`
            );
          }
        } catch (earnErr) {
          console.error('Failed to credit expert wallet earnings:', earnErr);
        }
      } else {
        console.warn(`[ESCROW] Booking ${booking._id} marked completed but was unpaid; no escrow funds were deposited or released.`);
      }

      if (updated.clientEmail) {
        await sendNotificationSafe(
          updated.clientEmail,
          "Service Completed! ✨",
          `Hi ${updated.clientName || 'Client'},\n\nYour scheduled service (${updated.service}) has been completed. Thanks for choosing Style Corner!`
        );
        await createInAppNotification({
          userEmail: updated.clientEmail,
          title: 'Service Completed! ✨',
          message: `Your appointment for ${updated.service} with ${updated.stylist} is complete. Rate your experience on your dashboard!`,
          type: 'booking',
          bookingId: updated._id
        });
      }

      // Process Referral Reward for Referrer if this was Referee's first completed appointment
      try {
        const clientUser = await User.findOne({ email: new RegExp('^' + escapeRegex(updated.clientEmail) + '$', 'i') });
        if (clientUser && clientUser.referredBy) {
          const pendingRef = await Referral.findOne({
            referee: clientUser._id,
            status: 'pending',
            rewardCredited: false
          });

          if (pendingRef) {
            const rewardAmt = pendingRef.rewardAmount || 100;
            const referrerUser = await User.findById(pendingRef.referrer);

            if (referrerUser) {
              pendingRef.status = 'completed';
              pendingRef.rewardCredited = true;
              pendingRef.rewardCreditedAt = new Date();
              await pendingRef.save();

              await User.findByIdAndUpdate(referrerUser._id, {
                $inc: {
                  walletBalance: rewardAmt,
                  referralRewardsEarned: rewardAmt,
                  referralsCount: 1
                }
              });

              const refTxn = new Transaction({
                userId: referrerUser._id,
                userEmail: referrerUser.email,
                userName: `${referrerUser.firstname} ${referrerUser.lastname || ''}`.trim(),
                type: 'referral_bonus',
                amount: rewardAmt,
                direction: 'credit',
                reference: `REF-${Date.now()}-${String(clientUser._id).slice(-4)}`,
                status: 'success',
                description: `Referral Reward Bonus for inviting ${clientUser.firstname}`,
                metadata: { refereeId: clientUser._id, bookingId: updated._id }
              });
              await refTxn.save();

              await createInAppNotification({
                userEmail: referrerUser.email,
                title: '🎁 ₦100 Referral Reward Credited!',
                message: `Congratulations! Your invited friend ${clientUser.firstname} completed their first appointment. ₦${rewardAmt.toLocaleString()} has been credited to your Atelier Wallet!`,
                type: 'wallet'
              });

              await sendNotificationSafe(
                referrerUser.email,
                `🎁 ₦100 Referral Reward Credited!`,
                `Hi ${referrerUser.firstname},\n\nGreat news! Your friend ${clientUser.firstname} just completed their first styling appointment on Style Corner.\n\nYour reward of ₦${rewardAmt.toLocaleString()} has been credited to your Atelier Wallet balance.\n\nKeep sharing your unique referral link to earn more rewards!`
              );
            }
          }
        }
      } catch (refRewardErr) {
        console.error('Failed to process referral reward:', refRewardErr);
      }
    } else if (isTerminating && booking.status !== 'cancelled' && booking.status !== 'rejected') {
      // Auto-refund client wallet if the booking was already paid for (and not already refunded)
      if (wasPaid && booking.paymentStatus !== 'refunded') {
        try {
          const clientUser = await User.findOne({ email: new RegExp('^' + escapeRegex(booking.clientEmail) + '$', 'i') });
          if (clientUser) {
            const refundAmount = Number(booking.price) || 0;
            if (refundAmount > 0) {
              // Atomic wallet credit — use $inc to avoid overwrite race condition
              const updatedClient = await User.findByIdAndUpdate(
                clientUser._id,
                { $inc: { walletBalance: refundAmount } },
                { new: true }
              );
              const newClientBalance = updatedClient?.walletBalance ?? 0;
              console.log(`[REFUND] ₦${refundAmount} refunded to ${clientUser.email}. New balance: ₦${newClientBalance}`);

              const refundTxn = new Transaction({
                userId: clientUser._id,
                userEmail: clientUser.email,
                userName: `${clientUser.firstname} ${clientUser.lastname || ''}`.trim(),
                type: 'wallet_refund',
                amount: refundAmount,
                direction: 'credit',
                reference: `RFD-${Date.now()}-${String(booking._id).slice(-4)}`,
                status: 'success',
                description: `Refund for ${newStatus} booking: ${booking.service} with ${booking.stylist}`,
                metadata: { bookingId: booking._id }
              });
              await refundTxn.save();

              await createInAppNotification({
                userEmail: clientUser.email,
                title: '💰 Booking Refund Credited!',
                message: `₦${refundAmount.toLocaleString()} has been refunded to your Atelier Wallet. Your ${newStatus} booking (${booking.service}) refund is complete. New balance: ₦${newClientBalance.toLocaleString()}.`,
                type: 'booking',
                bookingId: booking._id
              });
            }
          } else {
            console.warn(`[REFUND WARNING] Could not find client user for email: ${booking.clientEmail} — refund not credited.`);
          }
        } catch (refundErr) {
          console.error('Failed to refund client wallet on cancellation/rejection:', refundErr);
        }
      }

      if (updated.clientEmail) {
        const refundNote = wasPaid ? `\n\n💰 An automatic refund of ₦${Number(booking.price || 0).toLocaleString()} has been credited to your Atelier Wallet for immediate use.` : '';
        await sendNotificationSafe(
          updated.clientEmail,
          newStatus === 'cancelled' ? "Booking Cancelled" : "Booking Request Update",
          `Hi ${updated.clientName || 'Client'},\n\nYour appointment for ${updated.service} with ${updated.stylist} on ${updated.date} at ${updated.time} has been ${newStatus}.${refundNote}\n\nPlease visit Style Corner to select another time or specialist.`
        );
        await createInAppNotification({
          userEmail: updated.clientEmail,
          title: newStatus === 'cancelled' ? 'Booking Cancelled' : 'Booking Request Declined',
          message: `Your booking for ${updated.service} with ${updated.stylist} was ${newStatus}.${wasPaid ? ' ₦' + Number(booking.price || 0).toLocaleString() + ' refunded to wallet.' : ''}`,
          type: 'booking',
          bookingId: updated._id
        });
      }
    }
    res.status(200).json(freshOrder);
  } catch (error) {
    console.error('Failed to update booking status:', error);
    res.status(500).json({ error: 'Failed to update booking' });
  }
});

// Verify client check-in via 6-character code or booking ID
app.post('/api/bookings/verify-checkin', authenticateToken, async (req, res) => {
  try {
    const { code, bookingId } = req.body;
    let query = {};
    if (code && typeof code === 'string') {
      const cleanCode = code.trim().toUpperCase();
      query = { checkInCode: cleanCode };
    } else if (bookingId) {
      query = { _id: bookingId };
    } else {
      return res.status(400).json({ error: 'Please provide a valid Check-In Code or Booking ID.' });
    }

    const booking = await Booking.findOne(query);
    if (!booking) {
      return res.status(404).json({ error: 'No booking found matching this Check-In Code.' });
    }

    const userEmail = (req.user.email || '').trim().toLowerCase();
    const isAdmin = req.user.role === 'admin';
    const isStaff = req.user.role === 'staff' || req.user.role === 'expert';
    const isClient = (booking.clientEmail || '').trim().toLowerCase() === userEmail;

    let isAssignedStaff = false;
    if (isStaff && !isAdmin) {
      const bStylistEmail = (booking.stylistEmail || '').trim().toLowerCase();
      const ownsById = booking.stylistId && String(booking.stylistId) === String(req.user._id);
      const ownsByEmail = bStylistEmail && bStylistEmail === userEmail;
      const myFullName = `${req.user.firstname || ''} ${req.user.lastname || ''}`.trim().toLowerCase();
      const ownsByName = !booking.stylistId && !bStylistEmail && booking.stylist && myFullName && booking.stylist.trim().toLowerCase() === myFullName;
      isAssignedStaff = Boolean(ownsById || ownsByEmail || ownsByName);
    }

    if (!isAdmin && !isAssignedStaff && !isClient) {
      return res.status(403).json({ error: 'You are not authorized to check in for this appointment.' });
    }

    if (!isBookingPaid(booking.paymentStatus)) {
      return res.status(400).json({ error: 'This appointment has not been paid for yet. Please complete payment before checking in.' });
    }

    booking.checkInStatus = 'checked_in';
    booking.checkedInAt = new Date();
    if (booking.status === 'pending') {
      booking.status = 'accepted';
    }
    const updated = await booking.save();

    await createInAppNotification({
      userEmail: updated.clientEmail,
      title: 'Checked In at Style Corner! ✂️',
      message: `Your check-in for ${updated.service} with ${updated.stylist} is verified. Your specialist has been notified.`,
      type: 'booking',
      bookingId: updated._id
    });

    if (updated.stylistEmail) {
      await createInAppNotification({
        userEmail: updated.stylistEmail,
        title: 'Client Checked In! 💈',
        message: `${updated.clientName} has checked in for ${updated.service} (${updated.time}).`,
        type: 'booking',
        bookingId: updated._id
      });
    }

    res.status(200).json({
      success: true,
      message: `Check-in confirmed for ${updated.clientName}!`,
      booking: updated
    });
  } catch (error) {
    console.error('Verify check-in error:', error);
    res.status(500).json({ error: 'Failed to verify check-in.' });
  }
});

// Single booking direct check-in
app.post('/api/bookings/:id/check-in', authenticateToken, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found.' });
    }

    const userEmail = (req.user.email || '').trim().toLowerCase();
    const isAdmin = req.user.role === 'admin';
    const isStaff = req.user.role === 'staff' || req.user.role === 'expert';
    const isClient = (booking.clientEmail || '').trim().toLowerCase() === userEmail;

    let isAssignedStaff = false;
    if (isStaff && !isAdmin) {
      const bStylistEmail = (booking.stylistEmail || '').trim().toLowerCase();
      const ownsById = booking.stylistId && String(booking.stylistId) === String(req.user._id);
      const ownsByEmail = bStylistEmail && bStylistEmail === userEmail;
      const myFullName = `${req.user.firstname || ''} ${req.user.lastname || ''}`.trim().toLowerCase();
      const ownsByName = !booking.stylistId && !bStylistEmail && booking.stylist && myFullName && booking.stylist.trim().toLowerCase() === myFullName;
      isAssignedStaff = Boolean(ownsById || ownsByEmail || ownsByName);
    }

    if (!isAdmin && !isAssignedStaff && !isClient) {
      return res.status(403).json({ error: 'You are not authorized to check in for this appointment.' });
    }

    if (!isBookingPaid(booking.paymentStatus)) {
      return res.status(400).json({ error: 'This appointment has not been paid for yet. Please complete payment before checking in.' });
    }

    if (booking.checkInStatus === 'checked_in') {
      return res.status(200).json({ success: true, message: 'Already checked in', booking });
    }

    booking.checkInStatus = 'checked_in';
    booking.checkedInAt = new Date();
    if (booking.status === 'pending') {
      booking.status = 'accepted';
    }
    const updated = await booking.save();

    await createInAppNotification({
      userEmail: updated.clientEmail,
      title: 'Checked In at Style Corner! ✂️',
      message: `Your check-in for ${updated.service} with ${updated.stylist} is confirmed. Enjoy your bespoke styling session!`,
      type: 'booking',
      bookingId: updated._id
    });

    if (updated.stylistEmail) {
      await createInAppNotification({
        userEmail: updated.stylistEmail,
        title: 'Client Checked In! 💈',
        message: `${updated.clientName} has checked in for ${updated.service} (${updated.time}).`,
        type: 'booking',
        bookingId: updated._id
      });
    }

    res.status(200).json({ success: true, booking: updated });
  } catch (error) {
    console.error('Direct check-in error:', error);
    res.status(500).json({ error: 'Failed to complete check-in.' });
  }
});

// Reschedule an active booking (Client or Admin) cleanly with conflict & terminal guards
app.put('/api/bookings/:id/reschedule', authenticateToken, async (req, res) => {
  try {
    const { date, time } = req.body || {};
    const newDate = String(date || '').trim();
    const newTime = String(time || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(newDate) || !newTime) {
      return res.status(400).json({ error: 'Please select a valid date (YYYY-MM-DD) and time slot.' });
    }

    const todayStr = new Date().toISOString().split('T')[0];
    if (newDate < todayStr) {
      return res.status(400).json({ error: 'Rescheduled date cannot be in the past.' });
    }

    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found.' });
    }

    const callerEmail = (req.user.email || '').trim().toLowerCase();
    const isAdmin = req.user.role === 'admin';
    const isClientOwner = (booking.clientEmail || '').trim().toLowerCase() === callerEmail;
    if (!isAdmin && !isClientOwner) {
      return res.status(403).json({ error: 'You can only reschedule your own bookings.' });
    }

    const currentStatus = String(booking.status || '').toLowerCase();
    if (['completed', 'cancelled', 'rejected'].includes(currentStatus)) {
      return res.status(400).json({ error: `Cannot reschedule a ${currentStatus} booking.` });
    }

    if (booking.date === newDate && booking.time === newTime) {
      return res.status(200).json({ message: 'Appointment is already on that slot.', booking });
    }

    // Prevent double-booking the same specialist at the new date & time
    const conflictFilter = {
      _id: { $ne: booking._id },
      date: newDate,
      time: newTime,
      status: { $in: ['pending', 'accepted', 'confirmed'] },
      ...(booking.stylistId ? { stylistId: booking.stylistId } : { stylist: booking.stylist }),
    };
    const conflict = await Booking.findOne(conflictFilter).lean();
    if (conflict) {
      return res.status(409).json({
        error: `${booking.stylist || 'Your specialist'} is already booked on ${newDate} at ${newTime}. Please choose another slot.`,
      });
    }

    const oldDate = booking.date;
    const oldTime = booking.time;
    booking.date = newDate;
    booking.time = newTime;
    booking.reminderSent = false;
    booking.messages.push({
      sender: 'StyleCorner Concierge',
      senderRole: 'system',
      text: `${booking.clientName || 'Client'} rescheduled appointment from ${oldDate} (${oldTime}) to ${newDate} at ${newTime}.`,
    });
    await booking.save();

    if (booking.clientEmail) {
      await createInAppNotification({
        userEmail: booking.clientEmail,
        title: 'Appointment Rescheduled 📅',
        message: `Your ${booking.service} with ${booking.stylist} has moved to ${newDate} at ${newTime}.`,
        type: 'booking',
        bookingId: booking._id,
      }).catch(() => {});
    }

    const expertEmail = booking.stylistEmail;
    if (expertEmail) {
      await createInAppNotification({
        userEmail: expertEmail,
        title: 'Client Rescheduled Booking 📅',
        message: `${booking.clientName} moved ${booking.service} from ${oldDate} (${oldTime}) to ${newDate} at ${newTime}.`,
        type: 'booking',
        bookingId: booking._id,
      }).catch(() => {});

      await sendNotificationSafe(
        expertEmail,
        `Booking Rescheduled by ${booking.clientName} 📅`,
        `Hi ${booking.stylist || 'Specialist'},\n\n${booking.clientName} has rescheduled their booking for ${booking.service}.\n\n- Previous Slot: ${oldDate} at ${oldTime}\n- New Slot: ${newDate} at ${newTime}\n\nPlease check your Expert Dashboard if you need to adjust or message the client.\n\nWarm regards,\nStyleCorner Atelier`
      ).catch(() => {});
    }

    res.status(200).json({
      message: `Booking rescheduled to ${newDate} at ${newTime}!`,
      booking,
    });
  } catch (error) {
    console.error('Reschedule booking error:', error);
    res.status(500).json({ error: 'Failed to reschedule booking' });
  }
});

// Download RFC-5545 iCalendar (.ics) file for an appointment
app.get('/api/bookings/:id/calendar.ics', async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).send('Booking not found');
    }

    const dateStr = booking.date || '';
    const timeStr = booking.time || '10:00 AM';
    
    let startIso = new Date();
    try {
      const parts = dateStr.split('-');
      if (parts.length === 3) {
        const year = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10) - 1;
        const day = parseInt(parts[2], 10);
        
        let hours = 10;
        let mins = 0;
        const timeMatch = timeStr.match(/(\d+):(\d+)\s*(AM|PM)?/i);
        if (timeMatch) {
          hours = parseInt(timeMatch[1], 10);
          mins = parseInt(timeMatch[2], 10);
          const meridian = timeMatch[3];
          if (meridian) {
            if (meridian.toUpperCase() === 'PM' && hours < 12) hours += 12;
            if (meridian.toUpperCase() === 'AM' && hours === 12) hours = 0;
          }
        }
        startIso = new Date(Date.UTC(year, month, day, hours, mins, 0));
      }
    } catch (_) {}

    const endIso = new Date(startIso.getTime() + 60 * 60 * 1000);
    
    const formatIcsDate = (d) => {
      return d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    };

    const dtStart = formatIcsDate(startIso);
    const dtEnd = formatIcsDate(endIso);
    const dtStamp = formatIcsDate(new Date());
    const uid = `booking-${booking._id}@stylecorner.world`;
    const summary = `Style Corner: ${booking.service} with ${booking.stylist}`;
    const description = `Bespoke Grooming & Atelier Session at Style Corner.\\n\\nSpecialist: ${booking.stylist}\\nService: ${booking.service}\\nPass Code: ${booking.checkInCode || 'SC-PASS'}\\nClient: ${booking.clientName}\\nLocation: ${booking.location || 'Style Corner Atelier'}\\n\\nManage appointment: https://www.stylecorner.world/customer-dashboard`;
    const location = (booking.location || 'Style Corner Atelier').replace(/,/g, '\\,');

    const icsContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Style Corner Atelier//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      `SUMMARY:${summary}`,
      `DESCRIPTION:${description}`,
      `LOCATION:${location}`,
      'STATUS:CONFIRMED',
      'BEGIN:VALARM',
      'TRIGGER:-PT2H',
      'ACTION:DISPLAY',
      'DESCRIPTION:Reminder: Style Corner appointment in 2 hours',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');

    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="stylecorner-appointment-${booking.checkInCode || booking._id}.ics"`);
    res.send(icsContent);
  } catch (error) {
    console.error('ICS generator error:', error);
    res.status(500).send('Failed to generate calendar file');
  }
});

// Clear all booking history for logged in user
app.delete('/api/bookings/clear-history', authenticateToken, async (req, res) => {
  try {
    let query = {};
    if (req.user.role === 'customer') {
      const userEmail = (req.user.email || '').trim();
      query = { clientEmail: new RegExp('^' + userEmail + '$', 'i') };
    } else if (req.user.role === 'staff') {
      const staffName = (req.user.firstname || '').trim();
      query = {
        $or: [
          { stylist: new RegExp(staffName, 'i') },
          { staff: new RegExp(staffName, 'i') },
          { clientEmail: new RegExp('^' + (req.user.email || '').trim() + '$', 'i') }
        ]
      };
    }
    const result = await Booking.deleteMany(query);
    res.status(200).json({ message: 'Booking history cleared successfully', deletedCount: result.deletedCount });
  } catch (error) {
    console.error('Failed to clear booking history:', error);
    res.status(500).json({ error: 'Failed to clear booking history' });
  }
});

// Delete a booking by ID
app.delete('/api/bookings/:id', authenticateToken, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found' });
    const userEmail = (req.user.email || '').trim().toLowerCase();
    const isOwner = booking.clientEmail?.trim().toLowerCase() === userEmail;
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ error: 'You can only delete your own bookings.' });
    }
    await Booking.findByIdAndDelete(req.params.id);
    res.status(200).json({ message: 'Booking deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete booking' });
  }
});

// ── Automated Appointment Day Reminder Function ──
const checkAndSendDayReminders = async () => {
  try {
    const todayStr = new Date().toISOString().split('T')[0];
    const bookingsToday = await Booking.find({
      status: { $in: ['accepted', 'pending'] },
      reminderSent: { $ne: true }
    });

    for (const b of bookingsToday) {
      if (b.date && b.date.includes(todayStr)) {
        // 1. Send reminder to Customer
        await sendNotificationSafe(
          b.clientEmail,
          "Reminder: Your Style Session is Today! ✂️",
          `Hi ${b.clientName},\n\nThis is a friendly reminder from Style Corner that your styling visit for ${b.service} is scheduled for TODAY at ${b.time}.\n\nLocation: 12 Style Lane, Fashion District.\nWe look forward to giving you an exceptional experience!`
        );

        // 2. Send reminder to Expert / Technician
        if (b.stylist && b.stylist !== 'Any Specialist') {
          const staffUser = await User.findOne({ firstname: new RegExp(b.stylist, 'i'), role: 'staff' });
          if (staffUser && staffUser.email) {
            await sendNotificationSafe(
              staffUser.email,
              `Reminder: Client Appointment Today - ${b.clientName}`,
              `Hi ${staffUser.firstname},\n\nYou have an upcoming appointment scheduled for TODAY at ${b.time} with ${b.clientName} for ${b.service}. Please be ready!`
            );
          }
        }

        // Mark as reminded
        b.reminderSent = true;
        await b.save();
        console.log(`✅ Appointment reminder sent for ${b.clientName} (${b.service})`);
      }
    }
  } catch (err) {
    console.error('Error running appointment day reminders:', err);
  }
};

// Endpoint to manually or externally trigger day reminders + CORA 3-day renewal reminders
app.get('/api/cron/send-reminders', authenticateAdmin, async (req, res) => {
  await Promise.all([checkAndSendDayReminders(), checkAndSendCoraRenewalReminders()]);
  res.status(200).json({ message: 'Appointment & CORA renewal reminders checked and sent.' });
});

// Run reminder sweeps every hour
setInterval(() => {
  checkAndSendDayReminders();
  checkAndSendCoraRenewalReminders();
}, 60 * 60 * 1000);

// Get all orders (Strictly Isolated by Role & PAID orders only)
app.get('/api/orders', authenticateToken, async (req, res) => {
  try {
    const paidFilter = { paymentStatus: { $in: ['paid_wallet', 'paid_paystack', 'paid'] } };
    let query = {};
    if (req.user.role === 'customer') {
      const userEmail = (req.user.email || '').trim();
      query = {
        $and: [
          { email: new RegExp('^' + escapeRegex(userEmail) + '$', 'i') },
          paidFilter
        ]
      };
    } else if (req.user.role === 'vendor') {
      // Store Vendors ONLY see paid store orders for THEIR own products
      query = {
        $and: [
          { orderChannel: 'store', sellerType: 'vendor', vendorId: req.user._id },
          paidFilter
        ]
      };
    } else if (req.user.role === 'food_vendor') {
      // Food Vendors ONLY see paid food/snack orders for THEIR own kitchen menu
      query = {
        $and: [
          { orderChannel: 'food', sellerType: 'food_vendor', vendorId: req.user._id },
          paidFilter
        ]
      };
    } else if (req.user.role === 'staff' || req.user.role === 'expert') {
      // Experts/Staff only manage appointments/bookings
      return res.status(200).json([]);
    } else if (req.user.role === 'admin') {
      query = paidFilter; // Admin sees paid orders (UI separates Official Store vs Vendor Oversight)
    } else {
      return res.status(200).json([]);
    }
    const orders = await Order.find(query).sort({ createdAt: -1 }).lean();
    res.status(200).json(orders);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

// Get single order by ID or Tracking Number (Authenticated + Strictly Owned)
app.get('/api/orders/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    let order = null;
    if (mongoose.Types.ObjectId.isValid(id)) {
      order = await Order.findById(id).lean();
    }
    if (!order) {
      order = await Order.findOne({ 
        $or: [
          { trackingNumber: id },
          { trackingNumber: new RegExp('^' + escapeRegex(id) + '$', 'i') }
        ] 
      }).lean();
    }
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const userEmail = (req.user.email || '').trim().toLowerCase();
    const isBuyer = (order.email || '').trim().toLowerCase() === userEmail;
    const isOwningVendor =
      (req.user.role === 'vendor' || req.user.role === 'food_vendor') &&
      order.vendorId &&
      String(order.vendorId) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';
    if (!isBuyer && !isOwningVendor && !isAdmin) {
      return res.status(403).json({ error: 'Access denied to this order.' });
    }

    res.status(200).json(order);
  } catch (error) {
    console.error('Error fetching order by ID:', error);
    res.status(500).json({ error: 'Failed to fetch order details' });
  }
});

// Create a new order (Restricted — real orders must pass through Wallet or Paystack checkout)
app.post('/api/orders', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Orders must be completed through Wallet or Paystack checkout.' });
    }
    if (!isBookingPaid(req.body?.paymentStatus)) {
      return res.status(400).json({ error: 'Payment must be completed before placing a store order.' });
    }
    const savedOrder = await createPaidOrderRecord(
      req.body,
      req.user,
      req.body.paymentStatus,
      req.body.paymentMethod || 'paystack',
      req.body.paymentRef || ''
    );
    res.status(201).json(savedOrder);
  } catch (error) {
    console.error('Order creation error:', error);
    res.status(500).json({ error: 'Failed to save order' });
  }
});

// Shared helper: assert strict order ownership + ₦4,000 activation gate (no Admin/Vendor/Food crossing!)
function authorizeOrderHandler(order, user) {
  if (!order || !user) return { ok: false, status: 403, error: 'Unauthorized order access.' };
  const sellerType = order.sellerType || (order.orderChannel === 'food' ? 'food_vendor' : 'admin');

  if (user.role === 'admin') {
    if (sellerType !== 'admin' && order.vendorId) {
      return {
        ok: false,
        status: 403,
        error: `Strict Separation: This order belongs to ${order.vendorName || 'a Vendor'} (${sellerType === 'food_vendor' ? 'Food Vendor' : 'Store Vendor'}) and must be handled in their dashboard.`
      };
    }
    return { ok: true, handlerRole: 'admin' };
  }

  if (user.role === 'vendor') {
    if (!isVendorActivatedUser(user)) {
      return { ok: false, status: 403, error: 'Account activation required: please pay the ₦4,000 vendor activation fee first.' };
    }
    if (order.orderChannel !== 'store' || sellerType !== 'vendor' || String(order.vendorId) !== String(user._id)) {
      return { ok: false, status: 403, error: 'Access denied. You can only manage your own Store Vendor orders.' };
    }
    return { ok: true, handlerRole: 'vendor' };
  }

  if (user.role === 'food_vendor') {
    if (!isVendorActivatedUser(user)) {
      return { ok: false, status: 403, error: 'Account activation required: please pay the ₦4,000 vendor activation fee first.' };
    }
    if (order.orderChannel !== 'food' || sellerType !== 'food_vendor' || String(order.vendorId) !== String(user._id)) {
      return { ok: false, status: 403, error: 'Access denied. You can only manage your own Food Vendor orders.' };
    }
    return { ok: true, handlerRole: 'food_vendor' };
  }

  return { ok: false, status: 403, error: 'Access denied. Only the assigned seller can manage this order.' };
}

async function releaseVendorOrderPayoutIfDelivered(order, nextStatus, nextTracking) {
  const sLower = String(nextStatus || '').toLowerCase();
  const tLower = String(nextTracking || '').toLowerCase();
  const isDelivered = sLower === 'delivered' || sLower === 'completed' || tLower === 'delivered';
  if (!isDelivered || !order.vendorId || order.escrowReleased) return;
  if (order.sellerType !== 'vendor' && order.sellerType !== 'food_vendor') return;

  // Atomic check-and-set so wallet payout cannot fire twice
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, escrowReleased: { $ne: true } },
    { $set: { escrowReleased: true, escrowStatus: 'released', escrowReleasedAt: new Date() } },
    { new: true }
  );
  if (!claimed) return;

  const payoutAmount = Number(order.totalPrice ?? order.price ?? 0);
  if (payoutAmount <= 0) return;

  const vendorUser = await User.findByIdAndUpdate(
    order.vendorId,
    { $inc: { walletBalance: payoutAmount } },
    { new: true }
  );
  if (vendorUser) {
    const shortId = String(order._id).slice(-6).toUpperCase();
    await Transaction.create({
      userId: vendorUser._id,
      userEmail: vendorUser.email,
      userName: vendorUser.businessName || `${vendorUser.firstname || ''} ${vendorUser.lastname || ''}`.trim(),
      type: 'order_payout',
      amount: payoutAmount,
      direction: 'credit',
      reference: `VND-PAY-${shortId}-${Date.now()}`,
      status: 'success',
      description: `Payout released for delivered ${order.orderChannel === 'food' ? 'Food' : 'Store'} Order #${shortId}`,
      metadata: { orderId: order._id }
    }).catch(() => {});

    await createInAppNotification({
      userEmail: vendorUser.email,
      title: `💰 Order #${shortId} Payout Credited!`,
      message: `₦${payoutAmount.toLocaleString()} added to your wallet after delivery confirmation.`,
      type: 'order',
      orderId: order._id
    });
  }
}

// Update an order status (Strictly Admin for Admin orders, Vendor for Vendor orders, Food Vendor for Food orders)
app.put('/api/orders/:id', authenticateToken, async (req, res) => {
  try {
    const existing = await Order.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Order not found' });
    }
    const authCheck = authorizeOrderHandler(existing, req.user);
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({ error: authCheck.error });
    }

    const updateObj = typeof req.body === 'string' ? { status: req.body } : { ...req.body };
    delete updateObj.vendorId;
    delete updateObj.sellerType;
    delete updateObj.orderChannel;
    delete updateObj.escrowReleased;

    const updated = await Order.findByIdAndUpdate(req.params.id, { $set: updateObj }, { new: true });
    if (!updated) {
      return res.status(404).json({ error: 'Order not found' });
    }

    await releaseVendorOrderPayoutIfDelivered(updated, updated.status, updated.trackingStatus);
    const freshOrder = (await Order.findById(updated._id).lean()) || updated;

    const newStatus = updateObj.status || updated.status;
    if (updated.email) {
      await createInAppNotification({
        userEmail: updated.email,
        title: `Order Status: ${String(newStatus).toUpperCase()} 🚚`,
        message: `Order #${updated._id.toString().slice(-6).toUpperCase()} status changed to ${newStatus}`,
        type: 'order',
        orderId: updated._id
      });
    }

    if (newStatus === 'shipped' || newStatus === 'delivered' || newStatus === 'preparing' || newStatus === 'ready') {
      const recipient = updated.email || updated.customerInfo?.email;
      if (recipient) {
        const itemNames = Array.isArray(updated.items) && updated.items.length > 0
          ? updated.items.map(i => i.title || i.name).join(', ')
          : (updated.item || updated.items || 'your order items');
        await sendNotificationSafe(
          recipient,
          `Order #${updated._id.toString().slice(-6).toUpperCase()} Update: ${String(newStatus).toUpperCase()}`,
          `Good news! Your order #${updated._id} from ${updated.vendorName || 'StyleCorner'} for ${itemNames} is now "${newStatus}" (Address: ${updated.address || 'your address'}).`
        );
      }
    }
    res.status(200).json(freshOrder);
  } catch (error) {
    console.error('Failed to update order status:', error);
    res.status(500).json({ error: 'Failed to update order' });
  }
});

// Update Order Tracking (Strictly assigned seller: Admin / Vendor / Food Vendor)
app.put('/api/orders/:id/tracking', authenticateToken, async (req, res) => {
  try {
    const existing = await Order.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Order not found' });

    const authCheck = authorizeOrderHandler(existing, req.user);
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({ error: authCheck.error });
    }

    const { trackingStatus, trackingNumber, estimatedDelivery, status } = req.body;
    const updateFields = {};
    if (trackingStatus !== undefined) updateFields.trackingStatus = trackingStatus;
    if (trackingNumber !== undefined) updateFields.trackingNumber = trackingNumber;
    if (estimatedDelivery !== undefined) updateFields.estimatedDelivery = estimatedDelivery;
    if (status !== undefined) updateFields.status = status;

    const updatedOrder = await Order.findByIdAndUpdate(
      req.params.id,
      { $set: updateFields },
      { new: true }
    );

    if (!updatedOrder) return res.status(404).json({ error: 'Order not found' });

    await releaseVendorOrderPayoutIfDelivered(updatedOrder, updatedOrder.status, updatedOrder.trackingStatus);
    const freshTrackingOrder = (await Order.findById(updatedOrder._id).lean()) || updatedOrder;

    // Send notification to customer if tracking status changes
    if (trackingStatus && updatedOrder.email) {
      await createInAppNotification({
        userEmail: updatedOrder.email,
        title: `Order Tracking Update 🚚`,
        message: `Order #${updatedOrder._id.toString().slice(-6).toUpperCase()} (${updatedOrder.vendorName || 'StyleCorner'}) is now ${trackingStatus}.`,
        type: 'order',
        orderId: updatedOrder._id
      });

      await sendNotificationSafe(
        updatedOrder.email,
        `Order Tracking Update: Order #${updatedOrder._id.toString().slice(-6).toUpperCase()}`,
        `Hi ${updatedOrder.name || 'Customer'},\n\nYour order #${updatedOrder._id} from ${updatedOrder.vendorName || 'StyleCorner'} tracking status has been updated to: ${trackingStatus}.\n\nEstimated Delivery: ${updatedOrder.estimatedDelivery || 'Pending updates'}\nTracking Number: ${updatedOrder.trackingNumber || 'N/A'}`
      );
    }

    res.status(200).json(freshTrackingOrder);
  } catch (error) {
    console.error('Failed to update tracking info:', error);
    res.status(500).json({ error: 'Failed to update tracking information' });
  }
});

// Customer confirms receipt/delivery of a paid Vendor or Food Vendor order — releases escrow payout to that vendor's wallet
app.put('/api/orders/:id/confirm-delivery', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'customer') {
      return res.status(403).json({ error: 'Only Customer accounts can confirm order delivery.' });
    }
    const existing = await Order.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Order not found' });

    const orderEmail = (existing.email || '').trim().toLowerCase();
    const userEmail = (req.user.email || '').trim().toLowerCase();
    if (orderEmail !== userEmail) {
      return res.status(403).json({ error: 'You can only confirm delivery for your own orders.' });
    }

    const isVendorOrder = existing.sellerType === 'vendor' || existing.sellerType === 'food_vendor';
    const curTrack = (existing.trackingStatus || existing.status || '').toLowerCase();
    const isAdminDispatched = ['in transit', 'out for delivery', 'shipped', 'delivered'].includes(curTrack);
    if (!isVendorOrder && !isAdminDispatched) {
      return res.status(400).json({ error: 'Official store orders can be confirmed once dispatched/in transit.' });
    }

    const updated = await Order.findByIdAndUpdate(
      req.params.id,
      { $set: { status: 'delivered', trackingStatus: 'Delivered' } },
      { new: true }
    );
    await releaseVendorOrderPayoutIfDelivered(updated, 'delivered', 'Delivered');
    const refreshed = await Order.findById(req.params.id).lean();
    res.status(200).json(refreshed || updated);
  } catch (error) {
    console.error('Confirm delivery error:', error);
    res.status(500).json({ error: 'Failed to confirm order delivery' });
  }
});

// Delete an order (Customer only — only if not yet shipped)
app.delete('/api/orders/:id', authenticateToken, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found' });

    // Only the customer who placed the order can delete it
    const orderEmail = (order.email || '').trim().toLowerCase();
    const userEmail = (req.user.email || '').trim().toLowerCase();
    if (orderEmail !== userEmail) {
      return res.status(403).json({ error: 'You can only delete your own orders.' });
    }

    // Block deletion if already shipped/delivered
    const lockedStatuses = ['shipped', 'out for delivery', 'delivered'];
    const currentStatus = (order.trackingStatus || order.status || '').toLowerCase();
    if (lockedStatuses.includes(currentStatus)) {
      return res.status(400).json({ error: 'This order has already shipped and cannot be deleted.' });
    }

    await Order.findByIdAndDelete(req.params.id);
    res.status(200).json({ message: 'Order deleted successfully.' });
  } catch (error) {
    console.error('Failed to delete order:', error);
    res.status(500).json({ error: 'Failed to delete order' });
  }
});

// Add a message to an Order conversation (Strict Customer <-> Assigned Seller communication)
app.post('/api/orders/:id/messages', authenticateToken, async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ error: 'Message content is required.' });
    }

    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found' });

    const userEmail = (req.user.email || '').trim().toLowerCase();
    const isBuyer = req.user.role === 'customer' && (order.email || '').trim().toLowerCase() === userEmail;
    const isOwningVendor =
      (req.user.role === 'vendor' || req.user.role === 'food_vendor') &&
      order.vendorId &&
      String(order.vendorId) === String(req.user._id);
    const isOrderAdmin = req.user.role === 'admin' && ((order.sellerType || 'admin') === 'admin' || !order.vendorId);

    if (!isBuyer && !isOwningVendor && !isOrderAdmin) {
      return res.status(403).json({ error: 'Access denied to this order message thread.' });
    }

    const senderRoleLabel = isOwningVendor
      ? (req.user.role === 'food_vendor' ? 'food_vendor' : 'vendor')
      : isOrderAdmin
      ? 'admin'
      : 'customer';

    const senderDisplay = isOwningVendor
      ? (req.user.businessName || `${req.user.firstname || ''} ${req.user.lastname || ''}`.trim() || req.user.email)
      : (`${req.user.firstname || ''} ${req.user.lastname || ''}`.trim() || req.user.email);

    const newMessage = {
      sender: senderDisplay,
      senderRole: senderRoleLabel,
      text: text.trim(),
      createdAt: new Date()
    };

    order.messages.push(newMessage);
    await order.save();

    const shortId = order._id.toString().slice(-6).toUpperCase();
    if (isOwningVendor || isOrderAdmin) {
      await createInAppNotification({
        userEmail: order.email,
        title: `${isOwningVendor ? senderDisplay : 'Admin'} Replied on Order #${shortId} 💬`,
        message: `${senderDisplay}: "${text.trim()}"`,
        type: 'message',
        orderId: order._id
      });
      await sendNotificationSafe(
        order.email,
        `Update on Order #${shortId}`,
        `${senderDisplay} sent you a message:\n\n"${newMessage.text}"\n\nLog in to your Style Corner dashboard to view and reply.`
      );
    } else if (order.vendorId && (order.sellerType === 'vendor' || order.sellerType === 'food_vendor')) {
      const sellerUser = await User.findById(order.vendorId).select('email').lean();
      if (sellerUser?.email) {
        await createInAppNotification({
          userEmail: sellerUser.email,
          title: `Customer Message on Order #${shortId} 💬`,
          message: `${newMessage.sender}: "${text.trim()}"`,
          type: 'message',
          orderId: order._id
        });
        await sendNotificationSafe(
          sellerUser.email,
          `New Customer Message on Order #${shortId}`,
          `New message from ${newMessage.sender}:\n\n"${newMessage.text}"\n\nLog in to your dashboard to reply.`
        );
      }
    } else {
      await createInAppNotification({
        userEmail: 'admin@stylecorner.com',
        title: `Customer Message on Order #${shortId} 💬`,
        message: `${newMessage.sender}: "${text.trim()}"`,
        type: 'message',
        orderId: order._id
      });
      const adminEmail = process.env.ADMIN_EMAIL || process.env.EMAIL_USER || process.env.BREVO_SMTP_LOGIN;
      if (adminEmail) {
        await sendNotificationSafe(
          adminEmail,
          `New Customer Message on Order #${shortId}`,
          `New message from ${newMessage.sender}:\n\n"${newMessage.text}"\n\nLog in to Admin Dashboard to reply.`
        );
      }
    }

    res.status(200).json(order);
  } catch (error) {
    console.error('Failed to post message to order:', error);
    res.status(500).json({ error: 'Failed to send message' });
  }
});

// ── BOOKING CHAT ROUTES (Customer <-> Specialist, paid bookings only) ──────────

// GET booking messages
app.get('/api/bookings/:id/messages', authenticateToken, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id).lean();
    if (!booking) return res.status(404).json({ error: 'Booking not found' });

    const userEmail = (req.user.email || '').trim().toLowerCase();
    const clientEmail = (booking.clientEmail || '').trim().toLowerCase();
    const stylistEmail = (booking.stylistEmail || '').trim().toLowerCase();
    const isSpecialistId = booking.stylistId && String(booking.stylistId) === String(req.user._id);
    const isAdmin = req.user.role === 'admin' || req.user.role === 'staff' || req.user.role === 'expert';

    if (!isAdmin && !isSpecialistId && userEmail !== clientEmail && userEmail !== stylistEmail) {
      return res.status(403).json({ error: 'Access denied. You are not part of this booking.' });
    }

    if (!isBookingPaid(booking.paymentStatus)) {
      return res.status(403).json({ error: 'Chat is only available for paid bookings.' });
    }

    const messages = booking.messages || [];
    res.status(200).json({ messages, bookingId: booking._id, paymentStatus: booking.paymentStatus });
  } catch (error) {
    console.error('Failed to get booking messages:', error);
    res.status(500).json({ error: 'Failed to fetch messages' });
  }
});

// POST a booking message (customer or specialist)
app.post('/api/bookings/:id/messages', authenticateToken, async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ error: 'Message content is required.' });
    }

    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found' });

    const userEmail = (req.user.email || '').trim().toLowerCase();
    const clientEmail = (booking.clientEmail || '').trim().toLowerCase();
    const stylistEmail = (booking.stylistEmail || '').trim().toLowerCase();
    const isSpecialistId = booking.stylistId && String(booking.stylistId) === String(req.user._id);
    const isAdmin = req.user.role === 'admin' || req.user.role === 'staff' || req.user.role === 'expert';

    if (!isAdmin && !isSpecialistId && userEmail !== clientEmail && userEmail !== stylistEmail) {
      return res.status(403).json({ error: 'Access denied. You are not part of this booking.' });
    }

    if (!isBookingPaid(booking.paymentStatus)) {
      return res.status(403).json({ error: 'Chat is only available for paid bookings.' });
    }

    const isSpecialist = userEmail === stylistEmail || isSpecialistId || req.user.role === 'staff' || req.user.role === 'expert';
    const senderRole = isSpecialist ? 'specialist' : 'customer';
    const senderName = `${req.user.firstname || ''} ${req.user.lastname || ''}`.trim() || req.user.email;

    const newMessage = {
      sender: senderName,
      senderRole,
      text: text.trim(),
      createdAt: new Date()
    };

    booking.messages.push(newMessage);
    await booking.save();

    // Notify the OTHER party
    if (isSpecialist) {
      // Specialist sent → notify customer
      await createInAppNotification({
        userEmail: booking.clientEmail,
        title: `💬 ${booking.stylist} replied on your ${booking.service} booking`,
        message: `"${text.trim()}"`,
        type: 'message',
        bookingId: booking._id
      });
      await sendNotificationSafe(
        booking.clientEmail,
        `New Message from ${booking.stylist} — ${booking.service} Booking`,
        `${booking.stylist} sent you a message:\n\n"${text.trim()}"\n\nLog in to your Style Corner dashboard to reply.`
      );
    } else {
      // Customer sent → notify specialist
      if (booking.stylistEmail) {
        await createInAppNotification({
          userEmail: booking.stylistEmail,
          title: `💬 New message from ${booking.clientName} on booking`,
          message: `${booking.service} — ${booking.date} at ${booking.time}: "${text.trim()}"`,
          type: 'message',
          bookingId: booking._id
        });
        await sendNotificationSafe(
          booking.stylistEmail,
          `New Client Message — ${booking.clientName} (${booking.service})`,
          `${booking.clientName} sent you a message about their ${booking.service} booking on ${booking.date} at ${booking.time}:\n\n"${text.trim()}"\n\nLog in to your Expert Dashboard to reply.`
        );
      }
    }

    res.status(200).json({ messages: booking.messages, bookingId: booking._id });
  } catch (error) {
    console.error('Failed to post booking message:', error);
    res.status(500).json({ error: 'Failed to send message' });
  }
});

// --- NOTIFICATION ROUTES ---

app.get('/api/notifications', authenticateToken, async (req, res) => {
  try {
    const userEmail = (req.user.email || '').trim().toLowerCase();
    const isAdmin = req.user.role === 'admin' || req.user.role === 'staff';
    const query = {
      $or: [
        { userEmail: new RegExp('^' + userEmail + '$', 'i') },
        ...(isAdmin ? [{ userEmail: 'admin@stylecorner.com' }, { userEmail: 'admin' }] : [])
      ]
    };
    const notifications = await Notification.find(query).sort({ createdAt: -1 }).limit(50).lean();
    const unreadCount = notifications.filter(n => !n.read).length;
    res.status(200).json({ notifications, unreadCount });
  } catch (error) {
    console.error('Fetch notifications error:', error);
    res.status(500).json({ error: 'Failed to fetch notifications' });
  }
});

app.put('/api/notifications/:id/read', authenticateToken, async (req, res) => {
  try {
    const updated = await Notification.findByIdAndUpdate(req.params.id, { read: true }, { new: true });
    res.status(200).json(freshOrder);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update notification' });
  }
});

app.put('/api/notifications/read-all', authenticateToken, async (req, res) => {
  try {
    const userEmail = (req.user.email || '').trim().toLowerCase();
    const isAdmin = req.user.role === 'admin' || req.user.role === 'staff';
    await Notification.updateMany(
      {
        $or: [
          { userEmail: new RegExp('^' + userEmail + '$', 'i') },
          ...(isAdmin ? [{ userEmail: 'admin@stylecorner.com' }, { userEmail: 'admin' }] : [])
        ]
      },
      { $set: { read: true } }
    );
    res.status(200).json({ message: 'All notifications marked as read' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to mark all as read' });
  }
});

app.delete('/api/notifications/:id', authenticateToken, async (req, res) => {
  try {
    await Notification.findByIdAndDelete(req.params.id);
    res.status(200).json({ message: 'Notification deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete notification' });
  }
});

// --- WEB PUSH (VAPID) ROUTES ---

app.get('/api/push/vapid-public-key', (req, res) => {
  res.status(200).json({
    publicKey: VAPID_PUBLIC_KEY,
    enabled: isWebPushConfigured,
  });
});

app.post('/api/push/subscribe', authenticateToken, async (req, res) => {
  try {
    const subscription = req.body?.subscription || req.body;
    const endpoint = subscription?.endpoint;
    const p256dh = subscription?.keys?.p256dh;
    const auth = subscription?.keys?.auth;

    if (!endpoint || !p256dh || !auth) {
      return res.status(400).json({ error: 'Invalid push subscription payload' });
    }

    const cleanEmail = (req.user.email || '').trim().toLowerCase();
    const saved = await PushSubscription.findOneAndUpdate(
      { endpoint },
      {
        userEmail: cleanEmail,
        userId: req.user._id,
        role: req.user.role || 'customer',
        endpoint,
        keys: { p256dh, auth },
        userAgent: String(req.headers['user-agent'] || '').slice(0, 300),
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    res.status(200).json({ message: 'Push subscription saved', id: saved._id });
  } catch (error) {
    console.error('Push subscribe error:', error);
    res.status(500).json({ error: 'Failed to save push subscription' });
  }
});

app.post('/api/push/unsubscribe', authenticateToken, async (req, res) => {
  try {
    const cleanEmail = (req.user.email || '').trim().toLowerCase();
    const endpoint = req.body?.endpoint;
    if (endpoint) {
      await PushSubscription.deleteOne({ userEmail: cleanEmail, endpoint });
    } else {
      await PushSubscription.deleteMany({ userEmail: cleanEmail });
    }
    res.status(200).json({ message: 'Push subscription removed' });
  } catch (error) {
    console.error('Push unsubscribe error:', error);
    res.status(500).json({ error: 'Failed to remove push subscription' });
  }
});

app.post('/api/push/test', authenticateToken, async (req, res) => {
  try {
    if (!isWebPushConfigured) {
      return res.status(503).json({ error: 'VAPID push keys are not configured on the server' });
    }
    const cleanEmail = (req.user.email || '').trim().toLowerCase();
    const count = await PushSubscription.countDocuments({ userEmail: cleanEmail });
    if (!count) {
      return res.status(404).json({ error: 'No active push subscription found for this account yet' });
    }
    await sendWebPushToEmail({
      userEmail: cleanEmail,
      title: 'Style Corner Push Alerts Active',
      message: 'You will now receive instant updates for bookings, orders, and chat replies.',
      type: 'system',
    });
    res.status(200).json({ message: 'Test push notification dispatched', devices: count });
  } catch (error) {
    console.error('Push test error:', error);
    res.status(500).json({ error: 'Failed to dispatch test push' });
  }
});


// --- PRODUCT ROUTES ---
const INITIAL_PRODUCTS = [
  {
    title: 'Atelier Gold Pomade',
    price: 12000,
    rating: 4.9,
    desc: 'Medium-hold matte finish pomade infused with organic argan oil.',
    badge: 'Bestseller',
    image: 'https://images.unsplash.com/photo-1599305445671-ac291c95aaa9?auto=format&fit=crop&w=500&q=80',
  },
  {
    title: 'Botanical Beard Elixir',
    price: 8500,
    rating: 4.8,
    desc: 'Nourishing oil blend with jojoba and cedarwood fragrance.',
    badge: 'Popular',
    image: 'https://images.unsplash.com/photo-1626285861696-9f0bf5a49c6d?auto=format&fit=crop&w=500&q=80',
  },
  {
    title: 'Sculpting Clay Wax',
    price: 9500,
    rating: 4.9,
    desc: 'High-hold textured clay wax for textured crops and modern fades.',
    badge: 'New',
    image: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=500&q=80',
  },
  {
    title: 'Scalp Revitalizing Shampoo',
    price: 11000,
    rating: 4.7,
    desc: 'Sulfate-free tea tree shampoo for deep scalp hydration.',
    image: 'https://images.unsplash.com/photo-1535585209827-a15fcdbc4c2d?auto=format&fit=crop&w=500&q=80',
  },
  {
    title: 'Wooden Comb Set',
    price: 6500,
    rating: 4.9,
    desc: 'Anti-static sandalwood comb set for precise hair and beard styling.',
    image: 'https://images.unsplash.com/photo-1590159763121-7c9fd312190d?auto=format&fit=crop&w=500&q=80',
  },
  {
    title: 'Silk Edge Wrap Scarf',
    price: 5000,
    rating: 5.0,
    desc: '100% mulberry silk wrap for protecting braid edges and locs.',
    image: 'https://images.unsplash.com/photo-1607613009820-a29f7bb81c04?auto=format&fit=crop&w=500&q=80',
  },
];

// Fetch all Store products (Admin Official + ₦4,000-activated Normal Vendor products ONLY)
app.get('/api/products', async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    let products = await Product.find({}).sort({ createdAt: -1 }).lean();
    if (products.length === 0) {
      products = await Product.insertMany(INITIAL_PRODUCTS);
    }

    const activeVendors = await User.find({
      role: 'vendor',
      isVerified: true,
      isActivated: true,
      $or: [{ activationAmount: { $gte: 4000 } }, { manualAccessGranted: true }]
    }).select('_id businessName firstname lastname state businessAddress address location phone').lean();

    const activeVendorMap = new Map(activeVendors.map((v) => [String(v._id), v]));

    const visibleProducts = products
      .filter((p) => {
        if (p.sellerType !== 'vendor' || !p.vendorId) return true;
        return activeVendorMap.has(String(p.vendorId));
      })
      .map((p) => {
        if (p.sellerType === 'vendor' && p.vendorId) {
          const v = activeVendorMap.get(String(p.vendorId));
          return {
            ...p,
            vendorName: v?.businessName || p.vendorName || `${v?.firstname || ''} ${v?.lastname || ''}`.trim() || 'Verified Vendor',
            vendorState: v?.state || p.vendorState || '',
            vendorAddress: v?.businessAddress || v?.address || v?.location || p.vendorAddress || '',
            vendorPhone: v?.phone || p.vendorPhone || '',
          };
        }
        return {
          ...p,
          sellerType: 'admin',
          vendorId: null,
          vendorName: p.vendorName || 'StyleCorner Official Atelier',
        };
      });

    res.status(200).json(visibleProducts);
  } catch (error) {
    console.error('Fetch products error:', error);
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

// Fetch single product by id (blocks unactivated vendor items from public access)
app.get('/api/products/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).lean();
    if (!product) return res.status(404).json({ error: 'Product not found' });
    if (product.sellerType === 'vendor' && product.vendorId) {
      const vUser = await User.findById(product.vendorId).lean();
      if (!isVendorActivatedUser(vUser) || vUser.role !== 'vendor') {
        return res.status(404).json({ error: 'Product is not currently available.' });
      }
      return res.status(200).json({
        ...product,
        vendorName: vUser.businessName || product.vendorName || `${vUser.firstname || ''} ${vUser.lastname || ''}`.trim(),
        vendorState: vUser.state || product.vendorState || '',
        vendorAddress: vUser.businessAddress || vUser.address || vUser.location || product.vendorAddress || '',
        vendorPhone: vUser.phone || product.vendorPhone || '',
      });
    }
    res.status(200).json({ ...product, sellerType: 'admin', vendorName: product.vendorName || 'StyleCorner Official Atelier' });
  } catch (error) {
    console.error('Fetch product by id error:', error);
    res.status(500).json({ error: 'Failed to fetch product' });
  }
});

// Create product (Admin Official Store only)
app.post('/api/products', authenticateAdmin, async (req, res) => {
  try {
    const { title, price, rating, desc, badge, category, image, secondaryImage, stock } = req.body;
    if (!title || price === undefined || !image) {
      return res.status(400).json({ error: 'Title, price, and image URL are required.' });
    }
    const product = new Product({
      title,
      price: Number(price),
      rating: rating ? Number(rating) : 4.8,
      desc: desc || '',
      badge: badge || '',
      category: category || 'General',
      image,
      secondaryImage: secondaryImage || '',
      stock: stock !== undefined ? Number(stock) : 25,
      sellerType: 'admin',
      vendorId: null,
      vendorName: 'StyleCorner Official Atelier',
    });
    const saved = await product.save();
    res.status(201).json(saved);
  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({ error: 'Failed to create product' });
  }
});

// Update product (Admin Official Store only — never hijack vendor items)
app.put('/api/products/:id', authenticateAdmin, async (req, res) => {
  try {
    const existing = await Product.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Product not found' });
    if (existing.sellerType === 'vendor' && existing.vendorId) {
      return res.status(403).json({ error: 'Vendor products are owned and managed strictly by their Vendor.' });
    }
    const { title, price, rating, desc, badge, category, image, secondaryImage, stock } = req.body;
    const updated = await Product.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          title,
          price: Number(price),
          rating: rating ? Number(rating) : 4.8,
          desc: desc || '',
          badge: badge || '',
          category: category !== undefined ? category : existing.category,
          stock: stock !== undefined ? Number(stock) : existing.stock,
          image,
          secondaryImage: secondaryImage || ''
        }
      },
      { new: true, runValidators: true }
    );
    res.status(200).json(freshOrder);
  } catch (error) {
    console.error('Update product error:', error);
    res.status(500).json({ error: 'Failed to update product' });
  }
});

// Delete product (Admin Official Store)
app.delete('/api/products/:id', authenticateAdmin, async (req, res) => {
  try {
    const deleted = await Product.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Product not found' });
    res.status(200).json({ message: 'Product deleted successfully' });
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({ error: 'Failed to delete product' });
  }
});

// ── PUBLIC VENDORS & RESTAURANTS DIRECTORY (₦4,000-activated Vendors & Food Vendors ONLY) ──
app.get('/api/vendors', async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    const vendors = await User.find({
      role: { $in: ['vendor', 'food_vendor'] },
      isVerified: true,
      isActivated: true,
      $or: [{ activationAmount: { $gte: 4000 } }, { manualAccessGranted: true }]
    }).select('-password -otpCode -otpExpiresAt').sort({ createdAt: -1 }).lean();

    const vendorIds = vendors.map((v) => v._id);
    const [allVendorProducts, allFoodItems] = await Promise.all([
      Product.find({ sellerType: 'vendor', vendorId: { $in: vendorIds } }).lean(),
      FoodItem.find({ vendorId: { $in: vendorIds } }).lean(),
    ]);

    const prodMap = new Map();
    allVendorProducts.forEach((p) => {
      const k = String(p.vendorId);
      if (!prodMap.has(k)) prodMap.set(k, []);
      prodMap.get(k).push(p);
    });

    const foodMap = new Map();
    allFoodItems.forEach((f) => {
      const k = String(f.vendorId);
      if (!foodMap.has(k)) foodMap.set(k, []);
      foodMap.get(k).push(f);
    });

    const enriched = vendors.map((v) => {
      const idStr = String(v._id);
      const isFood = v.role === 'food_vendor';
      const items = isFood ? (foodMap.get(idStr) || []) : (prodMap.get(idStr) || []);
      return {
        _id: v._id,
        id: v._id,
        role: v.role,
        businessName: v.businessName || `${v.firstname || ''} ${v.lastname || ''}`.trim() || (isFood ? 'Food Kitchen' : 'Store Vendor'),
        ownerName: `${v.firstname || ''} ${v.lastname || ''}`.trim(),
        vendorCategory: v.vendorCategory || (isFood ? 'Meals, Small Chops & Snacks' : 'Beauty, Snacks & Essentials'),
        avatarUrl: v.avatarUrl || '',
        coverImage: v.coverImage || '',
        state: v.state || '',
        businessAddress: v.businessAddress || v.address || v.location || '',
        phone: v.phone || '',
        itemCount: items.length,
        previewImage: items[0]?.image || v.coverImage || v.avatarUrl || '',
        sampleItems: items.slice(0, 3).map((i) => ({ title: i.title, price: i.price, image: i.image })),
      };
    });

    res.status(200).json(enriched);
  } catch (error) {
    console.error('Fetch public vendors error:', error);
    res.status(500).json({ error: 'Failed to load vendors directory' });
  }
});

app.get('/api/vendors/:id', async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ error: 'Vendor not found' });
    }
    const vendor = await User.findById(req.params.id).select('-password -otpCode -otpExpiresAt').lean();
    if (!vendor || !isVendorActivatedUser(vendor)) {
      return res.status(404).json({ error: 'Vendor storefront is not currently live or activated.' });
    }

    const isFood = vendor.role === 'food_vendor';
    const items = isFood
      ? await FoodItem.find({ vendorId: vendor._id }).sort({ createdAt: -1 }).lean()
      : await Product.find({ sellerType: 'vendor', vendorId: vendor._id }).sort({ createdAt: -1 }).lean();

    res.status(200).json({
      vendor: {
        _id: vendor._id,
        id: vendor._id,
        role: vendor.role,
        businessName: vendor.businessName || `${vendor.firstname || ''} ${vendor.lastname || ''}`.trim(),
        ownerName: `${vendor.firstname || ''} ${vendor.lastname || ''}`.trim(),
        vendorCategory: vendor.vendorCategory || (isFood ? 'Meals, Small Chops & Snacks' : 'Beauty, Snacks & Essentials'),
        avatarUrl: vendor.avatarUrl || '',
        coverImage: vendor.coverImage || '',
        bio: vendor.bio || '',
        state: vendor.state || '',
        businessAddress: vendor.businessAddress || vendor.address || vendor.location || '',
        phone: vendor.phone || '',
      },
      items,
    });
  } catch (error) {
    console.error('Fetch vendor storefront error:', error);
    res.status(500).json({ error: 'Failed to fetch vendor menu' });
  }
});

// ── NORMAL STORE VENDOR INVENTORY ROUTES (role === 'vendor' ONLY) ───────────
app.get('/api/vendor/products', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'vendor') {
      return res.status(403).json({ error: 'Access denied. Only Store Vendor accounts can manage store vendor inventory.' });
    }
    const items = await Product.find({ sellerType: 'vendor', vendorId: req.user._id }).sort({ createdAt: -1 }).lean();
    res.status(200).json(items);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch vendor products' });
  }
});

app.post('/api/vendor/products', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'vendor') {
      return res.status(403).json({ error: 'Only Normal Store Vendor accounts can post items to the Store page.' });
    }
    if (!isVendorActivatedUser(req.user)) {
      return res.status(403).json({ error: 'Please pay the ₦4,000 Vendor Activation Fee before publishing items to the Store.' });
    }
    const { title, price, desc, badge, category, image, secondaryImage, stock } = req.body;
    if (!title || price === undefined || Number(price) <= 0 || !image) {
      return res.status(400).json({ error: 'Item title, valid price, and product photo are required.' });
    }
    const storeName = req.user.businessName || `${req.user.firstname || ''} ${req.user.lastname || ''}`.trim() || 'Verified Vendor';
    const item = new Product({
      title: String(title).trim(),
      price: Number(price),
      rating: 5.0,
      desc: String(desc || '').trim(),
      badge: String(badge || '').trim(),
      category: String(category || 'Hair').trim(),
      image,
      secondaryImage: secondaryImage || '',
      stock: stock !== undefined ? Math.max(0, Number(stock)) : 20,
      sellerType: 'vendor',
      vendorId: req.user._id,
      vendorName: storeName,
      vendorState: req.user.state || '',
      vendorAddress: req.user.businessAddress || req.user.address || req.user.location || '',
      vendorPhone: req.user.phone || '',
    });
    const saved = await item.save();
    res.status(201).json(saved);
  } catch (error) {
    console.error('Vendor create product error:', error);
    res.status(500).json({ error: 'Failed to publish vendor product' });
  }
});

app.put('/api/vendor/products/:id', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'vendor') {
      return res.status(403).json({ error: 'Only Store Vendors can update vendor store items.' });
    }
    const existing = await Product.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Product not found' });
    if (existing.sellerType !== 'vendor' || String(existing.vendorId) !== String(req.user._id)) {
      return res.status(403).json({ error: 'You can only edit products that belong to your store.' });
    }
    const { title, price, desc, badge, category, image, secondaryImage, stock } = req.body;
    const storeName = req.user.businessName || `${req.user.firstname || ''} ${req.user.lastname || ''}`.trim() || existing.vendorName;
    const updated = await Product.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          title: title !== undefined ? String(title).trim() : existing.title,
          price: price !== undefined ? Number(price) : existing.price,
          desc: desc !== undefined ? String(desc).trim() : existing.desc,
          badge: badge !== undefined ? String(badge).trim() : existing.badge,
          category: category !== undefined ? String(category).trim() : existing.category,
          image: image || existing.image,
          secondaryImage: secondaryImage !== undefined ? secondaryImage : existing.secondaryImage,
          stock: stock !== undefined ? Math.max(0, Number(stock)) : existing.stock,
          vendorName: storeName,
          vendorState: req.user.state || existing.vendorState || '',
          vendorAddress: req.user.businessAddress || req.user.address || req.user.location || existing.vendorAddress || '',
        }
      },
      { new: true, runValidators: true }
    );
    res.status(200).json(freshOrder);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update vendor product' });
  }
});

app.delete('/api/vendor/products/:id', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'vendor') {
      return res.status(403).json({ error: 'Only Store Vendors can delete vendor store items.' });
    }
    const existing = await Product.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Product not found' });
    if (existing.sellerType !== 'vendor' || String(existing.vendorId) !== String(req.user._id)) {
      return res.status(403).json({ error: 'You can only delete products belonging to your own store.' });
    }
    await Product.findByIdAndDelete(req.params.id);
    res.status(200).json({ message: 'Product removed from Store.' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete vendor product' });
  }
});

// ── DEDICATED FOOD & SNACKS MENU ROUTES (role === 'food_vendor' ONLY) ───────
// Public Food & Snacks Menu feed (ONLY ₦4,000-activated food_vendor menus)
app.get('/api/food-items', async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    const activeFoodVendors = await User.find({
      role: 'food_vendor',
      isVerified: true,
      isActivated: true,
      $or: [{ activationAmount: { $gte: 4000 } }, { manualAccessGranted: true }]
    }).select('_id businessName firstname lastname state businessAddress address location phone').lean();

    if (!activeFoodVendors || activeFoodVendors.length === 0) {
      return res.status(200).json([]);
    }
    const vendorMap = new Map(activeFoodVendors.map((v) => [String(v._id), v]));
    const items = await FoodItem.find({
      vendorId: { $in: activeFoodVendors.map((v) => v._id) }
    }).sort({ createdAt: -1 }).lean();

    const enriched = items.map((it) => {
      const v = vendorMap.get(String(it.vendorId));
      return {
        ...it,
        vendorName: v?.businessName || it.vendorName || `${v?.firstname || ''} ${v?.lastname || ''}`.trim() || 'Food Kitchen',
        vendorState: v?.state || it.vendorState || '',
        vendorAddress: v?.businessAddress || v?.address || v?.location || it.vendorAddress || '',
        vendorPhone: v?.phone || it.vendorPhone || '',
      };
    });
    res.status(200).json(enriched);
  } catch (error) {
    console.error('Fetch public food items error:', error);
    res.status(500).json({ error: 'Failed to load food menu' });
  }
});

app.get('/api/food-vendor/items', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'food_vendor') {
      return res.status(403).json({ error: 'Access denied. Only Food Vendor accounts can manage food menus.' });
    }
    const items = await FoodItem.find({ vendorId: req.user._id }).sort({ createdAt: -1 }).lean();
    res.status(200).json(items);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch food menu items' });
  }
});

app.post('/api/food-vendor/items', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'food_vendor') {
      return res.status(403).json({ error: 'Only Food Vendor accounts can post dishes & snacks to the Food Menu page.' });
    }
    if (!isVendorActivatedUser(req.user)) {
      return res.status(403).json({ error: 'Please pay the ₦4,000 Vendor Activation Fee before posting your food menu.' });
    }
    const { title, price, category, prepTime, desc, image, isAvailable } = req.body;
    if (!title || price === undefined || Number(price) <= 0 || !image) {
      return res.status(400).json({ error: 'Dish/snack name, valid price, and photo are required.' });
    }
    const kitchenName = req.user.businessName || `${req.user.firstname || ''} ${req.user.lastname || ''}`.trim() || 'Food Kitchen';
    const item = new FoodItem({
      vendorId: req.user._id,
      vendorName: kitchenName,
      vendorState: req.user.state || '',
      vendorAddress: req.user.businessAddress || req.user.address || req.user.location || '',
      vendorPhone: req.user.phone || '',
      title: String(title).trim(),
      category: String(category || 'Meals').trim(),
      price: Number(price),
      prepTime: String(prepTime || '25 mins').trim(),
      desc: String(desc || '').trim(),
      image,
      isAvailable: isAvailable !== false,
    });
    const saved = await item.save();
    res.status(201).json(saved);
  } catch (error) {
    console.error('Food vendor create item error:', error);
    res.status(500).json({ error: 'Failed to publish food menu item' });
  }
});

app.put('/api/food-vendor/items/:id', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'food_vendor') {
      return res.status(403).json({ error: 'Only Food Vendors can update food menu items.' });
    }
    const existing = await FoodItem.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Menu item not found' });
    if (String(existing.vendorId) !== String(req.user._id)) {
      return res.status(403).json({ error: 'You can only edit items from your own kitchen menu.' });
    }
    const { title, price, category, prepTime, desc, image, isAvailable } = req.body;
    const kitchenName = req.user.businessName || `${req.user.firstname || ''} ${req.user.lastname || ''}`.trim() || existing.vendorName;
    const updated = await FoodItem.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          title: title !== undefined ? String(title).trim() : existing.title,
          price: price !== undefined ? Number(price) : existing.price,
          category: category !== undefined ? String(category).trim() : existing.category,
          prepTime: prepTime !== undefined ? String(prepTime).trim() : existing.prepTime,
          desc: desc !== undefined ? String(desc).trim() : existing.desc,
          image: image || existing.image,
          isAvailable: isAvailable !== undefined ? Boolean(isAvailable) : existing.isAvailable,
          vendorName: kitchenName,
          vendorState: req.user.state || existing.vendorState || '',
          vendorAddress: req.user.businessAddress || req.user.address || req.user.location || existing.vendorAddress || '',
        }
      },
      { new: true, runValidators: true }
    );
    res.status(200).json(freshOrder);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update food item' });
  }
});

app.delete('/api/food-vendor/items/:id', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'food_vendor') {
      return res.status(403).json({ error: 'Only Food Vendors can remove food menu items.' });
    }
    const existing = await FoodItem.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Menu item not found' });
    if (String(existing.vendorId) !== String(req.user._id)) {
      return res.status(403).json({ error: 'You can only remove items from your own menu.' });
    }
    await FoodItem.findByIdAndDelete(req.params.id);
    res.status(200).json({ message: 'Menu item removed.' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to remove food item' });
  }
});

// ── SPECIALIST REVIEWS & PORTFOLIO ROUTES ── //

// Post a review for a completed booking
app.post('/api/reviews', authenticateToken, async (req, res) => {
  try {
    const { bookingId, stylistName, serviceName, rating, comment } = req.body;
    if (!bookingId || !stylistName || !rating) {
      return res.status(400).json({ error: 'Missing required review fields (bookingId, stylistName, rating)' });
    }

    // Validate the booking exists and belongs to this customer
    const booking = await Booking.findById(bookingId).lean();
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found. Please ensure you are reviewing a valid appointment.' });
    }
    if ((booking.clientEmail || '').trim().toLowerCase() !== (req.user.email || '').trim().toLowerCase()) {
      return res.status(403).json({ error: 'You can only review your own appointments.' });
    }
    if (booking.status !== 'completed') {
      return res.status(400).json({ error: 'Reviews can only be submitted for completed appointments.' });
    }

    const existingReview = await Review.findOne({ bookingId });
    if (existingReview) {
      return res.status(400).json({ error: 'You have already submitted a review for this appointment.' });
    }

    const customerName = `${req.user.firstname || ''} ${req.user.lastname || ''}`.trim() || 'Valued Customer';
    const review = new Review({
      bookingId,
      customerEmail: req.user.email,
      customerName,
      stylistName,
      serviceName: serviceName || 'Grooming Service',
      rating: Number(rating),
      comment: comment || '',
    });
    await review.save();

    // Recalculate average rating for the specialist
    const specialistReviews = await Review.find({ stylistName: new RegExp('^' + stylistName.trim() + '$', 'i') });
    if (specialistReviews.length > 0) {
      const avgRating = Number((specialistReviews.reduce((sum, r) => sum + r.rating, 0) / specialistReviews.length).toFixed(1));
      // Update matching user record if role is staff
      await User.updateMany(
        { role: 'staff', $or: [{ firstname: new RegExp('^' + stylistName.split(' ')[0] + '$', 'i') }, { email: new RegExp('^' + stylistName + '$', 'i') }] },
        { $set: { rating: avgRating } }
      );
    }

    // Send in-app notification to specialist
    const specialistUser = await User.findOne({
      role: 'staff',
      $or: [
        { firstname: new RegExp('^' + stylistName.split(' ')[0] + '$', 'i') },
        { email: new RegExp('^' + stylistName + '$', 'i') }
      ]
    }).lean();

    if (specialistUser && specialistUser.email) {
      await createInAppNotification({
        userEmail: specialistUser.email,
        title: '⭐ New Customer Review!',
        message: `${customerName} left a ${rating}-star review for your ${serviceName || 'service'}: "${comment || 'Great service!'}"`,
        type: 'message',
      });
    }

    res.status(201).json({ message: 'Review submitted successfully', review });
  } catch (error) {
    console.error('Create review error:', error);
    res.status(500).json({ error: 'Failed to submit review' });
  }
});

// Get reviews for a specific specialist
app.get('/api/reviews/specialist/:name', async (req, res) => {
  try {
    const rawParam = (req.params.name || '').trim();
    const nameMatchQueries = [{ stylistName: new RegExp('^' + escapeRegex(rawParam) + '$', 'i') }];
    const matchedStaff = await User.findOne({
      role: { $in: ['staff', 'expert'] },
      $or: [
        { businessName: new RegExp('^' + escapeRegex(rawParam) + '$', 'i') },
        { firstname: new RegExp('^' + escapeRegex(rawParam.split(' ')[0] || '') + '$', 'i') },
      ],
    }).select('firstname lastname businessName').lean();
    if (matchedStaff) {
      const fullName = `${matchedStaff.firstname || ''} ${matchedStaff.lastname || ''}`.trim();
      if (fullName) nameMatchQueries.push({ stylistName: new RegExp('^' + escapeRegex(fullName) + '$', 'i') });
      if (matchedStaff.businessName) {
        nameMatchQueries.push({ stylistName: new RegExp('^' + escapeRegex(matchedStaff.businessName.trim()) + '$', 'i') });
      }
    }

    const reviews = await Review.find({ $or: nameMatchQueries }).sort({ createdAt: -1 }).lean();
    const reviewerEmails = [...new Set(reviews.map((r) => (r.customerEmail || '').trim().toLowerCase()).filter(Boolean))];
    const avatarByEmail = new Map();
    if (reviewerEmails.length > 0) {
      const reviewerDocs = await User.find({
        email: { $in: reviewerEmails.map((em) => new RegExp('^' + escapeRegex(em) + '$', 'i')) }
      }).select('email avatarUrl').lean();
      reviewerDocs.forEach((u) => {
        if (u?.email && u?.avatarUrl) avatarByEmail.set(u.email.trim().toLowerCase(), u.avatarUrl);
      });
    }
    const enrichedReviews = reviews.map((r) => ({
      ...r,
      customerAvatar: avatarByEmail.get((r.customerEmail || '').trim().toLowerCase()) || '',
    }));
    res.status(200).json(enrichedReviews);
  } catch (error) {
    console.error('Fetch specialist reviews error:', error);
    res.status(500).json({ error: 'Failed to fetch reviews' });
  }
});

// Get reviews submitted by the logged-in customer
app.get('/api/reviews/my', authenticateToken, async (req, res) => {
  try {
    const userEmail = (req.user.email || '').trim().toLowerCase();
    const reviews = await Review.find({
      customerEmail: new RegExp('^' + userEmail + '$', 'i')
    }).sort({ createdAt: -1 }).lean();
    res.status(200).json(reviews || []);
  } catch (error) {
    console.error('Fetch my reviews error:', error);
    res.status(500).json({ error: 'Failed to fetch reviews' });
  }
});


// Update Specialist Portfolio Gallery (Staff feature)
app.put('/api/specialists/portfolio', authenticateToken, async (req, res) => {
  try {
    const { portfolio } = req.body;
    if (!Array.isArray(portfolio)) {
      return res.status(400).json({ error: 'Portfolio must be an array of image URLs' });
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $set: { portfolio } },
      { new: true, select: '-password' }
    );
    // Also propagate vendor branding/location updates to their Product / FoodItem records
    if (updatedUser && (updatedUser.role === 'vendor' || updatedUser.role === 'food_vendor')) {
      const nextVendorName =
        updatedUser.businessName || `${updatedUser.firstname || ''} ${updatedUser.lastname || ''}`.trim();
      const vendorSync = {};
      if (businessName !== undefined || firstname !== undefined || lastname !== undefined) {
        vendorSync.vendorName = nextVendorName;
      }
      if (state !== undefined) vendorSync.vendorState = updatedUser.state || '';
      if (businessAddress !== undefined || address !== undefined) {
        vendorSync.vendorAddress = updatedUser.businessAddress || updatedUser.address || '';
      }
      if (phone !== undefined) vendorSync.vendorPhone = updatedUser.phone || '';
      if (Object.keys(vendorSync).length > 0) {
        if (updatedUser.role === 'vendor') {
          await Product.updateMany({ sellerType: 'vendor', vendorId: updatedUser._id }, { $set: vendorSync }).catch(() => {});
        } else {
          await FoodItem.updateMany({ vendorId: updatedUser._id }, { $set: vendorSync }).catch(() => {});
        }
      }
    }

    res.status(200).json(updatedUser);
  } catch (error) {
    console.error('Update portfolio error:', error);
    res.status(500).json({ error: 'Failed to update portfolio' });
  }
});

// ── WALLET BALANCE & PAYMENT ROUTES ── //

// Get User Wallet Balance
app.get('/api/wallet', authenticateToken, async (req, res) => {
  try {
    const userDoc = await User.findById(req.user._id).select('walletBalance email firstname lastname');
    const balance = userDoc?.walletBalance ?? 0;
    res.status(200).json({ walletBalance: balance });
  } catch (error) {
    console.error('Fetch wallet error:', error);
    res.status(500).json({ error: 'Failed to fetch wallet balance' });
  }
});

// Top-Up Wallet Balance (Security Notice: Direct demo top-up is disabled — topups must use verified Paystack payment)
app.post('/api/wallet/topup', authenticateToken, async (req, res) => {
  return res.status(400).json({
    error: 'Direct demo wallet top-up has been removed for security. Please fund your wallet securely via Paystack.'
  });
});

// Direct Specialist Inquiry / Message
app.post('/api/messages/inquiry', authenticateToken, async (req, res) => {
  try {
    const { specialistName, specialistId, message, service } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ error: 'Message content cannot be empty' });
    }

    const sender = await User.findById(req.user._id);
    const senderName = `${sender?.firstname || 'Client'} ${sender?.lastname || ''}`.trim();
    const senderEmail = sender?.email || req.user.email;

    // Find the specialist to notify
    let specialistUser = null;
    if (specialistId && mongoose.isValidObjectId(specialistId)) {
      specialistUser = await User.findById(specialistId);
    }
    if (!specialistUser && specialistName) {
      const nameParts = specialistName.trim().split(' ');
      specialistUser = await User.findOne({
        $or: [
          { firstname: { $regex: new RegExp(`^${nameParts[0]}$`, 'i') } },
          { email: { $regex: new RegExp(nameParts[0], 'i') } }
        ]
      });
    }

    const recipientEmail = specialistUser?.email || process.env.EMAIL_SENDER || 'support@stylecorner.com';

    // In-app notification for the specialist (if found)
    if (specialistUser) {
      await createInAppNotification({
        userEmail: specialistUser.email,
        title: `💬 New Client Inquiry: ${service ? service : 'Service Details'}`,
        message: `${senderName} says: "${message.trim()}" (Reply to: ${senderEmail})`,
        type: 'message'
      });
    }

    // In-app confirmation for sender
    await createInAppNotification({
      userEmail: senderEmail,
      title: `Message Sent to ${specialistName || 'Specialist'}`,
      message: `Your inquiry regarding ${service || 'services'} was delivered. They will contact you shortly.`,
      type: 'message'
    });

    // Send email notification to specialist
    await sendNotificationSafe(
      recipientEmail,
      `New Client Inquiry from ${senderName} — Style Corner Atelier`,
      `Hi ${specialistName || 'Specialist'},\n\nYou have received a new client inquiry through Style Corner Atelier.\n\nFrom: ${senderName} (${senderEmail})\nService: ${service || 'General Inquiry'}\n\nMessage:\n"${message.trim()}"\n\nPlease respond to the client at ${senderEmail}.`
    );

    res.status(200).json({
      success: true,
      message: `Inquiry successfully delivered to ${specialistName || 'specialist'}.`
    });
  } catch (error) {
    console.error('Specialist inquiry error:', error);
    res.status(500).json({ error: 'Failed to send specialist inquiry' });
  }
});

// Contact Us Form Submission
app.post('/api/contact', contactLimiter, async (req, res) => {
  try {
    const { name, email, message } = req.body;
    if (!name || !email || !message) {
      return res.status(400).json({ error: 'Name, email, and message are required.' });
    }

    const adminEmail = process.env.EMAIL_SENDER || process.env.EMAIL_USER || 'support@stylecorner.com';

    await sendNotificationSafe(
      adminEmail,
      `Concierge Contact Inquiry from ${name}`,
      `New contact message received on Style Corner Atelier:\n\nFrom: ${name}\nEmail: ${email}\n\nMessage:\n${message}\n\nPlease reply directly to ${email}.`
    );

    await createInAppNotification({
      userEmail: email,
      title: 'Concierge Message Received',
      message: 'Thank you for contacting Style Corner. Our concierge team has received your message and will be in touch shortly.',
      type: 'system'
    });

    res.status(200).json({ success: true, message: 'Message sent successfully.' });
  } catch (error) {
    console.error('Contact form submission error:', error);
    res.status(500).json({ error: 'Failed to send contact message' });
  }
});

// Pay via Wallet (for order or booking — creates Booking/Order ONLY AFTER balance is deducted)
app.post('/api/wallet/pay', authenticateToken, async (req, res) => {
  try {
    const amount = Number(req.body.amount);
    const { orderId, bookingId, bookingData, orderData, description } = req.body;
    if (!amount || amount <= 0) {
      return res.status(400).json({ error: 'Invalid payment amount' });
    }
    if ((bookingData || bookingId || orderData || orderId) && req.user.role !== 'customer') {
      return res.status(403).json({ error: 'Only Customer accounts can book services or place store/food orders.' });
    }

    // Idempotency & server-side total guards before wallet deduction
    let chargeAmount = amount;
    if (bookingId) {
      const existingBooking = await Booking.findById(bookingId).lean();
      if (!existingBooking) return res.status(404).json({ error: 'Booking not found' });
      if (isBookingPaid(existingBooking.paymentStatus)) {
        return res.status(400).json({ error: 'This booking has already been paid for.' });
      }
      if (chargeAmount + 1 < Number(existingBooking.price || 0)) {
        return res.status(400).json({ error: 'Payment amount does not match the booking total.' });
      }
    } else if (bookingData && Number(bookingData.price || 0) > 0 && chargeAmount + 1 < Number(bookingData.price || 0)) {
      return res.status(400).json({ error: 'Payment amount does not match the booking total.' });
    }
    if (orderId) {
      const existingOrder = await Order.findById(orderId).lean();
      if (!existingOrder) return res.status(404).json({ error: 'Order not found' });
      if (isBookingPaid(existingOrder.paymentStatus)) {
        return res.status(400).json({ error: 'This order has already been paid for.' });
      }
      const ordDue = Number(existingOrder.totalPrice ?? existingOrder.price ?? 0);
      if (chargeAmount + 1 < ordDue) {
        return res.status(400).json({ error: 'Payment amount does not match the order total.' });
      }
    } else if (orderData) {
      const { expectedTotal } = await resolveNormalizedOrderGroups(orderData);
      if (expectedTotal <= 0 || chargeAmount + 1 < expectedTotal) {
        return res.status(400).json({ error: `Payment amount (₦${chargeAmount.toLocaleString()}) is below the verified order total (₦${expectedTotal.toLocaleString()}).` });
      }
      chargeAmount = Math.max(chargeAmount, expectedTotal);
    }

    // Atomic balance deduction — prevents race-condition overdrafts
    const updatedUser = await User.findOneAndUpdate(
      { _id: req.user._id, walletBalance: { $gte: chargeAmount } },
      { $inc: { walletBalance: -chargeAmount } },
      { new: true }
    );
    if (!updatedUser) {
      const userDoc = await User.findById(req.user._id).lean();
      const bal = userDoc?.walletBalance ?? 0;
      return res.status(400).json({ error: `Insufficient wallet balance (₦${bal.toLocaleString()}). Please top up first.` });
    }

    const payRef = `WLT-PAY-${Date.now()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
    const newBal = updatedUser.walletBalance;
    let finalOrderId = orderId || null;
    let finalBookingId = bookingId || null;

    try {
      if (bookingData && !bookingId) {
        const createdBooking = await createPaidBookingRecord(bookingData, updatedUser, 'paid_wallet');
        finalBookingId = createdBooking._id;
      } else if (bookingId) {
        const updatedBooking = await Booking.findByIdAndUpdate(
          bookingId,
          { $set: { paymentStatus: 'paid_wallet', status: 'pending', escrowStatus: 'held' } },
          { new: true }
        );
        if (updatedBooking) {
          await notifySpecialistOfPaidBooking(updatedBooking);
        }
      }

      if (orderData && !orderId) {
        const createdOrder = await createPaidOrderRecord(orderData, updatedUser, 'paid_wallet', 'wallet', payRef);
        finalOrderId = createdOrder._id;
      } else if (orderId) {
        const updatedOrder = await Order.findByIdAndUpdate(
          orderId,
          { $set: { paymentStatus: 'paid_wallet', paymentMethod: 'wallet', paymentRef: payRef, status: 'processing' } },
          { new: true }
        );
        if (updatedOrder) {
          await notifyPaidOrderAlerts(updatedOrder);
        }
      }
    } catch (creationErr) {
      // Refund wallet immediately if creating the paid booking/order failed (e.g. slot collision)
      await User.findByIdAndUpdate(req.user._id, { $inc: { walletBalance: chargeAmount } });
      return res.status(creationErr.statusCode || 400).json({ error: creationErr.message || 'Payment aborted' });
    }

    const isFoodWalletOrder = orderData?.orderChannel === 'food';
    const txnType = finalBookingId ? 'service_payment' : (isFoodWalletOrder ? 'food_purchase' : 'store_purchase');
    const payTxn = new Transaction({
      userId: updatedUser._id,
      userEmail: updatedUser.email,
      userName: `${updatedUser.firstname} ${updatedUser.lastname || ''}`.trim(),
      type: txnType,
      amount: chargeAmount,
      direction: 'debit',
      reference: payRef,
      status: 'success',
      description: description || (finalBookingId ? 'Wallet payment for booking' : isFoodWalletOrder ? 'Wallet payment for food order' : 'Wallet payment for store order'),
      metadata: {
        ...(finalBookingId ? { bookingId: finalBookingId } : {}),
        ...(finalOrderId ? { orderId: finalOrderId } : {})
      }
    });
    await payTxn.save();

    await createInAppNotification({
      userEmail: updatedUser.email,
      title: '💳 Payment Successful via Wallet!',
      message: `Debited ₦${chargeAmount.toLocaleString()} for ${description || 'your checkout'}. Remaining Balance: ₦${newBal.toLocaleString()}`,
      type: 'order',
      orderId: finalOrderId || null
    });

    res.status(200).json({
      message: 'Payment completed successfully',
      walletBalance: newBal,
      reference: payRef,
      bookingId: finalBookingId,
      orderId: finalOrderId
    });
  } catch (error) {
    console.error('Wallet payment error:', error);
    res.status(500).json({ error: 'Payment processing failed' });
  }
});

// ── PAYSTACK CONFIG & VERIFICATION ROUTES ── //

// Get Paystack Public Key
app.get('/api/config/paystack', (req, res) => {
  res.status(200).json({
    publicKey: PAYSTACK_PUBLIC_KEY || process.env.PAYSTACK_PUBLIC_KEY || 'pk_test_placeholder_key',
    isConfigured: Boolean(PAYSTACK_SECRET_KEY && PAYSTACK_PUBLIC_KEY)
  });
});

// Verify Paystack Payment Reference
app.post('/api/paystack/verify', authenticateToken, async (req, res) => {
  try {
    const { reference, bookingId, orderId, bookingData, orderData, isTopup, amount } = req.body;
    if (!reference) {
      return res.status(400).json({ error: 'Payment reference is required' });
    }
    if (!isTopup && (bookingData || bookingId || orderData || orderId) && req.user.role !== 'customer') {
      return res.status(403).json({ error: 'Only Customer accounts can book services or place store/food orders.' });
    }

    // ── Replay-Attack Guard ──────────────────────────────────────────────────
    // Reject if this Paystack reference has already been recorded in Transactions
    const existingTxn = await Transaction.findOne({ reference }).lean();
    if (existingTxn) {
      return res.status(400).json({ error: 'This payment reference has already been processed. Please do not re-submit.' });
    }
    // Also reject if the target resource is already marked as paid
    if (bookingId && !isTopup) {
      const existingBooking = await Booking.findById(bookingId).lean();
      if (existingBooking && isBookingPaid(existingBooking.paymentStatus)) {
        return res.status(400).json({ error: 'This booking has already been paid for.' });
      }
    }
    if (orderId && !isTopup) {
      const existingOrder = await Order.findById(orderId).lean();
      if (existingOrder && isBookingPaid(existingOrder.paymentStatus)) {
        return res.status(400).json({ error: 'This order has already been paid for.' });
      }
    }
    // ─────────────────────────────────────────────────────────────────────────

    let verifiedAmount = Number(amount) || 0;
    let paystackData = null;

    // Verify against Paystack API with normal secret key
    if (PAYSTACK_SECRET_KEY) {
      try {
        const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`,
            'Content-Type': 'application/json'
          }
        });
        const result = await response.json();
        if (response.ok && result.status && result.data?.status === 'success') {
          paystackData = result.data;
          verifiedAmount = (paystackData.amount || 0) / 100; // Paystack delivers amount in kobo
        } else {
          return res.status(400).json({ error: result?.message || 'Payment verification failed on Paystack' });
        }
      } catch (paystackErr) {
        console.error('Paystack live verification error:', paystackErr.message);
        return res.status(502).json({ error: 'Unable to reach Paystack to verify payment. Please try again or contact support.' });
      }
    }

    // 1. Wallet Top-Up Flow
    if (isTopup) {
      const topupVal = verifiedAmount || Number(amount);
      if (topupVal <= 0) return res.status(400).json({ error: 'Invalid top-up amount' });

      // Atomic wallet credit — $inc prevents race-condition overwrites
      const user = await User.findByIdAndUpdate(
        req.user._id,
        { $inc: { walletBalance: topupVal } },
        { new: true }
      );
      if (!user) return res.status(404).json({ error: 'User not found' });

      const txn = new Transaction({
        userId: user._id,
        userEmail: user.email,
        userName: `${user.firstname} ${user.lastname || ''}`.trim(),
        type: 'wallet_topup',
        amount: topupVal,
        direction: 'credit',
        reference: reference,
        status: 'success',
        description: `Wallet top-up via Paystack`,
      });
      await txn.save();

      await createInAppNotification({
        userEmail: user.email,
        title: '💳 Wallet Top-Up Successful!',
        message: `₦${topupVal.toLocaleString()} credited to your Atelier Wallet via Paystack. New Balance: ₦${user.walletBalance.toLocaleString()}`,
        type: 'order'
      });

      return res.status(200).json({
        success: true,
        message: 'Wallet funded successfully!',
        walletBalance: user.walletBalance,
        reference
      });
    }

    // 2. Booking Service Payment Flow (only creates/dispatches after Paystack confirms success)
    if (bookingData || bookingId) {
      let booking = null;
      if (bookingData && !bookingId) {
        if (Number(bookingData.price || 0) > 0 && verifiedAmount + 1 < Number(bookingData.price || 0)) {
          return res.status(400).json({ error: 'Paystack payment amount does not cover the booking total.' });
        }
        booking = await createPaidBookingRecord(bookingData, req.user, 'paid_paystack');
      } else {
        booking = await Booking.findById(bookingId);
        if (!booking) return res.status(404).json({ error: 'Booking not found' });
        if (Number(booking.price || 0) > 0 && verifiedAmount + 1 < Number(booking.price || 0)) {
          return res.status(400).json({ error: 'Paystack payment amount does not cover the booking total.' });
        }

        booking.paymentStatus = 'paid_paystack';
        booking.escrowStatus = 'held';
        booking.status = 'pending'; // Keep pending for expert acceptance!
        await booking.save();

        // Dispatch booking notification to specialist and admin now that it is completely paid!
        await notifySpecialistOfPaidBooking(booking);

        await createInAppNotification({
          userEmail: booking.clientEmail,
          title: 'Payment Confirmed! 💳',
          message: `Your payment of ₦${(verifiedAmount || booking.price).toLocaleString()} for ${booking.service} with ${booking.stylist} is confirmed. Awaiting specialist acceptance.`,
          type: 'booking',
          bookingId: booking._id
        });
      }

      const txn = new Transaction({
        userId: req.user._id,
        userEmail: req.user.email,
        userName: `${req.user.firstname} ${req.user.lastname || ''}`.trim(),
        type: 'service_payment',
        amount: verifiedAmount || booking.price,
        direction: 'debit',
        reference: reference,
        status: 'success',
        description: `Paystack payment for ${booking.service} with ${booking.stylist}`,
        metadata: { bookingId: booking._id }
      });
      await txn.save();

      return res.status(200).json({
        success: true,
        message: 'Booking payment verified!',
        bookingId: booking._id,
        reference
      });
    }

    // 3. Store & Food Order Payment Flow (only creates & notifies seller after Paystack confirms success)
    if (orderData || orderId) {
      let order = null;
      if (orderData && !orderId) {
        const { expectedTotal } = await resolveNormalizedOrderGroups(orderData);
        if (expectedTotal <= 0 || verifiedAmount + 1 < expectedTotal) {
          return res.status(400).json({ error: `Verified payment (₦${verifiedAmount.toLocaleString()}) does not cover the order total (₦${expectedTotal.toLocaleString()}).` });
        }
        order = await createPaidOrderRecord(orderData, req.user, 'paid_paystack', 'paystack', reference);
      } else {
        order = await Order.findById(orderId);
        if (!order) return res.status(404).json({ error: 'Order not found' });
        const orderDue = Number(order.totalPrice ?? order.price ?? 0);
        if (orderDue > 0 && verifiedAmount + 1 < orderDue) {
          return res.status(400).json({ error: 'Paystack payment amount does not cover the order total.' });
        }

        order.paymentStatus = 'paid_paystack';
        order.paymentMethod = 'paystack';
        order.paymentRef = reference;
        order.status = 'processing';
        await order.save();
        await notifyPaidOrderAlerts(order);
      }

      const isFoodOrder = order?.orderChannel === 'food' || orderData?.orderChannel === 'food';
      const txn = new Transaction({
        userId: req.user._id,
        userEmail: req.user.email,
        userName: `${req.user.firstname} ${req.user.lastname || ''}`.trim(),
        type: isFoodOrder ? 'food_purchase' : 'store_purchase',
        amount: verifiedAmount || order.totalPrice || order.price,
        direction: 'debit',
        reference: reference,
        status: 'success',
        description: `${isFoodOrder ? 'Food' : 'Store'} order #${order._id.toString().slice(-6).toUpperCase()} checkout`,
        metadata: { orderId: order._id }
      });
      await txn.save();

      return res.status(200).json({
        success: true,
        message: 'Order payment verified!',
        orderId: order._id,
        reference
      });
    }

    return res.status(200).json({ success: true, message: 'Transaction verified', reference });
  } catch (error) {
    console.error('Paystack verification error:', error);
    res.status(500).json({ error: 'Failed to verify payment reference' });
  }
});

// Top Nigerian Commercial & Fintech Banks Fallback List
const TOP_NIGERIAN_BANKS = [
  { name: 'Access Bank', code: '044' },
  { name: 'Guaranty Trust Bank (GTBank)', code: '058' },
  { name: 'Zenith Bank', code: '057' },
  { name: 'First Bank of Nigeria', code: '011' },
  { name: 'United Bank For Africa (UBA)', code: '033' },
  { name: 'Kuda Microfinance Bank', code: '50211' },
  { name: 'OPay Digital Services', code: '999992' },
  { name: 'Palmpay', code: '999991' },
  { name: 'Moniepoint Microfinance Bank', code: '50515' },
  { name: 'Fidelity Bank', code: '070' },
  { name: 'Stanbic IBTC Bank', code: '221' },
  { name: 'First City Monument Bank (FCMB)', code: '214' },
  { name: 'Sterling Bank', code: '232' },
  { name: 'Wema Bank', code: '035' },
  { name: 'Union Bank of Nigeria', code: '032' },
  { name: 'Polaris Bank', code: '076' },
  { name: 'Ecobank Nigeria', code: '050' },
  { name: 'Keystone Bank', code: '082' },
  { name: 'Jaiz Bank', code: '301' },
  { name: 'Taj Bank', code: '302' },
  { name: 'VFD Microfinance Bank', code: '566' },
  { name: 'Rubies Bank', code: '125' },
  { name: 'Carbon', code: '565' }
];

// Get List of Nigerian Banks for Expert Withdrawals
app.get('/api/paystack/banks', async (req, res) => {
  try {
    if (PAYSTACK_SECRET_KEY) {
      try {
        const response = await fetch('https://api.paystack.co/bank?country=nigeria&perPage=100', {
          headers: { Authorization: `Bearer ${PAYSTACK_SECRET_KEY}` }
        });
        const data = await response.json();
        if (response.ok && data.status && Array.isArray(data.data) && data.data.length > 0) {
          return res.status(200).json(data.data.map(b => ({ name: b.name, code: b.code })));
        }
      } catch (e) {
        console.warn('Paystack live bank fetch fallback to curated list');
      }
    }
    res.status(200).json(TOP_NIGERIAN_BANKS);
  } catch (error) {
    res.status(200).json(TOP_NIGERIAN_BANKS);
  }
});

// Resolve Nigerian NUBAN Bank Account Number Live
app.post('/api/paystack/resolve-account', authenticateToken, async (req, res) => {
  try {
    const { accountNumber, bankCode } = req.body;
    if (!accountNumber || !bankCode) {
      return res.status(400).json({ error: 'Account number and bank code are required' });
    }

    const cleanAcc = String(accountNumber).trim();
    if (cleanAcc.length !== 10) {
      return res.status(400).json({ error: 'Nigerian NUBAN account number must be exactly 10 digits' });
    }

    if (PAYSTACK_SECRET_KEY) {
      try {
        const response = await fetch(`https://api.paystack.co/bank/resolve?account_number=${encodeURIComponent(cleanAcc)}&bank_code=${encodeURIComponent(bankCode)}`, {
          headers: { Authorization: `Bearer ${PAYSTACK_SECRET_KEY}` }
        });
        const data = await response.json();
        if (response.ok && data.status && data.data?.account_name) {
          return res.status(200).json({
            accountName: data.data.account_name,
            accountNumber: data.data.account_number
          });
        } else {
          return res.status(400).json({ error: data.message || 'Could not resolve account name. Please verify bank and account number.' });
        }
      } catch (err) {
        console.error('Paystack resolve error:', err.message);
      }
    }

    // Fallback simulation for testing without live keys
    const fallbackName = `${req.user.firstname.toUpperCase()} ${req.user.lastname.toUpperCase()} (VERIFIED)`;
    res.status(200).json({ accountName: fallbackName, accountNumber: cleanAcc });
  } catch (error) {
    res.status(500).json({ error: 'Account resolution temporary error' });
  }
});

// ── WITHDRAWAL & TRANSACTIONS ROUTES (3RD FRIDAY SCHEDULE + INSTANT PAYSTACK TRANSFER) ── //

// Helper: Calculate 3rd Friday window & next occurrence in Nigeria time (Africa/Lagos)
function getThirdFridayInfo(now = new Date()) {
  const lagosNow = new Date(now.toLocaleString('en-US', { timeZone: 'Africa/Lagos' }));
  const dayOfWeek = lagosNow.getDay(); // 0 = Sun, 5 = Fri
  const dayOfMonth = lagosNow.getDate();
  const isOpen = (dayOfWeek === 5 && dayOfMonth >= 15 && dayOfMonth <= 21);

  // Find next third Friday (always falls on days 15–21)
  let nextThirdFridayDate = null;
  for (let d = 15; d <= 21; d++) {
    const candidate = new Date(lagosNow.getFullYear(), lagosNow.getMonth(), d, 23, 59, 59, 999);
    if (candidate.getDay() === 5) {
      if (candidate >= lagosNow) {
        nextThirdFridayDate = candidate;
      }
      break;
    }
  }

  if (!nextThirdFridayDate) {
    const nextMonthYear = lagosNow.getMonth() === 11 ? lagosNow.getFullYear() + 1 : lagosNow.getFullYear();
    const nextMonth = (lagosNow.getMonth() + 1) % 12;
    for (let d = 15; d <= 21; d++) {
      const candidate = new Date(nextMonthYear, nextMonth, d, 23, 59, 59, 999);
      if (candidate.getDay() === 5) {
        nextThirdFridayDate = candidate;
        break;
      }
    }
  }

  const nextDateFormatted = nextThirdFridayDate.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const startOfToday = new Date(lagosNow.getFullYear(), lagosNow.getMonth(), lagosNow.getDate());
  const startOfNext = new Date(
    nextThirdFridayDate.getFullYear(),
    nextThirdFridayDate.getMonth(),
    nextThirdFridayDate.getDate()
  );
  const daysUntil = isOpen
    ? 0
    : Math.max(1, Math.round((startOfNext.getTime() - startOfToday.getTime()) / (1000 * 60 * 60 * 24)));

  return {
    isOpen,
    scheduleDay: '3rd Friday',
    nextThirdFriday: nextDateFormatted,
    nextThirdSaturday: nextDateFormatted, // Legacy alias for backwards compatibility
    daysUntilNext: daysUntil,
    message: isOpen
      ? 'The monthly payout window is OPEN today! Instant bank transfers are active until 11:59 PM WAT.'
      : `Withdrawals open exclusively on the 3rd Friday of every month. Next window: ${nextDateFormatted} (${daysUntil} day${daysUntil === 1 ? '' : 's'} away).`,
  };
}

// Get Withdrawal Window Status
app.get('/api/wallet/withdrawal-window', (req, res) => {
  const info = getThirdFridayInfo(new Date());
  res.status(200).json(info);
});

// Helper: Refund failed withdrawal back to user atomically
async function refundFailedWithdrawal({ withdrawal, reason }) {
  if (!withdrawal || withdrawal.status === 'rejected' || withdrawal.status === 'failed') return null;

  withdrawal.status = 'failed';
  withdrawal.rejectionReason = reason || 'Bank transfer could not be completed';
  await withdrawal.save();

  const refundAmt = Number(withdrawal.amount) || 0;
  let updatedUser = null;
  if (withdrawal.userId && refundAmt > 0) {
    updatedUser = await User.findByIdAndUpdate(
      withdrawal.userId,
      { $inc: { walletBalance: refundAmt } },
      { new: true }
    );
  }

  await Transaction.findOneAndUpdate(
    { reference: withdrawal.reference },
    { $set: { status: 'failed', description: `Instant payout failed: ${withdrawal.rejectionReason}` } }
  );

  if (updatedUser && refundAmt > 0) {
    await Transaction.create({
      userId: updatedUser._id,
      userEmail: updatedUser.email,
      userName: `${updatedUser.firstname} ${updatedUser.lastname || ''}`.trim(),
      type: 'wallet_refund',
      amount: refundAmt,
      direction: 'credit',
      reference: `REF-${withdrawal.reference || Date.now()}`,
      status: 'success',
      description: `Automatic refund for failed bank transfer (${withdrawal.rejectionReason})`,
      metadata: { withdrawalId: withdrawal._id },
    }).catch(() => {});

    await createInAppNotification({
      userEmail: updatedUser.email,
      title: '⚠️ Bank Transfer Returned to Wallet',
      message: `Your instant payout of ₦${refundAmt.toLocaleString()} could not complete (${withdrawal.rejectionReason}). The full amount has been returned to your wallet.`,
      type: 'order',
    });
  }

  return updatedUser;
}

// Request Instant Automated Bank Withdrawal (Customers, Experts, Store Vendors, Food Vendors — 3rd Friday of every month)
app.post('/api/wallet/withdraw', authenticateToken, async (req, res) => {
  try {
    const { amount, bankName, bankCode, accountNumber, accountName } = req.body;
    const withdrawAmount = Number(amount);

    // Enforce 3rd Friday of the Month schedule (allow admin / env override)
    const windowInfo = getThirdFridayInfo(new Date());
    const allowAnytime = process.env.ALLOW_ANYTIME_WITHDRAWALS === 'true' || req.user.role === 'admin';
    if (!windowInfo.isOpen && !allowAnytime) {
      return res.status(403).json({
        error: `Withdrawals can only be requested on the 3rd Friday of every month. Next window opens on ${windowInfo.nextThirdFriday}.`,
        windowInfo,
      });
    }

    if (!withdrawAmount || withdrawAmount < 1000) {
      return res.status(400).json({ error: 'Minimum withdrawal amount is ₦1,000' });
    }
    if (!bankName || !bankCode || !accountNumber || !accountName) {
      return res.status(400).json({ error: 'Complete bank account details and bank code are required' });
    }

    const cleanAcc = String(accountNumber).trim();
    const cleanBankCode = String(bankCode).trim();
    const cleanAccName = String(accountName).trim();
    const cleanBankName = String(bankName).trim();

    if (!/^\d{10}$/.test(cleanAcc)) {
      return res.status(400).json({ error: 'Account number must be a valid 10-digit NUBAN number' });
    }

    // Atomic balance deduction — prevents double-withdraw race conditions
    const updatedUser = await User.findOneAndUpdate(
      { _id: req.user._id, walletBalance: { $gte: withdrawAmount } },
      { $inc: { walletBalance: -withdrawAmount } },
      { new: true }
    );
    if (!updatedUser) {
      const userCheck = await User.findById(req.user._id).lean();
      const bal = userCheck?.walletBalance ?? 0;
      return res.status(400).json({
        error: `Insufficient withdrawable balance (₦${bal.toLocaleString()}). Requested: ₦${withdrawAmount.toLocaleString()}`,
      });
    }

    const ref = `WD-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const userDisplayName =
      updatedUser.businessName ||
      `${updatedUser.firstname || ''} ${updatedUser.lastname || ''}`.trim() ||
      updatedUser.email;

    let transferStatus = 'processing';
    let recipientCode = '';
    let transferCode = '';
    let paystackTransferState = '';

    // ── Instant Automated Transfer via Paystack Transfers API ──
    if (PAYSTACK_SECRET_KEY) {
      try {
        // Step 1: Create or reuse Paystack NUBAN transfer recipient
        const recRes = await fetch('https://api.paystack.co/transferrecipient', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            type: 'nuban',
            name: cleanAccName,
            account_number: cleanAcc,
            bank_code: cleanBankCode,
            currency: 'NGN',
          }),
        });
        const recData = await recRes.json();

        if (!recRes.ok || !recData?.status || !recData?.data?.recipient_code) {
          // Refund debited balance immediately if recipient creation failed
          await User.findByIdAndUpdate(updatedUser._id, { $inc: { walletBalance: withdrawAmount } });
          return res.status(400).json({
            error: recData?.message || 'Could not verify bank recipient with Paystack. Your balance was not deducted.',
          });
        }

        recipientCode = recData.data.recipient_code;

        // Step 2: Initiate instant NGN transfer
        const transferRes = await fetch('https://api.paystack.co/transfer', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            source: 'balance',
            amount: Math.round(withdrawAmount * 100),
            recipient: recipientCode,
            reference: ref.toLowerCase(),
            reason: `StyleCorner instant payout to ${cleanAccName}`,
          }),
        });
        const transferData = await transferRes.json();

        if (!transferRes.ok || !transferData?.status) {
          // Refund debited balance immediately so user never loses funds
          await User.findByIdAndUpdate(updatedUser._id, { $inc: { walletBalance: withdrawAmount } });
          return res.status(400).json({
            error: transferData?.message || 'Instant bank transfer could not be initiated right now. Your balance was restored.',
          });
        }

        transferCode = transferData.data?.transfer_code || '';
        paystackTransferState = String(transferData.data?.status || '').toLowerCase();

        if (paystackTransferState === 'success') {
          transferStatus = 'completed';
        } else {
          // 'pending' or 'otp' — queued by Paystack NIP / awaiting webhook
          transferStatus = 'processing';
        }
      } catch (psErr) {
        console.error('[Instant Transfer] Paystack API network error:', psErr.message);
        await User.findByIdAndUpdate(updatedUser._id, { $inc: { walletBalance: withdrawAmount } });
        return res.status(502).json({
          error: 'Could not reach bank transfer gateway. Your wallet balance remains safe.',
        });
      }
    }

    const withdrawal = new Withdrawal({
      userId: updatedUser._id,
      userEmail: updatedUser.email,
      expertName: userDisplayName,
      userRole: updatedUser.role || 'customer',
      amount: withdrawAmount,
      bankName: cleanBankName,
      bankCode: cleanBankCode,
      accountNumber: cleanAcc,
      accountName: cleanAccName,
      status: transferStatus,
      transferMode: PAYSTACK_SECRET_KEY ? 'instant_paystack' : 'queued',
      reference: ref,
      paystackRecipientCode: recipientCode,
      paystackTransferCode: transferCode,
      settledAt: transferStatus === 'completed' ? new Date() : undefined,
    });
    await withdrawal.save();

    const txn = new Transaction({
      userId: updatedUser._id,
      userEmail: updatedUser.email,
      userName: `${updatedUser.firstname} ${updatedUser.lastname || ''}`.trim(),
      type: 'withdrawal',
      amount: withdrawAmount,
      direction: 'debit',
      reference: ref,
      status: transferStatus === 'completed' ? 'success' : 'pending',
      description: `Instant payout to ${cleanBankName} (${cleanAcc})`,
      metadata: {
        withdrawalId: withdrawal._id,
        paystackTransferCode: transferCode,
        bankDetails: { bankName: cleanBankName, accountNumber: cleanAcc, accountName: cleanAccName },
      },
    });
    await txn.save();

    const isInstantCompleted = transferStatus === 'completed';

    // Notify account holder
    await createInAppNotification({
      userEmail: updatedUser.email,
      title: isInstantCompleted ? '💸 Instant Bank Payout Sent!' : '⚡ Instant Bank Transfer Initiated!',
      message: isInstantCompleted
        ? `₦${withdrawAmount.toLocaleString()} has been transferred instantly to ${cleanBankName} (${cleanAcc}).`
        : `₦${withdrawAmount.toLocaleString()} instant transfer to ${cleanBankName} (${cleanAcc}) is on the way via NIP.`,
      type: 'order',
    });

    await sendNotificationSafe(
      updatedUser.email,
      `${isInstantCompleted ? 'Instant Payout Sent' : 'Instant Transfer Initiated'}: ₦${withdrawAmount.toLocaleString()} 🏦`,
      `Hi ${updatedUser.firstname},\n\nYour instant bank withdrawal of ₦${withdrawAmount.toLocaleString()} has been dispatched automatically.\n\nPayout Details:\n- Amount: ₦${withdrawAmount.toLocaleString()}\n- Bank: ${cleanBankName}\n- Account Number: ${cleanAcc}\n- Account Name: ${cleanAccName}\n- Status: ${isInstantCompleted ? 'Completed' : 'In Transit (NIP)'}\n- Reference: ${ref}\n\nThank you for using StyleCorner!`
    );

    const adminEmail = process.env.ADMIN_EMAIL || process.env.EMAIL_USER || process.env.BREVO_SMTP_LOGIN;
    if (adminEmail && adminEmail !== updatedUser.email) {
      await sendNotificationSafe(
        adminEmail,
        `⚡ Instant Payout (${updatedUser.role}): ${userDisplayName} (₦${withdrawAmount.toLocaleString()})`,
        `AUTOMATED PAYOUT NOTICE\n\nAccount: ${userDisplayName} (${updatedUser.email} · ${updatedUser.role})\nAmount: ₦${withdrawAmount.toLocaleString()}\nBank: ${cleanBankName} — ${cleanAcc} (${cleanAccName})\nStatus: ${transferStatus}\nPaystack Code: ${transferCode || 'N/A'}\nReference: ${ref}`
      );
    }

    res.status(200).json({
      message:
        paystackTransferState === 'otp'
          ? `Transfer queued (${ref}). Note: Disable Paystack Transfer OTP in your Paystack settings for zero-click settlement.`
          : isInstantCompleted
          ? `₦${withdrawAmount.toLocaleString()} sent instantly to ${cleanBankName}!`
          : `₦${withdrawAmount.toLocaleString()} instant bank transfer initiated! Funds arrive shortly.`,
      walletBalance: updatedUser.walletBalance,
      withdrawal,
    });
  } catch (error) {
    console.error('Withdrawal error:', error);
    res.status(500).json({ error: 'Failed to process withdrawal request' });
  }
});

// Paystack Webhook for Automatic Transfer Status Updates (transfer.success / transfer.failed / transfer.reversed)
app.post('/api/paystack/webhook', async (req, res) => {
  try {
    if (!PAYSTACK_SECRET_KEY) return res.sendStatus(200);
    const sig = req.headers['x-paystack-signature'];
    const raw = req.rawBody ? req.rawBody : Buffer.from(JSON.stringify(req.body || {}));
    const expectedSig = crypto.createHmac('sha512', PAYSTACK_SECRET_KEY).update(raw).digest('hex');

    if (!sig || sig !== expectedSig) {
      return res.status(401).json({ error: 'Invalid Paystack webhook signature' });
    }

    const event = req.body;
    const evtName = String(event?.event || '').toLowerCase();
    const evtData = event?.data || {};
    const transferRef = String(evtData.reference || '').toUpperCase();
    const transferCode = evtData.transfer_code || '';

    if (evtName === 'transfer.success') {
      const withdrawal = await Withdrawal.findOne({
        $or: [
          ...(transferCode ? [{ paystackTransferCode: transferCode }] : []),
          ...(transferRef ? [{ reference: new RegExp('^' + escapeRegex(transferRef) + '$', 'i') }] : []),
        ],
      });
      if (withdrawal && withdrawal.status !== 'completed') {
        withdrawal.status = 'completed';
        withdrawal.settledAt = new Date();
        await withdrawal.save();

        await Transaction.findOneAndUpdate(
          { reference: withdrawal.reference },
          { $set: { status: 'success' } }
        );

        await createInAppNotification({
          userEmail: withdrawal.userEmail,
          title: '💸 Bank Transfer Completed!',
          message: `₦${withdrawal.amount.toLocaleString()} has landed in ${withdrawal.bankName} (${withdrawal.accountNumber}).`,
          type: 'order',
        });
      }
    } else if (evtName === 'transfer.failed' || evtName === 'transfer.reversed') {
      const withdrawal = await Withdrawal.findOne({
        $or: [
          ...(transferCode ? [{ paystackTransferCode: transferCode }] : []),
          ...(transferRef ? [{ reference: new RegExp('^' + escapeRegex(transferRef) + '$', 'i') }] : []),
        ],
      });
      if (withdrawal && withdrawal.status !== 'failed' && withdrawal.status !== 'rejected') {
        await refundFailedWithdrawal({
          withdrawal,
          reason: evtData.complete_message || evtData.reason || 'Transfer reversed by bank',
        });
      }
    }

    res.sendStatus(200);
  } catch (err) {
    console.error('[Paystack Webhook] Error:', err.message);
    res.sendStatus(200);
  }
});

// Get User's Wallet Transaction History
app.get('/api/wallet/transactions', authenticateToken, async (req, res) => {
  try {
    const transactions = await Transaction.find({
      $or: [{ userId: req.user._id }, { userEmail: req.user.email }]
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    res.status(200).json(transactions);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch transaction history' });
  }
});

// Get User's Payout / Withdrawal History
app.get('/api/wallet/withdrawals', authenticateToken, async (req, res) => {
  try {
    const withdrawals = await Withdrawal.find({
      $or: [{ userId: req.user._id }, { userEmail: req.user.email }]
    })
      .sort({ createdAt: -1 })
      .lean();
    res.status(200).json(withdrawals);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch withdrawals' });
  }
});

// ── ADMIN WITHDRAWALS & PAYOUT MANAGEMENT ── //

// Get all expert withdrawals (Admin only)
app.get('/api/admin/withdrawals', authenticateAdmin, async (req, res) => {
  try {
    const { status } = req.query;
    const query = {};
    if (status && status !== 'all') {
      query.status = status;
    }
    const withdrawals = await Withdrawal.find(query)
      .sort({ createdAt: -1 })
      .lean();
    res.status(200).json(withdrawals);
  } catch (error) {
    console.error('Failed to fetch admin withdrawals:', error);
    res.status(500).json({ error: 'Failed to fetch withdrawals' });
  }
});

// Update withdrawal status (Settle/Complete or Reject & Refund)
app.put('/api/admin/withdrawals/:id/status', authenticateAdmin, async (req, res) => {
  try {
    const { status, rejectionReason } = req.body;
    if (!['completed', 'rejected', 'processing'].includes(status)) {
      return res.status(400).json({ error: 'Invalid withdrawal status' });
    }

    const withdrawal = await Withdrawal.findById(req.params.id);
    if (!withdrawal) {
      return res.status(404).json({ error: 'Withdrawal record not found' });
    }

    if (withdrawal.status === 'completed') {
      return res.status(400).json({ error: 'Withdrawal has already been marked completed.' });
    }
    if (withdrawal.status === 'rejected') {
      return res.status(400).json({ error: 'Withdrawal has already been rejected and refunded.' });
    }

    withdrawal.status = status;

    if (status === 'completed') {
      withdrawal.settledAt = new Date();

      // Update associated Transaction to success
      await Transaction.findOneAndUpdate(
        { reference: withdrawal.reference },
        { $set: { status: 'success' } }
      );

      // Notify Expert
      await createInAppNotification({
        userEmail: withdrawal.userEmail,
        title: '💸 Payout Settled & Transferred!',
        message: `Your withdrawal of ₦${withdrawal.amount.toLocaleString()} to ${withdrawal.bankName} (${withdrawal.accountNumber}) has been completed.`,
        type: 'order'
      });

      await sendNotificationSafe(
        withdrawal.userEmail,
        `Payout Completed: ₦${withdrawal.amount.toLocaleString()} 💸`,
        `Hi ${withdrawal.expertName},\n\nYour withdrawal of ₦${withdrawal.amount.toLocaleString()} has been successfully processed and transferred to your bank account.\n\nBank: ${withdrawal.bankName}\nAccount: ${withdrawal.accountNumber} (${withdrawal.accountName})\nReference: ${withdrawal.reference}\n\nThank you for being a valued professional with Style Corner!`
      );

    } else if (status === 'rejected') {
      withdrawal.rejectionReason = rejectionReason || 'Payout request rejected by admin';

      // Refund the debited funds back to expert's wallet (lookup by userId or email fallback)
      let expert = null;
      if (withdrawal.userId) {
        try {
          expert = await User.findById(withdrawal.userId);
        } catch (e) {}
      }
      if (!expert && withdrawal.userEmail) {
        expert = await User.findOne({
          email: new RegExp('^' + escapeRegex(withdrawal.userEmail.trim()) + '$', 'i')
        });
      }

      if (expert) {
        const refundAmt = Number(withdrawal.amount) || 0;
        const updatedExpert = await User.findByIdAndUpdate(
          expert._id,
          { $inc: { walletBalance: refundAmt } },
          { new: true }
        );
        const newBal = updatedExpert?.walletBalance ?? 0;
        console.log(`[PAYOUT REFUND] ₦${refundAmt} refunded to expert ${expert.email}. New balance: ₦${newBal}`);

        // Update original transaction to failed
        await Transaction.findOneAndUpdate(
          { reference: withdrawal.reference },
          { $set: { status: 'failed', description: `Withdrawal rejected: ${withdrawal.rejectionReason}` } }
        );

        // Record a refund transaction
        const refundRef = `REF-${withdrawal.reference || Date.now()}`;
        const refundTxn = new Transaction({
          userId: expert._id,
          userEmail: expert.email,
          userName: `${expert.firstname} ${expert.lastname || ''}`.trim(),
          type: 'wallet_refund',
          amount: refundAmt,
          direction: 'credit',
          reference: refundRef,
          status: 'success',
          description: `Refund for rejected payout: ${withdrawal.rejectionReason}`,
          metadata: { withdrawalId: withdrawal._id }
        });
        await refundTxn.save();
      } else {
        console.warn(`[PAYOUT REFUND WARNING] Could not find expert for withdrawal ${withdrawal._id} (email: ${withdrawal.userEmail})`);
      }

      // Notify Expert
      await createInAppNotification({
        userEmail: withdrawal.userEmail,
        title: '⚠️ Payout Request Declined',
        message: `Your withdrawal of ₦${withdrawal.amount.toLocaleString()} was declined (${withdrawal.rejectionReason}). ₦${withdrawal.amount.toLocaleString()} has been refunded to your wallet.`,
        type: 'order'
      });

      await sendNotificationSafe(
        withdrawal.userEmail,
        `Payout Request Declined — Funds Refunded to Wallet`,
        `Hi ${withdrawal.expertName},\n\nYour withdrawal request of ₦${withdrawal.amount.toLocaleString()} (Ref: ${withdrawal.reference}) could not be completed.\n\nReason: ${withdrawal.rejectionReason}\n\nThe full amount of ₦${withdrawal.amount.toLocaleString()} has been refunded to your Atelier Wallet balance.\nPlease review your bank details or contact support if needed.`
      );
    }

    await withdrawal.save();

    res.status(200).json({
      message: status === 'completed' ? 'Payout marked as settled!' : 'Payout declined and refunded to expert wallet.',
      withdrawal
    });
  } catch (error) {
    console.error('Failed to update withdrawal status:', error);
    res.status(500).json({ error: 'Failed to update withdrawal status' });
  }
});

// ── PERSONAL ASSISTANT ($5.00 USD / 30-DAY SUBSCRIPTION) ROUTES ────────────────

// Get current Personal Assistant subscription status (auto-deactivates if 30 days elapsed)
app.get('/api/assistant/status', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password -otpCode -otpExpiresAt');
    if (!user) return res.status(404).json({ error: 'User not found' });
    const statusPayload = await syncAssistantSubscriptionStatus(user);
    res.status(200).json(statusPayload);
  } catch (err) {
    console.error('Assistant status error:', err);
    res.status(500).json({ error: 'Failed to check Personal Assistant status' });
  }
});

// Subscribe / Renew CORA Personal Assistant (₦5,200 NGN for 30 days via Wallet or Paystack)
app.post('/api/assistant/subscribe', authenticateToken, async (req, res) => {
  try {
    const { reference, paymentMethod = 'paystack' } = req.body || {};
    const method = paymentMethod === 'wallet' ? 'wallet' : 'paystack';

    let finalRef = String(reference || '').trim();
    let user = null;

    if (method === 'wallet') {
      finalRef = finalRef || `CORA-WAL-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      const dupTxn = await Transaction.findOne({ reference: finalRef }).lean();
      if (dupTxn) {
        return res.status(400).json({ error: 'Duplicate wallet reference. Please try again.' });
      }

      user = await User.findOneAndUpdate(
        { _id: req.user._id, walletBalance: { $gte: ASSISTANT_MONTHLY_PRICE_NGN } },
        { $inc: { walletBalance: -ASSISTANT_MONTHLY_PRICE_NGN } },
        { new: true }
      ).select('-password -otpCode -otpExpiresAt');

      if (!user) {
        return res.status(400).json({
          error: `Insufficient wallet balance — you need ₦${ASSISTANT_MONTHLY_PRICE_NGN.toLocaleString()} in your StyleCorner Wallet or pay via Paystack.`,
        });
      }
    } else {
      if (!finalRef) {
        return res.status(400).json({ error: 'Payment reference is required.' });
      }

      const existingTxn = await Transaction.findOne({ reference: finalRef }).lean();
      if (existingTxn) {
        return res.status(400).json({ error: 'This payment reference has already been used.' });
      }

      user = await User.findById(req.user._id).select('-password -otpCode -otpExpiresAt');
      if (!user) return res.status(404).json({ error: 'User not found' });

      if (PAYSTACK_SECRET_KEY) {
        try {
          const psRes = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(finalRef)}`, {
            method: 'GET',
            headers: { Authorization: `Bearer ${PAYSTACK_SECRET_KEY}` },
          });
          const psData = await psRes.json();
          if (!psRes.ok || !psData?.status || psData.data?.status !== 'success') {
            return res.status(400).json({ error: 'Payment verification failed on Paystack. Please complete payment first.' });
          }

          const paidCurrency = String(psData.data.currency || 'NGN').toUpperCase();
          const paidMinor = Number(psData.data.amount || 0);
          const validNgn = paidCurrency === 'NGN' && paidMinor >= (ASSISTANT_MONTHLY_PRICE_NGN - 10) * 100;

          if (!validNgn) {
            return res.status(400).json({
              error: `Payment amount does not cover the ₦${ASSISTANT_MONTHLY_PRICE_NGN.toLocaleString()}/month CORA Personal Assistant plan.`,
            });
          }
        } catch (err) {
          console.error('Paystack assistant verify error:', err.message);
          return res.status(502).json({ error: 'Could not verify payment with Paystack right now.' });
        }
      }
    }

    const now = new Date();
    const expiresAt = new Date(now.getTime() + ASSISTANT_DURATION_DAYS * 24 * 60 * 60 * 1000);

    user.assistantSubscription = {
      active: true,
      plan: 'monthly_5200_ngn',
      priceNgn: ASSISTANT_MONTHLY_PRICE_NGN,
      currency: 'NGN',
      startedAt: now,
      expiresAt,
      deactivatedAt: undefined,
      renewalReminderSentForPeriod: undefined,
      lastReference: finalRef,
      history: [
        ...(Array.isArray(user.assistantSubscription?.history) ? user.assistantSubscription.history.slice(-11) : []),
        {
          reference: finalRef,
          priceNgn: ASSISTANT_MONTHLY_PRICE_NGN,
          currency: 'NGN',
          startedAt: now,
          expiresAt,
          createdAt: now,
        },
      ],
    };
    await user.save();

    await Transaction.create({
      userId: user._id,
      userEmail: user.email,
      userName: user.businessName || `${user.firstname || ''} ${user.lastname || ''}`.trim(),
      type: 'assistant_subscription',
      amount: ASSISTANT_MONTHLY_PRICE_NGN,
      direction: 'debit',
      reference: finalRef,
      status: 'success',
      description: `StyleCorner CORA Personal Assistant 30-Day Plan via ${method === 'wallet' ? 'Wallet' : 'Paystack'} (₦${ASSISTANT_MONTHLY_PRICE_NGN.toLocaleString()} NGN)`,
    }).catch(() => {});

    await createInAppNotification({
      userEmail: user.email,
      title: 'CORA Personal Assistant Unlocked! ✨',
      message: `Your ₦${ASSISTANT_MONTHLY_PRICE_NGN.toLocaleString()}/mo CORA Assistant is active for 30 days (renews ${expiresAt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}).`,
      type: 'system',
    });

    await sendNotificationSafe(
      user.email,
      `CORA Personal Assistant Unlocked (₦${ASSISTANT_MONTHLY_PRICE_NGN.toLocaleString()} / 30 Days) ✨`,
      `Hi ${user.firstname || 'Member'},\n\nYour StyleCorner CORA Personal Assistant is now active for 30 days!\n\n- Payment Method: ${method === 'wallet' ? 'StyleCorner Wallet' : 'Paystack'}\n- Plan: Monthly Personal Assistant (₦${ASSISTANT_MONTHLY_PRICE_NGN.toLocaleString()} NGN)\n- Active Until: ${expiresAt.toLocaleDateString('en-US', { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' })}\n- Reference: ${finalRef}\n\nWe will remind you 3 days before expiry; after 30 days, CORA automatically pauses until renewed.\n\nWarm regards,\nStyleCorner Atelier`
    );

    const statusPayload = buildAssistantStatusPayload(user);
    res.status(200).json({
      message: `CORA Personal Assistant unlocked for 30 days via ${method === 'wallet' ? 'Wallet' : 'Paystack'} (₦${ASSISTANT_MONTHLY_PRICE_NGN.toLocaleString()}/mo)!`,
      assistantSubscription: user.assistantSubscription,
      status: statusPayload,
      user,
    });
  } catch (err) {
    console.error('Assistant subscribe error:', err);
    res.status(500).json({ error: 'Failed to activate CORA subscription' });
  }
});

// Shared CORA Live Dashboard Detection Engine (scans real MongoDB records per role)
async function buildCoraDiagnosticsForUser(user) {
  const role = user.role === 'expert' ? 'staff' : user.role;
  const firstName = user.firstname || 'there';
  const walletFormatted = `₦${Number(user.walletBalance || 0).toLocaleString()}`;
  const windowInfo = getThirdFridayInfo(new Date());
  const detections = [];

  if (role === 'customer') {
    const [bookings, orders] = await Promise.all([
      Booking.find({ clientEmail: new RegExp('^' + escapeRegex(user.email) + '$', 'i') }).sort({ createdAt: -1 }).lean(),
      Order.find({ email: new RegExp('^' + escapeRegex(user.email) + '$', 'i') }).sort({ createdAt: -1 }).lean(),
    ]);
    const unpaidBookings = bookings.filter((b) => !isBookingPaid(b.paymentStatus) && !['cancelled', 'rejected'].includes((b.status || '').toLowerCase()));
    const upcomingAccepted = bookings.filter((b) => ['accepted', 'confirmed'].includes((b.status || '').toLowerCase()));
    const activeOrders = orders.filter((o) => (o.status || '').toLowerCase() !== 'delivered');
    const missingAddress = !(user.address || user.street || '').trim();

    if (unpaidBookings.length > 0) {
      detections.push({
        id: 'cust-unpaid-booking',
        severity: 'urgent',
        title: `${unpaidBookings.length} Unpaid Booking Request`,
        detail: `Complete payment for "${unpaidBookings[0].service}" so ${unpaidBookings[0].stylist || 'your expert'} can confirm your slot.`,
        actionLabel: 'Complete Payment',
        path: '/my-bookings',
      });
    }
    if (upcomingAccepted.length > 0) {
      detections.push({
        id: 'cust-pass-ready',
        severity: 'good',
        title: 'QR Check-In Pass Ready',
        detail: `"${upcomingAccepted[0].service}" with ${upcomingAccepted[0].stylist} is confirmed for ${upcomingAccepted[0].date}.`,
        actionLabel: 'View Bookings',
        path: '/my-bookings',
      });
    }
    if (activeOrders.length > 0) {
      const ord = activeOrders[0];
      detections.push({
        id: 'cust-active-order',
        severity: 'tip',
        title: `${activeOrders.length} Active Delivery (${ord.trackingStatus || ord.status})`,
        detail: `Order #${String(ord._id).slice(-6).toUpperCase()} from ${ord.vendorName || 'StyleCorner'} is in progress.`,
        actionLabel: 'Track Order',
        path: `/order-tracking/${ord._id}`,
      });
    }
    if (missingAddress) {
      detections.push({
        id: 'cust-missing-address',
        severity: 'tip',
        title: 'Add Delivery Address for Faster Checkout',
        detail: 'Saving your street address speeds up Store & Food checkout plus local expert matching.',
        actionLabel: 'Update Profile',
        path: '/profile',
      });
    }

    return {
      role,
      firstName,
      walletFormatted,
      windowInfo,
      detections,
      raw: { bookings, orders, unpaidBookings, upcomingAccepted, activeOrders, missingAddress },
    };
  }

  if (role === 'staff') {
    const staffName = `${user.firstname || ''} ${user.lastname || ''}`.trim();
    const nameQueries = [{ stylistId: user._id }];
    if (user.email) nameQueries.push({ stylistEmail: new RegExp('^' + escapeRegex(user.email) + '$', 'i') });
    if (staffName) nameQueries.push({ stylist: new RegExp('^' + escapeRegex(staffName) + '$', 'i') });

    const bookings = await Booking.find({ $or: nameQueries }).sort({ createdAt: -1 }).lean();
    const pending = bookings.filter((b) => b.status === 'pending');
    const acceptedPaid = bookings.filter((b) => b.status === 'accepted' && isBookingPaid(b.paymentStatus));
    const completed = bookings.filter((b) => b.status === 'completed');
    const unpriced = (user.services || []).filter((s) => !s.price || Number(String(s.price).replace(/[^\d.]/g, '')) <= 0);
    const portfolioCount = Array.isArray(user.portfolio) ? user.portfolio.length : 0;

    if (pending.length > 0) {
      detections.push({
        id: 'exp-pending-bookings',
        severity: 'urgent',
        title: `${pending.length} Paid Booking Request${pending.length > 1 ? 's' : ''} Waiting`,
        detail: `${pending[0].clientName || 'A client'} booked "${pending[0].service}" for ${pending[0].date}. Accept to lock in escrow!`,
        actionLabel: 'Review Requests',
        path: '/expert/appointments',
      });
    }
    if (unpriced.length > 0) {
      detections.push({
        id: 'exp-unpriced',
        severity: 'urgent',
        title: `${unpriced.length} Service${unpriced.length > 1 ? 's' : ''} Missing Prices`,
        detail: `Set prices for ${unpriced.map((s) => s.name).slice(0, 2).join(', ')} so clients see your rates directly.`,
        actionLabel: 'Set Prices',
        path: '/expert/profile-edit',
      });
    }
    if (acceptedPaid.length > 0) {
      detections.push({
        id: 'exp-checkin-ready',
        severity: 'tip',
        title: `${acceptedPaid.length} Confirmed Session${acceptedPaid.length > 1 ? 's' : ''} Ready for Check-In`,
        detail: 'Validate client QR Check-In Pass when the session finishes to release earnings to your wallet.',
        actionLabel: 'Open Check-In',
        path: '/expert/check-in',
      });
    }
    if (portfolioCount < 3 || !user.avatarUrl || !user.businessName) {
      detections.push({
        id: 'exp-profile-boost',
        severity: 'tip',
        title: 'Boost Your AI Matcher Ranking',
        detail: portfolioCount < 3
          ? `Add ${3 - portfolioCount} more real work sample(s) to your Lookbook to rank higher.`
          : 'Add a studio name and crisp profile photo so clients recognize your brand.',
        actionLabel: portfolioCount < 3 ? 'Upload Lookbook' : 'Edit Studio',
        path: portfolioCount < 3 ? '/expert/portfolio' : '/expert/profile-edit',
      });
    }

    return {
      role,
      firstName,
      walletFormatted,
      windowInfo,
      detections,
      raw: { bookings, pending, acceptedPaid, completed, unpriced, portfolioCount },
    };
  }

  if (role === 'vendor') {
    const [products, orders] = await Promise.all([
      Product.find({ sellerType: 'vendor', vendorId: user._id }).lean(),
      Order.find({ sellerType: 'vendor', vendorId: user._id }).sort({ createdAt: -1 }).lean(),
    ]);
    const outOfStock = products.filter((p) => Number(p.stock ?? 20) <= 0);
    const lowStock = products.filter((p) => Number(p.stock ?? 20) > 0 && Number(p.stock ?? 20) <= 5);
    const pendingOrders = orders.filter((o) => (o.status || '').toLowerCase() !== 'delivered');
    const escrowFormatted = `₦${orders
      .filter((o) => !o.escrowReleased && (o.status || '').toLowerCase() !== 'delivered')
      .reduce((s, o) => s + (Number(o.totalPrice ?? o.price) || 0), 0)
      .toLocaleString()}`;

    if (pendingOrders.length > 0) {
      detections.push({
        id: 'vnd-pending-orders',
        severity: 'urgent',
        title: `${pendingOrders.length} Paid Order${pendingOrders.length > 1 ? 's' : ''} Awaiting Dispatch`,
        detail: `Pack & mark Delivered to release ${escrowFormatted} held in Escrow to your withdrawable wallet.`,
        actionLabel: 'Add / Manage Products',
        path: '/vendor-dashboard/product',
      });
    }
    if (outOfStock.length > 0 || lowStock.length > 0) {
      const affected = [...outOfStock, ...lowStock];
      detections.push({
        id: 'vnd-low-stock',
        severity: outOfStock.length > 0 ? 'urgent' : 'tip',
        title: `${affected.length} Inventory Item${affected.length > 1 ? 's' : ''} Need Restocking`,
        detail: `${affected.slice(0, 2).map((p) => `${p.title} (${p.stock ?? 20} left)`).join(', ')} running low.`,
        actionLabel: 'Update Stock',
        path: '/vendor-dashboard',
      });
    }
    if (!user.avatarUrl || !user.bio) {
      detections.push({
        id: 'vnd-store-polish',
        severity: 'tip',
        title: 'Complete Your Storefront Branding',
        detail: 'Stores with a crisp logo and bio convert noticeably better on the Vendors Marketplace.',
        actionLabel: 'View Storefront',
        path: `/vendor/${user._id}`,
      });
    }

    return {
      role,
      firstName,
      walletFormatted,
      windowInfo,
      detections,
      raw: { products, orders, outOfStock, lowStock, pendingOrders, escrowFormatted },
    };
  }

  if (role === 'food_vendor') {
    const [menu, orders] = await Promise.all([
      FoodItem.find({ vendorId: user._id }).lean(),
      Order.find({ sellerType: 'food_vendor', vendorId: user._id }).sort({ createdAt: -1 }).lean(),
    ]);
    const soldOut = menu.filter((m) => m.isAvailable === false);
    const activeTickets = orders.filter((o) => (o.status || '').toLowerCase() !== 'delivered');
    const escrowFormatted = `₦${activeTickets
      .filter((o) => !o.escrowReleased)
      .reduce((s, o) => s + (Number(o.totalPrice ?? o.price) || 0), 0)
      .toLocaleString()}`;

    if (activeTickets.length > 0) {
      detections.push({
        id: 'food-active-tickets',
        severity: 'urgent',
        title: `${activeTickets.length} Live Meal Ticket${activeTickets.length > 1 ? 's' : ''} in Queue`,
        detail: `Advance orders through Preparing -> Out for Delivery -> Delivered to unlock ${escrowFormatted} escrow.`,
        actionLabel: 'Open Food Menu',
        path: '/food-menu',
      });
    }
    if (soldOut.length > 0) {
      detections.push({
        id: 'food-sold-out',
        severity: 'tip',
        title: `${soldOut.length} Dish${soldOut.length > 1 ? 'es' : ''} Marked Sold Out`,
        detail: `${soldOut.slice(0, 2).map((d) => d.title).join(', ')} hidden from instant checkout until restocked.`,
        actionLabel: 'Add Dish / Snack',
        path: '/food-dashboard/item',
      });
    }
    if (menu.length < 3) {
      detections.push({
        id: 'food-expand-menu',
        severity: 'tip',
        title: 'Add Drinks or Small Chops Combos',
        detail: `You currently have ${menu.length} dish(es). Adding snacks or smoothies lifts average order value.`,
        actionLabel: 'Add Dish / Snack',
        path: '/food-dashboard/item',
      });
    }

    return {
      role,
      firstName,
      walletFormatted,
      windowInfo,
      detections,
      raw: { menu, orders, soldOut, activeTickets, escrowFormatted },
    };
  }

  return { role, firstName, walletFormatted, windowInfo, detections: [], raw: {} };
}

// Get CORA Live Dashboard Detections (Strictly gated by active 30-day ₦5,200/mo subscription)
app.get('/api/assistant/diagnostics', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password -otpCode -otpExpiresAt');
    if (!user) return res.status(404).json({ error: 'User not found' });

    const statusPayload = await syncAssistantSubscriptionStatus(user);
    if (!statusPayload.active) {
      return res.status(403).json({
        error: statusPayload.expired
          ? 'Your 30-day CORA subscription has expired. Renew for ₦5,200/mo to re-enable live smart detections.'
          : 'Unlock CORA for ₦5,200/mo to run live dashboard diagnostics.',
        subscriptionRequired: true,
        status: statusPayload,
      });
    }

    const diag = await buildCoraDiagnosticsForUser(user);
    res.status(200).json({
      detections: diag.detections,
      walletFormatted: diag.walletFormatted,
      nextPayoutWindow: diag.windowInfo?.nextThirdFriday || '3rd Friday',
      payoutWindowOpen: Boolean(diag.windowInfo?.isOpen),
      preferences: user.coraPreferences || null,
      status: statusPayload,
    });
  } catch (err) {
    console.error('CORA diagnostics error:', err);
    res.status(500).json({ error: 'CORA diagnostics temporarily unavailable' });
  }
});

// Shared Service, Area & Support Intelligence Tables for CORA Concierge
const CORA_SPECIALTIES = [
  { label: 'Hair Stylist', keywords: ['hair stylist', 'hairstylist', 'hair', 'braid', 'braider', 'knotless', 'locs', 'weave', 'wig', 'cornrow', 'silk press', 'dread', 'twist'], serviceQuery: 'Braids' },
  { label: 'Barber', keywords: ['barber', 'haircut', 'fade', 'lineup', 'line-up', 'beard', 'shave', 'trim', 'clipper', 'cut'], serviceQuery: 'Barber' },
  { label: 'Nail Tech', keywords: ['nail tech', 'nail technician', 'nail', 'nails', 'manicure', 'pedicure', 'acrylic', 'gel', 'polygel'], serviceQuery: 'Nails' },
  { label: 'Makeup Artist', keywords: ['makeup', 'mua', 'bridal', 'glam', 'beat', 'contour', 'brow', 'brows', 'facebeat'], serviceQuery: 'Makeup' },
  { label: 'Lash Tech', keywords: ['lash', 'lashes', 'mink', 'hybrid', 'volume', 'eyelash'], serviceQuery: 'Lashes' },
  { label: 'Tailor', keywords: ['tailor', 'sew', 'sewing', 'bespoke', 'asoebi', 'alteration', 'seamstress', 'agbada', 'outfit', 'fashion designer'], serviceQuery: 'Tailoring' },
  { label: 'Food & Snacks', keywords: ['food', 'meal', 'hungry', 'rice', 'jollof', 'snack', 'chops', 'grill', 'shawarma', 'eat', 'kitchen', 'suya', 'lunch', 'dinner', 'breakfast', 'restaurant'], serviceQuery: 'Food', isFood: true },
];

const CORA_AREAS = [
  'Lagos', 'Abuja', 'Ibadan', 'Port Harcourt', 'Lekki', 'Ikeja', 'Ikoyi', 'Victoria Island',
  'Yaba', 'Surulere', 'Ajah', 'Gwarinpa', 'Wuse', 'Maitama', 'Enugu', 'Kano', 'Benin',
  'Abeokuta', 'Akure', 'Asaba', 'Warri', 'Calabar', 'Ilorin', 'Owerri', 'Uyo', 'Jos',
  'Kaduna', 'Leadcity', 'Bodija', 'Ogun', 'Oyo', 'Rivers', 'FCT',
];

const getCoraNavRoute = (q, role) => {
  const roleRoutes = {
    staff: [
      { keys: ['booking', 'appointments', 'request', 'schedule'], label: 'Open Studio Appointments', path: '/expert/appointments', desc: 'accept, review, or manage incoming client booking requests' },
      { keys: ['check-in', 'checkin', 'qr'], label: 'Open QR Check-In', path: '/expert/check-in', desc: 'scan or enter a client QR check-in code to release booking escrow' },
      { keys: ['withdraw', 'payout', '3rd friday', 'third friday', 'bank account', 'nuban'], label: 'Open Expert Withdrawals', path: '/expert-withdraw', desc: 'view your withdrawable earnings and 3rd-Friday bank payout schedule' },
      { keys: ['transaction', 'earnings', 'wallet', 'balance'], label: 'View Studio Transactions', path: '/expert/transactions', desc: 'inspect every escrow release and studio credit' },
      { keys: ['chat', 'client message'], label: 'Open Client Chat', path: '/expert/chat', desc: 'message booked clients with prep instructions' },
      { keys: ['lookbook', 'portfolio', 'sample', 'photo'], label: 'Manage Lookbook', path: '/expert/portfolio', desc: 'upload verified work samples for AI Stylist Finder' },
      { keys: ['review', 'rating', 'feedback'], label: 'View Studio Reviews', path: '/expert/reviews', desc: 'read client ratings and testimonials' },
      { keys: ['profile', 'price', 'pricing', 'service', 'address'], label: 'Edit Studio Profile & Prices', path: '/expert/profile-edit', desc: 'update your service menu, pricing, state, and address' },
    ],
    vendor: [
      { keys: ['add product', 'new product', 'upload product'], label: 'Open Product Studio', path: '/vendor-dashboard/product', desc: 'publish a new product directly to your StyleCorner store' },
      { keys: ['order', 'stock', 'catalog', 'inventory', 'store', 'dashboard'], label: 'Open Vendor Dashboard', path: '/vendor-dashboard', desc: 'manage store orders, inventory stock, and payouts' },
      { keys: ['withdraw', 'payout', '3rd friday', 'third friday', 'bank account', 'nuban'], label: 'Open Withdrawals', path: '/withdraw', desc: 'manage bank withdrawals when the 3rd-Friday window opens' },
    ],
    food_vendor: [
      { keys: ['add dish', 'add meal', 'add snack', 'new dish', 'new item'], label: 'Add Dish / Snack', path: '/food-dashboard/item', desc: 'publish a hot meal, grill, or snack onto Food Menu' },
      { keys: ['queue', 'order', 'kitchen', 'ticket', 'menu', 'earning'], label: 'Open Kitchen Dashboard', path: '/food-dashboard', desc: 'manage live meal tickets, dishes, and kitchen earnings' },
      { keys: ['withdraw', 'payout', '3rd friday', 'third friday', 'bank account', 'nuban'], label: 'Open Withdrawals', path: '/withdraw', desc: 'view kitchen payouts and Nigerian bank transfers' },
    ],
  };

  const specific = roleRoutes[role] || [];
  const roleHit = specific.find((item) => item.keys.some((k) => q.includes(k)));
  if (roleHit) return roleHit;

  const shared = [
    { keys: ['my booking', 'bookings', 'qr pass', 'check-in pass', 'checkin pass'], label: 'Open My Bookings', path: '/my-bookings', desc: 'view booking status, QR Check-In Pass, receipts, or cancel a booking' },
    { keys: ['order tracking', 'track order', 'delivery', 'shipping'], label: 'Track Orders', path: '/order-tracking', desc: 'follow live delivery milestones from dispatch to doorstep' },
    { keys: ['wallet', 'balance', 'deposit', 'fund wallet', 'cashback'], label: 'Open Wallet', path: '/wallet', desc: 'inspect your Naira balance, transaction history, or deposit funds' },
    { keys: ['withdraw', 'payout', '3rd friday', 'third friday', 'bank account', 'nuban'], label: 'Open Withdrawals', path: '/withdraw', desc: 'view your withdrawable balance and 3rd-Friday Nigerian bank payout window' },
    { keys: ['ai matcher', 'ai stylist', 'smart match', 'quiz'], label: 'Open AI Stylist Finder', path: '/ai-matcher', desc: 'get matched instantly with verified experts near your state and address' },
    { keys: ['experts list', 'browse experts', 'all experts', 'specialists'], label: 'Browse Verified Experts', path: '/experts', desc: 'explore all activated barbers, hair stylists, nail techs, makeup artists, lash techs, and tailors' },
    { keys: ['food menu', 'dishes', 'order food', 'meals'], label: 'Open Food Menu', path: '/food-menu', desc: 'browse hot dishes, grills, snacks & small chops from verified kitchens' },
    { keys: ['vendors', 'kitchens', 'restaurants'], label: 'Browse Vendors & Food', path: '/vendors', desc: 'discover verified Store Vendors and Food Vendors' },
    { keys: ['store', 'shop', 'products', 'buy items'], label: 'Open Store', path: '/store', desc: 'shop curated grooming, beauty & care essentials' },
    { keys: ['profile', 'address', 'avatar', 'change password'], label: 'Open My Profile', path: '/profile', desc: 'update your name, photo, state, street address, or account settings' },
    { keys: ['notification', 'alerts'], label: 'View Notifications', path: '/notifications', desc: 'check booking confirmations, escrow alerts, and support updates' },
    { keys: ['contact', 'concierge', 'email support'], label: 'Contact Concierge', path: '/contact', desc: 'reach our StyleCorner human support team directly' },
  ];
  return shared.find((item) => item.keys.some((k) => q.includes(k))) || null;
};

const extractAreaFromText = (text = '') => {
  const lower = String(text).toLowerCase();
  const known = CORA_AREAS.find((a) => lower.includes(a.toLowerCase()));
  if (known) return known;

  const prepMatch = String(text).match(/\b(?:in|around|near|at)\s+([A-Za-z][A-Za-z\s-]{2,24})/i);
  if (prepMatch && prepMatch[1]) {
    const candidate = prepMatch[1].trim().replace(/[?.!,]+$/, '');
    const stopWords = ['the app', 'this app', 'stylecorner', 'nigeria', 'my area', 'town', 'city', 'state', 'general', 'my dashboard', 'mind'];
    if (candidate.length >= 3 && !stopWords.includes(candidate.toLowerCase())) {
      return candidate;
    }
  }
  return '';
};

const extractBudgetCapNgn = (text = '') => {
  const lower = String(text).toLowerCase();
  const underMatch = lower.match(/(?:under|below|less than|max|budget of|₦|ngn)\s*([\d,]{3,7})/i);
  if (underMatch && underMatch[1]) {
    const parsed = Number(underMatch[1].replace(/,/g, ''));
    if (Number.isFinite(parsed) && parsed >= 500) return parsed;
  }
  return 0;
};

async function extractAndSaveCoraPreferences(user, cleanPrompt) {
  const q = cleanPrompt.toLowerCase();
  const existing = user.coraPreferences || {};
  const favoriteServices = Array.isArray(existing.favoriteServices) ? [...existing.favoriteServices] : [];
  const styleNotes = Array.isArray(existing.styleNotes) ? [...existing.styleNotes] : [];
  let preferredArea = existing.preferredArea || '';
  let budgetRange = existing.budgetRange || '';
  const newlyRemembered = [];
  let dirty = false;

  for (const spec of CORA_SPECIALTIES) {
    if (spec.keywords.some((kw) => q.includes(kw))) {
      if (!favoriteServices.includes(spec.label)) {
        favoriteServices.unshift(spec.label);
        newlyRemembered.push(spec.label);
        dirty = true;
      }
    }
  }

  const detectedArea = extractAreaFromText(cleanPrompt);
  if (detectedArea && detectedArea.toLowerCase() !== preferredArea.toLowerCase()) {
    preferredArea = detectedArea;
    newlyRemembered.push(`area: ${detectedArea}`);
    dirty = true;
  }

  if (/\b(budget|cheap|affordable|low price|economical)\b/i.test(q) && budgetRange !== 'budget') {
    budgetRange = 'budget';
    newlyRemembered.push('budget-friendly picks');
    dirty = true;
  } else if (/\b(luxury|premium|vip|high end|executive)\b/i.test(q) && budgetRange !== 'luxury') {
    budgetRange = 'luxury';
    newlyRemembered.push('premium studios');
    dirty = true;
  }

  if (/\b(remember|save my preference|keep in mind|i prefer|my favorite|i always like|always book)\b/i.test(q)) {
    const cleanedNote = cleanPrompt.replace(/^(please\s+)?(remember|save my preference|keep in mind)\s*(that)?\s*/i, '').trim();
    if (cleanedNote.length >= 4 && cleanedNote.length <= 140 && !styleNotes.includes(cleanedNote)) {
      styleNotes.unshift(cleanedNote);
      newlyRemembered.push(`"${cleanedNote}"`);
      dirty = true;
    }
  }

  if (dirty) {
    user.coraPreferences = {
      favoriteServices: favoriteServices.slice(0, 5),
      preferredArea,
      budgetRange,
      styleNotes: styleNotes.slice(0, 6),
      lastIntent: cleanPrompt.slice(0, 100),
      updatedAt: new Date(),
    };
    await user.save().catch(() => {});
  }

  return {
    prefs: user.coraPreferences || existing,
    newlyRemembered,
  };
}

function getLowestServicePrice(doc) {
  const prices = (doc.services || [])
    .map((s) => Number(String(s.price || '').replace(/[^\d.]/g, '')))
    .filter((n) => Number.isFinite(n) && n > 0);
  if (prices.length === 0) return { startingPrice: 0, startingService: (doc.services?.[0]?.name || doc.specialties?.[0] || 'Signature Service') };
  const minPrice = Math.min(...prices);
  const matching = (doc.services || []).find((s) => Number(String(s.price || '').replace(/[^\d.]/g, '')) === minPrice);
  return {
    startingPrice: minPrice,
    startingService: matching?.name || doc.specialties?.[0] || 'Signature Service',
  };
}

async function discoverVerifiedExpertsForCora({ query, user, desiredSpecialties = [], desiredArea = '', budgetCapNgn = 0 }) {
  const experts = await User.find(ACTIVATED_EXPERT_QUERY).select('-password -otpCode -otpExpiresAt').lean();
  const prefs = user.coraPreferences || {};
  const fallbackArea = (desiredArea || prefs.preferredArea || user.state || user.city || user.location || user.address || '').toLowerCase();
  const lowerQ = String(query || '').toLowerCase();

  const scored = experts.map((exp) => {
    const fullName = exp.businessName || `${exp.firstname || ''} ${exp.lastname || ''}`.trim() || 'Verified Expert';
    const expText = [
      fullName,
      exp.title || '',
      exp.bio || '',
      ...(exp.specialties || []),
      ...(exp.services || []).map((s) => s.name || ''),
    ]
      .join(' ')
      .toLowerCase();

    const locText = [exp.state, exp.lga, exp.businessAddress, exp.address, exp.location]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    const { startingPrice, startingService } = getLowestServicePrice(exp);
    let score = 10;

    // Specialty match (explicit prompt or saved preference)
    let matchedSpec = '';
    for (const spec of desiredSpecialties) {
      if (spec.keywords.some((kw) => expText.includes(kw))) {
        score += 60;
        matchedSpec = spec.label;
        break;
      }
    }
    if (!matchedSpec && Array.isArray(prefs.favoriteServices)) {
      for (const fav of prefs.favoriteServices) {
        const specObj = CORA_SPECIALTIES.find((s) => s.label === fav);
        if (specObj && specObj.keywords.some((kw) => expText.includes(kw))) {
          score += 24;
          matchedSpec = specObj.label;
          break;
        }
      }
    }

    // Location match
    if (desiredArea && locText.includes(desiredArea.toLowerCase())) score += 45;
    else if (fallbackArea && fallbackArea.length >= 3 && locText.includes(fallbackArea)) score += 22;

    // Budget match
    if (budgetCapNgn > 0 && startingPrice > 0) {
      if (startingPrice <= budgetCapNgn) score += 20;
      else score -= 18;
    } else if (prefs.budgetRange === 'budget' && startingPrice > 0 && startingPrice <= 15000) {
      score += 12;
    } else if (prefs.budgetRange === 'luxury' && (exp.portfolio?.length || 0) >= 3) {
      score += 10;
    }

    // Profile richness & ratings
    const ratingVal = Number(exp.rating || 4.8);
    score += Math.min(ratingVal * 2, 10);
    if ((exp.portfolio || []).length > 0) score += 6;
    if (exp.avatarUrl) score += 4;
    if (startingPrice > 0) score += 4;
    if (lowerQ && expText.includes(lowerQ)) score += 15;

    const displaySpecialty = matchedSpec || exp.specialties?.[0] || exp.title || 'Verified Specialist';
    const displayLocation = formatSpecialistAddress(exp, 'Verified StyleCorner Studio');

    return {
      score,
      matchedSpec,
      card: {
        id: String(exp._id),
        name: fullName,
        specialty: displaySpecialty,
        location: displayLocation,
        startingPrice,
        startingService,
        rating: Number(exp.rating || 0),
        avatarUrl: exp.avatarUrl || '',
        profilePath: `/expert-profile?id=${encodeURIComponent(String(exp._id))}&name=${encodeURIComponent(fullName)}`,
        bookPath: `/booking?stylistId=${encodeURIComponent(String(exp._id))}&stylist=${encodeURIComponent(fullName)}&service=${encodeURIComponent(startingService)}&location=${encodeURIComponent(displayLocation)}${startingPrice > 0 ? `&price=${startingPrice}` : ''}`,
      },
    };
  });

  // When a specific specialty was requested, only recommend specialists matching that craft
  const filteredScored = desiredSpecialties.length > 0
    ? scored.filter((item) => Boolean(item.matchedSpec))
    : scored;

  filteredScored.sort((a, b) => b.score - a.score);
  return filteredScored.slice(0, 4).map((x) => x.card);
}

function buildBookingCardsForCora(bookings = []) {
  return bookings.slice(0, 3).map((b) => {
    const status = String(b.status || 'pending').toLowerCase();
    const isPaid = isBookingPaid(b.paymentStatus);
    const canCancel = status === 'pending' || status === 'accepted';
    return {
      id: String(b._id),
      service: b.service || 'Atelier Session',
      stylist: b.stylist || 'Verified Specialist',
      date: b.date || '',
      time: b.time || '',
      price: Number(b.price || 0),
      status,
      paymentStatus: b.paymentStatus || 'unpaid',
      isPaid,
      checkInCode: b.checkInCode || '',
      location: b.location || '',
      canCancel,
      managePath: '/my-bookings',
    };
  });
}

function evaluateSafeMathForCora(text = '') {
  const cleaned = String(text).toLowerCase().replace(/,/g, '').trim();
  const pctMatch = cleaned.match(/(\d+(?:\.\d+)?)\s*%\s*(?:of)\s*(\d+(?:\.\d+)?)/i);
  if (pctMatch) {
    const pct = Number(pctMatch[1]);
    const base = Number(pctMatch[2]);
    if (Number.isFinite(pct) && Number.isFinite(base)) {
      const val = (pct / 100) * base;
      return `${pct}% of ${base.toLocaleString()} is **${Number(val.toFixed(2)).toLocaleString()}**.`;
    }
  }

  const exprMatch = cleaned.match(/(?:^|\b(?:what is|what's|calculate|calc|compute|equals)\s*)(-?\d+(?:\.\d+)?)\s*([+\-*/x×÷])\s*(-?\d+(?:\.\d+)?)\s*\??$/i);
  if (exprMatch) {
    const a = Number(exprMatch[1]);
    const op = exprMatch[2];
    const b = Number(exprMatch[3]);
    if (Number.isFinite(a) && Number.isFinite(b)) {
      if ((op === '/' || op === '÷') && b === 0) return 'You cannot divide a number by zero.';
      let out = 0;
      if (op === '+') out = a + b;
      else if (op === '-') out = a - b;
      else if (op === '*' || op === 'x' || op === '×') out = a * b;
      else if (op === '/' || op === '÷') out = a / b;
      const symbol = op === 'x' ? '×' : op === '/' ? '÷' : op;
      return `${a.toLocaleString()} ${symbol} ${b.toLocaleString()} = **${Number(out.toFixed(4)).toLocaleString()}**.`;
    }
  }
  return null;
}

async function callOptionalLlmForCora({ prompt, history = [], user, role, walletFormatted, windowInfo, prefs, detections = [] }) {
  const geminiKey = String(process.env.GEMINI_API_KEY || '').trim();
  const openAiKey = String(process.env.OPENAI_API_KEY || '').trim();
  if (!geminiKey && !openAiKey) return null;

  const firstName = user?.firstname || 'friend';
  const lagosNow = new Date().toLocaleString('en-NG', {
    timeZone: 'Africa/Lagos',
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

  const liveDetectionsSummary = Array.isArray(detections) && detections.length > 0
    ? detections.slice(0, 4).map((d) => `${d.title}: ${d.detail}`).join(' | ')
    : 'No urgent alerts';

  const systemInstruction = [
    `You are CORA, the warm, intelligent, respectful, fast personal assistant on StyleCorner Atelier (Nigeria's beauty, grooming, tailoring & verified food marketplace).`,
    `User: ${firstName} | Role: ${role} | Wallet: ${walletFormatted} | Next 3rd-Friday Payout: ${windowInfo?.nextThirdFriday || '3rd Friday'} | Current Nigeria Time (WAT): ${lagosNow}.`,
    `Live Dashboard Status: ${liveDetectionsSummary}.`,
    `Verified StyleCorner Rules (NEVER contradict or invent others):`,
    `- Beauty Expert Activation: ₦3,000 one-time fee (required to appear publicly & accept bookings).`,
    `- Store Vendor & Food Vendor Activation: ₦4,000 one-time fee (vendors sell separately from official admin store items; food vendors sell dishes & snacks on Food Menu).`,
    `- CORA Personal Assistant: ₦5,200/month (30-day cycle via Paystack or StyleCorner Wallet balance, auto-pauses after 30 days until renewed, with 3-day reminder).`,
    `- Escrow & QR Check-In: Booking & order payments stay protected in escrow until appointment check-in/completion or order delivery.`,
    `- Payout Schedule: Instant Nigerian bank payouts open every 3rd Friday of the month (₦1,000 minimum withdrawal).`,
    `Saved User Preferences: ${JSON.stringify(prefs || {})}`,
    `Guidelines:`,
    `- Hold natural, polite, warm conversations on everyday topics as well as beauty, grooming, tailoring, skincare, food, productivity, math, and general knowledge.`,
    `- Give accurate, concise, directly helpful answers. Never be rude or dismissive even if the user sounds frustrated.`,
    `- If you are unsure about a real-time fact outside the provided dashboard context, be honest rather than guessing. Never invent fake StyleCorner stylists, addresses, or phone numbers.`,
  ].join('\n');

  // Gemini requires alternating turns starting with 'user' and ending with the current 'user' prompt
  const rawHistory = Array.isArray(history) ? history.slice(-6) : [];
  const trimmedHistory = [];
  for (const m of rawHistory) {
    const mappedRole = m?.sender === 'user' ? 'user' : 'assistant';
    const text = String(m?.text || '').trim().slice(0, 450);
    if (!text) continue;
    if (trimmedHistory.length === 0 && mappedRole !== 'user') continue;
    if (trimmedHistory.length > 0 && trimmedHistory[trimmedHistory.length - 1].role === mappedRole) {
      trimmedHistory[trimmedHistory.length - 1].text += `\n${text}`;
    } else {
      trimmedHistory.push({ role: mappedRole, text });
    }
  }
  if (trimmedHistory.length > 0 && trimmedHistory[trimmedHistory.length - 1].role === 'user') {
    trimmedHistory.pop();
  }

  try {
    if (geminiKey) {
      const candidateModels = [...new Set([
        String(process.env.GEMINI_MODEL || '').trim(),
        'gemini-3.5-flash-lite',
        'gemini-flash-lite-latest',
        'gemini-flash-latest',
      ].filter(Boolean))];

      const contents = [
        ...trimmedHistory.map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.text }],
        })),
        { role: 'user', parts: [{ text: prompt }] },
      ];

      for (const modelName of candidateModels) {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 8000);
        try {
          const r = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': geminiKey,
              },
              body: JSON.stringify({
                systemInstruction: { parts: [{ text: systemInstruction }] },
                contents,
                generationConfig: { temperature: 0.4, maxOutputTokens: 520 },
              }),
              signal: ctrl.signal,
            }
          );
          clearTimeout(t);
          if (r.ok) {
            const data = await r.json();
            const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
            if (text) return text;
          } else {
            const errTxt = await r.text().catch(() => '');
            console.warn(`CORA Gemini (${modelName}) HTTP ${r.status}: ${errTxt.slice(0, 160)}`);
            if (r.status === 401 || r.status === 403) break;
          }
        } catch (modelErr) {
          clearTimeout(t);
          console.warn(`CORA Gemini (${modelName}) error:`, modelErr.message);
        }
      }
    }

    if (openAiKey) {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 7000);
      const r = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
          temperature: 0.45,
          max_tokens: 480,
          messages: [
            { role: 'system', content: systemInstruction },
            ...trimmedHistory.map((m) => ({ role: m.role, content: m.text })),
            { role: 'user', content: prompt },
          ],
        }),
        signal: ctrl.signal,
      });
      clearTimeout(t);
      if (r.ok) {
        const data = await r.json();
        const text = data?.choices?.[0]?.message?.content?.trim();
        if (text) return text;
      }
    }
  } catch (err) {
    console.warn('CORA optional LLM fallback skipped:', err.message);
  }
  return null;
}

async function answerGeneralCoraConversation({ cleanPrompt, history, user, role, walletFormatted, windowInfo, prefs, detections = [] }) {
  const q = cleanPrompt.toLowerCase();
  const firstName = user?.firstname || 'friend';

  // 1. Exact Safe Math / Percentages
  const mathAns = evaluateSafeMathForCora(cleanPrompt);
  if (mathAns) {
    return { reply: mathAns };
  }

  // 2. Exact Current Date / Day / Nigeria Time (Africa/Lagos)
  if (/\b(what time|current time|time is it|what date|today's date|what day|day is today)\b/i.test(q)) {
    const nowLagos = new Date().toLocaleString('en-NG', {
      timeZone: 'Africa/Lagos',
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
    return {
      reply: `Right now in Nigeria (WAT), it's **${nowLagos}**, ${firstName}. Let me know if you want to schedule or check an appointment for today or later this week!`,
    };
  }

  // 3. About CORA / StyleCorner / Capabilities / Escrow / Security
  if (/\b(who are you|what are you|tell me about yourself|what can you do|what is stylecorner|about stylecorner|how does stylecorner work|how does escrow work|is my money safe|is it safe)\b/i.test(q)) {
    if (q.includes('escrow') || q.includes('safe') || q.includes('security')) {
      return {
        reply: `Great question, ${firstName}! Here is accurately how StyleCorner protects every transaction:\n\n• **Booking Escrow:** When you pay for a service, funds stay safely held in escrow until you arrive and check in with your **QR Check-In Pass** (or the session completes).\n• **Store & Food Escrow:** Product and meal payments only release to the vendor once delivery is marked completed.\n• **OTP & Role Gates:** Every account uses verified email OTPs, strict role permissions, and instant wallet refunds if an uncompleted booking is cancelled or declined.`,
        suggestedAction: role === 'customer' ? { label: 'View My Bookings', path: '/my-bookings' } : null,
      };
    }
    return {
      reply: `I'm **CORA**, your personal concierge on **StyleCorner Atelier** ✨\n\nI'm here to make your day smoother — you can chat with me naturally just like a real assistant:\n• **Discover Verified Talent:** Hair stylists, barbers, nail techs, makeup artists, lash techs, tailors & verified kitchens.\n• **Manage Bookings:** Check passes, reschedule date/time slots cleanly, or cancel pending bookings.\n• **Remembers Your Taste:** Share your favorite styles, area, or budget and I'll tailor future picks.\n• **Beauty & Style Advice:** Ask me hair care, grooming, skincare, nail, or outfit prep questions anytime!`,
    };
  }

  // 4. Optional Live LLM Brain (if GEMINI_API_KEY or OPENAI_API_KEY is configured in Render env)
  const llmReply = await callOptionalLlmForCora({ prompt: cleanPrompt, history, user, role, walletFormatted, windowInfo, prefs, detections });
  if (llmReply) {
    return { reply: llmReply };
  }

  // 5. Accurate Built-in Knowledge Engine (Beauty, Grooming, Care, Fashion, Food & Natural Small Talk)
  const knowledgeTopics = [
    {
      match: /\b(knotless|box braid|braids|braid care|wash.*braid|scalp|cornrow|locs|twist)\b/i,
      reply: `Great hair care question, ${firstName}! Here are accurate, stylist-approved tips for **braids & protective styles**:\n\n• **How long they last:** Knotless and box braids stay neat for **4 to 6 weeks** (up to 8 weeks with crisp edges care — never leave tension braids in past 8 weeks to avoid thinning).\n• **Scalp & itch care:** Use a light water-based scalp mist or diluted tea-tree / peppermint oil 2–3× a week rather than heavy grease.\n• **Sleep protection:** Wrap with a **satin or silk scarf/bonnet** nightly to cut frizz in half.\n• **Washing:** Gently focus diluted shampoo on your scalp every 10–14 days and dry thoroughly so roots never trap moisture.`,
      action: role === 'customer' ? { label: 'Find a Hair Stylist', path: '/experts?category=hair_braider' } : null,
    },
    {
      match: /\b(wig|lace|frontal|closure|silk press|weave|install)\b/i,
      reply: `Here's the honest breakdown for **wigs, lace & silk presses**, ${firstName}:\n\n• **Lace frontal vs. closure:** Closures (4x4 / 5x5) require less adhesive maintenance and last longer for everyday wear; 13x4 / 13x6 frontals give full ear-to-ear parting versatility.\n• **Longevity:** A clean glueless install or melt lasts **1–3 weeks** per touch-up. Always wrap with a silk melting band overnight and avoid alcohol-heavy sprays near hairline edges.\n• **Silk press:** Keep a heat protectant on first and avoid humidity/steam — wrapped in a silk scarf nightly, a good press typically stays sleek **1–2 weeks**.`,
      action: role === 'customer' ? { label: 'Book Wig / Hair Pro', path: '/experts' } : null,
    },
    {
      match: /\b(taper|fade|low fade|mid fade|high fade|skin fade|haircut|lineup|beard|razor bump|shave|aftershave)\b/i,
      reply: `Accurate barbering & grooming guide, ${firstName}:\n\n• **Taper vs. Fade:** A **taper** gradually shortens hair only around the sideburns and nape while keeping fuller length elsewhere; a **fade** blends short down around the entire sides & back (low, mid, high, or bald skin fade).\n• **Trim timing:** Most clean fades stay sharp for **10 to 14 days** before edges grow out.\n• **Preventing razor bumps:** Trim with clean clippers rather than a dry bare razor, rinse with warm water first, apply a soothing **alcohol-free witch hazel / tea-tree aftershave**, and moisturize beards daily with lightweight beard oil.`,
      action: role === 'customer' ? { label: 'Find a Verified Barber', path: '/experts?category=barber' } : null,
    },
    {
      match: /\b(nail|nails|acrylic|polygel|biab|gel polish|manicure|pedicure|cuticle)\b/i,
      reply: `Here's what separates the top **nail options**, ${firstName}:\n\n• **Gel Polish:** Cures under UV/LED over natural nails and lasts **2–3 weeks** with zero heavy bulk.\n• **BIAB (Builder Gel):** Adds flexible strength to natural nails without harsh filing — ideal if you want natural growth and durability (**3–4 weeks**).\n• **Acrylic & Polygel:** Best for medium-to-long sculpted extensions; plan an **infill every 2–3 weeks** so lifted edges don't trap water.\n• **Golden rule:** Never peel off gel or acrylic—soak off properly and apply cuticle oil nightly!`,
      action: role === 'customer' ? { label: 'Browse Nail Techs', path: '/experts?category=nail_tech' } : null,
    },
    {
      match: /\b(lash|lashes|classic lash|hybrid lash|volume lash|eyelash|infill)\b/i,
      reply: `Accurate **lash extension care**, ${firstName}:\n\n• **Classic vs. Hybrid vs. Volume:** Classic attaches 1 extension per natural lash (natural mascara look); Hybrid mixes single strands + fans; Volume uses lightweight hand-made fans for fluffy fullness.\n• **Retention:** Avoid steam/saunas for the first **24–48 hours**, skip oil-based cleansers around eyes, brush gently with a clean spoolie daily, and book an **infill every 2–3 weeks**.`,
      action: role === 'customer' ? { label: 'Find a Lash Tech', path: '/experts?category=lash_tech' } : null,
    },
    {
      match: /\b(makeup|skincare|skin prep|foundation|oily skin|dry skin|acne|sunscreen|bridal|glam|setting spray)\b/i,
      reply: `Accurate **skin prep & glam advice**, ${firstName}:\n\n• **Before Makeup:** Cleanse gently, apply hydrating moisturizer (water-gel for oily skin, ceramide cream for dry skin), and wait 5 minutes before primer so foundation doesn't pill.\n• **Sunscreen order:** Skincare → Sunscreen → wait 3–5 mins → Primer → Makeup.\n• **All-day wear in Nigerian heat:** Lightly dust translucent powder only on shine zones (T-zone), lock with setting spray, and carry blotting paper instead of piling on extra powder midday.`,
      action: role === 'customer' ? { label: 'Find Makeup Artists', path: '/experts?category=makeup_artist' } : null,
    },
    {
      match: /\b(tailor|sewing|measurement|fabric|ankara|aso|asoebi|linen|agbada|fitting|wedding outfit|dress)\b/i,
      reply: `Smart **tailoring & styling tips**, ${firstName}:\n\n• **Fabric comfort:** For hot weather, breathable **cotton Ankara, crisp linen, cotton-silk blends, and light crepe** drape cleanly without trapping heat.\n• **Measurement accuracy:** Stand relaxed (don't suck in!) wearing the undergarments/shoes you plan for the event; get bust/chest, waist, hip, shoulder-to-shoulder, and exact floor-length checked.\n• **Timeline:** Always book bespoke outfits **2–3 weeks ahead** so you still have breathing room for 1 fitting adjustment.`,
      action: role === 'customer' ? { label: 'Find Verified Tailors', path: '/experts?category=tailor' } : null,
    },
    {
      match: /\b(face shape|round face|oval face|square face|heart face|which style suits|what suits me)\b/i,
      reply: `Here is classic face-shape styling balance, ${firstName}:\n\n• **Round face:** Styles adding height on top or soft long layers below the chin elongate cleanly (high knotless buns, mid-skin fades with textured top, side-swept bobs).\n• **Oval face:** Balanced proportions mean almost any cut, braid length, or brow arch works cleanly!\n• **Square face:** Soft curved layers, wispy fringe, or medium textured curls soften strong jawlines nicely.\n\nYou can also try **AI Stylist Finder** to match directly with pros nearby!`,
      action: { label: 'Open AI Stylist Finder', path: '/ai-matcher' },
    },
    {
      match: /\b(how are you|how's your day|hows your day|how is it going|you good|doing well|good job|awesome|cool|nice|great|ok|okay|lol|haha|hehe)\b/i,
      reply: /\b(how are you|how's your day|hows your day|how is it going|you good)\b/i.test(q)
        ? `I'm doing wonderfully, ${firstName} — thank you for asking! 😊 Ready whenever you want to chat, get beauty or food advice, check your schedule, or discover verified experts nearby. How is your day treating you so far?`
        : `Glad to hear it, ${firstName}! 😊 I'm right here anytime you have a question—whether it's StyleCorner help, hair/skin/tailoring tips, or everyday chat.`,
    },
    {
      match: /\b(bored|stress|stressed|tired|long day|nervous|anxious|excited|birthday|wedding|date night)\b/i,
      reply: /\b(birthday|wedding|date night)\b/i.test(q)
        ? `How exciting, ${firstName}! ✨ If you're prepping for a special day, a great stress-free order is: **Outfit fitting → Nails & Lashes (1–2 days prior) → Fresh Hair / Barber / Glam** on the day itself—plus a warm tray from a verified kitchen if hosting guests!`
        : `Take a deep breath, ${firstName} — sounds like you've been juggling a lot today. Sometimes a fresh haircut, clean manicure, or hot meal delivered straight to your door is the best reset. I'm always here if you want recommendations or just someone helpful to chat with! 💛`,
    },
  ];

  for (const topic of knowledgeTopics) {
    if (topic.match.test(q)) {
      return { reply: topic.reply, suggestedAction: topic.action || null };
    }
  }

  return null;
}

// Get CORA Cross-Device Chat History (Synced via MongoDB)
app.get('/api/assistant/history', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password -otpCode -otpExpiresAt');
    if (!user) return res.status(404).json({ error: 'User not found' });

    const statusPayload = await syncAssistantSubscriptionStatus(user);
    if (!statusPayload.active) {
      return res.status(403).json({
        error: statusPayload.expired
          ? 'Your 30-day CORA subscription has expired. Renew for ₦5,200/mo to access synced CORA chats.'
          : 'Unlock CORA for ₦5,200/mo to sync chats across devices.',
        subscriptionRequired: true,
        status: statusPayload,
      });
    }

    res.status(200).json({
      messages: Array.isArray(user.coraChatHistory) ? user.coraChatHistory : [],
      status: statusPayload,
    });
  } catch (err) {
    console.error('CORA history load error:', err);
    res.status(500).json({ error: 'Could not load CORA chat history' });
  }
});

// Clear CORA Cross-Device Chat History
app.delete('/api/assistant/history', authenticateToken, async (req, res) => {
  try {
    await User.findByIdAndUpdate(req.user._id, { $set: { coraChatHistory: [] } });
    res.status(200).json({ success: true });
  } catch (err) {
    console.error('CORA history clear error:', err);
    res.status(500).json({ error: 'Could not clear CORA chat history' });
  }
});

// Tailored Conversational CORA Concierge (Smart Discovery, Bookings, Memory, Support & Navigation)
app.post('/api/assistant/ask', authenticateToken, async (req, res) => {
  try {
    const { prompt = '', history = [] } = req.body;
    const cleanPrompt = String(prompt).trim();
    if (!cleanPrompt) {
      return res.status(400).json({ error: 'Please ask CORA a question or choose a suggestion.' });
    }

    const user = await User.findById(req.user._id).select('-password -otpCode -otpExpiresAt');
    if (!user) return res.status(404).json({ error: 'User not found' });

    const statusPayload = await syncAssistantSubscriptionStatus(user);
    if (!statusPayload.active) {
      return res.status(403).json({
        error: statusPayload.expired
          ? 'Your 30-day CORA subscription has expired and deactivated automatically. Renew for ₦5,200/mo to continue chatting.'
          : 'Unlock CORA Personal Assistant for ₦5,200/mo to chat and unlock smart dashboard tools.',
        subscriptionRequired: true,
        status: statusPayload,
      });
    }

    // Persists both turns cleanly into MongoDB so desktop & mobile devices stay synced
    const sendCoraReply = async (payload) => {
      try {
        const nowTs = Date.now();
        const userEntry = {
          id: `u-${nowTs}`,
          sender: 'user',
          text: cleanPrompt.slice(0, 1200),
          timestamp: nowTs,
        };
        const coraEntry = {
          id: `c-${nowTs + 1}`,
          sender: 'cora',
          text: String(payload?.reply || '').slice(0, 3000),
          ...(payload?.copyDraft ? { copyDraft: payload.copyDraft } : {}),
          ...(payload?.suggestedAction ? { suggestedAction: payload.suggestedAction } : {}),
          ...(Array.isArray(payload?.expertCards) && payload.expertCards.length > 0 ? { expertCards: payload.expertCards } : {}),
          ...(Array.isArray(payload?.bookingCards) && payload.bookingCards.length > 0 ? { bookingCards: payload.bookingCards } : {}),
          ...(payload?.supportTicketPrompt ? { supportTicketPrompt: payload.supportTicketPrompt } : {}),
          timestamp: nowTs + 1,
        };
        await User.findByIdAndUpdate(user._id, {
          $push: {
            coraChatHistory: {
              $each: [userEntry, coraEntry],
              $slice: -50,
            },
          },
        }).catch(() => {});
      } catch (_) {}
      return res.status(200).json(payload);
    };

    const q = cleanPrompt.toLowerCase();
    const recentContextText = Array.isArray(history)
      ? history
          .slice(-4)
          .map((m) => String(m?.text || ''))
          .join(' ')
          .toLowerCase()
      : '';

    const [{ prefs, newlyRemembered }, diag] = await Promise.all([
      extractAndSaveCoraPreferences(user, cleanPrompt),
      buildCoraDiagnosticsForUser(user),
    ]);

    const { role, firstName, walletFormatted, windowInfo, detections, raw } = diag;
    const memAck = newlyRemembered.length > 0 ? `\n\n✨ Noted for you: I've saved ${newlyRemembered.join(', ')} to your personal preferences.` : '';

    let reply = '';
    let suggestedAction = null;
    let copyDraft = '';
    let expertCards = [];
    let bookingCards = [];
    let supportTicketPrompt = null;

    // 0. Always calm & warm handling for frustration / harsh tone
    const hasFrustration = /\b(stupid|useless|rubbish|scam|mad|nonsense|terrible|worst|annoyed|frustrated|angry|bad service|rude|hate)\b/i.test(q);
    if (hasFrustration) {
      reply = `I'm truly sorry for any frustration you're experiencing, ${firstName}. You deserve smooth, reliable care on StyleCorner, and I'm right here to help resolve this kindly and quickly.\n\nCould you tell me briefly what went wrong (a booking, payment, order, or expert session)? Or tap below to send a priority note straight to our Concierge team so we follow up immediately.`;
      supportTicketPrompt = {
        subject: 'Priority Assistance Needed',
        summary: cleanPrompt,
      };
      suggestedAction = { label: 'Open Contact Support', path: '/contact' };
      return sendCoraReply({
        reply,
        suggestedAction,
        supportTicketPrompt,
        preferences: prefs,
        detections,
        status: statusPayload,
      });
    }

    // 1. Natural greetings & polite pleasantries
    if (/^(hi+|hey+|hello+|good\s*(morning|afternoon|evening)|how\s*are\s*you|yo+|sup|thanks?|thank\s*you|thank\s*you\s*so\s*much|appreciated|cheers|cora)\b[!.\s]*$/i.test(cleanPrompt)) {
      const hour = new Date().getHours();
      const timeGreet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
      if (/\bthank|appreciated|cheers\b/i.test(q)) {
        reply = `You're very welcome, ${firstName}! Always happy to look after you ✨ Just call on me anytime you want to find a specialist, check bookings, track an order, or manage your wallet.`;
      } else {
        const favHint = prefs?.favoriteServices?.length
          ? ` Since you like ${prefs.favoriteServices.slice(0, 2).join(' & ')}${prefs.preferredArea ? ` around ${prefs.preferredArea}` : ''}, I can match you with verified pros anytime!`
          : '';
        reply = `${timeGreet}, ${firstName}! I'm CORA, your personal StyleCorner concierge ✨\n\nI'm doing great and ready to help — ask me to find a barber, hair stylist, nail tech, makeup artist, lash tech or tailor, manage your bookings, check deliveries, or help with payments & support.${favHint}`;
        if (role === 'customer') {
          suggestedAction = { label: 'Explore Services', path: '/services' };
        }
      }
      return sendCoraReply({
        reply: reply + memAck,
        suggestedAction,
        preferences: prefs,
        detections,
        status: statusPayload,
      });
    }

    // 2. Explicit preference recall ("what do you remember", "my preferences")
    if (q.includes('remember') && (q.includes('what') || q.includes('my preference') || q.includes('about me'))) {
      const parts = [];
      if (prefs?.favoriteServices?.length) parts.push(`• Favorite Services: ${prefs.favoriteServices.join(', ')}`);
      if (prefs?.preferredArea) parts.push(`• Preferred Area: ${prefs.preferredArea}`);
      if (prefs?.budgetRange) parts.push(`• Budget Style: ${prefs.budgetRange}`);
      if (prefs?.styleNotes?.length) parts.push(`• Saved Notes: ${prefs.styleNotes.join(' | ')}`);
      reply = parts.length > 0
        ? `Here is what I remember so I can personalize StyleCorner for you, ${firstName}:\n\n${parts.join('\n')}\n\nJust tell me anytime if you'd like me to recommend matching experts or update these preferences!`
        : `I haven't saved specific style preferences for you yet, ${firstName}! Just tell me something like "Remember I love knotless braids in Ibadan" or "I prefer budget-friendly barbers in Lagos" and I'll tailor every recommendation to you.`;
      suggestedAction = { label: 'Browse Matching Experts', path: '/experts' };
      return sendCoraReply({ reply, suggestedAction, preferences: prefs, detections, status: statusPayload });
    }

    // 3. Explicit save-only preference prompt (e.g., "Remember I live in Lekki and prefer gel nails")
    if (/^(please\s+)?(remember|save my preference|note that)\b/i.test(cleanPrompt) && newlyRemembered.length > 0) {
      const matchingSpecs = CORA_SPECIALTIES.filter((s) => !s.isFood && (prefs.favoriteServices || []).includes(s.label));
      if (matchingSpecs.length > 0) {
        expertCards = await discoverVerifiedExpertsForCora({
          query: cleanPrompt,
          user,
          desiredSpecialties: matchingSpecs,
          desiredArea: prefs.preferredArea || '',
        });
      }
      reply = `Got it, ${firstName}! I've saved that neatly to your StyleCorner memory (${newlyRemembered.join(', ')}). I'll keep tailoring my expert and service suggestions around your taste.${expertCards.length > 0 ? '\n\nHere are verified experts already matching your preferences:' : ''}`;
      return sendCoraReply({
        reply,
        expertCards,
        suggestedAction: expertCards.length === 0 ? { label: 'Open AI Stylist Finder', path: '/ai-matcher' } : null,
        preferences: prefs,
        detections,
        status: statusPayload,
      });
    }

    // 4. Universal dashboard scan
    if (q.includes('scan') || q.includes('detect') || q.includes('check everything') || q.includes('audit dashboard')) {
      if (detections.length === 0) {
        reply = `Hey ${firstName}! I just ran a full live scan on your ${role === 'staff' ? 'studio' : role === 'vendor' ? 'store' : role === 'food_vendor' ? 'kitchen' : 'account'} — zero urgent issues found! Everything looks clean and your wallet holds ${walletFormatted}.`;
      } else {
        const bullets = detections.map((d, i) => `${i + 1}. ${d.title} — ${d.detail}`).join('\n');
        reply = `Hi ${firstName}, here's what I detected right now on your live dashboard:\n\n${bullets}`;
        suggestedAction = detections[0]?.path ? { label: detections[0].actionLabel || 'Open Top Item', path: detections[0].path } : null;
      }
      return sendCoraReply({ reply: reply + memAck, suggestedAction, preferences: prefs, detections, status: statusPayload });
    }

    // 5. Customer Support, Complaints, Payments, Subscriptions & Navigation
    const isComplaintOrSupport = /\b(complaint|complain|support|issue|problem|refund|double debit|charged twice|debited|failed payment|dispute|help me|broken|error|stuck|missing item|late delivery|no show)\b/i.test(q);
    const isSubscriptionHelp = /\b(subscri|5200|5,200|3000|3,000|4000|4,000|renew|expir|deactivat|plan|activation)\b/i.test(q);
    const isNavigationHelp = /\b(where|how do i|how to|navigate|take me|go to|open)\b/i.test(q);

    if (isComplaintOrSupport) {
      reply = `I'm right here to help sort that out calmly and quickly, ${firstName}.\n\n` +
        (q.includes('refund') || q.includes('debit') || q.includes('payment') || q.includes('pay')
          ? `• Escrow Protection: Any booking or store/food payment stays protected in escrow until your QR Check-In Pass is validated or delivery is confirmed.\n• Cancelled/Rejected Bookings: Paid bookings cancelled before service automatically mark for refund cleanly.\n• Unconfirmed Paystack Debit: Keep your Paystack reference handy — our team verifies and reconciles immediately.\n`
          : `• Your voice matters here! Whether it's a session delay, delivery question, or studio concern, our concierge team reviews every report promptly.\n`) +
        `\nYou can tap **"Send Support Ticket"** below to log this straight to our Concierge desk in 1 tap, or open Contact Support.`;
      supportTicketPrompt = {
        subject: q.includes('pay') || q.includes('debit') || q.includes('refund') ? 'Payment & Escrow Support' : 'Customer Concierge Support',
        summary: cleanPrompt,
      };
      suggestedAction = { label: 'Open Contact Page', path: '/contact' };
      return sendCoraReply({
        reply: reply + memAck,
        suggestedAction,
        supportTicketPrompt,
        preferences: prefs,
        detections,
        status: statusPayload,
      });
    }

    if (isSubscriptionHelp) {
      reply = `Here's a quick, clear breakdown of StyleCorner plans & activations, ${firstName}:\n\n` +
        `• CORA Personal Assistant: ₦5,200/month (runs 30 full days from activation, then pauses automatically until you choose to renew — ${statusPayload.daysRemaining} day(s) left on your current plan).\n` +
        `• Beauty Expert Activation: One-time ₦3,000 fee so verified barbers, hair stylists, nail techs, makeup artists, lash techs & tailors appear publicly and accept escrow bookings.\n` +
        `• Vendor / Food Vendor Activation: One-time ₦4,000 activation to unlock public Store or Food Menu listings and wallet payouts.\n\nLet me know if you need help activating or renewing anything!`;
      suggestedAction = { label: 'View My Wallet', path: '/wallet' };
      return sendCoraReply({ reply: reply + memAck, suggestedAction, preferences: prefs, detections, status: statusPayload });
    }

    if (isNavigationHelp) {
      const matchedNav = getCoraNavRoute(q, role);
      if (matchedNav) {
        reply = `Sure thing, ${firstName}! You can use **${matchedNav.label}** to ${matchedNav.desc}. Tap the button below and I'll take you straight there.`;
        suggestedAction = { label: matchedNav.label, path: matchedNav.path };
        return sendCoraReply({ reply: reply + memAck, suggestedAction, preferences: prefs, detections, status: statusPayload });
      }
    }

    // 5.5 General Everyday Conversations, Advisory Questions, Math, Time & Beauty/Grooming Knowledge
    // (Triggers cleanly for questions like "how do I care for braids?" without accidentally dumping expert search unless user explicitly wants to find/book someone)
    const explicitDiscoveryVerb = /\b(find|recommend|suggest|looking for|book|list|show me|near me|who is|any\s+\w+\s+in)\b/i.test(q);
    if (!explicitDiscoveryVerb) {
      const convResult = await answerGeneralCoraConversation({
        cleanPrompt,
        history,
        user,
        role,
        walletFormatted,
        windowInfo,
        prefs,
        detections,
      });
      if (convResult) {
        return sendCoraReply({
          reply: convResult.reply + memAck,
          suggestedAction: convResult.suggestedAction || null,
          preferences: prefs,
          detections,
          status: statusPayload,
        });
      }
    }

    // 6. Smart Service & Expert Discovery (works cleanly across all roles, tailored to live verified specialists!)
    const matchedSpecialties = CORA_SPECIALTIES.filter((spec) => spec.keywords.some((kw) => q.includes(kw)));
    const followUpArea = extractAreaFromText(cleanPrompt);
    const budgetCap = extractBudgetCapNgn(cleanPrompt);
    const wantsDiscovery =
      matchedSpecialties.length > 0 ||
      /\b(find|recommend|suggest|looking for|need a|book|best|top|expert|specialist|stylist|near me|who can|cheaper|affordable)\b/i.test(q);

    // Handle follow-up like "how about in Lagos?" right after a service query
    let effectiveSpecialties = matchedSpecialties;
    if (effectiveSpecialties.length === 0 && (followUpArea || budgetCap > 0) && recentContextText) {
      effectiveSpecialties = CORA_SPECIALTIES.filter((spec) => spec.keywords.some((kw) => recentContextText.includes(kw)));
    }

    const wantsFoodOnly = effectiveSpecialties.some((s) => s.isFood) && !effectiveSpecialties.some((s) => !s.isFood);

    if (wantsFoodOnly) {
      const activatedKitchens = await User.find({
        role: 'food_vendor',
        isVerified: true,
        isActivated: true,
        $or: [{ activationAmount: { $gte: 4000 } }, { manualAccessGranted: true }],
      })
        .select('businessName firstname state address location avatarUrl')
        .limit(3)
        .lean();

      reply = activatedKitchens.length > 0
        ? `Yum — great choice, ${firstName}! Here are verified StyleCorner kitchens serving fresh meals & snacks right now:\n\n• ${activatedKitchens.map((k) => `${k.businessName || k.firstname} (${formatSpecialistAddress(k, 'Verified Kitchen')})`).join('\n• ')}\n\nTap below to explore dishes and order with full escrow protection!`
        : `Looking for tasty meals or snacks, ${firstName}? Head straight to our Food Menu or Vendors Marketplace to browse verified chefs and hot trays near you!`;
      suggestedAction = { label: 'Open Food Menu', path: '/food-menu' };
      return sendCoraReply({ reply: reply + memAck, suggestedAction, preferences: prefs, detections, status: statusPayload });
    }

    if (wantsDiscovery && !q.includes('cancel') && !q.includes('check my booking') && !q.includes('my appointment')) {
      const beautySpecs = effectiveSpecialties.filter((s) => !s.isFood);
      expertCards = await discoverVerifiedExpertsForCora({
        query: cleanPrompt,
        user,
        desiredSpecialties: beautySpecs,
        desiredArea: followUpArea,
        budgetCapNgn: budgetCap,
      });

      const specSummary = beautySpecs.length > 0
        ? beautySpecs.map((s) => s.label).join(' / ')
        : prefs.favoriteServices?.length
          ? prefs.favoriteServices.filter((f) => f !== 'Food & Snacks').join(' / ') || 'beauty & grooming services'
          : 'beauty & grooming services';
      const areaNote = followUpArea || prefs.preferredArea || '';

      if (expertCards.length > 0) {
        reply = `I'd love to help with that, ${firstName}! Based on verified StyleCorner specialists${areaNote ? ` (prioritizing ${areaNote})` : ''}, here are smart matches for **${specSummary}**${budgetCap > 0 ? ` around ₦${budgetCap.toLocaleString()}` : ''}:\n\nTap **Book** to jump straight into checkout or **View Profile** to check portfolio photos & reviews.`;
        suggestedAction = { label: 'Browse All Experts', path: '/experts' };
      } else {
        reply = `I looked carefully across our verified & activated specialists for **${specSummary}**${areaNote ? ` near ${areaNote}` : ''}, and none are listed in that exact filter yet — let's open **AI Stylist Finder** or **All Experts** so you can explore the nearest vetted pros right away!`;
        suggestedAction = { label: 'Open AI Stylist Finder', path: '/ai-matcher' };
      }

      return sendCoraReply({
        reply: reply + memAck,
        expertCards,
        suggestedAction,
        preferences: prefs,
        detections,
        status: statusPayload,
      });
    }

    // 7. Smart Role-Tailored Branches (Customer bookings/orders/wallet + Expert + Vendor + Food Vendor)
    if (role === 'customer') {
      const { bookings, orders, unpaidBookings, upcomingAccepted, activeOrders } = raw;
      const upcoming = upcomingAccepted[0] || bookings.find((b) => ['pending', 'accepted', 'confirmed'].includes((b.status || '').toLowerCase()));

      if (q.includes('booking') || q.includes('appointment') || q.includes('schedule') || q.includes('reschedule') || q.includes('cancel') || q.includes('pass') || q.includes('qr') || q.includes('prep')) {
        const activeBookings = bookings.filter((b) => !['cancelled', 'rejected'].includes((b.status || '').toLowerCase()));
        bookingCards = buildBookingCardsForCora(activeBookings.length > 0 ? activeBookings : bookings);

        if (q.includes('cancel')) {
          const cancellable = activeBookings.filter((b) => b.status === 'pending' || (b.status === 'accepted' && !isBookingPaid(b.paymentStatus)));
          reply = cancellable.length > 0
            ? `No problem at all, ${firstName} — I pulled up your active booking(s) below. You can tap **Cancel Request** right on any pending booking, or open **My Bookings** for full management.`
            : activeBookings.length > 0
              ? `I checked your bookings, ${firstName}. Completed or confirmed paid sessions follow concierge cancellation rules to protect both sides — tap **Manage in My Bookings** or send a support note if you need urgent rescheduling help!`
              : `You don't have any active bookings to cancel right now, ${firstName}. Ready whenever you want to book a fresh session!`;
          suggestedAction = { label: 'Open My Bookings', path: '/my-bookings' };
        } else if (unpaidBookings.length > 0 && !upcomingAccepted.length) {
          reply = `Heads up ${firstName} — your "${unpaidBookings[0].service}" request with ${unpaidBookings[0].stylist || 'your specialist'} (${unpaidBookings[0].date}) still needs payment confirmation so they can lock in your slot.\n\nReview or complete it cleanly right below:`;
          suggestedAction = { label: 'Complete Payment', path: '/my-bookings' };
        } else if (upcoming) {
          reply = `Here's your upcoming schedule, ${firstName}! Your **${upcoming.service || 'session'}** with **${upcoming.stylist || 'your expert'}** is ${upcoming.status} for **${upcoming.date}**${upcoming.time ? ` at **${upcoming.time}**` : ''}.\n\nQuick Prep Tips:\n• Have your QR Check-In Pass ready in My Bookings\n• Arrive 10 minutes early${upcoming.location ? ` (${upcoming.location})` : ''}\n• Share inspiration photos in booking chat beforehand`;
          suggestedAction = { label: 'Open My Bookings & Pass', path: '/my-bookings' };
        } else {
          reply = `You don't have an upcoming appointment scheduled yet, ${firstName}! Tell me what service you're craving (e.g., *"Find a barber in Ibadan"* or *"Recommend a nail tech"*) and I'll match you right away.`;
          suggestedAction = { label: 'Book a Service', path: '/booking' };
        }
      } else if (q.includes('order') || q.includes('delivery') || q.includes('track')) {
        const active = activeOrders[0];
        reply = active
          ? `Live Delivery Update: Order #${String(active._id).slice(-6).toUpperCase()} (${active.item}) from ${active.vendorName || 'StyleCorner'} is currently **${active.trackingStatus || active.status}**. Escrow keeps your payment protected until delivery!`
          : `All ${orders.length} of your previous orders have been delivered (or none active right now). Ready to browse verified stores or hot kitchens?`;
        suggestedAction = active
          ? { label: 'Track Live Delivery', path: `/order-tracking/${active._id}` }
          : { label: 'Browse Verified Vendors & Food', path: '/vendors' };
      } else if (q.includes('payout') || q.includes('withdraw') || q.includes('wallet') || q.includes('balance') || q.includes('money')) {
        reply = `Your StyleCorner Wallet currently holds **${walletFormatted}**. Bank withdrawals open every **3rd Friday of the month** (${windowInfo.isOpen ? 'OPEN TODAY!' : `next window: ${windowInfo.nextThirdFriday}`}).`;
        suggestedAction = { label: 'Open Wallet', path: '/wallet' };
      } else {
        // Last chance: try general conversation / optional LLM / honest conversational fallback instead of repeating a canned menu
        const fallbackConv = await answerGeneralCoraConversation({
          cleanPrompt,
          history,
          user,
          role,
          walletFormatted,
          windowInfo,
          prefs,
          detections,
        });
        if (fallbackConv) {
          reply = fallbackConv.reply;
          suggestedAction = fallbackConv.suggestedAction || null;
        } else {
          reply = `I hear you, ${firstName}! Could you tell me a little more about what you're looking for or asking about?\n\nI can chat naturally about hair/beauty care, barbering, tailoring, food orders, calculate quick numbers, manage your bookings (${bookings.length} total · Wallet ${walletFormatted}), or connect you directly to StyleCorner specialists.`;
          suggestedAction = { label: 'Explore Services', path: '/services' };
        }
      }
    } else if (role === 'staff') {
      const { pending, acceptedPaid, completed, unpriced, portfolioCount } = raw;

      if (q.includes('price') || q.includes('pricing') || q.includes('service') || q.includes('rate')) {
        reply = unpriced.length > 0
          ? `I scanned your studio menu and spotted ${unpriced.length} unpriced service(s): ${unpriced.map((s) => s.name).join(', ')}.\n\nAdding transparent prices helps clients book and pay into escrow immediately.`
          : `Great work ${firstName}! All ${user.services?.length || 0} of your listed services have valid prices set. Next growth boost: keep ${portfolioCount < 4 ? '4+' : 'fresh'} real photos in your Lookbook.`;
        suggestedAction = { label: 'Edit Studio Prices', path: '/expert/profile-edit' };
      } else if (q.includes('reply') || q.includes('message') || q.includes('welcome') || q.includes('script') || q.includes('client')) {
        const nextClient = pending[0]?.clientName || acceptedPaid[0]?.clientName || 'valued client';
        const nextService = pending[0]?.service || acceptedPaid[0]?.service || 'your upcoming session';
        copyDraft = `Hi ${nextClient}! Thanks for booking ${nextService} with ${user.businessName || firstName} on StyleCorner ✨ Your slot is all set — feel free to share any inspiration photos or prep questions right here before we begin!`;
        reply = `Here's a warm, ready-to-send client reply tailored to your studio (${pending[0] ? `for ${nextClient}` : 'ready for your next guest'}):\n\n"${copyDraft}"`;
        suggestedAction = { label: 'Open Client Chat', path: '/expert/chat' };
      } else if (q.includes('payout') || q.includes('withdraw') || q.includes('earn') || q.includes('money')) {
        reply = `Your Studio Wallet holds ${walletFormatted}. ${acceptedPaid.length > 0 ? `You also have ${acceptedPaid.length} confirmed booking(s) ready for QR Check-In payout release!` : ''}\n\nNext Bank Payout Window: ${windowInfo.nextThirdFriday} (${windowInfo.isOpen ? 'OPEN TODAY!' : `${windowInfo.daysUntilNext} day(s) away`}).`;
        suggestedAction = { label: 'Open Withdraw Page', path: '/expert-withdraw' };
      } else {
        const fallbackConv = await answerGeneralCoraConversation({ cleanPrompt, history, user, role, walletFormatted, windowInfo, prefs, detections });
        if (fallbackConv) {
          reply = fallbackConv.reply;
          suggestedAction = fallbackConv.suggestedAction || null;
        } else {
          reply = `Hi ${firstName}! I'm here to help with studio bookings, pricing, Lookbook growth, client messages, or general style/app questions (Wallet: ${walletFormatted} · ${pending.length} pending, ${acceptedPaid.length} confirmed). What would you like to work on next?`;
          suggestedAction = pending.length > 0
            ? { label: 'Respond to Requests', path: '/expert/appointments' }
            : { label: 'Manage Lookbook', path: '/expert/portfolio' };
        }
      }
    } else if (role === 'vendor') {
      const { products, outOfStock, lowStock, pendingOrders, escrowFormatted } = raw;

      if (q.includes('stock') || q.includes('inventory') || q.includes('product')) {
        const flagged = [...outOfStock, ...lowStock];
        reply = flagged.length > 0
          ? `Inventory Scan for ${user.businessName || firstName}: I found ${flagged.length} item(s) needing restock:\n• ${flagged.slice(0, 5).map((p) => `${p.title} (${Number(p.stock ?? 20)} left)`).join('\n• ')}\n\nRestock promptly so eager buyers don't hit an empty shelf.`
          : `Inventory looks solid! All ${products.length} item(s) in your catalog are stocked cleanly. Consider adding a curated bundle combo to lift basket size.`;
        suggestedAction = { label: 'Add New Store Product', path: '/vendor-dashboard/product' };
      } else if (q.includes('promo') || q.includes('write') || q.includes('caption') || q.includes('marketing') || q.includes('sell')) {
        const topItem = products[0]?.title || 'curated essentials';
        copyDraft = `Shop verified ${topItem} & more at ${user.businessName || 'our StyleCorner Boutique'} ✨ Authentic quality, fast dispatch, and 100% escrow-protected checkout right inside StyleCorner Store!`;
        reply = `Here's a crisp promotional caption featuring "${topItem}":\n\n"${copyDraft}"`;
      } else if (q.includes('payout') || q.includes('escrow') || q.includes('withdraw') || q.includes('order')) {
        reply = `Store Order & Escrow Breakdown:\n• Pending orders to ship: ${pendingOrders.length}\n• Held in Escrow: ${escrowFormatted} (unlocks when delivered)\n• Available Wallet: ${walletFormatted}\n• Next 3rd-Friday Payout Window: ${windowInfo.nextThirdFriday}`;
        suggestedAction = { label: 'Open Withdraw Page', path: '/withdraw' };
      } else {
        const fallbackConv = await answerGeneralCoraConversation({ cleanPrompt, history, user, role, walletFormatted, windowInfo, prefs, detections });
        if (fallbackConv) {
          reply = fallbackConv.reply;
          suggestedAction = fallbackConv.suggestedAction || null;
        } else {
          reply = `Hi ${firstName}! I'm here to help run ${user.businessName || 'your Store'} smoothly (${pendingOrders.length} orders pending · Escrow ${escrowFormatted} · Wallet ${walletFormatted}) or answer any product, promo, or platform questions. What's on your mind?`;
          suggestedAction = pendingOrders.length > 0 ? { label: 'Open Withdrawals', path: '/withdraw' } : { label: 'Add Store Product', path: '/vendor-dashboard/product' };
        }
      }
    } else if (role === 'food_vendor') {
      const { menu, orders, soldOut, activeTickets, escrowFormatted } = raw;

      if (q.includes('menu') || q.includes('sold') || q.includes('dish') || q.includes('snack')) {
        reply = soldOut.length > 0
          ? `Menu Check for ${user.businessName || firstName}: ${soldOut.length} dish(es) are paused as Sold Out (${soldOut.map((d) => d.title).join(', ')}). Toggle Restock when fresh trays are ready!`
          : `All ${menu.length} item(s) on your Food Menu are currently Available! ${menu.length < 4 ? 'Tip: Adding a drink + snack combo boosts customer basket size.' : ''}`;
        suggestedAction = { label: 'Add Dish / Snack', path: '/food-dashboard/item' };
      } else if (q.includes('promo') || q.includes('caption') || q.includes('reply') || q.includes('message')) {
        const starDish = menu[0]?.title || 'fresh signature meals';
        copyDraft = `Hot & freshly prepared ${starDish} now serving from ${user.businessName || 'our StyleCorner Kitchen'} 🔥 Tap our Food Menu on StyleCorner for fast tracked delivery!`;
        reply = `Here's a mouth-watering promo draft featuring "${starDish}":\n\n"${copyDraft}"`;
      } else if (q.includes('rush') || q.includes('prep') || q.includes('ticket') || q.includes('order') || q.includes('escrow') || q.includes('payout')) {
        reply = `Kitchen Queue & Escrow Check:\n• Active tickets to cook/deliver: ${activeTickets.length}\n• Held in Escrow: ${escrowFormatted}\n• Available Wallet: ${walletFormatted}\n• Next Bank Payout Window: ${windowInfo.nextThirdFriday}\n\nAdvance active tickets through Preparing -> Out for Delivery -> Delivered to unlock payouts instantly!`;
        suggestedAction = { label: 'Open Withdraw Page', path: '/withdraw' };
      } else {
        const fallbackConv = await answerGeneralCoraConversation({ cleanPrompt, history, user, role, walletFormatted, windowInfo, prefs, detections });
        if (fallbackConv) {
          reply = fallbackConv.reply;
          suggestedAction = fallbackConv.suggestedAction || null;
        } else {
          reply = `Hey Chef ${firstName}! I'm ready to assist ${user.businessName || 'your Kitchen'} (${activeTickets.length} active prep tickets · ${menu.length} menu items · Wallet ${walletFormatted}) or chat through food ideas, promos & payouts. What do you need?`;
          suggestedAction = { label: 'Open Food Menu', path: '/food-menu' };
        }
      }
    } else {
      reply = `Hi ${firstName}! I'm CORA, active on your ₦${ASSISTANT_MONTHLY_PRICE_NGN.toLocaleString()}/mo plan (${statusPayload.daysRemaining} day(s) remaining). Ask me anything about services, bookings, payments, or support!`;
    }

    return sendCoraReply({
      reply: reply + memAck,
      copyDraft: copyDraft || undefined,
      suggestedAction,
      expertCards: expertCards.length > 0 ? expertCards : undefined,
      bookingCards: bookingCards.length > 0 ? bookingCards : undefined,
      supportTicketPrompt,
      preferences: prefs,
      detections,
      status: statusPayload,
    });
  } catch (err) {
    console.error('Assistant ask error:', err);
    res.status(500).json({ error: 'CORA temporarily unavailable' });
  }
});

// Direct 1-Tap CORA Concierge Support / Complaint Ticket (gated by active CORA subscription)
app.post('/api/assistant/support', authenticateToken, async (req, res) => {
  try {
    const { subject = 'CORA Support Request', message = '' } = req.body;
    const cleanMsg = String(message).trim();
    if (!cleanMsg) {
      return res.status(400).json({ error: 'Please include brief details so our concierge team can help right away.' });
    }

    const user = await User.findById(req.user._id).select('-password -otpCode -otpExpiresAt');
    if (!user) return res.status(404).json({ error: 'User not found' });

    const statusPayload = await syncAssistantSubscriptionStatus(user);
    if (!statusPayload.active) {
      return res.status(403).json({
        error: 'Active CORA subscription required to file priority support from chat.',
        subscriptionRequired: true,
        status: statusPayload,
      });
    }

    const adminEmail = process.env.EMAIL_SENDER || process.env.EMAIL_USER || 'support@stylecorner.com';
    const senderName = user.businessName || `${user.firstname || ''} ${user.lastname || ''}`.trim() || user.email;

    await sendNotificationSafe(
      adminEmail,
      `[CORA Priority Support] ${subject} — ${senderName}`,
      `Priority Support / Complaint logged via CORA Personal Assistant:\n\nFrom: ${senderName}\nEmail: ${user.email}\nRole: ${user.role}\nPhone: ${user.phone || 'N/A'}\n\nDetails:\n${cleanMsg}`
    );

    await createInAppNotification({
      userEmail: user.email,
      title: 'CORA Support Ticket Logged ✨',
      message: `We received your priority note ("${subject}") and notified our Concierge team. We'll respond to ${user.email} promptly.`,
      type: 'system',
    });

    res.status(200).json({
      success: true,
      message: 'Your priority support ticket was sent directly to StyleCorner Concierge!',
    });
  } catch (err) {
    console.error('CORA support ticket error:', err);
    res.status(500).json({ error: 'Could not send support ticket right now. Please try /contact.' });
  }
});

// Static Paths
const distPath = path.join(__dirname, '../dist');
const publicPath = path.join(__dirname, '../public');

// Explicit route for sitemap.xml with XML Content-Type
app.get('/sitemap.xml', (req, res) => {
  const fs = require('fs');
  const distFile = path.join(distPath, 'sitemap.xml');
  const publicFile = path.join(publicPath, 'sitemap.xml');
  const target = fs.existsSync(distFile) ? distFile : (fs.existsSync(publicFile) ? publicFile : null);

  if (target) {
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.sendFile(target);
  }
  return res.status(404).type('text/plain').send('sitemap.xml not found');
});

// Explicit route for robots.txt with text/plain Content-Type
app.get('/robots.txt', (req, res) => {
  const fs = require('fs');
  const distFile = path.join(distPath, 'robots.txt');
  const publicFile = path.join(publicPath, 'robots.txt');
  const target = fs.existsSync(distFile) ? distFile : (fs.existsSync(publicFile) ? publicFile : null);

  if (target) {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.sendFile(target);
  }
  return res.status(404).type('text/plain').send('robots.txt not found');
});

// Explicit route for sitemap.xsl with text/xsl Content-Type
app.get('/sitemap.xsl', (req, res) => {
  const fs = require('fs');
  const distFile = path.join(distPath, 'sitemap.xsl');
  const publicFile = path.join(publicPath, 'sitemap.xsl');
  const target = fs.existsSync(distFile) ? distFile : (fs.existsSync(publicFile) ? publicFile : null);

  if (target) {
    res.setHeader('Content-Type', 'text/xsl; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.sendFile(target);
  }
  return res.status(404).type('text/plain').send('sitemap.xsl not found');
});

// Serve Vite content-hashed /assets/*.js & *.css with immutable 1-year caching
app.use(
  '/assets',
  express.static(path.join(distPath, 'assets'), {
    maxAge: '365d',
    immutable: true,
    fallthrough: true,
  })
);

// Static caching policy: never long-cache HTML or service worker; cache images & media cleanly
const setStaticCacheHeaders = (res, filePath) => {
  const clean = filePath.replace(/\\/g, '/');
  if (clean.endsWith('/index.html') || clean.endsWith('/sw.js') || clean.endsWith('/offline.html')) {
    res.setHeader('Cache-Control', 'no-cache, must-revalidate');
  } else if (clean.endsWith('/manifest.json')) {
    res.setHeader('Cache-Control', 'public, max-age=3600');
  } else if (/\.(jpg|jpeg|png|webp|gif|svg|woff2?|ico)$/i.test(clean)) {
    res.setHeader('Cache-Control', 'public, max-age=604800');
  }
};

// Serve dist directory if built
app.use(express.static(distPath, { setHeaders: setStaticCacheHeaders }));
// Serve public directory as static fallback
app.use(express.static(publicPath, { setHeaders: setStaticCacheHeaders }));

// SPA Catch-all Route for client-side routing
app.use((req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  if (req.path.startsWith('/assets') || req.path.endsWith('.js') || req.path.endsWith('.css')) {
    return res.status(404).send('Asset not found');
  }
  // Missing static files return 404 instead of falling through to HTML index
  if (/\.(xml|xsl|txt|json|ico|png|jpg|jpeg|svg|webp|gif|webmanifest)$/i.test(req.path)) {
    return res.status(404).type('text/plain').send('Static resource not found');
  }
  if (req.method !== 'GET') return next();

  const compiledIndex = path.join(distPath, 'index.html');
  if (require('fs').existsSync(compiledIndex)) {
    res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    return res.sendFile(compiledIndex);
  }

  const rootIndex = path.join(__dirname, '../index.html');
  if (require('fs').existsSync(rootIndex)) {
    res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    return res.sendFile(rootIndex);
  }

  res.status(500).send('Application build in progress. Please refresh in a moment.');
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Style Corner server is live on port ${PORT}`);
});

