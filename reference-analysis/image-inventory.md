# Image inventory (specification only)

GIVA's photos, videos and logos are copyrighted and were **not downloaded or reused**. This file records the slots their layout uses, so House of Jewelux can fill each slot with its own photography.

| Slot | GIVA page | Purpose | Count on GIVA home | Shape | House of Jewelux source |
|---|---|---|---|---|---|
| Hero banner | home, store landings | campaign | 2 (desktop + mobile versions) | ~21:9 desktop, ~4:5 mobile | `images/` hero set (own photos) |
| Category circle | home | category nav | 14 (7 × desktop/mobile) | 1:1 | product photos cropped square |
| Slideshow | home | campaigns | 10 | ~16:9 | own editorial photos |
| Gift tile | home | gifting | 6 | ~4:5 | own photos |
| Price / occasion tile | home | navigation | 16 | 1:1 | own photos |
| Product card | PLP, rails | product | 12–72 per section | 1:1 with hover image | each product's `image` + `hoverImage` |
| Colour tile | home | shop by colour | 8 | 1:1 | own product photos per finish |
| Bond circle | home | shop by recipient | 12 | 1:1 | own lifestyle photos |
| PDP gallery | product | product views | 4–8 per product | 1:1 | `products.json` gallery |
| Article cover | blog | editorial | 1 per card | ~16:9 | `coverImage` per post |
| Footer icons | all | payment, social, app badges | ~22 | icons | inline SVG icons |

## Rules
- Every product image must show that product. No random stock photos in product or category slots.
- 50 products × (main + hover) are already in `images/` and checked by `scripts/audit_assets_and_data.py`.
- Missing for parity: separate mobile crops for hero banners (today one image is used with `object-fit`), and lifestyle photos for "Shop by Bond" on the Silver store.
