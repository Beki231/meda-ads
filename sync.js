// Copies the channel catalog into MongoDB so visitors never spend API calls.
// Free plan = 1,000 calls/month; one full sync is ~25 calls, so sync once a day.
const { Channel } = require('./models');
const pc = require('./paychat');
let running = false;

function extractUsername(c) {
  const direct = String(c.username || c.tg_username || c.channel_username || '').replace(/^@/, '').trim();
  if (direct) return direct;

  const rawUrl = String(c.url || c.tg_url || c.telegram_url || c.link || '');
  const m = rawUrl.match(/(?:t\.me|telegram\.me|telegram\.dog)\/s?\/?([A-Za-z0-9_]{3,})/i);
  if (m && !['s', 'joinchat', 'c'].includes(m[1].toLowerCase())) {
    return m[1];
  }
  return '';
}

async function syncChannels() {
  if (running) return 0;
  running = true;
  const started = new Date();
  let offset = 0, count = 0;
  try {
    for (let page = 0; page < 40; page++) {
      const query = { limit: 100, offset, sort: 'rec' };
      if (process.env.SYNC_COUNTRY) query.country = process.env.SYNC_COUNTRY;
      const j = await pc.get('/shop/channels', query);
      const list = j.channels || j.data || [];
      if (!list.length) break;
      const ops = list.map((c, i) => {
        const username = extractUsername(c);
        const doc = {
          title: c.title,
          username,
          url: c.url || c.tg_url || c.link || (username ? `https://t.me/${username}` : ''),
          photo_url: String(c.photo_url || c.photo || c.avatar || ''),
          recent_posts_html: String(c.recent_posts_html || ''),
          recent_posts: c.recent_posts || null,
          members: c.members,
          avg_views: c.avg_views,
          er_percent: c.er_percent,
          price: c.price,
          country: c.country,
          category: c.category,
          rank: offset + i,
          syncedAt: new Date()
        };
        return {
          updateOne: {
            filter: { cid: c.id },
            update: { $set: doc },
            upsert: true
          }
        };
      });
      await Channel.bulkWrite(ops, { ordered: false });
      count += list.length;
      offset += list.length;
      if (j.total && offset >= j.total) break;
    }
    if (count) await Channel.deleteMany({ syncedAt: { $lt: started } });
    console.log(`[sync] ${count} channels`);
  } finally {
    running = false;
  }
  return count;
}

async function maybeSync() {
  const hours = Number(process.env.SYNC_HOURS) || 24;
  const newest = await Channel.findOne().sort({ syncedAt: -1 });
  if (!newest || Date.now() - newest.syncedAt > hours * 36e5) {
    await syncChannels().catch((e) => console.error('[sync] failed:', e.message));
  }
}

module.exports = { syncChannels, maybeSync };
