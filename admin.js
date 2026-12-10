/* House of Jewelux admin panel.
   The site is static (GitHub Pages), so the repository is the database: every save is a commit
   through the GitHub API, and GitHub itself enforces who may write (the token's repo permission). */
(function () {
  if (!['houseofjewelux.com', 'www.houseofjewelux.com', 'localhost', '127.0.0.1'].includes(location.hostname.toLowerCase())) {
    document.addEventListener('DOMContentLoaded', () => { document.body.textContent = 'Preview only: admin access is disabled.'; });
    return;
  }
  const REPO = 'yuvrajsoni95555/house-of-jewelux';
  const BRANCH = 'main';
  const L = window.AdminLib;
  const esc = L.esc;
  const $ = (s, r = document) => r.querySelector(s);
  const STOCK = ['In Stock', 'Out of Stock', 'Made to Order', 'Pre-order'];
  const SITE = 'https://houseofjewelux.com';

  const state = { token: sessionStorage.getItem('hj_gh_token') || '', products: null, productsSha: null, html: null, htmlSha: null, robots: null, robotsSha: null, previews: {} };

  // ---------- GitHub ----------
  async function gh(path, opts = {}) {
    const res = await fetch('https://api.github.com' + path, {
      ...opts,
      cache: 'no-store',
      headers: { Authorization: 'Bearer ' + state.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(opts.body ? { 'Content-Type': 'application/json' } : {}) }
    });
    if (res.status === 401) { signOut(location.hash === '#setup' ? 'GitHub did not accept this token.' : 'Admin access has expired. It needs to be set up again.'); throw new Error('Unauthorized'); }
    const body = res.status === 204 ? null : await res.json().catch(() => null);
    if (!res.ok) {
      const err = new Error((body && body.message) || res.statusText);
      err.status = res.status;
      throw err;
    }
    return body;
  }

  async function getFile(path) {
    const j = await gh(`/repos/${REPO}/contents/${path}?ref=${BRANCH}`);
    let content = j.content;
    if (!content && j.size > 0) content = (await gh(`/repos/${REPO}/git/blobs/${j.sha}`)).content; // files over 1 MB
    return { text: L.fromB64(content), sha: j.sha };
  }

  async function putFile(path, b64, sha, message) {
    try {
      const j = await gh(`/repos/${REPO}/contents/${path}`, { method: 'PUT', body: JSON.stringify({ message, content: b64, branch: BRANCH, ...(sha ? { sha } : {}) }) });
      return j.content.sha;
    } catch (e) {
      if (e.status === 409 || (e.status === 422 && /sha/i.test(e.message))) {
        throw new Error('This file was changed somewhere else after you opened it. Reload the page and make your change again. Nothing was saved.');
      }
      // Fine-grained tokens report the user's repo rights on read, so a read-only token only fails here, at the first write
      if (e.status === 403) {
        throw new Error('This GitHub token can read but is not allowed to save. On GitHub, edit the token: Repository permissions → Contents → "Read and write". Nothing was saved.');
      }
      throw e;
    }
  }

  const loadProducts = async () => { const f = await getFile('data/products.json'); state.products = JSON.parse(f.text); state.productsSha = f.sha; };
  const loadHtml = async () => { const f = await getFile('index.html'); state.html = f.text; state.htmlSha = f.sha; };
  const saveProducts = async (list, message) => {
    state.productsSha = await putFile('data/products.json', L.toB64(JSON.stringify(list, null, 2) + '\n'), state.productsSha, message);
    state.products = list;
  };

  // ---------- UI helpers ----------
  let toastTimer;
  function toast(msg, bad) {
    const t = $('#toast');
    t.textContent = msg;
    t.className = 'toast' + (bad ? ' bad' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add('hidden'), bad ? 9000 : 4500);
  }
  const imgSrc = (p) => state.previews[p] || (!p ? '' : /^(https?:|\/|blob:|data:)/.test(p) ? p : '/' + p);
  const money = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');
  const view = $('#view');
  async function busy(btn, fn) {
    if (btn) btn.disabled = true;
    try { await fn(); } catch (e) { if (e.message !== 'Unauthorized') toast(e.message, true); } finally { if (btn) btn.disabled = false; }
  }
  function show(name, arg) {
    if (editorDirty && !confirm('You have unsaved changes to this product. Leave without saving?')) return Promise.resolve();
    editorDirty = false;
    if (fitObserver) { fitObserver.disconnect(); fitObserver = null; }
    view.classList.toggle('wide', ['editor', 'page', 'design'].includes(name));
    if (name !== 'page') { cm.key = null; cm.route = null; }
    const navName = name === 'editor' ? 'products' : name === 'collection' ? 'collections' : name === 'post' ? 'blog' : ['page', 'group', 'design', 'library'].includes(name) ? 'studio' : name;
    document.querySelectorAll('.side nav button').forEach((b) => {
      if (b.dataset.view === navName) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    $('#side').classList.remove('open');
    $('#menu').setAttribute('aria-expanded', 'false');
    view.innerHTML = '<div class="skel" style="height:40px;width:40%;margin-bottom:24px"></div><div class="skel" style="height:120px;margin-bottom:16px"></div><div class="skel" style="height:280px"></div>';
    return busy(null, () => VIEWS[name](arg)).then(() => view.focus({ preventScroll: true }));
  }

  // ---------- Sign in ----------
  async function signIn(token) {
    state.token = token;
    const repo = await gh(`/repos/${REPO}`);
    if (!repo.permissions || !repo.permissions.push) throw new Error('This token can read the repository but cannot save changes. Give it "Contents: Read and write".');
    sessionStorage.setItem('hj_gh_token', token);
    $('#who').textContent = 'Signed in as Admin';
    document.body.classList.remove('auth');
    $('#login').classList.add('hidden');
    $('#setup').classList.add('hidden');
    $('#app').classList.remove('hidden');
    await loadProducts();
    show('dashboard');
  }
  function signOut(msg) {
    sessionStorage.removeItem('hj_gh_token');
    state.token = '';
    const setup = location.hash === '#setup';
    document.body.classList.add('auth');
    $('#app').classList.add('hidden');
    $('#login').classList.toggle('hidden', setup);
    $('#setup').classList.toggle('hidden', !setup);
    ['#login-error', '#setup-error'].forEach((s) => $(s).classList.add('hidden'));
    const e = $(setup ? '#setup-error' : '#login-error');
    e.textContent = msg || '';
    e.classList.toggle('hidden', !msg);
  }

  // Username + password -> GitHub token, via the encrypted admin-key.json
  async function passwordLogin(username, password) {
    const res = await fetch('/admin-key.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('Admin login has not been set up yet. Use "Forgot Password?" to set it up.');
    let token;
    try { token = await L.decryptToken(await res.json(), username, password); } catch (e) { throw new Error('Invalid username or password.'); }
    await signIn(token);
  }

  // Save first, open the panel only after: the save is the only real proof the token can write
  async function setupLogin(token, username, pass) {
    state.token = token;
    await gh(`/repos/${REPO}`);
    let sha = null;
    try { sha = (await gh(`/repos/${REPO}/contents/admin-key.json?ref=${BRANCH}`)).sha; } catch (e) { if (e.status !== 404) throw e; }
    const blob = await L.encryptToken(token, username, pass);
    await putFile('admin-key.json', L.toB64(JSON.stringify(blob, null, 2) + '\n'), sha, 'admin: set admin login');
    history.replaceState(null, '', location.pathname);
    await signIn(token);
    toast('Login saved. From now on sign in with your username and password (live on the website in about a minute).');
  }

  const EYE = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const EYE_OFF = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 3l18 18M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a10 10 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
  document.querySelectorAll('[data-toggle-pw]').forEach((b) => { b.innerHTML = EYE; });

  // ---------- Views ----------
  const VIEWS = Object.assign({}, window.HJ_EXTRA_VIEWS); // Business sections from admin-ops.js

  VIEWS.dashboard = async () => {
    if (!state.html) await loadHtml();
    if (!state.collections) await loadCollections();
    const P = state.products;
    const drafts = P.filter((p) => p.status === 'draft').length;
    const archived = P.filter((p) => p.status === 'archived').length;
    const lowList = P.filter((p) => L.lowStock(p) && p.stockStatus !== 'Out of Stock');
    const recent = P.filter((p) => p.updatedAt).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 6);
    const outList = P.filter((p) => p.stockStatus === 'Out of Stock');
    const productIssues = L.auditProducts(P);
    const headIssues = L.auditHead(L.readHeadMeta(state.html));
    const slots = P.reduce((n, p) => n + L.imageSlots(p).length, 0);
    const missingAlt = productIssues.filter((i) => /ALT/.test(i.message)).length;
    const altPct = slots ? Math.round(((slots - missingAlt) / slots) * 100) : 100;
    const descPct = P.length ? Math.round((P.filter((p) => String(p.description || '').trim().length >= 70).length / P.length) * 100) : 100;
    const headPct = Math.max(0, 100 - headIssues.length * 20);
    const score = Math.round((altPct + descPct + headPct) / 3);
    const byCat = {};
    P.forEach((p) => { byCat[p.category || 'other'] = (byCat[p.category || 'other'] || 0) + 1; });
    const maxCat = Math.max(1, ...Object.values(byCat));
    const card = (num, label, go) => `<button class="card" data-go="${go}"><div class="num">${num}</div><div class="lbl">${label}</div></button>`;
    view.innerHTML = `
      <div class="page-head"><div><h1>Dashboard</h1><p>Your catalogue and website health at a glance.</p></div>
        <button class="btn btn-primary" data-action="new-product">+ Add product</button></div>
      <div id="biz-dash"></div>
      <h3>Catalogue &amp; website</h3>
      <div class="cards">
        ${card(P.length, 'Total products', 'products')}
        ${card(P.filter((p) => L.storeOf(p) === 'gold').length, 'Gold products', 'goldstore')}
        ${card(P.filter((p) => L.storeOf(p) === 'silver').length, 'Silver products', 'silverstore')}
        ${card(state.collections.length, 'Collections', 'collections')}
        ${card(P.length - drafts - archived, 'Active (published)', 'products')}
        ${card(drafts, 'Drafts (hidden)', 'products')}
        ${card(archived, 'Archived', 'products')}
        ${card(outList.length, 'Out of stock', 'products')}
        ${card(lowList.length, 'Low stock', 'products')}
        ${card(productIssues.length + headIssues.length, 'SEO issues', 'audit')}
      </div>
      <div class="dash">
        <div>
          <div class="panel"><h3>Products by category</h3>
            <div class="bars">${Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([c, n]) =>
              `<div class="bar"><span>${esc(c)}</span><div class="track"><div class="fill" style="width:${(n / maxCat) * 100}%"></div></div><b>${n}</b></div>`).join('')}</div>
          </div>
        </div>
        <div>
          <div class="panel"><h3>SEO health</h3>
            <div class="health"><div class="ring" style="--v:${score}"><span>${score}</span></div>
              <div class="small"><div>Image ALT text: <b>${altPct}%</b></div><div>Good descriptions: <b>${descPct}%</b></div><div>Homepage tags: <b>${headPct}%</b></div></div></div>
            <button class="btn btn-sm" data-go="audit">Open SEO audit</button>
          </div>
          <div class="panel"><h3>Inventory alerts</h3>
            ${outList.length || lowList.length ? `<ul class="log">${outList.slice(0, 6).map((p) => `<li><a href="#" data-edit="${esc(p.id)}">${esc(p.name)}</a> · out of stock</li>`).join('')}${lowList.slice(0, 6).map((p) => `<li><a href="#" data-edit="${esc(p.id)}">${esc(p.name)}</a> · ${esc(p.stockQty)} left</li>`).join('')}</ul>` : '<p class="muted" style="margin:0">All products are in stock.</p>'}
          </div>
          <div class="panel"><h3>Recent updates</h3>
            ${recent.length ? `<ul class="log">${recent.map((p) => `<li><a href="#" data-edit="${esc(p.id)}">${esc(p.name)}</a> · ${esc(new Date(p.updatedAt).toLocaleString('en-IN'))}</li>`).join('')}</ul>` : '<p class="muted" style="margin:0">Changes saved from now on are listed here.</p>'}
          </div>
          <div class="panel"><h3>Quick actions</h3>
            <div class="quick">
              <button class="btn" data-action="new-product">Add product</button>
              <button class="btn" data-go="seo">Homepage SEO</button>
              <button class="btn" data-go="audit">SEO audit</button>
              <a class="btn" href="/" target="_blank" rel="noopener">View website ↗</a>
            </div>
          </div>
        </div>
      </div>`;
    if (window.HJ_DASH) window.HJ_DASH($('#biz-dash')); // orders, customers and alerts from admin-ops.js
  };

  // ----- collections (data/collections.json) and stores (data/stores.json): same GitHub save path as products -----
  const loadCollections = async () => {
    try { const f = await getFile('data/collections.json'); state.collections = JSON.parse(f.text).collections || []; state.collectionsSha = f.sha; }
    catch (e) { if (e.status !== 404) throw e; state.collections = []; state.collectionsSha = null; }
  };
  const saveCollections = async (list, message) => {
    state.collectionsSha = await putFile('data/collections.json', L.toB64(JSON.stringify({ collections: list }, null, 2) + '\n'), state.collectionsSha, message);
    state.collections = list;
  };
  const loadStores = async () => { const f = await getFile('data/stores.json'); state.storesText = f.text; state.storesSha = f.sha; state.stores = JSON.parse(f.text); };
  // Each change rewrites only the changed value in stores.json (L.setStoreField), never the whole file
  const saveStoreFields = async (slug, fields, message) => {
    await loadStores();
    let text = state.storesText;
    Object.entries(fields).forEach(([k, v]) => { text = L.setStoreField(text, slug, k, v); });
    state.storesSha = await putFile('data/stores.json', L.toB64(text), state.storesSha, message);
    state.storesText = text; state.stores = JSON.parse(text);
  };
  // The media picker needs the page content loaded (it lists where each image is used)
  const pickImg = (fn) => busy(null, async () => { if (!state.content) await loadContent(); await pickImage(fn); });
  const STATUS_LABEL = { draft: 'Draft', published: 'Published', archived: 'Archived' };
  const statusOf = (p) => (p.status === 'draft' || p.status === 'archived' ? p.status : 'published');
  const download = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };

  VIEWS.products = async (presetStore) => {
    if (!state.collections) await loadCollections();
    const issues = L.auditProducts(state.products);
    const altCount = {};
    issues.forEach((i) => { if (/ALT/.test(i.message)) altCount[i.productId] = (altCount[i.productId] || 0) + 1; });
    const cats = [...new Set(state.products.map((p) => p.category).filter(Boolean))].sort();
    const storeLabel = (p) => { const st = L.storeOf(p); return st === 'silver' ? 'Silver' + (p.isGold || /gold/i.test(p.metal || '') ? ' · Gold-plated' : '') : st === 'gold' ? 'Gold' : 'No store'; };
    const selected = new Set();
    view.innerHTML = `<div id="cx">
      <div class="page-head"><div><h1>Product management</h1><p>${state.products.length} products · click a row to edit it with a live preview.</p></div>
        <div class="row-flex"><button class="btn" data-px="export-csv">Export CSV</button><button class="btn" data-px="export-json">Export JSON</button>
          <button class="btn" data-px="import">Import JSON</button><input id="imp-file" type="file" accept="application/json,.json" class="hidden">
          <button class="btn btn-primary" data-action="new-product">+ Add product</button></div></div>
      <div class="toolbar">
        <input id="q" type="search" placeholder="Search name, SKU or ID" aria-label="Search products">
        <select id="f-store" aria-label="Store"><option value="">All stores</option><option value="silver">Silver store</option><option value="gold">Gold store</option><option value="none">Not in a store</option></select>
        <select id="f-cat" aria-label="Category"><option value="">All categories</option>${cats.map((c) => `<option>${esc(c)}</option>`).join('')}</select>
        <select id="f-col" aria-label="Collection"><option value="">All collections</option>${state.collections.map((c) => `<option value="${esc(c.slug)}">${esc(c.name)} (${c.store})</option>`).join('')}</select>
        <select id="f-state" aria-label="Filter">
          <option value="">All products</option><option value="published">Published</option><option value="draft">Drafts</option><option value="archived">Archived</option>
          <option value="out">Out of stock</option><option value="low">Low stock</option><option value="alt">Missing ALT text</option>
        </select>
        <select id="f-sort" aria-label="Sort"><option value="">Sort: file order</option><option value="updated">Recently updated</option><option value="name">Name A–Z</option><option value="price_asc">Price low–high</option><option value="price_desc">Price high–low</option></select>
      </div>
      <div class="toolbar" id="bulk" hidden><b id="sel-n"></b>
        <button class="btn btn-sm" data-bulk="published">Publish</button><button class="btn btn-sm" data-bulk="draft">Make draft</button>
        <button class="btn btn-sm" data-bulk="archived">Archive</button><button class="btn btn-sm btn-danger" data-bulk="delete">Delete</button>
        <button class="btn btn-sm" data-bulk="none">Clear selection</button></div>
      <div class="table-wrap"><table>
        <thead><tr><th style="width:32px"><input type="checkbox" id="sel-all" aria-label="Select all shown"></th><th style="width:72px"></th><th>Name</th><th class="hide-sm">SKU</th><th>Store</th><th class="hide-sm">Category</th><th>Price</th><th>Status</th><th>Quick change</th><th class="hide-sm">ALT</th></tr></thead>
        <tbody id="rows"></tbody>
      </table></div></div>`;
    if (presetStore) $('#f-store').value = presetStore;
    let shown = [];
    const render = () => {
      const q = $('#q').value.trim().toLowerCase();
      const cat = $('#f-cat').value; const col = $('#f-col').value; const f = $('#f-state').value; const stF = $('#f-store').value; const sort = $('#f-sort').value;
      shown = state.products.filter((p) =>
        (!stF || (stF === 'none' ? !L.storeOf(p) : L.storeOf(p) === stF)) &&
        (!q || [p.name, p.sku, p.id].some((v) => String(v || '').toLowerCase().includes(q))) &&
        (!cat || p.category === cat) && (!col || (p.collections || []).includes(col)) &&
        (!f || f === statusOf(p) || (f === 'out' && p.stockStatus === 'Out of Stock') || (f === 'low' && L.lowStock(p)) || (f === 'alt' && altCount[p.id])));
      if (sort === 'name') shown.sort((a, b) => a.name.localeCompare(b.name));
      else if (sort === 'price_asc') shown.sort((a, b) => a.price - b.price);
      else if (sort === 'price_desc') shown.sort((a, b) => b.price - a.price);
      else if (sort === 'updated') shown.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
      $('#rows').innerHTML = shown.map((p) => `
        <tr class="row" data-edit="${esc(p.id)}" tabindex="0">
          <td><input type="checkbox" data-sel="${esc(p.id)}" ${selected.has(p.id) ? 'checked' : ''} aria-label="Select ${esc(p.name)}"></td>
          <td><img class="thumb" src="${esc(imgSrc(p.image))}" alt="" loading="lazy"></td>
          <td><b>${esc(p.name)}</b></td>
          <td class="hide-sm">${esc(p.sku || p.id)}</td>
          <td>${esc(storeLabel(p))}</td>
          <td class="hide-sm" style="text-transform:capitalize">${esc(p.category)}</td>
          <td>${money(p.price)}</td>
          <td><span class="pill ${statusOf(p) === 'published' ? 'published' : 'draft'}">${STATUS_LABEL[statusOf(p)]}</span>${p.stockStatus === 'Out of Stock' ? '<span class="pill out">Out of stock</span>' : L.lowStock(p) ? '<span class="pill medium">Low stock</span>' : ''}</td>
          <td style="white-space:nowrap">${statusOf(p) === 'archived' ? `<button class="btn btn-sm" data-quick="restore" data-id="${esc(p.id)}">Restore</button>`
            : `<button class="btn btn-sm" data-quick="vis" data-id="${esc(p.id)}">${statusOf(p) === 'draft' ? 'Show on site' : 'Hide from site'}</button>
            <button class="btn btn-sm" data-quick="stock" data-id="${esc(p.id)}">${p.stockStatus === 'Out of Stock' ? 'Mark available' : 'Mark not available'}</button>`}
            <button class="btn btn-sm" data-quick="dup" data-id="${esc(p.id)}">Duplicate</button></td>
          <td class="hide-sm">${altCount[p.id] ? `<span class="pill high">${altCount[p.id]} missing</span>` : '<span class="pill low">OK</span>'}</td>
        </tr>`).join('') || '<tr><td colspan="10" class="muted">No products match.</td></tr>';
      $('#sel-all').checked = shown.length > 0 && shown.every((p) => selected.has(p.id));
      $('#bulk').hidden = !selected.size;
      $('#sel-n').textContent = selected.size + ' selected';
    };
    // Every write reloads products.json first, so a change made elsewhere is never overwritten (putFile also checks the file version)
    const write = async (fn, message, done) => { await loadProducts(); const list = fn(state.products); await saveProducts(list, message); toast(done + ' Live in about a minute.'); render(); };
    const now = () => new Date().toISOString();
    $('#cx').addEventListener('click', (e) => {
      const sel = e.target.closest('[data-sel]');
      if (sel) { e.stopPropagation(); if (sel.checked) selected.add(sel.dataset.sel); else selected.delete(sel.dataset.sel); render(); return; }
      if (e.target.id === 'sel-all') { e.stopPropagation(); shown.forEach((p) => (e.target.checked ? selected.add(p.id) : selected.delete(p.id))); render(); return; }
      const b = e.target.closest('[data-quick],[data-bulk],[data-px]');
      if (!b) return;
      e.stopPropagation();
      const d = b.dataset;
      if (d.px === 'export-csv') return download('products.csv', L.toCSV(state.products), 'text/csv');
      if (d.px === 'export-json') return download('products.json', JSON.stringify(state.products, null, 2), 'application/json');
      if (d.px === 'import') return $('#imp-file').click();
      if (d.bulk === 'none') { selected.clear(); return render(); }
      busy(b, async () => {
        if (d.bulk) {
          const ids = new Set(selected);
          const names = state.products.filter((p) => ids.has(p.id)).map((p) => p.name);
          if (d.bulk === 'delete') {
            if (!confirm(`Delete ${ids.size} product(s) for good?\n\n• ${names.slice(0, 12).join('\n• ')}${names.length > 12 ? '\n…' : ''}\n\nArchive hides them and can be undone; delete cannot (only from the repository history).`)) return;
            await write((l) => l.filter((p) => !ids.has(p.id)), `admin: delete ${ids.size} products`, `${ids.size} deleted.`);
          } else {
            if (d.bulk === 'archived' && !confirm(`Archive ${ids.size} product(s)? They leave the website and can be restored from the Archived filter.`)) return;
            await write((l) => l.map((p) => (ids.has(p.id) ? Object.assign({}, p, { status: d.bulk, updatedAt: now() }) : p)), `admin: ${d.bulk} ${ids.size} products`, `${ids.size} set to ${STATUS_LABEL[d.bulk]}.`);
          }
          selected.clear(); render();
          return;
        }
        const old = state.products.find((x) => x.id === d.id);
        if (!old) throw new Error('Product not found. Reload the page.');
        if (d.quick === 'dup') {
          const copy = Object.assign(L.duplicateProduct(old, state.products), { updatedAt: now() });
          await write((l) => l.concat(copy), `admin: duplicate product ${old.id} as ${copy.id}`, 'Copy saved as a draft.');
          return show('editor', copy.id);
        }
        const next = d.quick === 'restore' ? { status: 'draft' } : d.quick === 'vis' ? { status: statusOf(old) === 'draft' ? 'published' : 'draft' } : { stockStatus: old.stockStatus === 'Out of Stock' ? 'In Stock' : 'Out of Stock' };
        await write((l) => l.map((x) => (x.id === old.id ? Object.assign({}, x, next, { updatedAt: now() }) : x)), `admin: ${d.quick} product ${old.id}`,
          d.quick === 'restore' ? 'Restored as a draft.' : next.status ? (next.status === 'draft' ? 'Hidden from the website.' : 'Shown on the website.') : 'Availability changed.');
      });
    });
    $('#imp-file').addEventListener('change', (e) => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      busy(null, async () => {
        if (file.size > 5 * 1024 * 1024) throw new Error('Import file is larger than 5 MB.');
        let data;
        try { data = JSON.parse(await file.text()); } catch (err) { throw new Error('This file is not valid JSON.'); }
        await loadProducts();
        const r = L.importProducts(state.products, Array.isArray(data) ? data : data.products);
        const msg = `${r.added.length} new product(s) will be added as drafts or with their own status.\n${r.skipped.length} skipped (ID already exists, never overwritten).\n${r.invalid.length} invalid${r.invalid.length ? ':\n' + r.invalid.slice(0, 8).join('\n') : ''}`;
        if (!r.added.length) { alert(msg); return; }
        if (!confirm(msg + '\n\nAdd them now?')) return;
        await saveProducts(r.list, `admin: import ${r.added.length} products`);
        toast(`${r.added.length} products imported.`);
        render();
      });
    });
    ['#q', '#f-store', '#f-cat', '#f-col', '#f-state', '#f-sort'].forEach((s) => $(s).addEventListener('input', render));
    render();
  };

  // ----- collections: list, create/edit, delete (products are kept: detached or archived) -----
  const STORE_NAME = { gold: 'Gold', silver: 'Silver' };
  const STORE_SLUG = { gold: 'gold-jewellery', silver: 'silver-jewellery' };
  const colUrl = (c) => `${SITE}/${STORE_SLUG[c.store]}/${c.slug}/`;
  VIEWS.collections = async (storeFilter) => {
    await loadCollections();
    const list = state.collections.filter((c) => !storeFilter || c.store === storeFilter).slice().sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
    const count = (c) => state.products.filter((p) => (p.collections || []).includes(c.slug)).length;
    view.innerHTML = `<div id="cx">
      <div class="page-head"><div><h1>${storeFilter ? STORE_NAME[storeFilter] + ' collections' : 'Collections'}</h1><p>Each active collection gets its own page in its store, e.g. /gold-jewellery/govind-creation/. A collection only lists products of its own store.</p></div>
        <button class="btn btn-primary" data-cnew="${esc(storeFilter || '')}">+ Create new collection</button></div>
      <div class="table-wrap"><table><thead><tr><th style="width:72px"></th><th>Name</th><th>Store</th><th>Products</th><th>Status</th><th>Order</th><th>Page</th></tr></thead><tbody>
      ${list.map((c) => `<tr class="row" data-cedit="${esc(c.slug)}" tabindex="0"><td>${c.thumbnail || c.image ? `<img class="thumb" src="${esc(imgSrc(c.thumbnail || c.image))}" alt="">` : ''}</td>
        <td><b>${esc(c.name)}</b></td><td>${STORE_NAME[c.store]}</td><td>${count(c)}</td>
        <td><span class="pill ${c.status === 'active' ? 'published' : 'draft'}">${c.status === 'active' ? 'Active' : 'Inactive'}</span></td><td>${esc(c.order || 0)}</td>
        <td><a href="${esc(colUrl(c))}" target="_blank" rel="noopener">Open ↗</a></td></tr>`).join('') || '<tr><td colspan="7" class="muted">No collections yet.</td></tr>'}
      </tbody></table></div></div>`;
    $('#cx').addEventListener('click', (e) => {
      const n = e.target.closest('[data-cnew]'); if (n) return show('collection', { store: n.dataset.cnew });
      const r = e.target.closest('[data-cedit]'); if (r && !e.target.closest('a')) show('collection', { slug: r.dataset.cedit });
    });
  };

  // Banner rows (store slides, store banners, collection banners): image, phone image, text, button, active, order, dates
  const bannerFields = [['image', 'Desktop image'], ['mobileImage', 'Mobile image'], ['alt', 'ALT text'], ['heading', 'Heading'], ['subtitle', 'Subtitle'], ['cta', 'Button text'], ['link', 'Button link'], ['order', 'Order'], ['start', 'Show from'], ['end', 'Show until']];
  const bannerEditor = (id, banners, keys) => `<div id="${id}" class="banner-list">${(banners || []).map((b, i) => `<div class="panel" data-bi="${i}">
      <div class="grid2">${(keys || bannerFields).map(([k, l]) => `<div><label>${l}</label>${/image/i.test(k)
        ? `<div class="row-flex" style="flex-wrap:nowrap"><input data-bk="${k}" value="${esc(b[k] || '')}" placeholder="images/…"><button class="btn btn-sm" type="button" data-bpick="${k}">Choose</button></div>`
        : `<input data-bk="${k}" ${k === 'order' ? 'type="number"' : /start|end/.test(k) ? 'type="date"' : ''} value="${esc(b[k] == null ? '' : b[k])}">`}</div>`).join('')}
      <label class="check"><input type="checkbox" data-bk="active" ${b.active === false ? '' : 'checked'}> Active</label>
      <div><button class="btn btn-sm btn-danger" type="button" data-bdel="${i}">Remove banner</button></div></div></div>`).join('')}
    <button class="btn btn-sm" type="button" data-badd="${id}">+ Add banner</button></div>`;
  const readBanners = (id, keepEmpty) => [...document.querySelectorAll(`#${id} [data-bi]`)].map((row) => {
    const b = {};
    row.querySelectorAll('[data-bk]').forEach((el) => { const k = el.dataset.bk; if (el.type === 'checkbox') b[k] = el.checked; else if (el.value.trim() !== '') b[k] = k === 'order' ? Number(el.value) : el.value.trim(); });
    return b;
  }).filter((b) => keepEmpty || b.image);
  // Wire add/remove/choose for every banner list inside root; rerender(id, list) redraws one list
  const wireBanners = (root, lists) => root.addEventListener('click', (e) => {
    const add = e.target.closest('[data-badd]'); const del = e.target.closest('[data-bdel]'); const pick = e.target.closest('[data-bpick]');
    if (add) { const id = add.dataset.badd; lists[id] = readBanners(id, true).concat({ image: '', active: true }); $('#' + id).outerHTML = bannerEditor(id, lists[id], lists[id + ':keys']); }
    else if (del) { const id = del.closest('.banner-list').id; const rows = readBanners(id, true); rows.splice(Number(del.dataset.bdel), 1); lists[id] = rows; $('#' + id).outerHTML = bannerEditor(id, rows, lists[id + ':keys']); }
    else if (pick) { const input = pick.previousElementSibling; pickImg((path) => { input.value = path; $('#picker') && $('#picker').remove(); }); }
  });

  VIEWS.collection = async (arg) => {
    await loadCollections();
    const orig = arg && arg.slug ? state.collections.find((c) => c.slug === arg.slug) : null;
    if (arg && arg.slug && !orig) throw new Error('Collection not found.');
    const c = orig ? JSON.parse(JSON.stringify(orig)) : { name: '', slug: '', store: (arg && arg.store) || 'gold', description: '', status: 'inactive', order: state.collections.length + 1, banners: [] };
    const assigned = state.products.filter((p) => (p.collections || []).includes(c.slug));
    const f = (k, l, extra = '') => `<div><label for="c-${k}">${l}</label><input id="c-${k}" data-c="${k}" value="${esc(c[k] == null ? '' : c[k])}" ${extra}></div>`;
    const img = (k, l) => `<div><label for="c-${k}">${l}</label><div class="row-flex" style="flex-wrap:nowrap"><input id="c-${k}" data-c="${k}" value="${esc(c[k] || '')}" placeholder="images/…"><button class="btn btn-sm" type="button" data-cpick="${k}">Choose</button><button class="btn btn-sm" type="button" data-cup="${k}">Upload</button></div></div>`;
    view.innerHTML = `<div id="cx">
      <p><a href="#" data-go="collections">← Collections</a></p>
      <div class="page-head"><div><h1>${orig ? esc(c.name) : 'Create new collection'}</h1><p>${orig ? `<a href="${esc(colUrl(c))}" target="_blank" rel="noopener">${esc(colUrl(c))} ↗</a>` : 'The page is made from the store template: same product cards, filters and sorting.'}</p></div>
        <div class="row-flex">${orig ? '<button class="btn btn-danger" data-cx="delete">Delete collection</button>' : ''}<button class="btn btn-primary" data-cx="save">Save</button></div></div>
      <div id="c-errs" class="errors hidden" role="alert"></div>
      <div class="panel"><h3>Basics</h3><div class="grid2">
        ${f('name', 'Name')}
        <div><label for="c-slug">URL slug</label><div class="row-flex" style="flex-wrap:nowrap"><input id="c-slug" data-c="slug" value="${esc(c.slug)}" ${orig ? 'readonly' : ''}><button class="btn btn-sm" type="button" data-cx="slug" ${orig ? 'disabled' : ''}>From name</button></div><p class="help">${orig ? 'Fixed once created, so shared links keep working.' : 'Lowercase letters, numbers and dashes.'}</p></div>
        <div><label for="c-store">Store</label><select id="c-store" data-c="store" ${orig && assigned.length ? 'disabled' : ''}><option value="gold" ${c.store === 'gold' ? 'selected' : ''}>Gold store</option><option value="silver" ${c.store === 'silver' ? 'selected' : ''}>Silver store</option></select>${orig && assigned.length ? '<p class="help">Remove its products first to move it to the other store.</p>' : ''}</div>
        <div><label for="c-status">Status</label><select id="c-status" data-c="status"><option value="active" ${c.status === 'active' ? 'selected' : ''}>Active (page is live)</option><option value="inactive" ${c.status !== 'active' ? 'selected' : ''}>Inactive (page hidden)</option></select></div>
        ${f('order', 'Display order', 'type="number"')}
        ${f('tagline', 'Short line under the title')}
        ${f('imageAlt', 'Banner ALT text (what the photo shows)')}
        <div class="full"><label for="c-description">Description</label><textarea id="c-description" data-c="description" rows="4">${esc(c.description || '')}</textarea><p class="help">Shown as the intro on the collection page. A blank line starts "Read more".</p></div>
      </div></div>
      <div class="panel"><h3>Images</h3><div class="grid2">${img('image', 'Featured image (Latest Collections card banner)')}${img('thumbnail', 'Thumbnail')}${img('heroDesktop', 'Hero banner (desktop)')}${img('heroMobile', 'Hero banner (mobile)')}${img('cardPhoto1', 'Card small photo 1')}${img('cardPhoto2', 'Card small photo 2')}${img('cardPhoto3', 'Card small photo 3')}</div>
        <p class="help">Every active collection shows on its store's homepage under Latest Collections, in display order. The card uses the featured image (or the desktop hero), the short line, and the 3 small photos; with no small photos it shows the first 3 products of the collection.</p>
        <p class="help">Extra hero banners below replace the single hero when you add any.</p>${bannerEditor('c-banners', c.banners)}</div>
      <div class="panel"><h3>SEO</h3><div class="grid2">${f('seoTitle', 'SEO title')}${f('canonical', 'Canonical URL (empty = its own page)')}
        <div class="full"><label for="c-seoDesc">Meta description</label><textarea id="c-seoDesc" data-c="seoDesc" rows="2">${esc(c.seoDesc || '')}</textarea></div>
        <label class="check"><input type="checkbox" data-c="noindex" ${c.noindex ? 'checked' : ''}> Hide from Google (noindex)</label>
        <div class="full"><label>Google preview</label><div class="snippet"><div class="u" id="cs-u"></div><div class="t" id="cs-t"></div><div class="d" id="cs-d"></div></div></div></div></div>
      <div class="panel"><h3>Products (${assigned.length})</h3>
        <p class="help">Tick products of the ${STORE_NAME[c.store]} store to put them in this collection. Products of the other store are not offered.</p>
        <input id="c-pq" type="search" placeholder="Search products" style="margin-bottom:var(--s3)">
        <div id="c-prods" style="max-height:340px;overflow:auto"></div></div>
      <input id="c-file" type="file" accept="image/*" class="hidden"></div>`;
    const lists = { 'c-banners': c.banners || [] };
    const picks = new Set(assigned.map((p) => p.id));
    const renderProds = () => {
      const st = $('#c-store').value; const q = $('#c-pq').value.toLowerCase();
      $('#c-prods').innerHTML = state.products.filter((p) => L.storeOf(p) === st && (!q || p.name.toLowerCase().includes(q)))
        .map((p) => `<label class="check" style="display:flex;margin:4px 0"><input type="checkbox" data-cp="${esc(p.id)}" ${picks.has(p.id) ? 'checked' : ''}> ${esc(p.name)} <span class="muted small">&nbsp;${STATUS_LABEL[statusOf(p)]}</span></label>`).join('') || '<p class="muted">No products in this store yet.</p>';
    };
    const read = () => {
      const out = Object.assign({}, c);
      view.querySelectorAll('[data-c]').forEach((el) => { const k = el.dataset.c; out[k] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? Number(el.value) || 0 : el.value.trim(); });
      out.banners = readBanners('c-banners');
      Object.keys(out).forEach((k) => { if (out[k] === '' || out[k] === false) delete out[k]; });
      return out;
    };
    const preview = () => { const x = read(); $('#cs-u').textContent = x.slug ? colUrl(x) : ''; $('#cs-t').textContent = x.seoTitle || `${x.name || 'Collection'} | House of Jewelux`; $('#cs-d').textContent = (x.seoDesc || x.description || '').slice(0, 160); };
    let upKey = null;
    const root = $('#cx');
    wireBanners(root, lists);
    root.addEventListener('input', (e) => { if (e.target.id === 'c-pq') renderProds(); else if (e.target.dataset.cp) { if (e.target.checked) picks.add(e.target.dataset.cp); else picks.delete(e.target.dataset.cp); } preview(); });
    root.addEventListener('change', (e) => { if (e.target.id === 'c-store') { picks.clear(); renderProds(); } });
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-cx],[data-cpick],[data-cup]');
      if (!b) return;
      const d = b.dataset;
      if (d.cpick) return pickImg((path) => { $('#c-' + d.cpick).value = path; $('#picker') && $('#picker').remove(); preview(); });
      if (d.cup) { upKey = d.cup; return $('#c-file').click(); }
      if (d.cx === 'slug') { $('#c-slug').value = L.slugify($('#c-name').value); return preview(); }
      if (d.cx === 'save') return busy(b, async () => {
        const x = read();
        await loadCollections();
        const others = state.collections.filter((o) => !orig || o.slug !== orig.slug);
        const catIds = state.stores ? (state.stores.categories || []).map((k) => k.id) : [];
        const errs = L.validateCollection(x, others, catIds);
        $('#c-errs').innerHTML = errs.map(esc).join('<br>'); $('#c-errs').classList.toggle('hidden', !errs.length);
        if (errs.length) return;
        x.updatedAt = new Date().toISOString();
        // products first: who is in the collection (only this store's products can be ticked)
        await loadProducts();
        const plist = state.products.map((p) => {
          const has = (p.collections || []).includes(x.slug); const want = picks.has(p.id) && L.storeOf(p) === x.store;
          if (has === want) return p;
          return Object.assign({}, p, { collections: want ? (p.collections || []).concat(x.slug) : p.collections.filter((s) => s !== x.slug), updatedAt: x.updatedAt });
        });
        if (plist.some((p, i) => p !== state.products[i])) await saveProducts(plist, `admin: products of collection ${x.slug}`);
        await saveCollections(orig ? state.collections.map((o) => (o.slug === orig.slug ? x : o)) : state.collections.concat(x), `admin: ${orig ? 'update' : 'create'} collection ${x.slug}`);
        toast(x.status === 'active' ? 'Saved. The collection page is live in about a minute.' : 'Saved. The collection is inactive, so its page is hidden.');
        show('collection', { slug: x.slug });
      });
      if (d.cx === 'delete') return busy(b, async () => {
        const n = state.products.filter((p) => (p.collections || []).includes(c.slug)).length;
        if (!confirm(`Delete the collection "${c.name}"? Its page goes away. ${n} product(s) are in it; they are NOT deleted.`)) return;
        const archive = n > 0 && confirm(`Also archive those ${n} product(s) (hide them from the website)?\n\nOK = archive them · Cancel = keep them live, only remove them from this collection.`);
        await loadProducts();
        await saveProducts(L.detachCollection(state.products, c.slug, archive), `admin: remove products from deleted collection ${c.slug}${archive ? ' and archive them' : ''}`);
        await loadCollections();
        await saveCollections(state.collections.filter((o) => o.slug !== c.slug), `admin: delete collection ${c.slug}`);
        toast('Collection deleted. Products were kept' + (archive ? ' and archived.' : '.'));
        show('collections');
      });
    });
    $('#c-file').addEventListener('change', (e) => { const file = e.target.files[0]; e.target.value = ''; if (file) busy(null, async () => { $('#c-' + upKey).value = await uploadImageFile(file, $('#c-name').value || 'collection'); preview(); }); });
    renderProds(); preview();
  };

  // ----- Gold store / Silver store: only that store's products, collections, banners and SEO -----
  const storeView = (finish) => async () => {
    await loadStores(); await loadCollections();
    const s = state.stores.stores.find((x) => x.finish === finish);
    if (!s) throw new Error('Store not found in stores.json');
    const mine = state.products.filter((p) => L.storeOf(p) === finish);
    const cols = state.collections.filter((c) => c.store === finish);
    const n = (fn) => mine.filter(fn).length;
    const slideKeys = [['image', 'Image'], ['mobileImage', 'Mobile image'], ['alt', 'ALT text'], ['title', 'Heading'], ['text', 'Subtitle'], ['link', 'Link'], ['order', 'Order'], ['start', 'Show from'], ['end', 'Show until']];
    view.innerHTML = `<div id="cx">
      <div class="page-head"><div><h1>${STORE_NAME[finish]} store management</h1><p><a href="${SITE}/${s.slug === 'silver-jewellery' ? '' : s.slug + '/'}" target="_blank" rel="noopener">${finish === 'silver' ? 'Homepage and /silver-jewellery/' : '/gold-jewellery/'} ↗</a> · Only ${STORE_NAME[finish].toLowerCase()} products and collections are shown here.</p></div>
        <div class="row-flex"><button class="btn" data-sx="products">Products</button><button class="btn" data-sx="collections">Collections</button><button class="btn btn-primary" data-sx="save">Save store</button></div></div>
      <div class="cards">
        <div class="card"><div class="num">${mine.length}</div><div class="lbl">Products</div></div>
        <div class="card"><div class="num">${n((p) => statusOf(p) === 'published')}</div><div class="lbl">Published</div></div>
        <div class="card"><div class="num">${n((p) => statusOf(p) === 'draft')}</div><div class="lbl">Drafts</div></div>
        <div class="card"><div class="num">${n((p) => p.stockStatus === 'Out of Stock')}</div><div class="lbl">Out of stock</div></div>
        <div class="card"><div class="num">${cols.length}</div><div class="lbl">Collections</div></div>
      </div>
      <div class="panel"><h3>Store SEO</h3><div class="grid2">
        <div class="full"><label for="s-tagline">Tagline</label><input id="s-tagline" value="${esc(s.tagline || '')}"></div>
        <div class="full"><label for="s-seoTitle">SEO title</label><input id="s-seoTitle" value="${esc(s.seoTitle || '')}"></div>
        <div class="full"><label for="s-seoDesc">Meta description</label><textarea id="s-seoDesc" rows="2">${esc(s.seoDesc || '')}</textarea></div></div></div>
      <div class="panel"><h3>Hero banners ${finish === 'silver' ? '(homepage and Silver store)' : '(Gold store)'}</h3><p class="help">The wide slider at the top. Untick Active or set dates to schedule a banner.</p>${bannerEditor('s-slides', s.slides, slideKeys)}</div>
      <div class="panel"><h3>Promo banners</h3><p class="help">Shown on the store page when there are no hero banners above.</p>${bannerEditor('s-banners', s.banners)}</div>
      <div class="panel"><h3>Collections</h3>${cols.map((c) => `<p><a href="#" data-sc="${esc(c.slug)}">${esc(c.name)}</a> · ${c.status === 'active' ? 'Active' : 'Inactive'}</p>`).join('') || '<p class="muted">No collections yet.</p>'}<button class="btn btn-sm" data-sx="newcol">+ Create new collection</button></div></div>`;
    const lists = { 's-slides': s.slides || [], 's-slides:keys': slideKeys, 's-banners': s.banners || [] };
    const root = $('#cx');
    wireBanners(root, lists);
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sx],[data-sc]');
      if (!b) return;
      e.preventDefault();
      if (b.dataset.sc) return show('collection', { slug: b.dataset.sc });
      const a = b.dataset.sx;
      if (a === 'products') return show('products', finish);
      if (a === 'collections') return show('collections', finish);
      if (a === 'newcol') return show('collection', { store: finish });
      if (a === 'save') busy(b, async () => {
        const slides = readBanners('s-slides');
        if (!slides.length && (s.slides || []).length && !confirm('There are no hero banners left. The store will show its promo banner or its default photo. Save anyway?')) return;
        await saveStoreFields(s.slug, { tagline: $('#s-tagline').value.trim(), seoTitle: $('#s-seoTitle').value.trim(), seoDesc: $('#s-seoDesc').value.trim(), slides, banners: readBanners('s-banners') }, `admin: ${finish} store settings and banners`);
        toast('Store saved. Live in about a minute.');
      });
    });
  };
  VIEWS.goldstore = storeView('gold');
  VIEWS.silverstore = storeView('silver');

  // ----- product workspace: editor (left) + the real product page in an iframe (right) -----
  let draft = null;
  let editingId = null;
  let baseline = '';
  let editorDirty = false;
  // Default canvas = this browser window's width, so the canvas matches what the admin sees on the live site in this browser
  const MY_W = Math.round(window.innerWidth);
  let device = MY_W >= 1025 ? MY_W : 1280;
  // Viewport height the page is rendered at. Sizes on the website use the screen height (100vh: hero, product photo),
  // so the canvas must have a real screen height, not the height of the admin panel. Wide screens use this window's height.
  let devH = null; // a height picked from the device list or typed in; null = automatic for the width
  const deviceH = () => devH || (device >= 1025 ? Math.round(window.innerHeight) : device >= 768 ? 1024 : 844);
  // Real devices, in the CSS pixels their browsers use (width × visible height)
  const DEVICES = [['Phones', [['iPhone SE', 375, 667], ['iPhone 12–16', 390, 844], ['iPhone 15/16 Plus · Pro Max', 430, 932], ['Google Pixel', 412, 915], ['Samsung Galaxy S', 360, 780], ['Samsung Galaxy S Ultra', 384, 824]]],
    ['Tablets', [['iPad mini', 768, 1024], ['iPad Air / iPad 10th', 820, 1180], ['iPad Pro 11"', 834, 1194], ['iPad Pro 12.9" (portrait)', 1024, 1366], ['Android tablet', 800, 1280]]],
    ['Laptops & desktops', [['Laptop 1280 × 720', 1280, 720], ['Laptop 1366 × 768', 1366, 657], ['Laptop 1536 × 864', 1536, 730], ['Desktop 1920 × 1080', 1920, 960], ['Large desktop 2560 × 1440', 2560, 1300]]]];
  let zoom = 1; // canvas zoom on top of "fit to panel"
  const PREFS_KEY = 'hj_editor_prefs';
  const edPrefs = Object.assign({ grid: false, guides: true, snap: true, size: 8, cols: 12, gutter: 24, margin: 40, threshold: 6 },
    (() => { try { return JSON.parse(localStorage.getItem(PREFS_KEY)) || {}; } catch (e) { return {}; } })());
  let previewTimer;
  let fitObserver;
  const productUrl = (p) => `${SITE}/#products/${encodeURIComponent(p.handle || p.id)}`;

  VIEWS.editor = async (id) => {
    if (!state.collections) await loadCollections();
    if (!state.coupons) state.coupons = await getFile('data/coupons.json').then((f) => Object.keys(JSON.parse(f.text || '{}'))).catch(() => []);
    editingId = id || null;
    baseline = '';
    const orig = id ? state.products.find((p) => p.id === id) : null;
    if (id && !orig) throw new Error('Product not found. It may have been deleted.');
    draft = orig ? JSON.parse(JSON.stringify(orig)) : {
      id: 'HJ-' + Date.now().toString(36).toUpperCase(), handle: '', name: '', category: '', collection: '', price: 0,
      status: 'draft', stockStatus: 'In Stock', image: '', gallery: [], galleryAlt: [], description: ''
    };
    if (!Array.isArray(draft.gallery)) draft.gallery = [];
    if (!Array.isArray(draft.galleryAlt)) draft.galleryAlt = [];
    if (!Array.isArray(draft.galleryCaption)) draft.galleryCaption = [];
    const list = (k) => [...new Set(state.products.map((p) => p[k]).filter(Boolean))].map((v) => `<option value="${esc(v)}">`).join('');
    const txt = (k, label, opts = {}) => `<div class="${opts.full ? 'full' : ''}"><label for="f-${k}" class="${opts.req ? 'req' : ''}">${label}</label>
      <input id="f-${k}" data-f="${k}" value="${esc(draft[k] == null ? '' : draft[k])}" placeholder="${esc(opts.ph || '')}" ${opts.req ? 'required' : ''} ${opts.ro ? 'readonly' : ''}>${opts.help ? `<p class="help">${opts.help}</p>` : ''}</div>`;
    const stockOpts = [...new Set([...STOCK, draft.stockStatus].filter(Boolean))];
    const tab = (k, label, on) => `<button type="button" role="tab" id="tab-${k}" aria-controls="panel-${k}" aria-selected="${on}" data-tab="${k}">${label}</button>`;
    view.classList.add('wide');
    view.innerHTML = `
      <div class="ws">
        <div class="ws-head">
          <div class="ws-title">
            <a class="btn btn-sm" href="#" data-go="products" aria-label="Back to products">←</a>
            <h1 id="ws-name">${esc(draft.name || 'New product')}</h1>
            <span id="ws-status"></span>
            <span id="ws-dirty" class="pill dirty hidden">Unsaved changes</span>
          </div>
          <div class="ws-actions">
            <div class="seg ws-switch" role="group" aria-label="Show"><button type="button" data-pane="editor" aria-pressed="true">Editor</button><button type="button" data-pane="preview" aria-pressed="false">Preview</button></div>
            <button class="btn" data-action="discard" disabled>Discard</button>
            <button class="btn" data-action="save-draft">Save draft</button>
            <button class="btn btn-primary" data-action="publish">Publish</button>
          </div>
          <div class="ws-url"><span>Product page</span><code id="ws-url"></code>
            <button class="btn btn-sm" type="button" data-action="copy-url">Copy URL</button>
            <a class="btn btn-sm" id="ws-open" target="_blank" rel="noopener">Open product page ↗</a></div>
        </div>
        <div class="ws-body" data-pane="editor">
          <div class="ws-editor">
            <div id="errs" class="errors hidden" role="alert"></div>
            <div class="tabs" role="tablist" aria-label="Product sections">
              ${tab('basics', 'Basics', true)}${tab('pricing', 'Price &amp; stock', false)}${tab('images', 'Images', false)}${tab('details', 'Details', false)}${tab('more', 'Store, collections &amp; offers', false)}${tab('seo', 'SEO', false)}
            </div>

            <section role="tabpanel" id="panel-basics" aria-labelledby="tab-basics"><div class="grid2">
              ${txt('name', 'Product name', { full: true, req: true, ph: 'e.g. Celestial Radiance Solitaire Ring' })}
              <div><label for="f-category" class="req">Category</label><input id="f-category" data-f="category" list="dl-cat" value="${esc(draft.category)}" required><datalist id="dl-cat">${list('category')}</datalist></div>
              <div><label for="f-collection">Collection</label><input id="f-collection" data-f="collection" list="dl-col" value="${esc(draft.collection)}"><datalist id="dl-col">${list('collection')}</datalist></div>
              ${txt('sku', 'SKU / product code', { ph: 'HJ-RNG-001' })}
              ${txt('id', 'Product ID', { ro: !!orig, help: orig ? 'Fixed once a product exists.' : 'Letters, numbers and dashes.' })}
              ${txt('badge', 'Badge', { ph: 'e.g. Bestseller', help: 'Shown on the product card.' })}
              ${txt('tag', 'Tag line', { ph: 'e.g. Silver Flagship' })}
            </div></section>

            <section role="tabpanel" id="panel-pricing" aria-labelledby="tab-pricing" class="hidden"><div class="grid2">
              <div><label for="f-price" class="req">Price (₹)</label><input id="f-price" data-f="price" type="number" min="0" step="1" value="${esc(draft.price)}" required></div>
              <div><label for="f-compareAtPrice">Compare-at price (₹)</label><input id="f-compareAtPrice" data-f="compareAtPrice" type="number" min="0" step="1" value="${esc(draft.compareAtPrice == null ? '' : draft.compareAtPrice)}"><p class="help">Shown struck through; the discount % is worked out for you.</p></div>
              <div><label for="f-stockStatus">Availability</label><select id="f-stockStatus" data-f="stockStatus">${stockOpts.map((s) => `<option ${s === draft.stockStatus ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></div>
              ${txt('weight', 'Weight', { ph: 'e.g. 3.5g' })}
              <div class="full row-flex" style="gap:var(--s5)">
                ${['isNew:New arrival', 'isSilver:Silver', 'isGold:Gold'].map((s) => { const [k, l] = s.split(':'); return `<label class="check"><input type="checkbox" data-f="${k}" ${draft[k] ? 'checked' : ''}> ${l}</label>`; }).join('')}
              </div>
            </div></section>

            <section role="tabpanel" id="panel-images" aria-labelledby="tab-images" class="hidden">
              <p class="help" style="margin:0 0 var(--s3)">The product page shows the <b>main photo</b> first, then the gallery in this order (drag the ⋮⋮ handle or use ↑ ↓ to reorder), then the hover photo if it is not already in the gallery. ALT text tells Google and screen readers what the photo shows, e.g. "Silver solitaire ring with round moissanite, side view". Captions appear under the photo on the product page.</p>
              <div id="slots"></div>
              <button type="button" class="drop" id="drop" data-action="add-gallery">Drop an image here or <u>choose a file</u> to add it to the gallery<br><span class="small">Resized to 1600px WebP before upload</span></button>
              <input id="file" type="file" accept="image/*" class="hidden">
            </section>

            <section role="tabpanel" id="panel-details" aria-labelledby="tab-details" class="hidden"><div class="grid2">
              <div class="full"><label for="f-description">Description <span class="count" id="c-desc"></span></label><textarea id="f-description" data-f="description" rows="6">${esc(draft.description)}</textarea></div>
              ${txt('metal', 'Metal')}${txt('purity', 'Purity')}${txt('stone', 'Gemstone')}${txt('cut', 'Cut')}
              ${txt('clarity', 'Clarity')}${txt('dimensions', 'Dimensions')}${txt('certificate', 'Certificate', { full: true })}
              <div class="full"><label for="f-specs">Specifications</label><textarea id="f-specs" rows="6">${esc((draft.specifications || []).map((s) => s.label + ': ' + s.value).join('\n'))}</textarea><p class="help">One per line, as "Label: value". Shown in the product page's specification list.</p></div>
              ${orig ? '<div class="full" style="border-top:1px solid var(--line);padding-top:var(--s4)"><button class="btn btn-danger btn-sm" type="button" data-action="delete-product">Delete product</button></div>' : ''}
            </div></section>

            <section role="tabpanel" id="panel-more" aria-labelledby="tab-more" class="hidden"><div class="grid2">
              <div><label for="f-store">Store</label><select id="f-store" data-f="store"><option value="" ${!draft.store ? 'selected' : ''}>By metal (now: ${esc(L.storeOf(Object.assign({}, draft, { store: '' })) || 'no store')})</option><option value="gold" ${draft.store === 'gold' ? 'selected' : ''}>Gold store</option><option value="silver" ${draft.store === 'silver' ? 'selected' : ''}>Silver store</option></select><p class="help">Gold and silver never mix: a product shows in one store only.</p></div>
              ${txt('subcategory', 'Subcategory', { ph: 'e.g. Solitaire' })}
              <div class="full"><label for="f-tags">Tags</label><input id="f-tags" value="${esc((draft.tags || []).join(', '))}" placeholder="bridal, everyday, gift"><p class="help">Comma separated.</p></div>
              <div class="full"><label>Collections</label><div id="f-cols">${state.collections.map((c) => `<label class="check" data-colstore="${esc(c.store)}"><input type="checkbox" data-pcol="${esc(c.slug)}" ${(draft.collections || []).includes(c.slug) ? 'checked' : ''}> ${esc(c.name)} <span class="muted small">(${c.store}${c.status === 'active' ? '' : ', inactive'})</span></label>`).join(' ') || '<span class="muted small">No collections yet.</span>'}</div><p class="help">Only collections of this product's store are allowed; saving checks it.</p></div>
              <div class="full"><label>Offers</label><div id="f-offers">${state.coupons.map((code) => `<label class="check"><input type="checkbox" data-poffer="${esc(code)}" ${(draft.offers || []).includes(code) ? 'checked' : ''}> ${esc(code)}</label>`).join(' ') || '<span class="muted">No discount codes yet (Offers in the menu).</span>'}</div><p class="help">Tick a code to put this product in that offer. A code with at least one ticked product works only on its ticked products; a code with none works on the whole cart.</p></div>
              <div class="full row-flex" style="gap:var(--s5)">${['isFeatured:Featured', 'isBestseller:Best seller'].map((x) => { const [k, l] = x.split(':'); return `<label class="check"><input type="checkbox" data-f="${k}" ${draft[k] ? 'checked' : ''}> ${l}</label>`; }).join('')}</div>
              <div><label for="f-stockQty">Stock quantity</label><input id="f-stockQty" data-f="stockQty" type="number" min="0" step="1" value="${esc(draft.stockQty == null ? '' : draft.stockQty)}"></div>
              <div><label for="f-lowStockAt">Low-stock alert at</label><input id="f-lowStockAt" data-f="lowStockAt" type="number" min="0" step="1" value="${esc(draft.lowStockAt == null ? '' : draft.lowStockAt)}"><p class="help">Default 2.</p></div>
              <div><label for="f-taxRate">GST %</label><input id="f-taxRate" data-f="taxRate" type="number" min="0" step="0.01" value="${esc(draft.taxRate == null ? '' : draft.taxRate)}"></div>
              <div class="full"><h3 style="margin:var(--s3) 0 0">Jewellery details</h3><p class="help">For gold and silver pieces. Leave empty when not applicable.</p></div>
              ${txt('grossWeight', 'Gross weight (g)')}${txt('netWeight', 'Net metal weight (g)')}${txt('stoneWeight', 'Stone weight (ct)')}${txt('hallmark', 'Hallmark / HUID')}
              <div><label for="f-makingCharges">Making charges (₹)</label><input id="f-makingCharges" data-f="makingCharges" type="number" min="0" value="${esc(draft.makingCharges == null ? '' : draft.makingCharges)}"></div>
              <div><label for="f-stoneCharges">Stone charges (₹)</label><input id="f-stoneCharges" data-f="stoneCharges" type="number" min="0" value="${esc(draft.stoneCharges == null ? '' : draft.stoneCharges)}"></div>
              <div class="full"><label for="f-variants">Variants (ring size etc.)</label><textarea id="f-variants" rows="4" placeholder="Size 12 | HJ-RNG-001-12 | 15448 | 3">${esc((draft.variants || []).map((v) => [v.label, v.sku || '', v.price == null ? '' : v.price, v.stockQty == null ? '' : v.stockQty].join(' | ')).join('\n'))}</textarea><p class="help">One per line: name | SKU | price | stock. Empty price = product price.</p></div>
              <div class="full"><label for="f-related">Related products</label><input id="f-related" value="${esc((draft.related || []).join(', '))}" placeholder="HJ-RNG-002, HJ-NCK-006"><p class="help">Product IDs, comma separated.</p></div>
              <div class="full"><label for="f-faqs">FAQs</label><textarea id="f-faqs" rows="4" placeholder="Is it hallmarked? | Yes, BIS 925.">${esc((draft.faqs || []).map((f) => f.q + ' | ' + f.a).join('\n'))}</textarea><p class="help">One per line: question | answer.</p></div>
              <div class="full"><label for="f-careText">Care</label><textarea id="f-careText" data-f="careText" rows="2">${esc(draft.careText || '')}</textarea></div>
              <div class="full"><label for="f-shippingText">Shipping</label><textarea id="f-shippingText" data-f="shippingText" rows="2">${esc(draft.shippingText || '')}</textarea></div>
              <div class="full"><label for="f-returnsText">Returns</label><textarea id="f-returnsText" data-f="returnsText" rows="2">${esc(draft.returnsText || '')}</textarea></div>
            </div></section>

            <section role="tabpanel" id="panel-seo\" aria-labelledby="tab-seo" class="hidden"><div class="grid2">
              <div class="full"><label class="req" for="f-handle">URL slug</label>
                <div class="row-flex" style="flex-wrap:nowrap"><input id="f-handle" data-f="handle" value="${esc(draft.handle)}" required><button class="btn" type="button" data-action="slug">From name</button></div>
                <p class="help">${orig ? 'Changing the slug of a published product breaks links that were already shared.' : 'Lowercase letters, numbers and dashes.'}</p></div>
              <div class="full"><label for="f-seoTitle">SEO title <span class="count" data-count="seoTitle" data-max="60"></span></label><input id="f-seoTitle" data-f="seoTitle" value="${esc(draft.seoTitle || '')}"><p class="help">Empty = "<span id="seo-title-default"></span>"</p></div>
              <div class="full"><label for="f-seoDescription">Meta description <span class="count" data-count="seoDescription" data-max="160"></span></label><textarea id="f-seoDescription" data-f="seoDescription" rows="3">${esc(draft.seoDescription || '')}</textarea><p class="help">Empty = the product description.</p></div>
              <div class="full"><label for="f-canonical">Canonical URL</label><input id="f-canonical" data-f="canonical" value="${esc(draft.canonical || '')}" placeholder="Empty = its own /products/ page"></div>
              <div class="full"><label for="f-ogImage">Social share image (Open Graph)</label><input id="f-ogImage" data-f="ogImage" value="${esc(draft.ogImage || '')}" placeholder="Empty = main photo"></div>
              <label class="check full"><input type="checkbox" data-f="noindex" ${draft.noindex ? 'checked' : ''}> Hide from Google (noindex)</label>
              <div class="full"><label>Google preview</label><div class="snippet"><div class="u" id="sn-u"></div><div class="t" id="sn-t"></div><div class="d" id="sn-d"></div></div></div>
              <div class="full"><label>Headings on the product page</label><p class="help" style="margin:0">H1 is the product name. Section headings come from the site template.</p></div>
              <div class="full"><label>Product schema (JSON-LD, read from the preview)</label><pre class="code" id="schema">Loading…</pre>
                <p class="help">Canonical URL, robots and Open Graph are set once for the whole site under Homepage SEO: every product lives on the same page (#products/…), so per-product tags would not be read by Google.</p></div>
            </div></section>
          </div>

          <div class="ws-preview" aria-label="Live preview">
            <div class="pv-bar">
              <div class="seg" role="group" aria-label="Preview size">
                <button type="button" data-device="1536" aria-pressed="${device === 1536}">Desktop</button><button type="button" data-device="1280" aria-pressed="${device === 1280}">Laptop</button><button type="button" data-device="768" aria-pressed="${device === 768}">Tablet</button><button type="button" data-device="390" aria-pressed="${device === 390}">Mobile</button>
              </div>
              <span class="small muted" id="pv-info"></span>
              <span class="small muted">Not public until you save</span>
            </div>
            <div class="pv-stage" id="pv-stage">
              <div class="pv-loading skel" id="pv-loading"></div>
              <iframe id="pv" class="pv-frame" title="Live preview of the product page" src="/?hjpreview=1&amp;nomodal=1#products/${encodeURIComponent(draft.id)}"></iframe>
            </div>
          </div>
        </div>
      </div>`;
    renderSlots();
    fitPreview();
    if (fitObserver) fitObserver.disconnect();
    fitObserver = new ResizeObserver(fitPreview);
    fitObserver.observe($('#pv-stage'));
    baseline = JSON.stringify(readForm());
    onEdit(true);
  };

  // Scale the fixed-width preview device down to fit the panel
  function fitPreview() {
    const stage = $('#pv-stage');
    const frame = $('#pv');
    if (!stage || !frame || !stage.clientWidth) return;
    const pad = 16;
    const availW = stage.clientWidth - pad * 2;
    const vh = deviceH();
    const fit = Math.min(1, availW / device, Math.max(0.2, (stage.clientHeight - pad * 2) / vh));
    const k = fit * zoom;
    frame.style.width = device + 'px';
    frame.style.height = vh + 'px';
    frame.style.transform = `scale(${k})`;
    frame.style.left = pad + Math.max(0, (availW - device * k) / 2) + 'px';
    stage.style.overflow = zoom > 1 ? 'auto' : 'hidden';
    const zl = $('#zoom-l'); if (zl) zl.textContent = Math.round(k * 100) + '%';
    // The page is rendered at the real viewport width; the scale is only how big it is drawn here
    const info = $('#pv-info'); if (info) info.textContent = `Viewport ${device} × ${vh}px · shown at ${Math.round(k * 100)}%`;
    const vi = $('#pv-vh'); if (vi) vi.textContent = `${device} × ${vh}`;
  }

  // Unsaved product (with not-yet-deployed uploads swapped for their local copies) -> preview iframe
  function sendPreview() {
    const frame = $('#pv');
    if (!frame || !frame.contentWindow) return;
    const p = readForm();
    const local = (s) => state.previews[s] || s;
    p.image = local(p.image); p.hoverImage = local(p.hoverImage); p.gallery = (p.gallery || []).map(local);
    frame.contentWindow.postMessage({ type: 'hj-preview-product', product: p }, location.origin);
  }

  // Called after every edit: dirty flag, header, SEO preview, live preview
  function onEdit(initial) {
    if (!$('#ws-name')) return;
    const p = readForm();
    editorDirty = !initial && JSON.stringify(p) !== baseline;
    $('#ws-dirty').classList.toggle('hidden', !editorDirty);
    view.querySelector('[data-action="discard"]').disabled = !editorDirty;
    $('#ws-name').textContent = p.name || 'New product';
    const saved = editingId ? state.products.find((x) => x.id === editingId) : null;
    const st = saved ? (saved.status === 'draft' ? 'draft' : 'published') : 'new';
    $('#ws-status').className = 'pill ' + (st === 'published' ? 'published' : 'draft');
    $('#ws-status').textContent = st === 'published' ? 'Published' : st === 'draft' ? 'Draft' : 'Not saved yet';
    $('#ws-url').textContent = saved ? productUrl(saved) : 'Available after the first save';
    const open = $('#ws-open');
    if (st === 'published') { open.href = productUrl(saved); open.removeAttribute('aria-disabled'); open.classList.remove('hidden'); }
    else open.classList.add('hidden');
    view.querySelector('[data-action="copy-url"]').disabled = !saved;
    const d = $('#f-description');
    $('#c-desc').textContent = d.value.trim().length + ' chars';
    view.querySelectorAll('[data-count]').forEach((c) => {
      const n = $('#f-' + c.dataset.count).value.trim().length;
      c.textContent = n + ' / ' + c.dataset.max;
      c.classList.toggle('over', n > Number(c.dataset.max));
    });
    const defTitle = `${p.name || 'Product'} | House of Jewelux`;
    $('#seo-title-default').textContent = defTitle;
    $('#sn-u').textContent = `houseofjewelux.com › products › ${p.handle || p.id}`;
    $('#sn-t').textContent = p.seoTitle || defTitle;
    $('#sn-d').textContent = (p.seoDescription || p.description || '(no description)').slice(0, 170);
    clearTimeout(previewTimer);
    previewTimer = setTimeout(sendPreview, initial ? 0 : 150);
  }

  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || !e.data || !$('#pv') || !$('#f-specs')) return; // product workspace only
    if (e.data.type === 'hj-preview-ready') { $('#pv-loading').classList.add('hidden'); sendPreview(); }
    if (e.data.type === 'hj-preview-rendered') {
      const ld = $('#pv').contentDocument && $('#pv').contentDocument.getElementById('hj-product-ld');
      $('#schema').textContent = ld ? JSON.stringify(JSON.parse(ld.textContent), null, 2) : 'No schema on this page.';
    }
  });

  function renderSlots() {
    const slot = (key, label, src, alt, i, cap) => `
      <div class="slot ${src && !alt.trim() ? 'missing' : ''}" ${i != null ? `draggable="true" data-gdrag="${i}"` : ''}>
        <div style="position:relative">${i != null ? '<span class="grip" aria-hidden="true" title="Drag to reorder" style="position:absolute;left:-2px;top:-2px;background:var(--surface);border-radius:4px">⋮⋮</span>' : ''}<img src="${esc(imgSrc(src))}" alt=""></div>
        <div>
          <label for="alt-${key}">${label} — ALT text ${src && !alt.trim() ? '<span style="color:var(--bad)">(missing)</span>' : ''}</label>
          <input id="alt-${key}" data-alt="${key}" value="${esc(alt)}" placeholder="${src ? 'Describe this image' : 'Upload an image first'}" ${src ? '' : 'disabled'}>
          <label for="cap-${key}" style="margin-top:var(--s2)">Caption (optional)</label>
          <input id="cap-${key}" data-cap="${key}" value="${esc(cap || '')}" placeholder="e.g. Close-up of the temple motif" ${src ? '' : 'disabled'}>
          <p class="help" style="word-break:break-all">${esc(src || 'No image')}</p>
        </div>
        <div class="acts">
          <button class="btn btn-sm" type="button" data-upload="${key}">${src ? 'Replace' : 'Upload'}</button>
          ${i != null ? `<button class="btn btn-sm" type="button" data-mkmain="${i}" title="Use this photo as the main (cover) photo">★ Make main</button>
            <button class="btn btn-sm" type="button" data-move="${i}:-1" ${i === 0 ? 'disabled' : ''} aria-label="Move gallery image ${i + 1} up">↑ Up</button>
            <button class="btn btn-sm" type="button" data-move="${i}:1" ${i === draft.gallery.length - 1 ? 'disabled' : ''} aria-label="Move gallery image ${i + 1} down">↓ Down</button>
            <button class="btn btn-sm btn-danger" type="button" data-remove="${i}">Remove</button>` : ''}
        </div>
      </div>`;
    $('#slots').innerHTML =
      slot('image', 'Main photo (cover)', draft.image, draft.imageAlt || '', null, draft.imageCaption) +
      slot('hoverImage', 'Hover photo (product cards)', draft.hoverImage, draft.hoverImageAlt || '', null, draft.hoverImageCaption) +
      draft.gallery.map((src, i) => slot('gallery.' + i, 'Gallery ' + (i + 1), src, draft.galleryAlt[i] || '', i, draft.galleryCaption[i])).join('');
    if (baseline) onEdit();
  }

  function setCaption(key, val) {
    if (key === 'image') draft.imageCaption = val;
    else if (key === 'hoverImage') draft.hoverImageCaption = val;
    else draft.galleryCaption[Number(key.split('.')[1])] = val;
  }
  // Move gallery photo `from` to position `to`, keeping its ALT text and caption with it
  function moveGallery(from, to) {
    if (from === to || to < 0 || to >= draft.gallery.length) return;
    [draft.gallery, draft.galleryAlt, draft.galleryCaption].forEach((arr) => { const [x] = arr.splice(from, 1); arr.splice(to, 0, x); });
    renderSlots();
  }
  function setAlt(key, val) {
    if (key === 'image') draft.imageAlt = val;
    else if (key === 'hoverImage') draft.hoverImageAlt = val;
    else draft.galleryAlt[Number(key.split('.')[1])] = val;
  }

  // Resize to max 1600px and convert to WebP before committing
  // width480: the small copy for cards (images/w480/, read by app.js srcsetAttr)
  function optimise(file, width480) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const scale = width480 ? Math.min(1, 480 / img.naturalWidth) : Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * scale);
        c.height = Math.round(img.naturalHeight * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not convert this image.'))), 'image/webp', 0.85);
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('This file is not an image the browser can read.')); };
      img.src = url;
    });
  }

  // Optimise, commit to images/, keep a local copy for previews until the site rebuilds; returns the repo path
  const IMAGE_TYPES = /^image\/(jpeg|png|webp|avif)$/;
  async function uploadImageFile(file, prefix) {
    if (!IMAGE_TYPES.test(file.type)) throw new Error('Use a JPG, PNG, WebP or AVIF image.');
    if (file.size > 25 * 1024 * 1024) throw new Error('Image is larger than 25 MB. Please use a smaller file.');
    const blob = await optimise(file);
    const small = await optimise(file, true);
    const toB64 = (bl) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.readAsDataURL(bl); });
    const base = L.slugify(file.name.replace(/\.[^.]+$/, '')) || 'image';
    const name = `${L.slugify(prefix) || 'site'}-${base}-${Date.now().toString(36)}.webp`;
    const path = `images/${name}`;
    await putFile(path, await toB64(blob), null, `admin: upload image ${path}`);
    await putFile(`images/w480/${name}`, await toB64(small), null, `admin: upload image ${path} (480px copy)`);
    state.previews[path] = URL.createObjectURL(blob);
    state.media = null; // media list is stale now
    toast(`Uploaded (${Math.round(file.size / 1024)} KB → ${Math.round(blob.size / 1024)} KB WebP).`);
    return path;
  }

  // Video and music files go to media/ unchanged (no conversion); small files only, they are served from the repo
  const MEDIA_TYPES = { video: /^video\/(mp4|webm)$/, audio: /^audio\/(mpeg|mp3|mp4|x-m4a|ogg|wav|x-wav)$/ };
  async function uploadMediaFile(file, kind) {
    if (!MEDIA_TYPES[kind].test(file.type)) throw new Error(kind === 'video' ? 'Use an MP4 or WebM video.' : 'Use an MP3, M4A, OGG or WAV file.');
    if (file.size > 15 * 1024 * 1024) throw new Error('File is larger than 15 MB. Please use a shorter or smaller file (for long videos use a YouTube link).');
    const b64 = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.readAsDataURL(file); });
    const ext = (file.name.match(/\.(mp4|webm|mp3|m4a|ogg|wav)$/i) || [, kind === 'video' ? 'mp4' : 'mp3'])[1].toLowerCase();
    const path = `media/${L.slugify(file.name.replace(/\.[^.]+$/, '')) || kind}-${Date.now().toString(36)}.${ext}`;
    await putFile(path, b64, null, `admin: upload ${kind} ${path}`);
    toast(`Uploaded ${Math.round(file.size / 1024)} KB. It plays on the website after the next publish (about a minute).`);
    return path;
  }
  function cmUploadMedia(kind, done) {
    const input = document.createElement('input'); input.type = 'file';
    input.accept = kind === 'video' ? 'video/mp4,video/webm' : 'audio/mpeg,audio/mp4,audio/x-m4a,audio/ogg,audio/wav';
    input.addEventListener('change', () => { const f = input.files[0]; if (f) busy(null, async () => done(await uploadMediaFile(f, kind))); });
    input.click();
  }
  let uploadKey = null;
  async function upload(file) {
    const path = await uploadImageFile(file, draft.name || 'product');
    if (uploadKey === 'image') draft.image = path;
    else if (uploadKey === 'hoverImage') draft.hoverImage = path;
    else if (uploadKey === 'new') { draft.gallery.push(path); draft.galleryAlt.push(''); }
    else draft.gallery[Number(uploadKey.split('.')[1])] = path;
    renderSlots();
  }

  function readForm() {
    const p = { ...draft };
    view.querySelectorAll('[data-f]').forEach((el) => {
      const k = el.dataset.f;
      if (el.type === 'checkbox') p[k] = el.checked;
      else if (el.type === 'number') p[k] = el.value === '' ? null : Number(el.value);
      else p[k] = el.value.trim();
    });
    if (p.compareAtPrice == null || p.compareAtPrice === 0) { delete p.compareAtPrice; delete p.discountPercent; }
    else p.discountPercent = Math.round((1 - p.price / p.compareAtPrice) * 100);
    p.specifications = $('#f-specs').value.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
      const i = l.indexOf(':');
      return i > 0 ? { label: l.slice(0, i).trim(), value: l.slice(i + 1).trim() } : { label: l, value: '' };
    });
    const lines = (sel) => ($(sel) ? $(sel).value.split('\n').map((l) => l.trim()).filter(Boolean) : []);
    const csv = (sel) => ($(sel) ? $(sel).value.split(',').map((x) => x.trim()).filter(Boolean) : []);
    p.tags = csv('#f-tags'); p.related = csv('#f-related');
    p.offers = [...view.querySelectorAll('[data-poffer]')].filter((el) => el.checked).map((el) => el.dataset.poffer);
    if (!p.offers.length) delete p.offers;
    p.collections = [...view.querySelectorAll('[data-pcol]')].filter((el) => el.checked).map((el) => el.dataset.pcol)
      .concat((draft.collections || []).filter((slug) => !state.collections.some((c) => c.slug === slug))); // older tag-style collections stay
    p.variants = lines('#f-variants').map((l) => { const [label, sku, price, qty] = l.split('|').map((x) => x.trim()); return { label, sku: sku || undefined, price: price ? Number(price) : undefined, stockQty: qty ? Number(qty) : undefined }; });
    p.faqs = lines('#f-faqs').map((l) => { const i = l.indexOf('|'); return i > 0 ? { q: l.slice(0, i).trim(), a: l.slice(i + 1).trim() } : { q: l, a: '' }; });
    ['tags', 'related', 'variants', 'faqs'].forEach((k) => { if (!p[k].length) delete p[k]; });
    ['store', 'subcategory', 'grossWeight', 'netWeight', 'stoneWeight', 'hallmark', 'careText', 'shippingText', 'returnsText', 'canonical', 'ogImage', 'stockQty', 'lowStockAt', 'taxRate', 'makingCharges', 'stoneCharges'].forEach((k) => { if (p[k] === '' || p[k] == null) delete p[k]; });
    ['isFeatured', 'isBestseller', 'noindex'].forEach((k) => { if (!p[k]) delete p[k]; });
    p.galleryAlt = p.gallery.map((_, i) => p.galleryAlt[i] || '');
    p.galleryCaption = p.gallery.map((_, i) => (p.galleryCaption || [])[i] || '');
    if (!p.galleryCaption.some(Boolean)) delete p.galleryCaption;
    ['imageCaption', 'hoverImageCaption'].forEach((k) => { if (!p[k]) delete p[k]; });
    ['imageAlt', 'hoverImageAlt', 'compareAtPrice', 'badge', 'tag', 'seoTitle', 'seoDescription'].forEach((k) => { if (p[k] === '' || p[k] == null) delete p[k]; });
    if (!p.galleryAlt.some(Boolean)) delete p.galleryAlt;
    return p;
  }

  // status: 'draft' keeps it off the website, 'published' shows it
  async function saveProduct(btn, status) {
    const p = readForm();
    p.status = status;
    const idx = editingId ? state.products.findIndex((x) => x.id === editingId) : -1;
    const others = state.products.filter((_, i) => i !== idx);
    const errs = L.validateProduct(p, others).concat(L.collectionErrors(p, state.collections));
    if ((p.variants || []).some((v) => !v.label || (v.price != null && !(v.price >= 0)) || (v.stockQty != null && !(v.stockQty >= 0)))) errs.push('Each variant needs a name; price and stock must be numbers of 0 or more.');
    p.updatedAt = new Date().toISOString();
    const box = $('#errs');
    box.innerHTML = errs.map(esc).join('<br>');
    box.classList.toggle('hidden', !errs.length);
    if (errs.length) { box.scrollIntoView({ block: 'nearest' }); return; }
    const orig = idx >= 0 ? state.products[idx] : null;
    if (orig && orig.handle !== p.handle && !confirm(`Change the URL slug from "${orig.handle}" to "${p.handle}"? Links already shared to the old URL will stop opening this product.`)) return;
    await busy(btn, async () => {
      await loadProducts(); // get the latest file so we never overwrite someone else's change
      const list = state.products.slice();
      const at = editingId ? list.findIndex((x) => x.id === editingId) : -1;
      if (editingId && at < 0) throw new Error('This product was deleted elsewhere. Nothing was saved.');
      if (at >= 0) list[at] = p; else list.push(p);
      await saveProducts(list, `admin: ${status === 'draft' ? 'save draft' : 'publish'} product ${p.id} (${p.name})`);
      toast(status === 'draft' ? 'Saved as draft. It stays hidden from the website.' : 'Published. Live on the website in about a minute.');
      editorDirty = false;
      show('editor', p.id);
    });
  }

  async function deleteProduct(btn) {
    if (!confirm(`Delete "${draft.name}" from the website? Only a developer can restore it later.`)) return;
    await busy(btn, async () => {
      await loadProducts();
      const list = state.products.filter((x) => x.id !== editingId);
      await saveProducts(list, `admin: delete product ${editingId}`);
      editorDirty = false;
      toast('Product deleted.');
      show('products');
    });
  }

  // ----- homepage SEO -----
  const SEO_FIELDS = [
    ['title', 'SEO title', 60], ['description', 'Meta description', 160, true], ['canonical', 'Canonical URL'],
    ['ogTitle', 'Open Graph title', 60], ['ogDescription', 'Open Graph description', 200, true], ['ogImage', 'Open Graph image URL'], ['ogUrl', 'Open Graph URL'],
    ['twitterCard', 'Twitter/X card type (summary_large_image)'], ['twitterTitle', 'Twitter/X title', 70], ['twitterDescription', 'Twitter/X description', 200, true], ['twitterImage', 'Twitter/X image URL']
  ];
  // ----- Offers: discount codes in data/coupons.json (the order server reads this file to price the cart) -----
  const checkCoupons = (rows) => {
    const seen = new Set();
    rows.forEach((r, i) => {
      const at = `Row ${i + 1}: `;
      if (!/^[A-Z0-9]{3,20}$/.test(r.code)) throw new Error(at + 'the code must be 3 to 20 capital letters or numbers, with no spaces.');
      if (seen.has(r.code)) throw new Error(at + `the code ${r.code} is used twice.`);
      seen.add(r.code);
      if (!(r.value > 0)) throw new Error(at + 'the discount must be more than 0.');
      if (r.type === 'percent' && r.value > 90) throw new Error(at + 'a percentage discount can be at most 90%.');
    });
  };
  VIEWS.offers = async () => {
    const f = await getFile('data/coupons.json');
    let sha = f.sha;
    const rows = Object.values(JSON.parse(f.text || '{}')).map((c) => ({ code: c.code, type: c.discountPercent ? 'percent' : 'flat', value: c.discountPercent || c.flatDiscountINR || 0, description: c.description || '' }));
    const draw = () => {
      $('#cp-rows').innerHTML = rows.map((r, i) => `<tr>
        <td><input data-cp="${i}:code" value="${esc(r.code)}" aria-label="Code" style="text-transform:uppercase;max-width:150px"></td>
        <td><select data-cp="${i}:type" aria-label="Discount type"><option value="percent" ${r.type === 'percent' ? 'selected' : ''}>% off</option><option value="flat" ${r.type === 'flat' ? 'selected' : ''}>₹ off</option></select></td>
        <td><input data-cp="${i}:value" type="number" min="1" value="${esc(r.value)}" aria-label="Discount" style="max-width:100px"></td>
        <td><input data-cp="${i}:description" value="${esc(r.description)}" aria-label="Description"></td>
        <td class="muted small">${(() => { const n = (state.products || []).filter((p) => (p.offers || []).includes(r.code)).length; return n ? n + ' product(s)' : 'Whole cart'; })()}</td>
        <td><button class="btn btn-sm btn-danger" data-cp-del="${i}">Delete</button></td></tr>`).join('') || '<tr><td colspan="6" class="muted">No discount codes. Add one below.</td></tr>';
    };
    view.innerHTML = `
      <div class="page-head"><div><h1>Offers</h1><p>Discount codes customers type at checkout. Saving updates the website; the checkout uses the new codes in a few minutes.</p></div>
        <button class="btn btn-primary" id="cp-save">Save offers</button></div>
      <div class="table-wrap"><table><thead><tr><th>Code</th><th>Type</th><th>Discount</th><th>Description</th><th>Works on</th><th></th></tr></thead><tbody id="cp-rows"></tbody></table></div>
      <p style="margin-top:12px"><button class="btn" id="cp-add">+ Add discount code</button></p>
      <p class="help">To put products in a code, open the product: Store, collections &amp; offers tab, Offers. A code with no products works on the whole cart. To show an offer on the website, edit the announcement bar or add a banner in Design Studio.</p>`;
    draw();
    $('#cp-rows').addEventListener('input', (e) => {
      const k = e.target.dataset.cp; if (!k) return;
      const [i, field] = k.split(':');
      rows[i][field] = field === 'value' ? Number(e.target.value) : field === 'code' ? e.target.value.trim().toUpperCase() : e.target.value;
    });
    $('#cp-rows').addEventListener('click', (e) => {
      const d = e.target.closest('[data-cp-del]'); if (!d) return;
      if (confirm(`Delete the code ${rows[d.dataset.cpDel].code || ''}?`)) { rows.splice(Number(d.dataset.cpDel), 1); draw(); }
    });
    $('#cp-add').addEventListener('click', () => { rows.push({ code: '', type: 'percent', value: 10, description: '' }); draw(); });
    $('#cp-save').addEventListener('click', (e) => busy(e.currentTarget, async () => {
      checkCoupons(rows);
      const out = {};
      rows.forEach((r) => { out[r.code] = Object.assign({ code: r.code }, r.type === 'percent' ? { discountPercent: r.value } : { flatDiscountINR: r.value }, { description: r.description }); });
      sha = await putFile('data/coupons.json', L.toB64(JSON.stringify(out, null, 2) + '\n'), sha, `admin: update offers (${rows.length} codes)`);
      state.coupons = null;
      toast('Offers saved.');
    }));
  };

  // ----- blog: articles are Markdown files in content/blog/ (read by scripts/build_blog.js, which GitHub Actions runs after every save) -----
  const BLOG_DIR = 'content/blog';
  const BLOG_REQUIRED = { title: 'Title', slug: 'URL slug', excerpt: 'Short summary', date: 'Date', author: 'Author', category: 'Category', coverImage: 'Cover image' };
  // same rules as parseFrontmatter in scripts/build_blog.js
  const parsePost = (text) => {
    const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
    const data = {};
    if (!m) return { data, body: text };
    m[1].split(/\r?\n/).forEach((line) => {
      const kv = /^([A-Za-z][\w]*):\s*(.*)$/.exec(line.trim()); if (!kv) return;
      let v = kv[2].trim();
      if (/^\[.*\]$/.test(v)) v = v.slice(1, -1).split(',').map((x) => x.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
      else if (v === 'true' || v === 'false') v = v === 'true';
      else v = v.replace(/^["']|["']$/g, '');
      data[kv[1]] = v;
    });
    return { data, body: m[2] };
  };
  const oneLine = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  const writePost = (d, body) => '---\n' + ['title', 'slug', 'excerpt', 'date', 'updated', 'author', 'authorAvatar', 'authorBio', 'category', 'tags', 'coverImage', 'coverAlt', 'seoTitle', 'seoDescription', 'keywords', 'featured', 'draft']
    .filter((k) => d[k] !== undefined && d[k] !== '')
    .map((k) => `${k}: ${Array.isArray(d[k]) ? '[' + d[k].map((t) => oneLine(t).replace(/,/g, ' ')).join(', ') + ']' : typeof d[k] === 'boolean' ? d[k] : oneLine(d[k])}`).join('\n') + '\n---\n\n' + String(body || '').trim() + '\n';
  async function loadPosts() {
    const list = await gh(`/repos/${REPO}/contents/${BLOG_DIR}?ref=${BRANCH}`).catch((e) => { if (e.status === 404) return []; throw e; });
    const files = list.filter((f) => f.type === 'file' && /\.md$/i.test(f.name) && !/^readme/i.test(f.name));
    state.posts = await Promise.all(files.map(async (f) => { const x = await getFile(f.path); return Object.assign({ path: f.path, sha: x.sha }, parsePost(x.text)); }));
    state.posts.sort((a, b) => String(b.data.date || '').localeCompare(String(a.data.date || '')));
  }
  const postState = (d) => (d.draft === true ? 'Draft' : String(d.date || '') > new Date().toISOString().slice(0, 10) ? 'Scheduled' : 'Published');

  VIEWS.blog = async () => {
    await loadPosts();
    view.innerHTML = `<div id="bx">
      <div class="page-head"><div><h1>Blog</h1><p>Write, edit and publish articles. A saved article is live on <a href="${SITE}/blog/" target="_blank" rel="noopener">/blog/</a> in about 2 minutes.</p></div>
        <button class="btn btn-primary" data-pnew>+ New article</button></div>
      <div class="table-wrap"><table><thead><tr><th style="width:72px"></th><th>Title</th><th>Category</th><th>Date</th><th>Status</th><th>Page</th></tr></thead><tbody>
      ${state.posts.map((p) => `<tr class="row" data-pedit="${esc(p.path)}" tabindex="0"><td>${p.data.coverImage ? `<img class="thumb" src="${esc(imgSrc(p.data.coverImage))}" alt="">` : ''}</td>
        <td><b>${esc(p.data.title || p.path)}</b></td><td>${esc(p.data.category || '')}</td><td>${esc(p.data.date || '')}</td>
        <td><span class="pill ${postState(p.data) === 'Published' ? 'published' : 'draft'}">${postState(p.data)}</span></td>
        <td>${p.data.slug ? `<a href="${SITE}/blog/${esc(p.data.slug)}/" target="_blank" rel="noopener">Open ↗</a>` : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">No articles yet.</td></tr>'}
      </tbody></table></div></div>`;
    $('#bx').addEventListener('click', (e) => {
      if (e.target.closest('[data-pnew]')) return show('post', null);
      const r = e.target.closest('[data-pedit]'); if (r && !e.target.closest('a')) show('post', r.dataset.pedit);
    });
  };

  VIEWS.post = async (path) => {
    if (!state.posts) await loadPosts();
    const orig = path ? state.posts.find((p) => p.path === path) : null;
    if (path && !orig) throw new Error('Article not found.');
    const d = orig ? Object.assign({}, orig.data) : { date: new Date().toISOString().slice(0, 10), author: 'House of Jewelux Atelier', draft: true };
    const f = (k, l, extra = '') => `<div><label for="p-${k}">${l}</label><input id="p-${k}" data-p="${k}" value="${esc(Array.isArray(d[k]) ? d[k].join(', ') : d[k] == null ? '' : d[k])}" ${extra}></div>`;
    const cats = [...new Set(state.posts.map((p) => p.data.category).filter(Boolean))];
    view.innerHTML = `<div id="px">
      <p><a href="#" data-go="blog">← Blog</a></p>
      <div class="page-head"><div><h1>${orig ? esc(d.title) : 'New article'}</h1>${orig && d.slug ? `<p><a href="${SITE}/blog/${esc(d.slug)}/" target="_blank" rel="noopener">${SITE}/blog/${esc(d.slug)}/ ↗</a></p>` : ''}</div>
        <div class="row-flex">${orig ? '<button class="btn btn-danger" data-px="delete">Delete article</button>' : ''}<button class="btn btn-primary" data-px="save">Save</button></div></div>
      <div id="p-errs" class="errors hidden" role="alert"></div>
      <div class="panel"><h3>Article</h3><div class="grid2">
        <div class="full">${f('title', 'Title')}</div>
        <div><label for="p-slug">URL slug</label><div class="row-flex" style="flex-wrap:nowrap"><input id="p-slug" data-p="slug" value="${esc(d.slug || '')}" ${orig ? 'readonly' : ''}><button class="btn btn-sm" type="button" data-px="slug" ${orig ? 'disabled' : ''}>From title</button></div><p class="help">${orig ? 'Fixed once created, so shared links keep working.' : 'Lowercase letters, numbers and dashes.'}</p></div>
        <div><label for="p-status">Status</label><select id="p-status"><option value="published" ${d.draft === true ? '' : 'selected'}>Published</option><option value="draft" ${d.draft === true ? 'selected' : ''}>Draft (hidden)</option></select><p class="help">A published article with a future date goes live on that day.</p></div>
        ${f('date', 'Date', 'type="date"')}
        <div><label for="p-category">Category</label><input id="p-category" data-p="category" list="p-cats" value="${esc(d.category || '')}"><datalist id="p-cats">${cats.map((c) => `<option value="${esc(c)}">`).join('')}</datalist></div>
        ${f('tags', 'Tags (comma separated)')}
        ${f('author', 'Author')}
        <div class="full"><label for="p-excerpt">Short summary (shown on the blog list and in Google)</label><textarea id="p-excerpt" data-p="excerpt" rows="2">${esc(d.excerpt || '')}</textarea></div>
        <div><label for="p-coverImage">Cover image</label><div class="row-flex" style="flex-wrap:nowrap"><input id="p-coverImage" data-p="coverImage" value="${esc(d.coverImage || '')}" placeholder="images/…"><button class="btn btn-sm" type="button" data-px="pick">Choose</button><button class="btn btn-sm" type="button" data-px="upcover">Upload</button></div></div>
        ${f('coverAlt', 'Cover ALT text (what the photo shows)')}
        <label class="check"><input type="checkbox" data-p="featured" ${d.featured === true ? 'checked' : ''}> Featured (top of the blog page)</label>
      </div></div>
      <div class="panel"><h3>Text</h3>
        <p class="help">Write in Markdown: <code>## Heading</code>, <code>**bold**</code>, <code>*italic*</code>, <code>- list item</code>, <code>[link text](/silver-jewellery/)</code>. A blank line starts a new paragraph.</p>
        <div class="row-flex" style="margin-bottom:var(--s3)"><button class="btn btn-sm" type="button" data-px="upbody">+ Insert photo</button></div>
        <textarea id="p-body" rows="22" style="width:100%;font-family:ui-monospace,monospace">${esc(orig ? orig.body.trim() : '')}</textarea></div>
      <div class="panel"><h3>Google (SEO)</h3><p class="help">How this article shows in Google search. Leave empty to use the title, short summary and tags.</p><div class="grid2">
        <div class="full"><label for="p-seoTitle">SEO title <span class="muted small" data-count="seoTitle"></span></label><input id="p-seoTitle" data-p="seoTitle" value="${esc(d.seoTitle || '')}" placeholder="${esc((d.title || 'Article title') + ' | House of Jewelux Blog')}"><p class="help">Best under 60 characters.</p></div>
        <div class="full"><label for="p-seoDescription">SEO description <span class="muted small" data-count="seoDescription"></span></label><textarea id="p-seoDescription" data-p="seoDescription" rows="3" placeholder="${esc(d.excerpt || 'Uses the short summary')}">${esc(d.seoDescription || '')}</textarea><p class="help">Best 120 to 160 characters.</p></div>
        <div class="full">${f('keywords', 'Keywords (comma separated)')}<p class="help">Leave empty to use the tags.</p></div>
      </div></div>
      <input id="p-file" type="file" accept="image/*" class="hidden"></div>`;
    let upTarget = null;
    // live character count, red past Google's usual cut-off (60 for the title, 160 for the description)
    const count = () => [['seoTitle', 60], ['seoDescription', 160]].forEach(([k, max]) => { const n = $('#p-' + k).value.trim().length; const c = view.querySelector(`[data-count="${k}"]`); c.textContent = n ? `${n} characters` : ''; c.style.color = n > max ? 'var(--danger, #c0392b)' : ''; });
    count(); view.addEventListener('input', (e) => { if (/^p-seo/.test(e.target.id)) count(); });
    const read = () => {
      const x = Object.assign({}, d);
      view.querySelectorAll('[data-p]').forEach((el) => { const k = el.dataset.p; x[k] = el.type === 'checkbox' ? el.checked : el.value.trim(); });
      ['tags', 'keywords'].forEach((k) => { x[k] = x[k] ? x[k].split(',').map((t) => t.trim()).filter(Boolean) : []; if (!x[k].length) delete x[k]; });
      x.draft = $('#p-status').value === 'draft';
      x.slug = L.slugify(x.slug || '');
      return x;
    };
    const root = $('#px');
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-px]'); if (!b) return;
      const a = b.dataset.px;
      if (a === 'slug') { $('#p-slug').value = L.slugify($('#p-title').value); return; }
      if (a === 'pick') return pickImg((p) => { $('#p-coverImage').value = p; $('#picker') && $('#picker').remove(); });
      if (a === 'upcover' || a === 'upbody') { upTarget = a; return $('#p-file').click(); }
      if (a === 'save') return busy(b, async () => {
        const x = read(); const body = $('#p-body').value;
        const errs = Object.keys(BLOG_REQUIRED).filter((k) => !x[k]).map((k) => BLOG_REQUIRED[k] + ' is required.');
        if (x.date && !/^\d{4}-\d{2}-\d{2}$/.test(x.date)) errs.push('Date must be a full date.');
        if (!body.trim()) errs.push('The article text is empty.');
        await loadPosts();
        if (state.posts.some((p) => p.data.slug && L.slugify(p.data.slug) === x.slug && (!orig || p.path !== orig.path))) errs.push('Another article already uses the slug ' + x.slug + '.');
        $('#p-errs').innerHTML = errs.map(esc).join('<br>'); $('#p-errs').classList.toggle('hidden', !errs.length);
        if (errs.length) return;
        if (orig) x.updated = new Date().toISOString().slice(0, 10);
        const file = orig ? orig.path : `${BLOG_DIR}/${x.date}-${x.slug}.md`;
        const cur = state.posts.find((p) => p.path === file);
        await putFile(file, L.toB64(writePost(x, body)), cur ? cur.sha : null, `admin: ${orig ? 'update' : 'add'} blog article ${x.slug}`);
        state.posts = null;
        toast(x.draft ? 'Saved as a draft (not on the website).' : 'Saved. The article is live in about 2 minutes.');
        show('post', file);
      });
      if (a === 'delete') return busy(b, async () => {
        if (!confirm(`Delete the article "${d.title}"? Its page goes away. This cannot be undone here.`)) return;
        await gh(`/repos/${REPO}/contents/${orig.path}`, { method: 'DELETE', body: JSON.stringify({ message: `admin: delete blog article ${d.slug}`, sha: orig.sha, branch: BRANCH }) });
        state.posts = null;
        toast('Article deleted. Its page goes away in about 2 minutes.');
        show('blog');
      });
    });
    $('#p-file').addEventListener('change', (e) => { const file = e.target.files[0]; e.target.value = ''; if (file) busy(null, async () => {
      const p = await uploadImageFile(file, 'blog');
      if (upTarget === 'upcover') $('#p-coverImage').value = p;
      else { const t = $('#p-body'); const at = t.selectionStart || t.value.length; t.value = t.value.slice(0, at) + `\n\n![Describe the photo](/${p})\n\n` + t.value.slice(at); }
    }); });
  };

  VIEWS.seo = async () => {
    await loadHtml();
    const m = L.readHeadMeta(state.html);
    view.innerHTML = `
      <h1>Homepage SEO</h1>
      <p class="muted small">These tags are in <code>index.html</code>. The whole site is one page, so they apply to every URL Google sees.</p>
      <div class="panel"><h3>Google preview</h3><div class="snippet"><div class="u">houseofjewelux.com</div><div class="t" id="sn-t"></div><div class="d" id="sn-d"></div></div></div>
      <div class="panel"><div class="grid2">
        ${SEO_FIELDS.map(([k, l, max, area]) => `<div class="${area || k === 'title' ? 'full' : ''}"><label for="s-${k}">${l} ${max ? `<span class="count" data-count="${k}" data-max="${max}"></span>` : ''}</label>
          ${area ? `<textarea id="s-${k}" data-s="${k}" rows="3">${esc(m[k])}</textarea>` : `<input id="s-${k}" data-s="${k}" value="${esc(m[k])}">`}</div>`).join('')}
        <div class="full"><label class="check"><input type="checkbox" id="s-noindex" ${/noindex/i.test(m.robots) ? 'checked' : ''}> Hide the whole website from Google (noindex)</label></div>
      </div></div>
      <div class="savebar"><button class="btn btn-primary" data-action="save-seo">Save SEO</button></div>`;
    const upd = () => {
      view.querySelectorAll('[data-count]').forEach((c) => {
        const n = $('#s-' + c.dataset.count).value.trim().length;
        c.textContent = n + ' / ' + c.dataset.max;
        c.classList.toggle('over', n > Number(c.dataset.max));
      });
      $('#sn-t').textContent = $('#s-title').value || '(missing title)';
      $('#sn-d').textContent = $('#s-description').value || '(missing description)';
    };
    view.addEventListener('input', upd);
    upd();
  };

  async function saveSeo(btn) {
    const m = {};
    view.querySelectorAll('[data-s]').forEach((el) => { m[el.dataset.s] = el.value.trim(); });
    const noindex = $('#s-noindex').checked;
    if (noindex && !confirm('Hide the entire website from Google? Your pages will disappear from search results until you turn this off.')) return;
    m.robots = noindex ? 'noindex, nofollow' : '';
    await busy(btn, async () => {
      await loadHtml();
      const html = L.writeHeadMeta(state.html, m);
      if (html === state.html) { toast('Nothing changed.'); return; }
      state.htmlSha = await putFile('index.html', L.toB64(html), state.htmlSha, 'admin: update homepage SEO tags');
      state.html = html;
      toast('SEO saved. Live in about a minute.');
    });
  }

  // ----- audit -----
  VIEWS.audit = async () => {
    await loadHtml();
    const issues = [...L.auditHead(L.readHeadMeta(state.html)), ...L.auditProducts(state.products)];
    const rank = { high: 0, medium: 1, low: 2 };
    issues.sort((a, b) => rank[a.severity] - rank[b.severity]);
    view.innerHTML = `
      <h1>SEO audit</h1>
      <p class="muted">${issues.length} issue${issues.length === 1 ? '' : 's'} found in the homepage tags and ${state.products.length} products.</p>
      <div class="table-wrap"><table>
        <thead><tr><th>Severity</th><th>Where</th><th>Issue</th><th></th></tr></thead>
        <tbody>${issues.map((i) => `<tr>
          <td><span class="pill ${i.severity}">${i.severity}</span></td>
          <td>${esc(i.name)}</td><td>${esc(i.message)}</td>
          <td>${i.productId ? `<button class="btn" data-edit="${esc(i.productId)}">Fix</button>` : '<button class="btn" data-go="seo">Fix</button>'}</td>
        </tr>`).join('') || '<tr><td colspan="4">No issues found.</td></tr>'}</tbody>
      </table></div>`;
  };

  // ----- robots.txt -----
  VIEWS.robots = async () => {
    const f = await getFile('robots.txt');
    state.robots = f.text; state.robotsSha = f.sha;
    view.innerHTML = `
      <h1>robots.txt</h1>
      <p class="muted small">Tells search engines which paths they may crawl.</p>
      <textarea id="robots" rows="14" style="font-family:ui-monospace,monospace" aria-label="robots.txt">${esc(f.text)}</textarea>
      <div class="savebar"><button class="btn btn-primary" data-action="save-robots">Save robots.txt</button></div>`;
  };

  async function saveRobots(btn) {
    const text = $('#robots').value.replace(/\r\n/g, '\n');
    if (/^\s*disallow:\s*\/\s*$/im.test(text) && !confirm('"Disallow: /" blocks Google from the whole website. Save anyway?')) return;
    await busy(btn, async () => {
      state.robotsSha = await putFile('robots.txt', L.toB64(text.endsWith('\n') ? text : text + '\n'), state.robotsSha, 'admin: update robots.txt');
      toast('robots.txt saved.');
    });
  }

  // =====================================================================
  // WEBSITE DESIGN STUDIO  (Page -> Section -> Element)
  // Published: data/content.json, read by app.js on every page.
  // Drafts stay in this browser (the repository is public) until "Publish".
  // Page keys: a route ("about"), a template ("tpl:collections", "tpl:products") or "*" (header/footer on every page).
  // =====================================================================
  const DRAFT_KEY = 'hj_content_draft';
  const SAFE_HREF = /^(#|\/(?!\/)|https:\/\/|mailto:|tel:)/i;
  const SWATCHES = ['#1A120B', '#6A1E33', '#6A1E33', '#C56B82', '#FFF3F5', '#6C757D', '#FFFFFF'];
  const GLOBAL_NAMES = { '.announcement-bar': 'Announcement bar', '.site-header': 'Header', '.site-footer': 'Footer', '.mobile-bottom-nav': 'Mobile bottom nav' };
  const POLICIES = [['shipping', 'Shipping policy'], ['returns', 'Return & refund policy'], ['exchange', 'Exchange policy'], ['cancellation', 'Cancellation policy'],
    ['privacy', 'Privacy policy'], ['terms', 'Terms & conditions'], ['cookies', 'Cookie policy'], ['care-guide', 'Jewellery care guide'], ['size-guide', 'Size guide'], ['warranty', 'Warranty']];
  // Store pages keep the trailing slash: that is the route the live /silver-jewellery/ address gives, so saved edits match
  const STATIC_PAGES = [['home', 'Home page'], ['silver-jewellery/', 'Silver store'], ['gold-jewellery/', 'Gold store'], ['collections/all', 'All jewellery (old shop page)'], ['whats-new', 'New arrivals'], ['about', 'About us'], ['craftsmanship', 'Craftsmanship'],
    ['contact', 'Contact us'], ['faq', 'FAQ'], ...POLICIES, ['cart', 'Cart'], ['checkout', 'Checkout'], ['wishlist', 'Wishlist'], ['account', 'My account']];
  const ICON = {
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>', bag: '<path d="M5 8h14l-1 13H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>', gem: '<path d="M6 3h12l3 6-9 12L3 9z"/><path d="M3 9h18"/>', book: '<path d="M4 4h7v16H4zM13 4h7v16h-7z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>', news: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10M7 12h10M7 16h6"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>', card: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7M12 17h.01"/>', doc: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>',
    star: '<path d="M12 3l2.7 5.6 6.3.9-4.5 4.4 1 6.1L12 17l-5.5 3 1-6.1L3 9.5l6.3-.9z"/>', header: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/>',
    footer: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 15h18"/>', bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    palette: '<circle cx="12" cy="12" r="9"/><circle cx="8" cy="10" r="1.2"/><circle cx="12" cy="7.5" r="1.2"/><circle cx="16" cy="10" r="1.2"/>', box: '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>'
  };
  const svg = (k) => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">${ICON[k]}</svg>`;
  const SECTION_TYPES = [['text', 'Rich text', 'Heading, paragraph and button'], ['banner', 'Promotional banner', 'Image, heading, text and button'],
    ['split', 'Image with text', 'Image beside a heading and text'], ['image', 'Full-width image', 'One large image'], ['cta', 'Call to action', 'Heading, text and a button on a colour'],
    ['divider', 'Divider', 'A thin gold line'], ['spacer', 'Spacer', 'Empty space']];
  // Site design tokens that Global Design Settings may change (all exist in style.css :root)
  const DESIGN = [
    ['Brand colours', [['Darkest (text, footer)', ['--color-charcoal', '--color-subtle-charcoal', '--color-cacao-deep', '--color-text-primary'], '#1C1417'],
      ['Deep brown', ['--color-deep-heritage-brown', '--color-espresso', '--color-bronze-mahogany', '--color-text-secondary'], '#6A1E33'],
      ['Cognac', ['--color-muted-gold-dark', '--color-cognac-amber'], '#6A1E33'], ['Gold', ['--color-muted-gold', '--color-gold', '--color-antique-gold', '--color-text-gold'], '#C56B82'],
      ['Beige canvas', ['--color-champagne-beige', '--color-warm-stone', '--color-warm-ivory'], '#FFF3F5'], ['Stone grey', ['--color-stone-muted', '--color-taupe'], '#6C757D']]],
    ['Card surfaces', [['Card background', ['--color-soft-offwhite', '--color-card-canvas'], '#FFFFFF'], ['Inset / showcase', ['--color-card-inset'], '#FFF3F5']]],
    ['Text sizes', [['Small text', ['--font-size-sm'], '0.875rem'], ['Body text', ['--font-size-base'], '1rem'], ['Section headers', ['--font-size-xl'], '1.5rem'],
      ['Page headers', ['--font-size-2xl'], '2rem'], ['Hero titles', ['--font-size-3xl'], '2.5rem']]],
    ['Corners', [['Cards', ['--radius-pepite-card', '--radius-pepite-card-lg', '--radius-lg'], '16px'], ['Small elements', ['--radius-md'], '8px']]]
  ];
  const clone = (o) => JSON.parse(JSON.stringify(o == null ? null : o));

  const loadContent = async () => {
    try { const f = await getFile('data/content.json'); state.content = JSON.parse(f.text); state.contentSha = f.sha; }
    catch (e) { if (e.status !== 404) throw e; state.content = { pages: {} }; state.contentSha = null; }
    if (!state.content.pages) state.content.pages = {};
  };
  const readDraft = () => { try { const d = JSON.parse(localStorage.getItem(DRAFT_KEY)); return d && d.pages ? d : { pages: {} }; } catch (e) { return { pages: {} }; } };
  const writeDraft = (d) => localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
  // What the canvas shows: published content with this browser's drafts on top
  const effective = () => {
    const c = clone(state.content); const d = readDraft();
    Object.assign(c.pages, d.pages);
    if (d.design) c.design = d.design;
    if (d.library) c.library = d.library;
    return c;
  };
  const blankPage = () => ({ items: {}, sectionStyle: {}, style: {}, order: [], hidden: [], hideMobile: [], hideDesktop: [], custom: [], seo: {}, names: {}, locked: [], els: [], groups: [] });
  const isTemplate = (k) => String(k).startsWith('tpl:');
  const routeExists = (r) => r === '' || r === 'home' || STATIC_PAGES.some(([x]) => x === r) || /^collections\/[a-z0-9-]+$/.test(r) || /^p\/[a-z0-9-]+$/.test(r) ||
    (r.startsWith('products/') && state.products.some((p) => 'products/' + (p.handle || p.id) === r || 'products/' + p.id === r)) || ['appointment', 'track-order', 'gold', 'silver', 'diamond', 'gemstone'].includes(r);
  const linkProblem = (href) => {
    if (!href) return 'No destination';
    if (!SAFE_HREF.test(href)) return 'Not allowed: use #page, /path, https://, mailto: or tel:';
    if (href.startsWith('#') && href.length > 1 && !routeExists(href.slice(1).replace(/^\//, ''))) return 'Internal page not found';
    return '';
  };
  let categoriesCache = null;
  async function categories() {
    if (!categoriesCache) {
      try { const r = await fetch('/data/categories.json', { cache: 'no-cache' }); const j = await r.json(); categoriesCache = Array.isArray(j) ? j : j.categories || []; } catch (e) { categoriesCache = []; }
    }
    return categoriesCache;
  }
  const landingPages = () => { const e = effective(); return Object.keys(e.pages).filter((k) => k.startsWith('p/')).map((k) => ({ key: k, route: k, name: (e.pages[k].meta || {}).name || k })); };

  async function groups() {
    const cats = await categories();
    const pages = (list) => list.map(([route, name]) => ({ key: route, route, name }));
    const firstPost = await fetch('/data/blog.json', { cache: 'no-cache' }).then((r) => r.json()).then((j) => (j.posts[0] || {}).slug).catch(() => null);
    return [
      { id: 'home', icon: 'home', name: 'Home Page', desc: 'Hero, trust ribbon, three pillars, categories, reviews, consultation', pages: pages([['home', 'Home page']]) },
      { id: 'shop', icon: 'bag', name: 'Shopping Pages', desc: 'Silver and Gold stores: banner, category tiles, filters, product grid', pages: pages([['silver-jewellery/', 'Silver store'], ['gold-jewellery/', 'Gold store'], ['collections/all', 'All jewellery (old shop page)']]) },
      { id: 'category', icon: 'grid', name: 'Category Pages', desc: `One template for all ${cats.length} categories, or each category on its own`,
        pages: [{ key: 'tpl:collections', route: 'collections/' + ((cats[0] || {}).id || 'rings'), name: 'Category page template (all categories)', template: true },
          ...cats.map((c) => ({ key: 'collections/' + c.id, route: 'collections/' + c.id, name: c.name || c.id }))] },
      { id: 'collection', icon: 'layers', name: 'Collection Pages', desc: 'New arrivals', pages: pages([['whats-new', 'New arrivals']]) },
      { id: 'product', icon: 'gem', name: 'Product Pages', desc: 'Layout of every product page. Product text, prices and photos stay in Products.',
        pages: [{ key: 'tpl:products', route: 'products/' + ((state.products[0] || {}).handle || (state.products[0] || {}).id), name: 'Product page template (all products)', template: true }], products: true },
      { id: 'about', icon: 'book', name: 'About Us', desc: 'Brand story, craftsmanship, images', pages: pages([['about', 'About us'], ['craftsmanship', 'Craftsmanship']]) },
      { id: 'contact', icon: 'mail', name: 'Contact Us', desc: 'Contact details, form, buttons', pages: pages([['contact', 'Contact us']]) },
      { id: 'blog', icon: 'news', name: 'Blog Pages', desc: 'Blog list and article design', pages: [...pages([['blog', 'Blog (all articles)']]),
        ...(firstPost ? [{ key: 'tpl:blog', route: 'blog/' + firstPost, name: 'Article template (all blog posts)', template: true }] : [])],
        none: 'Write and edit the articles in Blog (left menu). Here you design the blog pages.' },
      { id: 'customer', icon: 'user', name: 'Customer Pages', desc: 'Account and wishlist', pages: pages([['account', 'My account'], ['wishlist', 'Wishlist']]) },
      { id: 'cart', icon: 'card', name: 'Cart & Checkout', desc: 'Bag and checkout. Payment logic is not editable.', pages: pages([['cart', 'Cart'], ['checkout', 'Checkout']]) },
      { id: 'faq', icon: 'help', name: 'FAQ Page', desc: 'Questions and answers', pages: pages([['faq', 'FAQ']]) },
      { id: 'policy', icon: 'doc', name: 'Policy Pages', desc: 'Shipping, returns, privacy, terms and more', pages: pages(POLICIES) },
      { id: 'landing', icon: 'star', name: 'Custom Landing Pages', desc: 'Your own pages for campaigns and festivals', pages: landingPages(), landing: true }
    ];
  }

  // ----- Studio home: page groups, global components, design, library -----
  VIEWS.studio = async () => {
    await loadContent();
    const G = await groups();
    const d = readDraft();
    const draftCount = Object.keys(d.pages).length + (d.design ? 1 : 0) + (d.library ? 1 : 0);
    const card = (attrs, icon, n, name, desc, extra = '') => `<button class="st-card" ${attrs}><span class="st-ico">${svg(icon)}</span>
      <span class="st-txt"><b>${n ? n + '. ' : ''}${esc(name)}</b><span>${esc(desc)}</span></span>${extra}<span class="st-chev" aria-hidden="true">›</span></button>`;
    view.innerHTML = `
      <div class="page-head"><div><h1>Website Design Studio</h1><p>Open a page, pick a section, then click any text or image to change it. Nothing goes live until you publish.</p></div>
        ${draftCount ? `<span class="pill dirty">${draftCount} unpublished draft${draftCount > 1 ? 's' : ''} in this browser</span>` : ''}</div>
      <h3 class="st-h">Website pages</h3>
      <div class="st-list">${G.map((g, i) => card(`data-group="${g.id}"`, g.icon, String(i + 1).padStart(2, '0'), g.name, g.desc,
        g.pages.some((p) => d.pages[p.key]) ? '<span class="pill dirty">Draft</span>' : '')).join('')}</div>
      <h3 class="st-h">Global components <span class="small muted">(appear on every page)</span></h3>
      <div class="st-list">${Object.entries(GLOBAL_NAMES).map(([sel, n]) => card(`data-global="${sel}"`, sel === '.site-footer' ? 'footer' : sel === '.announcement-bar' ? 'bell' : 'header', '', n, 'Shared by all pages')).join('')}
        ${card('data-go="design"', 'palette', '', 'Global design settings', 'Brand colours, text sizes and corners for the whole site', d.design ? '<span class="pill dirty">Draft</span>' : '')}
        ${card('data-go="library"', 'box', '', 'Reusable section library', 'Save a section once, use it on many pages', d.library ? '<span class="pill dirty">Draft</span>' : '')}
        ${card('data-go="media"', 'grid', '', 'Media library', 'All website images and where they are used')}</div>`;
  };

  VIEWS.group = async (id) => {
    await loadContent();
    const g = (await groups()).find((x) => x.id === id);
    if (!g) throw new Error('Unknown page group.');
    const d = readDraft();
    view.innerHTML = `
      <p><a href="#" data-go="studio">← Design Studio</a></p>
      <div class="page-head"><div><h1>${esc(g.name)}</h1><p>${esc(g.desc)}</p></div></div>
      ${g.none ? `<p class="note">${esc(g.none)}</p>` : ''}
      ${g.landing ? `<div class="panel"><h3>New landing page</h3><div class="row-flex"><input id="lp-name" placeholder="Page name, e.g. Diwali Festive Edit" style="flex:1 1 240px;width:auto">
        <button class="btn btn-primary" data-cm="new-landing">Create page</button></div><p class="help">It gets its own address (#p/your-page-name) and starts empty; add sections to it. It stays private until you publish.</p></div>` : ''}
      ${g.pages.length ? `<div class="table-wrap"><table><thead><tr><th>Page</th><th class="hide-sm">Address</th><th>Status</th><th style="text-align:right">Actions</th></tr></thead><tbody>
        ${g.pages.map((p) => { const pub = state.content.pages[p.key]; return `<tr><td><b>${esc(p.name)}</b>${p.template ? '<br><span class="small muted">Layout and styling only; changes apply to every page of this type</span>' : ''}</td>
          <td class="hide-sm"><code class="small">${p.template ? 'all #' + esc(p.route.split('/')[0]) + '/…' : '#' + esc(p.route)}</code></td>
          <td>${d.pages[p.key] ? '<span class="pill dirty">Draft changes</span>' : pub ? '<span class="pill published">Customised</span>' : p.key.startsWith('p/') ? '<span class="pill draft">Not published</span>' : '<span class="pill">Original</span>'}</td>
          <td style="text-align:right;white-space:nowrap"><button class="btn btn-sm btn-primary" data-studio="${esc(p.key)}" data-route="${esc(p.route)}">Open editor</button>
          ${p.template ? '' : `<a class="btn btn-sm" href="${SITE}/#${esc(p.route)}" target="_blank" rel="noopener">Live ↗</a>`}</td></tr>`; }).join('')}
        </tbody></table></div>` : ''}
      ${g.products ? '<p class="note small" style="margin-top:var(--s4)">To change one product\'s name, price, photos or SEO, use <a href="#" data-go="products">Products</a>: product data is kept separate from the page layout.</p>' : ''}`;
  };

  // ----- three-panel editor -----
  const cm = { key: null, route: null, scan: null, sel: null, secSel: null, open: {}, undo: [], redo: [] };
  const pvWin = () => $('#pv') && $('#pv').contentWindow;
  const hl = (key) => { const w = pvWin(); if (w && w.__hjAdmin) w.__hjAdmin.highlight(key); };
  const keysInPlay = () => [cm.key, '*'];
  const cmDirty = () => { const d = readDraft(); return keysInPlay().some((r) => d.pages[r] && JSON.stringify(d.pages[r]) !== JSON.stringify(state.content.pages[r] || null)); };
  const pageKeyFor = (scope) => scope === 'global' ? '*' : cm.key;
  const pageData = (k) => (cm.eff.pages[k] || {});
  const cmOverride = (it) => ((pageData(pageKeyFor(it.scope)).items || {})[it.key]) || {};
  const cmItem = (key) => cm.scan && cm.scan.items.find((i) => i.key === key);
  const isLocked = (k, scope) => (pageData(scope === 'global' ? '*' : cm.key).locked || []).includes(k);
  const layerName = (k, scope, def) => (pageData(scope === 'global' ? '*' : cm.key).names || {})[k] || def;

  VIEWS.page = async (arg) => {
    const { key, route, focus } = typeof arg === 'string' ? { key: arg, route: arg } : arg;
    await loadContent();
    Object.assign(cm, { key, route, scan: null, sel: null, secSel: focus || null, open: focus ? { [focus]: true } : {}, undo: [], redo: [], extra: new Set() });
    const name = key.startsWith('tpl:') ? (key === 'tpl:products' ? 'Product page template' : 'Category page template') :
      key.startsWith('p/') ? ((effective().pages[key] || {}).meta || {}).name || key : (STATIC_PAGES.find(([r]) => r === key) || [])[1] ||
      ((await categories()).find((c) => 'collections/' + c.id === key) || {}).name || key;
    view.classList.add('wide');
    const dev = (w, l) => `<button type="button" data-device="${w}" aria-pressed="${device === w}">${l}</button>`;
    view.innerHTML = `
      <div class="ws studio">
        <div class="ws-head">
          <div class="ws-title"><a class="btn btn-sm" href="#" data-go="studio" aria-label="Back to Design Studio">←</a>
            <h1>${esc(name)}</h1>${isTemplate(key) ? '<span class="pill">Template</span>' : ''}<span id="ws-dirty" class="pill dirty hidden">Unpublished changes</span></div>
          <div class="ws-actions">
            <button class="btn btn-sm" data-cm="add-el-menu" title="Add text, frames, shapes, lines and icons">+ Element</button><button class="btn btn-sm" data-cm="shortcuts" title="Keyboard shortcuts (?)" aria-label="Keyboard shortcuts">⌨</button>
            <button class="btn btn-sm" data-cm="undo" title="Undo (Ctrl+Z)" aria-label="Undo">↶</button><button class="btn btn-sm" data-cm="redo" title="Redo (Ctrl+Y)" aria-label="Redo">↷</button>
            <button class="btn" data-cm="preview" title="Open this page with your unpublished changes in a new tab">Preview</button><button class="btn" data-cm="discard">Discard</button><button class="btn" data-cm="save-draft">Save draft</button><button class="btn btn-primary" data-cm="publish">Publish</button>
          </div>
          <div class="ws-url"><div class="seg st-switch" role="group" aria-label="Show panel"><button type="button" data-spane="layers" aria-pressed="false">Layers</button><button type="button" data-spane="canvas" aria-pressed="true">Canvas</button><button type="button" data-spane="props" aria-pressed="false">Properties</button></div>
            <div class="seg" role="group" aria-label="Preview size">${MY_W >= 1025 && ![1440, 1280].includes(MY_W) ? dev(MY_W, 'This screen') : ''}${dev(1440, 'Desktop')}${dev(1280, 'Laptop')}${dev(768, 'Tablet')}${dev(390, 'Mobile')}</div>
            <span class="small muted" id="pv-vh" title="Canvas size in screen pixels: the page is laid out exactly as on a screen this size"></span>
            <select id="pv-dev" aria-label="Device" style="width:auto;min-height:34px;max-width:210px"><option value="">Device…</option>${DEVICES.map(([g, list]) => `<optgroup label="${g}">${list.map(([n, dw, dh]) => `<option value="${dw}x${dh}">${n} (${dw} × ${dh})</option>`).join('')}</optgroup>`).join('')}</select>
            <label class="row-flex small" style="margin:0;font-weight:400">Width <input id="pv-w" type="number" min="320" max="2560" step="1" value="${device}" style="width:82px;min-height:34px"></label>
            <label class="row-flex small" style="margin:0;font-weight:400" title="Visible screen height. Open houseofjewelux.com/?hjsize on any phone or laptop to see its exact size">Height <input id="pv-h" type="number" min="300" max="2000" step="1" value="${deviceH()}" style="width:82px;min-height:34px"></label>
            <div class="seg" role="group" aria-label="Show version"><button type="button" data-viewmode="draft" aria-pressed="true" title="Your edits, including unpublished ones">Draft</button><button type="button" data-viewmode="live" aria-pressed="false" title="Exactly what the public website shows now">Live</button></div>
            ${isTemplate(key) && key !== 'tpl:blog' ? `<label class="row-flex small" style="margin:0;font-weight:400">Preview with <select id="tpl-prev" style="width:auto;min-height:34px;max-width:220px">${
              (key === 'tpl:products' ? state.products.map((x) => ['products/' + (x.handle || x.id), x.name]) : (await categories()).map((c) => ['collections/' + c.id, c.name || c.id]))
                .map(([r, n]) => `<option value="${esc(r)}" ${r === route ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>` : ''}
            <div class="seg" role="group" aria-label="Zoom"><button type="button" data-zoom="-1" aria-label="Zoom out">−</button><button type="button" data-zoom="0" id="zoom-l" title="Fit">100%</button><button type="button" data-zoom="1" aria-label="Zoom in">+</button></div>
            <div class="seg" role="group" aria-label="Canvas helpers">${['grid:Grid', 'rulers:Rulers', 'guides:Guides', 'snap:Snap'].map((x) => { const [k2, l] = x.split(':'); return `<button type="button" data-pref="${k2}" aria-pressed="${!!edPrefs[k2]}">${l}</button>`; }).join('')}</div>
            <details class="gridset"><summary class="btn btn-sm" aria-label="Grid settings">⚙</summary><div class="gridpop">
              ${[['size', 'Grid size (px)', 2, 64], ['cols', 'Columns', 1, 24], ['gutter', 'Gutter (px)', 0, 80], ['margin', 'Margins (px)', 0, 200], ['threshold', 'Snap distance (px)', 1, 20]]
                .map(([k2, l, mn, mx]) => `<label>${l}<input type="number" data-prefnum="${k2}" min="${mn}" max="${mx}" value="${edPrefs[k2]}"></label>`).join('')}
              <p class="help">G toggles the grid. Arrow keys nudge the selection (Shift = 10px). Shift while dragging keeps the move straight.</p></div></details>
            ${isTemplate(key) ? `<span class="small muted">Previewing #${esc(route)}</span>` : `<code>${SITE}/#${esc(route)}</code><a class="btn btn-sm" href="${SITE}/#${esc(route)}" target="_blank" rel="noopener">Live ↗</a>`}</div>
        </div>
        <div class="st-body" data-spane="canvas">
          <aside class="st-layers" id="st-layers" aria-label="Layers"><div class="skel" style="height:300px"></div></aside>
          <div class="ws-preview st-canvas" aria-label="Canvas">
            <div class="pv-stage" id="pv-stage"><div class="pv-loading skel" id="pv-loading"></div>
              <iframe id="pv" class="pv-frame" title="Live canvas of ${esc(name)}" src="/?hjpreview=1&amp;nomodal=1#${esc(route)}"></iframe></div>
          </div>
          <aside class="st-props" id="st-props" aria-label="Properties"></aside>
        </div>
      </div>`;
    fitPreview();
    if (fitObserver) fitObserver.disconnect();
    fitObserver = new ResizeObserver(fitPreview);
    fitObserver.observe($('#pv-stage'));
    cmRefreshDirty();
  };

  function setViewMode(mode) {
    cm.liveView = mode === 'live';
    view.querySelectorAll('[data-viewmode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.viewmode === mode)));
    $('#pv-stage').classList.toggle('is-live', cm.liveView);
    cmSync();
    if (cm.liveView) toast('Showing the published website. Switch back to Draft to edit.');
  }
  function cmRefreshDirty() {
    if (!$('#ws-dirty')) return;
    const dirty = cmDirty();
    $('#ws-dirty').classList.toggle('hidden', !dirty);
    view.querySelector('[data-cm="discard"]').disabled = !dirty;
    view.querySelector('[data-cm="publish"]').disabled = !dirty;
    view.querySelector('[data-cm="undo"]').disabled = !cm.undo.length;
    view.querySelector('[data-cm="redo"]').disabled = !cm.redo.length;
  }

  // Push the draft into the canvas, re-read the page, redraw layers + properties
  function cmSync(keepForm) {
    const w = pvWin();
    cm.eff = cm.liveView ? clone(state.content) : effective();
    if (!w || !w.__hjAdmin) return;
    w.__hjContentMode = true;
    w.__hjAdmin.setContent(cm.eff);
    cm.scan = w.__hjAdmin.scan([...(cm.extra || [])]);
    renderLayers();
    if (!keepForm) renderProps();
    cmRefreshDirty();
    syncSelection();
  }
  const selKeys = () => (cm.multi && cm.multi.length > 1 ? cm.multi : cm.sel ? [cm.sel] : []);
  const lockedKeys = () => [...(pageData(cm.key).locked || []), ...(pageData('*').locked || [])];
  function syncSelection() {
    const w = pvWin(); if (!w || !w.__hjAdmin || !w.__hjAdmin.select) return;
    w.__hjAdmin.prefs(edPrefs);
    w.__hjAdmin.select(selKeys(), lockedKeys());
  }
  const bpName = { d: 'Desktop & laptop (1025px and wider)', t: 'Tablet (768–1024px)', m: 'Mobile (under 768px)' };
  const curBp = () => (device >= 1025 ? 'd' : device >= 768 ? 't' : 'm');

  // Every change goes through here: undo snapshot, draft write, canvas sync
  function cmEdit(pageKey, fn, keepForm) {
    if (cm.liveView) setViewMode('draft'); // editing always happens on the draft
    const d = readDraft();
    cm.undo.push(JSON.stringify(d)); if (cm.undo.length > 60) cm.undo.shift();
    cm.redo = [];
    if (!d.pages[pageKey]) d.pages[pageKey] = Object.assign(blankPage(), clone(state.content.pages[pageKey] || {}));
    fn(d.pages[pageKey]);
    writeDraft(d);
    cmSync(keepForm);
  }
  function undoRedo(from, to) {
    if (!from.length) return;
    to.push(JSON.stringify(readDraft()));
    localStorage.setItem(DRAFT_KEY, from.pop());
    cmSync();
  }

  // Design elements (page.els): frames, shapes, lines, icons and text boxes placed inside a section
  const EL_TYPE = { frame: 'Frame', shape: 'Shape', line: 'Line', icon: 'Icon', text: 'Text box', button: 'Button', badge: 'Badge', graphic: 'Graphic', video: 'Video / map', audio: 'Music player', countdown: 'Countdown' };
  const designOf = (it) => it && it.design ? (pageData(pageKeyFor(it.scope)).els || []).find((x) => x.id === it.design) : null;
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const elKeyOf = (id) => `[data-hj-id="el-${id}"]`;
  function patchEl(it, patch, keepForm) {
    cmEdit(pageKeyFor(it.scope), (p) => {
      const x = (p.els || []).find((y) => y.id === it.design); if (!x) return;
      Object.assign(x, patch);
      Object.keys(x).forEach((k) => { if (x[k] === '' || x[k] == null) delete x[k]; });
    }, keepForm);
  }
  // Section a new element goes into: the selected section, else the selected element's section, else the first one
  const targetSection = () => cm.secSel || (cmItem(cm.sel) || {}).section || (cm.scan.sections[0] || {}).key;
  function addDesignEl(def, sec, item) {
    sec = sec || targetSection();
    if (!sec) { toast('Add a section to this page first.', true); return; }
    const global = Object.keys(GLOBAL_NAMES).includes(sec);
    const id = newId();
    // Start in the middle of the part of the section that is on screen
    const w = pvWin(); const host = w && (global ? w.document.querySelector(sec) : w.document.querySelector(`#app-view > [data-hj-sec="${w.CSS.escape(sec)}"]`));
    const hr = host && host.getBoundingClientRect();
    const r = hr && hr.width ? hr : { width: device, top: -400, height: 600 }; // the canvas is hidden on small admin screens: use the preview width
    const ew = Math.min(def.w || 200, Math.max(40, r.width - 32));
    const x = def.x != null ? def.x : Math.round((50 - (ew / 2) / Math.max(1, r.width) * 100) * 10) / 10;
    const y = def.y != null ? def.y : Math.max(16, Math.min(Math.round(r.height - (def.h || 60) - 16), Math.round(-r.top + 120)));
    const el = { ...def, id, sec, x, y, w: ew };
    cmEdit(global ? '*' : cm.key, (p) => {
      p.els = [...(p.els || []), el];
      if (item && Object.keys(item).length) p.items[elKeyOf(id)] = clone(item);
    });
    selectElement(elKeyOf(id), false, true);
    return id;
  }
  function deleteSelected() {
    const keys = selKeys(); if (!keys.length) return;
    const its = keys.map(cmItem).filter(Boolean);
    const d = readDraft(); cm.undo.push(JSON.stringify(d)); cm.redo = [];
    its.forEach((it) => {
      const pk = pageKeyFor(it.scope);
      if (!d.pages[pk]) d.pages[pk] = Object.assign(blankPage(), clone(state.content.pages[pk] || {}));
      const P = d.pages[pk];
      if (it.design) {
        P.els = (P.els || []).filter((x) => x.id !== it.design);
        delete P.items[it.key];
        P.groups = (P.groups || []).map((g) => g.filter((k) => k !== it.key)).filter((g) => g.length > 1);
        P.locked = (P.locked || []).filter((k) => k !== it.key);
        if (P.names) delete P.names[it.key];
      } else P.items[it.key] = { ...(P.items[it.key] || {}), hidden: true }; // the website's own elements are hidden, never removed
    });
    writeDraft(d);
    cm.sel = null; cm.multi = [];
    cmSync();
    toast(its.some((i) => !i.design) ? 'Website elements are hidden (show them again from Layers). Undo brings everything back.' : 'Deleted. Undo (Ctrl+Z) brings it back.');
  }
  function copySelected() {
    const it = cmItem(cm.sel); const el = designOf(it);
    if (!el) { toast('Copy works on elements you added (frames, shapes, text boxes, lines, icons). For website text use Copy style.'); return false; }
    cm.clipEl = { el: clone(el), item: clone(cmOverride(it)) };
    return true;
  }
  function pasteEl(offset) {
    if (!cm.clipEl) return;
    const { el, item } = cm.clipEl;
    const sec = cm.scan.sections.some((x) => x.key === el.sec) || Object.keys(GLOBAL_NAMES).includes(el.sec) ? el.sec : targetSection();
    const { id, ...rest } = el; // eslint-disable-line no-unused-vars
    addDesignEl({ ...rest, y: (Number(el.y) || 0) + (offset ? 24 : 0) }, sec, item);
  }
  function groupToggle() {
    const keys = selKeys(); if (keys.length < 2) return;
    const g = (pageData(cm.key).groups || []).find((x) => keys.every((k) => x.includes(k)));
    cmEdit(cm.key, (p) => {
      p.groups = (p.groups || []).map((x) => x.filter((k) => !keys.includes(k))).filter((x) => x.length > 1);
      if (!g) p.groups.push(keys.slice());
    });
    toast(g ? 'Ungrouped.' : 'Grouped: clicking any of them on the canvas now selects and moves them together.');
  }
  function zOrder(dir) {
    const it = cmItem(cm.sel); if (!it) return;
    const z = (k) => ((((pageData(pageKeyFor(it.scope)).items || {})[k] || {}).pos || {})[curBp()] || {}).z || 0;
    const sib = cm.scan.items.filter((i) => i.section === it.section).map((i) => z(i.key));
    const next = dir === 'top' ? Math.max(0, ...sib) + 1 : dir === 'bottom' ? Math.min(0, ...sib) - 1 : z(it.key) + Number(dir);
    savePos(cm.sel, curBp(), { z: Math.max(-50, Math.min(50, next)) });
  }
  // Keyboard shortcuts, typed in the admin or on the canvas (the canvas forwards them)
  function cmKey(k, mod, shift) {
    if (mod && k === 'z' && !shift) return undoRedo(cm.undo, cm.redo);
    if (mod && (k === 'y' || (k === 'z' && shift))) return undoRedo(cm.redo, cm.undo);
    if (mod && k === 'd') { if (copySelected()) pasteEl(true); return; }
    if (mod && k === 'c') { if (copySelected()) toast('Copied. Ctrl+V pastes it (also on another page).'); return; }
    if (mod && k === 'v') return pasteEl(true);
    if (mod && k === 'g') return groupToggle();
    if (k === 'delete' || k === 'backspace') return deleteSelected();
    if (k === ']' || k === '[') return zOrder(k === ']' ? (shift ? 'top' : 1) : (shift ? 'bottom' : -1));
    if (k === 'escape') { cm.sel = null; cm.multi = []; renderLayers(); renderProps(); syncSelection(); return; }
    if (k === 'g') { edPrefs.grid = !edPrefs.grid; localStorage.setItem(PREFS_KEY, JSON.stringify(edPrefs)); const b = view.querySelector('[data-pref="grid"]'); if (b) b.setAttribute('aria-pressed', String(edPrefs.grid)); syncSelection(); return; }
    if (k === '?') showShortcuts();
  }
  function showShortcuts() {
    const rows = [['Click', 'Select (a grouped element selects its whole group)'], ['Shift + click', 'Add to / remove from the selection'], ['Double-click text', 'Type directly on the canvas'],
      ['Drag · handles', 'Move · resize · rotate (top handle)'], ['Shift while dragging', 'Straight moves, proportional resize'], ['Arrow keys', 'Nudge 1px (Shift = 10px)'],
      ['Ctrl + Z / Ctrl + Y', 'Undo / redo'], ['Ctrl + C / Ctrl + V', 'Copy / paste an added element (works across pages)'], ['Ctrl + D', 'Duplicate'], ['Delete', 'Delete an added element (website elements are hidden)'],
      ['Ctrl + G', 'Group / ungroup the selection'], [']  /  [', 'Bring forward / send backward (Shift = to front / to back)'], ['G', 'Grid on / off'], ['Esc', 'Clear the selection'], ['?', 'This list']];
    $('#st-props').innerHTML = `<h3 class="pp-h">Keyboard shortcuts</h3><table class="kbd-t"><tbody>${rows.map(([a, b]) => `<tr><th><kbd>${esc(a)}</kbd></th><td class="small">${esc(b)}</td></tr>`).join('')}</tbody></table>`;
    showPane('props');
  }
  const ELEMENT_MENU = [
    ['Text & buttons', [['text:h2', 'Heading'], ['text:h3', 'Subheading'], ['text:p', 'Paragraph'], ['button:primary', 'Button'], ['badge:new', 'Badge']]],
    ['Frames (hold an image)', [['frame:rect', 'Rectangle'], ['frame:square', 'Square'], ['frame:rounded', 'Rounded'], ['frame:circle', 'Circle'], ['frame:oval', 'Oval'],
      ['frame:portrait', 'Portrait 4:5'], ['frame:landscape', 'Landscape 16:9'], ['frame:arch', 'Arch'], ['frame:hexagon', 'Hexagon'], ['frame:diamond', 'Diamond']]],
    ['Shapes', [['shape:rect', 'Rectangle'], ['shape:rounded', 'Rounded'], ['shape:circle', 'Circle'], ['shape:oval', 'Oval'], ['shape:triangle', 'Triangle'], ['shape:diamond', 'Diamond'],
      ['shape:hexagon', 'Hexagon'], ['shape:pentagon', 'Pentagon'], ['shape:star', 'Star']]],
    ['Lines & dividers', [['line:solid', 'Line'], ['line:dashed', 'Dashed'], ['line:dotted', 'Dotted'], ['line:double', 'Double'], ['line:end', 'Arrow'], ['line:both', 'Double arrow']]],
    ['Icons', ['star', 'heart', 'gem', 'ring', 'crown', 'sparkle', 'gift', 'check', 'arrow', 'truck', 'shield', 'phone', 'mail', 'pin'].map((i) => ['icon:' + i, i[0].toUpperCase() + i.slice(1)])]
  ];
  // Ready-made looks. Each is a set of the same design settings the Properties panel edits.
  const PAD = { radius: 999, padX: 28, padY: 13, case: 'uppercase', letterSpacing: 2, size: 13, weight: '600' };
  const BTN_STYLES = [['espresso', 'Espresso solid', { ...PAD, bg: '#6A1E33', color: '#FFF3F5' }], ['gold', 'Gold gradient', { ...PAD, grad: 'gold', color: '#1C1417' }],
    ['wine', 'Burgundy wine', { ...PAD, bg: '#5A1A2A', color: '#FFF3F5' }], ['outline', 'Outline', { ...PAD, bg: 'none', color: '#6A1E33', borderColor: '#6A1E33', borderWidth: 1 }],
    ['outline-gold', 'Gold outline', { ...PAD, bg: 'none', color: '#6A1E33', borderColor: '#C56B82', borderWidth: 1 }], ['ivory', 'Ivory pill', { ...PAD, bg: '#FBF7F1', color: '#6A1E33', borderColor: '#D9C3A5', borderWidth: 1 }],
    ['square', 'Square luxe', { ...PAD, radius: 0, bg: '#1C1417', color: '#FFF3F5' }], ['glow', 'Gold glow', { ...PAD, grad: 'gold', color: '#1C1417', shadow: 'glow' }],
    ['link', 'Underline link', { bg: 'none', borderColor: 'none', color: '#6A1E33', deco: 'underline', padX: 0, padY: 4, shadow: 'none', size: 15 }]];
  const BADGE_STYLES = [['new', 'New arrival', { bg: '#5A1A2A', color: '#FFF3F5' }], ['best', 'Bestseller', { bg: '#6A1E33', color: '#FFF3F5' }], ['sale', 'Sale', { grad: 'gold', color: '#1C1417' }],
    ['limited', 'Limited edition', { bg: 'none', color: '#5A1A2A', borderColor: '#5A1A2A', borderWidth: 1 }], ['gift', 'Gift idea', { bg: '#F3E1DC', color: '#5A1A2A' }],
    ['handmade', 'Handcrafted', { bg: '#FBF7F1', color: '#6A1E33', borderColor: '#D9C3A5', borderWidth: 1 }]];
  const TEXT_STYLES = [['lux', 'Luxury heading', 'h2', 'THE BRIDAL EDIT', { font: 'bodoni', size: 40, case: 'uppercase', letterSpacing: 4, color: '#6A1E33' }],
    ['editorial', 'Editorial serif', 'h2', 'Where elegance becomes eternal', { font: 'bodoni', size: 44, italic: true, color: '#6A1E33' }],
    ['display', 'Brand display', 'h2', 'House of Jewelux', { font: 'display', size: 48, color: '#6A1E33' }],
    ['eyebrow', 'Section eyebrow', 'p', 'NEW COLLECTION', { font: 'jost', size: 12, case: 'uppercase', letterSpacing: 3, weight: '600', color: '#C56B82' }],
    ['sub', 'Subheading', 'h3', 'A new chapter of fine jewellery', { font: 'bodoni', size: 24, color: '#6A1E33' }],
    ['body', 'Body text', 'p', 'Add a little bit of body text', { font: 'jost', size: 16, lineHeight: 1.7, color: '#6C757D' }],
    ['quote', 'Quote', 'p', '“Indian soul, international elegance.”', { font: 'bodoni', size: 28, italic: true, color: '#5A1A2A' }],
    ['price', 'Price', 'p', '₹14,613', { font: 'bodoni', size: 28, weight: '600', color: '#1C1417' }],
    ['caption', 'Caption', 'p', 'Add a caption', { font: 'jost', size: 12, letterSpacing: 1, color: '#6D6D69' }]];
  const THEMES = [['ivory', 'Ivory classic', { bg: '#FBF7F1', color: '#6A1E33', borderColor: '#D9C3A5' }], ['espresso', 'Espresso night', { bg: '#1C1417', color: '#FFF3F5', borderColor: '#C56B82' }],
    ['wine', 'Wine royale', { grad: 'wine', color: '#FFF3F5' }], ['gold', 'Champagne gold', { grad: 'gold', color: '#1C1417' }], ['rose', 'Rose blush', { grad: 'rose', color: '#6A1E33' }],
    ['champagne', 'Champagne silk', { grad: 'champagne', color: '#6A1E33' }], ['emerald', 'Emerald velvet', { bg: '#1F4D3A', color: '#FFF3F5', borderColor: '#C56B82' }],
    ['noir', 'Noir & gold', { bg: '#0F0D0B', color: '#FFF3F5', borderColor: '#C56B82' }]];
  const THEME_BG = { gold: 'linear-gradient(135deg,#C56B82,#FFF3F5)', champagne: 'linear-gradient(135deg,#FFF3F5,#D9C3A5)', wine: 'linear-gradient(135deg,#5A1A2A,#C56B82)', espresso: 'linear-gradient(135deg,#1C1417,#6A1E33)', ivory: 'linear-gradient(135deg,#FBF7F1,#EFE3D3)', rose: 'linear-gradient(135deg,#F3E1DC,#C98F86)' };
  const lookBg = (o) => (o.grad ? THEME_BG[o.grad] : o.bg && o.bg !== 'none' ? o.bg : 'transparent');
  // Search words in English and Hindi / Hinglish
  const ICON_TAGS = { ring: 'ring angoothi anguthi', necklace: 'necklace haar chain mala', earring: 'earring jhumka jhumke bali', bracelet: 'bracelet kangan kada bangle chudi', pendant: 'pendant locket',
    pearl: 'pearl moti', gem: 'gem diamond heera stone ratna', crown: 'crown taj royal', heart: 'heart dil love pyar', star: 'star taara tara sitara rating', sparkle: 'sparkle chamak shine', sparkles: 'sparkles chamak shine magic',
    gift: 'gift tohfa present uphaar', truck: 'truck delivery shipping gaadi', shield: 'shield secure suraksha warranty', phone: 'phone call mobile', mail: 'mail email', pin: 'pin location map address pata',
    check: 'check tick done sahi', arrow: 'arrow right teer', 'arrow-left': 'arrow left teer', 'arrow-up': 'arrow up teer', 'arrow-down': 'arrow down teer', 'chevron-left': 'chevron left previous slider',
    'chevron-right': 'chevron right next slider', 'chevron-down': 'chevron down dropdown', plus: 'plus add jod', minus: 'minus remove', close: 'close cross x band', search: 'search khoj', bag: 'bag shopping cart thaila',
    user: 'user account profile', home: 'home ghar', calendar: 'calendar date tareekh appointment', clock: 'clock time samay', lock: 'lock secure tala', tag: 'tag price label', percent: 'percent sale offer discount chhoot',
    returns: 'returns exchange refresh wapsi', package: 'package box parcel dabba', quote: 'quote review testimonial', play: 'play video', camera: 'camera photo instagram', globe: 'globe world international',
    info: 'info information', help: 'help question faq', menu: 'menu hamburger', eye: 'eye view dekho', chat: 'chat message whatsapp baat', card: 'card payment credit', ruler: 'ruler size guide naap',
    hand: 'hand handmade handcrafted haath', infinity: 'infinity forever eternal hamesha', certificate: 'certificate hallmark document', award: 'award medal prize', lotus: 'lotus kamal flower',
    butterfly: 'butterfly titli', leaf: 'leaf patta nature', flower: 'flower phool floral', sun: 'sun suraj', moon: 'moon chaand' };
  const SYN = { angoothi: 'ring', anguthi: 'ring', haar: 'necklace', mala: 'necklace', jhumka: 'earring', jhumke: 'earring', bali: 'earring', kangan: 'bracelet', kada: 'bracelet', chudi: 'bracelet',
    batan: 'button', gol: 'circle', golakar: 'circle', taara: 'star', tara: 'star', sitara: 'star', dil: 'heart', teer: 'arrow', tasveer: 'photo', foto: 'photo', chitra: 'photo', image: 'photo', picture: 'photo',
    rang: 'theme', colour: 'theme', color: 'theme', likhai: 'text', shabd: 'text', heading: 'text', dabba: 'rectangle', chaukor: 'square', phool: 'flower', patta: 'leaf', mor: 'peacock', titli: 'butterfly',
    taj: 'crown', heera: 'gem', moti: 'pearl', sona: 'gold', chandi: 'silver', tohfa: 'gift', gaadi: 'truck', ghar: 'home', samay: 'clock', tareekh: 'calendar', tala: 'lock', chhoot: 'sale', offer: 'sale',
    discount: 'sale', rekha: 'line', line: 'line', divider: 'line', icon: 'icon', shape: 'shape', aakar: 'shape', frame: 'frame', button: 'button', badge: 'badge', section: 'section', theme: 'theme' };
  const prettify = (k) => k.replace(/[-_]+/g, ' ').replace(/^./, (c) => c.toUpperCase());
  const graphicSet = () => { const w = pvWin(); return (w && w.__hjAdmin && w.__hjAdmin.graphics && w.__hjAdmin.graphics()) || {}; };
  const ANIM_PRESETS = [['anim:fade', 'Fade in', 'entrance appear'], ['anim:up', 'Rise up', 'entrance slide'], ['anim:left', 'Slide from left', 'entrance'], ['anim:right', 'Slide from right', 'entrance'],
    ['anim:zoom', 'Scale in', 'entrance zoom'], ['anim:pop', 'Pop', 'entrance bounce'], ['anim:bounce', 'Bounce in', 'entrance'], ['anim:flip', 'Flip', 'entrance 3d'], ['anim:blur', 'Blur in', 'entrance soft'],
    ['anim:drop', 'Drop in', 'entrance fall'], ['anim:wipe', 'Wipe reveal', 'entrance reveal'], ['anim:rotate', 'Rotate in', 'entrance'],
    ['loop:float', 'Float (loop)', 'loop continuous hover levitate'], ['loop:pulse', 'Pulse (loop)', 'loop heartbeat'], ['loop:spin', 'Slow spin (loop)', 'loop rotate'], ['loop:sway', 'Sway (loop)', 'loop swing'],
    ['loop:shimmer', 'Shimmer (loop)', 'loop shine chamak sparkle'], ['loop:glow', 'Gold glow (loop)', 'loop shine'], ['loop:breathe', 'Breathe (loop)', 'loop fade'],
    ['hover:lift', 'Hover lift', 'hover mouse'], ['hover:grow', 'Hover grow', 'hover zoom'], ['hover:tilt', 'Hover tilt', 'hover'], ['hover:float', 'Hover float + shadow', 'hover'], ['hover:glow', 'Hover glow', 'hover'], ['hover:bright', 'Hover brighten', 'hover']];
  const WIDGETS = [['video:embed', 'Video (YouTube, Vimeo or upload)', 'video film youtube vimeo reel play'], ['video:map', 'Map (Google Maps)', 'map location address pata google store'],
    ['audio:player', 'Music player', 'music audio song sangeet gaana sound'], ['countdown:sale', 'Sale countdown', 'countdown timer sale offer clock deadline']];
  const iconSet = () => { const w = pvWin(); return (w && w.__hjAdmin && w.__hjAdmin.icons && w.__hjAdmin.icons()) || {}; };
  function catalog() {
    const L = [];
    const add = (cat, code, name, tags = '') => L.push({ cat, code, name, tags });
    TEXT_STYLES.forEach((t) => add('Text styles', 'tstyle:' + t[0], t[1], 'text font typography heading likhai'));
    ELEMENT_MENU[0][1].filter(([c]) => c.startsWith('text:')).forEach(([c, n]) => add('Text styles', c, n, 'text plain'));
    BTN_STYLES.forEach((b) => add('Buttons', 'button:' + b[0], b[1], 'button cta shop link click'));
    BADGE_STYLES.forEach((b) => add('Badges', 'badge:' + b[0], b[1], 'badge label sticker pill tag'));
    ELEMENT_MENU[1][1].forEach(([c, n]) => add('Frames', c, n + ' frame', 'frame photo mask picture'));
    ELEMENT_MENU[2][1].forEach(([c, n]) => add('Shapes', c, n, 'shape aakar'));
    ELEMENT_MENU[3][1].forEach(([c, n]) => add('Lines & dividers', c, n, 'line divider separator arrow rekha'));
    Object.keys(iconSet()).forEach((k) => add('Icons', 'icon:' + k, prettify(k), 'icon symbol graphic ' + (ICON_TAGS[k] || '')));
    Object.entries(state.lucide || {}).forEach(([k, v]) => add('Icons', 'lucide:' + k, prettify(k), 'icon symbol ' + v[1]));
    Object.keys(graphicSet()).forEach((k) => add('Graphics', 'graphic:' + k, prettify(k), 'graphic ornament decoration border divider flourish sajawat'));
    WIDGETS.forEach(([c, n, t]) => add('Video, music & widgets', c, n, t));
    ANIM_PRESETS.forEach(([c, n, t]) => add('Animations', c, n, 'animation animate motion effect ' + t));
    (state.media || []).forEach((m) => add('Photos', 'photo:' + m.path, prettify(m.name.replace(/\.\w+$/, '').replace(/^user_/, '')), 'photo jewellery picture'));
    THEMES.forEach((t) => add('Themes', 'theme:' + t[0], t[1], 'theme colour palette background style rang'));
    SECTION_TYPES.forEach(([t, n, desc]) => add('Sections', 'section:' + t, n, 'section block layout template ' + desc));
    return L;
  }
  const matches = (q) => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    // a search word matches the start of a word (so "ring" does not find "earring", "haar" does not find "uphaar")
    return (e) => { const hay = (e.name + ' ' + e.tags + ' ' + e.cat).toLowerCase().split(/[^a-z0-9ऀ-ॿ]+/); const has = (w) => hay.some((h) => h.startsWith(w)); return words.every((w) => has(w) || (SYN[w] && has(SYN[w]))); };
  };
  const RECENT_KEY = 'hj_el_recent';
  const recent = () => { try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); } catch (e) { return []; } };
  function renderElPanel() {
    const sec = targetSection();
    $('#st-props').innerHTML = `<h3 class="pp-h">Elements</h3>
      <div class="el-search"><input id="el-q" type="search" placeholder="Search icons, buttons, frames, photos, themes… (English or Hindi)" value="${esc(cm.elq || '')}" autocomplete="off" aria-label="Search elements"></div>
      <p class="help" style="margin:var(--s1) 0 var(--s2)">Click or drag onto the canvas. Goes into <b>${esc(secLabel(cm.scan.sections.find((x) => x.key === sec) || { key: sec, label: GLOBAL_NAMES[sec] || '' }, 0))}</b>; themes apply to the selected element or section.</p>
      <div id="el-res"></div>`;
    renderElResults();
    $('#el-q').focus();
    showPane('props');
    if (!state.media) loadMedia().then(() => { if ($('#el-res')) renderElResults(); }).catch(() => { /* photos need the GitHub connection; the rest still works */ });
    // the 2,000+ open-source Lucide icons (ISC licence) are loaded only here, never on the public site
    if (!state.lucide) fetch('/vendor/lucide/icons.json').then((r) => r.json()).then((j) => { state.lucide = j; if ($('#el-res')) renderElResults(); }).catch(() => { state.lucide = {}; });
  }
  function renderElResults() {
    const box = $('#el-res'); if (!box) return;
    const q = ($('#el-q') || {}).value || ''; cm.elq = q;
    const all = catalog();
    const tile = (e) => `<button type="button" class="el-tile" data-addel="${esc(e.code)}" title="${esc(e.name)}" ${e.code.startsWith('photo:') ? `draggable="true" data-mimg="${esc(e.code.slice(6))}"` : ''}>${elPreview(e.code)}<span>${esc(e.name)}</span></button>`;
    const cats = [...new Set(all.map((e) => e.cat))];
    if (q.trim()) {
      const hits = all.filter(matches(q));
      box.innerHTML = hits.length ? cats.map((c) => { const h = hits.filter((e) => e.cat === c); return h.length ? `<h4 class="ly-h">${c} <span class="small muted">${h.length}</span></h4><div class="el-grid">${h.map(tile).join('')}</div>` : ''; }).join('')
        : `<p class="note small">Nothing found for "${esc(q)}". Try another word, e.g. ring, angoothi, button, star, gold, frame.</p>`;
      return;
    }
    const rec = recent().map((c) => all.find((e) => e.code === c)).filter(Boolean);
    cm.elcat = cm.elcat || {};
    box.innerHTML = (rec.length ? `<h4 class="ly-h">Recently used</h4><div class="el-grid">${rec.map(tile).join('')}</div>` : '') +
      cats.map((c) => { const list = all.filter((e) => e.cat === c); const open = cm.elcat[c]; return `<div class="el-cat"><h4 class="ly-h">${c} <span class="small muted">${list.length}</span></h4>${list.length > 8 ? `<button type="button" class="btn btn-sm" data-elcat="${esc(c)}">${open ? 'Show less' : 'See all'}</button>` : ''}</div>
        <div class="el-grid">${(open ? list : list.slice(0, 8)).map(tile).join('')}</div>`; }).join('');
  }
  // Add anything from the Elements panel
  function addFromCatalog(code) {
    localStorage.setItem(RECENT_KEY, JSON.stringify([code, ...recent().filter((c) => c !== code)].slice(0, 10)));
    const i = code.indexOf(':'); const type = code.slice(0, i); const v = code.slice(i + 1);
    const it0 = cmItem(cm.sel); const sec = cm.secSel || (it0 && it0.section);
    if (type === 'photo') return placeImage(v, sec, null, null);
    if (type === 'section') return addSection(v);
    if (type === 'theme') return applyTheme(v);
    if (['anim', 'loop', 'hover'].includes(type)) {
      const it = cmItem(cm.sel); if (!it) { toast('Select an element first, then choose an animation.', true); return; }
      patchItem(it, { [type]: v }); const w = pvWin(); if (type !== 'hover' && w && w.__hjAdmin.replay) setTimeout(() => w.__hjAdmin.replay(it.key), 300);
      toast(type === 'hover' ? 'Hover effect added: point at the element to see it.' : 'Animation added. Change speed and delay under Animation & hover.'); return;
    }
    if (type === 'lucide') { const ic = (state.lucide || {})[v]; if (!ic) return; return addDesignEl({ type: 'icon', icon: 'lc-' + v, svg: ic[0], alt: prettify(v), w: 56, h: 56 }, sec); }
    const find = (list) => list.find((x) => x[0] === v);
    if (type === 'button') { const b = find(BTN_STYLES); return addDesignEl({ type: 'button', text: 'Shop the collection', href: '#collections/all', w: 240 }, sec, b ? b[2] : null); }
    if (type === 'badge') { const b = find(BADGE_STYLES) || BADGE_STYLES[0]; return addDesignEl({ type: 'badge', text: b[1], w: 150 }, sec, b[2]); }
    if (type === 'tstyle') { const t = find(TEXT_STYLES); return addDesignEl({ type: 'text', tag: t[2], text: t[3], w: 560 }, sec, t[4]); }
    addDesignEl(elementDef(code), sec);
  }
  function addSection(type, libId) {
    const id = Date.now().toString(36);
    const blank = ['divider', 'spacer', 'image'].includes(type);
    const c = libId ? { id, type: 'library', ref: libId } : { id, type, heading: blank ? '' : 'New section heading',
      text: blank ? '' : 'Write your text here.', align: 'center', bg: type === 'cta' ? '#6A1E33' : '', color: type === 'cta' ? '#FFFFFF' : '', buttonLabel: '', buttonHref: '' };
    cmEdit(cm.key, (p) => { p.custom = [...(p.custom || []), c]; });
    selectSection('custom:' + id);
  }
  function applyTheme(id) {
    const t = THEMES.find((x) => x[0] === id); if (!t) return;
    const o = { bg: null, grad: null, color: null, borderColor: null, ...t[2] };
    const it = cmItem(cm.sel);
    if (it) { patchItem(it, o); toast(`${t[1]} applied to the selected element.`); return; }
    if (cm.secSel) { patchSection(cm.secSel, { bg: o.bg, grad: o.grad, color: o.color }); toast(`${t[1]} applied to the section.`); return; }
    toast('Select a section or an element first, then choose a theme.', true);
  }
  function elPreview(code) {
    const i = code.indexOf(':'); const type = code.slice(0, i); const v = code.slice(i + 1);
    if (type === 'lucide') { const ic = (state.lucide || {})[v]; if (ic) return `<svg class="el-pv-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic[0]}</svg>`; }
    if (type === 'graphic') { const g = graphicSet()[v]; if (g) return `<svg class="el-pv-svg" style="width:52px" viewBox="${g[0]}" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">${g[1]}</svg>`; }
    if (['video', 'audio', 'countdown', 'anim', 'loop', 'hover'].includes(type)) return `<i class="el-pv-t" style="color:#6A1E33">${{ video: v === 'map' ? '⌖' : '▶', audio: '♫', countdown: '⏱', anim: '✦', loop: '↻', hover: '☝' }[type]}</i>`;
    if (type === 'icon') { const path = iconSet()[v]; if (path) return `<svg class="el-pv-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`; }
    if (type === 'photo') return `<img class="el-pv-img" src="${esc(imgSrc(v))}" alt="" loading="lazy">`;
    if (type === 'theme') { const t = THEMES.find((x) => x[0] === v)[2]; return `<i class="el-pv" style="width:40px;height:28px;border-radius:6px;background:${lookBg(t)};outline:1px solid ${t.borderColor || '#D9C3A5'};color:${t.color};font:600 10px/28px Georgia,serif;text-align:center;font-style:normal">Aa</i>`; }
    if (type === 'button' || type === 'badge') { const o = ((type === 'button' ? BTN_STYLES : BADGE_STYLES).find((x) => x[0] === v) || [, , {}])[2];
      return `<i class="el-pv" style="padding:4px 9px;border-radius:${o.radius === 0 ? 0 : 99}px;background:${lookBg(o)};color:${o.color || '#fff'};border:${o.borderColor && o.borderColor !== 'none' ? '1px solid ' + o.borderColor : 0};font:600 8px/1.2 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;font-style:normal;${o.deco ? 'text-decoration:underline;' : ''}">${type === 'button' ? 'Shop' : 'New'}</i>`; }
    if (type === 'tstyle') { const o = TEXT_STYLES.find((x) => x[0] === v)[4]; return `<i class="el-pv-t" style="color:${o.color};font-size:${Math.min(20, Math.max(10, o.size / 2))}px;${o.italic ? 'font-style:italic;' : ''}${o.case ? 'text-transform:' + o.case + ';letter-spacing:.06em;' : ''}">Aa</i>`; }
    if (type === 'section') return '<i class="el-pv" style="width:44px;height:28px;border:1px solid #D9C3A5;border-radius:4px;background:linear-gradient(#EFE3D3 0 30%,#FBF7F1 30%)"></i>';
    return elPreviewBasic(code);
  }
  function elPreviewBasic(code) {
    const [type, v] = code.split(':');
    const clip = { triangle: 'polygon(50% 0,100% 100%,0 100%)', diamond: 'polygon(50% 0,100% 50%,50% 100%,0 50%)', hexagon: 'polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)', pentagon: 'polygon(50% 0,100% 38%,82% 100%,18% 100%,0 38%)', star: 'polygon(50% 0,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)' }[v];
    const rad = { rounded: '8px', circle: '50%', oval: '50%', arch: '99px 99px 0 0' }[v] || '0';
    const wh = v === 'oval' ? 'width:40px;height:26px' : v === 'portrait' ? 'width:26px;height:32px' : v === 'landscape' ? 'width:40px;height:23px' : v === 'arch' ? 'width:26px;height:34px' : 'width:32px;height:32px';
    if (type === 'text') return `<i class="el-pv-t" style="font-size:${v === 'h2' ? 20 : v === 'h3' ? 15 : 11}px">${v === 'p' ? 'Aa body' : 'Aa'}</i>`;
    if (type === 'button') return '<i class="el-pv" style="width:46px;height:16px;border-radius:99px;background:#6A1E33"></i>';
    if (type === 'badge') return '<i class="el-pv" style="width:34px;height:12px;border-radius:99px;background:#5A1A2A"></i>';
    if (type === 'frame') return `<i class="el-pv" style="${wh};border-radius:${rad};${clip ? 'clip-path:' + clip : ''};background:repeating-linear-gradient(45deg,#e9dccb 0 5px,#f6efe6 5px 10px);outline:1px dashed #C56B82"></i>`;
    if (type === 'shape') return `<i class="el-pv" style="${wh};border-radius:${rad};${clip ? 'clip-path:' + clip : ''};background:#C56B82"></i>`;
    if (type === 'line') return `<i class="el-pv" style="width:40px;height:0;border-top:${v === 'double' ? '4px double' : '2px ' + (['dashed', 'dotted'].includes(v) ? v : 'solid')} #C56B82"></i>`;
    return `<i class="el-pv-t" style="color:#C56B82">${{ star: '★', heart: '♥', gem: '◆', ring: '◯', crown: '♛', sparkle: '✦', gift: '🎁︎', check: '✓', arrow: '→', truck: '⛟', shield: '⛨', phone: '☏', mail: '✉', pin: '⌖' }[v] || '★'}</i>`;
  }
  function elementDef(code) {
    const [type, v] = code.split(':');
    if (type === 'button') return { type, text: 'Shop the collection', href: '#collections/all', w: 240 };
    if (type === 'graphic') { const vb = String((graphicSet()[v] || ['0 0 200 40'])[0]).split(' ').map(Number); const w = vb[2] >= vb[3] ? 240 : 140; return { type, g: v, w, h: Math.round(w * vb[3] / vb[2]) }; }
    if (type === 'video') return { type, url: '', alt: v === 'map' ? 'Map' : 'Video', w: 480, h: v === 'map' ? 320 : 270 };
    if (type === 'audio') return { type, label: 'Play our music', w: 230 };
    if (type === 'countdown') { const d = new Date(Date.now() + 7 * 864e5); const pad = (x) => String(x).padStart(2, '0'); return { type, label: 'Offer ends in', until: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T23:59`, w: 340, h: 100 }; }
    if (type === 'badge') return { type, text: 'New arrival', w: 130 };
    if (type === 'text') return { type, tag: v, text: v === 'p' ? 'Add a little bit of body text' : v === 'h2' ? 'Add a heading' : 'Add a subheading', w: v === 'p' ? 360 : 440 };
    if (type === 'frame') {
      const ratio = { square: '1 / 1', circle: '1 / 1', portrait: '4 / 5', landscape: '16 / 9', hexagon: '1 / 1', diamond: '1 / 1' }[v] || '';
      return { type, shape: v, w: v === 'landscape' ? 400 : 280, h: v === 'portrait' ? 350 : v === 'landscape' ? 225 : v === 'oval' ? 200 : v === 'arch' ? 360 : 280, aspect: ratio };
    }
    if (type === 'shape') return { type, shape: v, w: v === 'oval' ? 220 : 160, h: v === 'oval' ? 140 : 160 };
    if (type === 'line') return { type, lineStyle: ['dashed', 'dotted', 'double'].includes(v) ? v : 'solid', arrow: ['end', 'both'].includes(v) ? v : 'none', thickness: v === 'double' ? 4 : 2, w: 260, h: 20 };
    return { type: 'icon', icon: v, alt: v, w: 56, h: 56 };
  }

  const customOf = (secKey) => (pageData(cm.key).custom || []).find((c) => c.id === String(secKey).replace('custom:', ''));
  const typeName = (c) => { if (!c) return 'Section'; const t = c.type === 'library' ? 'Library section' : (SECTION_TYPES.find(([x]) => x === c.type) || [, 'Section'])[1]; return t; };
  const secLabel = (s, n) => {
    const label = (s.label || '').trim().slice(0, 40);
    return layerName(s.key, 'page', s.custom ? typeName(customOf(s.key)) + (label ? ': ' + label : '') : label || 'Section ' + (n + 1));
  };
  const itemLabel = (i) => layerName(i.key, i.scope, i.kind === 'design' ? EL_TYPE[i.type] + ((designOf(i) || {}).shape ? ' · ' + designOf(i).shape : (designOf(i) || {}).icon ? ' · ' + designOf(i).icon : '') :
    i.kind === 'image' ? 'Image' + (i.alt ? ': ' + i.alt : '') : i.kind === 'frame' ? 'Photo frame' : i.kind === 'box' ? i.label || 'Box' : (cmOverride(i).text != null ? cmOverride(i).text : i.text) || '(empty)');
  const KIND_ICON = { graphic: '❦', video: '▶', audio: '♫', countdown: '⏱', box: '▭', frame: '▢', text: 'T', link: '↗', image: '▣', frame: '▢', shape: '◆', line: '─', icon: '★', button: '⬭', badge: '◍' };

  function renderMediaPanel() {
    const box = $('#st-layers');
    const tabs = `<div class="seg ly-tabs" role="tablist"><button type="button" data-lytab="layers" aria-pressed="false">Layers</button><button type="button" data-lytab="media" aria-pressed="true">Media</button></div>`;
    if (!state.media) {
      box.innerHTML = tabs + '<div class="skel" style="height:240px;margin-top:var(--s3)"></div>';
      loadMedia().then(() => cm.lyTab === 'media' && renderMediaPanel()).catch((e) => { box.innerHTML = tabs + `<p class="note small">${esc(e.message)}</p>`; });
      return;
    }
    const it = cmItem(cm.sel); const target = it && (designOf(it) || {}).type === 'frame' ? 'the selected frame' : it && it.kind === 'image' ? 'the selected image' : 'a new frame';
    box.innerHTML = tabs + `<button class="btn btn-sm btn-primary" data-cm="media-up" style="width:100%;margin:var(--s3) 0 var(--s2)">Upload image</button>
      <p class="help" style="margin:0 0 var(--s2)">Drag a photo onto a frame or image to replace it, or anywhere on a section to place it. Click a photo to use it for ${target}.</p>
      <div class="md-grid">${state.media.map((m) => `<img src="${esc(imgSrc(m.path))}" alt="${esc(m.name)}" title="${esc(m.name)}" loading="lazy" draggable="true" data-mimg="${esc(m.path)}">`).join('')}</div>`;
  }
  // A photo dropped on the product page's photo frame becomes that product's main photo, in the product editor (saved only when you save there)
  async function addProductPhoto(path) {
    const handle = String(cm.route || '').replace(/^products\//, '');
    const prod = state.products.find((x) => x.handle === handle || x.id === handle);
    if (!prod) { toast('Open a product page to add photos to it.', true); return; }
    if (!confirm(`Make this photo the main photo of "${prod.name}"?\n\nThe product editor opens with it; nothing changes on the website until you save or publish the product there.`)) return;
    await show('editor', prod.id);
    if (!draft || draft.id !== prod.id) return;
    if (draft.image && draft.image !== path) { draft.gallery.unshift(draft.image); draft.galleryAlt.unshift(draft.imageAlt || ''); draft.galleryCaption.unshift(draft.imageCaption || ''); }
    draft.image = path; draft.imageAlt = ''; draft.imageCaption = '';
    renderSlots(); onEdit();
    toast('Photo set as the main photo. Add its ALT text, then Save or Publish.');
  }
  // Gallery arrows: put both just outside (or back inside) the photo frame on the current screen size
  function arrowPos(mode) {
    const w = pvWin(); const keys = ['[data-hj-id="pdp-prev"]', '[data-hj-id="pdp-next"]'];
    keys.forEach((k) => { if (!cmItem(k)) { const it = w.__hjAdmin.describe(k); if (it) { cm.scan.items.push(it); cm.extra.add(k); } } });
    const R = w.__hjAdmin.rects(keys); const F = w.__hjAdmin.rects(['[data-hj-id="pdp-photo"]'])[0];
    if (R.length < 2 || !F) { toast('This product has one photo, so it has no arrows. Preview a product with several photos.', true); return; }
    const out = {};
    R.forEach((r) => {
      const prev = r.key.includes('prev');
      // the arrows sit outside the photo by default; "inside" moves them 12px in from the photo's edges
      out[r.key] = { x: mode === 'out' ? 0 : Math.round(r.tx + (prev ? F.left + 12 - r.left : F.left + F.width - 12 - (r.left + r.width))) };
    });
    savePosMany(out, w.__hjAdmin.bp());
  }
  function useImage(path) {
    const it = cmItem(cm.sel);
    if (it && (designOf(it) || {}).type === 'frame') return patchEl(it, { src: path });
    if (it && it.kind === 'image') {
      if (isTemplate(cm.key) && it.scope === 'page') { toast('Product and category photos come from Products / categories, not from the template.', true); return; }
      return patchItem(it, { src: path });
    }
    placeImage(path, null, null, null);
  }
  // A new frame holding the photo, at the photo's own proportions
  function placeImage(path, sec, x, y) {
    const img = new Image();
    img.onload = () => {
      const w = 300; const h = Math.round(w * img.naturalHeight / Math.max(1, img.naturalWidth));
      addDesignEl({ type: 'frame', shape: 'rect', src: path, alt: '', w, h, ...(x != null ? { x: Math.max(0, x - 10), y: Math.max(0, y - Math.round(h / 2)) } : {}) }, sec);
      toast('Photo placed. Add ALT text in Properties.');
    };
    img.onerror = () => toast('Could not load that image.', true);
    img.src = imgSrc(path);
  }

  function renderLayers() {
    const S = cm.scan; if (!S) return;
    if (cm.lyTab === 'media') return renderMediaPanel();
    const P = pageData(cm.key);
    const hidden = new Set([...(P.hidden || [])]);
    const row = (i) => {
      const o = cmOverride(i); const locked = isLocked(i.key, i.scope);
      return `<li class="ly-el ${cm.sel === i.key ? 'on' : ''}"><button type="button" class="ly-name" data-cmsel="${esc(i.key)}" ${locked ? 'aria-disabled="true"' : ''}>
        <span class="ly-k">${i.design && KIND_ICON[i.type] && i.type !== 'text' ? KIND_ICON[i.type] : i.kind === 'design' ? KIND_ICON[i.type] : i.tag === 'img' ? KIND_ICON.image : /^h[1-6]$/.test(o.tag || i.tag) ? (o.tag || i.tag).toUpperCase() : KIND_ICON[i.kind]}</span><span class="ly-t">${(P.groups || []).some((g) => g.includes(i.key)) ? '<span title="Grouped">⧉ </span>' : ''}${esc(itemLabel(i).slice(0, 60))}</span></button>
        <button type="button" class="ly-ic" data-eltog="${esc(i.key)}" aria-label="${o.hidden ? 'Show' : 'Hide'} element" title="${o.hidden ? 'Show' : 'Hide'}">${o.hidden ? '◌' : '●'}</button>
        <button type="button" class="ly-ic" data-ellock="${esc(i.key)}" data-scope="${i.scope}" aria-label="${locked ? 'Unlock' : 'Lock'} element" title="${locked ? 'Unlock' : 'Lock'}">${locked ? '🔒' : '🔓'}</button></li>`;
    };
    const section = (key, label, scope, n, s) => {
      const items = S.items.filter((i) => i.section === key);
      const open = cm.open[key];
      return `<li class="ly-sec ${cm.secSel === key && !cm.sel ? 'on' : ''} ${hidden.has(key) ? 'off' : ''}" ${scope === 'page' ? `draggable="true" data-sec="${esc(key)}"` : ''}>
        <div class="ly-row">${scope === 'page' ? '<span class="grip" aria-hidden="true">⋮⋮</span>' : ''}
          <button type="button" class="ly-car" data-lyopen="${esc(key)}" aria-expanded="${!!open}" aria-label="Expand">${open ? '▾' : '▸'}</button>
          <button type="button" class="ly-name" data-secsel="${esc(key)}" title="Double-click to rename"><span class="ly-t"><b>${esc(label)}</b></span>${S.overflow && S.overflow.includes(key) ? '<span class="pill high" title="Content is wider than the screen at this size">Overflow</span>' : ''}</button>
          ${scope === 'page' ? `<button type="button" class="ly-ic" data-sectog="${esc(key)}" aria-label="${hidden.has(key) ? 'Show' : 'Hide'} section">${hidden.has(key) ? '◌' : '●'}</button>` : ''}</div>
        ${open ? `<ul class="ly-els">${items.map(row).join('') || '<li class="small muted" style="padding:6px 10px">No editable text or images.</li>'}</ul>` : ''}</li>`;
    };
    $('#st-layers').innerHTML = `<div class="seg ly-tabs" role="tablist"><button type="button" data-lytab="layers" aria-pressed="true">Layers</button><button type="button" data-lytab="media" aria-pressed="false">Media</button></div>
      <button type="button" class="ly-page ${!cm.sel && !cm.secSel ? 'on' : ''}" data-cm="page-props">⚙ Page settings</button>
      ${lockedKeys().length ? `<button type="button" class="btn btn-sm" data-cm="unlock-all" style="width:100%;margin-top:var(--s2)">🔓 Unlock all (${lockedKeys().length})</button>` : ''}
      <h4 class="ly-h">Sections</h4>
      <ol class="ly-list" id="cm-secs">${S.sections.map((s, n) => section(s.key, secLabel(s, n), 'page', n, s)).join('') || '<li class="small muted">This page has no sections yet.</li>'}</ol>
      <div class="row-flex" style="margin-top:var(--s2)"><button class="btn btn-sm" data-cm="add-section-menu" style="flex:1">+ Section</button><button class="btn btn-sm btn-primary" data-cm="add-el-menu" style="flex:1">+ Element</button></div>
      <h4 class="ly-h">Shared on every page</h4>
      <ul class="ly-list">${Object.entries(GLOBAL_NAMES).map(([k, v]) => section(k, layerName(k, 'global', v), 'global')).join('')}</ul>`;
  }

  // ----- properties panel (page / section / element) -----
  const NONE_OK = { 'data-ebg': 'No background', 'data-ebd': 'No border' };
  const PICK_FIELD = { 'data-swatch': 'color', 'data-ebg': 'bg', 'data-ebd': 'borderColor', 'data-ehbg': 'hoverBg', 'data-ehc': 'hoverColor' };
  const swatchRow = (attr, current) => `<div class="row-flex">${SWATCHES.map((c) => `<button type="button" class="sw ${current === c ? 'on' : ''}" style="background:${c}" ${attr}="${c}" aria-label="Colour ${c}"></button>`).join('')}
    <button type="button" class="sw ${!current ? 'on' : ''}" ${attr}="" aria-label="Default colour" title="Default">∅</button>
    ${NONE_OK[attr] ? `<button type="button" class="sw ${current === 'none' ? 'on' : ''}" ${attr}="none" aria-label="${NONE_OK[attr]}" title="${NONE_OK[attr]}">⊘</button>` : ''}
    ${PICK_FIELD[attr] ? `<input type="color" class="sw-pick" data-cpick="${PICK_FIELD[attr]}" value="${/^#[0-9a-f]{6}$/i.test(current || '') ? current : '#C56B82'}" aria-label="Any colour" title="Any colour">` : ''}</div>`;
  const numField = (id, label, attr, value, ph = 'Default', min = 0, max = 400, step = 1) =>
    `<div><label for="${id}">${label}</label><input id="${id}" ${attr} type="number" min="${min}" max="${max}" step="${step}" value="${value == null ? '' : esc(value)}" placeholder="${ph}"></div>`;
  const group = (title, body, open = true) => `<details class="pg" ${open ? 'open' : ''}><summary>${title}</summary><div class="grid2">${body}</div></details>`;

  function renderProps() {
    const box = $('#st-props'); if (!box || !cm.scan) return;
    if (cm.multi && cm.multi.length > 1) return alignProps(box);
    if (cm.sel && cmItem(cm.sel)) return elementProps(box, cmItem(cm.sel));
    if (cm.secSel) return sectionProps(box, cm.secSel);
    pageProps(box);
  }

  function pageProps(box) {
    const P = pageData(cm.key); const S = cm.scan; const seo = P.seo || {};
    const imgs = S.items.filter((i) => i.kind === 'image' && i.scope === 'page');
    const noAlt = imgs.filter((i) => !((cmOverride(i).alt != null ? cmOverride(i).alt : i.alt) || '').trim()).length;
    const titles = Object.entries(cm.eff.pages).filter(([r, p]) => r !== cm.key && p.seo && p.seo.title).map(([, p]) => p.seo.title);
    const warn = [];
    if (isTemplate(cm.key)) warn.push('Templates hold layout and styling. Page titles come from each category or product.');
    else {
      if (S.h1 === 0) warn.push('This page has no H1 heading.');
      if (S.h1 > 1) warn.push(`This page has ${S.h1} H1 headings; use one.`);
      if (!seo.title) warn.push('No custom SEO title: the site title is used.');
      if (seo.title && titles.includes(seo.title)) warn.push('Another page already uses this SEO title.');
    }
    if (noAlt) warn.push(`${noAlt} image(s) have no ALT text.`);
    if (S.overflow && S.overflow.length) warn.push(`${S.overflow.length} section(s) overflow the screen at ${S.width}px wide.`);
    const stale = (S.missing || []).filter((m) => m.layer === 'page' || (m.layer === 'template' && isTemplate(cm.key)));
    if (stale.length) warn.push(`${stale.length} saved edit(s) no longer match anything on this page (the page layout changed).${isTemplate(cm.key) ? ' Some may only exist on other products.' : ''}`);
    const outline = S.items.filter((i) => /^h[1-6]$/.test(cmOverride(i).tag || i.tag) && i.scope === 'page');
    box.innerHTML = `<h3 class="pp-h">Page settings</h3>
      ${cm.key.startsWith('p/') ? group('Page', `<div class="full"><label for="pg-name">Page name</label><input id="pg-name" data-pg="name" value="${esc((P.meta || {}).name || '')}"></div>
        <p class="full help">Address: #${esc(cm.key)}</p>`) : ''}
      ${group('Background', `<div class="full"><label>Page background colour</label>${swatchRow('data-pgbg', (P.style || {}).bg)}</div>`)}
      ${isTemplate(cm.key) ? '' : group('SEO', `
        <div class="full"><label for="seo-t">SEO title <span class="count" id="seo-tc"></span></label><input id="seo-t" data-seo="title" value="${esc(seo.title || '')}" placeholder="${esc(S.title)}"></div>
        <div class="full"><label for="seo-d">Meta description <span class="count" id="seo-dc"></span></label><textarea id="seo-d" data-seo="description" rows="3">${esc(seo.description || '')}</textarea></div>
        <div class="full"><div class="snippet"><div class="u">houseofjewelux.com › ${esc(cm.route)}</div><div class="t" id="seo-st"></div><div class="d" id="seo-sd"></div></div></div>
        <div class="full"><label>Heading outline</label><ul class="log">${outline.map((i) => { const t = cmOverride(i).tag || i.tag; return `<li class="small" style="padding-left:${(Number(t[1]) - 1) * 12}px"><span class="pill">${t.toUpperCase()}</span> ${esc((cmOverride(i).text || i.text).slice(0, 60))}</li>`; }).join('') || '<li class="small muted">No headings.</li>'}</ul></div>
        <p class="full help">Canonical, robots and Open Graph are set once for the whole site in Homepage SEO (the site is one page with #addresses, so per-page tags are not read by Google).</p>`)}
      ${group('Checks', `<div class="full">${warn.length ? `<ul class="log">${warn.map((w) => `<li class="small">⚠ ${esc(w)}</li>`).join('')}</ul>` : '<p class="small" style="margin:0">✓ No problems found.</p>'}
        ${stale.length && !isTemplate(cm.key) ? '<button class="btn btn-sm" data-cm="drop-stale" style="margin-top:var(--s2)">Remove outdated edits</button>' : ''}</div>`)}
      ${group('Version history', '<div class="full" id="hist"><div class="skel" style="height:80px"></div></div>', false)}`;
    const upd = () => { const t = $('#seo-t'); if (!t) return; const d = $('#seo-d');
      $('#seo-tc').textContent = t.value.trim().length + ' / 60'; $('#seo-tc').classList.toggle('over', t.value.trim().length > 60);
      $('#seo-dc').textContent = d.value.trim().length + ' / 160'; $('#seo-dc').classList.toggle('over', d.value.trim().length > 160);
      $('#seo-st').textContent = t.value.trim() || S.title; $('#seo-sd').textContent = d.value.trim() || '(the site default description)'; };
    upd();
    box.querySelectorAll('[data-seo]').forEach((el) => el.addEventListener('input', upd));
    box.querySelector('details:last-of-type').addEventListener('toggle', (e) => { if (e.target.open) cmHistory(); }, { once: true });
  }

  function sectionProps(box, key) {
    const global = Object.keys(GLOBAL_NAMES).includes(key);
    const pk = global ? '*' : cm.key;
    const P = pageData(pk); const st = (P.sectionStyle || {})[key] || {};
    const s = cm.scan.sections.find((x) => x.key === key);
    const c = !global && customOf(key);
    const vis = (P.hidden || []).includes(key) ? 'hidden' : (P.hideMobile || []).includes(key) ? 'mobile' : (P.hideDesktop || []).includes(key) ? 'desktop' : 'all';
    const lib = c && c.type === 'library' ? (cm.eff.library || []).find((l) => l.id === c.ref) : null;
    const src = lib || c;
    box.innerHTML = `<h3 class="pp-h">${esc(global ? GLOBAL_NAMES[key] : secLabel(s || { key, label: '' }, 0))}</h3>
      ${global ? `<p class="note small">Shared component: changes appear on all pages of the website.</p>` : ''}
      ${src ? group('Content', customFields(src, !!lib)) : ''}
      ${group('Design', `
        <div class="full"><label>Background colour</label>${swatchRow('data-ssbg', st.bg)}</div>
        <div><label for="ss-grad">Gradient</label><select id="ss-grad" data-ss="grad">${[['', 'None'], ['gold', 'Champagne gold'], ['champagne', 'Champagne'], ['wine', 'Burgundy wine'], ['espresso', 'Espresso'], ['ivory', 'Ivory'], ['rose', 'Rose']].map(([v, l]) => `<option value="${v}" ${(st.grad || '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        ${numField('ss-ga', 'Gradient angle (°)', 'data-ss="gradAngle"', st.gradAngle, '135', 0, 360)}
        <div class="full"><label>Text colour</label>${swatchRow('data-sscolor', st.color)}</div>
        ${numField('ss-pt', 'Padding top (px)', 'data-ss="pt"', st.pt)}${numField('ss-pb', 'Padding bottom (px)', 'data-ss="pb"', st.pb)}
        ${numField('ss-mh', 'Minimum height (px)', 'data-ss="minH"', st.minH, 'Auto', 0, 2000)}
        <div><label for="ss-al">Content alignment</label><select id="ss-al" data-ss="align">${[['', 'Default'], ['left', 'Left'], ['center', 'Centre'], ['right', 'Right']].map(([v, l]) => `<option value="${v}" ${(st.align || '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        ${numField('ss-op', 'Opacity (0.1–1)', 'data-ss="opacity"', st.opacity, '1', 0.1, 1, 0.05)}
        <div class="full"><label>Background image</label><div class="row-flex">${st.bgImage ? `<img src="${esc(imgSrc(st.bgImage))}" alt="" style="width:64px;height:44px;object-fit:cover;border-radius:6px">` : ''}
          <button class="btn btn-sm" data-cm="ss-bgimg">Choose</button>${st.bgImage ? '<button class="btn btn-sm" data-cm="ss-bgimg-clear">Remove</button>' : ''}</div></div>`)}
      ${global ? '' : group('Visibility', `<div class="full"><select data-secvis="${esc(key)}">${[['all', 'Visible everywhere'], ['mobile', 'Hide on mobile'], ['desktop', 'Hide on desktop'], ['hidden', 'Hidden']].map(([v, l]) => `<option value="${v}" ${vis === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>`)}
      <div class="row-flex" style="margin-top:var(--s3)">
        <button class="btn btn-sm" data-cm="rename-sec">Rename layer</button>
        ${c && !lib ? '<button class="btn btn-sm" data-cm="save-to-library">Save to library</button><button class="btn btn-sm" data-cm="dup-sec">Duplicate</button>' : ''}
        ${c ? '<button class="btn btn-sm btn-danger" data-cm="del-sec">Delete section</button>' : ''}
        <button class="btn btn-sm" data-cm="reset-sec">Reset design</button></div>
      ${!c && !global ? '<p class="help">Built-in section: you can restyle, hide or move it. It cannot be deleted or duplicated because it contains site features (sliders, forms, product grids).</p>' : ''}
      ${global || c ? '' : `<p class="help">Click text or images inside it on the canvas to edit them.</p>`}`;
  }

  function customFields(c, isLib) {
    if (isLib) return `<p class="full note small">Linked to the library section "${esc(c.heading || c.type)}". Edit it in the Section library to change it everywhere.</p>`;
    if (c.type === 'divider') return '<p class="full help">A thin gold divider line.</p>';
    if (c.type === 'spacer') return numField('c-h', 'Height (px)', 'data-c="height"', c.height || 64, '64', 8, 400);
    const hasImg = ['banner', 'split', 'image'].includes(c.type);
    return `
      ${c.type !== 'image' ? `<div class="full"><label for="c-heading">Heading</label><input id="c-heading" data-c="heading" value="${esc(c.heading || '')}"></div>
      <div class="full"><label for="c-text">Text</label><textarea id="c-text" data-c="text" rows="4">${esc(c.text || '')}</textarea></div>` : ''}
      ${hasImg ? `<div class="full row-flex"><img src="${esc(imgSrc(c.image || ''))}" alt="" style="width:96px;height:72px;object-fit:cover;border-radius:var(--r-sm);background:var(--line)">
        <button class="btn btn-sm" data-cm="custom-pick">Choose image</button><button class="btn btn-sm" data-cm="custom-upload">Upload</button></div>
        <div class="full"><label for="c-alt" class="req">Image ALT text</label><input id="c-alt" data-c="alt" value="${esc(c.alt || '')}"></div>` : ''}
      ${['text', 'banner', 'split', 'cta'].includes(c.type) ? `<div><label for="c-bl">Button label</label><input id="c-bl" data-c="buttonLabel" value="${esc(c.buttonLabel || '')}"></div>
      <div><label for="c-bh">Button link</label><input id="c-bh" data-c="buttonHref" list="dl-routes" value="${esc(c.buttonHref || '')}" placeholder="#collections/all"></div>
      <div><label for="c-align">Alignment</label><select id="c-align" data-c="align"><option value="center" ${c.align !== 'left' ? 'selected' : ''}>Centre</option><option value="left" ${c.align === 'left' ? 'selected' : ''}>Left</option></select></div>` : ''}
      <datalist id="dl-routes">${STATIC_PAGES.map(([r, n]) => `<option value="#${r}">${n}</option>`).join('')}</datalist>`;
  }

  function elementProps(box, it) {
    const o = cmOverride(it);
    const D = designOf(it);
    const tpl = (isTemplate(cm.key) && it.scope === 'page') || !!it.repeat;
    const val = (k, def) => esc(o[k] != null ? o[k] : def == null ? '' : def);
    const sel = (id, attr, opts, cur) => `<select id="${id}" ${attr}>${opts.map(([v, l]) => `<option value="${v}" ${String(cur == null ? '' : cur) === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
    const isBtn = it.kind === 'link' || it.tag === 'button';
    const P = (o.pos || {})[curBp()] || {};
    const posGroup = group('Position & size', `
      <p class="full help" style="margin:0">Editing <b>${bpName[curBp()]}</b>. Each screen size keeps its own position; switch the preview size to edit another.</p>
      ${numField('p-x', 'X offset (px)', 'data-p="x"', P.x, '0', -3000, 3000)}${numField('p-y', 'Y offset (px)', 'data-p="y"', P.y, '0', -3000, 3000)}
      ${numField('p-w', 'Width (px)', 'data-p="w"', P.w, 'Auto', 8, 4000)}${numField('p-h', 'Height (px)', 'data-p="h"', P.h, 'Auto', 8, 4000)}
      ${numField('p-r', 'Rotation (°)', 'data-p="r"', P.r, '0', -360, 360)}
      <div class="full"><label>Layer order <span class="small muted">(z = ${P.z || 0})</span></label><div class="row-flex"><button type="button" class="btn btn-sm" data-zorder="top" title="Bring to front (Shift+])">⤒ Front</button><button type="button" class="btn btn-sm" data-zorder="1" title="Bring forward (])">⬆ Forward</button><button type="button" class="btn btn-sm" data-zorder="-1" title="Send backward ([)">⬇ Backward</button><button type="button" class="btn btn-sm" data-zorder="bottom" title="Send to back (Shift+[)">⤓ Back</button></div></div>
      <div class="full row-flex"><button type="button" class="btn btn-sm" data-al="secc">Centre in section</button><button type="button" class="btn btn-sm" data-al="pagec">Centre on page</button>
        <button type="button" class="btn btn-sm" data-cm="reset-pos">Reset (this size)</button>
        ${curBp() !== 'd' ? `<button type="button" class="btn btn-sm" data-cm="pos-inherit" title="Use the position and size from the larger screen">Copy from ${curBp() === 't' ? 'desktop' : 'tablet'}</button>` : ''}</div>
      <p class="full help" style="margin:0">Drag the element on the canvas, or use the handles to resize and rotate. Moves are an offset from its place in the layout, so the rest of the page keeps flowing.</p>`);
    const range = (id, label, attr, v, min, max, step, unit) => `<div><label for="${id}">${label} <span class="small muted" data-rv="${id}">${v}${unit}</span></label><input id="${id}" ${attr} type="range" min="${min}" max="${max}" step="${step}" value="${v}" data-unit="${unit}"></div>`;
    const adjustGroup = () => group('Adjust image', `
        <p class="full help" style="margin:0">Presentation only: the original photo is not changed. Keep metal and stone colours true to the real piece.</p>
        ${range('e-br', 'Brightness', 'data-e="brightness"', o.brightness != null ? o.brightness : 100, 50, 150, 1, '%')}${range('e-ct', 'Contrast', 'data-e="contrast"', o.contrast != null ? o.contrast : 100, 50, 150, 1, '%')}
        ${range('e-sa', 'Saturation', 'data-e="saturate"', o.saturate != null ? o.saturate : 100, 0, 200, 1, '%')}
        <div><label>Flip</label><label class="check"><input type="checkbox" data-e="flipH" ${o.flipH ? 'checked' : ''}> Horizontal</label><label class="check"><input type="checkbox" data-e="flipV" ${o.flipV ? 'checked' : ''}> Vertical</label></div>`, false);
    const boxGroup = (title, open) => group(title, `
        <div class="full"><label>${it.type === 'shape' ? 'Fill' : 'Background'}</label>${swatchRow('data-ebg', o.bg)}</div>
        <div><label for="e-grad">Gradient</label>${sel('e-grad', 'data-e="grad"', [['', 'None'], ['gold', 'Champagne gold'], ['champagne', 'Champagne'], ['wine', 'Burgundy wine'], ['espresso', 'Espresso'], ['ivory', 'Ivory'], ['rose', 'Rose']], o.grad || '')}</div>${numField('e-ga', 'Gradient angle (°)', 'data-e="gradAngle"', o.gradAngle, '135', 0, 360)}
        <div class="full"><label>Border colour</label>${swatchRow('data-ebd', o.borderColor)}</div>
        ${numField('e-bw', 'Border width (px)', 'data-e="borderWidth"', o.borderWidth, '1', 0, 20)}${numField('e-rad', 'Corner radius (px)', 'data-e="radius"', o.radius, 'Default', 0, 999)}
        <div><label for="e-sh">Shadow</label>${sel('e-sh', 'data-e="shadow"', [['', 'Default'], ['none', 'None'], ['soft', 'Soft'], ['strong', 'Strong'], ['glow', 'Gold glow']], o.shadow || '')}</div>
        ${numField('e-op', 'Opacity (0.05–1)', 'data-e="opacity"', o.opacity, '1', 0.05, 1, 0.05)}
        ${it.type === 'text' ? numField('e-px', 'Padding left/right (px)', 'data-e="padX"', o.padX, '0', 0, 120) + numField('e-py', 'Padding top/bottom (px)', 'data-e="padY"', o.padY, '0', 0, 120) : ''}`, open);
    const effectsGroup = group('Animation & hover', `
        <div><label for="e-anim">Entrance</label>${sel('e-anim', 'data-e="anim"', [['', 'None'], ['fade', 'Fade in'], ['up', 'Slide up'], ['down', 'Slide down'], ['left', 'Slide from left'], ['right', 'Slide from right'], ['zoom', 'Scale in'], ['rotate', 'Rotate in'], ['pop', 'Pop'], ['bounce', 'Bounce in'], ['flip', 'Flip'], ['blur', 'Blur in'], ['drop', 'Drop in'], ['wipe', 'Wipe reveal']], o.anim || '')}</div>
        <div><label for="e-aon">Starts</label>${sel('e-aon', 'data-e="animOn"', [['', 'When scrolled into view'], ['load', 'When the page opens']], o.animOn || '')}</div>
        ${numField('e-adur', 'Duration (s)', 'data-e="animDur"', o.animDur, '0.8', 0.1, 5, 0.1)}${numField('e-adel', 'Delay (s)', 'data-e="animDelay"', o.animDelay, '0', 0, 5, 0.1)}
        <div><label for="e-aease">Easing</label>${sel('e-aease', 'data-e="animEase"', [['', 'Smooth (luxury)'], ['ease', 'Ease out'], ['inout', 'Ease in-out'], ['linear', 'Linear']], o.animEase || '')}</div>
        <div><label for="e-loop">Keeps moving</label>${sel('e-loop', 'data-e="loop"', [['', 'No'], ['float', 'Float'], ['pulse', 'Pulse'], ['spin', 'Slow spin'], ['sway', 'Sway'], ['shimmer', 'Shimmer'], ['glow', 'Gold glow'], ['breathe', 'Breathe']], o.loop || '')}</div>
        <div><label for="e-hov">On hover</label>${sel('e-hov', 'data-e="hover"', [['', 'Nothing'], ['lift', 'Lift'], ['grow', 'Grow'], ['tilt', 'Tilt'], ['float', 'Float + shadow'], ['glow', 'Gold glow'], ['bright', 'Brighten'], ['dim', 'Dim']], o.hover || '')}</div>
        <div class="full row-flex"><button type="button" class="btn btn-sm" data-cm="anim-preview" ${o.anim || o.loop ? '' : 'disabled'}>▶ Preview animation</button></div>
        <p class="full help" style="margin:0">Visitors who turn off motion in their device settings see no animation.</p>`, false);
    const designGroup = () => {
      if (!D) return '';
      const de = (k) => esc(D[k] != null ? D[k] : '');
      const dsel = (id, k, opts) => sel(id, `data-de="${k}"`, opts, D[k] || '');
      if (D.type === 'frame') {
        const fx = D.fx != null ? D.fx : 50; const fy = D.fy != null ? D.fy : 50; const z = D.zoom || 1;
        return group('Frame', `
          <div class="full row-flex" style="flex-wrap:nowrap;align-items:flex-start">${D.src ? `<img src="${esc(imgSrc(D.src))}" alt="" style="width:96px;height:96px;object-fit:cover;border-radius:var(--r-sm);object-position:${fx}% ${fy}%">` : '<div class="frame-empty">No image</div>'}
            <div class="row-flex"><button class="btn btn-sm btn-primary" data-cm="frame-pick">${D.src ? 'Replace image' : 'Choose image'}</button><button class="btn btn-sm" data-cm="frame-upload">Upload</button>${D.src ? '<button class="btn btn-sm" data-cm="frame-clear">Remove</button>' : ''}</div></div>
          ${D.src ? `<div class="full"><label class="req" for="d-alt">ALT text</label><input id="d-alt" data-de="alt" value="${de('alt')}" placeholder="Describe what the image shows"></div>
          ${range('d-zoom', 'Zoom', 'data-de="zoom"', z, 1, 4, 0.05, '×')}<div></div>
          ${range('d-fx', 'Focus left–right', 'data-de="fx"', fx, 0, 100, 1, '%')}${range('d-fy', 'Focus top–bottom', 'data-de="fy"', fy, 0, 100, 1, '%')}
          <p class="full help" style="margin:0">Zoom and focus crop the image inside the frame. Replacing the image keeps the frame's size.</p>` : ''}
          <div><label for="d-shape">Shape</label>${dsel('d-shape', 'shape', [['rect', 'Rectangle'], ['square', 'Square'], ['rounded', 'Rounded'], ['circle', 'Circle'], ['oval', 'Oval'], ['arch', 'Arch'], ['hexagon', 'Hexagon'], ['diamond', 'Diamond'], ['star', 'Star'], ['triangle', 'Triangle']])}</div>
          <div><label for="d-asp">Proportions</label>${dsel('d-asp', 'aspect', [['', 'Free (unlocked)'], ['1 / 1', 'Locked 1:1'], ['4 / 5', 'Locked 4:5'], ['3 / 4', 'Locked 3:4'], ['2 / 3', 'Locked 2:3'], ['16 / 9', 'Locked 16:9'], ['3 / 2', 'Locked 3:2']])}</div>`);
      }
      if (D.type === 'shape') return group('Shape', `<div class="full"><label for="d-shape">Shape</label>${dsel('d-shape', 'shape', [['rect', 'Rectangle'], ['rounded', 'Rounded'], ['circle', 'Circle'], ['oval', 'Oval'], ['triangle', 'Triangle'], ['diamond', 'Diamond'], ['hexagon', 'Hexagon'], ['pentagon', 'Pentagon'], ['star', 'Star'], ['arch', 'Arch']])}</div>
          <p class="full help" style="margin:0">Colour: Fill, below. Size and angle: drag the handles or use Position & size.</p>`);
      if (D.type === 'line') return group('Line', `
          ${numField('d-th', 'Thickness (px)', 'data-de="thickness"', D.thickness, '2', 1, 40)}
          <div><label for="d-ls">Style</label>${dsel('d-ls', 'lineStyle', [['solid', 'Solid'], ['dashed', 'Dashed'], ['dotted', 'Dotted'], ['double', 'Double']])}</div>
          <div><label for="d-ar">Ends</label>${dsel('d-ar', 'arrow', [['none', 'Plain'], ['end', 'Arrow at the end'], ['both', 'Arrows at both ends']])}</div>
          <div class="full"><label>Colour</label>${swatchRow('data-swatch', o.color)}</div>
          <p class="full help" style="margin:0">Length = width. Direction = rotation (top handle; Shift snaps to 45°).</p>`);
      if (D.type === 'icon') return group('Icon', `
          <div><label for="d-ic">Icon</label>${dsel('d-ic', 'icon', [...(String(D.icon || '').startsWith('lc-') ? [[D.icon, prettify(D.icon.slice(3)) + ' (library)']] : []), ...Object.keys(iconSet()).map((k) => [k, prettify(k)])])}</div>
          <p class="full help" style="margin:0">More icons: + Element → search (2,000+ icons).</p>
          ${numField('d-st', 'Line weight', 'data-de="stroke"', D.stroke, '1.5', 0.5, 4, 0.25)}
          <div class="full"><label for="d-alt">Label for screen readers</label><input id="d-alt" data-de="alt" value="${de('alt')}"></div>
          <div class="full"><label>Colour</label>${swatchRow('data-swatch', o.color)}</div>`);
      if (D.type === 'graphic') return group('Graphic', `
          <div><label for="d-g">Design</label>${dsel('d-g', 'g', Object.keys(graphicSet()).map((k) => [k, prettify(k)]))}</div>
          ${numField('d-st', 'Line weight', 'data-de="stroke"', D.stroke, '1.5', 0.5, 6, 0.25)}
          <div class="full"><label class="check"><input type="checkbox" data-de="stretch" ${D.stretch ? 'checked' : ''}> Stretch to the box (otherwise keeps its shape)</label></div>
          <div class="full"><label>Colour</label>${swatchRow('data-swatch', o.color)}</div>`);
      if (D.type === 'video') return group('Video / map', `
          <div class="full"><label for="d-url">YouTube, Vimeo or Google Maps link</label><input id="d-url" data-de="url" value="${de('url')}" placeholder="https://www.youtube.com/watch?v=…"></div>
          <p class="full help" style="margin:0">For a map: Google Maps → Share → Embed a map → copy only the https://www.google.com/maps/embed?pb=… link.</p>
          <div class="full row-flex"><button class="btn btn-sm" data-cm="media-video">${D.src ? 'Replace uploaded video' : 'Or upload a video (MP4, up to 15 MB)'}</button>${D.src ? '<button class="btn btn-sm" data-cm="media-video-clear">Remove upload</button>' : ''}</div>
          ${D.src ? `<div class="full"><label class="check"><input type="checkbox" data-de="autoplay" ${D.autoplay ? 'checked' : ''}> Play silently on loop (no controls)</label></div>` : ''}
          <div class="full"><label for="d-alt">Title for screen readers</label><input id="d-alt" data-de="alt" value="${de('alt')}"></div>`);
      if (D.type === 'audio') return group('Music player', `
          <div class="full"><label for="d-lab">Label</label><input id="d-lab" data-de="label" value="${de('label')}"></div>
          <div class="full row-flex"><button class="btn btn-sm btn-primary" data-cm="media-audio">${D.src ? 'Replace music' : 'Upload music (MP3, M4A, OGG, WAV, up to 15 MB)'}</button></div>
          <p class="full help" style="margin:0">${D.src ? esc(D.src) + ' · ' : ''}Plays only when a visitor taps it (browsers block music that starts by itself). Use music you have the rights to.</p>
          <div class="full"><label class="check"><input type="checkbox" data-de="loop" ${D.loop === false ? '' : 'checked'}> Repeat</label></div>`);
      if (D.type === 'countdown') return group('Countdown', `
          <div class="full"><label for="d-until">Ends at</label><input id="d-until" type="datetime-local" data-de="until" value="${de('until')}"></div>
          <div class="full"><label for="d-lab">Label</label><input id="d-lab" data-de="label" value="${de('label')}"></div>
          <p class="full help" style="margin:0">Counts down to this date and time in each visitor's own time zone; shows 00 after it ends.</p>`);
      if (D.type === 'text') return group('Text box', `<div><label for="d-tag">Heading level (SEO)</label>${dsel('d-tag', 'tag', [['h1', 'H1'], ['h2', 'H2'], ['h3', 'H3'], ['h4', 'H4'], ['h5', 'H5'], ['h6', 'H6'], ['p', 'Paragraph']])}</div>
          <p class="full help" style="margin:0">The level is for search engines and screen readers; the look comes from Typography.</p>`, false);
      return '';
    };
    const elButtons = D ? `<div class="row-flex" style="margin-top:var(--s3)"><button class="btn btn-sm" data-cm="el-dup" title="Ctrl+D">Duplicate</button><button class="btn btn-sm" data-cm="el-copy" title="Ctrl+C">Copy</button>
        <button class="btn btn-sm btn-danger" data-cm="el-del" title="Delete">Delete</button></div>` : '';
    const W = pvWin(); const chain = W && W.__hjAdmin.chain ? W.__hjAdmin.chain(it.key) : [];
    const crumbs = `<nav class="el-path" aria-label="Select a parent">${it.scope === 'global' ? '' : `<button type="button" data-secsel="${esc(it.section)}">Section</button><span>›</span>`}${chain.map((c) => `<button type="button" data-pickel="${esc(c.key)}" title="Select this parent">${esc(c.label.slice(0, 26))}</button><span>›</span>`).join('')}<b>${esc((it.label || it.tag || '').slice(0, 26))}</b></nav>`;
    let html = crumbs + `<h3 class="pp-h">${D ? EL_TYPE[D.type] : it.kind === 'frame' ? 'Photo frame' : it.kind === 'box' ? esc(it.label || 'Box') : it.kind === 'image' ? 'Image' : isBtn ? 'Button / link' : /^h[1-6]$/.test(it.tag) ? 'Heading' : 'Text'} <span class="pill">${esc(D ? D.shape || D.icon || D.tag || D.lineStyle || '' : it.tag)}</span></h3>
      <p class="small muted" style="margin-top:-8px">${esc(it.scope === 'global' ? GLOBAL_NAMES[it.section] + ' · on every page' : 'In ' + secLabel(cm.scan.sections.find((s) => s.key === it.section) || { key: it.section, label: '' }, 0))}</p>
      ${it.repeat ? '<p class="note small">Product card design: changes here apply to <b>every product card on the whole website</b> (shop, categories, wishlist, search). Names, prices and photos come from each product.</p>' : tpl && !D ? '<p class="note small">Template: text, images and links here come from each product or category, so only styling and visibility can change.</p>' : ''}` + posGroup + designGroup();
    const isArrow = /pdp-(prev|next)/.test(it.key);
    if (isArrow) html += group('Arrow position', `<div class="full row-flex"><button type="button" class="btn btn-sm" data-arrowpos="out">Outside the photo</button><button type="button" class="btn btn-sm" data-arrowpos="in">Inside the photo</button></div>
        <p class="full help" style="margin:0">Moves both arrows on <b>${bpName[curBp()]}</b>. Or drag an arrow anywhere. For a circle behind them: Background and corner radius below.</p>`);
    if (it.kind === 'box') {
      html += boxGroup('Fill, border & corners', true) + (it.tag === 'svg' ? group('Icon colour', `<div class="full">${swatchRow('data-swatch', o.color)}</div>`) : '') + effectsGroup;
    } else if (it.kind === 'frame' && !D) {
      html += group('Photo frame', `
        <p class="full help" style="margin:0">Drag the frame's handles on the canvas to any width and height, or type them above (each screen size separately). The photo always fills the frame.</p>
        <div><label for="e-aspect">Proportions</label>${sel('e-aspect', 'data-e="aspect"', [['', 'Free (drag to any size)'], ['1 / 1', 'Lock 1:1 square'], ['4 / 5', 'Lock 4:5 portrait'], ['3 / 4', 'Lock 3:4'], ['2 / 3', 'Lock 2:3'], ['3 / 2', 'Lock 3:2'], ['16 / 9', 'Lock 16:9']], o.aspect || '')}</div>
        <div><label for="e-fit">Photo in frame</label>${sel('e-fit', 'data-e="fit"', [['', 'Fill the frame (edges crop)'], ['contain', 'Show the whole photo']], o.fit || '')}</div>
        ${isTemplate(cm.key) ? '<p class="full note small" style="margin:0">Applies to every product page. The photos themselves belong to each product: drop a photo on this frame to add it to the product shown, or change photos in <a href="#" data-go="products">Products</a>.</p>' : ''}`) +
        boxGroup('Border, corners & shadow', true) + effectsGroup;
    } else if (D && !['text', 'button', 'badge'].includes(D.type)) {
      html += (D.type === 'frame' && D.src ? adjustGroup() : '') + (['line', 'icon', 'graphic'].includes(D.type) ? '' : boxGroup(D.type === 'shape' ? 'Fill & border' : 'Border & effects', D.type === 'shape')) + effectsGroup;
    } else if (it.kind === 'image') {
      const [fx, fy] = (o.objectPosition || '50% 50%').split(' ').map((v) => parseInt(v, 10));
      html += (tpl ? '' : group('Image', `
        <div class="full row-flex" style="flex-wrap:nowrap;align-items:flex-start"><img src="${esc(imgSrc(o.src || it.src))}" alt="" style="width:96px;height:96px;object-fit:cover;border-radius:var(--r-sm);background:var(--line);object-position:${fx}% ${fy}%">
          <div style="min-width:0"><p class="help" style="word-break:break-all;margin:0 0 var(--s2)">${esc(o.src || it.src)}</p><div class="row-flex"><button class="btn btn-sm" data-cm="pick-image">Replace</button><button class="btn btn-sm" data-cm="upload-image">Upload</button></div></div></div>
        <div class="full"><label class="req" for="e-alt">ALT text</label><input id="e-alt" data-e="alt" value="${val('alt', it.alt)}" placeholder="Describe what the image shows"></div>
        <div class="full"><label for="e-title">Title (tooltip)</label><input id="e-title" data-e="title" value="${val('title', '')}"></div>`)) +
      group('Crop and size', `
        <div><label for="e-aspect">Aspect ratio</label>${sel('e-aspect', 'data-e="aspect"', [['', 'Original'], ['1 / 1', '1:1'], ['4 / 5', '4:5'], ['3 / 4', '3:4'], ['16 / 9', '16:9']], o.aspect || '')}</div>
        ${numField('e-mw', 'Width (% of space)', 'data-e="maxWidth"', o.maxWidth, '100', 10, 100)}
        <div><label for="e-fx">Focus left–right <span id="fxv">${fx}%</span></label><input id="e-fx" data-e="fx" type="range" min="0" max="100" value="${fx}"></div>
        <div><label for="e-fy">Focus top–bottom <span id="fyv">${fy}%</span></label><input id="e-fy" data-e="fy" type="range" min="0" max="100" value="${fy}"></div>
        ${numField('e-rad', 'Corner radius (px)', 'data-e="radius"', o.radius, 'Default', 0, 200)}`) + adjustGroup() + effectsGroup;
    } else {
      html += (tpl && !D ? '' : group('Content', `
        <div class="full"><label for="e-text">${isBtn ? 'Label' : 'Text'}</label><textarea id="e-text" data-e="text" rows="${it.text.length > 120 ? 5 : 2}">${val('text', it.text)}</textarea>
          ${it.hasMarkup ? '<p class="help">Has formatting inside (line breaks, icons); editing makes it plain text.</p>' : ''}</div>
        ${it.kind === 'link' ? `<div class="full"><label for="e-href">Destination</label><input id="e-href" data-e="href" list="dl-routes" value="${val('href', it.href)}" placeholder="#about or https://…"><p class="help" id="href-check"></p>
          <datalist id="dl-routes">${STATIC_PAGES.map(([r, n]) => `<option value="#${r}">${n}</option>`).join('')}</datalist></div>
          <div class="full"><label class="check"><input type="checkbox" data-e="newTab" ${o.newTab ? 'checked' : ''}> Open in a new tab</label></div>` : ''}
        ${/^h[1-6]$/.test(it.tag) && !D ? `<div><label for="e-tag">Heading level (SEO)</label>${sel('e-tag', 'data-e="tag"', [1, 2, 3, 4, 5, 6].map((n) => ['h' + n, 'H' + n]), o.tag || it.tag)}</div>` : ''}`)) +
      group('Typography', `
        <div><label for="e-font">Font</label>${sel('e-font', 'data-e="font"', [['', 'Default'], ['bodoni', 'Cormorant Garamond'], ['serif', 'Site serif'], ['jost', 'Montserrat'], ['sans', 'Site sans-serif']], o.font || '')}</div>
        ${numField('e-size', 'Size (px)', 'data-e="size"', o.size, 'Default', 8, 160)}
        <div><label for="e-weight">Weight</label>${sel('e-weight', 'data-e="weight"', [['', 'Default'], ['300', 'Light'], ['400', 'Regular'], ['500', 'Medium'], ['600', 'Semibold'], ['700', 'Bold']], o.weight || '')}</div>
        ${numField('e-lh', 'Line height', 'data-e="lineHeight"', o.lineHeight, 'Default', 0.8, 4, 0.05)}
        ${numField('e-ls', 'Letter spacing (px)', 'data-e="letterSpacing"', o.letterSpacing, 'Default', -5, 20, 0.5)}
        <div><label>Align</label><div class="seg" role="group" aria-label="Text alignment">${[['', 'Auto'], ['left', 'Left'], ['center', 'Centre'], ['right', 'Right']].map(([v, l]) => `<button type="button" data-ealign="${v}" aria-pressed="${(o.align || '') === v}">${l}</button>`).join('')}</div></div>
        <div class="full"><label>Colour</label>${swatchRow('data-swatch', o.color)}</div>
        <div class="full row-flex"><label class="check"><input type="checkbox" data-e="italic" ${o.italic ? 'checked' : ''}> <i>Italic</i></label>
          ${sel('e-deco', 'data-e="deco" aria-label="Line"', [['', 'No line'], ['underline', 'Underline'], ['line-through', 'Strikethrough']], o.deco || '')}
          ${sel('e-case', 'data-e="case" aria-label="Letter case"', [['', 'Case as typed'], ['uppercase', 'UPPERCASE'], ['lowercase', 'lowercase'], ['capitalize', 'Title Case']], o.case || '')}
          ${sel('e-tsh', 'data-e="textShadow" aria-label="Text shadow"', [['', 'No text shadow'], ['soft', 'Soft shadow'], ['strong', 'Strong shadow'], ['glow', 'Glow']], o.textShadow || '')}</div>`) +
      (D && !isBtn ? boxGroup('Box: background & border', false) : '') + effectsGroup +
      (isBtn ? group('Button design', `
        <div class="full"><label>Background</label>${swatchRow('data-ebg', o.bg)}</div>
        <div><label for="e-grad">Gradient</label>${sel('e-grad', 'data-e="grad"', [['', 'None'], ['gold', 'Champagne gold'], ['champagne', 'Champagne'], ['wine', 'Burgundy wine'], ['espresso', 'Espresso'], ['ivory', 'Ivory'], ['rose', 'Rose']], o.grad || '')}</div>${numField('e-ga', 'Gradient angle (°)', 'data-e="gradAngle"', o.gradAngle, '135', 0, 360)}
        <div class="full"><label>Border colour</label>${swatchRow('data-ebd', o.borderColor)}</div>
        ${numField('e-rad', 'Corner radius (px)', 'data-e="radius"', o.radius, 'Default', 0, 200)}
        ${numField('e-px', 'Padding left/right (px)', 'data-e="padX"', o.padX, 'Default', 0, 120)}${numField('e-py', 'Padding top/bottom (px)', 'data-e="padY"', o.padY, 'Default', 0, 120)}
        ${numField('e-bw', 'Border width (px)', 'data-e="borderWidth"', o.borderWidth, '1', 0, 20)}
        <div><label for="e-sh">Shadow</label>${sel('e-sh', 'data-e="shadow"', [['', 'Default'], ['none', 'None'], ['soft', 'Soft'], ['strong', 'Strong'], ['glow', 'Gold glow']], o.shadow || '')}</div>
        ${numField('e-op', 'Opacity (0.05–1)', 'data-e="opacity"', o.opacity, '1', 0.05, 1, 0.05)}
        <div class="full"><label>Hover background</label>${swatchRow('data-ehbg', o.hoverBg)}</div>
        <div class="full"><label>Hover text colour</label>${swatchRow('data-ehc', o.hoverColor)}</div>`, false) : '');
    }
    html += group('Visibility', `<div class="full">${sel('e-vis', 'data-e="visibility"', [['all', 'Visible'], ['hidden', 'Hidden']], o.hidden ? 'hidden' : 'all')}</div>`, false) +
      `<div class="row-flex" style="margin-top:var(--s3)"><button class="btn btn-sm" data-cm="rename-el">Rename layer</button><button class="btn btn-sm" data-cm="copy-style">Copy style</button>
        <button class="btn btn-sm" data-cm="paste-style" ${cm.clip ? '' : 'disabled'}>Paste style</button>${D ? '' : '<button class="btn btn-sm" data-cm="reset-el">Restore original</button>'}</div>` + elButtons;
    box.innerHTML = html;
    const chk = $('#href-check');
    if (chk) { const p = linkProblem($('#e-href').value.trim()); chk.textContent = p ? '⚠ ' + p : '✓ Link looks valid'; chk.style.color = p ? 'var(--bad)' : 'var(--ok)'; }
  }

  // Several elements selected (Shift+click): align, distribute, match size
  function alignProps(box) {
    const btn = (a, l, t) => `<button type="button" class="btn btn-sm" data-al="${a}" title="${t || l}">${l}</button>`;
    box.innerHTML = `<h3 class="pp-h">${cm.multi.length} elements selected</h3>
      <p class="help" style="margin-top:-6px">Shift+click on the canvas or in Layers to add or remove elements. Editing <b>${bpName[curBp()]}</b>.</p>
      ${group('Align', `<div class="full row-flex">${btn('left', '⇤ Left')}${btn('hcenter', '↔ Centre')}${btn('right', 'Right ⇥')}</div>
        <div class="full row-flex">${btn('top', '⤒ Top')}${btn('vcenter', '↕ Middle')}${btn('bottom', 'Bottom ⤓')}</div>`)}
      ${group('Distribute', `<div class="full row-flex">${btn('disth', 'Equal spacing ↔', 'Distribute horizontally')}${btn('distv', 'Equal spacing ↕', 'Distribute vertically')}</div>`)}
      ${group('Match', `<div class="full row-flex">${btn('matchw', 'Same width')}${btn('matchh', 'Same height')}${btn('matchs', 'Same size')}</div>
        <p class="full help" style="margin:0">Matches the first element you selected.</p>`)}
      ${group('Centre', `<div class="full row-flex">${btn('secc', 'Centre in section')}${btn('pagec', 'Centre on page')}</div>`)}
      ${group('Group', `<div class="full row-flex"><button type="button" class="btn btn-sm" data-cm="group">${(pageData(cm.key).groups || []).some((g) => cm.multi.every((k) => g.includes(k))) ? 'Ungroup' : 'Group'} (Ctrl+G)</button>
        <button type="button" class="btn btn-sm btn-danger" data-cm="el-del">Delete</button></div><p class="full help" style="margin:0">Drag any selected element on the canvas to move them all together.</p>`)}
      <button type="button" class="btn btn-sm" data-cm="clear-multi" style="margin-top:var(--s3)">Clear selection</button>`;
  }

  // Save an element's position for one breakpoint (from a canvas drag, nudge or the number fields)
  function savePos(key, bp, pos, keepForm) {
    const it = cmItem(key); if (!it || !/^[dtm]$/.test(bp)) return;
    if (pos.w != null && ((designOf(it) || {}).aspect || (it.kind === 'frame' && cmOverride(it).aspect))) pos = { ...pos, h: null };
    cmEdit(pageKeyFor(it.scope), (p) => {
      const o = { ...(p.items[key] || {}) };
      const all = { ...(o.pos || {}) };
      const cur = { ...(all[bp] || {}), ...pos };
      Object.keys(cur).forEach((k) => { if (cur[k] == null || cur[k] === '' || Number.isNaN(cur[k]) || (cur[k] === 0 && k !== 'z')) delete cur[k]; if (k === 'z' && cur[k] === 0) delete cur[k]; });
      if (Object.keys(cur).length) all[bp] = cur; else delete all[bp];
      if (Object.keys(all).length) o.pos = all; else delete o.pos;
      if (Object.keys(o).length) p.items[key] = o; else delete p.items[key];
    }, keepForm);
  }

  // Align / distribute / centre, measured on the live canvas, saved as offsets for the current breakpoint
  function doAlign(kind) {
    const w = pvWin(); if (!w || !w.__hjAdmin.rects) return;
    const keys = cm.multi && cm.multi.length > 1 ? cm.multi : cm.sel ? [cm.sel] : [];
    const R = w.__hjAdmin.rects(keys);
    if (!R.length) return;
    const bp = w.__hjAdmin.bp();
    const minL = Math.min(...R.map((r) => r.left)); const maxR = Math.max(...R.map((r) => r.left + r.width));
    const minT = Math.min(...R.map((r) => r.top)); const maxB = Math.max(...R.map((r) => r.top + r.height));
    const first = R.find((r) => r.key === keys[0]) || R[0];
    const out = {};
    const moveTo = (r, left, top) => { out[r.key] = { ...(out[r.key] || {}), x: Math.round(r.tx + (left == null ? 0 : left - r.left)), y: Math.round(r.ty + (top == null ? 0 : top - r.top)) }; };
    if (kind === 'left') R.forEach((r) => moveTo(r, minL));
    if (kind === 'right') R.forEach((r) => moveTo(r, maxR - r.width));
    if (kind === 'hcenter') R.forEach((r) => moveTo(r, (minL + maxR) / 2 - r.width / 2));
    if (kind === 'top') R.forEach((r) => moveTo(r, null, minT));
    if (kind === 'bottom') R.forEach((r) => moveTo(r, null, maxB - r.height));
    if (kind === 'vcenter') R.forEach((r) => moveTo(r, null, (minT + maxB) / 2 - r.height / 2));
    if (kind === 'secc') R.forEach((r) => moveTo(r, r.sec.left + (r.sec.width - r.width) / 2));
    if (kind === 'pagec') R.forEach((r) => moveTo(r, (r.page - r.width) / 2));
    if (kind === 'disth' || kind === 'distv') {
      if (R.length < 3) { toast('Select three or more elements to distribute them.'); return; }
      const hz = kind === 'disth';
      const S = [...R].sort((a, b) => (hz ? a.left - b.left : a.top - b.top));
      const span = hz ? S[S.length - 1].left + S[S.length - 1].width - S[0].left : S[S.length - 1].top + S[S.length - 1].height - S[0].top;
      const gap = (span - S.reduce((n, r) => n + (hz ? r.width : r.height), 0)) / (S.length - 1);
      let at = hz ? S[0].left : S[0].top;
      S.forEach((r) => { if (hz) moveTo(r, at); else moveTo(r, null, at); at += (hz ? r.width : r.height) + gap; });
    }
    if (/^match/.test(kind)) R.forEach((r) => { if (r.key === first.key) return; out[r.key] = { ...(kind !== 'matchh' ? { w: Math.round(first.w) } : {}), ...(kind !== 'matchw' ? { h: Math.round(first.h) } : {}) }; });
    savePosMany(out, bp);
  }
  function savePosMany(out, bp) {
    if (!/^[dtm]$/.test(bp)) return;
    const d = readDraft();
    cm.undo.push(JSON.stringify(d)); cm.redo = [];
    Object.entries(out).forEach(([k, pos]) => {
      const it = cmItem(k); if (!it) return;
      const pk = pageKeyFor(it.scope);
      if (!d.pages[pk]) d.pages[pk] = Object.assign(blankPage(), clone(state.content.pages[pk] || {}));
      const o = { ...(d.pages[pk].items[k] || {}) }; o.pos = { ...(o.pos || {}) };
      const cur = { ...(o.pos[bp] || {}), ...pos };
      Object.keys(cur).forEach((x) => { if (!cur[x]) delete cur[x]; }); // 0 offset = default place
      if (Object.keys(cur).length) o.pos[bp] = cur; else delete o.pos[bp];
      if (!Object.keys(o.pos).length) delete o.pos;
      if (Object.keys(o).length) d.pages[pk].items[k] = o; else delete d.pages[pk].items[k];
    });
    writeDraft(d);
    cmSync();
  }

  // Read the element properties into its override
  function readElementForm() {
    const it = cmItem(cm.sel); if (!it) return;
    const f = (k) => $('#st-props [data-e="' + k + '"]');
    cmEdit(pageKeyFor(it.scope), (p) => {
      const o = Object.assign({}, p.items[it.key] || {});
      const set = (k, v, def) => { if (v === '' || v == null || v === def) delete o[k]; else o[k] = v; };
      const n = (k) => (f(k) && f(k).value !== '' ? Number(f(k).value) : '');
      if (f('text')) set('text', f('text').value, it.text);
      if (f('href')) set('href', f('href').value.trim(), it.href);
      if (f('newTab')) set('newTab', f('newTab').checked || null);
      if (f('tag')) set('tag', f('tag').value, it.tag);
      if (f('font')) set('font', f('font').value);
      ['size', 'lineHeight', 'letterSpacing', 'radius', 'padX', 'padY', 'maxWidth', 'borderWidth', 'opacity'].forEach((k) => { if (f(k)) set(k, n(k)); });
      if (f('shadow')) set('shadow', f('shadow').value);
      if (f('weight')) set('weight', f('weight').value);
      if (f('alt')) set('alt', f('alt').value, it.alt);
      if (f('title')) set('title', f('title').value);
      if (f('aspect')) set('aspect', f('aspect').value);
      if (f('fx')) set('objectPosition', `${f('fx').value}% ${f('fy').value}%`, '50% 50%');
      ['brightness', 'contrast', 'saturate'].forEach((k) => { if (f(k)) set(k, n(k), 100); });
      ['animDur', 'animDelay'].forEach((k) => { if (f(k)) set(k, n(k)); });
      ['flipH', 'flipV', 'italic'].forEach((k) => { if (f(k)) set(k, f(k).checked || null); });
      ['deco', 'case', 'textShadow', 'anim', 'animOn', 'animEase', 'hover', 'grad', 'fit', 'loop'].forEach((k) => { if (f(k)) set(k, f(k).value); });
      // choosing locked proportions drops the fixed height on this screen size, so the ratio takes effect
      if (it.kind === 'frame' && o.aspect && o.pos && o.pos[curBp()] && o.pos[curBp()].h) { o.pos = { ...o.pos, [curBp()]: { ...o.pos[curBp()] } }; delete o.pos[curBp()].h; }
      if (f('gradAngle')) set('gradAngle', n('gradAngle'));
      if (f('visibility')) set('hidden', f('visibility').value === 'hidden' || null);
      if (Object.keys(o).length) p.items[it.key] = o; else delete p.items[it.key];
    }, true);
  }
  function patchItem(it, patch) {
    cmEdit(pageKeyFor(it.scope), (p) => {
      const o = { ...(p.items[it.key] || {}), ...patch };
      Object.keys(o).forEach((k) => { if (o[k] === '' || o[k] == null) delete o[k]; });
      if (Object.keys(o).length) p.items[it.key] = o; else delete p.items[it.key];
    });
  }
  function patchSection(key, patch) {
    const global = Object.keys(GLOBAL_NAMES).includes(key);
    cmEdit(global ? '*' : cm.key, (p) => {
      p.sectionStyle = p.sectionStyle || {};
      const st = { ...(p.sectionStyle[key] || {}), ...patch };
      Object.keys(st).forEach((k) => { if (st[k] === '' || st[k] == null) delete st[k]; });
      if (Object.keys(st).length) p.sectionStyle[key] = st; else delete p.sectionStyle[key];
    });
  }
  function customUpdate(id, patch, keepForm) {
    cmEdit(cm.key, (p) => { const c = (p.custom || []).find((x) => x.id === id); if (c) Object.assign(c, patch); }, keepForm);
  }

  async function cmHistory() {
    let commits = [];
    try { commits = await gh(`/repos/${REPO}/commits?path=data/content.json&sha=${BRANCH}&per_page=30`); } catch (e) { /* none yet */ }
    const box = $('#hist'); if (!box) return;
    box.innerHTML = `<p class="help" style="margin:0 0 var(--s2)">Every publish is a version. Restore loads it into your draft; publish to make it live.</p>
      <ul class="log">${commits.map((c, i) => `<li><b>Version ${commits.length - i}</b> · <span class="small">${esc(c.commit.message.split('\n')[0])}</span><br>
        <span class="small muted">${esc(c.commit.author.name)} · ${esc(new Date(c.commit.author.date).toLocaleString('en-IN'))}</span>
        <div class="row-flex" style="margin-top:4px"><button class="btn btn-sm" data-vcompare="${c.sha}">Compare</button><button class="btn btn-sm" data-vrestore="${c.sha}">Restore</button></div>
        <div id="v-${c.sha}"></div></li>`).join('') || '<li class="muted small">No published versions yet.</li>'}</ul>`;
  }
  const fileAt = async (sha) => { const j = await gh(`/repos/${REPO}/contents/data/content.json?ref=${sha}`); return JSON.parse(L.fromB64(j.content)); };
  function diffPage(a, b) {
    a = a || {}; b = b || {};
    const out = [];
    const ai = a.items || {}; const bi = b.items || {};
    new Set([...Object.keys(ai), ...Object.keys(bi)]).forEach((k) => { if (JSON.stringify(ai[k]) !== JSON.stringify(bi[k])) out.push((bi[k] ? (ai[k] ? 'Changed ' : 'Added ') : 'Removed ') + 'element ' + k.split(' > ').pop()); });
    const norm = (v) => (!v || (Array.isArray(v) ? !v.length : !Object.values(v).some(Boolean)) ? null : v);
    const names = { order: 'section order', hidden: 'hidden sections', hideMobile: 'mobile-only hiding', hideDesktop: 'desktop-only hiding', custom: 'added sections', els: 'design elements (frames, shapes, text, icons)', groups: 'element groups', seo: 'SEO', sectionStyle: 'section design', style: 'page background', meta: 'page name' };
    Object.keys(names).forEach((k) => { if (JSON.stringify(norm(a[k])) !== JSON.stringify(norm(b[k]))) out.push('Changed ' + names[k]); });
    return out;
  }

  // ----- publish (page, template, shared parts, design, library) -----
  async function publishKeys(keys, extra, btn, label) {
    const d = readDraft();
    keys = keys.filter((k) => d.pages[k]);
    if (!keys.length && !extra.length) { toast('Nothing to publish.'); return false; }
    const all = (await allRoutes()).length;
    const cats = (await categories()).length;
    const reach = [];
    keys.forEach((k) => reach.push(k === '*' ? `the header/footer on all ${all} pages` : k === 'tpl:collections' ? `all ${cats} category pages` : k === 'tpl:products' ? `all ${state.products.length} product pages` : `#${k}`));
    if (extra.includes('design')) reach.push(`the colours and sizes of all ${all} pages`);
    if (extra.includes('library')) { const used = Object.entries(effective().pages).filter(([, p]) => (p.custom || []).some((c) => c.type === 'library')).map(([k]) => '#' + k); reach.push(`library sections used on ${used.length ? used.join(', ') : 'no pages yet'}`); }
    if (!confirm(`Publish to the live website?\n\nThis changes: ${reach.join('; ')}.`)) return false;
    let ok = false;
    await busy(btn, async () => {
      await loadContent(); // latest file, so other pages' published changes are kept
      const next = clone(state.content);
      keys.forEach((k) => {
        const p = d.pages[k];
        const empty = !Object.keys(p.items || {}).length && !Object.keys(p.sectionStyle || {}).length && !(p.style && p.style.bg) && !(p.order || []).length &&
          !(p.hidden || []).length && !(p.hideMobile || []).length && !(p.hideDesktop || []).length && !(p.custom || []).length && !(p.els || []).length && !(p.seo && (p.seo.title || p.seo.description)) && !k.startsWith('p/');
        if (empty) delete next.pages[k]; else next.pages[k] = { ...p, updatedAt: new Date().toISOString() };
      });
      if (extra.includes('design')) next.design = d.design;
      if (extra.includes('library')) next.library = d.library;
      state.contentSha = await putFile('data/content.json', L.toB64(JSON.stringify(next, null, 2) + '\n'), state.contentSha, `admin: publish ${label}`);
      state.content = next;
      keys.forEach((k) => delete d.pages[k]);
      if (extra.includes('design')) delete d.design;
      if (extra.includes('library')) delete d.library;
      writeDraft(d);
      toast('Published. The website updates in about a minute.');
      ok = true;
    });
    return ok;
  }
  async function allRoutes() { return [...STATIC_PAGES, ...(await categories()), ...state.products, ...landingPages()]; }

  async function cmPublish(btn) {
    const bad = cm.scan.items.filter((i) => i.kind === 'link' && 'href' in cmOverride(i) && linkProblem(cmOverride(i).href));
    if (bad.length) { toast(`Fix ${bad.length} invalid link(s) before publishing (select the link to see the problem).`, true); return; }
    if (await publishKeys(keysInPlay(), readDraft().library ? ['library'] : [], btn, `page #${cm.key}`)) cmSync();
  }

  // ----- Global design settings -----
  VIEWS.design = async () => {
    await loadContent();
    const cur = (effective().design || {}).vars || {};
    view.classList.add('wide');
    view.innerHTML = `<div class="ws"><div class="ws-head"><div class="ws-title"><a class="btn btn-sm" href="#" data-go="studio" aria-label="Back">←</a><h1>Global design settings</h1>
        <span id="ws-dirty" class="pill dirty ${readDraft().design ? '' : 'hidden'}">Unpublished changes</span></div>
        <div class="ws-actions"><button class="btn" data-cm="design-reset">Reset all</button><button class="btn btn-primary" data-cm="design-publish">Publish</button></div></div>
      <div class="ws-body" data-pane="editor"><div class="ws-editor">
        <p class="note small">These are the website's own design tokens. Every page uses them, so a change here restyles the whole site.</p>
        ${DESIGN.map(([title, rows]) => `<div class="panel"><h3>${title}</h3><div class="grid2">${rows.map(([label, vars, def]) => {
          const v = cur[vars[0]] || def; const color = def.startsWith('#');
          return `<div><label>${label}</label><div class="row-flex">${color ? `<input type="color" data-dvars="${vars.join(',')}" value="${esc(v)}" style="width:52px;padding:2px">` :
            `<input data-dvars="${vars.join(',')}" value="${esc(v)}" style="width:120px">`}<span class="small muted">${color ? esc(v) : 'Default ' + esc(def)}</span></div></div>`; }).join('')}</div></div>`).join('')}
      </div><div class="ws-preview"><div class="pv-bar"><span class="small muted">Live preview: Home page</span></div>
        <div class="pv-stage" id="pv-stage"><div class="pv-loading skel" id="pv-loading"></div><iframe id="pv" class="pv-frame" title="Design preview" src="/?hjpreview=1&amp;nomodal=1#home"></iframe></div></div></div></div>`;
    fitPreview();
    if (fitObserver) fitObserver.disconnect();
    fitObserver = new ResizeObserver(fitPreview);
    fitObserver.observe($('#pv-stage'));
  };

  // ----- Reusable section library -----
  VIEWS.library = async () => {
    await loadContent();
    const lib = effective().library || [];
    const usedOn = (id) => Object.entries(effective().pages).filter(([, p]) => (p.custom || []).some((c) => c.type === 'library' && c.ref === id)).map(([k]) => k);
    view.innerHTML = `<p><a href="#" data-go="studio">← Design Studio</a></p>
      <div class="page-head"><div><h1>Reusable section library</h1><p>Save a section from any page ("Save to library"), then add it to other pages from "+ Add section". Editing it here changes it on every page that uses it.</p></div>
        ${readDraft().library ? '<button class="btn btn-primary" data-cm="lib-publish">Publish library</button>' : ''}</div>
      ${lib.length ? lib.map((l) => `<div class="panel" data-lib-id="${esc(l.id)}"><h3>${esc(l.name || l.heading || 'Section')} <span class="pill">${esc((SECTION_TYPES.find(([t]) => t === l.type) || [, l.type])[1])}</span></h3>
        <div class="grid2">${customFields(l, false).replace(/data-c="/g, 'data-lc="').replace(/data-cm="custom-(pick|upload)"/g, 'data-cm="lib-$1"')}</div>
        <p class="help">Used on: ${usedOn(l.id).map((k) => '#' + esc(k)).join(', ') || 'no pages yet'}</p>
        <button class="btn btn-sm btn-danger" data-libdel="${esc(l.id)}">Delete from library</button></div>`).join('') : '<p class="note">The library is empty. Open a page, add a section, then choose "Save to library".</p>'}`;
  };
  function libEdit(fn) { const d = readDraft(); d.library = clone(d.library || effective().library || []); fn(d.library); writeDraft(d); }

  // ----- media library -----
  async function loadMedia() {
    const files = (await gh(`/repos/${REPO}/contents/images?ref=${BRANCH}`)).filter((f) => f.type === 'file' && /\.(jpe?g|png|webp|avif|svg)$/i.test(f.name));
    const code = (await Promise.all(['/app.js', '/index.html', '/style.css'].map((u) => fetch(u, { cache: 'no-cache' }).then((r) => r.text()).catch(() => '')))).join('\n');
    const content = effective();
    const blogPosts = await fetch('/data/blog.json', { cache: 'no-cache' }).then((r) => r.json()).then((j) => j.posts || []).catch(() => []);
    // collections and store banners (read from GitHub, so a fresh save counts at once)
    const colText = await getFile('data/collections.json').then((f) => f.text).catch(() => '');
    const storesText = await getFile('data/stores.json').then((f) => f.text).catch(() => '');
    state.media = files.map((f) => {
      const path = 'images/' + f.name;
      const uses = [];
      state.products.forEach((p) => { if ([p.image, p.hoverImage, ...(p.gallery || [])].includes(path)) uses.push('Product: ' + p.name); });
      const same = (s) => s && String(s).replace(/^\//, '') === path;
      Object.entries(content.pages).forEach(([r, p]) => {
        Object.values(p.items || {}).forEach((o) => { if (same(o.src)) uses.push('Page: #' + r); });
        Object.values(p.sectionStyle || {}).forEach((st) => { if (same(st.bgImage)) uses.push('Page: #' + r + ' (background)'); });
        (p.els || []).forEach((x) => { if (same(x.src)) uses.push('Page: #' + r + ' (frame)'); });
        (p.custom || []).forEach((c) => { if (same(c.image)) uses.push('Page: #' + r + ' (section)'); });
      });
      (content.library || []).forEach((l) => { if (same(l.image)) uses.push('Library: ' + (l.heading || l.type)); });
      blogPosts.forEach((b) => { if (same(b.coverImage)) uses.push('Blog: ' + b.title); });
      if (code.includes(f.name)) uses.push('Website design (code)');
      if (colText.includes(`"${path}"`)) uses.push('Collection');
      if (storesText.includes(`"${path}"`)) uses.push('Store banners / homepage');
      return { path, name: f.name, size: f.size, sha: f.sha, uses: [...new Set(uses)] };
    });
  }

  VIEWS.media = async () => {
    if (!state.content) await loadContent();
    if (!state.media) await loadMedia();
    view.innerHTML = `
      <p><a href="#" data-go="studio">← Design Studio</a></p>
      <div class="page-head"><div><h1>Media library</h1><p>${state.media.length} images in the website's images folder.</p></div>
        <button class="btn btn-primary" data-cm="media-upload">Upload image</button></div>
      <div class="toolbar"><input id="mq" type="search" placeholder="Search file name" aria-label="Search images">
        <select id="mf" aria-label="Filter"><option value="">All images</option><option value="used">In use</option><option value="unused">Unused</option></select></div>
      <div class="cm-imgs lib" id="mgrid"></div>
      <p class="help">ALT text belongs to each place an image is shown, so it is edited on the product or page that uses it.</p>`;
    const render = () => {
      const q = $('#mq').value.toLowerCase(); const f = $('#mf').value;
      $('#mgrid').innerHTML = state.media.filter((m) => (!q || m.name.toLowerCase().includes(q)) && (!f || (f === 'used') === m.uses.length > 0)).map((m) => `
        <div class="cm-img lib-item"><img src="${esc(imgSrc(m.path))}" alt="" loading="lazy">
          <span class="small" style="word-break:break-all"><b>${esc(m.name)}</b><br>${Math.round(m.size / 1024)} KB</span>
          <span class="small muted">${m.uses.length ? esc(m.uses.slice(0, 3).join(' · ')) + (m.uses.length > 3 ? ` +${m.uses.length - 3} more` : '') : '<span class="pill medium">Unused</span>'}</span>
          <div class="row-flex"><button class="btn btn-sm" data-mcopy="${esc(m.path)}">Copy path</button><button class="btn btn-sm" data-mrep="${esc(m.path)}">Replace</button><button class="btn btn-sm btn-danger" data-mdel="${esc(m.path)}" ${m.uses.length ? 'disabled title="In use: replace it or remove it from those places first"' : ''}>Delete</button></div></div>`).join('') || '<p class="muted">No images match.</p>';
    };
    ['#mq', '#mf'].forEach((s) => $(s).addEventListener('input', render));
    $('#mgrid').addEventListener('click', (e) => {
      const b = e.target.closest('[data-mrep]');
      if (!b) return;
      e.stopPropagation();
      const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/jpeg,image/png,image/webp,image/avif';
      input.addEventListener('change', () => { if (input.files[0]) busy(b, () => replaceMedia(b.dataset.mrep, input.files[0])); });
      input.click();
    });
    render();
  };

  // Replace = upload the new photo under a new name and point products, collections and stores at it.
  // A new name, because /images/ is cached for a year (vercel.json): the same name would keep showing the old photo.
  async function replaceMedia(oldPath, file) {
    const m = state.media.find((x) => x.path === oldPath);
    if (!confirm(`Replace "${m.name}" everywhere it is used?\n\n• ${m.uses.join('\n• ') || 'not used anywhere'}`)) return;
    const newPath = await uploadImageFile(file, m.name.replace(/\.[^.]+$/, '').slice(0, 30));
    const swap = (text) => text.split(`"${oldPath}"`).join(`"${newPath}"`).split(`"/${oldPath}"`).join(`"/${newPath}"`);
    const done = [];
    for (const f of ['data/products.json', 'data/collections.json', 'data/stores.json']) {
      let file2;
      try { file2 = await getFile(f); } catch (e) { if (e.status === 404) continue; throw e; }
      const next = swap(file2.text);
      if (next !== file2.text) { JSON.parse(next); await putFile(f, L.toB64(next), file2.sha, `admin: replace image ${oldPath} with ${newPath} in ${f}`); done.push(f); }
    }
    await loadProducts(); state.collections = null; state.media = null;
    const left = m.uses.filter((u) => /^(Page|Library|Blog|Website design)/.test(u));
    toast(`Replaced in ${done.length ? done.join(', ') : 'no data files'}.${left.length ? ' Still update by hand: ' + left.join(', ') + '.' : ''}`, left.length > 0);
    show('media');
  }

  async function deleteMedia(path, btn) {
    const m = state.media.find((x) => x.path === path);
    if (!m) return;
    if (m.uses.length) { alert(`"${m.name}" cannot be deleted while it is used in:\n\n• ${m.uses.join('\n• ')}\n\nReplace it, or remove it from those places first.`); return; }
    if (!m.uses.length && !confirm(`Delete "${m.name}"? It can only be restored from the repository history.`)) return;
    await busy(btn, async () => {
      await gh(`/repos/${REPO}/contents/${path}`, { method: 'DELETE', body: JSON.stringify({ message: `admin: delete image ${path}`, sha: m.sha, branch: BRANCH }) });
      const small = `images/w480/${m.name.replace(/\.[^.]+$/, '')}.webp`; // its 480px copy, if it has one and no other photo shares the name
      if (!state.media.some((x) => x !== m && x.name.replace(/\.[^.]+$/, '') === m.name.replace(/\.[^.]+$/, ''))) {
        try { const w = await gh(`/repos/${REPO}/contents/${small}?ref=${BRANCH}`); await gh(`/repos/${REPO}/contents/${small}`, { method: 'DELETE', body: JSON.stringify({ message: `admin: delete image ${small}`, sha: w.sha, branch: BRANCH }) }); }
        catch (e) { if (e.status !== 404) throw e; }
      }
      state.media = state.media.filter((x) => x.path !== path);
      toast('Image deleted.');
      show('media');
    });
  }

  // Image picker shown at the top of the properties panel (or the page, outside the studio)
  async function pickImage(onPick) {
    if (!state.media) await loadMedia();
    const host = $('#st-props') || view;
    host.insertAdjacentHTML('afterbegin', `<div class="panel" id="picker"><h3>Choose an image</h3><input id="pick-q" type="search" placeholder="Search" style="margin-bottom:var(--s3)">
      <div class="cm-imgs" id="pick-grid">${state.media.map((m) => `<button type="button" class="cm-img" data-pick="${esc(m.path)}"><img src="${esc(imgSrc(m.path))}" alt="" loading="lazy"><span class="small" style="word-break:break-all">${esc(m.name)}</span></button>`).join('')}</div>
      <button class="btn btn-sm" data-cm="close-picker" style="margin-top:var(--s3)">Cancel</button></div>`);
    host.scrollTop = 0;
    $('#pick-q').addEventListener('input', (e) => $('#pick-grid').querySelectorAll('[data-pick]').forEach((b) => { b.hidden = !b.dataset.pick.toLowerCase().includes(e.target.value.toLowerCase()); }));
    cm.onPick = onPick;
  }
  function cmUpload(done) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/webp,image/avif';
    input.addEventListener('change', () => { const f = input.files[0]; if (f) busy(null, async () => done(await uploadImageFile(f, cm.key ? cm.key.replace(/[/:]/g, '-') : 'site'))); });
    input.click();
  }

  // add = Shift+click: build a multi-selection for align / distribute
  function selectElement(key, add, single) {
    const it = cmItem(key); if (!it) return;
    if (isLocked(key, it.scope) && !add) { toast('This layer is locked. Unlock it in Layers to edit it.'); return; }
    const grp = !add && !single && (pageData(cm.key).groups || []).find((g) => g.includes(key));
    if (grp && grp.filter(cmItem).length > 1) {
      cm.multi = grp.filter(cmItem); cm.sel = key; cm.secSel = it.section; cm.open[it.section] = true;
      hl(key); renderLayers(); renderProps(); syncSelection(); showPane('props');
      return;
    }
    if (add && cm.sel) {
      const set = new Set(cm.multi && cm.multi.length ? cm.multi : [cm.sel]);
      if (set.has(key)) set.delete(key); else set.add(key);
      cm.multi = [...set];
      cm.sel = cm.multi[cm.multi.length - 1] || null;
    } else cm.multi = [];
    if (cm.sel !== key && !add) cm.sel = key;
    if (!cm.sel) cm.sel = key;
    cm.secSel = it.section; cm.open[it.section] = true;
    hl(key); renderLayers(); renderProps(); syncSelection(); showPane('props');
  }
  function selectSection(key) { cm.sel = null; cm.multi = []; cm.secSel = key; hl(key); renderLayers(); renderProps(); syncSelection(); showPane('props'); }
  function showPane(p) {
    const body = $('.st-body'); if (!body || window.innerWidth > 1280) return;
    body.dataset.spane = p;
    view.querySelectorAll('[data-spane]').forEach((b) => { if (b.tagName === 'BUTTON') b.setAttribute('aria-pressed', String(b.dataset.spane === p)); });
    fitPreview();
  }
  const inStudio = () => !!$('.st-body');

  // ----- events -----
  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || !e.data || !$('#pv') || $('#f-specs')) return;
    if (e.data.type === 'hj-preview-ready') {
      $('#pv-loading').classList.add('hidden');
      if (inStudio()) cmSync();
      else if (pvWin() && pvWin().__hjAdmin) pvWin().__hjAdmin.setContent(effective()); // design / library previews
    }
    if (e.data.type === 'hj-content-select' && inStudio()) {
      if (e.data.key && !cmItem(e.data.key) && e.data.item && e.data.item.key === e.data.key) { cm.scan.items.push(e.data.item); (cm.extra = cm.extra || new Set()).add(e.data.key); }
      if (e.data.key && cmItem(e.data.key)) selectElement(e.data.key, e.data.add);
      else if (e.data.section) selectSection(e.data.section);
    }
    if (e.data.type === 'hj-pos' && inStudio()) savePos(e.data.key, e.data.bp, e.data.pos);
    if (e.data.type === 'hj-pos-many' && inStudio() && Array.isArray(e.data.list)) savePosMany(Object.fromEntries(e.data.list.map((x) => [x.key, x.pos])), e.data.bp);
    if (e.data.type === 'hj-text' && inStudio() && cmItem(e.data.key) && typeof e.data.text === 'string') patchItem(cmItem(e.data.key), { text: e.data.text.slice(0, 2000) });
    if (e.data.type === 'hj-key' && inStudio()) cmKey(String(e.data.key), !!e.data.mod, !!e.data.shift);
    if (e.data.type === 'hj-cmd' && inStudio()) {
      const c = e.data.cmd; const it = cmItem(cm.sel);
      if (c === 'dup') { if (copySelected()) pasteEl(true); }
      if (c === 'del') deleteSelected();
      if (c === 'front' || c === 'back') zOrder(c === 'front' ? 'top' : 'bottom');
      if (c === 'group') groupToggle();
      if (c === 'align') { renderProps(); showPane('props'); }
      if (c === 'lock' && it) { const k = it.key; cmEdit(pageKeyFor(it.scope), (p) => { p.locked = (p.locked || []).includes(k) ? p.locked.filter((x) => x !== k) : [...(p.locked || []), k]; }); }
    }
    if (e.data.type === 'hj-crop' && inStudio()) {
      const it = cmItem(e.data.key); if (!it) return;
      const fx = Math.max(0, Math.min(100, Number(e.data.fx) || 0)); const fy = Math.max(0, Math.min(100, Number(e.data.fy) || 0));
      if (designOf(it)) patchEl(it, { fx, fy, zoom: Math.max(1, Math.min(4, Number(e.data.zoom) || 1)) });
      else patchItem(it, { objectPosition: `${Math.round(fx)}% ${Math.round(fy)}%` });
    }
    if (e.data.type === 'hj-drop' && inStudio() && typeof e.data.src === 'string' && /^(images|brand-identity)\/[\w.\- ]+$/.test(e.data.src)) {
      const src = e.data.src;
      if (e.data.kind === 'frame' || e.data.kind === 'img') { const it = cmItem(e.data.key); if (it) { cm.sel = it.key; useImage(src); } }
      else if (e.data.kind === 'pframe') addProductPhoto(src);
      else if (e.data.kind === 'section' && e.data.section) placeImage(src, e.data.section, Number(e.data.x), Number(e.data.y));
    }
  });

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-elcat],[data-pickel],[data-arrowpos],[data-lytab],[data-mimg],[data-addel],[data-viewmode],[data-zoom],[data-pref],[data-al],[data-zorder],[data-ehbg],[data-ehc],[data-group],[data-global],[data-studio],[data-cm],[data-cmsel],[data-secsel],[data-lyopen],[data-sectog],[data-eltog],[data-ellock],[data-spane],[data-swatch],[data-ebg],[data-ebd],[data-ealign],[data-ssbg],[data-sscolor],[data-pgbg],[data-addtype],[data-addlib],[data-pick],[data-vcompare],[data-vrestore],[data-mcopy],[data-mdel],[data-libdel]');
    if (!t) return;
    const d = t.dataset;
    if (d.viewmode) { setViewMode(d.viewmode); return; }
    if (d.zoom != null) { zoom = d.zoom === '0' ? 1 : Math.min(4, Math.max(0.25, zoom * (d.zoom === '1' ? 1.25 : 0.8))); fitPreview(); return; }
    if (d.pref) { edPrefs[d.pref] = !edPrefs[d.pref]; localStorage.setItem(PREFS_KEY, JSON.stringify(edPrefs)); t.setAttribute('aria-pressed', String(edPrefs[d.pref])); syncSelection(); return; }
    if (d.al) { doAlign(d.al); return; }
    if (d.zorder) { zOrder(d.zorder); return; }
    if (d.lytab) { cm.lyTab = d.lytab; renderLayers(); return; }
    if (d.pickel) {
      const w = pvWin(); const item = w && w.__hjAdmin.describe(d.pickel);
      if (!item) { toast('That part is not on this page at this screen size.', true); return; }
      if (!cmItem(item.key)) { cm.scan.items.push(item); cm.extra.add(item.key); }
      selectElement(item.key, false, true); return;
    }
    if (d.arrowpos) { arrowPos(d.arrowpos); return; }
    if (d.addel) { addFromCatalog(d.addel); return; }
    if (d.mimg) { useImage(d.mimg); return; }
    if ('ehbg' in d) { patchItem(cmItem(cm.sel), { hoverBg: d.ehbg }); return; }
    if ('ehc' in d) { patchItem(cmItem(cm.sel), { hoverColor: d.ehc }); return; }
    if (d.group) { show('group', d.group); return; }
    if (d.global) { show('page', { key: 'home', route: 'home', focus: d.global }); return; }
    if (d.studio) { show('page', { key: d.studio, route: d.route }); return; }
    if (d.cmsel) { selectElement(d.cmsel, e.shiftKey, true); return; }
    if (d.secsel) { if (e.detail === 2) { renameLayer(d.secsel, Object.keys(GLOBAL_NAMES).includes(d.secsel) ? 'global' : 'page'); return; } selectSection(d.secsel); return; }
    if (d.lyopen) { cm.open[d.lyopen] = !cm.open[d.lyopen]; renderLayers(); return; }
    if (d.sectog) { const k = d.sectog; cmEdit(cm.key, (p) => { p.hidden = (p.hidden || []).includes(k) ? p.hidden.filter((x) => x !== k) : [...(p.hidden || []), k]; }); return; }
    if (d.eltog) { const it = cmItem(d.eltog); patchItem(it, { hidden: cmOverride(it).hidden ? null : true }); return; }
    if (d.ellock) { const k = d.ellock; cmEdit(d.scope === 'global' ? '*' : cm.key, (p) => { p.locked = (p.locked || []).includes(k) ? p.locked.filter((x) => x !== k) : [...(p.locked || []), k]; }); if (cm.sel === k) { cm.sel = null; renderProps(); } return; }
    if (d.spane && t.tagName === 'BUTTON') { showPane(d.spane); return; }
    if ('swatch' in d) { patchItem(cmItem(cm.sel), { color: d.swatch }); return; }
    if ('ebg' in d) { patchItem(cmItem(cm.sel), { bg: d.ebg }); return; }
    if ('ebd' in d) { patchItem(cmItem(cm.sel), { borderColor: d.ebd }); return; }
    if ('ealign' in d) { patchItem(cmItem(cm.sel), { align: d.ealign }); return; }
    if ('ssbg' in d) { patchSection(cm.secSel, { bg: d.ssbg }); return; }
    if ('sscolor' in d) { patchSection(cm.secSel, { color: d.sscolor }); return; }
    if ('pgbg' in d) { cmEdit(cm.key, (p) => { p.style = { ...(p.style || {}), bg: d.pgbg }; if (!d.pgbg) delete p.style.bg; }); return; }
    if (d.addtype || d.addlib) { addSection(d.addtype, d.addlib); return; }
    if (d.elcat) { cm.elcat[d.elcat] = !cm.elcat[d.elcat]; renderElResults(); return; }
    if (d.pick) { const fn = cm.onPick; cm.onPick = null; if ($('#picker')) $('#picker').remove(); if (fn) fn(d.pick); return; }
    if (d.vcompare) {
      busy(t, async () => {
        const v = await fileAt(d.vcompare);
        const lines = keysInPlay().flatMap((r) => diffPage(v.pages[r], state.content.pages[r]).map((x) => (r === '*' ? 'Shared parts: ' : '') + x));
        $('#v-' + d.vcompare).innerHTML = `<p class="small" style="margin:var(--s2) 0 0">${lines.length ? 'Differences from the live version:<br>• ' + lines.map(esc).join('<br>• ') : 'Same as the live version for this page.'}</p>`;
      });
      return;
    }
    if (d.vrestore) {
      if (!confirm('Load this version into your draft? Nothing changes on the website until you publish.')) return;
      busy(t, async () => {
        const v = await fileAt(d.vrestore);
        const dr = readDraft();
        cm.undo.push(JSON.stringify(dr));
        keysInPlay().forEach((r) => { dr.pages[r] = Object.assign(blankPage(), clone(v.pages[r] || {})); });
        writeDraft(dr);
        cmSync();
        toast('Version loaded into the draft. Check the canvas, then Publish.');
      });
      return;
    }
    if (d.mcopy) { navigator.clipboard.writeText(d.mcopy).then(() => toast('Path copied.')); return; }
    if (d.mdel) { deleteMedia(d.mdel, t); return; }
    if (d.libdel) {
      const used = Object.entries(effective().pages).filter(([, p]) => (p.custom || []).some((c) => c.type === 'library' && c.ref === d.libdel));
      if (used.length) { toast(`Remove it from ${used.map(([k]) => '#' + k).join(', ')} first.`, true); return; }
      if (!confirm('Delete this library section?')) return;
      libEdit((l) => { const i = l.findIndex((x) => x.id === d.libdel); if (i >= 0) l.splice(i, 1); });
      show('library');
      return;
    }
    const it = cm.sel && cmItem(cm.sel);
    switch (d.cm) {
      case 'undo': undoRedo(cm.undo, cm.redo); break;
      case 'redo': undoRedo(cm.redo, cm.undo); break;
      case 'unlock-all': cmEdit(cm.key, (p) => { p.locked = []; }); cmEdit('*', (p) => { p.locked = []; }); toast('All layers unlocked.'); break;
      case 'discard':
        if (!confirm('Discard all unpublished changes to this page (and shared header/footer edits)?')) return;
        { const dr = readDraft(); cm.undo.push(JSON.stringify(dr)); keysInPlay().forEach((k) => delete dr.pages[k]); writeDraft(dr); cm.sel = null; cmSync(); toast('Draft discarded. Undo brings it back.'); }
        break;
      case 'save-draft': toast('Draft saved in this browser (it also saves automatically). It is not on the website until you publish.'); break;
      case 'publish': cmPublish(t); break;
      case 'page-props': cm.sel = null; cm.multi = []; cm.secSel = null; renderLayers(); renderProps(); syncSelection(); showPane('props'); break;
      case 'drop-stale': {
        const gone = (cm.scan.missing || []).filter((m) => m.layer === 'page').map((m) => m.key);
        if (!gone.length || !confirm(`Remove ${gone.length} edit(s) that no longer match anything on this page?`)) return;
        cmEdit(cm.key, (pg) => { gone.forEach((k) => delete pg.items[k]); });
        break;
      }
      case 'clear-multi': cm.multi = []; renderProps(); syncSelection(); break;
      case 'add-el-menu': renderElPanel(); break;
      case 'shortcuts': showShortcuts(); break;
      case 'media-up': cmUpload((path) => { state.media = null; useImage(path); renderLayers(); }); break;
      case 'preview': window.open(`/?hjdraft=1&nomodal=1#${cm.route}`, '_blank', 'noopener'); break;
      case 'pos-inherit': {
        const all = cmOverride(it).pos || {}; const from = curBp() === 't' ? all.d : all.t || all.d;
        if (!from) { toast('The larger screen has no custom position for this element.'); break; }
        savePos(cm.sel, curBp(), { ...from });
        break;
      }
      case 'el-dup': if (copySelected()) pasteEl(true); break;
      case 'el-copy': if (copySelected()) toast('Copied. Ctrl+V pastes it (also on another page).'); break;
      case 'el-del': deleteSelected(); break;
      case 'group': groupToggle(); break;
      case 'anim-preview': { const w = pvWin(); if (w && w.__hjAdmin.replay) w.__hjAdmin.replay(cm.sel); break; }
      case 'frame-pick': pickImage((path) => patchEl(it, { src: path, alt: designOf(it).alt || '' })); break;
      case 'frame-upload': cmUpload((path) => patchEl(it, { src: path })); break;
      case 'media-video': cmUploadMedia('video', (path) => patchEl(it, { src: path })); break;
      case 'media-video-clear': patchEl(it, { src: null, autoplay: null }); break;
      case 'media-audio': cmUploadMedia('audio', (path) => patchEl(it, { src: path })); break;
      case 'frame-clear': patchEl(it, { src: null, alt: null, zoom: null, fx: null, fy: null }); break;
      case 'reset-pos': { const o = cmOverride(it); const all = { ...(o.pos || {}) }; delete all[curBp()]; patchItem(it, { pos: Object.keys(all).length ? all : null }); break; }
      case 'reset-el': patchItem(it, Object.fromEntries(Object.keys(cmOverride(it)).map((k) => [k, null]))); break;
      case 'copy-style': { const o = cmOverride(it); cm.clip = Object.fromEntries(['font', 'size', 'weight', 'lineHeight', 'letterSpacing', 'align', 'color', 'bg', 'borderColor', 'radius', 'padX', 'padY'].filter((k) => k in o).map((k) => [k, o[k]])); toast('Style copied.'); renderProps(); break; }
      case 'paste-style': if (cm.clip) patchItem(it, cm.clip); break;
      case 'rename-el': renameLayer(it.key, it.scope); break;
      case 'rename-sec': renameLayer(cm.secSel, Object.keys(GLOBAL_NAMES).includes(cm.secSel) ? 'global' : 'page'); break;
      case 'reset-sec': patchSection(cm.secSel, { grad: null, gradAngle: null, bg: null, color: null, pt: null, pb: null, minH: null, align: null, opacity: null, bgImage: null }); break;
      case 'ss-bgimg': pickImage((path) => patchSection(cm.secSel, { bgImage: path })); break;
      case 'ss-bgimg-clear': patchSection(cm.secSel, { bgImage: null }); break;
      case 'pick-image': pickImage((path) => patchItem(cmItem(cm.sel), { src: path })); break;
      case 'upload-image': cmUpload((path) => patchItem(cmItem(cm.sel), { src: path })); break;
      case 'custom-pick': { const id = cm.secSel.replace('custom:', ''); pickImage((path) => customUpdate(id, { image: path })); break; }
      case 'custom-upload': { const id = cm.secSel.replace('custom:', ''); cmUpload((path) => customUpdate(id, { image: path })); break; }
      case 'close-picker': cm.onPick = null; $('#picker').remove(); break;
      case 'media-upload': cmUpload(() => show('media')); break;
      case 'add-section-menu':
        $('#st-props').innerHTML = `<h3 class="pp-h">Add a section</h3><div class="add-grid">${SECTION_TYPES.map(([tp, n, desc]) => `<button class="st-card" data-addtype="${tp}"><span class="st-txt"><b>${n}</b><span>${desc}</span></span></button>`).join('')}</div>
          <h4 class="ly-h">From your library</h4><div class="add-grid">${(cm.eff.library || []).map((l) => `<button class="st-card" data-addlib="${esc(l.id)}"><span class="st-txt"><b>${esc(l.name || l.heading || l.type)}</b><span>Reusable · ${esc(l.type)}</span></span></button>`).join('') || '<p class="small muted">Empty. Use "Save to library" on any added section.</p>'}</div>
          <p class="help">New sections go to the end of the page; drag them in Layers to move them.</p>`;
        showPane('props');
        break;
      case 'del-sec':
        if (!confirm('Delete this section from the page?')) return;
        { const k = cm.secSel; const id = k.replace('custom:', ''); cmEdit(cm.key, (p) => { p.custom = (p.custom || []).filter((c) => c.id !== id); p.order = (p.order || []).filter((x) => x !== k); }); cm.secSel = null; renderProps(); }
        break;
      case 'dup-sec': { const c = customOf(cm.secSel); const id = Date.now().toString(36); cmEdit(cm.key, (p) => { p.custom = [...(p.custom || []), { ...clone(c), id }]; }); selectSection('custom:' + id); break; }
      case 'save-to-library': {
        const c = customOf(cm.secSel); const name = prompt('Name for this library section:', c.heading || 'Promotional banner'); if (!name) return;
        const id = 'lib-' + Date.now().toString(36);
        libEdit((l) => l.push({ ...clone(c), id, name }));
        const old = cm.secSel.replace('custom:', '');
        cmEdit(cm.key, (p) => { const i = (p.custom || []).findIndex((x) => x.id === old); if (i >= 0) p.custom[i] = { id: old, type: 'library', ref: id }; });
        toast('Saved to the library. Publishing this page also publishes the library.');
        break;
      }
      case 'new-landing': {
        const name = $('#lp-name').value.trim(); const slug = L.slugify(name);
        if (!slug) { toast('Enter a page name.', true); return; }
        const key = 'p/' + slug;
        if (effective().pages[key]) { toast('A landing page with this address already exists.', true); return; }
        const dr = readDraft(); dr.pages[key] = { ...blankPage(), meta: { name }, custom: [{ id: Date.now().toString(36), type: 'banner', heading: name, text: 'Introduce your campaign here.', align: 'center', bg: '', buttonLabel: 'Shop now', buttonHref: '#collections/all' }] };
        writeDraft(dr);
        show('page', { key, route: key });
        break;
      }
      case 'design-reset': if (confirm('Reset every design setting to the original website design (as a draft)?')) { const dr = readDraft(); dr.design = { vars: {} }; writeDraft(dr); show('design'); } break;
      case 'design-publish': publishKeys([], ['design'], t, 'global design settings').then((ok) => ok && show('design')); break;
      case 'lib-publish': publishKeys([], ['library'], t, 'section library').then((ok) => ok && show('library')); break;
      case 'lib-pick': case 'lib-upload': {
        const id = t.closest('[data-lib-id]').dataset.libId;
        const done = (path) => { libEdit((l) => { const x = l.find((y) => y.id === id); if (x) x.image = path; }); show('library'); };
        if (d.cm === 'lib-pick') pickImage(done); else cmUpload(done);
        break;
      }
      default: break;
    }
  });

  function renameLayer(key, scope) {
    const cur = layerName(key, scope, '');
    const name = prompt('Layer name (only shown here in the Studio):', cur);
    if (name == null) return;
    cmEdit(scope === 'global' ? '*' : cm.key, (p) => { p.names = { ...(p.names || {}) }; if (name.trim()) p.names[key] = name.trim(); else delete p.names[key]; });
  }

  // Typing in properties updates the draft and the canvas (debounced; the form itself is not redrawn)
  let cmTimer;
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.matches('#st-props [data-e]')) {
      if (t.id === 'e-fx') $('#fxv').textContent = t.value + '%';
      if (t.id === 'e-fy') $('#fyv').textContent = t.value + '%';
      if (t.id === 'e-href') { const p = linkProblem(t.value.trim()); $('#href-check').textContent = p ? '⚠ ' + p : '✓ Link looks valid'; $('#href-check').style.color = p ? 'var(--bad)' : 'var(--ok)'; }
      clearTimeout(cmTimer); cmTimer = setTimeout(readElementForm, 250);
    }
    if (t.id === 'el-q') { renderElResults(); return; }
    if (t.matches('#st-props input[type=range]') && $(`[data-rv="${t.id}"]`)) $(`[data-rv="${t.id}"]`).textContent = t.value + (t.dataset.unit || '');
    if (t.matches('#st-props [data-de]') && t.tagName === 'INPUT') {
      const k = t.dataset.de; const it = cmItem(cm.sel);
      if (t.type === 'checkbox') return;
      const val = ['number', 'range'].includes(t.type) ? (t.value === '' ? null : Number(t.value)) : t.value;
      clearTimeout(cmTimer); cmTimer = setTimeout(() => patchEl(it, { [k]: val }, true), t.type === 'datetime-local' ? 0 : 250);
    }
    if (t.matches('#st-props [data-p]')) { const k = t.dataset.p; clearTimeout(cmTimer); cmTimer = setTimeout(() => savePos(cm.sel, curBp(), { [k]: t.value === '' ? null : Number(t.value) }, true), 250); }
    if (t.matches('[data-prefnum]')) { const v = Number(t.value); if (v >= Number(t.min) && v <= Number(t.max)) { edPrefs[t.dataset.prefnum] = v; localStorage.setItem(PREFS_KEY, JSON.stringify(edPrefs)); syncSelection(); } }
    if (t.matches('#st-props [data-ss]')) { const k = t.dataset.ss; clearTimeout(cmTimer); cmTimer = setTimeout(() => { patchSectionKeep(cm.secSel, { [k]: t.value === '' ? null : Number(t.value) }); }, 300); }
    if (t.matches('#st-props [data-c]')) { const id = cm.secSel.replace('custom:', ''); clearTimeout(cmTimer); cmTimer = setTimeout(() => customUpdate(id, { [t.dataset.c]: t.dataset.c === 'height' ? Number(t.value) : t.value }, true), 250); }
    if (t.matches('#st-props [data-seo]')) { clearTimeout(cmTimer); cmTimer = setTimeout(() => cmEdit(cm.key, (p) => { p.seo = { title: $('#seo-t').value.trim(), description: $('#seo-d').value.trim() }; }, true), 400); }
    if (t.matches('#st-props [data-pg]')) { clearTimeout(cmTimer); cmTimer = setTimeout(() => cmEdit(cm.key, (p) => { p.meta = { ...(p.meta || {}), name: t.value.trim() }; }, true), 400); }
    if (t.matches('[data-lc]')) { const id = t.closest('[data-lib-id]').dataset.libId; clearTimeout(cmTimer); cmTimer = setTimeout(() => libEdit((l) => { const x = l.find((y) => y.id === id); if (x) x[t.dataset.lc] = t.value; }), 300); }
    if (t.matches('[data-dvars]')) {
      const vars = t.dataset.dvars.split(','); const v = t.value.trim();
      if (!/^(#[0-9a-f]{6}|\d+(\.\d+)?(px|rem))$/i.test(v)) return;
      const dr = readDraft(); dr.design = clone(dr.design || effective().design || { vars: {} }); dr.design.vars = dr.design.vars || {};
      vars.forEach((k) => { dr.design.vars[k] = v; }); writeDraft(dr);
      if (t.nextElementSibling && t.type === 'color') t.nextElementSibling.textContent = v;
      $('#ws-dirty').classList.remove('hidden');
      clearTimeout(cmTimer); cmTimer = setTimeout(() => { const w = pvWin(); if (w && w.__hjAdmin) w.__hjAdmin.setContent(effective()); }, 150);
    }
  });
  function patchSectionKeep(key, patch) {
    const global = Object.keys(GLOBAL_NAMES).includes(key);
    cmEdit(global ? '*' : cm.key, (p) => {
      p.sectionStyle = p.sectionStyle || {};
      const st = { ...(p.sectionStyle[key] || {}), ...patch };
      Object.keys(st).forEach((k) => { if (st[k] === '' || st[k] == null) delete st[k]; });
      if (Object.keys(st).length) p.sectionStyle[key] = st; else delete p.sectionStyle[key];
    }, true);
  }
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.matches('[data-secvis]')) {
      const k = t.dataset.secvis;
      cmEdit(cm.key, (p) => {
        ['hidden', 'hideMobile', 'hideDesktop'].forEach((x) => { p[x] = (p[x] || []).filter((y) => y !== k); });
        const map = { hidden: 'hidden', mobile: 'hideMobile', desktop: 'hideDesktop' };
        if (map[t.value]) p[map[t.value]].push(k);
      });
    }
    if (t.matches('#st-props select[data-e], #st-props input[type=checkbox][data-e]')) readElementForm();
    if (t.matches('#st-props select[data-de]')) patchEl(cmItem(cm.sel), { [t.dataset.de]: t.value });
    if (t.matches('#st-props input[type=checkbox][data-de]')) patchEl(cmItem(cm.sel), { [t.dataset.de]: t.dataset.de === 'loop' ? t.checked : t.checked || null });
    if (t.matches('#st-props [data-cpick]')) patchItem(cmItem(cm.sel), { [t.dataset.cpick]: t.value });
    if (t.matches('#st-props select[data-ss]')) patchSection(cm.secSel, { [t.dataset.ss]: t.value });
    if (t.matches('#st-props select[data-c]')) customUpdate(cm.secSel.replace('custom:', ''), { [t.dataset.c]: t.value });
    if (t.matches('select[data-lc]')) { const id = t.closest('[data-lib-id]').dataset.libId; libEdit((l) => { const x = l.find((y) => y.id === id); if (x) x[t.dataset.lc] = t.value; }); }
    if (t.id === 'tpl-prev') { cm.route = t.value; cm.sel = null; cm.multi = []; const w = pvWin(); if (w) w.location.hash = t.value; setTimeout(cmSync, 900); return; }
    if (t.id === 'pv-dev' && t.value) {
      const [dw, dh] = t.value.split('x').map(Number); device = dw; devH = dh;
      $('#pv-w').value = dw; $('#pv-h').value = dh;
      view.querySelectorAll('[data-device]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
      fitPreview(); setTimeout(() => inStudio() && cmSync(), 400); return;
    }
    if (t.id === 'pv-h') { devH = Math.min(2000, Math.max(300, Number(t.value) || deviceH())); t.value = devH; $('#pv-dev').value = ''; fitPreview(); setTimeout(() => inStudio() && cmSync(), 400); return; }
    if (t.id === 'pv-w') { device = Math.min(2560, Math.max(320, Number(t.value) || 1280)); view.querySelectorAll('[data-device]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.device) === device))); fitPreview(); setTimeout(() => inStudio() && cmSync(), 400); }
  });
  // Re-scan after a device change (overflow warnings depend on width)
  document.addEventListener('click', (e) => { if (e.target.closest('[data-device]') && inStudio()) setTimeout(() => { $('#pv-w').value = device; cmSync(); }, 400); });

  // Undo / redo shortcuts (outside text fields, so typing keeps its own undo)
  document.addEventListener('keydown', (e) => {
    if (!inStudio() || e.target.matches('input, textarea, select, [contenteditable]')) return;
    const mod = e.ctrlKey || e.metaKey; const k = e.key.toLowerCase();
    if ((mod && ['z', 'y', 'd', 'c', 'v', 'g'].includes(k)) || (!mod && ['delete', 'backspace', 'escape', '[', ']', 'g', '?'].includes(k))) {
      if (!mod && k === 'escape' && !cm.sel && !(cm.multi || []).length) return;
      e.preventDefault();
      cmKey(k, mod, e.shiftKey);
    }
  });

  // Media panel photos carry their path to the canvas (the canvas page reads it on drop)
  document.addEventListener('dragstart', (e) => {
    const m = e.target.closest && e.target.closest('[data-mimg]'); if (!m) return;
    e.dataTransfer.setData('text/hj-img', m.dataset.mimg); e.dataTransfer.effectAllowed = 'copy';
  });

  // Drag and drop section reordering in Layers
  let dragKey = null;
  document.addEventListener('dragstart', (e) => { const li = e.target.closest && e.target.closest('#cm-secs li[data-sec]'); if (li) { dragKey = li.dataset.sec; e.dataTransfer.effectAllowed = 'move'; li.classList.add('dragging'); } });
  document.addEventListener('dragend', (e) => { const li = e.target.closest && e.target.closest('#cm-secs li'); if (li) li.classList.remove('dragging'); });
  document.addEventListener('dragover', (e) => { if (dragKey && e.target.closest && e.target.closest('#cm-secs li[data-sec]')) e.preventDefault(); });
  document.addEventListener('drop', (e) => {
    const li = dragKey && e.target.closest && e.target.closest('#cm-secs li[data-sec]');
    if (!li) return;
    e.preventDefault();
    const keys = cm.scan.sections.map((s) => s.key).filter((k) => k !== dragKey);
    const r = li.getBoundingClientRect();
    keys.splice(keys.indexOf(li.dataset.sec) + (e.clientY > r.top + r.height / 2 ? 1 : 0), 0, dragKey);
    dragKey = null;
    cmEdit(cm.key, (p) => { p.order = keys; });
  });


  // ---------- events ----------
  $('#login-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const btn = $('#login-form button[type="submit"]');
    btn.disabled = true;
    passwordLogin($('#username').value, $('#password').value)
      .catch((err) => { if (err.message !== 'Unauthorized') signOut(err.status ? 'Sign-in failed. Please try again later.' : err.message); })
      .finally(() => { btn.disabled = false; $('#password').value = ''; });
  });
  $('#setup-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const pass = $('#setup-pass').value;
    if (pass !== $('#setup-pass2').value) { signOut('The two passwords do not match.'); return; }
    const btn = $('#setup-form button[type="submit"]');
    btn.disabled = true;
    setupLogin($('#setup-token').value.trim(), $('#setup-user').value, pass)
      .catch((err) => { if (err.message !== 'Unauthorized') signOut(err.status === 404 ? 'This token cannot see the house-of-jewelux repository.' : err.message); })
      .finally(() => { btn.disabled = false; ['#setup-token', '#setup-pass', '#setup-pass2'].forEach((s) => { $(s).value = ''; }); });
  });
  $('#logout').addEventListener('click', () => { history.replaceState(null, '', location.pathname); signOut(); });
  // "Forgot Password?" / "Back to login" switch screens through the URL hash
  window.addEventListener('hashchange', () => { if (!state.token) signOut(); });
  document.querySelectorAll('[data-toggle-pw]').forEach((b) => b.addEventListener('click', () => {
    const input = $('#' + b.dataset.togglePw);
    const showing = input.type === 'password';
    input.type = showing ? 'text' : 'password';
    b.innerHTML = showing ? EYE_OFF : EYE;
    b.setAttribute('aria-pressed', String(showing));
    b.setAttribute('aria-label', (showing ? 'Hide ' : 'Show ') + (b.dataset.togglePw === 'setup-token' ? 'token' : 'password'));
  }));
  $('#menu').addEventListener('click', () => { const o = $('#side').classList.toggle('open'); $('#menu').setAttribute('aria-expanded', String(o)); });

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-view],[data-go],[data-edit],[data-action],[data-upload],[data-move],[data-remove],[data-tab],[data-pane],[data-device]');
    if (!t) return;
    const d = t.dataset;
    if (d.view || d.go) { e.preventDefault(); show(d.view || d.go); }
    else if (d.edit) { e.preventDefault(); show('editor', d.edit); }
    else if (d.tab) {
      view.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b === t)));
      view.querySelectorAll('[role="tabpanel"]').forEach((panel) => panel.classList.toggle('hidden', panel.id !== 'panel-' + d.tab));
    } else if (d.pane) {
      $('.ws-body').dataset.pane = d.pane;
      view.querySelectorAll('[data-pane]').forEach((b) => { if (b.tagName === 'BUTTON') b.setAttribute('aria-pressed', String(b === t)); });
      fitPreview();
    } else if (d.device) {
      device = Number(d.device); devH = null;
      if ($('#pv-h')) $('#pv-h').value = deviceH(); if ($('#pv-dev')) $('#pv-dev').value = '';
      view.querySelectorAll('[data-device]').forEach((b) => b.setAttribute('aria-pressed', String(b === t)));
      fitPreview();
    }
    else if (d.upload) { uploadKey = d.upload; $('#file').click(); }
    else if (d.move) {
      const [i, dir] = d.move.split(':').map(Number);
      [draft.gallery[i], draft.gallery[i + dir]] = [draft.gallery[i + dir], draft.gallery[i]];
      [draft.galleryAlt[i], draft.galleryAlt[i + dir]] = [draft.galleryAlt[i + dir], draft.galleryAlt[i]];
      [draft.galleryCaption[i], draft.galleryCaption[i + dir]] = [draft.galleryCaption[i + dir], draft.galleryCaption[i]];
      renderSlots();
    } else if (d.remove) {
      const i = Number(d.remove);
      draft.gallery.splice(i, 1); draft.galleryAlt.splice(i, 1); draft.galleryCaption.splice(i, 1);
      renderSlots();
    } else if (d.action === 'new-product') show('editor');
    else if (d.action === 'add-gallery') { uploadKey = 'new'; $('#file').click(); }
    else if (d.action === 'slug') { $('#f-handle').value = L.slugify($('#f-name').value); onEdit(); }
    else if (d.action === 'save-draft') saveProduct(t, 'draft');
    else if (d.action === 'publish') saveProduct(t, 'published');
    else if (d.action === 'discard') { if (confirm('Discard all unsaved changes to this product?')) { editorDirty = false; show(editingId ? 'editor' : 'products', editingId); } }
    else if (d.action === 'copy-url') navigator.clipboard.writeText($('#ws-url').textContent).then(() => toast('Product URL copied.'), () => toast('Could not copy. Select the URL and copy it by hand.', true));
    else if (d.action === 'delete-product') deleteProduct(t);
    else if (d.action === 'save-seo') saveSeo(t);
    else if (d.action === 'save-robots') saveRobots(t);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('tr[data-edit]')) show('editor', e.target.dataset.edit);
    if (e.key === 'Escape') $('#side').classList.remove('open');
  });
  document.addEventListener('input', (e) => {
    if (e.target.dataset.alt) setAlt(e.target.dataset.alt, e.target.value);
    if (e.target.dataset.cap) setCaption(e.target.dataset.cap, e.target.value);
    if (e.target.closest('.ws-editor')) onEdit();
  });
  // Drag and drop an image onto the gallery drop zone
  document.addEventListener('dragover', (e) => { const z = e.target.closest && e.target.closest('#drop'); if (z) { e.preventDefault(); z.classList.add('over'); } });
  document.addEventListener('dragleave', (e) => { const z = e.target.closest && e.target.closest('#drop'); if (z) z.classList.remove('over'); });
  document.addEventListener('drop', (e) => {
    const z = e.target.closest && e.target.closest('#drop');
    if (!z) return;
    e.preventDefault();
    z.classList.remove('over');
    const f = [...e.dataTransfer.files].find((x) => x.type.startsWith('image/'));
    if (!f) { toast('Drop an image file (JPG, PNG or WebP).', true); return; }
    uploadKey = 'new';
    busy(null, () => upload(f));
  });
  document.addEventListener('change', (e) => {
    if (e.target.closest && e.target.closest('.ws-editor') && e.target.id !== 'file') onEdit();
    if (e.target.id !== 'file' || !e.target.files[0]) return;
    const f = e.target.files[0];
    e.target.value = '';
    busy(null, () => upload(f));
  });
  window.addEventListener('beforeunload', (e) => { if (editorDirty) e.preventDefault(); });

  // Product photos: "Make main" swaps a gallery photo with the cover; drag ⋮⋮ to reorder the gallery
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-mkmain]');
    if (!b || !draft) return;
    const i = Number(b.dataset.mkmain);
    [draft.image, draft.gallery[i]] = [draft.gallery[i], draft.image];
    [draft.imageAlt, draft.galleryAlt[i]] = [draft.galleryAlt[i] || '', draft.imageAlt || ''];
    [draft.imageCaption, draft.galleryCaption[i]] = [draft.galleryCaption[i] || '', draft.imageCaption || ''];
    // Drop empty slots and repeats of the same photo (keep the first; the product page shows each photo once)
    for (let n = draft.gallery.length - 1; n >= 0; n--) {
      if (!draft.gallery[n] || draft.gallery.indexOf(draft.gallery[n]) !== n) { draft.gallery.splice(n, 1); draft.galleryAlt.splice(n, 1); draft.galleryCaption.splice(n, 1); }
    }
    renderSlots();
    toast('Main photo changed. Save or publish to apply it on the website.');
  });
  let galleryDrag = null;
  document.addEventListener('dragstart', (e) => { const sl = e.target.closest && e.target.closest('#slots [data-gdrag]'); if (sl) { galleryDrag = Number(sl.dataset.gdrag); e.dataTransfer.effectAllowed = 'move'; sl.style.opacity = '.5'; } });
  document.addEventListener('dragend', (e) => { const sl = e.target.closest && e.target.closest('#slots [data-gdrag]'); if (sl) sl.style.opacity = ''; });
  document.addEventListener('dragover', (e) => { if (galleryDrag != null && e.target.closest && e.target.closest('#slots [data-gdrag]')) e.preventDefault(); });
  document.addEventListener('drop', (e) => {
    const sl = galleryDrag != null && e.target.closest && e.target.closest('#slots [data-gdrag]');
    if (!sl) return;
    e.preventDefault();
    const from = galleryDrag; galleryDrag = null;
    moveGallery(from, Number(sl.dataset.gdrag));
  });

  // ---------- start ----------
  if (state.token) signIn(state.token).catch((err) => { if (err.message !== 'Unauthorized') signOut(err.message); });
  else signOut();
})();
