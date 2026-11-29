# Implementation progress

Last update: 29 Nov 2026. Reference: GIVA.co public site (structure only). Earlier phases: `docs/site-architecture-plan.md`.

## Discovery
| Item | Status |
|---|---|
| Sitemap: 10,206 public URLs saved in `urls/` | Done |
| Homepage sections, header menu, footer links | Done (`component-inventory.md`) |
| Blog list + article structure and schema | Done (`blog-inventory.md`) |
| Search suggest API shape | Done |
| Collection + product page HTML | **Blocked**: GIVA rate-limited direct fetches and the in-app browser stalled; patterns recorded from homepage/footer/known Shopify templates |
| Checkout, account | Not inspected (needs login, by design) |

## Built before this pass (kept)
Silver + Gold storefronts, store/category pages with filters and sort, mega menus, 50 product pages with SEO, cart drawer + page, coupon, Razorpay checkout via API, order tracking, wishlist, login/register, about/craft/FAQ/contact, 18 policy pages, care + size guides, blog with categories/search/TOC/RSS/schema, sitemap, robots, admin (products, Design Studio, media, SEO, orders, customers, subscribers).

## This pass
| Work | Files | Tested |
|---|---|---|
| Search results page `#search/<q>` with the collection page's sort, count and empty state | `app.js` | yes: "pearl" → 6, "zzzz" → empty message, mobile 375px |
| Search drawer: matching collections, "View all N results", Enter opens results | `app.js`, `index.html` | yes |
| Account: orders from the server at sign-in + device orders (de-duplicated, newest first), Personal Information, My Addresses (add/remove), wishlist link | `app.js` | yes, incl. HTML in name shown as text |
| Escaped the customer name in the account header (was raw HTML) | `app.js` | yes |
| Blog scheduling: future-dated posts are skipped until that day's build | `scripts/build_blog.js`, `content/blog/README.md` | build ran, 6 posts |
| Cache version bump `app.js?v=20261130_search1`; all generated pages rebuilt | `index.html`, `404.html`, `blog/`, `products/`, store pages | yes |

## Not done (needs owner input or a bigger change)
| Item | Why |
|---|---|
| Admin editor for blog posts (create/edit/delete in the dashboard) | Site is static on GitHub Pages; saving posts from admin needs the API to commit to the repo (GitHub token on the server). Today: edit `.md` + run build. |
| Related products on blog posts | needs a `products:` frontmatter field + render block |
| Gifts for her/him, by occasion on Silver | products have no recipient/occasion data; owner to fill in admin |
| Addresses saved to the customer record, order history without re-login | API has no customer sessions yet (login returns orders once) |
| OTP login | no SMS provider |
| Recently viewed rail, scroll-to-top | not core |
| Price-band / karat menus like GIVA | 50 products, no solid gold stock yet |
| Partner offer, app, wallet, franchise, game pages | not applicable to House of Jewelux |
| Online payment live | Razorpay keys not added |

## Errors found
- Browser cache served the old `app.js` until the version string changed: always bump `?v=` in `index.html` and rebuild after editing `app.js`.
