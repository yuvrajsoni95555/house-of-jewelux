// Stage only files needed by the static site after build_blog.js has run.
// admin-key.json remains temporarily required by the existing admin login.
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const out = path.join(root, '.pages-output');
const files = [
  'index.html', '404.html', 'admin.html', 'admin-key.json', 'admin-lib.js',
  'admin-ops.js', 'admin.js', 'app.js', 'visual-editor.js', 'hero-cinematic.js',
  'motion-engine.js', 'style.css', 'favicon.ico', 'CNAME', 'robots.txt', 'sitemap.xml',
  ...['products', 'categories', 'coupons', 'blog', 'collections', 'content', 'storeConfig', 'stores'].map(name => `data/${name}.json`),
];
const directories = [
  'about', 'blog', 'brand-identity', 'care-guide', 'contact', 'faq', 'fonts', 'gold-plated-jewellery',
  'gold-jewellery', 'images', 'policies', 'products', 'silver-jewellery',
  'size-guide', 'vendor', 'videos',
];

// Refuse stale output and links rather than publishing unintended files.
if (fs.existsSync(out)) throw new Error('Remove the existing .pages-output directory before staging.');
function copy(relative) {
  const source = path.join(root, relative);
  if (!fs.existsSync(source)) throw new Error(`Required site file or directory is missing: ${relative}`);
  const stat = fs.lstatSync(source);
  if (stat.isSymbolicLink()) throw new Error(`Symbolic link is not allowed: ${relative}`);
  if (stat.isDirectory()) {
    for (const entry of fs.readdirSync(source)) copy(path.join(relative, entry));
  } else if (stat.isFile()) {
    const destination = path.join(out, relative);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(source, destination, fs.constants.COPYFILE_EXCL);
  } else throw new Error(`Unexpected file type: ${relative}`);
}
for (const entry of [...files, ...directories]) copy(entry);
console.log('Static site staged in .pages-output.');
