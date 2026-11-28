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

const extractUsernameFromUrl = (u) => {
  const m = String(u || '').match(/(?:t\.me|telegram\.me|telegram\.dog)\/s?\/?([A-Za-z0-9_]{3,})/i);
  return m && !['s', 'joinchat', 'c'].includes(m[1].toLowerCase()) ? m[1] : '';
};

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
    if (!resp.ok) return [];
    const html = await resp.text();
    const blocks = html.split('<div class="tgme_widget_message_wrap').slice(1);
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
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
};

const fetchFromPaychatPage = async (cid, avgViews) => {
  if (!cid) return [];
  try {
    const detail = await pc.get(`/shop/channels/${encodeURIComponent(cid)}`).catch(() => null);
    const chData = detail?.channel || detail?.data || detail || {};
    const apiPosts = chData.recent_posts || chData.posts || chData.messages || [];

    if (Array.isArray(apiPosts) && apiPosts.length) {
      const mapped = apiPosts.slice(-13).map((p, idx, arr) => {
        const plainText = decodeHtml(p.text || p.caption || p.message || '');
        const photo = p.photo_url || p.photo || p.image || p.media_url || null;
        const viewsNum = Number(p.views || p.views_count || 0);
        const viewsStr = viewsNum ? fmt(viewsNum) : (p.views_str || '');
        const isoDate = p.date || p.created_at || p.posted_at || null;
        let daysAgo = p.days_ago || '';
        let dateHeader = p.date_header || '';
        let timeLabel = p.time || '';
        if (isoDate) {
          const dt = new Date(isoDate);
          if (!Number.isNaN(dt.getTime())) {
            const diffDays = Math.max(0, Math.floor((Date.now() - dt.getTime()) / 864e5));
            if (!daysAgo) daysAgo = diffDays === 0 ? 'Today' : diffDays === 1 ? '1 day ago' : `${diffDays} days ago`;
            if (!dateHeader) dateHeader = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
            if (!timeLabel) timeLabel = dt.toTimeString().slice(0, 5);
          }
        }
        const chars = plainText.length;
        const avgDiff = avgViews > 0 && viewsNum > 0 ? Math.round(((viewsNum - avgViews) / avgViews) * 100) : null;
        return {
          text: plainText,
          photo,
          viewsStr,
          viewsNum,
          timeLabel,
          daysAgo,
          dateHeader,
          reactions: Array.isArray(p.reactions) ? p.reactions : [],
          links: Array.isArray(p.links) ? p.links : [],
          chars,
          postLang: /[ሀ-፼]/.test(plainText) ? 'AM' : (chars > 0 ? 'EN' : ''),
          avgDiff,
          rankPos: idx + 1,
          rankTotal: arr.length
        };
      });
      if (mapped.length) return mapped;
    }

    const foundUser = extractUsernameFromUrl(chData.url || chData.telegram_url || '') || String(chData.username || '').replace(/^@/, '').trim();
    if (foundUser) {
      const tg = await fetchFromPublicTelegram(foundUser, avgViews);
      if (tg.length) return tg;
    }

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6000);
    try {
      const resp = await fetch(`https://paychat.info/ads/${encodeURIComponent(cid)}`, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          'Accept-Language': 'en-US,en;q=0.9'
        },
        signal: ctrl.signal
      });
      if (!resp.ok) return [];
      const html = await resp.text();
      const tgMatch = html.match(/t\.me\/s\/([A-Za-z0-9_]{3,})/i) || html.match(/https:\/\/t\.me\/([A-Za-z0-9_]{4,})/i);
      if (tgMatch && !['paychat_aibot', 'paychat_group', 'paychat_mafia', 's', 'joinchat'].includes(tgMatch[1].toLowerCase())) {
        const tg = await fetchFromPublicTelegram(tgMatch[1], avgViews);
        if (tg.length) return tg;
      }
      return [];
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return [];
  }
};

const fetchTelegramPosts = async (ch) => {
  const obj = (ch && typeof ch === 'object') ? ch : { username: ch };
  const cleanUser = String(
    obj.username ||
    extractUsernameFromUrl(obj.url) ||
    extractUsernameFromUrl(obj.paychat_url) ||
    ''
  ).replace(/^@/, '').trim();
  const avgViews = Number(obj.avg_views || 0);

  const tgPosts = await fetchFromPublicTelegram(cleanUser, avgViews);
  if (tgPosts.length) return tgPosts;

  return fetchFromPaychatPage(obj.cid, avgViews);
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

app.get('/debug-channel/:cid', async (req, res) => {
  const cid = String(req.params.cid || '').replace(/[^0-9]/g, '');
  const dbDoc = await Channel.findOne({ cid: Number(cid) }).lean();
  let apiDetail = null;
  let apiError = null;
  try {
    apiDetail = await pc.get(`/shop/channels/${cid}`);
  } catch (e) {
    apiError = e.message;
  }
  res.json({
    cid,
    dbUsername: dbDoc?.username || null,
    dbUrl: dbDoc?.url || null,
    apiError,
    apiKeys: apiDetail ? Object.keys(apiDetail) : [],
    channelKeys: apiDetail?.channel ? Object.keys(apiDetail.channel) : (apiDetail?.data ? Object.keys(apiDetail.data) : []),
    sampleChannel: apiDetail?.channel || apiDetail?.data || apiDetail
  });
});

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
  const rawCountry = req.query.country === undefined ? 'ET' : String(req.query.country).trim().toUpperCase();
  const country = rawCountry === 'ALL' ? '' : rawCountry;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);

  const baseClauses = [];
  if (q && q.trim()) {
    const r = new RegExp(esc(q.trim().slice(0, 60)), 'i');
    baseClauses.push({ $or: [{ title: r }, { username: r }] });
  }
  if (country === 'ET') {
    baseClauses.push(ETHIOPIA_FILTER);
  } else if (country === 'GLOBAL') {
    baseClauses.push({ country: 'GLOBAL' });
  } else if (/^[A-Z]{2}$/.test(country)) {
    baseClauses.push({ country });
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

  const countrySet = new Set(['ET', 'GLOBAL', ...rawCountries.filter(Boolean).map((c) => String(c).toUpperCase())]);
  const otherCountries = [...countrySet].filter((c) => c !== 'ET' && c !== 'GLOBAL').sort();
  const countries = ['ET', 'GLOBAL', ...otherCountries];

  res.render('index', {
    title: `${SITE.name} – የኢትዮጵያ ቴሌግራም ማስታወቂያዎች`,
    desc: 'በኢትዮጵያ እና በዓለም አቀፍ የቴሌግራም ቻናሎች ላይ ማስታወቂያዎን ያስነግሩ እና በUSDT ይክፈሉ።',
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
  const ch = await Channel.findOne({ cid: parseInt(req.params.slug, 10) }).lean();
  if (!ch) return res.status(404).send('Channel not found');
  const recentPosts = await fetchTelegramPosts(ch);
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
