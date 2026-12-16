(() => {
  'use strict';
  const gift = window.GiftLedger;
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const lang = params.get('lang') === 'en' ? 'en' : 'ko';
  let usd = gift.USDS.includes(Number(params.get('usd'))) ? Number(params.get('usd')) : 100;
  const isGuest = params.get('guest') === '1'; // came from a printed card: no partner screens
  const isLive = document.body.classList.contains('live');

  const COPY = {
    ko: {
      doc: 'SceneDeal 기프트카드 · 시연', demo: '시연', other: 'English', title: (n) => `카드 한 장으로 <br>숏드라마 <em>${n}화 분량</em>`, lead: 'SceneDeal 기프트카드로 톤티비 숏드라마를 보세요.', start: '선물 받은 카드', startMe: '내가 산 카드', ways: '실물 카드로 시작하기', tap: '휴대폰에 대기', qr: '은박 속 QR 찍기', states: '카드 상태별 확인 화면', status: { ready: '정상', inactive: '개통 전', used: '등록됨', hold: '사용 중지', unknown: '가짜 카드' }, behind: '파트너용 화면', pick: '카드 고르기',
      shop: ['매장', '띠지의 바코드를 찍어 카드를 활성화합니다.'], phone: ['카드 주인의 휴대폰', 'QR을 찍어 지갑에 담고, 톤티비에서 씁니다.'], hq: ['본사', '방금 일어난 일을 같은 장부에서 확인합니다.'],
      live: ['한 화면에서 함께 보기', '휴대폰과 본사 장부를 나란히 봅니다.'], reset: '처음부터 다시', note: '시연이에요. 사람, 매장, 금액은 모두 견본이고 실제 결제는 일어나지 않아요.',
      now: { dealer: '1 · 매장에서 바코드를 찍어 주세요', active: '2 · 휴대폰에서 카드를 지갑에 담아 주세요', registered: '3 · 톤티비에서 다음 화를 열어 주세요', spent: '본사 장부에 모든 길이 남았습니다', hold: '본사가 이 카드를 멈췄습니다', void: '폐기된 카드입니다' },
    },
    en: {
      doc: 'SceneDeal Gift Card · Demo', demo: 'Demo', other: '한국어', title: (n) => `One card, <br><em>${n} drama episodes</em>`, lead: 'Watch TonTV short dramas with a SceneDeal gift card.', start: 'It’s a gift', startMe: 'I bought it', ways: 'Start from a printed card', tap: 'Tap it on the phone', qr: 'Scan the hidden QR', states: 'Check screen by card status', status: { ready: 'Ready', inactive: 'Not active', used: 'Registered', hold: 'Stopped', unknown: 'Fake card' }, behind: 'Screens for partners', pick: 'Choose a card',
      shop: ['Shop', 'Scan the barcode on the band to switch the card on.'], phone: ['Card holder’s phone', 'Scan the QR, save it to the wallet, spend it on TonTV.'], hq: ['Headquarters', 'See what just happened, in the same ledger.'],
      live: ['See all on one screen', 'The phone and the HQ ledger, side by side.'], reset: 'Start over', note: 'This is a demo. People, shops and amounts are samples, and no real payment happens.',
      now: { dealer: '1 · Scan the barcode at the shop', active: '2 · Save the card to the wallet on the phone', registered: '3 · Open the next episode on TonTV', spent: 'The whole road is now in the HQ ledger', hold: 'HQ has stopped this card', void: 'This card was scrapped' },
    },
  };
  const t = COPY[lang];
  const links = () => {
    const q = `usd=${usd}&lang=${lang}`; const serial = gift.heroSerial(usd);
    return { shop: `./shop/index.html?shop=H00-S1&${q}`, phone: `./flow/index.html?screen=tap&${q}`, tap: `./flow/index.html?screen=check&via=tap&${q}`, qr: `./flow/index.html?screen=check&via=qr&${q}`, hq: `./hq/index.html?menu=serials&serial=${serial}&lang=${lang}`, live: `./live.html?${q}`, home: `./index.html?${q}${isGuest ? '&guest=1' : ''}` };
  };
  document.documentElement.lang = lang;
  document.title = t.doc;
  $('demo').textContent = t.demo;
  $('reset').textContent = t.reset;

  function renderGuide() {
    const to = links();
    document.documentElement.dataset.usd = String(usd);
    $('art').src = `./assets/card-${usd}.webp`;
    const value = `$${usd.toLocaleString('en-US')}`;
    $('art').alt = lang === 'ko' ? `${value} 크레딧 기프트카드` : `${value} credit gift card`;
    $('cast').src = `./assets/cast/${usd}-joy.webp`;
    $('title').innerHTML = t.title(Math.floor(usd / 3).toLocaleString('en-US')); // 100 credits a dollar, 300 an episode
    // A card is a gift, or bought for oneself: the same road, other words on the envelope.
    $('start').firstElementChild.textContent = t.start; $('start').href = to.phone;
    $('start-me').firstElementChild.textContent = t.startMe; $('start-me').href = `${to.phone}&for=me`;
    ['tap', 'qr'].forEach((k) => { $('way-' + k).href = to[k]; $('way-' + k).lastElementChild.textContent = t[k]; });
    $('state-list').innerHTML = Object.entries(t.status).map(([k, name]) => `<a href="${to.tap}&status=${k}" data-status="${k}">${name}</a>`).join('');
    $('steps').innerHTML = ['shop', 'hq', 'live'].map((k) => `<li><a href="${to[k]}"><strong>${t[k][0]}</strong><span>${t[k][1]}</span></a></li>`).join('');
    history.replaceState(null, '', to.home);
  }

  if (!isLive) {
    $('pick-label').textContent = t.pick; $('note').textContent = t.note;
    $('lead').textContent = t.lead; $('behind').textContent = t.behind; $('ways').textContent = t.ways; $('states').textContent = t.states;
    // A card already in a wallet starts over as a new one; a card only switched on at the shop stays on.
    ['start', 'start-me', 'way-tap', 'way-qr'].forEach((id) => $(id).addEventListener('click', () => { if (['registered', 'spent'].includes(gift.journey(usd).state)) gift.resetCard(gift.heroSerial(usd)); }));
    // The ledger agrees with the card status being shown.
    $('state-list').addEventListener('click', (e) => {
      const k = e.target.dataset.status; const card = gift.heroSerial(usd);
      if (k !== 'ready' && k !== 'used') return;
      gift.resetCard(card);
      if (k === 'used') { gift.activate(card, 'shop'); gift.register(card); }
    });
    document.querySelector('.g-behind').hidden = isGuest;
    // The next page is fetched while this one is being read.
    const warm = () => { ['wait', 'wow'].forEach((m) => { new Image().src = `./assets/cast/${usd}-${usd === 1000 && m === 'wow' ? 'joy' : m}.webp`; }); if (document.fonts) document.fonts.load('25px Jua', '이걸로 보고 싶은 거 봐').catch(() => {}); fetch($('start').href, { priority: 'low' }).catch(() => {}); };
    addEventListener('load', warm); $('values').addEventListener('change', () => setTimeout(warm, 0));
    // The card and the sheet step out of the way before the envelope falls on the next page.
    const leaving = [];
    ['start', 'start-me'].forEach((id) => $(id).addEventListener('click', (e) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || matchMedia('(prefers-reduced-motion: reduce)').matches || leaving.length) return;
      e.preventDefault();
      const wide = innerWidth >= 960; const out = (q, to, ease) => { const n = document.querySelector(q); leaving.push(n.animate([{ transform: 'none', opacity: 1 }, to], { duration: 340, easing: ease, fill: 'forwards' })); };
      out('.g-road', { transform: wide ? 'translateX(105%)' : 'translateY(105%)', opacity: 1 }, 'cubic-bezier(.32,.72,0,1)');
      out('.g-object', { transform: 'translateY(-75vh) scale(.6) rotate(-8deg)', opacity: 1 }, 'cubic-bezier(.5,0,.9,.6)');
      out('.g-values', { transform: 'translateY(16px)', opacity: 0 }, 'ease-out');
      setTimeout(() => { location.href = $(id).href; }, 330);
    }));
    // A printed card stays in sight: only what surrounds it leaves before the next page opens.
    ['way-tap', 'way-qr'].forEach((id) => $(id).addEventListener('click', (e) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || matchMedia('(prefers-reduced-motion: reduce)').matches || leaving.length) return;
      e.preventDefault(); const href = $(id).href;
      const out = (q, to, ease) => { const n = document.querySelector(q); if (n) leaving.push(n.animate([{ transform: 'none', opacity: 1 }, to], { duration: 300, easing: ease, fill: 'forwards' })); };
      out('.g-road', { transform: innerWidth >= 960 ? 'translateX(105%)' : 'translateY(105%)', opacity: 1 }, 'cubic-bezier(.5,0,.8,.5)');
      out('.g-values', { transform: 'translateY(16px)', opacity: 0 }, 'ease-out');
      out('.g-object', { transform: 'translateY(-12px) scale(.94)', opacity: 0 }, 'cubic-bezier(.5,0,.9,.6)');
      setTimeout(() => { location.href = href; }, 300);
    }));
    addEventListener('pageshow', () => { leaving.splice(0).forEach((a) => a.cancel()); });
    $('lang').textContent = t.other;
    $('lang').lang = lang === 'ko' ? 'en' : 'ko';
    $('values').innerHTML = gift.USDS.map((v) => `<label><input type="radio" name="usd" value="${v}" ${v === usd ? 'checked' : ''}>$${v.toLocaleString('en-US')}</label>`).join('');
    $('values').addEventListener('change', (e) => { usd = Number(e.target.value); renderGuide(); ['art', 'cast'].forEach((id) => { const n = $(id); n.style.animation = 'none'; void n.offsetWidth; n.style.animation = ''; }); });
    $('lang').addEventListener('click', () => { location.search = `?usd=${usd}&lang=${lang === 'ko' ? 'en' : 'ko'}${isGuest ? '&guest=1' : ''}`; });
    $('reset').addEventListener('click', () => { gift.resetAll(); });
    gift.subscribe(renderGuide);
    renderGuide();
    return;
  }

  /* ---- side by side: shop or phone on the left, HQ on the right, one ledger ---- */
  let to = links();
  const tabs = [...document.querySelectorAll('#tabs button')];
  const frames = { shop: $('shop'), phone: $('phone') };
  document.documentElement.dataset.usd = String(usd);
  $('home').href = to.home;
  tabs.forEach((b) => { b.textContent = t[b.dataset.view][0]; b.addEventListener('click', () => show(b.dataset.view)); });
  Object.entries(frames).forEach(([k, f]) => { f.title = t[k][0]; });
  $('hq').title = t.hq[0];
  // The phone starts when it is on screen: its envelope must never open behind the other tab.
  let waiting = null;
  function phone(url) { if (frames.phone.hidden) { waiting = url; frames.phone.src = 'about:blank'; } else frames.phone.src = url; }
  function show(view) {
    tabs.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
    Object.entries(frames).forEach(([k, f]) => { f.hidden = k !== view; });
    if (view === 'phone' && waiting) { frames.phone.src = waiting; waiting = null; }
  }
  // Links between the three screens stay on this stage instead of opening inside the wrong frame.
  function route(frame) {
    let doc; try { doc = frame.contentDocument; } catch (_) { return; }
    doc.addEventListener('click', (e) => {
      const a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
      const url = new URL(a.href);
      const side = url.pathname.includes('/hq/') ? 'hq' : url.pathname.includes('/shop/') ? 'shop' : url.pathname.includes('/flow/') ? 'phone' : null;
      if (!side || frame.id === side) return;
      e.preventDefault();
      if (side === 'hq') { $('hq').src = url.href; return; }
      const value = Number(url.searchParams.get('usd'));
      if (gift.USDS.includes(value) && value !== usd) { usd = value; document.documentElement.dataset.usd = String(usd); to = links(); last = null; phone(to.phone); now(); }
      if (side === 'shop') frames.shop.src = url.href;
      show(side);
    }, true);
  }
  ['shop', 'phone', 'hq'].forEach((id) => $(id).addEventListener('load', () => route($(id))));
  function load() { frames.shop.src = to.shop; phone(to.phone); $('hq').src = to.hq; }
  let last = null;
  function now() {
    const j = gift.journey(usd);
    $('now').textContent = t.now[j.state === 'registered' && j.spent > 0 ? 'spent' : j.state] || '';
    // The shop page offers "open the phone" itself; inside this stage the tab does it.
    if (last === 'dealer' && j.state === 'active') setTimeout(() => show('phone'), 1600);
    last = j.state;
  }
  $('reset').addEventListener('click', () => { gift.resetAll(); show('shop'); load(); });
  gift.subscribe(now);
  show(gift.journey(usd).state === 'dealer' ? 'shop' : 'phone'); load(); now();
})();
