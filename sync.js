// Copies the channel catalog into MongoDB so visitors never spend API calls.
// Free plan = 1,000 calls/month; one full sync is ~25 calls, so sync once a day.
const { Channel } = require('./models');
const pc = require('./paychat');
let running = false;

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
      await Channel.bulkWrite(list.map((c, i) => ({
        updateOne: {
          filter: { cid: c.id },
          update: {
            $set: {
              title: c.title,
              username: c.username,
              url: c.url,
              photo_url: c.photo_url || c.photo || c.avatar || '',
              members: c.members,
              avg_views: c.avg_views,
              er_percent: c.er_percent,
              price: c.price,
              country: c.country,
              category: c.category,
              human_score: c.human_score,
              income_score: c.income_score,
              metrics_html: c.metrics_html || '',
              recent_posts_html: c.recent_posts_html || '',
              rank: offset + i,
              syncedAt: new Date()
            }
          },
          upsert: true
        }
      })));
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
