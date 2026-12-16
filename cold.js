/* The guest is already inside the story when it stops. The card is the key to the next episode. */
(() => {
  'use strict';
  const gift = window.GiftLedger; const $ = (id) => document.getElementById(id);
  const q = new URLSearchParams(location.search); const lang = q.get('lang') === 'en' ? 'en' : 'ko';
  const usd = gift.USDS.includes(Number(q.get('usd'))) ? Number(q.get('usd')) : 100; const eps = Math.floor(usd / 3).toLocaleString('en-US');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const t = {
    ko: { demo: '시연', other: 'English', ep: '톤티비 · 프린세스 메이커 1화', title: '다음 화는 <br><em>카드로 열려요</em>', lead: `카드 한 장에 숏드라마 ${eps}화 분량이 들어 있어요.`, use: '카드 등록하고 열기', note: '시연 화면이에요. 실제 결제는 진행되지 않아요.' },
    en: { demo: 'Demo', other: '한국어', ep: 'TonTV · Princess Maker, Ep. 1', title: 'This card <br><em>opens the next episode</em>', lead: `One card holds ${eps} short-drama episodes.`, use: 'Add the card to open it', note: 'Demo only. No real charge happens.' },
  }[lang];
  document.documentElement.lang = lang; document.documentElement.dataset.usd = String(usd);
  $('demo').textContent = t.demo; $('lang').textContent = t.other; $('ep').textContent = t.ep; $('title').innerHTML = t.title; $('lead').textContent = t.lead; $('note').textContent = t.note;
  $('use').firstElementChild.textContent = t.use; $('use').href = `./flow/index.html?screen=check&via=tap&cold=1&usd=${usd}&lang=${lang}`;
  $('art').src = `./assets/card-${usd}.webp`; $('art').alt = `SceneDeal $${usd}`; $('pal').src = `./assets/cast/${usd}-joy.webp`;
  $('lang').addEventListener('click', (e) => { e.stopPropagation(); location.search = `?usd=${usd}&lang=${lang === 'ko' ? 'en' : 'ko'}`; });

  const stage = $('stage'); const v = $('video'); let locked = false;
  const OUT = 'cubic-bezier(.22,1,.36,1)'; const POP = 'cubic-bezier(.34,1.56,.64,1)'; const SHEET = 'cubic-bezier(.32,.72,0,1)';
  const move = (n, frames, o) => { if (!calm) n.animate(frames, { fill: 'backwards', ...o }); };
  function lock() {
    if (locked) return; locked = true; v.pause(); stage.classList.add('is-locked');
    const wide = innerWidth >= 960;
    move(v, [{ transform: 'none' }, { transform: 'scale(1.06)', offset: 0.2 }, { transform: 'none' }], { duration: 700, easing: OUT });
    move(document.querySelector('.c-dim'), [{ opacity: 0 }, { opacity: 1 }], { duration: 420 });
    move(document.querySelector('.c-lock'), [{ opacity: 0, transform: 'scale(1.9)' }, { opacity: 1, transform: 'scale(.92)', offset: 0.6 }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 120, easing: OUT });
    move($('shackle'), [{ transform: 'translateY(-9px)' }, { transform: 'none' }], { duration: 160, delay: 420, easing: 'ease-in' });
    if (!wide) move($('sheet'), [{ transform: 'translateY(150%)' }, { transform: 'none' }], { duration: 620, delay: 760, easing: SHEET });
    move($('art'), [{ transform: wide ? 'translate(70vw, 10vh) rotate(40deg) scale(1.2)' : 'translateY(90vh) rotate(38deg) scale(1.3)' }, { transform: 'none' }], { duration: 820, delay: wide ? 760 : 900, easing: OUT });
    move($('pal'), [{ transform: 'translateY(90%) scale(.9)', opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: 'none', opacity: 1 }], { duration: 560, delay: 1600, easing: POP });
    ['title', 'lead', 'use', 'note'].forEach((id, i) => move($(id), [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 460, delay: (wide ? 1000 : 1480) + i * 70, easing: OUT }));
    if (navigator.vibrate) try { navigator.vibrate(20); } catch (_) { /* not allowed */ }
  }
  v.addEventListener('ended', lock); stage.addEventListener('click', lock);
  const end = () => { v.currentTime = Math.max(0, v.duration - 0.05); };
  if (calm) { v.poster = './assets/drama/princess-cut.jpg'; if (v.readyState) end(); else v.addEventListener('loadedmetadata', end, { once: true }); lock(); }
  else { const p = v.play(); if (p && p.catch) p.catch(() => setTimeout(lock, 900)); setTimeout(lock, 9000); setTimeout(() => { if (v.currentTime < 0.05) lock(); }, 2600); }

  // The card springs the lock, then its colour fills the screen and the card check begins.
  let leaving = false;
  $('use').addEventListener('click', (e) => {
    e.stopPropagation();
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault(); if (leaving) return; leaving = true;
    if (['registered', 'spent'].includes(gift.journey(usd).state)) gift.resetCard(gift.heroSerial(usd));
    const go = () => { location.href = $('use').href; };
    if (calm) { go(); return; }
    const a = $('art').getBoundingClientRect(); const l = document.querySelector('.c-lock').getBoundingClientRect();
    const dx = l.left + l.width / 2 - a.left - a.width / 2; const dy = l.top + l.height / 2 - a.top - a.height / 2;
    const hold = { fill: 'forwards' };
    $('pal').animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(60%)' }], { duration: 180, ...hold });
    $('art').animate([{ transform: 'none' }, { transform: `translate(${dx}px, ${dy}px) rotate(5deg) scale(.62)` }], { duration: 460, easing: 'cubic-bezier(.6,0,.3,1)', ...hold });
    $('shackle').animate([{ transform: 'none' }, { transform: 'translateY(-12px) rotate(-14deg)' }], { duration: 220, delay: 400, easing: POP, ...hold });
    const f = $('flood'); f.style.left = `${l.left + l.width / 2}px`; f.style.top = `${l.top + l.height / 2}px`;
    setTimeout(() => { f.style.visibility = 'visible'; f.animate([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'cubic-bezier(.6,0,.5,1)', ...hold }); }, 600);
    setTimeout(go, 980);
  });
  addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });
})();
