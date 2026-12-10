/**
 * HOUSE OF JEWELUX — Cart pricing and order IDs (one place for every endpoint)
 * Prices always come from data/products.json on the server; the browser's prices are never trusted.
 */

const crypto = require('crypto');
const db = require('../db');

// shortcut: shipping and gift-box charges are fixed here; move them to store settings when the admin gets a Settings page
const FREE_SHIPPING_FROM = 0; // every order ships free (owner, Dec 2026)
const SHIPPING_FEE = 250;
const GIFT_BOX_FEE = 150;
const MAX_QTY = 10;

function priceCart(items, couponCode, isGiftBox) {
  const products = db.readJSON('products.json');
  const coupons = db.readJSON('coupons.json', {});
  let subtotal = 0;
  const lines = [];
  for (const item of Array.isArray(items) ? items : []) {
    const prod = products.find((p) => p.id === item.id);
    if (!prod || prod.status === 'draft' || prod.stockStatus === 'Out of Stock') continue;
    const quantity = Math.min(MAX_QTY, Math.max(1, parseInt(item.quantity, 10) || 1));
    const itemTotal = prod.price * quantity;
    subtotal += itemTotal;
    const size = parseInt(item.size, 10); // ring size (Indian scale) picked on the product page
    lines.push({ id: prod.id, name: prod.name, sku: prod.sku || '', price: prod.price, metal: prod.metal || '', quantity, image: prod.image, itemTotal, ...(size >= 1 && size <= 30 ? { size } : {}) });
  }
  let discount = 0;
  let appliedCoupon = null;
  const coupon = couponCode ? coupons[String(couponCode).toUpperCase()] : null;
  // A code that some products carry in "offers" (set per product in the admin) discounts only those products; a code no product carries discounts the whole cart
  const inOffer = (id) => ((products.find((p) => p.id === id) || {}).offers || []).includes(coupon.code);
  const base = !coupon ? 0 : products.some((p) => (p.offers || []).includes(coupon.code)) ? lines.filter((l) => inOffer(l.id)).reduce((s, l) => s + l.itemTotal, 0) : subtotal;
  if (coupon && base > 0) {
    appliedCoupon = coupon.code;
    if (coupon.discountPercent) discount = Math.round((base * coupon.discountPercent) / 100);
    else if (coupon.flatDiscountINR) discount = Math.min(base, coupon.flatDiscountINR);
  }
  const shipping = subtotal >= FREE_SHIPPING_FROM ? 0 : SHIPPING_FEE;
  const giftBoxCost = isGiftBox ? GIFT_BOX_FEE : 0;
  const grandTotal = Math.max(0, subtotal - discount + shipping + giftBoxCost);
  return { items: lines, pricing: { subtotal, discount, couponCode: appliedCoupon, shipping, giftBoxCost, grandTotal } };
}

// Unguessable order IDs, e.g. HJ-MX3K9A-7F2C1B (the old 4-digit numbers could be guessed and collided)
function newOrderId() {
  return `HJ-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

// Name of the first cart line that would sell more than the admin's stock quantity, or null.
// Products without a stock quantity (made to order) are never limited.
// shortcut: two buyers paying at the same second can both pass; add a reservation step if stock is often 1 and traffic grows
async function soldOutItem(lines) {
  const products = db.readJSON('products.json');
  const limited = lines.filter((l) => { const p = products.find((x) => x.id === l.id); return p && p.stockQty != null && p.stockQty !== ''; });
  if (!limited.length) return null;
  const sold = await db.orders.paidUnits();
  const want = {};
  for (const l of limited) want[l.id] = (want[l.id] || 0) + l.quantity;
  const over = limited.find((l) => (sold[l.id] || 0) + want[l.id] > Number(products.find((x) => x.id === l.id).stockQty));
  return over ? over.name : null;
}

module.exports = { priceCart, newOrderId, soldOutItem };
