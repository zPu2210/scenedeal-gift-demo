/* SceneDeal Credit Gift Card: the one demo ledger shared by the phone flow, the shop scan and HQ.
 *
 * Append-only. State is always replayed from sample events (seed) + events made in this browser
 * (localStorage). Nothing edits a balance or a state directly. Money is in integer cents.
 * Rules come from the production book, ch. 14 (fees), 26 (ten states), 27 (four pockets, four checks)
 * and 28 (roles, two-person approval). All people, shops and amounts are sample content.
 *
 * Browser: window.GiftLedger. Node: require('./ledger.js').
 */
(function (root) {
  'use strict';

  const KEY = 'scenedeal-gift-demo-v1';
  const DAY = 86400000;
  const MIN = 60000;
  const USDS = [10, 30, 50, 100, 500, 1000];
  const STATES = ['created', 'printing', 'hq', 'distributor', 'dealer', 'active', 'registered', 'spent', 'hold', 'void'];
  const CREDITS_PER_USD = 100;
  const MERCHANT_FEE_BP = 1000; // 10%

  const ACTORS = {
    super1: { role: 'super', ko: '최고 관리자 1', en: 'Super admin 1' },
    super2: { role: 'super', ko: '최고 관리자 2', en: 'Super admin 2' },
    issue1: { role: 'issue', ko: '발행 담당 1', en: 'Issuance 1' },
    issue2: { role: 'issue', ko: '발행 담당 2', en: 'Issuance 2' },
    logi1: { role: 'logistics', ko: '물류 담당 1', en: 'Logistics 1' },
    logi2: { role: 'logistics', ko: '물류 담당 2', en: 'Logistics 2' },
    fund1: { role: 'funds', ko: '자금 담당 1', en: 'Funds 1' },
    fund2: { role: 'funds', ko: '자금 담당 2', en: 'Funds 2' },
    cs1: { role: 'support', ko: '고객 지원 1', en: 'Support 1' },
    audit1: { role: 'audit', ko: '감사 1', en: 'Auditor 1' },
    distH00: { role: 'distributor', dist: 'H00', ko: '본사 직판 담당', en: 'HQ direct sales' },
    distA01: { role: 'distributor', dist: 'A01', ko: '총판 A 관리자', en: 'Distributor A manager' },
    distB02: { role: 'distributor', dist: 'B02', ko: '총판 B 관리자', en: 'Distributor B manager' },
    shop: { role: 'shop', ko: '가게 직원', en: 'Shop staff' },
    customer: { role: 'customer', ko: '받는 사람', en: 'Recipient' },
    system: { role: 'system', ko: '프로그램', en: 'System' },
  };
  const DISTS = {
    H00: { ko: '본사 직판', en: 'HQ direct', region: { ko: '온라인 · 본사', en: 'Online · HQ' }, feeBp: 0 },
    A01: { ko: '견본 총판 A', en: 'Sample Distributor A', region: { ko: '서울', en: 'Seoul' }, feeBp: 500 },
    B02: { ko: '견본 총판 B', en: 'Sample Distributor B', region: { ko: '호찌민', en: 'Ho Chi Minh City' }, feeBp: 500 },
  };
  const DEALERS = {
    'H00-S1': { dist: 'H00', ko: '견본 가게 1', en: 'Sample Shop 1' },
    'A01-S1': { dist: 'A01', ko: '견본 가게 2', en: 'Sample Shop 2' },
    'A01-S2': { dist: 'A01', ko: '견본 대리점 3', en: 'Sample Dealer 3' },
    'B02-S1': { dist: 'B02', ko: '견본 가게 4', en: 'Sample Shop 4' },
  };
  const PLATFORMS = {
    tontv: { ko: '톤티비', en: 'TonTV', feeBp: MERCHANT_FEE_BP },
    rami: { ko: '라미 AI', en: 'Rami AI', feeBp: MERCHANT_FEE_BP },
  };
  const VENDORS = {
    print: { ko: '견본 인쇄소', en: 'Sample Printer', kind: 'print' },
    pack: { ko: '견본 포장 업체', en: 'Sample Packaging', kind: 'pack' },
    ship: { ko: '견본 배송 업체', en: 'Sample Courier', kind: 'ship' },
  };

  // Who may approve each kind of request. The requester never may (ch. 28).
  const APPROVERS = {
    issue: ['issue', 'super'],
    deposit: ['funds', 'super'],
    bulk: ['logistics', 'super'],
    release: ['logistics', 'super'],
    void: ['logistics', 'super'],
    settle: ['funds', 'super'],
    payout: ['funds', 'super'],
    fee: ['super'],
    refundOnline: ['funds', 'super'],
    resend: ['support', 'super'],
    print: ['issue', 'super'],
  };
  const REQUESTERS = {
    issue: ['issue', 'super'],
    deposit: ['funds', 'super'],
    bulk: ['distributor'],
    release: ['logistics', 'super'],
    void: ['logistics', 'super'],
    settle: ['funds', 'super'],
    payout: ['funds', 'super'],
    fee: ['super'],
    refundOnline: ['support', 'funds', 'super'],
    resend: ['support', 'super'],
    print: ['issue', 'super'],
  };

  class LedgerError extends Error {
    constructor(code, info) { super(code); this.code = code; this.info = info || {}; }
  }
  const fail = (code, info) => { throw new LedgerError(code, info); };

  /* ---------- card numbers: CG-YY-DDD-VVVV-BB-SSSSSS-C, Luhn over A=10..Z=35 ---------- */
  function checkDigit(body) {
    const digits = body.replace(/-/g, '').replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
    let sum = 0; let dbl = true;
    for (let i = digits.length - 1; i >= 0; i -= 1) {
      let n = Number(digits[i]);
      if (dbl) { n *= 2; if (n > 9) n -= 9; }
      sum += n; dbl = !dbl;
    }
    return String((10 - (sum % 10)) % 10);
  }
  const pad = (n, w) => String(n).padStart(w, '0');
  const batchId = (yy, dist, usd, no) => `${yy}-${dist}-${pad(usd, 4)}-${pad(no, 2)}`;
  function serialOf(batch, seq) {
    const body = `CG-${batch}-${pad(seq, 6)}`;
    return `${body}-${checkDigit(body)}`;
  }
  function normalise(input) {
    const raw = String(input || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const m = /^CG(\d{2})([A-Z]\d{2})(\d{4})(\d{2})(\d{6})(\d)$/.exec(raw);
    if (!m) fail('badNumber');
    const serial = `CG-${m[1]}-${m[2]}-${m[3]}-${m[4]}-${m[5]}-${m[6]}`;
    if (checkDigit(serial.slice(0, -2)) !== m[6]) fail('badNumber', { serial });
    return serial;
  }
  const heroSerial = (usd) => serialOf(batchId('26', 'H00', usd, 1), 1);

  /* ---------- seed: sample events relative to today ---------- */
  function rng(seed) {
    let a = seed;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const dayStart = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };

  function buildSeed(now) {
    const today = dayStart(now);
    const out = [];
    const r = rng(261209);
    const at = (daysAgo, h, m) => today - daysAgo * DAY + h * 3600000 + (m || 0) * MIN;
    const add = (ts, type, by, data) => out.push({ ts, type, by, seed: true, ...data });
    let reqNo = 0;
    const approved = (ts, kind, by, ok, data) => {
      const id = `S${pad(++reqNo, 3)}`;
      add(ts, 'request', by, { id, kind, data });
      add(ts + 34 * MIN, 'approve', ok, { id });
    };

    const deposit = (ts, dist, usd) => approved(ts, 'deposit', 'fund1', 'fund2', { dist, cents: usd * 100, ref: `BK-${dist}-${pad(reqNo + 1, 3)}` });
    deposit(at(20, 9, 20), 'H00', 30000);
    deposit(at(26, 9, 40), 'A01', 12000);
    deposit(at(9, 11, 5), 'A01', 3000);
    deposit(at(8, 10, 15), 'B02', 2500);

    const batch = (daysAgo, dist, usd, no, qty, samples) => {
      const id = batchId('26', dist, usd, no);
      approved(at(daysAgo, 10, no + usd / 100), 'issue', 'issue1', 'super1', { batch: id, dist, usd, qty, samples });
      return id;
    };
    const printed = (daysAgo, id, total, samples) => {
      add(at(daysAgo, 15, 10), 'print', 'issue1', { batch: id, from: 1, to: total, vendor: 'print' });
      add(at(daysAgo - 5, 14, 20), 'receive', 'logi1', { batch: id, from: 1, to: total, scratched: samples });
    };
    const ship = (daysAgo, id, from, to, dist, confirm) => {
      const sid = `WB-${id.slice(3).replace(/-/g, '')}-${pad(from, 3)}`;
      add(at(daysAgo, 11, 0), 'ship', 'logi1', { id: sid, batch: id, from, to, dist, vendor: 'ship' });
      if (confirm) add(at(daysAgo - 1, 10, 30), 'confirm', `dist${dist}`, { id: sid });
    };
    const hand = (daysAgo, id, from, to, dealer) => add(at(daysAgo, 13, 40), 'handover', `dist${DEALERS[dealer].dist}`, { batch: id, from, to, dealer });

    const stock = {}; // dealer -> serials waiting to be sold
    const fill = (dealer, id, from, to) => { (stock[dealer] = stock[dealer] || []).push(...Array.from({ length: to - from + 1 }, (_, i) => ({ serial: serialOf(id, from + i), usd: Number(id.split('-')[2]) }))); };

    // HQ direct: the printed pilot, 100 cards per value. Card 000001 of each value waits at Sample Shop 1.
    USDS.forEach((usd) => {
      const id = batch(21, 'H00', usd, 1, 100, 0);
      printed(20, id, 100, 0);
      ship(14, id, 1, 60, 'H00', true);
      hand(12, id, 1, 30, 'H00-S1');
      fill('H00-S1', id, 2, 30);
    });
    const a10 = batch(34, 'A01', 10, 1, 300, 2); printed(33, a10, 302, 2);
    ship(26, a10, 3, 302, 'A01', true); hand(24, a10, 3, 92, 'A01-S1'); hand(24, a10, 93, 162, 'A01-S2');
    fill('A01-S1', a10, 3, 92); fill('A01-S2', a10, 93, 162);
    const a50 = batch(34, 'A01', 50, 1, 150, 2); printed(33, a50, 152, 2);
    ship(26, a50, 3, 152, 'A01', true); hand(23, a50, 3, 62, 'A01-S1'); fill('A01-S1', a50, 3, 62);
    const a100 = batch(30, 'A01', 100, 1, 150, 2); printed(29, a100, 152, 2);
    ship(22, a100, 3, 102, 'A01', true); hand(20, a100, 3, 52, 'A01-S2'); fill('A01-S2', a100, 3, 52);
    const b30 = batch(19, 'B02', 30, 1, 150, 2); printed(18, b30, 152, 2);
    ship(11, b30, 3, 102, 'B02', true); hand(9, b30, 3, 62, 'B02-S1'); fill('B02-S1', b30, 3, 62);
    ship(1, b30, 103, 152, 'B02', false); // still on the road
    const a500 = batch(3, 'A01', 500, 1, 40, 2);
    add(at(2, 15, 10), 'print', 'issue1', { batch: a500, from: 1, to: 42, vendor: 'print' });
    batch(1, 'B02', 100, 1, 80, 2);

    // Lost parcel at Sample Dealer 3: five cards stopped by the distributor.
    add(at(4, 16, 45), 'hold', 'distA01', { batch: a100, from: 48, to: 52, reason: 'lost' });
    stock['A01-S2'] = stock['A01-S2'].filter((c) => !Array.from({ length: 5 }, (_, i) => serialOf(a100, 48 + i)).includes(c.serial));

    // Sales, registrations and spending over 13 days and today.
    let walletNo = 0;
    const live = [];
    const spendOn = (card, ts) => {
      if (ts >= now) return;
      const platform = r() < 0.78 ? 'tontv' : 'rami';
      const left = card.usd * 100 - card.spent;
      const want = platform === 'tontv' ? 300 * (1 + Math.floor(r() * 4)) : [500, 900, 1200][Math.floor(r() * 3)];
      const cents = Math.min(left, want);
      if (cents <= 0) return;
      card.spent += cents;
      add(ts, 'spend', 'customer', { serial: card.serial, cents, platform });
    };
    const minutesToday = Math.max(1, Math.floor((now - today) / MIN));
    const sell = (dealer, ts, daysAgo, pick) => {
      const list = stock[dealer];
      const i = list.findIndex((c) => c.usd === pick);
      if (i < 0) return;
      const card = { ...list.splice(i, 1)[0], spent: 0 };
      add(ts, 'activate', 'shop', { serial: card.serial, dealer, manual: r() < 0.06 });
      if (r() < 0.72) {
        const reg = Math.min(ts + (15 + r() * 900) * MIN, now - MIN);
        if (reg > ts) {
          add(reg, 'register', 'customer', { serial: card.serial, wallet: `OW-${pad(++walletNo, 4)}` });
          card.reg = reg; live.push(card);
        }
      }
      void daysAgo;
    };
    const plan = [
      ['H00-S1', [10, 10, 30, 50, 100, 100, 500, 1000], 0.75],
      ['A01-S1', [10, 10, 10, 50], 2.2],
      ['A01-S2', [10, 10, 100], 1.4],
      ['B02-S1', [30], 1.3],
    ];
    for (let d = 13; d >= 0; d -= 1) {
      plan.forEach(([dealer, mix, rate]) => {
        if (dealer === 'B02-S1' && d > 7) return;
        let n = Math.floor(rate) + (r() < rate % 1 ? 1 : 0);
        if (d === 0) n += 2;
        for (let k = 0; k < n; k += 1) {
          const ts = d === 0 ? today + Math.floor(minutesToday * (0.2 + 0.7 * r())) * MIN : at(d, 10 + Math.floor(r() * 10), Math.floor(r() * 60));
          sell(dealer, ts, d, mix[Math.floor(r() * mix.length)]);
        }
      });
    }
    live.forEach((card) => {
      const times = 1 + Math.floor(r() * 5);
      for (let k = 0; k < times; k += 1) spendOn(card, card.reg + (5 + r() * 2600) * MIN * (k + 1) * 0.7);
      if (card.usd === 10 && r() < 0.45) { // some $10 cards are used up
        const left = 1000 - card.spent; const ts = card.reg + 9000 * MIN;
        if (left > 0 && ts < now) { card.spent = 1000; add(ts, 'spend', 'customer', { serial: card.serial, cents: left, platform: 'tontv' }); }
      }
    });

    // Online cards: issued and switched on when payment is confirmed (ch. 10).
    const online = [
      [9, 100, 'sent'], [8, 30, 'sent'], [7, 50, 'sent'], [6, 100, 'sent'], [5, 10, 'sent'], [4, 50, 'sent'],
      [3, 100, 'bounced'], [2, 30, 'sent'], [1, 100, 'sent'], [1, 50, 'refund'], [0, 30, 'sent'], [0, 100, 'bank'],
    ];
    const onlineSeq = {};
    online.forEach(([d, usd, kind], i) => {
      const id = `SO-${pad(1042 + i, 5)}`;
      const ts = d === 0 ? today + Math.floor(minutesToday * (0.3 + i * 0.03)) * MIN : at(d, 12 + (i % 7), 8 + i);
      add(ts, 'order', 'customer', { id, usd, buyer: i + 1, pay: kind === 'bank' ? 'bank' : 'card' });
      if (kind === 'bank') return;
      onlineSeq[usd] = (onlineSeq[usd] || 0) + 1;
      const serial = serialOf(batchId('26', 'H00', usd, 90), onlineSeq[usd]);
      add(ts + MIN, 'online', 'system', { id, serial, usd });
      add(ts + 2 * MIN, kind === 'bounced' ? 'mailFail' : 'mailSent', 'system', { id });
      if (kind === 'sent' && i % 3 !== 1 && ts + 90 * MIN < now) {
        add(ts + 90 * MIN, 'register', 'customer', { serial, wallet: `OW-${pad(++walletNo, 4)}` });
        if (ts + 200 * MIN < now) add(ts + 200 * MIN, 'spend', 'customer', { serial, cents: 600, platform: 'tontv' });
      }
      if (kind === 'refund') add(Math.min(ts + 300 * MIN, now - 2 * MIN), 'request', 'cs1', { id: 'S900', kind: 'refundOnline', data: { order: id, serial, cents: usd * 100 } });
    });

    // Last week's settlement with TonTV.
    approved(at(5, 9, 10), 'settle', 'fund1', 'super2', { platform: 'tontv' });
    // Waiting for a second person.
    const before = (m) => Math.max(today + MIN, now - m * MIN);
    add(before(95), 'request', 'issue1', { id: 'S901', kind: 'issue', data: { batch: batchId('26', 'A01', 100, 2), dist: 'A01', usd: 100, qty: 100, samples: 2 } });
    add(before(70), 'request', 'fund1', { id: 'S902', kind: 'deposit', data: { dist: 'A01', cents: 500000, ref: 'BK-A01-118' } });
    add(before(48), 'request', 'distA01', { id: 'S903', kind: 'bulk', data: { batch: a50, from: 103, to: 122, dealer: null, cents: 100000, company: { ko: '견본 회사 납품', en: 'Sample company gift order' } } });
    add(before(40), 'request', 'logi1', { id: 'S904', kind: 'void', data: { batch: a100, from: 48, to: 52, reason: 'lost' } });

    // Distributor orders and support tickets.
    add(at(1, 16, 5), 'distOrder', 'distA01', { id: 'DO-0031', dist: 'A01', usd: 100, qty: 50 });
    add(before(120), 'distOrder', 'distB02', { id: 'DO-0032', dist: 'B02', usd: 30, qty: 40 });
    const ticket = (ts, id, from, topic, serial) => add(ts, 'ticket', 'customer', { id, from, topic, serial });
    ticket(at(2, 14, 12), 'T-0207', 'customer', 'qrDamaged', serialOf(a10, 92));
    add(at(2, 15, 2), 'reply', 'cs1', { id: 'T-0207', result: 'guided' });
    ticket(before(150), 'T-0208', 'customer', 'mailMissing', serialOf(batchId('26', 'H00', 100, 90), 3));
    ticket(before(75), 'T-0209', 'distributor', 'lostParcel', serialOf(a100, 48));
    ticket(before(30), 'T-0210', 'platform', 'settleDate', null);

    add(at(4, 16, 46), 'alert', 'system', { id: 'F-011', rule: 'lost', dealer: 'A01-S2', batch: a100, from: 48, to: 52 });
    add(at(1, 20, 31), 'alert', 'system', { id: 'F-012', rule: 'codeRetry', dealer: null, count: 5 });
    add(before(110), 'alert', 'system', { id: 'F-013', rule: 'burst', dealer: 'A01-S1', count: 6 });

    out.forEach((e, i) => { e.n = i; });
    return out.filter((e) => e.ts <= now).sort((a, b) => a.ts - b.ts || a.n - b.n);
  }

  /* ---------- replay ---------- */
  function blank() {
    return {
      cards: new Map(), batches: new Map(), requests: new Map(), shipments: new Map(), orders: new Map(), distOrders: new Map(),
      tickets: new Map(), alerts: new Map(), wallets: new Map(), deposits: {}, depositSums: {}, feeBp: {}, made: 0,
      custody: 0, revenue: 0, spentTotal: 0, dueTotal: 0, feeTotal: 0, merchantDue: {}, distDue: {}, hqDue: {}, settledPaid: 0, payoutPaid: 0,
      tamper: {}, log: [],
    };
  }
  const value = (c) => c.usd * 100;
  function eachCard(S, e, fn) {
    if (e.serial) { const c = S.cards.get(e.serial); if (c) fn(c); return; }
    for (let i = e.from; i <= e.to; i += 1) { const c = S.cards.get(serialOf(e.batch, i)); if (c) fn(c); }
  }
  function newCard(S, batch, seq, usd, dist, state) {
    const serial = serialOf(batch, seq);
    const c = { serial, batch, seq, usd, dist, state, prev: null, dealer: null, wallet: null, spent: 0, activatedAt: null, transit: false, online: false, sample: false, history: [] };
    S.cards.set(serial, c); S.made += 1;
    return c;
  }
  const dsum = (S, d) => (S.depositSums[d] = S.depositSums[d] || { in: 0, on: 0, back: 0, out: 0 });
  function switchOn(S, c, e, fromDeposit) {
    c.state = 'active'; c.activatedAt = e.ts; c.dealer = e.dealer || c.dealer; c.manual = !!e.manual; c.fromDeposit = fromDeposit;
    if (fromDeposit) { S.deposits[c.dist] -= value(c); dsum(S, c.dist).on += value(c); }
    S.custody += value(c);
  }
  function switchOff(S, c) { // value leaves customer custody
    const left = value(c) - c.spent;
    S.custody -= left;
    if (c.fromDeposit) { S.deposits[c.dist] += left; dsum(S, c.dist).back += left; }
    c.activatedAt = null;
  }
  const carriesValue = (c) => c.activatedAt !== null && c.state !== 'void';

  function applyApproval(S, q, e) {
    const d = q.data;
    if (q.kind === 'print') {
      const b = S.batches.get(d.batch); b.printAt = e.ts; b.vendor = 'print';
      eachCard(S, { batch: d.batch, from: 1, to: b.total }, (c) => { c.state = 'printing'; c.history.push({ ...e, as: 'printing' }); });
    } else if (q.kind === 'issue') {
      const total = d.qty + (d.samples || 0);
      S.batches.set(d.batch, { id: d.batch, dist: d.dist, usd: d.usd, qty: d.qty, samples: d.samples || 0, total, ts: e.ts, requestedBy: q.by, approvedBy: e.by });
      for (let i = 1; i <= total; i += 1) { const c = newCard(S, d.batch, i, d.usd, d.dist, 'created'); c.history.push({ ...e, as: 'created' }); }
    } else if (q.kind === 'deposit') {
      S.deposits[d.dist] = (S.deposits[d.dist] || 0) + d.cents; dsum(S, d.dist).in += d.cents;
    } else if (q.kind === 'payout') {
      S.deposits[d.dist] -= d.cents; dsum(S, d.dist).out += d.cents;
    } else if (q.kind === 'bulk') {
      eachCard(S, d, (c) => { switchOn(S, c, e, true); c.history.push({ ...e, as: 'active' }); });
    } else if (q.kind === 'release') {
      eachCard(S, d, (c) => { if (c.state === 'hold') { c.state = c.prev; c.prev = null; c.history.push({ ...e, as: 'released' }); } });
    } else if (q.kind === 'void') {
      eachCard(S, d, (c) => { if (carriesValue(c)) switchOff(S, c); c.state = 'void'; c.prev = null; c.history.push({ ...e, as: 'void' }); });
    } else if (q.kind === 'settle') {
      const paid = S.merchantDue[d.platform] || 0; const fee = S.hqDue[d.platform] || 0;
      S.merchantDue[d.platform] = 0; S.hqDue[d.platform] = 0; S.settledPaid += paid; S.revenue += fee;
      q.paid = paid; q.fee = fee;
    } else if (q.kind === 'fee') {
      S.feeBp[d.dist] = d.bp;
    } else if (q.kind === 'refundOnline') {
      const c = S.cards.get(d.serial); const o = S.orders.get(d.order);
      if (c) { switchOff(S, c); c.state = 'void'; c.history.push({ ...e, as: 'void' }); }
      if (o) o.status = 'refunded';
    } else if (q.kind === 'resend') {
      const o = S.orders.get(d.order); if (o) { o.status = 'sent'; o.resent = true; }
    }
  }

  function apply(S, e) {
    S.log.push(e);
    const mark = (c, as) => c.history.push({ ...e, as });
    switch (e.type) {
      case 'request': S.requests.set(e.id, { id: e.id, kind: e.kind, data: { ...e.data }, by: e.by, ts: e.ts, status: 'pending' }); break;
      case 'approve': {
        const q = S.requests.get(e.id); if (!q || q.status !== 'pending') break;
        q.status = 'approved'; q.decidedBy = e.by; q.decidedAt = e.ts; applyApproval(S, q, e); break;
      }
      case 'reject': { const q = S.requests.get(e.id); if (q) { q.status = 'rejected'; q.decidedBy = e.by; q.decidedAt = e.ts; q.reason = e.reason; } break; }
      case 'print': eachCard(S, e, (c) => { c.state = 'printing'; mark(c, 'printing'); }); { const b = S.batches.get(e.batch); if (b) { b.printAt = e.ts; b.vendor = e.vendor; } } break;
      case 'receive':
        eachCard(S, e, (c) => { if (c.seq <= (e.scratched || 0)) { c.state = 'void'; c.sample = true; mark(c, 'void'); } else { c.state = 'hq'; mark(c, 'hq'); } });
        { const b = S.batches.get(e.batch); if (b) b.receivedAt = e.ts; } break;
      case 'ship':
        S.shipments.set(e.id, { id: e.id, batch: e.batch, from: e.from, to: e.to, qty: e.to - e.from + 1, dist: e.dist, ts: e.ts, by: e.by, confirmedAt: null });
        eachCard(S, e, (c) => { c.transit = true; mark(c, 'shipped'); });
        if (e.order && S.distOrders.has(e.order)) S.distOrders.get(e.order).status = 'shipped';
        break;
      case 'confirm': {
        const s = S.shipments.get(e.id); if (!s) break;
        s.confirmedAt = e.ts; eachCard(S, s, (c) => { c.transit = false; c.state = 'distributor'; mark(c, 'distributor'); }); break;
      }
      case 'handover': eachCard(S, e, (c) => { c.state = 'dealer'; c.dealer = e.dealer; mark(c, 'dealer'); }); break;
      case 'activate': eachCard(S, e, (c) => { switchOn(S, c, e, true); mark(c, 'active'); }); break;
      case 'undo': eachCard(S, e, (c) => { switchOff(S, c); c.state = 'dealer'; mark(c, 'undone'); }); break;
      case 'register': eachCard(S, e, (c) => {
        c.state = 'registered'; c.wallet = e.wallet; mark(c, 'registered');
        const w = S.wallets.get(e.wallet) || { id: e.wallet, cards: [], since: e.ts }; w.cards.push(c.serial); S.wallets.set(e.wallet, w);
      }); break;
      case 'spend': eachCard(S, e, (c) => {
        c.spent += e.cents; S.custody -= e.cents; S.spentTotal += e.cents;
        const fee = Math.round(e.cents * PLATFORMS[e.platform].feeBp / 10000);
        const bp = S.feeBp[c.dist] === undefined ? DISTS[c.dist].feeBp : S.feeBp[c.dist];
        const distFee = c.online ? 0 : Math.round(e.cents * bp / 10000);
        S.merchantDue[e.platform] = (S.merchantDue[e.platform] || 0) + e.cents - fee;
        S.distDue[c.dist] = (S.distDue[c.dist] || 0) + distFee;
        S.hqDue[e.platform] = (S.hqDue[e.platform] || 0) + fee - distFee;
        S.dueTotal += e.cents - fee; S.feeTotal += fee;
        mark(c, 'spend');
        if (c.spent >= value(c)) { c.state = 'spent'; mark(c, 'spent'); }
      }); break;
      case 'hold': eachCard(S, e, (c) => { if (c.state !== 'hold' && c.state !== 'void') { c.prev = c.state; c.state = 'hold'; mark(c, 'hold'); } }); break;
      case 'order': S.orders.set(e.id, { id: e.id, usd: e.usd, buyer: e.buyer, pay: e.pay, ts: e.ts, status: e.pay === 'bank' ? 'awaiting' : 'paid', serial: null }); break;
      case 'online': {
        const o = S.orders.get(e.id); const id = e.serial.slice(3, 17); const seq = Number(e.serial.slice(18, 24));
        const c = newCard(S, id, seq, e.usd, 'H00', 'created'); c.online = true; switchOn(S, c, e, false); mark(c, 'active');
        if (o) { o.serial = e.serial; o.status = 'paid'; } break;
      }
      case 'mailSent': { const o = S.orders.get(e.id); if (o) o.status = 'sent'; break; }
      case 'mailFail': { const o = S.orders.get(e.id); if (o) o.status = 'bounced'; break; }
      case 'distOrder': S.distOrders.set(e.id, { id: e.id, dist: e.dist, usd: e.usd, qty: e.qty, ts: e.ts, status: 'open' }); break;
      case 'ticket': S.tickets.set(e.id, { id: e.id, from: e.from, topic: e.topic, serial: e.serial, ts: e.ts, status: 'open' }); break;
      case 'reply': { const t = S.tickets.get(e.id); if (t) { t.status = 'done'; t.repliedBy = e.by; t.repliedAt = e.ts; t.result = e.result; } break; }
      case 'alert': S.alerts.set(e.id, { ...e, status: 'open' }); break;
      case 'alertDone': { const a = S.alerts.get(e.id); if (a) { a.status = 'done'; a.doneBy = e.by; a.doneAt = e.ts; } break; }
      case 'tamper': S.tamper[e.check] = true; break;
      case 'tamperFix': delete S.tamper[e.check]; break;
      default: break;
    }
  }

  /* ---------- store ---------- */
  function createLedger(opts) {
    const o = opts || {};
    const storage = o.storage === undefined ? (() => { try { return root.localStorage; } catch (_) { return null; } })() : o.storage;
    const clock = o.now || (() => Date.now());
    const subs = new Set();
    let own = [];
    let baseTs = clock();
    let S = null;

    function load() {
      own = []; baseTs = clock();
      try {
        const saved = JSON.parse(storage.getItem(KEY));
        if (saved && Array.isArray(saved.events) && dayStart(saved.baseTs) === dayStart(clock())) { own = saved.events; baseTs = saved.baseTs; }
      } catch (_) { /* no storage: memory only */ }
    }
    function save() { try { storage.setItem(KEY, JSON.stringify({ baseTs, events: own })); } catch (_) { /* memory only */ } }
    function replay() { S = blank(); buildSeed(baseTs).forEach((e) => apply(S, e)); own.forEach((e) => apply(S, e)); }
    function notify() { subs.forEach((fn) => fn()); }
    function emit(type, by, data) {
      const e = { ts: clock(), type, by, ...data };
      own.push(e); apply(S, e); save(); notify();
      return e;
    }
    load(); replay(); save();
    if (root.addEventListener && storage && o.storage === undefined) {
      root.addEventListener('storage', (ev) => { if (ev.key === KEY || ev.key === null) { load(); replay(); notify(); } });
    }

    const roleOf = (actor) => (ACTORS[actor] || fail('unknownActor')).role;
    const need = (actor, roles) => { if (!roles.includes(roleOf(actor))) fail('notAllowed', { actor, roles }); };
    const getCard = (input) => S.cards.get(normalise(input)) || fail('unknownCard');
    const nextId = (prefix, map) => { let n = 1; while (map.has(`${prefix}${pad(n, 3)}`)) n += 1; return `${prefix}${pad(n, 3)}`; };
    const rangeCards = (batch, from, to) => {
      const b = S.batches.get(batch) || fail('unknownBatch');
      if (!(Number.isInteger(from) && Number.isInteger(to)) || from < 1 || to < from || to > b.total) fail('badRange', { max: b.total });
      return Array.from({ length: to - from + 1 }, (_, i) => S.cards.get(serialOf(batch, from + i)));
    };

    /* four daily checks (ch. 27): both sides are computed independently */
    function checks() {
      const byState = counts();
      const inStates = STATES.reduce((n, s) => n + byState[s], 0) - (S.tamper[1] ? 1 : 0);
      const dists = Object.keys(DISTS).map((d) => {
        const s = dsum(S, d); const balance = (S.deposits[d] || 0) + (S.tamper[2] && d === 'A01' ? 10000 : 0);
        const expected = s.in - s.on + s.back - s.out;
        return { dist: d, balance, expected, ...s, ok: balance === expected };
      });
      let unspent = 0; S.cards.forEach((c) => { if (carriesValue(c)) unspent += value(c) - c.spent; });
      const bank = S.custody - (S.tamper[3] ? 5000 : 0);
      const due = S.dueTotal - (S.tamper[4] ? 300 : 0);
      return [
        { id: 1, ok: S.made === inStates, left: S.made, right: inStates, unit: 'cards', parts: byState, blocks: ['ship', 'activate'] },
        { id: 2, ok: dists.every((x) => x.ok), left: dists.reduce((n, x) => n + x.balance, 0), right: dists.reduce((n, x) => n + x.expected, 0), unit: 'cents', dists, blocks: ['activateDist'] },
        { id: 3, ok: bank >= unspent, left: bank, right: unspent, unit: 'cents', blocks: ['activate'] },
        { id: 4, ok: S.spentTotal === due + S.feeTotal, left: S.spentTotal, right: due + S.feeTotal, unit: 'cents', parts: { due, fee: S.feeTotal }, blocks: ['settle'] },
      ];
    }
    function guard(action, dist) {
      checks().forEach((c) => {
        if (c.ok) return;
        if (c.blocks.includes(action)) fail('checkFailed', { check: c.id });
        if (action === 'activate' && c.id === 2 && c.dists.some((x) => x.dist === dist && !x.ok)) fail('checkFailed', { check: 2 });
      });
    }
    function counts(filter) {
      const out = {}; STATES.forEach((s) => { out[s] = 0; });
      S.cards.forEach((c) => { if (!filter || filter(c)) out[c.state] += 1; });
      return out;
    }

    const api = {
      USDS, STATES, ACTORS, DISTS, DEALERS, PLATFORMS, VENDORS, APPROVERS, REQUESTERS, CREDITS_PER_USD,
      LedgerError, serialOf, normalise, batchId, heroSerial,
      subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },

      /* ----- reading ----- */
      card: (input) => getCard(input),
      cards: (filter) => [...S.cards.values()].filter(filter || (() => true)),
      batches: () => [...S.batches.values()].sort((a, b) => b.ts - a.ts),
      requests: (status) => [...S.requests.values()].filter((q) => !status || q.status === status).sort((a, b) => b.ts - a.ts),
      requestsFor(actor) { return api.requests('pending').filter((q) => q.by !== actor && APPROVERS[q.kind].includes(roleOf(actor))); },
      shipments: () => [...S.shipments.values()].sort((a, b) => b.ts - a.ts),
      orders: () => [...S.orders.values()].sort((a, b) => b.ts - a.ts),
      distOrders: () => [...S.distOrders.values()].sort((a, b) => b.ts - a.ts),
      tickets: () => [...S.tickets.values()].sort((a, b) => b.ts - a.ts),
      alerts: () => [...S.alerts.values()].sort((a, b) => b.ts - a.ts),
      wallets: () => [...S.wallets.values()].map((w) => {
        const list = w.cards.map((s) => S.cards.get(s));
        return { ...w, cards: list, balance: list.reduce((n, c) => n + (carriesValue(c) ? value(c) - c.spent : 0), 0), spent: list.reduce((n, c) => n + c.spent, 0), verified: list.some((c) => c.usd >= 500) };
      }).sort((a, b) => b.since - a.since),
      log: () => [...S.log].reverse(),
      counts,
      checks,
      feeBp: (dist) => (S.feeBp[dist] === undefined ? DISTS[dist].feeBp : S.feeBp[dist]),
      pockets() {
        const sum = (m) => Object.values(m).reduce((a, b) => a + b, 0);
        return {
          deposits: { ...S.deposits }, depositTotal: sum(S.deposits), custody: S.custody,
          pending: sum(S.merchantDue) + sum(S.hqDue) + sum(S.distDue), merchantDue: { ...S.merchantDue }, hqDue: { ...S.hqDue }, distDue: { ...S.distDue },
          revenue: S.revenue, settledPaid: S.settledPaid, spentTotal: S.spentTotal,
        };
      },
      today() { const t = dayStart(clock()); return api.series(1)[0] || { day: t, activated: 0, registered: 0, spentCents: 0, activatedCents: 0 }; },
      series(days) {
        const t0 = dayStart(clock()); const rows = [];
        for (let i = days - 1; i >= 0; i -= 1) rows.push({ day: dayStart(t0 - i * DAY + DAY / 2), activated: 0, activatedCents: 0, registered: 0, spentCents: 0 });
        const at = (ts) => rows.find((x) => x.day === dayStart(ts));
        S.log.forEach((e) => {
          const row = at(e.ts); if (!row) return;
          if (e.type === 'activate' || e.type === 'online') { const c = S.cards.get(e.serial); if (c) { row.activated += 1; row.activatedCents += value(c); } }
          if (e.type === 'approve') { const q = S.requests.get(e.id); if (q && q.kind === 'bulk' && q.status === 'approved') { row.activated += q.data.to - q.data.from + 1; row.activatedCents += q.data.cents; } }
          if (e.type === 'undo') { const c = S.cards.get(e.serial); if (c) { row.activated -= 1; row.activatedCents -= value(c); } }
          if (e.type === 'register') row.registered += 1;
          if (e.type === 'spend') row.spentCents += e.cents;
        });
        return rows;
      },
      journey(usd) { // where the demo card stands, for the guide page and the phone flow
        const c = S.cards.get(heroSerial(usd));
        return { serial: c.serial, usd, state: c.state, spent: c.spent, balanceCents: value(c) - c.spent, credits: (value(c) - c.spent) * CREDITS_PER_USD / 100 };
      },

      /* ----- shop: scan the band barcode (ch. 26) ----- */
      activate(input, actor, extra) {
        const c = getCard(input); const x = extra || {};
        need(actor, ['shop', 'distributor']);
        if (['active', 'registered', 'spent'].includes(c.state)) fail('alreadyActive', { serial: c.serial });
        if (c.state === 'hold') fail('onHold', { serial: c.serial });
        if (c.state === 'void') fail('voided', { serial: c.serial });
        if (c.state !== 'dealer') fail('notAtShop', { serial: c.serial, state: c.state });
        if (x.dealer && x.dealer !== c.dealer) fail('otherShop', { serial: c.serial, dealer: c.dealer });
        guard('activate', c.dist);
        if ((S.deposits[c.dist] || 0) < value(c)) fail('depositShort', { serial: c.serial, balance: S.deposits[c.dist] || 0 });
        emit('activate', actor, { serial: c.serial, dealer: c.dealer, manual: !!x.manual });
        return c;
      },
      undoActivation(input, actor) {
        const c = getCard(input); need(actor, ['shop', 'distributor', 'super']);
        if (c.state !== 'active' || c.online) fail('cannotUndo', { state: c.state });
        if (dayStart(c.activatedAt) !== dayStart(clock())) fail('undoTooLate');
        emit('undo', actor, { serial: c.serial }); return c;
      },

      /* ----- recipient's phone ----- */
      register(input) {
        const c = getCard(input);
        if (c.state === 'registered' || c.state === 'spent') fail('alreadyRegistered');
        if (c.state !== 'active') fail('notActive', { state: c.state });
        let n = 1; while (S.wallets.has(`OW-9${pad(n, 3)}`)) n += 1;
        emit('register', 'customer', { serial: c.serial, wallet: `OW-9${pad(n, 3)}` }); return c;
      },
      spend(input, cents, platform) {
        const c = getCard(input);
        if (c.state !== 'registered') fail('notRegistered', { state: c.state });
        if (!(cents > 0) || cents > value(c) - c.spent) fail('creditShort');
        emit('spend', 'customer', { serial: c.serial, cents, platform: platform || 'tontv' }); return c;
      },

      /* ----- HQ: one person asks, another approves ----- */
      nextBatch(dist, usd) {
        let n = 1; const taken = new Set([...S.batches.keys(), ...api.requests('pending').filter((q) => q.kind === 'issue').map((q) => q.data.batch)]);
        while (taken.has(batchId('26', dist, usd, n))) n += 1;
        return batchId('26', dist, usd, n);
      },
      request(kind, data, actor) {
        need(actor, REQUESTERS[kind] || fail('unknownKind'));
        const d = { ...data };
        if (kind === 'issue') {
          if (!DISTS[d.dist] || !USDS.includes(d.usd)) fail('badInput');
          if (!Number.isInteger(d.qty) || d.qty < 1 || d.qty > 1000) fail('badQty', { max: 1000 });
          d.samples = Number.isInteger(d.samples) && d.samples >= 0 ? Math.min(d.samples, 10) : 2;
          d.batch = api.nextBatch(d.dist, d.usd);
        }
        if (kind === 'print') { // ch. 26: the print order is approved by two people
          const b = S.batches.get(d.batch) || fail('unknownBatch');
          if (S.cards.get(serialOf(b.id, 1)).state !== 'created') fail('wrongState');
          if (api.requests('pending').some((q) => q.kind === 'print' && q.data.batch === b.id)) fail('alreadyRequested');
        }
        if (kind === 'deposit' && (!DISTS[d.dist] || !(d.cents > 0) || d.cents > 100000000)) fail('badAmount');
        if (kind === 'payout' && !(d.cents > 0 && d.cents <= (S.deposits[d.dist] || 0))) fail('badAmount');
        if (kind === 'fee' && !(Number.isInteger(d.bp) && d.bp >= 0 && d.bp <= MERCHANT_FEE_BP)) fail('badFee');
        if (kind === 'settle') {
          guard('settle');
          d.cents = S.merchantDue[d.platform] || 0; if (!d.cents) fail('nothingToSettle');
          if (api.requests('pending').some((q) => q.kind === 'settle' && q.data.platform === d.platform)) fail('alreadyRequested');
        }
        if (kind === 'release' || kind === 'void') {
          if (d.serial) { const c = getCard(d.serial); d.batch = c.batch; d.from = c.seq; d.to = c.seq; delete d.serial; }
          const list = rangeCards(d.batch, d.from, d.to);
          if (kind === 'release' && list.some((c) => c.state !== 'hold')) fail('notOnHold');
          if (kind === 'void' && list.some((c) => !['hq', 'distributor', 'dealer', 'hold'].includes(c.state))) fail('cannotVoid');
          if (list.some((c) => c.transit)) fail('inTransit');
        }
        if (kind === 'bulk') {
          const list = rangeCards(d.batch, d.from, d.to); d.cents = list.length * value(list[0]);
          if (list[0].dist !== ACTORS[actor].dist) fail('notAllowed');
          if (list.some((c) => !['distributor', 'dealer'].includes(c.state))) fail('notAtShop');
        }
        if (kind === 'refundOnline' || kind === 'resend') {
          const ord = S.orders.get(d.order) || fail('unknownOrder');
          if (!ord.serial) fail('notPaid'); d.serial = ord.serial; d.cents = ord.usd * 100;
          if (S.cards.get(d.serial).state !== 'active') fail('alreadyRegistered');
          if (api.requests('pending').some((q) => q.data.order === d.order)) fail('alreadyRequested');
        }
        const id = nextId('R', S.requests); emit('request', actor, { id, kind, data: d }); return S.requests.get(id);
      },
      approve(id, actor) {
        const q = S.requests.get(id) || fail('unknownRequest');
        if (q.status !== 'pending') fail('alreadyDecided');
        if (q.by === actor) fail('ownRequest');
        need(actor, APPROVERS[q.kind]);
        if (q.kind === 'settle') guard('settle');
        if (q.kind === 'print' && S.cards.get(serialOf(q.data.batch, 1)).state !== 'created') fail('wrongState');
        if (q.kind === 'bulk') {
          guard('activate', S.batches.get(q.data.batch).dist);
          const list = rangeCards(q.data.batch, q.data.from, q.data.to);
          if (list.some((c) => !['distributor', 'dealer'].includes(c.state))) fail('notAtShop');
          if ((S.deposits[list[0].dist] || 0) < q.data.cents) fail('depositShort', { balance: S.deposits[list[0].dist] || 0 });
        }
        if (q.kind === 'release' && rangeCards(q.data.batch, q.data.from, q.data.to).some((c) => c.state !== 'hold')) fail('notOnHold');
        if (q.kind === 'void' && rangeCards(q.data.batch, q.data.from, q.data.to).some((c) => !['hq', 'distributor', 'dealer', 'hold'].includes(c.state))) fail('cannotVoid');
        if (q.kind === 'payout' && q.data.cents > (S.deposits[q.data.dist] || 0)) fail('badAmount');
        if (q.kind === 'refundOnline' && S.cards.get(q.data.serial).state !== 'active') fail('alreadyRegistered');
        emit('approve', actor, { id }); return q;
      },
      reject(id, actor, reason) {
        const q = S.requests.get(id) || fail('unknownRequest');
        if (q.status !== 'pending') fail('alreadyDecided');
        if (q.by === actor) fail('ownRequest');
        need(actor, APPROVERS[q.kind]); emit('reject', actor, { id, reason: reason || '' }); return q;
      },

      /* ----- HQ logistics ----- */
      receive(batch, count, actor) {
        need(actor, ['logistics', 'super']); const b = S.batches.get(batch) || fail('unknownBatch');
        if (S.cards.get(serialOf(batch, b.total)).state !== 'printing') fail('wrongState');
        if (count !== b.total) fail('countMismatch', { expected: b.total });
        emit('receive', actor, { batch, from: 1, to: b.total, scratched: b.samples });
      },
      ship(batch, from, to, actor, order) {
        need(actor, ['logistics', 'super']); const list = rangeCards(batch, from, to);
        if (list.some((c) => c.state !== 'hq' || c.transit)) fail('notInHq');
        guard('ship');
        const id = nextId('WB-N', S.shipments); emit('ship', actor, { id, batch, from, to, dist: list[0].dist, vendor: 'ship', order }); return S.shipments.get(id);
      },
      confirmShipment(id, count, actor) {
        const s = S.shipments.get(id) || fail('unknownShipment'); need(actor, ['distributor']);
        if (ACTORS[actor].dist !== s.dist) fail('notAllowed');
        if (s.confirmedAt) fail('alreadyDecided');
        if (count !== s.qty) fail('countMismatch', { expected: s.qty });
        emit('confirm', actor, { id });
      },
      hold(target, reason, actor) {
        need(actor, ['logistics', 'support', 'super', 'distributor']);
        let d = target;
        if (target.serial) { const c = getCard(target.serial); d = { batch: c.batch, from: c.seq, to: c.seq }; if (c.online) d = { serial: c.serial }; }
        const list = d.serial ? [S.cards.get(d.serial)] : rangeCards(d.batch, d.from, d.to);
        if (list.some((c) => ['created', 'printing', 'spent', 'hold', 'void'].includes(c.state))) fail('cannotHold');
        if (ACTORS[actor].dist && list.some((c) => c.dist !== ACTORS[actor].dist || c.state === 'registered')) fail('notAllowed');
        emit('hold', actor, { ...d, reason: reason || 'check' });
      },
      stocktake(batch, count, actor) { // a different count stops the whole range at HQ
        need(actor, ['logistics', 'super']); if (!S.batches.has(batch)) fail('unknownBatch');
        const here = api.cards((c) => c.batch === batch && c.state === 'hq' && !c.transit);
        if (!here.length) fail('nothingHere');
        if (count === here.length) return { ok: true, expected: here.length };
        const seqs = here.map((c) => c.seq).sort((a, b) => a - b); let start = seqs[0];
        seqs.forEach((n, i) => { if (seqs[i + 1] !== n + 1) { emit('hold', actor, { batch, from: start, to: n, reason: 'count' }); start = seqs[i + 1]; } });
        return { ok: false, expected: here.length };
      },
      confirmBankOrder(id, actor) {
        need(actor, ['funds', 'super']); const ord = S.orders.get(id) || fail('unknownOrder');
        if (ord.status !== 'awaiting') fail('alreadyDecided');
        guard('activate', 'H00');
        const b = batchId('26', 'H00', ord.usd, 90); let n = 1; while (S.cards.has(serialOf(b, n))) n += 1;
        emit('online', actor, { id, serial: serialOf(b, n), usd: ord.usd }); emit('mailSent', 'system', { id });
      },
      reply(id, result, actor) { need(actor, ['support', 'super']); const t = S.tickets.get(id) || fail('unknownTicket'); if (t.status === 'done') fail('alreadyDecided'); emit('reply', actor, { id, result }); },
      closeAlert(id, actor) { need(actor, ['logistics', 'support', 'super']); const a = S.alerts.get(id) || fail('unknownAlert'); if (a.status === 'done') fail('alreadyDecided'); emit('alertDone', actor, { id }); },

      /* ----- demo controls ----- */
      breakCheck(n) { if (!S.tamper[n]) emit('tamper', 'system', { check: n }); },
      fixCheck(n) { if (S.tamper[n]) emit('tamperFix', 'system', { check: n }); },
      resetCard(input) { const serial = normalise(input); own = own.filter((e) => e.serial !== serial); replay(); save(); notify(); },
      resetAll() { own = []; baseTs = clock(); replay(); save(); notify(); },
    };
    return api;
  }

  const exported = { createLedger, KEY };
  if (typeof module !== 'undefined' && module.exports) module.exports = exported;
  else root.GiftLedger = createLedger();
})(typeof globalThis !== 'undefined' ? globalThis : this);
