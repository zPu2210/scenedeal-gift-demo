/* Choreography of the redeem flow. app.js owns state and screens; this file only moves things.
   Everything animates transform and opacity, and every call is safe to cut short with stop(). */
window.createMotion = ({ el, root, reduced, schedule }) => {
  const OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
  const MOVE = 'cubic-bezier(0.77, 0, 0.175, 1)';
  const SHEET = 'cubic-bezier(0.32, 0.72, 0, 1)';
  const POP = 'cubic-bezier(0.34, 1.56, 0.64, 1)';
  const FALL = 'cubic-bezier(0.5, 0, 0.9, 0.6)';
  const $ = (id) => document.getElementById(id);
  const envs = [...document.querySelectorAll('.env')]; const flap = $('envelope-flap'); const seal = $('envelope-seal');
  const flood = $('flood'); const sheet = $('editorial-stage'); const stage = $('object-stage'); const rays = $('burst-rays');
  const props = [...document.querySelectorAll('#stage-stack .prop')];
  const running = new Set(); const scanPhone = $('scan-phone');

  const play = (node, frames, options) => {
    if (!node || reduced()) return null;
    const a = node.animate(frames, { fill: 'backwards', ...options });
    running.add(a);
    // One that holds its last frame stays listed, so stop() can let go of it.
    if (!['both', 'forwards'].includes(options.fill)) a.finished.then(() => running.delete(a), () => running.delete(a));
    return a;
  };
  let busyUntil = 0; // a second tap never restarts a move that is already leaving the screen
  const busy = (ms) => { const now = performance.now(); if (now < busyUntil) return true; busyUntil = now + ms; return false; };
  let landCount = null;
  const stop = () => { busyUntil = 0; landCount = null; running.forEach((a) => a.cancel()); running.clear(); document.querySelectorAll('.bits, .flying-count').forEach((n) => n.remove()); root.classList.remove('is-wrapped', 'is-delivering', 'is-tense', 'is-tucking', 'is-turning', 'is-filling'); };
  const buzz = (p) => { try { if (navigator.vibrate) navigator.vibrate(p); } catch (_) { /* not allowed */ } };

  /* Children of a panel follow each other in reading order. */
  const readIn = (panel, delay = 0, step = 70, keep = null) => {
    const parts = [...panel.querySelectorAll('h1, .screen-kicker, .saved-subline, .next-ask, .player-subline, .wallet-kicker, .ledger-kicker, .check-rows, .btn-primary, .secondary-row, .ledger-row, .player-balance-row, .flow-actions > :not(.btn-primary), .player-actions > :not(.btn-primary), .saved-actions > :not(.btn-primary), .demo-note')]
      .filter((n, i, all) => ![].concat(keep).includes(n) && n.offsetParent && all.indexOf(n) === i);
    parts.forEach((n, i) => play(n, [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 460, delay: delay + i * step, easing: OUT }));
  };

  /* The sheet glides from where its top edge was to where it now belongs. */
  const sheetTop = () => (sheet.offsetParent ? sheet.getBoundingClientRect() : null);
  const glideSheet = (from, delay = 0) => {
    const to = sheetTop(); if (!to) return;
    const wide = to.left > 40;
    const by = wide ? (from ? from.left - to.left : to.width) : (from ? from.top - to.top : to.height);
    if (Math.abs(by) > 2) play(sheet, [{ transform: wide ? `translateX(${by}px)` : `translateY(${by}px)` }, { transform: 'none' }], { duration: 560, delay, easing: SHEET });
  };
  /* The sheet leaves with its old words, so the stage can act alone. */
  const sheetAway = (then) => {
    const r = sheetTop();
    if (reduced() || !r) { then(); return; }
    if (busy(300)) return;
    play(sheet, [{ transform: 'none' }, { transform: r.left > 40 ? 'translateX(102%)' : 'translateY(102%)' }], { duration: 280, easing: 'cubic-bezier(0.5, 0, 0.8, 0.5)', fill: 'both' });
    schedule(then, 300); // all of it is off screen first
  };

  /* A disc of one colour grows from a point until it fills the screen. */
  const floodFrom = (x, y, colour, ms, then) => {
    if (reduced()) {
      // Nothing travels: the colour fades over the old screen, and the new one fades out of it.
      if (busy(180)) return;
      flood.getAnimations().forEach((n) => n.cancel());
      flood.style.cssText = `left:-15vw;top:-15vh;width:130vw;height:130vh;border-radius:0;background:${colour};visibility:visible`;
      flood.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease', fill: 'both' });
      schedule(then, 180); return;
    }
    if (busy(ms)) return;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 8;
    flood.style.cssText = `--hx:${r}px;--hy:${r}px;left:${x - r}px;top:${y - r}px;width:${r * 2}px;height:${r * 2}px;background:${colour};visibility:visible`;
    flood.getAnimations().forEach((a) => a.cancel());
    flood.animate([{ transform: 'scale(0.03)' }, { transform: 'scale(1)' }], { duration: ms, easing: 'cubic-bezier(0.6, 0, 0.5, 1)', fill: 'both' });
    schedule(then, ms);
  };
  const drain = (ms, delay = 0) => {
    flood.getAnimations().forEach((a) => a.cancel());
    const a = flood.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, delay, easing: 'ease-out', fill: 'both' });
    a.finished.then(() => { flood.style.visibility = 'hidden'; a.cancel(); }, () => {});
  };
  /* A hole opens in the colour and the card comes through it in full colour. */
  const pierce = (x, y, ms) => {
    const f = flood.getBoundingClientRect();
    flood.style.setProperty('--hx', `${x - f.left}px`); flood.style.setProperty('--hy', `${y - f.top}px`);
    flood.classList.add('is-hole');
    const a = flood.animate([{ '--hole': '0px' }, { '--hole': `${Math.hypot(innerWidth, innerHeight)}px` }], { duration: ms, easing: 'cubic-bezier(0.4, 0, 0.4, 1)', fill: 'both' });
    a.finished.then(() => { clearFlood(); }, () => {});
  };
  const clearFlood = () => { flood.getAnimations().forEach((a) => a.cancel()); flood.style.visibility = 'hidden'; flood.classList.remove('is-hole'); };

  const centre = (node) => { const r = node.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

  /* Popcorn, stars of paper and hearts thrown from behind the card. */
  const burstBits = (count, colours) => {
    if (reduced()) return;
    const layer = document.createElement('div'); layer.className = 'bits'; layer.setAttribute('aria-hidden', 'true');
    const big = Math.min(innerWidth, 900) / 390;
    for (let i = 0; i < count; i += 1) {
      const corn = i % 5 < 3; const bit = document.createElement(corn ? 'img' : 'i');
      const size = corn ? 18 + Math.random() * 22 : 8 + Math.random() * 7;
      if (corn) { bit.src = `../assets/props/kernel-${1 + (i % 2)}.webp`; bit.alt = ''; bit.style.width = `${size * Math.min(1.5, big)}px`; } else bit.style.cssText = `background:${colours[i % colours.length]};width:${size}px;height:${size * 1.5}px`;
      const side = 0.1 + Math.random() * 0.75; const ang = i % 2 ? -side : Math.PI + side; const far = (150 + Math.random() * 250) * Math.min(1.7, big);
      const x = Math.cos(ang) * far; const y = Math.sin(ang) * far; const turn = Math.random() * 900 - 450;
      layer.append(bit);
      bit.animate([
        { transform: 'translate(-50%, -50%) scale(0.3)', opacity: 1, easing: 'cubic-bezier(0.12, 0.8, 0.35, 1)' },
        { transform: `translate(${x}px, ${y}px) rotate(${turn}deg) scale(1)`, opacity: 1, offset: 0.36, easing: 'cubic-bezier(0.45, 0, 0.85, 0.7)' },
        { transform: `translate(${x * 1.3}px, ${y + 620}px) rotate(${turn * 2}deg) scale(1)`, opacity: 1 },
      ], { duration: 1500 + Math.random() * 900, fill: 'both' });
    }
    el.stageStack.prepend(layer);
    setTimeout(() => layer.remove(), 2500);
  };

  const pose = (name) => { const src = el.poses[name]; if (el.peekChar.getAttribute('src') !== src) el.peekChar.src = src; };

  /* ---- 1. the gift is delivered ------------------------------------------------- */
  const deliver = ({ turn, ready }) => {
    root.classList.add('is-wrapped', 'is-delivering');
    envs.forEach((n) => play(n, [
      { transform: 'translateY(-78vh) rotate(-22deg)', easing: 'cubic-bezier(0.35, 0.1, 0.8, 0.75)' },
      { transform: 'translateY(0) rotate(5deg) scale(1.07, 0.9)', offset: 0.56, easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)' },
      { transform: 'translateY(-20px) rotate(-3deg) scale(0.98, 1.04)', offset: 0.75, easing: 'cubic-bezier(0.5, 0, 0.6, 1)' },
      { transform: 'none' },
    ], { duration: 860 }));
    play(el.cardShadow, [{ opacity: 0, transform: 'scale(0.5)' }, { opacity: 1, transform: 'none' }], { duration: 480, easing: FALL });
    play(el.heroGift, [{ opacity: 0, transform: 'scale(0.7) translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay: 440, easing: POP });
    play(stage, [{ transform: 'none' }, { transform: 'translateY(7px)' }, { transform: 'none' }], { duration: 240, delay: 470, easing: OUT });

    const open = () => {
      buzz(12);
      const wide = innerWidth >= 960; const rise = Math.round(el.cardScene.offsetHeight * (wide ? 0.54 : 0.5));
      const top = el.heroGift.getBoundingClientRect().top; const lift = Math.max(0, wide ? Math.min(88, top - 76) : Math.min(56, top - 60)); // never up into the SceneDeal name
      const aside = `translateY(${-lift}px) scale(${wide ? 0.78 : 0.92})`;
      // A squeeze, the seal flies off, the flap opens; the headline steps aside for it.
      envs.forEach((n) => play(n, [{ transform: 'none' }, { transform: 'scale(1.035, 0.95)', easing: OUT }, { transform: 'scale(0.99, 1.02)', offset: 0.75 }, { transform: 'none' }], { duration: 360, easing: 'ease-in-out' }));
      play(el.heroGift, [{ transform: 'none', easing: OUT }, { transform: aside, offset: 0.26 }, { transform: aside, offset: 0.64, easing: MOVE }, { transform: 'none' }], { duration: 1700, delay: 60 });
      seal.animate([{ transform: 'none', opacity: 1, easing: OUT }, { transform: 'translateY(-70px) rotate(120deg) scale(1.15)', opacity: 1, offset: 0.6, easing: 'ease-in' }, { transform: 'translateY(-118px) rotate(200deg) scale(0.6)', opacity: 0 }], { duration: 520, delay: 130, fill: 'both' });
      flap.animate([{ transform: 'rotateX(0)' }, { transform: 'rotateX(180deg)' }], { duration: 560, delay: 200, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'both' });
      schedule(() => {
        root.classList.add('is-open');
        root.classList.remove('is-wrapped');
        play(el.cardScene, [
          { transform: 'translateY(10px) scale(0.88)', easing: OUT },
          { transform: `translateY(${-rise}px) scale(0.9)`, offset: 0.5, easing: MOVE },
          { transform: 'none' },
        ], { duration: 960 });
      }, 520);
      schedule(() => {
        const gone = { duration: 460, easing: FALL, fill: 'both' };
        envs.forEach((n) => n.animate([{ transform: 'none' }, { transform: 'translateY(92vh) rotate(16deg)' }], gone));
      }, 1000);
      schedule(turn, 1520);
      schedule(() => { root.classList.remove('is-delivering'); glideSheet(null); readIn(el.panelTap, 90); }, 1520);
      schedule(ready, 2340);
    };
    let opened = false;
    const once = () => { if (!opened) { opened = true; open(); } };
    schedule(once, 1500);
    return once;
  };
  const resetEnvelope = () => { root.classList.remove('is-open'); [...envs, flap, seal].forEach((n) => n.getAnimations().forEach((a) => a.cancel())); };

  /* ---- 0. the card is checked ------------------------------------------------------ */
  const rings = $('nfc-rings'); const stamp = $('check-stamp');
  const checking = ({ tap, show }) => {
    glideSheet(null); readIn(el.panelCheck, 120);
    if (reduced()) return 200;
    play(el.cardScene, [{ transform: 'translateY(-40px) scale(0.9)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 460, easing: OUT });
    play($('card-shadow'), [{ opacity: 0 }, { opacity: 1 }], { duration: 460, easing: OUT });
    let lead = 260;
    if (show) {
      // No card in hand: a phone comes down and touches the card, as a guest would do it.
      const c = el.cardScene.getBoundingClientRect(); const box = el.stageStack.getBoundingClientRect(); const pw = c.width * 0.42;
      scanPhone.classList.add('is-tap');
      scanPhone.style.cssText = `width:${pw}px;left:${c.left - box.left + (c.width - pw) / 2}px;top:${c.top - box.top + c.height * 0.2}px;--q:${pw / 1.42}px`;
      play(scanPhone, [
        { transform: 'translate(40%, 80vh) rotate(18deg)', opacity: 1, easing: OUT }, { transform: 'translate(0, 34px) rotate(-4deg) scale(1.04)', opacity: 1, offset: 0.4, easing: 'ease-in' },
        { transform: 'scale(0.98)', opacity: 1, offset: 0.52 }, { transform: 'scale(1)', opacity: 1, offset: 0.72, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' }, { transform: 'translate(30%, 90vh) rotate(16deg)', opacity: 1 },
      ], { duration: 1500 });
      play(el.cardScene, [{ transform: 'none' }, { transform: 'translateY(5px) scale(0.97)' }, { transform: 'none' }], { duration: 260, delay: 760 });
      schedule(() => buzz(20), 780);
      lead = 1150;
    }
    [...rings.children].forEach((n, i) => play(n, [{ transform: 'scale(0.25)', opacity: 0 }, { opacity: 0.9, offset: 0.2 }, { transform: 'scale(1.5)', opacity: 0 }], { duration: 1500, delay: (show ? 780 : 150) + i * 420, iterations: 4, easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)' }));
    play(el.cardSweep, [{ transform: 'translateX(-115%)', opacity: 1 }, { transform: 'translateX(125%)', opacity: 1 }], { duration: 900, delay: lead, iterations: tap ? 3 : 2, fill: 'none', easing: 'ease-in-out' });
    return lead;
  };
  const checkRow = (row) => { buzz(8); play(row.querySelector('i'), [{ transform: 'scale(0.3)' }, { transform: 'none' }], { duration: 320, easing: POP }); play(row.querySelector('b'), [{ opacity: 0, transform: 'translateX(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: OUT }); };
  /* The sheet changed height: the card and its headline ride with it instead of jumping. */
  const topOf = (n) => n.getBoundingClientRect().top + (n === el.stageStack ? parseFloat(getComputedStyle(n).paddingTop) : 0); // the padding differs per screen
  // Beside the card, on a wide screen, the words are centred: they shift when they grow.
  const riders = () => (innerWidth < 960 ? [el.stageStack, el.heroGift] : [el.stageStack, el.heroGift, el.panelCheck]);
  const stageTops = () => riders().map((n) => (n.offsetParent ? topOf(n) : null));
  const settle = (tops) => riders().forEach((n, i) => {
    if (tops[i] == null || !n.offsetParent) return;
    const by = tops[i] - topOf(n); if (Math.abs(by) > 2) play(n, [{ transform: `translateY(${by}px)` }, { transform: 'none' }], { duration: 560, easing: SHEET });
  });
  const checked = (status) => {
    const good = status === 'ready'; buzz(good ? [14, 40, 24] : [60, 60, 60]);
    [...rings.children].forEach((n) => n.getAnimations().forEach((a) => a.cancel()));
    const unknown = document.querySelector('.unknown-card');
    const card = status === 'unknown' ? unknown : el.cardScene;
    play(stamp, [{ transform: 'rotate(-26deg) scale(2.6)', opacity: 0, easing: FALL }, { transform: 'rotate(-9deg) scale(0.92)', opacity: 1, offset: 0.55, easing: OUT }, { transform: 'rotate(-9deg)', opacity: 1 }], { duration: 420, delay: 260 });
    play(card, good ? [{ transform: 'none' }, { transform: 'translateY(7px) scale(0.96)' }, { transform: 'translateY(-4px) scale(1.02)' }, { transform: 'none' }] : [{ transform: 'none' }, { transform: 'translateX(-9px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(-5px)' }, { transform: 'none' }], { duration: 420, delay: 480 });
    [...$('check-rows').children].slice(-1).forEach(checkRow);
    readIn(el.panelCheck, 60, 50, $('check-rows'));
  };
  /* A verified QR goes straight on: the lime opens from the card. */
  const through = (then) => { const [x, y] = centre(el.cardScene); floodFrom(x, y, 'var(--sd-lime)', 420, then); };

  /* The friend climbs up behind the card, nervous. */
  const peekNervous = () => {
    pose('wait');
    el.peekCharWrap.style.translate = '0 26px';
    play(el.peekCharWrap, [{ transform: 'translateY(90px) scale(0.9)' }, { transform: 'none' }], { duration: 560, easing: POP });
  };
  const scratchProgress = (ratio) => {
    root.classList.add('is-tense');
    el.peekCharWrap.style.translate = `0 ${(26 * (1 - ratio) + 4 * ratio).toFixed(1)}px`;
  };

  const placeScan = () => {
    const q = el.scratchPanel.getBoundingClientRect(); const box = el.stageStack.getBoundingClientRect();
    const pw = q.width * 1.42; scanPhone.style.cssText = `width:${pw}px;left:${q.left - box.left - (pw - q.width) / 2}px;top:${q.top - box.top - q.height * 0.3}px;--q:${q.width}px`;
  };
  /* The phone was turned: what was aimed at the old places lands now or is aimed again. */
  let lastWidth = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth === lastWidth) return; // only the address bar moved
    lastWidth = innerWidth;
    if (landCount) landCount(true);
    if (root.dataset.screen === 'tap' && scanPhone.style.width && !scanPhone.classList.contains('is-tap')) placeScan();
  });

  /* ---- 2. the QR is found ----------------------------------------------------------- */
  const found = (say, then) => {
    buzz(14);
    const tops = stageTops(); say('scanningHtml'); settle(tops); // shorter words, shorter sheet
    root.classList.remove('is-tense');
    el.peekCharWrap.style.translate = '0 2px';
    pose('wow');
    play(el.peekCharWrap, [{ transform: 'translateY(7px) scale(0.95)' }, { transform: 'translateY(-14px) scale(1.1, 1.14)', offset: 0.45 }, { transform: 'none' }], { duration: 520, easing: OUT });
    // Only the headline of the sheet stays in view on a phone.
    const r = sheetTop();
    if (r && r.left < 40) { const down = Math.max(0, r.height - 118); play(sheet, [{ transform: 'none' }, { transform: `translateY(${down}px)` }], { duration: 480, easing: SHEET, fill: 'both' }); }
    // A phone is held over the card; its camera window is the QR itself.
    scanPhone.classList.remove('is-tap'); placeScan();
    play(scanPhone, [{ transform: 'translate(60%, 90vh) rotate(24deg)', opacity: 1 }, { transform: 'translate(0, -6px) rotate(-2deg)', opacity: 1, offset: 0.8 }, { transform: 'none', opacity: 1 }], { duration: 620, delay: 120, easing: OUT, fill: 'both' });
    schedule(() => {
      el.scratchPanel.classList.add('is-scanning');
      play($('scan-beam'), [{ transform: 'translateY(-10%)', opacity: 1, easing: MOVE }, { transform: 'translateY(900%)', opacity: 1, offset: 0.5, easing: MOVE }, { transform: 'translateY(-10%)', opacity: 1, offset: 0.97 }, { transform: 'translateY(-10%)', opacity: 0 }], { duration: 900 });
    }, 640);
    schedule(() => {
      buzz([14, 40, 24]);
      el.scratchPanel.classList.add('is-matched');
      play(document.querySelector('.scan-frame'), [{ transform: 'scale(1.18)' }, { transform: 'none' }], { duration: 240, easing: POP });
      play(scanPhone, [{ transform: 'none', opacity: 1 }, { transform: 'scale(1.045)', opacity: 1 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: OUT });
      say('foundHtml');
    }, 1500);
    schedule(() => play(document.querySelector('.scan-play'), [{ transform: 'none' }, { transform: 'scale(1.12)' }, { transform: 'none' }], { duration: 640, easing: 'ease-in-out', iterations: 2 }), 1960);
    schedule(() => {
      // The SceneDeal play mark opens into the whole screen.
      const [x, y] = centre(el.scratchPanel);
      floodFrom(x, y, 'var(--sd-lime)', 400, then);
    }, 3100);
  };

  /* ---- 3. the card lands ---------------------------------------------------------------- */
  const land = ({ flooded, from, count, colours }) => {
    if (reduced()) { if (flooded) drain(260); else clearFlood(); return; }
    if (flooded) pierce(...centre(el.cardScene), 420); else clearFlood();
    const hit = 300;
    play(el.cardScene, [
      { transform: 'translateY(-60px) rotate(15deg) scale(2.3)', opacity: flooded ? 1 : 0, easing: 'cubic-bezier(0.5, 0, 0.9, 0.7)' },
      { transform: 'translateY(8px) rotate(-2deg) scale(0.93)', opacity: 1, offset: 0.4, easing: OUT },
      { transform: 'translateY(-5px) rotate(1deg) scale(1.03)', opacity: 1, offset: 0.66, easing: 'ease-in-out' },
      { transform: 'none', opacity: 1 },
    ], { duration: 760 });
    play(rays, [{ transform: 'rotate(-54deg) scale(1.3)' }, { transform: 'none' }], { duration: 1900, easing: OUT });
    play(stage, [{ transform: 'none' }, { transform: 'translate(-5px, 8px)' }, { transform: 'translate(4px, -4px)' }, { transform: 'translate(-2px, 2px)' }, { transform: 'none' }], { duration: 300, delay: hit });
    const roll = hit + 340; const full = roll + 1060;
    // The impact, then the number, then the party, then the words.
    schedule(() => { buzz(30); burstBits(8, colours); }, hit);
    schedule(() => { buzz([20, 30, 40]); burstBits(innerWidth < 960 ? 34 : 54, colours); }, full);
    const [cx, cy] = centre(el.cardScene);
    props.forEach((p, i) => {
      const [x, y] = centre(p);
      play(p, [{ transform: `translate(${cx - x}px, ${cy - y}px) scale(0.2)`, opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: 'rotate(var(--r))', opacity: 1 }], { duration: 720, delay: hit + i * 60, easing: POP });
    });
    play(document.querySelector('.hero-check'), [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 360, delay: hit + 180, easing: OUT });
    play(document.querySelector('.hero-check svg'), [{ transform: 'scale(0.2) rotate(-90deg)' }, { transform: 'none' }], { duration: 480, delay: hit + 220, easing: POP });
    play(el.cardSerial, [{ opacity: 0 }, { opacity: 0.86 }], { duration: 300, delay: hit + 260, easing: 'ease' });
    play(document.querySelector('.hero-number'), [{ transform: 'scale(0.72)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 200, delay: roll, easing: OUT });
    schedule(() => play(document.querySelector('.hero-number'), [{ transform: 'none', easing: OUT }, { transform: 'scale(1.1)', offset: 0.35, easing: 'ease-in-out' }, { transform: 'none' }], { duration: 440 }), full);
    el.heroCount.textContent = '0';
    schedule(count, roll);
    play(el.cardSweep, [{ transform: 'translateX(-115%)', opacity: 1 }, { transform: 'translateX(125%)', opacity: 1 }], { duration: 820, delay: full, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'none' });
    glideSheet(null, full - 260);
    readIn(el.panelReady, full - 120);
  };

  /* ---- 4. into the Credit Wallet ---------------------------------------------------------------- */
  const tuck = ({ from }) => {
    root.classList.add('is-tucking');
    pose('joy');
    el.peekCharWrap.style.translate = '';
    // The number the guest has been looking at is the number that goes into the wallet.
    const a = from.getBoundingClientRect(); const b = el.walletCount.getBoundingClientRect();
    const fly = from.cloneNode(true); fly.removeAttribute('id'); fly.className = 'flying-count'; fly.setAttribute('aria-hidden', 'true');
    fly.style.cssText = `left:${a.left}px;top:${a.top}px;font-size:${getComputedStyle(from).fontSize}`;
    document.body.append(fly);
    const k = b.width / fly.getBoundingClientRect().width;
    const go = { duration: 620, delay: 300, fill: 'both' };
    fly.animate([
      { transform: 'none', easing: OUT }, { transform: 'translateY(-12px) scale(1.05)', offset: 0.24, easing: MOVE },
      { transform: `translate(${b.left - a.left}px, ${b.top + b.height / 2 - a.top - (a.height * k) / 2}px) scale(${k})` },
    ], go);
    fly.animate([{ color: 'var(--burst-ink)' }, { color: 'var(--sd-paper)', offset: 0.24 }, { color: 'var(--sd-lime)', offset: 0.8 }, { color: 'var(--sd-lime)' }], go);
    // The wallet shows nothing until its number is in.
    const hush = [document.querySelector('.wallet-top'), el.walletUnit].map((n) => play(n, [{ opacity: 0 }, { opacity: 0 }], { duration: 940 }));
    const hold = play(el.walletCount, [{ opacity: 0 }, { opacity: 0 }], { duration: 3000 });
    const land = (now) => {
      if (landCount !== land) return;
      if (now === true) fly.remove();
      landCount = null;
      // The real number is on screen for two frames before its flying copy goes.
      [hold, ...hush].forEach((n) => { if (n) n.cancel(); });
      requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => fly.remove())));
      play(el.walletCount, [{ transform: 'none' }, { transform: 'none', offset: 0.25 }, { transform: 'scale(1.1)', offset: 0.6 }, { transform: 'none' }], { duration: 380, easing: OUT });
      play(document.querySelector('.wallet-top'), [{ opacity: 0 }, { opacity: 1 }], { duration: 220 });
      play(el.walletUnit, [{ opacity: 0 }, { opacity: 1 }], { duration: 220 });
      buzz(18);
    };
    landCount = land;
    schedule(land, 920);

    // The wallet comes up from below the screen, and the treats leave as it comes.
    const below = innerHeight - el.walletPocket.getBoundingClientRect().top + 60;
    [el.walletPocket, $('wallet-back')].forEach((n) => play(n, [{ transform: `translateY(${below}px)`, opacity: 1 }, { transform: 'none', opacity: 1 }], { duration: 600, easing: SHEET }));
    if (props[0]) play(props[0].parentElement, [{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-out' });
    play(el.cardScene, [
      { transform: 'none', easing: OUT }, { transform: 'translateY(-88px) scale(0.95)', offset: 0.36, easing: 'ease' }, { transform: 'translateY(-88px) scale(0.95)', offset: 0.63, easing: MOVE }, { transform: 'translateY(var(--seat)) scale(0.91)' },
    ], { duration: 1060, delay: 700 });
    // The friend drops onto the card and pushes it down.
    play(el.peekCharWrap, [
      { transform: 'translateY(-60vh) rotate(-12deg)', opacity: 1, easing: 'cubic-bezier(0.5, 0, 0.9, 0.7)' },
      { transform: 'translateY(-84px) scale(1.14, 0.84)', offset: 0.26, easing: 'ease-out' },
      { transform: 'translateY(-96px) scale(0.97, 1.04)', offset: 0.36, easing: MOVE },
      { transform: 'translateY(16px) scale(1.12, 0.86)', offset: 0.66, easing: OUT },
      { transform: 'translateY(-22px) scale(0.96, 1.07) rotate(4deg)', offset: 0.82, easing: 'ease-in-out' },
      { transform: 'rotate(3deg)' },
    ], { duration: 1240, delay: 920 });
    schedule(() => {
      root.classList.remove('is-tucking');
      [el.walletPocket, $('wallet-back')].forEach((n) => play(n, [{ transform: 'none' }, { transform: 'translateY(9px) scale(1.035, 0.955)', offset: 0.3 }, { transform: 'translateY(-4px) scale(0.99, 1.015)', offset: 0.65 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' }));
    }, 1740);
    glideSheet(null, 1700);
    readIn(el.panelSaved, 1800);
  };

  /* ---- 5. the lights go down, TonTV ------------------------------------------------------------------- */
  const playVideo = (frames, options) => document.querySelectorAll('.player-video').forEach((v) => play(v, frames, options));
  const dim = (button, then) => { const [x, y] = centre(button); floodFrom(x, y, '#08090d', 460, then); };
  /* Home to the wallet: the colour of the card comes back from the button. */
  /* Once more from the start: the lime of the first landing covers the old scene. */
  const again = (button, then) => { const [x, y] = centre(button); floodFrom(x, y, 'var(--sd-lime)', 420, then); };
  const home = (button, then) => { const [x, y] = centre(button); floodFrom(x, y, 'var(--burst-out)', 440, then); };
  const cinema = (watching) => {
    drain(520, 40);
    if (!watching) { paywall(); return; }
    playVideo([{ transform: 'scale(1.14)' }, { transform: 'none' }], { duration: 1300, easing: OUT });
  };
  /* The episode stops; the lights dim and the sheet comes up over it. */
  const paywall = () => {
    const tv = document.querySelector('.player-editorial'); const wide = innerWidth >= 960;
    buzz(16);
    play($('player-dim'), [{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: 'ease-out' });
    play(tv, [{ transform: wide ? 'translateX(60px)' : 'translateY(104%)', opacity: wide ? 0 : 1 }, { transform: 'none', opacity: 1 }], { duration: 560, easing: SHEET });
    play(el.tvPal, [{ transform: 'translateY(120%)' }, { transform: 'none' }], { duration: 640, delay: 420, easing: POP });
    readIn(el.panelTontv, 160);
  };

  /* ---- 6. 300 credits open the next episode -------------------------------------------------------------- */
  const tvTop = () => document.querySelector('.tv-pal-wrap').getBoundingClientRect().top;
  const unlock = (love, from) => {
    const by = from - tvTop(); if (Math.abs(by) > 2) play(document.querySelector('.player-editorial'), [{ transform: `translateY(${by}px)` }, { transform: 'none' }], { duration: 560, easing: SHEET });
    // The next episode stays hidden until the 300 credits have left, and its subtitle waits for the flying number.
    play(el.videoLocked, [{ opacity: 1 }, { opacity: 1 }], { duration: 1440 });
    play(el.videoOpen, [{ opacity: 0 }, { opacity: 0, offset: 0.736, easing: 'ease-out' }, { opacity: 1 }], { duration: 1440 });
    play($('open-caption'), [{ opacity: 0 }, { opacity: 1 }], { duration: 360, delay: 1420, easing: OUT });
    const row = document.querySelector('#panel-open .player-balance-row'); const lit = 1060; // the count has ended
    play(row, [{ transform: 'none' }, { transform: 'scale(0.975)' }, { transform: 'scale(1.03)' }, { transform: 'none' }], { duration: 460, delay: 220, easing: 'ease-in-out' });
    play($('spend-fly'), [{ transform: 'translateY(30px) scale(0.6)', opacity: 0, easing: OUT }, { transform: 'translateY(-12px) scale(1)', opacity: 1, offset: 0.3 }, { transform: 'translateY(-20px)', opacity: 1, offset: 0.7, easing: 'ease-in' }, { transform: 'translateY(-70px)', opacity: 0 }], { duration: 1050, delay: 330 });
    schedule(() => buzz([10, 30, 30]), lit);
    playVideo([{ transform: 'none', easing: 'ease-in' }, { transform: 'scale(1.07)', offset: 0.16, easing: OUT }, { transform: 'none' }], { duration: 1500, delay: lit });
    play($('player-dim'), [{ opacity: 1 }, { opacity: 0 }], { duration: 800, delay: lit + 160, easing: 'ease-out' });
    play($('player-mark'), [{ transform: 'scale(0.4)', opacity: 0, easing: POP }, { transform: 'scale(1)', opacity: 1, offset: 0.35 }, { transform: 'scale(1)', opacity: 1, offset: 0.55, easing: 'ease-in' }, { transform: 'scale(2.6)', opacity: 0 }], { duration: 900, delay: lit });
    play(el.tvPal, [{ transform: 'none', easing: 'ease-in' }, { transform: 'scale(1.16, 0.78)', offset: 0.2, easing: OUT }, { transform: 'translateY(-20px) scale(0.94, 1.08)', offset: 0.55, easing: 'ease-in-out' }, { transform: 'none' }], { duration: 700, delay: lit + 240 });
    schedule(love, lit + 380);
    const layer = document.createElement('div'); layer.className = 'bits tv-hearts'; layer.setAttribute('aria-hidden', 'true');
    if (!reduced()) {
      for (let i = 0; i < 6; i += 1) {
        const h = document.createElement('img'); h.src = '../assets/props/heart.webp'; h.alt = ''; h.style.width = `${26 + (i % 3) * 12}px`; layer.append(h);
        h.animate([{ transform: 'translate(0, 0) scale(0.2)', opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.7 }, { transform: `translate(${-120 + i * 22}px, ${(-130 - (i % 3) * 46) * (innerWidth < 960 ? 1 : 0.6)}px) rotate(${i % 2 ? 18 : -18}deg) scale(1)`, opacity: 0 }], { duration: 1700, delay: 1500 + i * 150, easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)', fill: 'both' });
      }
      el.tvPal.after(layer); setTimeout(() => layer.remove(), 4400);
    }
    // The notice stays, and a line says what is happening until the new words arrive.
    readIn(el.panelOpen, 1000, 80, [row, $('demo-note-open')]);
    play($('open-status'), [{ opacity: 0 }, { opacity: 1, offset: 0.16 }, { opacity: 1, offset: 0.86 }, { opacity: 0 }], { duration: 1040 });
    play($('paid-note'), [{ transform: 'translateY(-26px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, delay: 2000, easing: POP });
  };

  const reseat = (seated) => {
    // It may also change size with the screen, so it grows or shrinks from where it was.
    const p = el.walletPocket.getBoundingClientRect(); const [sx, sy] = centre(el.stageStack); const k = seated.width / p.width;
    const dx = seated.left + seated.width / 2 - sx - k * (p.left + p.width / 2 - sx); const dy = seated.top + seated.height / 2 - sy - k * (p.top + p.height / 2 - sy);
    play(el.stageStack, [{ transform: `translate(${dx}px, ${dy}px) scale(${k})` }, { transform: 'none' }], { duration: 560, easing: SHEET });
  };

  /* ---- 7. back to the wallet -------------------------------------------------------------------------------- */
  const wallet = ({ from = null, seated = null } = {}) => {
    if (!from) drain(360, 20);
    pose('joy');
    el.peekCharWrap.style.translate = '';
    // Coming from a card that already sits in its wallet, the wallet stays; only the words change.
    if (seated) reseat(seated);
    else [el.walletPocket, $('wallet-back'), el.cardScene].forEach((n) => {
      const end = n === el.cardScene ? 'translateY(var(--seat)) scale(0.91)' : 'none';
      play(n, [{ transform: n === el.cardScene ? 'translateY(60%) scale(0.86)' : 'translateY(90px) scale(0.94)' }, { transform: end }], { duration: 620, easing: OUT });
    });
    play(el.peekCharWrap, [{ transform: 'translateY(120px) scale(0.85)' }, { transform: 'rotate(3deg)' }], { duration: 620, delay: 280, easing: POP });
    play(rays, [{ transform: 'rotate(-18deg)' }, { transform: 'none' }], { duration: 1400, easing: OUT });
    glideSheet(from, 0);
    readIn(el.panelWallet, 110);
    // One last cheer before the demo rests.
    play(document.querySelector('#wallet-headline em'), [{ transform: 'none' }, { transform: 'scale(1.06)' }, { transform: 'none' }], { duration: 460, delay: 1250, easing: OUT });
    schedule(() => {
      play(el.peekCharWrap, [{ transform: 'rotate(3deg)', easing: 'ease-in' }, { transform: 'scale(1.12, 0.86)', offset: 0.2, easing: OUT }, { transform: 'translateY(-30px) scale(0.95, 1.07) rotate(-4deg)', offset: 0.55, easing: 'ease-in-out' }, { transform: 'rotate(3deg)' }], { duration: 620 });
      burstBits(16, ['#d8f293', '#ffffff']);
    }, 1150);
  };

  /* ---- 8. the next card ------------------------------------------------------------------------------------- */
  const wrapped = () => root.dataset.next === 'gift';
  const FRIENDS = ['#ff6f91', '#ffffff', '#d8f293'];
  /* The sheet goes down, and whatever the next scene does not need goes with it. */
  const stageAway = (next, then) => {
    const leave = wrapped() ? envs : next === 'gift' ? [el.walletPocket, $('wallet-back'), el.cardScene] : [];
    if (busy(270)) return;
    if (reduced()) { then(); return; }
    const r = sheetTop(); const wide = r.left > 40; const gone = { duration: 260, easing: 'cubic-bezier(0.4, 0, 0.8, 0.6)', fill: 'both' };
    play(sheet, [{ transform: 'none' }, { transform: wide ? 'translateX(102%)' : 'translateY(102%)' }], gone);
    leave.forEach((n) => { const from = getComputedStyle(n).transform; play(n, [{ transform: from }, { transform: `translateY(100vh) ${from === 'none' ? '' : from}` }], gone); });
    if (leave.length) play(el.peekCharWrap, [{ transform: 'rotate(3deg)' }, { transform: 'translateY(100vh)' }], gone);
    schedule(then, 265);
  };
  const cheer = (colours, n) => { buzz([20, 30, 40]); burstBits(n, colours); };

  /* For someone: the card goes into the same envelope the first one came in. */
  const wrap = () => {
    el.peekCharWrap.style.translate = '';
    if (reduced()) return;
    root.classList.add('is-filling', 'is-open');
    const up = -Math.round(el.cardScene.offsetHeight * (innerWidth < 960 ? 0.56 : 0.62));
    flap.animate([{ transform: 'rotateX(180deg)' }, { transform: 'rotateX(180deg)' }], { duration: 1010, fill: 'both' });
    seal.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1500, fill: 'both' });
    envs.forEach((n) => play(n, [{ transform: 'translateY(64vh) rotate(9deg)' }, { transform: 'none' }], { duration: 560, easing: SHEET }));
    play(el.cardScene, [
      { transform: 'translateY(-95vh) rotate(-16deg)', easing: 'cubic-bezier(0.3, 0.1, 0.3, 1)' }, { transform: `translateY(${up}px) rotate(2deg) scale(0.9)`, offset: 0.5, easing: 'ease-in-out' },
      { transform: `translateY(${up - 8}px) scale(0.9)`, offset: 0.62, easing: MOVE }, { transform: 'translateY(2px) scale(0.9)' },
    ], { duration: 1000, fill: 'both' });
    play(el.peekCharWrap, [{ opacity: 0 }, { opacity: 0 }], { duration: 2000 });
    schedule(() => {
      buzz(12);
      const squeeze = [{ transform: 'none' }, { transform: 'scale(1.03, 0.96)', easing: OUT }, { transform: 'none' }];
      envs.forEach((n) => play(n, squeeze, { duration: 300 }));
      flap.getAnimations().forEach((a) => a.cancel());
      flap.animate([{ transform: 'rotateX(180deg)' }, { transform: 'rotateX(0)' }], { duration: 480, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'both' });
    }, 1010);
    schedule(() => root.classList.remove('is-open'), 1250); // edge-on: the flap comes round to the front
    schedule(() => root.classList.remove('is-filling'), 1500);
    schedule(() => {
      buzz(30);
      seal.getAnimations().forEach((a) => a.cancel());
      seal.animate([{ transform: 'translateY(-40px) scale(2.4)', opacity: 0, easing: FALL }, { transform: 'scale(0.9)', opacity: 1, offset: 0.6, easing: OUT }, { transform: 'none', opacity: 1 }], { duration: 340, fill: 'both' });
    }, 1500);
    schedule(() => {
      envs.forEach((n) => play(n, [{ transform: 'none' }, { transform: 'scale(1.05, 0.9)', offset: 0.2, easing: OUT }, { transform: 'translateY(-30px) rotate(-3deg) scale(0.98, 1.04)', offset: 0.52, easing: 'ease-in' }, { transform: 'scale(1.04, 0.94)', offset: 0.8, easing: OUT }, { transform: 'none' }], { duration: 640 }));
      play(el.peekCharWrap, [{ transform: 'translateY(110px) scale(0.85)', opacity: 1 }, { transform: 'none', opacity: 1 }], { duration: 620, delay: 80, easing: POP });
      cheer(FRIENDS, innerWidth < 960 ? 26 : 42);
      hearts();
    }, 1690);
    glideSheet(null, 1900); readIn(el.panelNext, 2000);
  };
  const hearts = () => {
    const layer = document.createElement('div'); layer.className = 'bits'; layer.setAttribute('aria-hidden', 'true'); const big = innerWidth < 960 ? 1 : 1.7;
    for (let i = 0; i < 7; i += 1) {
      const h = document.createElement('img'); h.src = '../assets/props/heart.webp'; h.alt = ''; h.style.width = `${(26 + (i % 3) * 12) * big}px`; layer.append(h);
      h.animate([{ transform: 'translate(-50%, 0) scale(0.2)', opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.7 }, { transform: `translate(${(-165 + i * 52) * big}px, ${(-190 - (i % 3) * 42) * big}px) rotate(${i % 2 ? 18 : -18}deg) scale(1)`, opacity: 0 }], { duration: 1700, delay: i * 90, easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)', fill: 'both' });
    }
    el.stageStack.append(layer); setTimeout(() => layer.remove(), 2700);
  };

  /* For me: one more card drops into the wallet, and the number grows by it. */
  const topUp = ({ had, count, seated }) => {
    const card = $('next-card');
    if (reduced()) return;
    const end = getComputedStyle(card).transform; const hit = 620; const late = seated ? 0 : 260;
    el.walletCount.textContent = had.toLocaleString('en-US');
    if (seated) reseat(seated);
    else {
      // It was away while a gift was wrapped.
      const below = innerHeight - el.walletPocket.getBoundingClientRect().top + 60; const seat = getComputedStyle(el.cardScene).transform;
      [el.walletPocket, $('wallet-back'), el.cardScene].forEach((n) => { const at = n === el.cardScene ? seat : 'none'; play(n, [{ transform: `translateY(${below}px) ${at === 'none' ? '' : at}` }, { transform: at }], { duration: 460, easing: SHEET }); });
    }
    play(card, [
      { transform: 'translateY(-95vh) rotate(18deg)', easing: 'cubic-bezier(0.3, 0.1, 0.3, 1)' }, { transform: 'translateY(-74px) rotate(-3deg)', offset: 0.5, easing: 'ease-in-out' },
      { transform: 'translateY(-82px)', offset: 0.62, easing: 'cubic-bezier(0.6, 0, 0.8, 0.6)' }, { transform: end },
    ], { duration: 980, delay: late });
    if (late) play(card, [{ opacity: 0 }, { opacity: 0 }], { duration: late + 40 }); // not while the wallet itself is still rising
    // The friend ducks to let the card in, then comes up on top of it.
    const low = `translateY(${Math.round(el.peekCharWrap.offsetHeight * 0.95)}px)`;
    play(el.peekCharWrap, [{ transform: seated ? 'rotate(3deg)' : low, easing: 'cubic-bezier(0.4, 0, 0.7, 0.4)' }, { transform: low, offset: 0.17 }, { transform: low, offset: 0.63, easing: 'cubic-bezier(0.45, 1.35, 0.6, 1)' }, { transform: 'rotate(3deg)' }], { duration: 1600, delay: late }); // a softer start than POP: a lost frame must not look like a jump
    if (late) play(el.peekCharWrap, [{ opacity: 0 }, { opacity: 0 }], { duration: 480 }); // the wallet that hides it is still on its way
    schedule(() => {
      buzz(30); count(had, had + Number(root.dataset.usd) * 100);
      [el.walletPocket, $('wallet-back')].forEach((n) => play(n, [{ transform: 'none' }, { transform: 'translateY(9px) scale(1.035, 0.955)', offset: 0.3 }, { transform: 'translateY(-4px) scale(0.99, 1.015)', offset: 0.65 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' }));
      burstBits(8, FRIENDS);
    }, 960 + late);
    schedule(() => {
      play(el.walletCount, [{ transform: 'none' }, { transform: 'scale(1.05)', offset: 0.4 }, { transform: 'none' }], { duration: 420, easing: OUT });
      cheer(['#d8f293', '#ffffff', '#ffc83d'], innerWidth < 960 ? 26 : 42);
    }, 1680 + late);
    glideSheet(null, 1560 + late); readIn(el.panelNext, 1660 + late);
  };

  const drift = (nx, ny) => { if (!reduced()) props.forEach((p) => { const d = Number(p.dataset.depth); p.style.translate = `${(nx * d).toFixed(1)}px ${(ny * d).toFixed(1)}px`; }); };

  return { stop, deliver, resetEnvelope, peekNervous, scratchProgress, found, land, tuck, dim, home, again, drain, stageAway, wrap, topUp, checking, checkRow, checked, settle, stageTops, tvTop, through, paywall, sheetAway, cinema, unlock, wallet, drift, pose, glideSheet, sheetTop, readIn, clearFlood };
};
