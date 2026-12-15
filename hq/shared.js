/* ==========================================================================
   SceneDeal Credit Gift Card — Shared Helpers, Copy, Code 128B & Formatters
   Used by both hq/ and shop/. Reads live data from window.GiftLedger.
   ========================================================================== */
(function (root) {
  'use strict';

  /* ---------- HTML escape ---------- */
  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ---------- Money & numbers ---------- */
  function fmtMoney(cents) {
    const n = Number(cents) || 0;
    const sign = n < 0 ? '-' : '';
    const abs = Math.abs(Math.round(n));
    if (abs % 100 === 0) {
      return `${sign}$${(abs / 100).toLocaleString('en-US')}`;
    }
    return `${sign}$${(abs / 100).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  function fmtNum(n) {
    return (Number(n) || 0).toLocaleString('en-US');
  }

  function fmtCards(n, lang) {
    return lang === 'en' ? `${fmtNum(n)} ${n === 1 ? 'card' : 'cards'}` : `${fmtNum(n)}장`;
  }

  function fmtCredits(cents, lang) {
    const cr = Math.round(Number(cents) || 0); // 100 credits per $1 = 1 credit per cent
    return lang === 'en' ? `${fmtNum(cr)} credits` : `${fmtNum(cr)} 크레딧`;
  }

  function fmtPercentBp(bp) {
    const pct = (Number(bp) || 0) / 100;
    return Number.isInteger(pct) ? `${pct}%` : `${pct.toFixed(1)}%`;
  }

  /* ---------- Dates per language ---------- */
  function fmtDateTime(ts, lang) {
    if (!ts) return '-';
    const d = new Date(ts);
    if (lang === 'en') {
      return d.toLocaleString('en-US', {
        month: 'short', day: 'numeric', year: 'numeric',
        hour: 'numeric', minute: '2-digit',
      });
    }
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    const day = d.getDate();
    const h = d.getHours();
    const min = String(d.getMinutes()).padStart(2, '0');
    const ap = h < 12 ? '오전' : '오후';
    const h12 = h % 12 || 12;
    return `${y}. ${m}. ${day}. ${ap} ${h12}:${min}`;
  }

  function fmtTime(ts, lang) {
    if (!ts) return '-';
    const d = new Date(ts);
    if (lang === 'en') {
      return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    }
    const h = d.getHours();
    const min = String(d.getMinutes()).padStart(2, '0');
    const ap = h < 12 ? '오전' : '오후';
    const h12 = h % 12 || 12;
    return `${ap} ${h12}:${min}`;
  }

  function fmtDayShort(ts, lang) {
    const d = new Date(ts);
    if (lang === 'en') {
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }
    return `${d.getMonth() + 1}/${d.getDate()}`;
  }

  function fmtDate(ts, lang) {
    if (!ts) return '-';
    const d = new Date(ts);
    if (lang === 'en') {
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
    return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`;
  }

  /* ---------- Code 128B SVG Generator (ISO/IEC 15417) ---------- */
  const CODE128_PATTERNS = [
    '212222','222122','222221','121223','121322','131222','122213','122312','132212','221213',
    '221312','231212','112232','122132','122231','113222','123122','123221','223211','221132',
    '221231','213212','223112','312131','311222','321122','321221','312212','322112','322211',
    '212123','212321','232121','111323','131123','131321','112313','132113','132311','211313',
    '231113','231311','112133','112331','132131','113123','113321','133121','313121','211331',
    '231131','213113','213311','213131','311123','311321','331121','312113','312311','332111',
    '314111','221411','431111','111224','111422','121124','121421','141122','141221','112214',
    '112412','122114','122411','142112','142211','241211','221114','413111','241112','134111',
    '111242','121142','121241','114212','124112','124211','411212','421112','421211','212141',
    '214121','412121','111143','111341','131141','114113','114311','411113','411311','113141',
    '114131','311141','411131','211412','211214','211232','2331112',
  ];

  function encodeCode128B(text) {
    const str = String(text || '');
    const codes = [104]; // Start Code B
    let checksum = 104;
    for (let i = 0; i < str.length; i += 1) {
      const cc = str.charCodeAt(i);
      const val = cc >= 32 && cc <= 126 ? cc - 32 : 0;
      codes.push(val);
      checksum += val * (i + 1);
    }
    codes.push(checksum % 103);
    codes.push(106); // Stop
    return codes;
  }

  function renderCode128SVG(text, opts) {
    const o = opts || {};
    const barHeight = o.height || 54;
    const quiet = o.quiet || 10;
    const codes = encodeCode128B(text);
    let x = quiet;
    const rects = [];
    codes.forEach((code) => {
      const pat = CODE128_PATTERNS[code];
      for (let i = 0; i < pat.length; i += 1) {
        const w = Number(pat[i]);
        if (i % 2 === 0) {
          rects.push(`<rect x="${x}" y="0" width="${w}" height="${barHeight}" fill="#111624"/>`);
        }
        x += w;
      }
    });
    const totalW = x + quiet;
    const label = esc(o.ariaLabel || `Code 128 barcode ${text}`);
    return `<svg class="barcode-svg" viewBox="0 0 ${totalW} ${barHeight}" role="img" aria-label="${label}" preserveAspectRatio="xMidYMid meet"><rect width="${totalW}" height="${barHeight}" fill="#ffffff"/>${rects.join('')}</svg>`;
  }

  /* ---------- Book ch. 26: Ten card states ---------- */
  const STATE_META = {
    created:     { ko: '만들어짐',   en: 'Created',       tone: 'neutral', sym: '○', canReg: { ko: '아니오', en: 'No' } },
    printing:    { ko: '인쇄 중',    en: 'Printing',      tone: 'neutral', sym: '◔', canReg: { ko: '아니오', en: 'No' } },
    hq:          { ko: '본사 재고',  en: 'HQ stock',      tone: 'neutral', sym: '□', canReg: { ko: '아니오', en: 'No' } },
    distributor: { ko: '총판 재고',  en: 'Dist. stock',   tone: 'neutral', sym: '◇', canReg: { ko: '아니오', en: 'No' } },
    dealer:      { ko: '대리점 재고', en: 'Shop stock',   tone: 'brand',   sym: '◈', canReg: { ko: '아니오', en: 'No' } },
    active:      { ko: '켜짐',       en: 'Switched on',   tone: 'ok',      sym: '●', canReg: { ko: '예',     en: 'Yes' } },
    registered:  { ko: '등록됨',     en: 'Registered',    tone: 'ok',      sym: '✓', canReg: { ko: '이미 등록됨', en: 'Registered' } },
    spent:       { ko: '다 씀',      en: 'Fully spent',   tone: 'neutral', sym: '■', canReg: { ko: '이미 등록됨', en: 'Registered' } },
    hold:        { ko: '일시 멈춤',  en: 'On hold',       tone: 'warn',    sym: '!', canReg: { ko: '아니오', en: 'No' } },
    void:        { ko: '폐기',       en: 'Void',          tone: 'danger',  sym: '×', canReg: { ko: '아니오', en: 'No' } },
  };

  function stateLabel(state, lang) {
    const m = STATE_META[state] || STATE_META.created;
    return m[lang] || m.ko;
  }

  function stateTag(state, lang, extra) {
    const m = STATE_META[state] || STATE_META.created;
    const text = extra ? `${m[lang] || m.ko} (${extra})` : (m[lang] || m.ko);
    return `<span class="tag tag-${m.tone}"><span aria-hidden="true">${m.sym}</span>${esc(text)}</span>`;
  }

  /* ---------- Book ch. 28: 17 HQ Menus (exact book order) ---------- */
  const HQ_MENUS = [
    { id: 'dashboard',    ko: '대시보드',             en: 'Dashboard' },
    { id: 'issuance',     ko: '발행 관리',            en: 'Issuance' },
    { id: 'serials',      ko: '일련번호 관리',        en: 'Serial lookup' },
    { id: 'barcodes',     ko: '바코드 관리',          en: 'Barcodes' },
    { id: 'vendors',      ko: '인쇄소 · 거래처 관리', en: 'Vendors & Print' },
    { id: 'stock',        ko: '재고 관리',            en: 'Inventory' },
    { id: 'shipping',     ko: '출고 · 유통 관리',     en: 'Shipping & Dist.' },
    { id: 'online',       ko: '온라인 판매',          en: 'Online sales' },
    { id: 'deposits',     ko: '입금 관리',            en: 'Deposits' },
    { id: 'funds',        ko: '자금 관리',            en: 'Funds' },
    { id: 'distributors', ko: '총판 관리',            en: 'Distributors' },
    { id: 'platforms',    ko: '가맹 플랫폼 관리',     en: 'Platforms' },
    { id: 'members',      ko: '회원 관리',            en: 'Members' },
    { id: 'tickets',      ko: '문의 관리',            en: 'Support tickets' },
    { id: 'alerts',       ko: '이상 거래 살피기',     en: 'Alerts' },
    { id: 'reports',      ko: '보고서',               en: 'Reports' },
    { id: 'admins',       ko: '관리자 관리',          en: 'Admins & Log' },
  ];

  /* ---------- Book ch. 28: Roles & permissions ---------- */
  const ROLE_META = {
    super: {
      ko: '최고 관리자', en: 'Super admin',
      can: { ko: '계정과 권한 설정, 총판 · 가맹 플랫폼 조건 관리, 각종 2인 승인', en: 'Manage roles, distributor/platform terms, and act as second approver' },
      cannot: { ko: '혼자서 번호를 만들거나 돈을 보내지 못함', en: 'Cannot create batches or move funds alone' },
    },
    issue: {
      ko: '발행 담당', en: 'Issuance',
      can: { ko: '번호 묶음 만들기 신청 · 승인, 인쇄 발주 보내기', en: 'Request/approve number batches, send batches to print' },
      cannot: { ko: '입금 확인, 돈 보내기, 출고', en: 'Deposit verification, fund transfers, shipping' },
    },
    logistics: {
      ko: '물류 담당', en: 'Logistics',
      can: { ko: '납품 검수 · 입고, 재고 실사, 출고, 멈춤 해제 · 폐기 · 회사 납품 승인', en: 'Receive print runs, stocktake, ship, approve release/void/bulk' },
      cannot: { ko: '번호 만들기, 돈에 관한 일', en: 'Creating number batches, financial actions' },
    },
    funds: {
      ko: '자금 담당', en: 'Funds',
      can: { ko: '예치금 입금 확인, 정산 지급, 예치금 돌려주기, 은행 송금 주문 확인', en: 'Verify deposits, settle platforms, return deposits, confirm bank orders' },
      cannot: { ko: '번호 만들기, 출고', en: 'Creating number batches, shipping' },
    },
    support: {
      ko: '고객 지원', en: 'Support',
      can: { ko: '문의 답변, 회원 조회, 일시 멈춤, 온라인 재발송 · 환불 신청', en: 'Reply to tickets, inspect members, place holds, request resend/refund' },
      cannot: { ko: '신청한 일을 스스로 승인하기', en: 'Approving their own requests' },
    },
    audit: {
      ko: '감사', en: 'Auditor',
      can: { ko: '모든 장부와 기록 읽기', en: 'Read every ledger table and activity log' },
      cannot: { ko: '어떤 것도 바꾸지 못함', en: 'Cannot change or approve anything' },
    },
    distributor: {
      ko: '총판 담당', en: 'Distributor',
      can: { ko: '자기 총판 상자 입고 확인, 회사 납품 신청, 자기 번호 분실 멈춤', en: 'Confirm own shipments, request bulk delivery, hold own lost cards' },
      cannot: { ko: '다른 총판 번호 조회, 본사 승인, 멈춤 풀기', en: 'Viewing other distributors, HQ approvals, releasing holds' },
    },
  };

  const HQ_ACTOR_IDS = ['super1', 'super2', 'issue1', 'issue2', 'logi1', 'logi2', 'fund1', 'fund2', 'cs1', 'audit1'];
  const DIST_ACTOR_IDS = ['distH00', 'distA01', 'distB02'];

  /* ---------- Book ch. 27: Four daily checks ---------- */
  const CHECK_META = {
    1: {
      title: { ko: '식 1 · 만든 카드 수 = 상태별 카드 수', en: 'Check 1 · Cards created = Sum across 10 states' },
      blocks: { ko: '출고와 카드 켜기가 멈춥니다.', en: 'Shipping and card activation are blocked.' },
      op: '=',
    },
    2: {
      title: { ko: '식 2 · 총판 예치금 잔액 = 입금 - 켜짐 + 되돌림 - 돌려줌', en: 'Check 2 · Distributor deposit = In - Activated + Undone - Returned' },
      blocks: { ko: '어긋난 총판의 카드 켜기가 멈춥니다.', en: 'Activation is blocked for the affected distributor.' },
      op: '=',
    },
    3: {
      title: { ko: '식 3 · 고객 보관금 ≥ 아직 쓰이지 않은 금액', en: 'Check 3 · Customer custody ≥ Unspent card value' },
      blocks: { ko: '새 카드를 켤 수 없습니다.', en: 'No new cards may be switched on.' },
      op: '≥',
    },
    4: {
      title: { ko: '식 4 · 쓰인 금액 = 가맹 플랫폼에 줄 돈 + 수수료', en: 'Check 4 · Total spent = Platform payable + Fees' },
      blocks: { ko: '가맹 플랫폼 정산 지급이 멈춥니다.', en: 'Platform settlement payouts are blocked.' },
      op: '=',
    },
  };

  /* ---------- Request kind labels ---------- */
  const REQUEST_KIND_META = {
    issue:        { ko: '번호 묶음 만들기', en: 'Create batch',          menu: 'issuance' },
    deposit:      { ko: '예치금 입금 확인', en: 'Confirm bank deposit',  menu: 'deposits' },
    payout:       { ko: '예치금 돌려주기',  en: 'Return deposit',        menu: 'funds' },
    bulk:         { ko: '회사 납품 한 번에 켜기', en: 'Company bulk activation', menu: 'shipping' },
    release:      { ko: '일시 멈춤 풀기',   en: 'Release hold',          menu: 'stock' },
    void:         { ko: '카드 폐기',        en: 'Void cards',            menu: 'stock' },
    settle:       { ko: '가맹 플랫폼 정산', en: 'Platform settlement',   menu: 'funds' },
    fee:          { ko: '총판 수수료율 변경', en: 'Distributor fee change', menu: 'distributors' },
    refundOnline: { ko: '온라인 주문 환불', en: 'Online order refund',   menu: 'online' },
    resend:       { ko: '온라인 메일 다시 보내기', en: 'Resend online card email', menu: 'online' },
    print:        { ko: '인쇄 발주',        en: 'Print order',           menu: 'vendors' },
  };

  /* ---------- Lookup helpers ---------- */
  function actorName(L, id, lang) {
    const a = L.ACTORS[id];
    if (!a) return id || '-';
    return a[lang] || a.ko;
  }

  function actorRoleName(L, id, lang) {
    const a = L.ACTORS[id];
    if (!a) return '';
    const rm = ROLE_META[a.role];
    return rm ? (rm[lang] || rm.ko) : a.role;
  }

  function distName(L, id, lang) {
    const d = L.DISTS[id];
    if (!d) return id || '-';
    return `${id} · ${d[lang] || d.ko}`;
  }

  function dealerName(L, id, lang) {
    const d = L.DEALERS[id];
    if (!d) return id || '-';
    return d[lang] || d.ko;
  }

  function platformName(L, id, lang) {
    const p = L.PLATFORMS[id];
    return p ? (p[lang] || p.ko) : (id || '-');
  }

  function vendorName(L, id, lang) {
    const v = L.VENDORS[id];
    return v ? (v[lang] || v.ko) : (id || '-');
  }

  function batchLabel(batch, lang) {
    if (!batch) return '-';
    const parts = batch.split('-');
    if (parts.length !== 4) return batch;
    const yy = `20${parts[0]}`;
    const dist = parts[1];
    const usd = Number(parts[2]);
    const no = Number(parts[3]);
    return lang === 'en'
      ? `${yy} · ${dist} · $${fmtNum(usd)} · Batch #${String(no).padStart(2, '0')}`
      : `${yy} · ${dist} · $${fmtNum(usd)} · ${String(no).padStart(2, '0')}번 묶음`;
  }

  /* ---------- Error messages (plain, specific, actionable) ---------- */
  function describeShopError(L, err, lang) {
    const code = (err && err.code) || 'unknown';
    const info = (err && err.info) || {};
    const ko = lang !== 'en';
    const noMoney = ko ? '예치금은 빠지지 않았습니다.' : 'No deposit was deducted.';

    switch (code) {
      case 'badNumber':
        return {
          title: ko ? '번호가 맞지 않습니다' : 'Card number is invalid',
          detail: ko
            ? `일련번호 형식이나 마지막 검사 숫자가 틀립니다. ${noMoney}`
            : `The serial number format or check digit does not match. ${noMoney}`,
          next: ko
            ? '띠지에 적힌 번호를 다시 확인해 찍거나 입력해 주세요.'
            : 'Check the number printed on the band and scan or enter it again.',
        };
      case 'unknownCard':
        return {
          title: ko ? '장부에 없는 카드입니다' : 'Card not found in ledger',
          detail: ko
            ? `본사 장부에 등록되지 않은 일련번호입니다. ${noMoney}`
            : `This serial number does not exist in the HQ ledger. ${noMoney}`,
          next: ko
            ? '카드를 판매하지 말고 본사 고객 지원에 확인해 주세요.'
            : 'Do not hand this card to the customer. Contact HQ support.',
        };
      case 'alreadyActive':
        return {
          title: ko ? '이미 켜진 카드입니다' : 'Card is already switched on',
          detail: ko
            ? '이 카드는 이미 켜져 있습니다. 예치금은 다시 빠지지 않았습니다.'
            : 'This card is already active. Your deposit was not charged again.',
          next: ko
            ? '오늘 켠 카드 목록이나 본사 일련번호 조회에서 상태를 확인하세요.'
            : 'Check today\'s activated list or open the card in HQ Serial lookup.',
        };
      case 'onHold':
        return {
          title: ko ? '일시 멈춤 상태의 카드입니다' : 'Card is on hold',
          detail: ko
            ? `분실, 도난 또는 조사 때문에 멈춰 있는 카드입니다. ${noMoney}`
            : `This card is paused due to loss, theft, or an investigation. ${noMoney}`,
          next: ko
            ? '카드를 따로 보관하고 총판이나 본사에 알려 주세요.'
            : 'Set this card aside and notify your distributor or HQ.',
        };
      case 'voided':
        return {
          title: ko ? '폐기된 카드입니다' : 'Card has been voided',
          detail: ko
            ? `불량, 견본 또는 회수로 폐기되어 되살릴 수 없는 카드입니다. ${noMoney}`
            : `This card was permanently voided and cannot be revived. ${noMoney}`,
          next: ko
            ? '이 카드는 판매하지 말고 새 카드를 꺼내 찍어 주세요.'
            : 'Do not sell this card. Pick another card from stock.',
        };
      case 'notAtShop': {
        const st = stateLabel(info.state, lang);
        return {
          title: ko ? '아직 가게 재고가 아닙니다' : 'Card is not in shop stock yet',
          detail: ko
            ? `현재 상태가 '${st}'여서 계산대에서 켤 수 없습니다. ${noMoney}`
            : `Current state is "${st}", so it cannot be switched on at a counter. ${noMoney}`,
          next: ko
            ? '본사 출고와 총판 입고, 가게 넘김이 끝난 카드만 켤 수 있습니다.'
            : 'Only cards handed over to shop stock can be switched on.',
        };
      }
      case 'otherShop': {
        const owner = dealerName(L, info.dealer, lang);
        return {
          title: ko ? '다른 가게로 배정된 카드입니다' : 'Card belongs to another shop',
          detail: ko
            ? `이 번호는 '${owner}'에 넘겨진 카드입니다. ${noMoney}`
            : `This serial is assigned to ${owner}, not this counter. ${noMoney}`,
          next: ko
            ? '해당 가게에서 켜거나, 가게 선택을 확인한 뒤 다시 찍어 주세요.'
            : 'Switch to the assigned shop or return the card to its shop.',
        };
      }
      case 'checkFailed': {
        const ck = info.check || '?';
        return {
          title: ko ? `본사 장부 점검(식 ${ck})이 어긋나 켜기가 멈췄습니다` : `Activation paused: HQ Check #${ck} failed`,
          detail: ko
            ? `일일 검증 식 ${ck}번이 맞지 않아 프로그램이 자동으로 카드 켜기를 막았습니다. ${noMoney}`
            : `Daily ledger Check #${ck} is out of balance, so activation is automatically blocked. ${noMoney}`,
          next: ko
            ? '본사 대시보드에서 식을 바로잡은 뒤 다시 찍어 주세요.'
            : 'Wait for HQ to resolve the check on the Dashboard, then scan again.',
        };
      }
      case 'depositShort': {
        const bal = fmtMoney(info.balance || 0);
        return {
          title: ko ? '총판 예치금이 부족합니다' : 'Distributor deposit is too low',
          detail: ko
            ? `현재 남은 예치금은 ${bal}입니다. 카드 액면가보다 적어 켤 수 없습니다. ${noMoney}`
            : `Remaining deposit is ${bal}, which is less than this card's value. ${noMoney}`,
          next: ko
            ? '총판이 본사 계좌에 예치금을 넣고 본사 승인이 끝난 뒤 다시 찍어 주세요.'
            : 'Ask the distributor to top up their deposit and wait for HQ approval.',
        };
      }
      case 'cannotUndo':
        return {
          title: ko ? '켜기를 되돌릴 수 없습니다' : 'Cannot undo activation',
          detail: ko
            ? '이미 받는 사람이 등록했거나 온라인으로 발급된 카드는 계산대에서 되돌릴 수 없습니다.'
            : 'Cards already registered by a recipient or issued online cannot be undone at the counter.',
          next: ko
            ? '본사 고객 지원에 문의해 처리해 주세요.'
            : 'Contact HQ support for assistance.',
        };
      case 'undoTooLate':
        return {
          title: ko ? '그날 안에만 되돌릴 수 있습니다' : 'Same-day undo window has passed',
          detail: ko
            ? '잘못 켠 카드는 켠 날 안에만 가게에서 되돌릴 수 있습니다.'
            : 'Counter undo is allowed only on the same calendar day.',
          next: ko
            ? '본사에 확인을 요청해 처리해 주세요.'
            : 'Contact HQ to review and process this card.',
        };
      default:
        return {
          title: ko ? '카드를 켜지 못했습니다' : 'Could not switch card on',
          detail: ko ? `처리 중 오류가 발생했습니다(${code}). ${noMoney}` : `An error occurred (${code}). ${noMoney}`,
          next: ko ? '잠시 후 다시 확인해 주세요.' : 'Please verify the details and try again.',
        };
    }
  }

  function describeHqError(L, err, lang) {
    const code = (err && err.code) || 'unknown';
    const info = (err && err.info) || {};
    const ko = lang !== 'en';

    switch (code) {
      case 'ownRequest':
        return ko
          ? '신청한 사람은 자기 신청을 승인하거나 거절할 수 없습니다. 위에서 다른 담당자나 최고 관리자로 전환해 처리하세요.'
          : 'You requested this item, so another eligible person must approve or reject it. Switch person to continue.';
      case 'notAllowed': {
        const roles = (info.roles || []).map((r) => (ROLE_META[r] ? ROLE_META[r][lang] : r)).join(', ');
        return ko
          ? `지금 선택한 담당자는 이 일을 할 권한이 없습니다.${roles ? ` 필요한 권한: ${roles}.` : ''}`
          : `The active person does not have permission for this action.${roles ? ` Required role: ${roles}.` : ''}`;
      }
      case 'alreadyDecided':
        return ko ? '이미 처리가 끝난 항목입니다.' : 'This item has already been processed.';
      case 'alreadyRequested':
        return ko ? '같은 내용으로 승인을 기다리는 신청이 이미 있습니다.' : 'A pending request already exists for this item.';
      case 'checkFailed':
        return ko
          ? `일일 검증 식 ${info.check}번이 어긋나 이 작업이 막혀 있습니다. 대시보드에서 먼저 확인하세요.`
          : `Blocked because Daily Check #${info.check} is failing. Resolve it on the Dashboard first.`;
      case 'countMismatch':
        return ko
          ? `수량이 장부와 맞지 않습니다. 기대 수량은 ${fmtCards(info.expected, lang)}입니다.`
          : `Count does not match the ledger. Expected ${fmtCards(info.expected, lang)}.`;
      case 'badNumber':
        return ko
          ? '일련번호 형식이나 마지막 검사 숫자가 맞지 않습니다. 번호를 다시 확인하세요.'
          : 'Invalid serial format or check digit. Please check the number.';
      case 'unknownCard':
        return ko ? '장부에 없는 일련번호입니다.' : 'This serial number does not exist in the ledger.';
      case 'badRange':
        return ko
          ? `번호 범위가 올바르지 않습니다. 이 묶음의 최대 순번은 ${fmtNum(info.max)}번입니다.`
          : `Invalid range. Maximum sequence in this batch is ${fmtNum(info.max)}.`;
      case 'badQty':
        return ko ? `수량은 1장에서 ${fmtNum(info.max)}장 사이로 입력하세요.` : `Enter a quantity between 1 and ${fmtNum(info.max)}.`;
      case 'badAmount':
        return ko ? '금액이 올바르지 않거나 남은 예치금보다 큽니다.' : 'Amount is invalid or exceeds the available deposit.';
      case 'badFee':
        return ko ? '수수료율은 0%에서 10% 사이여야 합니다.' : 'Fee rate must be between 0% and 10%.';
      case 'nothingToSettle':
        return ko ? '이 플랫폼에 정산할 대기 금액이 없습니다.' : 'There is no pending balance to settle for this platform.';
      case 'notOnHold':
        return ko ? '일시 멈춤 상태인 카드만 멈춤 풀기를 신청할 수 있습니다.' : 'Only cards currently on hold can be released.';
      case 'cannotVoid':
        return ko ? '창고, 대리점 재고 또는 일시 멈춤 상태의 카드만 폐기 신청할 수 있습니다.' : 'Only warehouse, shop stock, or held cards can be voided.';
      case 'inTransit':
        return ko ? '배송 중인 카드는 상태를 바꿀 수 없습니다. 먼저 입고 확인이 필요합니다.' : 'Cards currently in transit cannot be modified.';
      case 'notInHq':
        return ko ? '선택한 범위 안에 본사 재고가 아니거나 이미 출고 중인 카드가 있습니다.' : 'Some cards in this range are not available in HQ stock.';
      case 'notAtShop':
        return ko ? '총판 또는 대리점 재고 상태인 카드만 회사 납품으로 켤 수 있습니다.' : 'Only distributor or shop stock cards can be bulk-activated.';
      case 'depositShort':
        return ko
          ? `총판 예치금이 부족합니다(현재 잔액 ${fmtMoney(info.balance || 0)}).`
          : `Distributor deposit is insufficient (current balance ${fmtMoney(info.balance || 0)}).`;
      case 'wrongState':
        return ko ? '현재 묶음 상태에서는 이 단계를 진행할 수 없습니다.' : 'This batch is not in the required state for this step.';
      case 'nothingHere':
        return ko ? '이 묶음 중 본사 창고에 남아 있는 카드가 없습니다.' : 'No cards from this batch are currently in HQ stock.';
      case 'cannotHold':
        return ko ? '아직 창고에 없거나 이미 다 쓴 · 멈춘 · 폐기된 카드는 멈출 수 없습니다.' : 'Cards in this state cannot be placed on hold.';
      case 'alreadyRegistered':
        return ko ? '이미 등록되었거나 활성 상태가 아닌 카드는 처리할 수 없습니다.' : 'This card is already registered or no longer active.';
      case 'notPaid':
        return ko ? '아직 결제가 완료되지 않은 주문입니다.' : 'This order has not been paid yet.';
      default:
        return ko ? `처리할 수 없습니다(${code}).` : `Action could not be completed (${code}).`;
    }
  }

  /* ---------- Request summary ---------- */
  function describeRequest(L, q, lang) {
    const d = q.data || {};
    const ko = lang !== 'en';
    switch (q.kind) {
      case 'issue':
        return ko
          ? `${batchLabel(d.batch, lang)} · 판매용 ${fmtNum(d.qty)}장 + 견본 ${fmtNum(d.samples || 0)}장 (액면가 ${fmtMoney(d.qty * d.usd * 100)})`
          : `${batchLabel(d.batch, lang)} · ${fmtNum(d.qty)} sale + ${fmtNum(d.samples || 0)} sample cards (${fmtMoney(d.qty * d.usd * 100)})`;
      case 'print':
        return ko
          ? `${batchLabel(d.batch, lang)}을 인쇄소에 발주`
          : `Send ${batchLabel(d.batch, lang)} to print`;
      case 'deposit':
        return ko
          ? `${distName(L, d.dist, lang)} · ${fmtMoney(d.cents)}${d.ref ? ` · 입금 번호 ${d.ref}` : ''}`
          : `${distName(L, d.dist, lang)} · ${fmtMoney(d.cents)}${d.ref ? ` · Ref ${d.ref}` : ''}`;
      case 'payout':
        return ko
          ? `${distName(L, d.dist, lang)} 예치금 ${fmtMoney(d.cents)} 돌려주기`
          : `Return ${fmtMoney(d.cents)} deposit to ${distName(L, d.dist, lang)}`;
      case 'bulk': {
        const comp = d.company ? (d.company[lang] || d.company.ko || d.company) : '';
        const count = (d.to - d.from) + 1;
        return ko
          ? `${comp ? `${comp} · ` : ''}${d.batch} (${d.from}~${d.to}번, ${fmtNum(count)}장 · ${fmtMoney(d.cents)})`
          : `${comp ? `${comp} · ` : ''}${d.batch} (#${d.from}-${d.to}, ${fmtNum(count)} cards · ${fmtMoney(d.cents)})`;
      }
      case 'release': {
        const count = (d.to - d.from) + 1;
        return ko
          ? `${d.batch} · ${d.from}~${d.to}번 (${fmtNum(count)}장) 멈춤 풀기`
          : `Release hold on ${d.batch} (#${d.from}-${d.to}, ${fmtNum(count)} cards)`;
      }
      case 'void': {
        const count = (d.to - d.from) + 1;
        const r = reasonLabel(d.reason, lang);
        return ko
          ? `${d.batch} · ${d.from}~${d.to}번 (${fmtNum(count)}장) 폐기${r ? ` · 사유: ${r}` : ''}`
          : `Void ${d.batch} (#${d.from}-${d.to}, ${fmtNum(count)} cards)${r ? ` · Reason: ${r}` : ''}`;
      }
      case 'settle':
        return ko
          ? `${platformName(L, d.platform, lang)} 정산 지급${q.paid !== undefined ? ` (${fmtMoney(q.paid)})` : (d.cents ? ` (${fmtMoney(d.cents)})` : '')}`
          : `Settle ${platformName(L, d.platform, lang)}${q.paid !== undefined ? ` (${fmtMoney(q.paid)})` : (d.cents ? ` (${fmtMoney(d.cents)})` : '')}`;
      case 'fee':
        return ko
          ? `${distName(L, d.dist, lang)} 수수료율 ${fmtPercentBp(d.bp)}로 변경`
          : `Change ${distName(L, d.dist, lang)} fee rate to ${fmtPercentBp(d.bp)}`;
      case 'refundOnline':
        return ko
          ? `주문 ${d.order} · ${d.serial} · ${fmtMoney(d.cents)} 환불`
          : `Order ${d.order} · ${d.serial} · Refund ${fmtMoney(d.cents)}`;
      case 'resend':
        return ko
          ? `주문 ${d.order} · ${d.serial} 안내 메일 다시 보내기`
          : `Order ${d.order} · ${d.serial} resend email`;
      default:
        return q.id;
    }
  }

  function reasonLabel(reason, lang) {
    const map = {
      lost:   { ko: '분실 · 도난', en: 'Lost / stolen' },
      count:  { ko: '실사 수량 불일치', en: 'Stocktake mismatch' },
      check:  { ko: '조사 확인', en: 'Under review' },
      damage: { ko: '파손 · 불량', en: 'Damaged / defective' },
      guided: { ko: '안내 완료', en: 'Guided' },
      resent: { ko: '재발송 안내', en: 'Resend requested' },
      held:   { ko: '멈춤 처리 확인', en: 'Hold confirmed' },
      explained: { ko: '일정 안내 완료', en: 'Schedule explained' },
    };
    if (!reason) return '';
    return map[reason] ? map[reason][lang] : reason;
  }

  /* ---------- Human-readable log event ---------- */
  function describeEvent(L, e, lang) {
    const ko = lang !== 'en';
    switch (e.type) {
      case 'request': {
        const km = REQUEST_KIND_META[e.kind];
        const kLabel = km ? km[lang] : e.kind;
        return {
          label: ko ? `승인 요청 (${kLabel})` : `Requested (${kLabel})`,
          target: e.data && (e.data.batch || e.data.serial || e.data.order || e.data.dist || e.data.platform) || e.id,
          serial: e.data && e.data.serial || null,
          money: e.data && e.data.cents ? fmtMoney(e.data.cents) : '',
        };
      }
      case 'approve':
        return {
          label: ko ? `승인 완료 (${e.id})` : `Approved (${e.id})`,
          target: e.id,
          serial: null,
          money: '',
        };
      case 'reject':
        return {
          label: ko ? `거절 (${e.id})` : `Rejected (${e.id})`,
          target: e.id,
          serial: null,
          money: '',
        };
      case 'print':
        return {
          label: ko ? '인쇄소에 발주' : 'Sent to printer',
          target: `${e.batch} (${e.from}~${e.to})`,
          serial: null,
          money: '',
        };
      case 'receive':
        return {
          label: ko ? `납품 검수 · 입고 (견본 ${e.scratched || 0}장 폐기)` : `Received from printer (${e.scratched || 0} samples voided)`,
          target: `${e.batch} (${e.from}~${e.to})`,
          serial: null,
          money: '',
        };
      case 'ship':
        return {
          label: ko ? `${e.dist} 총판으로 출고` : `Shipped to ${e.dist}`,
          target: `${e.id} · ${e.batch} (${e.from}~${e.to})`,
          serial: null,
          money: '',
        };
      case 'confirm':
        return {
          label: ko ? '총판 입고 확인' : 'Distributor confirmed receipt',
          target: e.id,
          serial: null,
          money: '',
        };
      case 'handover':
        return {
          label: ko ? `${dealerName(L, e.dealer, lang)}에 넘김` : `Handed over to ${dealerName(L, e.dealer, lang)}`,
          target: `${e.batch} (${e.from}~${e.to})`,
          serial: null,
          money: '',
        };
      case 'activate': {
        const card = L.cards((c) => c.serial === e.serial)[0];
        const amt = card ? fmtMoney(card.usd * 100) : '';
        return {
          label: ko
            ? `카드 켜짐 (${dealerName(L, e.dealer, lang)}${e.manual ? ' · 손으로 입력' : ''})`
            : `Card switched on (${dealerName(L, e.dealer, lang)}${e.manual ? ' · Manual' : ''})`,
          target: e.serial,
          serial: e.serial,
          money: amt,
        };
      }
      case 'undo': {
        const card = L.cards((c) => c.serial === e.serial)[0];
        return {
          label: ko ? '당일 켜기 되돌림' : 'Same-day activation undone',
          target: e.serial,
          serial: e.serial,
          money: card ? `-${fmtMoney(card.usd * 100)}` : '',
        };
      }
      case 'register':
        return {
          label: ko ? `지갑 등록 (${e.wallet})` : `Registered to wallet (${e.wallet})`,
          target: e.serial,
          serial: e.serial,
          money: '',
        };
      case 'spend':
        return {
          label: ko ? `${platformName(L, e.platform, lang)}에서 사용` : `Spent on ${platformName(L, e.platform, lang)}`,
          target: e.serial,
          serial: e.serial,
          money: fmtMoney(e.cents),
        };
      case 'hold':
        return {
          label: ko ? `일시 멈춤 (${reasonLabel(e.reason, lang)})` : `Placed on hold (${reasonLabel(e.reason, lang)})`,
          target: e.serial || `${e.batch} (${e.from}~${e.to})`,
          serial: e.serial || null,
          money: '',
        };
      case 'order':
        return {
          label: ko ? `온라인 주문 (${e.pay === 'bank' ? '은행 송금' : '카드 결제'})` : `Online order (${e.pay === 'bank' ? 'Bank transfer' : 'Card'})`,
          target: e.id,
          serial: null,
          money: fmtMoney(e.usd * 100),
        };
      case 'online':
        return {
          label: ko ? '온라인 카드 발급 · 켜짐' : 'Online card issued & active',
          target: e.serial,
          serial: e.serial,
          money: fmtMoney(e.usd * 100),
        };
      case 'mailSent':
        return { label: ko ? '온라인 카드 메일 발송' : 'Online card email sent', target: e.id, serial: null, money: '' };
      case 'mailFail':
        return { label: ko ? '온라인 메일 반송' : 'Online card email bounced', target: e.id, serial: null, money: '' };
      case 'distOrder':
        return {
          label: ko ? `${e.dist} 카드 주문 (${fmtCards(e.qty, lang)})` : `${e.dist} card order (${fmtCards(e.qty, lang)})`,
          target: e.id,
          serial: null,
          money: fmtMoney(e.usd * e.qty * 100),
        };
      case 'ticket':
        return { label: ko ? `문의 접수 (${e.id})` : `Ticket opened (${e.id})`, target: e.serial || e.id, serial: e.serial || null, money: '' };
      case 'reply':
        return { label: ko ? `문의 답변 (${e.id})` : `Ticket replied (${e.id})`, target: e.id, serial: null, money: '' };
      case 'alert':
        return { label: ko ? `이상 거래 감지 (${e.id})` : `Alert raised (${e.id})`, target: e.id, serial: null, money: '' };
      case 'alertDone':
        return { label: ko ? `이상 거래 확인 완료 (${e.id})` : `Alert closed (${e.id})`, target: e.id, serial: null, money: '' };
      case 'tamper':
        return { label: ko ? `[시연] 식 ${e.check} 어긋남 유발` : `[Demo] Check #${e.check} broken`, target: `Check ${e.check}`, serial: null, money: '' };
      case 'tamperFix':
        return { label: ko ? `[시연] 식 ${e.check} 복구` : `[Demo] Check #${e.check} repaired`, target: `Check ${e.check}`, serial: null, money: '' };
      default:
        return { label: e.type, target: e.serial || e.id || '', serial: e.serial || null, money: '' };
    }
  }

  function hqSerialHref(serial, lang, fromShop) {
    const prefix = fromShop ? '../hq/index.html' : './index.html';
    const qs = new URLSearchParams({ menu: 'serials', serial, lang: lang || 'ko' });
    return `${prefix}?${qs.toString()}`;
  }

  function flowTapHref(usd, lang) {
    const qs = new URLSearchParams({ screen: 'tap', usd: String(usd || 100), lang: lang || 'ko' });
    return `../flow/index.html?${qs.toString()}`;
  }

  function shopHref(shop, usd, lang) {
    const qs = new URLSearchParams({ shop: shop || 'H00-S1', usd: String(usd || 100), lang: lang || 'ko' });
    return `../shop/index.html?${qs.toString()}`;
  }

  /* ---------- Group contiguous sequence ranges ---------- */
  function contiguousRanges(cards) {
    const byBatch = new Map();
    cards.forEach((c) => {
      if (!byBatch.has(c.batch)) byBatch.set(c.batch, []);
      byBatch.get(c.batch).push(c);
    });
    const out = [];
    byBatch.forEach((list, batch) => {
      list.sort((a, b) => a.seq - b.seq);
      let start = list[0];
      let prev = list[0];
      for (let i = 1; i <= list.length; i += 1) {
        const cur = list[i];
        if (!cur || cur.seq !== prev.seq + 1) {
          out.push({
            batch,
            dist: start.dist,
            usd: start.usd,
            from: start.seq,
            to: prev.seq,
            qty: prev.seq - start.seq + 1,
            firstSerial: start.serial,
            lastSerial: prev.serial,
          });
          if (cur) { start = cur; prev = cur; }
        } else {
          prev = cur;
        }
      }
    });
    return out;
  }

  root.SDShared = {
    esc,
    fmtMoney,
    fmtNum,
    fmtCards,
    fmtCredits,
    fmtPercentBp,
    fmtDateTime,
    fmtTime,
    fmtDayShort,
    fmtDate,
    renderCode128SVG,
    STATE_META,
    stateLabel,
    stateTag,
    HQ_MENUS,
    ROLE_META,
    HQ_ACTOR_IDS,
    DIST_ACTOR_IDS,
    CHECK_META,
    REQUEST_KIND_META,
    actorName,
    actorRoleName,
    distName,
    dealerName,
    platformName,
    vendorName,
    batchLabel,
    reasonLabel,
    describeShopError,
    describeHqError,
    describeRequest,
    describeEvent,
    hqSerialHref,
    flowTapHref,
    shopHref,
    contiguousRanges,
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
