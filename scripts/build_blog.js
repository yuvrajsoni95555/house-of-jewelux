#!/usr/bin/env node
/**
 * Blog builder: content/blog/*.md  ->  data/blog.json, blog/index.html, blog/<slug>/index.html, blog/rss.xml, sitemap.xml
 *
 * Run after adding or editing a post (and after changing index.html, since the blog pages are copies of it):
 *     node scripts/build_blog.js
 * No dependencies. The blog pages are the normal website shell with their own <title>, meta, Open Graph,
 * canonical URL, JSON-LD and the article pre-rendered for search engines; app.js renders the interactive page.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SITE = 'https://houseofjewelux.com';
const SRC = path.join(ROOT, 'content', 'blog');

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slugify = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const SAFE_URL = /^(https:\/\/|\/(?!\/)|#|mailto:|tel:)/i;

// ---------- frontmatter (a small YAML subset: key: value, [a, b] lists, true/false, quoted strings) ----------
function parseFrontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  if (!m) throw new Error('missing --- frontmatter --- block');
  const data = {};
  m[1].split(/\r?\n/).forEach((line) => {
    const kv = /^([A-Za-z][\w]*):\s*(.*)$/.exec(line.trim());
    if (!kv) return;
    let v = kv[2].trim();
    if (/^\[.*\]$/.test(v)) v = v.slice(1, -1).split(',').map((x) => x.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
    else if (v === 'true' || v === 'false') v = v === 'true';
    else v = v.replace(/^["']|["']$/g, '');
    data[kv[1]] = v;
  });
  return { data, body: m[2] };
}

// ---------- markdown (headings, paragraphs, lists, blockquotes, code, images with captions, links, bold/italic) ----------
function inline(s) {
  let out = esc(s);
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  out = out.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, src) => (SAFE_URL.test(src) ? `<img src="${src}" alt="${alt}" loading="lazy">` : alt));
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, href) => {
    const raw = href.replace(/&amp;/g, '&');
    if (!SAFE_URL.test(raw)) return t;
    return `<a href="${href}"${/^https:/.test(raw) ? ' target="_blank" rel="noopener"' : ''}>${t}</a>`;
  });
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  return out;
}
function markdown(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const html = []; const toc = []; const used = new Set();
  let para = []; let list = null; let quote = []; let code = null; let table = [];
  const flushPara = () => { if (para.length) { html.push(`<p>${inline(para.join(' '))}</p>`); para = []; } };
  const flushList = () => { if (list) { html.push(`<${list.tag}>${list.items.map((i) => `<li>${inline(i)}</li>`).join('')}</${list.tag}>`); list = null; } };
  const flushQuote = () => { if (quote.length) { html.push(`<blockquote><p>${inline(quote.join(' '))}</p></blockquote>`); quote = []; } };
  // | a | b | rows; the first row is the header, |---| rows are skipped
  const cells = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => inline(c.trim()));
  const flushTable = () => { if (table.length) { const [h, ...rows] = table.filter((r) => !/^\s*\|?[\s:|-]+\|?\s*$/.test(r)); html.push(`<div class="table-wrap"><table><thead><tr>${cells(h).map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${cells(r).map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`); table = []; } };
  const flush = () => { flushPara(); flushList(); flushQuote(); flushTable(); };
  for (const line of lines) {
    if (code) {
      if (/^```/.test(line)) { html.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`); code = null; } else code.push(line);
      continue;
    }
    if (/^```/.test(line)) { flush(); code = []; continue; }
    let m;
    if (/^\s*\|.*\|\s*$/.test(line)) { flushPara(); flushList(); flushQuote(); table.push(line); continue; }
    flushTable();
    if ((m = /^(#{2,4})\s+(.+)$/.exec(line))) {
      flush();
      const level = m[1].length; let id = slugify(m[2]) || 'section'; let n = 2; while (used.has(id)) id = slugify(m[2]) + '-' + n++;
      used.add(id);
      if (level <= 3) toc.push({ id, text: m[2].replace(/[*`]/g, ''), level });
      html.push(`<h${level} id="${id}">${inline(m[2])}</h${level}>`);
      continue;
    }
    if ((m = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)\s*$/.exec(line))) {
      flush();
      // ![alt](/videos/x.mp4 "caption") plays the video, with /videos/x.webp as its poster
      if (SAFE_URL.test(m[2]) && /\.mp4$/i.test(m[2])) html.push(`<figure><video controls playsinline preload="none" poster="${esc(m[2].replace(/\.mp4$/i, '.webp'))}" aria-label="${esc(m[1])}"><source src="${esc(m[2])}" type="video/mp4"></video>${m[3] ? `<figcaption>${inline(m[3])}</figcaption>` : ''}</figure>`);
      else if (SAFE_URL.test(m[2])) html.push(`<figure><img src="${esc(m[2])}" alt="${esc(m[1])}" loading="lazy">${m[3] ? `<figcaption>${inline(m[3])}</figcaption>` : ''}</figure>`);
      continue;
    }
    if ((m = /^>\s?(.*)$/.exec(line))) { flushPara(); flushList(); quote.push(m[1]); continue; }
    if ((m = /^\s*[-*]\s+(.+)$/.exec(line)) || (m = /^\s*\d+[.)]\s+(.+)$/.exec(line))) {
      flushPara(); flushQuote();
      const tag = /^\s*\d/.test(line) ? 'ol' : 'ul';
      if (!list || list.tag !== tag) { flushList(); list = { tag, items: [] }; }
      list.items.push(m[1]);
      continue;
    }
    if (/^\s*(---|\*\*\*)\s*$/.test(line)) { flush(); html.push('<hr>'); continue; }
    if (!line.trim()) { flush(); continue; }
    flushList(); flushQuote(); para.push(line.trim());
  }
  if (code) html.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`);
  flush();
  return { html: html.join('\n'), toc };
}

// Self-check of the markdown rules (runs on every build; a failure stops the build)
(function selfCheck() {
  const assert = (ok, what) => { if (!ok) throw new Error('markdown self-check failed: ' + what); };
  const r = markdown('## Hello *World*\n\nA **b** [x](https://e.com) and [bad](javascript:alert(1)).\n\n- one\n- two\n\n> quote\n\n![Alt](/images/a.jpg "Cap")\n\n```\n<b>\n```\n## Hello World');
  assert(r.html.includes('<h2 id="hello-world">Hello <em>World</em></h2>'), 'heading + id');
  assert(r.html.includes('<strong>b</strong>') && r.html.includes('href="https://e.com"'), 'inline');
  assert(!r.html.includes('javascript:'), 'unsafe link removed');
  assert(r.html.includes('<ul><li>one</li><li>two</li></ul>'), 'list');
  assert(r.html.includes('<blockquote><p>quote</p></blockquote>'), 'quote');
  assert(r.html.includes('<figcaption>Cap</figcaption>'), 'figure');
  assert(r.html.includes('&lt;b&gt;'), 'code escaped');
  const t = markdown('| A | B |\n|---|---|\n| 1 | **2** |\n\n![V](/videos/v.mp4 "Cap")');
  assert(t.html.includes('<thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td>1</td><td><strong>2</strong></td></tr></tbody>'), 'table');
  assert(t.html.includes('poster="/videos/v.webp"') && t.html.includes('<source src="/videos/v.mp4"'), 'video');
  assert(r.toc.length === 2 && r.toc[1].id === 'hello-world-2', 'toc + unique ids');
  assert(parseFrontmatter('---\ntags: [a, b]\nfeatured: true\ntitle: "X: y"\n---\nbody').data.title === 'X: y', 'frontmatter');
})();

// ---------- read posts ----------
const REQUIRED = ['title', 'slug', 'excerpt', 'date', 'author', 'category', 'coverImage'];
const files = fs.existsSync(SRC) ? fs.readdirSync(SRC).filter((f) => /\.md$/i.test(f) && !/^readme/i.test(f)) : [];
const posts = [];
for (const f of files) {
  const { data, body } = parseFrontmatter(fs.readFileSync(path.join(SRC, f), 'utf8'));
  const missing = REQUIRED.filter((k) => !data[k]);
  if (missing.length) throw new Error(`${f}: missing ${missing.join(', ')}`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date)) throw new Error(`${f}: date must be YYYY-MM-DD`);
  const slug = slugify(data.slug);
  if (data.draft === true) { console.log(`skip draft: ${f}`); continue; }
  // scheduled post: a future date stays hidden until a build runs on or after that day
  if (data.date > new Date().toISOString().slice(0, 10)) { console.log(`skip scheduled (${data.date}): ${f}`); continue; }
  if (posts.some((p) => p.slug === slug)) throw new Error(`${f}: duplicate slug ${slug}`);
  const { html, toc } = markdown(body);
  const words = body.replace(/[#>*`\-[\]()!]/g, ' ').split(/\s+/).filter(Boolean).length;
  posts.push({
    slug, title: data.title, excerpt: data.excerpt, date: data.date, updated: data.updated || data.date,
    author: data.author, authorAvatar: data.authorAvatar || '', authorBio: data.authorBio || '',
    category: data.category, tags: Array.isArray(data.tags) ? data.tags : data.tags ? [data.tags] : [],
    coverImage: data.coverImage, coverAlt: data.coverAlt || data.title, featured: data.featured === true,
    // Google title, description and keywords set per article in the admin; the defaults are the title, summary and tags
    seoTitle: data.seoTitle || `${data.title} | House of Jewelux Blog`, seoDescription: data.seoDescription || data.excerpt, keywords: Array.isArray(data.keywords) ? data.keywords : data.keywords ? [data.keywords] : [],
    readingTime: Math.max(1, Math.round(words / 200)), words, toc, html
  });
}
posts.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

// ---------- data for the app ----------
fs.writeFileSync(path.join(ROOT, 'data', 'blog.json'), JSON.stringify({ generated: new Date().toISOString(), posts }, null, 1) + '\n');

// ---------- static pages: the site shell with the page's own SEO tags and pre-rendered content ----------
const shell = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const abs = (u) => (/^https:\/\//.test(u) ? u : SITE + '/' + String(u).replace(/^\//, ''));
const fmtDate = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
function page({ title, desc, url, image, type, ld, body, noindex, canonical, keywords }) {
  const head = [
    '<base href="/">',
    `<link rel="canonical" href="${esc(canonical || url)}">`,
    ...(noindex ? ['<meta name="robots" content="noindex, follow">'] : []),
    `<meta property="og:type" content="${type}">`, `<meta property="og:site_name" content="House of Jewelux">`,
    `<meta property="og:title" content="${esc(title)}">`, `<meta property="og:description" content="${esc(desc)}">`,
    `<meta property="og:url" content="${url}">`, `<meta property="og:image" content="${esc(abs(image))}">`,
    `<meta name="twitter:card" content="summary_large_image">`, `<meta name="twitter:title" content="${esc(title)}">`,
    `<meta name="twitter:description" content="${esc(desc)}">`, `<meta name="twitter:image" content="${esc(abs(image))}">`,
    `<link rel="alternate" type="application/rss+xml" title="House of Jewelux Blog" href="${SITE}/blog/rss.xml">`,
    `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`
  ].join('\n  ');
  let out = shell
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(desc)}">`)
    .replace(/<meta name="keywords" content="[^"]*">/, (m) => (keywords ? `<meta name="keywords" content="${esc(keywords)}">` : m))
    .replace(/\s*<link rel="canonical" href="[^"]*">/, '')
    .replace(/\s*<meta (?:property="og:|name="twitter:)[^>]*>/g, '') // the homepage's own share tags; this page adds its own below
    .replace('<meta charset="UTF-8">', `<meta charset="UTF-8">\n  ${head}`)
    .replace(/(<main id="app-view">)[\s\S]*?(<\/main>)/, (_, open, close) => `${open}\n${body}\n  ${close}`); // a function, so "$" in posts stays literal
  if (!out.includes('<base href="/">') || !out.includes(body.slice(0, 40))) throw new Error('index.html changed shape: could not build the blog shell');
  return out;
}
const write = (rel, content) => { const p = path.join(ROOT, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, content); };

// remove pages of posts that no longer exist (or became drafts)
const blogDir = path.join(ROOT, 'blog');
if (fs.existsSync(blogDir)) fs.readdirSync(blogDir, { withFileTypes: true }).filter((d) => d.isDirectory() && !posts.some((p) => p.slug === d.name))
  .forEach((d) => fs.rmSync(path.join(blogDir, d.name), { recursive: true, force: true }));

const LIST_TITLE = 'Blog | House of Jewelux';
const LIST_DESC = 'Jewellery care, style guides and stories of Indian craft from the House of Jewelux atelier in Jaipur.';
write('blog/index.html', page({
  title: LIST_TITLE, desc: LIST_DESC, url: SITE + '/blog/', image: posts[0] ? posts[0].coverImage : '/images/house_of_jewelux_official_logo.png', type: 'website',
  ld: { '@context': 'https://schema.org', '@type': 'Blog', name: 'House of Jewelux Blog', url: SITE + '/blog/', blogPost: posts.map((p) => ({ '@type': 'BlogPosting', headline: p.title, url: `${SITE}/blog/${p.slug}/`, datePublished: p.date })) },
  body: `<section class="container blog-pre"><h1>Blog</h1><p>${esc(LIST_DESC)}</p><ul>${posts.map((p) => `<li><a href="/blog/${p.slug}/">${esc(p.title)}</a> <time datetime="${p.date}">${fmtDate(p.date)}</time><p>${esc(p.excerpt)}</p></li>`).join('')}</ul></section>`
}));
for (const p of posts) {
  const url = `${SITE}/blog/${p.slug}/`;
  write(`blog/${p.slug}/index.html`, page({
    title: p.seoTitle, desc: p.seoDescription, url, image: p.coverImage, type: 'article', keywords: (p.keywords.length ? p.keywords : p.tags).join(', '),
    ld: { '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, description: p.seoDescription, image: [abs(p.coverImage)], datePublished: p.date, dateModified: p.updated,
      author: { '@type': 'Organization', name: p.author }, publisher: { '@type': 'Organization', name: 'House of Jewelux', logo: { '@type': 'ImageObject', url: SITE + '/images/house_of_jewelux_official_logo.png' } },
      mainEntityOfPage: url, articleSection: p.category, keywords: (p.keywords.length ? p.keywords : p.tags).join(', '), wordCount: p.words },
    body: `<article class="container blog-pre"><p><a href="/blog/">← All articles</a></p><h1>${esc(p.title)}</h1><p>${esc(p.author)} · <time datetime="${p.date}">${fmtDate(p.date)}</time> · ${p.readingTime} min read</p><img src="${esc(p.coverImage)}" alt="${esc(p.coverAlt)}">${p.html}</article>`
  }));
}

// ---------- storefront pages: /silver-jewellery/, /gold-jewellery/, one page per category, one page per product (data/stores.json) ----------
const storeCfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'stores.json'), 'utf8'));
const products = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'products.json'), 'utf8')).filter((p) => !['draft', 'archived'].includes(p.status));
// same rules as app.js: an explicit product.store wins; else Silver = every 925 silver piece (rhodium or gold-plated), Gold = solid gold only
const isSilver = (p) => (p.store ? p.store === 'silver' : /silver|925/i.test(p.metal || ''));
const isSolidGold = (p) => (p.store ? p.store === 'gold' : /gold/i.test(p.metal || '') && !isSilver(p) && !/plated|vermeil/i.test(p.metal || ''));
// Admin collections (data/collections.json): active ones get /<store>/<slug>/ like a category; they list only their own store's pieces
const colFile = path.join(ROOT, 'data', 'collections.json');
const collections = fs.existsSync(colFile) ? (JSON.parse(fs.readFileSync(colFile, 'utf8')).collections || []) : [];
// same rule as app.js inCategory: by product type, by price (Everyday Essentials) or every piece (Gifting)
const inCategory = (c, p) => (c.all ? true : c.maxPrice ? p.price < c.maxPrice : (c.types || [c.id]).includes(p.category));
const productUrl = (p) => `${SITE}/products/${p.handle || p.id}/`;
const paras = (t) => (t ? t.split(/\n\n+/).map((x) => `<p>${esc(x)}</p>`).join('') : '');
const storeUrls = [];
const money = (n) => '₹' + Number(n).toLocaleString('en-IN');
for (const s of storeCfg.stores) {
  const items = products.filter((p) => (s.finish === 'gold' ? isSolidGold(p) : isSilver(p)));
  const pages = [{ cat: null, list: items }].concat(storeCfg.categories.map((c) => ({ cat: c, list: items.filter((p) => inCategory(c, p)) })).filter((x) => x.list.length),
    collections.filter((c) => c.status === 'active' && c.store === s.finish && !storeCfg.categories.some((x) => x.id === c.slug))
      .map((c) => ({ cat: { id: c.slug, name: c.name, col: c }, list: items.filter((p) => (p.collections || []).includes(c.slug)) })));
  for (const { cat, list } of pages) {
    const rel = `${s.slug}/${cat ? cat.id + '/' : ''}`;
    const url = `${SITE}/${rel}`;
    const col = cat && cat.col;
    const name = col ? cat.name : cat ? `${s.menu} ${cat.name}` : s.name;
    const crumbs = [['Home', SITE + '/'], [s.name, `${SITE}/${s.slug}/`]].concat(cat ? [[cat.name, url]] : []);
    write(`${rel}index.html`, page({
      title: col ? col.seoTitle || `${name} | House of Jewelux` : cat ? `${name} | House of Jewelux` : s.seoTitle, desc: col ? col.seoDesc || col.description || s.tagline : cat ? `${name}: ${s.tagline}` : s.seoDesc,
      url, image: (col && (col.image || col.heroDesktop)) || s.hero, type: 'website', noindex: col && col.noindex, canonical: col && col.canonical,
      ld: [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name, url, description: s.tagline,
        mainEntity: { '@type': 'ItemList', numberOfItems: list.length, itemListElement: list.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.name, url: productUrl(p) })) } },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: u })) }],
      body: `<section class="container blog-pre"><p>${crumbs.map(([n, u]) => `<a href="${u.replace(SITE, '')}">${esc(n)}</a>`).join(' / ')}</p><h1>${esc(name)}</h1><p>${esc(s.tagline)}</p>${paras(col ? col.description : cat ? (s.intros || {})[cat.id] : s.intro)}${list.length ? '' : `<p>${esc(s.comingSoon || '')}</p>`}<ul>${list.map((p) => `<li><a href="/products/${esc(p.handle || p.id)}/">${esc(p.name)}</a> ${money(p.price)} · ${esc(p.metal)}</li>`).join('')}</ul></section>`
    }));
    if (!(col && col.noindex)) storeUrls.push({ loc: url, pri: cat ? '0.7' : '0.8' });
  }
}
// Product pages /products/<handle>/: one canonical address per product, in the one store its metal belongs to
const typeCats = storeCfg.categories.filter((c) => !c.all && !c.maxPrice);
const productDirs = new Set();
for (const p of products) {
  const s = storeCfg.stores.find((x) => (x.finish === 'gold' ? isSolidGold(p) : isSilver(p)));
  const cat = typeCats.find((c) => inCategory(c, p));
  const handle = p.handle || p.id;
  const url = productUrl(p);
  const desc = String(p.description || '').replace(/\s+/g, ' ').trim();
  const shortDesc = desc.length > 155 ? desc.slice(0, 152).replace(/\s+\S*$/, '') + '…' : desc;
  const crumbs = [['Home', SITE + '/']].concat(s ? [[s.name, `${SITE}/${s.slug}/`]] : [], s && cat ? [[cat.name, `${SITE}/${s.slug}/${cat.id}/`]] : [], [[p.name, url]]);
  const images = [p.image].concat(p.gallery || []).filter(Boolean).slice(0, 6).map(abs);
  productDirs.add(handle);
  write(`products/${handle}/index.html`, page({
    title: p.seoTitle || `${p.name} | House of Jewelux`, desc: p.seoDescription || shortDesc || `${p.name} in ${p.metal}.`, url, image: p.ogImage || p.image, type: 'product', noindex: p.noindex, canonical: p.canonical, // the admin's SEO fields win, as in app.js
    ld: [{ '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: desc, sku: p.sku || undefined, image: images, material: p.metal || undefined,
      brand: { '@type': 'Brand', name: 'House of Jewelux' },
      offers: { '@type': 'Offer', url, priceCurrency: 'INR', price: p.price, itemCondition: 'https://schema.org/NewCondition',
        availability: 'https://schema.org/' + ({ 'Out of Stock': 'OutOfStock', 'Pre-order': 'PreOrder', 'Made to Order': 'MadeToOrder' }[p.stockStatus] || 'InStock') } },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: u })) }],
    body: `<article class="container blog-pre"><p>${crumbs.map(([n, u]) => `<a href="${u.replace(SITE, '')}">${esc(n)}</a>`).join(' / ')}</p><h1>${esc(p.name)}</h1><img src="${esc(p.image)}" alt="${esc(p.imageAlt || p.name)}"><p>${money(p.price)} · ${esc(p.metal)}${p.stone ? ' · ' + esc(p.stone) : ''}</p><p>${esc(desc)}</p></article>`
  }));
  if (!p.noindex) storeUrls.push({ loc: url, pri: '0.6' });
}
// remove pages of products that were deleted or became drafts (only inside the generated products/ folder)
const prodRoot = path.join(ROOT, 'products');
fs.readdirSync(prodRoot, { withFileTypes: true }).filter((d) => d.isDirectory() && !productDirs.has(d.name)).forEach((d) => fs.rmSync(path.join(prodRoot, d.name), { recursive: true, force: true }));

// Info pages /about/, /contact/, /faq/, /size-guide/, /care-guide/, /policies/<name>/: app.js (infoPath) renders them, these give each its own SEO
const INFO = [
  ['about/', 'About House of Jewelux | Jaipur Silver & Gold Atelier', 'The story of House of Jewelux: certified 925 sterling silver and BIS hallmarked gold jewellery, handcrafted in our Jaipur atelier by founder Yuvraj Soni.', 'About House of Jewelux'],
  ['contact/', 'Contact Us | House of Jewelux', 'Reach the House of Jewelux atelier in Jaipur by phone, WhatsApp or email. Open Monday to Saturday, 10:30 AM to 8:00 PM IST.', 'Contact Us'],
  ['faq/', 'FAQ | House of Jewelux', 'Answers on hallmarking, 925 silver and gold purity, made-to-order timelines, shipping, 14-day returns and care for House of Jewelux pieces.', 'Frequently Asked Questions'],
  ['size-guide/', 'Ring & Bracelet Size Guide | House of Jewelux', 'Find your ring and bracelet size at home with the House of Jewelux size chart and simple measuring steps.', 'Size Guide'],
  ['care-guide/', 'Jewellery Care Guide | House of Jewelux', 'How to clean, store and care for sterling silver, gold and gemstone jewellery so it keeps its shine for years.', 'Jewellery Care Guide'],
  ['policies/shipping/', 'Shipping Policy | House of Jewelux', 'Free insured delivery across India on orders above ₹2,500, real-time tracking, and made-to-order timelines for gold pieces.', 'Shipping Policy'],
  ['policies/returns/', 'Returns Policy | House of Jewelux', 'Easy 14-day returns on House of Jewelux jewellery: what qualifies, how to start a return and when your refund arrives.', 'Returns Policy'],
  ['policies/exchange/', 'Exchange Policy | House of Jewelux', 'How to exchange a House of Jewelux piece for another size or design.', 'Exchange Policy'],
  ['policies/cancellation/', 'Cancellation Policy | House of Jewelux', 'When and how you can cancel a House of Jewelux order, including made-to-order gold pieces.', 'Cancellation Policy'],
  ['policies/privacy/', 'Privacy Policy | House of Jewelux', 'How House of Jewelux collects, uses and protects your personal information.', 'Privacy Policy'],
  ['policies/terms/', 'Terms & Conditions | House of Jewelux', 'The terms that apply when you shop with House of Jewelux.', 'Terms & Conditions'],
  ['policies/cookies/', 'Cookie Policy | House of Jewelux', 'How House of Jewelux uses cookies and how you can control them.', 'Cookie Policy'],
  ['policies/warranty/', 'Warranty | House of Jewelux', 'The House of Jewelux warranty on silver, plating and gold jewellery.', 'Warranty']
];
for (const [rel, title, desc, h1] of INFO) {
  const url = `${SITE}/${rel}`;
  write(`${rel}index.html`, page({ title, desc, url, image: 'images/authentic_chelsea_ring.webp', type: 'website',
    ld: [{ '@context': 'https://schema.org', '@type': rel === 'about/' ? 'AboutPage' : rel === 'contact/' ? 'ContactPage' : 'WebPage', name: h1, url, description: desc }],
    body: `<section class="container blog-pre"><p><a href="/">Home</a> / ${esc(h1)}</p><h1>${esc(h1)}</h1><p>${esc(desc)}</p></section>` }));
  storeUrls.push({ loc: url, pri: rel.startsWith('policies/') ? '0.3' : '0.5' });
}

// /gold-plated-jewellery/ (an earlier address) now opens Silver with the gold-plated finish selected
write('gold-plated-jewellery/index.html', `<!DOCTYPE html><html lang="en"><head>${(shell.match(/<!-- Google Tag Manager -->[\s\S]*?<!-- End Google Tag Manager -->/) || [''])[0]}<meta charset="UTF-8"><title>Gold-plated silver | House of Jewelux</title><meta name="robots" content="noindex"><link rel="canonical" href="${SITE}/silver-jewellery/"><meta http-equiv="refresh" content="0; url=/silver-jewellery/?finish=gold-plated"></head><body>${(shell.match(/<!-- Google Tag Manager \(noscript\) -->[\s\S]*?<!-- End Google Tag Manager \(noscript\) -->/) || [''])[0]}<a href="/silver-jewellery/?finish=gold-plated">Gold-plated silver</a></body></html>
`);

// ---------- 404.html: GitHub Pages serves it for unknown addresses, so a mistyped /blog/<slug>/ shows "Article not found" ----------
write('404.html', shell
  .replace('<meta charset="UTF-8">', '<meta charset="UTF-8">\n  <base href="/">\n  <meta name="robots" content="noindex">')
  .replace(/<title>[\s\S]*?<\/title>/, '<title>Page not found | House of Jewelux</title>')
  .replace(/\s*<link rel="canonical" href="[^"]*">/, ''));

// ---------- RSS ----------
write('blog/rss.xml', `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>House of Jewelux Blog</title><link>${SITE}/blog/</link><description>${esc(LIST_DESC)}</description><language>en-in</language>
<atom:link href="${SITE}/blog/rss.xml" rel="self" type="application/rss+xml"/>
${posts.map((p) => `<item><title>${esc(p.title)}</title><link>${SITE}/blog/${p.slug}/</link><guid>${SITE}/blog/${p.slug}/</guid><pubDate>${new Date(p.date + 'T00:00:00Z').toUTCString()}</pubDate><category>${esc(p.category)}</category><description>${esc(p.excerpt)}</description></item>`).join('\n')}
</channel></rss>
`);

// ---------- sitemap: the blog block between markers is rebuilt, the rest is kept ----------
const smPath = path.join(ROOT, 'sitemap.xml');
if (fs.existsSync(smPath)) {
  let sm = fs.readFileSync(smPath, 'utf8').replace(/\s*<!-- blog:start -->[\s\S]*?<!-- blog:end -->/, '').replace(/\s*<!-- stores:start -->[\s\S]*?<!-- stores:end -->/, '');
  // '#' addresses are one page to Google (everything after # is ignored); the real /products/ and store pages replace them
  sm = sm.replace(/\s*<url>\s*<loc>[^<]*#[^<]*<\/loc>[\s\S]*?<\/url>/g, '');
  const today = new Date().toISOString().slice(0, 10);
  sm = sm.replace(/\s*<\/urlset>\s*$/, `\n  <!-- stores:start -->\n${storeUrls.map((u) => `  <url>\n    <loc>${u.loc}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>${u.pri}</priority>\n  </url>`).join('\n')}\n  <!-- stores:end -->\n</urlset>\n`);
  const urls = [{ loc: SITE + '/blog/', lastmod: posts[0] ? posts[0].updated : new Date().toISOString().slice(0, 10), pri: '0.7' }, ...posts.map((p) => ({ loc: `${SITE}/blog/${p.slug}/`, lastmod: p.updated, pri: '0.6' }))];
  const block = `\n  <!-- blog:start -->\n${urls.map((u) => `  <url>\n    <loc>${u.loc}</loc>\n    <lastmod>${u.lastmod}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>${u.pri}</priority>\n  </url>`).join('\n')}\n  <!-- blog:end -->`;
  sm = sm.replace(/\s*<\/urlset>\s*$/, `${block}\n</urlset>\n`);
  fs.writeFileSync(smPath, sm);
}

console.log(`blog: ${posts.length} posts → data/blog.json, blog/index.html, ${posts.length} post pages, blog/rss.xml; stores: ${storeUrls.length} pages; sitemap.xml`);
