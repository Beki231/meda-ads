const fetchTelegramPosts = async (username, avgViews) => {
  const cleanUser = String(username || '').replace(/^@/, '').trim();
  if (!cleanUser) return [];
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    const resp = await fetch(`https://t.me/s/${encodeURIComponent(cleanUser)}`, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; MedaAdsBot/1.0)' },
      signal: ctrl.signal
    });
    clearTimeout(timer);
    if (!resp.ok) return [];
    const html = await resp.text();

    const blocks = html.split('<div class="tgme_widget_message_wrap').slice(1);
    const rawPosts = blocks.slice(-13).map((b) => {
      const textMatch = b.match(/<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
      const plainText = textMatch
        ? textMatch[1].replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim()
        : '';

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
      const reactions = reactMatches.slice(0, 6).map((rm) => {
        const clean = rm[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        return clean;
      }).filter(Boolean);

      const links = [...new Set([...(plainText.match(/https?:\/\/[^\s)]+|(?:t\.me|x\.com|youtube\.com|youtu\.be)\/[^\s)]+/gi) || [])])]
        .map((u) => u.replace(/^https?:\/\//i, '').split('/')[0])
        .slice(0, 3);

      const chars = plainText.length;
      const hasEthiopic = /[ሀ-፼]/.test(plainText);
      const postLang = hasEthiopic ? 'AM' : (chars > 0 ? 'EN' : '');
      const baseAvg = Number(avgViews) || 0;
      const avgDiff = baseAvg > 0 && viewsNum > 0 ? Math.round(((viewsNum - baseAvg) / baseAvg) * 100) : null;

      return {
        text: plainText,
        photo,
        viewsStr,
        viewsNum,
        timeLabel,
        daysAgo,
        dateHeader,
        reactions,
        links,
        chars,
        postLang,
        avgDiff
      };
    }).filter((p) => p.text || p.photo);

    const sortedByViews = [...rawPosts].sort((a, b) => b.viewsNum - a.viewsNum);
    return rawPosts.map((p) => ({
      ...p,
      rankPos: sortedByViews.findIndex((x) => x === p) + 1,
      rankTotal: rawPosts.length
    }));
  } catch {
    return [];
  }
};

app.get('/channels/:slug', async (req, res) => {
  const ch = await Channel.findOne({ cid: parseInt(req.params.slug, 10) }).lean();
  if (!ch) return res.status(404).send('Channel not found');
  const recentPosts = await fetchTelegramPosts(ch.username, ch.avg_views);
  res.render('channel', {
    title: `${ch.title} – ${SITE.name}`,
    desc: `${ch.title}: ${fmt(ch.members)} subscribers, ${fmt(ch.avg_views)} average views, ${ch.price} USDT per post.`,
    canonical: SITE.url ? `${SITE.url}/channels/${ch.cid}-${slug(ch.title)}` : '',
    ch,
    recentPosts
  });
});
