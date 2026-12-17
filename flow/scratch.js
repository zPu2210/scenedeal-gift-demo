/* Scratch panel: silver foil on a canvas over the sample QR. Works with finger, pen and mouse. */
window.createScratchPanel = ({ panel, foil, flakes, onStart, onProgress, onReveal }) => {
  const GRID = 14;
  const REVEAL_AT = 0.56;
  const ctx = foil.getContext('2d');
  const fctx = flakes.getContext('2d');
  let w = 0; let h = 0; let label = '';
  let cells = new Uint8Array(GRID * GRID); let cleared = 0;
  let last = null; let pointerId = null; let started = false; let done = false; let autoRaf = 0; let autoOn = false;
  let bits = []; let flakeRaf = 0; let lastTs = 0;
  // Every mark is kept in 0..1 units, so a resize can redraw the same scratches.
  let marks = [];

  function paintFoil() {
    ctx.globalCompositeOperation = 'source-over';
    const base = ctx.createLinearGradient(0, 0, w, h * 0.35);
    [[0, '#b9bdc3'], [0.22, '#eef0f2'], [0.42, '#c3c7cc'], [0.6, '#a9aeb5'], [0.82, '#dfe2e5'], [1, '#b4b9bf']]
      .forEach(([at, c]) => base.addColorStop(at, c));
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    // Fine brushed grain
    for (let i = 0; i < 260; i += 1) {
      const x = Math.random() * w; const y = Math.random() * h;
      ctx.strokeStyle = Math.random() > 0.5 ? 'rgba(255,255,255,.2)' : 'rgba(70,78,90,.09)';
      ctx.lineWidth = 0.6;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w * 0.14, y - h * 0.05); ctx.stroke();
    }
    const size = Math.max(14, w * 0.112);
    ctx.font = `700 ${size}px "Pretendard Variable", Pretendard, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    label.split('\n').forEach((line, i, all) => {
      const y = h / 2 + (i - (all.length - 1) / 2) * size * 1.3;
      ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillText(line, w / 2, y + 1);
      ctx.fillStyle = '#2c323c'; ctx.fillText(line, w / 2, y);
    });
  }

  function erase(a, b) {
    const r = w * 0.105;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = r * 2;
    ctx.beginPath(); ctx.moveTo(a.x * w, a.y * h); ctx.lineTo(b.x * w, b.y * h); ctx.stroke();
    // Ragged edge, as real foil tears
    const steps = Math.max(1, Math.round(Math.hypot((b.x - a.x) * w, (b.y - a.y) * h) / 5));
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps; const ang = Math.random() * Math.PI * 2; const d = r * (0.86 + Math.random() * 0.26);
      ctx.beginPath();
      ctx.arc((a.x + (b.x - a.x) * t) * w + Math.cos(ang) * d, (a.y + (b.y - a.y) * t) * h + Math.sin(ang) * d, r * (0.1 + Math.random() * 0.14), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function count(a, b) {
    const r2 = 0.12 * 0.12; const dx = b.x - a.x; const dy = b.y - a.y; const len2 = dx * dx + dy * dy || 1e-9;
    for (let i = 0; i < cells.length; i += 1) {
      if (cells[i]) continue;
      const cx = ((i % GRID) + 0.5) / GRID; const cy = (Math.floor(i / GRID) + 0.5) / GRID;
      const t = Math.max(0, Math.min(1, ((cx - a.x) * dx + (cy - a.y) * dy) / len2));
      if ((cx - a.x - dx * t) ** 2 + (cy - a.y - dy * t) ** 2 < r2) { cells[i] = 1; cleared += 1; }
    }
  }

  function shed(p, dirX, dirY) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || bits.length > 70) return;
    const ox = foil.offsetLeft + panel.offsetLeft; const oy = foil.offsetTop + panel.offsetTop;
    for (let i = 0; i < 2; i += 1) {
      bits.push({
        x: ox + p.x * w + (Math.random() - 0.5) * w * 0.16, y: oy + p.y * h + (Math.random() - 0.5) * w * 0.12,
        vx: dirX * 60 + (Math.random() - 0.5) * 90, vy: dirY * 40 - 30 - Math.random() * 60,
        s: 1.6 + Math.random() * 3, a: Math.random() * 6, va: (Math.random() - 0.5) * 14, life: 1,
        c: ['#ffffff', '#c9cdd3', '#9ea4ad', '#d8f293'][Math.floor(Math.random() * 4)],
      });
    }
    if (!flakeRaf) { lastTs = 0; flakeRaf = requestAnimationFrame(fall); }
  }

  function fall(ts) {
    const dt = lastTs ? Math.min(0.032, (ts - lastTs) / 1000) : 0.016; lastTs = ts;
    fctx.clearRect(0, 0, flakes.clientWidth, flakes.clientHeight);
    bits = bits.filter((b) => b.life > 0 && b.y < flakes.clientHeight + 6);
    bits.forEach((b) => {
      b.vy += 620 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt; b.life -= dt * 1.3;
      fctx.save(); fctx.globalAlpha = Math.max(0, Math.min(1, b.life * 2)); fctx.translate(b.x, b.y); fctx.rotate(b.a);
      fctx.fillStyle = b.c; fctx.fillRect(-b.s, -b.s / 2, b.s * 2, b.s); fctx.restore();
    });
    flakeRaf = bits.length ? requestAnimationFrame(fall) : 0;
  }

  function scratch(a, b, { silent = false } = {}) {
    marks.push([a, b]);
    erase(a, b); count(a, b);
    if (!silent) {
      const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      shed(b, (b.x - a.x) / d, (b.y - a.y) / d);
    }
    const ratio = cleared / cells.length / REVEAL_AT;
    if (started) onProgress(Math.min(1, ratio));
    if (ratio >= 1) finish();
  }

  function finish() {
    if (done) return;
    done = true; pointerId = null; last = null;
    cancelAnimationFrame(autoRaf);
    panel.classList.add('is-revealed');
    for (let i = 0; i < 14; i += 1) shed({ x: Math.random(), y: Math.random() }, 0.8, -0.6); // the last of the foil
    onReveal();
  }

  function size() {
    if (!foil.clientWidth) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    w = foil.clientWidth; h = foil.clientHeight;
    foil.width = w * dpr; foil.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    flakes.width = flakes.clientWidth * dpr; flakes.height = flakes.clientHeight * dpr; fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintFoil();
    marks.forEach(([a, b]) => erase(a, b));
  }

  // Runs a path of points at an even pace; used by the opening hint and "scratch it for me".
  function travel(path, ms) {
    cancelAnimationFrame(autoRaf);
    const legs = path.slice(1).map((p, i) => Math.hypot(p.x - path[i].x, p.y - path[i].y));
    const total = legs.reduce((s, l) => s + l, 0);
    const at = (t) => {
      let d = t * total;
      for (let i = 0; i < legs.length; i += 1) {
        if (d <= legs[i] || i === legs.length - 1) { const k = Math.min(1, d / legs[i]); return { x: path[i].x + (path[i + 1].x - path[i].x) * k, y: path[i].y + (path[i + 1].y - path[i].y) * k }; }
        d -= legs[i];
      }
      return path[path.length - 1];
    };
    let t0 = 0; let prev = path[0];
    const step = (ts) => {
      if (done) return;
      t0 = t0 || ts;
      const t = Math.min(1, (ts - t0) / ms); const p = at(t);
      scratch(prev, p); prev = p;
      if (t < 1 && !done) autoRaf = requestAnimationFrame(step);
    };
    autoRaf = requestAnimationFrame(step);
  }

  const point = (e) => ({ x: e.offsetX / w, y: e.offsetY / h });
  foil.addEventListener('pointerdown', (e) => {
    if (done || pointerId !== null || e.button > 0) return;
    e.stopPropagation(); e.preventDefault();
    if (autoOn) return; // asked to scratch by itself: a stray finger does not stop it
    cancelAnimationFrame(autoRaf);
    pointerId = e.pointerId; last = point(e);
    try { foil.setPointerCapture(e.pointerId); } catch (_) { /* synthetic event */ }
    if (!started) { started = true; onStart(); }
    scratch(last, last);
  });
  foil.addEventListener('pointermove', (e) => {
    if (done || e.pointerId !== pointerId) return;
    e.stopPropagation();
    const p = point(e); scratch(last || p, p); last = p;
  });
  // A finger that lands beside the panel and slides onto it scratches too.
  const card = panel.closest('.card-scene') || panel.parentElement; let outside = null;
  const inCard = (e) => { const r = foil.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; };
  card.addEventListener('pointerdown', (e) => { if (!done && !autoOn && pointerId === null && e.target !== foil) outside = e.pointerId; });
  addEventListener('pointermove', (e) => {
    if (e.pointerId !== outside || done || autoOn) return;
    const p = inCard(e); const was = last || p; last = p;
    const on = (q) => q.x >= 0 && q.x <= 1 && q.y >= 0 && q.y <= 1; const edge = (q) => ({ x: Math.max(0, Math.min(1, q.x)), y: Math.max(0, Math.min(1, q.y)) });
    if (!on(p) && !on(was) && (p.x < 0) === (was.x < 0) && (p.y < 0) === (was.y < 0)) return;
    if (!started) { started = true; cancelAnimationFrame(autoRaf); onStart(); }
    scratch(edge(was), edge(p));
  });
  ['pointerup', 'pointercancel'].forEach((n) => addEventListener(n, (e) => { if (e.pointerId === outside) { outside = null; last = null; } }));
  const lift = (e) => { if (e.pointerId === pointerId) { pointerId = null; last = null; } };
  foil.addEventListener('pointerup', lift);
  foil.addEventListener('pointercancel', lift);
  if (window.ResizeObserver) new ResizeObserver(size).observe(foil);

  return {
    reset() {
      cancelAnimationFrame(autoRaf); cancelAnimationFrame(flakeRaf); flakeRaf = 0; bits = [];
      cells = new Uint8Array(GRID * GRID); cleared = 0; marks = []; last = null; pointerId = null; started = false; done = false; autoOn = false;
      panel.classList.remove('is-revealed', 'is-scanning', 'is-matched');
      size();
    },
    setLabel(text) { if (text !== label) { label = text; size(); } },
    hint() { if (!started && !done) travel([{ x: 0.1, y: 0.86 }, { x: 0.46, y: 0.74 }, { x: 0.2, y: 0.95 }], 620); },
    hintStill() { scratch({ x: 0.1, y: 0.86 }, { x: 0.46, y: 0.74 }, { silent: true }); },
    auto() {
      started = true; autoOn = true;
      travel([{ x: 0.06, y: 0.12 }, { x: 0.94, y: 0.08 }, { x: 0.06, y: 0.34 }, { x: 0.94, y: 0.36 }, { x: 0.06, y: 0.58 }, { x: 0.94, y: 0.62 }, { x: 0.06, y: 0.84 }, { x: 0.94, y: 0.92 }], 1300);
    },
    finish,
    isDone: () => done,
  };
};
