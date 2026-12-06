// Self-check for admin-lib.js:  node scripts/test_admin_lib.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const L = require('../admin-lib.js');

// base64 round-trip keeps non-ASCII (₹, —, Hindi) intact
const s = 'House of Jewelux — ₹15,448 • आभूषण';
assert.strictEqual(L.fromB64(L.toB64(s)), s);

assert.strictEqual(L.slugify('The Celestial Radiance 925 Ring!'), 'the-celestial-radiance-925-ring');

// validation
const base = { id: 'HJ-1', handle: 'ring-one', name: 'Ring', price: 100 };
assert.deepStrictEqual(L.validateProduct(base, []), []);
assert.ok(L.validateProduct({ ...base, price: NaN }, []).length);
assert.ok(L.validateProduct({ ...base, compareAtPrice: 50 }, []).length);
assert.ok(L.validateProduct({ ...base, handle: 'Bad Slug' }, []).length);
assert.ok(L.validateProduct(base, [{ id: 'hj-1', handle: 'x' }]).some((e) => /ID/.test(e)));
assert.ok(L.validateProduct(base, [{ id: 'X', handle: 'ring-one' }]).some((e) => /slug/.test(e)));

// audit flags missing ALT per slot, and stops once ALT is set
const p = { id: 'A', name: 'A', handle: 'a', image: 'i.jpg', gallery: ['g0.jpg', 'g1.jpg'], galleryAlt: ['', 'ok'], description: 'x'.repeat(80) };
assert.deepStrictEqual(L.auditProducts([p]).map((i) => i.message), ['Missing ALT text: image', 'Missing ALT text: gallery.0']);
assert.strictEqual(L.auditProducts([{ ...p, imageAlt: 'a', galleryAlt: ['b', 'c'] }]).length, 0);

// head meta: read the real index.html, write changes, read them back, rest of file untouched
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const m = L.readHeadMeta(html);
assert.ok(m.title.startsWith('House of Jewelux'));
assert.strictEqual(m.canonical, 'https://houseofjewelux.com/');
const out = L.writeHeadMeta(html, { title: 'New "Title" & Co', description: 'Desc', ogTitle: 'OG', ogImage: 'https://x/y.jpg', robots: '' });
const m2 = L.readHeadMeta(out);
assert.strictEqual(m2.title, 'New "Title" & Co');
assert.strictEqual(m2.description, 'Desc');
assert.strictEqual(m2.ogTitle, 'OG');
assert.strictEqual(m2.ogImage, 'https://x/y.jpg');
assert.strictEqual(out.split(/<\/head>/i)[1], html.split(/<\/head>/i)[1], 'body must not change');
assert.strictEqual(L.writeHeadMeta(out, { robots: 'noindex' }).includes('<meta name="robots" content="noindex">'), true);
assert.ok(L.auditHead({ ...m2, robots: 'noindex' }).some((i) => /noindex/.test(i.message)));

// password-encrypted token: right password opens it, wrong one fails, token never appears in the blob
(async () => {
  const blob = await L.encryptToken('github_pat_example', 'Admin', 'correct horse', 1000);
  assert.ok(!JSON.stringify(blob).includes('github_pat'));
  assert.strictEqual(await L.decryptToken(blob, ' admin ', 'correct horse'), 'github_pat_example'); // username: case/space-insensitive
  await assert.rejects(L.decryptToken(blob, 'admin', 'wrong password'));
  await assert.rejects(L.decryptToken(blob, 'someone', 'correct horse'));
  // catalogue: store rules, collections never mix gold and silver, delete keeps products
  assert.strictEqual(L.storeOf({ metal: '925 Sterling Silver' }), 'silver');
  assert.strictEqual(L.storeOf({ metal: '18K Yellow Gold' }), 'gold');
  assert.strictEqual(L.storeOf({ metal: 'Gold-plated brass' }), '');
  assert.strictEqual(L.storeOf({ metal: '925 Silver', store: 'gold' }), 'gold');
  const cols = [{ slug: 'govind-creation', name: 'Govind Creation', store: 'gold', status: 'active' }, { slug: 'pearl-edition', name: 'Pearl Edition', store: 'silver', status: 'active' }];
  assert.deepStrictEqual(L.validateCollection(cols[0], [cols[1]], []), []);
  assert.ok(L.validateCollection({ ...cols[0], slug: 'rings' }, [], []).length);
  assert.ok(L.validateCollection({ ...cols[0], store: 'platinum' }, [], []).length);
  assert.ok(L.validateCollection(cols[0], [cols[0]], []).some((e) => /already/.test(e)));
  assert.deepStrictEqual(L.collectionErrors({ store: 'gold', collections: ['govind-creation'] }, cols), []);
  assert.strictEqual(L.collectionErrors({ metal: '925 Silver', collections: ['govind-creation', 'pearl-edition'] }, cols).length, 1);
  const prods = [{ id: 'A', collections: ['govind-creation', 'x'], status: 'published' }, { id: 'B', collections: [] }];
  const kept = L.detachCollection(prods, 'govind-creation', false);
  assert.strictEqual(kept.length, 2); assert.deepStrictEqual(kept[0].collections, ['x']); assert.strictEqual(kept[0].status, 'published');
  assert.strictEqual(L.detachCollection(prods, 'govind-creation', true)[0].status, 'archived');
  assert.strictEqual(L.detachCollection(prods, 'govind-creation', true)[1], prods[1]);
  const dup = L.duplicateProduct({ id: 'HJ-1', handle: 'ring', name: 'Ring', sku: 'S1', price: 5, status: 'published' }, [{ handle: 'ring' }, { handle: 'ring-copy' }]);
  assert.strictEqual(dup.handle, 'ring-copy-3'); assert.strictEqual(dup.status, 'draft');
  assert.ok(L.lowStock({ stockQty: 1 })); assert.ok(!L.lowStock({ stockQty: 9, lowStockAt: 3 })); assert.ok(!L.lowStock({}));
  assert.ok(L.toCSV([{ id: 'A', name: 'Say "hi", ok', collections: ['a', 'b'], metal: '925 silver' }]).includes('"Say ""hi"", ok"'));
  const imp = L.importProducts([{ id: 'A', handle: 'a', name: 'A', price: 1 }], [{ id: 'a', handle: 'z', name: 'Z', price: 1 }, { id: 'N', handle: 'n', name: 'N', price: '9' }, { id: 'Bad', handle: 'Bad slug', name: 'B', price: 1 }]);
  assert.deepStrictEqual([imp.added.length, imp.skipped, imp.invalid.length, imp.list.length, imp.added[0].status], [1, ['a'], 1, 2, 'draft']);
  // stores.json: one store's value changes as text, the other store stays byte-identical
  const storesText = fs.readFileSync(path.join(__dirname, '..', 'data', 'stores.json'), 'utf8');
  const banners = [{ image: 'images/a.webp', heading: 'Say "hi" ] {', active: true, order: 1 }];
  const st2 = JSON.parse(L.setStoreField(storesText, 'gold-jewellery', 'banners', banners));
  const st0 = JSON.parse(storesText);
  assert.deepStrictEqual(st2.stores[1].banners, banners);
  assert.deepStrictEqual(st2.stores[0], st0.stores[0]);
  assert.deepStrictEqual(st2.stores[1].slides, st0.stores[1].slides);
  assert.throws(() => L.setStoreField(storesText, 'no-store', 'banners', []));
  console.log('admin-lib: all checks passed');
})().catch((e) => { console.error(e); process.exit(1); });
