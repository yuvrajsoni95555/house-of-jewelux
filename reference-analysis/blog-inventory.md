# Blog inventory

## GIVA
- 9 blogs (Shopify "blogs" = categories): tales, how-to-guide, lab-grown-diamonds, spotlight-on-silver, mens-jewellery, occasion-and-gifting, fashion-and-lifestyle, kids-jewellery, demi-fine-jewellery.
- 3,094 articles (list: `urls/sitemap_articles.txt`). Most are seasonal: festivals, wishes and quotes, gift guides, buying guides.
- Blog list page: grid of article cards (image, title), newest first, paginated.
- Article page: H1, author, date, body with H2/H3 and images, breadcrumb; structured data `Article`, `Person` (author), `BreadcrumbList`, `WebPage`, `Organization`.

## House of Jewelux (existing, kept)
- Posts are Markdown files in `content/blog/` (frontmatter: title, slug, excerpt, date, author, avatar, bio, category, tags, cover image + alt, featured, draft). `node scripts/build_blog.js` builds `/blog/`, each `/blog/<slug>/` page, `blog/rss.xml`, `data/blog.json` and sitemap entries.
- List page: featured post, category filter, article search, cards.
- Article page: breadcrumb, author box, date, reading time, table of contents, captioned images, share buttons, related posts, `BlogPosting` + `BreadcrumbList` schema, Open Graph.
- **Added this pass:** scheduling. A post with a future `date` is skipped until a build runs on or after that day.

## Requirement vs today
| Requirement | Today |
|---|---|
| Create / edit / delete | add, edit or delete the `.md` file, then build |
| Draft | `draft: true` |
| Schedule | future `date` (this pass) |
| Images, captions, alt text | Markdown image with caption; `coverAlt` |
| SEO title, description, keywords | title, excerpt, tags (used as keywords in schema) |
| Categories, tags, authors | yes |
| Internal links, related blogs | Markdown links; related posts automatic by category/tag |
| Related products | not yet (needs a `products:` frontmatter list) |
| Admin editor for posts | **not built**: the site is static on GitHub Pages, so an admin editor needs the API to commit files to the repo (GitHub token on the server). Owner decision. |

## Original articles
6 original articles exist (silver care, gemstone care, ring size, layering, polki/kundan/meenakari, temple jewellery). GIVA text is not copied.
