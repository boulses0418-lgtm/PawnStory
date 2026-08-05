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

  const openingMonologue = [
    { speaker: '주인', text: '...또 독촉장이네.', pose: 'idle' },
    { speaker: '주인', text: '오늘 안에 100만원은 마련해야 해.', pose: 'idle' },
    { speaker: '주인', text: '...이번에도 손님들이 맡기는 물건으로 버텨야겠지.', pose: 'idle' },
    { speaker: '주인', text: '좋아.', pose: 'idle' },
    { speaker: '주인', text: '가게를 열자.', pose: 'idle' }
  ];

  const intro = [
    { speaker: '주인', text: '문 닫을 시간이 다 됐는데… 무슨 일이십니까?', pose: 'idle' },
    { speaker: '여인', text: '잠깐이면 돼요. 꼭 맡겨야 할 물건이 있어요.', pose: 'anxious' },
    { speaker: '주인', text: '물건부터 보여주시죠.', pose: 'idle' },
    { speaker: '여인', text: '이 반지예요. 얼마든 좋으니 오늘 안에 돈을 주세요.', pose: 'desperate', ring: true },
    { speaker: '주인', text: '은반지군요. 안쪽에… “우리 민서에게, 엄마가.”', pose: 'idle' },
    { speaker: '여인', text: '그 이름은 읽지 마세요!', pose: 'surprised' },
    { speaker: '주인', text: '실종 전단에서 본 이름입니다. 이 반지, 정말 당신 물건입니까?', pose: 'idle' },
    { speaker: '여인', text: '제 딸의 물건이에요. 아이를 찾으려면 돈이 필요해요. 제발… 결정해 주세요.', pose: 'desperate' }
  ];

  const askLines = [
    { speaker: '주인', text: '반지를 마지막으로 본 게 언제입니까?', pose: 'idle' },
    { speaker: '', text: '……', pose: 'anxious', wait: 2000 },
    { speaker: '여인', text: '민서가 사라진 날 아침이요. 그런데 이 반지는… 오늘 제 문 앞에 놓여 있었어요.', pose: 'surprised' },
    { speaker: '주인', text: '누군가 일부러 돌려놓았다는 말이군요.', pose: 'idle' }
  ];

  const outcomes = {
    trade: {
      dialogue: [
        { speaker: '주인', text: '감정가는 팔만 원. 담보 대출금으로 삼만 오천 원을 드리겠습니다.', pose: 'idle' },
        { speaker: '여인', text: '고마워요… 민서를 찾으면 반드시 돈을 갚고 반지를 찾으러 올게요.', pose: 'anxious' }
      ],
      title: '담보 대출을 승인했습니다', text: '대출금 3만 5천 원을 지급하고 감정가 8만 원의 반지를 담보로 보관했습니다.', money: -35000, collateral: 80000, loan: 35000, trust: 5,
      item: '담보 보관 · 상환 대기', pledgeStatus: 'active', headline: '실종 소녀의 반지, 전당포에 담보로 맡겨져',
      article: '전당포에 실종 학생의 것으로 추정되는 반지가 담보물로 들어왔다. 경찰은 반지의 입수 경위를 조사하고 있다.'
    },
    refuse: {
      dialogue: [
        { speaker: '주인', text: '사연이 불분명한 물건은 받을 수 없습니다.', pose: 'idle' },
        { speaker: '여인', text: '그럼… 다른 곳을 찾아볼게요. 시간이 없어요.', pose: 'desperate' }
      ],
      title: '거래를 거절했습니다', text: '돈은 지켰지만 중요한 단서와 손님을 돌려보냈습니다.', money: 0, trust: -8,
      collateral: 0, loan: 0, item: '손님이 회수', pledgeStatus: 'none', headline: '단서와 함께 사라진 의문의 여성',
      article: '지역 전당포를 찾았던 여성이 거래를 거절당한 뒤 자취를 감췄다. 반지의 행방도 알 수 없다.'
    },
    report: {
      dialogue: [
        { speaker: '주인', text: '이건 거래할 물건이 아닙니다. 경찰에 확인부터 하죠.', pose: 'idle' },
        { speaker: '여인', text: '경찰은 믿지 않아요! 하지만… 민서를 찾을 수 있다면…', pose: 'surprised' }
      ],
      title: '경찰에 신고했습니다', text: '반지를 증거물로 넘겼습니다. 현금 지출 없이 수사에 협조했습니다.', money: 0, trust: 12,
      collateral: 0, loan: 0, item: '경찰 증거물', pledgeStatus: 'evidence', headline: '전당포 주인의 신고, 실종 사건 새 국면',
      article: '전당포 주인의 신고로 중요 증거물이 확보됐다. 반지에서는 가족의 것이 아닌 지문이 발견됐다.'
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
    $('#collateralStatus').textContent = `${won(state.collateral)} / ${won(state.collateralQuota)}`;
    $('#trustStatus').textContent = state.trust;
    $('#goalProgress').textContent = `${won(state.collateral)} / ${won(state.collateralQuota)}`;
    $('#goalBar').style.width = `${Math.min(100, state.collateral / state.collateralQuota * 100)}%`;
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
      if (type === 'slide') {
        const buffer = context.createBuffer(1, Math.floor(context.sampleRate * .42), context.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
        const source = context.createBufferSource();
        const filter = context.createBiquadFilter();
        const gain = context.createGain();
        filter.type = 'lowpass'; filter.frequency.value = 850;
        gain.gain.setValueAtTime(.022, now); gain.gain.exponentialRampToValueAtTime(.001, now + .42);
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
      ? '문 앞에서 발견됐다는 증언을 들었습니다. 대출 조건과 사건 단서를 함께 판단하세요.'
      : '감정가 전체가 아니라 ₩35,000을 빌려주고 반지를 담보로 확보합니다.';
  }

  function showItemBriefing() {
    inspectReturn = 'workbench';
    show('inspect');
  }

  function startFirstCustomer() {
    clearOpeningTimers();
    openingActive = false;
    openingFinishing = false;
    document.body.classList.remove('opening-active', 'opening-monologue', 'customer-arriving');
    $('#skipOpening').classList.add('hidden');
    $('#utilityBill').className = 'utility-bill hidden';
    $('#billModal').classList.add('hidden');
    const beforeItemReveal = intro.slice(0, 4);
    const afterItemReveal = intro.slice(4);
    beginDialogue(beforeItemReveal, () => {
      revealItem(() => beginDialogue(afterItemReveal, showItemBriefing));
    });
  }

  function finishOpening(skipped = false) {
    if (openingFinishing) return;
    openingFinishing = true;
    clearOpeningTimers();
    clearTimeout(timer);
    typing = false;
    $('#dailyGoal').classList.remove('hidden');
    $('#billModal').classList.add('hidden');
    $('#utilityBill').className = 'utility-bill hidden';
    document.body.classList.remove('opening-monologue');
    updateStatus();
    if (skipped) {
      startFirstCustomer();
      return;
    }
    addOpeningTimer(() => {
      playOpeningSfx('bell');
      document.body.classList.add('customer-arriving');
      addOpeningTimer(startFirstCustomer, 1300);
    }, 800);
  }

  function beginOpeningMonologue() {
    if (!openingActive) return;
    $('#billModal').classList.add('hidden');
    $('#utilityBill').className = 'utility-bill hidden';
    document.body.classList.add('opening-monologue');
    beginDialogue(openingMonologue, () => finishOpening(false));
  }

  function beginOpening() {
    clearOpeningTimers();
    state = { ...initialState };
    openingActive = true;
    openingFinishing = false;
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
    document.body.classList.add('opening-active');
    document.body.classList.remove('opening-monologue', 'customer-arriving');
    try { getAudioContext(); } catch (_) { /* Audio is optional. */ }
    addOpeningTimer(() => {
      const bill = $('#utilityBill');
      bill.className = 'utility-bill is-arriving';
      playOpeningSfx('slide');
    }, 1000);
    addOpeningTimer(() => {
      const bill = $('#utilityBill');
      bill.className = 'utility-bill is-landed';
      playOpeningSfx('thud');
    }, 1900);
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
    $('#collateralChange').textContent = outcome.collateral ? `+ ${won(outcome.collateral)}` : '변화 없음';
    $('#trustChange').textContent = `${outcome.trust + (state.asked ? 2 : 0) >= 0 ? '+' : ''}${outcome.trust + (state.asked ? 2 : 0)}`;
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
    $('#finalTrust').textContent = `${state.trust} (${state.trust - initialState.trust >= 0 ? '+' : ''}${state.trust - initialState.trust})`;
    $('#finalItem').textContent = state.item;
    $('#settleNote').textContent = state.asked ? '손님의 추가 증언을 기록했습니다.' : '확인하지 못한 이야기가 남아 있습니다.';
    show('settlement');
  }

  function askAboutItem() {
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
    revealTimers.forEach(clearTimeout);
    revealTimers = [];
    itemReveal.className = 'item-reveal';
    $('#character').classList.remove('is-presenting');
    document.body.classList.remove('item-cinematic-lock');
    document.body.classList.remove('opening-active', 'opening-monologue', 'customer-arriving');
    inputLocked = false;
    revealRunning = false;
    deactivateWorkbenchDecision();
    state = { ...initialState };
    ring.classList.add('hidden');
    $('#askItem').textContent = '더 물어보기';
    $('#askItem').disabled = false;
    textEl.textContent = '';
    $('#dailyGoal').classList.add('hidden');
    $('#skipOpening').classList.add('hidden');
    $('#utilityBill').className = 'utility-bill hidden';
    $('#billModal').classList.add('hidden');
    updateStatus();
    show('title');
  }

  document.querySelectorAll('img').forEach((img) => {
    img.addEventListener('error', () => img.closest('.asset')?.classList.add('fallback'));
  });
  $('#start').addEventListener('click', beginOpening);
  $('#utilityBill').addEventListener('click', () => {
    if (!openingActive || !$('#utilityBill').classList.contains('is-landed')) return;
    $('#billModal').classList.remove('hidden');
  });
  $('#closeBill').addEventListener('click', beginOpeningMonologue);
  $('#skipOpening').addEventListener('click', () => { if (openingActive) finishOpening(true); });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && openingActive) finishOpening(true);
  });
  $('#dialogueBox').addEventListener('click', advanceDialogue);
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
  $('#close').addEventListener('click', () => inspectReturn === 'workbench' ? activateWorkbenchDecision() : show(inspectReturn));
  $('#askItem').addEventListener('click', askAboutItem);
  document.querySelectorAll('[data-choice]').forEach((button) => button.addEventListener('click', () => choose(button.dataset.choice)));
  $('#resultNext').addEventListener('click', showNewspaper);
  $('#fold').addEventListener('click', showSettlement);
  $('#closeDay').addEventListener('click', () => show('end'));
  $('#restart').addEventListener('click', resetGame);
  updateStatus();
})();
