# Component inventory: GIVA → House of Jewelux

GIVA homepage sections, in page order, as measured at 1024px wide (Shopify section ids, heights in px).

| # | GIVA section | Height | What it is | House of Jewelux component | Status |
|---|---|---|---|---|---|
| 1 | announcement-bar | 31 | rotating offer line, 2 links | announcement bar in `index.html` | Done |
| 2 | header | 216 | logo, search, stores, account, wishlist, cart; mega menu (by price, by type with sub-types, by occasion, by style, by recipient, metal & karat, gift store) | header + mega menus (Gold, Silver, Collections, Our Story) | Done |
| 3 | top_metal_toggle | 26 | Gold / Silver switch | store switch in header | Done |
| 4 | row_layout (hero) | 309 | full-width banner | homepage hero slider | Done |
| 5 | category circles | 223 | Bestsellers, New Launch, Rings, Bracelets, Pendants, Earrings, Men (14 images) | category tiles on store home | Done |
| 6 | slideshow | 269 | campaign slides (10 images) | store slider (`initStoreSlider`) | Done |
| 7 | row_layout ×3 | 24–226 | promo strips | offer strip | Done |
| 8 | "Gifting Made Easy" | 206 | 6 gift tiles | gifts by bond (Gold store) | Done on Gold; Silver needs recipient data |
| 9 | multicolumn ×3 | 80–257 | icon tiles, price bands, occasions | assurance pills, occasions | Done |
| 10 | featured_collection | 535 | product rail | `initRail` product rails | Done |
| 11 | "Shop by Colour" | 274 | 4 colour tiles | colour swatches (Gold store) | Done |
| 12 | curated_collection_slider | 55 | collection chips | collection chips | Done |
| 13 | "Shop by Bond" | 108 | 12 recipient circles | gifts by bond | Done (Gold) |
| 14 | "Explore Now" grid | 2,647 | 72-image product grid | store product grid | Done |
| 15 | footer | 2,800 | Quick links, Financials, Info, Contact, newsletter, app, partners, Popular Searches (~120 SEO links) | footer | Done (no app/partners; popular-search links limited to real categories) |

## Shared components
| Component | GIVA | House of Jewelux |
|---|---|---|
| Product card | image + hover image, wishlist heart, badge, title, price, MRP strike, discount % | `renderProductCard` (same parts) |
| Cart drawer | slide-in right | `renderCartDrawer` |
| Search box | overlay with products, collections, suggested queries | search drawer: collections, products, "view all" → results page |
| Filters | drawer on mobile, sidebar on desktop | store filters + mobile "Filters" panel |
| Breadcrumbs | on PLP, PDP, article (BreadcrumbList schema) | store, product and blog pages |
| Newsletter | footer form | footer form → `/api/newsletter` |
| Popups | login prompt, offer popups | first-visit modal (`?nomodal=1` turns off) |
