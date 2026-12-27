/**
 * Style Corner Luxury Email Template System
 * Editorial, bulletproof responsive HTML email templates with an Obsidian & Champagne-Gold
 * header paired with a high-contrast light receipt body so Apple Mail, Gmail, and Outlook
 * always render crisp typography without dark-mode inversion artifacts.
 */

const APP_URL = (process.env.CLIENT_URL || 'https://stylecorner.world').replace(/\/+$/, '');
const BRAND_LOGO_URL =
  process.env.BRAND_LOGO_URL ||
  'https://raw.githubusercontent.com/bethel51/stylecorner/main/public/pwa-icon-192.png';

const BADGE_THEMES = {
  gold: { bg: '#fef7e6', border: '#f3d58d', color: '#9a6404' },
  emerald: { bg: '#ecfdf5', border: '#a7f3d0', color: '#047857' },
  danger: { bg: '#fef2f2', border: '#fecaca', color: '#b91c1c' },
  slate: { bg: '#f1f5f9', border: '#cbd5e1', color: '#334155' },
};

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Base Editorial Email Layout Wrapper
 */
function buildBaseEmailLayout({
  badge = 'ATELIER NOTIFICATION',
  badgeTone = 'gold',
  title = 'Notification',
  subtitle = '',
  contentHtml = '',
  ctaText = '',
  ctaUrl = '',
  footerNote = 'You received this notification because your account is registered on Style Corner Atelier.',
}) {
  const currentYear = new Date().getFullYear();
  const pill = BADGE_THEMES[badgeTone] || BADGE_THEMES.gold;

  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta name="x-apple-disable-message-reformatting">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>${escapeHtml(title)}</title>
  <style>
    html, body {
      margin: 0 auto !important;
      padding: 0 !important;
      height: 100% !important;
      width: 100% !important;
      background-color: #f4f1ea;
      font-family: -apple-system, BlinkMacSystemFont, 'Plus Jakarta Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: #0f172a;
    }
    * {
      -ms-text-size-adjust: 100%;
      -webkit-text-size-adjust: 100%;
    }
    table, td {
      mso-table-lspace: 0pt !important;
      mso-table-rspace: 0pt !important;
    }
    table {
      border-spacing: 0 !important;
      border-collapse: collapse !important;
      margin: 0 auto !important;
    }
    img {
      -ms-interpolation-mode: bicubic;
      max-width: 100%;
      border: 0;
    }
    a {
      text-decoration: none;
    }
    @media screen and (max-width: 600px) {
      .email-shell {
        padding: 14px 10px !important;
      }
      .email-body-pad {
        padding: 24px 18px !important;
      }
      .email-header-pad {
        padding: 22px 18px !important;
      }
      .email-title {
        font-size: 21px !important;
      }
    }
  </style>
</head>
<body width="100%" style="margin: 0; padding: 0 !important; background-color: #f4f1ea; color: #0f172a;">
  <center style="width: 100%; background-color: #f4f1ea;">
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background-color: #f4f1ea;">
      <tr>
        <td align="center" class="email-shell" style="padding: 28px 16px;">

          <!-- Preheader -->
          <div style="display: none; font-size: 1px; line-height: 1px; max-height: 0px; max-width: 0px; opacity: 0; overflow: hidden; mso-hide: all;">
            ${escapeHtml(subtitle || title)} — Style Corner Atelier
          </div>

          <!-- Main Card -->
          <table align="center" role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 580px; width: 100%; background-color: #ffffff; border: 1px solid #e7e1d5; border-radius: 22px; overflow: hidden; box-shadow: 0 12px 32px rgba(15, 23, 42, 0.08);">

            <!-- Obsidian & Champagne-Gold Header Band -->
            <tr>
              <td class="email-header-pad" align="center" style="background-color: #0b0d13; padding: 26px 24px 22px 24px; border-bottom: 3px solid #f5b942;">
                <a href="${APP_URL}" target="_blank" style="text-decoration: none; display: inline-block;">
                  <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center">
                    <tr>
                      <td align="center" style="padding-bottom: 10px;">
                        <img
                          src="${BRAND_LOGO_URL}"
                          alt="Style Corner"
                          width="56"
                          height="56"
                          style="width: 56px; height: 56px; border-radius: 15px; border: 2px solid #f5b942; display: block; background-color: #07080b; margin: 0 auto;"
                        />
                      </td>
                    </tr>
                    <tr>
                      <td align="center">
                        <span style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 15px; font-weight: 800; color: #ffffff; letter-spacing: 0.1em; text-transform: uppercase; display: block; line-height: 1.2;">
                          STYLE<span style="color: #f5b942;">CORNER</span>
                        </span>
                        <span style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 10px; font-weight: 700; color: #cbd5e1; letter-spacing: 0.24em; text-transform: uppercase; display: block; margin-top: 4px;">
                          ATELIER GROOMING &amp; STYLING
                        </span>
                      </td>
                    </tr>
                  </table>
                </a>
              </td>
            </tr>

            <!-- Main White Editorial Body -->
            <tr>
              <td class="email-body-pad" style="padding: 30px 28px 28px 28px; background-color: #ffffff; text-align: left;">

                ${badge ? `
                <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="left" style="margin: 0 0 14px 0 !important;">
                  <tr>
                    <td style="background-color: ${pill.bg}; border: 1px solid ${pill.border}; border-radius: 999px; padding: 5px 12px;">
                      <span style="font-size: 11px; font-weight: 800; color: ${pill.color}; letter-spacing: 0.08em; text-transform: uppercase; display: inline-block; line-height: 1;">
                        ${escapeHtml(badge)}
                      </span>
                    </td>
                  </tr>
                </table>
                <div style="clear: both;"></div>` : ''}

                <!-- Headline -->
                <h1 class="email-title" style="margin: 0 0 8px 0; font-size: 23px; line-height: 1.28; font-weight: 800; color: #0f172a; letter-spacing: -0.025em;">
                  ${escapeHtml(title)}
                </h1>

                <!-- Subtitle -->
                ${subtitle ? `
                <p style="margin: 0 0 22px 0; font-size: 14px; line-height: 1.5; color: #64748b; font-weight: 500;">
                  ${subtitle}
                </p>` : '<div style="height: 14px;"></div>'}

                <!-- Body Content -->
                <div style="font-size: 14.5px; line-height: 1.65; color: #334155;">
                  ${contentHtml}
                </div>

                <!-- CTA Button -->
                ${ctaText && ctaUrl ? `
                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin-top: 26px !important;">
                  <tr>
                    <td align="center">
                      <a href="${ctaUrl}" target="_blank" style="background-color: #f5b942; border: 1px solid #d99a1e; font-size: 14px; font-weight: 800; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; text-decoration: none; padding: 14px 28px; color: #0b0d13; border-radius: 14px; display: inline-block; letter-spacing: 0.01em; mso-padding-alt: 0;">
                        ${escapeHtml(ctaText)} &rarr;
                      </a>
                    </td>
                  </tr>
                </table>` : ''}

              </td>
            </tr>

            <!-- Card Footer Strip -->
            <tr>
              <td style="padding: 18px 28px; background-color: #faf9f6; border-top: 1px solid #efeae0; text-align: center;">
                <p style="margin: 0 0 6px 0; font-size: 11.5px; line-height: 1.5; color: #64748b;">
                  ${escapeHtml(footerNote)}
                </p>
                <div style="font-size: 11px; color: #94a3b8;">
                  &copy; ${currentYear} Style Corner Atelier &bull; Nigeria &bull;
                  <a href="${APP_URL}/policies" target="_blank" style="color: #9a6404; text-decoration: underline;">Privacy &amp; Terms</a>
                </div>
              </td>
            </tr>

          </table>

        </td>
      </tr>
    </table>
  </center>
</body>
</html>`;
}

/**
 * Helper to render crisp key-value receipt rows
 */
function renderReceiptRow(label, value, { isLast = false, valueColor = '#0f172a', bold = true } = {}) {
  if (!value) return '';
  return `
    <tr>
      <td style="padding: 10px 0; ${isLast ? '' : 'border-bottom: 1px solid #e2e8f0;'} color: #64748b; font-size: 13px; vertical-align: top; width: 38%;">
        ${escapeHtml(label)}
      </td>
      <td style="padding: 10px 0; ${isLast ? '' : 'border-bottom: 1px solid #e2e8f0;'} color: ${valueColor}; font-size: 13.5px; font-weight: ${bold ? '700' : '600'}; text-align: right; vertical-align: top;">
        ${escapeHtml(value)}
      </td>
    </tr>`;
}

/**
 * 1. Account Registration / Verification OTP Email
 */
function getVerificationOtpEmail(opts = {}) {
  const {
    firstname: rawFirstname,
    userName,
    otpCode,
    expiresMinutes: rawExpiresMinutes,
    expiresInMinutes,
  } = opts;
  const firstname = rawFirstname || userName || 'Valued Member';
  const expiresMinutes = rawExpiresMinutes ?? expiresInMinutes ?? 15;

  const contentHtml = `
    <p style="margin: 0 0 14px 0;">
      Hello <strong style="color: #0f172a;">${escapeHtml(firstname)}</strong>,
    </p>
    <p style="margin: 0 0 20px 0;">
      Welcome to <strong style="color: #0f172a;">Style Corner Atelier</strong>. Enter the 6-digit verification code below to confirm your email and unlock your account:
    </p>

    <div style="background-color: #fffbf2; border: 1.5px dashed #e5a935; border-radius: 16px; padding: 22px 16px; text-align: center; margin: 20px 0;">
      <div style="font-size: 11px; font-weight: 800; color: #9a6404; text-transform: uppercase; letter-spacing: 2px; margin-bottom: 10px;">
        One-Time Verification Code
      </div>
      <div style="font-size: 36px; font-weight: 900; letter-spacing: 8px; color: #0b0d13; font-family: 'Courier New', Courier, monospace;">
        ${escapeHtml(otpCode)}
      </div>
      <div style="font-size: 12px; color: #64748b; margin-top: 10px;">
        Valid for <strong style="color: #0f172a;">${escapeHtml(expiresMinutes)} minutes</strong>
      </div>
    </div>

    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px 14px; font-size: 12.5px; color: #475569; line-height: 1.55;">
      &bull; Enter this code on the Style Corner verification screen.<br>
      &bull; If you did not sign up for Style Corner, you can safely ignore this message.
    </div>
  `;

  return buildBaseEmailLayout({
    badge: 'Email Verification',
    badgeTone: 'gold',
    title: 'Verify Your Style Corner Account',
    subtitle: 'One quick step to activate your Atelier profile and bookings.',
    contentHtml,
    ctaText: 'Enter Verification Code',
    ctaUrl: `${APP_URL}/verify`,
    footerNote: 'Never share this code with anyone. Style Corner support will never ask for your OTP.',
  });
}

/**
 * 2. Password Reset OTP Email
 */
function getPasswordResetOtpEmail(opts = {}) {
  const {
    firstname: rawFirstname,
    userName,
    otpCode,
    expiresMinutes: rawExpiresMinutes,
    expiresInMinutes,
  } = opts;
  const firstname = rawFirstname || userName || 'Member';
  const expiresMinutes = rawExpiresMinutes ?? expiresInMinutes ?? 15;

  const contentHtml = `
    <p style="margin: 0 0 14px 0;">
      Hello <strong style="color: #0f172a;">${escapeHtml(firstname)}</strong>,
    </p>
    <p style="margin: 0 0 20px 0;">
      We received a request to reset the password on your Style Corner account. Use the security code below to choose a new password:
    </p>

    <div style="background-color: #fffbf2; border: 1.5px dashed #e5a935; border-radius: 16px; padding: 22px 16px; text-align: center; margin: 20px 0;">
      <div style="font-size: 11px; font-weight: 800; color: #9a6404; text-transform: uppercase; letter-spacing: 2px; margin-bottom: 10px;">
        Password Reset Code
      </div>
      <div style="font-size: 36px; font-weight: 900; letter-spacing: 8px; color: #0b0d13; font-family: 'Courier New', Courier, monospace;">
        ${escapeHtml(otpCode)}
      </div>
      <div style="font-size: 12px; color: #64748b; margin-top: 10px;">
        Expires in <strong style="color: #0f172a;">${escapeHtml(expiresMinutes)} minutes</strong>
      </div>
    </div>

    <div style="background-color: #fef2f2; border-left: 3px solid #dc2626; border-radius: 8px; padding: 12px 14px; font-size: 12.5px; color: #991b1b; line-height: 1.5;">
      <strong>Security Notice:</strong> If you did not request a password reset, your account remains secure and no changes have been made.
    </div>
  `;

  return buildBaseEmailLayout({
    badge: 'Security Verification',
    badgeTone: 'danger',
    title: 'Password Reset Request',
    subtitle: 'Use the code below to set a new password for your account.',
    contentHtml,
    ctaText: 'Reset Password',
    ctaUrl: `${APP_URL}/forgot-password`,
    footerNote: 'For your safety, this reset code expires automatically after 15 minutes.',
  });
}

/**
 * 3. Password Reset Success Confirmation
 */
function getPasswordResetSuccessEmail(opts = {}) {
  const firstname = opts.firstname || opts.userName || 'Member';

  const contentHtml = `
    <p style="margin: 0 0 14px 0;">
      Hello <strong style="color: #0f172a;">${escapeHtml(firstname)}</strong>,
    </p>
    <div style="background-color: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 14px; padding: 16px; margin-bottom: 18px;">
      <div style="font-size: 13px; font-weight: 800; color: #047857; margin-bottom: 4px;">
        &#10003; Password Updated Successfully
      </div>
      <div style="font-size: 13px; color: #065f46; line-height: 1.5;">
        Your Style Corner Atelier password has been changed and your account is secured with your new credentials.
      </div>
    </div>
    <p style="margin: 0; font-size: 13.5px; color: #475569;">
      If you did not perform this change, please reach out to our concierge support team right away.
    </p>
  `;

  return buildBaseEmailLayout({
    badge: 'Security Updated',
    badgeTone: 'emerald',
    title: 'Password Changed Successfully',
    subtitle: 'You can now sign in with your new password.',
    contentHtml,
    ctaText: 'Sign In to Style Corner',
    ctaUrl: `${APP_URL}/login`,
  });
}

/**
 * 4. Booking Request Submitted (Client Confirmation)
 */
function getBookingCreatedEmail(opts = {}) {
  const clientName = opts.clientName || 'Valued Client';
  const stylistName = opts.stylistName || opts.stylist || 'Specialist';
  const serviceName = opts.serviceName || opts.service || 'Atelier Service';
  const date = opts.date || 'TBD';
  const time = opts.time || 'TBD';
  const price = opts.price ?? 0;
  const checkInCode = opts.checkInCode || '';
  const location = opts.location || '';
  const formattedPrice = price ? `₦${Number(price).toLocaleString()}` : 'Custom Fee';

  const contentHtml = `
    <p style="margin: 0 0 14px 0;">
      Hi <strong style="color: #0f172a;">${escapeHtml(clientName)}</strong>,
    </p>
    <p style="margin: 0 0 20px 0;">
      Your appointment payment is safely held in escrow and your request has been sent to <strong style="color: #0f172a;">${escapeHtml(stylistName)}</strong> for acceptance.
    </p>

    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 16px; padding: 18px 18px 14px 18px; margin-bottom: 18px;">
      <div style="font-size: 11px; font-weight: 800; color: #9a6404; text-transform: uppercase; letter-spacing: 0.1em; padding-bottom: 10px; border-bottom: 1px solid #e2e8f0; margin-bottom: 4px;">
        Appointment Summary
      </div>
      <table width="100%" cellpadding="0" cellspacing="0" border="0">
        ${renderReceiptRow('Service', serviceName)}
        ${renderReceiptRow('Specialist', stylistName)}
        ${renderReceiptRow('Date', date)}
        ${renderReceiptRow('Time', time)}
        ${renderReceiptRow('Location', location)}
        ${renderReceiptRow('Atelier Pass', checkInCode, { valueColor: '#9a6404' })}
        <tr>
          <td style="padding: 14px 0 2px 0; color: #0f172a; font-weight: 800; font-size: 14.5px;">Escrow Paid</td>
          <td style="padding: 14px 0 2px 0; color: #047857; font-weight: 900; font-size: 18px; text-align: right;">${escapeHtml(formattedPrice)}</td>
        </tr>
      </table>
    </div>

    <p style="margin: 0; font-size: 13px; color: #64748b;">
      We will notify you immediately as soon as <strong style="color: #0f172a;">${escapeHtml(stylistName)}</strong> confirms your slot.
    </p>
  `;

  return buildBaseEmailLayout({
    badge: 'Escrow Protected • Paid',
    badgeTone: 'emerald',
    title: 'Booking Request Submitted',
    subtitle: `${escapeHtml(serviceName)} with ${escapeHtml(stylistName)} on ${escapeHtml(date)}`,
    contentHtml,
    ctaText: 'View My Bookings',
    ctaUrl: `${APP_URL}/my-bookings`,
  });
}

/**
 * 5. Booking Alert for Specialist
 */
function getSpecialistBookingAlertEmail(opts = {}) {
  const clientName = opts.clientName || 'Valued Client';
  const clientEmail = opts.clientEmail || '';
  const clientPhone = opts.clientPhone || '';
  const serviceName = opts.serviceName || opts.service || 'Atelier Service';
  const date = opts.date || 'TBD';
  const time = opts.time || 'TBD';
  const price = opts.price ?? 0;
  const location = opts.location || '';
  const formattedPrice = price ? `₦${Number(price).toLocaleString()}` : 'Custom Fee';

  const contentHtml = `
    <p style="margin: 0 0 18px 0;">
      You have a <strong style="color: #9a6404;">new paid booking request</strong> waiting for your review and acceptance.
    </p>

    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 16px; padding: 18px 18px 14px 18px; margin-bottom: 18px;">
      <div style="font-size: 11px; font-weight: 800; color: #9a6404; text-transform: uppercase; letter-spacing: 0.1em; padding-bottom: 10px; border-bottom: 1px solid #e2e8f0; margin-bottom: 4px;">
        Client &amp; Booking Details
      </div>
      <table width="100%" cellpadding="0" cellspacing="0" border="0">
        ${renderReceiptRow('Client', clientName)}
        ${renderReceiptRow('Service', serviceName)}
        ${renderReceiptRow('Schedule', `${date} at ${time}`)}
        ${renderReceiptRow('Location', location)}
        ${renderReceiptRow('Phone', clientPhone && clientPhone !== 'N/A' ? clientPhone : '')}
        ${renderReceiptRow('Email', clientEmail, { bold: false })}
        <tr>
          <td style="padding: 14px 0 2px 0; color: #0f172a; font-weight: 800; font-size: 14.5px;">Escrow Amount</td>
          <td style="padding: 14px 0 2px 0; color: #047857; font-weight: 900; font-size: 18px; text-align: right;">${escapeHtml(formattedPrice)}</td>
        </tr>
      </table>
    </div>

    <p style="margin: 0; font-size: 13px; color: #64748b;">
      Open your Expert Dashboard to <strong style="color: #0f172a;">Accept</strong> or <strong style="color: #0f172a;">Decline</strong> this session.
    </p>
  `;

  return buildBaseEmailLayout({
    badge: 'Action Required',
    badgeTone: 'gold',
    title: `New Booking: ${clientName}`,
    subtitle: `${escapeHtml(serviceName)} &bull; ${escapeHtml(date)} at ${escapeHtml(time)}`,
    contentHtml,
    ctaText: 'Accept or Decline Booking',
    ctaUrl: `${APP_URL}/expert-dashboard`,
  });
}

/**
 * 6. Booking Accepted (Client Notification)
 */
function getBookingAcceptedEmail(opts = {}) {
  const clientName = opts.clientName || 'Client';
  const stylistName = opts.stylistName || opts.stylist || 'Your Specialist';
  const serviceName = opts.serviceName || opts.service || 'Atelier Service';
  const date = opts.date || 'TBD';
  const time = opts.time || 'TBD';
  const checkInCode = opts.checkInCode || '';

  const contentHtml = `
    <p style="margin: 0 0 14px 0;">
      Great news, <strong style="color: #0f172a;">${escapeHtml(clientName)}</strong>!
    </p>
    <p style="margin: 0 0 18px 0;">
      Your specialist <strong style="color: #0f172a;">${escapeHtml(stylistName)}</strong> has officially accepted your appointment.
    </p>

    <div style="background-color: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 16px; padding: 18px; margin-bottom: 18px;">
      <div style="font-size: 11px; font-weight: 800; color: #047857; text-transform: uppercase; letter-spacing: 0.1em; margin-bottom: 8px;">
        &#10003; Confirmed Appointment
      </div>
      <div style="font-size: 18px; font-weight: 900; color: #0f172a; margin-bottom: 4px;">
        ${escapeHtml(date)} &bull; ${escapeHtml(time)}
      </div>
      <div style="font-size: 14px; color: #065f46; font-weight: 600;">
        ${escapeHtml(serviceName)} with ${escapeHtml(stylistName)}
      </div>
      ${checkInCode ? `
      <div style="margin-top: 12px; padding-top: 10px; border-top: 1px dashed #6ee7b7; font-size: 12.5px; color: #047857;">
        Your Check-In Pass Code: <strong style="font-family: monospace; font-size: 14px; color: #0f172a;">${escapeHtml(checkInCode)}</strong>
      </div>` : ''}
    </div>

    <p style="margin: 0; font-size: 13px; color: #64748b;">
      Please arrive 5–10 minutes early and keep your digital Style Corner Pass ready for check-in.
    </p>
  `;

  return buildBaseEmailLayout({
    badge: 'Booking Accepted',
    badgeTone: 'emerald',
    title: 'Your Appointment is Confirmed!',
    subtitle: `${escapeHtml(serviceName)} with ${escapeHtml(stylistName)}`,
    contentHtml,
    ctaText: 'View Pass & Booking Details',
    ctaUrl: `${APP_URL}/my-bookings`,
  });
}

/**
 * 7. Store / Vendor / Food Order Received Confirmation (Paid & Verified)
 */
function getStoreOrderEmail(rawInput = {}, isAdminArg) {
  const doc = typeof rawInput?.toObject === 'function' ? rawInput.toObject() : (rawInput || {});
  const isVendor = Boolean(doc.isVendor);
  const isAdmin = !isVendor && (typeof isAdminArg === 'boolean' ? isAdminArg : Boolean(doc.isAdmin));
  const orderChannel = doc.orderChannel || 'store';
  const sellerType = doc.sellerType || (orderChannel === 'food' ? 'food_vendor' : 'admin');
  const isFoodOrder = orderChannel === 'food' || sellerType === 'food_vendor';
  const isThirdPartyVendor = sellerType === 'vendor' || sellerType === 'food_vendor';
  const vendorName = doc.vendorName || '';
  const clientName = doc.clientName || doc.name || doc.customerInfo?.name || 'Valued Customer';
  const rawOrderId = doc.orderId || doc._id || doc.id || '';
  const shortId = rawOrderId ? String(rawOrderId).slice(-6).toUpperCase() : 'CONFIRMED';

  const resolvedItems = Array.isArray(doc.items) && doc.items.length > 0
    ? doc.items.map((i) => `${i.name || i.title || 'Item'}${i.quantity ? ` (x${i.quantity})` : ''}`).join(', ')
    : (doc.items || doc.item || (isFoodOrder ? 'Food & Snacks Order' : 'Atelier Store Items'));

  const resolvedTotal = Number(doc.totalPrice ?? doc.price ?? 0);
  const deliveryAddress = doc.deliveryAddress || doc.address || doc.customerInfo?.address || doc.street || '';
  const phone = doc.phone || doc.customerInfo?.phone || '';
  const paymentMethod = doc.paymentMethod
    ? (String(doc.paymentMethod).toLowerCase() === 'wallet' ? 'Atelier Wallet' : 'Paystack')
    : '';

  const formattedPrice = `₦${resolvedTotal.toLocaleString()}`;
  const trackingUrl = rawOrderId ? `${APP_URL}/order-tracking/${rawOrderId}` : `${APP_URL}/order-tracking`;
  const vendorDashUrl = sellerType === 'food_vendor' ? `${APP_URL}/food-dashboard` : `${APP_URL}/vendor-dashboard`;

  const introCopy = isVendor
    ? `You have received a <strong style="color: #047857;">verified &amp; paid</strong> ${isFoodOrder ? 'food &amp; snacks' : 'store'} order from <strong style="color: #0f172a;">${escapeHtml(clientName)}</strong>. Funds are secured in <strong>StyleCorner Escrow</strong> and will be credited to your wallet as soon as delivery is confirmed.`
    : isAdmin
    ? `A new <strong style="color: #047857;">verified &amp; paid</strong> order has arrived from <strong style="color: #0f172a;">${escapeHtml(clientName)}</strong>.`
    : `Thank you for your order, <strong style="color: #0f172a;">${escapeHtml(clientName)}</strong>! Your payment has been verified completely${vendorName ? ` and sent to <strong style="color: #0f172a;">${escapeHtml(vendorName)}</strong>` : ' and your order is now being prepared'}.`;

  const contentHtml = `
    <p style="margin: 0 0 14px 0;">
      ${introCopy}
    </p>

    ${!isAdmin && !isVendor ? `
    <div style="background-color: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 14px; padding: 13px 16px; margin-bottom: 18px;">
      <span style="font-size: 13px; font-weight: 800; color: #047857; display: block;">
        &#10003; ${isThirdPartyVendor ? `Payment Protected by Escrow &amp; Sent to ${escapeHtml(vendorName || 'Vendor')}` : 'Payment Confirmed &amp; Order Dispatched to Atelier Team'}
      </span>
    </div>` : ''}

    <!-- Crisp Order Receipt Table -->
    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 16px; padding: 18px 18px 14px 18px; margin-bottom: 18px;">
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="padding-bottom: 10px; border-bottom: 1px solid #e2e8f0; margin-bottom: 4px;">
        <tr>
          <td style="font-size: 11px; font-weight: 800; color: #9a6404; text-transform: uppercase; letter-spacing: 0.1em; padding-bottom: 10px;">
            ${isFoodOrder ? 'Food Order Receipt' : 'Order Receipt'}
          </td>
          <td align="right" style="padding-bottom: 10px;">
            <span style="background-color: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; font-size: 11px; font-weight: 800; padding: 3px 9px; border-radius: 999px;">
              #${escapeHtml(shortId)}
            </span>
          </td>
        </tr>
      </table>

      <table width="100%" cellpadding="0" cellspacing="0" border="0">
        ${(isAdmin || isVendor) ? renderReceiptRow('Customer', clientName) : ''}
        ${isAdmin && doc.email ? renderReceiptRow('Email', doc.email, { bold: false }) : ''}
        ${!isVendor && vendorName ? renderReceiptRow(isFoodOrder ? 'Food Kitchen' : 'Vendor Store', vendorName) : ''}
        ${renderReceiptRow('Items Ordered', resolvedItems)}
        ${renderReceiptRow('Delivery To', deliveryAddress)}
        ${renderReceiptRow('Contact Phone', phone && phone !== 'N/A' ? phone : '')}
        ${renderReceiptRow('Payment Method', paymentMethod)}
        <tr>
          <td style="padding: 14px 0 2px 0; color: #0f172a; font-weight: 800; font-size: 14.5px;">Total Paid</td>
          <td style="padding: 14px 0 2px 0; color: #047857; font-weight: 900; font-size: 18px; text-align: right;">${escapeHtml(formattedPrice)}</td>
        </tr>
      </table>
    </div>

    <p style="margin: 0; font-size: 13px; color: #64748b;">
      ${isVendor
        ? `Open your ${sellerType === 'food_vendor' ? 'Food Vendor' : 'Store Vendor'} Dashboard to prepare this order and update live delivery tracking.`
        : isAdmin
        ? `Open the Admin Dashboard to pack, ship, and update tracking for this order.`
        : `You can follow preparation, dispatch, and live delivery status anytime using the button below.`}
    </p>
  `;

  return buildBaseEmailLayout({
    badge: isVendor
      ? (isFoodOrder ? 'Food Kitchen Order' : 'Store Vendor Order')
      : isAdmin
      ? 'Admin Fulfillment Alert'
      : isFoodOrder
      ? 'Food Order Paid & Confirmed'
      : 'Order Paid & Confirmed',
    badgeTone: (isAdmin || isVendor) ? 'gold' : 'emerald',
    title: isVendor
      ? `New Paid ${isFoodOrder ? 'Food ' : ''}Order #${shortId}`
      : isAdmin
      ? `New Paid Order #${shortId}`
      : `Thank You! ${isFoodOrder ? 'Food ' : ''}Order #${shortId} Confirmed`,
    subtitle: `Total Paid: ${escapeHtml(formattedPrice)} &bull; ${escapeHtml(resolvedItems)}`,
    contentHtml,
    ctaText: isVendor
      ? (isFoodOrder ? 'Open Food Vendor Dashboard' : 'Open Store Vendor Dashboard')
      : isAdmin
      ? 'Manage Orders in Admin'
      : 'Track My Order Live',
    ctaUrl: isVendor ? vendorDashUrl : isAdmin ? `${APP_URL}/admin` : trackingUrl,
  });
}

/**
 * 8. Automatic HTML Fallback for Plain Text / Status Update Emails
 */
function generateAutoHtmlFallback(subject, text) {
  const blocks = (text || '')
    .split('\n\n')
    .filter(Boolean)
    .map((block) => {
      const lines = block.split('\n').filter(Boolean);
      const isBulletBlock = lines.every((l) => /^[-•*]\s+/.test(l.trim()));
      if (isBulletBlock) {
        const itemsHtml = lines
          .map((l) => {
            const clean = l.trim().replace(/^[-•*]\s+/, '');
            const colonIdx = clean.indexOf(':');
            if (colonIdx > 0 && colonIdx < 28) {
              const k = clean.slice(0, colonIdx).trim();
              const v = clean.slice(colonIdx + 1).trim();
              return `<tr>
                <td style="padding: 8px 0; border-bottom: 1px solid #e2e8f0; color: #64748b; font-size: 13px; width: 38%;">${escapeHtml(k)}</td>
                <td style="padding: 8px 0; border-bottom: 1px solid #e2e8f0; color: #0f172a; font-size: 13.5px; font-weight: 700; text-align: right;">${escapeHtml(v)}</td>
              </tr>`;
            }
            return `<tr><td colspan="2" style="padding: 6px 0; color: #334155; font-size: 13.5px;">&bull; ${escapeHtml(clean)}</td></tr>`;
          })
          .join('');
        return `<div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; padding: 12px 16px; margin: 16px 0;">
          <table width="100%" cellpadding="0" cellspacing="0" border="0">${itemsHtml}</table>
        </div>`;
      }
      return `<p style="margin: 0 0 14px 0; line-height: 1.6; color: #334155;">${lines.map(escapeHtml).join('<br>')}</p>`;
    })
    .join('');

  return buildBaseEmailLayout({
    badge: 'Style Corner Update',
    badgeTone: 'gold',
    title: subject || 'Atelier Notification',
    subtitle: '',
    contentHtml: blocks,
    ctaText: 'Open Style Corner',
    ctaUrl: APP_URL,
  });
}

module.exports = {
  buildBaseEmailLayout,
  getVerificationOtpEmail,
  getPasswordResetOtpEmail,
  getPasswordResetSuccessEmail,
  getBookingCreatedEmail,
  getSpecialistBookingAlertEmail,
  getBookingAcceptedEmail,
  getStoreOrderEmail,
  generateAutoHtmlFallback,
};
