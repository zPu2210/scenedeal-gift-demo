/* ==========================================================================
   SceneDeal Credit Gift Card — Shop Counter Logic (shop/shop.js)
   One job: scan the band barcode, the card switches on.
   Single source of truth: window.GiftLedger (../core/ledger.js).
   ========================================================================== */
(function () {
  document.documentElement.classList.toggle('is-embedded', window.parent !== window);
  'use strict';

  const L = window.GiftLedger;
  const S = window.SDShared;
  const rootEl = document.getElementById('shop-app');

  const params = new URLSearchParams(window.location.search);
  const validShops = Object.keys(L.DEALERS);
  let shopId = validShops.includes(params.get('shop')) ? params.get('shop') : 'H00-S1';
  let usd = L.USDS.includes(Number(params.get('usd'))) ? Number(params.get('usd')) : 100;
  let lang = params.get('lang') === 'en' ? 'en' : 'ko';

  let manualOpen = false;
  let manualInput = '';
  let customReadySerial = null; // when operator selects another waiting card at this shop
  let lastResult = null; // { kind: 'ok'|'err'|'undo', ... }
  let prevDepositCents = null;
  let prevTodayCount = 0;

  const COPY = {
    ko: {
      pageTitle: 'SceneDeal 기프트카드 · 판매 처리 (시연)',
      brandTitle: '판매 처리',
      demoBadge: '시연',
      hqLink: '본사 관리',
      langSwitch: 'English',
      shopSelectLabel: '판매 매장',
      counterTitle: '띠지 바코드 찍기',
      counterSub: '계산대에서 띠지 안쪽 바코드를 찍으면 총판 예치금에서 액면가가 빠지고 카드가 켜집니다.',
      bandCaption: '띠지 안쪽 판매 바코드 (일련번호만 포함)',
      scanBtn: (u) => `바코드 찍고 $${S.fmtNum(u)} 카드 켜기`,
      scanBtnDisabled: '이 카드는 이미 처리되었습니다',
      pickNextWaiting: '대기 중인 다음 카드 꺼내기',
      manualToggle: '바코드가 안 읽힘 · 번호 손으로 입력',
      manualToggleClose: '손으로 입력 닫기',
      manualLabel: '일련번호 입력',
      manualPlaceholder: '예: CG-26-H00-0100-01-000001-4',
      manualSubmit: '손으로 켜기',
      manualNote: '손으로 입력해 활성화한 카드는 본사 바코드 관리에 "손으로 입력"으로 기록됩니다.',
      successTitle: (u) => `$${S.fmtNum(u)} 카드가 켜졌습니다`,
      successSub: '이제 받는 사람이 은색 칸을 긁어 지갑에 등록할 수 있습니다.',
      fieldSerial: '일련번호',
      fieldValue: '액면가 · 크레딧',
      fieldDeposit: '총판 예치금 변화',
      fieldTime: '켠 시각 · 방법',
      methodScan: '바코드 스캔',
      methodManual: '손으로 입력',
      openPhone: '받는 사람 휴대폰 열기',
      openHqCard: '본사 장부에서 이 카드 보기',
      undoSuccessTitle: '켜기를 되돌렸습니다',
      undoSuccessBody: (serial, amt) => `${serial} 카드가 대리점 재고로 돌아갔고, 예치금 ${amt}이 복구되었습니다.`,
      depositTitle: '총판 예치금 잔액',
      depositRule: '카드가 켜질 때마다 이 예치금에서 액면가가 빠집니다. 잔액이 모자라면 켜지지 않습니다.',
      stockSummary: (n) => `이 매장 대기 재고 ${S.fmtCards(n, 'ko')}`,
      todayTitle: '오늘 이 매장에서 활성화한 카드',
      todaySub: '아직 등록되지 않았고 오늘 활성화한 카드만 되돌릴 수 있습니다.',
      todayEmpty: '오늘 이 매장에서 활성화한 카드가 아직 없습니다.',
      undoBtn: '당일 되돌리기',
      manualTag: '손으로 입력',
      undoneTag: '되돌림',
      checkBlockedTitle: (ids) => `본사 장부 점검(식 ${ids.join(', ')})이 어긋나 켜기가 멈췄습니다`,
      checkBlockedBody: '문제가 해결되기 전에는 이 매장에서 새 카드를 켤 수 없으며 예치금도 빠지지 않습니다.',
      noStockAtShop: '이 권종으로 대기 중인 카드가 이 매장에 없습니다. 다른 권종이나 매장를 선택하세요.',
      cardAlreadyState: (st) => `대표 카드의 현재 상태: ${st}`,
      footNote: '시연용 견본 매장와 장부입니다. 모든 기록은 본사 관리 화면과 실시간으로 연결됩니다.',
      openPhoneReady: '이 카드 휴대폰에서 등록하기',
    },
    en: {
      pageTitle: 'SceneDeal Gift Card · Shop Counter (Demo)',
      brandTitle: 'Shop Counter',
      demoBadge: 'Demo',
      hqLink: 'HQ Admin',
      langSwitch: '한국어',
      shopSelectLabel: 'Shop counter',
      counterTitle: 'Scan band barcode',
      counterSub: 'Scanning the band barcode deducts face value from the distributor deposit and switches the card on.',
      bandCaption: 'Band sales barcode (serial number only)',
      scanBtn: (u) => `Scan barcode & switch on $${S.fmtNum(u)} card`,
      scanBtnDisabled: 'This card is no longer waiting at counter',
      pickNextWaiting: 'Pick next waiting card',
      manualToggle: 'Barcode unreadable · Enter number manually',
      manualToggleClose: 'Close manual entry',
      manualLabel: 'Serial number',
      manualPlaceholder: 'e.g. CG-26-H00-0100-01-000001-4',
      manualSubmit: 'Switch on manually',
      manualNote: 'Manual activations are recorded and flagged as "Manual entry" in HQ Barcodes.',
      successTitle: (u) => `$${S.fmtNum(u)} card switched on`,
      successSub: 'The recipient can now scratch the foil and register this card on their phone.',
      fieldSerial: 'Serial number',
      fieldValue: 'Value · Credits',
      fieldDeposit: 'Distributor deposit',
      fieldTime: 'Time · Method',
      methodScan: 'Barcode scan',
      methodManual: 'Manual entry',
      openPhone: "Open recipient's phone",
      openHqCard: 'View this card in HQ ledger',
      undoSuccessTitle: 'Activation undone',
      undoSuccessBody: (serial, amt) => `${serial} returned to shop stock and ${amt} was restored to the deposit.`,
      depositTitle: 'Distributor deposit balance',
      depositRule: 'Face value is deducted from this deposit on activation. Cards stay off if balance is short.',
      stockSummary: (n) => `${S.fmtCards(n, 'en')} waiting at this shop`,
      todayTitle: "Today's activated cards",
      todaySub: 'Same-day undo is available while a card is active and not yet registered.',
      todayEmpty: 'No cards have been switched on at this shop yet today.',
      undoBtn: 'Undo activation',
      manualTag: 'Manual',
      undoneTag: 'Undone',
      checkBlockedTitle: (ids) => `Activation paused: HQ Check #${ids.join(', ')} failed`,
      checkBlockedBody: 'No new cards can be switched on here until HQ resolves the check. No deposit will be deducted.',
      noStockAtShop: 'No waiting cards of this value at this shop. Choose another value or shop.',
      cardAlreadyState: (st) => `Demo card current state: ${st}`,
      footNote: 'Sample shop and demo ledger. Every action updates the open HQ view automatically.',
      openPhoneReady: 'Open on recipient phone',
    },
  };

  function syncUrl() {
    const u = new URL(window.location.href);
    u.searchParams.set('shop', shopId);
    u.searchParams.set('usd', String(usd));
    u.searchParams.set('lang', lang);
    history.replaceState({}, '', u.toString());
  }

  function currentDist() {
    return L.DEALERS[shopId].dist;
  }

  function waitingCardsAtShop(filterUsd) {
    return L.cards((c) => c.dealer === shopId && c.state === 'dealer' && (!filterUsd || c.usd === filterUsd))
      .sort((a, b) => a.seq - b.seq);
  }

  function resolveReadyCard() {
    if (customReadySerial) {
      try {
        const c = L.card(customReadySerial);
        if (c.dealer === shopId && c.usd === usd) return c;
      } catch (_) { /* fall through */ }
    }
    if (shopId === 'H00-S1') {
      try {
        return L.card(L.heroSerial(usd));
      } catch (_) { /* fall through */ }
    }
    const waiting = waitingCardsAtShop(usd);
    if (waiting.length) return waiting[0];
    const anyAtShop = L.cards((c) => c.dealer === shopId && c.usd === usd);
    if (anyAtShop.length) return anyAtShop[0];
    return null;
  }

  function getTodayShopEvents() {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const dayMs = start.getTime();
    const out = [];
    L.log().forEach((e) => {
      if (e.ts < dayMs) return;
      if (e.type === 'activate' && e.dealer === shopId) {
        let card = null;
        try { card = L.card(e.serial); } catch (_) { card = null; }
        if (card) out.push({ event: e, card });
      }
    });
    return out;
  }

  function blockingChecksForShop() {
    const dist = currentDist();
    return L.checks().filter((c) => {
      if (c.ok) return false;
      if (c.blocks.includes('activate')) return true;
      if (c.id === 2 && c.dists.some((x) => x.dist === dist && !x.ok)) return true;
      return false;
    });
  }

  function performActivate(serialText, isManual) {
    const dist = currentDist();
    const beforeDeposit = L.pockets().deposits[dist] || 0;
    try {
      const card = L.activate(serialText, 'shop', { dealer: shopId, manual: isManual });
      const afterDeposit = L.pockets().deposits[dist] || 0;
      const ev = card.history[card.history.length - 1];
      lastResult = {
        kind: 'ok',
        serial: card.serial,
        usd: card.usd,
        beforeDeposit,
        afterDeposit,
        ts: ev ? ev.ts : Date.now(),
        manual: isManual,
      };
      if (isManual) manualInput = '';
    } catch (err) {
      lastResult = {
        kind: 'err',
        serial: serialText,
        err,
      };
    }
    render();
    document.getElementById('scan-live-region').scrollIntoView({ block: 'center' });
  }

  function performUndo(serial) {
    try {
      const card = L.undoActivation(serial, 'shop');
      lastResult = {
        kind: 'undo',
        serial: card.serial,
        usd: card.usd,
      };
    } catch (err) {
      lastResult = {
        kind: 'err',
        serial,
        err,
      };
    }
    render();
  }

  function renderResultBox(t) {
    if (!lastResult) return '';
    if (lastResult.kind === 'ok') {
      const r = lastResult;
      const isHero = r.serial === L.heroSerial(r.usd);
      return `
        <div class="scan-result notice notice-ok" role="status">
          <p class="notice-title"><span aria-hidden="true">✓ </span>${S.esc(t.successTitle(r.usd))}</p>
          <p>${S.esc(t.successSub)}</p>
          <dl class="result-dl">
            <div class="result-dl-item">
              <dt>${S.esc(t.fieldSerial)}</dt>
              <dd><a class="serial-link" href="${S.esc(S.hqSerialHref(r.serial, lang, true))}">${S.esc(r.serial)}</a></dd>
            </div>
            <div class="result-dl-item">
              <dt>${S.esc(t.fieldValue)}</dt>
              <dd class="num">${S.esc(S.fmtMoney(r.usd * 100))} · ${S.esc(S.fmtCredits(r.usd * 100, lang))}</dd>
            </div>
            <div class="result-dl-item">
              <dt>${S.esc(t.fieldDeposit)}</dt>
              <dd class="num">${S.esc(S.fmtMoney(r.beforeDeposit))} → ${S.esc(S.fmtMoney(r.afterDeposit))} (-${S.esc(S.fmtMoney(r.usd * 100))})</dd>
            </div>
            <div class="result-dl-item">
              <dt>${S.esc(t.fieldTime)}</dt>
              <dd>${S.esc(S.fmtTime(r.ts, lang))} · ${S.esc(r.manual ? t.methodManual : t.methodScan)}</dd>
            </div>
          </dl>
          <div class="result-next-actions">
            ${isHero ? `<a class="btn btn-primary" href="${S.esc(S.flowTapHref(r.usd, lang))}">${S.esc(t.openPhone)}</a>` : ''}
            <a class="btn btn-secondary" href="${S.esc(S.hqSerialHref(r.serial, lang, true))}">${S.esc(t.openHqCard)}</a>
          </div>
        </div>`;
    }
    if (lastResult.kind === 'undo') {
      return `
        <div class="scan-result notice notice-brand" role="status">
          <p class="notice-title"><span aria-hidden="true">↺ </span>${S.esc(t.undoSuccessTitle)}</p>
          <p>${S.esc(t.undoSuccessBody(lastResult.serial, S.fmtMoney(lastResult.usd * 100)))}</p>
        </div>`;
    }
    const info = S.describeShopError(L, lastResult.err, lang);
    return `
      <div class="scan-result notice notice-danger" role="alert">
        <p class="notice-title"><span aria-hidden="true">! </span>${S.esc(info.title)}</p>
        ${lastResult.serial ? `<p class="mono">${S.esc(lastResult.serial)}</p>` : ''}
        <p>${S.esc(info.detail)}</p>
        <p><strong>${S.esc(info.next)}</strong></p>
      </div>`;
  }

  function render() {
    const t = COPY[lang];
    document.documentElement.lang = lang;
    document.title = t.pageTitle;
    syncUrl();

    const dist = currentDist();
    const depositCents = L.pockets().deposits[dist] || 0;
    const depositChanged = prevDepositCents !== null && prevDepositCents !== depositCents;
    prevDepositCents = depositCents;

    const ready = resolveReadyCard();
    const waitingAll = waitingCardsAtShop(null);
    const waitingSameUsd = waitingCardsAtShop(usd);
    const todayRows = getTodayShopEvents();
    const todayCountChanged = prevTodayCount > 0 && todayRows.length > prevTodayCount;
    prevTodayCount = todayRows.length;

    const blockers = blockingChecksForShop();

    const shopOptions = validShops.map((id) => {
      const d = L.DEALERS[id];
      const label = `${d[lang] || d.ko} (${d.dist})`;
      return `<option value="${S.esc(id)}" ${id === shopId ? 'selected' : ''}>${S.esc(label)}</option>`;
    }).join('');

    const usdButtons = L.USDS.map((u) => {
      const count = waitingCardsAtShop(u).length;
      return `
        <button type="button" class="usd-btn" data-usd="${u}" aria-pressed="${u === usd ? 'true' : 'false'}">
          <span>$${S.fmtNum(u)}</span>
          <span class="usd-btn-sub">${lang === 'en' ? `${count}` : `${count}장`}</span>
        </button>`;
    }).join('');

    let readyStageHtml = '';
    if (ready) {
      const isReadyWaiting = ready.state === 'dealer';
      const isHero = ready.serial === L.heroSerial(ready.usd);
      const nextWaiting = waitingSameUsd.find((c) => c.serial !== ready.serial);
      readyStageHtml = `
        <div class="card-band-stage">
          <div class="card-band-meta">
            <span class="card-band-label">${S.esc(S.dealerName(L, shopId, lang))} · $${S.fmtNum(ready.usd)}</span>
            ${S.stateTag(ready.state, lang)}
          </div>
          <div class="card-wrapper">
            <img class="card-wrapper-img" src="../assets/card-${ready.usd}.webp" alt="SceneDeal $${ready.usd} Credit Gift Card" width="1011" height="638">
            <div class="card-paper-band">
              <div class="band-caption">
                <span>${S.esc(t.bandCaption)}</span>
                <span class="num">$${S.fmtNum(ready.usd)}</span>
              </div>
              <div class="band-barcode-wrap">
                ${S.renderCode128SVG(ready.serial, { height: 56, ariaLabel: `Code 128 barcode ${ready.serial}` })}
              </div>
              <div class="band-serial">${S.esc(ready.serial)}</div>
            </div>
          </div>
          <div class="card-ready-actions">
            ${!isReadyWaiting && nextWaiting ? `<button type="button" class="btn btn-subtle" data-pick-serial="${S.esc(nextWaiting.serial)}">${S.esc(t.pickNextWaiting)}</button>` : ''}
            ${!isReadyWaiting && isHero && ready.state === 'active' ? `<a class="btn btn-subtle" href="${S.esc(S.flowTapHref(ready.usd, lang))}">${S.esc(t.openPhoneReady)}</a>` : ''}
          </div>
        </div>
        <button type="button" class="btn ${isReadyWaiting ? 'btn-primary' : 'btn-secondary'} scan-primary-btn" id="btn-scan-ready" data-serial="${S.esc(ready.serial)}">
          ${S.esc(t.scanBtn(ready.usd))}
        </button>
      `;
    } else {
      readyStageHtml = `
        <div class="empty-box" style="margin-bottom:16px">${S.esc(t.noStockAtShop)}</div>
      `;
    }

    const todayHtml = todayRows.length
      ? `<ul class="today-list">${todayRows.map(({ event, card }, idx) => {
          const canUndo = card.state === 'active' && !card.online;
          const rowCls = todayCountChanged && idx === 0 ? 'today-item row-new' : 'today-item';
          return `
            <li class="${rowCls}">
              <div class="today-item-top">
                <span class="today-item-val num">${S.esc(S.fmtMoney(card.usd * 100))}</span>
                ${S.stateTag(card.state, lang)}
              </div>
              <div>
                <a class="serial-link" href="${S.esc(S.hqSerialHref(card.serial, lang, true))}">${S.esc(card.serial)}</a>
              </div>
              <div class="today-item-meta">
                <span>${S.esc(S.fmtTime(event.ts, lang))}</span>
                ${event.manual ? `<span class="tag tag-warn"><span aria-hidden="true">!</span>${S.esc(t.manualTag)}</span>` : ''}
              </div>
              ${canUndo ? `
                <div class="today-item-actions">
                  <button type="button" class="btn btn-secondary" data-undo-serial="${S.esc(card.serial)}">${S.esc(t.undoBtn)}</button>
                </div>` : ''}
            </li>`;
        }).join('')}</ul>`
      : `<div class="empty-box">${S.esc(t.todayEmpty)}</div>`;

    rootEl.innerHTML = `
      <header class="shop-topbar">
        <div class="shop-topbar-inner">
          <div class="shop-brand">
            <h1 class="shop-brand-title">SceneDeal · ${S.esc(t.brandTitle)}</h1>
            <span class="shop-demo-pill">${S.esc(t.demoBadge)}</span>
          </div>
          <div class="shop-topbar-controls">
            <label for="shop-select" class="sr-only">${S.esc(t.shopSelectLabel)}</label>
            <select id="shop-select" class="select">${shopOptions}</select>
            <a class="btn btn-secondary" href="../hq/index.html?menu=dashboard&lang=${S.esc(lang)}">${S.esc(t.hqLink)}</a>
            <button type="button" class="btn btn-secondary" id="btn-lang">${S.esc(t.langSwitch)}</button>
          </div>
        </div>
      </header>

      <main class="shop-main">
        ${blockers.length ? `
          <section class="notice notice-danger" role="alert">
            <p class="notice-title"><span aria-hidden="true">! </span>${S.esc(t.checkBlockedTitle(blockers.map((b) => b.id)))}</p>
            <p>${S.esc(t.checkBlockedBody)}</p>
          </section>` : ''}

        <div class="shop-grid">
          <section class="shop-panel" aria-labelledby="counter-heading">
            <div class="panel-head">
              <div>
                <h2 class="panel-title" id="counter-heading">${S.esc(t.counterTitle)}</h2>
                <p class="panel-sub">${S.esc(t.counterSub)}</p>
              </div>
            </div>

            <div aria-live="polite" id="scan-live-region">
              ${renderResultBox(t)}
            </div>

            <div class="usd-strip" role="group" aria-label="Card value">
              ${usdButtons}
            </div>

            ${readyStageHtml}

            <div class="secondary-bar">
              <button type="button" class="btn btn-secondary" id="btn-toggle-manual" aria-expanded="${manualOpen ? 'true' : 'false'}">
                ${S.esc(manualOpen ? t.manualToggleClose : t.manualToggle)}
              </button>
            </div>

            ${manualOpen ? `
              <form class="manual-drawer" id="manual-form">
                <div class="field">
                  <label for="manual-serial-input">${S.esc(t.manualLabel)}</label>
                  <div class="manual-row">
                    <input
                      id="manual-serial-input"
                      class="input"
                      type="text"
                      autocomplete="off"
                      spellcheck="false"
                      placeholder="${S.esc(t.manualPlaceholder)}"
                      value="${S.esc(manualInput)}"
                      required
                    >
                    <button type="submit" class="btn btn-primary">${S.esc(t.manualSubmit)}</button>
                  </div>
                  <p class="field-hint">${S.esc(t.manualNote)}</p>
                </div>
              </form>` : ''}
          </section>

          <aside style="display:flex;flex-direction:column;gap:20px;">
            <section class="shop-panel deposit-card" aria-labelledby="deposit-heading">
              <div class="deposit-row">
                <h2 class="panel-title" id="deposit-heading">${S.esc(t.depositTitle)}</h2>
                <span class="tag tag-neutral">${S.esc(S.distName(L, dist, lang))}</span>
              </div>
              <div class="deposit-amount${depositChanged ? ' changed-flash' : ''}">${S.esc(S.fmtMoney(depositCents))}</div>
              <p class="deposit-meta">${S.esc(t.depositRule)}</p>
              <p class="deposit-meta"><strong>${S.esc(t.stockSummary(waitingAll.length))}</strong></p>
            </section>

            <section class="shop-panel" aria-labelledby="today-heading">
              <div class="panel-head">
                <div>
                  <h2 class="panel-title" id="today-heading">${S.esc(t.todayTitle)} (${todayRows.length})</h2>
                  <p class="panel-sub">${S.esc(t.todaySub)}</p>
                </div>
              </div>
              ${todayHtml}
            </section>
          </aside>
        </div>
      </main>

      <footer class="shop-foot">
        <span>${S.esc(t.footNote)}</span>
      </footer>
    `;

    bindEvents();
  }

  function bindEvents() {
    const shopSel = document.getElementById('shop-select');
    if (shopSel) {
      shopSel.addEventListener('change', (e) => {
        shopId = e.target.value;
        customReadySerial = null;
        lastResult = null;
        prevDepositCents = null;
        prevTodayCount = 0;
        render();
      });
    }

    const langBtn = document.getElementById('btn-lang');
    if (langBtn) {
      langBtn.addEventListener('click', () => {
        lang = lang === 'ko' ? 'en' : 'ko';
        render();
      });
    }

    rootEl.querySelectorAll('[data-usd]').forEach((btn) => {
      btn.addEventListener('click', () => {
        usd = Number(btn.getAttribute('data-usd'));
        customReadySerial = null;
        lastResult = null;
        render();
      });
    });

    const scanBtn = document.getElementById('btn-scan-ready');
    if (scanBtn) {
      scanBtn.addEventListener('click', () => {
        const serial = scanBtn.getAttribute('data-serial');
        performActivate(serial, false);
      });
    }

    rootEl.querySelectorAll('[data-pick-serial]').forEach((btn) => {
      btn.addEventListener('click', () => {
        customReadySerial = btn.getAttribute('data-pick-serial');
        lastResult = null;
        render();
      });
    });

    const manualBtn = document.getElementById('btn-toggle-manual');
    if (manualBtn) {
      manualBtn.addEventListener('click', () => {
        manualOpen = !manualOpen;
        render();
        if (manualOpen) {
          const inp = document.getElementById('manual-serial-input');
          if (inp) inp.focus();
        }
      });
    }

    const manualForm = document.getElementById('manual-form');
    if (manualForm) {
      const inp = document.getElementById('manual-serial-input');
      if (inp) {
        inp.addEventListener('input', (e) => { manualInput = e.target.value; });
      }
      manualForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const val = (inp ? inp.value : manualInput).trim();
        if (!val) return;
        performActivate(val, true);
      });
    }

    rootEl.querySelectorAll('[data-undo-serial]').forEach((btn) => {
      btn.addEventListener('click', () => {
        performUndo(btn.getAttribute('data-undo-serial'));
      });
    });
  }

  L.subscribe(() => {
    render();
  });

  render();
})();
