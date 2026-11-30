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
const SUPPORTED_LANGS = ['en', 'am', 'es', 'de', 'ru'];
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
  const match = String(refUrl || '').trim().match(/\/a\/([^/?#]+)|[?&]ref=([^&#]+)/i);
  return ((match && (match[1] || match[2])) || 'adsf_6928943908').trim();
};

const channelAnalysisUrl = (ch) => {
  if (!ch || !ch.cid) return '/';
  return `/channels/${ch.cid}-${slug(ch.title || ch.username || 'channel')}`;
};

const paychatChannelUrl = (ch) => {
  if (ch && ch.cid) return channelAnalysisUrl(ch);
  const refCode = getRefCode(process.env.PAYCHAT_REF_URL || 'https://paychat.info/a/adsf_6928943908');
  return `https://paychat.info/a/${encodeURIComponent(refCode)}`;
};

const extractUsernameFromUrl = (u) => {
  const m = String(u || '').match(/(?:t\.me|telegram\.me|telegram\.dog)\/s?\/?([A-Za-z0-9_]{3,})/i);
  return m && !['s', 'joinchat', 'c'].includes(m[1].toLowerCase()) ? m[1] : '';
};

const cleanHtml = (h) => String(h || '')
  .replace(/<(script|style|iframe|object|embed|form)[\s\S]*?<\/\1>/gi, '')
  .replace(/<\/?(script|style|iframe|object|embed|form|link|meta)[^>]*>/gi, '')
  .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
  .replace(/(href|src)\s*=\s*("|')\s*javascript:[^"']*\2/gi, '$1=$2#$2');

const decodeHtml = (str = '') => String(str)
  .replace(/<br\s*\/?>/gi, '\n')
  .replace(/<[^>]+>/g, '')
  .replace(/&amp;/g, '&')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'")
  .replace(/&nbsp;/g, ' ')
  .trim();

const fetchFromPublicTelegram = async (cleanUser, avgViews) => {
  if (!cleanUser) return [];
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5000);
  try {
    const resp = await fetch(`https://t.me/s/${encodeURIComponent(cleanUser)}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9'
      },
      signal: ctrl.signal
    });
    if (!resp.ok) { console.log('[posts]', cleanUser, 'HTTP', resp.status); return []; }
    const html = await resp.text();
    const blocks = html.split('<div class="tgme_widget_message_wrap').slice(1);
    if (!blocks.length) console.log('[posts]', cleanUser, 'no posts on t.me/s page');
    const rawPosts = blocks.slice(-13).map((b) => {
      const textMatch = b.match(/<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
      const plainText = textMatch ? decodeHtml(textMatch[1]) : '';

      const imgMatch = b.match(/tgme_widget_message_photo_wrap[^>]*style="[^"]*background-image:url\('([^']+)'\)/i)
        || b.match(/tgme_widget_message_video_thumb[^>]*style="[^"]*background-image:url\('([^']+)'\)/i);
      const photo = imgMatch ? imgMatch[1] : null;

      const viewsMatch = b.match(/<span class="tgme_widget_message_views">([^<]+)<\/span>/i);
      const viewsStr = viewsMatch ? viewsMatch[1].trim() : '';
      let viewsNum = 0;
      if (viewsStr) {
        const num = parseFloat(viewsStr.replace(/[^0-9.]/g, '')) || 0;
        if (/M/i.test(viewsStr)) viewsNum = Math.round(num * 1e6);
        else if (/K/i.test(viewsStr)) viewsNum = Math.round(num * 1e3);
        else viewsNum = Math.round(num);
      }

      const dateMatch = b.match(/<time[^>]*datetime="([^"]+)"[^>]*>([^<]*)<\/time>/i);
      const isoDate = dateMatch ? dateMatch[1] : null;
      const timeLabel = dateMatch ? dateMatch[2].trim() : '';

      let daysAgo = '';
      let dateHeader = '';
      if (isoDate) {
        const dt = new Date(isoDate);
        if (!Number.isNaN(dt.getTime())) {
          const diffDays = Math.max(0, Math.floor((Date.now() - dt.getTime()) / 864e5));
          daysAgo = diffDays === 0 ? 'Today' : diffDays === 1 ? '1 day ago' : `${diffDays} days ago`;
          dateHeader = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        }
      }

      const reactMatches = [...b.matchAll(/<span class="tgme_reaction[^"]*">([\s\S]*?)<\/span>/gi)];
      const reactions = reactMatches.slice(0, 6).map((rm) => rm[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);

      const links = [...new Set([...(plainText.match(/https?:\/\/[^\s)]+|(?:t\.me|x\.com|youtube\.com|youtu\.be)\/[^\s)]+/gi) || [])])]
        .map((u) => u.replace(/^https?:\/\//i, '').split('/')[0])
        .slice(0, 3);

      const chars = plainText.length;
      const hasEthiopic = /[ሀ-፼]/.test(plainText);
      const postLang = hasEthiopic ? 'AM' : (chars > 0 ? 'EN' : '');
      const avgDiff = avgViews > 0 && viewsNum > 0 ? Math.round(((viewsNum - avgViews) / avgViews) * 100) : null;

      return { text: plainText, photo, viewsStr, viewsNum, timeLabel, daysAgo, dateHeader, reactions, links, chars, postLang, avgDiff };
    }).filter((p) => p.text || p.photo);

    const sortedByViews = [...rawPosts].sort((a, b) => b.viewsNum - a.viewsNum);
    return rawPosts.map((p) => ({
      ...p,
      rankPos: sortedByViews.findIndex((x) => x === p) + 1,
      rankTotal: rawPosts.length
    }));
  } catch (e) {
    console.log('[posts]', cleanUser, 'error:', e.message);
    return [];
  } finally {
    clearTimeout(timer);
  }
};

const postCache = new Map();
const fetchTelegramPosts = async (ch) => {
  const obj = (ch && typeof ch === 'object') ? ch : { username: ch };
  const cleanUser = String(
    obj.username || extractUsernameFromUrl(obj.url) || extractUsernameFromUrl(obj.paychat_url) || ''
  ).replace(/^@/, '').trim();
  if (!cleanUser) return [];
  const key = cleanUser.toLowerCase();
  const hit = postCache.get(key);
  if (hit && Date.now() - hit.at < (hit.posts.length ? 30 * 60e3 : 5 * 60e3)) return hit.posts;
  const posts = await fetchFromPublicTelegram(cleanUser, Number(obj.avg_views || 0));
  postCache.set(key, { at: Date.now(), posts });
  if (postCache.size > 500) postCache.delete(postCache.keys().next().value);
  return posts;
};

const app = express();
app.set('view engine', 'ejs');
app.set('views', __dirname);
app.set('trust proxy', 1);
Object.assign(app.locals, { SITE, CATS, slug, fmt, flag, channelAnalysisUrl, paychatChannelUrl });
app.get('/style.css', (req, res) => res.sendFile(path.join(__dirname, 'style.css')));
app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use(cookieParser());

app.use((req, res, next) => {
  const rawLang = String(req.query.lang || req.cookies.lang || 'en').toLowerCase();
  const lang = SUPPORTED_LANGS.includes(rawLang) ? rawLang : 'en';
  res.locals.lang = lang;
  res.locals.t = (k) => (I18N[lang] && I18N[lang][k]) || (I18N.en && I18N.en[k]) || k;
  res.locals.REF = (process.env.PAYCHAT_REF_URL || 'https://paychat.info/a/adsf_6928943908').trim();
  res.locals.BOT_URL = (process.env.PAYCHAT_BOT_URL || 'https://t.me/paychat_aibot').trim();
  res.locals.currentPath = req.path;
  next();
});

app.get('/lang/:code', (req, res) => {
  const raw = String(req.params.code || 'en').toLowerCase();
  const code = SUPPORTED_LANGS.includes(raw) ? raw : 'en';
  res.cookie('lang', code, { maxAge: 365 * 864e5 });
  res.redirect(req.get('referer') || '/');
});

app.use((req, res, next) => {
  if (req.query.gclid) res.cookie('gclid', String(req.query.gclid).slice(0, 200), { maxAge: 30 * 864e5, httpOnly: true, sameSite: 'lax' });
  next();
});

app.get('/healthz', (req, res) => res.send('ok'));

const COUNTRY_SIGNALS = {
  ET: [
    { title: /[ሀ-፼]/ },
    { title: /\b(ethio|ethiopia|addis|habesha|amharic|oromo|tigrinya)\b/i },
    { username: /(ethio|addis|habesha|amharic)/i }
  ],
  KE: [
    { title: /\b(kenya|nairobi|mombasa|kisumu|kenyan|swahili)\b/i },
    { username: /(kenya|nairobi|kenyan)/i }
  ],
  BD: [
    { title: /[ঀ-৿]/ },
    { title: /\b(bangladesh|dhaka|chittagong|bengali|bangla)\b/i },
    { username: /(bangla|dhaka|bd_)/i }
  ],
  NG: [
    { title: /\b(nigeria|lagos|abuja|naija|nigerian)\b/i },
    { username: /(naija|lagos|nigeria)/i }
  ],
  DE: [
    { title: /\b(deutsch|germany|berlin|munich|münchen|hamburg)\b/i },
    { username: /(deutsch|berlin|germany)/i }
  ],
  RU: [
    { title: /[А-Яа-яЁё]/ },
    { title: /\b(russia|moscow|москва|россия)\b/i },
    { username: /(russia|moscow|rus_)/i }
  ],
  ES: [
    { title: /\b(españa|spain|madrid|barcelona|latino|mexico|argentina)\b/i },
    { username: /(españa|madrid|latino)/i }
  ]
};

const buildCountryFilter = (cc) => {
  const signals = COUNTRY_SIGNALS[cc] || [
    { title: new RegExp(`\\b${esc(cc)}\\b`, 'i') }
  ];
  return {
    $or: [
      { country: cc },
      {
        country: { $in: ['GLOBAL', '', null] },
        $or: signals
      }
    ]
  };
};

app.get('/', async (req, res) => {
  const { q = '', category = '', sort = 'rec' } = req.query;
  const rawCountry = req.query.country === undefined ? 'ALL' : String(req.query.country).trim().toUpperCase();
  const country = rawCountry === 'ALL' ? '' : rawCountry;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);

  const baseClauses = [];
  if (q && q.trim()) {
    const r = new RegExp(esc(q.trim().slice(0, 60)), 'i');
    baseClauses.push({ $or: [{ title: r }, { username: r }] });
  }
  if (country === 'GLOBAL') {
    baseClauses.push({ country: { $in: ['GLOBAL', '', null] } });
  } else if (/^[A-Z]{2}$/.test(country)) {
    baseClauses.push(buildCountryFilter(country));
  }

  const baseFilter = baseClauses.length ? { $and: baseClauses } : {};
  const listClauses = [...baseClauses];
  if (CATS[category]) {
    listClauses.push({ category });
  }
  const f = listClauses.length ? { $and: listClauses } : {};

  const sorts = { rec: { rank: 1 }, cheap: { price: 1 }, views: { avg_views: -1 }, members: { members: -1 } };
  const [channels, total, rawCountries, catAgg] = await Promise.all([
    Channel.find(f).sort(sorts[sort] || sorts.rec).skip((page - 1) * PER_PAGE).limit(PER_PAGE).lean(),
    Channel.countDocuments(f),
    Channel.distinct('country'),
    Channel.aggregate([
      { $match: baseFilter },
      { $group: { _id: '$category', count: { $sum: 1 } } }
    ])
  ]);

  const categoryCounts = { all: 0 };
  Object.keys(CATS).forEach((k) => { categoryCounts[k] = 0; });
  catAgg.forEach((row) => {
    const key = String(row._id || '').toLowerCase();
    const cnt = Number(row.count) || 0;
    categoryCounts.all += cnt;
    if (Object.prototype.hasOwnProperty.call(categoryCounts, key)) {
      categoryCounts[key] += cnt;
    } else {
      categoryCounts.other += cnt;
    }
  });

  const countrySet = new Set(['ET', 'KE', 'BD', 'GLOBAL', ...rawCountries.filter(Boolean).map((c) => String(c).toUpperCase())]);
  const otherCountries = [...countrySet].filter((c) => c !== 'ET' && c !== 'GLOBAL').sort();
  const countries = ['ET', 'GLOBAL', ...otherCountries];

  res.render('index', {
    title: `${SITE.name} – Telegram Ad Marketplace`,
    desc: 'Compare global and regional Telegram channels and launch ad campaigns in USDT.',
    canonical: SITE.url ? SITE.url + '/' : '',
    channels, total, page, pages: Math.max(1, Math.ceil(total / PER_PAGE)),
    q, category, country: rawCountry, sort, countries, categoryCounts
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
  const cidNum = parseInt(String(req.params.slug || ''), 10);
  if (!Number.isInteger(cidNum)) return res.status(404).send('Channel not found');
  const ch = await Channel.findOne({ cid: cidNum }).lean();
  if (!ch) return res.status(404).send('Channel not found');
  const recentPosts = await fetchTelegramPosts(ch);
  ch.recent_posts_html = cleanHtml(ch.recent_posts_html);
  res.render('channel', {
    title: `${ch.title} – ${SITE.name}`,
    desc: `${ch.title}: ${fmt(ch.members)} subscribers, ${fmt(ch.avg_views)} average views, ${ch.price} USDT per post.`,
    canonical: SITE.url ? `${SITE.url}/channels/${ch.cid}-${slug(ch.title)}` : '',
    ch,
    recentPosts
  });
});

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

app.get('/admin/debug/:cid', async (req, res) => {
  if (!process.env.ADMIN_KEY || req.query.key !== process.env.ADMIN_KEY) return res.sendStatus(403);
  const ch = await Channel.findOne({ cid: parseInt(req.params.cid, 10) }).lean();
  if (!ch) return res.status(404).send('no such channel');
  try {
    const j = await pc.get('/shop/channels', { q: (ch.username || ch.title || '').slice(0, 100), limit: 10 });
    const hit = (j.channels || j.data || []).find((c) => c.id === ch.cid);
    if (!hit) return res.json({ found: false, top_level_keys: Object.keys(j) });
    const rp = hit.recent_posts, html = hit.recent_posts_html;
    res.json({
      found: true, keys: Object.keys(hit),
      recent_posts: Array.isArray(rp) ? rp.length + ' items' : String(rp),
      first_post: Array.isArray(rp) && rp[0] ? JSON.stringify(rp[0]).slice(0, 300) : null,
      html_length: html ? html.length : 0,
      html_start: html ? html.slice(0, 300) : null
    });
  } catch (e) { res.status(500).send(e.message); }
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
  if (SITE.url) {
    setInterval(() => {
      fetch(`${SITE.url}/healthz`).catch(() => {});
    }, 10 * 60e3);
  }
}).catch((e) => { console.error('MongoDB connection failed:', e.message); process.exit(1); });
