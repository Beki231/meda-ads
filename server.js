require('dotenv').config();
const path = require('path');
const express = require('express');
const crypto = require('crypto');
const mongoose = require('mongoose');
const cookieParser = require('cookie-parser');
const { Channel, Order } = require('./models');
const pc = require('./paychat');
const { syncChannels, maybeSync } = require('./sync');
const I18N = require('./i18n');

const SITE = { name: process.env.SITE_NAME || 'Meda Ads', url: (process.env.SITE_URL || '').replace(/\/$/, '') };
const CATS = { crypto: 'Crypto', tech: 'Tech', news: 'News', biz: 'Business', ent: 'Entertainment', edu: 'Education', life: 'Lifestyle', other: 'Other' };
const PER_PAGE = 20;
const slug = (t) => (String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'channel').slice(0, 50);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const fmt = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : String(n || 0));

const flag = (code) => {
  const cc = String(code || '').trim().toUpperCase();
  if (!cc || cc === 'GLOBAL') return '🌐';
  if (/^[A-Z]{2}$/.test(cc)) {
    return String.fromCodePoint(...[...cc].map((ch) => 127397 + ch.charCodeAt(0)));
  }
  return '🏳️';
};

const getRefCode = (refUrl) => {
  const match = String(refUrl || '').match(/\/a\/([^/?#]+)|[?&]ref=([^&#]+)/i);
  return (match && (match[1] || match[2])) || 'adsf_6928943908';
};

const paychatChannelUrl = (ch, refUrl) => {
  const refCode = getRefCode(refUrl || process.env.PAYCHAT_REF_URL || 'https://paychat.info/a/adsf_6928943908');
  if (!ch) return `https://paychat.info/a/${encodeURIComponent(refCode)}`;
  if (ch.paychat_url) {
    try {
      const u = new URL(ch.paychat_url);
      u.searchParams.set('ref', refCode);
      return u.toString();
    } catch {
      return ch.paychat_url;
    }
  }
  const cid = ch.cid;
  const s = slug(ch.title || ch.username || 'channel');
  return cid
    ? `https://paychat.info/ads/${cid}-${s}?ref=${encodeURIComponent(refCode)}`
    : `https://paychat.info/a/${encodeURIComponent(refCode)}`;
};

const app = express();
app.set('view engine', 'ejs');
app.set('views', __dirname);
app.set('trust proxy', 1);
Object.assign(app.locals, { SITE, CATS, slug, fmt, flag, paychatChannelUrl });
app.get('/style.css', (req, res) => res.sendFile(path.join(__dirname, 'style.css')));
app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use(cookieParser());

app.use((req, res, next) => {
  // Always default to Amharic unless user explicitly switched to 'en' via /lang/en
  const lang = req.query.lang === 'en' || req.cookies.lang === 'en' ? 'en' : 'am';
  res.locals.lang = lang;
  res.locals.t = (k) => I18N[lang][k] || k;
  res.locals.REF = process.env.PAYCHAT_REF_URL || 'https://paychat.info/a/adsf_6928943908';
  res.locals.BOT_URL = process.env.PAYCHAT_BOT_URL || 'https://t.me/paychat_aibot';
  res.locals.currentPath = req.path;
  next();
});

app.get('/lang/:code', (req, res) => {
  const code = req.params.code === 'en' ? 'en' : 'am';
  res.cookie('lang', code, { maxAge: 365 * 864e5 });
  res.redirect(req.get('referer') || '/');
});

app.use((req, res, next) => {
  if (req.query.gclid) res.cookie('gclid', String(req.query.gclid).slice(0, 200), { maxAge: 30 * 864e5, httpOnly: true, sameSite: 'lax' });
  next();
});

app.get('/healthz', (req, res) => res.send('ok'));

// Ethiopia-only MongoDB PCRE2-safe filter
const ETHIOPIA_FILTER = {
  $or: [
    { country: 'ET' },
    {
      country: { $in: ['GLOBAL', '', null] },
      $or: [
        { title: /[ሀ-፼]/ },
        { title: /\b(ethio|ethiopia|addis|habesha|amharic|oromo|tigrinya)\b/i },
        { username: /(ethio|addis|habesha|amharic)/i }
      ]
    }
  ]
};

app.get('/', async (req, res) => {
  const { q = '', category = '', sort = 'rec' } = req.query;
  // Default to 'ET' on initial visit; user can switch to 'ALL' or any specific country
  const rawCountry = req.query.country === undefined ? 'ET' : String(req.query.country).trim().toUpperCase();
  const country = rawCountry === 'ALL' ? '' : rawCountry;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);

  const andClauses = [];
  if (q && q.trim()) {
    const r = new RegExp(esc(q.trim().slice(0, 60)), 'i');
    andClauses.push({ $or: [{ title: r }, { username: r }] });
  }
  if (CATS[category]) {
    andClauses.push({ category });
  }
  if (country === 'ET') {
    andClauses.push(ETHIOPIA_FILTER);
  } else if (country === 'GLOBAL') {
    andClauses.push({ country: 'GLOBAL' });
  } else if (/^[A-Z]{2}$/.test(country)) {
    andClauses.push({ country });
  }

  const f = andClauses.length ? { $and: andClauses } : {};
  const sorts = { rec: { rank: 1 }, cheap: { price: 1 }, views: { avg_views: -1 }, members: { members: -1 } };
  const [channels, total, rawCountries] = await Promise.all([
    Channel.find(f).sort(sorts[sort] || sorts.rec).skip((page - 1) * PER_PAGE).limit(PER_PAGE).lean(),
    Channel.countDocuments(f),
    Channel.distinct('country')
  ]);

  const countrySet = new Set(['ET', 'GLOBAL', ...rawCountries.filter(Boolean).map((c) => String(c).toUpperCase())]);
  const otherCountries = [...countrySet].filter((c) => c !== 'ET' && c !== 'GLOBAL').sort();
  const countries = ['ET', 'GLOBAL', ...otherCountries];

  res.render('index', {
    title: `${SITE.name} – የኢትዮጵያ ቴሌግራም ማስታወቂያዎች`,
    desc: 'በኢትዮጵያ እና በዓለም አቀፍ የቴሌግራም ቻናሎች ላይ ማስታወቂያዎን ያስነግሩ እና በUSDT ይክፈሉ።',
    canonical: SITE.url ? SITE.url + '/' : '',
    channels, total, page, pages: Math.max(1, Math.ceil(total / PER_PAGE)),
    q, category, country: rawCountry, sort, countries
  });
});

app.get('/cart', (req, res) => {
  res.render('cart', {
    title: `${res.locals.t('cart_title')} – ${SITE.name}`,
    desc: res.locals.t('cart_sub'),
    canonical: SITE.url ? `${SITE.url}/cart` : '',
    error: req.query.err || null
  });
});

app.get('/guide', (req, res) => {
  res.render('guide', {
    title: `${res.locals.t('guide_title')} – ${SITE.name}`,
    desc: res.locals.t('guide_desc'),
    canonical: SITE.url ? `${SITE.url}/guide` : ''
  });
});

app.get('/channels/:slug', async (req, res) => {
  const ch = await Channel.findOne({ cid: parseInt(req.params.slug, 10) }).lean();
  if (!ch) return res.status(404).send('Channel not found');
  res.render('channel', {
    title: `${ch.title} – ${SITE.name}`,
    desc: `${ch.title}: ${fmt(ch.members)} subscribers, ${fmt(ch.avg_views)} average views, ${ch.price} USDT per post.`,
    canonical: SITE.url ? `${SITE.url}/channels/${ch.cid}-${slug(ch.title)}` : '',
    ch
  });
});

// Create PAYchat checkout for all selected channels in cart (up to 50)
app.post('/checkout/cart', async (req, res) => {
  const rawCids = String(req.body.cids || '')
    .split(',')
    .map((x) => parseInt(x.trim(), 10))
    .filter((n) => Number.isInteger(n) && n > 0);
  const uniqueCids = [...new Set(rawCids)].slice(0, 50);

  if (!uniqueCids.length) {
    return res.redirect('/cart?err=' + encodeURIComponent('እባክዎ መጀመሪያ ቢያንስ አንድ ቻናል ወደ ቅርጫት ይጨምሩ።'));
  }

  const items = uniqueCids.map((cid) => ({
    type: 'channel_ad',
    channel_id: cid,
    slot_at: 'asap'
  }));

  const clickId = crypto.randomBytes(8).toString('hex');
  try {
    const { checkout } = await pc.createCheckout({ items, click_id: clickId });
    await Order.create({
      clickId,
      gclid: req.cookies.gclid || null,
      channelCid: uniqueCids[0],
      checkoutId: checkout.id
    });
    res.redirect(checkout.app_url || checkout.url);
  } catch (e) {
    console.error('[checkout/cart]', e.code, e.message);
    res.redirect('/cart?err=' + encodeURIComponent(e.message || 'Checkout failed'));
  }
});

// --- PAYchat webhooks ---
function verify(payload, header) {
  try {
    const parts = Object.fromEntries(String(header).split(',').map((p) => p.split('=')));
    if (Math.abs(Date.now() / 1000 - Number(parts.t)) > 300) return false;
    const expected = crypto.createHmac('sha256', process.env.PAYCHAT_SECRET_KEY)
      .update(`${parts.t}.${JSON.stringify(payload)}`).digest('hex');
    const a = Buffer.from(parts.v1 || ''), e = Buffer.from(expected);
    return a.length === e.length && crypto.timingSafeEqual(a, e);
  } catch { return false; }
}

app.post('/webhooks/paychat', async (req, res) => {
  if (!verify(req.body, req.headers['x-paychat-signature'])) return res.status(401).send('Invalid signature');
  const ev = req.body.event || '', d = req.body.data || {};
  if (ev.startsWith('shop.order.') && d.click_id) {
    const delivery = String(req.headers['x-paychat-delivery-id'] || crypto.randomUUID());
    const update = { $push: { events: { event: ev, at: new Date() }, deliveries: delivery }, $set: { status: ev.split('.').pop() } };
    if (ev === 'shop.order.completed') update.$inc = { commission: d.commission || 0, amount: d.amount || 0 };
    await Order.updateOne({ clickId: d.click_id, deliveries: { $ne: delivery } }, update).catch(console.error);
  }
  res.sendStatus(200);
});

app.get('/admin/sync', async (req, res) => {
  if (!process.env.ADMIN_KEY || req.query.key !== process.env.ADMIN_KEY) return res.sendStatus(403);
  try { res.send(`Synced ${await syncChannels()} channels`); } catch (e) { res.status(500).send(e.message); }
});

app.get('/robots.txt', (req, res) => res.type('text/plain').send(`User-agent: *\nAllow: /\nSitemap: ${SITE.url}/sitemap.xml\n`));
app.get('/sitemap.xml', async (req, res) => {
  const chs = await Channel.find({}, 'cid title').lean();
  const urls = [SITE.url + '/', SITE.url + '/cart', SITE.url + '/guide', ...chs.map((c) => `${SITE.url}/channels/${c.cid}-${slug(c.title)}`)];
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${u}</loc></url>`).join('')}</urlset>`);
});

mongoose.connect(process.env.MONGODB_URI).then(() => {
  app.listen(process.env.PORT || 3000, () => console.log('Meda Ads running'));
  maybeSync();
  setInterval(maybeSync, 36e5);
}).catch((e) => { console.error('MongoDB connection failed:', e.message); process.exit(1); });
