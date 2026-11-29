# GIVA.co page inventory (reference only)

Source: GIVA's public sitemap (`https://www.giva.co/sitemap.xml`, read 29 Nov 2026) and the public homepage. No login, no private pages.
Full URL lists are in [`urls/`](urls/): every public URL GIVA lists, so nothing is dropped silently.

| Sitemap | URLs | File |
|---|---|---|
| Products | 5,740 | `urls/sitemap_products.txt` |
| Collections | 1,243 | `urls/sitemap_collections.txt` |
| Pages | 120 | `urls/sitemap_pages.txt` |
| Blogs | 9 | `urls/sitemap_blogs.txt` |
| Articles | 3,094 | `urls/sitemap_articles.txt` |
| **Total** | **10,206** | |

GIVA runs on Shopify, so all URLs follow 7 templates. House of Jewelux needs the **template**, not 10,206 copies: its catalogue is 50 products. The table maps each GIVA template to the House of Jewelux page that plays that role.

## Page types

| # | Page type | GIVA URL pattern (example) | Main sections | House of Jewelux page | Status |
|---|---|---|---|---|---|
| 1 | Homepage | `/` | announcement bar, header + mega menu, metal toggle (Gold/Silver), category circles (Bestsellers, New, Rings, Bracelets, Pendants, Earrings, Men), hero slideshow, promo rows, "Gifting made easy", multi-column tiles, featured product rails, Shop by Colour, curated collection slider, Shop by Bond, "Explore now" product grid, footer | `/` (Silver storefront) | Done |
| 2 | Metal store landing | `/pages/gold`, `/pages/silver-homepage` | own palette, hero, category tiles, occasions, gifts by bond, rails | `/silver-jewellery/`, `/gold-jewellery/` | Done |
| 3 | Collection / PLP | `/collections/rings` (1,243 handles: category, price band, occasion, recipient, campaign, partner offers) | breadcrumb, title, filters (price, metal, colour, style, occasion), sort, product grid, load more, SEO copy | `/silver-jewellery/<category>/`, `#collections/<tag>` | Done (category, collection tag, price, stone, finish filters; sort) |
| 4 | Product detail | `/products/<handle>` | gallery + thumbs + zoom, title, price/MRP/discount, badges, variants/size, pincode delivery check, add to cart / buy now, offers, details & care accordions, reviews, similar & recently viewed rails, Product schema | `/products/<handle>/` (50 SEO pages) | Done (no real reviews yet: hidden by owner decision) |
| 5 | Search results | `/search?q=` + `/search/suggest.json` (products, collections, queries) | query, count, filters, sort, grid, empty state | `#search/<q>` + search drawer | **Added this pass** |
| 6 | Cart | cart drawer + `/cart` | items, qty, remove, coupon, subtotal, checkout | cart drawer, `#cart` | Done |
| 7 | Checkout | `checkout.giva.co` (Shopify) | contact, address, delivery, payment, confirmation | `#checkout` (Razorpay via API) | Done; online payment off until Razorpay keys are added |
| 8 | Wishlist | `/pages/wishlist`, `/pages/view-wishlist` | product cards, move to cart, empty state | `#wishlist` | Done (device storage) |
| 9 | Account | `/account`, `/pages/personal-info`, `/pages/orders`, `/pages/order-details`, `/pages/account-menu` | personal info, my orders, my addresses, my wishlist, log out | `#account` | **Extended this pass**: server orders, personal info, addresses |
| 10 | Order tracking | (in account / support) | order id lookup | `#track-order` (API `/orders/track`) | Done |
| 11 | Blog home + 9 blogs | `/blogs/tales`, `/blogs/how-to-guide`, `/blogs/spotlight-on-silver` … | article cards grid, pagination | `/blog/` (categories + search) | Done |
| 12 | Article | `/blogs/<blog>/<handle>` | H1, author (Person schema), date, body, images, breadcrumb, Article + BreadcrumbList schema, product links | `/blog/<slug>/` | Done; scheduling **added this pass** |
| 13 | Gifting pages | `/pages/gifting`, `/pages/gifts-for-her`, `/pages/gifts-for-him`, `/pages/birthday-gifting`, `/pages/anniversary-gifting`, `/pages/giva-gifts`, `/pages/gift-store` | recipient tiles, occasion tiles, price bands, rails | Gold store "gifts by bond" + occasions | Partial: needs recipient/occasion fields on products (owner) |
| 14 | Info pages | `/pages/about-giva`, `/pages/brand-promise`, `/pages/care`, `/pages/frequently-asked-questions`, `/pages/contact-us`, `/pages/support`, `/pages/store-locator`, `/pages/reviews`, `/pages/media-mentions`, `/pages/careers` | | `#about`, `#craftsmanship`, `#faq`, `#contact`, `#jewellery-care`, `#size-guide`, `#warranty` | Done (no store locator: one atelier; no careers/media) |
| 15 | Policies | `/pages/privacy-policy`, `/pages/terms-of-service`, `/pages/shipping-and-handling`, `/pages/international-shipping`, `/pages/offers-and-promotions` | | 18 policy routes (`#shipping-policy`, `#returns-policy`, `#exchange-policy`, `#privacy-policy`, `#terms-conditions` …) | Done |
| 16 | Campaign / game pages | `/pages/diwali`, `/pages/rakhi`, `/pages/scratch-card`, `/pages/roll-the-dice`, `/pages/valentines` … (~45) | seasonal hero + rails, games | Studio landing pages `#p/<slug>` (admin-built) | Template exists; campaigns are the owner's to create |
| 17 | Personalised / made to order | `/pages/personalised-jewellery`, `/pages/engraved-jewellery`, `/pages/gold-make-to-order`, `/pages/mto-orders` | configurator, preview | `#custom-order` (bespoke request form → API) | Done as request form |
| 18 | Partner offer collections | `/collections/cred-*`, `/collections/paytm-*`, `/collections/gpay-*` (~250) | | — | Not applicable (no payment partner deals) |
| 19 | App / wallet / franchise | `/pages/wallet_faq`, `/pages/franchise`, `/pages/app-rewards-page`, `/pages/kiosk-page` | | — | Not applicable (no app, wallet or franchise) |

## Collection handles by prefix (top 30)
cred 82 · paytm 48 · gold 48 · gpay 45 · giva 39 · exclusive 33 · gifts 31 · silver 28 · phonepe 25 · mens 21 · rakhi 19 · diamond 19 · free 16 · zepto 15 · the 15 · ixia 13 · new 12 · black 11 · valentine 10 · under 10 · magicpin 10 · festive 10 · all 10 · swiggy 9 · rose 9 · rings 9 · heer 9 · flat 9 · demi 9 · personalised 8

## Articles per blog
tales 2,193 · spotlight-on-silver 234 · lab-grown-diamonds 223 · mens-jewellery 126 · occasion-and-gifting 122 · how-to-guide 60 · kids-jewellery 50 · fashion-and-lifestyle 45 · demi-fine-jewellery 41

## Not inspected
- Product and collection page HTML could not be fetched directly: GIVA's server answered `local_rate_limited`, and the in-app browser stalled on the collection page. Their structure above comes from the homepage, the article and blog HTML, the public search-suggest JSON and the sitemap.
- Checkout (`checkout.giva.co`) and account pages need a login; not entered, by design.
