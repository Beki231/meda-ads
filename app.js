(function () {
  const REF = 'https://paychat.info/a/adsf_6928943908';
  const BOT_URL = 'https://t.me/paychat_aibot';
  const CART_KEY = 'meda_cart_v1';
  const PER_PAGE = 20;

  const CATS = {
    crypto: 'Crypto',
    tech: 'Tech',
    news: 'News',
    biz: 'Business',
    ent: 'Entertainment',
    edu: 'Education',
    life: 'Lifestyle',
    other: 'Other'
  };

  const I18N = {
    am: {
      open: 'PAYchat ክፈት',
      bonus_badge: 'ለአዲስ አባላት',
      bonus_title: 'ለመጀመሪያ ማስታወቂያ $30 ያግኙ',
      bonus_btn: 'ይመዝገቡ እና $30 ያግኙ',
      help_summary: 'እገዛ ይፈልጋሉ? እንዴት ይሰራል?',
      help_intro: 'Meda Ads የኢትዮጵያ እና የዓለም አቀፍ የቴሌግራም ቻናሎችን በአንድ ቦታ በማወዳደር በቀላሉ ማስታወቂያ የሚያስነግሩበት መድረክ ነው።',
      help_step1: '1. የሚፈልጉትን ቻናል መርጠው "ወደ ቅርጫት ጨምር" ይጫኑ።',
      help_step2: '2. ከታች "ቅርጫት" ውስጥ ገብተው Create Ad in PAYchat ይንኩ።',
      help_step3: '3. በPAYchat Mini App ውስጥ የማስታወቂያዎን ጽሑፍ አስገብተው በUSDT ይክፈሉ።',
      q: 'ቻናል ይፈልጉ...',
      topics: 'ሁሉም',
      rec: 'የሚመከሩ', cheap: 'ዝቅተኛ ዋጋ', views: 'ብዙ እይታ', members: 'ብዙ ተከታዮች', go: 'ፈልግ',
      monetize_title: 'የቴሌግራም ቻናል አለዎት? ወደ ገቢ ይቀይሩት!',
      monetize_sub: 'ማስታወቂያዎችን በማስተዳደር በቀጥታ USDT ያግኙ።',
      list_channel: 'ቻናል ያስመዝግቡ →',
      count: 'ቻናሎች',
      none: 'ምንም ቻናል አልተገኘም። ሌላ ርዕስ ወይም ቃል ይሞክሩ።',
      subs: 'ተከታዮች', avg: 'አማካይ እይታ', reach: 'ተደራሽነት', back: 'ሁሉም ቻናሎች',
      add_cart: 'ወደ ቅርጫት ጨምር', in_cart: '✓ ተመርጧል',
      view_detail: 'ዝርዝር መረጃ', go_cart: 'ወደ ቅርጫት ይሂዱ',
      nav_browse: 'ቻናሎች', nav_cart: 'ቅርጫት', nav_guide: 'መመሪያ',
      cart_title: 'የእርስዎ ቅርጫት (Your Cart)',
      cart_sub: 'የመረጧቸውን ቻናሎች ያረጋግጡና ወደ PAYchat Mini App በመቀጠል ማስታወቂያዎን ይፍጠሩ።',
      clear_cart: 'ቅርጫት አጽዳ',
      cart_note: 'PAYchat ከክፍያ በፊት የመጨረሻውን ዋጋ እና መገኘት ያረጋግጣል።',
      add_more: 'ተጨማሪ ቻናሎች ይምረጡ',
      guide_title: 'የቴሌግራም ማስታወቂያ መመሪያ',
      guide_desc: 'በMeda Ads እና PAYchat በመጠቀም በኢትዮጵያ ቴሌግራም ቻናሎች ላይ እንዴት ማስታወቂያ ማስነገር እንደሚቻል ይወቁ።',
      guide_s1_t: '1. ቻናሎችን ይምረጡ እና ወደ ቅርጫት ይጨምሩ',
      guide_s1_b: 'የተከታዮችን ብዛት፣ አማካይ እይታ እና የUSDT ዋጋን በማወዳደር የሚፈልጓቸውን ቻናሎች ወደ ቅርጫት ያስገቡ።',
      guide_s2_t: '2. ቅርጫትዎን ከፍተው Create Ad in PAYchat ይጫኑ',
      guide_s2_b: 'የመረጧቸውን ቻናሎች ካረጋግጡ በኋላ ወደ PAYchat Mini App በመግባት የማስታወቂያ ጽሑፍዎን ያስገባሉ።',
      guide_s3_t: '3. በPAYchat ደህንነቱ በተጠበቀ ሁኔታ ይክፈሉ',
      guide_s3_b: 'የቻናሉ ባለቤት ማስታወቂያውን ካላጸደቀው ወይም ከ24 ሰዓት በፊት ካጠፋው ሙሉ ገንዘብዎ ይመለሳል።',
      footer: 'Meda Ads — በPAYchat Partner API የተሠራ የቴሌግራም ማስታወቂያ መድረክ።'
    },
    en: {
      open: 'Open PAYchat',
      bonus_badge: 'New Members',
      bonus_title: 'Get $30 for your first ad',
      bonus_btn: 'Sign up & claim $30',
      help_summary: 'Need help? How does it work?',
      help_intro: 'Meda Ads lets you compare Ethiopian and global Telegram channels in one place and launch ads in minutes.',
      help_step1: '1. Choose your channels and tap "Add to cart".',
      help_step2: '2. Open "Cart" at the bottom and tap Create Ad in PAYchat.',
      help_step3: '3. Enter your ad copy inside PAYchat Mini App and pay in USDT.',
      q: 'Search channels...',
      topics: 'All',
      rec: 'Recommended', cheap: 'Lowest price', views: 'Most views', members: 'Most subscribers', go: 'Search',
      monetize_title: 'Monetize your channel',
      monetize_sub: 'Manage ads and earn USDT directly.',
      list_channel: 'List Your Channel →',
      count: 'channels',
      none: 'No channels match. Try another topic or search term.',
      subs: 'subscribers', avg: 'avg. views', reach: 'reach', back: 'All channels',
      add_cart: 'Add to cart', in_cart: '✓ In cart',
      view_detail: 'Analytics', go_cart: 'Go to cart',
      nav_browse: 'Browse', nav_cart: 'Cart', nav_guide: 'Guides',
      cart_title: 'Your Cart',
      cart_sub: 'Review your selected channels and continue to PAYchat Mini App to create your ad.',
      clear_cart: 'Clear cart',
      cart_note: 'PAYchat confirms final pricing and availability before payment.',
      add_more: 'Add more channels',
      guide_title: 'Telegram Channel Advertising Guide',
      guide_desc: 'Learn how to select Telegram channels and book ads safely via PAYchat.',
      guide_s1_t: '1. Select Channels & Add to Cart',
      guide_s1_b: 'Compare subscribers, average views, and USDT pricing, then add channels to your cart.',
      guide_s2_t: '2. Open Cart & Tap Create Ad in PAYchat',
      guide_s2_b: 'Review your selected channels and continue to PAYchat Mini App to enter your ad copy.',
      guide_s3_t: '3. Pay Safely via PAYchat',
      guide_s3_b: 'If the channel owner declines or deletes the post before 24 hours, you are refunded.',
      footer: 'Meda Ads — A Telegram ad marketplace built on the PAYchat Partner API.'
    }
  };

  let state = {
    lang: localStorage.getItem('meda_lang') === 'am' ? 'am' : 'en',
    channels: [],
    q: '',
    category: '',
    country: 'ALL',
    sort: 'rec',
    page: 1
  };

  const t = (k) => (I18N[state.lang] && I18N[state.lang][k]) || k;
  const fmt = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : String(n || 0));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const flag = (code) => {
    const cc = String(code || '').trim().toUpperCase();
    if (!cc || cc === 'GLOBAL') return '🌐';
    return /^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc].map((c) => 127397 + c.charCodeAt(0))) : '🏳️';
  };

  const getCart = () => {
    try { return JSON.parse(localStorage.getItem(CART_KEY) || '[]'); } catch { return []; }
  };
  const saveCart = (items) => {
    localStorage.setItem(CART_KEY, JSON.stringify(items.slice(0, 50)));
    updateChrome();
  };

  function updateChrome() {
    document.documentElement.lang = state.lang;
    const langBtn = document.getElementById('lang-toggle');
    if (langBtn) langBtn.textContent = state.lang === 'am' ? 'EN' : '🇪🇹 አማ';
    const topOpen = document.getElementById('top-open-btn');
    if (topOpen) topOpen.textContent = t('open');
    const footer = document.getElementById('site-footer');
    if (footer) footer.textContent = t('footer');
    const badge = document.getElementById('nav-cart-badge');
    if (badge) badge.textContent = String(getCart().length);
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.dataset.i18n);
    });
  }

  function renderBrowse(root) {
    const qLower = state.q.trim().toLowerCase();
    const baseList = state.channels.filter((c) => {
      if (state.country !== 'ALL' && String(c.country || 'GLOBAL').toUpperCase() !== state.country) return false;
      if (qLower && !String(c.title || '').toLowerCase().includes(qLower) && !String(c.username || '').toLowerCase().includes(qLower)) return false;
      return true;
    });

    const catCounts = { all: baseList.length };
    Object.keys(CATS).forEach((k) => { catCounts[k] = 0; });
    baseList.forEach((c) => {
      const k = String(c.category || 'other').toLowerCase();
      catCounts[CATS[k] ? k : 'other']++;
    });

    let list = state.category ? baseList.filter((c) => String(c.category || 'other').toLowerCase() === state.category) : [...baseList];
    if (state.sort === 'cheap') list.sort((a, b) => (a.price || 0) - (b.price || 0));
    else if (state.sort === 'views') list.sort((a, b) => (b.avg_views || 0) - (a.avg_views || 0));
    else if (state.sort === 'members') list.sort((a, b) => (b.members || 0) - (a.members || 0));

    const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
    const page = Math.min(state.page, pages);
    const paged = list.slice((page - 1) * PER_PAGE, page * PER_PAGE);
    const cartIds = new Set(getCart().map((x) => Number(x.cid)));

    const orderedCats = Object.entries(CATS).sort(([a], [b]) => (a === 'crypto' ? -1 : b === 'crypto' ? 1 : 0));
    const countries = [...new Set(['ET', 'GLOBAL', ...state.channels.map((c) => String(c.country || 'GLOBAL').toUpperCase())])];

    root.innerHTML = `
      <section class="hero">
        <div class="bonus-banner">
          <div class="bonus-info">
            <span class="bonus-pill">🎁 ${t('bonus_badge')}</span>
            <h2>${t('bonus_title')}</h2>
          </div>
          <a class="bonus-cta" href="${REF}" rel="noopener" target="_blank">${t('bonus_btn')}</a>
        </div>

        <details class="help-accordion">
          <summary>❓ ${t('help_summary')}</summary>
          <div class="help-body">
            <p>${t('help_intro')}</p>
            <ul>
              <li>${t('help_step1')}</li>
              <li>${t('help_step2')}</li>
              <li>${t('help_step3')}</li>
            </ul>
          </div>
        </details>

        <form class="search" id="search-form">
          <input type="search" id="q-input" value="${esc(state.q)}" placeholder="${t('q')}" />
          <select id="country-select">
            <option value="ALL" ${state.country === 'ALL' ? 'selected' : ''}>🌍 All Country</option>
            ${countries.map((cc) => `<option value="${cc}" ${state.country === cc ? 'selected' : ''}>${flag(cc)} ${cc === 'ET' ? 'All Ethiopia' : cc}</option>`).join('')}
          </select>
          <select id="sort-select">
            <option value="rec" ${state.sort === 'rec' ? 'selected' : ''}>${t('rec')}</option>
            <option value="cheap" ${state.sort === 'cheap' ? 'selected' : ''}>${t('cheap')}</option>
            <option value="views" ${state.sort === 'views' ? 'selected' : ''}>${t('views')}</option>
            <option value="members" ${state.sort === 'members' ? 'selected' : ''}>${t('members')}</option>
          </select>
          <button type="submit">${t('go')}</button>
        </form>

        <nav class="topic-pills" aria-label="Topics">
          <a class="pill ${!state.category ? 'active' : ''}" href="#" data-cat="">${t('topics')} <span class="pill-count">(${catCounts.all})</span></a>
          ${orderedCats.map(([k, v]) => `<a class="pill ${state.category === k ? 'active' : ''}" href="#" data-cat="${k}">${k === 'crypto' ? '🪙 ' + v : v} <span class="pill-count">(${catCounts[k]})</span></a>`).join('')}
        </nav>

        <div class="crypto-bulk-banner">
          <div class="crypto-bulk-text">
            <strong>${state.lang === 'am' ? '🪙 Crypto & Web3 የጅምላ ማስታወቂያ (እስከ 50 ቻናሎች)' : '🪙 Crypto & Web3 Bulk Campaigns (Up to 50 Channels)'}</strong>
            <span>${state.lang === 'am' ? 'በአንድ ጊዜ እስከ 50 ቻናሎች በቅርጫት ይምረጡ እና ማስታወቂያዎን በ USDT በቀላሉ ያስነግሩ።' : 'Bundle up to 50 channels in your cart in one go and launch with USDT.'}</span>
          </div>
          <div class="crypto-bulk-actions">
            <button type="button" class="crypto-bulk-btn" id="jump-crypto">${state.lang === 'am' ? 'የCrypto ቻናሎች' : 'Crypto Channels'} →</button>
            <a class="crypto-bulk-cart" href="#cart">🛒 ${t('nav_cart')}</a>
          </div>
        </div>
      </section>

      <section class="monetize-box">
        <div>
          <strong>${t('monetize_title')}</strong>
          <p>${t('monetize_sub')}</p>
        </div>
        <a class="monetize-btn" href="${REF}" rel="noopener" target="_blank">${t('list_channel')}</a>
      </section>

      <section class="list">
        <p class="count">${state.country === 'ALL' ? '🌍' : flag(state.country)} ${list.length} ${t('count')}</p>
        ${!paged.length ? `<p class="empty">${t('none')}</p>` : paged.map((c) => {
          const inCart = cartIds.has(Number(c.cid));
          return `
            <article class="card-row">
              <div class="card-head">
                ${c.photo_url
                  ? `<img class="avatar" src="${esc(c.photo_url)}" alt="${esc(c.title)}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='grid';"><span class="mark" style="display:none">${esc((c.title || '?').charAt(0).toUpperCase())}</span>`
                  : `<span class="mark">${esc((c.title || '?').charAt(0).toUpperCase())}</span>`}
                <div class="who">
                  <span class="verified-badge">✓ Verified</span>
                  <strong>${esc(c.title)}</strong>
                  <small>${c.username ? '@' + esc(c.username) + ' · ' : ''}${flag(c.country)} ${esc(c.country || 'Global')} · ${CATS[c.category] || 'Other'}</small>
                </div>
                <span class="tag">${Number(c.price || 0).toFixed(2)} <small>USDT</small></span>
              </div>
              <div class="card-stats">
                <div><b>${fmt(c.members)}</b><small>${t('subs')}</small></div>
                <div><b>${fmt(c.avg_views)}</b><small>${t('avg')}</small></div>
                <div><b>${c.er_percent ? c.er_percent + '%' : '–'}</b><small>${t('reach')}</small></div>
              </div>
              <div class="card-actions">
                <button type="button" class="add-cart-btn ${inCart ? 'added' : ''}" data-cid="${c.cid}">${inCart ? t('in_cart') : '🛒 ' + t('add_cart')}</button>
                <a class="detail-btn" href="#channel/${c.cid}">📊 ${t('view_detail')}</a>
              </div>
            </article>
          `;
        }).join('')}
      </section>
    `;

    root.querySelector('#search-form').addEventListener('submit', (e) => {
      e.preventDefault();
      state.q = root.querySelector('#q-input').value;
      state.page = 1;
      renderBrowse(root);
    });
    root.querySelector('#country-select').addEventListener('change', (e) => {
      state.country = e.target.value;
      state.page = 1;
      renderBrowse(root);
    });
    root.querySelector('#sort-select').addEventListener('change', (e) => {
      state.sort = e.target.value;
      renderBrowse(root);
    });
    root.querySelectorAll('[data-cat]').forEach((a) => {
      a.addEventListener('click', (e) => {
        e.preventDefault();
        state.category = a.dataset.cat;
        state.page = 1;
        renderBrowse(root);
      });
    });
    root.querySelector('#jump-crypto').addEventListener('click', () => {
      state.category = 'crypto';
      state.page = 1;
      renderBrowse(root);
    });
  }

  function renderChannel(root, cid) {
    const ch = state.channels.find((x) => Number(x.cid) === Number(cid));
    if (!ch) {
      root.innerHTML = `<section class="detail"><a class="back" href="#browse">← ${t('back')}</a><p class="empty">${t('none')}</p></section>`;
      return;
    }
    const members = Number(ch.members || 0);
    const views = Number(ch.avg_views || 0);
    const price = Number(ch.price || 0);
    const reachPct = ch.er_percent || (members > 0 ? Math.min(100, Math.round((views / members) * 100)) : 0);
    const vpdScore = Math.max(1, Math.min(100, price > 0 ? Math.round((views / price) / 12) : 50));
    const incScore = Math.max(5, Math.min(100, Number(ch.income_score || 22)));
    const viewsPerDollar = price > 0 ? Math.round(views / price) : views;
    const inCart = getCart().some((x) => Number(x.cid) === Number(ch.cid));

    root.innerHTML = `
      <article class="detail">
        <a class="back" href="#browse">← ${t('back')}</a>
        <div class="detail-head">
          <span class="mark lg">${esc((ch.title || '?').charAt(0).toUpperCase())}</span>
          <div>
            <h1>${esc(ch.title)}</h1>
            <p class="sub">${ch.username ? '@' + esc(ch.username) + ' · ' : ''}${flag(ch.country)} ${esc(ch.country || 'ET')} · ${CATS[ch.category] || 'Other'} · <strong>${price.toFixed(2)} USDT</strong></p>
          </div>
        </div>
        <div class="an-grid-3">
          <div class="an-stat-box"><small>SUBS</small><b>${members.toLocaleString()}</b><span>${t('subs')}</span></div>
          <div class="an-stat-box"><small>VIEWS</small><b>${views.toLocaleString()}</b><span>${t('avg')}</span></div>
          <div class="an-stat-box"><small>REACH</small><b style="color:#4ade80">${reachPct}%</b><span>${t('reach')}</span></div>
        </div>
        <button type="button" class="add-cart-btn big ${inCart ? 'added' : ''}" data-cid="${ch.cid}">${inCart ? t('in_cart') : '🛒 ' + t('add_cart')}</button>

        <section class="analytics-card" style="margin-top:14px">
          <div class="an-top"><span><strong>VPD</strong> · Value per $1</span><strong class="score-num" style="color:#c084fc">${vpdScore}</strong></div>
          <div class="slider-track"><div class="slider-thumb" style="left:${vpdScore}%">${vpdScore}</div></div>
          <div class="slider-labels"><span>Fair</span><span>Good</span><span>Great</span></div>
          <div class="tier-pill">~${viewsPerDollar.toLocaleString()} views / $1</div>
        </section>

        <section class="analytics-card">
          <div class="an-top"><span><strong>INC</strong> · Income score</span><strong class="score-num" style="color:#fbbf24">${incScore} <small>/ 100</small></strong></div>
          <div class="slider-track"><div class="slider-thumb" style="left:${incScore}%">${incScore}</div></div>
          <div class="slider-labels"><span>Fair</span><span>Good</span><span>Great</span></div>
          <div class="tier-pill amber">${flag(ch.country)} ${esc(ch.country || 'ET')} (Estimate)</div>
        </section>

        <div class="detail-cta">
          ${ch.username ? `<a class="detail-btn" href="https://t.me/${encodeURIComponent(ch.username)}" target="_blank" rel="noopener">Open @${esc(ch.username)} on Telegram ↗</a>` : ''}
          <a class="detail-btn" href="#cart">${t('go_cart')} →</a>
        </div>
      </article>
    `;
  }

  function renderCart(root) {
    const cart = getCart();
    const totalUsdt = cart.reduce((s, x) => s + (Number(x.price) || 0), 0);
    const summaryText = encodeURIComponent(
      `Meda Ads Order (${cart.length} channels · ${totalUsdt.toFixed(2)} USDT):\n` +
      cart.map((x) => `- ${x.title}${x.username ? ' (@' + x.username + ')' : ''} [${Number(x.price).toFixed(2)} USDT]`).join('\n')
    );

    root.innerHTML = `
      <section class="detail">
        <h1>${t('cart_title')}</h1>
        <p class="sub">${t('cart_sub')}</p>
        ${!cart.length ? `
          <div class="meda-empty-box">
            <div class="meda-empty-icon">🛍️</div>
            <h2>${state.lang === 'am' ? 'እስካሁን የተመረጠ ቻናል የለም' : 'No channels selected yet'}</h2>
            <p>${state.lang === 'am' ? 'ማስታወቂያዎን ለማስነገር የሚፈልጓቸውን የቴሌግራም ቻናሎች መርጠው ወደ ቅርጫት ያስገቡ።' : 'Pick your preferred Telegram channels and add them here to launch your campaign.'}</p>
            <a class="meda-empty-cta" href="#browse">📢 ${state.lang === 'am' ? 'ቻናሎችን ይምረጡ' : 'Explore Channels'} →</a>
          </div>
        ` : `
          <div class="cart-bar">
            <span>${cart.length} / 50 ${t('count')} · ${totalUsdt.toFixed(2)} USDT</span>
            <button type="button" id="clear-cart-btn" class="link-btn">${t('clear_cart')}</button>
          </div>
          <div class="cart-list">
            ${cart.map((it) => `
              <div class="cart-item">
                <div class="cart-item-main">
                  <span class="cart-avatar-fallback">${esc((it.title || '?').charAt(0).toUpperCase())}</span>
                  <div>
                    <strong>${esc(it.title)}</strong>
                    <small>${it.username ? '@' + esc(it.username) + ' · ' : ''}24h · ${Number(it.price || 0).toFixed(2)} USDT</small>
                  </div>
                </div>
                <div class="cart-item-actions">
                  <a class="mini-link" href="#channel/${it.cid}">${state.lang === 'am' ? 'ክፈት →' : 'Open →'}</a>
                  <button type="button" class="del-btn" data-del="${it.cid}">🗑</button>
                </div>
              </div>
            `).join('')}
          </div>
          <p class="note" style="margin:14px 0">${t('cart_note')}</p>
          <div class="cart-footer">
            <a class="paychat-cta" style="text-align:center;text-decoration:none" href="${BOT_URL}" target="_blank" rel="noopener">Create Ad in PAYchat →</a>
            <a class="detail-btn" href="https://t.me/Aropc?text=${summaryText}" target="_blank" rel="noopener">Send Selected List to @Aropc</a>
            <a class="detail-btn" href="#browse">+ ${t('add_more')}</a>
          </div>
        `}
      </section>
    `;

    const clearBtn = root.querySelector('#clear-cart-btn');
    if (clearBtn) clearBtn.addEventListener('click', () => { saveCart([]); renderCart(root); });
    root.querySelectorAll('[data-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        saveCart(getCart().filter((x) => Number(x.cid) !== Number(btn.dataset.del)));
        renderCart(root);
      });
    });
  }

  function renderGuide(root) {
    root.innerHTML = `
      <section class="detail">
        <a class="back" href="#browse">← ${t('back')}</a>
        <h1>${t('guide_title')}</h1>
        <p class="sub">${t('guide_desc')}</p>
        <div class="guide-card"><h2>${t('guide_s1_t')}</h2><p>${t('guide_s1_b')}</p></div>
        <div class="guide-card"><h2>${t('guide_s2_t')}</h2><p>${t('guide_s2_b')}</p></div>
        <div class="guide-card"><h2>${t('guide_s3_t')}</h2><p>${t('guide_s3_b')}</p></div>
        <div style="margin-top:20px;display:flex;gap:12px;flex-wrap:wrap">
          <a class="open" href="#browse">${t('nav_browse')}</a>
          <a class="lang" href="${REF}" rel="noopener" target="_blank">${t('open')}</a>
        </div>
        <div class="guide-social-wrap">
          <div class="guide-social-list">
            <a class="guide-social-link" href="https://t.me/paychat_aibot?start=src_paychatads" target="_blank" rel="noopener">✈️ Miniapp ↗</a>
            <a class="guide-social-link" href="https://paychatads.com" target="_blank" rel="noopener">🌐 Website ↗</a>
            <a class="guide-social-link" href="https://t.me/paychat_group" target="_blank" rel="noopener">💬 Community ↗</a>
            <a class="guide-social-link" href="https://t.me/paychat_mafia" target="_blank" rel="noopener">📢 Announcement ↗</a>
            <a class="guide-social-link" href="https://x.com/paychat_aibot" target="_blank" rel="noopener">𝕏 X / Twitter ↗</a>
          </div>
          <div class="guide-about-card">
            <strong>⚡ ${state.lang === 'am' ? 'ስለ Meda Ads እና PAYchat Partner' : 'About Meda Ads & PAYchat Partner'}</strong>
            <p>${state.lang === 'am'
              ? 'Meda Ads በ PAYchat Partner API ላይ የተገነባ የቴሌግራም ማስታወቂያ መድረክ ነው። የሚፈልጓቸውን ቻናሎች እዚህ መርጠው ክፍያዎን እና ማስታወቂያዎን በ PAYchat Mini App በ USDT በቀላሉ እና በአስተማማኝ ሁኔታ ያስፈጽማሉ።'
              : 'Meda Ads is a Telegram ad marketplace built on the PAYchat Partner API. Select your channels here and complete your ad order and USDT checkout inside the PAYchat Mini App.'}</p>
          </div>
        </div>
      </section>
    `;
  }

  function route() {
    const hash = location.hash || '#browse';
    const root = document.getElementById('app-root');
    document.querySelectorAll('.bottom-nav a').forEach((a) => a.classList.remove('active'));
    if (hash.startsWith('#channel/')) {
      renderChannel(root, hash.split('/')[1]);
    } else if (hash === '#cart') {
      document.getElementById('nav-cart')?.classList.add('active');
      renderCart(root);
    } else if (hash === '#guide') {
      document.getElementById('nav-guide')?.classList.add('active');
      renderGuide(root);
    } else {
      document.getElementById('nav-browse')?.classList.add('active');
      renderBrowse(root);
    }
    updateChrome();
  }

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.add-cart-btn');
    if (!btn) return;
    const cid = Number(btn.dataset.cid);
    const cart = getCart();
    if (cart.some((x) => Number(x.cid) === cid)) {
      saveCart(cart.filter((x) => Number(x.cid) !== cid));
    } else {
      const ch = state.channels.find((x) => Number(x.cid) === cid);
      if (ch) {
        cart.push(ch);
        saveCart(cart);
      }
    }
    route();
  });

  document.getElementById('lang-toggle')?.addEventListener('click', () => {
    state.lang = state.lang === 'am' ? 'en' : 'am';
    localStorage.setItem('meda_lang', state.lang);
    route();
  });

  window.addEventListener('hashchange', route);

  fetch('channels.json')
    .then((r) => r.json())
    .then((data) => { state.channels = Array.isArray(data) ? data : []; route(); })
    .catch(() => { state.channels = []; route(); });
})();
