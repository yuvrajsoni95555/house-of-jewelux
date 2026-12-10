// Local checks only: no network, database, or payment operations.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const root = process.argv[2] || path.resolve(__dirname, '..');
// Exercise the storefront routing decision without loading the rest of the app.
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const routing = app.match(/  const IS_LIVE_SITE = [^\n]+\n  const API_BASE = [^\n]+/);
assert.ok(routing, 'Storefront routing decision was not found');
for (const [hostname, isLive, apiBase] of [
  ['houseofjewelux.com', true, 'https://houseofjewelux.vercel.app'],
  ['www.houseofjewelux.com', true, 'https://houseofjewelux.vercel.app'],
  ['houseofjewelux.vercel.app', true, 'https://houseofjewelux.vercel.app'],
  ['branch-preview.vercel.app', false, ''],
]) {
  const sandbox = { location: { hostname }, document: { querySelector() { return { content: 'https://houseofjewelux.vercel.app/' }; } } };
  vm.runInNewContext(`${routing[0]}\nglobalThis.result = [IS_LIVE_SITE, API_BASE];`, sandbox);
  assert.equal(sandbox.result[0], isLive, hostname);
  assert.equal(sandbox.result[1], apiBase, hostname);
}
const ignore = fs.readFileSync(path.join(root, '.vercelignore'), 'utf8');
assert.match(ignore, /^!visual-editor\.js\r?$/m);
assert.match(ignore, /^!gold-plated-jewellery\r?$/m); // old address, redirects to Silver > Gold-plated
for (const env of ['preview', 'development', '']) {
  const source = fs.readFileSync(path.join(root, 'api/index.js'), 'utf8');
  const sandbox = { process: { env: { VERCEL: '1', VERCEL_ENV: env } }, module: { exports: {} }, require() { throw new Error('Preview loaded production application'); } };
  vm.runInNewContext(source, sandbox);
  let status, body;
  sandbox.module.exports({}, { status(n) { status = n; return this; }, json(value) { body = value; } });
  assert.equal(status, 503);
  assert.equal(body.success, false);
}
for (const file of ['admin.js', 'admin-ops.js']) {
  let fetchCalled = false, listener;
  const document = { addEventListener(_event, fn) { listener = fn; }, body: { textContent: '' } };
  vm.runInNewContext(fs.readFileSync(path.join(root, file), 'utf8'), {
    location: { hostname: 'branch-preview.vercel.app' }, document,
    fetch() { fetchCalled = true; throw new Error('Unexpected network call'); },
  });
  if (listener) listener();
  assert.equal(fetchCalled, false);
  if (file === 'admin.js') assert.match(document.body.textContent, /admin access is disabled/i);
}
console.log('Preview API and admin guards passed without loading application services.');
