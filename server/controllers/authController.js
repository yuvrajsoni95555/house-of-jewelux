/**
 * HOUSE OF JEWELUX — Customer Authentication Controller
 * Hardened with cryptographic PBKDF2 salting, timing-safe credential verification,
 * and seamless fallback across PostgreSQL and local JSON storage.
 */

const crypto = require('crypto');
const db = require('../db');
const config = require('../config');
const { signToken, readToken } = require('../middleware/adminAuth');

const SESSION_TTL = 30 * 24 * 60 * 60 * 1000; // customers stay signed in for 30 days
const SETUP_TTL = 15 * 60 * 1000; // a Google sign-up has 15 minutes to choose a password
const googleClientId = () => process.env.GOOGLE_CLIENT_ID || '';

// Logged-in customer as the site sees it: never the password hash or salt
async function sessionFor(customer) {
  const email = customer.email.toLowerCase();
  const allOrders = await db.orders.getAll(100);
  return {
    token: signToken({ role: 'customer', id: customer.id, email }, SESSION_TTL),
    customer: {
      id: customer.id,
      name: customer.name,
      email: customer.email,
      phone: customer.phone || '',
      orders: allOrders.filter(o => o.customer && o.customer.email && o.customer.email.toLowerCase() === email),
      wishlist: customer.wishlist || []
    }
  };
}

const sessionsReady = (res) => {
  if (config.sessionSecret) return true;
  res.status(503).json({ success: false, error: 'Sign-in is not available right now. Please try again later.' });
  return false;
};

// Google says who this is: the ID token from Google Sign-In is checked by Google itself, for our client ID
async function verifyGoogleCredential(credential) {
  if (!credential || !googleClientId()) return null;
  const r = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(credential));
  if (!r.ok) return null;
  const t = await r.json();
  const issuerOk = t.iss === 'accounts.google.com' || t.iss === 'https://accounts.google.com';
  if (t.aud !== googleClientId() || !issuerOk || String(t.email_verified) !== 'true' || !t.email) return null;
  return { email: String(t.email).toLowerCase(), name: t.name || String(t.email).split('@')[0], sub: t.sub };
}

function hashPassword(password, salt) {
  return crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
}

function verifyPassword(password, storedHash, salt) {
  if (salt) {
    const computed = hashPassword(password, salt);
    const bufA = Buffer.from(computed, 'utf8');
    const bufB = Buffer.from(storedHash, 'utf8');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  }
  // Backward compatibility with legacy SHA-256 records
  const legacyHash = crypto.createHash('sha256').update(password).digest('hex');
  const bufA = Buffer.from(legacyHash, 'utf8');
  const bufB = Buffer.from(storedHash, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

const register = async (req, res, next) => {
  try {
    if (!sessionsReady(res)) return;
    const { name, email, phone, password } = req.body;
    if (!name || !email || !password || typeof password !== 'string' || !String(email).includes('@')) {
      return res.status(400).json({ success: false, error: 'Name, email, and password required' });
    }

    if (password.length < 8) {
      return res.status(400).json({ success: false, error: 'Password must be at least 8 characters long' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const existing = await db.customers.getByEmail(cleanEmail);
    if (existing) {
      return res.status(400).json({ success: false, error: 'An account with this email already exists' });
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPassword(password, salt);

    const newCustomer = {
      id: `CUST-${Date.now()}`,
      name: name.trim(),
      email: cleanEmail,
      phone: phone || '',
      passwordHash,
      salt,
      createdAt: new Date().toISOString(),
      wishlist: []
    };

    await db.customers.create(newCustomer);

    res.status(201).json({ success: true, ...(await sessionFor(newCustomer)) });
  } catch (err) {
    next(err);
  }
};

const login = async (req, res, next) => {
  try {
    if (!sessionsReady(res)) return;
    const { email, password } = req.body;
    if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ success: false, error: 'Email and password required' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const customer = await db.customers.getByEmail(cleanEmail);

    if (!customer || !verifyPassword(password, customer.passwordHash, customer.salt)) {
      return res.status(401).json({ success: false, error: 'Invalid email or password' });
    }

    res.json({ success: true, ...(await sessionFor(customer)) });
  } catch (err) {
    next(err);
  }
};

const recoverPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email || !email.includes('@')) {
      return res.status(400).json({ success: false, error: 'Please enter a valid registered client email address.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const found = await db.customers.getByEmail(cleanEmail);

    // No email service is connected yet, so nothing is sent; the same answer either way (no account lookup leak)
    void found;
    res.json({
      success: true,
      message: 'Password reset by email is not available yet. Please contact our concierge at houseofjewelux@gmail.com or +91 63770 61020.'
    });
  } catch (err) {
    next(err);
  }
};

// Public sign-in settings for the site (the Google client ID is public by design)
const authConfig = (req, res) => {
  res.json({ success: true, googleClientId: config.sessionSecret ? googleClientId() : '' });
};

// Google sign-in: a known customer is signed straight in; a new one must first choose a password
const googleLogin = async (req, res, next) => {
  try {
    if (!sessionsReady(res)) return;
    const g = await verifyGoogleCredential(req.body && req.body.credential);
    if (!g) return res.status(401).json({ success: false, error: 'Google sign-in could not be verified. Please try again.' });
    const customer = await db.customers.getByEmail(g.email);
    if (customer) return res.json({ success: true, ...(await sessionFor(customer)) });
    res.json({
      success: true,
      needsPassword: true,
      name: g.name,
      email: g.email,
      setupToken: signToken({ role: 'google-setup', email: g.email, name: g.name, sub: g.sub }, SETUP_TTL)
    });
  } catch (err) {
    next(err);
  }
};

// Second step of a Google sign-up: the account is created only once it has a password
const googleSetPassword = async (req, res, next) => {
  try {
    if (!sessionsReady(res)) return;
    const { setupToken, password } = req.body || {};
    const setup = readToken(setupToken);
    if (!setup || setup.role !== 'google-setup') {
      return res.status(401).json({ success: false, error: 'This sign-up has expired. Please continue with Google again.' });
    }
    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ success: false, error: 'Password must be at least 8 characters long' });
    }
    const existing = await db.customers.getByEmail(setup.email);
    if (existing) return res.status(409).json({ success: false, error: 'An account with this email already exists. Please sign in.' });
    const salt = crypto.randomBytes(16).toString('hex');
    const newCustomer = {
      id: `CUST-${Date.now()}`,
      name: String(setup.name || '').slice(0, 120) || setup.email.split('@')[0],
      email: setup.email,
      phone: '',
      passwordHash: hashPassword(password, salt),
      salt,
      createdAt: new Date().toISOString(),
      wishlist: []
    };
    await db.customers.create(newCustomer);
    res.status(201).json({ success: true, ...(await sessionFor(newCustomer)) });
  } catch (err) {
    next(err);
  }
};

// Who is signed in: refreshes the account page from the server
const me = async (req, res, next) => {
  try {
    const t = readToken((req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
    if (!t || t.role !== 'customer') return res.status(401).json({ success: false, error: 'Please sign in again' });
    const customer = await db.customers.getByEmail(t.email);
    if (!customer || customer.id !== t.id) return res.status(401).json({ success: false, error: 'Please sign in again' });
    const s = await sessionFor(customer);
    res.json({ success: true, customer: s.customer });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  register,
  login,
  recoverPassword,
  authConfig,
  googleLogin,
  googleSetPassword,
  me
};
