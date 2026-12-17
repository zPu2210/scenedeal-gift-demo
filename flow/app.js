(() => {
  'use strict';

  const VALID_USDS = [10, 30, 50, 100, 500, 1000];
  const VALID_SCREENS = ['check', 'tap', 'recognised', 'saved', 'tontv', 'open', 'wallet', 'used', 'invalid'];
  const CREDITS_PER_USD = 100;
  const CREDITS_PER_EPISODE = 300;
  const EPISODE_COST = 300;

  // Official TonTV cast (TIBI, Honey, Olive, Ruby, Plum): one lead per card value, three moods each.
  const castSrc = (value, mood) => `../assets/cast/${value}-${value === 1000 && mood === 'wow' ? 'joy' : mood}.webp`;
  const CONFETTI = ['#d8f293', '#ffffff', '#ffc83d', '#ff6f91', '#4f7cff'];

  const COPY = {
    ko: {
      title: 'SceneDeal 기프트카드 · 시연',
      demo: '시연',
      langSwitch: 'English',
      langSwitchAria: 'Switch language to English',
      cardAria: (usd) => `SceneDeal $${usd.toLocaleString('en-US')} 크레딧 기프트카드`,
      cardBackAria: (usd) => `SceneDeal $${usd.toLocaleString('en-US')} 기프트카드 뒷면 은박 패널`,
      serialAria: '카드 번호',
      valueAria: '카드 금액',
      unit: '크레딧',

      // 0. Card check
      checking: '카드를 확인하고 있어요',
      checkRows: ['카드 번호', '개통 상태', '등록 여부'],
      checkRowsValue: ['발행', '금액', '카드 번호'],
      checkValue: { stamp: 'SceneDeal', rows: ['SceneDeal', (v, c) => `${v} · ${c} 크레딧`, 'QR을 찍으면 나와요'], h: (v) => `<em class="ep-highlight">${v}</em> 카드예요`, sub: () => '은박 아래 QR을 찍으면 정품 카드인지 확인돼요.', cta: '은박 긁고 QR 찍기' },
      checkWait: '확인 중',
      checkSkip: '확인하지 않음',
      checkNote: '시연 화면이에요. 실제 장부와는 연결되지 않아요.',
      checkAgain: '처음부터 다시 보기',
      check: {
        ready: { stamp: '확인 완료', rows: ['SceneDeal 발행', '개통됨', '등록 전'], h: '<em class="ep-highlight">받을 수 있는</em> 카드예요', sub: (v, c, n) => `숏드라마 ${n}화 분량, ${c} 크레딧이 들어 있어요.`, cta: '은박 긁고 크레딧 받기' },
        inactive: { stamp: '개통 전', rows: ['SceneDeal 발행', '개통 전', ''], h: '아직 <em class="ep-highlight">개통되지 않은</em> 카드예요', sub: () => '구매한 매장에서 개통하면 바로 쓸 수 있어요.', cta: '다른 카드 확인하기' },
        used: { stamp: '등록 완료', rows: ['SceneDeal 발행', '개통됨', '이미 등록됨'], h: '이미 <em class="ep-highlight">등록된</em> 카드예요', sub: () => '이 카드의 크레딧은 지갑에 들어 있어요.', cta: '내 지갑 열기' },
        hold: { stamp: '사용 중지', rows: ['SceneDeal 발행', '사용 중지', ''], h: '<em class="ep-highlight">사용이 멈춘</em> 카드예요', sub: () => '분실 신고 등으로 막힌 카드예요. 구매한 곳에 문의해 주세요.', cta: '다른 카드 확인하기' },
        unknown: { stamp: '확인 불가', rows: ['없는 번호', '', ''], h: '<em class="ep-highlight">SceneDeal 카드가</em> 아니에요', sub: () => '가짜 카드일 수 있어요. 로그인하거나 등록하지 마세요.', cta: '다른 카드 확인하기' },
      },

      // 1. Tap
      tapKicker: (usd, eps) => `$${usd.toLocaleString('en-US')} 기프트카드 · 숏드라마 ${eps}화 분량`,
      tapHeadlineHtml: () =>
        `<span class="sentence-lead">뒷면 은박을 긁고</span> ` +
        `<span class="sentence-main"><em class="ep-highlight">QR 코드</em>를 스캔해 주세요</span>`,
      scratchLabel: '여기를\n긁어 주세요',
      realTapHtml: () => '<span class="sentence-lead">손에 든 카드 뒷면의</span> <span class="sentence-main">은박을 <em class="ep-highlight">동전으로 긁어</em> 주세요</span>',
      realTapNote: '손에 든 카드에서 QR이 보이면 위의 ‘QR 찍기’를 눌러 주세요.',
      camButton: 'QR 찍기',
      noUntilQr: 'QR로 확인해요',
      realPractice: '화면 속 카드는 연습용이에요. 손에 든 카드의 QR을 찍어 주세요.',
      realFoundHtml: (no) => `<span class="sentence-lead">카드 번호를</span> <span class="sentence-main"><em class="ep-highlight">확인했어요</em></span><span class="found-no">${no}</span>`,
      realScratchLabel: '연습용\n은박',
      camSay: '카드 뒷면의 QR을 네모 안에 맞춰 주세요',
      camClose: '닫기',
      camWrong: '씬딜 카드의 QR이 아니에요. 다시 찍어 주세요',
      camDenied: '카메라를 열 수 없어요. 휴대폰 카메라 앱으로 QR을 찍어 주세요',
      tapContinue: '자동으로 긁기',
      tapDemoNote: '손가락이나 마우스로 은박을 문질러 주세요. 시연용 QR이에요.',
      scanned: 'QR 인식 완료',
      gift: '크레딧 기프트카드',
      giftFrom: '지민이가 보낸 선물',
      envMessage: '이걸로 보고 싶은 거 봐!',
      giftMe: '나에게 주는 선물',
      envMe: '오늘은 나를 위해!',
      envSend: '재미있게 보세요!',
      spending: '300 크레딧을 쓰고 있어요…',
      scanningHtml: () => '<span class="sentence-lead">휴대폰으로</span> <span class="sentence-main"><em class="ep-highlight">QR 코드</em>를 스캔하고 있어요</span>',
      foundHtml: () => '<span class="sentence-lead">QR 코드를</span> <span class="sentence-main"><em class="ep-highlight">인식했어요</em></span>',
      paidNote: '톤티비에서 300 크레딧을 썼어요',
      genuine: '정품 카드로 확인됐어요',
      walletName: '크레딧 지갑',

      // 2. Recognised (approved)
      sentenceHtml: (credits, eps) =>
        `<span class="sentence-lead">이 카드로 숏드라마</span> ` +
        `<span class="sentence-main"><em class="ep-highlight">${eps}화 분량</em>을 볼 수 있어요</span>`,
      kicker: '로그인하면 크레딧 지갑에 바로 담겨요',
      google: 'Google로 계속하기',
      telegram: 'Telegram',
      email: '이메일',
      signing: '지갑에 담고 있어요…',
      demoNote: '시연 화면이에요. 실제 로그인은 진행되지 않아요.',

      // 3. Saved (approved + watch on TonTV)
      savedDemoNote: '시연 화면이에요. 실제 잔액은 저장되지 않아요.',
      savedHeadline: '크레딧 지갑에 담겼어요',
      savedSublineHtml: (eps) =>
        `지금 바로 숏드라마 <em class="ep-highlight">${eps}화 분량</em>을 볼 수 있어요`,
      watchTontv: '톤티비에서 보기',
      replay: '처음부터 다시 보기',

      // 4. Episode locked
      playerChannel: '톤티비',
      hudLocked: '프린세스 메이커 1화',
      hudOpen: '프린세스 메이커 2화',
      tontvBalance: (credits) => `보유 ${credits} 크레딧`,
      tontvHeadlineHtml: () =>
        `다음 화는 <em class="ep-highlight">잠겨 있어요</em>`,
      tontvSubline: '300 크레딧이면 바로 이어서 볼 수 있어요.',
      openEpisode: '300 크레딧으로 열기',
      paying: '결제하고 있어요…',
      playerDemoNote: '시연 화면이에요. 실제 결제는 진행되지 않아요.',

      // 5. Episode open
      openCaption: '당신… 대체 뭐야?',
      openHeadline: '결말은 톤티비에서',
      openSublineHtml: (epsAfter) =>
        `2화가 열렸어요. 남은 크레딧은 <em class="ep-highlight">${epsAfter}화 분량</em>이에요.`,
      watchReal: '톤티비에서 이어 보기',
      seeWallet: '내 지갑 보기',

      // 6. Wallet
      walletHeadlineHtml: (balAfter, epsAfter) =>
        `<span class="sentence-main"><em class="ep-highlight">${epsAfter}화 분량</em>을 더 볼 수 있어요</span>`,
      nextAsk: '다음 카드는 어떻게 쓸까요?',
      nextGift: '선물하기',
      nextMe: '내가 쓰기',
      next: {
        gift: { h: '선물이 <em class="ep-highlight">준비됐어요</em>', sub: (n) => `카드 한 장에 숏드라마 ${n}화 분량이 들어 있어요.`, other: '내가 쓸 카드도 한 장' },
        me: { h: (n) => `이제 <em class="ep-highlight">${n}화 분량</em>을 볼 수 있어요`, sub: (n, c) => `카드 한 장을 더 담아 ${c} 크레딧이 됐어요.`, other: '선물할 카드도 한 장' },
      },
      nextNote: '시연 화면이에요. 실제 구매는 진행되지 않아요.',
      walletHq: '본사 장부 보기',
      walletRestart: '처음부터 다시 보기',
      walletDemoNote: '시연 화면이에요. 실제 구매는 진행되지 않아요.',

      // 7. Already registered
      usedStatus: '등록 완료',
      usedKicker: '등록 완료된 카드',
      usedHeadlineHtml: () =>
        `<span class="sentence-lead">이 카드는 이미</span> ` +
        `<span class="sentence-main"><em class="ep-highlight">크레딧 지갑</em>에 들어 있어요</span>`,
      usedSubline: '내 지갑에서 남은 크레딧과 이용 내역을 바로 확인할 수 있어요.',
      usedCta: '내 지갑 열기',
      usedDemoNote: '시연 화면이에요. 실제 계정은 연결되지 않아요.',

      // 8. Not recognised
      invalidKicker: '카드 확인 필요',
      invalidHeadlineHtml: () =>
        `<span class="sentence-lead">카드 코드를</span> ` +
        `<span class="sentence-main">확인할 수 없어요</span>`,
      invalidSubline: '뒷면의 코드를 확인하고 다시 스캔해 주세요.',
      invalidCta: '다시 스캔하기',
      invalidDemoNote: '시연 화면이에요. 실제 스캔은 진행되지 않아요.',
    },
    en: {
      title: 'SceneDeal Gift Card · Demo',
      demo: 'Demo',
      langSwitch: '한국어',
      langSwitchAria: '한국어로 언어 전환',
      cardAria: (usd) => `SceneDeal $${usd.toLocaleString('en-US')} Credit Gift Card`,
      cardBackAria: (usd) => `Back of SceneDeal $${usd.toLocaleString('en-US')} Credit Gift Card with silver scratch panel`,
      serialAria: 'Card number',
      valueAria: 'Card value',
      unit: 'CREDITS',

      // 0. Card check
      checking: 'Checking your card',
      checkRows: ['Card number', 'Activation', 'Registration'],
      checkRowsValue: ['Issued by', 'Value', 'Card number'],
      checkValue: { stamp: 'SceneDeal', rows: ['SceneDeal', (v, c) => `${v} · ${c} credits`, 'After the QR scan'], h: (v) => `A <em class="ep-highlight">${v}</em> card`, sub: () => 'Scan the QR under the silver panel to confirm the card is genuine.', cta: 'Scratch and scan the QR' },
      checkWait: 'Checking',
      checkSkip: 'Not checked',
      checkNote: 'Demo only. Not connected to a real ledger.',
      checkAgain: 'Start over',
      check: {
        ready: { stamp: 'VERIFIED', rows: ['Issued by SceneDeal', 'Active', 'Not registered yet'], h: 'This card is <em class="ep-highlight">ready to use</em>.', sub: (v, c, n) => `${n} short-drama episodes inside: ${c} credits.`, cta: 'Scratch to get the credits' },
        inactive: { stamp: 'NOT ACTIVE', rows: ['Issued by SceneDeal', 'Not active yet', ''], h: 'This card is <em class="ep-highlight">not active yet</em>.', sub: () => 'The shop that sold it can switch it on.', cta: 'Check another card' },
        used: { stamp: 'REGISTERED', rows: ['Issued by SceneDeal', 'Active', 'Already registered'], h: 'This card is <em class="ep-highlight">already registered</em>.', sub: () => 'Its credits are in a Credit Wallet.', cta: 'Open my wallet' },
        hold: { stamp: 'STOPPED', rows: ['Issued by SceneDeal', 'Stopped', ''], h: 'This card has been <em class="ep-highlight">stopped</em>.', sub: () => 'It may have been reported lost. Please ask where you bought it.', cta: 'Check another card' },
        unknown: { stamp: 'NOT FOUND', rows: ['No such number', '', ''], h: 'This is <em class="ep-highlight">not a SceneDeal card</em>.', sub: () => 'It may be a fake. Do not sign in or register it.', cta: 'Check another card' },
      },

      // 1. Tap
      tapKicker: (usd, eps) => `$${usd.toLocaleString('en-US')} Gift Card · ${eps} episodes`,
      tapHeadlineHtml: () =>
        `Scratch the silver panel on the back and <em class="ep-highlight">scan the QR</em>.`,
      scratchLabel: 'Scratch\nhere',
      realTapHtml: () => 'Scratch the silver panel on <em class="ep-highlight">the card in your hand</em> with a coin.',
      realTapNote: 'When the QR shows on the card in your hand, press ‘Scan the QR’ above.',
      camButton: 'Scan the QR',
      noUntilQr: 'Read from the QR',
      realPractice: 'The card on screen is only for practice. Scan the QR of the card in your hand.',
      realFoundHtml: (no) => `Card number <em class="ep-highlight">confirmed</em>.<span class="found-no">${no}</span>`,
      realScratchLabel: 'Practice\npanel',
      camSay: 'Fit the QR on the back of your card inside the square',
      camClose: 'Close',
      camWrong: 'This is not a SceneDeal card QR. Please try again.',
      camDenied: 'The camera could not open. Use your phone’s camera app to scan the QR.',
      tapContinue: 'Scratch it for me',
      tapDemoNote: 'Rub the silver with a finger or the mouse. The QR is a sample.',
      scanned: 'QR found',
      gift: 'Credit gift card',
      giftFrom: 'A gift from Jimin',
      envMessage: 'Watch whatever you like!',
      giftMe: 'A treat for myself',
      envMe: 'Today is for me!',
      envSend: 'Enjoy the show!',
      spending: 'Using 300 credits…',
      scanningHtml: () => 'Your phone is <em class="ep-highlight">scanning the QR</em>.',
      foundHtml: () => 'QR code <em class="ep-highlight">recognised</em>.',
      paidNote: '300 credits spent on TonTV',
      genuine: 'Genuine card confirmed',
      walletName: 'Credit Wallet',

      // 2. Recognised (approved)
      sentenceHtml: (credits, eps) =>
        `Enough to watch <em class="ep-highlight">${eps} short-drama episodes</em>.`,
      kicker: 'Sign in to save them in your wallet.',
      google: 'Continue with Google',
      telegram: 'Telegram',
      email: 'Email',
      signing: 'Saving to your wallet…',
      demoNote: 'Demo only. No real sign-in happens.',

      // 3. Saved (approved + watch on TonTV)
      savedDemoNote: 'Demo only. No real balance is stored.',
      savedHeadline: 'Saved to your Credit Wallet',
      savedSublineHtml: (eps) =>
        `<em class="ep-highlight">${eps} short-drama episodes</em> are ready to watch.`,
      watchTontv: 'Watch on TonTV',
      replay: 'Replay',

      // 4. Episode locked
      playerChannel: 'TonTV',
      hudLocked: 'Princess Maker, Ep. 1',
      hudOpen: 'Princess Maker, Ep. 2',
      tontvBalance: (credits) => `Balance ${credits} credits`,
      tontvHeadlineHtml: () =>
        `The next episode is <em class="ep-highlight">locked</em>.`,
      tontvSubline: 'Use 300 credits to keep watching now.',
      openEpisode: 'Unlock with 300 credits',
      paying: 'Paying with credits…',
      playerDemoNote: 'Demo only. No real charge happens.',

      // 5. Episode open
      openCaption: 'You… who are you?',
      openHeadline: 'Finish it on TonTV',
      openSublineHtml: (epsAfter) =>
        `Episode 2 is open. You have credits for <em class="ep-highlight">${epsAfter} more</em>.`,
      watchReal: 'Keep watching on TonTV',
      seeWallet: 'See my wallet',

      // 6. Wallet
      walletHeadlineHtml: (balAfter, epsAfter) =>
        `<em class="ep-highlight">${epsAfter} more ${epsAfter === '1' ? 'episode' : 'episodes'}</em> to watch.`,
      nextAsk: 'Who is the next card for?',
      nextGift: 'A gift',
      nextMe: 'For me',
      next: {
        gift: { h: 'Your gift is <em class="ep-highlight">ready</em>.', sub: (n) => `One card holds ${n} short-drama episodes.`, other: 'One for me too' },
        me: { h: (n) => `Now <em class="ep-highlight">${n} episodes</em> to watch.`, sub: (n, c) => `One more card brings you to ${c} credits.`, other: 'One as a gift too' },
      },
      nextNote: 'Demo only. No real purchase happens.',
      walletHq: 'HQ ledger',
      walletRestart: 'Restart demo',
      walletDemoNote: 'Demo only. No real purchase happens.',

      // 7. Already registered
      usedStatus: 'Registered',
      usedKicker: 'Card already registered',
      usedHeadlineHtml: () =>
        `This card is already in a <em class="ep-highlight">Credit Wallet</em>.`,
      usedSubline: 'Check your credits and activity in your wallet.',
      usedCta: 'Open my wallet',
      usedDemoNote: 'Demo only. No real account is connected.',

      // 8. Not recognised
      invalidKicker: 'Code not recognised',
      invalidHeadlineHtml: () =>
        `We couldn’t recognise this code.`,
      invalidSubline: 'Check the code on the back and scan again.',
      invalidCta: 'Scan again',
      invalidDemoNote: 'Demo only. No real scan happens.',
    },
  };

  /* ------------------------------------------------------------------------
     State & Elements
     ------------------------------------------------------------------------ */

  const root = document.documentElement;
  const initialParams = new URLSearchParams(window.location.search);

  // A printed pilot card that was scanned arrives with its own public number (see ../r/index.html).
  const scannedCard = /^CG-26-H00-(\d{4})-01-\d{6}-\d$/.exec(initialParams.get('card') || '');
  const rawUsd = Number(scannedCard ? scannedCard[1] : initialParams.get('usd'));
  const usd = VALID_USDS.includes(rawUsd) ? rawUsd : 100;
  const hasExplicitUsd = initialParams.has('usd');
  const credits = usd * CREDITS_PER_USD;
  const episodes = Math.floor(credits / CREDITS_PER_EPISODE);
  const balanceAfter = Math.max(0, credits - EPISODE_COST);
  const episodesAfter = Math.floor(balanceAfter / CREDITS_PER_EPISODE);

  // The one demo ledger shared with the shop and HQ (core/ledger.js).
  const gift = window.GiftLedger;
  const serial = gift.heroSerial(usd);
  // A chip that holds only the value says nothing about which card it is: the number waits for the QR.
  const chipValue = !scannedCard && initialParams.get('chip') === 'value';
  let shownSerial = scannedCard ? scannedCard[0] : chipValue ? '' : serial;
  if (chipValue) document.documentElement.classList.add('is-chip-value');
  if (scannedCard) {
    // The demo ledger plays every real card as the sample card of its value: a different card starts fresh.
    const KEY = `scenedeal-gift-demo-scanned-${usd}`; // one remembered card per value
    try {
      if (localStorage.getItem(KEY) !== shownSerial) gift.resetCard(serial);
      localStorage.setItem(KEY, shownSerial);
    } catch (_) { /* private browsing: the demo still runs */ }
    document.documentElement.classList.add('is-real-card');
  }
  const cardState = () => gift.card(serial).state;
  const isRegistered = () => ['registered', 'spent'].includes(cardState());
  const hasPaid = () => gift.card(serial).spent > 0;
  const creditsNow = () => (hasPaid() ? balanceAfter : credits);
  // Came by tapping a printed card's chip: the card is in the guest's hand, so it is scratched for real.
  const realCard = (!!scannedCard || chipValue) && initialParams.get('via') === 'tap';
  if (realCard) document.documentElement.classList.add('is-card-in-hand', 'is-real-card');
  const isMine = initialParams.get('for') === 'me'; // bought for oneself, not received
  const cameByCard = !!scannedCard || initialParams.has('via') || initialParams.get('screen') === 'check';
  const isCold = initialParams.get('cold') === '1'; // the episode was already seen on cold.html
  const parseNext = () => { const n = new URLSearchParams(window.location.search).get('next'); return n === 'gift' || n === 'me' ? n : null; };
  let nextCard = parseNext();
  let tapLine = 'tapHeadlineHtml';

  function registerCard() {
    if (isRegistered()) return true;
    try {
      // Opened without the shop step: the sale is recorded first, since a card works only after it is sold.
      if (cardState() === 'dealer') gift.activate(serial, 'shop');
      gift.register(serial);
      return true;
    } catch (_) {
      return false;
    }
  }

  function payEpisode() {
    if (hasPaid()) return true; // Browser back, then open again: the episode is already bought.
    if (!registerCard()) return false;
    try {
      gift.spend(serial, (EPISODE_COST / CREDITS_PER_USD) * 100, 'tontv');
      return true;
    } catch (_) {
      return false;
    }
  }

  // A registered card that has not bought the episode yet shows its full balance in the wallet.
  const walletUnspent = () => !hasPaid();
  const walletCredits = () => (walletUnspent() ? credits : balanceAfter) + (nextCard === 'me' ? credits : 0);

  function parseScreenFromLocation() {
    const p = new URLSearchParams(window.location.search);
    const s = p.get('screen');
    return VALID_SCREENS.includes(s) ? s : 'recognised';
  }

  let lang = initialParams.get('lang') === 'en' ? 'en' : 'ko';
  let currentScreen = parseScreenFromLocation();
  let uiState = currentScreen === 'saved' ? 'saved' : 'ready'; // 'ready' | 'signing' | 'saved'
  let isPaying = false;
  let activeTimers = [];
  let countRafId = null;

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefersReducedMotion = () => reducedMotionQuery.matches;

  const el = {
    demoLabel: document.getElementById('demo-label'),
    langToggle: document.getElementById('lang-toggle'),
    cardStage: document.getElementById('card-stage'),
    playerStage: document.getElementById('player-stage'),
    stageStack: document.getElementById('stage-stack'),
    cardScene: document.getElementById('card-scene'),
    cardBody: document.getElementById('card-body'),
    cardArt: document.getElementById('card-art'),
    cardSheen: document.getElementById('card-sheen'),
    cardSheenBack: document.getElementById('card-sheen-back'),
    cardSweep: document.getElementById('card-sweep'),
    cardShadow: document.getElementById('card-shadow'),
    cardSerial: document.getElementById('card-serial'),
    cardBackValue: document.getElementById('card-back-value'),
    cardBackNo: document.getElementById('card-back-no'),
    scratchPanel: document.getElementById('scratch-panel'),
    envelope: document.getElementById('envelope'),
    envMessage: document.getElementById('env-message'),
    paidNote: document.getElementById('paid-note'),
    playerFrame: document.getElementById('player-frame'),
    tvPal: document.getElementById('tv-pal'),
    heroGift: document.getElementById('hero-gift'),
    heroCheck: document.getElementById('hero-check'),
    heroCount: document.getElementById('hero-count'),
    heroUnit: document.getElementById('hero-unit'),
    walletNames: document.querySelectorAll('.js-wallet-name'),
    scanPill: document.getElementById('scan-pill'),
    unknownCard: document.getElementById('unknown-card'),
    walletPocket: document.getElementById('wallet-pocket'),
    walletBalance: document.getElementById('wallet-balance'),
    walletCount: document.getElementById('wallet-count'),
    walletUnit: document.getElementById('wallet-unit'),
    walletUsedStatus: document.getElementById('wallet-used-status'),
    walletUsedLabel: document.getElementById('wallet-used-label'),
    peekCharWrap: document.getElementById('peek-char-wrap'),
    peekChar: document.getElementById('peek-char'),

    // Panels
    panelTap: document.getElementById('panel-tap'),
    panelReady: document.getElementById('panel-ready'),
    panelSaved: document.getElementById('panel-saved'),
    panelWallet: document.getElementById('panel-wallet'),
    panelUsed: document.getElementById('panel-used'),
    panelInvalid: document.getElementById('panel-invalid'),
    panelTontv: document.getElementById('panel-tontv'),
    panelOpen: document.getElementById('panel-open'),

    // Check
    panelCheck: document.getElementById('panel-check'),
    checkHeadline: document.getElementById('check-headline'),
    checkSubline: document.getElementById('check-subline'),
    checkRows: document.getElementById('check-rows'),
    checkBar: document.getElementById('check-bar'),
    checkActions: document.getElementById('check-actions'),
    checkStamp: document.getElementById('check-stamp'),
    btnCheckNext: document.getElementById('btn-check-next'),
    labelCheckNext: document.getElementById('label-check-next'),
    btnCheckRestart: document.getElementById('btn-check-restart'),
    demoNoteCheck: document.getElementById('demo-note-check'),
    tontvSubline: document.getElementById('tontv-subline'),
    linkTontv: document.getElementById('link-tontv'),
    labelTontv: document.getElementById('label-tontv'),

    // Tap
    tapKicker: document.getElementById('tap-kicker'),
    tapHeadline: document.getElementById('tap-headline'),
    btnTapContinue: document.getElementById('btn-tap-continue'),
    labelTapContinue: document.getElementById('label-tap-continue'),
    demoNoteTap: document.getElementById('demo-note-tap'),

    // Recognised
    spokenSentence: document.getElementById('spoken-sentence'),
    walletKicker: document.getElementById('wallet-kicker'),
    actionBlock: document.getElementById('action-block'),
    btnGoogle: document.getElementById('btn-google'),
    btnTelegram: document.getElementById('btn-telegram'),
    btnEmail: document.getElementById('btn-email'),
    labelGoogle: document.getElementById('label-google'),
    labelTelegram: document.getElementById('label-telegram'),
    labelEmail: document.getElementById('label-email'),
    demoNote: document.getElementById('demo-note'),

    // Saved
    savedHeadline: document.getElementById('saved-headline'),
    savedSubline: document.getElementById('saved-subline'),
    btnWatchTontv: document.getElementById('btn-watch-tontv'),
    labelWatchTontv: document.getElementById('label-watch-tontv'),
    btnReplay: document.getElementById('btn-replay'),
    labelReplay: document.getElementById('label-replay'),
    demoNoteSaved: document.getElementById('demo-note-saved'),

    // Player
    videoLocked: document.getElementById('player-video-locked'),
    videoOpen: document.getElementById('player-video-open'),
    playerChannel: document.getElementById('player-channel'),
    playerEpStatus: document.getElementById('player-ep-status'),
    playerProgressBar: document.getElementById('player-progress-bar'),

    // TonTV locked
    tontvBalance: document.getElementById('tontv-balance'),
    tontvHeadline: document.getElementById('tontv-headline'),
    btnOpenEpisode: document.getElementById('btn-open-episode'),
    labelOpenEpisode: document.getElementById('label-open-episode'),
    demoNoteTontv: document.getElementById('demo-note-tontv'),

    // Episode open
    openDelta: document.getElementById('open-delta'),
    openBalanceCount: document.getElementById('open-balance-count'),
    openBalanceUnit: document.getElementById('open-balance-unit'),
    openHeadline: document.getElementById('open-headline'),
    openSubline: document.getElementById('open-subline'),
    btnSeeWallet: document.getElementById('btn-see-wallet'),
    labelSeeWallet: document.getElementById('label-see-wallet'),
    demoNoteOpen: document.getElementById('demo-note-open'),

    // Wallet
    walletHeadline: document.getElementById('wallet-headline'),
    linkWalletHq: document.getElementById('link-wallet-hq'),
    labelWalletHq: document.getElementById('label-wallet-hq'),
    btnWalletRestart: document.getElementById('btn-wallet-restart'),
    panelNext: document.getElementById('panel-next'),
    nextAsk: document.getElementById('next-ask'),
    btnNextGift: document.getElementById('btn-next-gift'),
    btnNextMe: document.getElementById('btn-next-me'),
    labelNextGift: document.getElementById('label-next-gift'),
    labelNextMe: document.getElementById('label-next-me'),
    nextHeadline: document.getElementById('next-headline'),
    nextSubline: document.getElementById('next-subline'),
    btnNextOther: document.getElementById('btn-next-other'),
    labelNextOther: document.getElementById('label-next-other'),
    demoNoteNext: document.getElementById('demo-note-next'),
    nextCardArt: document.getElementById('next-card'),
    labelWalletRestart: document.getElementById('label-wallet-restart'),
    demoNoteWallet: document.getElementById('demo-note-wallet'),

    // Used
    usedKicker: document.getElementById('used-kicker'),
    usedHeadline: document.getElementById('used-headline'),
    usedSubline: document.getElementById('used-subline'),
    btnUsedWallet: document.getElementById('btn-used-wallet'),
    labelUsedWallet: document.getElementById('label-used-wallet'),
    demoNoteUsed: document.getElementById('demo-note-used'),

    // Invalid
    invalidKicker: document.getElementById('invalid-kicker'),
    invalidHeadline: document.getElementById('invalid-headline'),
    invalidSubline: document.getElementById('invalid-subline'),
    btnInvalidRescan: document.getElementById('btn-invalid-rescan'),
    labelInvalidRescan: document.getElementById('label-invalid-rescan'),
    demoNoteInvalid: document.getElementById('demo-note-invalid'),
  };

  const providerButtons = [el.btnGoogle, el.btnTelegram, el.btnEmail];

  const SCREEN_HEADINGS = {
    check: el.checkHeadline,
    tap: el.tapHeadline,
    recognised: el.spokenSentence,
    saved: el.savedHeadline,
    tontv: el.tontvHeadline,
    open: el.openHeadline,
    wallet: el.walletHeadline,
    used: el.usedHeadline,
    invalid: el.invalidHeadline,
  };

  /* ------------------------------------------------------------------------
     URL & History Helpers
     ------------------------------------------------------------------------ */

  function buildUrl(screen, { paid = false } = {}) {
    const nextUrl = new URL(window.location.href);
    if (screen === 'recognised') {
      nextUrl.searchParams.delete('screen');
    } else {
      nextUrl.searchParams.set('screen', screen);
    }

    if (hasExplicitUsd || usd !== 100) {
      nextUrl.searchParams.set('usd', String(usd));
    }

    if (lang === 'en' || nextUrl.searchParams.has('lang')) {
      nextUrl.searchParams.set('lang', lang);
    }

    if (paid || screen === 'open' || screen === 'wallet') {
      nextUrl.searchParams.set('paid', '1');
    } else {
      nextUrl.searchParams.delete('paid');
    }
    if (screen === 'wallet' && nextCard) nextUrl.searchParams.set('next', nextCard); else nextUrl.searchParams.delete('next');

    return nextUrl.toString();
  }

  function pushScreenUrl(screen, opts = {}) {
    try {
      window.history.pushState({ screen, paid: !!opts.paid }, '', buildUrl(screen, opts));
    } catch (_) {
      // Ignore under restricted origins
    }
  }

  function replaceCurrentUrl() {
    try {
      window.history.replaceState(
        { screen: currentScreen, paid: currentScreen === 'open' || currentScreen === 'wallet' },
        '',
        buildUrl(currentScreen)
      );
    } catch (_) {
      // Ignore under restricted origins
    }
  }

  /* ------------------------------------------------------------------------
     Hydrate Denomination & Language
     ------------------------------------------------------------------------ */

  function applyDenomination() {
    const creditsFmt = credits.toLocaleString('en-US');
    root.dataset.usd = String(usd);
    el.cardArt.src = `../assets/card-${usd}.webp`;
    el.poses = { wait: castSrc(usd, 'wait'), wow: castSrc(usd, 'wow'), joy: castSrc(usd, 'joy') };
    // Kept decoded, so a change of mood never shows an empty frame.
    el.poseImages = [...Object.values(el.poses), '../assets/cast/tv-love.webp', '../assets/cast/tv-watch.webp'].map((src) => { const im = new Image(); im.src = src; if (im.decode) im.decode().catch(() => {}); return im; });
    el.cardBackValue.textContent = `$${usd.toLocaleString('en-US')} · ${creditsFmt} CREDITS`;
    el.cardBackNo.textContent = shownSerial || COPY[lang].noUntilQr;
    el.nextCardArt.src = el.cardArt.src;
    el.heroCount.textContent = creditsFmt;
    updateSerialPlate();
  }

  function updateSerialPlate() {
    const t = COPY[lang];
    el.cardSerial.textContent = shownSerial || COPY[lang].noUntilQr;
    el.cardSerial.setAttribute('aria-label', t.serialAria);
  }

  function applyLanguage() {
    const t = COPY[lang];
    const creditsFmt = credits.toLocaleString('en-US');
    const epsFmt = episodes.toLocaleString('en-US');
    const balAfterFmt = balanceAfter.toLocaleString('en-US');
    const epsAfterFmt = episodesAfter.toLocaleString('en-US');

    root.lang = lang;
    document.title = t.title;
    el.demoLabel.textContent = t.demo;
    el.langToggle.textContent = t.langSwitch;
    el.langToggle.setAttribute('aria-label', t.langSwitchAria);
    el.cardBody.setAttribute(
      'aria-label',
      currentScreen === 'tap' ? t.cardBackAria(usd) : t.cardAria(usd)
    );
    updateSerialPlate();

    // A card that was tapped or scanned may be a gift or bought for oneself, so it only says what it is.
    el.heroGift.textContent = isMine ? t.giftMe : cameByCard ? t.gift : t.giftFrom;
    el.envMessage.textContent = nextCard === 'gift' ? t.envSend : isMine ? t.envMe : t.envMessage;
    document.getElementById('open-status').textContent = t.spending;
    el.paidNote.textContent = t.paidNote;
    el.heroCheck.textContent = t.genuine;
    el.heroUnit.textContent = t.unit;
    el.walletNames.forEach((n) => { n.textContent = t.walletName; });

    // 0. Check
    el.demoNoteCheck.textContent = t.checkNote;
    el.btnCheckRestart.textContent = t.checkAgain;
    if (currentScreen === 'check') renderCheck();

    // 1. Tap
    el.tapKicker.textContent = t.tapKicker(usd, epsFmt);
    el.tapHeadline.innerHTML = t[root.classList.contains('is-found') ? tapLine : realCard ? 'realTapHtml' : 'tapHeadlineHtml']();
    scratch.setLabel(realCard ? t.realScratchLabel : t.scratchLabel);
    el.labelTapContinue.textContent = t.tapContinue;
    el.demoNoteTap.textContent = realCard ? t.realTapNote : t.tapDemoNote;
    if (realCard) { document.getElementById('label-tap-camera').textContent = t.camButton; document.getElementById('cam-close').textContent = t.camClose; }

    // 2. Recognised
    el.spokenSentence.innerHTML = t.sentenceHtml(creditsFmt, epsFmt);
    el.walletKicker.textContent = t.kicker;

    if (uiState !== 'signing' && !root.classList.contains('is-tucking')) {
      el.labelGoogle.textContent = t.google;
      el.labelTelegram.textContent = t.telegram;
      el.labelEmail.textContent = t.email;
    } else {
      const activeBtn = providerButtons.find((b) => b.classList.contains('is-loading'));
      if (activeBtn) {
        activeBtn.querySelector('.btn-label').textContent = t.signing;
      }
    }
    el.demoNote.textContent = t.demoNote;

    // 3. Saved
    el.walletUnit.textContent = t.unit;
    el.savedHeadline.textContent = t.savedHeadline;
    el.savedSubline.innerHTML = t.savedSublineHtml(hasPaid() ? String(episodesAfter) : epsFmt);
    el.labelWatchTontv.textContent = t.watchTontv;
    el.labelReplay.textContent = t.replay;
    el.demoNoteSaved.textContent = t.savedDemoNote;

    // 4. Episode locked
    el.playerChannel.textContent = t.playerChannel;
    el.playerEpStatus.textContent = currentScreen === 'open' && !isUnlocking ? t.hudOpen : t.hudLocked;
    el.tontvBalance.textContent = t.tontvBalance(creditsNow().toLocaleString('en-US'));
    el.tontvHeadline.innerHTML = t.tontvHeadlineHtml();
    el.tontvSubline.textContent = t.tontvSubline;
    el.labelTontv.textContent = t.watchReal;
    el.labelOpenEpisode.textContent = isPaying ? t.paying : t.openEpisode;
    el.demoNoteTontv.textContent = t.playerDemoNote;

    // 5. Episode open
    document.getElementById('open-caption').textContent = t.openCaption;
    el.openBalanceUnit.textContent = t.unit;
    el.openHeadline.textContent = t.openHeadline;
    el.openSubline.innerHTML = t.openSublineHtml(epsAfterFmt);
    el.labelSeeWallet.textContent = t.seeWallet;
    el.demoNoteOpen.textContent = t.playerDemoNote;

    // 6. Wallet
    const unspent = walletUnspent();
    el.walletHeadline.innerHTML = unspent ? t.walletHeadlineHtml(creditsFmt, epsFmt) : t.walletHeadlineHtml(balAfterFmt, epsAfterFmt);
    el.labelWalletRestart.textContent = t.walletRestart;
    el.labelWalletHq.textContent = t.walletHq;
    el.linkWalletHq.href = `../hq/index.html?menu=serials&serial=${serial}&lang=${lang}`;
    el.demoNoteWallet.textContent = t.walletDemoNote;
    el.nextAsk.textContent = t.nextAsk;
    el.labelNextGift.textContent = t.nextGift;
    el.labelNextMe.textContent = t.nextMe;
    el.demoNoteNext.textContent = t.nextNote;
    if (nextCard) {
      const n = t.next[nextCard]; const total = walletCredits();
      el.nextHeadline.innerHTML = typeof n.h === 'function' ? n.h(Math.floor(total / CREDITS_PER_EPISODE).toLocaleString('en-US')) : n.h;
      el.nextSubline.textContent = n.sub(epsFmt, total.toLocaleString('en-US'));
      el.labelNextOther.textContent = n.other;
    }

    // 7. Used
    el.walletUsedLabel.textContent = t.usedStatus;
    el.usedKicker.textContent = t.usedKicker;
    el.usedHeadline.innerHTML = t.usedHeadlineHtml();
    el.usedSubline.textContent = t.usedSubline;
    el.labelUsedWallet.textContent = t.usedCta;
    el.demoNoteUsed.textContent = t.usedDemoNote;

    // 8. Invalid
    el.invalidKicker.textContent = t.invalidKicker;
    el.invalidHeadline.innerHTML = t.invalidHeadlineHtml();
    el.invalidSubline.textContent = t.invalidSubline;
    el.labelInvalidRescan.textContent = t.invalidCta;
    el.demoNoteInvalid.textContent = t.invalidDemoNote;
  }

  /* ------------------------------------------------------------------------
     Physical Card Spring Physics & Specular Light
     ------------------------------------------------------------------------ */

  const isDesktop = () => window.matchMedia('(min-width: 960px)').matches;
  const restTilt = () => (isDesktop() ? { rx: 2.5, ry: 4.5 } : { rx: 2.5, ry: -3 });
  const isCardInteractive = () =>
    currentScreen === 'recognised' && uiState === 'ready';

  const spring = {
    rx: restTilt().rx,
    ry: restTilt().ry,
    vx: 0,
    vy: 0,
    targetRx: restTilt().rx,
    targetRy: restTilt().ry,
    scale: 1,
    targetScale: 1,
    vs: 0,
    dragging: false,
    pointerId: null,
    rafId: null,
    lastTs: 0,
  };

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function renderCardPose() {
    if (prefersReducedMotion()) return;

    el.cardBody.style.transform =
      `rotateX(${spring.rx.toFixed(3)}deg) rotateY(${spring.ry.toFixed(3)}deg) scale(${spring.scale.toFixed(4)})`;

    // Specular light travels opposite to surface normal
    const lx = clamp(-spring.ry * 3.1, -40, 40);
    const ly = clamp(spring.rx * 3.1, -36, 36);
    const intensity = clamp(0.38 + (Math.abs(spring.rx) + Math.abs(spring.ry)) * 0.016, 0.36, 0.72);
    const sheenTransform = `translate3d(${lx.toFixed(2)}%, ${ly.toFixed(2)}%, 0)`;
    el.cardSheen.style.transform = sheenTransform;
    el.cardSheen.style.opacity = intensity.toFixed(3);
    if (el.cardSheenBack) {
      el.cardSheenBack.style.transform = sheenTransform;
      el.cardSheenBack.style.opacity = intensity.toFixed(3);
    }

    // Floating props drift by depth
    motion.drift(spring.ry / 15, -spring.rx / 11);

    // Shadow shifts realistically opposite to tilt
    const sx = clamp(-spring.ry * 1.15, -18, 18);
    const sy = clamp(spring.rx * 0.9, -12, 14);
    el.cardShadow.style.transform = `translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, 0)`;
  }

  function stepSpring(ts) {
    if (!spring.lastTs) spring.lastTs = ts;
    const dt = Math.min((ts - spring.lastTs) / 1000, 0.032);
    spring.lastTs = ts;

    const stiffness = spring.dragging ? 260 : 165;
    const damping = spring.dragging ? 24 : 18;

    const ax = (spring.targetRx - spring.rx) * stiffness - spring.vx * damping;
    const ay = (spring.targetRy - spring.ry) * stiffness - spring.vy * damping;
    const as = (spring.targetScale - spring.scale) * 220 - spring.vs * 24;

    spring.vx += ax * dt;
    spring.vy += ay * dt;
    spring.vs += as * dt;

    spring.rx += spring.vx * dt;
    spring.ry += spring.vy * dt;
    spring.scale += spring.vs * dt;

    renderCardPose();

    const settled =
      !spring.dragging &&
      Math.abs(spring.targetRx - spring.rx) < 0.02 &&
      Math.abs(spring.targetRy - spring.ry) < 0.02 &&
      Math.abs(spring.vx) < 0.04 &&
      Math.abs(spring.vy) < 0.04 &&
      Math.abs(spring.targetScale - spring.scale) < 0.0005;

    if (settled) {
      spring.rx = spring.targetRx;
      spring.ry = spring.targetRy;
      spring.scale = spring.targetScale;
      spring.vx = 0;
      spring.vy = 0;
      spring.vs = 0;
      renderCardPose();
      spring.rafId = null;
      spring.lastTs = 0;
      return;
    }

    spring.rafId = requestAnimationFrame(stepSpring);
  }

  function wakeSpring() {
    if (prefersReducedMotion()) return;
    if (!spring.rafId) {
      spring.lastTs = 0;
      spring.rafId = requestAnimationFrame(stepSpring);
    }
  }

  function tiltFromPoint(clientX, clientY, maxYaw, maxPitch) {
    const rect = el.cardScene.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = clamp(((clientX - rect.left) / rect.width) * 2 - 1, -1.15, 1.15);
    const ny = clamp(((clientY - rect.top) / rect.height) * 2 - 1, -1.15, 1.15);
    spring.targetRy = nx * maxYaw;
    spring.targetRx = -ny * maxPitch;
    wakeSpring();
  }

  function settleToRest() {
    const r = isCardInteractive() ? restTilt() : { rx: 0, ry: 0 };
    spring.dragging = false;
    spring.pointerId = null;
    spring.targetRx = r.rx;
    spring.targetRy = r.ry;
    spring.targetScale = 1;
    wakeSpring();
  }

  function snapFlatForPocket() {
    spring.dragging = false;
    spring.pointerId = null;
    spring.rx = 0;
    spring.ry = 0;
    spring.targetRx = 0;
    spring.targetRy = 0;
    spring.scale = 1;
    spring.targetScale = 1;
    spring.vx = 0;
    spring.vy = 0;
    spring.vs = 0;
    if (spring.rafId) {
      cancelAnimationFrame(spring.rafId);
      spring.rafId = null;
    }
    renderCardPose();
  }

  el.cardScene.addEventListener('pointerdown', (e) => {
    if (!isCardInteractive() || prefersReducedMotion()) return;
    spring.dragging = true;
    spring.pointerId = e.pointerId;
    spring.targetScale = 1.018;
    try {
      el.cardScene.setPointerCapture(e.pointerId);
    } catch (_) {
      // Ignore capture failures on synthetic events
    }
    tiltFromPoint(e.clientX, e.clientY, 15, 11);
  });

  el.cardScene.addEventListener('pointermove', (e) => {
    if (!isCardInteractive() || prefersReducedMotion()) return;
    if (spring.dragging && e.pointerId === spring.pointerId) {
      tiltFromPoint(e.clientX, e.clientY, 15, 11);
    } else if (e.pointerType === 'mouse') {
      tiltFromPoint(e.clientX, e.clientY, 6, 4.5);
    }
  });

  el.cardScene.addEventListener('pointerup', () => {
    if (spring.dragging) settleToRest();
  });

  el.cardScene.addEventListener('pointercancel', () => {
    if (spring.dragging) settleToRest();
  });

  el.cardScene.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse' && !spring.dragging && isCardInteractive()) {
      settleToRest();
    }
  });

  window.addEventListener('resize', () => {
    if (isCardInteractive() && !spring.dragging) {
      settleToRest();
    }
  });

  /* ------------------------------------------------------------------------
     Timers & Numeric Count Animation
     ------------------------------------------------------------------------ */

  function clearScheduled() {
    activeTimers.forEach((id) => clearTimeout(id));
    activeTimers = [];
    if (countRafId) {
      cancelAnimationFrame(countRafId);
      countRafId = null;
    }
  }

  function schedule(fn, delayMs) {
    const id = setTimeout(fn, delayMs);
    activeTimers.push(id);
    return id;
  }

  function animateNumber(targetEl, from, to, duration = 740) {
    if (prefersReducedMotion()) {
      targetEl.textContent = to.toLocaleString('en-US');
      return;
    }

    const startTs = performance.now();
    function tick(now) {
      const progress = clamp((now - startTs) / duration, 0, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(from + (to - from) * eased);
      targetEl.textContent = current.toLocaleString('en-US');

      if (progress < 1) {
        countRafId = requestAnimationFrame(tick);
      } else {
        targetEl.textContent = to.toLocaleString('en-US');
        countRafId = null;
      }
    }

    targetEl.textContent = from.toLocaleString('en-US');
    countRafId = requestAnimationFrame(tick);
  }

  /* ------------------------------------------------------------------------
     Entrance Motion (WAAPI on top of complete first paint, non-blocking)
     ------------------------------------------------------------------------ */

  const motion = window.createMotion({ el, root, reduced: prefersReducedMotion, schedule });

  // The card is recognised: it lands, the value rolls up, popcorn flies.
  function landCard({ flooded = false, from = null } = {}) {
    motion.land({ flooded, from, colours: CONFETTI, count: () => animateNumber(el.heroCount, 0, credits, 1100) });
  }

  // Turns the card a half turn; the face changes while it stands edge-on.
  function turnCard(swapFace, then) {
    if (prefersReducedMotion() || typeof el.cardScene.animate !== 'function') {
      swapFace();
      if (then) then();
      return;
    }
    const pose = (deg, lift) => ({ transform: `perspective(1100px) translate3d(0, ${lift}px, 0) rotateY(${deg}deg)` });
    el.cardShadow.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0.25)', offset: 0.34 }, { transform: 'scaleX(1)' }], { duration: 800, easing: 'ease-in-out' });
    el.cardScene.animate([pose(0, 0), pose(90, -26)], { duration: 250, easing: 'cubic-bezier(0.55, 0, 0.9, 0.5)', fill: 'forwards' });
    schedule(() => {
      el.cardScene.getAnimations().forEach((a) => a.cancel());
      swapFace();
      el.cardScene.animate([
        { ...pose(-90, -26), easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)' },
        { ...pose(11, -8), offset: 0.55, easing: 'ease-in-out' },
        pose(0, 0),
      ], { duration: 620 });
      if (then) schedule(then, 560);
    }, 250);
  }

  const scratch = window.createScratchPanel({
    panel: el.scratchPanel,
    foil: document.getElementById('scratch-foil'),
    flakes: document.getElementById('scratch-flakes'),
    onStart: holdCardFlat,
    onProgress: (ratio) => motion.scratchProgress(ratio),
    onReveal: () => (realCard && !qrOk ? practiceRevealed() : scanRevealedQr()),
  });

  // A card in hand: scratching the picture is practice and leads nowhere; only the real QR opens the card.
  let qrOk = false;
  function practiceRevealed() {
    el.demoNoteTap.textContent = COPY[lang].realPractice; root.classList.add('is-practised');
    const b = document.getElementById('btn-tap-camera');
    if (!prefersReducedMotion() && b.animate) b.animate([{ transform: 'none' }, { transform: 'scale(1.05)', offset: 0.4 }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(0.34, 1.4, 0.64, 1)', iterations: 2 });
  }

  // The card lies still under the finger while it is being scratched.
  function holdCardFlat() {
    spring.dragging = false;
    spring.targetRx = 0;
    spring.targetRy = 0;
    spring.targetScale = 1;
    wakeSpring();
  }

  // QR is clear: the camera finds it, the SceneDeal mark opens, and the card lands on the next screen.
  function scanRevealedQr() {
    clearScheduled();
    holdCardFlat();
    el.btnTapContinue.disabled = true;
    tapLine = 'scanningHtml'; root.classList.add('is-found');
    const say = (line) => { tapLine = line; el.tapHeadline.innerHTML = COPY[lang][line](shownSerial); if (!qrOk) motion.readIn(el.panelTap, 0, 0); };
    el.scanPill.textContent = COPY[lang].scanned;
    const next = () => showScreen(isRegistered() ? 'used' : 'recognised', { push: true, moveFocus: true, flooded: true });
    if (qrOk) { // a real QR was just read by the camera: no second scan on screen, the card's number instead
      el.scratchPanel.classList.add('is-scanning', 'is-matched');
      say('realFoundHtml');
      schedule(() => (prefersReducedMotion() ? next() : motion.through(next)), 1700);
    } else if (prefersReducedMotion()) {
      el.scratchPanel.classList.add('is-scanning', 'is-matched');
      say('foundHtml');
      schedule(next, 1800);
    } else motion.found(say, next);
  }

  /* Card check. A tap reads only the public number, so it can say what the ledger knows about that number;
     the code under the silver panel is what proves the card itself. */
  const check = { status: null, done: 0, finished: false };
  function checkStatus() {
    const forced = new URLSearchParams(window.location.search).get('status');
    if (forced && COPY.ko.check[forced]) return forced;
    if (chipValue) return 'ready'; // which card it is, and whether it was used, only its QR can tell
    const state = cardState();
    if (['registered', 'spent'].includes(state)) return 'used';
    return ['hold', 'void'].includes(state) ? 'hold' : 'ready'; // a card the shop has not sold yet plays as sold
  }
  const checkVia = () => (new URLSearchParams(window.location.search).get('via') === 'qr' ? 'qr' : 'tap');
  function renderCheck() {
    const t = COPY[lang]; const v$ = `$${usd.toLocaleString('en-US')}`; const c$ = credits.toLocaleString('en-US');
    const base = t.check[check.status]; if (!base) return;
    // A chip that holds only the value: say the value, and leave the card's identity to its QR.
    const r = chipValue && check.status === 'ready' ? { ...t.checkValue, rows: t.checkValue.rows.map((x) => (typeof x === 'function' ? x(v$, c$) : x)), h: t.checkValue.h(v$) } : base;
    const names = r === base ? t.checkRows : t.checkRowsValue;
    const stopAt = r.rows.findIndex((v) => !v); const last = (stopAt < 0 ? 3 : stopAt) - 1;
    el.checkRows.innerHTML = names.map((name, i) => {
      const seen = i < check.done; const bad = seen && i === last && check.status !== 'ready';
      const later = r !== base && i === names.length - 1; // the card's number is still to come, from its QR
      const state = later ? 'later' : seen ? (r.rows[i] ? (bad ? 'bad' : 'ok') : 'skip') : (i === check.done && !check.finished ? 'now' : 'wait');
      return `<li class="is-${state}"><i aria-hidden="true"></i><span>${name}</span><b>${later ? r.rows[i] : seen ? r.rows[i] || t.checkSkip : state === 'now' ? t.checkWait : ''}</b></li>`;
    }).join('');
    el.checkHeadline.innerHTML = check.finished ? r.h : t.checking;
    el.checkSubline.textContent = check.finished ? r.sub(`$${usd.toLocaleString('en-US')}`, credits.toLocaleString('en-US'), episodes.toLocaleString('en-US')) : shownFor(check.status);
    el.checkStamp.textContent = r.stamp;
    el.labelCheckNext.textContent = realCard && check.status === 'ready' ? t.checkValue.cta : r.cta;
    el.checkActions.hidden = !check.finished || (check.status === 'ready' && checkVia() === 'qr');
    el.btnCheckRestart.hidden = check.status !== 'used';
    el.checkBar.style.transform = `scaleX(${check.finished ? 1 : 0.06 + check.done * 0.31})`;
    root.dataset.check = check.status === 'unknown' ? 'unknown' : check.finished ? check.status : 'running';
  }
  const shownFor = (status) => (status === 'unknown' ? '' : shownSerial);
  function startCheck() {
    check.status = checkStatus(); check.done = 0; check.finished = false;
    const finish = () => {
      const from = motion.sheetTop(); const card = motion.stageTops();
      check.done = 3; check.finished = true; renderCheck();
      motion.glideSheet(from); motion.settle(card);
      motion.checked(check.status);
      if (check.status === 'ready' && checkVia() === 'qr') schedule(() => motion.through(() => { showScreen('recognised', { moveFocus: true, flooded: true }); replaceCurrentUrl(); }), prefersReducedMotion() ? 900 : 1300);
    };
    renderCheck();
    const r = COPY.ko.check[check.status]; const stopAt = r.rows.findIndex((v) => !v); const steps = stopAt < 0 ? 3 : stopAt;
    const step = prefersReducedMotion() ? 420 : checkVia() === 'qr' ? 560 : 760;
    const lead = motion.checking({ tap: checkVia() === 'tap', show: checkVia() === 'tap' && !scannedCard && check.status !== 'unknown' });
    for (let i = 1; i < steps; i += 1) schedule(() => { check.done = i; renderCheck(); motion.checkRow(el.checkRows.children[i - 1]); }, lead + i * step);
    schedule(finish, lead + steps * step);
  }
  const goHome = () => { if (isCold) { window.location.href = `../cold.html?usd=${usd}&lang=${lang}`; return; } const card = scannedCard || new URLSearchParams(window.location.search).get('from') === 'card'; window.location.href = `../index.html?usd=${usd}&lang=${lang}${card ? '&guest=1' : ''}`; };
  el.btnCheckNext.addEventListener('click', () => {
    if (check.status === 'ready') showScreen('tap', { push: true, moveFocus: true, opened: true });
    else if (check.status === 'used') showScreen('wallet', { push: true, moveFocus: true });
    else goHome();
  });
  el.btnCheckRestart.addEventListener('click', () => {
    motion.again(el.btnCheckRestart, () => {
      gift.resetCard(serial);
      const u = new URL(window.location.href); u.searchParams.delete('status'); window.history.replaceState(null, '', u);
      showScreen('check', { moveFocus: true, flooded: true });
    });
  });

  let openEnvelope = null;
  // The card is already in hand after a check: it only turns over.
  function playTurnOver(sheetFrom, tops) {
    scratch.reset(); motion.resetEnvelope(); motion.pose('wait');
    el.scanPill.textContent = ''; el.btnTapContinue.disabled = false;
    if (prefersReducedMotion()) { if (!realCard) scratch.hintStill(); return; }
    // The check's stamp leaves with the card's turn, not a frame before it.
    if (el.checkStamp.animate) el.checkStamp.animate([{ opacity: 1, transform: 'rotate(-9deg)' }, { opacity: 0, transform: 'rotate(-9deg) scale(0.92)' }], { duration: 220, easing: 'ease-out' });
    root.dataset.face = 'front'; root.classList.add('is-open', 'is-turning');
    motion.glideSheet(sheetFrom); motion.settle(tops);
    turnCard(() => { delete root.dataset.face; scratch.reset(); motion.peekNervous(); }, () => { if (!realCard) scratch.hint(); });
    motion.readIn(el.panelTap, 0);
  }
  function playTapEntrance() {
    scratch.reset();
    motion.resetEnvelope();
    motion.pose('wait');
    el.scanPill.textContent = '';
    el.btnTapContinue.disabled = false;
    if (prefersReducedMotion() || typeof el.cardScene.animate !== 'function') {
      scratch.hintStill();
      return;
    }
    root.dataset.face = 'front';
    openEnvelope = motion.deliver({
      turn: () => turnCard(() => { delete root.dataset.face; scratch.reset(); motion.peekNervous(); }),
      ready: () => { openEnvelope = null; scratch.hint(); },
    });
  }
  // Nobody has to wait for the envelope: a tap opens it.
  el.envelope.addEventListener('click', () => { if (openEnvelope) openEnvelope(); });

  function playPanelEntrance(panelEl) {
    if (prefersReducedMotion() || !panelEl || typeof panelEl.animate !== 'function') return;
    panelEl.animate(
      [
        { opacity: 0, transform: 'translate3d(0, 10px, 0)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0)' },
      ],
      { duration: 420, easing: 'cubic-bezier(0.19, 1, 0.22, 1)', fill: 'backwards' }
    );
  }

  /* ------------------------------------------------------------------------
     Player Media Lifecycle
     ------------------------------------------------------------------------ */

  // Princess Maker: episode 1 stops on the stranger's offer; the paid clip shows what she becomes.
  const SERIES = '6abb21e2841625896d605686';
  el.linkTontv.href = `https://t.me/tontv_official_bot/app?startapp=play_${SERIES}_e2`; // TonTV's own mini app, on episode 2

  function stopPlayers() {
    [el.videoLocked, el.videoOpen].forEach((vid) => {
      if (!vid) return;
      try {
        vid.pause();
      } catch (_) {
        // Ignore pause errors
      }
    });
  }

  // The hook plays first; the paywall comes up when it stops. A tap goes straight to it.
  function showPaywall() {
    if (!root.classList.contains('is-watching')) return;
    root.classList.remove('is-watching');
    try { el.videoLocked.pause(); } catch (_) { /* poster stays */ }
    el.playerProgressBar.style.transform = 'scaleX(1)';
    motion.paywall();
    focusHeadingFor('tontv');
  }
  el.videoLocked.addEventListener('ended', showPaywall);
  el.videoLocked.addEventListener('timeupdate', () => {
    const v = el.videoLocked; if (root.classList.contains('is-watching') && v.duration > 0) el.playerProgressBar.style.transform = `scaleX(${(v.currentTime / v.duration).toFixed(3)})`;
  });
  el.playerStage.addEventListener('click', showPaywall);

  function startLockedPlayer({ watch = false } = {}) {
    const v = el.videoLocked;
    try { el.videoOpen.pause(); el.videoOpen.currentTime = 0; } catch (_) { /* not loaded */ }
    if (!watch || prefersReducedMotion()) {
      // The hook has been seen: hold its last frame.
      el.playerProgressBar.style.transform = 'scaleX(1)';
      v.poster = '../assets/drama/princess-cut.jpg';
      try { v.pause(); const end = () => { v.currentTime = Math.max(0, v.duration - 0.05); }; v.parentElement.classList.add('is-held'); v.style.visibility = 'hidden'; v.addEventListener('seeked', () => { v.style.visibility = ''; }, { once: true }); if (v.readyState) end(); else v.addEventListener('loadedmetadata', end, { once: true }); } catch (_) { /* poster */ }
      return;
    }
    v.style.visibility = ''; v.parentElement.classList.remove('is-held');
    root.classList.add('is-watching');
    el.playerProgressBar.style.transform = 'scaleX(0)';
    try { v.currentTime = 0; const pl = v.play(); if (pl && pl.catch) pl.catch(() => schedule(showPaywall, 900)); } catch (_) { schedule(showPaywall, 900); }
    schedule(() => { if (v.currentTime < 0.05) showPaywall(); }, 2200); // a stalled network never traps the guest
    schedule(showPaywall, 8000);
  }

  let isUnlocking = false; // the 300 credits are still leaving
  function startOpenPlayer({ fromPay = false } = {}) {
    try {
      el.videoLocked.pause();
    } catch (_) {
      // Ignore
    }

    el.playerProgressBar.style.transition = 'none';
    el.playerProgressBar.style.transform = 'scaleX(0.03)';
    void el.playerProgressBar.offsetWidth;
    el.playerProgressBar.style.transition = '';

    if (fromPay && !prefersReducedMotion()) {
      el.openDelta.style.transition = 'none';
      el.openDelta.style.opacity = '0';
      el.openDelta.style.transform = 'translate3d(0, -6px, 0)';
      el.openBalanceCount.textContent = credits.toLocaleString('en-US');

      // The balance stays where it was, then 300 leaves it.
      isUnlocking = true;
      el.playerEpStatus.textContent = COPY[lang].hudLocked;
      schedule(() => animateNumber(el.openBalanceCount, credits, balanceAfter, 740), 320);
      schedule(() => { isUnlocking = false; el.playerEpStatus.textContent = COPY[lang].hudOpen; }, 1260);
      schedule(() => {
        el.openDelta.style.transition = '';
        el.openDelta.style.opacity = '1';
        el.openDelta.style.transform = 'translate3d(0, 0, 0)';
      }, 1400); // after the flying -300 has gone

      schedule(() => {
        try {
          el.videoOpen.currentTime = 0;
          el.videoOpen.playbackRate = 0.5;
          const p = el.videoOpen.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } catch (_) {
          // Poster fallback
        }
      }, 1060);
    } else {
      el.openDelta.style.opacity = '1';
      el.openDelta.style.transform = 'none';
      el.openBalanceCount.textContent = balanceAfter.toLocaleString('en-US');

      if (!prefersReducedMotion()) {
        try {
          el.videoOpen.currentTime = 0;
          el.videoOpen.playbackRate = 0.5;
          const p = el.videoOpen.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } catch (_) {
          // Poster fallback
        }
      } else {
        try {
          el.videoOpen.pause();
          el.videoOpen.currentTime = 1.4;
        } catch (_) {
          // Ignore
        }
      }
    }
  }

  el.videoOpen.addEventListener('timeupdate', () => {
    if (currentScreen !== 'open') return;
    if (el.videoOpen.duration > 0) {
      const played = el.videoOpen.currentTime / el.videoOpen.duration;
      const ratio = 0.03 + clamp(played, 0, 1) * 0.12;
      el.playerProgressBar.style.transform = `scaleX(${ratio.toFixed(3)})`;
    }
  });

  /* ------------------------------------------------------------------------
     Screen Router
     ------------------------------------------------------------------------ */

  function setAriaPanels(activeScreen) {
    const isPlayer = activeScreen === 'tontv' || activeScreen === 'open';
    el.cardStage.setAttribute('aria-hidden', String(isPlayer));
    el.cardStage.inert = isPlayer;
    el.playerStage.setAttribute('aria-hidden', String(!isPlayer));
    el.playerStage.inert = !isPlayer;

    const panelMap = [
      [el.panelCheck, 'check'],
      [el.panelTap, 'tap'],
      [el.panelReady, 'recognised'],
      [el.panelSaved, 'saved'],
      [el.panelWallet, nextCard ? '' : 'wallet'],
      [el.panelNext, nextCard ? 'wallet' : ''],
      [el.panelUsed, 'used'],
      [el.panelInvalid, 'invalid'],
      [el.panelTontv, 'tontv'],
      [el.panelOpen, 'open'],
    ];
    panelMap.forEach(([panel, name]) => {
      const hidden = activeScreen !== name;
      panel.setAttribute('aria-hidden', String(hidden));
      panel.inert = hidden;
    });

    const showPocket = activeScreen === 'saved' || activeScreen === 'wallet' || activeScreen === 'used';
    el.walletPocket.setAttribute('aria-hidden', String(!showPocket));
    el.walletUsedStatus.setAttribute('aria-hidden', String(activeScreen !== 'used'));
    el.unknownCard.setAttribute('aria-hidden', String(activeScreen !== 'invalid'));
  }

  function focusHeadingFor(screen) {
    const heading = screen === 'wallet' && nextCard ? el.nextHeadline : SCREEN_HEADINGS[screen];
    if (!heading) return;
    requestAnimationFrame(() => {
      try {
        heading.focus({ preventScroll: true });
      } catch (_) {
        // Ignore focus failures
      }
    });
  }

  function resetInteractiveButtons() {
    isPaying = false;
    providerButtons.forEach((btn) => {
      btn.classList.remove('is-loading', 'is-pressed');
    });
    el.btnOpenEpisode.classList.remove('is-loading', 'is-pressed');
  }

  function showScreen(screen, { push = false, replace = false, moveFocus = false, fromSignIn = false, fromPay = false, initial = false, flooded = false, opened = false, next = null } = {}) {
    clearScheduled();
    const sheetFrom = root.dataset.screen === 'tontv' || root.dataset.screen === 'open' || initial ? null : motion.sheetTop();
    const tops = motion.stageTops(); const tvFrom = fromPay ? motion.tvTop() : 0;
    const pocketFrom = !flooded && (['used', 'saved'].includes(root.dataset.screen) || (root.dataset.screen === 'wallet' && root.dataset.next !== 'gift')) ? el.walletPocket.getBoundingClientRect() : null;
    motion.stop();
    root.classList.remove('is-found', 'is-watching');
    delete root.dataset.check;
    if (!flooded) motion.clearFlood();
    el.cardScene.getAnimations().forEach((a) => a.cancel());
    el.peekCharWrap.style.translate = '';
    if (fromSignIn) root.classList.add('is-tucking');
    if (!fromSignIn) resetInteractiveButtons(); // the spinner leaves with its panel

    isUnlocking = false;
    nextCard = screen === 'wallet' ? next : null;
    if (nextCard) root.dataset.next = nextCard; else delete root.dataset.next;
    currentScreen = VALID_SCREENS.includes(screen) ? screen : 'recognised';
    uiState = currentScreen === 'saved' ? 'saved' : 'ready';

    root.dataset.screen = currentScreen;
    root.dataset.state = uiState;
    delete root.dataset.face;

    setAriaPanels(currentScreen);
    applyLanguage();

    if (replace) replaceCurrentUrl();
    if (push) {
      pushScreenUrl(currentScreen, { paid: currentScreen === 'open' || currentScreen === 'wallet' });
    }

    // Stop videos when not on player screens
    if (currentScreen !== 'tontv' && currentScreen !== 'open') {
      stopPlayers();
    }

    // Configure physical card / pocket / player per screen
    if (currentScreen === 'check') {
      el.peekCharWrap.classList.remove('is-peeking');
      el.cardScene.style.transition = '';
      el.cardScene.style.transform = '';
      settleToRest();
      motion.resetEnvelope();
      if (flooded) motion.drain(360, 20);
      startCheck();
    } else if (currentScreen === 'tap') {
      el.walletPocket.classList.remove('is-seated');
      el.peekCharWrap.classList.add('is-peeking');
      el.cardScene.style.transition = '';
      el.cardScene.style.transform = '';
      settleToRest();
      if (flooded) motion.drain(360, 20);
      if (opened) playTurnOver(sheetFrom, tops); else playTapEntrance();
    } else if (currentScreen === 'recognised') {
      el.walletPocket.classList.remove('is-seated');
      el.peekCharWrap.classList.remove('is-peeking');
      el.cardScene.style.transition = '';
      el.cardScene.style.transform = '';
      settleToRest();
      landCard({ flooded, from: sheetFrom });
    } else if (currentScreen === 'saved') {
      if (fromSignIn) {
        runClosingBeat();
      } else {
        // Immediate seated still for direct URL (?screen=saved) or popstate
        snapFlatForPocket();
        el.cardScene.style.transition = '';
        el.cardScene.style.transform = 'translateY(var(--seat)) scale(0.91)';
        el.walletPocket.classList.remove('is-seated');
        motion.pose('joy');
        el.peekCharWrap.classList.add('is-peeking');
        el.walletCount.textContent = creditsNow().toLocaleString('en-US');
      }
    } else if (currentScreen === 'tontv') {
      const hook = !initial && flooded && !isCold;
      startLockedPlayer({ watch: hook });
      el.tvPal.src = '../assets/cast/tv-watch.webp';
      if (el.tvPal.decode) el.tvPal.decode().catch(() => {}); // ready before it climbs up
      if (!initial) motion.cinema(root.classList.contains('is-watching'));
    } else if (currentScreen === 'open') {
      startOpenPlayer({ fromPay });
      if (fromPay && !prefersReducedMotion()) motion.unlock(() => { el.tvPal.src = '../assets/cast/tv-love.webp'; }, tvFrom);
      else el.tvPal.src = '../assets/cast/tv-love.webp';
      if (fromPay) { /* unlock() moves it */ }
      else if (!initial) playPanelEntrance(el.panelOpen);
      if (flooded) motion.drain(520, 40);
    } else if (currentScreen === 'wallet') {
      snapFlatForPocket();
      el.cardScene.style.transition = '';
      el.cardScene.style.transform = 'translateY(var(--seat)) scale(0.91)';
      el.walletPocket.classList.remove('is-seated');
      el.peekCharWrap.classList.add('is-peeking');
      el.walletCount.textContent = walletCredits().toLocaleString('en-US');
      motion.pose('joy');
      motion.resetEnvelope(); // the first envelope is still held below the screen
      if (nextCard) { if (!initial) motion[nextCard === 'gift' ? 'wrap' : 'topUp']({ had: walletCredits() - credits, seated: pocketFrom, count: (a, b) => animateNumber(el.walletCount, a, b, 700) }); }
      else if (!initial) motion.wallet(flooded ? {} : { from: sheetFrom, seated: pocketFrom });
    } else if (currentScreen === 'used') {
      snapFlatForPocket();
      el.cardScene.style.transition = '';
      el.cardScene.style.transform = 'translateY(var(--seat)) scale(0.91)';
      el.walletPocket.classList.remove('is-seated');
      el.peekCharWrap.classList.remove('is-peeking');
      if (flooded) motion.clearFlood();
      if (!initial) { motion.glideSheet(sheetFrom); playPanelEntrance(el.panelUsed); }
    } else if (currentScreen === 'invalid') {
      el.walletPocket.classList.remove('is-seated');
      el.peekCharWrap.classList.remove('is-peeking');
      if (!initial) { motion.glideSheet(sheetFrom); playPanelEntrance(el.panelInvalid); }
    }

    if (moveFocus) {
      focusHeadingFor(currentScreen);
    }
  }

  /* ------------------------------------------------------------------------
     Sign-In & Closing Beat (Approved Direction A choreography)
     ------------------------------------------------------------------------ */

  function runClosingBeat() {
    // Flatten card tilt cleanly
    spring.dragging = false;
    spring.targetRx = 0;
    spring.targetRy = 0;
    spring.targetScale = 1;
    wakeSpring();

    el.cardScene.style.transition = '';
    el.cardScene.style.transform = 'translateY(var(--seat)) scale(0.91)';
    el.peekCharWrap.classList.add('is-peeking');
    el.walletCount.textContent = credits.toLocaleString('en-US');
    motion.pose('joy');
    if (prefersReducedMotion()) {
      root.classList.remove('is-tucking');
      resetInteractiveButtons();
      applyLanguage();
      return;
    }
    motion.tuck({ from: el.heroCount });
    schedule(() => { root.classList.remove('is-tucking'); resetInteractiveButtons(); applyLanguage(); }, 1800);
  }

  function startSignIn(button) {
    if (currentScreen !== 'recognised' || uiState !== 'ready') return;
    clearScheduled();

    uiState = 'signing';
    el.heroCount.textContent = credits.toLocaleString('en-US');
    root.dataset.state = 'signing';

    button.classList.add('is-pressed');
    schedule(() => {
      button.classList.remove('is-pressed');
      button.classList.add('is-loading');
      button.querySelector('.btn-label').textContent = COPY[lang].signing;
    }, 110);

    const signDelay = prefersReducedMotion() ? 260 : 620;
    schedule(() => {
      if (!registerCard()) {
        showScreen('invalid', { push: true, moveFocus: true });
        return;
      }
      motion.sheetAway(() => showScreen('saved', { replace: true, moveFocus: true, fromSignIn: true }));
    }, signDelay);
  }

  function replayFromSaved() {
    motion.again(el.btnReplay, () => { gift.resetCard(serial); showScreen('recognised', { push: true, moveFocus: true, flooded: true }); });
  }

  /* ------------------------------------------------------------------------
     Episode Unlock Payment Beat
     ------------------------------------------------------------------------ */

  function startEpisodePayment() {
    if (currentScreen !== 'tontv' || isPaying) return;
    clearScheduled();
    isPaying = true;

    el.btnOpenEpisode.classList.add('is-pressed');
    schedule(() => {
      el.btnOpenEpisode.classList.remove('is-pressed');
      el.btnOpenEpisode.classList.add('is-loading');
      el.labelOpenEpisode.textContent = COPY[lang].paying;
    }, 100);

    const payDelay = prefersReducedMotion() ? 180 : 440;
    schedule(() => {
      if (!payEpisode()) {
        showScreen('invalid', { push: true, moveFocus: true });
        return;
      }
      showScreen('open', { replace: true, moveFocus: true, fromPay: true });
    }, payDelay);
  }

  /* ------------------------------------------------------------------------
     Wire Controls, History Popstate & Boot
     ------------------------------------------------------------------------ */

  /* A card in hand: the page's camera reads the QR under the real silver panel. */
  const cam = { el: document.getElementById('cam'), video: document.getElementById('cam-video'), say: document.getElementById('cam-say'), stream: null, timer: 0 };
  const loadJsQr = () => window.jsQR ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = '../core/jsqr.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
  function closeCamera() {
    cam.el.hidden = true; root.classList.remove('is-camera'); // gone first, so no frame shows the page through an empty camera
    clearInterval(cam.timer); cam.timer = 0;
    if (cam.stream) cam.stream.getTracks().forEach((tr) => tr.stop()); cam.stream = null;
    cam.video.srcObject = null;
  }
  // What a printed QR holds: .../r#<26-character code>. Its hash names the card.
  function cardOfQr(text) {
    const m = /\/r\/?#([0-9A-Za-z]{20,32})\s*$/.exec(text || ''); if (!m) return null;
    const code = m[1].toUpperCase(); const card = window.PILOT_CARDS && window.sha256 ? window.PILOT_CARDS[window.sha256(code).slice(0, 16)] : null;
    return card ? { code, card } : null;
  }
  function onQr(text) {
    const hit = cardOfQr(text);
    if (!hit) { cam.say.textContent = COPY[lang].camWrong; return; }
    closeCamera();
    if (hit.card.split('-')[3] !== String(usd).padStart(4, '0')) { window.location.href = `../r/#${hit.code}`; return; } // a card of another value
    // The QR names the card: from here on it is this card, with no second check.
    qrOk = true;
    if (hit.card !== shownSerial) {
      shownSerial = hit.card;
      const KEY = `scenedeal-gift-demo-scanned-${usd}`;
      try { if (localStorage.getItem(KEY) !== shownSerial) gift.resetCard(serial); localStorage.setItem(KEY, shownSerial); } catch (_) { /* private browsing */ }
      el.cardBackNo.textContent = shownSerial; updateSerialPlate();
      const u = new URL(window.location.href); u.searchParams.set('card', shownSerial); u.searchParams.delete('chip'); window.history.replaceState(window.history.state, '', u);
    }
    if (root.dataset.face) { delete root.dataset.face; scratch.reset(); }
    clearScheduled(); el.cardScene.getAnimations().forEach((a) => a.cancel());
    el.btnTapContinue.disabled = true; holdCardFlat();
    if (scratch.isDone && scratch.isDone()) scanRevealedQr(); else scratch.finish();
  }
  async function openCamera() {
    const t = COPY[lang];
    cam.say.textContent = t.camSay; cam.el.hidden = false; root.classList.add('is-camera');
    try {
      const [stream] = await Promise.all([navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }), loadJsQr()]);
      if (cam.el.hidden) { stream.getTracks().forEach((tr) => tr.stop()); return; }
      cam.stream = stream; cam.video.srcObject = stream; await cam.video.play().catch(() => {});
      const c = document.createElement('canvas'); const g = c.getContext('2d', { willReadFrequently: true });
      cam.timer = setInterval(() => {
        const v = cam.video; if (!v.videoWidth) return;
        const k = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight)); c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
        g.drawImage(v, 0, 0, c.width, c.height);
        const r = window.jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: 'dontInvert' });
        if (r && r.data) onQr(r.data);
      }, 160);
    } catch (_) { cam.say.textContent = t.camDenied; }
  }
  document.getElementById('btn-tap-camera').hidden = !realCard;
  document.getElementById('btn-tap-camera').addEventListener('click', openCamera);
  document.getElementById('cam-close').addEventListener('click', closeCamera);

  el.btnTapContinue.addEventListener('click', () => {
    if (root.dataset.face) { delete root.dataset.face; scratch.reset(); motion.peekNervous(); }
    clearScheduled();
    el.cardScene.getAnimations().forEach((a) => a.cancel());
    el.btnTapContinue.disabled = true;
    holdCardFlat();
    if (prefersReducedMotion()) scratch.finish();
    else scratch.auto();
  });

  providerButtons.forEach((btn) => {
    btn.addEventListener('click', () => startSignIn(btn));
  });

  el.btnWatchTontv.addEventListener('click', () => {
    motion.dim(el.btnWatchTontv, () => showScreen(hasPaid() ? 'open' : 'tontv', { push: true, moveFocus: true, flooded: true }));
  });

  el.btnReplay.addEventListener('click', replayFromSaved);

  el.btnOpenEpisode.addEventListener('click', startEpisodePayment);

  el.btnSeeWallet.addEventListener('click', () => {
    motion.home(el.btnSeeWallet, () => showScreen('wallet', { push: true, moveFocus: true, flooded: true }));
  });

  el.btnWalletRestart.addEventListener('click', () => {
    const embedded = root.classList.contains('is-embedded');
    if (!embedded && !scannedCard) { gift.resetCard(serial); goHome(); return; } // the next guest starts at the first page
    motion.again(el.btnWalletRestart, () => { gift.resetCard(serial); showScreen(embedded ? 'tap' : 'check', { push: true, moveFocus: true, flooded: true }); });
  });

  // The next card: for someone, or one more for me.
  const goNext = (next) => motion.stageAway(next, () => showScreen('wallet', { push: true, moveFocus: true, next }));
  el.btnNextGift.addEventListener('click', () => goNext('gift'));
  el.btnNextMe.addEventListener('click', () => goNext('me'));
  el.btnNextOther.addEventListener('click', () => goNext(nextCard === 'gift' ? 'me' : 'gift'));

  el.btnUsedWallet.addEventListener('click', () => {
    showScreen('wallet', { push: true, moveFocus: true });
  });

  el.btnInvalidRescan.addEventListener('click', () => {
    motion.again(el.btnInvalidRescan, () => showScreen('tap', { push: true, moveFocus: true, flooded: true }));
  });

  document.querySelector('.topbar-brand').addEventListener('click', (e) => { e.preventDefault(); if (!root.classList.contains('is-embedded')) goHome(); });

  el.langToggle.addEventListener('click', () => {
    lang = lang === 'ko' ? 'en' : 'ko';
    applyLanguage();
    replaceCurrentUrl();
  });

  window.addEventListener('popstate', () => {
    showScreen(parseScreenFromLocation(), { replace: true, moveFocus: true, next: parseNext() }); // the language stays as the guest last chose it
  });

  // Scanning a card that is already in a wallet.
  if (currentScreen === 'recognised' && isRegistered()) currentScreen = 'used';

  root.classList.toggle('is-embedded', window.parent !== window);
  applyDenomination();
  // The show starts when what this screen shows first is ready, or after a third of a second:
  // a late card fades into its place instead of holding the whole stage back.
  const onPlayer = currentScreen === 'tontv' || currentScreen === 'open';
  const ready = (onPlayer || currentScreen === 'tap' ? [] : [el.cardArt, ...el.poseImages.slice(0, 3)]).map((im) => (im.decode ? im.decode().catch(() => {}) : null));
  if (!onPlayer && document.fonts && document.fonts.load) ready.push(document.fonts.load('25px Jua', '이걸로').catch(() => {}));
  if (document.fonts && document.fonts.load) document.fonts.load('40px "Archivo Black"', '10,000').catch(() => {}); // the wallet number never changes its face in view
  Promise.race([Promise.all(ready), new Promise((r) => setTimeout(r, 340))]).then(() => {
    if (!el.cardArt.complete) { el.cardArt.style.opacity = '0'; el.cardArt.decode().catch(() => {}).then(() => { el.cardArt.style.opacity = ''; el.cardArt.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' }); }); }
    root.classList.remove('is-booting');
    showScreen(currentScreen, { push: false, moveFocus: false, initial: true, next: nextCard });
    renderCardPose();
  });
})();
