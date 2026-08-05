(() => {
  'use strict';

  const $ = (selector) => document.querySelector(selector);
  const screens = [...document.querySelectorAll('.screen')];
  const textEl = $('#text');
  const speakerEl = $('#speaker');
  const mark = $('#next');
  const character = $('#character img');
  const ring = $('#ring');
  const itemReveal = $('#itemReveal');
  const revealRing = $('#revealRing');
  const placementRing = $('#placementRing');

  const initialState = { money: 120000, collateral: 0, collateralQuota: 1000000, loanPaid: 0, trust: 50, asked: false, choice: null, item: '미처리', pledgeStatus: 'none' };
  let state = { ...initialState };
  let lines = [];
  let lineIndex = 0;
  let typing = false;
  let timer = null;
  let currentText = '';
  let afterDialogue = null;
  let inspectReturn = 'shop';
  let revealTimers = [];
  let inputLocked = false;
  let revealRunning = false;
  let decisionActive = false;
  let ringDragStart = 0;
  let ringDragDelta = 0;
  let openingActive = false;
  let openingFinishing = false;
  let openingTimers = [];
  let audioContext = null;
  let newsIndex = 0;
  let newsTransitioning = false;
  let goalCelebrated = false;
  let inspectionStage = 0;

  const OPENING_STAGE = Object.freeze({ NEWS: 'NEWS', CUSTOMER_ENTER: 'CUSTOMER_ENTER', PLAYING: 'PLAYING', DEPARTURE: 'DEPARTURE', BILL: 'BILL', MONOLOGUE: 'MONOLOGUE', ENDING: 'ENDING' });
  let openingStage = OPENING_STAGE.PLAYING;

  const newsItems = [
    { category: '사회', title: '실종 아동 수색 계속', body: '어젯밤 9시 무렵부터 실종된 여덟 살 아동 민서에 대한 수색이 계속되고 있습니다. 경찰은 시민들의 제보를 요청했습니다.' },
    { category: '생활', title: '밤사이 강한 비', body: '오늘 밤 늦게까지 많은 비가 이어질 전망입니다. 시민들은 귀가길 안전에 유의하시기 바랍니다.' }
  ];

  const openingAudio = Object.fromEntries(Object.entries({
    rain: 'assets/audio/rain.mp3',
    tvStatic: 'assets/audio/tv-static.mp3',
    fluorescent: 'assets/audio/fluorescent-flicker.mp3',
    paperSlide: 'assets/audio/paper-slide.mp3',
    paperDrop: 'assets/audio/paper-drop.mp3',
    doorBell: 'assets/audio/door-bell.mp3'
  }).map(([name, source]) => {
    const audio = new Audio(source);
    audio.preload = 'auto';
    return [name, audio];
  }));

  const openingMonologue = [
    { speaker: '나', text: '...백만 원.', pose: 'idle' },
    { speaker: '나', text: '오늘 안에 마련해야 한다.', pose: 'idle' },
    { speaker: '', text: '……', pose: 'idle', wait: 900 },
    { speaker: '나', text: '이제부터가 시작이군.', pose: 'idle' }
  ];

  const intro = [
    { speaker: '여인', text: '...아직 영업하시나요?', pose: 'anxious' },
    { speaker: '주인', text: '무슨 물건입니까?', pose: 'idle' },
    { speaker: '여인', text: '반지 하나를 맡기고 싶어요.', pose: 'anxious' },
    { speaker: '여인', text: '많이는 필요하지 않아요.', pose: 'idle' },
    { speaker: '여인', text: '오늘 밤에 쓸 현금만 있으면 돼요.', pose: 'anxious' },
    { speaker: '여인', text: '비싼 물건이 아니라는 건 알아요.', pose: 'idle' },
    { speaker: '여인', text: '그래도 지금 제게 남은 건 이것뿐이에요.', pose: 'anxious' },
    { speaker: '여인', text: '팔려는 게 아니에요.', pose: 'idle' },
    { speaker: '여인', text: '며칠 안에 반드시 찾으러 올게요.', pose: 'anxious' }
  ];

  const askLines = [
    { speaker: '주인', text: '왜 오늘 밤 안에 필요합니까?', pose: 'idle' },
    { speaker: '', text: '……', pose: 'anxious', wait: 900 },
    { speaker: '여인', text: '...꼭 가봐야 할 곳이 있어요.', pose: 'anxious' },
    { speaker: '여인', text: '그것만 말씀드릴게요.', pose: 'idle' }
  ];

  const outcomes = {
    trade: {
      dialogue: [
        { speaker: '주인', text: '담보 평가액은 팔만 원입니다. 기한 안에 갚으면 반지는 돌려드립니다.', pose: 'idle' },
        { speaker: '여인', text: '...감사합니다.', pose: 'anxious' },
        { speaker: '여인', text: '며칠 안에 꼭 돌아올게요.', pose: 'idle' }
      ],
      title: '담보를 받았습니다', text: '기한 내 상환하면 반지를 돌려주는 조건으로 접수했습니다.', money: -35000, collateral: 80000, loan: 35000, trust: 0,
      item: '접수 완료', pledgeStatus: 'active'
    },
    refuse: {
      dialogue: [
        { speaker: '주인', text: '이 반지는 담보로 받을 수 없습니다.', pose: 'idle' },
        { speaker: '여인', text: '...그렇군요.', pose: 'anxious' },
        { speaker: '여인', text: '알겠습니다.', pose: 'idle' }
      ],
      title: '담보를 거절했습니다', text: '반지는 여성에게 돌려주었습니다.', money: 0, trust: 0,
      collateral: 0, loan: 0, item: '거래 거절', pledgeStatus: 'none'
    },
    report: {
      dialogue: [
        { speaker: '주인', text: '거래 전에 경찰에 물건을 확인하겠습니다.', pose: 'idle' },
        { speaker: '여인', text: '...그렇군요.', pose: 'anxious' },
        { speaker: '여인', text: '알겠습니다.', pose: 'idle' }
      ],
      title: '확인을 요청했습니다', text: '거래를 보류하고 경찰에 물건 확인을 요청했습니다.', money: 0, trust: 0,
      collateral: 0, loan: 0, item: '확인 대기', pledgeStatus: 'review'
    }
  };

  function show(id) {
    screens.forEach((screen) => screen.classList.toggle('active', screen.id === id));
  }

  function won(value) {
    return `₩${Math.abs(value).toLocaleString('ko-KR')}`;
  }

  function updateStatus() {
    $('#cashStatus').textContent = won(state.money);
    $('#collateralStatus').textContent = won(state.collateral);
    const trustStatus = $('#trustStatus');
    if (trustStatus) trustStatus.textContent = state.trust;
    $('#goalProgress').textContent = `${won(state.collateral)} / ${won(state.collateralQuota)}`;
    $('#goalBar').style.width = `${Math.min(100, state.collateral / state.collateralQuota * 100)}%`;
    if (state.collateral >= state.collateralQuota && !goalCelebrated) {
      goalCelebrated = true;
      $('#dailyGoal').classList.add('goal-complete');
      playOpeningSfx('bell');
      window.setTimeout(() => $('#dailyGoal').classList.remove('goal-complete'), 900);
    }
  }

  function addOpeningTimer(callback, delay) {
    const id = window.setTimeout(callback, delay);
    openingTimers.push(id);
    return id;
  }

  function clearOpeningTimers() {
    openingTimers.forEach((id) => window.clearTimeout(id));
    openingTimers = [];
  }

  function getAudioContext() {
    if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)();
    if (audioContext.state === 'suspended') audioContext.resume();
    return audioContext;
  }

  function playOpeningSfx(type) {
    try {
      const context = getAudioContext();
      const now = context.currentTime;
      if (type === 'slide' || type === 'static') {
        const buffer = context.createBuffer(1, Math.floor(context.sampleRate * .42), context.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
        const source = context.createBufferSource();
        const filter = context.createBiquadFilter();
        const gain = context.createGain();
        filter.type = type === 'static' ? 'highpass' : 'lowpass'; filter.frequency.value = type === 'static' ? 1700 : 850;
        gain.gain.setValueAtTime(type === 'static' ? .014 : .022, now); gain.gain.exponentialRampToValueAtTime(.001, now + .42);
        source.buffer = buffer; source.connect(filter).connect(gain).connect(context.destination); source.start(now);
      } else if (type === 'thud') {
        const oscillator = context.createOscillator(); const gain = context.createGain();
        oscillator.type = 'sine'; oscillator.frequency.setValueAtTime(105, now); oscillator.frequency.exponentialRampToValueAtTime(62, now + .14);
        gain.gain.setValueAtTime(.045, now); gain.gain.exponentialRampToValueAtTime(.001, now + .16);
        oscillator.connect(gain).connect(context.destination); oscillator.start(now); oscillator.stop(now + .17);
      } else if (type === 'bell') {
        [740, 1110].forEach((frequency, index) => {
          const oscillator = context.createOscillator(); const gain = context.createGain();
          oscillator.type = 'sine'; oscillator.frequency.value = frequency;
          gain.gain.setValueAtTime(index ? .018 : .028, now); gain.gain.exponentialRampToValueAtTime(.001, now + 1.15);
          oscillator.connect(gain).connect(context.destination); oscillator.start(now); oscillator.stop(now + 1.2);
        });
      }
    } catch (_) { /* The visual sequence remains playable when audio is unavailable. */ }
  }

  function playOpeningAudio(name, { loop = false, volume = .12, fallback = null } = {}) {
    const audio = openingAudio[name];
    if (!audio) { if (fallback) fallback(); return; }
    audio.loop = loop;
    audio.volume = volume;
    audio.currentTime = 0;
    const promise = audio.play();
    if (promise) promise.catch(() => { if (fallback) fallback(); });
  }

  function stopOpeningAudio(name) {
    const audio = openingAudio[name];
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;
  }

  function stopOpeningOneShots() {
    ['tvStatic', 'fluorescent', 'paperSlide', 'paperDrop', 'doorBell'].forEach(stopOpeningAudio);
  }

  function setPose(pose) {
    character.src = `assets/characters/mother/${pose}.png`;
    character.alt = `${pose} 표정의 손님`;
  }

  function punctuationDelay(char) {
    if (char === '…') return 240;
    if ('?!？！'.includes(char)) return 320;
    if ('.。'.includes(char)) return 180;
    return 38;
  }

  function typeText(value) {
    clearTimeout(timer);
    currentText = value;
    textEl.textContent = '';
    typing = true;
    mark.hidden = true;
    let cursor = 0;
    const tick = () => {
      if (!typing) return;
      textEl.textContent += value[cursor++];
      if (cursor < value.length) timer = setTimeout(tick, punctuationDelay(value[cursor - 1]));
      else { typing = false; mark.hidden = false; }
    };
    if (value) tick();
    else { typing = false; mark.hidden = false; }
  }

  function renderLine() {
    const line = lines[lineIndex];
    if (!line) {
      const callback = afterDialogue;
      afterDialogue = null;
      if (callback) callback();
      return;
    }
    speakerEl.textContent = line.speaker || '침묵';
    setPose(line.pose || 'idle');
    /* The item remains concealed until the signature reveal after the conversation. */
    if (line.wait) {
      currentText = line.text;
      textEl.textContent = '';
      mark.hidden = true;
      typing = true;
      timer = setTimeout(() => typeText(line.text), line.wait);
    } else typeText(line.text);
  }

  function beginDialogue(sequence, callback) {
    lines = sequence;
    lineIndex = 0;
    afterDialogue = callback;
    renderLine();
  }

  function advanceDialogue() {
    if (inputLocked) return;
    if (typing) {
      clearTimeout(timer);
      typing = false;
      textEl.textContent = currentText;
      mark.hidden = false;
      return;
    }
    lineIndex += 1;
    renderLine();
  }

  function openChoices() {
    activateWorkbenchDecision();
    $('#choiceHint').textContent = state.asked
      ? '여성은 꼭 가봐야 할 곳이 있다고만 답했습니다. 확인된 사실만으로 판단하세요.'
      : '기한 안에 돈을 갚으면 돌려주는 담보 거래입니다. 확인된 사실만으로 판단하세요.';
  }

  function showItemBriefing() {
    inspectReturn = 'workbench';
    show('inspect');
  }

  function setInspectionStage(stage) {
    inspectionStage = Math.max(inspectionStage, stage);
    document.body.classList.toggle('inspection-exterior', inspectionStage >= 1);
    document.body.classList.toggle('inspection-inscription', inspectionStage >= 2);
    document.body.classList.toggle('inspection-value', inspectionStage >= 3);

    if (inspectionStage >= 1) {
      $('#inspectionTitle').textContent = '소형 금반지';
      $('#exteriorFinding').classList.remove('hidden');
      $('#inspectExterior').disabled = true;
      $('#inspectInscription').disabled = false;
      $('#recordName').textContent = '소형 금반지';
      $('#recordCondition').textContent = '사용감 있음';
      $('#recordNote').textContent = '외형 조사를 완료했습니다.';
    }
    if (inspectionStage >= 2) {
      $('#inscriptionFinding').classList.remove('hidden');
      $('#inspectInscription').disabled = true;
      $('#inspectValue').disabled = false;
      $('#recordInscriptionRow').classList.remove('hidden');
      $('#recordInscription').textContent = '민서';
      $('#recordNote').textContent = '안쪽에 작은 글씨가 새겨져 있다.';
    }
    if (inspectionStage >= 3) {
      $('#valueFinding').classList.remove('hidden');
      $('#inspectValue').disabled = true;
      $('#askItem').disabled = state.asked;
      $('#recordValue').textContent = '₩80,000';
      $('#recordNote').textContent = '금 함량과 중량이 낮다.';
    }
  }

  function resetInspection() {
    inspectionStage = 0;
    document.body.classList.remove('inspection-exterior', 'inspection-inscription', 'inspection-value');
    $('#inspectionTitle').textContent = '미감정 물품';
    $('#exteriorFinding').classList.add('hidden');
    $('#inscriptionFinding').classList.add('hidden');
    $('#valueFinding').classList.add('hidden');
    $('#inspectExterior').disabled = false;
    $('#inspectInscription').disabled = true;
    $('#inspectValue').disabled = true;
    $('#recordName').textContent = '—';
    $('#recordCondition').textContent = '미감정';
    $('#recordValue').textContent = '—';
    $('#recordInscription').textContent = '—';
    $('#recordInscriptionRow').classList.add('hidden');
    $('#recordNote').textContent = '물건을 조사하세요.';
    $('#askItem').disabled = true;
  }

  function renderNewsItem() {
    const item = newsItems[newsIndex];
    if (!item || openingStage !== OPENING_STAGE.NEWS) return;
    $('#newsCategory').textContent = `[${item.category}]`;
    $('#newsTitle').textContent = item.title;
    $('#newsBody').textContent = item.body;
    $('#newsProgress').textContent = `${newsIndex + 1} / ${newsItems.length}`;
    $('#openingTv').dataset.relatedEvent = item.relatedEvent;
    newsTransitioning = false;
    addOpeningTimer(advanceNews, 2800);
  }

  function startNews() {
    if (!openingActive || openingStage !== OPENING_STAGE.NEWS) return;
    newsIndex = 0;
    newsTransitioning = true;
    $('#openingTv').className = 'opening-tv tv-starting';
    playOpeningAudio('tvStatic', { loop: true, volume: .035, fallback: () => playOpeningSfx('static') });
    addOpeningTimer(() => {
      $('#openingTv').classList.remove('tv-starting');
      newsTransitioning = false;
      renderNewsItem();
    }, 620);
  }

  function advanceNews() {
    if (!openingActive || openingStage !== OPENING_STAGE.NEWS || newsTransitioning) return;
    newsTransitioning = true;
    clearOpeningTimers();
    const tv = $('#openingTv');
    tv.classList.add('news-static');
    playOpeningSfx('static');
    addOpeningTimer(() => {
      tv.classList.remove('news-static');
      newsIndex += 1;
      if (newsIndex < newsItems.length) {
        renderNewsItem();
      } else {
        tv.classList.add('tv-off');
        addOpeningTimer(beginCustomerArrival, 700);
      }
    }, 180);
  }

  function startBillSequence() {
    if (!openingActive || openingStage !== OPENING_STAGE.DEPARTURE) return;
    clearOpeningTimers();
    stopOpeningAudio('tvStatic');
    openingStage = OPENING_STAGE.BILL;
    $('#openingTv').className = 'opening-tv hidden';
    addOpeningTimer(() => {
      const bill = $('#utilityBill');
      bill.className = 'utility-bill is-arriving';
      playOpeningAudio('paperSlide', { volume: .12, fallback: () => playOpeningSfx('slide') });
    }, 250);
    addOpeningTimer(() => {
      const bill = $('#utilityBill');
      bill.className = 'utility-bill is-landed';
      playOpeningAudio('paperDrop', { volume: .16, fallback: () => playOpeningSfx('thud') });
    }, 1150);
  }

  function startFirstCustomer() {
    clearOpeningTimers();
    openingActive = false;
    openingFinishing = false;
    openingStage = OPENING_STAGE.PLAYING;
    newsTransitioning = false;
    document.body.classList.remove('opening-active', 'opening-monologue', 'customer-arriving');
    $('#skipOpening').classList.add('hidden');
    $('#utilityBill').className = 'utility-bill hidden';
    $('#billModal').classList.add('hidden');
    $('#openingTv').className = 'opening-tv hidden';
    $('#openingCurtain').className = 'opening-curtain hidden';
    $('#fluorescentFlash').classList.remove('is-flickering');
    stopOpeningOneShots();
    const beforeItemReveal = intro.slice(0, 3);
    const afterItemReveal = intro.slice(3);
    beginDialogue(beforeItemReveal, () => {
      revealItem(() => beginDialogue(afterItemReveal, showItemBriefing));
    });
  }

  function beginCustomerArrival() {
    if (openingFinishing) return;
    openingFinishing = true;
    clearOpeningTimers();
    clearTimeout(timer);
    typing = false;
    $('#openingTv').className = 'opening-tv hidden';
    openingStage = OPENING_STAGE.CUSTOMER_ENTER;
    playOpeningAudio('doorBell', { volume: .16, fallback: () => playOpeningSfx('bell') });
    document.body.classList.add('customer-arriving');
    addOpeningTimer(() => {
      startFirstCustomer();
    }, 1400);
  }

  function finishOpening() {
    beginCustomerArrival();
  }

  function beginOpeningMonologue() {
    if (!openingActive || openingStage !== OPENING_STAGE.BILL) return;
    openingStage = OPENING_STAGE.MONOLOGUE;
    $('#billModal').classList.add('hidden');
    $('#utilityBill').className = 'utility-bill hidden';
    document.body.classList.add('opening-monologue');
    beginDialogue(openingMonologue, finishPrologue);
  }

  function finishPrologue() {
    openingStage = OPENING_STAGE.ENDING;
    inputLocked = true;
    clearOpeningTimers();
    const curtain = $('#openingCurtain');
    curtain.className = 'opening-curtain';
    document.body.classList.add('prologue-ending');
    addOpeningTimer(() => {
      show('end');
      document.body.classList.remove('opening-active', 'opening-monologue', 'prologue-ending');
      inputLocked = false;
    }, 1600);
  }

  function beginCustomerDeparture() {
    show('shop');
    openingActive = true;
    openingStage = OPENING_STAGE.DEPARTURE;
    inputLocked = true;
    textEl.textContent = '';
    speakerEl.textContent = '';
    mark.hidden = true;
    document.body.classList.add('customer-leaving');
    if (state.choice === 'trade') ring.classList.remove('hidden');
    else ring.classList.add('hidden');
    addOpeningTimer(() => {
      $('#character').classList.add('has-left');
    }, 350);
    addOpeningTimer(() => {
      inputLocked = false;
      startBillSequence();
    }, 1800);
  }

  function beginOpening() {
    clearOpeningTimers();
    state = { ...initialState };
    openingActive = true;
    openingFinishing = false;
    openingStage = OPENING_STAGE.NEWS;
    goalCelebrated = false;
    ring.classList.add('hidden');
    deactivateWorkbenchDecision();
    updateStatus();
    show('shop');
    textEl.textContent = '';
    speakerEl.textContent = '';
    $('#dailyGoal').classList.add('hidden');
    $('#skipOpening').classList.remove('hidden');
    $('#billModal').classList.add('hidden');
    $('#utilityBill').className = 'utility-bill hidden';
    $('#openingTv').className = 'opening-tv hidden';
    const curtain = $('#openingCurtain');
    curtain.className = 'opening-curtain';
    $('#fluorescentFlash').classList.remove('is-flickering');
    document.body.classList.add('opening-active');
    document.body.classList.remove('opening-monologue', 'customer-arriving', 'customer-leaving', 'prologue-ending');
    $('#character').classList.remove('has-left');
    resetInspection();
    try { getAudioContext(); } catch (_) { /* Audio is optional. */ }
    playOpeningAudio('rain', { loop: true, volume: .055 });
    addOpeningTimer(() => curtain.classList.add('is-revealing'), 40);
    addOpeningTimer(() => {
      $('#fluorescentFlash').classList.add('is-flickering');
      playOpeningAudio('fluorescent', { volume: .08 });
    }, 1550);
    addOpeningTimer(startNews, 2400);
  }

  function activateWorkbenchDecision() {
    decisionActive = true;
    document.body.classList.add('workbench-decision');
    show('shop');
    setPose('idle');
  }

  function deactivateWorkbenchDecision() {
    decisionActive = false;
    document.body.classList.remove('workbench-decision');
    ring.classList.remove('is-dragging');
    ring.style.setProperty('--ring-drag-y', '0px');
  }

  function revealItem(callback) {
    if (revealRunning) return;
    revealRunning = true;
    inputLocked = true;
    document.body.classList.add('item-cinematic-lock');
    revealTimers.forEach(clearTimeout);
    revealTimers = [];
    ring.classList.add('hidden');
    itemReveal.className = 'item-reveal is-active';

    const npcBox = $('#character').getBoundingClientRect();
    const counterBox = $('#counter').getBoundingClientRect();
    const viewportCenterX = window.innerWidth / 2;
    const viewportCenterY = window.innerHeight / 2;
    const startX = npcBox.left + npcBox.width * .54 - viewportCenterX;
    const startY = npcBox.top + npcBox.height * .72 - viewportCenterY;
    const deskX = counterBox.left + counterBox.width * .5 - viewportCenterX;
    const deskY = counterBox.top + Math.min(54, counterBox.height * .24) - viewportCenterY;
    const curveX = startX + (deskX - startX) * .56;
    const curveY = startY + (deskY - startY) * .52 - 4;
    const revealSize = revealRing.getBoundingClientRect().width || 380;
    const placementSize = placementRing.getBoundingClientRect().width || 145;
    [placementRing, revealRing].forEach((element) => {
      element.style.setProperty('--desk-x', `${deskX}px`);
      element.style.setProperty('--desk-y', `${deskY}px`);
    });
    placementRing.style.setProperty('--start-x', `${startX}px`);
    placementRing.style.setProperty('--start-y', `${startY}px`);
    placementRing.style.setProperty('--curve-x', `${curveX}px`);
    placementRing.style.setProperty('--curve-y', `${curveY}px`);
    revealRing.style.setProperty('--desk-scale', Math.min(placementSize / revealSize, .45).toFixed(3));

    revealTimers.push(setTimeout(() => {
      $('#character').classList.add('is-presenting');
    }, 600));

    revealTimers.push(setTimeout(() => {
      itemReveal.classList.add('is-placing');
    }, 800));

    revealTimers.push(setTimeout(() => {
      $('#character').classList.remove('is-presenting');
      itemReveal.classList.remove('is-placing');
      itemReveal.classList.add('is-landing');
    }, 2050));

    revealTimers.push(setTimeout(() => {
      itemReveal.classList.remove('is-landing');
      itemReveal.classList.add('is-on-desk');
    }, 2400));

    revealTimers.push(setTimeout(() => {
      itemReveal.classList.remove('is-on-desk');
      itemReveal.classList.add('is-dimmed', 'is-focusing');
    }, 3200));

    revealTimers.push(setTimeout(() => {
      itemReveal.classList.remove('is-focusing');
      const source = revealRing.getBoundingClientRect();
      const target = ring.getBoundingClientRect();
      const moveX = target.left + target.width / 2 - (source.left + source.width / 2);
      const moveY = target.top + target.height / 2 - (source.top + source.height / 2);
      const slotScale = Math.min(target.width / source.width, target.height / source.height);
      revealRing.style.setProperty('--move-x', `${moveX}px`);
      revealRing.style.setProperty('--move-y', `${moveY}px`);
      revealRing.style.setProperty('--slot-scale', slotScale.toFixed(3));
      itemReveal.classList.add('is-moving');
    }, 4000));

    revealTimers.push(setTimeout(() => {
      ring.classList.remove('hidden');
      itemReveal.className = 'item-reveal';
      document.body.classList.remove('item-cinematic-lock');
      inputLocked = false;
      revealRunning = false;
      callback();
    }, 4500));
  }

  function choose(key) {
    if (!decisionActive && key !== state.choice) return;
    deactivateWorkbenchDecision();
    const outcome = outcomes[key];
    state.choice = key;
    state.money += outcome.money;
    state.collateral += outcome.collateral;
    state.loanPaid += outcome.loan;
    state.trust += outcome.trust + (state.asked ? 2 : 0);
    state.item = outcome.item;
    state.pledgeStatus = outcome.pledgeStatus;
    updateStatus();
    show('shop');
    beginDialogue(outcome.dialogue, () => showResult(outcome));
  }

  function showResult(outcome) {
    $('#resultTitle').textContent = outcome.title;
    $('#resultText').textContent = outcome.text;
    $('#moneyChange').textContent = outcome.money ? `− ${won(outcome.money)}` : '변화 없음';
    $('#collateralChange').textContent = won(80000);
    const trustChange = $('#trustChange');
    if (trustChange) trustChange.textContent = `${outcome.trust + (state.asked ? 2 : 0) >= 0 ? '+' : ''}${outcome.trust + (state.asked ? 2 : 0)}`;
    $('#itemResult').textContent = outcome.item;
    show('result');
  }

  function showNewspaper() {
    const outcome = outcomes[state.choice];
    $('#headline').textContent = outcome.headline;
    $('#article').textContent = outcome.article;
    show('news');
  }

  function showSettlement() {
    $('#settleMoney').textContent = state.loanPaid ? `− ${won(state.loanPaid)}` : '₩0';
    $('#finalMoney').textContent = won(state.money);
    $('#settleCollateral').textContent = `${won(state.collateral)} / ${won(state.collateralQuota)}`;
    $('#quotaResult').textContent = state.collateral >= state.collateralQuota ? '달성' : `미달성 · ${won(state.collateralQuota - state.collateral)} 부족`;
    const finalTrust = $('#finalTrust');
    if (finalTrust) finalTrust.textContent = `${state.trust} (${state.trust - initialState.trust >= 0 ? '+' : ''}${state.trust - initialState.trust})`;
    $('#finalItem').textContent = state.item;
    $('#settleNote').textContent = state.asked ? '손님의 추가 증언을 기록했습니다.' : '확인하지 못한 이야기가 남아 있습니다.';
    show('settlement');
  }

  function askAboutItem() {
    if (inspectionStage < 3) return;
    if (state.asked) { show('shop'); return; }
    state.asked = true;
    $('#askItem').textContent = '질문 완료';
    $('#askItem').disabled = true;
    show('shop');
    beginDialogue(askLines, openChoices);
  }

  function openInspection(returnTo) {
    inspectReturn = returnTo;
    show('inspect');
  }

  function resetGame() {
    clearTimeout(timer);
    clearOpeningTimers();
    openingActive = false;
    openingFinishing = false;
    openingStage = OPENING_STAGE.PLAYING;
    newsTransitioning = false;
    goalCelebrated = false;
    stopOpeningOneShots();
    stopOpeningAudio('rain');
    revealTimers.forEach(clearTimeout);
    revealTimers = [];
    itemReveal.className = 'item-reveal';
    $('#character').classList.remove('is-presenting');
    document.body.classList.remove('item-cinematic-lock');
    document.body.classList.remove('opening-active', 'opening-monologue', 'customer-arriving', 'customer-leaving', 'prologue-ending');
    $('#character').classList.remove('has-left');
    inputLocked = false;
    revealRunning = false;
    deactivateWorkbenchDecision();
    state = { ...initialState };
    ring.classList.add('hidden');
    $('#askItem').textContent = '더 물어보기';
    resetInspection();
    textEl.textContent = '';
    $('#dailyGoal').classList.add('hidden');
    $('#skipOpening').classList.add('hidden');
    $('#utilityBill').className = 'utility-bill hidden';
    $('#billModal').classList.add('hidden');
    $('#openingTv').className = 'opening-tv hidden';
    $('#openingCurtain').className = 'opening-curtain hidden';
    $('#fluorescentFlash').classList.remove('is-flickering');
    updateStatus();
    show('title');
  }

  document.querySelectorAll('img').forEach((img) => {
    img.addEventListener('error', () => img.closest('.asset')?.classList.add('fallback'));
  });
  $('#start').addEventListener('click', beginOpening);
  $('#utilityBill').addEventListener('click', () => {
    if (!openingActive || openingStage !== OPENING_STAGE.BILL || !$('#utilityBill').classList.contains('is-landed')) return;
    $('#billModal').classList.remove('hidden');
  });
  $('#openingTv').addEventListener('click', advanceNews);
  $('#closeBill').addEventListener('click', beginOpeningMonologue);
  $('#skipOpening').addEventListener('click', () => { if (openingActive) finishOpening(true); });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !openingActive) return;
    if (openingStage === OPENING_STAGE.BILL && !$('#billModal').classList.contains('hidden')) beginOpeningMonologue();
    else if (openingStage === OPENING_STAGE.NEWS) finishOpening();
  });
  $('#dialogueBox').addEventListener('click', advanceDialogue);
  $('#inspectExterior').addEventListener('click', () => setInspectionStage(1));
  $('#inspectInscription').addEventListener('click', () => { if (inspectionStage >= 1) setInspectionStage(2); });
  $('#inspectValue').addEventListener('click', () => { if (inspectionStage >= 2) setInspectionStage(3); });
  ring.addEventListener('click', (event) => {
    event.stopPropagation();
    if (!decisionActive) openInspection('shop');
  });
  ring.addEventListener('pointerdown', (event) => {
    if (!decisionActive || inputLocked) return;
    ringDragStart = event.clientY;
    ringDragDelta = 0;
    ring.setPointerCapture(event.pointerId);
    ring.classList.add('is-dragging');
  });
  ring.addEventListener('pointermove', (event) => {
    if (!decisionActive || !ring.classList.contains('is-dragging')) return;
    ringDragDelta = Math.min(0, event.clientY - ringDragStart);
    ring.style.setProperty('--ring-drag-y', `${Math.max(-170, ringDragDelta)}px`);
  });
  ring.addEventListener('pointerup', (event) => {
    if (!ring.classList.contains('is-dragging')) return;
    ring.releasePointerCapture(event.pointerId);
    ring.classList.remove('is-dragging');
    if (ringDragDelta <= -55) {
      inputLocked = true;
      ring.classList.add('is-returning');
      setPose('desperate');
      window.setTimeout(() => {
        ring.classList.remove('is-returning');
        ring.style.setProperty('--ring-drag-y', '0px');
        inputLocked = false;
        choose('refuse');
      }, 580);
    } else {
      ring.style.setProperty('--ring-drag-y', '0px');
    }
  });
  $('#actionContract').addEventListener('click', () => { if (decisionActive && !inputLocked) choose('trade'); });
  $('#actionPhone').addEventListener('click', () => { if (decisionActive && !inputLocked) { setPose('surprised'); choose('report'); } });
  $('#inspectFromChoice').addEventListener('click', () => openInspection('choice'));
  $('#close').addEventListener('click', () => inspectReturn === 'workbench' && inspectionStage >= 3 ? activateWorkbenchDecision() : show('shop'));
  $('#askItem').addEventListener('click', askAboutItem);
  document.querySelectorAll('[data-choice]').forEach((button) => button.addEventListener('click', () => choose(button.dataset.choice)));
  $('#resultNext').addEventListener('click', beginCustomerDeparture);
  $('#fold').addEventListener('click', showSettlement);
  $('#closeDay').addEventListener('click', () => show('end'));
  $('#restart').addEventListener('click', resetGame);
  updateStatus();
})();
