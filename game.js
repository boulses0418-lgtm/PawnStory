(() => {
  'use strict';

  const $ = (selector) => document.querySelector(selector);
  const screens = [...document.querySelectorAll('.screen')];
  const textEl = $('#text');
  const speakerEl = $('#speaker');
  const mark = $('#next');
  const character = $('#character img');
  const itemObject = $('#itemObject');
  const itemReveal = $('#itemReveal');
  const revealItemObject = $('#revealItemObject');
  const placementItem = $('#placementItem');

  const initialState = { money: 120000, itemValue: 0, valueTarget: 1000000, purchasePaid: 0, trust: 50, asked: false, choice: null, item: '미처리', transactionStatus: 'none' };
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
  let itemDragStart = 0;
  let itemDragDelta = 0;
  let suppressItemClick = false;
  let openingActive = false;
  let openingFinishing = false;
  let openingTimers = [];
  let audioContext = null;
  let newsIndex = 0;
  let newsTransitioning = false;
  let goalCelebrated = false;
  let inspectionStage = 0;
  let pencilTimer = null;
  let pencilFinish = null;
  let exteriorRecordIndex = 0;
  let inspectionInputLocked = false;
  let inspectionAnimationTimer = null;
  let decisionTutorialActive = false;
  let decisionTutorialCompleted = false;
  let decisionTutorialStep = 0;
  let tutorialTyping = false;
  let tutorialTimer = null;
  let tutorialFullText = '';
  let tutorialCharIndex = 0;
  let tutorialAwaitingPractice = false;

  const itemName = '아동용 추정 18K 금목걸이';
  const inspectionEntries = [
    { label: '상태', text: '체인의 한쪽 연결 부위가 끊어져 있고, 체인과 잠금장치에 잔기스가 남아 있다.', stage: 1 },
    { label: '외형', text: '전체 길이가 짧고 체인이 가늘다. 작은 원형 펜던트가 달려 있다.', stage: 1 },
    { label: '크기 추정', text: '성인용보다는 아동용 목걸이에 가까워 보인다.', stage: 1, emphasis: true },
    { label: '소유 표식', text: '이름이나 소유자를 확인할 수 있는 표식은 없다.', stage: 2 },
    { label: '각인', text: '잠금장치 안쪽에는 ‘18K’만 각인되어 있다.', stage: 2, emphasis: true },
    { label: '추가 메모', text: '화려한 보석이나 브랜드 표시는 없다.', stage: 2, summary: true }
  ];
  const appraisalValue = '120,000원';
  const ownerReflection = '아동용으로 보이는 목걸이. 조금 전 뉴스가 떠오른다. …우연일까.';
  const decisionTutorialSteps = [
    {
      className: 'tutorial-purchase',
      target: '#actionLedger',
      screen: 'shop',
      title: '매입하기',
      text: '목걸이를 매입하려면 장부에 거래를 기록해야 합니다.'
    },
    {
      className: 'tutorial-refusal',
      target: '#itemObject',
      screen: 'shop',
      title: '거래 거절',
      text: '거래를 원하지 않는다면 물건을 손님에게 돌려보낼 수 있습니다.'
    },
    {
      className: 'tutorial-report',
      target: '#actionPhone',
      screen: 'shop',
      title: '경찰 확인',
      text: '출처가 확인되지 않은 물건은 전화기로 경찰에 확인할 수 있습니다.'
    }
  ];

  const OPENING_STAGE = Object.freeze({ DAY_CARD: 'DAY_CARD', NEWS: 'NEWS', SHOP_REVEAL: 'SHOP_REVEAL', CUSTOMER_ENTER: 'CUSTOMER_ENTER', PLAYING: 'PLAYING', DEPARTURE: 'DEPARTURE', POST_NEWS: 'POST_NEWS', MAIL_CUTSCENE: 'MAIL_CUTSCENE', REWARD_NOTICE: 'REWARD_NOTICE', BILL: 'BILL', MONOLOGUE: 'MONOLOGUE', ENDING: 'ENDING' });
  let openingStage = OPENING_STAGE.PLAYING;

  const newsItems = [
    { category: '사회', title: '실종 아동 수색 계속', body: '어젯밤 9시 무렵부터 실종된 여덟 살 아동 민서에 대한 수색이 계속되고 있습니다. 경찰은 시민들의 제보를 요청했습니다.' }
  ];
  const postCaseNews = {
    category: '사회',
    title: '실종 아동 수색 계속',
    body: '실종 아동에 대한 수색은 계속되고 있습니다.'
  };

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
    { speaker: '여인', text: '...아직 영업하시나요?', pose: 'idle' },
    { speaker: '주인', text: '무슨 물건입니까?', pose: 'idle' },
    { speaker: '여인', text: '이거, 금 맞죠?', pose: 'idle' },
    { speaker: '여인', text: '끊어져서요. 어차피 이제 못 쓰니까…', pose: 'idle' },
    { speaker: '여인', text: '금값만이라도 받을 수 있을까요?', pose: 'idle' },
    { speaker: '여인', text: '오늘 안에 돈이 좀 필요해요.', pose: 'idle' },
    { speaker: '여인', text: '가능하면 빨리 끝내 주세요.', pose: 'idle' }
  ];

  const askLines = [
    { speaker: '주인', text: '어디에서 난 물건입니까?', pose: 'idle' },
    { speaker: '', text: '……', pose: 'idle', wait: 900 },
    { speaker: '여인', text: '…집에 있던 거예요.', pose: 'idle' },
    { speaker: '주인', text: '오래 가지고 있던 물건입니까?', pose: 'idle' },
    { speaker: '여인', text: '오래 가지고 있던 거예요.', pose: 'idle' },
    { speaker: '여인', text: '끊어진 목걸이잖아요. 그냥 금값만 쳐주시면 안 돼요?', pose: 'idle' }
  ];

  const hurryLines = [
    { speaker: '여인', text: '빨리 부탁드려요!', pose: 'idle' }
  ];

  const outcomes = {
    trade: {
      dialogue: [
        { speaker: '주인', text: '매입가는 칠만 원입니다. 이대로 넘기시겠습니까?', pose: 'idle' },
        { speaker: '여인', text: '네. 현금으로 주세요.', pose: 'idle' }
      ],
      title: '목걸이를 매입했습니다', text: '여자는 돈을 받아 들고 서둘러 가게를 나갔습니다.\n\n끊어진 목걸이만 카운터에 남았습니다.\n\n저 목걸이는 어디서 난 걸까.', money: -70000, itemValue: 120000, purchase: 70000, trust: 0,
      item: `${itemName} · 매입 보관`, transactionStatus: 'purchased'
    },
    refuse: {
      dialogue: [
        { speaker: '주인', text: '이 목걸이는 매입하지 않겠습니다.', pose: 'idle' },
        { speaker: '여인', text: '알겠습니다.', pose: 'idle' }
      ],
      title: '거래를 거절했습니다', text: '여자는 목걸이를 다시 챙겼습니다.\n\n잠시 무언가 말하려다, 그대로 가게를 나갔습니다.\n\n저 목걸이는 어디서 난 걸까.', money: 0, trust: 0,
      itemValue: 0, purchase: 0, item: '거래 거절', transactionStatus: 'none'
    },
    report: {
      dialogue: [
        { speaker: '주인', text: '거래 전에 경찰에 물건을 확인하겠습니다.', pose: 'idle' },
        { speaker: '여인', text: '...그렇군요.', pose: 'idle' },
        { speaker: '여인', text: '알겠습니다.', pose: 'idle' }
      ],
      title: '확인을 요청했습니다', text: '여자는 굳은 표정으로 목걸이를 바라봤습니다.\n\n거래는 보류되었습니다.\n\n저 목걸이는 어디서 난 걸까.', money: 0, trust: 0,
      itemValue: 0, purchase: 0, item: '확인 대기', transactionStatus: 'review'
    }
  };

  function show(id) {
    screens.forEach((screen) => screen.classList.toggle('active', screen.id === id || (id === 'inspect' && screen.id === 'shop')));
  }

  function won(value) {
    return `₩${Math.abs(value).toLocaleString('ko-KR')}`;
  }

  function updateStatus() {
    $('#cashStatus').textContent = won(state.money);
    $('#inventoryValueStatus').textContent = won(state.itemValue);
    const trustStatus = $('#trustStatus');
    if (trustStatus) trustStatus.textContent = state.trust;
    $('#goalProgress').textContent = `${won(state.itemValue)} / ${won(state.valueTarget)}`;
    $('#goalBar').style.width = `${Math.min(100, state.itemValue / state.valueTarget * 100)}%`;
    if (state.itemValue >= state.valueTarget && !goalCelebrated) {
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
    character.src = `assets/characters/customer01/${pose}.png`;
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
      ? '손님은 “집에 있던 물건”이라고 답했습니다. 진술의 사실 여부는 확인되지 않았습니다.'
      : '확인된 사실과 손님의 진술만으로 판단하세요.';
    $('#recordNote').textContent = state.asked
      ? '손님 진술 · “집에 있던 물건. 끊어져서 판매.”'
      : '손님 진술 · 확인하지 않음';
  }

  function showItemBriefing() {
    openInspection('workbench');
  }

  function playPencilScratch() {
    try {
      const context = getAudioContext();
      const duration = .075;
      const buffer = context.createBuffer(1, Math.floor(context.sampleRate * duration), context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) {
        const envelope = Math.sin(Math.PI * i / data.length);
        data[i] = (Math.random() * 2 - 1) * envelope;
      }
      const source = context.createBufferSource();
      const filter = context.createBiquadFilter();
      const gain = context.createGain();
      filter.type = 'bandpass';
      filter.frequency.value = 1850;
      filter.Q.value = .7;
      gain.gain.value = .008;
      source.buffer = buffer;
      source.connect(filter).connect(gain).connect(context.destination);
      source.start();
    } catch (_) { /* Pencil audio is optional; inspection remains fully functional. */ }
  }

  function prepareExteriorRecord() {
    const sheet = $('#exteriorFinding');
    if (sheet.classList.contains('unified-appraisal-sheet')) return;
    sheet.className = 'inspection-finding exterior-record-sheet unified-appraisal-sheet';
    sheet.removeAttribute('tabindex');
    sheet.setAttribute('aria-label', '목걸이를 한 번 클릭하면 감정 기록이 순서대로 작성됩니다.');
    sheet.innerHTML = `<header><small>PAWN SHOP · APPRAISAL</small><b>감정 기록</b><span>ITEM 01</span></header>
      <p class="pencil-note">확인된 사실만 기재할 것.</p>
      <dl class="appraisal-lines">${inspectionEntries.map((entry) => `<div class="appraisal-line${entry.emphasis ? ' is-clue' : ''}${entry.summary ? ' is-summary' : ''}"><dt>${entry.label}</dt><dd></dd></div>`).join('')}<div class="appraisal-line appraisal-value-line"><dt>감정 평가액</dt><dd></dd></div></dl>
      <aside class="appraisal-reflection"><b>주인 메모</b><p></p></aside>
      <footer>목걸이를 한 번 눌러 관찰을 시작한다</footer>`;
    const inspectionItem = $('.big-item');
    inspectionItem.id = 'inspectionItem';
    inspectionItem.tabIndex = 0;
    inspectionItem.setAttribute('role', 'button');
    inspectionItem.setAttribute('aria-label', '목걸이를 자세히 관찰한다');
  }

  /* Reusable graphite-style writer used independently from the dialogue typewriter. */
  function pencilWrite(target, content, onComplete) {
    clearTimeout(pencilTimer);
    target.replaceChildren();
    let index = 0;
    let finished = false;
    let word = null;
    const appendCharacter = (value) => {
      if (/\s/.test(value)) {
        target.appendChild(document.createTextNode(value));
        word = null;
        return;
      }
      if (!word) {
        word = document.createElement('span');
        word.className = 'pencil-word';
        target.appendChild(word);
      }
      const char = document.createElement('span');
      char.className = 'pencil-char';
      char.textContent = value;
      word.appendChild(char);
    };
    const complete = () => {
      if (finished) return;
      finished = true;
      clearTimeout(pencilTimer);
      while (index < content.length) {
        appendCharacter(content[index++]);
      }
      pencilFinish = null;
      onComplete?.();
    };
    const writeNext = () => {
      if (index >= content.length) { complete(); return; }
      appendCharacter(content[index++]);
      pencilTimer = window.setTimeout(writeNext, 42 + (index % 4) * 5);
    };
    pencilFinish = complete;
    writeNext();
    return complete;
  }

  function advanceExteriorRecord() {
    if (inspectionStage >= 3 || inspectionInputLocked) return;
    prepareExteriorRecord();
    const sheet = $('#exteriorFinding');
    inspectionInputLocked = true;
    const inspectionItem = $('#inspectionItem');
    inspectionItem.classList.add('is-inspecting');

    const writeNextEntry = () => {
      const entry = inspectionEntries[exteriorRecordIndex];
      if (!entry) {
        const valueLine = sheet.querySelector('.appraisal-value-line');
        valueLine.classList.add('is-writing');
        playPencilScratch();
        pencilWrite(valueLine.querySelector('dd'), appraisalValue, () => {
          valueLine.classList.replace('is-writing', 'is-written');
          const reflection = sheet.querySelector('.appraisal-reflection');
          reflection.classList.add('is-writing');
          playPencilScratch();
          pencilWrite(reflection.querySelector('p'), ownerReflection, () => {
            reflection.classList.replace('is-writing', 'is-written');
            setInspectionStage(3);
            inspectionInputLocked = false;
            inspectionItem.classList.remove('is-inspecting');
            sheet.classList.add('is-complete');
            sheet.querySelector('footer').textContent = '감정 완료 · 기록 보존';
            inspectionItem.classList.add('inspection-complete');
            $('#close').classList.add('inspection-close-ready');
            $('#close').textContent = '× 닫기';
            $('#close').setAttribute('aria-label', '감정 기록을 닫는다');
          });
        });
        return;
      }

      const line = sheet.querySelectorAll('.appraisal-line')[exteriorRecordIndex];
      exteriorRecordIndex += 1;
      line.classList.add('is-writing');
      inspectionAnimationTimer = window.setTimeout(() => {
        playPencilScratch();
        pencilWrite(line.querySelector('dd'), entry.text, () => {
          line.classList.replace('is-writing', 'is-written');
          if (entry.stage > inspectionStage) setInspectionStage(entry.stage);
          inspectionAnimationTimer = window.setTimeout(writeNextEntry, 240);
        });
      }, exteriorRecordIndex === 1 ? 280 : 120);
    };

    writeNextEntry();
  }

  function beginExteriorRecord() {
    prepareExteriorRecord();
    const sheet = $('#exteriorFinding');
    sheet.classList.remove('hidden');
    sheet.classList.add('is-opening');
    window.setTimeout(() => sheet.classList.remove('is-opening'), 450);
    advanceExteriorRecord();
  }

  function resetExteriorRecord() {
    clearTimeout(pencilTimer);
    clearTimeout(inspectionAnimationTimer);
    pencilTimer = null;
    pencilFinish = null;
    exteriorRecordIndex = 0;
    inspectionInputLocked = false;
    prepareExteriorRecord();
    const sheet = $('#exteriorFinding');
    sheet.classList.remove('is-opening', 'is-complete');
    sheet.querySelectorAll('.appraisal-line').forEach((line, index) => {
      const entry = inspectionEntries[index];
      line.className = entry ? `appraisal-line${entry.emphasis ? ' is-clue' : ''}${entry.summary ? ' is-summary' : ''}` : 'appraisal-line appraisal-value-line';
      line.querySelector('dd').replaceChildren();
    });
    const reflection = sheet.querySelector('.appraisal-reflection');
    reflection.className = 'appraisal-reflection';
    reflection.querySelector('p').replaceChildren();
    sheet.querySelector('footer').textContent = '목걸이를 한 번 눌러 관찰을 시작한다';
    $('#inspectionItem').classList.remove('inspection-complete', 'is-inspecting');
    $('#close').classList.remove('inspection-close-ready');
    $('#close').textContent = '×';
    $('#close').setAttribute('aria-label', '조사 화면 닫기');
  }

  function setInspectionStage(stage) {
    inspectionStage = Math.max(inspectionStage, stage);
    document.body.classList.toggle('inspection-exterior', inspectionStage >= 1);
    document.body.classList.toggle('inspection-inscription', inspectionStage >= 2);
    document.body.classList.toggle('inspection-value', inspectionStage >= 3);

    if (inspectionStage >= 1) {
      $('#inspectionTitle').textContent = itemName;
      $('#exteriorFinding').classList.remove('hidden');
      $('#recordName').textContent = itemName;
      $('#recordCondition').textContent = '체인 파손 · 아동용 추정';
      $('#recordNote').textContent = '외형 조사를 완료했습니다.';
    }
    if (inspectionStage >= 2) {
      $('#recordInscriptionRow').classList.remove('hidden');
      $('#recordOwnerMarkRow').classList.remove('hidden');
      $('#recordInscription').textContent = '18K';
      $('#recordOwnerMark').textContent = '없음';
      $('#recordNote').textContent = '잠금장치 안쪽에는 ‘18K’만 각인되어 있다.';
    }
    if (inspectionStage >= 3) {
      $('#recordValue').textContent = '₩120,000';
      $('#recordNote').textContent = '아동용 추정 크기 · 소유자 표식 없음';
    }
  }

  function resetInspection() {
    inspectionStage = 0;
    document.body.classList.remove('inspection-exterior', 'inspection-inscription', 'inspection-value');
    $('#inspectionTitle').textContent = '미감정 물품';
    $('#exteriorFinding').classList.add('hidden');
    $('#inscriptionFinding').classList.add('hidden');
    $('#valueFinding').classList.add('hidden');
    $('#recordName').textContent = '—';
    $('#recordCondition').textContent = '미감정';
    $('#recordValue').textContent = '—';
    $('#recordInscription').textContent = '—';
    $('#recordOwnerMark').textContent = '—';
    $('#recordInscriptionRow').classList.add('hidden');
    $('#recordOwnerMarkRow').classList.add('hidden');
    $('#recordNote').textContent = '물건을 조사하세요.';
    resetExteriorRecord();
  }

  function renderNewsItem() {
    const item = newsItems[newsIndex];
    if (!item || openingStage !== OPENING_STAGE.NEWS) return;
    const tv = $('#openingTv');
    tv.classList.remove('anchor-hold');
    tv.classList.add('news-reading');
    $('#newsCategory').textContent = `[${item.category}]`;
    $('#newsTitle').textContent = item.title;
    const newsBody = $('#newsBody');
    const sentences = item.body.split(/(?<=\.)\s+/);
    newsBody.replaceChildren(...sentences.map(() => {
      const line = document.createElement('span');
      return line;
    }));
    $('#newsProgress').textContent = `${newsIndex + 1} / ${newsItems.length}`;
    $('#openingTv').dataset.relatedEvent = item.relatedEvent;
    newsTransitioning = false;
    let sentenceIndex = 0;
    let characterIndex = 0;
    const writeNews = () => {
      if (!openingActive || openingStage !== OPENING_STAGE.NEWS) return;
      const target = newsBody.children[sentenceIndex];
      const sentence = sentences[sentenceIndex];
      if (characterIndex < sentence.length) {
        target.textContent += sentence[characterIndex++];
        addOpeningTimer(writeNews, 43 + (characterIndex % 5) * 3);
        return;
      }
      sentenceIndex += 1;
      characterIndex = 0;
      if (sentenceIndex < sentences.length) addOpeningTimer(writeNews, 420);
      else {
        tv.classList.remove('news-reading');
        tv.classList.add('news-read-complete');
        addOpeningTimer(advanceNews, 1050);
      }
    };
    addOpeningTimer(writeNews, 360);
  }

  function startNews() {
    if (!openingActive || openingStage !== OPENING_STAGE.DAY_CARD) return;
    openingStage = OPENING_STAGE.NEWS;
    newsIndex = 0;
    newsTransitioning = true;
    const dayCard = $('#openingDayCard');
    dayCard.classList.add('is-leaving');
    $('#openingTv').className = 'opening-tv news-cutscene tv-starting';
    $('#newsCategory').textContent = '';
    $('#newsTitle').textContent = '';
    $('#newsBody').replaceChildren();
    playOpeningAudio('tvStatic', { loop: true, volume: .035, fallback: () => playOpeningSfx('static') });
    addOpeningTimer(() => {
      dayCard.className = 'opening-day-card hidden';
      $('#openingTv').classList.remove('tv-starting');
      $('#openingTv').classList.add('anchor-hold');
      addOpeningTimer(renderNewsItem, 1800);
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
        addOpeningTimer(beginShopReveal, 1100);
      }
    }, 180);
  }

  function beginShopReveal() {
    if (!openingActive || openingStage === OPENING_STAGE.CUSTOMER_ENTER || openingStage === OPENING_STAGE.PLAYING) return;
    clearOpeningTimers();
    stopOpeningAudio('tvStatic');
    openingStage = OPENING_STAGE.SHOP_REVEAL;
    $('#openingDayCard').className = 'opening-day-card hidden';
    $('#openingTv').className = 'opening-tv news-cutscene hidden';
    const curtain = $('#openingCurtain');
    curtain.className = 'opening-curtain';
    playOpeningAudio('rain', { loop: true, volume: .055 });
    addOpeningTimer(() => curtain.classList.add('is-revealing'), 80);
    addOpeningTimer(() => {
      $('#fluorescentFlash').classList.add('is-flickering');
      playOpeningAudio('fluorescent', { volume: .08 });
    }, 900);
    addOpeningTimer(beginCustomerArrival, 2100);
  }

  function startBillSequence() {
    if (!openingActive || openingStage !== OPENING_STAGE.DEPARTURE) return;
    playMailCutscene();
  }

  function startPostCaseNews() {
    if (!openingActive || openingStage !== OPENING_STAGE.REWARD_NOTICE) return;
    clearOpeningTimers();
    openingStage = OPENING_STAGE.POST_NEWS;
    inputLocked = true;
    const tv = $('#openingTv');
    tv.className = 'opening-tv news-cutscene tv-starting';
    $('#newsCategory').textContent = '';
    $('#newsTitle').textContent = '';
    $('#newsBody').replaceChildren();
    $('#newsProgress').textContent = '속보';
    playOpeningAudio('tvStatic', { loop: true, volume: .025, fallback: () => playOpeningSfx('static') });

    addOpeningTimer(() => {
      if (openingStage !== OPENING_STAGE.POST_NEWS) return;
      tv.classList.remove('tv-starting');
      tv.classList.add('anchor-hold');
    }, 620);

    addOpeningTimer(() => {
      if (openingStage !== OPENING_STAGE.POST_NEWS) return;
      tv.classList.remove('anchor-hold');
      tv.classList.add('news-reading');
      $('#newsCategory').textContent = `[${postCaseNews.category}]`;
      $('#newsTitle').textContent = postCaseNews.title;
      const newsBody = $('#newsBody');
      const sentences = postCaseNews.body.split(/(?<=\.)\s+/);
      newsBody.replaceChildren(...sentences.map(() => document.createElement('span')));
      let sentenceIndex = 0;
      let characterIndex = 0;

      const writeNews = () => {
        if (openingStage !== OPENING_STAGE.POST_NEWS) return;
        const target = newsBody.children[sentenceIndex];
        const sentence = sentences[sentenceIndex];
        if (characterIndex < sentence.length) {
          target.textContent += sentence[characterIndex++];
          addOpeningTimer(writeNews, 43 + (characterIndex % 5) * 3);
          return;
        }
        sentenceIndex += 1;
        characterIndex = 0;
        if (sentenceIndex < sentences.length) {
          addOpeningTimer(writeNews, 420);
          return;
        }
        tv.classList.remove('news-reading');
        tv.classList.add('news-read-complete');
        addOpeningTimer(() => {
          tv.classList.add('tv-off');
          stopOpeningAudio('tvStatic');
          addOpeningTimer(() => {
            tv.className = 'opening-tv news-cutscene hidden';
            finishPrologue();
          }, 1100);
        }, 1200);
      };

      addOpeningTimer(writeNews, 360);
    }, 2400);
  }

  function playMailCutscene() {
    if (!openingActive || openingStage !== OPENING_STAGE.DEPARTURE) return;
    clearOpeningTimers();
    openingStage = OPENING_STAGE.MAIL_CUTSCENE;
    inputLocked = true;
    $('#rewardNotice').classList.add('hidden');
    $('#billModal').classList.add('hidden');
    $('#utilityBill').className = 'utility-bill hidden';
    const cutscene = $('#mailCutscene');
    const firstCut = cutscene.querySelector('.mail-cut-01');
    const secondCut = cutscene.querySelector('.mail-cut-02');
    cutscene.className = 'mail-cutscene';
    firstCut.className = 'mail-cut mail-cut-01';
    secondCut.className = 'mail-cut mail-cut-02';
    addOpeningTimer(() => cutscene.classList.add('is-visible-scene'), 40);
    addOpeningTimer(() => firstCut.classList.add('is-visible'), 1250);
    addOpeningTimer(() => {
      firstCut.classList.remove('is-visible');
      secondCut.classList.add('is-visible');
    }, 3400);
    addOpeningTimer(() => {
      openingStage = OPENING_STAGE.BILL;
      $('#utilityBill').className = 'utility-bill is-landed';
      $('#billModal').classList.remove('hidden');
      cutscene.classList.add('is-ending');
    }, 5600);
    addOpeningTimer(() => {
      cutscene.className = 'mail-cutscene hidden';
      firstCut.className = 'mail-cut mail-cut-01';
      secondCut.className = 'mail-cut mail-cut-02';
      inputLocked = false;
    }, 6800);
  }

  function beginRewardNotice() {
    if (!openingActive || openingStage !== OPENING_STAGE.BILL) return;
    $('#billModal').classList.add('hidden');
    $('#utilityBill').className = 'utility-bill is-landed';
    openingStage = OPENING_STAGE.REWARD_NOTICE;
    document.body.classList.add('reward-notice-transition');
    addOpeningTimer(() => {
      $('#rewardNotice').classList.remove('hidden');
    }, 520);
    addOpeningTimer(() => document.body.classList.remove('reward-notice-transition'), 1100);
  }

  function confirmRewardNotice() {
    if (!openingActive || openingStage !== OPENING_STAGE.REWARD_NOTICE) return;
    $('#rewardNotice').classList.add('hidden');
    startPostCaseNews();
  }

  function startFirstCustomer() {
    clearOpeningTimers();
    openingActive = false;
    openingFinishing = false;
    openingStage = OPENING_STAGE.PLAYING;
    clearTimeout(tutorialTimer);
    decisionTutorialActive = false;
    decisionTutorialCompleted = false;
    decisionTutorialStep = 0;
    tutorialTyping = false;
    tutorialAwaitingPractice = false;
    newsTransitioning = false;
    document.body.classList.remove('opening-active', 'opening-monologue', 'customer-arriving');
    $('#skipOpening').classList.add('hidden');
    $('#utilityBill').className = 'utility-bill hidden';
    $('#mailCutscene').className = 'mail-cutscene hidden';
    $('#billModal').classList.add('hidden');
    $('#openingTv').className = 'opening-tv news-cutscene hidden';
    $('#openingDayCard').className = 'opening-day-card hidden';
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
    $('#openingTv').className = 'opening-tv news-cutscene hidden';
    openingStage = OPENING_STAGE.CUSTOMER_ENTER;
    playOpeningAudio('doorBell', { volume: .16, fallback: () => playOpeningSfx('bell') });
    document.body.classList.add('customer-arriving');
    addOpeningTimer(() => {
      startFirstCustomer();
    }, 1400);
  }

  function finishOpening() {
    beginShopReveal();
  }

  function beginOpeningMonologue() {
    if (!openingActive || openingStage !== OPENING_STAGE.BILL) return;
    openingStage = OPENING_STAGE.MONOLOGUE;
    $('#billModal').classList.add('hidden');
    $('#utilityBill').className = 'utility-bill is-landed';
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
    if (state.choice === 'trade') itemObject.classList.remove('hidden');
    else itemObject.classList.add('hidden');
    addOpeningTimer(() => {
      $('#character').classList.add('has-left');
    }, 350);
    addOpeningTimer(() => {
      inputLocked = false;
      startBillSequence();
    }, 2800);
  }

  function beginOpening() {
    clearOpeningTimers();
    state = { ...initialState };
    openingActive = true;
    openingFinishing = false;
    openingStage = OPENING_STAGE.DAY_CARD;
    goalCelebrated = false;
    itemObject.classList.add('hidden');
    deactivateWorkbenchDecision();
    updateStatus();
    show('shop');
    textEl.textContent = '';
    speakerEl.textContent = '';
    $('#dailyGoal').classList.add('hidden');
    $('#skipOpening').classList.add('hidden');
    $('#billModal').classList.add('hidden');
    $('#utilityBill').className = 'utility-bill hidden';
    $('#mailCutscene').className = 'mail-cutscene hidden';
    $('#openingTv').className = 'opening-tv news-cutscene hidden';
    $('#openingDayCard').className = 'opening-day-card is-visible';
    const curtain = $('#openingCurtain');
    curtain.className = 'opening-curtain';
    $('#fluorescentFlash').classList.remove('is-flickering');
    document.body.classList.add('opening-active');
    document.body.classList.remove('opening-monologue', 'customer-arriving', 'customer-leaving', 'prologue-ending');
    $('#character').classList.remove('has-left');
    resetInspection();
    try { getAudioContext(); } catch (_) { /* Audio is optional. */ }
    addOpeningTimer(startNews, 2600);
  }

  function finishTutorialTyping() {
    if (!tutorialTyping) return;
    clearTimeout(tutorialTimer);
    tutorialTyping = false;
    $('#tutorialText').textContent = tutorialFullText;
    $('#tutorialChoices').classList.remove('hidden');
    $('#tutorialPrimary').focus();
  }

  function typeTutorialText() {
    if (!tutorialTyping) return;
    if (tutorialCharIndex >= tutorialFullText.length) {
      finishTutorialTyping();
      return;
    }
    $('#tutorialText').textContent += tutorialFullText[tutorialCharIndex++];
    tutorialTimer = window.setTimeout(typeTutorialText, 31);
  }

  function renderDecisionTutorialStep(step) {
    decisionTutorialStep = step;
    tutorialAwaitingPractice = false;
    clearTimeout(tutorialTimer);
    const config = decisionTutorialSteps[step];
    document.querySelectorAll('.tutorial-highlight').forEach((element) => {
      element.classList.remove('tutorial-highlight');
      element.removeAttribute('aria-describedby');
    });
    document.body.classList.remove('tutorial-source', 'tutorial-refusal', 'tutorial-purchase', 'tutorial-report', 'tutorial-practice');
    document.body.classList.add(config.className);
    show(config.screen);
    const target = $(config.target);
    target.classList.add('tutorial-highlight');
    target.setAttribute('aria-describedby', 'tutorialText');
    $('#decisionTutorial').classList.remove('hidden');
    $('#tutorialTitle').textContent = config.title;
    $('#tutorialText').textContent = '';
    $('#tutorialPrimary').textContent = '확인';
    $('#tutorialChoices').classList.add('hidden');
    tutorialFullText = config.text;
    tutorialCharIndex = 0;
    tutorialTyping = true;
    typeTutorialText();
  }

  function startDecisionTutorial() {
    decisionTutorialActive = true;
    decisionActive = false;
    show('shop');
    itemObject.classList.remove('hidden');
    document.body.classList.add('decision-tutorial');
    $('#decisionTutorial').classList.remove('hidden');
    $('#tutorialBlocker').classList.remove('hidden');
    renderDecisionTutorialStep(0);
  }

  function finishDecisionTutorial() {
    clearTimeout(tutorialTimer);
    decisionTutorialActive = false;
    decisionTutorialCompleted = true;
    tutorialTyping = false;
    tutorialAwaitingPractice = false;
    document.querySelectorAll('.tutorial-highlight').forEach((element) => {
      element.classList.remove('tutorial-highlight');
      element.removeAttribute('aria-describedby');
    });
    document.body.classList.remove('decision-tutorial', 'tutorial-source', 'tutorial-refusal', 'tutorial-purchase', 'tutorial-report', 'tutorial-practice');
    $('#decisionTutorial').classList.add('hidden');
    $('#tutorialBlocker').classList.add('hidden');
    activateWorkbenchDecision();
  }

  function advanceTutorialObjectPractice() {
    if (!decisionTutorialActive || !tutorialAwaitingPractice) return;
    tutorialAwaitingPractice = false;
    document.body.classList.remove('tutorial-practice');
    if (decisionTutorialStep < decisionTutorialSteps.length - 1) renderDecisionTutorialStep(decisionTutorialStep + 1);
    else finishDecisionTutorial();
  }

  function returnItemToCustomer(commitChoice, callback) {
    if (inputLocked) return;
    inputLocked = true;
    itemObject.classList.remove('is-dragging');
    itemObject.classList.add('is-returning');
    window.setTimeout(() => {
      itemObject.classList.remove('is-returning');
      itemObject.style.setProperty('--item-drag-y', '0px');
      inputLocked = false;
      if (commitChoice) choose('refuse');
      else callback?.();
    }, 580);
  }

  function activateWorkbenchDecision() {
    document.body.classList.remove('post-inspection-choice');
    $('#postInspectChoices').classList.add('hidden');
    if (!decisionTutorialCompleted) {
      startDecisionTutorial();
      return;
    }
    decisionActive = true;
    document.body.classList.add('workbench-decision');
    show('shop');
    setPose('idle');
  }

  function deactivateWorkbenchDecision() {
    decisionActive = false;
    document.body.classList.remove('workbench-decision');
    document.body.classList.remove('post-inspection-choice');
    $('#postInspectChoices').classList.add('hidden');
    itemObject.classList.remove('is-dragging');
    itemObject.style.setProperty('--item-drag-y', '0px');
  }

  function revealItem(callback) {
    if (revealRunning) return;
    revealRunning = true;
    inputLocked = true;
    document.body.classList.add('item-cinematic-lock');
    revealTimers.forEach(clearTimeout);
    revealTimers = [];
    itemObject.classList.add('hidden');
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
    const revealSize = revealItemObject.getBoundingClientRect().width || 380;
    const placementSize = placementItem.getBoundingClientRect().width || 180;
    [placementItem, revealItemObject].forEach((element) => {
      element.style.setProperty('--desk-x', `${deskX}px`);
      element.style.setProperty('--desk-y', `${deskY}px`);
    });
    placementItem.style.setProperty('--start-x', `${startX}px`);
    placementItem.style.setProperty('--start-y', `${startY}px`);
    placementItem.style.setProperty('--curve-x', `${curveX}px`);
    placementItem.style.setProperty('--curve-y', `${curveY}px`);
    revealItemObject.style.setProperty('--desk-scale', Math.min(placementSize / revealSize, .48).toFixed(3));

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
      const source = revealItemObject.getBoundingClientRect();
      const target = itemObject.getBoundingClientRect();
      const moveX = target.left + target.width / 2 - (source.left + source.width / 2);
      const moveY = target.top + target.height / 2 - (source.top + source.height / 2);
      const slotScale = Math.min(target.width / source.width, target.height / source.height);
      revealItemObject.style.setProperty('--move-x', `${moveX}px`);
      revealItemObject.style.setProperty('--move-y', `${moveY}px`);
      revealItemObject.style.setProperty('--slot-scale', slotScale.toFixed(3));
      itemReveal.classList.add('is-moving');
    }, 4000));

    revealTimers.push(setTimeout(() => {
      itemObject.classList.remove('hidden');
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
    state.itemValue += outcome.itemValue;
    state.purchasePaid += outcome.purchase;
    state.trust += outcome.trust + (state.asked ? 2 : 0);
    state.item = outcome.item;
    state.transactionStatus = outcome.transactionStatus;
    updateStatus();
    show('shop');
    beginDialogue(outcome.dialogue, () => showResult(outcome));
  }

  function showResult(outcome) {
    $('#resultTitle').textContent = outcome.title;
    $('#resultText').textContent = outcome.text;
    $('#moneyChange').textContent = outcome.money ? `− ${won(outcome.money)}` : '변화 없음';
    $('#itemValueChange').textContent = won(120000);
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
    $('#settleMoney').textContent = state.purchasePaid ? `− ${won(state.purchasePaid)}` : '₩0';
    $('#finalMoney').textContent = won(state.money);
    $('#settleItemValue').textContent = `${won(state.itemValue)} / ${won(state.valueTarget)}`;
    $('#quotaResult').textContent = state.itemValue >= state.valueTarget ? '달성' : `미달성 · ${won(state.valueTarget - state.itemValue)} 부족`;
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
    beginDialogue(askLines, () => beginDialogue(hurryLines, openChoices));
  }

  function showPostInspectionChoices() {
    show('shop');
    document.body.classList.add('post-inspection-choice');
    textEl.textContent = '';
    speakerEl.textContent = '';
    mark.hidden = true;
    const choices = $('#postInspectChoices');
    choices.classList.remove('hidden');
    $('#continueSilently').focus();
  }

  function openInspection(returnTo) {
    inspectReturn = returnTo;
    prepareExteriorRecord();
    $('#exteriorFinding').classList.remove('hidden');
    show('inspect');
  }

  function resetGame() {
    clearTimeout(timer);
    clearOpeningTimers();
    openingActive = false;
    openingFinishing = false;
    openingStage = OPENING_STAGE.PLAYING;
    clearTimeout(tutorialTimer);
    decisionTutorialActive = false;
    decisionTutorialCompleted = false;
    decisionTutorialStep = 0;
    tutorialTyping = false;
    tutorialAwaitingPractice = false;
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
    itemObject.classList.add('hidden');
    $('#askItem').textContent = '더 물어보기';
    resetInspection();
    textEl.textContent = '';
    $('#dailyGoal').classList.add('hidden');
    $('#skipOpening').classList.add('hidden');
    $('#utilityBill').className = 'utility-bill hidden';
    $('#mailCutscene').className = 'mail-cutscene hidden';
    $('#billModal').classList.add('hidden');
    $('#rewardNotice').classList.add('hidden');
    $('#openingTv').className = 'opening-tv news-cutscene hidden';
    $('#openingDayCard').className = 'opening-day-card hidden';
    $('#openingCurtain').className = 'opening-curtain hidden';
    $('#fluorescentFlash').classList.remove('is-flickering');
    $('#decisionTutorial').classList.add('hidden');
    $('#tutorialBlocker').classList.add('hidden');
    document.querySelectorAll('.tutorial-highlight').forEach((element) => {
      element.classList.remove('tutorial-highlight');
      element.removeAttribute('aria-describedby');
    });
    document.body.classList.remove('decision-tutorial', 'tutorial-source', 'tutorial-refusal', 'tutorial-purchase', 'tutorial-report', 'tutorial-practice');
    $('#postInspectChoices').classList.add('hidden');
    document.body.classList.remove('post-inspection-choice');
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
  $('#closeBill').addEventListener('click', () => {
    if (openingStage === OPENING_STAGE.BILL) beginRewardNotice();
  });
  $('#closeRewardNotice').addEventListener('click', confirmRewardNotice);
  $('#dialogueBox').addEventListener('click', advanceDialogue);
  $('.big-item').addEventListener('click', advanceExteriorRecord);
  $('.big-item').addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      advanceExteriorRecord();
    }
  });
  document.addEventListener('keydown', (event) => {
    if (!decisionTutorialActive || event.key !== 'Escape') return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  itemObject.addEventListener('click', (event) => {
    event.stopPropagation();
    if (suppressItemClick) {
      suppressItemClick = false;
      return;
    }
    if (decisionTutorialActive && decisionTutorialStep === 1 && tutorialAwaitingPractice) {
      returnItemToCustomer(false, advanceTutorialObjectPractice);
      return;
    }
    if (decisionActive) {
      returnItemToCustomer(true);
      return;
    }
    openInspection('shop');
  });
  itemObject.addEventListener('pointerdown', (event) => {
    if (!decisionActive || inputLocked) return;
    itemDragStart = event.clientY;
    itemDragDelta = 0;
    itemObject.setPointerCapture(event.pointerId);
    itemObject.classList.add('is-dragging');
  });
  itemObject.addEventListener('pointermove', (event) => {
    if (!decisionActive || !itemObject.classList.contains('is-dragging')) return;
    itemDragDelta = Math.min(0, event.clientY - itemDragStart);
    itemObject.style.setProperty('--item-drag-y', `${Math.max(-170, itemDragDelta)}px`);
  });
  itemObject.addEventListener('pointerup', (event) => {
    if (!itemObject.classList.contains('is-dragging')) return;
    itemObject.releasePointerCapture(event.pointerId);
    itemObject.classList.remove('is-dragging');
    if (itemDragDelta <= -55) {
      suppressItemClick = true;
      setPose('idle');
      returnItemToCustomer(true);
    } else {
      itemObject.style.setProperty('--item-drag-y', '0px');
    }
  });
  $('#actionLedger').addEventListener('click', () => {
    if (decisionTutorialActive && decisionTutorialStep === 0 && tutorialAwaitingPractice) {
      advanceTutorialObjectPractice();
      return;
    }
    if (decisionActive && !inputLocked) choose('trade');
  });
  $('#actionPhone').addEventListener('click', () => {
    if (decisionTutorialActive && decisionTutorialStep === 2 && tutorialAwaitingPractice) {
      advanceTutorialObjectPractice();
      return;
    }
    if (decisionActive && !inputLocked) { setPose('idle'); choose('report'); }
  });
  $('#inspectFromChoice').addEventListener('click', () => openInspection('choice'));
  $('#close').addEventListener('click', () => { if (inspectionStage >= 3) showPostInspectionChoices(); });
  $('#askItem').addEventListener('click', askAboutItem);
  $('#continueSilently').addEventListener('click', () => {
    document.body.classList.remove('post-inspection-choice');
    $('#postInspectChoices').classList.add('hidden');
    beginDialogue(hurryLines, openChoices);
  });
  $('#askReason').addEventListener('click', () => {
    $('#postInspectChoices').classList.add('hidden');
    document.body.classList.remove('post-inspection-choice');
    askAboutItem();
  });
  $('#decisionTutorial').addEventListener('click', (event) => {
    if (event.target.closest('button')) return;
    if (tutorialTyping) finishTutorialTyping();
  });
  $('#tutorialPrimary').addEventListener('click', () => {
    if (tutorialTyping || tutorialAwaitingPractice) return;
    tutorialAwaitingPractice = true;
    document.body.classList.add('tutorial-practice');
    $('#decisionTutorial').classList.add('hidden');
    $('#tutorialChoices').classList.add('hidden');
    const target = $(decisionTutorialSteps[decisionTutorialStep].target);
    target.focus({ preventScroll: true });
  });
  document.querySelectorAll('[data-choice]').forEach((button) => button.addEventListener('click', () => choose(button.dataset.choice)));
  $('#resultNext').addEventListener('click', beginCustomerDeparture);
  $('#fold').addEventListener('click', showSettlement);
  $('#closeDay').addEventListener('click', () => show('end'));
  $('#restart').addEventListener('click', resetGame);
  updateStatus();
})();
