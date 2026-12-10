// Self-check for soldOutItem in local JSON mode (no DB): stock 1, one paid unit already sold
process.chdir(require('path').join(__dirname, '..'));
const path = require('path');
const db = require(path.resolve('server/db'));
const assert = require('assert');
const realRead = db.readJSON;
db.readJSON = (f, d) => f === 'products.json' ? [{ id: 'A', name: 'Ring A', price: 3000, stockQty: 1 }, { id: 'B', name: 'Gold B', price: 10000 }] : realRead(f, d);
db.orders.paidUnits = async () => ({ A: 1 });
const { soldOutItem } = require(path.resolve('server/services/pricing.js'));
(async () => {
  assert.strictEqual(await soldOutItem([{ id: 'A', name: 'Ring A', quantity: 1 }]), 'Ring A');
  assert.strictEqual(await soldOutItem([{ id: 'B', name: 'Gold B', quantity: 5 }]), null);
  db.orders.paidUnits = async () => ({});
  assert.strictEqual(await soldOutItem([{ id: 'A', name: 'Ring A', quantity: 1 }]), null);
  assert.strictEqual(await soldOutItem([{ id: 'A', name: 'Ring A', quantity: 2 }]), 'Ring A');
  console.log('stock check ok');
})().catch((e) => { console.error(e); process.exit(1); });
