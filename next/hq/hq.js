/* ==========================================================================
   SceneDeal Credit Gift Card — HQ Admin Application (hq/hq.js)
   All 17 menus from book ch. 28, powered solely by window.GiftLedger.
   Live multi-tab sync via GiftLedger.subscribe(), browser back/forward via
   history.pushState/popstate, two-person approval with 1-click persona switch.
   ========================================================================== */
(function () {
  'use strict';

  const L = window.GiftLedger;
  const S = window.SDShared;
  const rootEl = document.getElementById('hq-app');

  /* ---------- Navigation & UI State ---------- */
  const validMenuIds = S.HQ_MENUS.map((m) => m.id);
  const initParams = new URLSearchParams(window.location.search);

  let state = {
    menu: validMenuIds.includes(initParams.get('menu')) ? initParams.get('menu') : 'dashboard',
    lang: initParams.get('lang') === 'en' ? 'en' : 'ko',
    actor: 'super1',
    serial: initParams.get('serial') || L.heroSerial(100),
    serialQuery: initParams.get('serial') || L.heroSerial(100),
    serialError: null,
    rangeBatch: initParams.get('batch') || '',
    rangeFrom: Number(initParams.get('from')) || 1,
    rangeTo: Number(initParams.get('to')) || 20,
    showBarcodeOnSerial: false,
    barcodeBatch: '',
    barcodeStart: 1,
    barcodeFilter: 'all', // all | manual
    barcodeShop: 'all',
    memberQuery: '',
    memberVerifiedFilter: 'all',
    expandedWallet: null,
    adminActorFilter: 'all',
    adminTypeFilter: 'all',
    mobileNavOpen: false,
    demoOpen: false,
    confirmReset: false,
    // Contextual inline feedback keyed by area id -> { tone, text }
    feedback: {},
    // Form drafts preserved across live re-renders
    issueForm: { dist: 'A01', usd: 100, qty: 50, samples: 2 },
    shipForm: { batch: '', from: 1, to: 10, order: '' },
    bulkForm: { batch: '', from: 1, to: 10, company: '' },
    depositForm: { dist: 'A01', usd: 3000, ref: 'BK-A01-201' },
    payoutForm: { dist: 'A01', usd: 500 },
    feeForm: { dist: 'A01', pct: '5.5' },
    stocktakeForm: { batch: '', count: '' },
    holdForm: { batch: '', from: 1, to: 5, reason: 'check' },
    lastCheckRanAt: null,
    // Previous snapshot values for change-only motion
    prevDash: null,
    prevLogLen: L.log().length,
    prevSerialHistLen: 0,
  };

  // Ensure initial actor fits distributor context if needed
  function validActorsForMenu(menu) {
    if (menu === 'shipping' || S.DIST_ACTOR_IDS.includes(state.actor)) {
      return [...S.HQ_ACTOR_IDS, ...S.DIST_ACTOR_IDS];
    }
    return S.HQ_ACTOR_IDS;
  }

  /* ---------- URL & History ---------- */
  function buildUrl(menu, lang, extra) {
    const u = new URL(window.location.href);
    u.search = '';
    u.searchParams.set('menu', menu);
    u.searchParams.set('lang', lang);
    if (menu === 'serials' && extra && extra.serial) {
      u.searchParams.set('serial', extra.serial);
    }
    if (menu === 'serials' && extra && extra.batch) {
      u.searchParams.set('batch', extra.batch);
      u.searchParams.set('from', String(extra.from || 1));
      u.searchParams.set('to', String(extra.to || 20));
    }
    return u.toString();
  }

  function navigate(menu, opts) {
    const o = opts || {};
    state.menu = validMenuIds.includes(menu) ? menu : 'dashboard';
    state.mobileNavOpen = false;
    state.feedback = {};
    if (o.serial) {
      state.serial = o.serial;
      state.serialQuery = o.serial;
      state.serialError = null;
      state.rangeBatch = '';
    }
    if (o.batch) {
      state.rangeBatch = o.batch;
      state.rangeFrom = o.from || 1;
      state.rangeTo = o.to || 20;
    }
    if (o.barcodeShop) {
      state.barcodeShop = o.barcodeShop;
      state.barcodeFilter = 'all';
    }
    // If leaving shipping while acting as distributor, keep actor visible or switch back gracefully
    if (state.menu !== 'shipping' && S.DIST_ACTOR_IDS.includes(state.actor)) {
      state.actor = 'super1';
    }
    const url = buildUrl(state.menu, state.lang, {
      serial: state.menu === 'serials' && !state.rangeBatch ? state.serial : null,
      batch: state.menu === 'serials' ? state.rangeBatch : null,
      from: state.rangeFrom,
      to: state.rangeTo,
    });
    if (!o.replace) history.pushState({ menu: state.menu, serial: state.serial, batch: state.rangeBatch, from: state.rangeFrom, to: state.rangeTo, lang: state.lang }, '', url);
    else history.replaceState({ menu: state.menu, serial: state.serial, batch: state.rangeBatch, from: state.rangeFrom, to: state.rangeTo, lang: state.lang }, '', url);
    render();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  window.addEventListener('popstate', () => {
    const p = new URLSearchParams(window.location.search);
    state.menu = validMenuIds.includes(p.get('menu')) ? p.get('menu') : 'dashboard';
    state.lang = p.get('lang') === 'en' ? 'en' : 'ko';
    if (p.get('serial')) {
      state.serial = p.get('serial');
      state.serialQuery = p.get('serial');
      state.serialError = null;
      state.rangeBatch = '';
    } else if (p.get('batch')) {
      state.rangeBatch = p.get('batch');
      state.rangeFrom = Number(p.get('from')) || 1;
      state.rangeTo = Number(p.get('to')) || 20;
    }
    state.mobileNavOpen = false;
    state.feedback = {};
    render();
  });

  function setFeedback(key, tone, text) {
    state.feedback[key] = { tone, text };
  }

  function renderFeedback(key) {
    const f = state.feedback[key];
    if (!f) return '';
    return `<div class="inline-feedback notice notice-${f.tone}" role="${f.tone === 'danger' ? 'alert' : 'status'}" aria-live="polite"><p>${S.esc(f.text)}</p></div>`;
  }

  /* ---------- Small UI Builders ---------- */
  const T = (ko, en) => (state.lang === 'en' ? en : ko);

  function serialLinkBtn(serial) {
    if (!serial) return '-';
    const href = buildUrl('serials', state.lang, { serial });
    return `<a class="serial-link" href="${S.esc(href)}" data-open-serial="${S.esc(serial)}">${S.esc(serial)}</a>`;
  }

  const rangeText = (r) => T(`${r.from}~${r.to}번`, `#${r.from}-${r.to}`);

  function rangeLinkBtn(batch, from, to, label) {
    const href = buildUrl('serials', state.lang, { batch, from, to });
    return `<a class="serial-link" href="${S.esc(href)}" data-open-range="${S.esc(batch)}:${from}:${to}">${S.esc(label)}</a>`;
  }

  function findSuggestedApprover(q) {
    const roles = L.APPROVERS[q.kind] || [];
    const pool = [...S.HQ_ACTOR_IDS, ...S.DIST_ACTOR_IDS];
    return pool.find((id) => id !== q.by && roles.includes(L.ACTORS[id].role)) || 'super2';
  }

  function findActorWithRoles(roles) {
    const pool = [...S.HQ_ACTOR_IDS, ...S.DIST_ACTOR_IDS];
    return pool.find((id) => roles.includes(L.ACTORS[id].role)) || 'super1';
  }

  function switchPrompt(roles, noteKo, noteEn) {
    const curRole = L.ACTORS[state.actor].role;
    if (roles.includes(curRole)) return '';
    const sug = findActorWithRoles(roles);
    const sugLabel = `${S.actorName(L, sug, state.lang)} (${S.actorRoleName(L, sug, state.lang)})`;
    return `
      <div class="notice notice-brand" style="margin-bottom:14px;">
        <p>${S.esc(T(noteKo, noteEn))}</p>
        <div class="form-actions" style="margin-top:10px;">
          <button type="button" class="btn btn-subtle btn-sm" data-switch-actor="${S.esc(sug)}">
            ${S.esc(T(`${sugLabel}(으)로 전환`, `Switch to ${sugLabel}`))}
          </button>
        </div>
      </div>`;
  }

  function renderRequestCard(q) {
    const km = S.REQUEST_KIND_META[q.kind];
    const kindLabel = km ? km[state.lang] : q.kind;
    const isSelf = q.by === state.actor;
    const curRole = L.ACTORS[state.actor].role;
    const allowedRole = (L.APPROVERS[q.kind] || []).includes(curRole);
    const suggested = findSuggestedApprover(q);
    const sugName = `${S.actorName(L, suggested, state.lang)} (${S.actorRoleName(L, suggested, state.lang)})`;

    let hintHtml = '';
    if (q.status === 'pending') {
      if (isSelf) {
        hintHtml = `
          <div class="row-wrap" style="justify-content:space-between;background:var(--warn-bg);border:1px solid var(--warn-border);border-radius:8px;padding:10px 12px;">
            <span style="font-size:15px;color:var(--warn-ink);font-weight:600;">
              ${S.esc(T('내가 신청한 일입니다. 다른 담당자가 승인해야 합니다.', 'You requested this. Another eligible person must approve it.'))}
            </span>
            <button type="button" class="btn btn-secondary btn-sm" data-switch-actor="${S.esc(suggested)}">
              ${S.esc(T(`${sugName}(으)로 전환`, `Switch to ${sugName}`))}
            </button>
          </div>`;
      } else if (!allowedRole) {
        hintHtml = `
          <div class="row-wrap" style="justify-content:space-between;background:var(--neutral-bg);border:1px solid var(--neutral-border);border-radius:8px;padding:10px 12px;">
            <span style="font-size:15px;color:var(--ink-secondary);font-weight:600;">
              ${S.esc(T('현재 담당자 권한으로는 승인할 수 없습니다.', 'The active person does not have approval authority for this request.'))}
            </span>
            <button type="button" class="btn btn-secondary btn-sm" data-switch-actor="${S.esc(suggested)}">
              ${S.esc(T(`${sugName}(으)로 전환`, `Switch to ${sugName}`))}
            </button>
          </div>`;
      }
    }

    return `
      <div class="req-card" data-req-id="${S.esc(q.id)}">
        <div class="req-card-head">
          <div class="row-wrap">
            <span class="tag tag-brand">${S.esc(kindLabel)}</span>
            <span class="mono" style="font-size:15px;color:var(--ink-muted);">${S.esc(q.id)}</span>
          </div>
          <span class="req-meta">${S.esc(S.fmtDateTime(q.ts, state.lang))}</span>
        </div>
        <p class="req-summary">${S.esc(S.describeRequest(L, q, state.lang))}</p>
        <p class="req-meta">
          ${S.esc(T('신청자', 'Requested by'))}: <strong>${S.esc(S.actorName(L, q.by, state.lang))}</strong>
          ${q.data && q.data.serial ? ` · ${serialLinkBtn(q.data.serial)}` : ''}
        </p>
        ${hintHtml}
        ${q.status === 'pending' ? `
          <div class="req-controls">
            <button type="button" class="btn ${(!isSelf && allowedRole) ? 'btn-primary' : 'btn-secondary'} btn-sm" data-approve-id="${S.esc(q.id)}">
              ${S.esc(T('승인', 'Approve'))}
            </button>
            <input type="text" class="input" data-reject-reason="${S.esc(q.id)}" placeholder="${S.esc(T('거절 사유 (선택)', 'Reason for rejection (optional)'))}" aria-label="${S.esc(T('거절 사유', 'Rejection reason'))}">
            <button type="button" class="btn btn-danger-outline btn-sm" data-reject-id="${S.esc(q.id)}">
              ${S.esc(T('거절', 'Reject'))}
            </button>
          </div>` : `
          <p class="req-meta">
            ${q.status === 'approved'
              ? `<span class="tag tag-ok"><span aria-hidden="true">✓</span>${S.esc(T('승인됨', 'Approved'))}</span>`
              : `<span class="tag tag-danger"><span aria-hidden="true">×</span>${S.esc(T('거절됨', 'Rejected'))}</span>`}
            · ${S.esc(S.actorName(L, q.decidedBy, state.lang))} · ${S.esc(S.fmtDateTime(q.decidedAt, state.lang))}
            ${q.reason ? ` · ${S.esc(q.reason)}` : ''}
          </p>`}
        ${renderFeedback(`req-${q.id}`)}
      </div>`;
  }

  /* ========================================================================
     17 MENU RENDERERS (book ch. 28 order)
     ======================================================================== */

  /* ---------- 1. Dashboard (대시보드) ---------- */
  function renderDashboard() {
    const today = L.today();
    const pockets = L.pockets();
    const checks = L.checks();
    const failed = checks.filter((c) => !c.ok);
    const myReqs = L.requestsFor(state.actor);
    const allPending = L.requests('pending');
    const recent = L.log().slice(0, 12);

    const prev = state.prevDash;
    const flash = (key, val) => (prev && prev[key] !== val ? ' changed-flash' : '');
    const curDash = {
      activated: today.activated,
      registered: today.registered,
      spentCents: today.spentCents,
      custody: pockets.custody,
      depositTotal: pockets.depositTotal,
    };
    const isNewLog = L.log().length > state.prevLogLen;

    const failedBanner = failed.length ? `
      <section class="notice notice-danger" role="alert" aria-labelledby="failed-checks-title">
        <p class="notice-title" id="failed-checks-title">
          <span aria-hidden="true">! </span>${S.esc(T(`일일 검증 식 ${failed.map((c) => c.id).join(', ')}번이 어긋났습니다`, `Daily check #${failed.map((c) => c.id).join(', ')} failed`))}
        </p>
        ${failed.map((c) => {
          const meta = S.CHECK_META[c.id];
          const fmt = c.unit === 'cards' ? (v) => S.fmtCards(v, state.lang) : S.fmtMoney;
          return `
            <p>
              <strong>${S.esc(meta.title[state.lang])}</strong>:
              <span class="mono">${S.esc(fmt(c.left))} ≠ ${S.esc(fmt(c.right))}</span>
              · <strong>${S.esc(meta.blocks[state.lang])}</strong>
            </p>`;
        }).join('')}
        <div class="form-actions" style="margin-top:12px;">
          ${failed.map((c) => `
            <button type="button" class="btn btn-danger btn-sm" data-demo-fix="${c.id}">
              ${S.esc(T(`[시연] 식 ${c.id} 바로잡기`, `[Demo] Repair Check #${c.id}`))}
            </button>`).join('')}
        </div>
      </section>` : '';

    const checksHtml = checks.map((c) => {
      const meta = S.CHECK_META[c.id];
      const fmt = c.unit === 'cards' ? (v) => S.fmtCards(v, state.lang) : S.fmtMoney;
      const op = c.ok ? meta.op : '≠';
      let breakdown = '';
      if (c.id === 1) {
        breakdown = L.STATES.map((st) => `${S.stateLabel(st, state.lang)} ${S.fmtNum(c.parts[st])}`).join(' · ');
      } else if (c.id === 2) {
        breakdown = c.dists.map((x) => `${x.dist}: ${S.fmtMoney(x.balance)} (${T('기대', 'exp.')} ${S.fmtMoney(x.expected)}${x.ok ? '' : ' !'})`).join(' · ');
      } else if (c.id === 3) {
        const diff = c.left - c.right;
        breakdown = T(`여유분 ${S.fmtMoney(diff)} (보관금 ${S.fmtMoney(c.left)}, 미사용 잔액 ${S.fmtMoney(c.right)})`, `Margin ${S.fmtMoney(diff)} (Custody ${S.fmtMoney(c.left)}, Unspent ${S.fmtMoney(c.right)})`);
      } else if (c.id === 4) {
        breakdown = T(`가맹점 줄 돈 ${S.fmtMoney(c.parts.due)} + 수수료 ${S.fmtMoney(c.parts.fee)}`, `Platform payable ${S.fmtMoney(c.parts.due)} + Fees ${S.fmtMoney(c.parts.fee)}`);
      }
      return `
        <div class="check-row${c.ok ? '' : ' is-fail'}">
          <div class="check-row-top">
            <span class="check-name">${S.esc(meta.title[state.lang])}</span>
            ${c.ok
              ? `<span class="tag tag-ok"><span aria-hidden="true">✓</span>${S.esc(T('맞음', 'Balanced'))}</span>`
              : `<span class="tag tag-danger"><span aria-hidden="true">!</span>${S.esc(T('어긋남', 'Mismatch'))}</span>`}
          </div>
          <div class="check-equation">
            <span>${S.esc(fmt(c.left))}</span>
            <strong>${op}</strong>
            <span>${S.esc(fmt(c.right))}</span>
            ${!c.ok ? `<span>(${S.esc(meta.blocks[state.lang])})</span>` : ''}
          </div>
          <div class="check-detail-list">${S.esc(breakdown)}</div>
        </div>`;
    }).join('');

    const html = `
      ${failedBanner}
      <header class="page-header">
        <div>
          <h1 class="page-title">${S.esc(T('대시보드', 'Dashboard'))}</h1>
          <p class="page-sub">${S.esc(T('오늘의 숫자 다섯 가지, 네 가지 검증 식, 내가 승인할 일과 최근 움직임을 한 화면에서 봅니다.', 'Today\'s five ledger numbers, the four daily balance equations, approvals waiting on you, and recent movements.'))}</p>
        </div>
        <div class="row-wrap">
          <a class="btn btn-secondary btn-sm" href="${S.esc(S.shopHref('H00-S1', 100, state.lang))}" target="_blank" rel="noopener">${S.esc(T('가게 판매 화면 열기', 'Open shop counter'))}</a>
          <a class="btn btn-subtle btn-sm" href="${S.esc(S.flowTapHref(100, state.lang))}" target="_blank" rel="noopener">${S.esc(T('받는 사람 휴대폰 열기', 'Open recipient phone'))}</a>
        </div>
      </header>

      <section class="ledger-strip" aria-label="${S.esc(T('오늘의 주요 숫자', 'Today key metrics'))}">
        <div class="ledger-cell">
          <span class="ledger-cell-label">${S.esc(T('오늘 켜진 카드', 'Activated today'))}</span>
          <span class="ledger-cell-val${flash('activated', curDash.activated)}">${S.esc(S.fmtCards(today.activated, state.lang))}</span>
          <span class="ledger-cell-sub">${S.esc(S.fmtMoney(today.activatedCents))}</span>
        </div>
        <div class="ledger-cell">
          <span class="ledger-cell-label">${S.esc(T('오늘 등록', 'Registered today'))}</span>
          <span class="ledger-cell-val${flash('registered', curDash.registered)}">${S.esc(S.fmtCards(today.registered, state.lang))}</span>
          <span class="ledger-cell-sub">${S.esc(T('지갑 등록 기준', 'Into wallets'))}</span>
        </div>
        <div class="ledger-cell">
          <span class="ledger-cell-label">${S.esc(T('오늘 쓰인 금액', 'Spent today'))}</span>
          <span class="ledger-cell-val${flash('spentCents', curDash.spentCents)}">${S.esc(S.fmtMoney(today.spentCents))}</span>
          <span class="ledger-cell-sub">${S.esc(T('가맹 플랫폼 합계', 'Across platforms'))}</span>
        </div>
        <div class="ledger-cell">
          <span class="ledger-cell-label">${S.esc(T('고객 보관금', 'Customer custody'))}</span>
          <span class="ledger-cell-val${flash('custody', curDash.custody)}">${S.esc(S.fmtMoney(pockets.custody))}</span>
          <span class="ledger-cell-sub">${S.esc(T('운영비 분리 보관', 'Ring-fenced'))}</span>
        </div>
        <div class="ledger-cell">
          <span class="ledger-cell-label">${S.esc(T('총판 예치금 합계', 'Distributor deposits'))}</span>
          <span class="ledger-cell-val${flash('depositTotal', curDash.depositTotal)}">${S.esc(S.fmtMoney(pockets.depositTotal))}</span>
          <span class="ledger-cell-sub">H00 · A01 · B02</span>
        </div>
      </section>

      <div class="grid-2">
        <section class="panel" aria-labelledby="dash-checks-h">
          <div class="panel-header">
            <div>
              <h2 class="panel-title" id="dash-checks-h">${S.esc(T('날마다 맞춰 보는 식 네 개', 'Four daily balance equations'))}</h2>
              <p class="panel-desc">${S.esc(state.lastCheckRanAt
                ? T(`${S.fmtDateTime(state.lastCheckRanAt, state.lang)}에 직접 맞춰 봤습니다. 매일 새벽 3시에도 자동 점검합니다.`, `Checked live at ${S.fmtDateTime(state.lastCheckRanAt, state.lang)}. Also runs daily at 3:00 AM.`)
                : T('장부의 모든 카드 수와 돈 주머니를 양쪽에서 따로 계산해 대조합니다.', 'Both sides of every equation are computed independently from the append-only ledger.'))}</p>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-run-checks">${S.esc(T('지금 맞춰 보기', 'Run checks now'))}</button>
          </div>
          <div class="check-list">${checksHtml}</div>
          ${renderFeedback('dash-checks')}
        </section>

        <section class="panel" aria-labelledby="dash-approvals-h">
          <div class="panel-header">
            <div>
              <h2 class="panel-title" id="dash-approvals-h">${S.esc(T(`내가 승인할 일 (${myReqs.length})`, `Waiting for my approval (${myReqs.length})`))}</h2>
              <p class="panel-desc">${S.esc(T(
                `현재 담당자: ${S.actorName(L, state.actor, 'ko')} · 전체 승인 대기 ${allPending.length}건`,
                `Active person: ${S.actorName(L, state.actor, 'en')} · ${allPending.length} total pending`
              ))}</p>
            </div>
          </div>
          ${myReqs.length
            ? `<div class="req-list">${myReqs.map(renderRequestCard).join('')}</div>`
            : `<div class="empty-state">
                <p style="margin:0 0 10px;">${S.esc(T('지금 내가 바로 승인할 수 있는 신청이 없습니다.', 'No pending requests currently require your approval.'))}</p>
                ${allPending.length ? `<p style="margin:0;font-size:15px;">${S.esc(T(`다른 담당자의 승인을 기다리는 신청이 ${allPending.length}건 있습니다. 위 담당자 전환으로 확인할 수 있습니다.`, `${allPending.length} request(s) are waiting for another person. Switch person above to review them.`))}</p>` : ''}
              </div>`}
          ${allPending.length > myReqs.length ? `
            <div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--border);">
              <p class="panel-desc" style="margin-bottom:10px;"><strong>${S.esc(T('다른 사람 승인을 기다리는 신청', 'Waiting for another approver'))}</strong></p>
              <div class="req-list">${allPending.filter((q) => !myReqs.includes(q)).map(renderRequestCard).join('')}</div>
            </div>` : ''}
        </section>
      </div>

      <section class="panel" aria-labelledby="dash-recent-h">
        <div class="panel-header">
          <div>
            <h2 class="panel-title" id="dash-recent-h">${S.esc(T('최근 움직임', 'Latest movements'))}</h2>
            <p class="panel-desc">${S.esc(T('가게 판매나 휴대폰 등록이 일어나면 새로고침 없이 이 목록이 바로 바뀝니다.', 'Updates live without reloading when a card is activated in the shop or registered on a phone.'))}</p>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" data-goto-menu="admins">${S.esc(T('전체 기록 보기', 'Full activity log'))}</button>
        </div>
        <table class="data-table">
          <thead>
            <tr>
              <th>${S.esc(T('시각', 'Time'))}</th>
              <th>${S.esc(T('내용', 'Event'))}</th>
              <th>${S.esc(T('대상 · 번호', 'Target / Serial'))}</th>
              <th>${S.esc(T('담당', 'Actor'))}</th>
              <th class="num-col">${S.esc(T('금액', 'Amount'))}</th>
            </tr>
          </thead>
          <tbody>
            ${recent.map((e, i) => {
              const info = S.describeEvent(L, e, state.lang);
              const targetHtml = info.serial ? serialLinkBtn(info.serial) : `<span class="mono">${S.esc(info.target)}</span>`;
              return `
                <tr class="${isNewLog && i === 0 ? 'row-new' : ''}">
                  <td data-label="${S.esc(T('시각', 'Time'))}" class="num">${S.esc(S.fmtDateTime(e.ts, state.lang))}</td>
                  <td data-label="${S.esc(T('내용', 'Event'))}">${S.esc(info.label)}</td>
                  <td data-label="${S.esc(T('대상 · 번호', 'Target / Serial'))}">${targetHtml}</td>
                  <td data-label="${S.esc(T('담당', 'Actor'))}">${S.esc(S.actorName(L, e.by, state.lang))}</td>
                  <td data-label="${S.esc(T('금액', 'Amount'))}" class="num-col">${S.esc(info.money || '-')}</td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>
      </section>
    `;

    state.prevDash = curDash;
    return html;
  }

  /* ---------- 2. Issuance (발행 관리) ---------- */
  function renderIssuance() {
    const f = state.issueForm;
    const previewBatch = L.nextBatch(f.dist, f.usd);
    const totalCards = (Number(f.qty) || 0) + (Number(f.samples) || 0);
    const firstSer = totalCards >= 1 ? L.serialOf(previewBatch, 1) : '-';
    const lastSer = totalCards >= 1 ? L.serialOf(previewBatch, totalCards) : '-';
    const pendingIssue = L.requests('pending').filter((q) => q.kind === 'issue');
    const batches = L.batches();
    const onlineCards = L.cards((c) => c.online);

    const canRequest = L.REQUESTERS.issue.includes(L.ACTORS[state.actor].role);

    return `
      <header class="page-header">
        <div>
          <h1 class="page-title">${S.esc(T('발행 관리', 'Issuance'))}</h1>
          <p class="page-sub">${S.esc(T('권종과 수량을 정해 번호 묶음을 신청합니다. 두 사람이 승인해야 번호가 만들어집니다.', 'Request a number batch by distributor and value. Two people must complete the request and approval.'))}</p>
        </div>
      </header>

      <section class="panel" aria-labelledby="issue-form-h">
        <div class="panel-header">
          <div>
            <h2 class="panel-title" id="issue-form-h">${S.esc(T('번호 묶음 만들기 신청', 'Request a new number batch'))}</h2>
            <p class="panel-desc">${S.esc(T('신청한 사람은 자기 신청을 승인할 수 없습니다. 등록 코드는 이 화면에도 보이지 않습니다.', 'The requester cannot approve their own batch. Registration codes are never visible here.'))}</p>
          </div>
        </div>
        ${switchPrompt(L.REQUESTERS.issue, '번호 묶음 신청은 발행 담당이나 최고 관리자가 할 수 있습니다.', 'Issuance staff or a Super admin can request a new batch.')}
        <form id="form-issue">
          <div class="form-grid cols-4">
            <div class="field">
              <label for="issue-dist">${S.esc(T('어느 총판의 카드인가요', 'Distributor'))}</label>
              <select id="issue-dist" class="select">
                ${Object.keys(L.DISTS).map((d) => `<option value="${d}" ${f.dist === d ? 'selected' : ''}>${S.esc(S.distName(L, d, state.lang))}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="issue-usd">${S.esc(T('권종', 'Denomination'))}</label>
              <select id="issue-usd" class="select">
                ${L.USDS.map((u) => `<option value="${u}" ${Number(f.usd) === u ? 'selected' : ''}>$${S.fmtNum(u)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="issue-qty">${S.esc(T('판매용 수량 (장)', 'Sale quantity'))}</label>
              <input id="issue-qty" type="number" min="1" max="1000" class="input" value="${S.esc(f.qty)}" required>
            </div>
            <div class="field">
              <label for="issue-samples">${S.esc(T('긁어 볼 견본 장수', 'Test scratch samples'))}</label>
              <input id="issue-samples" type="number" min="0" max="10" class="input" value="${S.esc(f.samples)}" required>
            </div>
          </div>

          <div class="notice notice-brand" style="margin-top:16px;">
            <p class="notice-title">${S.esc(T('이렇게 만들어집니다 (미리 보기)', 'Batch preview'))}</p>
            <p>
              <strong>${S.esc(S.batchLabel(previewBatch, state.lang))}</strong> ·
              ${S.esc(T(`총 ${S.fmtNum(totalCards)}장 (판매용 ${S.fmtNum(f.qty)}장 + 검수 견본 ${S.fmtNum(f.samples)}장)`, `${S.fmtNum(totalCards)} cards total (${S.fmtNum(f.qty)} sale + ${S.fmtNum(f.samples)} samples)`))} ·
              ${S.esc(T(`판매 액면가 합계 ${S.fmtMoney((Number(f.qty) || 0) * Number(f.usd) * 100)}`, `Sale face value ${S.fmtMoney((Number(f.qty) || 0) * Number(f.usd) * 100)}`))}
            </p>
            <p class="mono" style="font-size:15px;">${S.esc(firstSer)} ~ ${S.esc(lastSer)}</p>
          </div>

          <div class="form-actions">
            <button type="submit" class="btn btn-primary" ${canRequest ? '' : ''}>${S.esc(T('승인 요청 보내기', 'Submit batch request'))}</button>
          </div>
          ${renderFeedback('issue-form')}
        </form>
      </section>

      <section class="panel" aria-labelledby="issue-pending-h">
        <div class="panel-header">
          <div>
            <h2 class="panel-title" id="issue-pending-h">${S.esc(T(`승인을 기다리는 번호 묶음 (${pendingIssue.length})`, `Batch requests awaiting approval (${pendingIssue.length})`))}</h2>
            <p class="panel-desc">${S.esc(T('다른 발행 담당이나 최고 관리자로 전환해 승인하면 장부에 번호가 만들어집니다.', 'Switch to another Issuance person or Super admin to approve and generate the serial numbers.'))}</p>
          </div>
        </div>
        ${pendingIssue.length
          ? `<div class="req-list">${pendingIssue.map(renderRequestCard).join('')}</div>`
          : `<div class="empty-state">${S.esc(T('승인을 기다리는 발행 신청이 없습니다.', 'No pending batch requests.'))}</div>`}
      </section>

      <section class="panel" aria-labelledby="issue-batches-h">
        <div class="panel-header">
          <div>
            <h2 class="panel-title" id="issue-batches-h">${S.esc(T(`묶음 목록 (${batches.length})`, `Issued batches (${batches.length})`))}</h2>
            <p class="panel-desc">${S.esc(T('묶음별 수량과 현재 상태별 장수입니다. "만들어짐" 상태의 묶음은 여기서 인쇄소에 보낼 수 있습니다.', 'Counts by current state per batch. Batches in "Created" state can be sent to print here.'))}</p>
          </div>
        </div>
        ${renderFeedback('issue-print')}
        <table class="data-table">
          <thead>
            <tr>
              <th>${S.esc(T('묶음', 'Batch'))}</th>
              <th class="num-col">${S.esc(T('수량', 'Qty'))}</th>
              <th class="num-col">${S.esc(T('판매 액면가', 'Face value'))}</th>
              <th>${S.esc(T('현재 상태별 장수', 'Counts by state'))}</th>
              <th>${S.esc(T('만든 때', 'Approved at'))}</th>
              <th>${S.esc(T('다음 단계', 'Action'))}</th>
            </tr>
          </thead>
          <tbody>
            ${batches.map((b) => {
              const cnt = L.counts((c) => c.batch === b.id);
              const stateSummary = L.STATES.filter((st) => cnt[st] > 0)
                .map((st) => `${S.stateLabel(st, state.lang)} ${S.fmtNum(cnt[st])}`)
                .join(' · ');
              const isCreated = cnt.created === b.total;
              const isPrinting = cnt.printing > 0;
              return `
                <tr>
                  <td data-label="${S.esc(T('묶음', 'Batch'))}">
                    <div><strong>${S.esc(S.batchLabel(b.id, state.lang))}</strong></div>
                    <div class="mono" style="font-size:15px;color:var(--ink-muted);">${rangeLinkBtn(b.id, 1, b.total, b.id)}</div>
                  </td>
                  <td data-label="${S.esc(T('수량', 'Qty'))}" class="num-col">
                    ${S.esc(S.fmtCards(b.total, state.lang))}
                    ${b.samples ? `<div style="font-size:15px;color:var(--ink-muted);">${S.esc(T(`견본 ${b.samples}장`, `${b.samples} samples`))}</div>` : ''}
                  </td>
                  <td data-label="${S.esc(T('판매 액면가', 'Face value'))}" class="num-col">${S.esc(S.fmtMoney(b.qty * b.usd * 100))}</td>
                  <td data-label="${S.esc(T('현재 상태별 장수', 'Counts by state'))}">${S.esc(stateSummary)}</td>
                  <td data-label="${S.esc(T('만든 때', 'Approved at'))}" class="num">${S.esc(S.fmtDateTime(b.ts, state.lang))}</td>
                  <td data-label="${S.esc(T('다음 단계', 'Action'))}">
                    ${isCreated && L.requests('pending').some((q) => q.kind === 'print' && q.data.batch === b.id)
                      ? `<button type="button" class="btn btn-secondary btn-sm" data-goto-menu="vendors">${S.esc(T('발주 승인 기다림', 'Print approval pending'))}</button>`
                      : isCreated
                      ? `<button type="button" class="btn btn-primary btn-sm" data-send-print="${S.esc(b.id)}">${S.esc(T('인쇄 발주 신청', 'Request print'))}</button>`
                      : isPrinting
                        ? `<button type="button" class="btn btn-secondary btn-sm" data-goto-menu="vendors">${S.esc(T('납품 검수하기', 'Receive print'))}</button>`
                        : rangeLinkBtn(b.id, 1, Math.min(b.total, 20), T('번호 보기', 'Inspect'))}
                  </td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>
      </section>

      <section class="panel" aria-labelledby="issue-online-h">
        <div class="panel-header">
          <div>
            <h2 class="panel-title" id="issue-online-h">${S.esc(T(`온라인 발급 카드 (${onlineCards.length})`, `Online issued cards (${onlineCards.length})`))}</h2>
            <p class="panel-desc">${S.esc(T('온라인 결제가 확인되면 인쇄와 창고 단계를 거치지 않고 바로 번호를 만들며 켭니다.', 'Online cards are issued and switched on immediately when payment is confirmed, bypassing print and stock.'))}</p>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" data-goto-menu="online">${S.esc(T('온라인 판매 관리로 이동', 'Open Online sales'))}</button>
        </div>
        <p style="margin:0;font-size:16px;">
          ${S.esc(T(
            `켜짐 ${S.fmtCards(onlineCards.filter((c) => c.state === 'active').length, 'ko')} · 등록됨 ${S.fmtCards(onlineCards.filter((c) => c.state === 'registered').length, 'ko')} · 다 씀 ${S.fmtCards(onlineCards.filter((c) => c.state === 'spent').length, 'ko')} · 폐기 ${S.fmtCards(onlineCards.filter((c) => c.state === 'void').length, 'ko')}`,
            `Active: ${onlineCards.filter((c) => c.state === 'active').length} · Registered: ${onlineCards.filter((c) => c.state === 'registered').length} · Fully spent: ${onlineCards.filter((c) => c.state === 'spent').length} · Void: ${onlineCards.filter((c) => c.state === 'void').length}`
          ))}
        </p>
      </section>
    `;
  }

  /* ---------- 3. Serials (일련번호 관리 — SIGNATURE PAGE) ---------- */
  function describeCardLocation(c) {
    if (c.state === 'created') return T('본사 발행 대기 (번호만 생성됨)', 'HQ issuance (serial only)');
    if (c.state === 'printing') return S.vendorName(L, 'print', state.lang);
    if (c.state === 'hq') return c.transit ? T(`배송 중 → ${S.distName(L, c.dist, state.lang)}`, `In transit to ${S.distName(L, c.dist, state.lang)}`) : T('본사 창고', 'HQ warehouse');
    if (c.state === 'distributor') return T(`${S.distName(L, c.dist, state.lang)} 창고`, `${S.distName(L, c.dist, state.lang)} warehouse`);
    if (c.state === 'dealer') return `${S.dealerName(L, c.dealer, state.lang)} (${c.dealer})`;
    if (c.state === 'active') return c.online ? T('온라인 발급 · 등록 대기', 'Online issued · awaiting registration') : T(`${S.dealerName(L, c.dealer, state.lang)}에서 판매됨 · 등록 대기`, `Sold at ${S.dealerName(L, c.dealer, state.lang)} · awaiting registration`);
    if (c.state === 'registered' || c.state === 'spent') return T(`지갑 ${c.wallet}`, `Wallet ${c.wallet}`);
    if (c.state === 'hold') return T(`일시 멈춤 (이전 상태: ${S.stateLabel(c.prev, state.lang)})`, `On hold (was: ${S.stateLabel(c.prev, state.lang)})`);
    if (c.state === 'void') return c.sample ? T('검수 견본 폐기', 'Voided test scratch sample') : T('폐기 완료 (되살릴 수 없음)', 'Permanently voided');
    return '-';
  }

  function describeHistoryStep(c, h) {
    const ko = state.lang !== 'en';
    const valCents = c.usd * 100;
    const who = S.actorName(L, h.by, state.lang);
    switch (h.as) {
      case 'created':
        return {
          title: ko ? '번호 묶음 생성 (2인 승인 완료)' : 'Serial created (two-person approved)',
          where: ko ? '본사 발행 장부' : 'HQ issuance ledger',
          money: '',
          who,
        };
      case 'printing':
        return {
          title: ko ? '인쇄소에 번호 파일 전달 · 인쇄 시작' : 'Sent to printer',
          where: S.vendorName(L, h.vendor || 'print', state.lang),
          money: '',
          who,
        };
      case 'hq':
        return {
          title: ko ? '납품 검수 통과 · 본사 창고 입고' : 'Passed inspection · Entered HQ warehouse',
          where: ko ? '본사 창고' : 'HQ warehouse',
          money: '',
          who,
        };
      case 'shipped':
        return {
          title: ko ? `총판으로 출고 (송장 ${h.id || '-'})` : `Shipped to distributor (Waybill ${h.id || '-'})`,
          where: `${S.vendorName(L, h.vendor || 'ship', state.lang)} → ${S.distName(L, h.dist || c.dist, state.lang)}`,
          money: '',
          who,
        };
      case 'distributor':
        return {
          title: ko ? '총판 입고 수량 확인 완료' : 'Distributor confirmed receipt',
          where: S.distName(L, c.dist, state.lang),
          money: '',
          who,
        };
      case 'dealer':
        return {
          title: ko ? '가게 · 대리점에 카드 넘김' : 'Handed over to shop',
          where: `${S.dealerName(L, h.dealer || c.dealer, state.lang)} (${h.dealer || c.dealer})`,
          money: '',
          who,
        };
      case 'active':
        if (c.online) {
          return {
            title: ko ? `온라인 결제 확인 · 카드 발급 및 켜짐 (주문 ${h.id || ''})` : `Online payment confirmed · Card issued & active (${h.id || ''})`,
            where: ko ? '온라인 판매' : 'Online store',
            money: ko ? `고객 보관금 +${S.fmtMoney(valCents)}` : `Customer custody +${S.fmtMoney(valCents)}`,
            who,
          };
        }
        return {
          title: ko
            ? `카드가 켜짐${h.manual ? ' (번호 손으로 입력)' : ' (띠지 바코드 스캔)'}`
            : `Card switched on${h.manual ? ' (Manual number entry)' : ' (Band barcode scan)'}`,
          where: h.dealer ? `${S.dealerName(L, h.dealer, state.lang)} (${h.dealer})` : S.distName(L, c.dist, state.lang),
          money: ko
            ? `${c.dist} 예치금 -${S.fmtMoney(valCents)} → 고객 보관금 +${S.fmtMoney(valCents)}`
            : `${c.dist} deposit -${S.fmtMoney(valCents)} → Customer custody +${S.fmtMoney(valCents)}`,
          who,
        };
      case 'undone':
        return {
          title: ko ? '당일 켜기 되돌림 (대리점 재고 복귀)' : 'Same-day activation undone (returned to shop stock)',
          where: c.dealer ? S.dealerName(L, c.dealer, state.lang) : S.distName(L, c.dist, state.lang),
          money: ko
            ? `고객 보관금 -${S.fmtMoney(valCents)} → ${c.dist} 예치금 +${S.fmtMoney(valCents)}`
            : `Customer custody -${S.fmtMoney(valCents)} → ${c.dist} deposit +${S.fmtMoney(valCents)}`,
          who,
        };
      case 'registered':
        return {
          title: ko ? `받는 사람 지갑에 등록 (${S.fmtCredits(valCents, 'ko')})` : `Registered to recipient wallet (${S.fmtCredits(valCents, 'en')})`,
          where: `${ko ? '크레딧 지갑' : 'Credit Wallet'} ${h.wallet}`,
          money: ko ? `보관금 유지 (${S.fmtMoney(valCents)})` : `Held in custody (${S.fmtMoney(valCents)})`,
          who,
        };
      case 'spend': {
        const fee = Math.round(h.cents * (L.PLATFORMS[h.platform] ? L.PLATFORMS[h.platform].feeBp : 1000) / 10000);
        const payable = h.cents - fee;
        return {
          title: ko ? `${S.platformName(L, h.platform, 'ko')}에서 크레딧 사용` : `Spent credits on ${S.platformName(L, h.platform, 'en')}`,
          where: S.platformName(L, h.platform, state.lang),
          money: ko
            ? `고객 보관금 -${S.fmtMoney(h.cents)} → 정산 대기금 +${S.fmtMoney(h.cents)} (가맹 ${S.fmtMoney(payable)} · 수수료 ${S.fmtMoney(fee)})`
            : `Custody -${S.fmtMoney(h.cents)} → Pending settlement +${S.fmtMoney(h.cents)} (Platform ${S.fmtMoney(payable)} · Fee ${S.fmtMoney(fee)})`,
          who,
        };
      }
      case 'spent':
        return {
          title: ko ? '잔액 0원 · 다 씀 처리 (자동)' : 'Balance reached $0 · Marked fully spent (auto)',
          where: ko ? '자동 장부 규칙' : 'Automatic ledger rule',
          money: '',
          who,
        };
      case 'hold':
        return {
          title: ko ? `일시 멈춤 (${S.reasonLabel(h.reason, 'ko')})` : `Placed on hold (${S.reasonLabel(h.reason, 'en')})`,
          where: ko ? '본사 · 총판 안전 조치' : 'Safety hold',
          money: '',
          who,
        };
      case 'released':
        return {
          title: ko ? '일시 멈춤 해제 (2인 승인 완료)' : 'Hold released (two-person approved)',
          where: ko ? '본사 장부' : 'HQ ledger',
          money: '',
          who,
        };
      case 'void':
        return {
          title: ko ? '폐기 처리 완료' : 'Permanently voided',
          where: ko ? '본사 장부' : 'HQ ledger',
          money: '',
          who,
        };
      default:
        return { title: h.as || h.type, where: '-', money: '', who };
    }
  }

  function renderSerials() {
    const batches = L.batches();
    // Sample quick-pick cards for partners
    const hero100 = L.heroSerial(100);
    const heldCard = L.cards((c) => c.state === 'hold')[0];
    const spentCard = L.cards((c) => c.state === 'spent')[0];
    const onlineCard = L.cards((c) => c.online)[0];
    const quickPicks = [
      { serial: hero100, label: T('$100 대표 시연 카드', '$100 demo card') },
      { serial: L.heroSerial(10), label: T('$10 대표 카드', '$10 demo card') },
      { serial: L.heroSerial(1000), label: T('$1,000 대표 카드', '$1,000 demo card') },
      ...(heldCard ? [{ serial: heldCard.serial, label: T('일시 멈춤 카드', 'Held card') }] : []),
      ...(spentCard ? [{ serial: spentCard.serial, label: T('다 쓴 카드', 'Fully spent card') }] : []),
      ...(onlineCard ? [{ serial: onlineCard.serial, label: T('온라인 카드', 'Online card') }] : []),
    ];

    let card = null;
    let lookupErr = state.serialError;
    if (!lookupErr && state.serial) {
      try {
        card = L.card(state.serial);
      } catch (e) {
        lookupErr = e;
      }
    }

    let rangeResultsHtml = '';
    if (state.rangeBatch) {
      const b = batches.find((x) => x.id === state.rangeBatch);
      const from = Math.max(1, Number(state.rangeFrom) || 1);
      const to = b ? Math.min(b.total, Math.max(from, Number(state.rangeTo) || from)) : from;
      const list = [];
      if (b) {
        for (let i = from; i <= Math.min(to, from + 99); i += 1) {
          const c = L.cards((x) => x.serial === L.serialOf(b.id, i))[0];
          if (c) list.push(c);
        }
      }
      rangeResultsHtml = `
        <section class="panel" aria-labelledby="range-res-h">
          <div class="panel-header">
            <div>
              <h2 class="panel-title" id="range-res-h">${S.esc(T(`범위 조회 결과: ${state.rangeBatch} (${from}번 ~ ${to}번)`, `Range results: ${state.rangeBatch} (#${from} to #${to})`))}</h2>
              <p class="panel-desc">${S.esc(T(`총 ${S.fmtCards(list.length, 'ko')} 표시 (한 번에 최대 100장). 일련번호를 누르면 상세 이력이 열립니다.`, `Showing ${S.fmtCards(list.length, 'en')} (up to 100 at once). Click any serial to open its full history.`))}</p>
            </div>
          </div>
          ${list.length ? `
            <table class="data-table">
              <thead>
                <tr>
                  <th>${S.esc(T('일련번호', 'Serial'))}</th>
                  <th>${S.esc(T('상태', 'State'))}</th>
                  <th>${S.esc(T('현재 위치', 'Location'))}</th>
                  <th class="num-col">${S.esc(T('액면가', 'Value'))}</th>
                  <th class="num-col">${S.esc(T('남은 잔액', 'Remaining'))}</th>
                </tr>
              </thead>
              <tbody>
                ${list.map((c) => {
                  const rem = c.activatedAt !== null && c.state !== 'void' ? c.usd * 100 - c.spent : 0;
                  return `
                    <tr>
                      <td data-label="${S.esc(T('일련번호', 'Serial'))}">${serialLinkBtn(c.serial)}</td>
                      <td data-label="${S.esc(T('상태', 'State'))}">${S.stateTag(c.state, state.lang)}</td>
                      <td data-label="${S.esc(T('현재 위치', 'Location'))}">${S.esc(describeCardLocation(c))}</td>
                      <td data-label="${S.esc(T('액면가', 'Value'))}" class="num-col">${S.esc(S.fmtMoney(c.usd * 100))}</td>
                      <td data-label="${S.esc(T('남은 잔액', 'Remaining'))}" class="num-col">${c.activatedAt !== null && c.state !== 'void' ? S.esc(S.fmtMoney(rem)) : '-'}</td>
                    </tr>`;
                }).join('')}
              </tbody>
            </table>` : `<div class="empty-state">${S.esc(T('해당 범위에 카드가 없습니다.', 'No cards found in this range.'))}</div>`}
        </section>`;
    }

    let dossierHtml = '';
    if (lookupErr) {
      dossierHtml = `
        <section class="notice notice-danger" role="alert">
          <p class="notice-title"><span aria-hidden="true">! </span>${S.esc(T('카드를 찾지 못했습니다', 'Card lookup failed'))}</p>
          <p class="mono">${S.esc(state.serialQuery)}</p>
          <p>${S.esc(S.describeHqError(L, lookupErr, state.lang))}</p>
        </section>`;
    } else if (card) {
      const valCents = card.usd * 100;
      const carries = card.activatedAt !== null && card.state !== 'void';
      const remaining = carries ? valCents - card.spent : 0;
      const roadOrder = card.online
        ? ['active', 'registered', 'spent']
        : ['created', 'printing', 'hq', 'distributor', 'dealer', 'active', 'registered', 'spent'];
      const curIdx = roadOrder.indexOf(card.state);
      const prevIdx = card.prev ? roadOrder.indexOf(card.prev) : -1;
      const effectiveIdx = curIdx >= 0 ? curIdx : prevIdx;
      const histGrew = state.prevSerialHistLen > 0 && card.history.length > state.prevSerialHistLen;
      state.prevSerialHistLen = card.history.length;

      dossierHtml = `
        <section class="panel" aria-labelledby="dossier-h">
          <div class="card-dossier">
            <div class="dossier-visual">
              <img class="dossier-card-img" src="../assets/card-${card.usd}.webp" alt="SceneDeal $${card.usd} Credit Gift Card" width="1011" height="638">
              <dl class="fact-grid">
                <div class="fact-item">
                  <dt>${S.esc(T('현재 위치', 'Current location'))}</dt>
                  <dd>${S.esc(describeCardLocation(card))}</dd>
                </div>
                <div class="fact-item">
                  <dt>${S.esc(T('권종 · 크레딧', 'Face value'))}</dt>
                  <dd class="num">${S.esc(S.fmtMoney(valCents))} (${S.esc(S.fmtCredits(valCents, state.lang))})</dd>
                </div>
                <div class="fact-item">
                  <dt>${S.esc(T('남은 잔액 / 사용액', 'Remaining / Spent'))}</dt>
                  <dd class="num">${carries ? `${S.esc(S.fmtMoney(remaining))} / ${S.esc(S.fmtMoney(card.spent))}` : T('값 없음 (미활성)', 'No value (inactive)')}</dd>
                </div>
                <div class="fact-item">
                  <dt>${S.esc(T('묶음 · 총판', 'Batch · Distributor'))}</dt>
                  <dd>${S.esc(card.batch)} · ${S.esc(card.dist)}</dd>
                </div>
                <div class="fact-item">
                  <dt>${S.esc(T('발급 방식', 'Channel'))}</dt>
                  <dd>${S.esc(card.online ? T('온라인 즉시 발급', 'Online instant') : T('실물 인쇄 카드', 'Physical printed card'))}</dd>
                </div>
                <div class="fact-item">
                  <dt>${S.esc(T('등록 코드', 'Registration code'))}</dt>
                  <dd>${S.esc(T('지문 값만 보관 (열람 불가)', 'Hash only (never visible)'))}</dd>
                </div>
              </dl>
              <button type="button" class="btn btn-secondary btn-sm" id="btn-toggle-serial-barcode">
                ${S.esc(state.showBarcodeOnSerial ? T('띠지 바코드 접기', 'Hide band barcode') : T('띠지 바코드 보기 (Code 128)', 'Show band barcode (Code 128)'))}
              </button>
              ${state.showBarcodeOnSerial ? `
                <div class="barcode-box">
                  ${S.renderCode128SVG(card.serial, { height: 50, ariaLabel: `Code 128 barcode ${card.serial}` })}
                  <span class="barcode-text">${S.esc(card.serial)}</span>
                </div>` : ''}
            </div>

            <div class="dossier-facts">
              <div class="row-wrap" style="justify-content:space-between;">
                <h2 class="dossier-serial" id="dossier-h">${S.esc(card.serial)}</h2>
                ${S.stateTag(card.state, state.lang, card.transit ? T('배송 중', 'In transit') : '')}
              </div>


              <div>
                <div class="road-steps">
                  ${roadOrder.map((st, idx) => {
                    let cls = 'road-step';
                    if (card.state === st) cls += ' is-current';
                    else if (effectiveIdx > idx) cls += ' is-done';
                    return `${idx > 0 ? '<span class="road-arrow" aria-hidden="true">→</span>' : ''}<span class="${cls}">${S.esc(S.stateLabel(st, state.lang))}</span>`;
                  }).join('')}
                  ${card.state === 'hold' ? `<span class="road-arrow" aria-hidden="true">→</span><span class="road-step is-warn">${S.esc(S.stateLabel('hold', state.lang))}</span>` : ''}
                  ${card.state === 'void' ? `<span class="road-arrow" aria-hidden="true">→</span><span class="road-step is-danger">${S.esc(S.stateLabel('void', state.lang))}</span>` : ''}
                </div>
              </div>

              <div class="row-wrap">
                ${card.dealer === 'H00-S1' && card.state === 'dealer' ? `
                  <a class="btn btn-primary btn-sm" href="${S.esc(S.shopHref('H00-S1', card.usd, state.lang))}" target="_blank" rel="noopener">
                    ${S.esc(T('가게 판매 화면에서 켜기', 'Switch on at shop counter'))}
                  </a>` : ''}
                ${card.serial === L.heroSerial(card.usd) && (card.state === 'active' || card.state === 'registered') ? `
                  <a class="btn btn-subtle btn-sm" href="${S.esc(S.flowTapHref(card.usd, state.lang))}" target="_blank" rel="noopener">
                    ${S.esc(T('받는 사람 휴대폰에서 보기', 'View on recipient phone'))}
                  </a>` : ''}
                ${card.state === 'hold' ? `
                  <button type="button" class="btn btn-secondary btn-sm" data-goto-menu="stock">
                    ${S.esc(T('재고 관리에서 멈춤 풀기 · 폐기 신청', 'Release or void in Inventory'))}
                  </button>` : ''}
              </div>
              <h3 class="dossier-road-h">${S.esc(T(`지나온 길 · 최근 기록부터`, `The road so far · newest first`))}</h3>
          <ol class="timeline">
            ${card.history.map((h, idx) => [h, idx]).reverse().map(([h, idx]) => {
              const d = describeHistoryStep(card, h);
              const isLatestNew = histGrew && idx === card.history.length - 1;
              return `
                <li class="timeline-item${isLatestNew ? ' row-new' : ''}">
                  <div class="timeline-top">
                    <span class="timeline-desc">${S.esc(d.title)}</span>
                    <span class="timeline-time">${S.esc(S.fmtDateTime(h.ts, state.lang))}</span>
                  </div>
                  <div class="timeline-meta">
                    <span><strong>${S.esc(T('누가', 'Who'))}:</strong> ${S.esc(d.who)}</span>
                    <span><strong>${S.esc(T('어디서', 'Where'))}:</strong> ${S.esc(d.where)}</span>
                    ${h.manual ? `<span class="tag tag-warn"><span aria-hidden="true">!</span>${S.esc(T('손으로 입력', 'Manual entry'))}</span>` : ''}
                  </div>
                  ${d.money ? `<div class="timeline-money">${S.esc(d.money)}</div>` : ''}
                </li>`;
            }).join('')}
          </ol>
            </div>
          </div>
        </section>`;
    }

    return `
      <header class="page-header">
        <div>
          <h1 class="page-title">${S.esc(T('일련번호 관리', 'Serial lookup'))}</h1>
          <p class="page-sub">${S.esc(T('카드가 지금 어디에 있고 어떤 길을 지나왔는지 봅니다. 읽기 전용이며, 장부의 기록은 고치거나 지우지 않습니다.', 'See where a card is and the road it travelled. Read-only: ledger records are never edited or deleted.'))}</p>
        </div>
      </header>

      <section class="panel panel-search" aria-labelledby="serial-search-h">
        <h2 class="sr-only" id="serial-search-h">${S.esc(T('일련번호 하나 찾기', 'Look up a single card'))}</h2>
        <form id="form-serial-search" class="serial-search-row">
          <label for="serial-search-input" class="sr-only">${S.esc(T('일련번호', 'Serial number'))}</label>
          <input
            id="serial-search-input"
            class="input"
            type="text"
            autocomplete="off"
            spellcheck="false"
            value="${S.esc(state.serialQuery)}"
            placeholder="CG-26-H00-0100-01-000001-4"
          >
          <button type="submit" class="btn btn-primary">${S.esc(T('조회', 'Look up'))}</button>
        </form>
        <div class="quick-picks" aria-label="${S.esc(T('빠른 선택', 'Quick picks'))}">
          ${quickPicks.map((p) => `
            <button type="button" class="quick-pick-btn${card && card.serial === p.serial ? ' is-active' : ''}" data-open-serial="${S.esc(p.serial)}">
              ${S.esc(p.label)}
            </button>`).join('')}
        </div>
      </section>

      ${dossierHtml}
      <section class="panel">
        <details style="" ${state.rangeBatch ? 'open' : ''}>
          <summary style="font-size:16px;font-weight:700;cursor:pointer;min-height:44px;display:flex;align-items:center;">
            ${S.esc(T('묶음 번호 범위로 찾기', 'Search by batch range'))}
          </summary>
          <form id="form-range-search" style="margin-top:12px;">
            <div class="form-grid cols-3">
              <div class="field">
                <label for="range-batch">${S.esc(T('묶음', 'Batch'))}</label>
                <select id="range-batch" class="select">
                  ${batches.map((b) => `<option value="${b.id}" ${(state.rangeBatch || batches[0]?.id) === b.id ? 'selected' : ''}>${S.esc(S.batchLabel(b.id, state.lang))} (${b.total})</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label for="range-from">${S.esc(T('시작 순번', 'From #'))}</label>
                <input id="range-from" type="number" min="1" class="input" value="${S.esc(state.rangeFrom)}">
              </div>
              <div class="field">
                <label for="range-to">${S.esc(T('끝 순번', 'To #'))}</label>
                <input id="range-to" type="number" min="1" class="input" value="${S.esc(state.rangeTo)}">
              </div>
            </div>
            <div class="form-actions">
              <button type="submit" class="btn btn-secondary">${S.esc(T('범위 조회', 'Search range'))}</button>
            </div>
          </form>
        </details>
      </section>
      ${rangeResultsHtml}
    `;
  }

  /* ---------- 4. Barcodes (바코드 관리) ---------- */
  function renderBarcodes() {
    const batches = L.batches();
    const chosenBatchId = state.barcodeBatch && batches.some((b) => b.id === state.barcodeBatch)
      ? state.barcodeBatch
      : (batches[0] ? batches[0].id : '');
    const chosenBatch = batches.find((b) => b.id === chosenBatchId);
    const startSeq = Math.max(1, Math.min(chosenBatch ? chosenBatch.total : 1, Number(state.barcodeStart) || 1));
    const pageSize = 12;
    const endSeq = chosenBatch ? Math.min(chosenBatch.total, startSeq + pageSize - 1) : 0;
    const barcodeSerials = [];
    for (let i = startSeq; i <= endSeq; i += 1) {
      barcodeSerials.push(L.serialOf(chosenBatch.id, i));
    }

    const scanEvents = L.log().filter((e) => e.type === 'activate' || e.type === 'undo').filter((e) => {
      if (state.barcodeFilter === 'manual' && !e.manual) return false;
      if (state.barcodeShop !== 'all' && e.dealer !== state.barcodeShop) return false;
      return true;
    });
    const manualCount = L.log().filter((e) => e.type === 'activate' && e.manual).length;

    return `
      <header class="page-header">
        <div>
          <h1 class="page-title">${S.esc(T('바코드 관리', 'Barcodes'))}</h1>
          <p class="page-sub">${S.esc(T('띠지 안쪽에 넣는 판매 바코드(Code 128)를 확인하고, 가게에서 찍힌 기록을 봅니다.', 'Generate band sales barcodes (Code 128) and inspect counter scan records.'))}</p>
        </div>
      </header>

      <div class="notice notice-brand">
        <p>${S.esc(T('규칙: 바코드에는 겉으로 보이는 일련번호만 들어갑니다. 등록 코드는 바코드에 넣지 않습니다.', 'Rule: Band barcodes contain only the public serial number. Registration codes are never encoded in barcodes.'))}</p>
      </div>

      <section class="panel" aria-labelledby="bc-gen-h">
        <div class="panel-header">
          <div>
            <h2 class="panel-title" id="bc-gen-h">${S.esc(T('띠지 바코드 보기', 'Band barcodes (Code 128)'))}</h2>
            <p class="panel-desc">${S.esc(T('묶음과 시작 번호를 고르면 한 번에 12장씩 바코드가 나옵니다.', 'Select a batch and starting sequence to view 12 scannable barcodes at a time.'))}</p>
          </div>
        </div>
        <form id="form-barcode" class="form-grid cols-3" style="margin-bottom:18px;">
          <div class="field">
            <label for="bc-batch">${S.esc(T('묶음', 'Batch'))}</label>
            <select id="bc-batch" class="select">
              ${batches.map((b) => `<option value="${b.id}" ${b.id === chosenBatchId ? 'selected' : ''}>${S.esc(S.batchLabel(b.id, state.lang))} (${b.total})</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="bc-start">${S.esc(T('몇 번째 카드부터', 'Starting card #'))}</label>
            <input id="bc-start" type="number" min="1" max="${chosenBatch ? chosenBatch.total : 1}" class="input" value="${startSeq}">
          </div>
          <div class="form-actions" style="margin-top:0;">
            <button type="submit" class="btn btn-primary">${S.esc(T('바코드 보기', 'Show barcodes'))}</button>
            ${chosenBatch && endSeq < chosenBatch.total ? `<button type="button" class="btn btn-secondary" data-bc-start="${endSeq + 1}">${S.esc(T('다음 12장', 'Next 12'))}</button>` : ''}
          </div>
        </form>

        <div class="barcode-grid">
          ${barcodeSerials.map((ser) => `
            <div class="barcode-box">
              ${S.renderCode128SVG(ser, { height: 50, ariaLabel: `Code 128 barcode ${ser}` })}
              <div class="barcode-text">${serialLinkBtn(ser)}</div>
            </div>`).join('')}
        </div>
      </section>

      <section class="panel" aria-labelledby="bc-scans-h">
        <div class="panel-header">
          <div>
            <h2 class="panel-title" id="bc-scans-h">${S.esc(T(`바코드 찍힌 기록 (${scanEvents.length}건 · 손으로 입력 ${manualCount}건)`, `Scan & activation records (${scanEvents.length} shown · ${manualCount} manual)`))}</h2>
            <p class="panel-desc">${S.esc(T('바코드가 읽히지 않아 손으로 번호를 쳐서 켠 기록은 따로 표시합니다.', 'Activations entered by typing the serial manually are explicitly flagged.'))}</p>
          </div>
        </div>
        <div class="filter-bar">
          <label for="bc-filter-mode" class="sr-only">${S.esc(T('입력 방식 필터', 'Method filter'))}</label>
          <select id="bc-filter-mode" class="select">
            <option value="all" ${state.barcodeFilter === 'all' ? 'selected' : ''}>${S.esc(T('전체 방식', 'All methods'))}</option>
            <option value="manual" ${state.barcodeFilter === 'manual' ? 'selected' : ''}>${S.esc(T('손으로 입력만 보기', 'Manual entries only'))}</option>
          </select>
          <label for="bc-filter-shop" class="sr-only">${S.esc(T('가게 필터', 'Shop filter'))}</label>
          <select id="bc-filter-shop" class="select">
            <option value="all" ${state.barcodeShop === 'all' ? 'selected' : ''}>${S.esc(T('모든 가게', 'All shops'))}</option>
            ${Object.keys(L.DEALERS).map((id) => `<option value="${id}" ${state.barcodeShop === id ? 'selected' : ''}>${S.esc(S.dealerName(L, id, state.lang))} (${id})</option>`).join('')}
          </select>
        </div>
        ${scanEvents.length ? `
          <table class="data-table">
            <thead>
              <tr>
                <th>${S.esc(T('시각', 'Time'))}</th>
                <th>${S.esc(T('일련번호', 'Serial'))}</th>
                <th>${S.esc(T('가게', 'Shop'))}</th>
                <th>${S.esc(T('구분 · 방식', 'Action / Method'))}</th>
                <th>${S.esc(T('현재 상태', 'Current state'))}</th>
              </tr>
            </thead>
            <tbody>
              ${scanEvents.slice(0, 40).map((e) => {
                let c = null;
                try { c = L.card(e.serial); } catch (_) { c = null; }
                return `
                  <tr>
                    <td data-label="${S.esc(T('시각', 'Time'))}" class="num">${S.esc(S.fmtDateTime(e.ts, state.lang))}</td>
                    <td data-label="${S.esc(T('일련번호', 'Serial'))}">${serialLinkBtn(e.serial)}</td>
                    <td data-label="${S.esc(T('가게', 'Shop'))}">${S.esc(e.dealer ? S.dealerName(L, e.dealer, state.lang) : (c && c.dealer ? S.dealerName(L, c.dealer, state.lang) : '-'))}</td>
                    <td data-label="${S.esc(T('구분 · 방식', 'Action / Method'))}">
                      ${e.type === 'undo'
                        ? `<span class="tag tag-neutral">${S.esc(T('당일 되돌림', 'Undone'))}</span>`
                        : e.manual
                          ? `<span class="tag tag-warn"><span aria-hidden="true">!</span>${S.esc(T('손으로 입력', 'Manual entry'))}</span>`
                          : S.esc(T('바코드 스캔', 'Barcode scan'))}
                    </td>
                    <td data-label="${S.esc(T('현재 상태', 'Current state'))}">${c ? S.stateTag(c.state, state.lang) : '-'}</td>
                  </tr>`;
              }).join('')}
            </tbody>
          </table>` : `<div class="empty-state">${S.esc(T('조건에 맞는 기록이 없습니다.', 'No matching scan records.'))}</div>`}
      </section>
    `;
  }

  /* ---------- 5. Vendors (인쇄소 · 거래처 관리) ---------- */
  function renderVendors() {
    const batches = L.batches();
    const printAsked = L.requests('pending').filter((q) => q.kind === 'print').map((q) => q.data.batch);
    const createdBatches = batches.filter((b) => !printAsked.includes(b.id) && L.counts((c) => c.batch === b.id).created === b.total);
    const printingBatches = batches.filter((b) => L.counts((c) => c.batch === b.id).printing > 0);
    const receivedBatches = batches.filter((b) => b.receivedAt);

    const vendorKindLabel = (k) => ({
      print: T('인쇄소', 'Printer'),
      pack: T('포장 업체', 'Packaging'),
      ship: T('배송 업체', 'Courier'),
    }[k] || k);

    return `
      <header class="page-header">
        <div>
          <h1 class="page-title">${S.esc(T('인쇄소 · 거래처 관리', 'Vendors & Print'))}</h1>
          <p class="page-sub">${S.esc(T('인쇄소, 포장, 배송 거래처 현황과 인쇄 발주, 납품 검수 · 입고를 처리합니다.', 'Track vendors, send approved batches to print, and receive completed print runs with test scratch verification.'))}</p>
        </div>
      </header>

      <section class="panel" aria-labelledby="vendors-list-h">
        <div class="panel-header">
          <div>
            <h2 class="panel-title" id="vendors-list-h">${S.esc(T('등록된 거래처', 'Registered vendors'))}</h2>
            <p class="panel-desc">${S.esc(T('번호 파일은 암호화해 인쇄소에만 보내며, 인쇄 후 파일 삭제 확인서를 받습니다.', 'Serial files are sent encrypted to the printer only, with a deletion confirmation after printing.'))}</p>
          </div>
        </div>
        <table class="data-table">
          <thead>
            <tr>
              <th>${S.esc(T('거래처 이름', 'Vendor'))}</th>
              <th>${S.esc(T('구분', 'Type'))}</th>
              <th>${S.esc(T('상태', 'Status'))}</th>
              <th class="num-col">${S.esc(T('연결된 기록', 'Linked runs'))}</th>
            </tr>
          </thead>
          <tbody>
            ${Object.entries(L.VENDORS).map(([id, v]) => {
              const count = id === 'print'
                ? batches.filter((b) => b.printAt).length
                : id === 'ship'
                  ? L.shipments().length
                  : 0;
              return `
                <tr>
                  <td data-label="${S.esc(T('거래처 이름', 'Vendor'))}"><strong>${S.esc(v[state.lang])}</strong></td>
                  <td data-label="${S.esc(T('구분', 'Type'))}">${S.esc(vendorKindLabel(v.kind))}</td>
                  <td data-label="${S.esc(T('상태', 'Status'))}"><span class="tag tag-ok"><span aria-hidden="true">✓</span>${S.esc(T('거래 중', 'Active'))}</span></td>
                  <td data-label="${S.esc(T('연결된 기록', 'Linked runs'))}" class="num-col">${S.esc(T(`${count}건`, `${count}`))}</td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>
      </section>

      <div class="grid-2 grid-2-equal">
        <section class="panel" aria-labelledby="vendors-send-h">
          <div class="panel-header">
            <div>
              <h2 class="panel-title" id="vendors-send-h">${S.esc(T(`인쇄 발주 대기 (${createdBatches.length})`, `Ready to send to print (${createdBatches.length})`))}</h2>
              <p class="panel-desc">${S.esc(T('발주를 신청하면 다른 사람이 승인한 뒤 번호 파일이 인쇄소로 넘어갑니다.', 'Request a print order; the serial file goes to the printer once another person approves.'))}</p>
            </div>
          </div>
          ${switchPrompt(['issue', 'super'], '인쇄 발주는 발행 담당이나 최고 관리자가 신청할 수 있습니다.', 'Issuance or Super admin can request a print order.')}
          ${renderFeedback('vendor-print')}
          ${L.requests('pending').filter((q) => q.kind === 'print').map(renderRequestCard).join('')}
          ${createdBatches.length ? `
            <div class="stack-sm">
              ${createdBatches.map((b) => `
                <div class="req-card">
                  <p class="req-summary">${S.esc(S.batchLabel(b.id, state.lang))}</p>
                  <p class="req-meta">${S.esc(T(`총 ${S.fmtCards(b.total, 'ko')} (판매용 ${b.qty}장 + 견본 ${b.samples}장)`, `${S.fmtCards(b.total, 'en')} total (${b.qty} sale + ${b.samples} samples)`))}</p>
                  <div class="req-controls">
                    <button type="button" class="btn btn-primary btn-sm" data-send-print="${S.esc(b.id)}">${S.esc(T('인쇄 발주 신청', 'Request print'))}</button>
                  </div>
                </div>`).join('')}
            </div>` : `<div class="empty-state">${S.esc(T('인쇄 발주를 기다리는 묶음이 없습니다.', 'No batches waiting to be sent to print.'))}</div>`}
        </section>

        <section class="panel" aria-labelledby="vendors-recv-h">
          <div class="panel-header">
            <div>
              <h2 class="panel-title" id="vendors-recv-h">${S.esc(T(`납품 검수 · 입고 대기 (${printingBatches.length})`, `Awaiting delivery & inspection (${printingBatches.length})`))}</h2>
              <p class="panel-desc">${S.esc(T('실제 수량을 세고 정해진 견본을 긁어 확인합니다. 견본은 자동 폐기, 나머지는 본사 재고로 들어갑니다.', 'Count the delivered cards and scratch the test samples. Samples are voided; the rest enter HQ stock.'))}</p>
            </div>
          </div>
          ${switchPrompt(['logistics', 'super'], '납품 검수와 입고는 물류 담당이나 최고 관리자가 처리합니다.', 'Logistics or Super admin receives completed print runs.')}
          ${renderFeedback('vendor-receive')}
          ${printingBatches.length ? `
            <div class="stack-sm">
              ${printingBatches.map((b) => `
                <form class="req-card form-receive-batch" data-batch="${S.esc(b.id)}">
                  <p class="req-summary">${S.esc(S.batchLabel(b.id, state.lang))}</p>
                  <p class="req-meta">
                    ${S.esc(T(`발주 수량 ${S.fmtCards(b.total, 'ko')} · 긁어 볼 견본 ${S.fmtCards(b.samples, 'ko')} (폐기 기록) · 발주일 ${S.fmtDate(b.printAt, 'ko')}`, `Ordered ${S.fmtCards(b.total, 'en')} · ${S.fmtCards(b.samples, 'en')} test scratches (voided) · Ordered ${S.fmtDate(b.printAt, 'en')}`))}
                  </p>
                  <div class="req-controls">
                    <label for="recv-cnt-${S.esc(b.id)}" class="sr-only">${S.esc(T('받은 수량', 'Counted quantity'))}</label>
                    <input id="recv-cnt-${S.esc(b.id)}" type="number" min="0" class="input" value="${b.total}" required>
                    <button type="submit" class="btn btn-primary btn-sm">${S.esc(T('검수 완료 · 입고', 'Confirm inspection & receive'))}</button>
                  </div>
                </form>`).join('')}
            </div>` : `<div class="empty-state">${S.esc(T('현재 인쇄 중인 묶음이 없습니다.', 'No batches currently at the printer.'))}</div>`}
        </section>
      </div>

      <section class="panel" aria-labelledby="vendors-done-h">
        <div class="panel-header">
          <div>
            <h2 class="panel-title" id="vendors-done-h">${S.esc(T(`검수 · 입고 완료 내역 (${receivedBatches.length})`, `Received print runs (${receivedBatches.length})`))}</h2>
          </div>
        </div>
        <table class="data-table">
          <thead>
            <tr>
              <th>${S.esc(T('묶음', 'Batch'))}</th>
              <th>${S.esc(T('인쇄소', 'Printer'))}</th>
              <th class="num-col">${S.esc(T('전체 수량', 'Total'))}</th>
              <th class="num-col">${S.esc(T('견본 폐기', 'Scratched'))}</th>
              <th class="num-col">${S.esc(T('본사 입고', 'Entered HQ'))}</th>
              <th>${S.esc(T('입고일', 'Received'))}</th>
            </tr>
          </thead>
          <tbody>
            ${receivedBatches.map((b) => `
              <tr>
                <td data-label="${S.esc(T('묶음', 'Batch'))}">${rangeLinkBtn(b.id, 1, Math.min(b.total, 20), S.batchLabel(b.id, state.lang))}</td>
                <td data-label="${S.esc(T('인쇄소', 'Printer'))}">${S.esc(S.vendorName(L, b.vendor || 'print', state.lang))}</td>
                <td data-label="${S.esc(T('전체 수량', 'Total'))}" class="num-col">${S.esc(S.fmtCards(b.total, state.lang))}</td>
                <td data-label="${S.esc(T('견본 폐기', 'Scratched'))}" class="num-col">${S.esc(S.fmtCards(b.samples, state.lang))}</td>
                <td data-label="${S.esc(T('본사 입고', 'Entered HQ'))}" class="num-col">${S.esc(S.fmtCards(b.qty, state.lang))}</td>
                <td data-label="${S.esc(T('입고일', 'Received'))}" class="num">${S.esc(S.fmtDateTime(b.receivedAt, state.lang))}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      </section>
    `;
  }

  /* ---------- 6. Stock (재고 관리) ---------- */
  function renderStock() {
    const cards = L.cards();
    const hqAvail = cards.filter((c) => c.state === 'hq' && !c.transit);
    const inTransit = cards.filter((c) => c.transit);
    const heldCards = cards.filter((c) => c.state === 'hold');
    const hqRanges = S.contiguousRanges(hqAvail);
    const heldRanges = S.contiguousRanges(heldCards);

    // Place breakdown rows
    const places = [
      { name: T('본사 창고 (출고 가능)', 'HQ warehouse (available)'), list: hqAvail },
      { name: T('배송 중 (총판 확인 대기)', 'In transit (awaiting receipt)'), list: inTransit },
      ...Object.keys(L.DISTS).map((d) => ({
        name: `${S.distName(L, d, state.lang)} ${T('창고', 'warehouse')}`,
        list: cards.filter((c) => c.state === 'distributor' && c.dist === d),
      })),
      ...Object.keys(L.DEALERS).map((dl) => ({
        name: `${S.dealerName(L, dl, state.lang)} (${dl})`,
        list: cards.filter((c) => c.state === 'dealer' && c.dealer === dl),
      })),
      { name: T('일시 멈춤', 'On hold'), list: heldCards },
    ];

    const hqBatches = [...new Set(hqAvail.map((c) => c.batch))];
    const stBatch = state.stocktakeForm.batch && hqBatches.includes(state.stocktakeForm.batch)
      ? state.stocktakeForm.batch
      : (hqBatches[0] || '');
    const stExpected = stBatch ? hqAvail.filter((c) => c.batch === stBatch).length : 0;

    const pendingStockReqs = L.requests('pending').filter((q) => q.kind === 'release' || q.kind === 'void');

    return `
      <header class="page-header">
        <div>
          <h1 class="page-title">${S.esc(T('재고 관리', 'Inventory'))}</h1>
          <p class="page-sub">${S.esc(T('장소와 권종별 카드 장수를 확인하고, 본사 창고 실사와 일시 멈춤 · 해제 · 폐기를 신청합니다.', 'Track stock by location and value, record HQ stocktakes, and request hold releases or voids.'))}</p>
        </div>
      </header>

      <section class="panel" aria-labelledby="stock-matrix-h">
        <div class="panel-header">
          <div>
            <h2 class="panel-title" id="stock-matrix-h">${S.esc(T('장소 · 권종별 재고 현황', 'Stock by location & value'))}</h2>
          </div>
        </div>
        <table class="data-table">
          <thead>
            <tr>
              <th>${S.esc(T('장소', 'Location'))}</th>
              ${L.USDS.map((u) => `<th class="num-col">$${S.fmtNum(u)}</th>`).join('')}
              <th class="num-col">${S.esc(T('합계 (장)', 'Total cards'))}</th>
              <th class="num-col">${S.esc(T('액면가 합계', 'Total face value'))}</th>
            </tr>
          </thead>
          <tbody>
            ${places.map((p) => {
              const totalVal = p.list.reduce((s, c) => s + c.usd * 100, 0);
              return `
                <tr>
                  <td data-label="${S.esc(T('장소', 'Location'))}"><strong>${S.esc(p.name)}</strong></td>
                  ${L.USDS.map((u) => {
                    const n = p.list.filter((c) => c.usd === u).length;
                    return `<td data-label="$${S.fmtNum(u)}" class="num-col">${n ? S.fmtNum(n) : '-'}</td>`;
                  }).join('')}
                  <td data-label="${S.esc(T('합계 (장)', 'Total cards'))}" class="num-col"><strong>${S.esc(S.fmtCards(p.list.length, state.lang))}</strong></td>
                  <td data-label="${S.esc(T('액면가 합계', 'Total face value'))}" class="num-col">${S.esc(S.fmtMoney(totalVal))}</td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>
      </section>

      <div class="grid-2 grid-2-equal">
        <section class="panel" aria-labelledby="stocktake-h">
          <div class="panel-header">
            <div>
              <h2 class="panel-title" id="stocktake-h">${S.esc(T('본사 창고 실사 입력', 'HQ warehouse stocktake'))}</h2>
              <p class="panel-desc">${S.esc(T('센 수량이 장부와 다르면 해당 묶음의 본사 재고 범위가 즉시 일시 멈춤 처리됩니다.', 'If the counted quantity differs from the ledger, the entire HQ range is immediately placed on hold.'))}</p>
            </div>
          </div>
          ${switchPrompt(['logistics', 'super'], '실사 입력은 물류 담당이나 최고 관리자가 할 수 있습니다.', 'Logistics or Super admin records warehouse stocktakes.')}
          ${hqBatches.length ? `
            <form id="form-stocktake">
              <div class="form-grid">
                <div class="field">
                  <label for="st-batch">${S.esc(T('본사 재고 묶음', 'HQ batch'))}</label>
                  <select id="st-batch" class="select">
                    ${hqBatches.map((b) => {
                      const n = hqAvail.filter((c) => c.batch === b).length;
                      return `<option value="${b}" ${b === stBatch ? 'selected' : ''}>${S.esc(b)} (${S.fmtCards(n, state.lang)})</option>`;
                    }).join('')}
                  </select>
                </div>
                <div class="field">
                  <label for="st-count">${S.esc(T(`실제 센 장수 (장부 ${S.fmtNum(stExpected)}장)`, `Counted cards (ledger: ${S.fmtNum(stExpected)})`))}</label>
                  <input id="st-count" type="number" min="0" class="input" value="${S.esc(state.stocktakeForm.count !== '' ? state.stocktakeForm.count : stExpected)}" required>
                </div>
              </div>
              <div class="form-actions">
                <button type="submit" class="btn btn-primary">${S.esc(T('실사 결과 기록', 'Submit stocktake'))}</button>
              </div>
              ${renderFeedback('stocktake')}
            </form>` : `<div class="empty-state">${S.esc(T('현재 본사 창고에 실사할 재고가 없습니다.', 'No stock currently available in HQ warehouse.'))}</div>`}
        </section>

        <section class="panel" aria-labelledby="held-h">
          <div class="panel-header">
            <div>
              <h2 class="panel-title" id="held-h">${S.esc(T(`일시 멈춤 범위 (${heldCards.length}장)`, `Held ranges (${heldCards.length} cards)`))}</h2>
              <p class="panel-desc">${S.esc(T('멈춤 풀기나 폐기는 신청 후 다른 담당자가 승인해야 반영됩니다.', 'Releasing a hold or voiding cards requires two-person approval.'))}</p>
            </div>
          </div>
          ${switchPrompt(['logistics', 'super'], '멈춤 풀기와 폐기 신청은 물류 담당이나 최고 관리자가 합니다.', 'Logistics or Super admin requests release or void.')}
          ${renderFeedback('stock-action')}
          ${heldRanges.length ? `
            <div class="stack-sm">
              ${heldRanges.map((r) => `
                <div class="req-card">
                  <div class="req-card-head">
                    <strong>${rangeLinkBtn(r.batch, r.from, r.to, T(`${r.batch} · ${r.from}~${r.to}번`, `${r.batch} · #${r.from}-${r.to}`))}</strong>
                    <span class="tag tag-warn"><span aria-hidden="true">!</span>${S.esc(S.fmtCards(r.qty, state.lang))}</span>
                  </div>
                  <p class="req-meta">${S.esc(S.distName(L, r.dist, state.lang))} · $${S.fmtNum(r.usd)} (${S.esc(S.fmtMoney(r.qty * r.usd * 100))})</p>
                  <div class="req-controls">
                    <button type="button" class="btn btn-primary btn-sm" data-req-release="${S.esc(r.batch)}:${r.from}:${r.to}">${S.esc(T('멈춤 풀기 신청', 'Request release'))}</button>
                    <button type="button" class="btn btn-danger-outline btn-sm" data-req-void="${S.esc(r.batch)}:${r.from}:${r.to}">${S.esc(T('폐기 신청', 'Request void'))}</button>
                  </div>
                </div>`).join('')}
            </div>` : `<div class="empty-state">${S.esc(T('일시 멈춤 상태인 카드가 없습니다.', 'No cards are currently on hold.'))}</div>`}
        </section>
      </div>

      <section class="panel" aria-labelledby="stock-pending-h">
        <div class="panel-header">
          <div>
            <h2 class="panel-title" id="stock-pending-h">${S.esc(T(`승인을 기다리는 멈춤 해제 · 폐기 (${pendingStockReqs.length})`, `Pending release & void approvals (${pendingStockReqs.length})`))}</h2>
          </div>
        </div>
        ${pendingStockReqs.length
          ? `<div class="req-list">${pendingStockReqs.map(renderRequestCard).join('')}</div>`
          : `<div class="empty-state">${S.esc(T('승인을 기다리는 재고 처리 요청이 없습니다.', 'No pending release or void requests.'))}</div>`}
      </section>

      <section class="panel" aria-labelledby="hq-ranges-h">
        <div class="panel-header">
          <div>
            <h2 class="panel-title" id="hq-ranges-h">${S.esc(T('본사 창고 번호 범위 목록', 'Available HQ stock ranges'))}</h2>
          </div>
        </div>
        ${hqRanges.length ? `
          <table class="data-table">
            <thead>
              <tr>
                <th>${S.esc(T('묶음 · 범위', 'Batch & range'))}</th>
                <th>${S.esc(T('총판', 'Distributor'))}</th>
                <th class="num-col">${S.esc(T('수량', 'Qty'))}</th>
                <th class="num-col">${S.esc(T('액면가', 'Value'))}</th>
                <th>${S.esc(T('처리', 'Action'))}</th>
              </tr>
            </thead>
            <tbody>
              ${hqRanges.map((r) => `
                <tr>
                  <td data-label="${S.esc(T('묶음 · 범위', 'Batch & range'))}">${rangeLinkBtn(r.batch, r.from, r.to, `${r.batch} (${rangeText(r)})`)}</td>
                  <td data-label="${S.esc(T('총판', 'Distributor'))}">${S.esc(S.distName(L, r.dist, state.lang))}</td>
                  <td data-label="${S.esc(T('수량', 'Qty'))}" class="num-col">${S.esc(S.fmtCards(r.qty, state.lang))}</td>
                  <td data-label="${S.esc(T('액면가', 'Value'))}" class="num-col">${S.esc(S.fmtMoney(r.qty * r.usd * 100))}</td>
                  <td data-label="${S.esc(T('처리', 'Action'))}">
                    <button type="button" class="btn btn-danger-outline btn-sm" data-req-void="${S.esc(r.batch)}:${r.from}:${r.to}">${S.esc(T('폐기 신청', 'Request void'))}</button>
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>` : `<div class="empty-state">${S.esc(T('본사 창고에 출고 가능한 범위가 없습니다.', 'No available HQ stock ranges.'))}</div>`}
      </section>
    `;
  }

  /* ---------- 7. Shipping (출고 · 유통 관리) ---------- */
  function renderShipping() {
    const distOrders = L.distOrders();
    const shipments = L.shipments();
    const unconfirmed = shipments.filter((s) => !s.confirmedAt);
    const confirmed = shipments.filter((s) => s.confirmedAt);
    const bulkReqs = L.requests('pending').filter((q) => q.kind === 'bulk');
    const hqAvail = L.cards((c) => c.state === 'hq' && !c.transit);
    const hqRanges = S.contiguousRanges(hqAvail);

    const sf = state.shipForm;
    const activeRange = hqRanges.find((r) => r.batch === sf.batch) || hqRanges[0] || null;
    if (activeRange && !sf.batch) {
      sf.batch = activeRange.batch;
      sf.from = activeRange.from;
      sf.to = Math.min(activeRange.to, activeRange.from + 19);
    }

    return `
      <header class="page-header">
        <div>
          <h1 class="page-title">${S.esc(T('출고 · 유통 관리', 'Shipping & Distribution'))}</h1>
          <p class="page-sub">${S.esc(T('총판 주문을 보고 번호 범위를 출고합니다. 총판이 수량을 확인해야 총판 재고가 됩니다.', 'Fulfill distributor orders by shipping serial ranges. Stock moves to distributor only after they confirm receipt.'))}</p>
        </div>
      </header>

      <div class="grid-2 grid-2-equal">
        <section class="panel" aria-labelledby="dist-orders-h">
          <div class="panel-header">
            <div>
              <h2 class="panel-title" id="dist-orders-h">${S.esc(T(`총판 주문 (${distOrders.filter((o) => o.status === 'open').length}건 대기)`, `Distributor orders (${distOrders.filter((o) => o.status === 'open').length} open)`))}</h2>
              <p class="panel-desc">${S.esc(T('주문을 선택하면 오른쪽 출고 양식에 맞는 본사 재고 범위가 자동으로 채워집니다.', 'Select an order to prefill a matching HQ stock range in the shipment form.'))}</p>
            </div>
          </div>
          ${distOrders.length ? `
            <div class="stack-sm">
              ${distOrders.map((o) => {
                const match = hqRanges.find((r) => r.dist === o.dist && r.usd === o.usd && r.qty >= o.qty)
                  || hqRanges.find((r) => r.dist === o.dist && r.usd === o.usd);
                return `
                  <div class="req-card">
                    <div class="req-card-head">
                      <strong>${S.esc(o.id)} · ${S.esc(S.distName(L, o.dist, state.lang))}</strong>
                      ${o.status === 'open'
                        ? `<span class="tag tag-warn"><span aria-hidden="true">!</span>${S.esc(T('출고 대기', 'Open'))}</span>`
                        : `<span class="tag tag-ok"><span aria-hidden="true">✓</span>${S.esc(T('출고 완료', 'Shipped'))}</span>`}
                    </div>
                    <p class="req-summary">$${S.fmtNum(o.usd)} · ${S.esc(S.fmtCards(o.qty, state.lang))} (${S.esc(S.fmtMoney(o.usd * o.qty * 100))})</p>
                    <p class="req-meta">${S.esc(S.fmtDateTime(o.ts, state.lang))}</p>
                    ${o.status === 'open' ? (match ? `
                      <div class="req-controls">
                        <button type="button" class="btn btn-subtle btn-sm"
                          data-fill-ship="${S.esc(match.batch)}:${match.from}:${Math.min(match.to, match.from + o.qty - 1)}:${S.esc(o.id)}">
                          ${S.esc(T(`출고 양식 채우기 (${match.batch} · ${match.from}~${Math.min(match.to, match.from + o.qty - 1)}번)`, `Prefill ship form (${match.batch})`))}
                        </button>
                      </div>` : `<p class="req-meta" style="color:var(--warn-ink);">${S.esc(T('일치하는 본사 창고 재고가 아직 없습니다. 발행/입고 후 출고하세요.', 'No matching HQ warehouse stock available yet.'))}</p>`) : ''}
                  </div>`;
              }).join('')}
            </div>` : `<div class="empty-state">${S.esc(T('총판 주문이 없습니다.', 'No distributor orders.'))}</div>`}
        </section>

        <section class="panel" aria-labelledby="ship-form-h">
          <div class="panel-header">
            <div>
              <h2 class="panel-title" id="ship-form-h">${S.esc(T('번호 범위 출고하기', 'Ship a serial range'))}</h2>
              <p class="panel-desc">${S.esc(T('총판 표시가 같은 본사 창고 재고만 해당 총판으로 보낼 수 있습니다.', 'Only HQ stock stamped for a distributor may be shipped to them.'))}</p>
            </div>
          </div>
          ${switchPrompt(['logistics', 'super'], '출고 지시는 물류 담당이나 최고 관리자가 합니다.', 'Logistics or Super admin creates shipments.')}
          ${hqRanges.length ? `
            <form id="form-ship">
              <div class="form-grid">
                <div class="field" style="grid-column:1 / -1;">
                  <label for="ship-batch">${S.esc(T('본사 재고 묶음 (가능 범위)', 'Available HQ batch range'))}</label>
                  <select id="ship-batch" class="select">
                    ${hqRanges.map((r) => `<option value="${r.batch}" ${r.batch === sf.batch ? 'selected' : ''}>${S.esc(r.batch)} · ${S.esc(r.dist)} · ${rangeText(r)} (${S.fmtCards(r.qty, state.lang)})</option>`).join('')}
                  </select>
                </div>
                <div class="field">
                  <label for="ship-from">${S.esc(T('시작 순번', 'From #'))}</label>
                  <input id="ship-from" type="number" min="1" class="input" value="${S.esc(sf.from)}" required>
                </div>
                <div class="field">
                  <label for="ship-to">${S.esc(T('끝 순번', 'To #'))}</label>
                  <input id="ship-to" type="number" min="1" class="input" value="${S.esc(sf.to)}" required>
                </div>
                <div class="field" style="grid-column:1 / -1;">
                  <label for="ship-order">${S.esc(T('연결할 총판 주문 (선택)', 'Linked distributor order (optional)'))}</label>
                  <select id="ship-order" class="select">
                    <option value="">${S.esc(T('주문 없이 보냄', 'No linked order'))}</option>
                    ${distOrders.filter((o) => o.status === 'open').map((o) => `<option value="${o.id}" ${sf.order === o.id ? 'selected' : ''}>${S.esc(o.id)} · ${S.esc(o.dist)} · $${o.usd} × ${o.qty}</option>`).join('')}
                  </select>
                </div>
              </div>
              <div class="form-actions">
                <button type="submit" class="btn btn-primary">${S.esc(T('송장 붙이고 출고하기', 'Create waybill & ship'))}</button>
              </div>
              ${renderFeedback('ship-form')}
            </form>` : `<div class="empty-state">${S.esc(T('출고할 수 있는 본사 재고가 없습니다.', 'No HQ stock available to ship.'))}</div>`}
        </section>
      </div>

      <section class="panel" aria-labelledby="ship-transit-h">
        <div class="panel-header">
          <div>
            <h2 class="panel-title" id="ship-transit-h">${S.esc(T(`총판 입고 확인 대기 중 (${unconfirmed.length}건)`, `In transit · awaiting distributor confirmation (${unconfirmed.length})`))}</h2>
            <p class="panel-desc">${S.esc(T('받는 총판 담당자로 전환해 실제 받은 수량을 입력하면 총판 재고로 바뀝니다.', 'Switch to the receiving distributor manager and confirm the counted quantity to move stock into their warehouse.'))}</p>
          </div>
        </div>
        ${renderFeedback('ship-confirm')}
        ${unconfirmed.length ? `
          <div class="stack-sm">
            ${unconfirmed.map((s) => {
              const reqActor = `dist${s.dist}`;
              const isMatchActor = state.actor === reqActor;
              return `
                <form class="req-card form-confirm-ship" data-ship-id="${S.esc(s.id)}">
                  <div class="req-card-head">
                    <strong>${S.esc(s.id)} · ${S.esc(S.distName(L, s.dist, state.lang))}</strong>
                    <span class="tag tag-warn"><span aria-hidden="true">!</span>${S.esc(T('배송 중 · 확인 대기', 'In transit'))}</span>
                  </div>
                  <p class="req-summary">${rangeLinkBtn(s.batch, s.from, s.to, `${s.batch} · ${rangeText(s)} (${S.fmtCards(s.qty, state.lang)})`)}</p>
                  <p class="req-meta">${S.esc(T('출고 시각', 'Shipped'))}: ${S.esc(S.fmtDateTime(s.ts, state.lang))} · ${S.esc(S.actorName(L, s.by, state.lang))}</p>
                  ${!isMatchActor ? `
                    <div class="row-wrap" style="justify-content:space-between;background:var(--brand-soft);border:1px solid var(--brand-border);border-radius:8px;padding:10px 12px;">
                      <span style="font-size:15px;color:var(--brand-ink);font-weight:600;">
                        ${S.esc(T(`입고 확인은 ${S.actorName(L, reqActor, 'ko')}가 직접 해야 합니다.`, `Only ${S.actorName(L, reqActor, 'en')} can confirm receipt of this shipment.`))}
                      </span>
                      <button type="button" class="btn btn-subtle btn-sm" data-switch-actor="${S.esc(reqActor)}">
                        ${S.esc(T(`${S.actorName(L, reqActor, 'ko')}(으)로 전환`, `Switch to ${S.actorName(L, reqActor, 'en')}`))}
                      </button>
                    </div>` : ''}
                  <div class="req-controls">
                    <label for="conf-cnt-${S.esc(s.id)}" class="sr-only">${S.esc(T('받은 수량', 'Counted cards'))}</label>
                    <input id="conf-cnt-${S.esc(s.id)}" type="number" min="1" class="input" value="${s.qty}" required>
                    <button type="submit" class="btn ${isMatchActor ? 'btn-primary' : 'btn-secondary'} btn-sm">${S.esc(T('총판 입고 확인', 'Confirm receipt as distributor'))}</button>
                  </div>
                </form>`;
            }).join('')}
          </div>` : `<div class="empty-state">${S.esc(T('총판 입고 확인을 기다리는 출고 건이 없습니다.', 'All shipments have been confirmed by their distributors.'))}</div>`}
      </section>

      <section class="panel" aria-labelledby="ship-bulk-h">
        <div class="panel-header">
          <div>
            <h2 class="panel-title" id="ship-bulk-h">${S.esc(T(`회사 납품 한 번에 켜기 승인 (${bulkReqs.length})`, `Company bulk delivery approvals (${bulkReqs.length})`))}</h2>
            <p class="panel-desc">${S.esc(T('총판이 신청한 회사 납품 묶음을 본사 물류 담당이나 최고 관리자가 승인하면 예치금에서 한 번에 빠지며 켜집니다.', 'HQ Logistics or Super admin approves a distributor\'s company bulk delivery; deposit is deducted and all cards switch on together.'))}</p>
          </div>
        </div>
        ${bulkReqs.length
          ? `<div class="req-list">${bulkReqs.map(renderRequestCard).join('')}</div>`
          : `<div class="empty-state">${S.esc(T('승인을 기다리는 회사 납품 신청이 없습니다.', 'No pending company bulk deliveries.'))}</div>`}
      </section>

      <section class="panel" aria-labelledby="ship-hist-h">
        <div class="panel-header">
          <div>
            <h2 class="panel-title" id="ship-hist-h">${S.esc(T(`완료된 출고 내역 (${confirmed.length})`, `Confirmed shipments (${confirmed.length})`))}</h2>
          </div>
        </div>
        <table class="data-table">
          <thead>
            <tr>
              <th>${S.esc(T('송장', 'Waybill'))}</th>
              <th>${S.esc(T('총판', 'Distributor'))}</th>
              <th>${S.esc(T('묶음 · 범위', 'Batch & range'))}</th>
              <th class="num-col">${S.esc(T('수량', 'Qty'))}</th>
              <th>${S.esc(T('총판 확인 시각', 'Confirmed at'))}</th>
            </tr>
          </thead>
          <tbody>
            ${confirmed.map((s) => `
              <tr>
                <td data-label="${S.esc(T('송장', 'Waybill'))}" class="mono">${S.esc(s.id)}</td>
                <td data-label="${S.esc(T('총판', 'Distributor'))}">${S.esc(S.distName(L, s.dist, state.lang))}</td>
                <td data-label="${S.esc(T('묶음 · 범위', 'Batch & range'))}">${rangeLinkBtn(s.batch, s.from, s.to, `${s.batch} (${rangeText(s)})`)}</td>
                <td data-label="${S.esc(T('수량', 'Qty'))}" class="num-col">${S.esc(S.fmtCards(s.qty, state.lang))}</td>
                <td data-label="${S.esc(T('총판 확인 시각', 'Confirmed at'))}" class="num">${S.esc(S.fmtDateTime(s.confirmedAt, state.lang))}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      </section>
    `;
  }

  /* ---------- 8. Online Sales (온라인 판매) ---------- */
  function renderOnline() {
    const pendingOnline = L.requests('pending').filter((q) => q.kind === 'refundOnline' || q.kind === 'resend');
    const pendingOrderIds = new Set(pendingOnline.map((q) => q.data.order));
    const priority = (o) => {
      if (o.status === 'awaiting') return 0;
      if (o.status === 'bounced') return 1;
      if (pendingOrderIds.has(o.id)) return 2;
      if (o.status === 'sent' || o.status === 'paid') return 3;
      return 4;
    };
    const orders = L.orders().sort((a, b) => priority(a) - priority(b) || b.ts - a.ts);

    const statusBadge = (o) => {
      if (o.status === 'awaiting') return `<span class="tag tag-warn"><span aria-hidden="true">!</span>${S.esc(T('은행 입금 대기', 'Awaiting bank transfer'))}</span>`;
      if (o.status === 'bounced') return `<span class="tag tag-danger"><span aria-hidden="true">!</span>${S.esc(T('메일 반송 (손봐야 함)', 'Email bounced'))}</span>`;
      if (o.status === 'refunded') return `<span class="tag tag-neutral">${S.esc(T('환불 완료', 'Refunded'))}</span>`;
      if (o.resent) return `<span class="tag tag-ok"><span aria-hidden="true">✓</span>${S.esc(T('재발송 완료', 'Resent'))}</span>`;
      return `<span class="tag tag-ok"><span aria-hidden="true">✓</span>${S.esc(T('발송 완료', 'Sent'))}</span>`;
    };

    return `
      <header class="page-header">
        <div>
          <h1 class="page-title">${S.esc(T('온라인 판매', 'Online sales'))}</h1>
          <p class="page-sub">${S.esc(T('손봐야 할 주문(입금 대기, 메일 반송, 환불 신청)이 맨 위에 뜹니다. 등록 코드는 화면에 나오지 않습니다.', 'Problem orders appear first. Confirm bank payments, request resends, or process refunds. Registration codes are never shown.'))}</p>
        </div>
      </header>

      ${pendingOnline.length ? `
        <section class="panel" aria-labelledby="online-pending-h">
          <div class="panel-header">
            <div>
              <h2 class="panel-title" id="online-pending-h">${S.esc(T(`승인을 기다리는 재발송 · 환불 (${pendingOnline.length})`, `Pending resend & refund approvals (${pendingOnline.length})`))}</h2>
            </div>
          </div>
          <div class="req-list">${pendingOnline.map(renderRequestCard).join('')}</div>
        </section>` : ''}

      <section class="panel" aria-labelledby="online-orders-h">
        <div class="panel-header">
          <div>
            <h2 class="panel-title" id="online-orders-h">${S.esc(T(`온라인 주문 목록 (${orders.length})`, `Online orders (${orders.length})`))}</h2>
            <p class="panel-desc">${S.esc(T('은행 입금 확인은 자금 담당이나 최고 관리자가, 재발송과 환불 신청은 고객 지원 · 자금 · 최고 관리자가 처리합니다.', 'Bank payments are confirmed by Funds or Super admin; resends and refunds require two-person approval.'))}</p>
          </div>
        </div>
        ${renderFeedback('online-act')}
        <table class="data-table">
          <thead>
            <tr>
              <th>${S.esc(T('주문 번호', 'Order'))}</th>
              <th>${S.esc(T('상태', 'Status'))}</th>
              <th class="num-col">${S.esc(T('권종', 'Value'))}</th>
              <th>${S.esc(T('결제', 'Payment'))}</th>
              <th>${S.esc(T('카드 일련번호', 'Serial'))}</th>
              <th>${S.esc(T('주문 시각', 'Ordered'))}</th>
              <th>${S.esc(T('처리', 'Actions'))}</th>
            </tr>
          </thead>
          <tbody>
            ${orders.map((o) => {
              let card = null;
              if (o.serial) { try { card = L.card(o.serial); } catch (_) { card = null; } }
              const hasPending = pendingOrderIds.has(o.id);
              const canResendOrRefund = card && card.state === 'active' && !hasPending;
              return `
                <tr>
                  <td data-label="${S.esc(T('주문 번호', 'Order'))}" class="mono"><strong>${S.esc(o.id)}</strong></td>
                  <td data-label="${S.esc(T('상태', 'Status'))}">
                    ${statusBadge(o)}
                    ${hasPending ? `<div style="margin-top:4px;"><span class="tag tag-brand">${S.esc(T('승인 대기 중', 'Approval pending'))}</span></div>` : ''}
                  </td>
                  <td data-label="${S.esc(T('권종', 'Value'))}" class="num-col">$${S.fmtNum(o.usd)}</td>
                  <td data-label="${S.esc(T('결제', 'Payment'))}">${S.esc(o.pay === 'bank' ? T('은행 송금', 'Bank transfer') : T('카드 결제', 'Card'))}</td>
                  <td data-label="${S.esc(T('카드 일련번호', 'Serial'))}">
                    ${o.serial ? `${serialLinkBtn(o.serial)}<div style="margin-top:4px;">${card ? S.stateTag(card.state, state.lang) : ''}</div>` : T('입금 확인 전', 'Before payment')}
                  </td>
                  <td data-label="${S.esc(T('주문 시각', 'Ordered'))}" class="num">${S.esc(S.fmtDateTime(o.ts, state.lang))}</td>
                  <td data-label="${S.esc(T('처리', 'Actions'))}">
                    <div class="row-wrap">
                      ${o.status === 'awaiting' ? `
                        <button type="button" class="btn btn-primary btn-sm" data-confirm-bank="${S.esc(o.id)}">${S.esc(T('입금 확인 · 카드 켜기', 'Confirm bank payment'))}</button>` : ''}
                      ${canResendOrRefund ? `
                        <button type="button" class="btn btn-secondary btn-sm" data-req-resend="${S.esc(o.id)}">${S.esc(T('재발송 신청', 'Request resend'))}</button>
                        <button type="button" class="btn btn-danger-outline btn-sm" data-req-refund="${S.esc(o.id)}">${S.esc(T('환불 신청', 'Request refund'))}</button>` : ''}
                      ${o.status !== 'awaiting' && !canResendOrRefund ? `<span style="color:var(--ink-muted);">-</span>` : ''}
                    </div>
                  </td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>
      </section>
    `;
  }

  /* ---------- 9. Deposits (입금 관리) ---------- */
  function renderDeposits() {
    const check2 = L.checks()[1];
    const pendingDeps = L.requests('pending').filter((q) => q.kind === 'deposit');
    const pastDeps = L.requests().filter((q) => q.kind === 'deposit' && q.status !== 'pending');
    const f = state.depositForm;

    return `
      <header class="page-header">
        <div>
          <h1 class="page-title">${S.esc(T('입금 관리', 'Deposits'))}</h1>
          <p class="page-sub">${S.esc(T('총판이 보낸 예치금을 은행 내역과 맞춰 기록합니다. 다른 사람이 승인해야 예치금으로 잡힙니다.', 'Record distributor bank deposits. A second person must approve before the deposit balance increases.'))}</p>
        </div>
      </header>

      <section class="ledger-strip cols-3" aria-label="${S.esc(T('총판별 예치금', 'Distributor deposits'))}">
        ${check2.dists.map((x) => `
          <div class="ledger-cell">
            <span class="ledger-cell-label">${S.esc(S.distName(L, x.dist, state.lang))}</span>
            <span class="ledger-cell-val">${S.esc(S.fmtMoney(x.balance))}</span>
            <span class="ledger-cell-sub">${S.esc(T(`누적 입금 ${S.fmtMoney(x.in)} · 켜짐 -${S.fmtMoney(x.on)}`, `In ${S.fmtMoney(x.in)} · Used -${S.fmtMoney(x.on)}`))}</span>
          </div>`).join('')}
      </section>

      <div class="grid-2 grid-2-equal">
        <section class="panel" aria-labelledby="dep-form-h">
          <div class="panel-header">
            <div>
              <h2 class="panel-title" id="dep-form-h">${S.esc(T('은행 입금 확인 신청', 'Record a bank deposit'))}</h2>
              <p class="panel-desc">${S.esc(T('입금을 맞춘 사람과 승인하는 사람이 달라야 합니다.', 'The person recording the deposit cannot approve it.'))}</p>
            </div>
          </div>
          ${switchPrompt(L.REQUESTERS.deposit, '입금 확인 신청은 자금 담당이나 최고 관리자가 합니다.', 'Funds staff or Super admin records bank deposits.')}
          <form id="form-deposit">
            <div class="form-grid">
              <div class="field">
                <label for="dep-dist">${S.esc(T('총판', 'Distributor'))}</label>
                <select id="dep-dist" class="select">
                  ${Object.keys(L.DISTS).map((d) => `<option value="${d}" ${f.dist === d ? 'selected' : ''}>${S.esc(S.distName(L, d, state.lang))}</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label for="dep-usd">${S.esc(T('입금액 (USD)', 'Deposit amount (USD)'))}</label>
                <input id="dep-usd" type="number" min="1" step="1" class="input" value="${S.esc(f.usd)}" required>
              </div>
              <div class="field" style="grid-column:1 / -1;">
                <label for="dep-ref">${S.esc(T('은행 입금 확인 번호', 'Bank reference'))}</label>
                <input id="dep-ref" type="text" class="input mono" value="${S.esc(f.ref)}" required>
              </div>
            </div>
            <div class="form-actions">
              <button type="submit" class="btn btn-primary">${S.esc(T('입금 승인 요청 보내기', 'Submit deposit for approval'))}</button>
            </div>
            ${renderFeedback('deposit-form')}
          </form>
        </section>

        <section class="panel" aria-labelledby="dep-pending-h">
          <div class="panel-header">
            <div>
              <h2 class="panel-title" id="dep-pending-h">${S.esc(T(`승인을 기다리는 입금 (${pendingDeps.length})`, `Deposits awaiting approval (${pendingDeps.length})`))}</h2>
            </div>
          </div>
          ${pendingDeps.length
            ? `<div class="req-list">${pendingDeps.map(renderRequestCard).join('')}</div>`
            : `<div class="empty-state">${S.esc(T('승인을 기다리는 입금 건이 없습니다.', 'No pending deposit approvals.'))}</div>`}
        </section>
      </div>

      <section class="panel" aria-labelledby="dep-hist-h">
        <div class="panel-header">
          <div>
            <h2 class="panel-title" id="dep-hist-h">${S.esc(T(`처리된 입금 내역 (${pastDeps.length})`, `Processed deposits (${pastDeps.length})`))}</h2>
          </div>
        </div>
        <table class="data-table">
          <thead>
            <tr>
              <th>${S.esc(T('총판', 'Distributor'))}</th>
              <th class="num-col">${S.esc(T('금액', 'Amount'))}</th>
              <th>${S.esc(T('은행 번호', 'Bank ref'))}</th>
              <th>${S.esc(T('신청 / 승인', 'Requested / Approved'))}</th>
              <th>${S.esc(T('상태', 'Status'))}</th>
            </tr>
          </thead>
          <tbody>
            ${pastDeps.map((q) => `
              <tr>
                <td data-label="${S.esc(T('총판', 'Distributor'))}">${S.esc(S.distName(L, q.data.dist, state.lang))}</td>
                <td data-label="${S.esc(T('금액', 'Amount'))}" class="num-col"><strong>${S.esc(S.fmtMoney(q.data.cents))}</strong></td>
                <td data-label="${S.esc(T('은행 번호', 'Bank ref'))}" class="mono">${S.esc(q.data.ref || '-')}</td>
                <td data-label="${S.esc(T('신청 / 승인', 'Requested / Approved'))}">${S.esc(S.actorName(L, q.by, state.lang))} → ${S.esc(S.actorName(L, q.decidedBy, state.lang))}</td>
                <td data-label="${S.esc(T('상태', 'Status'))}">
                  ${q.status === 'approved'
                    ? `<span class="tag tag-ok"><span aria-hidden="true">✓</span>${S.esc(T('입금 반영', 'Approved'))}</span>`
                    : `<span class="tag tag-danger"><span aria-hidden="true">×</span>${S.esc(T('거절', 'Rejected'))}</span>`}
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </section>
    `;
  }

  /* ---------- 10. Funds (자금 관리) ---------- */
  function renderFunds() {
    const p = L.pockets();
    const pendingFundReqs = L.requests('pending').filter((q) => q.kind === 'settle' || q.kind === 'payout');
    const moneyEvents = L.log().filter((e) => ['activate', 'online', 'undo', 'spend', 'approve'].includes(e.type)).filter((e) => {
      if (e.type !== 'approve') return true;
      const q = L.requests().find((x) => x.id === e.id);
      return q && ['deposit', 'payout', 'settle', 'bulk', 'refundOnline'].includes(q.kind);
    }).slice(0, 20);

    return `
      <header class="page-header">
        <div>
          <h1 class="page-title">${S.esc(T('자금 관리', 'Funds'))}</h1>
          <p class="page-sub">${S.esc(T('네 개의 돈 주머니를 섞지 않고 따로 셉니다. 정산 지급과 예치금 돌려주기는 두 사람이 승인합니다.', 'Four ring-fenced money pockets tracked separately. Platform settlements and deposit returns require two-person approval.'))}</p>
        </div>
      </header>

      <section class="pocket-grid" aria-label="${S.esc(T('돈 주머니 네 개', 'Four money pockets'))}">
        <article class="pocket-box">
          <div class="pocket-head">
            <span class="pocket-name">${S.esc(T('1. 총판 예치금', '1. Distributor deposits'))}</span>
            <span class="pocket-owner">${S.esc(T('소유: 총판', 'Owner: Distributors'))}</span>
          </div>
          <div class="pocket-bal">${S.esc(S.fmtMoney(p.depositTotal))}</div>
          <p class="pocket-rule">${S.esc(T('입금하거나 켠 카드를 되돌리면 늘고, 카드가 켜지거나 돌려주면 줍니다.', 'Increases on deposits and undos; decreases on activations and returns.'))}</p>
          <div class="pocket-sub-list">
            ${Object.keys(L.DISTS).map((d) => `
              <div class="pocket-sub-row">
                <span>${S.esc(S.distName(L, d, state.lang))}</span>
                <strong class="num">${S.esc(S.fmtMoney(p.deposits[d] || 0))}</strong>
              </div>`).join('')}
          </div>
        </article>

        <article class="pocket-box">
          <div class="pocket-head">
            <span class="pocket-name">${S.esc(T('2. 고객 보관금', '2. Customer custody'))}</span>
            <span class="pocket-owner">${S.esc(T('소유: 고객', 'Owner: Customers'))}</span>
          </div>
          <div class="pocket-bal">${S.esc(S.fmtMoney(p.custody))}</div>
          <p class="pocket-rule">${S.esc(T('카드가 켜질 때 들어오고 크레딧이 쓰일 때 나갑니다. 운영비로 쓰지 않습니다.', 'Funded when cards activate; exits when credits are spent. Never used for operating expenses.'))}</p>
          <div class="pocket-sub-list">
            <div class="pocket-sub-row">
              <span>${S.esc(T('누적 사용액', 'Cumulative spent'))}</span>
              <strong class="num">${S.esc(S.fmtMoney(p.spentTotal))}</strong>
            </div>
          </div>
        </article>

        <article class="pocket-box">
          <div class="pocket-head">
            <span class="pocket-name">${S.esc(T('3. 정산 대기금', '3. Pending settlement'))}</span>
            <span class="pocket-owner">${S.esc(T('소유: 가맹 플랫폼 · 총판', 'Owner: Platforms & Dist.'))}</span>
          </div>
          <div class="pocket-bal">${S.esc(S.fmtMoney(p.pending))}</div>
          <p class="pocket-rule">${S.esc(T('크레딧이 쓰이면 들어오고 정산일에 플랫폼과 본사 수익으로 나뉩니다.', 'Accrues on spend; clears to platform payout and HQ revenue upon settlement.'))}</p>
          <div class="pocket-sub-list">
            ${Object.keys(L.PLATFORMS).map((pid) => `
              <div class="pocket-sub-row">
                <span>${S.esc(S.platformName(L, pid, state.lang))} ${S.esc(T('지급 대기', 'payable'))}</span>
                <strong class="num">${S.esc(S.fmtMoney(p.merchantDue[pid] || 0))}</strong>
              </div>`).join('')}
            <div class="pocket-sub-row">
              <span>${S.esc(T('총판 수수료 대기 합계', 'Distributor share accrued'))}</span>
              <strong class="num">${S.esc(S.fmtMoney(Object.values(p.distDue).reduce((a, b) => a + b, 0)))}</strong>
            </div>
            <div class="pocket-sub-row">
              <span>${S.esc(T('정산 예정 본사 수수료', 'HQ fee pending settlement'))}</span>
              <strong class="num">${S.esc(S.fmtMoney(Object.values(p.hqDue).reduce((a, b) => a + b, 0)))}</strong>
            </div>
          </div>
        </article>

        <article class="pocket-box">
          <div class="pocket-head">
            <span class="pocket-name">${S.esc(T('4. 본사 수익', '4. HQ revenue'))}</span>
            <span class="pocket-owner">${S.esc(T('소유: 씬딜', 'Owner: SceneDeal'))}</span>
          </div>
          <div class="pocket-bal">${S.esc(S.fmtMoney(p.revenue))}</div>
          <p class="pocket-rule">${S.esc(T('정산이 끝난 수수료에서 총판 몫을 뺀 금액만 본사 수익으로 들어옵니다.', 'Recognised only when a settlement completes, net of distributor share.'))}</p>
          <div class="pocket-sub-list">
            <div class="pocket-sub-row">
              <span>${S.esc(T('가맹 플랫폼 누적 정산 지급액', 'Total settled to platforms'))}</span>
              <strong class="num">${S.esc(S.fmtMoney(p.settledPaid))}</strong>
            </div>
          </div>
        </article>
      </section>

      <div class="grid-2 grid-2-equal">
        <section class="panel" aria-labelledby="fund-settle-h">
          <div class="panel-header">
            <div>
              <h2 class="panel-title" id="fund-settle-h">${S.esc(T('가맹 플랫폼 정산 신청', 'Request platform settlement'))}</h2>
              <p class="panel-desc">${S.esc(T('정산이 승인되면 가맹 플랫폼 지급액이 정산되고, 본사 수수료가 본사 수익으로 옮겨집니다.', 'Approval pays the platform balance and moves HQ\'s share into HQ revenue.'))}</p>
            </div>
          </div>
          ${switchPrompt(L.REQUESTERS.settle, '정산과 예치금 반환은 자금 담당이나 최고 관리자가 신청합니다.', 'Funds staff or Super admin initiates settlements and deposit returns.')}
          <div class="stack-sm">
            ${Object.keys(L.PLATFORMS).map((pid) => {
              const due = p.merchantDue[pid] || 0;
              const hqFee = p.hqDue[pid] || 0;
              return `
                <div class="req-card">
                  <div class="req-card-head">
                    <strong>${S.esc(S.platformName(L, pid, state.lang))}</strong>
                    <span class="num"><strong>${S.esc(S.fmtMoney(due))}</strong></span>
                  </div>
                  <p class="req-meta">${S.esc(T(`승인 시 본사 수익 전환: ${S.fmtMoney(hqFee)}`, `HQ revenue realised on approval: ${S.fmtMoney(hqFee)}`))}</p>
                  <div class="req-controls">
                    <button type="button" class="btn btn-primary btn-sm" data-req-settle="${S.esc(pid)}" ${due <= 0 ? 'disabled' : ''}>
                      ${S.esc(T(`${S.platformName(L, pid, 'ko')} 정산 승인 요청`, `Request ${S.platformName(L, pid, 'en')} settlement`))}
                    </button>
                  </div>
                </div>`;
            }).join('')}
          </div>
          ${renderFeedback('fund-settle')}
        </section>

        <section class="panel" aria-labelledby="fund-payout-h">
          <div class="panel-header">
            <div>
              <h2 class="panel-title" id="fund-payout-h">${S.esc(T('총판 예치금 돌려주기 신청', 'Request distributor deposit return'))}</h2>
              <p class="panel-desc">${S.esc(T('총판이 요청한 남은 예치금 반환을 신청하고 두 번째 사람이 승인합니다.', 'Return unused distributor deposit after two-person approval.'))}</p>
            </div>
          </div>
          <form id="form-payout">
            <div class="form-grid">
              <div class="field">
                <label for="pay-dist">${S.esc(T('총판', 'Distributor'))}</label>
                <select id="pay-dist" class="select">
                  ${Object.keys(L.DISTS).map((d) => `<option value="${d}" ${state.payoutForm.dist === d ? 'selected' : ''}>${S.esc(S.distName(L, d, state.lang))} (${S.fmtMoney(p.deposits[d] || 0)})</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label for="pay-usd">${S.esc(T('돌려줄 금액 (USD)', 'Return amount (USD)'))}</label>
                <input id="pay-usd" type="number" min="1" step="1" class="input" value="${S.esc(state.payoutForm.usd)}" required>
              </div>
            </div>
            <div class="form-actions">
              <button type="submit" class="btn btn-secondary">${S.esc(T('예치금 반환 승인 요청', 'Submit deposit return'))}</button>
            </div>
            ${renderFeedback('fund-payout')}
          </form>
        </section>
      </div>

      <section class="panel" aria-labelledby="fund-pending-h">
        <div class="panel-header">
          <div>
            <h2 class="panel-title" id="fund-pending-h">${S.esc(T(`승인을 기다리는 자금 이동 (${pendingFundReqs.length})`, `Pending fund approvals (${pendingFundReqs.length})`))}</h2>
          </div>
        </div>
        ${pendingFundReqs.length
          ? `<div class="req-list">${pendingFundReqs.map(renderRequestCard).join('')}</div>`
          : `<div class="empty-state">${S.esc(T('승인을 기다리는 정산이나 예치금 반환 요청이 없습니다.', 'No pending settlement or deposit return requests.'))}</div>`}
      </section>

      <section class="panel" aria-labelledby="fund-moves-h">
        <div class="panel-header">
          <div>
            <h2 class="panel-title" id="fund-moves-h">${S.esc(T('최근 주머니 간 자금 이동', 'Recent pocket movements'))}</h2>
          </div>
        </div>
        <table class="data-table">
          <thead>
            <tr>
              <th>${S.esc(T('시각', 'Time'))}</th>
              <th>${S.esc(T('이동 내용', 'Movement'))}</th>
              <th>${S.esc(T('대상', 'Target'))}</th>
              <th class="num-col">${S.esc(T('금액', 'Amount'))}</th>
            </tr>
          </thead>
          <tbody>
            ${moneyEvents.map((e) => {
              let label = '';
              let targetHtml = '-';
              let amt = '-';
              if (e.type === 'activate') {
                const c = L.cards((x) => x.serial === e.serial)[0];
                label = T(`${c ? c.dist : ''} 예치금 → 고객 보관금 (카드 켜짐)`, `${c ? c.dist : ''} Deposit → Custody (Activated)`);
                targetHtml = serialLinkBtn(e.serial);
                amt = c ? S.fmtMoney(c.usd * 100) : '-';
              } else if (e.type === 'online') {
                label = T('온라인 결제 → 고객 보관금', 'Online payment → Custody');
                targetHtml = serialLinkBtn(e.serial);
                amt = S.fmtMoney(e.usd * 100);
              } else if (e.type === 'undo') {
                const c = L.cards((x) => x.serial === e.serial)[0];
                label = T(`고객 보관금 → ${c ? c.dist : ''} 예치금 (당일 되돌림)`, `Custody → ${c ? c.dist : ''} Deposit (Undone)`);
                targetHtml = serialLinkBtn(e.serial);
                amt = c ? S.fmtMoney(c.usd * 100) : '-';
              } else if (e.type === 'spend') {
                label = T(`고객 보관금 → 정산 대기금 (${S.platformName(L, e.platform, 'ko')})`, `Custody → Pending (${S.platformName(L, e.platform, 'en')})`);
                targetHtml = serialLinkBtn(e.serial);
                amt = S.fmtMoney(e.cents);
              } else if (e.type === 'approve') {
                const q = L.requests().find((x) => x.id === e.id);
                if (q.kind === 'deposit') {
                  label = T(`은행 입금 → ${q.data.dist} 예치금`, `Bank → ${q.data.dist} Deposit`);
                  targetHtml = `<span class="mono">${S.esc(q.data.ref || q.id)}</span>`;
                  amt = S.fmtMoney(q.data.cents);
                } else if (q.kind === 'payout') {
                  label = T(`${q.data.dist} 예치금 → 총판 계좌 반환`, `${q.data.dist} Deposit → Returned`);
                  targetHtml = `<span class="mono">${S.esc(q.id)}</span>`;
                  amt = S.fmtMoney(q.data.cents);
                } else if (q.kind === 'settle') {
                  label = T(`정산 대기금 → ${S.platformName(L, q.data.platform, 'ko')} 지급 · 본사 수익`, `Pending → ${S.platformName(L, q.data.platform, 'en')} & HQ Revenue`);
                  targetHtml = `<span class="mono">${S.esc(q.id)}</span>`;
                  amt = S.fmtMoney((q.paid || 0) + (q.fee || 0));
                } else if (q.kind === 'bulk') {
                  label = T('총판 예치금 → 고객 보관금 (회사 납품)', 'Deposit → Custody (Bulk delivery)');
                  targetHtml = rangeLinkBtn(q.data.batch, q.data.from, q.data.to, `${q.data.batch} (${q.data.from}~${q.data.to})`);
                  amt = S.fmtMoney(q.data.cents);
                } else if (q.kind === 'refundOnline') {
                  label = T('고객 보관금 차감 (온라인 주문 환불)', 'Custody reduced (Online refund)');
                  targetHtml = serialLinkBtn(q.data.serial);
                  amt = S.fmtMoney(q.data.cents);
                }
              }
              return `
                <tr>
                  <td data-label="${S.esc(T('시각', 'Time'))}" class="num">${S.esc(S.fmtDateTime(e.ts, state.lang))}</td>
                  <td data-label="${S.esc(T('이동 내용', 'Movement'))}">${S.esc(label)}</td>
                  <td data-label="${S.esc(T('대상', 'Target'))}">${targetHtml}</td>
                  <td data-label="${S.esc(T('금액', 'Amount'))}" class="num-col"><strong>${S.esc(amt)}</strong></td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>
      </section>
    `;
  }

  /* ---------- 11. Distributors (총판 관리) ---------- */
  function renderDistributors() {
    const p = L.pockets();
    const pendingFee = L.requests('pending').filter((q) => q.kind === 'fee');

    return `
      <header class="page-header">
        <div>
          <h1 class="page-title">${S.esc(T('총판 관리', 'Distributors'))}</h1>
          <p class="page-sub">${S.esc(T('총판별 지역, 재고, 예치금, 수수료율과 아래 가게 목록을 봅니다. 수수료율 변경은 최고 관리자 두 사람이 승인합니다.', 'Inspect each distributor\'s region, stock, deposit, fee rate, and shops. Fee changes require two Super admins.'))}</p>
        </div>
      </header>

      <div class="stack-sm">
        ${Object.entries(L.DISTS).map(([code, d]) => {
          const cnt = L.counts((c) => c.dist === code);
          const dealers = Object.entries(L.DEALERS).filter(([, dl]) => dl.dist === code);
          const feeBp = L.feeBp(code);
          return `
            <section class="panel">
              <div class="panel-header">
                <div>
                  <h2 class="panel-title">${S.esc(code)} · ${S.esc(d[state.lang])}</h2>
                  <p class="panel-desc">${S.esc(T('맡은 지역', 'Region'))}: ${S.esc(d.region[state.lang])} · ${S.esc(T('현재 수수료율', 'Fee rate'))}: <strong>${S.esc(S.fmtPercentBp(feeBp))}</strong></p>
                </div>
                <span class="tag tag-ok"><span aria-hidden="true">✓</span>${S.esc(T('운영 중', 'Active'))}</span>
              </div>

              <div class="ledger-strip cols-4" style="margin-bottom:16px;">
                <div class="ledger-cell">
                  <span class="ledger-cell-label">${S.esc(T('예치금 잔액', 'Deposit balance'))}</span>
                  <span class="ledger-cell-val">${S.esc(S.fmtMoney(p.deposits[code] || 0))}</span>
                </div>
                <div class="ledger-cell">
                  <span class="ledger-cell-label">${S.esc(T('총판 · 가게 재고', 'Dist. / Shop stock'))}</span>
                  <span class="ledger-cell-val">${S.esc(S.fmtCards(cnt.distributor + cnt.dealer, state.lang))}</span>
                  <span class="ledger-cell-sub">${S.esc(T(`창고 ${cnt.distributor} · 가게 ${cnt.dealer}`, `Warehouse ${cnt.distributor} · Shops ${cnt.dealer}`))}</span>
                </div>
                <div class="ledger-cell">
                  <span class="ledger-cell-label">${S.esc(T('켜짐 · 등록 · 다 씀', 'Activated / Spent'))}</span>
                  <span class="ledger-cell-val">${S.esc(S.fmtCards(cnt.active + cnt.registered + cnt.spent, state.lang))}</span>
                  <span class="ledger-cell-sub">${S.esc(T(`일시 멈춤 ${cnt.hold}장`, `Held ${cnt.hold}`))}</span>
                </div>
                <div class="ledger-cell">
                  <span class="ledger-cell-label">${S.esc(T('적립된 총판 수수료', 'Accrued fee share'))}</span>
                  <span class="ledger-cell-val">${S.esc(S.fmtMoney(p.distDue[code] || 0))}</span>
                  <span class="ledger-cell-sub">${S.esc(T('사용액 기준', 'Of spent amount'))}</span>
                </div>
              </div>

              <p class="panel-desc" style="margin:0 0 8px;"><strong>${S.esc(T('아래 대리점 · 가게', 'Dealers & shops'))}</strong></p>
              <table class="data-table">
                <thead>
                  <tr>
                    <th>${S.esc(T('가게 코드 · 이름', 'Shop'))}</th>
                    <th class="num-col">${S.esc(T('대기 재고', 'Waiting stock'))}</th>
                    <th class="num-col">${S.esc(T('판매 완료', 'Activated'))}</th>
                    <th>${S.esc(T('판매 화면', 'Counter'))}</th>
                  </tr>
                </thead>
                <tbody>
                  ${dealers.map(([did, dl]) => {
                    const waiting = L.cards((c) => c.dealer === did && c.state === 'dealer').length;
                    const sold = L.cards((c) => c.dealer === did && ['active', 'registered', 'spent'].includes(c.state)).length;
                    return `
                      <tr>
                        <td data-label="${S.esc(T('가게 코드 · 이름', 'Shop'))}"><strong>${S.esc(dl[state.lang])}</strong> <span class="mono" style="color:var(--ink-muted);">(${S.esc(did)})</span></td>
                        <td data-label="${S.esc(T('대기 재고', 'Waiting stock'))}" class="num-col">${S.esc(S.fmtCards(waiting, state.lang))}</td>
                        <td data-label="${S.esc(T('판매 완료', 'Activated'))}" class="num-col">${S.esc(S.fmtCards(sold, state.lang))}</td>
                        <td data-label="${S.esc(T('판매 화면', 'Counter'))}">
                          <a class="btn btn-secondary btn-sm" href="${S.esc(S.shopHref(did, 100, state.lang))}" target="_blank" rel="noopener">${S.esc(T('가게 화면 열기', 'Open shop'))}</a>
                        </td>
                      </tr>`;
                  }).join('')}
                </tbody>
              </table>
            </section>`;
        }).join('')}
      </div>

      <div class="grid-2 grid-2-equal">
        <section class="panel" aria-labelledby="fee-form-h">
          <div class="panel-header">
            <div>
              <h2 class="panel-title" id="fee-form-h">${S.esc(T('총판 수수료율 변경 신청', 'Request distributor fee change'))}</h2>
              <p class="panel-desc">${S.esc(T('최고 관리자 한 명이 신청하고 다른 최고 관리자가 승인합니다 (0% ~ 10%).', 'One Super admin requests and another Super admin approves (0% to 10%).'))}</p>
            </div>
          </div>
          ${switchPrompt(L.REQUESTERS.fee, '수수료율 변경은 최고 관리자만 신청할 수 있습니다.', 'Only a Super admin can request a fee rate change.')}
          <form id="form-fee">
            <div class="form-grid">
              <div class="field">
                <label for="fee-dist">${S.esc(T('총판', 'Distributor'))}</label>
                <select id="fee-dist" class="select">
                  ${Object.keys(L.DISTS).map((d) => `<option value="${d}" ${state.feeForm.dist === d ? 'selected' : ''}>${S.esc(S.distName(L, d, state.lang))} (${S.fmtPercentBp(L.feeBp(d))})</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label for="fee-pct">${S.esc(T('새 수수료율 (%)', 'New fee rate (%)'))}</label>
                <input id="fee-pct" type="number" min="0" max="10" step="0.5" class="input" value="${S.esc(state.feeForm.pct)}" required>
              </div>
            </div>
            <div class="form-actions">
              <button type="submit" class="btn btn-primary">${S.esc(T('수수료율 변경 신청', 'Submit fee change'))}</button>
            </div>
            ${renderFeedback('fee-form')}
          </form>
        </section>

        <section class="panel" aria-labelledby="fee-pending-h">
          <div class="panel-header">
            <div>
              <h2 class="panel-title" id="fee-pending-h">${S.esc(T(`승인을 기다리는 수수료율 변경 (${pendingFee.length})`, `Pending fee changes (${pendingFee.length})`))}</h2>
            </div>
          </div>
          ${pendingFee.length
            ? `<div class="req-list">${pendingFee.map(renderRequestCard).join('')}</div>`
            : `<div class="empty-state">${S.esc(T('승인을 기다리는 수수료율 변경이 없습니다.', 'No pending fee rate changes.'))}</div>`}
        </section>
      </div>
    `;
  }

  /* ---------- 12. Platforms (가맹 플랫폼 관리) ---------- */
  function renderPlatforms() {
    const p = L.pockets();
    const spendEvents = L.log().filter((e) => e.type === 'spend');
    const settledReqs = L.requests('approved').filter((q) => q.kind === 'settle');
    const maskedKeys = {
      tontv: 'sd_demo_tontv_••••••••••••4a9f',
      rami: 'sd_demo_rami_••••••••••••8c2e',
    };

    return `
      <header class="page-header">
        <div>
          <h1 class="page-title">${S.esc(T('가맹 플랫폼 관리', 'Platforms'))}</h1>
          <p class="page-sub">${S.esc(T('크레딧을 결제 수단으로 받는 가맹 플랫폼의 수수료, 사용액, 정산 대기 금액과 연결 열쇠를 관리합니다.', 'Manage partner platforms accepting credits: fees, spend volume, payable balances, and masked API keys.'))}</p>
        </div>
      </header>

      <div class="grid-2 grid-2-equal">
        ${Object.entries(L.PLATFORMS).map(([pid, info]) => {
          const pSpends = spendEvents.filter((e) => e.platform === pid);
          const totalSpend = pSpends.reduce((s, e) => s + e.cents, 0);
          const owed = p.merchantDue[pid] || 0;
          const hqDue = p.hqDue[pid] || 0;
          const past = settledReqs.filter((q) => q.data.platform === pid);
          const totalSettled = past.reduce((s, q) => s + (q.paid || 0), 0);
          return `
            <section class="panel">
              <div class="panel-header">
                <div>
                  <h2 class="panel-title">${S.esc(info[state.lang])}</h2>
                  <p class="panel-desc">${S.esc(T(`계약 수수료율 ${S.fmtPercentBp(info.feeBp)} · 결제 ${S.fmtNum(pSpends.length)}건`, `Contract fee ${S.fmtPercentBp(info.feeBp)} · ${S.fmtNum(pSpends.length)} transactions`))}</p>
                </div>
                <span class="tag tag-ok"><span aria-hidden="true">✓</span>${S.esc(T('연동 중', 'Connected'))}</span>
              </div>

              <dl class="fact-grid" style="margin:0 0 16px;">
                <div class="fact-item">
                  <dt>${S.esc(T('누적 사용액', 'Total spent'))}</dt>
                  <dd class="num">${S.esc(S.fmtMoney(totalSpend))}</dd>
                </div>
                <div class="fact-item">
                  <dt>${S.esc(T('지금 줄 돈 (정산 대기)', 'Currently owed'))}</dt>
                  <dd class="num">${S.esc(S.fmtMoney(owed))}</dd>
                </div>
                <div class="fact-item">
                  <dt>${S.esc(T('누적 정산 완료액', 'Settled to date'))}</dt>
                  <dd class="num">${S.esc(S.fmtMoney(totalSettled))}</dd>
                </div>
              </dl>

              <div style="margin-bottom:14px;">
                <p class="panel-desc" style="margin:0 0 6px;"><strong>${S.esc(T('연결 열쇠', 'Connection key'))}</strong></p>
                <div class="masked-key">${S.esc(maskedKeys[pid])}</div>
                <p class="field-hint" style="margin-top:6px;">${S.esc(T('열쇠는 만들 때 한 번만 보여 주며 이후에는 가려진 상태로만 표시합니다.', 'Keys are shown once at creation and remain masked thereafter.'))}</p>
              </div>

              <div class="row-wrap">
                <button type="button" class="btn btn-secondary btn-sm" data-goto-menu="funds">${S.esc(T('자금 관리에서 정산하기', 'Settle in Funds'))}</button>
                <span style="font-size:15px;color:var(--ink-muted);">${S.esc(T(`정산 예정 본사 수수료 ${S.fmtMoney(hqDue)}`, `Pending HQ fee ${S.fmtMoney(hqDue)}`))}</span>
              </div>
            </section>`;
        }).join('')}
      </div>

      <section class="panel" aria-labelledby="plat-hist-h">
        <div class="panel-header">
          <div>
            <h2 class="panel-title" id="plat-hist-h">${S.esc(T(`가맹 플랫폼 정산 완료 기록 (${settledReqs.length})`, `Completed platform settlements (${settledReqs.length})`))}</h2>
          </div>
        </div>
        ${settledReqs.length ? `
          <table class="data-table">
            <thead>
              <tr>
                <th>${S.esc(T('정산 번호', 'ID'))}</th>
                <th>${S.esc(T('가맹 플랫폼', 'Platform'))}</th>
                <th class="num-col">${S.esc(T('플랫폼 지급액', 'Paid to platform'))}</th>
                <th class="num-col">${S.esc(T('본사 수익 전환', 'HQ revenue'))}</th>
                <th>${S.esc(T('승인 시각 · 담당', 'Approved'))}</th>
              </tr>
            </thead>
            <tbody>
              ${settledReqs.map((q) => `
                <tr>
                  <td data-label="${S.esc(T('정산 번호', 'ID'))}" class="mono">${S.esc(q.id)}</td>
                  <td data-label="${S.esc(T('가맹 플랫폼', 'Platform'))}"><strong>${S.esc(S.platformName(L, q.data.platform, state.lang))}</strong></td>
                  <td data-label="${S.esc(T('플랫폼 지급액', 'Paid to platform'))}" class="num-col">${S.esc(S.fmtMoney(q.paid || 0))}</td>
                  <td data-label="${S.esc(T('본사 수익 전환', 'HQ revenue'))}" class="num-col">${S.esc(S.fmtMoney(q.fee || 0))}</td>
                  <td data-label="${S.esc(T('승인 시각 · 담당', 'Approved'))}">${S.esc(S.fmtDateTime(q.decidedAt, state.lang))} · ${S.esc(S.actorName(L, q.decidedBy, state.lang))}</td>
                </tr>`).join('')}
            </tbody>
          </table>` : `<div class="empty-state">${S.esc(T('정산 완료 기록이 없습니다.', 'No completed settlements yet.'))}</div>`}
      </section>
    `;
  }

  /* ---------- 13. Members (회원 관리) ---------- */
  function renderMembers() {
    const allWallets = L.wallets();
    const q = state.memberQuery.trim().toUpperCase();
    const wallets = allWallets.filter((w) => {
      if (state.memberVerifiedFilter === 'yes' && !w.verified) return false;
      if (state.memberVerifiedFilter === 'no' && w.verified) return false;
      if (!q) return true;
      return w.id.toUpperCase().includes(q) || w.cards.some((c) => c.serial.toUpperCase().includes(q));
    });

    return `
      <header class="page-header">
        <div>
          <h1 class="page-title">${S.esc(T('회원 관리', 'Members'))}</h1>
          <p class="page-sub">${S.esc(T('지갑별 등록 카드, 남은 크레딧, 사용액, 본인 확인 여부를 조회합니다.', 'Inspect member wallets, registered cards, credit balances, and verification status.'))}</p>
        </div>
      </header>

      <div class="notice notice-brand">
        <p>${S.esc(T('규칙: 크레딧을 손으로 직접 더하거나 빼는 기능은 없습니다. 모든 잔액은 등록과 사용 기록에서 자동으로 계산됩니다.', 'Rule: Credits are never edited directly. Every balance is derived strictly from registration and spend events.'))}</p>
      </div>

      <section class="panel" aria-labelledby="members-list-h">
        <div class="panel-header">
          <div>
            <h2 class="panel-title" id="members-list-h">${S.esc(T(`회원 크레딧 지갑 (${wallets.length} / ${allWallets.length})`, `Member Credit Wallets (${wallets.length} of ${allWallets.length})`))}</h2>
          </div>
        </div>
        <div class="filter-bar">
          <label for="member-q" class="sr-only">${S.esc(T('지갑 또는 카드 번호 검색', 'Search wallet or serial'))}</label>
          <input id="member-q" class="input" type="search" value="${S.esc(state.memberQuery)}" placeholder="${S.esc(T('지갑 번호 (OW-) 또는 일련번호 검색', 'Search wallet (OW-) or serial'))}">
          <label for="member-ver" class="sr-only">${S.esc(T('본인 확인 필터', 'Verification filter'))}</label>
          <select id="member-ver" class="select">
            <option value="all" ${state.memberVerifiedFilter === 'all' ? 'selected' : ''}>${S.esc(T('본인 확인 전체', 'All verification states'))}</option>
            <option value="yes" ${state.memberVerifiedFilter === 'yes' ? 'selected' : ''}>${S.esc(T('본인 확인 완료 ($500+)', 'Verified ($500+)'))}</option>
            <option value="no" ${state.memberVerifiedFilter === 'no' ? 'selected' : ''}>${S.esc(T('일반 지갑', 'Standard wallet'))}</option>
          </select>
        </div>
        ${wallets.length ? `
          <table class="data-table">
            <thead>
              <tr>
                <th>${S.esc(T('지갑 번호', 'Wallet ID'))}</th>
                <th>${S.esc(T('등록 카드', 'Registered cards'))}</th>
                <th class="num-col">${S.esc(T('남은 잔액', 'Balance'))}</th>
                <th class="num-col">${S.esc(T('사용액', 'Spent'))}</th>
                <th>${S.esc(T('본인 확인', 'Verification'))}</th>
                <th>${S.esc(T('첫 등록일', 'First registered'))}</th>
              </tr>
            </thead>
            <tbody>
              ${wallets.map((w) => `
                <tr>
                  <td data-label="${S.esc(T('지갑 번호', 'Wallet ID'))}" class="mono"><strong>${S.esc(w.id)}</strong></td>
                  <td data-label="${S.esc(T('등록 카드', 'Registered cards'))}">
                    ${w.cards.map((c) => `<div>${serialLinkBtn(c.serial)} <span class="num">($${S.fmtNum(c.usd)})</span></div>`).join('')}
                  </td>
                  <td data-label="${S.esc(T('남은 잔액', 'Balance'))}" class="num-col">
                    <strong>${S.esc(S.fmtMoney(w.balance))}</strong>
                    <div style="font-size:15px;color:var(--ink-muted);">${S.esc(S.fmtCredits(w.balance, state.lang))}</div>
                  </td>
                  <td data-label="${S.esc(T('사용액', 'Spent'))}" class="num-col">${S.esc(S.fmtMoney(w.spent))}</td>
                  <td data-label="${S.esc(T('본인 확인', 'Verification'))}">
                    ${w.verified
                      ? `<span class="tag tag-ok"><span aria-hidden="true">✓</span>${S.esc(T('확인 완료', 'Verified'))}</span>`
                      : `<span class="tag tag-neutral">${S.esc(T('일반', 'Standard'))}</span>`}
                  </td>
                  <td data-label="${S.esc(T('첫 등록일', 'First registered'))}" class="num">${S.esc(S.fmtDateTime(w.since, state.lang))}</td>
                </tr>`).join('')}
            </tbody>
          </table>` : `<div class="empty-state">${S.esc(T('조건에 맞는 회원 지갑이 없습니다.', 'No wallets match your search.'))}</div>`}
      </section>
    `;
  }

  /* ---------- 14. Tickets (문의 관리) ---------- */
  function renderTickets() {
    const tickets = L.tickets().sort((a, b) => (a.status === 'open' ? 0 : 1) - (b.status === 'open' ? 0 : 1) || b.ts - a.ts);
    const fromLabel = (f) => ({
      customer: T('고객', 'Customer'),
      distributor: T('총판', 'Distributor'),
      platform: T('가맹 플랫폼', 'Platform'),
    }[f] || f);
    const topicLabel = (tp) => ({
      qrDamaged: T('은색 칸 아래 QR이 손상되어 읽히지 않음', 'QR under silver foil is damaged and unreadable'),
      mailMissing: T('온라인 구매 후 안내 메일을 받지 못함', 'Online purchase email not received'),
      lostParcel: T('대리점 배송 상자 분실 신고 및 확인', 'Lost parcel report at dealer'),
      settleDate: T('이번 달 가맹 플랫폼 정산 일정 문의', 'Platform settlement schedule inquiry'),
    }[tp] || tp);

    return `
      <header class="page-header">
        <div>
          <h1 class="page-title">${S.esc(T('문의 관리', 'Support tickets'))}</h1>
          <p class="page-sub">${S.esc(T('고객, 총판, 가맹 플랫폼의 문의를 카드 일련번호와 함께 보고 답변을 남깁니다.', 'Read and respond to customer, distributor, and platform inquiries linked directly to their cards.'))}</p>
        </div>
      </header>

      ${switchPrompt(['support', 'super'], '문의 답변은 고객 지원이나 최고 관리자가 기록할 수 있습니다.', 'Support or Super admin can reply to tickets.')}
      ${renderFeedback('ticket-reply')}

      <div class="stack-sm">
        ${tickets.map((tk) => {
          let card = null;
          if (tk.serial) { try { card = L.card(tk.serial); } catch (_) { card = null; } }
          return `
            <section class="panel">
              <div class="panel-header" style="margin-bottom:10px;">
                <div>
                  <div class="row-wrap" style="margin-bottom:6px;">
                    <span class="mono" style="font-weight:700;">${S.esc(tk.id)}</span>
                    <span class="tag tag-neutral">${S.esc(fromLabel(tk.from))}</span>
                    ${tk.status === 'open'
                      ? `<span class="tag tag-warn"><span aria-hidden="true">!</span>${S.esc(T('답변 대기', 'Open'))}</span>`
                      : `<span class="tag tag-ok"><span aria-hidden="true">✓</span>${S.esc(T('답변 완료', 'Answered'))}</span>`}
                  </div>
                  <h2 class="panel-title">${S.esc(topicLabel(tk.topic))}</h2>
                </div>
                <span class="req-meta">${S.esc(S.fmtDateTime(tk.ts, state.lang))}</span>
              </div>

              ${tk.serial ? `
                <div class="row-wrap" style="margin-bottom:12px;">
                  <span style="font-size:15px;color:var(--ink-muted);">${S.esc(T('연결된 카드', 'Linked card'))}:</span>
                  ${serialLinkBtn(tk.serial)}
                  ${card ? S.stateTag(card.state, state.lang) : ''}
                </div>` : ''}

              ${tk.status === 'open' ? `
                <form class="req-controls form-reply-ticket" data-ticket-id="${S.esc(tk.id)}">
                  <label for="reply-res-${S.esc(tk.id)}" class="sr-only">${S.esc(T('처리 결과', 'Resolution'))}</label>
                  <select id="reply-res-${S.esc(tk.id)}" class="select" style="width:auto;min-width:220px;">
                    <option value="guided">${S.esc(T('절차 안내 완료', 'Guided through steps'))}</option>
                    <option value="resent">${S.esc(T('재발송 승인 요청 안내', 'Resend request initiated'))}</option>
                    <option value="held">${S.esc(T('분실 멈춤 및 폐기 절차 안내', 'Hold & void procedure confirmed'))}</option>
                    <option value="explained">${S.esc(T('정산 일정 안내 완료', 'Settlement schedule confirmed'))}</option>
                  </select>
                  <button type="submit" class="btn btn-primary btn-sm">${S.esc(T('답변 기록', 'Record reply'))}</button>
                </form>` : `
                <p class="req-meta">
                  <strong>${S.esc(T('처리 결과', 'Result'))}:</strong> ${S.esc(S.reasonLabel(tk.result, state.lang))} ·
                  ${S.esc(S.actorName(L, tk.repliedBy, state.lang))} · ${S.esc(S.fmtDateTime(tk.repliedAt, state.lang))}
                </p>`}
            </section>`;
        }).join('')}
      </div>
    `;
  }

  /* ---------- 15. Alerts (이상 거래 살피기) ---------- */
  function renderAlerts() {
    const alerts = L.alerts().sort((a, b) => (a.status === 'open' ? 0 : 1) - (b.status === 'open' ? 0 : 1) || b.ts - a.ts);
    const explain = (a) => {
      if (a.rule === 'lost') {
        return {
          title: T('분실 · 도난 신고로 번호 범위가 일시 멈춤됨', 'Serial range placed on hold due to loss report'),
          why: T(`${S.dealerName(L, a.dealer, 'ko')}에서 ${a.batch} (${a.from}~${a.to}번) 분실이 신고되어 총판이 바로 멈췄습니다.`, `Lost parcel reported at ${S.dealerName(L, a.dealer, 'en')}; range ${a.batch} (#${a.from}-${a.to}) was immediately paused.`),
        };
      }
      if (a.rule === 'codeRetry') {
        return {
          title: T('등록 코드 여러 번 오입력으로 자동 잠금', 'Automatic lock after repeated registration code failures'),
          why: T(`같은 기기에서 등록 코드를 ${a.count || 5}회 틀려 추가 시도를 자동으로 막았습니다. 문의 관리에서 본인 확인 후 안내합니다.`, `Blocked after ${a.count || 5} consecutive invalid code attempts on one device. Confirm identity via Support tickets.`),
        };
      }
      if (a.rule === 'burst') {
        return {
          title: T('한 판매처에서 짧은 시간에 많은 카드가 켜짐', 'High-velocity activations at a single shop'),
          why: T(`${S.dealerName(L, a.dealer, 'ko')}에서 단시간에 ${a.count || 6}장이 연속으로 켜져 확인 대상으로 표시되었습니다.`, `${a.count || 6} cards were activated in rapid succession at ${S.dealerName(L, a.dealer, 'en')}.`),
        };
      }
      return { title: a.rule, why: '' };
    };

    return `
      <header class="page-header">
        <div>
          <h1 class="page-title">${S.esc(T('이상 거래 살피기', 'Alerts'))}</h1>
          <p class="page-sub">${S.esc(T('비정상적인 켜기, 등록 실패 반복, 분실 신고를 자동으로 잡아 사람에게 알립니다.', 'Automated flags for lost ranges, repeated code retries, and unusual activation bursts.'))}</p>
        </div>
      </header>

      ${switchPrompt(['logistics', 'support', 'super'], '이상 거래 확인 완료 처리는 물류 · 고객 지원 · 최고 관리자가 할 수 있습니다.', 'Logistics, Support, or Super admin can close reviewed alerts.')}
      ${renderFeedback('alert-close')}

      <div class="stack-sm">
        ${alerts.map((a) => {
          const ex = explain(a);
          return `
            <section class="panel">
              <div class="panel-header" style="margin-bottom:10px;">
                <div>
                  <div class="row-wrap" style="margin-bottom:6px;">
                    <span class="mono" style="font-weight:700;">${S.esc(a.id)}</span>
                    ${a.status === 'open'
                      ? `<span class="tag tag-danger"><span aria-hidden="true">!</span>${S.esc(T('확인 필요', 'Needs review'))}</span>`
                      : `<span class="tag tag-ok"><span aria-hidden="true">✓</span>${S.esc(T('확인 완료', 'Closed'))}</span>`}
                  </div>
                  <h2 class="panel-title">${S.esc(ex.title)}</h2>
                </div>
                <span class="req-meta">${S.esc(S.fmtDateTime(a.ts, state.lang))}</span>
              </div>
              <p style="margin:0 0 14px;">${S.esc(ex.why)}</p>
              <div class="row-wrap">
                ${a.batch ? `<button type="button" class="btn btn-subtle btn-sm" data-open-range="${S.esc(a.batch)}:${a.from}:${a.to}">${S.esc(T(`해당 카드 열기 (${a.batch} · ${a.from}~${a.to}번)`, `Open affected cards (${a.batch} #${a.from}-${a.to})`))}</button>` : ''}
                ${!a.batch && a.dealer ? `<button type="button" class="btn btn-subtle btn-sm" data-open-bc-shop="${S.esc(a.dealer)}">${S.esc(T(`${S.dealerName(L, a.dealer, 'ko')} 스캔 기록 보기`, `View ${S.dealerName(L, a.dealer, 'en')} scan records`))}</button>` : ''}
                ${!a.batch && !a.dealer ? `<button type="button" class="btn btn-subtle btn-sm" data-goto-menu="tickets">${S.esc(T('문의 관리 보기', 'Open Support tickets'))}</button>` : ''}
                ${a.status === 'open'
                  ? `<button type="button" class="btn btn-primary btn-sm" data-close-alert="${S.esc(a.id)}">${S.esc(T('확인 완료로 닫기', 'Mark reviewed & close'))}</button>`
                  : `<span class="req-meta">${S.esc(S.actorName(L, a.doneBy, state.lang))} · ${S.esc(S.fmtDateTime(a.doneAt, state.lang))}</span>`}
              </div>
            </section>`;
        }).join('')}
      </div>
    `;
  }

  /* ---------- 16. Reports (보고서) ---------- */
  function buildSeriesChartSVG(rows, mode) {
    const W = 720;
    const H = 220;
    const padL = 68;
    const padR = 16;
    const padT = 18;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const valsA = rows.map((r) => (mode === 'cards' ? r.activated : r.activatedCents / 100));
    const valsB = rows.map((r) => (mode === 'cards' ? r.registered : r.spentCents / 100));
    const maxVal = Math.max(1, ...valsA, ...valsB);
    const stepW = plotW / rows.length;
    const barW = Math.max(6, Math.floor((stepW - 8) / 2));

    const yOf = (v) => padT + plotH - (v / maxVal) * plotH;
    const ticks = [0, Math.round(maxVal / 2), Math.ceil(maxVal)];

    const grid = ticks.map((tk) => {
      const y = yOf(tk);
      const lbl = mode === 'cards' ? S.fmtNum(tk) : `$${S.fmtNum(tk)}`;
      return `
        <line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#e2e7f0" stroke-width="1"/>
        <text x="${padL - 8}" y="${y + 5}" text-anchor="end" fill="#4e5a73" font-size="15" font-family="var(--font-mono)">${S.esc(lbl)}</text>`;
    }).join('');

    const bars = rows.map((r, i) => {
      const x0 = padL + i * stepW + (stepW - barW * 2 - 2) / 2;
      const hA = (valsA[i] / maxVal) * plotH;
      const hB = (valsB[i] / maxVal) * plotH;
      const showLabel = i === 0 || i === rows.length - 1 || i % 3 === 0;
      return `
        <rect x="${x0}" y="${padT + plotH - hA}" width="${barW}" height="${Math.max(1, hA)}" rx="2" fill="#1b47db">
          <title>${S.esc(S.fmtDayShort(r.day, state.lang))}: ${mode === 'cards' ? valsA[i] : S.fmtMoney(r.activatedCents)}</title>
        </rect>
        <rect x="${x0 + barW + 2}" y="${padT + plotH - hB}" width="${barW}" height="${Math.max(1, hB)}" rx="2" fill="#0f633c">
          <title>${S.esc(S.fmtDayShort(r.day, state.lang))}: ${mode === 'cards' ? valsB[i] : S.fmtMoney(r.spentCents)}</title>
        </rect>
        ${showLabel ? `<text x="${x0 + barW + 1}" y="${H - 8}" text-anchor="middle" fill="#4e5a73" font-size="15">${S.esc(S.fmtDayShort(r.day, state.lang))}</text>` : ''}`;
    }).join('');

    return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${S.esc(mode === 'cards' ? T('최근 14일 카드 켜짐 및 등록 추이', '14-day activations and registrations') : T('최근 14일 판매액 및 사용액 추이', '14-day sales and spending'))}">${grid}${bars}</svg>`;
  }

  function renderReports() {
    const rows14 = L.series(14);
    const totAct = rows14.reduce((s, r) => s + r.activated, 0);
    const totReg = rows14.reduce((s, r) => s + r.registered, 0);
    const totActCents = rows14.reduce((s, r) => s + r.activatedCents, 0);
    const totSpentCents = rows14.reduce((s, r) => s + r.spentCents, 0);

    const allCards = L.cards();
    const pockets = L.pockets();

    const byDist = Object.keys(L.DISTS).map((d) => {
      const list = allCards.filter((c) => c.dist === d);
      const sold = list.filter((c) => ['active', 'registered', 'spent'].includes(c.state));
      const reg = list.filter((c) => ['registered', 'spent'].includes(c.state));
      const spent = list.reduce((s, c) => s + c.spent, 0);
      return { dist: d, issued: list.length, sold: sold.length, reg: reg.length, soldCents: sold.reduce((s, c) => s + c.usd * 100, 0), spent, deposit: pockets.deposits[d] || 0 };
    });

    const byUsd = L.USDS.map((u) => {
      const list = allCards.filter((c) => c.usd === u);
      const sold = list.filter((c) => ['active', 'registered', 'spent'].includes(c.state));
      const spent = list.reduce((s, c) => s + c.spent, 0);
      return { usd: u, total: list.length, sold: sold.length, soldCents: sold.reduce((s, c) => s + c.usd * 100, 0), spent };
    });
    const maxUsdSold = Math.max(1, ...byUsd.map((x) => x.soldCents));

    return `
      <header class="page-header">
        <div>
          <h1 class="page-title">${S.esc(T('보고서', 'Reports'))}</h1>
          <p class="page-sub">${S.esc(T('모든 숫자는 장부에서 바로 계산합니다. 따로 고친 표를 쓰지 않습니다.', 'Every figure and chart is computed directly from the live ledger.'))}</p>
        </div>
      </header>

      <section class="ledger-strip cols-4" aria-label="${S.esc(T('최근 14일 합계', '14-day totals'))}">
        <div class="ledger-cell">
          <span class="ledger-cell-label">${S.esc(T('14일 켜진 카드', '14d activated'))}</span>
          <span class="ledger-cell-val">${S.esc(S.fmtCards(totAct, state.lang))}</span>
        </div>
        <div class="ledger-cell">
          <span class="ledger-cell-label">${S.esc(T('14일 지갑 등록', '14d registered'))}</span>
          <span class="ledger-cell-val">${S.esc(S.fmtCards(totReg, state.lang))}</span>
        </div>
        <div class="ledger-cell">
          <span class="ledger-cell-label">${S.esc(T('14일 판매 액면가', '14d sales value'))}</span>
          <span class="ledger-cell-val">${S.esc(S.fmtMoney(totActCents))}</span>
        </div>
        <div class="ledger-cell">
          <span class="ledger-cell-label">${S.esc(T('14일 크레딧 사용액', '14d spent value'))}</span>
          <span class="ledger-cell-val">${S.esc(S.fmtMoney(totSpentCents))}</span>
        </div>
      </section>

      <div class="grid-2 grid-2-equal">
        <section class="panel" aria-labelledby="rep-c1-h">
          <h2 class="panel-title" id="rep-c1-h" style="margin-bottom:10px;">${S.esc(T('최근 14일 판매 · 등록 장수', '14-day cards activated & registered'))}</h2>
          <div class="chart-legend">
            <span class="legend-item"><span class="legend-swatch" style="background:#1b47db;"></span>${S.esc(T('켜짐 (판매)', 'Activated'))}</span>
            <span class="legend-item"><span class="legend-swatch" style="background:#0f633c;"></span>${S.esc(T('지갑 등록', 'Registered'))}</span>
          </div>
          <div class="chart-wrap">${buildSeriesChartSVG(rows14, 'cards')}</div>
        </section>

        <section class="panel" aria-labelledby="rep-c2-h">
          <h2 class="panel-title" id="rep-c2-h" style="margin-bottom:10px;">${S.esc(T('최근 14일 판매액 · 사용액 (USD)', '14-day sales & spending (USD)'))}</h2>
          <div class="chart-legend">
            <span class="legend-item"><span class="legend-swatch" style="background:#1b47db;"></span>${S.esc(T('켜진 금액', 'Activated value'))}</span>
            <span class="legend-item"><span class="legend-swatch" style="background:#0f633c;"></span>${S.esc(T('사용 금액', 'Spent value'))}</span>
          </div>
          <div class="chart-wrap">${buildSeriesChartSVG(rows14, 'money')}</div>
        </section>
      </div>

      <section class="panel" aria-labelledby="rep-dist-h">
        <div class="panel-header">
          <div><h2 class="panel-title" id="rep-dist-h">${S.esc(T('총판별 실적', 'Performance by distributor'))}</h2></div>
        </div>
        <table class="data-table">
          <thead>
            <tr>
              <th>${S.esc(T('총판', 'Distributor'))}</th>
              <th class="num-col">${S.esc(T('발행 수량', 'Issued'))}</th>
              <th class="num-col">${S.esc(T('켜진 카드', 'Activated'))}</th>
              <th class="num-col">${S.esc(T('등록 카드', 'Registered'))}</th>
              <th class="num-col">${S.esc(T('판매 금액', 'Sales value'))}</th>
              <th class="num-col">${S.esc(T('사용 금액', 'Spent'))}</th>
            </tr>
          </thead>
          <tbody>
            ${byDist.map((r) => `
              <tr>
                <td data-label="${S.esc(T('총판', 'Distributor'))}"><strong>${S.esc(S.distName(L, r.dist, state.lang))}</strong></td>
                <td data-label="${S.esc(T('발행 수량', 'Issued'))}" class="num-col">${S.esc(S.fmtCards(r.issued, state.lang))}</td>
                <td data-label="${S.esc(T('켜진 카드', 'Activated'))}" class="num-col">${S.esc(S.fmtCards(r.sold, state.lang))}</td>
                <td data-label="${S.esc(T('등록 카드', 'Registered'))}" class="num-col">${S.esc(S.fmtCards(r.reg, state.lang))}</td>
                <td data-label="${S.esc(T('판매 금액', 'Sales value'))}" class="num-col"><strong>${S.esc(S.fmtMoney(r.soldCents))}</strong></td>
                <td data-label="${S.esc(T('사용 금액', 'Spent'))}" class="num-col">${S.esc(S.fmtMoney(r.spent))}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      </section>

      <section class="panel" aria-labelledby="rep-usd-h">
        <div class="panel-header">
          <div><h2 class="panel-title" id="rep-usd-h">${S.esc(T('권종별 실적', 'Performance by denomination'))}</h2></div>
        </div>
        <table class="data-table">
          <thead>
            <tr>
              <th>${S.esc(T('권종', 'Value'))}</th>
              <th class="num-col">${S.esc(T('전체 발행', 'Issued'))}</th>
              <th class="num-col">${S.esc(T('판매 완료', 'Activated'))}</th>
              <th class="num-col">${S.esc(T('판매액', 'Sales value'))}</th>
              <th class="num-col">${S.esc(T('사용액', 'Spent'))}</th>
              <th>${S.esc(T('비중', 'Share'))}</th>
            </tr>
          </thead>
          <tbody>
            ${byUsd.map((r) => `
              <tr>
                <td data-label="${S.esc(T('권종', 'Value'))}" class="num"><strong>$${S.fmtNum(r.usd)}</strong></td>
                <td data-label="${S.esc(T('전체 발행', 'Issued'))}" class="num-col">${S.esc(S.fmtCards(r.total, state.lang))}</td>
                <td data-label="${S.esc(T('판매 완료', 'Activated'))}" class="num-col">${S.esc(S.fmtCards(r.sold, state.lang))}</td>
                <td data-label="${S.esc(T('판매액', 'Sales value'))}" class="num-col"><strong>${S.esc(S.fmtMoney(r.soldCents))}</strong></td>
                <td data-label="${S.esc(T('사용액', 'Spent'))}" class="num-col">${S.esc(S.fmtMoney(r.spent))}</td>
                <td data-label="${S.esc(T('비중', 'Share'))}">
                  <div class="bar-meter"><div class="bar-meter-fill" style="width:${Math.round((r.soldCents / maxUsdSold) * 100)}%"></div></div>
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </section>
    `;
  }

  /* ---------- 17. Admins (관리자 관리) ---------- */
  function renderAdmins() {
    const allLog = L.log();
    const filteredLog = allLog.filter((e) => {
      if (state.adminActorFilter !== 'all' && e.by !== state.adminActorFilter) return false;
      if (state.adminTypeFilter !== 'all' && e.type !== state.adminTypeFilter) return false;
      return true;
    }).slice(0, 60);

    const logTypes = ['request', 'approve', 'reject', 'print', 'receive', 'ship', 'confirm', 'activate', 'undo', 'register', 'spend', 'hold', 'reply', 'alertDone'];

    return `
      <header class="page-header">
        <div>
          <h1 class="page-title">${S.esc(T('관리자 관리', 'Admins & Activity Log'))}</h1>
          <p class="page-sub">${S.esc(T('본사 담당자 열 명의 역할과 금지된 일을 확인합니다. 한 사람이 신청과 승인을 모두 할 수 없습니다.', 'All 10 HQ staff, their roles, explicit prohibitions, and the immutable append-only activity log.'))}</p>
        </div>
      </header>

      <section class="panel" aria-labelledby="admins-people-h">
        <div class="panel-header">
          <div>
            <h2 class="panel-title" id="admins-people-h">${S.esc(T('본사 관리자 10명과 권한 경계', '10 HQ staff & permission boundaries'))}</h2>
            <p class="panel-desc">${S.esc(T('발행과 자금은 같은 사람이 맡지 않습니다. 감사는 모든 기록을 읽지만 어떤 것도 바꿀 수 없습니다.', 'Issuance and Funds are strictly separated. Auditors can read every record but cannot modify anything.'))}</p>
          </div>
        </div>
        <table class="data-table">
          <thead>
            <tr>
              <th>${S.esc(T('이름', 'Person'))}</th>
              <th>${S.esc(T('맡은 일', 'Role'))}</th>
              <th>${S.esc(T('할 수 있는 것', 'May do'))}</th>
              <th>${S.esc(T('할 수 없는 것', 'May not do'))}</th>
              <th>${S.esc(T('전환', 'Switch'))}</th>
            </tr>
          </thead>
          <tbody>
            ${S.HQ_ACTOR_IDS.map((id) => {
              const a = L.ACTORS[id];
              const rm = S.ROLE_META[a.role];
              const isCur = state.actor === id;
              return `
                <tr>
                  <td data-label="${S.esc(T('이름', 'Person'))}"><strong>${S.esc(a[state.lang])}</strong></td>
                  <td data-label="${S.esc(T('맡은 일', 'Role'))}">${S.esc(rm[state.lang])}</td>
                  <td data-label="${S.esc(T('할 수 있는 것', 'May do'))}">${S.esc(rm.can[state.lang])}</td>
                  <td data-label="${S.esc(T('할 수 없는 것', 'May not do'))}" style="color:var(--danger-ink);">${S.esc(rm.cannot[state.lang])}</td>
                  <td data-label="${S.esc(T('전환', 'Switch'))}">
                    ${isCur
                      ? `<span class="tag tag-brand">${S.esc(T('현재 선택됨', 'Active'))}</span>`
                      : `<button type="button" class="btn btn-secondary btn-sm" data-switch-actor="${S.esc(id)}">${S.esc(T('전환', 'Switch'))}</button>`}
                  </td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>
      </section>

      <section class="panel" aria-labelledby="admins-log-h">
        <div class="panel-header">
          <div>
            <h2 class="panel-title" id="admins-log-h">${S.esc(T(`전체 활동 기록 (총 ${S.fmtNum(allLog.length)}건 중 최근 ${filteredLog.length}건)`, `Activity log (${filteredLog.length} of ${S.fmtNum(allLog.length)} events)`))}</h2>
            <p class="panel-desc">${S.esc(T('모든 일은 지우지 않고 덧붙입니다. 관리자도 이 기록을 지울 수 없습니다.', 'Append-only audit trail. Even Super admins cannot erase or edit entries.'))}</p>
          </div>
        </div>
        <div class="filter-bar">
          <label for="log-actor-filter" class="sr-only">${S.esc(T('담당자 필터', 'Actor filter'))}</label>
          <select id="log-actor-filter" class="select">
            <option value="all" ${state.adminActorFilter === 'all' ? 'selected' : ''}>${S.esc(T('모든 사람', 'All actors'))}</option>
            ${Object.keys(L.ACTORS).map((id) => `<option value="${id}" ${state.adminActorFilter === id ? 'selected' : ''}>${S.esc(S.actorName(L, id, state.lang))}</option>`).join('')}
          </select>
          <label for="log-type-filter" class="sr-only">${S.esc(T('유형 필터', 'Type filter'))}</label>
          <select id="log-type-filter" class="select">
            <option value="all" ${state.adminTypeFilter === 'all' ? 'selected' : ''}>${S.esc(T('모든 기록', 'All event types'))}</option>
            ${logTypes.map((tp) => `<option value="${tp}" ${state.adminTypeFilter === tp ? 'selected' : ''}>${S.esc(tp)}</option>`).join('')}
          </select>
        </div>
        ${filteredLog.length ? `
          <table class="data-table">
            <thead>
              <tr>
                <th>${S.esc(T('시각', 'Time'))}</th>
                <th>${S.esc(T('사람', 'Actor'))}</th>
                <th>${S.esc(T('내용', 'Event'))}</th>
                <th>${S.esc(T('대상', 'Target'))}</th>
                <th class="num-col">${S.esc(T('금액', 'Amount'))}</th>
              </tr>
            </thead>
            <tbody>
              ${filteredLog.map((e) => {
                const info = S.describeEvent(L, e, state.lang);
                return `
                  <tr>
                    <td data-label="${S.esc(T('시각', 'Time'))}" class="num">${S.esc(S.fmtDateTime(e.ts, state.lang))}</td>
                    <td data-label="${S.esc(T('사람', 'Actor'))}">${S.esc(S.actorName(L, e.by, state.lang))}</td>
                    <td data-label="${S.esc(T('내용', 'Event'))}">${S.esc(info.label)}</td>
                    <td data-label="${S.esc(T('대상', 'Target'))}">${info.serial ? serialLinkBtn(info.serial) : `<span class="mono">${S.esc(info.target)}</span>`}</td>
                    <td data-label="${S.esc(T('금액', 'Amount'))}" class="num-col">${S.esc(info.money || '-')}</td>
                  </tr>`;
              }).join('')}
            </tbody>
          </table>` : `<div class="empty-state">${S.esc(T('조건에 맞는 기록이 없습니다.', 'No events match this filter.'))}</div>`}
      </section>
    `;
  }

  const MENU_RENDERERS = {
    dashboard: renderDashboard,
    issuance: renderIssuance,
    serials: renderSerials,
    barcodes: renderBarcodes,
    vendors: renderVendors,
    stock: renderStock,
    shipping: renderShipping,
    online: renderOnline,
    deposits: renderDeposits,
    funds: renderFunds,
    distributors: renderDistributors,
    platforms: renderPlatforms,
    members: renderMembers,
    tickets: renderTickets,
    alerts: renderAlerts,
    reports: renderReports,
    admins: renderAdmins,
  };

  /* ---------- Sidebar subtle counts ---------- */
  function menuIndicator(id) {
    const checks = L.checks();
    const pending = L.requests('pending');
    if (id === 'dashboard') {
      const broken = checks.filter((c) => !c.ok).length;
      return broken ? `<span class="hq-nav-alert">! ${broken}</span>` : '';
    }
    if (id === 'issuance') {
      const n = pending.filter((q) => q.kind === 'issue').length;
      return n ? `<span class="hq-nav-meta">${n}</span>` : '';
    }
    if (id === 'vendors') {
      const n = pending.filter((q) => q.kind === 'print').length;
      return n ? `<span class="hq-nav-meta">${n}</span>` : '';
    }
    if (id === 'stock') {
      const n = pending.filter((q) => q.kind === 'release' || q.kind === 'void').length;
      return n ? `<span class="hq-nav-meta">${n}</span>` : '';
    }
    if (id === 'shipping') {
      const n = L.distOrders().filter((o) => o.status === 'open').length
        + L.shipments().filter((s) => !s.confirmedAt).length
        + pending.filter((q) => q.kind === 'bulk').length;
      return n ? `<span class="hq-nav-meta">${n}</span>` : '';
    }
    if (id === 'online') {
      const n = L.orders().filter((o) => o.status === 'awaiting' || o.status === 'bounced').length
        + pending.filter((q) => q.kind === 'refundOnline' || q.kind === 'resend').length;
      return n ? `<span class="hq-nav-meta">${n}</span>` : '';
    }
    if (id === 'deposits') {
      const n = pending.filter((q) => q.kind === 'deposit').length;
      return n ? `<span class="hq-nav-meta">${n}</span>` : '';
    }
    if (id === 'funds') {
      const n = pending.filter((q) => q.kind === 'settle' || q.kind === 'payout').length;
      return n ? `<span class="hq-nav-meta">${n}</span>` : '';
    }
    if (id === 'tickets') {
      const n = L.tickets().filter((t) => t.status === 'open').length;
      return n ? `<span class="hq-nav-meta">${n}</span>` : '';
    }
    if (id === 'alerts') {
      const n = L.alerts().filter((a) => a.status === 'open').length;
      return n ? `<span class="hq-nav-meta">${n}</span>` : '';
    }
    return '';
  }

  /* ---------- Full Shell Render ---------- */
  function render() {
    document.documentElement.lang = state.lang;
    const curMenuObj = S.HQ_MENUS.find((m) => m.id === state.menu) || S.HQ_MENUS[0];
    document.title = state.lang === 'en'
      ? `${curMenuObj.en} · SceneDeal Gift Card HQ (Demo)`
      : `${curMenuObj.ko} · SceneDeal 기프트카드 본사 관리 (시연)`;

    const checks = L.checks();
    const showDistActors = state.menu === 'shipping' || S.DIST_ACTOR_IDS.includes(state.actor);

    const actorOptionsHtml = `
      <optgroup label="${S.esc(T('본사 담당자 (10명)', 'HQ staff (10)'))}">
        ${S.HQ_ACTOR_IDS.map((id) => `<option value="${id}" ${state.actor === id ? 'selected' : ''}>${S.esc(S.actorName(L, id, state.lang))} · ${S.esc(S.actorRoleName(L, id, state.lang))}</option>`).join('')}
      </optgroup>
      ${showDistActors ? `
        <optgroup label="${S.esc(T('총판 담당자 (이 화면용)', 'Distributor managers (this page)'))}">
          ${S.DIST_ACTOR_IDS.map((id) => `<option value="${id}" ${state.actor === id ? 'selected' : ''}>${S.esc(S.actorName(L, id, state.lang))}</option>`).join('')}
        </optgroup>` : ''}
    `;

    const mainContent = (MENU_RENDERERS[state.menu] || renderDashboard)();
    state.prevLogLen = L.log().length;

    rootEl.innerHTML = `
      <header class="hq-topbar">
        <div class="hq-topbar-left">
          <button type="button" class="hq-menu-toggle" id="btn-mobile-nav" aria-label="${S.esc(T('메뉴 열기', 'Open menu'))}" aria-expanded="${state.mobileNavOpen ? 'true' : 'false'}">
            ${S.esc(T('메뉴', 'Menu'))}
          </button>
          <div class="hq-brand">
            <span class="hq-brand-mark" aria-hidden="true"></span>
            <span class="hq-brand-title">${S.esc(T('크레딧 기프트카드 · 본사 관리', 'Credit Gift Card · HQ'))}</span>
            <span class="hq-demo-mark">${S.esc(T('시연', 'Demo'))}</span>
          </div>
        </div>
        <div class="hq-topbar-right">
          <div class="actor-switcher">
            <label for="actor-select">${S.esc(T('담당자', 'Person'))}</label>
            <select id="actor-select" class="select actor-select" aria-label="${S.esc(T('담당자 전환', 'Switch active person'))}">
              ${actorOptionsHtml}
            </select>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-lang">
            ${state.lang === 'en' ? '한국어' : 'English'}
          </button>
        </div>
      </header>

      <div class="hq-body">
        <div class="hq-sidebar-backdrop${state.mobileNavOpen ? ' open' : ''}" id="sidebar-backdrop"></div>
        <aside class="hq-sidebar${state.mobileNavOpen ? ' open' : ''}" aria-label="${S.esc(T('본사 메뉴', 'HQ navigation'))}">
          <div>
            <div class="hq-sidebar-mobile-head">
              <strong>${S.esc(T('본사 메뉴 (17)', 'HQ Menus (17)'))}</strong>
              <button type="button" class="btn btn-secondary btn-sm" id="btn-close-nav">${S.esc(T('닫기', 'Close'))}</button>
            </div>
            <nav>
              <ul class="hq-nav-list">
                ${S.HQ_MENUS.map((m) => `
                  <li>
                    <button type="button" class="hq-nav-btn" data-goto-menu="${m.id}" ${m.id === state.menu ? 'aria-current="page"' : ''}>
                      <span>${S.esc(m[state.lang])}</span>
                      ${menuIndicator(m.id)}
                    </button>
                  </li>`).join('')}
              </ul>
            </nav>
          </div>

          <details class="demo-controls" id="demo-controls-details" ${state.demoOpen ? 'open' : ''}>
            <summary>
              <span>${S.esc(T('시연 도구', 'Demo controls'))}</span>
              <span aria-hidden="true">${state.demoOpen ? '−' : '+'}</span>
            </summary>
            <div class="demo-controls-body">
              <p class="field-hint">${S.esc(T('일일 검증 식을 일부러 어긋나게 하거나 바로잡습니다.', 'Break or repair any of the 4 daily checks.'))}</p>
              <div class="demo-check-grid">
                ${checks.map((c) => `
                  <button type="button" class="demo-check-btn${c.ok ? '' : ' is-broken'}" data-demo-toggle-check="${c.id}">
                    ${c.ok
                      ? S.esc(T(`식 ${c.id} 깨기`, `Break #${c.id}`))
                      : S.esc(T(`식 ${c.id} 복구`, `Fix #${c.id}`))}
                  </button>`).join('')}
              </div>
              <div class="demo-links">
                <a class="btn btn-secondary btn-sm" href="${S.esc(S.shopHref('H00-S1', 100, state.lang))}" target="_blank" rel="noopener">${S.esc(T('가게 판매 화면 (새 탭)', 'Shop counter (new tab)'))}</a>
                <a class="btn btn-secondary btn-sm" href="${S.esc(S.flowTapHref(100, state.lang))}" target="_blank" rel="noopener">${S.esc(T('받는 사람 휴대폰 (새 탭)', 'Recipient phone (new tab)'))}</a>
              </div>
              ${state.confirmReset ? `
                <div class="notice notice-warn" style="padding:10px 12px;">
                  <p style="font-size:15px;margin-bottom:8px;">${S.esc(T('모든 시연 기록을 처음 상태로 되돌릴까요?', 'Reset all demo events to initial seed?'))}</p>
                  <div class="row-wrap">
                    <button type="button" class="btn btn-danger btn-sm" id="btn-reset-confirm">${S.esc(T('초기화 실행', 'Confirm reset'))}</button>
                    <button type="button" class="btn btn-secondary btn-sm" id="btn-reset-cancel">${S.esc(T('취소', 'Cancel'))}</button>
                  </div>
                </div>` : `
                <button type="button" class="btn btn-danger-outline btn-sm" id="btn-reset-ask" style="width:100%;">
                  ${S.esc(T('시연 장부 초기화', 'Reset demo ledger'))}
                </button>`}
            </div>
          </details>
        </aside>

        <main class="hq-main" id="hq-main" tabindex="-1">
          <div class="hq-container">
            ${mainContent}
          </div>
        </main>
      </div>
    `;

    bindEvents();
  }

  /* ---------- Event Binding ---------- */
  function bindEvents() {
    // Topbar & Sidebar
    const mobileBtn = document.getElementById('btn-mobile-nav');
    if (mobileBtn) mobileBtn.addEventListener('click', () => { state.mobileNavOpen = !state.mobileNavOpen; render(); });
    const closeNav = document.getElementById('btn-close-nav');
    if (closeNav) closeNav.addEventListener('click', () => { state.mobileNavOpen = false; render(); });
    const backdrop = document.getElementById('sidebar-backdrop');
    if (backdrop) backdrop.addEventListener('click', () => { state.mobileNavOpen = false; render(); });

    const actorSel = document.getElementById('actor-select');
    if (actorSel) {
      actorSel.addEventListener('change', (e) => {
        state.actor = e.target.value;
        state.feedback = {};
        render();
      });
    }

    const langBtn = document.getElementById('btn-lang');
    if (langBtn) {
      langBtn.addEventListener('click', () => {
        state.lang = state.lang === 'ko' ? 'en' : 'ko';
        const url = buildUrl(state.menu, state.lang, {
          serial: state.menu === 'serials' && !state.rangeBatch ? state.serial : null,
          batch: state.menu === 'serials' ? state.rangeBatch : null,
          from: state.rangeFrom,
          to: state.rangeTo,
        });
        history.replaceState({}, '', url);
        render();
      });
    }

    const demoDetails = document.getElementById('demo-controls-details');
    if (demoDetails) {
      demoDetails.addEventListener('toggle', () => { state.demoOpen = demoDetails.open; });
    }

    // Navigation & Cross-links
    rootEl.querySelectorAll('[data-goto-menu]').forEach((el) => {
      el.addEventListener('click', () => navigate(el.getAttribute('data-goto-menu')));
    });

    rootEl.querySelectorAll('[data-open-serial]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        navigate('serials', { serial: el.getAttribute('data-open-serial') });
      });
    });

    rootEl.querySelectorAll('[data-open-range]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        const [batch, from, to] = el.getAttribute('data-open-range').split(':');
        navigate('serials', { batch, from: Number(from), to: Number(to) });
      });
    });

    rootEl.querySelectorAll('[data-open-bc-shop]').forEach((el) => {
      el.addEventListener('click', () => {
        navigate('barcodes', { barcodeShop: el.getAttribute('data-open-bc-shop') });
      });
    });

    rootEl.querySelectorAll('[data-switch-actor]').forEach((el) => {
      el.addEventListener('click', () => {
        state.actor = el.getAttribute('data-switch-actor');
        state.feedback = {};
        render();
      });
    });

    // Demo controls
    rootEl.querySelectorAll('[data-demo-toggle-check]').forEach((el) => {
      el.addEventListener('click', () => {
        const n = Number(el.getAttribute('data-demo-toggle-check'));
        const ck = L.checks().find((c) => c.id === n);
        if (ck && ck.ok) {
          L.breakCheck(n);
          if (state.menu === 'dashboard') window.scrollTo({ top: 0, behavior: 'auto' });
        } else {
          L.fixCheck(n);
        }
      });
    });

    rootEl.querySelectorAll('[data-demo-fix]').forEach((el) => {
      el.addEventListener('click', () => {
        L.fixCheck(Number(el.getAttribute('data-demo-fix')));
      });
    });

    const resetAsk = document.getElementById('btn-reset-ask');
    if (resetAsk) resetAsk.addEventListener('click', () => { state.confirmReset = true; render(); });
    const resetCancel = document.getElementById('btn-reset-cancel');
    if (resetCancel) resetCancel.addEventListener('click', () => { state.confirmReset = false; render(); });
    const resetConfirm = document.getElementById('btn-reset-confirm');
    if (resetConfirm) {
      resetConfirm.addEventListener('click', () => {
        state.confirmReset = false;
        state.feedback = {};
        L.resetAll();
      });
    }

    // Dashboard: Run checks now
    const runChecksBtn = document.getElementById('btn-run-checks');
    if (runChecksBtn) {
      runChecksBtn.addEventListener('click', () => {
        state.lastCheckRanAt = Date.now();
        const broken = L.checks().filter((c) => !c.ok);
        setFeedback(
          'dash-checks',
          broken.length ? 'danger' : 'ok',
          broken.length
            ? T(`지금 맞춰 본 결과 식 ${broken.map((c) => c.id).join(', ')}번이 어긋나 있습니다.`, `Live check found mismatch on Check #${broken.map((c) => c.id).join(', ')}.`)
            : T('지금 맞춰 봤습니다. 네 식이 모두 맞습니다.', 'Checked live: all four equations are balanced.')
        );
        render();
      });
    }

    // Two-person Approve / Reject buttons (all pages)
    rootEl.querySelectorAll('[data-approve-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-approve-id');
        try {
          L.approve(id, state.actor);
          setFeedback(`req-${id}`, 'ok', T(`승인 완료 (${id})`, `Approved (${id})`));
        } catch (err) {
          setFeedback(`req-${id}`, 'danger', S.describeHqError(L, err, state.lang));
          render();
        }
      });
    });

    rootEl.querySelectorAll('[data-reject-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-reject-id');
        const reasonInput = rootEl.querySelector(`[data-reject-reason="${id}"]`);
        const reason = reasonInput ? reasonInput.value.trim() : '';
        try {
          L.reject(id, state.actor, reason);
        } catch (err) {
          setFeedback(`req-${id}`, 'danger', S.describeHqError(L, err, state.lang));
          render();
        }
      });
    });

    // Issuance form
    const formIssue = document.getElementById('form-issue');
    if (formIssue) {
      const syncIssue = () => {
        state.issueForm = {
          dist: document.getElementById('issue-dist').value,
          usd: Number(document.getElementById('issue-usd').value),
          qty: Number(document.getElementById('issue-qty').value),
          samples: Number(document.getElementById('issue-samples').value),
        };
      };
      ['issue-dist', 'issue-usd', 'issue-qty', 'issue-samples'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('change', () => { syncIssue(); render(); });
      });
      formIssue.addEventListener('submit', (e) => {
        e.preventDefault();
        syncIssue();
        try {
          const req = L.request('issue', { ...state.issueForm }, state.actor);
          setFeedback('issue-form', 'ok', T(`승인 요청(${req.id})을 보냈습니다. 다른 발행 담당이나 최고 관리자가 승인하면 번호가 만들어집니다.`, `Request ${req.id} submitted. Switch to another Issuance person or Super admin to approve.`));
          render();
        } catch (err) {
          setFeedback('issue-form', 'danger', S.describeHqError(L, err, state.lang));
          render();
        }
      });
    }

    // Send to print (Issuance + Vendors)
    rootEl.querySelectorAll('[data-send-print]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const batch = btn.getAttribute('data-send-print');
        try {
          L.request('print', { batch }, state.actor);
          setFeedback('issue-print', 'ok', T(`${S.batchLabel(batch, 'ko')} 발주를 신청했습니다. 다른 사람이 승인하면 인쇄소로 넘어갑니다.`, `Print order requested for ${S.batchLabel(batch, 'en')}. It goes to the printer once someone else approves.`));
          setFeedback('vendor-print', 'ok', T(`${S.batchLabel(batch, 'ko')} 발주를 신청했습니다. 다른 사람이 승인하면 인쇄소로 넘어갑니다.`, `Print order requested for ${S.batchLabel(batch, 'en')}. It goes to the printer once someone else approves.`));
          render();
        } catch (err) {
          const msg = S.describeHqError(L, err, state.lang);
          setFeedback('issue-print', 'danger', msg);
          setFeedback('vendor-print', 'danger', msg);
          render();
        }
      });
    });

    // Receive printed batch (Vendors)
    rootEl.querySelectorAll('.form-receive-batch').forEach((form) => {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const batch = form.getAttribute('data-batch');
        const inp = form.querySelector('input[type="number"]');
        const count = Number(inp.value);
        try {
          L.receive(batch, count, state.actor);
          setFeedback('vendor-receive', 'ok', T(`${batch} 검수와 본사 창고 입고를 마쳤습니다.`, `Batch ${batch} inspected and entered HQ stock.`));
          render();
        } catch (err) {
          setFeedback('vendor-receive', 'danger', S.describeHqError(L, err, state.lang));
          render();
        }
      });
    });

    // Serials search + range search
    const formSer = document.getElementById('form-serial-search');
    if (formSer) {
      formSer.addEventListener('submit', (e) => {
        e.preventDefault();
        const q = document.getElementById('serial-search-input').value.trim();
        state.serialQuery = q;
        state.rangeBatch = '';
        try {
          const card = L.card(q);
          state.serial = card.serial;
          state.serialQuery = card.serial;
          state.serialError = null;
          navigate('serials', { serial: card.serial });
        } catch (err) {
          state.serialError = err;
          render();
        }
      });
    }

    const formRange = document.getElementById('form-range-search');
    if (formRange) {
      formRange.addEventListener('submit', (e) => {
        e.preventDefault();
        navigate('serials', {
          batch: document.getElementById('range-batch').value,
          from: Number(document.getElementById('range-from').value) || 1,
          to: Number(document.getElementById('range-to').value) || 20,
        });
      });
    }

    const toggleBc = document.getElementById('btn-toggle-serial-barcode');
    if (toggleBc) {
      toggleBc.addEventListener('click', () => {
        state.showBarcodeOnSerial = !state.showBarcodeOnSerial;
        render();
      });
    }

    // Barcodes
    const formBc = document.getElementById('form-barcode');
    if (formBc) {
      formBc.addEventListener('submit', (e) => {
        e.preventDefault();
        state.barcodeBatch = document.getElementById('bc-batch').value;
        state.barcodeStart = Number(document.getElementById('bc-start').value) || 1;
        render();
      });
    }
    rootEl.querySelectorAll('[data-bc-start]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.barcodeStart = Number(btn.getAttribute('data-bc-start')) || 1;
        render();
      });
    });
    const bcMode = document.getElementById('bc-filter-mode');
    if (bcMode) bcMode.addEventListener('change', (e) => { state.barcodeFilter = e.target.value; render(); });
    const bcShop = document.getElementById('bc-filter-shop');
    if (bcShop) bcShop.addEventListener('change', (e) => { state.barcodeShop = e.target.value; render(); });

    // Stocktake + Release / Void
    const formSt = document.getElementById('form-stocktake');
    if (formSt) {
      const stBatchEl = document.getElementById('st-batch');
      if (stBatchEl) {
        stBatchEl.addEventListener('change', () => {
          state.stocktakeForm.batch = stBatchEl.value;
          state.stocktakeForm.count = '';
          render();
        });
      }
      formSt.addEventListener('submit', (e) => {
        e.preventDefault();
        const batch = document.getElementById('st-batch').value;
        const count = Number(document.getElementById('st-count').value);
        state.stocktakeForm = { batch, count };
        try {
          const res = L.stocktake(batch, count, state.actor);
          if (res.ok) {
            setFeedback('stocktake', 'ok', T(`실사 수량이 장부와 일치합니다 (${S.fmtCards(res.expected, 'ko')}).`, `Stocktake matches the ledger (${S.fmtCards(res.expected, 'en')}).`));
          } else {
            setFeedback('stocktake', 'danger', T(`실사 수량(${count}장)이 장부(${res.expected}장)와 달라 해당 본사 재고 범위를 일시 멈춤 처리했습니다.`, `Count (${count}) differed from ledger (${res.expected}). The entire HQ range has been placed on hold.`));
          }
          render();
        } catch (err) {
          setFeedback('stocktake', 'danger', S.describeHqError(L, err, state.lang));
          render();
        }
      });
    }

    rootEl.querySelectorAll('[data-req-release]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [batch, from, to] = btn.getAttribute('data-req-release').split(':');
        try {
          const q = L.request('release', { batch, from: Number(from), to: Number(to) }, state.actor);
          setFeedback('stock-action', 'ok', T(`멈춤 풀기 신청(${q.id})을 보냈습니다. 다른 담당자가 승인하면 해제됩니다.`, `Release request ${q.id} submitted for second-person approval.`));
          render();
        } catch (err) {
          setFeedback('stock-action', 'danger', S.describeHqError(L, err, state.lang));
          render();
        }
      });
    });

    rootEl.querySelectorAll('[data-req-void]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [batch, from, to] = btn.getAttribute('data-req-void').split(':');
        try {
          const q = L.request('void', { batch, from: Number(from), to: Number(to), reason: 'damage' }, state.actor);
          setFeedback('stock-action', 'ok', T(`폐기 신청(${q.id})을 보냈습니다. 다른 담당자가 승인하면 폐기됩니다.`, `Void request ${q.id} submitted for second-person approval.`));
          render();
        } catch (err) {
          setFeedback('stock-action', 'danger', S.describeHqError(L, err, state.lang));
          render();
        }
      });
    });

    // Shipping
    rootEl.querySelectorAll('[data-fill-ship]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [batch, from, to, order] = btn.getAttribute('data-fill-ship').split(':');
        state.shipForm = { batch, from: Number(from), to: Number(to), order };
        render();
      });
    });

    const formShip = document.getElementById('form-ship');
    if (formShip) {
      formShip.addEventListener('submit', (e) => {
        e.preventDefault();
        const batch = document.getElementById('ship-batch').value;
        const from = Number(document.getElementById('ship-from').value);
        const to = Number(document.getElementById('ship-to').value);
        const order = document.getElementById('ship-order').value || undefined;
        state.shipForm = { batch, from, to, order: order || '' };
        try {
          const sh = L.ship(batch, from, to, state.actor, order);
          setFeedback('ship-form', 'ok', T(`출고 완료 (송장 ${sh.id}). 이제 총판 담당자가 입고 수량을 확인해야 총판 재고가 됩니다.`, `Shipped (Waybill ${sh.id}). Waiting for the distributor to confirm receipt.`));
          render();
        } catch (err) {
          setFeedback('ship-form', 'danger', S.describeHqError(L, err, state.lang));
          render();
        }
      });
    }

    rootEl.querySelectorAll('.form-confirm-ship').forEach((form) => {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = form.getAttribute('data-ship-id');
        const count = Number(form.querySelector('input[type="number"]').value);
        try {
          L.confirmShipment(id, count, state.actor);
          setFeedback('ship-confirm', 'ok', T(`${id} 입고 확인을 마쳤습니다. 해당 카드가 총판 재고로 옮겨졌습니다.`, `Shipment ${id} confirmed. Cards are now in distributor stock.`));
          render();
        } catch (err) {
          setFeedback('ship-confirm', 'danger', S.describeHqError(L, err, state.lang));
          render();
        }
      });
    });

    // Online
    rootEl.querySelectorAll('[data-confirm-bank]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-confirm-bank');
        try {
          L.confirmBankOrder(id, state.actor);
          setFeedback('online-act', 'ok', T(`주문 ${id} 입금을 확인해 온라인 카드를 발급하고 켰습니다.`, `Bank payment for ${id} confirmed; card issued and switched on.`));
          render();
        } catch (err) {
          setFeedback('online-act', 'danger', S.describeHqError(L, err, state.lang));
          render();
        }
      });
    });
    rootEl.querySelectorAll('[data-req-resend]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const order = btn.getAttribute('data-req-resend');
        try {
          const q = L.request('resend', { order }, state.actor);
          setFeedback('online-act', 'ok', T(`재발송 승인 요청(${q.id})을 보냈습니다.`, `Resend approval request ${q.id} submitted.`));
          render();
        } catch (err) {
          setFeedback('online-act', 'danger', S.describeHqError(L, err, state.lang));
          render();
        }
      });
    });
    rootEl.querySelectorAll('[data-req-refund]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const order = btn.getAttribute('data-req-refund');
        try {
          const q = L.request('refundOnline', { order }, state.actor);
          setFeedback('online-act', 'ok', T(`환불 승인 요청(${q.id})을 보냈습니다.`, `Refund approval request ${q.id} submitted.`));
          render();
        } catch (err) {
          setFeedback('online-act', 'danger', S.describeHqError(L, err, state.lang));
          render();
        }
      });
    });

    // Deposits
    const formDep = document.getElementById('form-deposit');
    if (formDep) {
      formDep.addEventListener('submit', (e) => {
        e.preventDefault();
        const dist = document.getElementById('dep-dist').value;
        const usd = Number(document.getElementById('dep-usd').value);
        const ref = document.getElementById('dep-ref').value.trim();
        state.depositForm = { dist, usd, ref };
        try {
          const q = L.request('deposit', { dist, cents: Math.round(usd * 100), ref }, state.actor);
          setFeedback('deposit-form', 'ok', T(`입금 확인 요청(${q.id})을 보냈습니다. 다른 자금 담당이나 최고 관리자가 승인하면 잔액에 반영됩니다.`, `Deposit request ${q.id} submitted for second-person approval.`));
          render();
        } catch (err) {
          setFeedback('deposit-form', 'danger', S.describeHqError(L, err, state.lang));
          render();
        }
      });
    }

    // Funds
    rootEl.querySelectorAll('[data-req-settle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const platform = btn.getAttribute('data-req-settle');
        try {
          const q = L.request('settle', { platform }, state.actor);
          setFeedback('fund-settle', 'ok', T(`${S.platformName(L, platform, 'ko')} 정산 요청(${q.id})을 보냈습니다. 다른 담당자가 승인하면 정산됩니다.`, `Settlement request ${q.id} submitted for second-person approval.`));
          render();
        } catch (err) {
          setFeedback('fund-settle', 'danger', S.describeHqError(L, err, state.lang));
          render();
        }
      });
    });

    const formPayout = document.getElementById('form-payout');
    if (formPayout) {
      formPayout.addEventListener('submit', (e) => {
        e.preventDefault();
        const dist = document.getElementById('pay-dist').value;
        const usd = Number(document.getElementById('pay-usd').value);
        state.payoutForm = { dist, usd };
        try {
          const q = L.request('payout', { dist, cents: Math.round(usd * 100) }, state.actor);
          setFeedback('fund-payout', 'ok', T(`예치금 반환 요청(${q.id})을 보냈습니다.`, `Deposit return request ${q.id} submitted.`));
          render();
        } catch (err) {
          setFeedback('fund-payout', 'danger', S.describeHqError(L, err, state.lang));
          render();
        }
      });
    }

    // Distributors fee change
    const formFee = document.getElementById('form-fee');
    if (formFee) {
      formFee.addEventListener('submit', (e) => {
        e.preventDefault();
        const dist = document.getElementById('fee-dist').value;
        const pct = Number(document.getElementById('fee-pct').value);
        state.feeForm = { dist, pct: String(pct) };
        try {
          const q = L.request('fee', { dist, bp: Math.round(pct * 100) }, state.actor);
          setFeedback('fee-form', 'ok', T(`수수료율 변경 요청(${q.id})을 보냈습니다. 다른 최고 관리자가 승인하면 반영됩니다.`, `Fee change request ${q.id} submitted for a second Super admin.`));
          render();
        } catch (err) {
          setFeedback('fee-form', 'danger', S.describeHqError(L, err, state.lang));
          render();
        }
      });
    }

    // Members filter
    const memQ = document.getElementById('member-q');
    if (memQ) {
      memQ.addEventListener('input', (e) => {
        state.memberQuery = e.target.value;
        render();
        const el = document.getElementById('member-q');
        if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
      });
    }
    const memVer = document.getElementById('member-ver');
    if (memVer) memVer.addEventListener('change', (e) => { state.memberVerifiedFilter = e.target.value; render(); });

    // Tickets reply
    rootEl.querySelectorAll('.form-reply-ticket').forEach((form) => {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = form.getAttribute('data-ticket-id');
        const res = form.querySelector('select').value;
        try {
          L.reply(id, res, state.actor);
          setFeedback('ticket-reply', 'ok', T(`문의 ${id} 답변을 기록했습니다.`, `Reply recorded for ticket ${id}.`));
          render();
        } catch (err) {
          setFeedback('ticket-reply', 'danger', S.describeHqError(L, err, state.lang));
          render();
        }
      });
    });

    // Alerts close
    rootEl.querySelectorAll('[data-close-alert]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-close-alert');
        try {
          L.closeAlert(id, state.actor);
          setFeedback('alert-close', 'ok', T(`이상 거래 ${id} 확인을 마쳤습니다.`, `Alert ${id} marked as reviewed.`));
          render();
        } catch (err) {
          setFeedback('alert-close', 'danger', S.describeHqError(L, err, state.lang));
          render();
        }
      });
    });

    // Admins log filters
    const logAct = document.getElementById('log-actor-filter');
    if (logAct) logAct.addEventListener('change', (e) => { state.adminActorFilter = e.target.value; render(); });
    const logTp = document.getElementById('log-type-filter');
    if (logTp) logTp.addEventListener('change', (e) => { state.adminTypeFilter = e.target.value; render(); });
  }

  /* ---------- Live Multi-Tab Sync ---------- */
  L.subscribe(() => {
    render();
  });

  render();
})();
