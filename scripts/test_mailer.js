// Self-check for server/services/mailer.js with a fake fetch (no email is sent)
const assert = require('assert');
const sent = [];
global.fetch = async (url, opt) => { sent.push(JSON.parse(opt.body)); return { ok: true }; };
const mailer = require('../server/services/mailer');
const order = { orderId: 'HJ-TEST-1', customer: { name: 'A <b>', email: 'buyer@example.com', phone: '1' }, items: [{ name: 'Ring', quantity: 1, itemTotal: 3000 }], pricing: { grandTotal: 3000 }, shippingAddress: { city: 'Jaipur' } };
(async () => {
  delete process.env.RESEND_API_KEY;
  await mailer.orderPaid(order);
  assert.strictEqual(sent.length, 0, 'no key, no email');
  process.env.RESEND_API_KEY = 'test';
  await mailer.orderPaid(order);
  assert.deepStrictEqual(sent.map((m) => m.to[0]).sort(), ['buyer@example.com', 'houseofjewelux@gmail.com']);
  assert(sent[0].html.includes('₹3,000') && !sent[0].html.includes('<b>'), 'amount shown, name escaped');
  global.fetch = async () => { throw new Error('down'); };
  await mailer.orderPaid(order); // must not throw
  console.log('mailer ok');
})().catch((e) => { console.error(e); process.exit(1); });
