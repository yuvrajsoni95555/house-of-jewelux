/**
 * HOUSE OF JEWELUX — MASTER E-COMMERCE CORE (app.js)
 * Where Elegance Becomes Eternal
 * 1:1 Reference-Based Recreation of Palmonas UX & Functionality
 */

(function () {
  'use strict';

  // State Management
  const HIDDEN_STATUS = ['draft', 'archived']; // products the shop never shows (admin statuses)
  const state = {
    products: [],
    categories: [
      { id: 'earrings', name: 'Earrings', subtitle: 'Statement for every occasion', count: 10 },
      { id: 'rings', name: 'Rings', subtitle: 'Solitaires & Eternity Bands', count: 10 },
      { id: 'necklaces', name: 'Necklaces & Collars', subtitle: 'Chokers & Regal Pendants', count: 10 },
      { id: 'bracelets', name: 'Bracelets & Cuffs', subtitle: 'Tennis & Sculpted Links', count: 10 },
      { id: 'brooches', name: 'Brooches & Pins', subtitle: 'Royal Crests & Floral Lapels', count: 10 },
      { id: 'temple-jewellery', name: 'Temple Heritage', subtitle: 'Sacred Antique Nakshi', count: 8 },
      { id: 'best-sellers', name: 'Best Sellers', subtitle: 'Most Coveted Pieces', count: 12 },
      { id: 'festive-edit', name: 'Diwali & Festive Edit', subtitle: 'Ceremonial & Evening Suites', count: 14 }
    ],
    cart: JSON.parse(localStorage.getItem('hj_cart') || '[]'),
    wishlist: JSON.parse(localStorage.getItem('hj_wishlist') || '[]'),
    customer: JSON.parse(localStorage.getItem('hj_customer') || 'null'),
    currentRoute: '',
    selectedCurrency: 'INR',
    currencyRates: {
      INR: { symbol: '₹', rate: 1 },
      USD: { symbol: '$', rate: 0.012 },
      EUR: { symbol: '€', rate: 0.011 },
      GBP: { symbol: '£', rate: 0.0095 },
      AED: { symbol: 'AED ', rate: 0.044 }
    },
    appliedCoupon: null,
    discountAmount: 0,
    deliveryPincode: localStorage.getItem('hj_pincode') || '302001',
    deliveryCity: localStorage.getItem('hj_city') || 'Jaipur',
    activeFilters: {
      category: 'all',
      metal: '',
      minPrice: 0,
      maxPrice: 200000,
      sort: 'popular'
    },
    stores: { stores: [], categories: [] },
    storeFilters: { finish: '', price: '', stone: '', tag: '', sort: 'featured' }
  };

  function formatPrice(amountINR) {
    const cur = state.currencyRates[state.selectedCurrency] || state.currencyRates.INR;
    const num = Number(amountINR);
    if (isNaN(num) || num <= 0) return '';
    const converted = Math.round(num * cur.rate);
    return `${cur.symbol}${converted.toLocaleString('en-IN')}`;
  }

  function saveCart() {
    localStorage.setItem('hj_cart', JSON.stringify(state.cart));
    updateBadges();
    renderCartDrawer();
    if (state.currentRoute === 'cart') renderCartPage(document.getElementById('app-view')); // the bag page follows quantity changes
  }

  function saveWishlist() {
    localStorage.setItem('hj_wishlist', JSON.stringify(state.wishlist));
    updateBadges();
  }

  function updateBadges() {
    const cartCountEl = document.getElementById('cart-badge');
    const wishlistCountEl = document.getElementById('wishlist-badge');
    const totalCartQty = state.cart.reduce((sum, item) => sum + item.quantity, 0);

    if (cartCountEl) {
      cartCountEl.textContent = totalCartQty;
      cartCountEl.style.display = totalCartQty > 0 ? 'flex' : 'none';
    }
    if (wishlistCountEl) {
      wishlistCountEl.textContent = state.wishlist.length;
      wishlistCountEl.style.display = state.wishlist.length > 0 ? 'flex' : 'none';
    }

    const headerPincode = document.getElementById('header-pincode-label');
    const mobilePincode = document.getElementById('mobile-pincode-label');
    if (headerPincode) headerPincode.textContent = `Deliver to: ${state.deliveryPincode} (${state.deliveryCity})`;
    if (mobilePincode) mobilePincode.textContent = `Deliver to: ${state.deliveryPincode} (${state.deliveryCity})`;
  }

  const SITE_URL = 'https://houseofjewelux.com';
  const DEFAULT_SEO = { title: document.title, desc: (document.querySelector('meta[name="description"]') || {}).content || '' };
  // Where the order/payment API runs: <meta name="hj-api" content="https://…"> in index.html (empty = same site, e.g. local server)
  const IS_LIVE_SITE = ['houseofjewelux.com', 'www.houseofjewelux.com', 'houseofjewelux.vercel.app'].includes(location.hostname.toLowerCase());
  const API_BASE = IS_LIVE_SITE ? String((document.querySelector('meta[name="hj-api"]') || {}).content || '').replace(/\/+$/, '') : '';
  if (!IS_LIVE_SITE && !['localhost', '127.0.0.1'].includes(location.hostname)) {
    document.addEventListener('DOMContentLoaded', () => {
      const notice = document.createElement('div');
      notice.textContent = 'Preview only — orders, payments and account services are disabled.';
      notice.setAttribute('role', 'status');
      notice.style.cssText = 'position:fixed;bottom:0;left:0;right:0;z-index:2147483647;background:#481b21;color:white;text-align:center;padding:8px;font:14px sans-serif';
      document.body.appendChild(notice);
    });
  }
  const IS_ADMIN_PREVIEW = window.parent !== window && new URLSearchParams(location.search).has('hjpreview');
  // Phones and tablets draw their scrollbar over the page; a desktop browser takes ~15px for it, which would make the
  // Studio canvas narrower than the real device. So the canvas hides it below laptop width.
  if (IS_ADMIN_PREVIEW) document.head.insertAdjacentHTML('beforeend', '<style>@media (max-width:1024px){html{scrollbar-width:none}html::-webkit-scrollbar{display:none}}</style>');
  // houseofjewelux.com/?hjsize shows this screen's size, to copy into the Studio's canvas size (e.g. your own phone)
  if (new URLSearchParams(location.search).has('hjsize')) {
    const tag = document.createElement('div');
    tag.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2147483647;background:#1C1417;color:#FFF3F5;font:600 20px/1.4 system-ui,sans-serif;padding:18px 24px;border-radius:16px;text-align:center;pointer-events:none';
    const put = () => { tag.innerHTML = `Your screen<br><span style="font-size:34px">${document.documentElement.clientWidth} × ${window.innerHeight}</span><br><span style="font-size:13px;opacity:.75">Enter these in Design Studio → Width / Height</span>`; };
    put(); window.addEventListener('resize', put);
    document.addEventListener('DOMContentLoaded', () => document.body.appendChild(tag));
  }

  async function loadProducts() {
    const cacheBust = 'v=20261211_qa4';
    // Products and categories come from the site's own data files: the admin saves there, so they are always current,
    // and the page does not wait for the order server (whose copy only updates when it is redeployed).

    // Start all three downloads at once (one network wait, not three in a row); each is still read and checked below
    const early = (f) => { const pre = window.__hjPre && window.__hjPre[f]; if (pre) { delete window.__hjPre[f]; return pre; } return fetch(`/data/${f}.json?` + cacheBust, { cache: 'no-cache' }); }; // no-cache: admin saves show up without waiting out the CDN cache
    const catReq = early('categories'), storesReq = early('stores'), colReq = fetch('/data/collections.json?' + cacheBust, { cache: 'no-cache' });
    catReq.catch(() => {}); storesReq.catch(() => {}); colReq.catch(() => {}); // both are awaited below; this only stops an "unhandled rejection" warning while products load
    if (!state.products || state.products.length === 0) {
      try {
        let staticRes = await early('products');
        if (!staticRes.ok) {
          staticRes = await fetch('./data/products.json?' + cacheBust);
        }
        if (staticRes.ok) {
          const staticData = await staticRes.json();
          state.products = (Array.isArray(staticData) ? staticData : (staticData.products || [])).filter(p => !HIDDEN_STATUS.includes(p.status));
        }
      } catch (e) {
        console.warn('Static products fetch failed', e);
      }
    }

    try {
      let staticCat = await catReq;
      if (!staticCat.ok) {
        staticCat = await fetch('./data/categories.json?' + cacheBust);
      }
      if (staticCat.ok) {
        const scData = await staticCat.json();
        state.categories = Array.isArray(scData) ? scData : (scData.categories || []);
      }
    } catch (err) {
      console.warn('Static categories fetch failed', err);
    }

    // Silver and Gold storefronts (names, SEO, banners, categories) from data/stores.json
    try { const r = await storesReq; if (r.ok) state.stores = await r.json(); } catch (err) { console.warn('Stores fetch failed', err); }
    // Admin-made collections (data/collections.json): each belongs to one store and gets /<store>/<slug>/
    try { const r = await colReq; if (r.ok) state.collections = (await r.json()).collections || []; } catch (err) { state.collections = []; }
    state.storesTried = true;

    handleRoute();
    if (IS_ADMIN_PREVIEW) window.parent.postMessage({ type: 'hj-preview-ready' }, location.origin);
  }

  // ==================== ROUTING SYSTEM ====================
  function getRoute() {
    const path = window.location.pathname;
    const hash = window.location.hash;

    if (hash && hash.length > 1) {
      const h = hash.slice(1);
      // old '#about'-style links load the page's real address, which carries its own title and canonical
      const to = infoPath(h) || (h === 'craftsmanship' && path !== '/about/' ? '/about/#craftsmanship' : '');
      if (to) location.replace(to.replace(/(#.*)?$/, location.search + '$1')); // keeps ?utm_ tags
      return h;
    }
    if (path === '/' || path === '/index.html') return 'home';
    const m = path.replace(/^\/|\/$/g, '');
    const info = m.replace(/^policies\//, '');
    if (infoPath(info) === '/' + m + '/') return info;
    return path.replace(/^\//, '');
  }

  // Info pages with their own address (pages built by scripts/build_blog.js); takes old hash names too
  function infoPath(route) {
    const r = route.replace(/-policy$|-conditions$/, '').replace(/^jewellery-care$/, 'care-guide');
    if (['about', 'contact', 'faq', 'size-guide', 'care-guide'].includes(r)) return '/' + r + '/';
    return ['shipping', 'returns', 'exchange', 'cancellation', 'privacy', 'terms', 'cookies', 'warranty'].includes(r) ? '/policies/' + r + '/' : '';
  }

  // "#appointment" links open the booking form on the page you are on; letting them navigate would jump a gold visitor to the silver home
  document.addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('a[href="#appointment"]'); if (!a || !window.HJ || !window.HJ.openAppointmentModal) return; e.preventDefault(); window.HJ.openAppointmentModal(); });

  function navigate(route) {
    window.location.hash = route;
  }

  function handleRoute() {
    setPageSeo();
    const route = getRoute();
    state.currentRoute = route;

    // Google Tag Manager: push virtual pageview for dynamic SPA navigation
    // Only when the address changes: filters, sorting and the first render after data loads also re-run this, and must not count as extra visits
    const pagePath = window.location.pathname + window.location.search + (window.location.hash || '');
    if (window.dataLayer && Array.isArray(window.dataLayer) && pagePath !== state.lastPageView) {
      state.lastPageView = pagePath;
      window.dataLayer.push({
        event: 'page_view',
        page_path: window.location.pathname + (window.location.hash || ''),
        page_title: document.title
      });
    }

    // Fast instant scroll reset on route change without fighting native gestures
    const urlParams = new URLSearchParams(window.location.search);
    const scrollTarget = parseInt(urlParams.get('scrollY') || '0', 10);
    if (scrollTarget > 0) {
      setTimeout(() => window.scrollTo(0, scrollTarget), 120);
    } else {
      window.scrollTo(0, 0);
    }

    const appView = document.getElementById('app-view');
    if (!appView) return;

    const storeRoute = storeFromRoute(route);
    const prevRoute = state.prevRoute; state.prevRoute = route;
    if (route === 'home' || route === '') {
      renderStoreHome(appView);
    } else if (storeRoute) {
      // ?finish= and ?price= (menu links) pre-select a filter; the old /gold-plated-jewellery/ address opens Silver with Gold-plated selected
      const q = new URLSearchParams(location.search);
      // Arriving at the Gold landing page from elsewhere without a filter link shows the Gold home, not an old filtered list
      if (storeRoute.store.finish === 'gold' && !storeRoute.cat && !q.toString() && prevRoute !== route) state.storeFilters = { finish: '', price: '', stone: '', tag: '', sort: 'featured' };
      const qFinish = q.get('finish') || (/^\/?gold-plated-jewellery/.test(route) ? 'gold-plated' : null);
      if (qFinish !== null && storeRoute.store.finish === 'silver') state.storeFilters.finish = qFinish;
      if (q.get('price') !== null) state.storeFilters.price = q.get('price');
      if (q.get('sort') !== null) state.storeFilters.sort = q.get('sort');
      if (q.get('tag') !== null) state.storeFilters.tag = q.get('tag');
      if (qFinish !== null || q.get('price') !== null || q.get('sort') !== null || q.get('tag') !== null) history.replaceState(null, '', '/' + storeRoute.store.slug + '/' + (storeRoute.cat ? storeRoute.cat + '/' : '') + location.hash);
      renderStorePage(appView, storeRoute.store, storeRoute.cat);
    } else if (route === 'collections' || route === 'shop' || route === 'all' || route.startsWith('collections/') || ['gold', 'silver', 'diamond', 'gemstone', 'gold-category', 'silver-category', 'diamond-category', 'gemstone-category'].includes(route)) {
      let colId = 'all';
      if (route.startsWith('collections/')) {
        colId = route.split('/')[1] || 'all';
      } else if (['gold', 'silver', 'diamond', 'gemstone'].includes(route)) {
        colId = route;
      } else if (route === 'gold-category') {
        colId = 'gold';
      } else if (route === 'silver-category') {
        colId = 'silver';
      } else if (route === 'diamond-category') {
        colId = 'diamond';
      } else if (route === 'gemstone-category') {
        colId = 'gemstone';
      }
      renderCollectionPage(appView, colId);
    } else if (route.startsWith('products/')) {
      const prodId = route.split('/')[1];
      renderPDP(appView, prodId);
    } else if (route.startsWith('thank-you')) {
      renderThankYou(appView, route.split('/')[1]);
    } else if (route === 'appointment') {
      renderStoreHome(appView, rememberedStore()); // stay in the store the visitor was in, not always silver
      setTimeout(() => window.HJ.openAppointmentModal(), 150);
    } else if (route === 'track-order') {
      renderStoreHome(appView, rememberedStore()); // stay in the store the visitor was in, not always silver
      setTimeout(() => window.HJ.openTrackOrderModal(), 150);
    } else if (route === 'search' || route.startsWith('search/')) {
      state.searchQuery = decodeURIComponent(route.slice(7));
      renderCollectionPage(appView, 'search');
    } else if (route === 'whats-new') {
      renderCollectionPage(appView, 'new-arrivals');
    } else if (route === 'cart') {
      renderCartPage(appView);
    } else if (route === 'checkout') {
      renderCheckoutPage(appView);
    } else if (route === 'wishlist') {
      renderWishlistPage(appView);
    } else if (route === 'account') {
      renderAccountPage(appView);
    } else if (route === 'admin') {
      location.href = '/admin.html';
    } else if (route === 'edit' || route === 'editor') {
      renderStoreHome(appView, rememberedStore()); // stay in the store the visitor was in, not always silver
      setTimeout(() => window.HJ.toggleEditorMode(true), 120);
    } else if (/^blog(\/|$)/.test(route)) {
      renderBlog(appView, route.replace(/\/(index\.html)?$/, ''));
    } else if (route === 'about' || route === 'craftsmanship') {
      renderAboutPage(appView); // one About page; #craftsmanship opens its making section
      if (route === 'craftsmanship') setTimeout(() => { const c = document.getElementById('craftsmanship'); if (c) c.scrollIntoView(); }, 120);
    } else if (route === 'contact') {
      renderContactPage(appView);
    } else if (route === 'faq') {
      renderFAQPage(appView);
    } else if (['shipping', 'shipping-policy', 'returns', 'returns-policy', 'exchange', 'exchange-policy', 'cancellation', 'cancellation-policy', 'privacy', 'privacy-policy', 'terms', 'terms-conditions', 'cookies', 'cookie-policy', 'care-guide', 'jewellery-care', 'size-guide', 'warranty'].includes(route)) {
      const normalizedKey = route.replace('-policy', '').replace('-conditions', '').replace('jewellery-', '').replace('-guide', ''); // care-guide -> care, size-guide -> size
      renderPolicyPage(appView, normalizedKey);
    } else if (route.startsWith('p/')) {
      // Studio landing page: only its custom sections (added by applySiteContent); unknown slugs say so
      appView.innerHTML = (siteContent.pages || {})[route] ? '' : '<section style="padding:8rem 1.5rem;text-align:center"><h1 class="section-title">Page not found</h1><p><a class="btn-primary" href="#home">Back to the homepage</a></p></section>';
    } else {
      const matchedCat = state.categories.find(c => c.id === route);
      if (matchedCat) {
        renderCollectionPage(appView, matchedCat.id);
      } else {
        renderStoreHome(appView, rememberedStore()); // stay in the store the visitor was in, not always silver
      }
    }

    // Refresh Global Motion Engine triggers on newly mounted DOM
    if (window.HJ_MOTION && window.HJ_MOTION.refreshTriggers) {
      setTimeout(() => window.HJ_MOTION.refreshTriggers(), 80);
    }

    if (route === 'home' || route === '') {
      setTimeout(() => {
        if (window.HJ && window.HJ.initReviewsSlider) {
          window.HJ.initReviewsSlider();
        }
      }, 60);
    }

    // Store switch: the store you are in (store page, or the metal of the product you are viewing) is highlighted and remembered
    const prodRoute = route.match(/^\/?products\/([^/]+)/);
    const prodHere = prodRoute && state.products.find((p) => p.handle === prodRoute[1] || p.id === prodRoute[1]);
    const storeHere = storeRoute ? storeRoute.store.finish : prodHere ? (isSolidGold(prodHere) ? 'gold' : isSilver(prodHere) ? 'silver' : '') : (route === '' || route === 'home') ? 'silver' : ''; // the homepage is the Silver storefront
    if (storeHere) sessionStorage.setItem('hj_store', storeHere);
    const activeStore = storeHere || sessionStorage.getItem('hj_store') || '';
    document.body.dataset.store = activeStore;
    // The Silver/Gold switch shows only on the two store home pages ("/" and "/gold-jewellery/")
    document.body.dataset.storeHome = (route === '' || route === 'home' || (storeRoute && storeRoute.store.finish === 'gold' && !storeRoute.cat)) ? '1' : '';
    // The Collections menu lists the active store's Latest Collections (its active admin collections)
    const navStore = (state.stores.stores || []).find((s) => s.finish === (activeStore === 'gold' ? 'gold' : 'silver'));
    const navLatest = navStore && { items: latestItems(navStore) };
    if (navStore) document.querySelectorAll('[data-price-nav]').forEach((el) => { el.innerHTML = pricesFor(navStore).map(([id, label]) => `<a href="/${navStore.slug}/?price=${id}">${label}</a>`).join(''); });
    if (navLatest) document.querySelectorAll('[data-latest-nav]').forEach((el) => { el.querySelectorAll('a').forEach((x) => x.remove()); el.insertAdjacentHTML('beforeend', navLatest.items.map(([t, , , , link]) => `<a href="${escHtml(link)}">${escHtml(t)}</a>`).join('')); });
    // Products menus point at the store you are in, so each store lists only its own pieces
    document.querySelectorAll('[data-store-nav] a[href^="/silver-jewellery/"], [data-store-nav] a[href^="/gold-jewellery/"]').forEach((a) => a.setAttribute('href', a.getAttribute('href').replace(/^\/(silver|gold)-jewellery\//, activeStore === 'gold' ? '/gold-jewellery/' : '/silver-jewellery/').replace(activeStore === 'gold' ? /^\/gold-jewellery\/everyday-essentials\// : /^\/silver-jewellery\/everyday-gold\//, activeStore === 'gold' ? '/gold-jewellery/everyday-gold/' : '/silver-jewellery/everyday-essentials/'))); // gold has no everyday-essentials page
    // About, contact, FAQ, craft and policy pages take the clean white palette through CSS variables (style.css: body[data-inner])
    document.body.dataset.inner = /^(about|craftsmanship|thank-you|contact|faq|shipping|returns|exchange|cancellation|privacy|terms|cookie|care-guide|jewellery-care|size-guide|warranty)/.test(route) ? '1' : '';
    document.querySelectorAll('.store-switch a').forEach((a) => { if (a.dataset.store === activeStore) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });

    // Update Active Navigation Pill & Account State
    document.querySelectorAll('.floating-nav-link').forEach(link => {
      const href = link.getAttribute('href') || '';
      const cleanHref = href.replace(/^#\/?/, '');
      let isActive = false;
      if (cleanHref === 'collections/gold' && (route === 'collections/gold' || route === 'gold' || route === 'gold-category')) {
        isActive = true;
      } else if (cleanHref === 'collections/silver' && (route === 'collections/silver' || route === 'silver' || route === 'silver-category')) {
        isActive = true;
      } else if (cleanHref === 'collections/new-arrivals' && (route === 'collections/new-arrivals' || route === 'whats-new')) {
        isActive = true;
      } else if (cleanHref === 'craftsmanship' && (route === 'craftsmanship')) {
        isActive = true;
      } else if (cleanHref === 'about' && route === 'about') {
        isActive = true;
      } else if (storeRoute && href === '/' + storeRoute.store.slug + '/') {
        isActive = true;
      } else if (href === '/blog/' && /^blog(\/|$)/.test(route)) {
        isActive = true;
      }
      if (isActive) {
        link.classList.add('active');
      } else {
        link.classList.remove('active');
      }
    });

    // Update Mobile Bottom Nav Active State
    document.querySelectorAll('.mobile-bottom-tab').forEach(tab => {
      const href = tab.getAttribute('href') || '';
      const cleanHref = href.replace(/^#\/?/, '');
      let isActive = false;
      if ((!cleanHref || cleanHref === 'home') && (route === '' || route === 'home')) {
        isActive = true;
      } else if (cleanHref === 'collections/gold' && (route === 'collections/gold' || route === 'gold' || route === 'gold-category')) {
        isActive = true;
      } else if (cleanHref === 'collections/silver' && (route === 'collections/silver' || route === 'silver' || route === 'silver-category')) {
        isActive = true;
      } else if (storeRoute && cleanHref === 'collections/' + (storeRoute.store.finish === 'gold' ? 'gold' : 'silver')) {
        isActive = true;
      }
      if (isActive) {
        tab.classList.add('active');
      } else {
        tab.classList.remove('active');
      }
    });

    const accountDot = document.getElementById('account-logged-in-dot');
    if (accountDot) {
      accountDot.style.display = state.customer ? 'block' : 'none';
    }
    applySiteContent();
  }

  // ==================== COMPONENT: PRODUCT CARD (1:1 PALMONAS) ====================
  // Cards and tiles show photos at 150-400 CSS px: offer the 480px copy (images/w480/, scripts/make_image_variants.py) so phones skip the full file.
  // A missing copy fails over to the full photo (imgFallback drops the srcset).
  function srcsetAttr(src, sizes) {
    const m = /^\/?images\/([^/?#]+)\.(webp|jpe?g|png)$/i.exec(String(src || ''));
    return m ? `srcset="/images/w480/${m[1]}.webp 480w, /${String(src).replace(/^\//, '')} 1200w" sizes="${sizes || '(max-width: 768px) 50vw, 25vw'}"` : '';
  }
  const imgFallback = "if(this.srcset){this.removeAttribute('srcset')}";
  const SLIDE_SIZES = '(max-width: 640px) 64vw, 58vw'; // .lx-slide img width in style.css; index.html preloads with the same sizes

  function renderProductCard(p) {
    const isWished = state.wishlist.includes(p.id);
    let mainImg = p.images && p.images[0] ? p.images[0] : (p.image || 'images/authentic_solitaire_ring.jpg');

    if (!mainImg.startsWith('http') && !mainImg.startsWith('/')) {
      mainImg = '/' + mainImg;
    }
    const badgeText = p.badge || (p.isNew ? 'New Arrival' : isSolidGold(p) ? 'Solid gold' : 'BIS 925 Hallmark');

    return `
      <div class="product-card" data-product-id="${p.id}">
        <div class="product-card-media" style="position: relative; width: 100%; aspect-ratio: 1/1; overflow: hidden; background: #FFF3F5;">
          <a href="/products/${p.handle || p.id}/" class="card-img-wrap" aria-label="${p.name}" style="display: block; position: relative; width: 100%; height: 100%; aspect-ratio: 1/1; overflow: hidden;">
            <img class="product-card-img main-img" src="${mainImg}" ${srcsetAttr(mainImg, '(max-width: 768px) 50vw, 300px')} alt="${p.imageAlt || p.name}" loading="lazy" decoding="async" onerror="if(this.srcset){this.removeAttribute('srcset')}else{this.onerror=null; this.src='/images/authentic_solitaire_ring.jpg';}" style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; object-fit: cover; display: block;" />
          </a>
          <span class="card-badge" style="border-radius: 9999px; font-size: 0.72rem; padding: 0.25rem 0.7rem; background: #F3C3CF; color: #6A1E33; font-weight: 700; border: 1px solid #F3C3CF;">${badgeText}</span>
          <button class="card-wishlist-btn ${isWished ? 'active' : ''}" 
                  onclick="window.HJ.toggleWishlist('${p.id}', event)" 
                  aria-label="Save to Wishlist"
                  style="border-radius: 50%; background: #FFFFFF; border: 1px solid #F3C3CF;">
            <svg viewBox="0 0 24 24" fill="${isWished ? 'var(--color-royal-lac)' : 'none'}" stroke="currentColor" stroke-width="1.3">
              <path d="M12 20.5L3.8 12.3C1.8 10.3 1.8 7.1 3.8 5.1C5.8 3.1 9 3.1 11 5.1L12 6.1L13 5.1C15 3.1 18.2 3.1 20.2 5.1C22.2 7.1 22.2 10.3 20.2 12.3L12 20.5Z"></path>
            </svg>
          </button>
        </div>
        <div class="product-card-body" style="padding: 1.25rem 1.15rem 1.35rem;">
          <div class="card-cat-line" style="font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.1em; color: var(--color-stone-muted); font-weight: 600;">${p.category || 'Fine Jewellery'}</div>
          <h3 class="card-title" style="margin: 0.4rem 0 0.5rem; font-family: var(--font-serif); font-size: 1.02rem; line-height: 1.3;">
            <a href="/products/${p.handle || p.id}/">${p.name}</a>
          </h3>
          <div class="card-price-row" style="display: flex; align-items: baseline; gap: 0.6rem; margin-bottom: 0.85rem;">
            <span class="card-price-current" style="font-size: 1.1rem; font-weight: 700; color: var(--color-espresso);">${formatPrice(p.price)}</span>
            ${(p.compareAtPrice || p.originalPrice) > p.price ? `<span class="card-price-original" style="font-size: 0.82rem; color: var(--color-stone-subtle); text-decoration: line-through;">${formatPrice(p.compareAtPrice || p.originalPrice)}</span>` : ''}
            ${(p.compareAtPrice || p.originalPrice) > p.price ? `<span class="card-off">${Math.round((1 - p.price / (p.compareAtPrice || p.originalPrice)) * 100)}% off</span>` : ''}
          </div>
          <button class="card-add-btn" onclick="window.HJ.addToCart('${p.id}', 1, event)">
            Add To Bag
          </button>
        </div>
      </div>
    `;
  }

  // ==================== VIEW 1: HOMEPAGE ====================
  function renderHomePage(container) {
    const allProd = (state.products && state.products.length > 0) ? state.products : [];
    const bestSellers = (allProd.filter(p => p.badge === 'Bestseller' || p.isNew).length >= 4)
      ? allProd.filter(p => p.badge === 'Bestseller' || p.isNew).slice(0, 8)
      : allProd.slice(0, 8);
    const newArrivals = (allProd.filter(p => p.isNew || (p.id && (p.id.includes('BRO') || p.id.includes('TEM')))).length >= 4)
      ? allProd.filter(p => p.isNew || (p.id && (p.id.includes('BRO') || p.id.includes('TEM')))).slice(0, 4)
      : allProd.slice(8, 12);

    container.innerHTML = `
      <!-- A. PREMIUM HERO SECTION (CINEMATIC ODYSSEY) -->
      <section class="hero-slider" id="hero-slider">
        <div class="hero-slide active" style="background: linear-gradient(135deg, #FFFFFF 0%, #FFF3F5 50%, #FFF3F5 100%); min-height: 75vh; display: flex; align-items: center; justify-content: center; position: relative;">
          <div class="scene-content-center" style="text-align: center; max-width: 800px; padding: 2rem; z-index: 4; display: flex; flex-direction: column; align-items: center; justify-content: center; margin-bottom: 3.5rem;">
            <div class="hero-brand-center-lockup">
              <picture>
                <source srcset="/brand-identity/house_of_jewelux_official_logo.webp" type="image/webp">
                <img src="/brand-identity/house_of_jewelux_official_logo.png" alt="House of Jewelux — Where Elegance Becomes Eternal" class="hero-brand-official-logo" width="380" height="372" fetchpriority="high" decoding="sync" />
              </picture>
            </div>
          </div>
          <div class="hero-scene-cta">
            <a href="#collections/all" class="btn-gold hero-cta-btn">
              <span>Explore The Collections</span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 12h14M12 5l7 7-7 7"></path></svg>
            </a>
          </div>
        </div>
      </section>

      <!-- B. 4-PILLAR HERITAGE VALUE RIBBON -->
      <section class="trust-ribbon">
        <div class="container">
          <div class="trust-ribbon-grid">
            <div class="trust-item">
              <div class="trust-icon" style="color: var(--color-muted-gold);">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3">
                  <path d="M6 3h12l4 6-10 12L2 9l4-6z"></path>
                  <path d="M10 3l-2 6 4 12 4-12-2-6"></path>
                  <path d="M2 9h20"></path>
                </svg>
              </div>
              <div>
                <div class="trust-text-title">Gold & Silver Authenticity</div>
                <div class="trust-text-sub">Quality, purity & craftsmanship you can trust</div>
              </div>
            </div>
            <div class="trust-item">
              <div class="trust-icon" style="color: var(--color-muted-gold);">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3">
                  <path d="M12 3c0 4.5-3.5 8-8 8 4.5 0 8 3.5 8 8 0-4.5 3.5-8 8-8-4.5 0-8-3.5-8-8z"></path>
                  <circle cx="19" cy="5" r="1.5"></circle>
                </svg>
              </div>
              <div>
                <div class="trust-text-title">Exceptional Finish & Durability</div>
                <div class="trust-text-sub">Beautifully crafted with premium-quality finishes</div>
              </div>
            </div>
            <div class="trust-item">
              <div class="trust-icon" style="color: var(--color-muted-gold);">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3">
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"></path>
                  <path d="M12 8c-1.5 0-2.5 1-2.5 2.5 0 2 2.5 3.5 2.5 3.5s2.5-1.5 2.5-3.5C14.5 9 13.5 8 12 8z"></path>
                </svg>
              </div>
              <div>
                <div class="trust-text-title">Comfort Meets Elegance</div>
                <div class="trust-text-sub">Thoughtfully designed for comfort and timeless beauty</div>
              </div>
            </div>
            <div class="trust-item">
              <div class="trust-icon" style="color: var(--color-muted-gold);">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                  <polyline points="9 12 11 14 15 10"></polyline>
                </svg>
              </div>
              <div>
                <div class="trust-text-title">Secure & Insured Delivery</div>
                <div class="trust-text-sub">Safe and secure jewellery delivery across India</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      
      <!-- THREE PILLARS OF PRECIOUS ADORNMENT (PHOTO 3 LUXURY EDITORIAL CARDS) -->
      <section class="material-pillars-section">
        <div class="container">
          <div class="section-header" style="text-align: center; margin-bottom: 2.75rem;">
            <div class="section-pretitle" style="letter-spacing: 0.28em; font-size: 0.74rem; text-transform: uppercase; color: #6A1E33; margin-bottom: 0.75rem; font-weight: 600; display: flex; align-items: center; justify-content: center; gap: 0.85rem;">
              <span style="height: 1px; width: 45px; background: rgba(197, 107, 130, 0.45); display: inline-block;"></span>
              <span>HOUSE OF JEWELUX</span>
              <span style="height: 1px; width: 45px; background: rgba(197, 107, 130, 0.45); display: inline-block;"></span>
            </div>
            <h2 class="section-title" style="font-family: var(--font-serif); font-size: clamp(1.4rem, 3.8vw, 2.35rem); letter-spacing: 0.06em; text-transform: uppercase; margin: 0 0 0.85rem; color: #1C1417; font-weight: 500; line-height: 1.25; padding: 0 0.5rem;">THE THREE PILLARS OF PRECIOUS ADORNMENT</h2>
            <p style="max-width: 760px; margin: 0 auto; font-family: var(--font-serif); font-style: italic; font-size: clamp(0.95rem, 1.3vw, 1.1rem); color: #6A1E33; line-height: 1.6; letter-spacing: 0.01em;">
              House of Jewelux operates across gold, silver, diamond and precious gemstone jewellery — uniting Jaipur ancestral benchcraft with contemporary global luxury aesthetics.
            </p>
          </div>

          <div class="material-pillars-grid">
            <!-- PILLAR 1: HERITAGE CRAFTSMANSHIP -->
            <a href="/about/#craftsmanship" class="material-pillar-card" aria-label="Heritage Craftsmanship — Rooted in tradition, refined through artistry.">
              <div class="material-pillar-img-wrap">
                <img class="material-pillar-img" src="images/pillar_heritage_craft_temple.webp" alt="Heritage Craftsmanship — Rooted in tradition, refined through artistry." loading="lazy" decoding="async" />
                <span class="material-pillar-badge">✦ Pillar 01</span>
              </div>
              <div class="material-pillar-body">
                <div class="material-pillar-title">
                  <span>Heritage Craftsmanship</span>
                  <span style="font-size: 1.1rem; color: #C56B82;">✦</span>
                </div>
                <div style="font-family: var(--font-serif); font-style: italic; color: #C56B82; font-size: 0.95rem; margin-bottom: 0.65rem; font-weight: 500;">
                  "Rooted in tradition, refined through artistry."
                </div>
                <div class="material-pillar-desc">
                  Inspired by India's rich jewellery heritage, featuring intricate temple-inspired designs, exquisite detailing and the artistry of traditional craftsmanship.
                </div>
                <div class="material-pillar-footer">
                  <span>Explore Atelier</span>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M12 5l7 7-7 7"></path></svg>
                </div>
              </div>
            </a>

            <!-- PILLAR 2: TIMELESS ELEGANCE -->
            <a href="#collections/all" class="material-pillar-card" aria-label="Timeless Elegance — Designed to captivate, made to last.">
              <div class="material-pillar-img-wrap">
                <img class="material-pillar-img" src="images/pillar_timeless_elegance_model.jpg" alt="Timeless Elegance — Designed to captivate, made to last." loading="lazy" decoding="async" />
                <span class="material-pillar-badge">✦ Pillar 02</span>
              </div>
              <div class="material-pillar-body">
                <div class="material-pillar-title">
                  <span>Timeless Elegance</span>
                  <span style="font-size: 1.1rem; color: #C56B82;">✦</span>
                </div>
                <div style="font-family: var(--font-serif); font-style: italic; color: #C56B82; font-size: 0.95rem; margin-bottom: 0.65rem; font-weight: 500;">
                  "Designed to captivate, made to last."
                </div>
                <div class="material-pillar-desc">
                  Discover statement necklaces, exquisite earrings, elegant rings and bracelets, where contemporary design meets timeless sophistication.
                </div>
                <div class="material-pillar-footer">
                  <span>Discover Masterpieces</span>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M12 5l7 7-7 7"></path></svg>
                </div>
              </div>
            </a>

            <!-- PILLAR 3: CONTEMPORARY INDIAN LUXURY -->
            <a href="#collections/all" class="material-pillar-card" aria-label="Contemporary Indian Luxury — Indian soul, international elegance.">
              <div class="material-pillar-img-wrap">
                <img class="material-pillar-img" src="images/pillar_contemporary_luxury.webp" alt="Contemporary Indian Luxury — Indian soul, international elegance." loading="lazy" decoding="async" />
                <span class="material-pillar-badge">✦ Pillar 03</span>
              </div>
              <div class="material-pillar-body">
                <div class="material-pillar-title">
                  <span>Contemporary Indian Luxury</span>
                  <span style="font-size: 1.1rem; color: #C56B82;">✦</span>
                </div>
                <div style="font-family: var(--font-serif); font-style: italic; color: #C56B82; font-size: 0.95rem; margin-bottom: 0.65rem; font-weight: 500;">
                  "Indian soul, international elegance."
                </div>
                <div class="material-pillar-desc">
                  Bringing together the richness of Indian heritage and the sophistication of global design, creating jewellery that transcends borders and celebrates individuality.
                </div>
                <div class="material-pillar-footer">
                  <span>Experience Jewelux</span>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M12 5l7 7-7 7"></path></svg>
                </div>
              </div>
            </a>
          </div>
        </div>
      </section>




      <!-- D. SHOP BY CATEGORIES (JAIPUR JEWELS SECTION 5.D) -->
      <section style="padding: 4.5rem 0; background: var(--color-soft-offwhite); border-top: 1px solid var(--color-warm-stone); border-bottom: 1px solid var(--color-warm-stone);">
        <div class="container">
          <div class="section-header">
            <div class="section-pretitle">The Fine Jewellery Vault</div>
            <h2 class="section-title">Shop by Categories</h2>
            <div class="section-divider"><span class="section-divider-gem"></span></div>
          </div>

          <div class="category-grid-showcase">
            <a href="#collections/all" class="cat-showcase-card" style="grid-column: 1 / -1; height: 320px;">
              <div class="cat-showcase-img-wrap" style="position: relative; width: 100%; height: 100%; overflow: hidden;">
                <img class="cat-showcase-img" src="images/user_flagship_hero_model.jpg" alt="Fine Jewellery Collection" loading="lazy" decoding="async" style="object-position: center 25%;" />
              </div>
              <div class="cat-showcase-overlay" style="padding: 2.25rem 2rem; display: flex; flex-direction: column; justify-content: flex-end; align-items: flex-start;">
                <span class="hero-badge-pill" style="display: inline-block; margin-bottom: 0.5rem; background: rgba(0,0,0,0.45); color: #FFF; border-color: rgba(255,255,255,0.35); font-size: 0.72rem;">Haute Joaillerie Master Collection</span>
                <div class="cat-showcase-title" style="font-size: 2.2rem; margin-bottom: 0.25rem;">Fine Jewellery</div>
                <div class="cat-showcase-count" style="font-size: 0.92rem; color: rgba(255,255,255,0.92);">Explore All 50 Authentic Masterpieces • Stamped BIS 925 Hallmark →</div>
              </div>
            </a>

            <a href="#collections/rings" class="cat-showcase-card">
              <div class="cat-showcase-img-wrap" style="position: relative; width: 100%; height: 100%; overflow: hidden;">
                <img class="cat-showcase-img" src="images/user_emerald_solitaire_ring.jpg" alt="Rings & Solitaires" loading="lazy" decoding="async" />
              </div>
              <div class="cat-showcase-overlay">
                <div class="cat-showcase-title">Rings & Solitaires</div>
                <div class="cat-showcase-count">10 Masterpieces • Stamped 925</div>
              </div>
            </a>

            <a href="#collections/earrings" class="cat-showcase-card">
              <div class="cat-showcase-img-wrap" style="position: relative; width: 100%; height: 100%; overflow: hidden;">
                <img class="cat-showcase-img" src="images/user_floral_diamond_earrings.jpg" alt="The Earrings Suite" loading="lazy" decoding="async" />
              </div>
              <div class="cat-showcase-overlay">
                <div class="cat-showcase-title">The Earrings Suite</div>
                <div class="cat-showcase-count">10 Designs • Comfort Posts</div>
              </div>
            </a>

            <a href="#collections/necklaces" class="cat-showcase-card">
              <div class="cat-showcase-img-wrap" style="position: relative; width: 100%; height: 100%; overflow: hidden;">
                <img class="cat-showcase-img" src="images/user_emerald_diamond_choker.jpg" alt="Necklaces & Chokers" loading="lazy" decoding="async" />
              </div>
              <div class="cat-showcase-overlay">
                <div class="cat-showcase-title">Necklaces & Chokers</div>
                <div class="cat-showcase-count">10 Creations • Liquid Rhodium</div>
              </div>
            </a>

            <a href="#collections/bracelets" class="cat-showcase-card">
              <div class="cat-showcase-img-wrap" style="position: relative; width: 100%; height: 100%; overflow: hidden;">
                <img class="cat-showcase-img" src="images/authentic_bracelet_bangles.jpg" alt="Bracelets & Bangles" loading="lazy" decoding="async" />
              </div>
              <div class="cat-showcase-overlay">
                <div class="cat-showcase-title">Bracelets & Bangles</div>
                <div class="cat-showcase-count">10 Styles • Double-Lock Clasp</div>
              </div>
            </a>

            <a href="#collections/brooches" class="cat-showcase-card">
              <div class="cat-showcase-img-wrap" style="position: relative; width: 100%; height: 100%; overflow: hidden;">
                <img class="cat-showcase-img" src="images/user_royal_brooch_crocodile.jpg" alt="Royal Brooches & Pins" loading="lazy" decoding="async" />
              </div>
              <div class="cat-showcase-overlay">
                <div class="cat-showcase-title">Royal Brooches & Pins</div>
                <div class="cat-showcase-count">10 Sovereign Crests • Jaipur Bench</div>
              </div>
            </a>

            <a href="#collections/temple-jewellery" class="cat-showcase-card">
              <div class="cat-showcase-img-wrap" style="position: relative; width: 100%; height: 100%; overflow: hidden;">
                <img class="cat-showcase-img" src="images/user_temple_nakshi_mandir.jpg" alt="Sacred Temple Nakshi" loading="lazy" decoding="async" />
              </div>
              <div class="cat-showcase-overlay">
                <div class="cat-showcase-title">Temple Nakshi Heritage</div>
                <div class="cat-showcase-count">10 Sacred Motifs • 22K Micro Gold</div>
              </div>
            </a>
          </div>
        </div>
      </section>

      <!-- E. CLIENT REVIEWS MOVABLE CAROUSEL -->
      <section class="client-reviews-section" style="padding: 5rem 0; background: var(--color-warm-ivory); border-top: 1px solid var(--color-warm-stone); overflow: hidden;">
        <div class="container">
          <div style="text-align: center; margin-bottom: 2.75rem;">
            <span class="hero-badge-pill" style="display: inline-block; margin-bottom: 0.75rem; border-color: #C56B82; color: #495057; background: rgba(197, 107, 130, 0.08); font-weight: 600;">Client Commendations</span>
            <h2 class="section-title" style="color: #1C1417;">Client Reviews</h2>
            <div class="section-divider"><span class="section-divider-gem"></span></div>
            <p style="max-width: 650px; margin: 0.75rem auto 0; font-size: 0.88rem; color: var(--color-stone-muted); font-family: var(--font-serif); font-style: italic;">
              Reflections of connoisseurs and collectors who have commissioned heirlooms from our Jaipur atelier.
            </p>
          </div>

          <!-- Movable Reviews Carousel Wrapper -->
          <div class="reviews-slider-container" id="reviews-slider-container">
            <div class="reviews-slider-track" id="reviews-slider-track">
              <!-- Review 1 -->
              <div class="review-slide-card">
                <div class="review-stars">★★★★★</div>
                <p class="review-quote">"The nakshi temple necklace is breathtaking. Every curve reflects generations of authentic benchcraft. Delivered in white-glove insured transit with complete BIS hallmark certification."</p>
                <div class="review-footer">
                  <div class="review-avatar">GS</div>
                  <div>
                    <div class="review-author">Gayatri Devi S.</div>
                    <div class="review-meta">Jaipur, Rajasthan • Verified Acquisition</div>
                  </div>
                </div>
              </div>

              <!-- Review 2 -->
              <div class="review-slide-card">
                <div class="review-stars">★★★★★</div>
                <p class="review-quote">"Acquired the Royal Sovereign Falcon brooch. The hand-chiseled detailing and emerald placement rival any European haute joaillerie maison. The bespoke packaging was regal."</p>
                <div class="review-footer">
                  <div class="review-avatar">VR</div>
                  <div>
                    <div class="review-author">Vikramaditya R.</div>
                    <div class="review-meta">New Delhi • Verified Acquisition</div>
                  </div>
                </div>
              </div>

              <!-- Review 3 -->
              <div class="review-slide-card">
                <div class="review-stars">★★★★★</div>
                <p class="review-quote">"Custom diamond engagement band created with Master Goldsmith Yuvraj Soni. The entire bespoke commission was seamless from initial sketch to final hallmarked delivery."</p>
                <div class="review-footer">
                  <div class="review-avatar">AS</div>
                  <div>
                    <div class="review-author">Ananya S.</div>
                    <div class="review-meta">Mumbai, Maharashtra • Bespoke Client</div>
                  </div>
                </div>
              </div>

              <!-- Review 4 -->
              <div class="review-slide-card">
                <div class="review-stars">★★★★★</div>
                <p class="review-quote">"The 925 sterling silver antique filigree box and Balaji temple medallion are heirlooms my family will cherish for generations. Supreme purity and bench finish."</p>
                <div class="review-footer">
                  <div class="review-avatar">RK</div>
                  <div>
                    <div class="review-author">Rajeshwari K.</div>
                    <div class="review-meta">Bengaluru, Karnataka • Verified Acquisition</div>
                  </div>
                </div>
              </div>

              <!-- Review 5 -->
              <div class="review-slide-card">
                <div class="review-stars">★★★★★</div>
                <p class="review-quote">"We ordered our wedding eternity bands. The solid weight, pristine diamond clarity, and laser BIS hallmark engraving exceeded all expectations."</p>
                <div class="review-footer">
                  <div class="review-avatar">PM</div>
                  <div>
                    <div class="review-author">Priya & Rohan M.</div>
                    <div class="review-meta">Hyderabad, Telangana • Verified Acquisition</div>
                  </div>
                </div>
              </div>

              <!-- Review 6 -->
              <div class="review-slide-card">
                <div class="review-stars">★★★★★</div>
                <p class="review-quote">"The emerald and diamond cocktail ring arrived in an insured tamper-evident vault box. Truly royal Jaipur goldsmithing brought into contemporary luxury."</p>
                <div class="review-footer">
                  <div class="review-avatar">MN</div>
                  <div>
                    <div class="review-author">Dr. Meera N.</div>
                    <div class="review-meta">Kolkata, West Bengal • Verified Acquisition</div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Carousel Controls -->
            <div class="reviews-nav-controls">
              <button class="reviews-arrow-btn" onclick="window.HJ.slideReviews(-1)" aria-label="Previous Review">←</button>
              <div class="reviews-dots" id="reviews-dots"></div>
              <button class="reviews-arrow-btn" onclick="window.HJ.slideReviews(1)" aria-label="Next Review">→</button>
            </div>
          </div>
        </div>
      </section>

      <!-- F. BOOK AN APPOINTMENT (JAIPUR JEWELS SECTION 5.H) -->
      <section class="appointment-banner-section" id="appointment-section">
        <div class="container">
          <div class="appointment-banner-grid">
            <div>
              <span class="hero-badge-pill" style="border-color: #C56B82; color: #495057; background: rgba(197, 107, 130, 0.1); font-weight: 600;">Atelier Experience</span>
              <h2 style="font-family: var(--font-serif); font-size: 2.5rem; margin: 0.85rem 0 1rem; color: #1C1417; line-height: 1.25; font-weight: 500;">
                Book a Private Atelier Consultation
              </h2>
              <p style="color: #6A1E33; font-size: 0.98rem; line-height: 1.75; margin-bottom: 1.75rem; max-width: 540px;">
                Connect with our master artisans in Jaipur or via encrypted video concierge. Our senior goldsmiths will guide you through custom diamond sizing, bridal curations, and bespoke jewellery commissions.
              </p>
              <div style="display: flex; flex-direction: column; gap: 0.85rem; margin-bottom: 2.25rem;">
                <div style="display: flex; align-items: center; gap: 0.85rem; font-size: 0.92rem; color: #1C1417; font-weight: 500;">
                  <span style="color: #C56B82; font-size: 1rem;">✦</span>
                  <span>Personal 1-on-1 session with Master Goldsmith Yuvraj Soni</span>
                </div>
                <div style="display: flex; align-items: center; gap: 0.85rem; font-size: 0.92rem; color: #1C1417; font-weight: 500;">
                  <span style="color: #C56B82; font-size: 1rem;">✦</span>
                  <span>Hands-on gemological inspection of uncut Polki & VVS1 solitaires</span>
                </div>
                <div style="display: flex; align-items: center; gap: 0.85rem; font-size: 0.92rem; color: #1C1417; font-weight: 500;">
                  <span style="color: #C56B82; font-size: 1rem;">✦</span>
                  <span>Complimentary ring sizing & bespoke gouache sketch rendering</span>
                </div>
              </div>
              <a href="https://wa.me/916377061020?text=Hello%20House%20of%20Jewelux,%20I%20would%20like%20to%20schedule%20a%20private%20atelier%20consultation." target="_blank" class="btn-outline" style="border: 1.5px solid #1C1417; color: #1C1417; font-weight: 600; padding: 0.85rem 1.8rem; background: transparent;">
                Instant WhatsApp Concierge (+91 63770 61020)
              </a>
            </div>

            <div class="appointment-form-card">
              <h3 style="font-family: var(--font-serif); font-size: 1.5rem; margin-bottom: 0.3rem;">Reserve Your Suite</h3>
              <p style="font-size: 0.8rem; color: var(--color-stone-muted); margin-bottom: 1.5rem;">Connect with our senior gemologist via Jaipur atelier or video concierge.</p>
              
              <form onsubmit="window.HJ.submitAppointment(event)">
                <div class="form-row-2col" style="margin-bottom: 1rem;">
                  <div>
                    <label class="form-label">Full Name *</label>
                    <input type="text" class="form-input" id="apt-inline-name" required placeholder="Your name" />
                  </div>
                  <div>
                    <label class="form-label">Phone *</label>
                    <input type="tel" class="form-input" id="apt-inline-phone" required placeholder="+91..." />
                  </div>
                </div>
                <div style="margin-bottom: 1rem;">
                  <label class="form-label">Email Address *</label>
                  <input type="email" class="form-input" id="apt-inline-email" required placeholder="client@domain.com" />
                </div>
                <div style="margin-bottom: 1.25rem;">
                  <label class="form-label">Consultation Experience *</label>
                  <select class="form-input" id="apt-inline-type">
                    <option>Private Jaipur Atelier Experience</option>
                    <option>Virtual High-Jewellery Video Concierge</option>
                    <option>Bespoke Bridal Suite Consultation</option>
                  </select>
                </div>
                <div style="background: rgba(197, 107, 130, 0.08); border: 1px solid rgba(197, 107, 130, 0.25); border-radius: 8px; padding: 0.85rem 1rem; margin-bottom: 1.25rem; display: flex; align-items: center; gap: 0.75rem;">
                  <span style="font-size: 1.2rem; color: #25D366;">💬</span>
                  <p style="font-size: 0.78rem; color: var(--color-stone-muted); margin: 0; line-height: 1.45;">
                    <strong style="color: var(--color-espresso);">Direct WhatsApp Scheduling:</strong> Our atelier concierge will contact you on WhatsApp to coordinate your preferred date & time.
                  </p>
                </div>
                <button type="submit" class="btn-primary" style="width: 100%; padding: 0.9rem;">Confirm Appointment</button>
              </form>
            </div>
          </div>
        </div>
      </section>

      <!-- I. TRACK YOUR ORDER ENTRY POINT (JAIPUR JEWELS SECTION 7.8) -->
      <section style="padding: 4rem 0; background: var(--color-soft-offwhite); border-bottom: 1px solid var(--color-warm-stone);">
        <div class="container" style="max-width: 800px; text-align: center;">
          <span style="font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.22em; color: var(--color-antique-gold); font-weight: 600;">White-Glove Insured courier Telemetry</span>
          <h2 style="font-family: var(--font-serif); font-size: 2rem; margin: 0.4rem 0 0.8rem; color: var(--color-deep-heritage-brown);">Track Your Consignment</h2>
          <p style="font-size: 0.85rem; color: var(--color-stone-muted); margin-bottom: 1.75rem;">
            Enter your unique Order Reference ID (e.g. <strong>HJ-ORD-2026-7701</strong>) to view real-time atelier forging milestones, hallmarking certificates, and insured dispatch telemetry.
          </p>

          <form onsubmit="window.HJ.submitTrackOrder(event)" style="display: flex; gap: 0.5rem; max-width: 500px; margin: 0 auto;">
            <input type="text" class="form-input" style="flex: 1; padding: 0.85rem 1.2rem;" placeholder="HJ-ORD-2026-XXXX" required />
            <button type="submit" class="btn-primary" style="white-space: nowrap; padding: 0.85rem 1.75rem;">Track Consignment</button>
          </form>
        </div>
      </section>
    `;

    // Initialize Cinematic Hero Engine (The Journey of Eternal Elegance)
    if (window.HJ_HERO && window.HJ_HERO.init) {
      setTimeout(() => window.HJ_HERO.init(), 60);
    }
  }

  // ==================== VIEW 2: COLLECTION PAGE (1:1 WITH PALMONAS /collections/earrings) ====================
  // ==================== SILVER & GOLD STOREFRONTS (/silver-jewellery/<category>/, /gold-jewellery/<category>/) ====================
  // Silver = every 925 silver piece (rhodium or gold-plated); Gold = solid gold only. Gold-plated silver is a finish inside Silver.
  // An explicit product.store (set in the admin) wins; older products are placed by their metal. Same rules in scripts/build_blog.js and admin-lib.js storeOf.
  const isSilver = (p) => (p.store ? p.store === 'silver' : /silver|925/i.test(p.metal || ''));
  const isSolidGold = (p) => (p.store ? p.store === 'gold' : /gold/i.test(p.metal || '') && !isSilver(p) && !/plated|vermeil/i.test(p.metal || ''));
  const isGoldPlated = (p) => isSilver(p) && Boolean(p.isGold || /gold/i.test(p.metal || ''));
  const storeItems = (store) => state.products.filter((p) => !HIDDEN_STATUS.includes(p.status) && (store.finish === 'gold' ? isSolidGold(p) : isSilver(p)));
  const FINISHES = { rhodium: (p) => !isGoldPlated(p), 'gold-plated': isGoldPlated };
  // A store category (data/stores.json) matches by product type, by price (Everyday Essentials) or takes every piece (Gifting)
  const inCategory = (c, p) => (c.collection ? (p.collections || []).includes(c.id) : c.all ? true : c.maxPrice ? p.price < c.maxPrice : (c.types || [c.id]).includes(p.category));
  // Old links (#collections/gold, #silver …) open the matching store; /gold-plated-jewellery/ became Silver › Gold-plated
  const STORE_ALIASES = { gold: 'gold-jewellery', 'gold-category': 'gold-jewellery', 'collections/gold': 'gold-jewellery', 'collections/gold-category': 'gold-jewellery',
    silver: 'silver-jewellery', 'silver-category': 'silver-jewellery', 'collections/silver': 'silver-jewellery', 'collections/silver-category': 'silver-jewellery', 'gold-plated-jewellery': 'silver-jewellery' };
  function storeFromRoute(route) {
    const r = String(route || '').replace(/^\//, '').replace(/\/(index\.html)?$/, '');
    const [first, cat] = (STORE_ALIASES[r] || r).split('/');
    const store = (state.stores.stores || []).find((s) => s.slug === (STORE_ALIASES[first] || first));
    if (!store) return null;
    if (cat && !state.stores.categories.some((c) => c.id === cat) && !storeCollection(store, cat)) return null;
    return { store, cat: cat || '' };
  }
  // An active collection of this store, as a category the store page can list (inCategory: c.collection)
  function storeCollection(store, slug) {
    const c = (state.collections || []).find((x) => x.slug === slug && x.status === 'active' && x.store === store.finish);
    return c ? { id: c.slug, name: c.name, collection: c } : null;
  }
  // Banners an admin switched on, inside their dates, in their order; phones get the mobile image when there is one
  function liveBanners(list) {
    const today = new Date().toISOString().slice(0, 10);
    const phone = window.matchMedia('(max-width: 768px)').matches;
    return (list || []).filter((b) => b.image && b.active !== false && (!b.start || b.start <= today) && (!b.end || b.end >= today))
      .map((b, i) => ({ b, i })).sort((x, y) => (Number(x.b.order) || 0) - (Number(y.b.order) || 0) || x.i - y.i)
      .map(({ b }) => (phone && b.mobileImage ? Object.assign({}, b, { image: b.mobileImage }) : b));
  }
  const STONES = [['moissanite', 'Moissanite', /moissanite/i], ['diamond', 'Diamond', /diamond/i], ['pearl', 'Pearl', /pearl/i], ['colour', 'Emerald, sapphire & ruby', /emerald|sapphire|ruby/i]];
  // Price bands follow each store's range: silver starts at ₹3,000, gold at ₹10,000 (owner, Dec 2026)
  const PRICE_BANDS = {
    silver: [['under-5000', 'Under ₹5,000', 0, 5000], ['5000-10000', '₹5,000 – ₹10,000', 5000, 10000], ['10000-25000', '₹10,000 – ₹25,000', 10000, 25000], ['25000-50000', '₹25,000 – ₹50,000', 25000, 50000], ['over-50000', '₹50,000+', 50000, Infinity]],
    gold: [['under-25000', 'Under ₹25,000', 0, 25000], ['25000-50000', '₹25,000 – ₹50,000', 25000, 50000], ['50000-100000', '₹50,000 – ₹1,00,000', 50000, 100000], ['over-100000', '₹1,00,000+', 100000, Infinity]]
  };
  const pricesFor = (store) => PRICE_BANDS[store && store.finish] || PRICE_BANDS.silver;

  function renderStorePage(container, store, catId) {
    if (store.finish === 'gold' && !catId && !['price', 'stone', 'tag'].some((k) => state.storeFilters[k])) { renderStoreHome(container, store); return; } // a filter link (Shop by Colour) lists the pieces instead
    const f = state.storeFilters;
    const cats = state.stores.categories;
    const all = storeItems(store);
    const cat = state.stores.categories.find((c) => c.id === catId) || (catId ? storeCollection(store, catId) : null);
    const col = cat && cat.collection;
    const inCat = cat ? all.filter((p) => inCategory(cat, p)) : all;
    const band = pricesFor(store).find((b) => b[0] === f.price);
    const stone = STONES.find((s) => s[0] === f.stone);
    const finish = store.finish === 'silver' && FINISHES[f.finish];
    let items = inCat.filter((p) => (!finish || finish(p)) && (!band || (p.price >= band[2] && p.price < band[3])) && (!stone || stone[2].test(p.stone || '')) && (!f.tag || (p.collections || []).includes(f.tag)));
    if (f.sort === 'price_asc') items = [...items].sort((a, b) => a.price - b.price);
    else if (f.sort === 'price_desc') items = [...items].sort((a, b) => b.price - a.price);
    else if (f.sort === 'new') items = [...items].sort((a, b) => Number(!!b.isNew) - Number(!!a.isNew));
    else if (f.sort === 'bestselling') items = [...items].sort((a, b) => Number(b.badge === 'Bestseller') - Number(a.badge === 'Bestseller'));
    const other = state.stores.stores.find((s) => s !== store);
    const base = `/${store.slug}/`;
    const title = col ? cat.name : cat ? `${store.menu} ${cat.name}` : store.name;
    const tagCounts = {};
    // only the collections made in the admin for this store; old product tags (yellow-gold, fine-jewellery...) stay out
    const storeCols = (state.collections || []).filter((c) => c.status === 'active' && c.store === store.finish);
    inCat.forEach((p) => (p.collections || []).forEach((t) => { if (storeCols.some((c) => c.slug === t)) tagCounts[t] = (tagCounts[t] || 0) + 1; }));
    const pill = (on, label, js) => `<button type="button" class="filter-pill ${on ? 'active' : ''}" onclick="${js}">${escHtml(label)}</button>`;
    const set = (k, v) => `window.HJ.setStoreFilter('${k}','${v}')`;
    setPageSeo(col ? (col.seoTitle || `${title} | House of Jewelux`) : cat ? `${title} | House of Jewelux` : store.seoTitle, col ? (col.seoDesc || col.description || store.tagline) : cat ? `${title}: ${store.tagline}` : store.seoDesc, {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ name: 'Home', url: '/' }, { name: store.name, url: base }].concat(cat ? [{ name: cat.name, url: `${base}${cat.id}/` }] : [])
        .map((b, i) => ({ '@type': 'ListItem', position: i + 1, name: b.name, item: 'https://houseofjewelux.com' + b.url }))
    });

    // Helpful intro text per store and category (data/stores.json: intro, intros[categoryId]); blank paragraphs split it
    const intro = col ? col.description : cat ? (store.intros || {})[cat.id] : store.intro;
    if (catId === 'gifting' && f.sort === 'featured') items = [...items].sort((a, b) => a.price - b.price); // gifts read best by budget
    // Store landing pages show the store's banners as a fading slider; category pages keep one banner
    const banners = col ? liveBanners((col.banners || []).length ? col.banners : col.heroDesktop ? [{ image: col.heroDesktop, mobileImage: col.heroMobile, alt: col.name }] : []) : !cat && all.length ? liveBanners(store.banners) : [];
    // A banner marked "full" (artwork with its own text, e.g. a sale banner) shows as one clickable image with no overlay text
    const fullBanner = banners.length === 1 && banners[0].full ? banners[0] : null;
    const shellTop = `
      <div class="store store-${escHtml(store.finish)}">
      ${!cat && all.length && liveBanners(store.slides).length ? slidesHtml(store, title) : fullBanner ? `<section class="store-hero-full">
        ${((img) => fullBanner.link ? `<a href="${escHtml(fullBanner.link)}">${img}</a>` : img)(`<img src="${escHtml(fullBanner.image)}" alt="${escHtml(fullBanner.alt || '')}" width="${Number(fullBanner.width) || 2000}" height="${Number(fullBanner.height) || 669}" fetchpriority="high" decoding="async" />`)}
        <div class="sr-only"><h1>${escHtml(title)}</h1><p>${escHtml(store.tagline)}</p></div>
      </section>` : `<section class="collection-hero-wide store-hero ${banners.length ? 'store-slider' : ''} ${cat ? 'store-hero-slim' : ''}"${banners.length ? `aria-roledescription="carousel" aria-label="${escHtml(store.name)} highlights"` : ''}>
        ${banners.length ? banners.map((b, i) => `<img class="collection-hero-bg store-slide ${i ? '' : 'is-active'}" src="${escHtml(b.image)}" alt="${escHtml(b.alt || '')}" ${i ? 'loading="lazy"' : 'fetchpriority="high"'} decoding="async" />`).join('')
          : `<img class="collection-hero-bg" src="${escHtml(store.hero)}" alt="${escHtml(store.name)}" />`}
        <div class="collection-hero-overlay"></div>
        <div class="container" style="position: relative; z-index: 3;">
          <div class="collection-hero-text">
            <nav class="store-crumbs" aria-label="Breadcrumb"><a href="/">Home</a> <span aria-hidden="true">/</span> ${cat ? `<a href="${base}">${escHtml(store.name)}</a> <span aria-hidden="true">/</span> <span aria-current="page">${escHtml(cat.name)}</span>` : `<span aria-current="page">${escHtml(store.name)}</span>`}</nav>
            <h1 class="collection-hero-title">${escHtml(title)}</h1>
            <p class="collection-hero-sub">${escHtml(col ? col.tagline || store.tagline : store.tagline)}</p>
            ${banners.map((b, i) => `<p class="store-slide-cap" ${i ? 'hidden' : ''}>${b.heading ? `<strong>${escHtml(b.heading)}</strong> ` : ''}${escHtml(b.subtitle || b.caption || '')} <a href="${escHtml(b.link || base)}">${escHtml(b.cta || 'Shop now')} →</a></p>`).join('')}
          </div>
        </div>
        ${banners.length > 1 ? `<button type="button" class="store-slide-arrow prev" aria-label="Previous banner">‹</button><button type="button" class="store-slide-arrow next" aria-label="Next banner">›</button>
        <div class="store-slide-dots">${banners.map((b, i) => `<button type="button" aria-label="Show banner ${i + 1}" aria-current="${i ? 'false' : 'true'}"></button>`).join('')}</div>` : ''}
      </section>`}
      <div class="container">
        ${col ? '' : catRail(circlesHtml(all, base, catId), store.name + ' categories', 'store-circles')}
        ${intro ? (() => {
          // A short lead, three quick facts and the rest folded under "Read more": shoppers scan, they do not read long paragraphs
          const [lead, ...more] = intro.split(/\n\n+/);
          const facts = store.finish === 'gold' ? ['BIS hallmarked gold', '9K, 14K, 18K and 22K'] : ['BIS 925 hallmarked', 'Anti-tarnish rhodium'];
          const about = escHtml(cat ? cat.name : store.name);
          return `<section class="store-intro" aria-label="About ${about}"><p class="store-intro-eyebrow">About ${about}</p><p class="store-intro-lead">${escHtml(lead)}</p>
            <ul class="store-intro-facts">${facts.map((f) => `<li>${f}</li>`).join('')}</ul>
            ${more.length ? `<details class="store-intro-more"><summary>Read more</summary>${more.map((para) => `<p>${escHtml(para)}</p>`).join('')}</details>` : ''}</section>`;
        })() : ''}
        ${!cat ? [['Bestsellers', all.filter((p) => p.badge === 'Bestseller')], ['New arrivals', all.filter((p) => p.isNew && p.badge !== 'Bestseller')]]
          .filter(([, list]) => list.length).map(([h, list]) => `<section class="store-row" aria-label="${h}"><h2 class="store-row-title">${h}</h2><div class="products-grid">${list.slice(0, 4).map(renderProductCard).join('')}</div></section>`).join('') : ''}
        <div class="collection-main-layout">`;
    // The same filters render in the desktop sidebar and the mobile "Filters" panel
    const filtersHtml = `${store.finish === 'silver' && inCat.some(isGoldPlated) ? `
            <div class="filter-group"><div class="filter-group-title">Finish</div><div class="filter-pills-row">
              ${pill(!f.finish, 'All finishes', set('finish', ''))}${(state.stores.finishes || []).map((x) => pill(f.finish === x.id, `${x.name} (${inCat.filter(FINISHES[x.id] || (() => false)).length})`, set('finish', x.id))).join('')}</div></div>` : ''}
            <div class="filter-group"><div class="filter-group-title">Price</div><div class="filter-pills-row">
              ${pill(!f.price, 'All prices', set('price', ''))}${pricesFor(store).map((b) => pill(f.price === b[0], b[1], set('price', b[0]))).join('')}</div></div>
            ${storeCols.length ? `<div class="filter-group"><div class="filter-group-title">Collection</div><div class="filter-pills-row">
              ${pill(!f.tag, 'All collections', set('tag', ''))}${storeCols.map((c) => pill(f.tag === c.slug, c.name, tagCounts[c.slug] ? set('tag', c.slug) : `location.href='${base}${c.slug}/'`)).join('')}</div></div>` : ''}
            ${[...document.querySelectorAll('.mega-panel[data-store-nav] .mega-col:not([data-latest-nav])')].map((c) => `<div class="filter-group"><div class="filter-group-title">${escHtml(c.querySelector('.mega-head').textContent)}</div><div class="filter-pills-row">
              ${[...c.querySelectorAll('a, .mega-link-soon')].map((a) => a.matches('a') ? ((h) => `<a class="filter-pill ${a.className} ${h === location.pathname + location.search ? 'active' : ''}" href="${escHtml(h)}">${a.innerHTML}</a>`)(a.getAttribute('href').replace(/^\/(silver|gold)-jewellery\//, base).replace('/gold-jewellery/everyday-essentials/', '/gold-jewellery/everyday-gold/')) : `<span class="filter-pill filter-pill-soon">${a.innerHTML}</span>`).join('')}</div></div>`).join('')}
            ${store.finish === 'gold' ? '' : other ? `<p class="store-cross">Looking for solid gold? <a href="/${other.slug}/">Shop ${escHtml(other.name)} →</a></p>` : ''}`;
    const activeCount = [store.finish === 'silver' && f.finish, f.price, f.stone, f.tag].filter(Boolean).length;
    if (!all.length) {
      container.innerHTML = `${shellTop.replace(/<div class="lx-rail lx-cat-rail"[\s\S]*?<\/nav>[\s\S]*?<\/button><\/div>/, '')}</div>
        <div class="store-soon"><p>${escHtml(store.comingSoon || 'New pieces are on their way.')}</p>
          <p><a class="btn-primary" href="#appointment">Book a consultation</a></p></div>
        </div></div>`;
      return;
    }
    container.innerHTML = `${shellTop}
          <aside class="filters-sidebar" aria-label="Filters">${filtersHtml}</aside>
          <div class="products-grid-column">
            <dialog class="lx-sheet" id="lx-filter-sheet" aria-label="Filters">
              <div class="lx-sheet-head"><strong>Filters</strong><button type="button" class="lx-sheet-close" onclick="window.HJ.toggleFilterSheet(false)" aria-label="Close filters">×</button></div>
              <div class="lx-sheet-body">${filtersHtml}</div>
              <div class="lx-sheet-foot"><button type="button" class="lx-btn" onclick="window.HJ.toggleFilterSheet(false)">Show ${items.length} ${items.length === 1 ? 'piece' : 'pieces'}</button></div>
            </dialog>
            <div class="lx-toolbar">
              <button type="button" class="lx-filter-btn" onclick="window.HJ.toggleFilterSheet(true)">Filters${activeCount ? ` (${activeCount})` : ''}</button>
              <span class="lx-count">Showing <strong>${items.length}</strong> of ${inCat.length} pieces</span>
              <label class="sr-only" for="store-sort">Sort by</label>
              <select id="store-sort" class="sort-select" onchange="window.HJ.setStoreFilter('sort', this.value)">
                ${[['featured', 'Sort by: Featured'], ['new', 'New arrivals'], ['bestselling', 'Bestselling'], ['price_asc', 'Price: Low to High'], ['price_desc', 'Price: High to Low']].map(([v, l]) => `<option value="${v}" ${f.sort === v ? 'selected' : ''}>${l}</option>`).join('')}
              </select>
            </div>
            <div class="products-grid motion-stagger">
              ${items.length ? items.map(renderProductCard).join('') : `<div style="grid-column: 1 / -1; padding: 4rem 1rem; text-align: center; color: var(--color-taupe);">${inCat.length ? 'No pieces match these filters.' : 'No pieces in this category yet.'}<br><button class="btn-primary" style="margin-top: 1rem;" onclick="window.HJ.clearStoreFilters()">Clear filters</button></div>`}
            </div>
          </div>
        </div>
      </div>
      </div>`;
    initStoreSlider(container); initSlides(container);
    container.querySelectorAll('[data-rail]').forEach(initRail);
  }

  // Category circles for a store (homepage and store pages). activeId: null = no "All" circle (homepage), '' = All is active.
  // Each photo is one whose alt text shows that kind of piece (some product photos show a different piece), never the same photo twice.
  // Category tiles in the same rail as the product rows: arrows, drag and swipe (initRail)
  const catRail = (inner, label, cls) => `<div class="lx-rail lx-cat-rail" data-rail><button type="button" class="lx-rail-btn prev" aria-label="Previous categories">‹</button><nav class="lx-circles lx-rail-track ${cls || ''}" tabindex="0" aria-label="${escHtml(label)}">${inner}</nav><button type="button" class="lx-rail-btn next" aria-label="More categories">›</button></div>`;
  function circlesHtml(all, base, activeId) {
    const cats = state.stores.categories;
    const circles = cats.filter((c) => !c.all && !c.maxPrice).map((c) => ({ c, list: all.filter((p) => inCategory(c, p)) }))
      .concat(cats.filter((c) => c.maxPrice || c.all).map((c) => ({ c, list: all.filter((p) => inCategory(c, p)).sort((a, b) => a.price - b.price) })))
      .filter((x) => x.list.length);
    const used = new Set();
    const own = ((state.stores.stores || []).find((s) => base === '/' + s.slug + '/') || {}).categoryImages || {}; // a store's chosen category photos win over product photos
    circles.forEach((x) => {
      if (own[x.c.id]) { x.image = own[x.c.id]; return; }
      const word = (x.c.types || [])[0] ? String(x.c.types[0]).replace(/s$/, '') : '';
      const pick = x.list.find((p) => p.image && !used.has(p.image) && (!word || new RegExp(word, 'i').test(p.imageAlt || '')))
        || x.list.find((p) => p.image && !used.has(p.image)) || x.list[0];
      x.image = pick && pick.image;
      used.add(x.image);
    });
    if (activeId !== null) circles.unshift({ c: { id: '', name: 'All' }, list: all, image: (all.find((p) => p.image && !used.has(p.image)) || all[0] || {}).image });
    return circles.map(({ c, list, image }) => {
      const on = activeId !== null && c.id === activeId;
      return `<a class="lx-circle ${on ? 'is-active' : ''}" href="${base}${c.id ? c.id + '/' : ''}" ${on ? 'aria-current="page"' : ''}><span class="lx-circle-img"><img src="${escHtml(image || '')}" ${srcsetAttr(image, '160px')} onerror="${imgFallback}" alt="" loading="lazy" decoding="async"></span><span class="lx-circle-name">${escHtml(c.name)}${activeId !== null ? ` <span class="lx-circle-count">${list.length}</span>` : ''}</span></a>`;
    }).join('');
  }

  // ==================== HOMEPAGE = SILVER STOREFRONT (like giva.co, our own design) ====================
  // Every section is built from real products and data; nothing is a sample number.
  const PILL_ICONS = {"gem":"<svg viewBox=\"0 0 24 24\" width=\"26\" height=\"26\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M6 3h12l4 6-10 12L2 9z\"/><path d=\"M2 9h20M12 21 8 9l4-6 4 6z\"/></svg>","seal":"<svg viewBox=\"0 0 24 24\" width=\"26\" height=\"26\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"9\" r=\"6\"/><path d=\"m9.5 9 1.8 1.8L15 7.2M8.5 14 7 21l5-2.5 5 2.5-1.5-7\"/></svg>","craft":"<svg viewBox=\"0 0 24 24\" width=\"26\" height=\"26\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 20l4-1 11-11-3-3L5 16z\"/><path d=\"M14 7l3 3M4 20h16\"/></svg>","truck":"<svg viewBox=\"0 0 24 24\" width=\"26\" height=\"26\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M2 6h12v10H2zM14 10h4l4 3v3h-8\"/><circle cx=\"6\" cy=\"18\" r=\"2\"/><circle cx=\"18\" cy=\"18\" r=\"2\"/></svg>"};
  // Latest Collections (homepage rail and Collections menu) = the store's active admin collections (data/collections.json) in display order.
  // Item: [name, line, banner, alt, link, productIds, smallPhotos, slug]; stores.json home.latest is only the fallback when a store has none.
  function latestItems(store) {
    const cols = (state.collections || []).filter((c) => c.status === 'active' && c.store === store.finish).sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
    if (!cols.length) return ((store.home || {}).latest || {}).items || [];
    return cols.map((c) => [c.name, c.tagline || '', c.image || c.heroDesktop || c.thumbnail || '', c.imageAlt || c.name, `/${store.slug}/${c.slug}/`, null,
      [c.cardPhoto1, c.cardPhoto2, c.cardPhoto3].filter(Boolean), c.slug]);
  }

  // The homepage (Silver) and the Gold store landing share this storefront; each store's text lives in data/stores.json (home)
  const rememberedStore = () => (state.stores.stores || []).find((s) => s.finish === sessionStorage.getItem('hj_store'));
  function renderStoreHome(container, storeArg) {
    const store = storeArg || (state.stores.stores || []).find((s) => s.finish === 'silver');
    // Until data/stores.json has loaded, keep the first-paint placeholder (no flash of the old logo homepage); the old page is only a fallback if loading failed
    if (!store) { if (state.storesTried) renderHomePage(container); return; }
    const H = store.home || {};
    const all = storeItems(store);
    const base = `/${store.slug}/`;
    const firstImg = (list) => (list.find((p) => p.image) || {}).image;
    const img = (src, alt, extra = '', sizes) => `<img src="${escHtml(src || '')}" ${srcsetAttr(src, sizes)} onerror="${imgFallback}" alt="${escHtml(alt)}" loading="lazy" decoding="async" ${extra}>`;
    const head = (eyebrow, title, link) => `<div class="lx-head"><p class="lx-eyebrow">${escHtml(eyebrow)}</p><h2 class="lx-title"><span>${escHtml(title)}</span></h2>${link ? `<a class="lx-more" href="${link}">View all <span aria-hidden="true">→</span></a>` : ''}</div>`;
    const rail = (list, label) => `<div class="lx-rail" data-rail><button type="button" class="lx-rail-btn prev" aria-label="Previous ${escHtml(label)}">‹</button><div class="lx-rail-track" tabindex="0" aria-label="${escHtml(label)}">${list.map(renderProductCard).join('')}</div><button type="button" class="lx-rail-btn next" aria-label="More ${escHtml(label)}">›</button></div>`;

    // Owner's choice: a store with a "Shop by occasion" section shows it in place of the Bestsellers rail
    const best = all.filter((p) => p.badge === 'Bestseller').concat(all.filter((p) => p.badge && p.badge !== 'Bestseller')).slice(0, 10);
    const fresh = all.filter((p) => p.isNew).slice(0, 10);
    const bands = pricesFor(store).map((b) => ({ b, n: all.filter((p) => p.price >= b[2] && p.price < b[3]).length })).filter((x) => x.n);
    const rhodium = all.filter(FINISHES.rhodium);
    const plated = all.filter(FINISHES['gold-plated']);
    const COLLECTIONS = ['bridal-jewellery', 'nature-inspired', 'everyday-luxury', 'modern-art'];
    const cols = COLLECTIONS.map((id) => ({ id, name: (state.categories.find((c) => c.id === id) || {}).name || id, list: all.filter((p) => (p.collections || []).includes(id)) })).filter((x) => x.list.length).slice(0, 3);
    const banners = liveBanners(store.banners);
    const pieces = (n) => n + (n === 1 ? ' piece' : ' pieces');
    // "Latest Collections" sits above the bond cards by default; latestSlot "collections" or "world" moves it
    const latestRail = H.latest ? `<div class="lx-rail lx-latest" data-rail><button type="button" class="lx-rail-btn prev" aria-label="Previous collections">‹</button><div class="lx-rail-track" tabindex="0" aria-label="${escHtml(H.latest.title)}">${latestItems(store).map(([t, sub, src, alt, link, ids, photos, slug]) => `<article class="lx-latest-card">
        <a class="lx-latest-banner" href="${escHtml(link)}">${img(src, alt, '', '(max-width: 768px) 90vw, 46vw')}<span class="lx-latest-text"><span class="lx-latest-name">${escHtml(t)}</span><span class="lx-latest-sub">${escHtml(sub)}</span><span class="lx-latest-cta">Explore <span aria-hidden="true">→</span></span></span></a>
        <div class="lx-latest-thumbs">${photos && photos.length ? photos.map((ph) => `<a href="${escHtml(link)}" aria-label="${escHtml(t)}">${img(ph, '', '', '160px')}</a>`).join('')
          : (ids ? ids.map((id) => all.find((p) => p.id === id)) : all.filter((p) => (p.collections || []).includes(slug))).filter(Boolean).slice(0, 3).map((p) => `<a href="/products/${escHtml(p.handle || p.id)}/" aria-label="${escHtml(p.name)}">${img(p.image, '', '', '160px')}</a>`).join('')}</div>
      </article>`).join('')}</div><button type="button" class="lx-rail-btn next" aria-label="More collections">›</button></div>` : '';
    const latestHtml = H.latest ? `<section class="container lx-section lx-latest" aria-label="${escHtml(H.latest.title)}">
      ${head(H.latest.eyebrow, H.latest.title)}
      ${latestRail}
    </section>` : '';

    if (storeArg) setPageSeo(store.seoTitle, store.seoDesc); else setPageSeo(); // the homepage keeps the site's own title, description and organisation data
    container.innerHTML = `
      <div class="store store-${escHtml(store.finish)} lx-home">
        ${liveBanners(store.slides).length ? slidesHtml(store, (H.heroTitle || [store.name]).join(' ')) : `<section class="collection-hero-wide store-hero store-slider lx-hero" aria-roledescription="carousel" aria-label="Highlights">
          ${banners.map((b, i) => `<img class="collection-hero-bg store-slide ${i ? '' : 'is-active'}" src="${escHtml(b.image)}" alt="${escHtml(b.alt || '')}" ${i ? 'loading="lazy"' : 'fetchpriority="high"'} decoding="async" />`).join('')}
          <div class="collection-hero-overlay"></div>
          <div class="container" style="position: relative; z-index: 3;">
            <div class="collection-hero-text">
              <p class="lx-eyebrow">House of Jewelux · Jaipur</p>
              <h1 class="collection-hero-title lx-hero-title">${(H.heroTitle || [store.name]).map((t) => `<span>${escHtml(t)}</span>`).join('')}</h1>
              <p class="collection-hero-sub">${escHtml(store.tagline)}</p>
              ${banners.map((b, i) => `<p class="store-slide-cap" ${i ? 'hidden' : ''}>${escHtml(b.caption || '')} <a href="${escHtml(b.link || base)}">${escHtml(b.cta || 'Shop now')} →</a></p>`).join('')}
              <p class="lx-hero-cta"><a class="lx-btn" href="${escHtml((H.cta || {}).link || base)}">${escHtml((H.cta || {}).label || 'Shop now')}</a></p>
            </div>
          </div>
          ${banners.length > 1 ? `<button type="button" class="store-slide-arrow prev" aria-label="Previous banner">‹</button><button type="button" class="store-slide-arrow next" aria-label="Next banner">›</button>
          <div class="store-slide-dots">${banners.map((b, i) => `<button type="button" aria-label="Show banner ${i + 1}" aria-current="${i ? 'false' : 'true'}"></button>`).join('')}</div>` : ''}
        </section>`}

        ${H.creations ? `<section class="container lx-section" aria-label="Our creations">
          ${head(H.creations.eyebrow, H.creations.title)}
          <div class="lx-creations">${H.creations.tiles.map(([t, src, alt, link]) => `<a class="lx-feature lx-wipe" href="${escHtml(link)}">${img(src, alt)}<span class="lx-feature-text"><span class="lx-feature-name">${escHtml(t)}</span></span></a>`).join('')}</div>
        </section>` : ''}

        ${H.colours ? `<section class="container lx-section" aria-label="Shop by colour">
          ${head(H.colours.eyebrow, H.colours.title)}
          <div class="lx-colours">${H.colours.tiles.map(([t, src, alt, link, swatch]) => `<a class="lx-colour" href="${escHtml(link)}"><span class="lx-colour-img">${img(src, alt)}<span class="lx-colour-swatch" style="background: ${escHtml(swatch)}" aria-hidden="true"></span></span><span class="lx-colour-name">${escHtml(t)}</span></a>`).join('')}</div>
        </section>` : ''}

        ${H.assure ? `<section class="container lx-section lx-assure" aria-label="${escHtml(H.assure.title)}">
          ${head(H.assure.eyebrow, H.assure.title)}
          <ul class="lx-pills${(H.assure.images || []).length ? ' lx-pills-photo' : ''}">${(H.promise || []).map(([t, d], i) => `<li><span class="lx-pill-icon" aria-hidden="true">${(H.assure.images || [])[i] ? img(H.assure.images[i], '') : PILL_ICONS[(H.assure.icons || [])[i]] || PILL_ICONS.gem}</span><span><strong>${escHtml(t)}</strong><br>${escHtml(d)}</span></li>`).join('')}</ul>
          ${H.strip && H.stripImage ? `<a class="lx-strip lx-strip-photo" href="${escHtml(H.stripLink || '#appointment')}"><span class="lx-strip-img">${img(H.stripImage, '')}</span>${H.strip.map(([t, d]) => `<span class="lx-strip-text"><strong>${escHtml(t)}</strong>${escHtml(d)}.</span>`).join('')}<span class="lx-strip-arrow" aria-hidden="true">&rarr;</span></a>`
            : H.strip ? `<p class="lx-strip">${H.strip.map(([t, d]) => `<span><strong>${escHtml(t)}</strong>${escHtml(d)}</span>`).join('')}</p>` : ''}
        </section>` : ''}

        ${all.length && H.categoryRail !== false ? `<section class="container lx-section ${liveBanners(store.slides).length ? 'lx-cats-under' : ''}" aria-label="Shop by category">
          ${liveBanners(store.slides).length ? '' : head('Shop by category', 'Find your piece')}
          ${catRail(circlesHtml(all, base, null), 'Shop by category')}
        </section>` : ''}

        ${(H.giftsFor || []).length ? `<section class="container lx-section lx-giftsfor" aria-label="Gifts for him and her">${H.giftsFor.map(([t, src, alt, link], i) => `<a class="lx-gf ${i ? 'lx-gf-her' : 'lx-gf-him'}" href="${escHtml(link)}"><span class="lx-gf-img">${img(src, alt, '', '(max-width: 767px) 60vw, 480px')}</span><span class="lx-gf-btn">${escHtml(t)} <span aria-hidden="true">&#9656;</span></span></a>`).join('')}</section>` : ''}

        ${H.madeForYou ? `<section class="container lx-section" aria-label="Made for you">
          ${head('Made for you', 'Gold, crafted to your wish')}
          <div class="lx-tiles lx-made">${H.madeForYou.map(([t, d, link]) => `<a class="lx-tile" href="${escHtml(link)}"><span class="lx-tile-label">${escHtml(t)}</span><span class="lx-tile-count">${escHtml(d)}</span></a>`).join('')}</div>
        </section>` : ''}

        ${H.customise ? `<section class="container lx-section" aria-label="${escHtml(H.customise.title)}">
          <div class="lx-custom">
            <div><p class="lx-eyebrow">${escHtml(H.customise.eyebrow)}</p><h2 class="lx-title"><span>${escHtml(H.customise.title)}</span></h2><p>${escHtml(H.customise.text)}</p></div>
            <ul class="lx-swatches" aria-label="Gold colours">${H.customise.colours.map(([name, hex]) => `<li><span class="lx-swatch" style="background:${escHtml(hex)}"></span>${escHtml(name)}</li>`).join('')}</ul>
            <a class="lx-btn lx-btn-gold" href="${escHtml(H.customise.link)}">${escHtml(H.customise.cta)}</a>
          </div>
        </section>` : ''}

        ${H.latestSlot ? '' : latestHtml}

        ${H.occasions ? `<section class="container lx-section" aria-label="${escHtml(H.occasions.title)}">
          ${head(H.occasions.eyebrow, H.occasions.title)}
          <div class="lx-occasions">${H.occasions.tiles.map(([t, src, alt, link]) => `<a class="lx-feature lx-wipe" href="${escHtml(link)}">${img(src, alt)}<span class="lx-feature-text"><span class="lx-feature-name">${escHtml(t)}</span></span></a>`).join('')}</div>
        </section>` : ''}

        ${H.bondCards ? `<section class="container lx-section" aria-label="${escHtml(H.bondCards.title)}">
          ${head(H.bondCards.eyebrow, H.bondCards.title)}
          <div class="lx-bondcards">${H.bondCards.tiles.map(([t, src, alt, link]) => `<a class="lx-bondcard" href="${escHtml(link)}"><span class="lx-bondcard-img">${img(src, alt)}</span><span class="lx-bondcard-name">${escHtml(t)}</span></a>`).join('')}</div>
        </section>` : ''}

        ${H.bonds ? `<section class="lx-bonds" aria-label="${escHtml(H.bonds.title)}"><div class="container lx-section">
          ${head(H.bonds.eyebrow, H.bonds.title)}
          <div class="lx-tiles">${H.bonds.tiles.map(([t, d, src, alt]) => `<a class="lx-tile${src ? ' lx-bond-photo' : ''}" href="${escHtml(H.bonds.link)}">${src ? `<span class="lx-bond-img">${img(src, alt)}</span>` : ''}<span class="lx-tile-label">${escHtml(t)}</span><span class="lx-tile-count">${escHtml(d)}</span></a>`).join('')}</div>
        </div></section>` : ''}

        ${H.milestones ? `<section class="container lx-section" aria-label="${escHtml(H.milestones.title)}"><div class="lx-milestones">
          <a class="lx-ms-hero" href="${escHtml(H.milestones.link)}">${img(H.milestones.image, H.milestones.alt, '', '(max-width: 768px) 100vw, 50vw')}${H.milestones.badge ? `<span class="lx-ms-badge">${escHtml(H.milestones.badge)}</span>` : ''}<span class="lx-ms-hero-text"><span class="lx-ms-title">${escHtml(H.milestones.title)}</span><span class="lx-ms-sub">${escHtml(H.milestones.text)}</span><span class="lx-ms-btn">${escHtml(H.milestones.cta)} <span aria-hidden="true">›</span></span></span></a>
          <p class="lx-ms-brand"><span>House of Jewelux</span><small>${escHtml(H.milestones.brandLine)}</small></p>
          <div class="lx-ms-grid">${H.milestones.tiles.map(([t, src, alt, link]) => `<a class="lx-ms-tile" href="${escHtml(link)}"><span class="lx-ms-img">${img(src, alt)}</span><span class="lx-ms-name">${escHtml(t)}</span></a>`).join('')}</div>
        </div></section>` : ''}

        ${(H.reviews || []).length ? `<section class="container lx-section" aria-label="Client stories">${head('Client stories', 'Moments, made in gold')}<div class="lx-tiles">${H.reviews.map(([q, name]) => `<figure class="lx-tile lx-review"><blockquote>${escHtml(q)}</blockquote><figcaption>${escHtml(name)}</figcaption></figure>`).join('')}</div></section>` : ''}

        ${best.length && !H.occasions && H.bestsellers !== false ? `<section class="container lx-section" aria-label="Bestsellers">${head('Most loved', 'Bestsellers', base + '?sort=bestselling')}${rail(best, 'bestsellers')}</section>` : ''}


        ${bands.length ? `<section class="container lx-section" aria-label="Shop by price">
          ${head('Gifting made easy', 'Shop by price')}
          <div class="lx-tiles">${bands.map(({ b }) => `<a class="lx-tile lx-price" href="${base}?price=${b[0]}"><span class="lx-price-kicker">${b[2] ? (b[3] === Infinity ? 'Premium' : 'Between') : 'Under'}</span><span class="lx-tile-label">${escHtml(b[1].replace(/^Under /, ''))}</span></a>`).join('')}</div>
          ${(H.gifts || []).length ? `<div class="lx-occasions lx-gifts">${H.gifts.map(([t, d, src, alt, link]) => `<a class="lx-feature lx-wipe" href="${escHtml(link)}">${img(src, alt)}<span class="lx-feature-text"><span class="lx-feature-name">${escHtml(t)}</span><span>${escHtml(d)}</span></span></a>`).join('')}</div>` : ''}
        </section>` : ''}

        ${H.collectionCards ? `<section class="container lx-section lx-world" aria-label="${escHtml(H.collectionCards.title)}">
          ${head(H.collectionCards.eyebrow, H.collectionCards.title)}
          ${H.latestSlot === 'world' ? latestRail : `<div class="lx-colcards">${H.collectionCards.tiles.map(([t, sub, src, alt, link]) => `<a class="lx-colcard" href="${escHtml(link)}">${img(src, alt, '', '(max-width: 768px) 100vw, 50vw')}<span class="lx-colcard-text"><span class="lx-colcard-name">${escHtml(t)}</span><span class="lx-colcard-sub">${escHtml(sub)}</span></span></a>`).join('')}</div>`}
        </section>` : ''}

        ${fresh.length ? `<section class="container lx-section" aria-label="New arrivals">${head('Just in', 'New arrivals', base + '?sort=new')}${rail(fresh, 'new arrivals')}</section>` : ''}

        ${store.finish === 'silver' && plated.length ? `<section class="container lx-section" aria-label="Shop by finish">
          ${head('Shop by finish', 'Two finishes, one silver')}
          <div class="lx-split">
            ${[['rhodium', 'Silver (rhodium)', 'A bright white finish that helps slow tarnish.', rhodium], ['gold-plated', 'Gold-plated silver', 'The warmth of gold on a hallmarked silver core.', plated]].filter((x) => x[3].length).map(([id, name, text, list]) => `
              <a class="lx-feature lx-wipe" href="${base}?finish=${id}">${img(firstImg(list), name)}<span class="lx-feature-text"><span class="lx-feature-name">${escHtml(name)}</span><span>${escHtml(text)}</span><span class="lx-feature-cta">Shop ${pieces(list.length)} →</span></span></a>`).join('')}
          </div>
        </section>` : ''}

        ${H.latestSlot === 'collections' ? latestHtml : ''}
        ${cols.length && H.collectionsTitle ? `<section class="container lx-section" aria-label="Collections">
          ${head('Collections', H.collectionsTitle || 'Collections')}
          <div class="lx-collections">${cols.map(({ id, name, list }) => `<a class="lx-feature lx-wipe" href="#collections/${id}">${img(firstImg(list), name)}<span class="lx-feature-text"><span class="lx-feature-name">${escHtml(name)}</span><span class="lx-feature-cta">Explore ${pieces(list.length)} →</span></span></a>`).join('')}</div>
        </section>` : ''}

        ${H.band ? `<section class="lx-gold-band" aria-label="${escHtml(H.band.title)}">
          <div class="container lx-gold-inner">
            <p class="lx-eyebrow">${escHtml(H.band.eyebrow)}</p>
            <h2 class="lx-title"><span>${escHtml(H.band.title)}</span></h2>
            <p>${escHtml(H.band.text || '')}</p>
            <p class="lx-gold-ctas">${(H.band.ctas || []).map(([l, link], i) => `<a class="lx-btn ${i ? 'lx-btn-ghost' : 'lx-btn-gold'}" href="${escHtml(link)}">${escHtml(l)}</a>`).join(' ')}</p>
          </div>
        </section>` : ''}

        ${H.assure ? '' : `<section class="container lx-section lx-trust" aria-label="Our promise">
          ${(H.promise || [])
            .map(([t, d]) => `<div class="lx-trust-item trust-item"><span class="lx-trust-title">${t}</span><span>${d}</span></div>`).join('')}
        </section>`}

        <section class="container lx-section" aria-label="From the journal" id="lx-journal"></section>
      </div>`;

    initStoreSlider(container); initSlides(container);
    container.querySelectorAll('[data-rail]').forEach(initRail);
    // Journal: the three latest articles
    fetch('/data/blog.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((data) => {
      const box = document.getElementById('lx-journal');
      const posts = data && data.posts ? data.posts.slice(0, 3) : [];
      if (!box || !posts.length) return;
      box.innerHTML = head('The journal', 'Care, style and craft', '/blog/') + `<div class="lx-journal">${posts.map((p) => `<a class="lx-post" href="/blog/${escHtml(p.slug)}/"><span class="lx-post-img">${img(p.coverImage, p.coverAlt || p.title)}</span><span class="lx-post-cat">${escHtml(p.category || '')}</span><span class="lx-post-title">${escHtml(p.title)}</span><span class="lx-post-meta">${escHtml(String(p.readingTime || ''))} min read</span></a>`).join('')}</div>`;
    }).catch(() => {});
  }

  // Product rails: native swipe on phones; arrows and mouse drag on desktop
  function initRail(rail) {
    const track = rail.querySelector('.lx-rail-track');
    const step = () => Math.max(240, track.clientWidth * 0.8);
    rail.querySelector('.prev').addEventListener('click', () => track.scrollBy({ left: -step(), behavior: 'smooth' }));
    rail.querySelector('.next').addEventListener('click', () => track.scrollBy({ left: step(), behavior: 'smooth' }));
    let down = null; let moved = false;
    track.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; down = { x: e.clientX, left: track.scrollLeft }; moved = false; });
    window.addEventListener('pointermove', (e) => { if (!down) return; const dx = e.clientX - down.x; if (Math.abs(dx) > 5) { moved = true; track.classList.add('is-dragging'); track.scrollLeft = down.left - dx; } });
    window.addEventListener('pointerup', () => { down = null; setTimeout(() => track.classList.remove('is-dragging'), 0); });
    track.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true); // a drag is not a click
  }

  // Store switch stays just under the header, and at the top of the screen when the header scrolls away or hides
  (function keepStoreSwitchInView() {
    const sw = document.querySelector('.store-switch');
    const hd = document.querySelector('.site-header');
    if (!sw || !hd) return;
    let raf = 0;
    const place = () => {
      raf = 0;
      const top = Math.max(8, Math.round(hd.getBoundingClientRect().bottom + 10));
      sw.style.top = top + 'px';
      // Visible only over the hero banner: once the hero has scrolled up past the switch, it fades away (pages without a hero: after 300px)
      const hero = document.querySelector('#app-view .lx-slides, #app-view .store-hero, #app-view .lx-hero');
      const heroBottom = hero ? hero.getBoundingClientRect().bottom : 300 - window.scrollY;
      sw.classList.toggle('is-away', heroBottom < top + sw.offsetHeight);
    };
    const queue = () => { if (!raf) raf = requestAnimationFrame(place); };
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    hd.addEventListener('transitionend', queue);
    window.addEventListener('popstate', () => setTimeout(queue, 300)); window.addEventListener('hashchange', () => setTimeout(queue, 300));
    if (window.ResizeObserver) new ResizeObserver(queue).observe(hd);
    place();
  })();

  // Wide hero slider (data/stores.json "slides"): velvet panel with a title on the left and a product photo on the right; swipes, dots, autoplay
  function slidesHtml(store, title) {
    const slides = liveBanners(store.slides); // admin: active, dates, order, phone image
    return `<section class="lx-slides" aria-roledescription="carousel" aria-label="${escHtml(store.name)} highlights">
      <h1 class="sr-only">${escHtml(title)}</h1>
      <div class="lx-slides-track">${slides.map((s, i) => `<a class="lx-slide" href="${escHtml(s.link)}" aria-label="${escHtml(s.title)}: ${escHtml(s.text)}"><span class="lx-slide-text"><span class="lx-slide-title">${escHtml(s.title)}</span><span class="lx-slide-sub">${escHtml(s.text)}</span></span><img src="${escHtml(s.image)}" ${srcsetAttr(s.image, SLIDE_SIZES)} onerror="${imgFallback}" alt="${escHtml(s.alt || '')}" ${i ? 'loading="lazy"' : 'fetchpriority="high"'} decoding="async"></a>`).join('')}</div>
      ${slides.length > 1 ? `<div class="lx-slides-dots">${slides.map((s, i) => `<button type="button" aria-label="Show ${escHtml(s.title)}" aria-current="${i ? 'false' : 'true'}"></button>`).join('')}</div>` : ''}
    </section>`;
  }
  let slidesTimer = null;
  function initSlides(root) {
    clearInterval(slidesTimer);
    const sl = root.querySelector('.lx-slides');
    if (!sl) return;
    const track = sl.querySelector('.lx-slides-track');
    const dots = [...sl.querySelectorAll('.lx-slides-dots button')];
    const at = () => Math.round(track.scrollLeft / track.clientWidth);
    const mark = (i) => dots.forEach((d, k) => d.setAttribute('aria-current', String(k === i)));
    let moving = 0, settle = 0;
    const go = (i) => {
      const n = (i + dots.length) % dots.length, left = n * track.clientWidth;
      mark(n);
      track.scrollTo({ left, behavior: 'smooth' });
      clearTimeout(moving);
      moving = setTimeout(() => { moving = 0; if (Math.abs(track.scrollLeft - left) > 2) track.scrollLeft = left; mark(n); }, 800); // a smooth scroll can stall (background tab, snap); land on the slide anyway
    };
    track.addEventListener('scroll', () => { clearTimeout(settle); settle = setTimeout(() => { if (!moving) mark(at()); }, 150); }, { passive: true }); // swipes update the dots once the slide settles
    let paused = false;
    const stop = () => { paused = true; }; const resume = () => { paused = false; };
    dots.forEach((d, k) => d.addEventListener('click', () => go(k)));
    ['mouseenter', 'focusin', 'touchstart'].forEach((e) => sl.addEventListener(e, stop, { passive: true }));
    ['mouseleave', 'focusout', 'touchend'].forEach((e) => sl.addEventListener(e, resume, { passive: true }));
    if (dots.length > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      slidesTimer = setInterval(() => { if (!document.body.contains(sl)) clearInterval(slidesTimer); else if (!paused && !document.hidden) go(at() + 1); }, 5000);
    }
  }

  // Banner slider: gentle fade, arrows, dots, pauses on hover/focus, no autoplay with reduced motion
  let storeSliderTimer = null;
  function initStoreSlider(root) {
    clearInterval(storeSliderTimer);
    const sl = root.querySelector('.store-slider');
    if (!sl) return;
    const slides = [...sl.querySelectorAll('.store-slide')];
    const caps = [...sl.querySelectorAll('.store-slide-cap')];
    const dots = [...sl.querySelectorAll('.store-slide-dots button')];
    let at = 0;
    const show = (i) => {
      at = (i + slides.length) % slides.length;
      slides.forEach((s, k) => s.classList.toggle('is-active', k === at));
      caps.forEach((c, k) => { c.hidden = k !== at; });
      dots.forEach((d, k) => d.setAttribute('aria-current', String(k === at)));
    };
    const stop = () => clearInterval(storeSliderTimer);
    const play = () => { stop(); if (slides.length > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) storeSliderTimer = setInterval(() => { if (!document.body.contains(sl)) stop(); else show(at + 1); }, 5500); };
    const prev = sl.querySelector('.store-slide-arrow.prev');
    const next = sl.querySelector('.store-slide-arrow.next');
    if (prev) prev.addEventListener('click', () => { show(at - 1); play(); });
    if (next) next.addEventListener('click', () => { show(at + 1); play(); });
    dots.forEach((d, k) => d.addEventListener('click', () => { show(k); play(); }));
    sl.addEventListener('mouseenter', stop);
    sl.addEventListener('mouseleave', play);
    sl.addEventListener('focusin', stop);
    play();
  }

  function renderCollectionPage(container, collectionId) {
    let filtered = [...state.products];
    let title = "The Complete Haute Joaillerie Vault";
    let subtitle = "All 50 Masterpieces • Rings • Earrings • Necklaces • Bracelets • Royal Brooches • Temple Nakshi";
    let heroImg = "images/user_flagship_hero_model.jpg";

    if (collectionId && collectionId !== 'all' && collectionId !== 'all-jewellery') {
      if (['gold', 'gold-category'].includes(collectionId)) {
        filtered = filtered.filter(p => (p.materials && p.materials.includes('gold')) || p.primaryMaterial === 'gold' || p.isGold || (p.metal && p.metal.toLowerCase().includes('gold')));
        title = "Gold Jewellery Collection";
        subtitle = "Solid gold jewellery in 9K, 14K, 18K and 22K";
        heroImg = "images/user_floral_diamond_earrings.jpg";
      } else if (['silver', 'silver-category'].includes(collectionId)) {
        filtered = filtered.filter(p => (p.materials && p.materials.includes('silver')) || p.primaryMaterial === 'silver' || (p.metal && p.metal.toLowerCase().includes('silver')));
        title = "Silver Jewellery Collection";
        subtitle = "Solid 925 Sterling Silver in Liquid Platinum-Rhodium • BIS 925 Hallmarked (50 Pieces)";
        heroImg = "images/authentic_solitaire_ring.jpg";
      } else if (['diamond', 'diamond-category'].includes(collectionId)) {
        filtered = filtered.filter(p => (p.materials && p.materials.includes('diamond')) || p.primaryMaterial === 'diamond' || (p.stone && (p.stone.toLowerCase().includes('diamond') || p.stone.toLowerCase().includes('moissanite'))));
        title = "Diamond Jewellery Collection";
        subtitle = "Moissanite, lab diamonds and diamond accents set in 925 sterling silver";
        heroImg = "images/authentic_diamond_choker.jpg";
      } else if (['gemstone', 'gemstone-category'].includes(collectionId)) {
        filtered = filtered.filter(p => (p.materials && p.materials.includes('gemstone')) || p.primaryMaterial === 'gemstone' || (p.stone && (p.stone.toLowerCase().includes('emerald') || p.stone.toLowerCase().includes('sapphire') || p.stone.toLowerCase().includes('pearl') || p.stone.toLowerCase().includes('polki'))));
        title = "Precious Gemstone Jewellery";
        subtitle = "Colombian Emeralds, Ceylon Sapphires, Basra Pearls & Royal Polki (13 Pieces)";
        heroImg = "images/user_falcon_brooch_emerald.jpg";
      } else if (['earrings', 'rings', 'necklaces', 'bracelets', 'brooches'].includes(collectionId)) {
        filtered = filtered.filter(p => p.category === collectionId || p.productType === collectionId);
        const cat = state.categories.find(c => c.id === collectionId);
        if (cat) {
          title = cat.name;
          subtitle = cat.subtitle;
        }
        if (collectionId === 'rings') heroImg = "images/authentic_rings_couple_hands.jpg";
        else if (collectionId === 'necklaces') heroImg = "images/authentic_diamond_choker.jpg";
        else if (collectionId === 'bracelets') heroImg = "images/authentic_bracelet_bangles.jpg";
        else if (collectionId === 'brooches') heroImg = "images/authentic_mens_sherwani_jewel.jpg";
        else if (collectionId === 'earrings') heroImg = "images/authentic_earrings_stone.jpg";
      } else if (collectionId === 'new-arrivals') {
        filtered = filtered.filter(p => p.isNew || p.badge === 'New' || p.id.includes('BRO') || p.id.includes('TEM'));
        title = "What's New • Newly Unveiled Creations";
        subtitle = "Freshly forged bench creations from our Jaipur atelier";
        heroImg = "images/user_flagship_hero_model.jpg";
      } else if (collectionId === 'best-sellers') {
        filtered = filtered.filter(p => p.badge === 'Bestseller');
        title = "Best Sellers";
        subtitle = "Most coveted pieces favored by royalty and connoisseurs";
        heroImg = "images/authentic_hero_editorial.jpg";
      } else if (collectionId === 'search') {
        const q = (state.searchQuery || '').toLowerCase();
        filtered = filtered.filter(p => q && wordMatch([p.name, p.category, p.metal, p.stone, (p.collections || []).join(' ')].join(' '), q));
        title = `Search results for “${(state.searchQuery || '').replace(/[&<>"']/g, '')}”`; // query comes from the URL: strip HTML characters
        subtitle = filtered.length ? `${filtered.length} piece${filtered.length === 1 ? '' : 's'} found` : 'No pieces match. Try “ring”, “pearl” or “temple”.';
      } else if (collectionId === 'festive-edit') {
        filtered = filtered.filter(p => p.price >= 18000);
        title = "Festive & Diwali Edit";
        subtitle = "Ceremonial chokers, chandelier earrings, and statement rings";
        heroImg = "images/user_royal_bridal_suite.jpg";
      } else {
        // Any of the 17 design & inspiration collections
        filtered = filtered.filter(p => (p.collections && p.collections.includes(collectionId)) || p.collection === collectionId || (p.tags && p.tags.includes(collectionId)));
        const cat = state.categories.find(c => c.id === collectionId);
        if (cat) {
          title = cat.name;
          subtitle = cat.subtitle;
          if (cat.banner) heroImg = cat.banner;
        } else {
          title = collectionId.split('-').map(s => s.charAt(0).toUpperCase() + s.slice(1)).join(' ') + " Collection";
          subtitle = "Curated Haute Joaillerie Masterpieces from House of Jewelux";
        }
      }
    }

    // Apply active sidebar filters
    if (state.activeFilters.metal) {
      filtered = filtered.filter(p => p.metal.toLowerCase().includes(state.activeFilters.metal.toLowerCase()));
    }
    if (state.activeFilters.minPrice > 0) {
      filtered = filtered.filter(p => p.price >= state.activeFilters.minPrice);
    }
    if (state.activeFilters.maxPrice < 200000) {
      filtered = filtered.filter(p => p.price <= state.activeFilters.maxPrice);
    }

    if (state.activeFilters.sort === 'price_asc') {
      filtered.sort((a, b) => a.price - b.price);
    } else if (state.activeFilters.sort === 'price_desc') {
      filtered.sort((a, b) => b.price - a.price);
    } else if (state.activeFilters.sort === 'rating') {
      filtered.sort((a, b) => Number(b.rating) - Number(a.rating));
    }

    container.innerHTML = `
      <!-- WIDE PHOTO HERO BANNER (1:1 WITH PALMONAS EARRINGS BANNER) -->
      <section class="collection-hero-wide">
        <img class="collection-hero-bg" src="${heroImg}" alt="${title}" />
        <div class="collection-hero-overlay"></div>
        <div class="container" style="position: relative; z-index: 3;">
          <div class="collection-hero-text">
            <h1 class="collection-hero-title">${title}</h1>
            <p class="collection-hero-sub">${subtitle}</p>
          </div>
        </div>
      </section>

      <!-- MAIN 2-COLUMN COLLECTION LAYOUT -->
      <div class="container">
        <div class="collection-main-layout">
          <!-- LEFT: PILL FILTERS SIDEBAR (1:1 WITH PALMONAS) -->
          <aside class="filters-sidebar">
            <!-- Material Category Pills -->
            <div class="filter-group">
              <div class="filter-group-title">Material Category</div>
              <div class="filter-pills-row">
                <button class="filter-pill ${collectionId === 'silver-category' || collectionId === 'gold-category' || collectionId === 'diamond-category' ? '' : (collectionId === 'all' || !collectionId) ? 'active' : ''}" onclick="window.HJ.navigate('collections/all')">All Materials</button>
                <button class="filter-pill ${collectionId === 'silver-category' ? 'active' : ''}" onclick="window.HJ.navigate('collections/silver-category')">Silver Jewellery</button>
                <button class="filter-pill ${collectionId === 'diamond-category' ? 'active' : ''}" onclick="window.HJ.navigate('collections/diamond-category')">Diamond Jewellery</button>
              </div>
            </div>

            <!-- Product Type Pills -->
            <div class="filter-group">
              <div class="filter-group-title">Product type</div>
              <div class="filter-pills-row">
                <button class="filter-pill ${(!collectionId || collectionId === 'all') ? 'active' : ''}" onclick="window.HJ.navigate('collections/all')">All Creations (${state.products.length})</button>
                <button class="filter-pill ${collectionId === 'rings' ? 'active' : ''}" onclick="window.HJ.navigate('collections/rings')">Rings</button>
                <button class="filter-pill ${collectionId === 'earrings' ? 'active' : ''}" onclick="window.HJ.navigate('collections/earrings')">Earrings</button>
                <button class="filter-pill ${collectionId === 'necklaces' ? 'active' : ''}" onclick="window.HJ.navigate('collections/necklaces')">Necklaces</button>
                <button class="filter-pill ${collectionId === 'bracelets' ? 'active' : ''}" onclick="window.HJ.navigate('collections/bracelets')">Bracelets & Bangles</button>
                <button class="filter-pill ${collectionId === 'brooches' ? 'active' : ''}" onclick="window.HJ.navigate('collections/brooches')">Brooches & Pins</button>
                <button class="filter-pill ${collectionId === 'temple-jewellery' ? 'active' : ''}" onclick="window.HJ.navigate('collections/temple-jewellery')">Temple Nakshi</button>
              </div>
            </div>

            <!-- Metal Type Pills -->
            <div class="filter-group">
              <div class="filter-group-title">Metal type</div>
              <div class="filter-pills-row">
                <button class="filter-pill ${state.activeFilters.metal === '' ? 'active' : ''}" onclick="window.HJ.toggleMetalFilter('', false)">All</button>
                <button class="filter-pill ${state.activeFilters.metal === 'Rhodium' ? 'active' : ''}" onclick="window.HJ.toggleMetalFilter('Rhodium', true)">Pure Silver</button>
                <button class="filter-pill ${state.activeFilters.metal === 'Rose' ? 'active' : ''}" onclick="window.HJ.toggleMetalFilter('Rose', true)">Rose Gold</button>
              </div>
            </div>

            <!-- Price Bands -->
            <div class="filter-group">
              <div class="filter-group-title">Price Filter</div>
              <div class="filter-pills-row">
                <button class="filter-pill ${state.activeFilters.minPrice === 0 && state.activeFilters.maxPrice === 200000 ? 'active' : ''}" onclick="window.HJ.setPriceRange(0, 200000)">All Prices</button>
                <button class="filter-pill ${state.activeFilters.maxPrice === 10000 ? 'active' : ''}" onclick="window.HJ.setPriceRange(0, 10000)">Under ₹10,000</button>
                <button class="filter-pill ${state.activeFilters.minPrice === 10000 && state.activeFilters.maxPrice === 50000 ? 'active' : ''}" onclick="window.HJ.setPriceRange(10000, 50000)">₹10,000 – ₹50,000</button>
                <button class="filter-pill ${state.activeFilters.minPrice === 50000 ? 'active' : ''}" onclick="window.HJ.setPriceRange(50000, 200000)">₹50,000+</button>
              </div>
            </div>
          </aside>

          <!-- RIGHT: 4-COLUMN PRODUCT GRID (MATCHING PALMONAS) -->
          <div class="products-grid-column">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.25rem;">
              <span style="font-size: 0.85rem; color: var(--color-stone-muted); font-weight: 500;">✦ Showing <strong>${filtered.length}</strong> Creations</span>
              <select class="sort-select" onchange="window.HJ.setSort(this.value)">
                <option value="popular" ${state.activeFilters.sort === 'popular' ? 'selected' : ''}>Sort By: Popular</option>
                <option value="price_asc" ${state.activeFilters.sort === 'price_asc' ? 'selected' : ''}>Price: Low to High</option>
                <option value="price_desc" ${state.activeFilters.sort === 'price_desc' ? 'selected' : ''}>Price: High to Low</option>
              </select>
            </div>
            <main class="products-grid motion-stagger">
              ${filtered.length > 0 
                ? filtered.map(renderProductCard).join('') 
                : `<div style="grid-column: 1 / -1; padding: 4rem; text-align: center; color: var(--color-taupe);">No creations found. <br><button class="btn-primary" style="margin-top: 1rem;" onclick="window.HJ.clearFilters()">Reset Filters</button></div>`
              }
            </main>
          </div>
        </div>
      </div>
    `;
  }

  // ===== Product photo gallery: main photo, thumbnail row, hover zoom, swipe, keyboard, full-screen lightbox =====
  function initPdpGallery(root, shots) {
    const g = root.querySelector('.pdp-gallery');
    if (!g || !shots.length) return;
    const main = g.querySelector('.pdp-main-img');
    const stage = g.querySelector('.pdp-stage');
    const cap = g.querySelector('.pdp-cap');
    const count = g.querySelector('.pdp-count');
    const thumbs = [...g.querySelectorAll('.pdp-thumb')];
    let at = 0;
    const show = (i) => {
      at = (i + shots.length) % shots.length;
      const x = shots[at];
      if (main.getAttribute('src') !== x.src) {
        main.classList.add('is-loading');
        main.onload = () => main.classList.remove('is-loading');
        main.src = x.src;
      }
      main.alt = x.alt;
      cap.textContent = x.cap; cap.hidden = !x.cap;
      if (count) count.textContent = `${at + 1} / ${shots.length}`;
      thumbs.forEach((t, n) => { t.classList.toggle('is-active', n === at); t.setAttribute('aria-selected', String(n === at)); });
      if (thumbs[at]) thumbs[at].scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    };
    main.addEventListener('error', () => main.classList.add('is-broken'));
    thumbs.forEach((t) => t.addEventListener('click', () => show(Number(t.dataset.i))));
    g.querySelector('.pdp-prev')?.addEventListener('click', () => show(at - 1));
    g.querySelector('.pdp-next')?.addEventListener('click', () => show(at + 1));
    g.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') { show(at - 1); e.preventDefault(); } if (e.key === 'ArrowRight') { show(at + 1); e.preventDefault(); } });
    swipe(stage, (dir) => show(at + dir));
    // Hover zoom only where there is a real mouse; touch devices use the lightbox
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      const btn = g.querySelector('.pdp-main');
      btn.addEventListener('mousemove', (e) => {
        const r = btn.getBoundingClientRect();
        main.style.transformOrigin = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`;
        main.classList.add('is-zoomed');
      });
      btn.addEventListener('mouseleave', () => main.classList.remove('is-zoomed'));
    }
    g.querySelector('.pdp-main').addEventListener('click', () => openLightbox(shots, at, show));
  }

  // Ring sizes on the Indian scale with inner circumference in mm
  const RING_SIZES = [[4, 44.2], [5, 45.5], [6, 46.8], [7, 48], [8, 49.3], [9, 50.6], [10, 51.9], [11, 53], [12, 54.4], [13, 55.7], [14, 57], [15, 58.3], [16, 59.3], [17, 60.8], [18, 62.1], [19, 63.4], [20, 64.6], [21, 65.9], [22, 67.2], [23, 68.5], [24, 69.7], [25, 71], [26, 72.3], [27, 73.6]]; // owner's chart, same as the ring size blog and video
  // Shoppers in the US or UK (by time zone; browser language is often en-US in India too) also see their own size.
  // On the owner's chart Indian size n is US (n + 2) / 2, and each US half size is one UK letter.
  const RING_REGION = ((tz) => /^America\//.test(tz) ? 'US' : /^(Europe\/(London|Dublin|Belfast)|Australia\/|Pacific\/Auckland)/.test(tz) ? 'UK' : '')((() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } })());
  const UK_RING = ['F½', 'G½', 'H½', 'I½', 'J½', 'K½', 'L½', 'M½', 'N½', 'O½', 'P½', 'Q½', 'R½', 'S½', 'T½', 'U½', 'V½', 'W½', 'Y', 'Z', 'Z+1', 'Z+2', 'Z+3', 'Z+4'];
  const localRingSize = (n) => RING_REGION === 'US' ? `US ${(n + 2) / 2}` : RING_REGION === 'UK' ? `UK ${UK_RING[n - 4]}` : '';
  console.assert((12 + 2) / 2 === 7 && UK_RING[12 - 4] === 'N½' && UK_RING.length === RING_SIZES.length, 'ring size table out of step');
  function ringSizeHtml(p) {
    return `<div class="pdp-ringsize" data-hj-id="pdp-ringsize">
        <div class="pdp-rs-card">
          <p class="pdp-rs-label">Ring Size</p>
          <div class="pdp-rs-row">
            <button type="button" class="pdp-rs-pick" aria-haspopup="dialog"><span class="pdp-rs-value">Select size</span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
            <button type="button" class="pdp-rs-find">Find My Size</button>
          </div>
        </div>
        <p class="pdp-rs-note">Unsure about your size? We'll exchange it.</p>
        <dialog class="pdp-rs-sheet" aria-labelledby="pdp-rs-title">
          <div class="pdp-rs-head"><div><h2 id="pdp-rs-title">Let's find your perfect fit</h2><p>Picking the right fit starts with knowing your ring size</p></div>
            <button type="button" class="pdp-rs-close" aria-label="Close">&times;</button></div>
          <div class="pdp-rs-body">
            <video class="pdp-rs-video" src="/videos/ring-size-guide.mp4" poster="/videos/ring-size-guide.jpg" controls muted playsinline preload="none"></video>
            <div class="pdp-rs-grid-card">
              <div class="pdp-rs-grid-head"><p><b>Ring Size</b> <span class="pdp-rs-chosen"></span></p><a href="/contact/">Need Help?</a></div>
              <div class="pdp-rs-grid" role="radiogroup" aria-label="Ring size">${RING_SIZES.map(([n, mm]) => `<button type="button" role="radio" aria-checked="false" data-size="${n}" data-mm="${mm}"><b>${n}</b><span>(${mm})</span>${localRingSize(n) ? `<span>${localRingSize(n)}</span>` : ''}</button>`).join('')}</div>
            </div>
          </div>
          <div class="pdp-rs-foot"><span class="pdp-rs-price">${formatPrice(p.price)}</span><button type="button" class="pdp-rs-confirm" disabled>Confirm Size</button></div>
        </dialog>
      </div>`;
  }
  function initRingSize(root) {
    const box = root.querySelector('.pdp-ringsize');
    if (!box) return null;
    const sheet = box.querySelector('.pdp-rs-sheet');
    const video = sheet.querySelector('video');
    const confirm = sheet.querySelector('.pdp-rs-confirm');
    let chosen = 0; let picking = 0; let after = null;
    const mark = (n) => {
      picking = n;
      sheet.querySelectorAll('[data-size]').forEach((b) => b.setAttribute('aria-checked', String(Number(b.dataset.size) === n)));
      const b = sheet.querySelector(`[data-size="${n}"]`);
      sheet.querySelector('.pdp-rs-chosen').textContent = b ? `${n} (${localRingSize(n) ? localRingSize(n) + ', ' : ''}${b.dataset.mm} mm)` : '';
      confirm.disabled = !n;
    };
    const open = (then) => { after = typeof then === 'function' ? then : null; mark(chosen); if (!sheet.open) sheet.showModal(); if (video) video.play().catch(() => {}); };
    const close = () => { if (video) video.pause(); if (sheet.open) sheet.close(); };
    box.querySelector('.pdp-rs-pick').addEventListener('click', () => open());
    box.querySelector('.pdp-rs-find').addEventListener('click', () => open());
    sheet.querySelector('.pdp-rs-close').addEventListener('click', close);
    sheet.addEventListener('click', (e) => { if (e.target === sheet) close(); }); // tap outside the panel
    sheet.addEventListener('close', () => { if (video) video.pause(); });
    sheet.querySelectorAll('[data-size]').forEach((b) => b.addEventListener('click', () => mark(Number(b.dataset.size))));
    confirm.addEventListener('click', () => {
      chosen = picking;
      box.querySelector('.pdp-rs-value').textContent = 'Size ' + chosen + (localRingSize(chosen) ? ` (${localRingSize(chosen)})` : '');
      box.classList.add('has-size');
      close();
      const go = after; after = null;
      if (go) go(chosen);
    });
    return { size: () => chosen, open };
  }

  // Quantity, Add to Cart / Buy Now (main and sticky), and the sticky bar that appears only after the main buttons scroll away
  function initPdpPurchase(root, p) {
    const qtyIn = root.querySelector('.pdp-qty-input');
    const qty = () => Math.max(1, Math.min(10, parseInt(qtyIn && qtyIn.value, 10) || 1));
    root.querySelectorAll('.pdp-qty-btn').forEach((b) => b.addEventListener('click', () => { qtyIn.value = Math.max(1, Math.min(10, qty() + Number(b.dataset.q))); }));
    if (qtyIn) qtyIn.addEventListener('change', () => { qtyIn.value = qty(); });
    const sizer = initRingSize(root);
    // Rings need a size first: without one, the size sheet opens and the purchase continues once a size is confirmed
    const withSize = (go) => (sizer && !sizer.size() ? sizer.open(go) : go(sizer ? sizer.size() : undefined));
    root.querySelectorAll('.pdp-add').forEach((b) => b.addEventListener('click', (e) => { const ev = { stopPropagation() {}, currentTarget: e.currentTarget }; withSize((size) => window.HJ.addToCart(p.id, qty(), ev, size)); }));
    root.querySelectorAll('.pdp-buynow').forEach((b) => b.addEventListener('click', () => withSize((size) => window.HJ.buyNow(p.id, qty(), size))));
    const buy = root.querySelector('.pdp-buy');
    const bar = root.querySelector('.pdp-sticky');
    if (!buy || !bar || !('IntersectionObserver' in window)) return;
    new IntersectionObserver(([e]) => {
      const show = !e.isIntersecting && e.boundingClientRect.top < 0; // only after scrolling past, never before
      bar.classList.toggle('is-visible', show);
      bar.setAttribute('aria-hidden', String(!show));
      bar.querySelectorAll('button').forEach((x) => { x.tabIndex = show ? 0 : -1; });
    }).observe(buy);
  }

  // Horizontal swipe on touch screens: dir -1 = previous, 1 = next
  function swipe(el, cb) {
    let x0 = null; let y0 = 0;
    el.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    el.addEventListener('touchend', (e) => {
      if (x0 == null) return;
      const dx = e.changedTouches[0].clientX - x0; const dy = e.changedTouches[0].clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) cb(dx < 0 ? 1 : -1);
    }, { passive: true });
  }

  function openLightbox(shots, start, onChange) {
    const back = document.activeElement;
    const box = document.createElement('div');
    box.className = 'hj-lightbox';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Product photos');
    box.innerHTML = `<button type="button" class="hj-lb-close" aria-label="Close">×</button>
      ${shots.length > 1 ? '<button type="button" class="hj-lb-nav hj-lb-prev" aria-label="Previous photo">‹</button><button type="button" class="hj-lb-nav hj-lb-next" aria-label="Next photo">›</button>' : ''}
      <figure class="hj-lb-fig"><img class="hj-lb-img" alt="" /><figcaption class="hj-lb-cap"></figcaption></figure>
      <span class="hj-lb-count" aria-live="polite"></span>`;
    document.body.appendChild(box);
    document.documentElement.classList.add('hj-lb-open');
    const img = box.querySelector('.hj-lb-img');
    let at = start;
    const show = (i) => {
      at = (i + shots.length) % shots.length;
      img.src = shots[at].src; img.alt = shots[at].alt;
      box.querySelector('.hj-lb-cap').textContent = shots[at].cap;
      box.querySelector('.hj-lb-count').textContent = shots.length > 1 ? `${at + 1} / ${shots.length}` : '';
    };
    const close = () => {
      document.removeEventListener('keydown', onKey);
      box.remove();
      document.documentElement.classList.remove('hj-lb-open');
      onChange(at);
      if (back && back.focus) back.focus();
    };
    const onKey = (e) => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') show(at - 1);
      if (e.key === 'ArrowRight') show(at + 1);
      if (e.key === 'Tab') { e.preventDefault(); box.querySelector('.hj-lb-close').focus(); } // keep focus inside the dialog
    };
    document.addEventListener('keydown', onKey);
    box.addEventListener('click', (e) => {
      if (e.target.closest('.hj-lb-close') || e.target === box) close();
      else if (e.target.closest('.hj-lb-prev')) show(at - 1);
      else if (e.target.closest('.hj-lb-next')) show(at + 1);
    });
    swipe(box, (dir) => show(at + dir));
    show(start);
    box.querySelector('.hj-lb-close').focus();
  }

  // ==================== VIEW 3: PRODUCT DETAIL PAGE (1:1 WITH PALMONAS ATHENA SOLITAIRE PDP) ====================
  function renderPDP(container, identifier) {
    if (!state.products.length) return; // products not loaded yet: loadProducts() re-runs the route when they arrive
    const wanted = decodeURIComponent(identifier || '');
    const p = state.products.find(item => item.id === wanted || item.handle === wanted);
    if (!p) {
      // Never show a different product for an unknown address (old or mistyped links)
      setPageSeo('Product not found | House of Jewelux');
      container.innerHTML = `<section class="container" style="padding:7rem 1.5rem;text-align:center"><h1 class="section-title">This piece could not be found</h1>
        <p style="margin:1rem auto 2rem;max-width:520px">The link may be old or mistyped. Browse the collection to find it.</p><a class="btn-primary" href="#collections/all">View all jewellery</a></section>`;
      return;
    }
    const isWishlisted = state.wishlist.includes(p.id);
    const abs = (src) => /^(https?:|blob:|data:)/.test(src) ? src : SITE_URL + '/' + String(src).replace(/^\//, '');
    const AVAILABILITY = { 'Out of Stock': 'OutOfStock', 'Pre-order': 'PreOrder', 'Made to Order': 'MadeToOrder' };
    setPageSeo(p.seoTitle || `${p.name} | House of Jewelux`, p.seoDescription || p.description, {
      '@context': 'https://schema.org', '@type': 'Product', name: p.name, sku: p.sku || p.id, description: p.seoDescription || p.description,
      image: [p.image, ...(p.gallery || [])].filter(Boolean).map(abs), brand: { '@type': 'Brand', name: 'House of Jewelux' },
      offers: { '@type': 'Offer', price: p.price, priceCurrency: 'INR', url: `${SITE_URL}/products/${p.handle || p.id}/`,
        availability: 'https://schema.org/' + (AVAILABILITY[p.stockStatus] || 'InStock') }
    });

    const normalizeImg = (src, fallback) => {
      let s = src || fallback;
      if (!/^(https?:|\/|blob:|data:)/.test(s)) s = '/' + s;
      return s;
    };
    // Gallery: only this product's own photos, cover first, then the gallery in the order set in the admin
    const shots = [];
    const addShot = (src, alt, cap) => {
      if (!src) return;
      const url = normalizeImg(src, src);
      if (!shots.some((x) => x.src === url)) shots.push({ src: url, alt: alt || p.name, cap: cap || '' });
    };
    addShot(p.image, p.imageAlt, p.imageCaption);
    (p.gallery || []).forEach((g, i) => addShot(g, (p.galleryAlt || [])[i], (p.galleryCaption || [])[i]));
    addShot(p.hoverImage, p.hoverImageAlt, p.hoverImageCaption);
    const many = shots.length > 1;
    const galleryHtml = shots.length ? `
          <div class="pdp-gallery" data-count="${shots.length}" data-hj-id="pdp-gallery">
            <div class="pdp-stage-wrap">
            <figure class="pdp-stage" data-hj-id="pdp-photo" data-hj-frame>
              <button type="button" class="pdp-main" aria-label="View ${escHtml(p.name)} full screen">
                <img class="pdp-main-img" src="${escHtml(shots[0].src)}" alt="${escHtml(shots[0].alt)}" decoding="async" fetchpriority="high" />
              </button>
              ${many ? `<span class="pdp-count" aria-hidden="true">1 / ${shots.length}</span>` : ''}
              <figcaption class="pdp-cap" ${shots[0].cap ? '' : 'hidden'}>${escHtml(shots[0].cap)}</figcaption>
            </figure>
            ${many ? `<button type="button" class="pdp-nav pdp-prev" data-hj-id="pdp-prev" aria-label="Previous photo">‹</button>
            <button type="button" class="pdp-nav pdp-next" data-hj-id="pdp-next" aria-label="Next photo">›</button>` : ''}
            </div>
            ${many ? `<div class="pdp-thumbs" role="tablist" aria-label="${escHtml(p.name)} photos">
              ${shots.map((x, i) => `<button type="button" role="tab" class="pdp-thumb${i === 0 ? ' is-active' : ''}" aria-selected="${i === 0}" aria-label="Photo ${i + 1} of ${shots.length}" data-i="${i}"><img src="${escHtml(x.src)}" alt="" loading="lazy" decoding="async" /></button>`).join('')}
            </div>` : ''}
          </div>` : `
          <div class="pdp-gallery"><div class="pdp-stage pdp-empty"><span>Photographs of this piece are coming soon</span></div></div>`;

    // Only claims backed by this product's own data (no blanket "hallmarked / hypoallergenic" badges)
    const short = (v) => String(v || '').split(' (')[0].trim();
    const chips = [...new Set([p.purity, p.isGold && p.weight ? 'Gold weight ' + p.weight : '', p.stone, p.cut].map(short).filter(Boolean))].slice(0, 3);
    const catName = (state.categories.find((c) => c.id === p.category) || {}).name || p.category || '';
    // Breadcrumb Home › Store › Category › Product, in the one store this metal belongs to
    const pdpStore = (state.stores.stores || []).find((st) => (st.finish === 'gold' ? isSolidGold(p) : isSilver(p)));
    const pdpCat = state.stores.categories.find((c) => !c.all && !c.maxPrice && inCategory(c, p));
    // Rails from this store only: same type ("You may also like") and other types sharing a collection ("Complete the look")
    const sameStore = pdpStore ? storeItems(pdpStore).filter((x) => x.id !== p.id) : [];
    const similar = sameStore.filter((x) => x.category === p.category).slice(0, 10);
    const tags = p.collections || [];
    const look = sameStore.filter((x) => x.category !== p.category && (x.collections || []).some((t) => tags.includes(t)))
      .sort((a, b) => (b.collections || []).filter((t) => tags.includes(t)).length - (a.collections || []).filter((t) => tags.includes(t)).length).slice(0, 10);
    const craft = [
      p.metal && { icon: 'metal', title: 'Material & Finish', text: short(p.metal) },
      (p.purity || p.certificate) && { icon: 'seal', title: 'Purity & Certification', text: short(p.purity || p.certificate) },
      p.stone && { icon: 'gem', title: 'Gemstone', text: short(p.stone) },
      { icon: 'truck', title: 'Insured Delivery', text: 'Fully insured, tracked shipping across India' }
    ].filter(Boolean).slice(0, 4);
    const ICONS = {
      metal: '<path d="M4 15l8-11 8 11-8 5z"/><path d="M4 15h16"/>', seal: '<circle cx="12" cy="10" r="6"/><path d="M9 15l-2 6 5-3 5 3-2-6"/>',
      gem: '<path d="M6 3h12l3 6-9 12L3 9z"/><path d="M3 9h18M9 3l3 6 3-6"/>', truck: '<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.6"/><circle cx="17" cy="17.5" r="1.6"/>'
    };
    // Star ratings show only once they come from real customer reviews (today's numbers are samples)
    const hasRating = p.reviewsVerified && p.rating && p.reviewsCount;
    const acc = (id, title, body, open) => `<details class="pdp-acc" data-hj-id="pdp-acc-${id}" ${open ? 'open' : ''}><summary>${title}</summary><div class="pdp-acc-body">${body}</div></details>`;
    const inStock = !p.stockStatus || p.stockStatus === 'In Stock';

    container.innerHTML = `
      <div class="container pdp-container pdp-theme-${pdpStore ? pdpStore.finish : 'silver'}" data-hj-id="pdp">
        <nav class="pdp-crumbs" aria-label="Breadcrumb" data-hj-id="pdp-crumbs"><a href="/">Home</a><span aria-hidden="true">/</span>${pdpStore ? `<a href="/${pdpStore.slug}/">${escHtml(pdpStore.name)}</a><span aria-hidden="true">/</span>` : ''}<a href="${pdpStore && pdpCat ? `/${pdpStore.slug}/${pdpCat.id}/` : `#collections/${escHtml(p.category)}`}">${escHtml(pdpCat ? pdpCat.name : catName)}</a><span aria-hidden="true">/</span><span aria-current="page">${escHtml(p.name)}</span></nav>
        <div class="pdp-grid">
          <div class="pdp-left" data-hj-id="pdp-left">
            ${galleryHtml}
            ${craft.length ? `<ul class="pdp-craft" data-hj-id="pdp-craft" aria-label="About this piece">
              ${craft.map((c) => `<li><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">${ICONS[c.icon]}</svg>
                <div><b>${escHtml(c.title)}</b><span>${escHtml(c.text)}</span></div></li>`).join('')}
            </ul>` : ''}
          </div>

          <div class="pdp-details-column pdp-info" data-hj-id="pdp-info">
            <p class="pdp-eyebrow" data-hj-id="pdp-eyebrow">${escHtml(catName)}${p.collection ? ' · ' + escHtml(String(p.collection).replace(/-/g, ' ')) : ''}</p>
            <h1 class="pdp-title-h1" data-hj-id="pdp-title">${escHtml(p.name)}</h1>
            ${hasRating ? `<div class="pdp-rating" data-hj-id="pdp-rating"><span class="pdp-stars" aria-hidden="true">★★★★★</span><b>${escHtml(p.rating)}</b><span>(${escHtml(p.reviewsCount)} reviews)</span></div>` : ''}
            <div class="pdp-price-row" data-hj-id="pdp-price">
              <span class="pdp-current-price">${formatPrice(p.price)}</span>
              ${p.compareAtPrice && p.compareAtPrice > p.price ? `<span class="pdp-compare-price">${formatPrice(p.compareAtPrice)}</span><span class="pdp-discount-badge">${p.discountPercent || Math.round((1 - p.price / p.compareAtPrice) * 100)}% off</span>` : ''}
            </div>
            <div class="pdp-tax-line" data-hj-id="pdp-tax">Inclusive of all taxes</div>
            ${chips.length ? `<ul class="pdp-chips" data-hj-id="pdp-chips">${chips.map((c) => `<li>${escHtml(c)}</li>`).join('')}</ul>` : ''}
            ${p.description ? `<p class="pdp-intro" data-hj-id="pdp-intro">${escHtml(p.description)}</p>` : ''}
            <p class="pdp-stock ${inStock ? 'is-in' : 'is-out'}" data-hj-id="pdp-stock">${escHtml(p.stockStatus || 'In Stock')}</p>

            ${p.category === 'rings' ? ringSizeHtml(p) : ''}
            <div class="pdp-buy" data-hj-id="pdp-buy">
              <div class="pdp-qty" role="group" aria-label="Quantity">
                <button type="button" class="pdp-qty-btn" data-q="-1" aria-label="Decrease quantity">−</button>
                <input class="pdp-qty-input" type="number" min="1" max="10" value="1" aria-label="Quantity" inputmode="numeric">
                <button type="button" class="pdp-qty-btn" data-q="1" aria-label="Increase quantity">+</button>
              </div>
              <button type="button" class="pdp-add" data-hj-id="pdp-add" ${inStock || p.stockStatus === 'Made to Order' || p.stockStatus === 'Pre-order' ? '' : 'disabled'}>Add to Cart</button>
              <button type="button" class="pdp-buynow" data-hj-id="pdp-buynow" ${p.stockStatus === 'Out of Stock' ? 'disabled' : ''}>Buy Now</button>
              <button type="button" class="pdp-wish ${isWishlisted ? 'active' : ''}" data-hj-id="pdp-wish" aria-pressed="${isWishlisted}" onclick="window.HJ.toggleWishlist('${p.id}', event)">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="${isWishlisted ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M12 20.5L3.8 12.3C1.8 10.3 1.8 7.1 3.8 5.1C5.8 3.1 9 3.1 11 5.1L12 6.1L13 5.1C15 3.1 18.2 3.1 20.2 5.1C22.2 7.1 22.2 10.3 20.2 12.3L12 20.5Z"></path></svg>
                <span>${isWishlisted ? 'Saved to wishlist' : 'Add to wishlist'}</span>
              </button>
            </div>

            <div class="pdp-check-delivery-box pdp-delivery" data-hj-id="pdp-delivery">
              <label for="pdp-pincode-input">Check delivery</label>
              <div class="delivery-input-group">
                <input type="text" id="pdp-pincode-input" placeholder="Enter pincode" value="${state.deliveryPincode}" maxlength="6" inputmode="numeric" />
                <button onclick="window.HJ.checkPincode()">Check</button>
              </div>
              <div id="pincode-status" class="pdp-delivery-status"${p.stockStatus === 'Made to Order' ? ' data-mto="1"' : ''}>${p.stockStatus === 'Made to Order' ? `Made to order: ready in 15–21 days, then insured delivery to ${escHtml(state.deliveryCity)} (${escHtml(state.deliveryPincode)}) in 2–4 business days.` : `Insured delivery to ${escHtml(state.deliveryCity)} (${escHtml(state.deliveryPincode)}) in 2–4 business days.`}</div>
            </div>

            <div class="pdp-offer" data-hj-id="pdp-offer"><span><b>FIRSTLUX</b> · 10% off your first order</span><button type="button" onclick="window.HJ.applyCoupon('FIRSTLUX')">Apply</button></div>

          </div>
        </div>

        <!-- Details across the full width, so neither column is left empty below the photos -->
        <section class="pdp-more" data-hj-id="pdp-more" aria-label="Product details">
          <div class="pdp-more-main" data-hj-id="pdp-more-main">
            <h2 class="pdp-more-h">Craftsmanship</h2>
            <p class="pdp-more-p" data-hj-id="pdp-craft-text">Designed and finished by hand at the House of Jewelux Creative Atelier in Jaipur, Rajasthan.</p>
            <p class="pdp-more-p"><strong>Country of origin:</strong> India. <strong>Sold by:</strong> House of Jewelux, 305 Mangla Marg, Brahmpuri, Jaipur, Rajasthan 302002.</p>
          </div>
          <div class="pdp-more-side">
            <h2 class="pdp-more-h">Good to know</h2>
            <div class="pdp-accs" data-hj-id="pdp-accs">
              ${acc('size', 'Size & Fit', `<p>${p.dimensions ? escHtml(p.dimensions) + '. ' : ''}See our <a href="/size-guide/">size guide</a> or <a href="/contact/">ask our concierge</a> for help choosing.</p>`)}
              ${acc('care', 'Jewellery Care', '<p>Store each piece separately in its pouch, keep it away from perfume, water and chemicals, and wipe gently with a soft dry cloth. More in our <a href="/care-guide/">care guide</a>.</p>')}
              ${acc('shipping', 'Shipping & Delivery', `<p>${p.stockStatus === 'Made to Order' ? 'This piece is made to order and is ready in 15–21 days. ' : ''}Insured, tracked delivery across India. Delivery times depend on your pincode; check above.</p>`)}
              ${acc('returns', 'Returns & Exchange', '<p>Complimentary 14-day return and exchange window with free insured pickup across verified Indian pincodes. See the <a href="/policies/returns/">returns policy</a>.</p>')}
            </div>
          </div>
        </section>

        ${[['Complete the look', 'Pieces from the same collection', look], ['You may also like', 'More ' + (pdpCat ? pdpCat.name.toLowerCase() : 'pieces'), similar]].filter((x) => x[2].length).map(([h, sub, list]) => `
        <section class="lx-section pdp-rail" aria-label="${escHtml(h)}">
          <div class="lx-head"><p class="lx-eyebrow">${escHtml(sub)}</p><h2 class="lx-title"><span>${escHtml(h)}</span></h2></div>
          <div class="lx-rail" data-rail><button type="button" class="lx-rail-btn prev" aria-label="Previous">‹</button><div class="lx-rail-track" tabindex="0" aria-label="${escHtml(h)}">${list.map(renderProductCard).join('')}</div><button type="button" class="lx-rail-btn next" aria-label="More">›</button></div>
        </section>`).join('')}

        <!-- Compact purchase bar: shown only once the main buttons have scrolled out of view -->
        <div class="pdp-sticky" data-hj-id="pdp-sticky" aria-hidden="true">
          <img src="${escHtml(shots[0] ? shots[0].src : '')}" alt="" class="pdp-sticky-img" ${shots[0] ? '' : 'hidden'}>
          <div class="pdp-sticky-txt"><b>${escHtml(p.name)}</b><span>${formatPrice(p.price)}</span></div>
          <button type="button" class="pdp-buynow" tabindex="-1">Buy Now</button>
          <button type="button" class="pdp-add" tabindex="-1">Add to Cart</button>
        </div>
      </div>
    `;
    initPdpGallery(container, shots);
    initPdpPurchase(container, p);
    container.querySelectorAll('[data-rail]').forEach(initRail);
  }

  // ==================== VIEW 4: CHECKOUT ====================
  function renderCheckoutPage(container) {
    if (state.cart.length === 0) {
      container.innerHTML = `
        <div class="container" style="padding: 5rem 0; text-align: center;">
          <h1 style="font-family: var(--font-serif); font-size: 2rem; margin-bottom: 1rem;">Your Shopping Bag is Empty</h1>
          <a href="#collections/all" class="btn-primary">Browse Catalogue</a>
        </div>
      `;
      return;
    }

    const subtotal = state.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const discount = state.discountAmount || 0;
    const shipping = 0; // every order ships free (owner, Dec 2026)
    const grandTotal = Math.max(0, subtotal - discount + shipping);

    container.innerHTML = `
      <div class="container checkout-container">
        <h1 style="font-family: var(--font-serif); font-size: 2.2rem; text-align: center; margin-bottom: 2.5rem;">
          Checkout
        </h1>

        <div class="checkout-grid">
          <!-- LEFT: FORM -->
          <form id="checkout-form" onsubmit="window.HJ.processOrder(event)">
            <!-- STEP 1: CONTACT -->
            <div class="checkout-form-box" style="margin-bottom: 1.5rem;">
              <h3 class="checkout-step-title">1. Customer Contact</h3>
              <div class="form-grid-2">
                <div class="form-field">
                  <label class="form-label">Full Name *</label>
                  <input type="text" name="fullName" class="form-input" required placeholder="e.g. Yuvraj Soni" />
                </div>
                <div class="form-field">
                  <label class="form-label">Email Address *</label>
                  <input type="email" name="email" class="form-input" required placeholder="name@example.com" />
                </div>
              </div>
              <div class="form-field">
                <label class="form-label">Mobile Phone (for delivery SMS & WhatsApp) *</label>
                <input type="tel" name="phone" class="form-input" required placeholder="+91 98765 43210" />
              </div>
            </div>

            <!-- STEP 2: SHIPPING ADDRESS -->
            <div class="checkout-form-box" style="margin-bottom: 1.5rem;">
              <h3 class="checkout-step-title">2. Delivery address</h3>
              <div class="form-field">
                <label class="form-label">Street Address / Suite / Apartment *</label>
                <input type="text" name="address" class="form-input" required placeholder="House number, street, landmark" />
              </div>
              <div class="form-grid-2">
                <div class="form-field">
                  <label class="form-label">City *</label>
                  <input type="text" name="city" class="form-input" required placeholder="e.g. Jaipur" value="${state.deliveryCity}" />
                </div>
                <div class="form-field">
                  <label class="form-label">PIN Code *</label>
                  <input type="text" name="pincode" class="form-input" required placeholder="e.g. 302001" value="${state.deliveryPincode}" maxlength="6" />
                </div>
              </div>
              <div class="form-field">
                <label class="form-label">State / Union Territory *</label>
                <input type="text" name="state" class="form-input" required placeholder="e.g. Rajasthan" />
              </div>
            </div>

            <!-- STEP 3: PAYMENT METHOD -->
            <div class="checkout-form-box">
              <h3 class="checkout-step-title">3. Payment Method</h3>
              <div class="payment-methods-grid">
                <!-- Razorpay Gateway (Primary) -->
                <div class="payment-method-card selected" onclick="window.HJ.selectPaymentMethod('razorpay', this)">
                  <div class="payment-method-header">
                    <div class="payment-title-row">
                      <input type="radio" name="payment_method" value="razorpay" checked />
                      <span>Razorpay Secure Checkout (UPI, Cards & Net Banking)</span>
                    </div>
                    <span style="font-weight: 700; color: #0C2340; background: #E8F0FE; padding: 0.2rem 0.5rem; border-radius: 4px; font-size: 0.78rem;">RBI Regulated</span>
                  </div>
                  <div class="payment-method-details" style="display: block; font-size: 0.85rem; color: #554438; line-height: 1.6; margin-top: 0.5rem;">
                    Instant 256-bit encrypted checkout via Razorpay. Supports <strong>Google Pay, PhonePe, Paytm, CRED, BHIM UPI</strong>, all Indian Credit/Debit Cards (Visa, Mastercard, RuPay, Amex), and 50+ Banks.
                  </div>
                </div>

                <!-- Bank-to-Bank Wire Transfer -->
                <div class="payment-method-card" onclick="window.HJ.selectPaymentMethod('bank_transfer', this)">
                  <div class="payment-method-header">
                    <div class="payment-title-row">
                      <input type="radio" name="payment_method" value="bank_transfer" />
                      <span>Bank-to-Bank Wire (NEFT / RTGS / IMPS)</span>
                    </div>
                    <span style="font-size: 0.75rem; background: var(--color-gold); padding: 0.2rem 0.5rem; border-radius: 2px;">Atelier Verification</span>
                  </div>
                  <div class="payment-method-details" style="display: none;">
                    <div class="bank-transfer-box">
                      <strong>Beneficiary:</strong> HOUSE OF JEWELUX<br>
                      <strong>Account:</strong> 50200084920193<br>
                      <strong>IFSC:</strong> HDFC0000128 (Jaipur C-Scheme Branch)<br>
                      <em>Consignment dispatched immediately upon realization by our treasury team.</em>
                    </div>
                  </div>
                </div>
              </div>

              <div style="margin-top: 1.25rem; padding: 0.85rem 1rem; background: rgba(197, 107, 130, 0.08); border-radius: 6px; font-size: 0.8rem; color: #6E5339; display: flex; align-items: center; gap: 0.6rem;">
                <span>🔒</span>
                <span>For security and insured courier transit of fine jewellery, all acquisitions are secured digitally prior to atelier dispatch. Cash on Delivery is disabled.</span>
              </div>
            </div>

              <button type="submit" class="btn-gold" style="width: 100%; padding: 1.1rem; font-size: 0.95rem;">
                Authorize & Place Order (${formatPrice(grandTotal)})
              </button>
          </form>

          <!-- RIGHT: ORDER SUMMARY -->
          <div>
            <div class="checkout-form-box" style="position: sticky; top: calc(var(--header-height-desktop) + 30px);">
              <h3 class="checkout-step-title">Order Summary (${state.cart.reduce((n, i) => n + i.quantity, 0)} ${state.cart.reduce((n, i) => n + i.quantity, 0) === 1 ? 'piece' : 'pieces'})</h3>
              <div style="max-height: 280px; overflow-y: auto; margin-bottom: 1rem;">
                ${state.cart.map(item => `
                  <div class="cart-item-row" style="padding: 0.75rem 0;">
                    <img class="cart-item-img" src="${item.image}" alt="${item.name}" style="width: 60px; height: 60px;" />
                    <div class="cart-item-info">
                      <div class="cart-item-name">${item.name}</div>
                      <div class="cart-item-variant">Qty: ${item.quantity} • ${item.metal || '925 Silver'}${item.size ? ' • Size ' + escHtml(item.size) : ''}</div>
                    </div>
                    <div class="cart-item-price-col">
                      <span class="cart-item-total">${formatPrice(item.price * item.quantity)}</span>
                    </div>
                  </div>
                `).join('')}
              </div>

              <div class="coupon-input-row">
                <input type="text" id="checkout-coupon-input" class="coupon-input" placeholder="Privilege Code (FIRSTLUX)" />
                <button type="button" class="coupon-apply-btn" onclick="window.HJ.applyCoupon(document.getElementById('checkout-coupon-input').value)">Apply</button>
              </div>

              <div style="border-top: 1px solid var(--color-border); padding-top: 1rem;">
                <div class="cart-summary-line">
                  <span>Subtotal</span>
                  <span>${formatPrice(subtotal)}</span>
                </div>
                ${discount > 0 ? `
                  <div class="cart-summary-line" style="color: #2E7D32;">
                    <span>Privilege Discount</span>
                    <span>-${formatPrice(discount)}</span>
                  </div>
                ` : ''}
                <div class="cart-summary-line">
                  <span>Insured Courier</span>
                  <span>${shipping === 0 ? 'FREE' : formatPrice(shipping)}</span>
                </div>
                <div class="cart-summary-total">
                  <span>Grand Total (INR)</span>
                  <span style="color: var(--color-gold-dark);">${formatPrice(grandTotal)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ==================== VIEW 5: ACCOUNT ====================
  // Search matches the start of a word, so "ring" finds rings but not earrings
  const wordMatch = (text, q) => new RegExp('(^|[^a-z0-9])' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(String(text).toLowerCase());
  console.assert(wordMatch('Solitaire Ring', 'ring') && !wordMatch('Teardrop Earrings', 'ring') && wordMatch('a (b', '(b'), 'wordMatch self-check');

  // Sign-in forms: 'login', 'register', or 'password' (a new Google sign-up choosing its password)
  let authMode = 'login';
  let googleSetup = null;
  const GOOGLE_BTN = `<button type="button" class="hj-auth-google" onclick="window.HJ.googleNotReady()"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.65v3.03h3.88c2.28-2.1 3.66-5.2 3.66-9.12z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.03c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.13C3.26 21.36 7.33 24 12 24z"/><path fill="#FBBC05" d="M5.28 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.13z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.13c.95-2.83 3.6-4.96 6.72-4.96z"/></svg><span>Continue with Google</span></button>`;
  function authBoxHtml() {
    const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const field = (label, name, type, extra) => `<label>${label}<input type="${type}" name="${name}" ${extra} /></label>`;
    const msg = '<p id="hj-auth-msg" class="hj-auth-msg" role="alert"></p>';
    const foot = (text, mode, link) => `<div class="hj-auth-foot">${text} <a href="#account" onclick="event.preventDefault(); window.HJ.setAuthMode('${mode}')">${link}</a></div>`;
    const head = (title, sub) => `<h2>${title}</h2><p class="hj-auth-sub">${sub}</p><div class="hj-gsi-slot">${GOOGLE_BTN}</div><div class="hj-auth-or">or</div>`;
    if (authMode === 'password' && googleSetup) {
      return `<div class="hj-auth-body">
          <h2>Set a password</h2><p class="hj-auth-sub">for ${esc(googleSetup.email)}</p>
          <form onsubmit="window.HJ.handleGooglePassword(event)">
            ${field('Password', 'password', 'password', 'required minlength="8" autocomplete="new-password" placeholder="At least 8 characters"')}
            ${field('Confirm password', 'confirm', 'password', 'required minlength="8" autocomplete="new-password"')}
            ${msg}<button type="submit" class="hj-auth-submit">Continue</button>
          </form></div>${foot('', 'login', 'Cancel')}`;
    }
    if (authMode === 'register') {
      return `<div class="hj-auth-body">${head('Create your account', 'Welcome! Please fill in the details to get started.')}
          <form onsubmit="window.HJ.handleRegister(event)">
            ${field('Full name', 'name', 'text', 'required autocomplete="name"')}
            ${field('Email address', 'email', 'email', 'required autocomplete="email" placeholder="Enter your email address"')}
            ${field('Password', 'password', 'password', 'required minlength="8" autocomplete="new-password" placeholder="At least 8 characters"')}
            ${msg}<button type="submit" class="hj-auth-submit">Continue</button>
          </form></div>${foot('Already have an account?', 'login', 'Sign in')}`;
    }
    return `<div class="hj-auth-body">${head('Sign in to House of Jewelux', 'Welcome back. Please sign in to continue.')}
          <form onsubmit="window.HJ.handleLogin(event)">
            ${field('Email address', 'email', 'email', 'required autocomplete="email" placeholder="Enter your email address"')}
            <div class="hj-auth-pw" hidden>${field('Password', 'password', 'password', 'autocomplete="current-password"')}</div>
            ${msg}<button type="submit" class="hj-auth-submit">Continue</button>
          </form></div>${foot('Don&rsquo;t have an account?', 'register', 'Sign up')}`;
  }

  // Real Google sign-in (Google Identity Services); hidden when the server has no Google client ID
  let googleReady = null;
  function mountGoogleButtons() {
    const slots = () => Array.from(document.querySelectorAll('.hj-gsi-slot'));
    if (!slots().length) return;
    googleReady = googleReady || fetch(API_BASE + '/api/auth/config').then(r => r.json()).then(cfg => {
      if (!cfg || !cfg.googleClientId) throw new Error('Google sign-in is not set up');
      return new Promise((resolve, reject) => {
        const tag = document.createElement('script');
        tag.src = 'https://accounts.google.com/gsi/client';
        tag.async = true;
        tag.onload = () => { window.google.accounts.id.initialize({ client_id: cfg.googleClientId, callback: (r) => window.HJ.handleGoogleCredential(r) }); resolve(); };
        tag.onerror = reject;
        document.head.appendChild(tag);
      });
    });
    googleReady.then(() => {
      slots().forEach(el => {
        if (el.dataset.gsi) return;
        el.dataset.gsi = '1';
        const width = Math.max(200, Math.min(el.clientWidth || 320, 400));
        el.innerHTML = '';
        window.google.accounts.id.renderButton(el, { theme: 'outline', size: 'large', shape: 'rectangular', text: 'continue_with', width: width });
      });
    }).catch(() => { googleReady = null; }); // without a Google client ID the plain button stays and explains
  }

  function renderAccountPage(container) {
    if (!state.customer) {
      container.innerHTML = `
        <div class="hj-auth">
          <div class="hj-auth-intro">
            <p class="hj-auth-crumb">House of Jewelux / Account</p>
            <h1 class="hj-auth-title">Sign<br><em>in.</em></h1>
            <p class="hj-auth-lead">Welcome back. Sign in to see your account.</p>
          </div>
          <div class="hj-auth-card" id="hj-auth-box">${authBoxHtml()}</div>
        </div>
      `;
      mountGoogleButtons();
    } else {
      // Orders: the ones the server returned at sign-in plus any placed on this device, once each
      const orders = [...(state.customer.orders || []), ...JSON.parse(localStorage.getItem('hj_orders') || '[]')]
        .filter((o, i, all) => o && o.orderId && all.findIndex(x => x.orderId === o.orderId) === i)
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
      const appointments = JSON.parse(localStorage.getItem('hj_appointments') || '[]');
      const addresses = JSON.parse(localStorage.getItem('hj_addresses') || '[]');
      const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
      container.innerHTML = `
        <div class="container" style="padding: 4rem 0 6rem; max-width: 960px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 2.5rem; flex-wrap: wrap; gap: 1rem;">
            <div>
              <span class="hero-badge-pill" style="margin-bottom: 0.5rem; display: inline-block;">Private Client Suite</span>
              <h1 style="font-family: var(--font-serif); font-size: 2.2rem; color: var(--color-deep-heritage-brown); margin: 0;">Welcome, ${esc(state.customer.name)}</h1>
              <p style="font-size: 0.85rem; color: var(--color-stone-muted); margin: 0.25rem 0 0;">Authenticated Client • Sovereign Atelier Privilege Member</p>
            </div>
            <div style="display: flex; gap: 0.75rem;">
              <a href="https://wa.me/916377061020?text=${encodeURIComponent('Hello House of Jewelux Concierge, I am ' + state.customer.name)}" target="_blank" class="btn-gold" style="padding: 0.65rem 1.25rem; font-size: 0.75rem; text-decoration: none;">💬 Atelier Concierge</a>
              <button class="btn-outline" style="color: var(--color-espresso); border-color: rgba(197, 107, 130,0.4); padding: 0.65rem 1.25rem; font-size: 0.75rem;" onclick="window.HJ.handleLogout()">Sign Out</button>
            </div>
          </div>

          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(280px, 100%), 1fr)); gap: 1.5rem; margin-bottom: 2.5rem;">
            <div class="pepite-story-card" style="padding: 1.5rem;">
              <div style="font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.15em; color: var(--color-muted-gold); font-weight: 700;">Atelier Status</div>
              <div style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin: 0.25rem 0 0.5rem;">Sovereign Member</div>
              <p style="font-size: 0.82rem; color: var(--color-stone-muted); margin: 0;">Free insured delivery on every order. 10% off your first order with code FIRSTLUX.</p>
            </div>
            <div class="pepite-story-card" style="padding: 1.5rem;">
              <div style="font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.15em; color: var(--color-muted-gold); font-weight: 700;">Acquisitions</div>
              <div style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin: 0.25rem 0 0.5rem;">${orders.length} Orders Recorded</div>
              <p style="font-size: 0.82rem; color: var(--color-stone-muted); margin: 0;">All pieces accompanied by Bureau of Indian Standards (BIS) 925 laser hallmarking certificate.</p>
            </div>
          </div>

          <!-- Acquisition History -->
          <div style="background: var(--color-warm-ivory); border: 1px solid rgba(197, 107, 130, 0.25); border-radius: 12px; padding: 2rem; margin-bottom: 2rem;">
            <h3 style="font-family: var(--font-serif); font-size: 1.35rem; color: var(--color-deep-heritage-brown); margin-bottom: 1rem;">Acquisition & Commission History</h3>
            ${orders.length > 0 ? `
              <div style="display: flex; flex-direction: column; gap: 1rem;">
                ${orders.map(o => `
                  <div style="display: flex; justify-content: space-between; align-items: center; padding: 1rem; background: #FFF; border-radius: 8px; border: 1px solid rgba(197, 107, 130,0.2);">
                    <div>
                      <strong style="font-family: var(--font-serif); color: var(--color-espresso);">${o.orderId}</strong>
                      <div style="font-size: 0.8rem; color: var(--color-stone-muted);">${new Date(o.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} • Status: <span style="color: #2e7d32; font-weight: 600;">${o.status || 'Paid & Confirmed'}</span></div>
                    </div>
                    <div style="text-align: right;">
                      <div style="font-weight: 700; color: var(--color-deep-heritage-brown);">${formatPrice(o.total || o.finalAmount)}</div>
                      <a href="javascript:void(0)" onclick="window.HJ.openTrackOrderModal('${o.orderId}')" style="font-size: 0.75rem; color: var(--color-antique-gold); text-decoration: underline;">Track Consignment →</a>
                    </div>
                  </div>
                `).join('')}
              </div>
            ` : `
              <p style="color: var(--color-stone-muted); font-size: 0.88rem; margin: 0;">No past orders recorded on this device yet. Explore our 50 master creations to begin your collection.</p>
              <div style="margin-top: 1rem;"><a href="#collections/all" class="btn-primary" style="padding: 0.65rem 1.25rem; font-size: 0.75rem;">Explore All 50 Creations</a></div>
            `}
          </div>

          <!-- Account menu (GIVA-style): profile, addresses, wishlist -->
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(280px, 100%), 1fr)); gap: 1.5rem; margin-bottom: 2rem;">
            <div style="background: var(--color-warm-ivory); border: 1px solid rgba(197, 107, 130, 0.25); border-radius: 12px; padding: 2rem;">
              <h3 style="font-family: var(--font-serif); font-size: 1.35rem; color: var(--color-deep-heritage-brown); margin-bottom: 1rem;">Personal Information</h3>
              <p style="font-size: 0.88rem; margin: 0 0 0.35rem;"><strong>Name:</strong> ${esc(state.customer.name)}</p>
              <p style="font-size: 0.88rem; margin: 0 0 0.35rem;"><strong>Email:</strong> ${esc(state.customer.email || '—')}</p>
              <p style="font-size: 0.88rem; margin: 0 0 1rem;"><strong>Mobile:</strong> ${esc(state.customer.phone || '—')}</p>
              <a href="#wishlist" class="btn-outline" style="padding: 0.6rem 1.1rem; font-size: 0.75rem; color: var(--color-espresso); border-color: rgba(197, 107, 130,0.4);">My Wishlist (${state.wishlist.length})</a>
            </div>
            <div style="background: var(--color-warm-ivory); border: 1px solid rgba(197, 107, 130, 0.25); border-radius: 12px; padding: 2rem;">
              <h3 style="font-family: var(--font-serif); font-size: 1.35rem; color: var(--color-deep-heritage-brown); margin-bottom: 1rem;">My Addresses</h3>
              ${addresses.map((a, i) => `
                <div style="padding: 0.75rem 1rem; background: #FFF; border-radius: 8px; border: 1px solid rgba(197, 107, 130,0.2); margin-bottom: 0.6rem; font-size: 0.84rem; display: flex; justify-content: space-between; gap: 0.75rem;">
                  <span>${esc(a.line)}, ${esc(a.city)} ${esc(a.pincode)}</span>
                  <button type="button" onclick="window.HJ.removeAddress(${i})" style="background: none; border: 0; color: var(--color-antique-gold); text-decoration: underline; cursor: pointer; font-size: 0.75rem;">Remove</button>
                </div>`).join('') || '<p style="font-size: 0.84rem; color: var(--color-stone-muted); margin: 0 0 0.75rem;">No saved addresses yet.</p>'}
              <form onsubmit="window.HJ.addAddress(event)" style="display: grid; gap: 0.5rem; margin-top: 0.75rem;">
                <input name="line" class="form-input" required placeholder="House, street, area" aria-label="Address" />
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem;">
                  <input name="city" class="form-input" required placeholder="City" aria-label="City" />
                  <input name="pincode" class="form-input" required pattern="[1-9][0-9]{5}" inputmode="numeric" maxlength="6" placeholder="Pincode" aria-label="Pincode" />
                </div>
                <button type="submit" class="btn-primary" style="padding: 0.6rem; font-size: 0.75rem;">Save address</button>
              </form>
            </div>
          </div>

          <!-- Appointments -->
          ${appointments.length > 0 ? `
            <div style="background: var(--color-warm-ivory); border: 1px solid rgba(197, 107, 130, 0.25); border-radius: 12px; padding: 2rem;">
              <h3 style="font-family: var(--font-serif); font-size: 1.35rem; color: var(--color-deep-heritage-brown); margin-bottom: 1rem;">Private Atelier Reservations</h3>
              <div style="display: flex; flex-direction: column; gap: 1rem;">
                ${appointments.map(a => `
                  <div style="padding: 1rem; background: #FFF; border-radius: 8px; border: 1px solid rgba(197, 107, 130,0.2);">
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                      <strong style="color: var(--color-espresso);">${a.consultationType}</strong>
                      <span style="font-size: 0.75rem; color: var(--color-muted-gold); font-weight: 700;">${a.appointmentId}</span>
                    </div>
                    <div style="font-size: 0.8rem; color: var(--color-stone-muted); margin-top: 0.35rem;">WhatsApp Concierge Coordination • ${a.phone}</div>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      `;
    }
  }

  // ==================== VIEW 7: CONTENT PAGES ====================
  function renderAboutPage(container) {
    container.innerHTML = `
      <!-- A. EDITORIAL ABOUT HERO -->
      <section style="background: var(--color-warm-ivory); padding: 5rem 0 3rem; text-align: center;">
        <div class="container" style="max-width: 860px;">
          <span class="hero-badge-pill about-story-reveal" style="display: inline-block; margin-bottom: 0.85rem;">✦ Jaipur Design Studio • BIS 925 Hallmarked</span>
          <h1 class="section-title about-story-reveal" style="font-family: var(--font-serif); font-size: 3.2rem; line-height: 1.15; margin: 0.5rem 0 1.25rem; color: var(--color-deep-heritage-brown);">Modern Jewellery, Quietly Sophisticated</h1>
          <div class="section-divider about-story-reveal" style="margin-bottom: 1.5rem;"><span class="section-divider-gem"></span></div>
          <p class="about-story-reveal" style="font-size: 1.1rem; color: var(--color-stone-muted); line-height: 1.85; max-width: 780px; margin: 0 auto;">
            House of Jewelux is a modern jewellery house founded by Yuvraj Soni in Jaipur. We design 925 sterling silver and solid gold jewellery that is clean, confident and made for real life: pieces you wear to work, to dinner and to the moments that matter. Our ideas come from many places, from nature and old architecture to the myths and stories of India, but every design is drawn for today. Simple lines, careful detail and a premium experience, from the first look to the box at your door.
          </p>
        </div>
      </section>

      <!-- B. ASYMMETRIC EDITORIAL STORY (PÉPITE ARCHITECTURE) -->
      <section style="padding: 4rem 0 5rem; background: var(--color-warm-ivory);">
        <div class="container">
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(340px, 100%), 1fr)); gap: 4rem; align-items: center;">
            <!-- Left: Editorial Photo in Pebble Frame -->
            <div class="about-image-reveal" style="position: relative; border-radius: var(--radius-pepite-card-lg); overflow: hidden; box-shadow: var(--shadow-pepite-hover); border: 1px solid rgba(47,36,26,0.08);">
              <img src="images/authentic_atelier_craft.jpg" alt="Jeweller at the bench in the House of Jewelux Jaipur studio, finishing a 925 silver piece" style="width: 100%; aspect-ratio: 4/3; object-fit: cover; display: block;" />
              <div style="position: absolute; bottom: 0; left: 0; right: 0; background: linear-gradient(0deg, rgba(31,23,16,0.92) 0%, rgba(31,23,16,0) 100%); padding: 2rem 1.75rem 1.5rem; color: #FFF;">
                <span style="font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.18em; color: var(--color-muted-gold); font-weight: 700;">Inside Our Jaipur Studio</span>
                <div style="font-family: var(--font-serif); font-size: 1.15rem; font-weight: 600; margin-top: 0.35rem;">Hand-Finished 925 Sterling Silver</div>
              </div>
            </div>

            <!-- Right: The Maison Manifesto -->
            <div class="about-story-reveal">
              <span style="font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.2em; color: var(--color-muted-gold); font-weight: 700;">Our Approach • Modern by Design</span>
              <h2 style="font-family: var(--font-serif); font-size: 2.4rem; line-height: 1.25; margin: 0.6rem 0 1.25rem; color: var(--color-deep-heritage-brown);">Inspired by Stories. Designed for Today.</h2>
              <p style="color: var(--color-stone-muted); line-height: 1.8; margin-bottom: 1.25rem; font-size: 0.95rem;">
                Every piece starts as a sketch in our Jaipur studio and is shaped by skilled jewellers who finish it by hand. We make in small batches, set every stone with care and check each piece before it reaches you.
              </p>
              <p style="color: var(--color-stone-muted); line-height: 1.8; margin-bottom: 2rem; font-size: 0.95rem;">
                We borrow from nature, from the lines of old palaces and from the symbols of Indian mythology, then pare them back into jewellery that feels light, modern and easy to wear. A ring for every day, a pendant for a special evening, a gift that says what words cannot.
              </p>

              <div style="display: flex; gap: 1rem; flex-wrap: wrap;">
                <a href="/silver-jewellery/" class="btn-primary">Explore the Collection ↗</a>
                <a href="javascript:void(0)" onclick="window.HJ.openAppointmentModal()" class="btn-outline">Book a Consultation</a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- D. MATERIAL OVERVIEW: SILVER • GOLD • DIAMOND -->
      <section style="padding: 5rem 0; background: var(--color-warm-ivory);">
        <div class="container">
          <div class="section-header" style="text-align: center; margin-bottom: 3rem;">
            <div class="section-pretitle" style="color: var(--color-muted-gold);">What We Work With</div>
            <h2 class="section-title">Our Materials</h2>
            <div class="section-divider"><span class="section-divider-gem"></span></div>
          </div>

          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(320px, 100%), 1fr)); gap: 2rem;">
            <!-- Silver -->
            <div class="pepite-story-card about-story-reveal" style="border: 1px solid rgba(184,151,88,0.15);">
              <div style="width: 56px; height: 56px; border-radius: 50%; background: rgba(184,151,88,0.08); border: 1px solid var(--color-muted-gold-light); display: flex; align-items: center; justify-content: center; margin-bottom: 1rem; color: var(--color-muted-gold); font-size: 1.5rem;">Ag</div>
              <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">Silver Jewellery</h3>
              <p style="font-size: 0.88rem; color: var(--color-stone-muted); line-height: 1.75; margin-bottom: 1rem;">Solid 925 sterling silver with a bright rhodium finish. BIS 925 hallmarked, hypoallergenic and made to keep its shine every day.</p>
              <a href="/silver-jewellery/" class="btn-gold" style="padding: 0.65rem 1.4rem; font-size: 0.75rem;">Explore Silver Collection ↗</a>
            </div>

            <!-- Gold -->
            <div class="pepite-story-card about-story-reveal" style="border: 1px solid rgba(184,151,88,0.15);">
              <div style="width: 56px; height: 56px; border-radius: 50%; background: rgba(184,151,88,0.12); border: 1px solid var(--color-muted-gold-light); display: flex; align-items: center; justify-content: center; margin-bottom: 1rem; color: var(--color-muted-gold); font-size: 1.5rem;">Au</div>
              <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">Solid Gold</h3>
<p style="font-size: 0.88rem; color: var(--color-stone-muted); line-height: 1.75; margin-bottom: 1rem;">Solid gold jewellery in 9K, 14K, 18K and 22K, BIS hallmarked, in yellow, rose, white and dual-tone gold.</p>
              <a href="/gold-jewellery/" class="btn-gold" style="padding: 0.65rem 1.4rem; font-size: 0.75rem;">Explore Gold Jewellery ↗</a>
            </div>

            <!-- Diamond -->
            <div class="pepite-story-card about-story-reveal" style="border: 1px solid rgba(184,151,88,0.15);">
              <div style="width: 56px; height: 56px; border-radius: 50%; background: rgba(184,151,88,0.12); border: 1px solid var(--color-muted-gold-light); display: flex; align-items: center; justify-content: center; margin-bottom: 1rem; color: var(--color-muted-gold); font-family: var(--font-serif); font-size: 1.5rem; font-weight: 700;">C</div>
              <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">Diamond Jewellery</h3>
              <p style="font-size: 0.88rem; color: var(--color-stone-muted); line-height: 1.75; margin-bottom: 1rem;">Lab-grown diamonds and moissanite, set with care in clean, modern settings for lasting sparkle.</p>
              <a href="#collections/diamond-category" class="btn-gold" style="padding: 0.65rem 1.4rem; font-size: 0.75rem;">Explore Diamond Collection ↗</a>
            </div>
          </div>
        </div>
      </section>

      <!-- E. ATELIER STATISTICS RIBBON -->
      <section style="padding: 4.5rem 0; background: var(--color-soft-offwhite); border-top: 1px solid rgba(47,36,26,0.06); border-bottom: 1px solid rgba(47,36,26,0.06);">
        <div class="container">
          <div class="section-header" style="text-align: center; margin-bottom: 3rem;">
            <div class="section-pretitle" style="color: var(--color-muted-gold);">What You Can Count On</div>
            <h2 class="section-title">Our Three Promises</h2>
            <div class="section-divider"><span class="section-divider-gem"></span></div>
          </div>

          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); gap: 1.75rem;">
            <div class="pepite-story-card about-story-reveal">
              <div class="pepite-number-badge">01</div>
              <h3 style="font-family: var(--font-serif); font-size: 1.35rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">Made by Hand, Finished with Care</h3>
              <p style="font-size: 0.88rem; color: var(--color-stone-muted); line-height: 1.75;">
                Skilled jewellers shape, set and polish every piece by hand in our Jaipur studio, so each one leaves us finished to a high standard.
              </p>
            </div>

            <div class="pepite-story-card about-story-reveal">
              <div class="pepite-number-badge">02</div>
              <h3 style="font-family: var(--font-serif); font-size: 1.35rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">Pure, Hallmarked Silver</h3>
              <p style="font-size: 0.88rem; color: var(--color-stone-muted); line-height: 1.75;">
                Solid 92.5% sterling silver, stamped with the official Bureau of Indian Standards (BIS) hallmark.
              </p>
            </div>

            <div class="pepite-story-card about-story-reveal">
              <div class="pepite-number-badge">03</div>
              <h3 style="font-family: var(--font-serif); font-size: 1.35rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">Care That Lasts</h3>
              <p style="font-size: 0.88rem; color: var(--color-stone-muted); line-height: 1.75;">
                Anti-tarnish rhodium protects the shine, and we help with cleaning and refinishing so your jewellery stays beautiful for longer.
              </p>
            </div>
          </div>
        </div>
      </section>

      ${(() => { const t = document.createElement('div'); renderCraftsmanshipPage(t); const h = t.querySelector('h1'); if (h) h.outerHTML = h.outerHTML.replace(/^<h1/, '<h2').replace(/h1>$/, 'h2>'); if (t.firstElementChild) t.firstElementChild.id = 'craftsmanship'; return t.innerHTML; })()}

      <!-- D. FOUNDER'S LETTER (PÉPITE LUXURY QUOTE BOX) -->
      <section style="padding: 5rem 0; background: var(--color-warm-ivory);">
        <div class="container" style="max-width: 920px;">
          <div class="pepite-quote-box about-story-reveal">
            <img src="images/founder_yuvraj_soni_v3.webp" alt="Yuvraj Soni, founder of House of Jewelux" width="150" height="150" loading="lazy" decoding="async" style="width: 150px; height: 150px; border-radius: 50%; object-fit: cover; display: block; margin: 0 auto; border: 2px solid var(--color-muted-gold); box-shadow: 0 6px 18px rgba(58, 36, 24, .15);">
            <p style="font-family: var(--font-serif); font-size: 1.45rem; line-height: 1.7; color: var(--color-deep-heritage-brown); margin: 0.5rem 0 1.75rem; font-style: italic;">
              Luxury today is not about looking old or loud. It is about a piece so well made and so easy to wear that it becomes part of your everyday, and part of your story.
            </p>
            <div style="display: flex; align-items: center; justify-content: center; gap: 1rem;">
              <div style="text-align: center;">
                <div style="font-family: var(--font-serif); font-size: 1.15rem; font-weight: 700; color: var(--color-deep-heritage-brown);">Yuvraj Soni</div>
                <div style="font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.16em; color: var(--color-stone-muted); margin-top: 0.2rem;">Master Goldsmith & Founder • House of Jewelux</div>
              </div>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  function renderPolicyPage(container, rawKey) {
    const key = (rawKey || 'shipping').toLowerCase();
    const policies = {
      shipping: {
        title: "Insured Transit & Shipping Policy",
        subtitle: "Fully Insured Delivery Across India",
        badge: "Insured Logistics Protocol",
        content: `
          <div class="pepite-story-card" style="margin-bottom: 2rem;">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">1. Domestic Insured Transit Across India</h3>
            <p style="font-size: 0.9rem; color: var(--color-stone-muted); line-height: 1.8; margin-bottom: 1rem;">
              Every creation leaving our Jaipur atelier is sent through trusted courier partners. All consignments are 100% insured from bench to your doorstep.
            </p>
            <ul style="padding-left: 1.25rem; font-size: 0.88rem; color: var(--color-stone-muted); line-height: 1.8; margin-bottom: 1rem;">
              <li><strong>Transit Timeline:</strong> 2 to 4 business days across all metro locations (Delhi NCR, Mumbai, Bengaluru, Hyderabad, Chennai, Kolkata, Pune). 3 to 5 business days for regional and non-metro pin codes.</li>
              <li><strong>Complimentary Shipping:</strong> Every order ships free with full insurance across India.</li>
              <li><strong>Mandatory OTP Verification:</strong> To ensure complete asset safety, high-jewellery parcels require a verified OTP or signature upon delivery. Couriers will never leave parcels unattended.</li>
            </ul>
          </div>

          <div class="pepite-story-card" style="margin-bottom: 2rem;">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">2. International Orders</h3>
            <p style="font-size: 0.9rem; color: var(--color-stone-muted); line-height: 1.8; margin-bottom: 1rem;">
              We currently deliver only within India. For a delivery outside India, please contact our concierge on <a href="https://wa.me/916377061020">WhatsApp</a> or +91 63770 61020 before you order, and we will tell you what is possible.
            </p>
          </div>

          <div class="pepite-story-card">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">3. Real-Time Consignment Tracking</h3>
            <p style="font-size: 0.9rem; color: var(--color-stone-muted); line-height: 1.8;">
              Once dispatched, you will receive an encrypted tracking link and consignment ID via SMS and WhatsApp. You may track your consignment at any time using our <a href="javascript:void(0)" onclick="window.HJ.openTrackOrderModal()" style="color: var(--color-antique-gold); font-weight: 600; text-decoration: underline;">Real-Time Tracking Console</a>.
            </p>
          </div>
        `
      },
      returns: {
        title: "14-Day Client Inspection & Returns Covenant",
        subtitle: "Uncompromising Quality Guarantee • Full Refund or Exchange Privilege",
        badge: "Client Trust Covenant",
        content: `
          <div class="pepite-story-card" style="margin-bottom: 2rem;">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">1. 14-Day Inspection Period</h3>
            <p style="font-size: 0.9rem; color: var(--color-stone-muted); line-height: 1.8; margin-bottom: 1rem;">
              We want you to hold, inspect, and experience your House of Jewelux piece in person with complete peace of mind. You have 14 days from the date of confirmed delivery to initiate a return or exchange.
            </p>
            <ul style="padding-left: 1.25rem; font-size: 0.88rem; color: var(--color-stone-muted); line-height: 1.8;">
              <li><strong>Condition Requirements:</strong> Items must be unworn, undamaged, and returned in original condition with security tags attached, BIS hallmark certification card, and the original box or pouch.</li>
              <li><strong>Complimentary Reverse Pickup:</strong> We arrange an insured courier pickup directly from your doorstep at zero cost to you.</li>
            </ul>
          </div>

          <div class="pepite-story-card" style="margin-bottom: 2rem;">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">2. Refund Processing</h3>
            <p style="font-size: 0.9rem; color: var(--color-stone-muted); line-height: 1.8;">
              Upon arrival at our Jaipur atelier, our master gemologists verify the piece and laser hallmarks within 24 to 48 hours. Once verified, 100% of the purchase amount is credited back to your original payment method (bank account, UPI, or card) within 3 to 5 business days.
            </p>
          </div>

          <div class="pepite-story-card" style="margin-bottom: 2rem;">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">3. How to start a return</h3>
            <ul style="padding-left: 1.25rem; font-size: 0.88rem; color: var(--color-stone-muted); line-height: 1.8; margin-bottom: 1rem;"><li>Send your order ID to <a href="https://wa.me/916377061020">WhatsApp +91 63770 61020</a> or <a href="mailto:houseofjewelux@gmail.com">houseofjewelux@gmail.com</a>.</li><li>We confirm the return and book a free insured pickup.</li><li><strong>Damaged or wrong item?</strong> Tell us within 48 hours of delivery with photos (an unboxing video helps), and we will replace it or refund you in full.</li></ul>
          </div>
          <div class="pepite-story-card">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">4. Custom & Bespoke Commissions</h3>
            <p style="font-size: 0.9rem; color: var(--color-stone-muted); line-height: 1.8;">
              Bespoke custom commissions and personalized laser engravings are final sale due to their one-of-a-kind fabrication, but remain covered under our craftsmanship warranty.
            </p>
          </div>
        `
      },
      exchange: {
        title: "Complimentary Exchange Privilege",
        subtitle: "Ring Resizing & Style Upgrades with White-Glove Support",
        badge: "Flawless Fit Guarantee",
        content: `
          <div class="pepite-story-card" style="margin-bottom: 2rem;">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">1. Complimentary First Ring Resize</h3>
            <p style="font-size: 0.9rem; color: var(--color-stone-muted); line-height: 1.8;">
              If your solitaire ring or eternity band is slightly too snug or loose, our Jaipur bench jewelers provide one complimentary ring resizing within 30 days of acquisition. We coordinate two-way insured courier transit.
            </p>
          </div>
          <div class="pepite-story-card">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">2. Style Exchanges</h3>
            <p style="font-size: 0.9rem; color: var(--color-stone-muted); line-height: 1.8;">
              Within 14 days of receipt, you may exchange any standard collection creation for another item of equal value, or pay the difference for a higher-tier creation. Connect with our dedicated WhatsApp Concierge at <strong>+91 63770 61020</strong> to coordinate an instant exchange.
            </p>
          </div>
        `
      },
      cancellation: {
        title: "Order Cancellation Policy",
        subtitle: "Clear, Fair Guidelines for Immediate Cancellations",
        badge: "Client Flexibility",
        content: `
          <div class="pepite-story-card" style="margin-bottom: 2rem;">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">1. Prior to Courier Dispatch</h3>
            <p style="font-size: 0.9rem; color: var(--color-stone-muted); line-height: 1.8;">
              Standard collection orders may be cancelled at any time before dispatch with a 100% immediate full refund. Simply email <a href="mailto:houseofjewelux@gmail.com" style="color: var(--color-antique-gold); font-weight: 600;">houseofjewelux@gmail.com</a> or WhatsApp our concierge at <strong>+91 63770 61020</strong> with your Order ID.
            </p>
          </div>
          <div class="pepite-story-card">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">2. After Courier Dispatch</h3>
            <p style="font-size: 0.9rem; color: var(--color-stone-muted); line-height: 1.8;">
              If your order has already left the atelier with an active insured tracking number, the consignment cannot be intercepted in transit. Please accept delivery and initiate an immediate return under our 14-Day Return Covenant.
            </p>
          </div>
        `
      },
      privacy: {
        title: "Client Privacy & Data Protection Covenant",
        subtitle: "256-Bit SSL Encryption • Strict Confidentiality • Zero Third-Party Selling",
        badge: "Confidentiality Assured",
        content: `
          <div class="pepite-story-card" style="margin-bottom: 2rem;">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">1. What we collect</h3>
            <ul style="padding-left: 1.25rem; font-size: 0.88rem; color: var(--color-stone-muted); line-height: 1.8; margin-bottom: 1rem;"><li><strong>Orders:</strong> your name, phone number, email, delivery address and what you bought.</li><li><strong>Account:</strong> your name, email and password. The password is stored only in scrambled (hashed) form; nobody at House of Jewelux can read it.</li><li><strong>Google sign-in:</strong> only your name and email address from Google. We never see your Google password.</li><li><strong>Consultations and messages:</strong> the details you type into a form or send us on WhatsApp or email.</li></ul>
          </div>
          <div class="pepite-story-card" style="margin-bottom: 2rem;">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">2. Why we use it</h3>
            <ul style="padding-left: 1.25rem; font-size: 0.88rem; color: var(--color-stone-muted); line-height: 1.8; margin-bottom: 1rem;"><li>To make, ship and track your order, and to send order and delivery updates.</li><li>To answer your questions, returns, exchanges and warranty claims.</li><li>To keep your account, wishlist and order history.</li><li>To understand how the website is used so we can improve it (see section 4).</li></ul>
          </div>
          <div class="pepite-story-card" style="margin-bottom: 2rem;">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">3. Payments</h3>
            <p style="font-size: 0.9rem; color: var(--color-stone-muted); line-height: 1.8; margin-bottom: 1rem;">Payments are handled by Razorpay, a PCI-DSS compliant, RBI-authorised payment gateway. Your card, UPI and bank details go straight to Razorpay; House of Jewelux never sees or stores your card number or CVV.</p>
          </div>
          <div class="pepite-story-card" style="margin-bottom: 2rem;">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">4. Analytics and cookies</h3>
            <p style="font-size: 0.9rem; color: var(--color-stone-muted); line-height: 1.8; margin-bottom: 1rem;">We use Google Analytics and Microsoft Clarity (loaded through Google Tag Manager) to see which pages are visited and how the site is used, for example clicks and scrolling. They may set cookies. They are not used to sell to you elsewhere. Details are in our <a href="/policies/cookies/">Cookie Policy</a>.</p>
          </div>
          <div class="pepite-story-card" style="margin-bottom: 2rem;">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">5. Who we share it with</h3>
            <p style="font-size: 0.9rem; color: var(--color-stone-muted); line-height: 1.8; margin-bottom: 1rem;">Only the companies that help us run the shop: our courier partners (to deliver your order), Razorpay (to take payment), our email service (to send order emails) and our hosting and database providers. We never sell, rent or trade your personal data.</p>
          </div>
          <div class="pepite-story-card" style="margin-bottom: 2rem;">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">6. How long we keep it</h3>
            <p style="font-size: 0.9rem; color: var(--color-stone-muted); line-height: 1.8; margin-bottom: 1rem;">We keep order records for as long as Indian tax and accounting law requires. Account details are kept until you ask us to delete your account.</p>
          </div>
          <div class="pepite-story-card" style="margin-bottom: 2rem;">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">7. Your rights</h3>
            <p style="font-size: 0.9rem; color: var(--color-stone-muted); line-height: 1.8; margin-bottom: 1rem;">Under the Digital Personal Data Protection Act, 2023 you can ask to see, correct or delete your personal data, or withdraw your consent. Email <a href="mailto:houseofjewelux@gmail.com">houseofjewelux@gmail.com</a> and we will reply within 30 days. Complaints can go to our Grievance Officer, whose details are on our <a href="/contact/">Contact page</a>.</p>
          </div>
          <div class="pepite-story-card">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">8. Security</h3>
            <p style="font-size: 0.9rem; color: var(--color-stone-muted); line-height: 1.8; margin-bottom: 1rem;">The whole website runs over encrypted HTTPS. Access to customer records is limited to the people who need it to fulfil your order.</p>
          </div>
        `
      },
      terms: {
        title: "Terms of Authenticity & Atelier Service",
        subtitle: "Official Legal Standards Governing House of Jewelux Acquisitions",
        badge: "Atelier Code of Honor",
        content: `
          <div class="pepite-story-card" style="margin-bottom: 2rem;">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">1. Hallmarking & Material Authenticity</h3>
            <p style="font-size: 0.9rem; color: var(--color-stone-muted); line-height: 1.8;">
              Every creation sold under the House of Jewelux mark is manufactured in verified solid 925 sterling silver or solid gold, stamped with the Bureau of Indian Standards (BIS) hallmark. Diamond jewelry features certified lab-grown moissanites or certified diamonds with disclosed origins.
            </p>
          </div>
          <div class="pepite-story-card">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">2. Intellectual Property</h3>
            <p style="font-size: 0.9rem; color: var(--color-stone-muted); line-height: 1.8;">
              All jewellery designs, architectural sketches, photographs, brand trademarks, logos, and digital assets displayed on this website are protected intellectual property of House of Jewelux. Unauthorized reproduction, replication, or distribution is strictly prohibited.
            </p>
          </div>

          <div class="pepite-story-card" style="margin-bottom: 2rem;">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">3. Orders and prices</h3>
            <ul style="padding-left: 1.25rem; font-size: 0.88rem; color: var(--color-stone-muted); line-height: 1.8; margin-bottom: 1rem;"><li>Prices are in Indian Rupees and include GST unless shown otherwise.</li><li>An order is confirmed only when payment succeeds and you receive an order confirmation.</li><li>If a price or product detail on the site is clearly wrong, or a piece is out of stock, we may cancel the order and refund you in full.</li><li>Photos are as close to the real piece as we can make them; handmade pieces and natural stones can vary slightly in colour and size.</li></ul>
          </div>
          <div class="pepite-story-card" style="margin-bottom: 2rem;">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">4. Your account</h3>
            <p style="font-size: 0.9rem; color: var(--color-stone-muted); line-height: 1.8; margin-bottom: 1rem;">Keep your password private. You are responsible for orders placed from your account. We may close accounts that are used for fraud or abuse.</p>
          </div>
          <div class="pepite-story-card" style="margin-bottom: 2rem;">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">5. Liability</h3>
            <p style="font-size: 0.9rem; color: var(--color-stone-muted); line-height: 1.8; margin-bottom: 1rem;">Our liability for any order is limited to the amount you paid for it. Nothing in these terms limits your rights under the Consumer Protection Act, 2019.</p>
          </div>
          <div class="pepite-story-card">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">6. Governing Law</h3>
            <p style="font-size: 0.9rem; color: var(--color-stone-muted); line-height: 1.8;">These terms are governed by the laws of India. Any dispute is subject to the courts at Jaipur, Rajasthan.</p>
          </div>
        `
      },
      cookies: {
        title: "Cookie & Preference Policy",
        subtitle: "Transparent Information on How We Respect Your Digital Privacy",
        badge: "Data Transparency",
        content: `
          <div class="pepite-story-card">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">Cookies and browser storage</h3>
            <ul style="padding-left: 1.25rem; font-size: 0.88rem; color: var(--color-stone-muted); line-height: 1.8; margin-bottom: 1rem;"><li><strong>Essential (always on):</strong> your shopping bag, wishlist, currency choice and, when you sign in, a sign-in token, all kept in your own browser so the shop works.</li><li><strong>Analytics:</strong> Google Analytics and Microsoft Clarity, loaded through Google Tag Manager, measure visits and how pages are used. They may set their own cookies.</li><li>We do not sell this data.</li><li>You can clear cookies and site data at any time in your browser settings. Your bag and wishlist on that device will then be emptied.</li></ul>
          </div>
        `
      },
      care: {
        title: "The Art of Fine Jewellery Care",
        subtitle: "Preserving the Eternal Brilliance of Silver, Gold & Diamonds",
        badge: "Master Goldsmith Care Guide",
        content: `
          <div class="pepite-story-card" style="margin-bottom: 2rem;">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">1. Solid 925 Silver & Rhodium Care</h3>
            <p style="font-size: 0.9rem; color: var(--color-stone-muted); line-height: 1.8; margin-bottom: 1rem;">
              House of Jewelux silver pieces are finished with a thin layer of rhodium that slows tarnish and keeps a bright, mirror-like shine. For step-by-step cleaning at home, read our guide <a href="/blog/how-to-clean-silver-jewellery-at-home/">how to clean silver jewellery at home</a>.
            </p>
            <ul style="padding-left: 1.25rem; font-size: 0.88rem; color: var(--color-stone-muted); line-height: 1.8;">
              <li>Wipe gently with the provided ultra-soft microfiber polishing cloth after each wear.</li>
              <li>Avoid chemical silver dips or abrasive pastes, which can strip protective rhodium plating.</li>
              <li>Remove your jewellery prior to swimming in chlorinated pools or bathing in thermal sulfur springs.</li>
            </ul>
          </div>

          <div class="pepite-story-card" style="margin-bottom: 2rem;">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">2. Everyday Care</h3>
            <p style="font-size: 0.9rem; color: var(--color-stone-muted); line-height: 1.8; margin-bottom: 1rem;">
              A few simple habits keep silver and gold looking their best for years.
            </p>
            <ul style="padding-left: 1.25rem; font-size: 0.88rem; color: var(--color-stone-muted); line-height: 1.8;">
              <li>Apply perfumes, body lotions, hairsprays, and cosmetics <em>before</em> putting on your jewellery.</li>
              <li>Solid gold does not tarnish. Wash it in lukewarm water with a drop of mild soap, then dry it with a soft cloth. Keep it away from chlorine and harsh chemicals.</li>
              <li>Store each piece individually in its own soft pouch or box to prevent delicate chains and stones from scratching.</li>
            </ul>
          </div>

          <div class="pepite-story-card">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">3. Diamond & Moissanite Cleansing</h3>
            <p style="font-size: 0.9rem; color: var(--color-stone-muted); line-height: 1.8;">
              To restore maximum optical dispersion and scintillation: soak for 5 minutes in a bowl of lukewarm water with 2 drops of mild dishwashing liquid. Gently brush behind the pavilion facet with a soft-bristled baby toothbrush, rinse under running lukewarm water, and pat dry with a lint-free cloth. Do not soak polki, pearls, emeralds, opals, turquoise or coral: wipe these with a damp soft cloth only, because water can get behind or into them.
            </p>
          </div>
        `
      },
      size: {
        title: "International Size & Dimension Guide",
        subtitle: "Accurate Measurement Specifications for Rings, Bracelets & Necklaces",
        badge: "Jaipur Atelier Sizing Chart",
        content: `
          <div class="pepite-story-card" style="margin-bottom: 2rem;">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">1. Indian & International Ring Sizing Chart</h3>
            <div style="overflow-x: auto; margin-top: 1rem;">
              <table style="width: 100%; border-collapse: collapse; font-size: 0.85rem; text-align: left;">
                <thead>
                  <tr style="background: rgba(184,151,88,0.12); color: var(--color-espresso); font-family: var(--font-serif);">
                    <th style="padding: 0.75rem; border: 1px solid var(--color-warm-stone-light);">Indian Size</th>
                    <th style="padding: 0.75rem; border: 1px solid var(--color-warm-stone-light);">US Size</th>
                    <th style="padding: 0.75rem; border: 1px solid var(--color-warm-stone-light);">UK Size</th>
                    <th style="padding: 0.75rem; border: 1px solid var(--color-warm-stone-light);">Inner Diameter (mm)</th>
                    <th style="padding: 0.75rem; border: 1px solid var(--color-warm-stone-light);">Inner Circumference (mm)</th>
                  </tr>
                </thead>
                <tbody style="color: var(--color-stone-muted);">
                  <tr><td style="padding: 0.6rem; border: 1px solid var(--color-warm-stone-light); font-weight: 600;">8</td><td style="padding: 0.6rem; border: 1px solid var(--color-warm-stone-light);">5</td><td style="padding: 0.6rem; border: 1px solid var(--color-warm-stone-light);">J 1/2</td><td style="padding: 0.6rem; border: 1px solid var(--color-warm-stone-light);">15.7 mm</td><td style="padding: 0.6rem; border: 1px solid var(--color-warm-stone-light);">49.3 mm</td></tr>
                  <tr><td style="padding: 0.6rem; border: 1px solid var(--color-warm-stone-light); font-weight: 600;">10</td><td style="padding: 0.6rem; border: 1px solid var(--color-warm-stone-light);">6</td><td style="padding: 0.6rem; border: 1px solid var(--color-warm-stone-light);">L 1/2</td><td style="padding: 0.6rem; border: 1px solid var(--color-warm-stone-light);">16.5 mm</td><td style="padding: 0.6rem; border: 1px solid var(--color-warm-stone-light);">51.9 mm</td></tr>
                  <tr><td style="padding: 0.6rem; border: 1px solid var(--color-warm-stone-light); font-weight: 600;">12 (Most Popular)</td><td style="padding: 0.6rem; border: 1px solid var(--color-warm-stone-light);">7</td><td style="padding: 0.6rem; border: 1px solid var(--color-warm-stone-light);">N 1/2</td><td style="padding: 0.6rem; border: 1px solid var(--color-warm-stone-light);">17.3 mm</td><td style="padding: 0.6rem; border: 1px solid var(--color-warm-stone-light);">54.4 mm</td></tr>
                  <tr><td style="padding: 0.6rem; border: 1px solid var(--color-warm-stone-light); font-weight: 600;">14 (Standard)</td><td style="padding: 0.6rem; border: 1px solid var(--color-warm-stone-light);">8</td><td style="padding: 0.6rem; border: 1px solid var(--color-warm-stone-light);">P 1/2</td><td style="padding: 0.6rem; border: 1px solid var(--color-warm-stone-light);">18.1 mm</td><td style="padding: 0.6rem; border: 1px solid var(--color-warm-stone-light);">57.0 mm</td></tr>
                  <tr><td style="padding: 0.6rem; border: 1px solid var(--color-warm-stone-light); font-weight: 600;">16</td><td style="padding: 0.6rem; border: 1px solid var(--color-warm-stone-light);">9</td><td style="padding: 0.6rem; border: 1px solid var(--color-warm-stone-light);">R 1/2</td><td style="padding: 0.6rem; border: 1px solid var(--color-warm-stone-light);">18.9 mm</td><td style="padding: 0.6rem; border: 1px solid var(--color-warm-stone-light);">59.3 mm</td></tr>
                  <tr><td style="padding: 0.6rem; border: 1px solid var(--color-warm-stone-light); font-weight: 600;">18</td><td style="padding: 0.6rem; border: 1px solid var(--color-warm-stone-light);">10</td><td style="padding: 0.6rem; border: 1px solid var(--color-warm-stone-light);">T 1/2</td><td style="padding: 0.6rem; border: 1px solid var(--color-warm-stone-light);">19.8 mm</td><td style="padding: 0.6rem; border: 1px solid var(--color-warm-stone-light);">62.1 mm</td></tr>
                </tbody>
              </table>
            </div>
            <p style="font-size: 0.85rem; color: var(--color-stone-muted); margin-top: 0.75rem;">Sizes 4 to 27, and how to measure at home with a ribbon: <a href="/blog/measure-ring-size-at-home-guide/">see our full ring size guide and video</a>.</p>
          </div>

          <div class="pepite-story-card">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">2. Bracelet & Necklace Dimensions</h3>
            <ul style="padding-left: 1.25rem; font-size: 0.88rem; color: var(--color-stone-muted); line-height: 1.8;">
              <li><strong>Tennis Bracelets & Cuffs:</strong> Standard length is 7.0 inches (17.8 cm) with double-safety lock. Petite 6.5 inches and Large 7.5 inches available upon request.</li>
              <li><strong>Necklace Drops:</strong> Choker (14-16 inches / collarbone), Princess (18 inches / most versatile drop), Matinee (20-22 inches / low neckline), Opera (30 inches / royal ceremonial).</li>
            </ul>
          </div>
        `
      },
      warranty: {
        title: "Atelier Craftsmanship Covenant",
        subtitle: "Protection Against Manufacturing Imperfections",
        badge: "Atelier Craft Covenant",
        content: `
          <div class="pepite-story-card" style="margin-bottom: 2rem;">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">1. What is covered</h3>
            <ul style="padding-left: 1.25rem; font-size: 0.88rem; color: var(--color-stone-muted); line-height: 1.8; margin-bottom: 1rem;"><li><strong>Plating:</strong> 6 months from delivery. If the plating on a piece wears through or peels with normal wear, we re-plate it free.</li><li><strong>Craftsmanship:</strong> manufacturing defects such as faulty clasps, loose settings or broken prongs found within 6 months of delivery are repaired free, or the piece is replaced if it cannot be repaired.</li></ul>
          </div>
          <div class="pepite-story-card" style="margin-bottom: 2rem;">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">2. What is not covered</h3>
            <ul style="padding-left: 1.25rem; font-size: 0.88rem; color: var(--color-stone-muted); line-height: 1.8; margin-bottom: 1rem;"><li>Damage from accidents, dropping, crushing or pulling.</li><li>Damage from perfume, chemicals, chlorine, sea water or cleaning products (see our <a href="/care-guide/">care guide</a>).</li><li>Lost stones caused by impact, and pieces repaired or altered by anyone other than House of Jewelux.</li><li>Normal signs of wear such as small scratches.</li></ul>
          </div>
          <div class="pepite-story-card">
            <h3 style="font-family: var(--font-serif); font-size: 1.4rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.75rem;">3. How to claim</h3>
            <p style="font-size: 0.9rem; color: var(--color-stone-muted); line-height: 1.8; margin-bottom: 1rem;">Send your order ID and clear photos of the piece to <a href="https://wa.me/916377061020">WhatsApp +91 63770 61020</a> or <a href="mailto:houseofjewelux@gmail.com">houseofjewelux@gmail.com</a>. We will arrange an insured pickup and return the repaired piece to you.</p>
          </div>
        `
      }
    };

    const pol = policies[key] || policies.shipping;

    container.innerHTML = `
      <!-- A. POLICY HERO -->
      <section style="background: var(--color-warm-ivory); padding: 5rem 0 3rem; text-align: center;">
        <div class="container" style="max-width: 860px;">
          <span class="hero-badge-pill about-story-reveal" style="display: inline-block; margin-bottom: 0.85rem;">✦ ${pol.badge}</span>
          <h1 class="section-title about-story-reveal" style="font-family: var(--font-serif); font-size: 2.8rem; line-height: 1.2; margin: 0.5rem 0 1rem; color: var(--color-deep-heritage-brown);">${pol.title}</h1>
          <div class="section-divider about-story-reveal" style="margin-bottom: 1.25rem;"><span class="section-divider-gem"></span></div>
          <p class="about-story-reveal" style="font-size: 1.05rem; color: var(--color-stone-muted); line-height: 1.8; max-width: 720px; margin: 0 auto;">
            ${pol.subtitle}
          </p>
        </div>
      </section>

      <!-- B. POLICY QUICK NAVIGATION & BODY -->
      <section style="padding: 3rem 0 6rem; background: var(--color-warm-ivory);">
        <div class="container">
          <!-- Policy Tab Pills -->
          <div style="display: flex; gap: 0.65rem; flex-wrap: wrap; justify-content: center; margin-bottom: 3rem;">
            <a href="/policies/shipping/" class="filter-pill ${key === 'shipping' ? 'active' : ''}">Shipping Policy</a>
            <a href="/policies/returns/" class="filter-pill ${key === 'returns' ? 'active' : ''}">14-Day Returns</a>
            <a href="/policies/exchange/" class="filter-pill ${key === 'exchange' ? 'active' : ''}">Exchange Privilege</a>
            <a href="/policies/cancellation/" class="filter-pill ${key === 'cancellation' ? 'active' : ''}">Cancellation Policy</a>
            <a href="/care-guide/" class="filter-pill ${key === 'care' ? 'active' : ''}">Jewellery Care Guide</a>
            <a href="/size-guide/" class="filter-pill ${key === 'size' ? 'active' : ''}">Size Guide</a>
            <a href="/policies/privacy/" class="filter-pill ${key === 'privacy' ? 'active' : ''}">Privacy Covenant</a>
            <a href="/policies/terms/" class="filter-pill ${key === 'terms' ? 'active' : ''}">Terms & Conditions</a>
            <a href="/policies/warranty/" class="filter-pill ${key === 'warranty' ? 'active' : ''}">Atelier Warranty</a>
          </div>

          <div style="max-width: 860px; margin: 0 auto;">
            ${pol.content}

            <!-- Concierge Callout -->
            <div class="pepite-story-card" style="margin-top: 3rem; background: rgba(184,151,88,0.06); border: 1px solid var(--color-muted-gold-light); text-align: center; padding: 2.5rem 1.5rem;">
              <h4 style="font-family: var(--font-serif); font-size: 1.35rem; color: var(--color-deep-heritage-brown); margin-bottom: 0.5rem;">Have Questions Regarding Our Policies?</h4>
              <p style="font-size: 0.88rem; color: var(--color-stone-muted); margin-bottom: 1.5rem; max-width: 540px; margin-left: auto; margin-right: auto;">
                Our private atelier concierge is available directly on WhatsApp and telephone to assist with custom requests, sizing queries, and consignment tracking.
              </p>
              <div style="display: flex; gap: 1rem; justify-content: center; flex-wrap: wrap;">
                <a href="https://wa.me/916377061020" target="_blank" class="btn-primary" style="padding: 0.75rem 1.5rem; font-size: 0.8rem;">Chat on WhatsApp</a>
                <a href="/contact/" class="btn-gold" style="padding: 0.75rem 1.5rem; font-size: 0.8rem;">Contact Atelier</a>
              </div>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  function renderCartDrawer() {
    const drawerBody = document.getElementById('cart-drawer-body');
    const drawerFooter = document.getElementById('cart-drawer-footer');
    if (!drawerBody || !drawerFooter) return;

    if (state.cart.length === 0) {
      drawerBody.innerHTML = `
        <div class="lx-cart-empty">
          <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>
          <p class="lx-cart-empty-title">Your bag is empty</p>
          <p>Find a piece you love.</p>
          <a class="lx-btn" href="/silver-jewellery/">Shop silver jewellery</a>
        </div>
      `;
      drawerFooter.innerHTML = '';
      return;
    }

    const subtotal = state.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

    drawerBody.innerHTML = `
      ${state.cart.map((item, i) => `
        <div class="cart-item-row" style="--i:${i}">
          <img class="cart-item-img" src="${escHtml(item.image)}" alt="${escHtml(item.name)}" />
          <div class="cart-item-info">
            <a href="/products/${item.handle || item.id}/" onclick="window.HJ.closeCart()" class="cart-item-name">${escHtml(item.name)}</a>
            <div class="cart-item-variant">${escHtml(item.metal || '925 Silver')}${item.size ? ' · Size ' + escHtml(item.size) : ''}</div>
            <div class="qty-control-row">
              <button type="button" class="qty-btn" onclick="window.HJ.updateCartQty('${item.id}', -1)" aria-label="One less ${escHtml(item.name)}">−</button>
              <span class="qty-display" aria-live="polite">${item.quantity}</span>
              <button type="button" class="qty-btn" onclick="window.HJ.updateCartQty('${item.id}', 1)" aria-label="One more ${escHtml(item.name)}">+</button>
            </div>
          </div>
          <div class="cart-item-price-col">
            <span class="cart-item-total">${formatPrice(item.price * item.quantity)}</span>
            <button type="button" class="cart-item-remove-btn" onclick="window.HJ.removeFromCart('${item.id}')" aria-label="Remove ${escHtml(item.name)}">Remove</button>
          </div>
        </div>
      `).join('')}
    `;

    drawerFooter.innerHTML = `
      <div class="cart-summary-line"><span>Subtotal</span><span>${formatPrice(subtotal)}</span></div>
      <div class="cart-summary-line"><span>Delivery</span><span>Free</span></div>
      <div class="cart-summary-total"><span>Total</span><span>${formatPrice(subtotal)}</span></div>
      <button type="button" class="lx-btn lx-cart-cta" onclick="window.HJ.closeCart(); window.HJ.navigate('checkout');">Proceed to checkout</button>
      <a class="lx-cart-view" href="#cart" onclick="window.HJ.closeCart()">View bag</a>
    `;
  }

  // ==================== VIEW: CONTACT PAGE (Animated Contact Section) ====================
  function renderContactPage(container) {
    container.innerHTML = `
      <!-- A. EDITORIAL CONTACT HERO -->
      <section style="background: var(--color-warm-ivory); padding: 5rem 0 2rem; text-align: center;">
        <div class="container" style="max-width: 860px;">
          <span class="hero-badge-pill about-story-reveal" style="display: inline-block; margin-bottom: 0.85rem;">✦ Atelier Concierge</span>
          <h1 class="section-title about-story-reveal" style="font-family: var(--font-serif); font-size: 3.2rem; line-height: 1.15; margin: 0.5rem 0 1.25rem; color: var(--color-deep-heritage-brown);">Contact the House of Jewelux</h1>
          <div class="section-divider about-story-reveal" style="margin-bottom: 1.5rem;"><span class="section-divider-gem"></span></div>
          <p class="about-story-reveal" style="font-size: 1.1rem; color: var(--color-stone-muted); line-height: 1.85; max-width: 760px; margin: 0 auto;">
            Reach our private atelier concierge in Jaipur, schedule an appointment, or inquire regarding any creation in our vault. We respond personally within 24 business hours.
          </p>
        </div>
      </section>

      <!-- B. CONTACT CARDS & PRIVATE ENQUIRY FORM -->
      <section style="padding: 3rem 0 6rem; background: var(--color-warm-ivory);">
        <div class="container">
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(360px, 100%), 1fr)); gap: 3.5rem; align-items: start;">
            
            <!-- Left: Contact Details & Atelier Hours -->
            <div class="about-story-reveal" style="display: flex; flex-direction: column; gap: 1.5rem;">
              <div class="pepite-story-card">
                <span style="font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.18em; color: var(--color-muted-gold); font-weight: 700;">Creative Atelier</span>
                <h3 style="font-family: var(--font-serif); font-size: 1.6rem; color: var(--color-deep-heritage-brown); margin: 0.4rem 0 1.5rem;">Jaipur Creative Atelier</h3>
                
                <div style="display: flex; flex-direction: column; gap: 1.35rem;">
                  <div style="display: flex; gap: 1rem; align-items: flex-start;">
                    <div style="width: 40px; height: 40px; border-radius: 50%; background: var(--color-champagne-light); display: flex; align-items: center; justify-content: center; color: var(--color-muted-gold); border: 1px solid rgba(47,36,26,0.08); flex-shrink: 0;">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
                    </div>
                    <div>
                      <div style="font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.14em; color: var(--color-stone-muted); font-weight: 600;">Location</div>
                      <div style="font-family: var(--font-serif); font-size: 1.05rem; font-weight: 700; color: var(--color-deep-heritage-brown); margin-top: 0.2rem;">305 Mangla Marg, Brahmpuri, Jaipur, Rajasthan 302002</div>
                      <div style="font-size: 0.82rem; color: var(--color-stone-muted); margin-top: 0.15rem;">Private atelier consultations strictly by prior reservation.</div>
                    </div>
                  </div>

                  <div style="display: flex; gap: 1rem; align-items: flex-start;">
                    <div style="width: 40px; height: 40px; border-radius: 50%; background: var(--color-champagne-light); display: flex; align-items: center; justify-content: center; color: var(--color-muted-gold); border: 1px solid rgba(47,36,26,0.08); flex-shrink: 0;">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 0 7H4.11a2 2 0 0 1-2-1.72V7.24a2 2 0 0 1 2-2h3c2.37 0 4.42 1.64 5.18 4H20a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2z"></path></svg>
                    </div>
                    <div>
                      <div style="font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.14em; color: var(--color-stone-muted); font-weight: 600;">Direct Concierge Telephone</div>
                      <div style="font-family: var(--font-serif); font-size: 1.05rem; font-weight: 700; color: var(--color-deep-heritage-brown); margin-top: 0.2rem;">+91 63770 61020</div>
                      <div style="font-size: 0.82rem; color: var(--color-stone-muted); margin-top: 0.15rem;">Available Monday – Saturday, 10:30 AM – 8:00 PM IST.</div>
                    </div>
                  </div>

                  <div style="display: flex; gap: 1rem; align-items: flex-start;">
                    <div style="width: 40px; height: 40px; border-radius: 50%; background: var(--color-champagne-light); display: flex; align-items: center; justify-content: center; color: var(--color-muted-gold); border: 1px solid rgba(47,36,26,0.08); flex-shrink: 0;">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>
                    </div>
                    <div>
                      <div style="font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.14em; color: var(--color-stone-muted); font-weight: 600;">Client Care Email</div>
                      <div style="font-family: var(--font-serif); font-size: 1.05rem; font-weight: 700; color: var(--color-deep-heritage-brown); margin-top: 0.2rem;">houseofjewelux@gmail.com</div>
                      <div style="font-size: 0.82rem; color: var(--color-stone-muted); margin-top: 0.15rem;">Inquiries, bespoke commissions & authentication.</div>
                    </div>
                  </div>
                </div>

                <div style="margin-top: 1.5rem; padding-top: 1.25rem; border-top: 1px solid rgba(47,36,26,0.08); font-size: 0.85rem; color: var(--color-stone-muted); line-height: 1.7;">
                  <strong style="color: var(--color-deep-heritage-brown);">Grievance Officer</strong> (Consumer Protection (E-Commerce) Rules, 2020): Yuvraj Soni, House of Jewelux, 305 Mangla Marg, Brahmpuri, Jaipur, Rajasthan 302002. Email <a href="mailto:houseofjewelux@gmail.com">houseofjewelux@gmail.com</a>, phone <a href="tel:+916377061020">+91 63770 61020</a>. We acknowledge complaints within 48 hours and resolve them within one month.
                </div>
                <div style="margin-top: 2rem; padding-top: 1.5rem; border-top: 1px solid rgba(47,36,26,0.08); display: flex; gap: 0.85rem; flex-wrap: wrap;">
                  <a href="https://wa.me/916377061020" target="_blank" class="btn-gold" style="flex: 1; min-width: 170px; padding: 0.75rem 1.25rem; font-size: 0.75rem;">WhatsApp Concierge ↗</a>
                  <a href="javascript:void(0)" onclick="window.HJ.openAppointmentModal()" class="btn-primary" style="flex: 1; min-width: 170px; padding: 0.75rem 1.25rem; font-size: 0.75rem;">Book Appointment</a>
                </div>
              </div>
            </div>

            <!-- Right: Private Enquiry Form -->
            <div class="about-story-reveal">
              <form id="contact-form" class="pepite-story-card" style="display: flex; flex-direction: column; gap: 1.25rem;">
                <span style="font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.16em; color: var(--color-muted-gold); font-weight: 700;">Direct Client Dispatch</span>
                <h3 style="font-family: var(--font-serif); font-size: 1.6rem; color: var(--color-deep-heritage-brown); margin: 0;">Send a Private Enquiry</h3>
                <p style="font-size: 0.82rem; color: var(--color-stone-muted); margin-bottom: 0.5rem;">All fields marked with an asterisk are required.</p>

                <div class="form-row-2col">
                  <div>
                    <label class="form-label" style="font-size: 0.75rem; font-weight: 600; color: var(--color-espresso);">Full Name *</label>
                    <input name="fullName" type="text" class="form-input" required placeholder="Your full name" />
                  </div>
                  <div>
                    <label class="form-label" style="font-size: 0.75rem; font-weight: 600; color: var(--color-espresso);">Email Address *</label>
                    <input name="email" type="email" class="form-input" required placeholder="client@domain.com" />
                  </div>
                </div>

                <div class="form-row-2col">
                  <div>
                    <label class="form-label" style="font-size: 0.75rem; font-weight: 600; color: var(--color-espresso);">Phone Number</label>
                    <input name="phone" type="tel" class="form-input" placeholder="+91 98765 43210" />
                  </div>
                  <div>
                    <label class="form-label" style="font-size: 0.75rem; font-weight: 600; color: var(--color-espresso);">Subject of Inquiry *</label>
                    <select name="subject" class="form-select" required>
                      <option value="acquisition">Private Piece Acquisition</option>
                      <option value="bespoke">Bespoke Goldsmithing Commission</option>
                      <option value="appointment">Jaipur Atelier Appointment</option>
                      <option value="consign">Track My Order</option>
                      <option value="press">Press & Editorial</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label class="form-label" style="font-size: 0.75rem; font-weight: 600; color: var(--color-espresso);">Message *</label>
                  <textarea name="message" class="form-textarea" rows="4" required placeholder="How may our atelier concierge assist you?"></textarea>
                </div>

                <button type="submit" class="btn-primary" style="padding: 1rem 2rem; font-size: 0.82rem; letter-spacing: 0.12em; align-self: flex-start;">
                  Send Message ✦
                </button>
                <div id="contact-form-message" style="margin-top: 0.5rem; font-size: 0.82rem; min-height: 1.2rem;"></div>
              </form>
            </div>
          </div>
        </div>
      </section>
    `;

    const form = document.getElementById('contact-form');
    const messageEl = document.getElementById('contact-form-message');
    if (form && messageEl) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const btn = form.querySelector('button[type="submit"]');
        const originalText = btn.textContent;
        
        gsap.to(btn, { scale: 0.95, duration: 0.1, yoyo: true, repeat: 1, onComplete: () => {
          btn.textContent = 'Sending…';
          gsap.to(btn, { opacity: 0.7, duration: 0.2 });
          
          // Simulate form submission (no fake checkout, just UI feedback)
          setTimeout(() => {
            gsap.to(btn, { opacity: 1, scale: 1, duration: 0.2, onComplete: () => {
              btn.textContent = 'Sent ✦';
              gsap.to(btn, { backgroundColor: 'var(--color-antique-gold)', color: '#140F0D', duration: 0.3 });
              messageEl.innerHTML = '<span style="color: #2E7D32;">✓ Your enquiry has been sent to our atelier concierge.</span>';
              gsap.fromTo(messageEl, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.4 });
              
              setTimeout(() => {
                btn.textContent = originalText;
                gsap.to(btn, { backgroundColor: '', color: '', duration: 0.3 });
                messageEl.innerHTML = '';
              }, 2500);
            }});
          }, 1200);
        }});
      });
    }
  }

  // ==================== VIEW: FAQ PAGE (Animated Editorial Accordions) ====================
  function renderFAQPage(container) {
    container.innerHTML = `
      <section style="background: var(--color-warm-ivory); padding: 4rem 0 1rem;">
        <div class="container" style="max-width: 800px; margin: 0 auto; text-align: center;">
          <span class="hero-badge-pill about-story-reveal" style="display: inline-block; margin-bottom: 0.75rem;">Maison FAQ</span>
          <h1 class="section-title about-story-reveal" style="margin-bottom: 1rem;">Frequently Asked Questions</h1>
          <div class="section-divider about-story-reveal" style="margin-bottom: 0.75rem;"><span class="section-divider-gem"></span></div>
          <p style="font-size: 0.9rem; color: var(--color-stone-muted); line-height: 1.8;">
            Everything you need to know about acquiring from House of Jewelux — hallmarking, shipping, care, and bespoke commissions.
          </p>
        </div>
      </section>

      <section style="padding: 4rem 0 6rem;">
        <div class="container" style="max-width: 720px; margin: 0 auto;">
          <div class="pdp-accordion-item active about-story-reveal">
            <div class="pdp-accordion-title" onclick="this.parentElement.classList.toggle('active')">
              <span>Is every piece BIS hallmarked?</span>
              <span>▾</span>
            </div>
            <div class="pdp-accordion-pane">
              Yes. Every silver piece carries the Bureau of Indian Standards (BIS) 925 hallmark for 92.5% pure sterling silver, and every gold piece carries the BIS gold hallmark for its purity (for example 18K or 22K).
            </div>
          </div>
          <div class="pdp-accordion-item about-story-reveal">
            <div class="pdp-accordion-title" onclick="this.parentElement.classList.toggle('active')">
              <span>What is your return policy?</span>
              <span>▾</span>
            </div>
            <div class="pdp-accordion-pane">
              We offer a complimentary 14-day hassle-free return and exchange window with free door-to-door insured courier pickup across all verified Indian PIN codes.
            </div>
          </div>
          <div class="pdp-accordion-item about-story-reveal">
            <div class="pdp-accordion-title" onclick="this.parentElement.classList.toggle('active')">
              <span>Do you offer international shipping?</span>
              <span>▾</span>
            </div>
            <div class="pdp-accordion-pane">
              Currently, we ship across India via insured courier. International enquiries can be directed to our concierge at +91 63770 61020.
            </div>
          </div>
          <div class="pdp-accordion-item about-story-reveal">
            <div class="pdp-accordion-title" onclick="this.parentElement.classList.toggle('active')">
              <span>How long does craftsmanship take?</span>
              <span>▾</span>
            </div>
            <div class="pdp-accordion-pane">
              Each piece passes through ten stages of bench craftsmanship in our Jaipur atelier. Ready silver pieces typically ship within 5-7 business days. Gold pieces are made to order and are ready in 15-21 days. Bespoke commissions require 4-6 weeks.
            </div>
          </div>
          <div class="pdp-accordion-item about-story-reveal">
            <div class="pdp-accordion-title" onclick="this.parentElement.classList.toggle('active')">
              <span>Do you offer bespoke commissions?</span>
              <span>▾</span>
            </div>
            <div class="pdp-accordion-pane">
              Yes. Our Bespoke Goldsmith Studio accepts private commissions for wedding suites, heirloom redesigns, and custom designs. Book a private consultation to begin.
            </div>
          </div>
          <div class="pdp-accordion-item about-story-reveal">
            <div class="pdp-accordion-title" onclick="this.parentElement.classList.toggle('active')">
              <span>Are your gemstones ethically sourced?</span>
              <span>▾</span>
            </div>
            <div class="pdp-accordion-pane">
              We use certified conflict-free laboratory-grown moissanites and diamonds, and ethically sourced gemstones with full gemological inspection cards.
            </div>
          </div>
          <div class="pdp-accordion-item about-story-reveal">
            <div class="pdp-accordion-title" onclick="this.parentElement.classList.toggle('active')">
              <span>How do I find my ring size?</span>
              <span>▾</span>
            </div>
            <div class="pdp-accordion-pane">
              Measure your finger at home with a ribbon and a ruler, then match the length in millimetres to our chart. Our <a href="/blog/measure-ring-size-at-home-guide/">ring size guide</a> has the full chart and a short video.
            </div>
          </div>
          <div class="pdp-accordion-item about-story-reveal">
            <div class="pdp-accordion-title" onclick="this.parentElement.classList.toggle('active')">
              <span>Why does silver turn dark, and how do I clean it?</span>
              <span>▾</span>
            </div>
            <div class="pdp-accordion-pane">
              Silver reacts with sulphur in the air, sweat and perfume and forms a thin dark layer. It is normal and does not mean the silver is fake. Our rhodium finish slows it down, and our guide <a href="/blog/how-to-clean-silver-jewellery-at-home/">how to clean silver jewellery at home</a> shows the right method for each type of piece.
            </div>
          </div>
          <div class="pdp-accordion-item about-story-reveal">
            <div class="pdp-accordion-title" onclick="this.parentElement.classList.toggle('active')">
              <span>Do you offer Cash on Delivery?</span>
              <span>▾</span>
            </div>
            <div class="pdp-accordion-pane">
              No. For the safety of insured jewellery shipments, all orders are paid online before dispatch, by UPI, card or net banking.
            </div>
          </div>
        </div>
      </section>
    `;
  }

  // Thank-you pages (#thank-you/order, #thank-you/consultation) have their own address so GTM can count them; details come from sessionStorage
  function renderThankYou(container, kind) {
    let t = {};
    try { t = JSON.parse(sessionStorage.getItem('hj_thanks') || '{}'); } catch (e) { /* nothing saved: show the page without details */ }
    const order = kind === 'order';
    const paid = /paid/i.test(t.payment || '');
    const text = order
      ? (paid ? 'Your payment is confirmed and our Jaipur atelier has started preparing your piece.' : 'Your order is placed. Our team will confirm the payment and start preparing your piece.') + (t.email ? ` We will send the dispatch details to <strong>${escHtml(t.email)}</strong>.` : '')
      : `Our team will contact you soon${t.phone ? ` on <strong>${escHtml(t.phone)}</strong>` : ''} to confirm the date and time of your consultation.`;
    const wa = 'https://wa.me/916377061020?text=' + encodeURIComponent(`Hello House of Jewelux, ${order ? 'I just placed order' : 'I just booked a consultation'} ${t.ref || ''}`.trim());
    container.innerHTML = `<div class="container" style="padding: 4rem 0 6rem;"><div class="order-success-card">
      <div class="success-check-icon">✓</div>
      <h1 style="font-family: var(--font-serif); font-size: 2.2rem; margin: 0.5rem 0 1rem;">${order ? 'Thank you for your order' : 'Thank you, your consultation is booked'}</h1>
      ${t.name ? `<p>Dear ${escHtml(t.name)},</p>` : ''}<p>${text}</p>
      ${t.ref ? `<p style="margin-top: 0.75rem;">Reference: <strong>${escHtml(t.ref)}</strong></p>` : ''}
      <div style="margin: 2rem 0; display: flex; gap: 1rem; justify-content: center; flex-wrap: wrap;">
        <a href="${order ? '#track-order' : '/'}" class="btn-primary">${order ? 'Track your order' : 'Continue shopping'}</a>
        <a href="${wa}" target="_blank" rel="noopener" class="btn-gold">WhatsApp us</a>
      </div></div></div>`;
    window.scrollTo(0, 0);
  }
  const showThanks = (kind, data) => { sessionStorage.setItem('hj_thanks', JSON.stringify(data)); location.hash = 'thank-you/' + kind; };

  // ==================== VIEW: CART PAGE ====================
  function renderCartPage(container) {
    if (state.cart.length === 0) {
      container.innerHTML = `
        <section style="padding: 5rem 0 6rem;">
          <div class="container" style="text-align: center; max-width: 600px; margin: 0 auto;">
            <div style="font-size: 4rem; margin-bottom: 1.5rem;">🛍️</div>
            <h1 style="font-family: var(--font-serif); font-size: 2rem; margin-bottom: 0.5rem; color: var(--color-deep-heritage-brown);">Your Shopping Bag is Empty</h1>
            <p style="color: var(--color-stone-muted); margin-bottom: 2rem;">No creations in your bag yet. Explore our atelier collections.</p>
            <a href="#collections/all" class="btn-primary">Browse Collections</a>
          </div>
        </section>
      `;
      return;
    }

    const subtotal = state.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const shipping = 0; // every order ships free (owner, Dec 2026)
    const grandTotal = subtotal + shipping;

    const items = state.cart.reduce((n, i) => n + i.quantity, 0);
    container.innerHTML = `
      <section class="lx-cart-page">
        <div class="container">
          <h1 class="lx-cart-h1">Shopping bag <span>(${items} ${items === 1 ? 'item' : 'items'})</span></h1>
          <div class="lx-cart-grid">
            <div class="lx-cart-items">
              ${state.cart.map((item, i) => `
                <div class="lx-cart-row" style="--i:${i}">
                  <a href="/products/${item.handle || item.id}/" class="lx-cart-img"><img src="${escHtml(item.image)}" alt="${escHtml(item.name)}" loading="lazy"></a>
                  <div class="lx-cart-info">
                    <a href="/products/${item.handle || item.id}/" class="lx-cart-name">${escHtml(item.name)}</a>
                    <span class="lx-cart-meta">${escHtml(item.metal || '925 Silver')}${item.size ? ' · Size ' + escHtml(item.size) : ''}</span>
                    <div class="qty-control-row">
                      <button type="button" class="qty-btn" onclick="window.HJ.updateCartQty('${item.id}', -1)" aria-label="One less ${escHtml(item.name)}">−</button>
                      <span class="qty-display" aria-live="polite">${item.quantity}</span>
                      <button type="button" class="qty-btn" onclick="window.HJ.updateCartQty('${item.id}', 1)" aria-label="One more ${escHtml(item.name)}">+</button>
                    </div>
                  </div>
                  <div class="lx-cart-price">
                    <strong>${formatPrice(item.price * item.quantity)}</strong>
                    <button type="button" class="cart-item-remove-btn" onclick="window.HJ.removeFromCart('${item.id}')" aria-label="Remove ${escHtml(item.name)}">Remove</button>
                  </div>
                </div>`).join('')}
            </div>
            <aside class="lx-cart-summary" aria-label="Order summary">
              <h2>Order summary</h2>
              <div class="cart-summary-line"><span>Subtotal (${items} ${items === 1 ? 'item' : 'items'})</span><span>${formatPrice(subtotal)}</span></div>
              <div class="cart-summary-line"><span>Insured delivery</span><span>${shipping === 0 ? 'Free' : formatPrice(shipping)}</span></div>
              <div class="cart-summary-total"><span>Total</span><span>${formatPrice(grandTotal)}</span></div>
              <a href="#checkout" class="lx-btn lx-cart-cta">Proceed to checkout</a>
              <p class="lx-cart-note">Prices include taxes. Have a code? Add it at checkout.</p>
            </aside>
          </div>
        </div>
      </section>
    `;
  }

  // ==================== VIEW: WISHLIST PAGE ====================
  function renderWishlistPage(container) {
    if (state.wishlist.length === 0) {
      container.innerHTML = `
        <section style="padding: 5rem 0 6rem;">
          <div class="container" style="text-align: center; max-width: 600px; margin: 0 auto;">
            <div style="font-size: 4rem; margin-bottom: 1.5rem;">💖</div>
            <h1 style="font-family: var(--font-serif); font-size: 2rem; margin-bottom: 0.5rem; color: var(--color-deep-heritage-brown);">Your Wishlist is Empty</h1>
            <p style="color: var(--color-stone-muted); margin-bottom: 2rem;">Save your favourite creations by tapping the heart on any product card.</p>
            <a href="#collections/all" class="btn-primary">Browse Collections</a>
          </div>
        </section>
      `;
      return;
    }

    const wishlistProducts = state.products.filter(p => state.wishlist.includes(p.id));

    container.innerHTML = `
      <section style="padding: 3rem 0 6rem;">
        <div class="container">
          <h1 style="font-family: var(--font-serif); font-size: 2rem; margin-bottom: 1.5rem; color: var(--color-deep-heritage-brown);">Saved Creations</h1>
          <div class="products-grid motion-stagger">
            ${wishlistProducts.map(p => renderProductCard(p)).join('')}
          </div>
        </div>
      </section>
    `;
  }

  // ==================== VIEW: CRAFTSMANSHIP PAGE ====================
  // Gold store version: the same ten steps, told for gold, laid out as a numbered timeline instead of cards
  const GOLD_CRAFT = [
    ['The Spark', 'Every gold piece begins with a feeling: a leaf, an arch, a story from Indian mythology, or simply the way light falls on metal.'],
    ['The Sketch', 'We draw by hand until the lines feel effortless, balancing weight, proportion and detail for a modern silhouette.'],
    ['The Digital Model', 'The sketch becomes a precise 3D model and wax print, so the finished piece sits comfortably and wears beautifully.'],
    ['Choosing the Gold', 'We choose the gold purity, 9K, 14K, 18K or 22K, and the colour for each design, along with stones selected for clarity and lasting brilliance.'],
    ['Preparing the Metal', 'Gold is alloyed to its exact purity, melted and readied for casting and shaping.'],
    ['Giving It Form', 'Casting, hammering and hand fabrication bring out the final form, with clean, confident lines.'],
    ['Setting the Stones', 'Each stone is graded and set by hand under magnification, held securely in bezel, prong or pavé.'],
    ['The Finish', 'Patient hand polishing brings up the warm, deep glow that only solid gold has.'],
    ['The Final Check', 'Purity, weight and size are checked against a detailed quality list before hallmarking.'],
    ['Ready for You', 'A final clean, premium gift-ready packaging and insured delivery across India.']
  ];
  function renderGoldCraftsmanshipPage(container) {
    container.innerHTML = `
      <section style="padding: 5rem 0 2.5rem; text-align: center;">
        <div class="container" style="max-width: 820px;">
          <span class="hero-badge-pill about-story-reveal" style="display: inline-block; margin-bottom: 0.85rem;">✦ The Gold Studio • Jaipur</span>
          <h1 class="section-title about-story-reveal" style="font-family: var(--font-serif); font-size: 3.2rem; line-height: 1.15; margin: 0.5rem 0 1.25rem;">The Making of Gold</h1>
          <div class="section-divider about-story-reveal" style="margin-bottom: 1.5rem;"><span class="section-divider-gem"></span></div>
          <p class="about-story-reveal" style="font-size: 1.1rem; line-height: 1.85; margin: 0 auto;">Solid gold deserves time. Each House of Jewelux gold piece moves through ten unhurried steps in our Jaipur studio, where careful hands and modern tools work together to create jewellery that feels light, looks refined and is made to be worn for years.</p>
        </div>
      </section>
      <section style="padding: 0 0 4rem;">
        <div class="container">
          <div class="about-image-reveal" style="position: relative; height: 340px; border-radius: var(--radius-pepite-card-lg); overflow: hidden;">
            <img src="images/craftsmanship_panther_bench_banner.jpg" alt="Gold jewel at the bench in the House of Jewelux Jaipur studio" style="width: 100%; height: 100%; object-fit: cover;" />
            <div style="position: absolute; inset: 0; background: linear-gradient(90deg, rgba(58,36,24,0.9) 0%, rgba(58,36,24,0.2) 70%);"></div>
            <div style="position: absolute; top: 50%; left: 2.5rem; transform: translateY(-50%); max-width: 440px; color: #FFF;">
              <h2 style="font-family: var(--font-serif); font-size: 2rem; margin: 0 0 0.6rem; color: #FFF;">Shaped by Hand, Finished in Gold</h2>
              <p style="font-size: 0.92rem; color: #EFE4D6; margin-bottom: 1.25rem;">From the first sketch to the last polish, every step happens under one roof.</p>
              <a href="javascript:void(0)" onclick="window.HJ.openAppointmentModal()" class="btn-gold" style="padding: 0.75rem 1.75rem; font-size: 0.78rem;">Book a Gold Consultation ↗</a>
            </div>
          </div>
        </div>
      </section>
      <section id="craftsmanship-section" style="padding: 1rem 0 6rem;">
        <div class="container" style="max-width: 860px;">
          <ol style="list-style: none; margin: 0; padding: 0;">
            ${GOLD_CRAFT.map(([t, d], i) => `<li class="about-story-reveal" style="display: grid; grid-template-columns: 4.5rem 1fr; gap: 1.25rem; padding: 1.6rem 0; border-top: 1px solid rgba(107,74,46,0.18);">
              <span style="font-family: var(--font-serif); font-size: 2.4rem; line-height: 1; color: #6B4A2E;">${String(i + 1).padStart(2, '0')}</span>
              <div><h3 style="font-family: var(--font-serif); font-size: 1.3rem; margin: 0 0 0.4rem;">${t}</h3><p style="font-size: 0.92rem; line-height: 1.75; margin: 0;">${d}</p></div>
            </li>`).join('')}
          </ol>
          <div style="text-align: center; margin-top: 3rem;">
            <a href="/gold-jewellery/" class="btn-primary" style="margin-right: 1rem;">Explore Gold Jewellery ↗</a>
            <a href="javascript:void(0)" onclick="window.HJ.openAppointmentModal()" class="btn-outline">Book a Consultation</a>
          </div>
        </div>
      </section>`;
  }

  function renderCraftsmanshipPage(container) {
    if (sessionStorage.getItem('hj_store') === 'gold') { renderGoldCraftsmanshipPage(container); return; }
    container.innerHTML = `
      <!-- A. EDITORIAL CRAFTSMANSHIP HERO -->
      <section style="background: var(--color-warm-ivory); padding: 5rem 0 2rem; text-align: center;">
        <div class="container" style="max-width: 860px;">
          <span class="hero-badge-pill about-story-reveal" style="display: inline-block; margin-bottom: 0.85rem;">✦ Jaipur Design Studio • BIS 925 Hallmarked</span>
          <h1 class="section-title about-story-reveal" style="font-family: var(--font-serif); font-size: 3.2rem; line-height: 1.15; margin: 0.5rem 0 1.25rem; color: var(--color-deep-heritage-brown);">How Every Piece Is Made</h1>
          <div class="section-divider about-story-reveal" style="margin-bottom: 1.5rem;"><span class="section-divider-gem"></span></div>
          <p class="about-story-reveal" style="font-size: 1.1rem; color: var(--color-stone-muted); line-height: 1.85; max-width: 780px; margin: 0 auto;">
            Every House of Jewelux piece goes through ten careful steps in our Jaipur studio, where skilled hands meet modern tools like 3D design and precise stone setting. The result is jewellery that looks clean, feels light and is made to last.
          </p>
        </div>
      </section>

      <!-- B. ATELIER BENCH PHOTOGRAPHY BANNER -->
      <section style="padding: 1.5rem 0 4rem; background: var(--color-warm-ivory);">
        <div class="container">
          <div class="about-image-reveal" style="position: relative; height: 380px; border-radius: var(--radius-pepite-card-lg); overflow: hidden; box-shadow: var(--shadow-pepite-card); border: 1px solid rgba(47,36,26,0.08);">
            <img src="images/craftsmanship_panther_bench_banner.jpg" alt="Jeweller at work in the House of Jewelux Jaipur studio" style="width: 100%; height: 100%; object-fit: cover; object-position: center center;" />
            <div style="position: absolute; inset: 0; background: linear-gradient(0deg, rgba(31,23,16,0.85) 0%, rgba(31,23,16,0.1) 60%);"></div>
            <div style="position: absolute; bottom: 2.5rem; left: 2.5rem; right: 2.5rem; color: #FFFFFF; display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 1rem;">
              <div>
                <span style="font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.2em; color: var(--color-muted-gold); font-weight: 700;">Inside Our Studio</span>
                <h3 style="font-family: var(--font-serif); font-size: 1.8rem; margin: 0.35rem 0;">Shaped by Hand</h3>
                <p style="font-size: 0.88rem; color: #E8E2D8; max-width: 600px;">Skilled jewellers shaping, setting and polishing solid 925 sterling silver by hand.</p>
              </div>
              <a href="javascript:void(0)" onclick="window.HJ.openAppointmentModal()" class="btn-gold" style="padding: 0.75rem 1.75rem; font-size: 0.78rem;">Book a Consultation ↗</a>
            </div>
          </div>
        </div>
      </section>

      <!-- C. THE 10 DOCUMENTARY STAGES (PÉPITE PEBBLE GRID) -->
      <section id="craftsmanship-section" style="padding: 4rem 0 6rem; background: var(--color-soft-offwhite); border-top: 1px solid rgba(47,36,26,0.06); border-bottom: 1px solid rgba(47,36,26,0.06);">
        <div class="container">
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); gap: 1.75rem;">
            <div class="craft-step-card about-story-reveal">
              <div class="pepite-number-badge">01</div>
              <h4 style="font-family: var(--font-serif); font-size: 1.25rem; margin: 0.4rem 0 0.65rem; color: var(--color-deep-heritage-brown);">Inspiration & Research</h4>
              <p style="font-size: 0.86rem; color: var(--color-stone-muted); line-height: 1.7;">Ideas from nature, architecture, mythology and modern design, collected and shaped into a fresh concept for each piece.</p>
            </div>

            <div class="craft-step-card about-story-reveal">
              <div class="pepite-number-badge">02</div>
              <h4 style="font-family: var(--font-serif); font-size: 1.25rem; margin: 0.4rem 0 0.65rem; color: var(--color-deep-heritage-brown);">Concept & Design</h4>
              <p style="font-size: 0.86rem; color: var(--color-stone-muted); line-height: 1.7;">Hand sketches that set the shape, proportions and details, refined until the design feels balanced and modern.</p>
            </div>

            <div class="craft-step-card about-story-reveal">
              <div class="pepite-number-badge">03</div>
              <h4 style="font-family: var(--font-serif); font-size: 1.25rem; margin: 0.4rem 0 0.65rem; color: var(--color-deep-heritage-brown);">Technical Design & CAD</h4>
              <p style="font-size: 0.86rem; color: var(--color-stone-muted); line-height: 1.7;">Precise 3D CAD modelling and wax printing, so every piece fits comfortably and sits perfectly when worn.</p>
            </div>

            <div class="craft-step-card about-story-reveal">
              <div class="pepite-number-badge">04</div>
              <h4 style="font-family: var(--font-serif); font-size: 1.25rem; margin: 0.4rem 0 0.65rem; color: var(--color-deep-heritage-brown);">Material Selection</h4>
              <p style="font-size: 0.86rem; color: var(--color-stone-muted); line-height: 1.7;">Certified 92.5% sterling silver and carefully chosen stones, picked for quality, comfort and lasting shine.</p>
            </div>

            <div class="craft-step-card about-story-reveal">
              <div class="pepite-number-badge">05</div>
              <h4 style="font-family: var(--font-serif); font-size: 1.25rem; margin: 0.4rem 0 0.65rem; color: var(--color-deep-heritage-brown);">Metal Preparation</h4>
              <p style="font-size: 0.86rem; color: var(--color-stone-muted); line-height: 1.7;">Silver is alloyed and melted to the right purity, then prepared for casting and shaping.</p>
            </div>

            <div class="craft-step-card about-story-reveal">
              <div class="pepite-number-badge">06</div>
              <h4 style="font-family: var(--font-serif); font-size: 1.25rem; margin: 0.4rem 0 0.65rem; color: var(--color-deep-heritage-brown);">Forming & Shaping</h4>
              <p style="font-size: 0.86rem; color: var(--color-stone-muted); line-height: 1.7;">Casting, hammering and hand fabrication give each piece its final form and clean, modern lines.</p>
            </div>

            <div class="craft-step-card about-story-reveal">
              <div class="pepite-number-badge">07</div>
              <h4 style="font-family: var(--font-serif); font-size: 1.25rem; margin: 0.4rem 0 0.65rem; color: var(--color-deep-heritage-brown);">Stone Preparation & Setting</h4>
              <p style="font-size: 0.86rem; color: var(--color-stone-muted); line-height: 1.7;">Stone grading, bezel and prong setting, pavé placement, and secure gemstone mounting under microscope magnification.</p>
            </div>

            <div class="craft-step-card about-story-reveal">
              <div class="pepite-number-badge">08</div>
              <h4 style="font-family: var(--font-serif); font-size: 1.25rem; margin: 0.4rem 0 0.65rem; color: var(--color-deep-heritage-brown);">Polishing & Finishing</h4>
              <p style="font-size: 0.86rem; color: var(--color-stone-muted); line-height: 1.7;">Hand polishing and an anti-tarnish rhodium finish for a bright shine that resists tarnish.</p>
            </div>

            <div class="craft-step-card about-story-reveal">
              <div class="pepite-number-badge">09</div>
              <h4 style="font-family: var(--font-serif); font-size: 1.25rem; margin: 0.4rem 0 0.65rem; color: var(--color-deep-heritage-brown);">Quality Inspection</h4>
              <p style="font-size: 0.86rem; color: var(--color-stone-muted); line-height: 1.7;">Purity and size checks, a detailed quality checklist and BIS 925 hallmarking before any piece leaves the studio.</p>
            </div>

            <div class="craft-step-card about-story-reveal">
              <div class="pepite-number-badge">10</div>
              <h4 style="font-family: var(--font-serif); font-size: 1.25rem; margin: 0.4rem 0 0.65rem; color: var(--color-deep-heritage-brown);">Final Presentation</h4>
              <p style="font-size: 0.86rem; color: var(--color-stone-muted); line-height: 1.7;">A final clean, premium gift-ready packaging and insured delivery across India.</p>
            </div>
          </div>

          <div style="text-align: center; margin-top: 3.5rem;">
            <a href="#collections/all" class="btn-primary" style="margin-right: 1rem;">Explore the Collection ↗</a>
          </div>
        </div>
      </section>
    `;
  }

  // ==================== GLOBAL PUBLIC API ====================
  window.HJ = {
    navigate: function (route) { navigate(route); },

    addToCart: function (productId, qty = 1, e, size) {
      if (e) e.stopPropagation();
      const prod = state.products.find(p => p.id === productId);
      if (!prod) return;
      const existing = state.cart.find(item => item.id === productId);
      if (existing) {
        existing.quantity += qty;
        if (size) existing.size = size; // one line per piece: the latest ring size picked wins
      } else {
        state.cart.push({
          id: prod.id,
          name: prod.name,
          price: prod.price,
          image: prod.image,
          handle: prod.handle,
          metal: String(prod.metal || '').split(' (')[0],
          quantity: qty,
          ...(size ? { size } : {})
        });
      }
      saveCart();
      // The tapped "Add to Bag" button briefly turns into a tick
      const btn = e && e.currentTarget && e.currentTarget.classList && (e.currentTarget.classList.contains('card-add-btn') || e.currentTarget.classList.contains('pdp-add')) ? e.currentTarget : null;
      if (btn && !btn.dataset.label) {
        btn.dataset.label = btn.textContent;
        btn.textContent = 'Added ✓';
        btn.classList.add('is-added');
        setTimeout(() => { btn.textContent = btn.dataset.label; btn.classList.remove('is-added'); delete btn.dataset.label; }, 1600);
      }
      window.HJ.openCart();
      // Toast notification
      if (window.HJ_MOTION_DS) {
        window.HJ_MOTION_DS.showAddedToast(prod.name);
      }
    },

    addToBag: function (productId, qty = 1, e) {
      return window.HJ.addToCart(productId, qty, e);
    },

    updateCartQty: function (productId, delta) {
      const item = state.cart.find(i => i.id === productId);
      if (!item) return;
      item.quantity += delta;
      if (item.quantity <= 0) {
        state.cart = state.cart.filter(i => i.id !== productId);
      }
      saveCart();
    },

    removeFromCart: function (productId) {
      state.cart = state.cart.filter(i => i.id !== productId);
      saveCart();
    },

    openCart: function () {
      const drawer = document.getElementById('cart-drawer');
      const backdrop = document.getElementById('drawer-backdrop');
      if (drawer && backdrop) {
        drawer.classList.add('active');
        backdrop.classList.add('active');
      }
      renderCartDrawer();
    },

    closeCart: function () {
      document.querySelectorAll('.slide-drawer').forEach(d => d.classList.remove('active'));
      const backdrop = document.getElementById('drawer-backdrop');
      if (backdrop) backdrop.classList.remove('active');
    },

    openSearch: function () {
      const searchDrawer = document.getElementById('search-drawer');
      const backdrop = document.getElementById('drawer-backdrop');
      if (searchDrawer && backdrop) {
        searchDrawer.classList.add('active');
        backdrop.classList.add('active');
        setTimeout(() => {
          const input = document.getElementById('live-search-input');
          if (input) input.focus();
        }, 100);
      }
    },

    openMobileMenu: function () {
      const menuDrawer = document.getElementById('mobile-menu-drawer');
      const backdrop = document.getElementById('drawer-backdrop');
      if (menuDrawer && backdrop) {
        menuDrawer.classList.add('active');
        backdrop.classList.add('active');
      }
    },

    reviewsIndex: 0,
    reviewsInterval: null,

    slideReviews: function (dir) {
      const track = document.getElementById('reviews-slider-track');
      if (!track) return;
      const cards = track.querySelectorAll('.review-slide-card');
      if (cards.length === 0) return;

      const card = cards[0];
      const cardWidth = card.offsetWidth + 24; // 24px gap
      const visibleCount = window.innerWidth < 640 ? 1 : (window.innerWidth < 992 ? 2 : 3);
      const maxIndex = Math.max(0, cards.length - visibleCount);

      let targetIndex = (window.HJ.reviewsIndex || 0) + dir;
      if (targetIndex > maxIndex) {
        targetIndex = 0; // Seamless loop back to start
      } else if (targetIndex < 0) {
        targetIndex = maxIndex;
      }

      window.HJ.reviewsIndex = targetIndex;
      track.style.transition = 'transform 0.45s cubic-bezier(0.16, 1, 0.3, 1)';
      track.style.transform = `translateX(-${window.HJ.reviewsIndex * cardWidth}px)`;

      // Update dots
      const dots = document.querySelectorAll('.review-dot');
      dots.forEach((d, i) => {
        d.classList.toggle('active', i === window.HJ.reviewsIndex);
      });
    },

    initReviewsSlider: function () {
      const track = document.getElementById('reviews-slider-track');
      const dotsContainer = document.getElementById('reviews-dots');
      if (!track) return;

      window.HJ.reviewsIndex = 0;
      track.style.transform = 'translateX(0px)';

      const cards = track.querySelectorAll('.review-slide-card');
      if (cards.length === 0) return;

      const visibleCount = window.innerWidth < 640 ? 1 : (window.innerWidth < 992 ? 2 : 3);
      const totalSteps = Math.max(1, cards.length - visibleCount + 1);

      if (dotsContainer) {
        dotsContainer.innerHTML = '';
        for (let i = 0; i < totalSteps; i++) {
          const dot = document.createElement('div');
          dot.className = `review-dot ${i === 0 ? 'active' : ''}`;
          dot.setAttribute('aria-label', `Go to review slide ${i + 1}`);
          dot.onclick = () => {
            window.HJ.reviewsIndex = i;
            const cardWidth = cards[0].offsetWidth + 24;
            track.style.transition = 'transform 0.45s cubic-bezier(0.16, 1, 0.3, 1)';
            track.style.transform = `translateX(-${i * cardWidth}px)`;
            document.querySelectorAll('.review-dot').forEach((d, idx) => d.classList.toggle('active', idx === i));
          };
          dotsContainer.appendChild(dot);
        }
      }

      // Touch & Mouse Dragging for mobile and desktop
      let startX = 0;
      let currentX = 0;
      let isDragging = false;

      track.onmousedown = e => {
        isDragging = true;
        startX = e.clientX;
        track.style.transition = 'none';
      };

      window.onmousemove = e => {
        if (!isDragging) return;
        currentX = e.clientX;
      };

      window.onmouseup = () => {
        if (!isDragging) return;
        isDragging = false;
        track.style.transition = 'transform 0.45s cubic-bezier(0.16, 1, 0.3, 1)';
        const diff = startX - currentX;
        if (diff > 40) window.HJ.slideReviews(1);
        else if (diff < -40) window.HJ.slideReviews(-1);
      };

      // Touch events for mobile
      track.ontouchstart = e => {
        startX = e.touches[0].clientX;
      };

      track.ontouchend = e => {
        const endX = e.changedTouches[0].clientX;
        const diff = startX - endX;
        if (diff > 35) window.HJ.slideReviews(1);
        else if (diff < -35) window.HJ.slideReviews(-1);
      };

      // Auto glide every 4.5 seconds with pause on hover
      if (window.HJ.reviewsInterval) clearInterval(window.HJ.reviewsInterval);
      window.HJ.reviewsInterval = setInterval(() => {
        const container = document.getElementById('reviews-slider-container');
        if (container && !container.matches(':hover')) {
          window.HJ.slideReviews(1);
        }
      }, 4500);

      // Re-sync on window resize
      if (!window.HJ._reviewsResizeBound) {
        window.HJ._reviewsResizeBound = true;
        let resizeTimer = null;
        window.addEventListener('resize', () => {
          clearTimeout(resizeTimer);
          resizeTimer = setTimeout(() => {
            if (document.getElementById('reviews-slider-track')) {
              window.HJ.initReviewsSlider();
            }
          }, 150);
        });
      }
    },

    closeMobileMenu: function () {
      window.HJ.closeCart();
    },

    openPincodeModal: function () {
      const modal = document.getElementById('pincode-modal');
      if (modal) modal.style.display = 'flex';
    },

    saveModalPincode: function () {
      const input = document.getElementById('modal-pincode-input');
      if (input && /^\d{6}$/.test(input.value.trim())) {
        state.deliveryPincode = input.value.trim();
        localStorage.setItem('hj_pincode', state.deliveryPincode);
        updateBadges();
        document.getElementById('pincode-modal').style.display = 'none';
        window.HJ.notify(`Pincode updated to ${state.deliveryPincode}.`);
      } else {
        window.HJ.notify('Please enter a valid 6-digit Indian PIN code.');
      }
    },

    toggleWishlist: function (productId, e) {
      if (e) e.stopPropagation();
      const idx = state.wishlist.indexOf(productId);
      if (idx === -1) {
        state.wishlist.push(productId);
      } else {
        state.wishlist.splice(idx, 1);
      }
      saveWishlist();
      handleRoute();
    },

    checkPincode: function () {
      const input = document.getElementById('pdp-pincode-input');
      const status = document.getElementById('pincode-status');
      if (!input || !status) return;
      const code = input.value.trim();
      if (/^\d{6}$/.test(code)) {
        state.deliveryPincode = code;
        localStorage.setItem('hj_pincode', code);
        updateBadges();
        status.innerHTML = status.dataset.mto ? `✓ Made to order: ready in 15–21 days, then insured delivery to PIN <strong>${code}</strong> in 2–4 business days.` : `✓ Insured courier transit available to PIN <strong>${code}</strong> in 2 - 4 business days.`;
        status.style.color = '#2E7D32';
      } else {
        status.textContent = 'Please enter a valid 6-digit PIN code.';
        status.style.color = '#B22222';
      }
    },

    buyNow: function (productId, qty = 1, size) {
      window.HJ.addToCart(productId, qty, null, size);
      window.HJ.closeCart();
      window.HJ.navigate('checkout');
    },

    selectPaymentMethod: function (method, el) {
      document.querySelectorAll('.payment-method-card').forEach(c => {
        c.classList.remove('selected');
        const details = c.querySelector('.payment-method-details');
        if (details) details.style.display = 'none';
      });
      if (el) {
        el.classList.add('selected');
        const details = el.querySelector('.payment-method-details');
        if (details) details.style.display = 'block';
        const radio = el.querySelector('input[type="radio"]');
        if (radio) radio.checked = true;
      }
    },

    applyCoupon: function (code) {
      if (!code) return;
      const clean = code.trim().toUpperCase();
      // The server owns the coupon list (data/coupons.json) and prices the order, so ask it instead of a list kept here
      fetch(API_BASE + '/api/cart/validate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: state.cart, couponCode: clean }) })
        .then((r) => r.json())
        .then((d) => {
          if (!d.success || d.appliedCoupon !== clean) { window.HJ.notify(`Code ${clean} is not valid.`); return; }
          state.appliedCoupon = clean;
          state.discountAmount = d.discount;
          window.HJ.notify(`Code ${clean} applied: ${formatPrice(d.discount)} off.`);
          renderCheckoutPage(document.getElementById('app-view'));
        })
        .catch(() => window.HJ.notify('Could not check the code right now. Please try again.'));
    },

    processOrder: async function (e) {
      e.preventDefault();
      const form = e.target;
      const formData = new FormData(form);
      const customer = { fullName: formData.get('fullName'), email: formData.get('email'), phone: formData.get('phone') };
      const shippingAddress = { address: formData.get('address'), city: formData.get('city'), pincode: formData.get('pincode'), state: formData.get('state') };
      const paymentMethod = formData.get('payment_method') || 'razorpay';

      const submitBtn = form.querySelector('button[type="submit"]') || form.querySelector('.btn-gold');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = 'Securing Acquisition Protocol...';
      }

      try {
        // 1. Create server-side payment order
        const createRes = await fetch(API_BASE + '/api/payment/create-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customer,
            shippingAddress,
            items: state.cart,
            couponCode: state.appliedCoupon
          })
        });

        if (!createRes.ok) {
          const errData = await createRes.json();
          throw new Error(errData.error || 'Failed to initialize payment gateway.');
        }

        const paymentData = await createRes.json();

        // 2. If Razorpay SDK is loaded, launch Razorpay Checkout Modal
        // the payment script is loaded only here, so it never slows the page load
        if (paymentMethod === 'razorpay' && !window.Razorpay) await new Promise((done) => { const s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js'; s.onload = s.onerror = done; document.head.appendChild(s); });
        if (paymentMethod === 'razorpay' && window.Razorpay && paymentData.keyId) {
          const options = {
            key: paymentData.keyId,
            amount: paymentData.amountInPaise,
            currency: paymentData.currency || 'INR',
            name: 'House of Jewelux',
            description: `Acquisition ${paymentData.internalOrderId}`,
            image: 'https://houseofjewelux.com/brand-identity/house_of_jewelux_horizontal_logo.png',
            order_id: paymentData.razorpayOrderId,
            prefill: {
              name: customer.fullName,
              email: customer.email,
              contact: customer.phone
            },
            notes: {
              internalOrderId: paymentData.internalOrderId,
              atelier: 'Jaipur High Jewellery'
            },
            theme: {
              color: '#1C1417'
            },
            handler: async function (response) {
              // 3. Verify Payment Signature Server-Side
              try {
                const verifyRes = await fetch(API_BASE + '/api/payment/verify', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    razorpay_order_id: response.razorpay_order_id,
                    razorpay_payment_id: response.razorpay_payment_id,
                    razorpay_signature: response.razorpay_signature,
                    internalOrderId: paymentData.internalOrderId,
                    customer,
                    shippingAddress,
                    items: paymentData.items,
                    pricing: paymentData.pricing
                  })
                });

                const verifyData = await verifyRes.json();
                if (verifyData.success) {
                  state.cart = [];
                  saveCart();
                  window.HJ.renderOrderSuccessScreen(verifyData.order || {
                    orderId: paymentData.internalOrderId,
                    orderStatus: 'Confirmed by Jaipur Atelier',
                    trackingNumber: verifyData.trackingNumber,
                    customer
                  });
                } else {
                  window.HJ.notify(verifyData.error || 'Payment verification failed. Please contact concierge.');
                  if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = 'Complete Acquisition & Pay';
                  }
                }
              } catch (err) {
                window.HJ.notify(`Payment verification error: ${err.message}`);
                if (submitBtn) {
                  submitBtn.disabled = false;
                  submitBtn.innerHTML = 'Complete Acquisition & Pay';
                }
              }
            },
            modal: {
              ondismiss: function () {
                if (submitBtn) {
                  submitBtn.disabled = false;
                  submitBtn.innerHTML = 'Complete Acquisition & Pay';
                }
              }
            }
          };

          const rzp = new window.Razorpay(options);
          rzp.on('payment.failed', function (response) {
            window.HJ.notify(`Payment could not be completed: ${response.error.description}`);
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.innerHTML = 'Complete Acquisition & Pay';
            }
          });
          rzp.open();
          return;
        }

        // Direct bank transfer or test mode fallback
        const orderRes = await fetch(API_BASE + '/api/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customer,
            shippingAddress,
            items: state.cart,
            paymentMethod,
            couponCode: state.appliedCoupon
          })
        });

        if (orderRes.ok) {
          const orderData = await orderRes.json();
          state.cart = [];
          saveCart();
          window.HJ.renderOrderSuccessScreen(orderData.order);
        } else {
          const errData = await orderRes.json();
          window.HJ.notify(errData.error || 'Unable to confirm order.');
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = 'Complete Acquisition & Pay';
          }
        }
      } catch (err) {
        window.HJ.notify(err.message || 'Error communicating with Atelier server.');
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = 'Complete Acquisition & Pay';
        }
      }
    },

    renderOrderSuccessScreen: function (order) {
      order = order || {};
      showThanks('order', { ref: order.orderId, name: order.customer && (order.customer.fullName || order.customer.name), email: order.customer && order.customer.email, payment: order.paymentStatus });
    },

    liveSearch: function (query) {
      const resultsContainer = document.getElementById('search-live-results');
      if (!resultsContainer) return;
      const q = (query || '').trim().toLowerCase();
      if (q.length < 2) {
        resultsContainer.innerHTML = '<p style="color: var(--color-taupe); text-align: center; padding: 2rem;">Type at least 2 letters to search...</p>';
        return;
      }
      // Results follow the store you are in (Silver or Gold); one tap searches every store
      const storeNow = state.searchAllStores ? '' : document.body.dataset.store;
      const inStore = storeNow === 'gold' ? isSolidGold : storeNow === 'silver' ? isSilver : () => true;
      const found = state.products.filter(p => wordMatch([p.name, p.category, p.metal, p.stone].join(' '), q));
      const matches = found.filter(inStore).slice(0, 6);
      const scope = storeNow ? `<p style="font-size: 0.78rem; color: var(--color-taupe); margin: 0 0 0.5rem;">Searching ${storeNow === 'gold' ? 'Gold' : 'Silver'} · <button type="button" style="background: none; border: 0; padding: 0; color: inherit; text-decoration: underline; cursor: pointer;" onclick="window.HJ.searchAllStores()">search all stores (${found.length})</button></p>` : '';
      // Like GIVA's suggest box: matching collections first, then pieces, then a link to the full results page
      const cols = state.categories.filter(c => wordMatch(c.name || '', q)).slice(0, 4);
      const colHtml = cols.length ? `<div style="display: flex; flex-wrap: wrap; gap: 0.4rem; margin: 0 0 0.5rem;">${cols.map(c => `<a href="#collections/${c.id}" onclick="window.HJ.closeCart()" class="payment-pill-badge">${c.name}</a>`).join('')}</div>` : '';
      const allLink = found.length ? `<a href="#search/${encodeURIComponent(q)}" onclick="window.HJ.closeCart()" style="display: block; text-align: center; padding: 0.9rem 0; font-size: 0.8rem; font-weight: 600; text-decoration: underline;">View all ${found.length} results</a>` : '';
      resultsContainer.innerHTML = scope + colHtml + (matches.length ? '' : '<p style="color: var(--color-taupe); text-align: center; padding: 1.5rem;">No pieces found here.</p>') + matches.map(p => `
        <div style="display: flex; gap: 1rem; align-items: center; padding: 0.75rem 0; border-bottom: 1px solid var(--color-border-light);">
          <img src="${p.image}" alt="${p.name}" style="width: 50px; height: 50px; border-radius: 4px; object-fit: cover;" />
          <div style="flex-grow: 1;">
            <a href="/products/${p.handle || p.id}/" onclick="window.HJ.closeCart()" style="font-size: 0.85rem; font-weight: 600;">${p.name}</a>
            <div style="font-size: 0.75rem; color: var(--color-taupe);">${formatPrice(p.price)}</div>
          </div>
          <button class="btn-primary" style="padding: 0.35rem 0.75rem; font-size: 0.7rem;" onclick="window.HJ.addToCart('${p.id}', 1)">Add</button>
        </div>
      `).join('') + allLink;
    },

    searchAllStores: function () { state.searchAllStores = true; window.HJ.liveSearch((document.getElementById('live-search-input') || {}).value); state.searchAllStores = false; },
    setSort: function (val) { state.activeFilters.sort = val; handleRoute(); },
    setPriceRange: function (min, max) { state.activeFilters.minPrice = min; state.activeFilters.maxPrice = max; handleRoute(); },
    toggleMetalFilter: function (metal, isChecked) { state.activeFilters.metal = isChecked ? metal : ''; handleRoute(); },
    setStoreFilter: function (key, val) {
      const sheetOpen = Boolean((document.getElementById('lx-filter-sheet') || {}).open); // keep the phone filter sheet open while choosing
      state.storeFilters[key] = val; const y = window.scrollY; handleRoute(); window.scrollTo(0, y);
      if (sheetOpen) window.HJ.toggleFilterSheet(true);
    },
    // Phone filter bottom sheet (a native <dialog>: focus stays inside, Esc closes it)
    toggleFilterSheet: function (open) {
      const d = document.getElementById('lx-filter-sheet');
      if (!d || !d.showModal) return;
      if (open && !d.open) d.showModal(); else if (!open && d.open) d.close();
    },
    clearStoreFilters: function () { state.storeFilters = { finish: '', price: '', stone: '', tag: '', sort: 'featured' }; handleRoute(); },
    clearFilters: function () { state.activeFilters = { category: 'all', metal: '', minPrice: 0, maxPrice: 200000, sort: 'popular' }; handleRoute(); },

    subscribeNewsletter: async function (e) {
      if (e) e.preventDefault();
      const form = e.target;
      const input = form.querySelector('input[type="email"]');
      const feedback = document.getElementById('newsletter-feedback') || form.querySelector('.newsletter-feedback');
      if (!input || !input.value.trim()) return;
      const email = input.value.trim();

      // Email validation regex
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        if (feedback) {
          feedback.innerHTML = '<span style="color: #ef4444; font-size: 0.85rem;">Please enter a valid email address.</span>';
          feedback.style.display = 'block';
        } else {
          window.HJ.notify('Please enter a valid email address.');
        }
        return;
      }

      try {
        const res = await fetch(API_BASE + '/api/newsletter', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email })
        });
        const data = await res.json();
        if (data.success) {
          input.value = '';
          if (feedback) {
            feedback.innerHTML = '<span style="color: #2E7D32; font-weight: 600; font-size: 0.85rem;">✦ Welcome to the House of Jewelux Atelier Circle! Use privilege code <strong>FIRSTLUX</strong> for 10% off your first acquisition.</span>';
            feedback.style.display = 'block';
          } else {
            window.HJ.notify(data.message || 'Welcome to the House of Jewelux Atelier Circle! Privilege code FIRSTLUX active.');
          }
        }
      } catch (err) {
        // Fallback for static hosting
        const subscribers = JSON.parse(localStorage.getItem('hj_subscribers') || '[]');
        if (!subscribers.includes(email.toLowerCase())) {
          subscribers.push(email.toLowerCase());
          localStorage.setItem('hj_subscribers', JSON.stringify(subscribers));
        }
        input.value = '';
        if (feedback) {
          feedback.innerHTML = '<span style="color: #2E7D32; font-weight: 600; font-size: 0.85rem;">✦ Welcome to the House of Jewelux Atelier Circle! Use privilege code <strong>FIRSTLUX</strong> for 10% off your first acquisition.</span>';
          feedback.style.display = 'block';
        } else {
          window.HJ.notify('Welcome to the House of Jewelux Atelier Circle! Privilege code FIRSTLUX active.');
        }
      }
    },

    toggleEditorMode: function (forceState) {
      const isCurrentlyActive = document.body.classList.contains('hj-editor-active');
      const shouldActivate = forceState !== undefined ? forceState : !isCurrentlyActive;

      if (shouldActivate) {
        document.body.classList.add('hj-editor-active');
        sessionStorage.setItem('hj_editor_active', 'true');

        const editables = document.querySelectorAll(
          'h1, h2, h3, h4, .section-title, .section-pretitle, .hero-title, .hero-subtitle, .product-card-title, .price, .trust-item-title, .trust-item-desc, .editorial-content p, .step-title, .step-desc, .category-circle-label, .material-pillar-title, .material-pillar-desc'
        );
        editables.forEach(el => {
          el.setAttribute('contenteditable', 'true');
          el.setAttribute('spellcheck', 'false');
        });

        if (!document.getElementById('hj-editor-floating-bar')) {
          const bar = document.createElement('div');
          bar.id = 'hj-editor-floating-bar';
          bar.className = 'hj-editor-floating-bar';
          bar.innerHTML = `
            <span class="editor-badge">✦ ATELIER LIVE EDITOR</span>
            <span>Click any text, title or price to edit directly</span>
            <button onclick="window.HJ.saveEditorEdits()" class="hj-editor-btn-save">💾 Save Edits</button>
            <button onclick="window.HJ.resetEditorEdits()" class="hj-editor-btn-reset">↺ Reset</button>
            <a href="/admin.html" class="hj-editor-btn-admin">👑 Admin Portal</a>
            <button onclick="window.HJ.toggleEditorMode(false)" class="hj-editor-btn-close" title="Exit Editor">✕</button>
          `;
          document.body.appendChild(bar);
        }
      } else {
        document.body.classList.remove('hj-editor-active');
        sessionStorage.removeItem('hj_editor_active');
        document.querySelectorAll('[contenteditable="true"]').forEach(el => {
          el.removeAttribute('contenteditable');
        });
        const bar = document.getElementById('hj-editor-floating-bar');
        if (bar) bar.remove();
        if (window.location.hash === '#edit' || window.location.hash === '#editor') {
          window.location.hash = '#home';
        }
      }
    },

    saveEditorEdits: function () {
      const edits = {};
      document.querySelectorAll('[contenteditable="true"]').forEach((el, index) => {
        const id = el.id || el.className + '_' + index;
        edits[id] = el.innerHTML;
      });
      localStorage.setItem('hj_saved_editor_edits', JSON.stringify(edits));
      window.HJ.notify('✓ Live website edits saved successfully to this browser session!');
    },

    resetEditorEdits: function () {
      if (confirm('Are you sure you want to restore original default texts?')) {
        localStorage.removeItem('hj_saved_editor_edits');
        window.location.reload();
      }
    },

    get products() {
      return state.products;
    },

    get categories() {
      return state.categories;
    },

    get state() {
      return state;
    },

    filterHomeProducts: function (material, btn) {
      document.querySelectorAll('.material-filter-btn').forEach(b => b.classList.remove('active'));
      if (btn) btn.classList.add('active');
      const grid = document.getElementById('home-featured-products-grid');
      if (!grid) return;
      let filtered = state.products || [];
      if (material && material !== 'all') {
        const mat = material.toLowerCase();
        filtered = filtered.filter(p => {
          const pMat = (p.primaryMaterial || '').toLowerCase();
          const pMetal = (p.metal || '').toLowerCase();
          const pStone = (p.stone || '').toLowerCase();
          const mats = Array.isArray(p.materials) ? p.materials.map(m => m.toLowerCase()) : [];
          if (mat === 'gold') return p.isGold || pMetal.includes('gold') || pMat === 'gold' || mats.includes('gold');
          if (mat === 'silver') return pMetal.includes('silver') || pMat === 'silver' || mats.includes('silver');
          if (mat === 'diamond') return pStone.includes('diamond') || pMat === 'diamond' || mats.includes('diamond');
          if (mat === 'gemstone') return pStone.includes('emerald') || pStone.includes('ruby') || pStone.includes('sapphire') || pMat === 'gemstone' || mats.includes('gemstone');
          return false;
        });
      }
      const display = filtered.slice(0, 8);
      grid.innerHTML = display.length > 0
        ? display.map(renderProductCard).join('')
        : `<div style="grid-column: 1 / -1; padding: 3rem; text-align: center; color: var(--color-stone-muted);">No creations found for this selection.</div>`;
    },

    setAuthMode: function (mode) {
      authMode = mode;
      const box = document.getElementById('hj-auth-box');
      if (box) box.innerHTML = authBoxHtml();
      mountGoogleButtons();
    },

    authRequest: async function (path, body, form) {
      const msg = form && form.querySelector('#hj-auth-msg');
      const btn = form && form.querySelector('button[type="submit"]');
      if (msg) msg.textContent = '';
      if (btn) btn.disabled = true;
      try {
        const res = await fetch(API_BASE + '/api/auth/' + path, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
        let data = {};
        try { data = await res.json(); } catch (err) { /* not JSON: handled below */ }
        if (!res.ok || !data.success) throw new Error(data.error || 'Sign-in is not available right now. Please try again.');
        return data;
      } catch (err) {
        const text = err instanceof TypeError ? 'Could not reach our server. Please check your connection and try again.' : err.message;
        if (msg) msg.textContent = text; else window.HJ.showToast(text.replace(/</g, '&lt;'));
        return null;
      } finally {
        if (btn) btn.disabled = false;
      }
    },

    startSession: function (data) {
      localStorage.setItem('hj_token', data.token);
      state.customer = data.customer;
      localStorage.setItem('hj_customer', JSON.stringify(data.customer));
      authMode = 'login';
      googleSetup = null;
      const modal = document.getElementById('patron-login-modal');
      if (modal) modal.style.display = 'none';
      window.HJ.showToast('Welcome, ' + String(data.customer.name || '').replace(/[&<>"']/g, '') + ' ✦');
      handleRoute();
    },

    googleNotReady: function () {
      window.HJ.showToast('Google sign-in is being set up. Please continue with your email for now.');
    },

    handleLogin: async function (e) {
      if (e) e.preventDefault();
      const form = e.target;
      const pw = form.querySelector('.hj-auth-pw');
      if (pw && pw.hidden) { pw.hidden = false; pw.querySelector('input').required = true; pw.querySelector('input').focus(); return; }
      const f = new FormData(form);
      const data = await window.HJ.authRequest('login', { email: f.get('email'), password: f.get('password') }, form);
      if (data) window.HJ.startSession(data);
    },

    handleRegister: async function (e) {
      if (e) e.preventDefault();
      const form = e.target;
      const f = new FormData(form);
      const data = await window.HJ.authRequest('register', { name: f.get('name'), email: f.get('email'), phone: f.get('phone'), password: f.get('password') }, form);
      if (data) window.HJ.startSession(data);
    },

    handleGoogleCredential: async function (response) {
      const data = await window.HJ.authRequest('google', { credential: response && response.credential });
      if (!data) return;
      if (!data.needsPassword) { window.HJ.startSession(data); return; }
      googleSetup = data;
      authMode = 'password';
      const modal = document.getElementById('patron-login-modal');
      if (modal) modal.style.display = 'none';
      if (location.hash === '#account') window.HJ.setAuthMode('password'); else location.hash = '#account';
    },

    handleGooglePassword: async function (e) {
      if (e) e.preventDefault();
      const form = e.target;
      const f = new FormData(form);
      const msg = form.querySelector('#hj-auth-msg');
      if (f.get('password') !== f.get('confirm')) { if (msg) msg.textContent = 'The two passwords do not match.'; return; }
      const data = await window.HJ.authRequest('google/password', { setupToken: googleSetup && googleSetup.setupToken, password: f.get('password') }, form);
      if (data) window.HJ.startSession(data);
    },

    handleLogout: function () {
      window.HJ.logout();
    },

    // shortcut: addresses live on this device only, move to the customer record once the API has customer sessions
    addAddress: function (e) {
      e.preventDefault();
      const f = new FormData(e.target);
      const list = JSON.parse(localStorage.getItem('hj_addresses') || '[]');
      list.push({ line: String(f.get('line')).trim(), city: String(f.get('city')).trim(), pincode: String(f.get('pincode')).trim() });
      localStorage.setItem('hj_addresses', JSON.stringify(list));
      handleRoute();
    },
    removeAddress: function (i) {
      const list = JSON.parse(localStorage.getItem('hj_addresses') || '[]');
      list.splice(i, 1);
      localStorage.setItem('hj_addresses', JSON.stringify(list));
      handleRoute();
    },

    openAppointmentModal: function (interests) {
      const modal = document.getElementById('appointment-modal');
      if (modal) {
        modal.style.display = 'flex';
        if (interests) {
          const notes = document.getElementById('apt-notes');
          if (notes) notes.value = interests;
        }
      }
    },

    closeAppointmentModal: function () {
      const modal = document.getElementById('appointment-modal');
      if (modal) modal.style.display = 'none';
    },

    submitAppointment: async function (e) {
      if (e) e.preventDefault();
      const form = e ? e.target : document.getElementById('appointment-form');
      const nameInput = (form && (form.querySelector('#apt-name') || form.querySelector('#apt-inline-name'))) || document.getElementById('apt-name') || document.getElementById('apt-inline-name');
      const phoneInput = (form && (form.querySelector('#apt-phone') || form.querySelector('#apt-inline-phone'))) || document.getElementById('apt-phone') || document.getElementById('apt-inline-phone');
      const emailInput = (form && (form.querySelector('#apt-email') || form.querySelector('#apt-inline-email'))) || document.getElementById('apt-email') || document.getElementById('apt-inline-email');
      const dateInput = (form && form.querySelector('#apt-date')) || document.getElementById('apt-date');
      const timeInput = (form && form.querySelector('#apt-time')) || document.getElementById('apt-time');
      const typeInput = (form && (form.querySelector('#apt-type') || form.querySelector('#apt-inline-type'))) || document.getElementById('apt-type') || document.getElementById('apt-inline-type');
      const notesInput = (form && form.querySelector('#apt-notes')) || document.getElementById('apt-notes');

      const payload = {
        fullName: nameInput ? nameInput.value.trim() : 'Honored Client',
        phone: phoneInput ? phoneInput.value.trim() : '',
        email: emailInput ? emailInput.value.trim() : '',
        appointmentDate: (dateInput && dateInput.value) ? dateInput.value : 'Coordinated via WhatsApp',
        preferredTime: (timeInput && timeInput.value) ? timeInput.value : 'Coordinated via WhatsApp',
        consultationType: typeInput ? typeInput.value : 'Private Jaipur Atelier Experience',
        notes: notesInput ? notesInput.value.trim() : ''
      };

      if (!payload.fullName || !payload.phone) {
        window.HJ.notify('Please enter your full name and phone number.');
        return;
      }

      let apptId = `HJ-APT-${Math.floor(100000 + Math.random() * 900000)}`;
      try {
        const res = await fetch(API_BASE + '/api/appointments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (res.ok) {
          const data = await res.json();
          if (data && data.success && data.appointmentId) {
            apptId = data.appointmentId;
          }
        }
      } catch (err) {
        console.warn('API appointments offline, saving to local storage', err);
      }

      // Store in localStorage for client reference
      const existing = JSON.parse(localStorage.getItem('hj_appointments') || '[]');
      existing.unshift({ appointmentId: apptId, ...payload, createdAt: new Date().toISOString() });
      localStorage.setItem('hj_appointments', JSON.stringify(existing));

      showThanks('consultation', { ref: apptId, name: payload.fullName, phone: payload.phone });
      window.HJ.closeAppointmentModal();
      if (form) form.reset();
    },

    openClientLoginPopup: function () {
      const modal = document.getElementById('patron-login-modal');
      if (modal) modal.style.display = 'flex';
      mountGoogleButtons();
    },

    closeClientLoginPopup: function () {
      const modal = document.getElementById('patron-login-modal');
      if (modal) modal.style.display = 'none';
      sessionStorage.setItem('hj_login_dismissed', '1'); localStorage.setItem('hj_login_dismissed_at', String(Date.now()));
    },

    // Backward-compatible aliases
    openPatronLoginPopup: function () { window.HJ.openClientLoginPopup(); },
    closePatronLoginPopup: function () { window.HJ.closeClientLoginPopup(); },

    // Messages for the shopper (replaces the browser's alert box); text only, never HTML
    notify: function (text) {
      window.HJ.showToast(String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    },

    showToast: function (message) {
      let toast = document.getElementById('hj-toast-notification');
      if (!toast) {
        toast = document.createElement('div');
        toast.id = 'hj-toast-notification';
        toast.setAttribute('role', 'status'); // read out by screen readers
        toast.style.cssText = 'position: fixed; bottom: 2rem; right: 2rem; background: #1C1417; color: #FFFFFF; padding: 0.9rem 1.6rem; border-radius: 9999px; font-size: 0.85rem; font-weight: 600; box-shadow: 0 10px 30px rgba(0,0,0,0.35); border: 1px solid rgba(184, 151, 88, 0.4); z-index: 9999; display: flex; align-items: center; gap: 0.6rem; transform: translateY(100px); opacity: 0; transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);';
        document.body.appendChild(toast);
      }
      toast.innerHTML = `<span style="color: var(--color-muted-gold); font-size: 1rem;">✦</span> <span>${message}</span>`;
      toast.style.transform = 'translateY(0)';
      toast.style.opacity = '1';
      clearTimeout(window._hjToastTimer);
      window._hjToastTimer = setTimeout(() => {
        toast.style.transform = 'translateY(100px)';
        toast.style.opacity = '0';
      }, Math.max(3500, String(message).length * 60)); // longer messages stay longer
    },

    isLoggedIn: function () {
      return !!state.customer;
    },

    getCustomer: function () {
      return state.customer;
    },

    logout: function () {
      state.customer = null;
      localStorage.removeItem('hj_customer');
      localStorage.removeItem('hj_token');
      const accountDot = document.getElementById('account-logged-in-dot');
      if (accountDot) accountDot.style.display = 'none';
      window.HJ.showToast('You have signed out of your account.');
      handleRoute();
    },

    openTrackOrderModal: function (orderId) {
      const modal = document.getElementById('track-order-modal');
      if (modal) {
        modal.style.display = 'flex';
        if (orderId) {
          const input = document.getElementById('track-input');
          if (input) input.value = orderId;
        }
      }
    },

    closeTrackOrderModal: function () {
      const modal = document.getElementById('track-order-modal');
      if (modal) modal.style.display = 'none';
      const resultBox = document.getElementById('track-result-box');
      if (resultBox) resultBox.style.display = 'none';
    },

    submitTrackOrder: async function (e) {
      if (e) e.preventDefault();
      const input = document.getElementById('track-input');
      const val = input ? input.value.trim() : '';
      if (!val) {
        window.HJ.notify('Please enter your Order ID (e.g. HJ-ORD-2026-7701) or phone number.');
        return;
      }

      const resultBox = document.getElementById('track-result-box');
      if (resultBox) {
        resultBox.style.display = 'block';
        resultBox.innerHTML = '<div style="text-align: center; padding: 2rem; color: var(--color-stone-muted);">✦ Querying Insured Transit Satellite Telemetry...</div>';
      }

      let order = null;
      try {
        const res = await fetch(API_BASE + '/api/orders/track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: val, orderId: val })
        });
        if (res.ok) {
          const data = await res.json();
          if (data && data.success && data.order) {
            order = data.order;
          }
        }
      } catch (err) {
        console.warn('API tracking offline, falling back to local database', err);
      }

      if (!order) {
        // Fallback search in localStorage orders
        const localOrders = JSON.parse(localStorage.getItem('hj_orders') || '[]');
        order = localOrders.find(o => 
          (o.orderId && o.orderId.toLowerCase().includes(val.toLowerCase())) ||
          (o.customer && o.customer.phone && o.customer.phone.includes(val))
        );
      }

      if (!order) {
        // No made-up status: say we could not find it
        if (resultBox) resultBox.innerHTML = '<p style="text-align: center; padding: 1.25rem; color: var(--color-espresso);">We could not find that order. Please check the Order ID, or message us on WhatsApp.</p>';
        return;
      }

      if (resultBox) {
        resultBox.innerHTML = `
          <div style="background: var(--color-champagne-beige); border: 1px solid var(--color-antique-gold); border-radius: var(--radius-sm); padding: 1.5rem; margin-top: 1.25rem;">
            <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(138, 90, 43, 0.2); padding-bottom: 0.85rem; margin-bottom: 1rem;">
              <div>
                <span style="font-size: 0.72rem; text-transform: uppercase; color: var(--color-stone-muted); font-weight: 600;">Consignment Number</span>
                <div style="font-family: var(--font-serif); font-size: 1.2rem; font-weight: 700; color: var(--color-espresso);">${order.orderId}</div>
              </div>
              <span style="background: rgba(46, 125, 50, 0.12); color: #2E7D32; font-weight: 700; font-size: 0.75rem; padding: 0.35rem 0.8rem; border-radius: 9999px;">✦ ${order.orderStatus || 'In Transit'}</span>
            </div>
            <div style="font-size: 0.85rem; color: var(--color-espresso); line-height: 1.6;">
              <div><strong>Waybill / Insured Tracking:</strong> ${order.trackingNumber || 'HJ-TRK-789231IN'}</div>
              <div><strong>Estimated Handover:</strong> ${order.estimatedDelivery || '2 - 4 Business Days'}</div>
              <div><strong>Security Escort:</strong> BIS Certified Insured Transit with GPS Telemetry</div>
            </div>
            <div style="margin-top: 1.25rem; text-align: center;">
              <a href="https://wa.me/916377061020?text=${encodeURIComponent('Hello House of Jewelux, tracking update for ' + order.orderId)}" target="_blank" class="btn-gold" style="padding: 0.6rem 1.4rem; font-size: 0.78rem;">Inquire with Atelier Concierge ↗</a>
            </div>
          </div>
        `;
      }
    }
  };

  // Keyboard shortcut Ctrl+E / Cmd+E to toggle editor mode
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'e') {
      e.preventDefault();
      window.HJ.toggleEditorMode();
    }
  });

  // Auto-restore saved edits if any
  function restoreSavedEdits() {
    const saved = localStorage.getItem('hj_saved_editor_edits');
    if (!saved) return;
    try {
      const edits = JSON.parse(saved);
      document.querySelectorAll('h1, h2, h3, h4, .section-title, .section-pretitle, .hero-title, .hero-subtitle, .product-card-title, .price').forEach((el, index) => {
        const id = el.id || el.className + '_' + index;
        if (edits[id]) {
          el.innerHTML = edits[id];
        }
      });
    } catch(e) {}
  }

  // Login popup: after 40 seconds on the site, once per visit, and not again for 7 days after it was closed
  // A saved login is only trusted with a server token: older device-only logins are dropped
  function refreshCustomer() {
    const token = localStorage.getItem('hj_token');
    if (!token) {
      if (state.customer) { state.customer = null; localStorage.removeItem('hj_customer'); }
      return;
    }
    fetch(API_BASE + '/api/auth/me', { headers: { Authorization: 'Bearer ' + token } })
      .then(r => (r.status === 401 ? { signedOut: true } : r.json()))
      .then(d => {
        if (d.signedOut) { state.customer = null; localStorage.removeItem('hj_customer'); localStorage.removeItem('hj_token'); handleRoute(); return; }
        if (d.success && d.customer) { state.customer = d.customer; localStorage.setItem('hj_customer', JSON.stringify(d.customer)); }
      })
      .catch(() => { /* offline: keep the saved login */ });
  }

  function initPatronLoginTrigger() {
    if (new URLSearchParams(window.location.search).get('nomodal') === '1') return;
    if (state.customer) return;
    const closedAt = Number(localStorage.getItem('hj_login_dismissed_at') || 0);
    if (sessionStorage.getItem('hj_login_dismissed') || Date.now() - closedAt < 7 * 864e5) return;
    setTimeout(() => {
      if (!state.customer && !sessionStorage.getItem('hj_login_dismissed')) {
        window.HJ.openPatronLoginPopup();
      }
    }, 20000);
  }

  // ===== Blog: posts are built from content/blog/*.md by scripts/build_blog.js into data/blog.json =====
  // Pages live at real addresses (/blog/ and /blog/<slug>/), which are copies of index.html with their own SEO tags.
  const BLOG_SITE = 'https://houseofjewelux.com';
  let blogPosts = null;
  async function loadBlog() {
    if (blogPosts) return blogPosts;
    try { const r = await fetch('/data/blog.json', { cache: 'no-cache' }); blogPosts = r.ok ? ((await r.json()).posts || []) : []; } catch (e) { blogPosts = []; }
    return blogPosts;
  }
  const blogDate = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const blogHref = (slug) => '/blog/' + (slug ? slug + '/' : '');
  const blogMeta = (p) => `<div class="blog-meta">${p.authorAvatar ? `<img src="${escHtml(p.authorAvatar)}" alt="" width="28" height="28" loading="lazy">` : ''}<span>${escHtml(p.author)}</span><span aria-hidden="true">·</span><time datetime="${p.date}">${blogDate(p.date)}</time><span aria-hidden="true">·</span><span>${p.readingTime} min read</span></div>`;
  const blogCard = (p, big) => `<article class="blog-card${big ? ' is-featured' : ''}"><a class="blog-card-link" href="${blogHref(p.slug)}">
      <div class="blog-card-img"><img src="${escHtml(p.coverImage)}" alt="${escHtml(p.coverAlt || p.title)}" loading="lazy" decoding="async"></div>
      <div class="blog-card-body">${big ? '<span class="blog-eyebrow">Featured</span>' : ''}<span class="blog-badge">${escHtml(p.category)}</span>
        <${big ? 'h2' : 'h3'} class="blog-card-title">${escHtml(p.title)}</${big ? 'h2' : 'h3'}><p class="blog-card-ex">${escHtml(p.excerpt)}</p>${blogMeta(p)}</div></a></article>`;

  async function renderBlog(container, route) {
    const slug = route === 'blog' ? '' : route.slice(5);
    container.innerHTML = '<section class="container blog-loading" aria-busy="true"><div class="skel"></div></section>';
    const posts = await loadBlog();
    if (getRoute().replace(/\/(index\.html)?$/, '') !== route) return; // the visitor moved on while posts were loading
    if (slug) renderBlogPost(container, posts, slug); else renderBlogList(container, posts);
    applySiteContent();
  }

  function renderBlogList(container, posts) {
    setPageSeo('Blog | House of Jewelux', 'Jewellery care, style guides and stories of Indian craft from the House of Jewelux atelier in Jaipur.');
    const cats = [...new Set(posts.map((p) => p.category))];
    container.innerHTML = `
      <header class="container blog-hero"><p class="blog-eyebrow">The Journal</p><h1 class="blog-h1">Blog</h1>
        <p class="blog-sub">Insights, tips and stories from our Jaipur atelier</p></header>
      <section class="container blog-tools" aria-label="Find articles">
        <label class="blog-search"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M16 16l5 5"/></svg>
          <input type="search" id="blog-q" placeholder="Search articles" aria-label="Search articles by title, summary or tag" autocomplete="off"></label>
        <div class="blog-chips" role="group" aria-label="Filter by category">${['All', ...cats].map((c, i) => `<button type="button" class="blog-chip" data-blogcat="${escHtml(i ? c : '')}" aria-pressed="${!i}">${escHtml(c)}</button>`).join('')}</div>
      </section>
      <section class="container blog-featured" id="blog-feat" aria-label="Featured article"></section>
      <section class="container blog-list" aria-label="Articles">
        <div class="blog-grid" id="blog-grid"></div>
        <div class="blog-more"><button type="button" class="blog-more-btn" id="blog-more">Load more articles</button></div>
        <div class="blog-empty" id="blog-empty" hidden><p>No articles found</p><button type="button" class="blog-more-btn" id="blog-clear">Clear filters</button></div>
      </section>`;
    const PAGE = 9; let shown = PAGE; let cat = ''; let q = '';
    const draw = () => {
      const words = q.toLowerCase().split(/\s+/).filter(Boolean);
      const hits = posts.filter((p) => (!cat || p.category === cat) && words.every((w) => [p.title, p.excerpt, p.category, ...(p.tags || [])].join(' ').toLowerCase().includes(w)));
      const filtering = !!(cat || words.length);
      const feat = filtering ? null : posts.find((p) => p.featured) || posts[0];
      container.querySelector('#blog-feat').innerHTML = feat ? blogCard(feat, true) : '';
      const list = hits.filter((p) => p !== feat);
      container.querySelector('#blog-grid').innerHTML = list.slice(0, shown).map((p) => blogCard(p)).join('');
      container.querySelector('#blog-more').parentElement.hidden = list.length <= shown;
      container.querySelector('#blog-empty').hidden = hits.length > 0;
    };
    container.querySelector('#blog-q').addEventListener('input', (e) => { q = e.target.value; shown = PAGE; draw(); });
    container.querySelector('.blog-chips').addEventListener('click', (e) => {
      const b = e.target.closest('[data-blogcat]'); if (!b) return;
      cat = b.dataset.blogcat; shown = PAGE;
      container.querySelectorAll('[data-blogcat]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      draw();
    });
    container.querySelector('#blog-more').addEventListener('click', () => { shown += PAGE; draw(); });
    container.querySelector('#blog-clear').addEventListener('click', () => {
      q = ''; cat = ''; shown = PAGE; container.querySelector('#blog-q').value = '';
      container.querySelectorAll('[data-blogcat]').forEach((x) => x.setAttribute('aria-pressed', String(!x.dataset.blogcat)));
      draw();
    });
    draw();
  }

  function renderBlogPost(container, posts, slug) {
    const p = posts.find((x) => x.slug === slug);
    if (!p) {
      setPageSeo('Article not found | House of Jewelux');
      container.innerHTML = `<section class="container blog-404"><p class="blog-eyebrow">Blog</p><h1 class="blog-h1">Article not found</h1>
        <p class="blog-sub">This article may have moved or been removed.</p><a class="blog-more-btn" href="${blogHref()}">See all articles</a></section>`;
      return;
    }
    const url = BLOG_SITE + blogHref(p.slug);
    setPageSeo(p.seoTitle || `${p.title} | House of Jewelux Blog`, p.seoDescription || p.excerpt); // the BlogPosting JSON-LD is in the article's own page (scripts/build_blog.js)
    const related = [...posts.filter((x) => x !== p && x.category === p.category), ...posts.filter((x) => x !== p && x.category !== p.category)].slice(0, 3);
    const share = encodeURIComponent(url); const text = encodeURIComponent(p.title);
    const toc = (p.toc || []).map((t) => `<li class="lv${t.level}"><a href="#${t.id}" data-toc="${t.id}">${escHtml(t.text)}</a></li>`).join('');
    container.innerHTML = `
      <div class="blog-progress" aria-hidden="true"><span id="blog-progress"></span></div>
      <header class="container blog-post-head">
        <a class="blog-back" href="${blogHref()}">← All articles</a>
        <span class="blog-badge">${escHtml(p.category)}</span>
        <h1 class="blog-post-title">${escHtml(p.title)}</h1>
        ${blogMeta(p)}
      </header>
      <figure class="container blog-cover"><img src="${escHtml(p.coverImage)}" alt="${escHtml(p.coverAlt || p.title)}" fetchpriority="high" decoding="async"></figure>
      <section class="container blog-layout${toc ? '' : ' no-toc'}">
        ${toc ? `<aside class="blog-toc-wrap"><details class="blog-toc" ${window.innerWidth >= 992 ? 'open' : ''}><summary>On this page</summary><nav aria-label="Table of contents"><ol>${toc}</ol></nav></details></aside>` : ''}
        <article class="blog-article">
          <div class="blog-prose" id="blog-prose">${p.html}</div>
          ${(p.tags || []).length ? `<ul class="blog-tags" aria-label="Tags">${p.tags.map((t) => `<li>#${escHtml(t)}</li>`).join('')}</ul>` : ''}
          <div class="blog-share" role="group" aria-label="Share this article"><span>Share</span>
            <button type="button" class="blog-share-btn" id="blog-copy">Copy link</button>
            <a class="blog-share-btn" href="https://wa.me/?text=${text}%20${share}" target="_blank" rel="noopener">WhatsApp</a>
            <a class="blog-share-btn" href="https://www.linkedin.com/sharing/share-offsite/?url=${share}" target="_blank" rel="noopener">LinkedIn</a>
            <a class="blog-share-btn" href="https://twitter.com/intent/tweet?url=${share}&amp;text=${text}" target="_blank" rel="noopener">X</a>
            <a class="blog-share-btn" href="https://www.facebook.com/sharer/sharer.php?u=${share}" target="_blank" rel="noopener">Facebook</a></div>
          <div class="blog-author">${p.authorAvatar ? `<img src="${escHtml(p.authorAvatar)}" alt="" width="64" height="64" loading="lazy">` : ''}<div><p class="blog-author-name">${escHtml(p.author)}</p>${p.authorBio ? `<p>${escHtml(p.authorBio)}</p>` : ''}</div></div>
        </article>
      </section>
      ${related.length ? `<section class="container blog-related" aria-label="Related articles"><h2 class="blog-h2">Related articles</h2><div class="blog-grid">${related.map((x) => blogCard(x)).join('')}</div></section>` : ''}
      <section class="container blog-cta"><div class="blog-cta-box"><h2 class="blog-h2">Need help choosing or caring for a piece?</h2>
        <p>Our concierge answers questions about sizing, care and custom designs.</p><a class="blog-cta-btn" href="/#contact">Contact our concierge</a></div></section>`;
    // table of contents scrolls inside the page (a #hash link would be read as a page route)
    container.querySelectorAll('[data-toc]').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault(); const h = document.getElementById(a.dataset.toc); if (!h) return;
      window.scrollTo({ top: h.getBoundingClientRect().top + window.scrollY - 110, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      if (window.innerWidth < 992) a.closest('details').open = false;
    }));
    container.querySelector('#blog-copy').addEventListener('click', (e) => {
      const b = e.currentTarget; const done = (ok) => { b.textContent = ok ? 'Link copied' : 'Copy failed'; setTimeout(() => { b.textContent = 'Copy link'; }, 2000); };
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => done(true), () => done(false)); else done(false);
    });
  }
  // Reading progress bar on article pages
  window.addEventListener('scroll', () => {
    const bar = document.getElementById('blog-progress'); const body = document.getElementById('blog-prose');
    if (!bar || !body) return;
    const r = body.getBoundingClientRect(); const total = r.height - window.innerHeight * 0.6;
    bar.style.transform = `scaleX(${Math.max(0, Math.min(1, total > 0 ? -r.top / total : 1))})`;
  }, { passive: true });

  // Page <title>, meta description and Product JSON-LD; called with no args to restore the homepage defaults
  function setPageSeo(title, desc, ld) {
    const meta = document.querySelector('meta[name="description"]');
    document.title = title || DEFAULT_SEO.title;
    if (meta) meta.content = desc || DEFAULT_SEO.desc;
    // a static product page already ships its Product JSON-LD: take that one over so the page never has two
    let tag = document.getElementById('hj-product-ld') || [...document.querySelectorAll('script[type="application/ld+json"]')].find((t) => /"@type":\s*"Product"/.test(t.textContent));
    if (tag) tag.id = 'hj-product-ld';
    if (!ld) { if (tag) tag.remove(); return; }
    if (!tag) { tag = document.createElement('script'); tag.type = 'application/ld+json'; tag.id = 'hj-product-ld'; document.head.appendChild(tag); }
    tag.textContent = JSON.stringify(ld);
  }

  // ===== Website Design Studio: published content in data/content.json (edited in /admin.html) =====
  // { design: { vars: { '--css-var': value } },
  //   library: [ reusable custom sections ],
  //   pages: { [route | 'tpl:collections' | 'tpl:products' | '*']: {
  //     items: { [elementKey]: override }, sectionStyle: { [sectionKey]: style }, style: { bg },
  //     order: [], hidden: [], hideMobile: [], hideDesktop: [], custom: [], seo: {}, meta: { name } } } }
  // Layers, later wins: '*' (shared header/footer) -> template (all category / all product pages) -> the page itself.
  const GLOBAL_ROOTS = ['.announcement-bar', '.site-header', '.site-footer', '.mobile-bottom-nav'];
  const IS_DRAFT_PREVIEW = new URLSearchParams(location.search).has('hjdraft');
  const SAFE_HREF = /^(#|\/(?!\/)|https:\/\/|mailto:|tel:)/i;
  const HEX = /^#[0-9a-f]{6}$/i;
  const ORIG = new WeakMap();
  let DESIGN_RULES = [];
  let MISSING_KEYS = []; // saved edits whose element is not on this page (the page structure changed) // rebuilt on every apply, written to <style id="hj-content-css">
  const BODY_BG = document.body ? document.body.style.backgroundColor : '';
  let siteContent = { pages: {} };
  let adminDrivesContent = false; // in the admin preview the editor's draft wins over the published file

  async function loadSiteContent() {
    try {
      const pre = window.__hjPre && window.__hjPre.content; if (pre) delete window.__hjPre.content; // started early in index.html
      const res = await (pre || fetch('/data/content.json', { cache: 'no-cache' }));
      if (res.ok && !adminDrivesContent) siteContent = await res.json();
    } catch (e) { /* nothing published yet */ }
    if (IS_DRAFT_PREVIEW && !adminDrivesContent) {
      try {
        const d = JSON.parse(localStorage.getItem('hj_content_draft') || '{}');
        siteContent = { ...siteContent, pages: { ...(siteContent.pages || {}), ...(d.pages || {}) } };
        if (d.design) siteContent.design = d.design;
        if (d.library) siteContent.library = d.library;
        document.body.insertAdjacentHTML('beforeend', '<div style="position:fixed;left:12px;bottom:12px;z-index:99999;background:#1C1417;color:#FFF3F5;font:600 12px/1 system-ui,sans-serif;letter-spacing:.06em;padding:8px 12px;border-radius:999px">DRAFT PREVIEW · not published</div>');
      } catch (e) { /* no draft in this browser */ }
    }
    if (contentRoute().startsWith('p/')) handleRoute(); else applySiteContent();
  }

  const contentRoute = () => { const r = getRoute(); return !r || r === 'home' ? 'home' : r; };
  const templateOf = (r) => r.startsWith('products/') ? 'tpl:products' : r.startsWith('collections/') && r !== 'collections/all' ? 'tpl:collections' : r.startsWith('blog/') ? 'tpl:blog' : null;
  const escHtml = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const imgUrl = (src) => /^https:\/\//.test(src || '') ? src : '/' + String(src || '').replace(/^\//, '');
  const num = (v, max) => Math.max(0, Math.min(max, Number(v) || 0));

  function findContentEl(key) {
    const tagged = document.querySelector('[data-hj-key="' + CSS.escape(key) + '"]');
    if (tagged) return tagged;
    try { return document.querySelector(key); } catch (e) { return null; }
  }

  // Put an element back exactly as the page template rendered it
  function restoreContentEl(el) {
    const o = ORIG.get(el);
    if (!o) return el;
    if (el.tagName !== o.tag) {
      const back = document.createElement(o.tag);
      [...el.attributes].forEach((a) => back.setAttribute(a.name, a.value));
      el.replaceWith(back);
      ORIG.set(back, o);
      el = back;
    }
    el.innerHTML = o.html;
    delete el.dataset.hjAnim; el.classList.remove('hj-in');
    ['src', 'alt', 'title', 'href', 'target', 'rel'].forEach((a) => { if (o[a] == null) el.removeAttribute(a); else el.setAttribute(a, o[a]); });
    return el;
  }

  // Fonts the site already loads (index.html + style.css), so choosing one costs no extra download
  const FONTS = { serif: 'var(--font-serif, Georgia, serif)', sans: 'var(--font-sans, system-ui, sans-serif)', display: "var(--font-display, Georgia, serif)",
    bodoni: 'var(--font-serif, Georgia, serif)', jost: 'var(--font-sans, system-ui, sans-serif)' /* old saved keys follow the brand fonts */ };
  const TEXT_SHADOWS = { none: 'none', soft: '0 2px 8px rgba(0,0,0,.25)', strong: '0 3px 14px rgba(0,0,0,.55)', glow: '0 0 14px rgba(232,211,184,.8)' };
  const ANIMS = { fade: 'hj-a-fade', up: 'hj-a-up', down: 'hj-a-down', left: 'hj-a-left', right: 'hj-a-right', zoom: 'hj-a-zoom', rotate: 'hj-a-rotate',
    pop: 'hj-a-pop', flip: 'hj-a-flip', blur: 'hj-a-blur', bounce: 'hj-a-bounce', drop: 'hj-a-drop', wipe: 'hj-a-wipe' };
  const LOOPS = { float: 'hj-l-float 4s ease-in-out infinite', pulse: 'hj-l-pulse 2.4s ease-in-out infinite', spin: 'hj-l-spin 12s linear infinite',
    sway: 'hj-l-sway 3.5s ease-in-out infinite', shimmer: 'hj-l-shimmer 3s ease-in-out infinite', glow: 'hj-l-glow 2.8s ease-in-out infinite', breathe: 'hj-l-breathe 5s ease-in-out infinite' };
  const EASES = { smooth: 'cubic-bezier(.16,1,.3,1)', ease: 'ease-out', inout: 'ease-in-out', linear: 'linear' };
  const HOVERS = { lift: 'transform:translateY(-6px)', grow: 'transform:scale(1.05)', glow: 'box-shadow:0 0 26px rgba(197, 107, 130,.6)', dim: 'opacity:.78',
    tilt: 'transform:rotate(-2deg) scale(1.03)', float: 'transform:translateY(-8px);box-shadow:0 18px 36px rgba(0, 0, 0,.18)', bright: 'filter:brightness(1.08) saturate(1.08)' };
  const GRADS = { gold: '#C56B82,#FFF3F5', champagne: '#FFF3F5,#D9C3A5', wine: '#5A1A2A,#C56B82', espresso: '#1C1417,#6A1E33', ivory: '#FBF7F1,#EFE3D3', rose: '#F3E1DC,#C98F86' };
  const gradCss = (g, a) => GRADS[g] ? `background:linear-gradient(${Math.max(0, Math.min(360, Number(a) || 135))}deg,${GRADS[g]})` : '';
  const REPEAT = /^\.product-card(?![\w-])/; // product cards are drawn from data: style them all together
  const hjSel = (key) => (REPEAT.test(key) ? key : `[data-hj-key="${CSS.escape(key)}"]`);
  const SHADOWS = { none: 'none', soft: '0 6px 18px rgba(0, 0, 0,.12)', strong: '0 14px 36px rgba(0, 0, 0,.28)', glow: '0 0 22px rgba(197, 107, 130,.55)' };
  // Breakpoints for free positioning: each one is stored and applied on its own
  const BREAKPOINTS = { d: '(min-width:1025px)', t: '(min-width:768px) and (max-width:1024px)', m: '(max-width:767px)' };
  const INLINE_TAGS = /^(A|SPAN|STRONG|EM|SMALL|LABEL|BUTTON|IMG)$/;
  // Position/size/rotation per breakpoint: an offset from the element's place in the layout (translate), so the page flow never breaks
  function positionRules(key, el, pos) {
    const out = [];
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v) || 0)));
    Object.entries(pos || {}).forEach(([bp, p]) => {
      if (!BREAKPOINTS[bp] || !p) return;
      const d = [];
      if (p.x || p.y) d.push(`translate:${clamp(p.x, -3000, 3000)}px ${clamp(p.y, -3000, 3000)}px`);
      if (p.r) d.push(`rotate:${clamp(p.r, -360, 360)}deg`);
      if (p.w || p.h) { if (INLINE_TAGS.test(el.tagName)) d.push('display:inline-block'); d.push('box-sizing:border-box'); }
      if (p.w) d.push(`width:${clamp(p.w, 8, 4000)}px`);
      if (p.h) d.push(`height:${clamp(p.h, 8, 4000)}px`);
      if (p.z) d.push(`position:relative;z-index:${clamp(p.z, -50, 50)}`);
      if (p.w && el.matches('.pdp-stage')) out.push(`@media ${BREAKPOINTS[bp]}{.pdp-container{--pdp-img:min(${clamp(p.w, 200, 1400)}px,62vw)!important}.pdp-container .pdp-gallery{max-width:none!important}}`);
      if (d.length) out.push(`@media ${BREAKPOINTS[bp]}{${hjSel(key)}{${d.join(';').split(';').map((x) => x + '!important').join(';')}}}`);
    });
    return out;
  }
  function styleOf(o) {
    const css = [];
    if (o.size) css.push('font-size:' + num(o.size, 160) + 'px');
    if (o.weight) css.push('font-weight:' + num(o.weight, 900));
    if (o.lineHeight) css.push('line-height:' + num(o.lineHeight, 4));
    if (o.letterSpacing != null && o.letterSpacing !== '') css.push('letter-spacing:' + Math.max(-5, Math.min(20, Number(o.letterSpacing) || 0)) + 'px');
    if (o.font && FONTS[o.font]) css.push('font-family:' + FONTS[o.font]);
    if (o.italic) css.push('font-style:italic');
    if (o.deco && /^(underline|line-through|none)$/.test(o.deco)) css.push('text-decoration:' + o.deco);
    if (o.case && /^(uppercase|lowercase|capitalize|none)$/.test(o.case)) css.push('text-transform:' + o.case);
    if (o.textShadow && TEXT_SHADOWS[o.textShadow]) css.push('text-shadow:' + TEXT_SHADOWS[o.textShadow]);
    if (o.align) css.push('text-align:' + ({ left: 'left', center: 'center', right: 'right' }[o.align] || 'inherit'));
    if (o.color && HEX.test(o.color)) css.push('color:' + o.color);
    if (o.bg && HEX.test(o.bg)) css.push('background:' + o.bg);
    if (o.bg === 'none') css.push('background:transparent');
    if (GRADS[o.grad]) css.push(gradCss(o.grad, o.gradAngle));
    if (o.borderColor === 'none') css.push('border:0');
    if (o.borderColor && HEX.test(o.borderColor)) css.push('border:' + (o.borderWidth != null && o.borderWidth !== '' ? num(o.borderWidth, 20) : 1) + 'px solid ' + o.borderColor);
    if (o.shadow && SHADOWS[o.shadow]) css.push('box-shadow:' + SHADOWS[o.shadow]);
    if (o.opacity != null && o.opacity !== '') css.push('opacity:' + Math.max(0.05, Math.min(1, Number(o.opacity) || 1)));
    if (o.radius != null && o.radius !== '') css.push('border-radius:' + num(o.radius, 999) + 'px');
    if (o.padY != null && o.padY !== '') css.push('padding-top:' + num(o.padY, 200) + 'px;padding-bottom:' + num(o.padY, 200) + 'px');
    if (o.padX != null && o.padX !== '') css.push('padding-left:' + num(o.padX, 200) + 'px;padding-right:' + num(o.padX, 200) + 'px');
    if (o.objectPosition && /^\d{1,3}% \d{1,3}%$/.test(o.objectPosition)) css.push('object-position:' + o.objectPosition);
    if (o.aspect && /^\d+ \/ \d+$/.test(o.aspect)) css.push('aspect-ratio:' + o.aspect + ';object-fit:cover;height:auto');
    if (o.maxWidth) css.push('max-width:' + num(o.maxWidth, 100) + '%');
    // Manual image adjustments only (never automatic): the original file is not changed
    const filters = ['brightness', 'contrast', 'saturate'].filter((k) => o[k] != null && o[k] !== '' && Number(o[k]) !== 100).map((k) => `${k}(${num(o[k], 300)}%)`);
    if (filters.length) css.push('filter:' + filters.join(' '));
    if (o.flipH || o.flipV) css.push(`scale:${o.flipH ? -1 : 1} ${o.flipV ? -1 : 1}`);
    if (o.hidden) css.push('display:none');
    return css.join(';').split(';').filter(Boolean).map((d) => d + '!important').join(';');
  }

  // Entrance animations wait (paused) until the element scrolls into view; reduced-motion users get none (style.css)
  const animIO = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((x) => { if (x.isIntersecting) { x.target.classList.add('hj-in'); animIO.unobserve(x.target); } }), { threshold: 0.12 }) : null;
  function watchAnim(el, onLoad) {
    if (!animIO || onLoad) requestAnimationFrame(() => el.classList.add('hj-in')); else animIO.observe(el);
  }

  // Design elements added in the Studio (frames, shapes, lines, icons, text boxes): page.els = [{ id, sec, type, x, y, w, h, ... }]
  // Their styling, position per screen size, animation etc. live in page.items like any other element, under the key below.
  const elKey = (id) => `[data-hj-id="el-${id}"]`;
  const EL_CLIP = { triangle: 'polygon(50% 0,100% 100%,0 100%)', diamond: 'polygon(50% 0,100% 50%,50% 100%,0 50%)', hexagon: 'polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)',
    star: 'polygon(50% 0,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)', pentagon: 'polygon(50% 0,100% 38%,82% 100%,18% 100%,0 38%)' };
  const EL_RADIUS = { rect: '0', square: '0', rounded: '18px', circle: '50%', oval: '50%', arch: '999px 999px 0 0', portrait: '0', landscape: '0' };
  const EL_ICONS = {
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>', heart: '<path d="M12 20.5L3.8 12.3a5 5 0 017.2-7.2l1 1 1-1a5 5 0 017.2 7.2z"/>',
    gem: '<path d="M6 3h12l3 6-9 12L3 9z"/><path d="M3 9h18M9 3l3 6 3-6"/>', crown: '<path d="M3 18h18M4 18L3 7l5 4 4-6 4 6 5-4-1 11"/>',
    sparkle: '<path d="M12 2v6M12 16v6M2 12h6M16 12h6M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3"/>', ring: '<circle cx="12" cy="14" r="7"/><path d="M9 4h6l-3 3z"/>',
    check: '<path d="M4 12l5 5L20 6"/>', arrow: '<path d="M4 12h16M14 6l6 6-6 6"/>', truck: '<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.6"/><circle cx="17" cy="17.5" r="1.6"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>', phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>', pin: '<path d="M12 21s-7-6.5-7-12a7 7 0 0114 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
    gift: '<rect x="3" y="8" width="18" height="13"/><path d="M3 12h18M12 8v13M12 8S10 3 7.5 4.5 9 8 12 8zM12 8s2-5 4.5-3.5S15 8 12 8z"/>',
    necklace: '<path d="M4 4c0 6 4 10 8 10s8-4 8-10"/><path d="M12 14v2"/><path d="M12 16l-2.5 3 2.5 2.5 2.5-2.5z"/>',
    earring: '<circle cx="12" cy="4" r="1.5"/><path d="M12 5.5v3"/><path d="M12 8.5l-4 6 4 6.5 4-6.5z"/>',
    bracelet: '<ellipse cx="12" cy="12" rx="9" ry="5"/><ellipse cx="12" cy="12" rx="6" ry="3"/>',
    pendant: '<path d="M8 3l4 5 4-5"/><path d="M12 8l-4 5 4 8 4-8z"/>',
    pearl: '<circle cx="12" cy="12" r="6"/><path d="M9.5 9.5a3 3 0 012.5-1"/>',
    infinity: '<path d="M6 9a3 3 0 100 6c3 0 9-6 12-6a3 3 0 110 6c-3 0-9-6-12-6"/>',
    sparkles: '<path d="M9 3l1.5 4.5L15 9l-4.5 1.5L9 15l-1.5-4.5L3 9l4.5-1.5zM18 13l.8 2.2L21 16l-2.2.8L18 19l-.8-2.2L15 16l2.2-.8z"/>',
    certificate: '<rect x="3" y="4" width="18" height="13" rx="1"/><path d="M7 8h10M7 11h6"/><circle cx="16" cy="17" r="2.5"/><path d="M15 19l-1 3 2-1 2 1-1-3"/>',
    award: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14L7 22l5-3 5 3-1.5-8"/>',
    lotus: '<path d="M12 20c-4 0-8-3-9-7 3 0 6 1 9 4 3-3 6-4 9-4-1 4-5 7-9 7z"/><path d="M12 17c-2-3-2-7 0-11 2 4 2 8 0 11z"/>',
    butterfly: '<path d="M12 8v12"/><path d="M12 11C10 6 4 4 3 7s3 6 9 4zM12 11c2-5 8-7 9-4s-3 6-9 4zM12 13c-3 0-7 2-6 5s5 1 6-3zM12 13c3 0 7 2 6 5s-5 1-6-3z"/>',
    leaf: '<path d="M5 19C5 10 10 5 20 4c-1 10-6 15-15 15z"/><path d="M5 19l8-8"/>',
    flower: '<circle cx="12" cy="12" r="2.5"/><circle cx="12" cy="6.5" r="3"/><circle cx="12" cy="17.5" r="3"/><circle cx="6.5" cy="12" r="3"/><circle cx="17.5" cy="12" r="3"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19"/>',
    moon: '<path d="M20 14A8 8 0 1110 4a6.5 6.5 0 0010 10z"/>',
    'arrow-left': '<path d="M20 12H4M10 6l-6 6 6 6"/>', 'arrow-up': '<path d="M12 20V4M6 10l6-6 6 6"/>', 'arrow-down': '<path d="M12 4v16M6 14l6 6 6-6"/>',
    'chevron-left': '<path d="M15 5l-7 7 7 7"/>', 'chevron-right': '<path d="M9 5l7 7-7 7"/>', 'chevron-down': '<path d="M5 9l7 7 7-7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>', bag: '<path d="M5 8h14l-1 13H6z"/><path d="M9 8V6a3 3 0 016 0v2"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>', home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>', tag: '<path d="M3 12V3h9l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    percent: '<path d="M19 5L5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
    returns: '<path d="M4 12a8 8 0 0114-5.3L20 9"/><path d="M20 4v5h-5"/><path d="M20 12a8 8 0 01-14 5.3L4 15"/><path d="M4 20v-5h5"/>',
    package: '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>', quote: '<path d="M7 7h4v5c0 3-2 5-4 5M14 7h4v5c0 3-2 5-4 5"/>',
    play: '<circle cx="12" cy="12" r="9"/><path d="M10 8.5l6 3.5-6 3.5z"/>', camera: '<path d="M3 8h4l2-3h6l2 3h4v12H3z"/><circle cx="12" cy="14" r="3.5"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 113.5 2.3c-.6.3-1 .9-1 1.7M12 17h.01"/>', menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', chat: '<path d="M4 5h16v11H9l-5 4z"/>',
    card: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h3"/>', ruler: '<rect x="2" y="8" width="20" height="8" rx="1"/><path d="M6 8v3M10 8v4M14 8v3M18 8v4"/>',
    hand: '<path d="M8 13V5.5a1.5 1.5 0 013 0V12M11 11V4.5a1.5 1.5 0 013 0V12M14 11.5V6a1.5 1.5 0 013 0v8c0 4-3 7-7 7-3 0-4.5-1.5-6-4l-2-3.5a1.5 1.5 0 012.6-1.5L8 14"/>'
  };
  const ring = (n, f) => Array.from({ length: n }, (_, i) => f(i * 360 / n)).join('');
  const GRAPHICS = {
    flourish: ['0 0 200 40', '<path d="M8 20h58M134 20h58"/><path d="M66 20c10-13 22-13 34 0 12 13 24 13 34 0"/><circle cx="100" cy="20" r="3"/>'],
    'divider-diamond': ['0 0 200 20', '<path d="M0 10h86M114 10h86"/><path d="M100 2l8 8-8 8-8-8z"/><path d="M86 10l-6-4M86 10l-6 4M114 10l6-4M114 10l6 4"/>'],
    'divider-dots': ['0 0 200 20', '<path d="M0 10h78M122 10h78"/><circle cx="90" cy="10" r="2"/><circle cx="100" cy="10" r="3.5"/><circle cx="110" cy="10" r="2"/>'],
    wave: ['0 0 200 30', '<path d="M0 15c25-20 50 20 75 0s50 20 75 0 37 15 50 0"/>'],
    arch: ['0 0 100 140', '<path d="M5 140V55a45 45 0 0190 0v85"/><path d="M15 140V58a35 35 0 0170 0v82"/><path d="M50 10v8"/>'],
    corner: ['0 0 60 60', '<path d="M2 58V20Q2 2 20 2h38"/><path d="M10 58V24q0-14 14-14h34"/><circle cx="20" cy="20" r="3"/>'],
    'frame-ornate': ['0 0 200 140', '<rect x="6" y="6" width="188" height="128" rx="4"/><rect x="14" y="14" width="172" height="112"/><path d="M6 30h8M6 110h8M186 30h8M186 110h8M30 6v8M170 6v8M30 126v8M170 126v8"/>'],
    mandala: ['0 0 100 100', '<circle cx="50" cy="50" r="7"/><circle cx="50" cy="50" r="19"/><circle cx="50" cy="50" r="47"/>' + ring(12, (a) => `<ellipse cx="50" cy="22" rx="5" ry="10" transform="rotate(${a} 50 50)"/>`) + ring(24, (a) => `<circle cx="50" cy="8" r="1.6" transform="rotate(${a} 50 50)"/>`)],
    paisley: ['0 0 80 100', '<path d="M40 95C10 95 5 60 25 45 45 30 60 40 55 20 52 8 40 5 40 5s30 5 32 35c2 30-10 55-32 55z"/><path d="M40 80c-12 0-16-14-8-22 8-8 18-4 18 6"/><circle cx="44" cy="64" r="3"/>'],
    jaali: ['0 0 100 100', '<rect x="2" y="2" width="96" height="96"/><path d="M2 50L50 2l48 48-48 48z"/><path d="M26 50L50 26l24 24-24 24z"/><circle cx="50" cy="50" r="6"/>'],
    laurel: ['0 0 120 100', '<path d="M60 92C25 85 10 55 18 20M60 92c35-7 50-37 42-72"/>' + [0, 1, 2, 3, 4].map((i) => `<ellipse cx="${20 + i * 3}" cy="${78 - i * 14}" rx="4" ry="9" transform="rotate(${-40 + i * 8} ${20 + i * 3} ${78 - i * 14})"/><ellipse cx="${100 - i * 3}" cy="${78 - i * 14}" rx="4" ry="9" transform="rotate(${40 - i * 8} ${100 - i * 3} ${78 - i * 14})"/>`).join('')],
    'peacock-feather': ['0 0 60 140', '<path d="M30 140V62"/><ellipse cx="30" cy="35" rx="22" ry="32"/><ellipse cx="30" cy="38" rx="12" ry="18"/><circle cx="30" cy="40" r="6"/><path d="M30 72l-18-9M30 84l-20-8M30 96l-18-7M30 72l18-9M30 84l20-8M30 96l18-7"/>'],
    'lotus-line': ['0 0 120 70', '<path d="M60 66C46 54 44 30 60 6c16 24 14 48 0 60z"/><path d="M58 66C38 64 24 50 20 28c18 4 32 18 38 38zM62 66c20-2 34-16 38-38-18 4-32 18-38 38z"/><path d="M8 66h104"/>'],
    'sparkle-cluster': ['0 0 100 100', '<path d="M40 10l5 20 20 5-20 5-5 20-5-20-20-5 20-5z"/><path d="M75 55l3 10 10 3-10 3-3 10-3-10-10-3 10-3z"/><path d="M28 70l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>']
  };
  // Icons from the icon library are stored as their own SVG shapes; only plain geometry is allowed through
  const SAFE_SVG = /^(<(path|circle|rect|line|polyline|polygon|ellipse)( (d|cx|cy|r|rx|ry|x|y|x1|y1|x2|y2|width|height|points|fill)="[-0-9a-zA-Z.,# ]*")*\/>)+$/;
  // Video / map links: YouTube, Vimeo and Google Maps embeds only
  function embedUrl(u) {
    u = String(u || '').trim(); let m;
    if ((m = u.match(/^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/))) return 'https://www.youtube-nocookie.com/embed/' + m[1] + '?rel=0';
    if ((m = u.match(/^https:\/\/(?:www\.)?vimeo\.com\/(?:video\/)?(\d+)/))) return 'https://player.vimeo.com/video/' + m[1];
    if (/^https:\/\/www\.google\.com\/maps\/embed\?pb=[\w!.%:-]+$/.test(u)) return u;
    return '';
  }
  const MEDIA_SRC = (src, ext) => new RegExp('^/?media/[\\w.\\- ]+\\.(' + ext + ')$', 'i').test(src || '');
  function designElHtml(e) {
    const n = (v, lo, hi, d) => { const x = Number(v); return v !== '' && v != null && Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };
    const id = String(e.id).replace(/[^a-z0-9-]/gi, '');
    // A locked ratio (frames) replaces the height, so resizing the width keeps the proportions
    const ratio = e.type === 'frame' && /^\d{1,2} \/ \d{1,2}$/.test(e.aspect || '') ? e.aspect : '';
    const bw = n(e.w, 4, 4000, 200);
    // The left edge never pushes the box past the section's right edge, so a desktop placement still fits on a phone
    const auto = ['text', 'button', 'badge', 'audio'].includes(e.type); // these grow with their content
    let st = `left:max(0px,min(${n(e.x, -50, 150, 10)}%,calc(100% - ${bw}px)));top:${n(e.y, -3000, 8000, 40)}px;width:${bw}px` + (auto ? '' : ratio ? `;aspect-ratio:${ratio}` : `;height:${n(e.h, 1, 4000, 200)}px`);
    const attrs = (cls, extra = '') => `class="hj-el hj-el-${cls}" data-hj-design="1" data-hj-id="el-${id}" ${extra}`;
    if (e.type === 'text') {
      const tag = /^(h[1-6]|p)$/.test(e.tag) ? e.tag : 'p';
      return `<${tag} ${attrs('text')} style="${st}">${escHtml(e.text || 'Your text')}</${tag}>`;
    }
    if (e.type === 'button') return `<a ${attrs('button btn-primary')} href="${SAFE_HREF.test(e.href || '') ? escHtml(e.href) : '#collections/all'}" style="${st}">${escHtml(e.text || 'Shop now')}</a>`;
    if (e.type === 'badge') return `<span ${attrs('badge')} style="${st}">${escHtml(e.text || 'New')}</span>`;
    if (e.type === 'frame' || e.type === 'shape') {
      st += e.shape && EL_CLIP[e.shape] ? `;clip-path:${EL_CLIP[e.shape]}` : `;border-radius:${EL_RADIUS[e.shape] || '0'}`;
    }
    if (e.type === 'frame') {
      const fx = n(e.fx, 0, 100, 50); const fy = n(e.fy, 0, 100, 50); const z = n(e.zoom, 1, 4, 1);
      const ok = e.src && /^(\/?images\/|\/?brand-identity\/|https:\/\/)/.test(e.src);
      return `<div ${attrs('frame')} style="${st}">${ok ? `<img src="${escHtml(imgUrl(e.src))}" alt="${escHtml(e.alt || '')}" loading="lazy" draggable="false"
        style="object-position:${fx}% ${fy}%;transform-origin:${fx}% ${fy}%;transform:scale(${z})">` : '<span class="hj-el-ph">Frame: choose an image</span>'}</div>`;
    }
    if (e.type === 'shape') return `<div ${attrs('shape', 'aria-hidden="true"')} style="${st}"></div>`;
    if (e.type === 'line') {
      const t = n(e.thickness, 1, 40, 2); const ls = /^(solid|dashed|dotted|double)$/.test(e.lineStyle) ? e.lineStyle : 'solid';
      return `<div ${attrs('line', 'aria-hidden="true"')} style="${st}">${e.arrow === 'both' ? '<span class="hj-el-arrow start"></span>' : ''}<span class="hj-el-stroke" style="border-top:${t}px ${ls} currentColor"></span>${e.arrow === 'end' || e.arrow === 'both' ? '<span class="hj-el-arrow"></span>' : ''}</div>`;
    }
    if (e.type === 'icon') return `<div ${attrs('icon', `role="img" aria-label="${escHtml(e.alt || e.icon || 'icon')}"`)} style="${st}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${n(e.stroke, 0.5, 4, 1.5)}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${EL_ICONS[e.icon] || (SAFE_SVG.test(e.svg || '') ? e.svg : EL_ICONS.star)}</svg></div>`;
    if (e.type === 'graphic') { const g = GRAPHICS[e.g] || GRAPHICS.flourish; return `<div ${attrs('graphic', 'aria-hidden="true"')} style="${st}"><svg viewBox="${g[0]}" preserveAspectRatio="${e.stretch ? 'none' : 'xMidYMid meet'}" fill="none" stroke="currentColor" stroke-width="${n(e.stroke, 0.5, 6, 1.5)}" stroke-linecap="round" stroke-linejoin="round">${g[1]}</svg></div>`; }
    if (e.type === 'video') {
      const src = MEDIA_SRC(e.src, 'mp4|webm') ? imgUrl(e.src) : ''; const emb = src ? '' : embedUrl(e.url);
      const inner = src ? `<video src="${escHtml(src)}" ${e.autoplay ? 'autoplay muted loop' : 'controls'} playsinline preload="metadata" ${e.alt ? `aria-label="${escHtml(e.alt)}"` : ''}></video>`
        : emb ? `<iframe src="${escHtml(emb)}" title="${escHtml(e.alt || 'Video')}" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`
          : '<span class="hj-el-ph">Video or map: paste a YouTube, Vimeo or Google Maps link</span>';
      return `<div ${attrs('video')} style="${st}">${inner}</div>`;
    }
    if (e.type === 'audio') {
      const ok = MEDIA_SRC(e.src, 'mp3|m4a|ogg|wav');
      return `<div ${attrs('audio')} style="${st}"><button type="button" class="hj-audio-btn" aria-label="Play music" ${ok ? '' : 'disabled'}><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg></button><span>${escHtml(e.label || 'Play music')}</span>${ok ? `<audio src="${escHtml(imgUrl(e.src))}" preload="none" ${e.loop === false ? '' : 'loop'}></audio>` : ''}</div>`;
    }
    if (e.type === 'countdown') {
      const until = Date.parse(e.until || '') || 0; const cell = (c, l) => `<span><b class="${c}">00</b><small>${l}</small></span>`;
      return `<div ${attrs('countdown')} style="${st}" data-until="${until}" role="timer"><p class="cd-l">${escHtml(e.label || 'Offer ends in')}</p><div class="cd-g">${cell('cd-d', 'Days')}${cell('cd-h', 'Hours')}${cell('cd-m', 'Minutes')}${cell('cd-s', 'Seconds')}</div></div>`;
    }
    return '';
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('.hj-audio-btn'); if (!b || window.__hjContentMode) return;
    const a = b.parentElement.querySelector('audio'); if (!a) return;
    document.querySelectorAll('.hj-el-audio audio').forEach((x) => { if (x !== a) { x.pause(); x.parentElement.classList.remove('is-playing'); } });
    if (a.paused) { a.play().catch(() => {}); b.parentElement.classList.add('is-playing'); b.setAttribute('aria-label', 'Pause music'); }
    else { a.pause(); b.parentElement.classList.remove('is-playing'); b.setAttribute('aria-label', 'Play music'); }
  });
  setInterval(() => document.querySelectorAll('.hj-el-countdown[data-until]').forEach((el) => {
    let t = Math.max(0, Math.floor((Number(el.dataset.until) - Date.now()) / 1000));
    const put = (c, v) => { const x = el.querySelector(c); if (x) x.textContent = String(v).padStart(2, '0'); };
    put('.cd-d', Math.floor(t / 86400)); t %= 86400; put('.cd-h', Math.floor(t / 3600)); t %= 3600; put('.cd-m', Math.floor(t / 60)); put('.cd-s', t % 60);
  }), 1000);

  function applyContentItem(el, o) {
    if (REPEAT.test(o.__key)) o = { ...o, text: undefined, src: undefined, href: undefined, alt: undefined, title: undefined, tag: undefined };
    if (!ORIG.has(el)) {
      ORIG.set(el, { tag: el.tagName, html: el.innerHTML, src: el.getAttribute('src'), alt: el.getAttribute('alt'),
        title: el.getAttribute('title'), href: el.getAttribute('href'), target: el.getAttribute('target'), rel: el.getAttribute('rel') });
    }
    el = restoreContentEl(el);
    if (o.tag && /^h[1-6]$/.test(o.tag) && /^H[1-6]$/.test(el.tagName) && el.tagName.toLowerCase() !== o.tag) {
      const n = document.createElement(o.tag);
      [...el.attributes].forEach((a) => n.setAttribute(a.name, a.value));
      n.innerHTML = el.innerHTML;
      ORIG.set(n, ORIG.get(el));
      el.replaceWith(n);
      el = n;
    }
    if (typeof o.text === 'string') el.textContent = o.text;
    if (el.tagName === 'IMG') {
      if (o.src && /^(\/?images\/|\/?brand-identity\/|https:\/\/)/.test(o.src)) el.setAttribute('src', imgUrl(o.src));
      if (typeof o.alt === 'string') el.setAttribute('alt', o.alt);
      if (typeof o.title === 'string') { if (o.title) el.setAttribute('title', o.title); else el.removeAttribute('title'); }
    }
    if (el.tagName === 'A' && typeof o.href === 'string' && SAFE_HREF.test(o.href)) {
      el.setAttribute('href', o.href);
      if (o.newTab) { el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener'); } else { el.removeAttribute('target'); }
    }
    el.dataset.hjKey = o.__key;
    const css = styleOf(o);
    if (css) DESIGN_RULES.push(`${hjSel(o.__key)}{${css}}`);
    const hover = [];
    if (o.hoverBg && HEX.test(o.hoverBg)) hover.push('background:' + o.hoverBg + '!important');
    if (o.hoverColor && HEX.test(o.hoverColor)) hover.push('color:' + o.hoverColor + '!important');
    const k = CSS.escape(o.__key);
    if (HOVERS[o.hover]) {
      hover.push(HOVERS[o.hover] + '!important');
      DESIGN_RULES.push(`${hjSel(o.__key)}{transition:transform .35s cubic-bezier(.16,1,.3,1),box-shadow .35s,opacity .35s,background .25s,color .25s!important}`);
    }
    if (hover.length) DESIGN_RULES.push(`${hjSel(o.__key)}:hover{${hover.join(';')}}`);
    // entrance animation, then (optionally) a gentle loop that starts when the entrance has finished
    const dur = Math.max(0.1, Math.min(5, Number(o.animDur) || 0.8)); const delay = Math.max(0, Math.min(5, Number(o.animDelay) || 0));
    const anims = [];
    if (ANIMS[o.anim]) anims.push(`${ANIMS[o.anim]} ${dur}s ${EASES[o.animEase] || EASES.smooth} ${delay}s backwards`);
    if (LOOPS[o.loop]) anims.push(`${LOOPS[o.loop]} ${ANIMS[o.anim] ? dur + delay : 0}s`.replace(/ infinite (\S+)$/, ' $1 infinite'));
    if (anims.length) DESIGN_RULES.push(`${hjSel(o.__key)}{animation:${anims.join(',')}!important}`);
    if (ANIMS[o.anim]) { el.dataset.hjAnim = o.anim; watchAnim(el, o.animOn === 'load'); }
    if (o.fit === 'contain' || o.fit === 'cover') DESIGN_RULES.push(`${hjSel(o.__key)} img{object-fit:${o.fit}!important}`);
    DESIGN_RULES.push(...positionRules(o.__key, el, o.pos));
  }

  // Section-level design as CSS rules: never touches the section's HTML or inline style (sliders, forms, animations keep working)
  function applySectionStyle(sel, st) {
    const css = [];
    if (st) {
      if (st.bg && HEX.test(st.bg)) css.push('background:' + st.bg);
      if (GRADS[st.grad]) css.push(gradCss(st.grad, st.gradAngle));
      if (st.bgImage) css.push(`background-image:url("${imgUrl(st.bgImage).replace(/"/g, '')}");background-size:cover;background-position:center`);
      if (st.color && HEX.test(st.color)) css.push('color:' + st.color);
      if (st.pt != null && st.pt !== '') css.push('padding-top:' + num(st.pt, 400) + 'px');
      if (st.pb != null && st.pb !== '') css.push('padding-bottom:' + num(st.pb, 400) + 'px');
      if (st.minH) css.push('min-height:' + num(st.minH, 2000) + 'px');
      if (st.align) css.push('text-align:' + ({ left: 'left', center: 'center', right: 'right' }[st.align] || 'inherit'));
      if (st.opacity != null && st.opacity !== '') css.push('opacity:' + Math.max(0.1, Math.min(1, Number(st.opacity))));
    }
    if (css.length) DESIGN_RULES.push(`${sel}{${css.join(';').split(';').filter(Boolean).map((d) => d + '!important').join(';')}}`);
  }

  // Sections added from the Studio (each type renders with the site's own classes)
  function customSectionHtml(c) {
    const al = c.align === 'left' ? 'left' : 'center';
    const btn = c.buttonLabel && SAFE_HREF.test(c.buttonHref || '') ? `<p style="margin-top:1.5rem"><a class="btn-primary" href="${escHtml(c.buttonHref)}">${escHtml(c.buttonLabel)}</a></p>` : '';
    const img = c.image ? `<img src="${escHtml(imgUrl(c.image))}" alt="${escHtml(c.alt || '')}" loading="lazy" style="width:100%;border-radius:12px;display:block;object-fit:cover">` : '';
    const head = c.heading ? `<h2 class="section-title">${escHtml(c.heading)}</h2>` : '';
    const text = c.text ? `<p style="max-width:720px;margin:1rem ${al === 'left' ? '0' : 'auto'} 0;line-height:1.8">${escHtml(c.text)}</p>` : '';
    switch (c.type) {
      case 'divider': return '<hr style="border:0;border-top:1px solid var(--color-muted-gold);max-width:960px;margin:0 auto;opacity:.6">';
      case 'spacer': return '';
      case 'image': return `<div style="max-width:1200px;margin:0 auto">${img}</div>`;
      case 'split': return `<div class="container" style="max-width:1100px;margin:0 auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:2.5rem;align-items:center;text-align:left">
        <div>${img}</div><div>${head}${text}${btn}</div></div>`;
      case 'cta': return `<div class="container" style="max-width:860px;margin:0 auto;text-align:center">${head}${text}${btn}</div>`;
      case 'banner': return `<div class="container" style="max-width:960px;margin:0 auto;text-align:${al}">${img ? `<div style="margin-bottom:1.5rem">${img}</div>` : ''}${head}${text}${btn}</div>`;
      default: return `<div class="container" style="max-width:960px;margin:0 auto;text-align:${al}">${head}${text}${btn}</div>`;
    }
  }

  function applySiteContent() {
    const route = contentRoute();
    const pages = (siteContent && siteContent.pages) || {};
    const tpl = templateOf(route);
    const layers = ['*', tpl, route].filter(Boolean).map((r) => pages[r] || {});
    const [, tplPage = {}, page = {}] = tpl ? layers : [layers[0], {}, layers[1]];
    const pick = (k) => (page[k] && page[k].length ? page[k] : tplPage[k] || []);
    const view = document.getElementById('app-view');
    DESIGN_RULES = [];
    // 0) site-wide design tokens
    const vars = Object.entries(((siteContent.design || {}).vars) || {}).filter(([k, v]) => /^--[a-z0-9-]+$/.test(k) && /^(#[0-9a-f]{6}|\d+(\.\d+)?(px|rem))$/i.test(v));
    let dtag = document.getElementById('hj-design-css');
    if (!dtag) { dtag = document.createElement('style'); dtag.id = 'hj-design-css'; document.head.appendChild(dtag); }
    dtag.textContent = vars.length ? ':root{' + vars.map(([k, v]) => k + ':' + v).join(';') + '}' : '';
    // 1) sections: tag in template order, rebuild custom ones, then order / hide / style
    if (view) {
      view.querySelectorAll(':scope > [data-hj-custom]').forEach((s) => s.remove());
      [...view.children].forEach((s, i) => { if (!s.dataset.hjSec) s.dataset.hjSec = 'sec-' + i; });
      const lib = siteContent.library || [];
      [...(tplPage.custom || []), ...(page.custom || [])].forEach((c) => {
        const src = c.type === 'library' ? lib.find((l) => l.id === c.ref) : c;
        if (!src) return;
        const s = document.createElement('section');
        s.dataset.hjSec = 'custom:' + c.id;
        s.dataset.hjCustom = '1';
        s.setAttribute('style', `padding:${src.type === 'spacer' ? num(src.height || 64, 400) + 'px 0' : src.type === 'divider' ? '2rem 1.5rem' : '4.5rem 1.5rem'};background:${HEX.test(src.bg || '') ? src.bg : 'transparent'}${HEX.test(src.color || '') ? ';color:' + src.color : ''}`);
        s.innerHTML = customSectionHtml(src);
        view.appendChild(s);
      });
      const all = [...view.children];
      const order = pick('order').filter((k) => all.some((s) => s.dataset.hjSec === k));
      const rank = (s) => { const i = order.indexOf(s.dataset.hjSec); return i >= 0 ? i : order.length + Number(String(s.dataset.hjSec).replace(/\D/g, '') || 999); };
      all.sort((a, b) => rank(a) - rank(b)).forEach((s) => view.appendChild(s));
      const hidden = [...(tplPage.hidden || []), ...(page.hidden || [])];
      const secStyle = { ...(tplPage.sectionStyle || {}), ...(page.sectionStyle || {}) };
      all.forEach((s) => { s.hidden = hidden.includes(s.dataset.hjSec); applySectionStyle(`#app-view > [data-hj-sec="${CSS.escape(s.dataset.hjSec)}"]`, secStyle[s.dataset.hjSec]); });
    }
    // 1b) design elements, placed inside their section (sections that are not positioned become the reference box)
    document.querySelectorAll('[data-hj-design]').forEach((x) => x.remove());
    document.querySelectorAll('.hj-el-host').forEach((x) => x.classList.remove('hj-el-host'));
    layers.forEach((p) => (p.els || []).forEach((e) => {
      const host = GLOBAL_ROOTS.includes(e.sec) ? document.querySelector(e.sec) : view && view.querySelector(`:scope > [data-hj-sec="${CSS.escape(String(e.sec))}"]`);
      if (!host || !e.id) return;
      if (getComputedStyle(host).position === 'static') host.classList.add('hj-el-host');
      host.insertAdjacentHTML('beforeend', designElHtml(e));
    }));
    const sharedStyle = layers[0].sectionStyle || {};
    GLOBAL_ROOTS.forEach((sel) => applySectionStyle(sel, sharedStyle[sel]));
    const bg = (page.style && page.style.bg) || (tplPage.style && tplPage.style.bg);
    document.body.style.backgroundColor = bg && HEX.test(bg) ? bg : BODY_BG;
    // 2) element overrides: find every element first, then change them (keys are paths in the original template)
    const jobs = [];
    MISSING_KEYS = [];
    layers.forEach((p, li) => Object.entries(p.items || {}).forEach(([key, o]) => {
      const el = findContentEl(key);
      if (el) { const j = jobs.find(([x]) => x === el); if (j) Object.assign(j[1], o); else jobs.push([el, { ...o, __key: key }]); }
      else MISSING_KEYS.push({ key, layer: layers.length === 3 ? ['*', 'template', 'page'][li] : ['*', 'page'][li] });
    }));
    document.querySelectorAll('[data-hj-key]').forEach((el) => { if (!jobs.some(([j]) => j === el)) { restoreContentEl(el); el.removeAttribute('data-hj-key'); } });
    jobs.forEach(([el, o]) => applyContentItem(el, o));
    // 3) device-only visibility for sections and elements
    const rules = [];
    layers.forEach((p) => {
      (p.hideMobile || []).forEach((k) => rules.push(`@media (max-width:767px){[data-hj-sec="${CSS.escape(k)}"],[data-hj-key="${CSS.escape(k)}"]{display:none!important}}`));
      (p.hideDesktop || []).forEach((k) => rules.push(`@media (min-width:768px){[data-hj-sec="${CSS.escape(k)}"],[data-hj-key="${CSS.escape(k)}"]{display:none!important}}`));
    });
    let tag = document.getElementById('hj-content-css');
    if (!tag) { tag = document.createElement('style'); tag.id = 'hj-content-css'; document.head.appendChild(tag); }
    tag.textContent = DESIGN_RULES.concat(rules).join('\n');
    // 4) page SEO (product pages set their own from product data)
    const seo = page.seo;
    if (seo && (seo.title || seo.description) && !route.startsWith('products/')) setPageSeo(seo.title, seo.description);
  }

  // Admin preview only: let /admin.html read and drive the content of this page
  if (IS_ADMIN_PREVIEW) {
    const TEXT_TAGS = 'h1,h2,h3,h4,h5,h6,p,a,button,li,blockquote,figcaption,label,span,small,strong,em,div,td,th,dt,dd';
    const pathFrom = (el, root, rootSel) => {
      const parts = [];
      for (let n = el; n && n !== root; n = n.parentElement) {
        if (n.dataset && n.dataset.hjId) { rootSel = `[data-hj-id="${n.dataset.hjId}"]`; break; }
        const same = [...n.parentElement.children].filter((x) => x.tagName === n.tagName);
        parts.unshift(n.tagName.toLowerCase() + ':nth-of-type(' + (same.indexOf(n) + 1) + ')');
      }
      return rootSel + (parts.length ? ' > ' + parts.join(' > ') : '');
    };
    const ownText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    // Any element on the page can be picked (like a design app), not only the ones listed in Layers
    const rootOf = (el) => {
      const sec = el.closest('#app-view > [data-hj-sec]');
      if (sec) return [sec, `[data-hj-sec="${sec.dataset.hjSec}"]`, 'page', sec.dataset.hjSec];
      const g = GLOBAL_ROOTS.find((x) => el.closest(x));
      return g ? [document.querySelector(g), g, 'global', g] : null;
    };
    const TAG_NAMES = { img: 'Image', svg: 'Icon', button: 'Button', a: 'Link', input: 'Input field', select: 'Dropdown', textarea: 'Text field', ul: 'List', ol: 'List',
      li: 'List item', nav: 'Menu', figure: 'Figure', form: 'Form', label: 'Label', header: 'Header', footer: 'Footer', article: 'Card', aside: 'Side box', video: 'Video', iframe: 'Embed', picture: 'Image', hr: 'Divider' };
    const elName = (el) => {
      const tag = el.tagName.toLowerCase(); const cls = String(el.getAttribute('class') || '').split(' ').find((c) => c && !/^(is-|hj-|active)/.test(c));
      if (TAG_NAMES[tag]) return TAG_NAMES[tag] + (cls && tag !== 'img' ? ' · ' + cls.replace(/[-_]+/g, ' ') : '');
      return cls ? cls.replace(/[-_]+/g, ' ').replace(/^./, (c) => c.toUpperCase()) : 'Box';
    };
    function describeEl(el) {
      const R = rootOf(el); if (!R || el === R[0]) return null;
      const [root, rootSel, scope, section] = R;
      const card = el.closest('.product-card');
      if (card) {
        const ck = el === card ? '.product-card' : pathFrom(el, card, '.product-card');
        el.dataset.hjEdit = ck;
        const tag = el.tagName.toLowerCase();
        return { key: ck, scope: 'global', section, tag, kind: tag === 'img' ? 'image' : 'box', generic: true, repeat: true,
          label: 'All product cards · ' + elName(el), text: '', hasMarkup: false, src: tag === 'img' ? el.getAttribute('src') || '' : '', alt: '', href: '' };
      }
      const key = el.dataset.hjEdit || el.dataset.hjKey || pathFrom(el, root, rootSel);
      const o = ORIG.get(el); const tag = (o ? o.tag : el.tagName).toLowerCase();
      const isImg = tag === 'img';
      const hasText = !isImg && tag !== 'svg' && (ownText(el) || (tag === 'a' && !!el.textContent.trim()));
      const kind = isImg ? 'image' : el.hasAttribute('data-hj-frame') ? 'frame' : hasText ? (tag === 'a' ? 'link' : 'text') : 'box';
      el.dataset.hjEdit = key;
      return { key, scope, section, tag, kind, generic: true, label: elName(el),
        text: hasText ? (o ? new DOMParser().parseFromString(o.html, 'text/html').body.textContent : el.textContent).trim().replace(/\s+/g, ' ') : '',
        hasMarkup: hasText && el.children.length > 0, src: isImg ? (o ? o.src : el.getAttribute('src')) || '' : '', alt: isImg ? (o ? o.alt : el.getAttribute('alt')) || '' : '',
        href: tag === 'a' ? (o ? o.href : el.getAttribute('href')) || '' : '' };
    }
    // What a click picks: Alt = exactly what is under the pointer; otherwise a frame, an already listed element, or the deepest element
    function pickTarget(t, alt) {
      if (!t || !t.closest) return null;
      const svg = t.closest('svg'); if (svg) t = svg;
      if (alt) return t;
      return t.closest('[data-hj-frame]') || t.closest('[data-hj-edit]') || t;
    }
    const skip = (el) => el.closest('.product-card, svg, script, style, [aria-hidden="true"], [data-hj-custom], input, select, textarea, .slide-drawer, [data-hj-design], [data-hj-frame] *');
    window.__hjAdmin = {
      route: contentRoute,
      setContent(c) {
        adminDrivesContent = true;
        siteContent = c || { pages: {} };
        if (!document.getElementById('hj-edit-css')) {
          const st = document.createElement('style');
          st.id = 'hj-edit-css';
          st.textContent = '.hj-editing [data-hj-edit]:hover{outline:1px dashed #C56B82;outline-offset:2px;cursor:pointer}.hj-editing [data-hj-sec]:hover{outline:1px dashed rgba(197, 107, 130,.45);outline-offset:-1px}';
          document.head.appendChild(st);
        }
        document.documentElement.classList.add('hj-editing');
        if (contentRoute().startsWith('p/')) handleRoute(); else applySiteContent(); // landing pages exist only once their draft arrives
      },
      scan(extraKeys) {
        const view = document.getElementById('app-view');
        const roots = [...[...view.children].map((s) => [s, `[data-hj-sec="${s.dataset.hjSec}"]`, 'page', s.dataset.hjSec]),
          ...GLOBAL_ROOTS.map((sel) => [document.querySelector(sel), sel, 'global', sel]).filter(([r]) => r)];
        const sections = [...view.children].map((s) => ({ key: s.dataset.hjSec, custom: !!s.dataset.hjCustom,
          label: ((s.querySelector('h1,h2,h3') || {}).textContent || '').trim() || s.getAttribute('aria-label') ||
            String(s.id || s.className || 'Section').split(' ')[0].replace(/[-_]+/g, ' ').replace(/^./, (c) => c.toUpperCase()) }));
        const items = [];
        roots.forEach(([root, , scope, section]) => root.querySelectorAll(':scope > [data-hj-design]').forEach((el) => {
          const key = el.dataset.hjKey || `[data-hj-id="${el.dataset.hjId}"]`;
          const type = el.className.match(/hj-el-(\w+)/)[1];
          const o = ORIG.get(el);
          const kind = { text: 'text', badge: 'text', button: 'link' }[type] || 'design';
          items.push({ key, scope, section, design: el.dataset.hjId.slice(3), type, tag: el.tagName.toLowerCase(), kind,
            text: kind !== 'design' ? (o ? new DOMParser().parseFromString(o.html, 'text/html').body.textContent : el.textContent).trim() : '', hasMarkup: false, src: '', alt: '',
            href: type === 'button' ? (o ? o.href : el.getAttribute('href')) || '' : '' });
          el.dataset.hjEdit = key;
        }));
        roots.forEach(([root, rootSel, scope, section]) => root.querySelectorAll('[data-hj-frame]').forEach((el) => {
          const key = el.dataset.hjKey || pathFrom(el, root, rootSel);
          items.push({ key, scope, section, tag: el.tagName.toLowerCase(), kind: 'frame', text: '', hasMarkup: false, src: '', alt: '', href: '' });
          el.dataset.hjEdit = key;
        }));
        roots.forEach(([root, rootSel, scope, section]) => {
          if (root.dataset.hjCustom) return;
          root.querySelectorAll(TEXT_TAGS + ',img').forEach((el) => {
            if (skip(el)) return;
            const isImg = el.tagName === 'IMG';
            if (!isImg && !ownText(el) && !(el.tagName === 'A' && el.textContent.trim())) return;
            if (!isImg && el.parentElement.closest(TEXT_TAGS) && el.parentElement.closest(TEXT_TAGS) !== root && ownText(el.parentElement.closest(TEXT_TAGS))) return;
            const key = el.dataset.hjKey || pathFrom(el, root, rootSel);
            const o = ORIG.get(el);
            items.push({ key, scope, section, tag: (o ? o.tag : el.tagName).toLowerCase(), kind: isImg ? 'image' : el.tagName === 'A' ? 'link' : 'text',
              text: isImg ? '' : (o ? new DOMParser().parseFromString(o.html, 'text/html').body.textContent : el.textContent).trim().replace(/\s+/g, ' '),
              hasMarkup: !isImg && el.children.length > 0,
              src: isImg ? (o ? o.src : el.getAttribute('src')) : '', alt: isImg ? (o ? o.alt : el.getAttribute('alt')) || '' : '',
              href: el.tagName === 'A' ? (o ? o.href : el.getAttribute('href')) || '' : '' });
            el.dataset.hjEdit = key;
          });
        });
        // elements picked on the canvas, and every element that has saved edits, are layers too
        const listed = new Set(items.map((i) => i.key));
        const layerKeys = Object.values((siteContent && siteContent.pages) || {}).flatMap((pg) => Object.keys(pg.items || {}));
        [...(extraKeys || []), ...layerKeys].forEach((k) => {
          if (listed.has(k)) return;
          const el = findContentEl(k); const d = el && describeEl(el);
          if (d && d.key === k) { items.push(d); listed.add(k); }
        });
        const overflow = [...view.children, ...GLOBAL_ROOTS.map((s) => document.querySelector(s)).filter(Boolean)]
          .filter((s) => !s.hidden && s.scrollWidth > s.clientWidth + 2 && getComputedStyle(s).overflowX === 'visible').map((s) => s.dataset.hjSec || GLOBAL_ROOTS.find((g) => s.matches(g)));
        return { route: contentRoute(), title: document.title, sections, items, overflow, width: window.innerWidth, missing: MISSING_KEYS.slice(),
          h1: [...view.querySelectorAll('h1')].filter((h) => !h.closest('[hidden]')).length };
      },
      describe(key) { const el = findContentEl(key) || document.querySelector('[data-hj-edit="' + CSS.escape(key) + '"]'); return el ? describeEl(el) : null; },
      // The element's parents up to its section, for the "select parent" path in the admin
      chain(key) {
        const el = findContentEl(key) || document.querySelector('[data-hj-edit="' + CSS.escape(key) + '"]'); const R = el && rootOf(el); if (!R) return [];
        const out = [];
        for (let p = el.parentElement; p && p !== R[0] && out.length < 6; p = p.parentElement) {
          if (p.matches('.pdp-container, .container') && p.parentElement === R[0]) break;
          out.unshift({ key: p.dataset.hjEdit || p.dataset.hjKey || pathFrom(p, R[0], R[1]), label: elName(p) });
        }
        return out;
      },
      highlight(key) {
        document.querySelectorAll('.hj-admin-hl').forEach((e) => { e.classList.remove('hj-admin-hl'); e.style.outline = ''; });
        const el = document.querySelector('[data-hj-edit="' + CSS.escape(key) + '"]') || document.querySelector('[data-hj-sec="' + CSS.escape(key) + '"]') ||
          (GLOBAL_ROOTS.includes(key) ? document.querySelector(key) : null);
        if (!el) return;
        if (el.matches('[data-hj-edit]')) { const r = el.getBoundingClientRect(); if (r.top < 0 || r.bottom > window.innerHeight) el.scrollIntoView({ block: 'center' }); return; }
        el.classList.add('hj-admin-hl');
        el.style.outline = '2px solid #C56B82';
        el.style.outlineOffset = '3px';
        el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
    };
    // Click an element in the preview to edit it; links do not navigate while editing
    document.addEventListener('click', (e) => {
      if (!window.__hjContentMode || e.target.closest('#hj-ed, #hj-hover')) return;
      const sec = e.target.closest('#app-view > [data-hj-sec]');
      const shared = GLOBAL_ROOTS.find((g) => e.target.closest(g));
      if (!sec && !shared && !e.target.closest('a')) return;
      e.preventDefault();
      e.stopPropagation();
      const t = pickTarget(e.target, e.altKey);
      const item = t && !t.matches('#app-view > [data-hj-sec]') && !GLOBAL_ROOTS.some((g) => t.matches(g)) ? describeEl(t) : null;
      window.parent.postMessage({ type: 'hj-content-select', key: item ? item.key : null, item, section: sec ? sec.dataset.hjSec : shared || null, add: e.shiftKey }, location.origin);
    }, true);
    // Hover outline with the element's name, on whatever a click would pick
    const hov = document.createElement('div');
    hov.id = 'hj-hover';
    hov.style.cssText = 'position:fixed;pointer-events:none;z-index:2147482999;outline:1px solid #7B61FF;outline-offset:0;display:none;font:11px/1.4 system-ui,sans-serif';
    hov.innerHTML = '<span style="position:absolute;left:-1px;top:-19px;background:#7B61FF;color:#fff;padding:1px 6px;border-radius:3px 3px 3px 0;white-space:nowrap"></span>';
    document.addEventListener('DOMContentLoaded', () => document.body.appendChild(hov));
    let hovEl = null;
    document.addEventListener('pointermove', (e) => {
      if (!window.__hjContentMode || e.buttons) { hov.style.display = 'none'; return; }
      const t = e.target.closest && !e.target.closest('#hj-ed') && (e.target.closest('#app-view') || GLOBAL_ROOTS.some((g) => e.target.closest(g))) ? pickTarget(e.target, e.altKey) : null;
      if (!t || t.matches('#app-view > [data-hj-sec]')) { hov.style.display = 'none'; hovEl = null; return; }
      if (t !== hovEl) { hovEl = t; hov.firstChild.textContent = elName(t) + (e.altKey ? '' : '  ·  Alt+click = inside'); }
      const r = t.getBoundingClientRect();
      Object.assign(hov.style, { display: 'block', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
      hov.firstChild.style.top = r.top < 20 ? (r.height + 1) + 'px' : '-19px';
    }, { passive: true });
  }

  // ===== Canvas editor (admin preview only): select, drag, resize, rotate, smart guides, snapping, grid =====
  // The page is never re-laid out here: moves are previewed as a temporary CSS rule, and on release the
  // new offset/size goes to the admin, which saves it per breakpoint and re-applies the content.
  if (IS_ADMIN_PREVIEW) {
    const ED = { keys: [], locked: [], drag: null, crop: null, dropAt: null, prefs: { grid: false, guides: true, snap: true, rulers: false, size: 8, cols: 12, gutter: 24, margin: 40, threshold: 6 } };
    const bpNow = () => (window.innerWidth >= 1025 ? 'd' : window.innerWidth >= 768 ? 't' : 'm');
    const elOf = (k) => document.querySelector('[data-hj-key="' + CSS.escape(k) + '"]') || document.querySelector('[data-hj-edit="' + CSS.escape(k) + '"]');
    const visible = (el) => el && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
    const sectionOf = (el) => el.closest('#app-view > [data-hj-sec]') || GLOBAL_ROOTS.map((g) => el.closest(g)).find(Boolean) || document.body;
    const translateOf = (el) => { const t = getComputedStyle(el).translate; if (!t || t === 'none') return [0, 0]; const [x, y] = t.split(' ').map(parseFloat); return [x || 0, y || 0]; };
    const rotateOf = (el) => parseFloat(getComputedStyle(el).rotate) || 0;
    const ACCENT = '#E0457B';

    const css = document.createElement('style');
    css.textContent = `#hj-ed{position:fixed;inset:0;pointer-events:none;z-index:2147483000;font:11px/1.4 system-ui,sans-serif}
      #hj-ed .box{position:absolute;border:1.5px solid #C56B82;box-sizing:border-box;pointer-events:auto;cursor:move;touch-action:none}
      #hj-ed .box.multi{border-style:dashed;cursor:default}#hj-ed .box.locked{border-color:#999;cursor:not-allowed}
      #hj-ed .h{position:absolute;width:10px;height:10px;background:#fff;border:1.5px solid #C56B82;border-radius:2px;box-sizing:border-box}
      #hj-ed .nw{left:-6px;top:-6px;cursor:nwse-resize}#hj-ed .n{left:50%;top:-6px;margin-left:-5px;cursor:ns-resize}#hj-ed .ne{right:-6px;top:-6px;cursor:nesw-resize}
      #hj-ed .e{right:-6px;top:50%;margin-top:-5px;cursor:ew-resize}#hj-ed .se{right:-6px;bottom:-6px;cursor:nwse-resize}#hj-ed .s{left:50%;bottom:-6px;margin-left:-5px;cursor:ns-resize}
      #hj-ed .sw{left:-6px;bottom:-6px;cursor:nesw-resize}#hj-ed .w{left:-6px;top:50%;margin-top:-5px;cursor:ew-resize}
      #hj-ed .rot{left:50%;top:-30px;margin-left:-7px;width:14px;height:14px;border-radius:50%;cursor:grab}
      #hj-ed .rot::after{content:'';position:absolute;left:5px;top:13px;width:1px;height:14px;background:#C56B82}
      #hj-ed .g{position:absolute;background:${ACCENT}}#hj-ed .gv{width:1px}#hj-ed .gh{height:1px}
      #hj-ed .lbl{position:absolute;background:${ACCENT};color:#fff;padding:1px 5px;border-radius:3px;white-space:nowrap;transform:translate(-50%,-50%)}
      #hj-ed .tag{position:absolute;background:#6A1E33;color:#fff;padding:2px 6px;border-radius:3px;white-space:nowrap}
      #hj-ed .tb{position:absolute;display:flex;gap:2px;padding:4px;background:#1C1417;border-radius:999px;box-shadow:0 6px 20px rgba(0,0,0,.3);pointer-events:auto;transform:translateX(-50%)}
      #hj-ed .tb button{all:unset;box-sizing:border-box;min-width:30px;height:30px;padding:0 8px;display:grid;place-items:center;border-radius:999px;color:#FFF3F5;cursor:pointer;font:600 12px/1 system-ui,sans-serif}
      #hj-ed .tb button:hover{background:rgba(255,255,255,.16)}#hj-ed .tb .sep{width:1px;margin:6px 2px;background:rgba(255,255,255,.2)}
      #hj-ed .box.crop{border:2px dashed #FFF3F5;cursor:grab;box-shadow:0 0 0 9999px rgba(0, 0, 0,.35)}
      #hj-ed .drop{position:absolute;border:2px dashed ${ACCENT};background:rgba(224,69,123,.08);box-sizing:border-box}
      #hj-ed .rul{position:absolute;background:#FBF7F1;color:#6A1E33;font:9px/1 system-ui,sans-serif;overflow:hidden;box-shadow:0 0 0 1px rgba(197, 107, 130,.4)}
      #hj-ed .rh{left:0;right:0;top:0;height:16px;background-image:linear-gradient(90deg,rgba(107,74,46,.55) 1px,transparent 1px),linear-gradient(90deg,rgba(107,74,46,.3) 1px,transparent 1px);background-size:100px 16px,10px 5px;background-repeat:repeat-x}
      #hj-ed .rv{left:0;top:16px;bottom:0;width:16px;background-image:linear-gradient(rgba(107,74,46,.55) 1px,transparent 1px),linear-gradient(rgba(107,74,46,.3) 1px,transparent 1px);background-size:16px 100px,5px 10px;background-repeat:repeat-y}
      #hj-ed .rul span{position:absolute;white-space:nowrap}#hj-ed .rv span{writing-mode:vertical-rl;transform:rotate(180deg)}
      #hj-ed .rsel{position:absolute;background:rgba(224,69,123,.25)}
      #hj-ed .gridl{position:absolute;inset:0}#hj-ed .col{position:absolute;top:0;bottom:0;background:rgba(224,69,123,.05);border-left:1px solid rgba(224,69,123,.22);border-right:1px solid rgba(224,69,123,.22)}`;
    document.head.appendChild(css);
    const dragCss = document.createElement('style');
    document.head.appendChild(dragCss);
    const layer = document.createElement('div');
    layer.id = 'hj-ed';
    document.body.appendChild(layer);

    const div = (cls, st, txt) => { const d = document.createElement('div'); d.className = cls; Object.assign(d.style, st); if (txt != null) d.textContent = txt; layer.appendChild(d); return d; };

    function drawGrid() {
      if (!ED.prefs.grid) return;
      const p = ED.prefs;
      const g = div('gridl', {});
      g.style.backgroundImage = `linear-gradient(rgba(197, 107, 130,.16) 1px,transparent 1px),linear-gradient(90deg,rgba(197, 107, 130,.16) 1px,transparent 1px)`;
      g.style.backgroundSize = `${p.size * 4}px ${p.size * 4}px`;
      const usable = window.innerWidth - p.margin * 2;
      const colW = (usable - (p.cols - 1) * p.gutter) / p.cols;
      for (let i = 0; i < p.cols && colW > 0; i++) div('col', { left: p.margin + i * (colW + p.gutter) + 'px', width: colW + 'px' });
    }

    // Top and left rulers in page pixels; the selection's extent is marked on both
    function drawRulers() {
      if (!ED.prefs.rulers) return;
      const h = div('rul rh', {}); const v = div('rul rv', {});
      v.style.backgroundPosition = `0 ${-(window.scrollY % 100) - 0}px, 0 ${-(window.scrollY % 10)}px`;
      for (let x = 100; x < window.innerWidth; x += 100) { const sp = document.createElement('span'); sp.style.left = x + 3 + 'px'; sp.style.top = '2px'; sp.textContent = x; h.appendChild(sp); }
      for (let y = 100 - (window.scrollY % 100); y < window.innerHeight; y += 100) { const sp = document.createElement('span'); sp.style.top = y + 3 - 16 + 'px'; sp.style.left = '2px'; sp.textContent = Math.round(y + window.scrollY); v.appendChild(sp); }
      ED.keys.forEach((k) => {
        const el = elOf(k); if (!visible(el)) return; const r = el.getBoundingClientRect();
        div('rsel', { left: r.left + 'px', top: '0', width: r.width + 'px', height: '16px' });
        div('rsel', { left: '0', top: Math.max(16, r.top) + 'px', width: '16px', height: Math.max(0, r.bottom - Math.max(16, r.top)) + 'px' });
      });
    }
    // Small toolbar above the selection, like a design app; it posts commands to the admin
    function drawToolbar(r, k, locked, multi) {
      const isFrame = (el) => el && (el.classList.contains('hj-el-frame') ? !!el.querySelector('img') : el.tagName === 'IMG');
      const btns = multi ? [['group', 'Group', 'Group / ungroup (Ctrl+G)'], ['align', 'Align', 'Align and distribute'], ['del', '🗑', 'Delete (Delete)']]
        : locked ? [['lock', '🔓 Unlock', 'Unlock']]
          : [['dup', '⧉', 'Duplicate (Ctrl+D)'], ...(isFrame(elOf(k)) ? [['crop', '✂ Crop', 'Crop: drag the photo, scroll to zoom (or double-click it)']] : []),
            ['front', '⤒', 'Bring to front (Shift+])'], ['back', '⤓', 'Send to back (Shift+[)'], ['lock', '🔒', 'Lock'], ['del', '🗑', 'Delete (Delete)']];
      const tb = div('tb', { left: Math.max(90, Math.min(window.innerWidth - 90, r.left + r.width / 2)) + 'px', top: (r.top > 70 ? r.top - 46 : r.bottom + 30) + 'px' });
      btns.forEach(([cmd, label, title]) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.cmd = cmd; b.title = title; b.textContent = label; tb.appendChild(b); });
    }

    function draw(guides) {
      layer.textContent = '';
      drawGrid();
      drawRulers();
      if (ED.dropAt) div('drop', ED.dropAt);
      if (ED.crop) {
        const r = ED.crop.el.getBoundingClientRect();
        const box = div('box crop', { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
        box.dataset.key = ED.crop.key;
        div('tag', { left: r.left + 'px', top: Math.max(0, r.bottom + 6) + 'px' }, `Crop · drag the photo${ED.crop.frame ? ' · scroll to zoom ' + ED.crop.zoom.toFixed(2) + '×' : ''} · Enter to finish, Esc to cancel`);
        return;
      }
      const single = ED.keys.length === 1;
      ED.keys.forEach((k) => {
        const el = elOf(k);
        if (!visible(el)) return;
        const r = el.getBoundingClientRect();
        const locked = ED.locked.includes(k);
        const box = div('box' + (single ? '' : ' multi') + (locked ? ' locked' : ''), { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
        box.dataset.key = k;
        if (single && !locked) {
          ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w', 'rot'].forEach((h) => { const d = document.createElement('div'); d.className = 'h ' + h; d.dataset.h = h; box.appendChild(d); });
          const [tx, ty] = translateOf(el);
          div('tag', { left: r.left + 'px', top: Math.max(0, r.bottom + 6) + 'px' }, `${Math.round(r.width)} × ${Math.round(r.height)}  ·  X ${Math.round(tx)}  Y ${Math.round(ty)}`);
        }
        if (single && !ED.drag) drawToolbar(r, k, locked, false);
      });
      if (ED.keys.length > 1 && !ED.drag) {
        const rs = ED.keys.map(elOf).filter(visible).map((e) => e.getBoundingClientRect());
        if (rs.length) { const L = Math.min(...rs.map((x) => x.left)); const R = Math.max(...rs.map((x) => x.right)); const T = Math.min(...rs.map((x) => x.top)); const B = Math.max(...rs.map((x) => x.bottom)); drawToolbar({ left: L, top: T, width: R - L, bottom: B }, null, false, true); }
      }
      (guides || []).forEach((g) => {
        if (g.v != null) div('g gv', { left: g.v + 'px', top: g.from + 'px', height: Math.max(1, g.to - g.from) + 'px' });
        if (g.h != null) div('g gh', { top: g.h + 'px', left: g.from + 'px', width: Math.max(1, g.to - g.from) + 'px' });
        if (g.label) div('lbl', { left: g.lx + 'px', top: g.ly + 'px' }, g.label);
      });
    }

    // Lines an element may snap to: its section, the page centre, other editable elements in the section, grid columns
    function snapTargets(el) {
      const sec = sectionOf(el).getBoundingClientRect();
      const xs = [sec.left, sec.left + sec.width / 2, sec.right, window.innerWidth / 2];
      const ys = [sec.top, sec.top + sec.height / 2, sec.bottom];
      const others = [...sectionOf(el).querySelectorAll('[data-hj-edit]')].filter((o) => o !== el && !el.contains(o) && !o.contains(el) && visible(o))
        .map((o) => o.getBoundingClientRect()).filter((r) => r.width && r.height);
      others.forEach((r) => { xs.push(r.left, r.left + r.width / 2, r.right); ys.push(r.top, r.top + r.height / 2, r.bottom); });
      if (ED.prefs.grid) {
        const p = ED.prefs; const colW = (window.innerWidth - p.margin * 2 - (p.cols - 1) * p.gutter) / p.cols;
        for (let i = 0; i < p.cols && colW > 0; i++) { const l = p.margin + i * (colW + p.gutter); xs.push(l, l + colW); }
      }
      return { xs, ys, sec, others };
    }

    function snap(vals, targets) {
      let best = null;
      vals.forEach((v, i) => targets.forEach((t) => { const d = t - v; if (Math.abs(d) <= ED.prefs.threshold && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, t, i }; }));
      return best;
    }

    function setDragRule(k, decl) {
      const sel = `html [data-hj-key="${CSS.escape(k)}"],html [data-hj-edit="${CSS.escape(k)}"]`;
      dragCss.textContent = `${sel}{${decl.map((d) => d + '!important').join(';')}}`;
    }

    // Toolbar buttons act on pointerdown: the overlay is redrawn often, so a click could be lost between down and up
    layer.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('[data-cmd]'); if (!b) return;
      e.preventDefault(); e.stopPropagation();
      if (b.dataset.cmd === 'crop') { startCrop(ED.keys[0]); return; }
      window.parent.postMessage({ type: 'hj-cmd', cmd: b.dataset.cmd, keys: ED.keys.slice() }, location.origin);
    }, true);

    // Crop mode: the photo moves inside its frame (focus point) and zooms (frames); the frame keeps its size
    const pct = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : 50; };
    function startCrop(k) {
      const el = elOf(k); if (!el) return;
      const img = el.tagName === 'IMG' ? el : el.querySelector('img'); if (!img) return;
      const [fx, fy] = (img.style.objectPosition || getComputedStyle(img).objectPosition).split(' ').map(pct);
      const zm = /scale\(([\d.]+)\)/.exec(img.style.transform || '');
      ED.crop = { key: k, el, img, frame: el !== img, fx, fy, zoom: zm ? Number(zm[1]) : 1, start: null };
      ED.crop.orig = { fx, fy, zoom: ED.crop.zoom };
      draw();
    }
    function cropApply() {
      const C = ED.crop; const pos = `${Math.round(C.fx)}% ${Math.round(C.fy)}%`;
      C.img.style.setProperty('object-position', pos, 'important');
      if (C.frame) { C.img.style.transformOrigin = pos; C.img.style.transform = `scale(${C.zoom})`; }
    }
    function endCrop(save) {
      const C = ED.crop; if (!C) return; ED.crop = null;
      // A website photo goes back to its CSS rules (the saved focus arrives with the next render); a frame is rebuilt on render
      if (!C.frame) C.img.style.removeProperty('object-position');
      if (!save) { if (C.frame) { Object.assign(C, C.orig); cropApply(); } draw(); return; }
      window.parent.postMessage({ type: 'hj-crop', key: C.key, fx: Math.round(C.fx), fy: Math.round(C.fy), zoom: Math.round(C.zoom * 100) / 100 }, location.origin);
    }
    layer.addEventListener('pointerdown', (e) => {
      if (!ED.crop || !e.target.closest('.box.crop')) return;
      e.preventDefault(); e.stopPropagation();
      const r = ED.crop.el.getBoundingClientRect();
      ED.crop.start = { x: e.clientX, y: e.clientY, fx: ED.crop.fx, fy: ED.crop.fy, w: r.width, h: r.height };
    }, true);
    window.addEventListener('pointermove', (e) => {
      const C = ED.crop; if (!C || !C.start) return;
      const S = C.start; const k = 100 / C.zoom; // dragging the photo right shows more of its left side
      C.fx = Math.max(0, Math.min(100, S.fx - (e.clientX - S.x) / S.w * k));
      C.fy = Math.max(0, Math.min(100, S.fy - (e.clientY - S.y) / S.h * k));
      cropApply();
    });
    window.addEventListener('pointerup', () => { if (ED.crop) ED.crop.start = null; });
    layer.addEventListener('wheel', (e) => {
      if (!ED.crop || !ED.crop.frame || !e.target.closest('.box.crop')) return;
      e.preventDefault();
      ED.crop.zoom = Math.max(1, Math.min(4, ED.crop.zoom * (e.deltaY < 0 ? 1.06 : 1 / 1.06)));
      cropApply(); draw();
    }, { passive: false });
    document.addEventListener('keydown', (e) => { if (ED.crop && (e.key === 'Enter' || e.key === 'Escape')) { e.preventDefault(); e.stopImmediatePropagation(); endCrop(e.key === 'Enter'); } }, true);

    // Images dragged in from the admin's Media panel: onto a frame or image = replace, anywhere else = a new framed image there
    const dropTarget = (x, y) => {
      layer.style.display = 'none'; const hit = document.elementFromPoint(x, y); layer.style.display = '';
      if (!hit) return null;
      const frame = hit.closest('.hj-el-frame'); if (frame) return { kind: 'frame', el: frame, key: frame.dataset.hjEdit };
      const pf = hit.closest('[data-hj-frame]'); if (pf) return { kind: 'pframe', el: pf, key: pf.dataset.hjEdit };
      const img = hit.tagName === 'IMG' && hit.dataset.hjEdit ? hit : null; if (img) return { kind: 'img', el: img, key: img.dataset.hjEdit };
      const sec = hit.closest('#app-view > [data-hj-sec]') || GLOBAL_ROOTS.map((g) => hit.closest(g)).find(Boolean);
      return sec ? { kind: 'section', el: sec, section: sec.dataset.hjSec || GLOBAL_ROOTS.find((g) => sec.matches(g)) } : null;
    };
    const isImgDrag = (e) => e.dataTransfer && [...e.dataTransfer.types].includes('text/hj-img');
    document.addEventListener('dragover', (e) => {
      if (!window.__hjContentMode || !isImgDrag(e)) return;
      e.preventDefault(); e.dataTransfer.dropEffect = 'copy';
      const t = dropTarget(e.clientX, e.clientY);
      const r = t && t.el.getBoundingClientRect();
      ED.dropAt = r ? { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' } : null;
      draw();
    });
    document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) { ED.dropAt = null; draw(); } });
    document.addEventListener('drop', (e) => {
      if (!window.__hjContentMode || !isImgDrag(e)) return;
      e.preventDefault(); ED.dropAt = null; draw();
      const src = e.dataTransfer.getData('text/hj-img'); const t = dropTarget(e.clientX, e.clientY);
      if (!t || !src) return;
      const r = t.el.getBoundingClientRect();
      window.parent.postMessage({ type: 'hj-drop', src, kind: t.kind, key: t.key || null, section: t.section || null,
        x: Math.round((e.clientX - r.left) / Math.max(1, r.width) * 1000) / 10, y: Math.round(e.clientY - r.top) }, location.origin);
    });

    layer.addEventListener('pointerdown', (e) => {
      const box = e.target.closest('.box');
      if (!box || box.classList.contains('locked') || box.classList.contains('crop')) return;
      if (box.classList.contains('multi')) {
        // Several elements (a group or a Shift selection) move together; unlocked ones only
        e.preventDefault();
        const items = ED.keys.filter((k) => !ED.locked.includes(k)).map((k) => { const el = elOf(k); if (!visible(el)) return null; const [tx, ty] = translateOf(el); return { k, el, tx, ty }; }).filter(Boolean);
        ED.drag = { mode: 'many', items, mx: e.clientX, my: e.clientY, out: null };
        return;
      }
      e.preventDefault();
      const k = box.dataset.key; const el = elOf(k);
      const r = el.getBoundingClientRect(); const [tx, ty] = translateOf(el);
      ED.drag = { k, el, mode: e.target.dataset.h === 'rot' ? 'rotate' : e.target.dataset.h ? 'resize' : 'move', dir: e.target.dataset.h || '',
        mx: e.clientX, my: e.clientY, r, tx, ty, w: el.offsetWidth, h: el.offsetHeight, rot: rotateOf(el), t: snapTargets(el), out: null };
      try { box.setPointerCapture(e.pointerId); } catch (err) { /* some pointers (pens, synthetic) cannot be captured; the drag still works */ }
    });

    // Move/up are heard on the window: the selection box is redrawn while dragging, so it cannot own the gesture
    window.addEventListener('pointermove', (e) => {
      const D = ED.drag; if (!D) return;
      let dx = e.clientX - D.mx; let dy = e.clientY - D.my;
      if (D.mode === 'many') {
        // shortcut: no snapping while moving several elements; align them with the Align buttons afterwards
        if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
        D.out = D.items.map((it) => ({ key: it.k, pos: { x: Math.round(it.tx + dx), y: Math.round(it.ty + dy) } }));
        dragCss.textContent = D.out.map((o) => `html [data-hj-key="${CSS.escape(o.key)}"],html [data-hj-edit="${CSS.escape(o.key)}"]{translate:${o.pos.x}px ${o.pos.y}px!important}`).join('\n');
        draw();
        return;
      }
      const guides = [];
      const { sec, xs, ys, others } = D.t;
      if (D.mode === 'move') {
        if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; } // Shift keeps the move straight
        const L = D.r.left + dx; const T = D.r.top + dy;
        if (ED.prefs.snap) {
          const sx = snap([L, L + D.r.width / 2, L + D.r.width], xs);
          if (sx) { dx += sx.d; if (ED.prefs.guides) guides.push({ v: sx.t, from: Math.min(sec.top, T), to: Math.max(sec.bottom, T + D.r.height) }); }
          const sy = snap([T, T + D.r.height / 2, T + D.r.height], ys);
          if (sy) { dy += sy.d; if (ED.prefs.guides) guides.push({ h: sy.t, from: Math.min(sec.left, L), to: Math.max(sec.right, L + D.r.width) }); }
          // Equal spacing between the nearest neighbours on the same row
          const nl = L + (sx ? sx.d : 0); const nt = T + (sy ? sy.d : 0);
          const row = others.filter((o) => o.bottom > nt && o.top < nt + D.r.height);
          const left = row.filter((o) => o.right <= nl).sort((a, b) => b.right - a.right)[0];
          const right = row.filter((o) => o.left >= nl + D.r.width).sort((a, b) => a.left - b.left)[0];
          if (left && right && !sx) {
            const gl = nl - left.right; const gr = right.left - (nl + D.r.width);
            if (Math.abs(gl - gr) <= ED.prefs.threshold * 2) {
              dx += (gr - gl) / 2; const g = Math.round((gl + gr) / 2); const cy = nt + D.r.height / 2;
              guides.push({ h: cy, from: left.right, to: left.right + g, label: g + ' px', lx: left.right + g / 2, ly: cy - 9 });
              guides.push({ h: cy, from: right.left - g, to: right.left, label: g + ' px', lx: right.left - g / 2, ly: cy - 9 });
            }
          }
        }
        const fl = D.r.left + dx; const ft = D.r.top + dy;
        if (ED.prefs.guides) {
          // Distance to the section edges
          guides.push({ h: ft + D.r.height / 2, from: sec.left, to: fl, label: Math.round(fl - sec.left) + ' px', lx: (sec.left + fl) / 2, ly: ft + D.r.height / 2 - 9 });
          guides.push({ v: fl + D.r.width / 2, from: sec.top, to: ft, label: Math.round(ft - sec.top) + ' px', lx: fl + D.r.width / 2 + 22, ly: (sec.top + ft) / 2 });
        }
        D.out = { x: Math.round(D.tx + dx), y: Math.round(D.ty + dy) };
        setDragRule(D.k, [`translate:${D.out.x}px ${D.out.y}px`]);
      } else if (D.mode === 'resize') {
        let w = D.w; let h = D.h; let x = D.tx; let y = D.ty;
        if (D.dir.includes('e')) w = D.w + dx;
        if (D.dir.includes('w')) { w = D.w - dx; x = D.tx + dx; }
        if (D.dir.includes('s')) h = D.h + dy;
        if (D.dir.includes('n')) { h = D.h - dy; y = D.ty + dy; }
        if (e.shiftKey && D.dir.length === 2) { const ratio = D.w / D.h; h = w / ratio; } // Shift keeps proportions
        if (ED.prefs.snap && ED.prefs.grid) { w = Math.round(w / ED.prefs.size) * ED.prefs.size; h = Math.round(h / ED.prefs.size) * ED.prefs.size; }
        w = Math.max(16, Math.round(w)); h = Math.max(12, Math.round(h));
        D.out = { w, h, x: Math.round(x), y: Math.round(y) };
        setDragRule(D.k, [`width:${w}px`, `height:${h}px`, `box-sizing:border-box`, `translate:${D.out.x}px ${D.out.y}px`].concat(INLINE_TAGS.test(D.el.tagName) ? ['display:inline-block'] : []));
      } else {
        const cx = D.r.left + D.r.width / 2; const cy = D.r.top + D.r.height / 2;
        let deg = Math.round(Math.atan2(e.clientY - cy, e.clientX - cx) * 180 / Math.PI + 90);
        if (ED.prefs.snap) { const near = Math.round(deg / 45) * 45; if (Math.abs(near - deg) <= 4) deg = near; }
        if (deg > 180) deg -= 360;
        D.out = { r: deg };
        setDragRule(D.k, [`rotate:${deg}deg`]);
        guides.push({ label: deg + '°', lx: cx, ly: D.r.top - 44 });
      }
      draw(guides);
    });

    window.addEventListener('pointerup', () => {
      const D = ED.drag; ED.drag = null;
      if (!D) return;
      if (D.mode === 'many') { if (D.out) window.parent.postMessage({ type: 'hj-pos-many', bp: bpNow(), list: D.out }, location.origin); else draw(); return; }
      if (D.out) window.parent.postMessage({ type: 'hj-pos', key: D.k, bp: bpNow(), pos: D.out }, location.origin);
      else draw();
    });

    // Double-click a text element on the canvas to type into it; Enter or clicking away saves, Esc cancels
    layer.addEventListener('dblclick', (e) => {
      const box = e.target.closest('.box');
      if (!box || box.classList.contains('locked')) return;
      const el = elOf(box.dataset.key);
      if (el && (el.tagName === 'IMG' || (el.classList.contains('hj-el-frame') && el.querySelector('img')))) { startCrop(box.dataset.key); return; }
      if (!el || el.tagName === 'IMG' || el.children.length || !el.textContent.trim() || el.closest('.product-card')) return;
      const before = el.textContent;
      ED.editing = el;
      layer.style.display = 'none';
      el.contentEditable = 'plaintext-only';
      el.focus();
      document.getSelection().selectAllChildren(el);
      const done = (save) => {
        el.removeEventListener('blur', onBlur); el.removeEventListener('keydown', onKey);
        el.contentEditable = 'false'; el.removeAttribute('contenteditable'); ED.editing = null; layer.style.display = '';
        const text = el.textContent.replace(/\s+/g, ' ').trim();
        if (save && text && text !== before.trim()) window.parent.postMessage({ type: 'hj-text', key: box.dataset.key, text }, location.origin);
        else { el.textContent = before; draw(); }
      };
      const onBlur = () => done(true);
      const onKey = (k) => { if (k.key === 'Enter' && !k.shiftKey) { k.preventDefault(); done(true); } if (k.key === 'Escape') { k.preventDefault(); done(false); } k.stopPropagation(); };
      el.addEventListener('blur', onBlur); el.addEventListener('keydown', onKey);
    });

    // Editor shortcuts typed while the canvas has focus are handled by the admin, exactly like when its own panels have focus
    document.addEventListener('keydown', (e) => {
      if (!window.__hjContentMode || ED.editing || e.target.closest('input, textarea, select, [contenteditable]')) return;
      const mod = e.ctrlKey || e.metaKey; const k = e.key.toLowerCase();
      if ((mod && ['z', 'y', 'd', 'c', 'v', 'g'].includes(k)) || (!mod && ['delete', 'backspace', 'escape', '[', ']', 'g', '?'].includes(k))) {
        e.preventDefault();
        window.parent.postMessage({ type: 'hj-key', key: k, mod, shift: e.shiftKey }, location.origin);
      }
    });

    // Arrow keys nudge the selection (Shift = 10px)
    document.addEventListener('keydown', (e) => {
      if (!window.__hjContentMode || ED.keys.length !== 1 || !/^Arrow/.test(e.key) || ED.locked.includes(ED.keys[0])) return;
      e.preventDefault();
      const el = elOf(ED.keys[0]); if (!el) return;
      const [tx, ty] = translateOf(el); const step = e.shiftKey ? 10 : 1;
      const x = tx + (e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0);
      const y = ty + (e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0);
      setDragRule(ED.keys[0], [`translate:${x}px ${y}px`]);
      draw();
      clearTimeout(ED.nudge);
      ED.nudge = setTimeout(() => window.parent.postMessage({ type: 'hj-pos', key: ED.keys[0], bp: bpNow(), pos: { x, y } }, location.origin), 250);
    });

    let raf;
    const redraw = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (!ED.drag) draw(); }); };
    window.addEventListener('scroll', redraw, { passive: true });
    window.addEventListener('resize', redraw);
    setInterval(() => { if ((ED.keys.length || ED.prefs.grid) && !ED.drag) draw(); }, 400); // follow animations and late images

    Object.assign(window.__hjAdmin, {
      bp: bpNow,
      icons: () => EL_ICONS,
      graphics: () => GRAPHICS,
      // Replay an element's entrance animation so it can be checked before saving
      replay(key) { const el = elOf(key); if (!el) return; el.classList.remove('hj-in'); el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; requestAnimationFrame(() => el.classList.add('hj-in')); },
      select(keys, locked) { if (ED.crop) endCrop(true); ED.keys = (keys || []).filter(Boolean); ED.locked = locked || []; dragCss.textContent = ''; draw(); },
      crop(key) { startCrop(key); },
      prefs(p) { Object.assign(ED.prefs, p || {}); draw(); },
      // Geometry for align / distribute / centre, measured on the live page
      rects(keys) {
        return keys.map((k) => {
          const el = elOf(k); if (!visible(el)) return null;
          const r = el.getBoundingClientRect(); const s = sectionOf(el).getBoundingClientRect(); const [tx, ty] = translateOf(el);
          return { key: k, left: r.left, top: r.top, width: r.width, height: r.height, w: el.offsetWidth, h: el.offsetHeight, tx, ty,
            sec: { left: s.left, top: s.top, width: s.width, height: s.height }, page: window.innerWidth };
        }).filter(Boolean);
      }
    });
    const setContent = window.__hjAdmin.setContent;
    window.__hjAdmin.setContent = (c) => { setContent(c); dragCss.textContent = ''; redraw(); };
  }

  // Admin live preview: /admin.html embeds /?hjpreview=1#products/<id> and posts unsaved product edits here
  if (IS_ADMIN_PREVIEW) {
    window.addEventListener('message', (e) => {
      if (e.origin !== location.origin || !e.data || e.data.type !== 'hj-preview-product') return;
      const p = e.data.product;
      const i = state.products.findIndex((x) => x.id === p.id);
      if (i >= 0) state.products[i] = p; else state.products.push(p);
      const view = document.getElementById('app-view');
      const y = window.scrollY;
      if (view) { renderPDP(view, p.id); window.scrollTo(0, y); }
      window.parent.postMessage({ type: 'hj-preview-rendered' }, location.origin);
    });
  }

  window.addEventListener('hashchange', handleRoute);
  window.addEventListener('DOMContentLoaded', () => {
    updateBadges();
    handleRoute();
    loadProducts();
    loadSiteContent();
    restoreSavedEdits();
    refreshCustomer();
    // Escape closes whatever drawer or pop-up is open
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      window.HJ.closeCart();
      const open = (id) => { const m = document.getElementById(id); return m && getComputedStyle(m).display !== 'none'; };
      if (open('patron-login-modal')) window.HJ.closeClientLoginPopup();
      if (open('appointment-modal')) window.HJ.closeAppointmentModal();
      if (open('track-order-modal')) window.HJ.closeTrackOrderModal();
    });
    initPatronLoginTrigger();
    if (sessionStorage.getItem('hj_editor_active') === 'true') {
      setTimeout(() => window.HJ.toggleEditorMode(true), 250);
    }
  });
})();
