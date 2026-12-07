// Self-check for per-product offers in server/services/pricing.js: node scripts/test_offer_pricing.js
const assert = require('assert');
const path = require('path');
const dbPath = require.resolve(path.join(__dirname, '..', 'server', 'db'));
const data = {
  'products.json': [
    { id: 'A', name: 'A', price: 1000, offers: ['FEST10'] },
    { id: 'B', name: 'B', price: 3000 }
  ],
  'coupons.json': { FEST10: { code: 'FEST10', discountPercent: 10 }, ALL10: { code: 'ALL10', discountPercent: 10 }, FLAT5K: { code: 'FLAT5K', flatDiscountINR: 5000 } }
};
require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: { readJSON: (f, d) => (f in data ? data[f] : d) } };
const { priceCart } = require('../server/services/pricing');
const cart = [{ id: 'A', quantity: 1 }, { id: 'B', quantity: 1 }];

let r = priceCart(cart, 'FEST10').pricing; // only A is in the offer
assert.strictEqual(r.discount, 100); assert.strictEqual(r.couponCode, 'FEST10');
r = priceCart([{ id: 'B', quantity: 1 }], 'FEST10').pricing; // no offer product in the cart: code does not apply
assert.strictEqual(r.discount, 0); assert.strictEqual(r.couponCode, null);
r = priceCart(cart, 'ALL10').pricing; // no product carries ALL10: whole cart
assert.strictEqual(r.discount, 400);
r = priceCart(cart, 'FLAT5K').pricing; // flat never exceeds the cart
assert.strictEqual(r.discount, 4000);
console.log('offer pricing: all checks passed');
