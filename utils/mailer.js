// utils/mailer.js
// Sends order notification emails via Gmail SMTP using Nodemailer.
//
// Required environment variables (set these in cPanel ->
// Setup Node.js App -> Environment Variables):
//
//   GMAIL_USER        the Gmail address used to SEND the email (e.g. rajajamalnassour@gmail.com)
//   GMAIL_APP_PASSWORD a 16-character Gmail "App Password" (NOT your normal password)
//   NOTIFY_EMAIL      where order notifications are delivered (defaults to GMAIL_USER)
//
// How to create a Gmail App Password:
//   1. Go to https://myaccount.google.com/security
//   2. Enable 2-Step Verification (required for App Passwords)
//   3. Go to https://myaccount.google.com/apppasswords
//   4. Create an app password for "Mail" -> copy the 16-character code
//   5. Use that as GMAIL_APP_PASSWORD (no spaces)

import nodemailer from 'nodemailer';

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;

  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;

  if (!user || !pass) {
    console.warn('[mailer] GMAIL_USER / GMAIL_APP_PASSWORD not set — order emails are disabled.');
    return null;
  }

  transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass },
  });

  return transporter;
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Sends a contact-form notification email.
 * @param {object} msg - { full_name, email, message, message_id }
 */
export async function sendContactNotification(msg) {
  const t = getTransporter();
  if (!t) return; // silently skip if not configured

  const to = process.env.NOTIFY_EMAIL || process.env.GMAIL_USER;

  const html = `
    <div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;color:#292524;">
      <h2 style="color:#d97706;">✉️ New Contact Message — Talia Coffee Shop</h2>
      <p><strong>Message #${msg.message_id}</strong> — ${new Date().toLocaleString()}</p>

      <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
        <tr><td style="padding:4px 8px;font-weight:bold;width:80px;">Name</td><td style="padding:4px 8px;">${escapeHtml(msg.full_name)}</td></tr>
        <tr><td style="padding:4px 8px;font-weight:bold;">Email</td><td style="padding:4px 8px;"><a href="mailto:${escapeHtml(msg.email)}">${escapeHtml(msg.email)}</a></td></tr>
      </table>

      <h3 style="margin-bottom:6px;">Message</h3>
      <p style="background:#f5f5f4;border-radius:8px;padding:12px 16px;white-space:pre-wrap;">${escapeHtml(msg.message)}</p>

      <p style="color:#78716c;font-size:12px;margin-top:24px;">
        This is an automated notification from www.rajanassour.com / Talia Coffee Shop.
      </p>
    </div>
  `;

  const text = `New Contact Message — Talia Coffee Shop

Message #${msg.message_id} — ${new Date().toLocaleString()}

Name:  ${msg.full_name}
Email: ${msg.email}

Message:
${msg.message}
`;

  try {
    await t.sendMail({
      from: `"Talia Coffee Shop" <${process.env.GMAIL_USER}>`,
      to,
      subject: `[Talia Coffee Shop] New Contact Message from ${msg.full_name}`,
      text,
      html,
    });
    console.log(`[mailer] Contact notification sent for message #${msg.message_id}`);
  } catch (err) {
    console.error('[mailer] Failed to send contact notification:', err.message);
  }
}

/**
 * Sends an order notification email.
 * @param {object} purchase - the purchase row (customer_name, customer_email, customer_phone, customer_address, total_amount, purchase_id)
 * @param {array}  items    - array of purchase_items rows (product_name, quantity, unit_price, subtotal)
 */
export async function sendOrderNotification(purchase, items) {
  const t = getTransporter();
  if (!t) return; // silently skip if not configured

  const to = process.env.NOTIFY_EMAIL || process.env.GMAIL_USER;

  const itemsRowsHtml = items.map(i => `
    <tr>
      <td style="padding:8px;border-bottom:1px solid #eee;">${escapeHtml(i.product_name)}</td>
      <td style="padding:8px;border-bottom:1px solid #eee;text-align:center;">${i.quantity}</td>
      <td style="padding:8px;border-bottom:1px solid #eee;text-align:right;">$${parseFloat(i.unit_price).toFixed(2)}</td>
      <td style="padding:8px;border-bottom:1px solid #eee;text-align:right;">$${parseFloat(i.subtotal).toFixed(2)}</td>
    </tr>
  `).join('');

  const itemsTextLines = items.map(i =>
    `  - ${i.product_name}  x${i.quantity}  @ $${parseFloat(i.unit_price).toFixed(2)}  = $${parseFloat(i.subtotal).toFixed(2)}`
  ).join('\n');

  const html = `
    <div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;color:#292524;">
      <h2 style="color:#d97706;">☕ New Order — Talia Coffee Shop</h2>
      <p><strong>Order #${purchase.purchase_id}</strong> — ${new Date().toLocaleString()}</p>

      <h3 style="margin-bottom:6px;">Customer Information</h3>
      <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
        <tr><td style="padding:4px 8px;font-weight:bold;width:120px;">Name</td><td style="padding:4px 8px;">${escapeHtml(purchase.customer_name)}</td></tr>
        <tr><td style="padding:4px 8px;font-weight:bold;">Email</td><td style="padding:4px 8px;">${escapeHtml(purchase.customer_email)}</td></tr>
        <tr><td style="padding:4px 8px;font-weight:bold;">Phone</td><td style="padding:4px 8px;">${escapeHtml(purchase.customer_phone)}</td></tr>
        <tr><td style="padding:4px 8px;font-weight:bold;">Address</td><td style="padding:4px 8px;">${escapeHtml(purchase.customer_address)}</td></tr>
      </table>

      <h3 style="margin-bottom:6px;">Order Items</h3>
      <table style="width:100%;border-collapse:collapse;">
        <thead>
          <tr style="background:#f5f5f4;">
            <th style="padding:8px;text-align:left;">Product</th>
            <th style="padding:8px;text-align:center;">Qty</th>
            <th style="padding:8px;text-align:right;">Unit Price</th>
            <th style="padding:8px;text-align:right;">Subtotal</th>
          </tr>
        </thead>
        <tbody>${itemsRowsHtml}</tbody>
      </table>

      <p style="text-align:right;font-size:18px;font-weight:bold;margin-top:12px;">
        Total: $${parseFloat(purchase.total_amount).toFixed(2)}
      </p>

      <p style="color:#78716c;font-size:12px;margin-top:24px;">
        This is an automated notification from www.rajanassour.com / Talia Coffee Shop.
      </p>
    </div>
  `;

  const text = `New Order — Talia Coffee Shop

Order #${purchase.purchase_id} — ${new Date().toLocaleString()}

Customer Information
  Name:    ${purchase.customer_name}
  Email:   ${purchase.customer_email}
  Phone:   ${purchase.customer_phone}
  Address: ${purchase.customer_address}

Order Items
${itemsTextLines}

Total: $${parseFloat(purchase.total_amount).toFixed(2)}
`;

  try {
    await t.sendMail({
      from: `"Talia Coffee Shop" <${process.env.GMAIL_USER}>`,
      to,
      subject: `[Talia Coffee Shop] New Order #${purchase.purchase_id} — ${purchase.customer_name} ($${parseFloat(purchase.total_amount).toFixed(2)})`,
      text,
      html,
    });
    console.log(`[mailer] Order notification sent for purchase #${purchase.purchase_id}`);
  } catch (err) {
    // Don't let email failures break order placement
    console.error('[mailer] Failed to send order notification:', err.message);
  }
}
