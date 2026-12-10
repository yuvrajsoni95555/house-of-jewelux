/**
 * HOUSE OF JEWELUX — Order emails through Resend's HTTP API (no extra package).
 * Off until RESEND_API_KEY is set in Vercel. A failed email never blocks an order or payment.
 */
const KEY = () => process.env.RESEND_API_KEY || '';
const FROM = () => process.env.MAIL_FROM || 'House of Jewelux <onboarding@resend.dev>';
const OWNER = () => process.env.OWNER_EMAIL || 'houseofjewelux@gmail.com';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inr = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');

function orderHtml(order, intro) {
  const rows = (order.items || []).map((i) => `<tr><td>${esc(i.name)}${i.size ? ' (size ' + esc(i.size) + ')' : ''} × ${esc(i.quantity)}</td><td align="right">${inr(i.itemTotal)}</td></tr>`).join('');
  const p = order.pricing || {};
  const a = order.shippingAddress || {};
  return `<div style="font-family:Georgia,serif;color:#2f241a;max-width:560px">
<h2 style="font-weight:normal">House of Jewelux</h2><p>${intro}</p>
<p><strong>Order ${esc(order.orderId)}</strong></p>
<table width="100%" cellpadding="6" style="border-collapse:collapse;border-top:1px solid #ddd">${rows}
${p.discount ? `<tr><td>Discount</td><td align="right">−${inr(p.discount)}</td></tr>` : ''}
<tr><td>Delivery</td><td align="right">Free</td></tr>
<tr><td><strong>Total paid</strong></td><td align="right"><strong>${inr(p.grandTotal)}</strong></td></tr></table>
<p>Ship to: ${esc([a.addressLine, a.city, a.state, a.pincode].filter(Boolean).join(', '))}</p>
<p style="font-size:13px;color:#777">Questions? Reply to this email or call +91 63770 61020.</p></div>`;
}

async function send(to, subject, html) {
  if (!KEY() || !to) return false;
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${KEY()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM(), to: [to], reply_to: OWNER(), subject, html })
    });
    if (!r.ok) console.warn('[MAIL] send failed', r.status);
    return r.ok;
  } catch (err) {
    console.warn('[MAIL] send error', err.message);
    return false;
  }
}

// Called once when an order is marked paid: confirmation to the customer, alert to the owner
async function orderPaid(order) {
  const email = order.customer && order.customer.email;
  await Promise.all([
    send(email, `Your House of Jewelux order ${order.orderId} is confirmed`, orderHtml(order, `Dear ${esc((order.customer && order.customer.name) || 'customer')}, thank you. Your payment is received and our atelier has started on your order. We will email you the tracking number once it ships.`)),
    send(OWNER(), `New paid order ${order.orderId} (${inr(order.pricing && order.pricing.grandTotal)})`, orderHtml(order, `New paid order from ${esc(order.customer && order.customer.name)}, ${esc(email)}, ${esc(order.customer && order.customer.phone)}.`))
  ]);
}

module.exports = { orderPaid, send, orderHtml };
