/**
 * 未来之旅 · 演示逻辑
 *
 * 规则摘要：
 *  - 探险次数 = 掷骰子次数；开宝箱、问号事件不计入
 *  - 阶段奖励档位：10 / 20 / 35，从棋盘宝箱进入页面领取
 *  - 连抽固定 10 次
 *  - 收集格 0/4，满则变绿；Q 币格给整数金币；问号：前进2 / 后退1 / 下格双倍
 *  - 故障演练：开宝箱被误计为探险次数（演示为 +3 且红字）
 */
(() => {
  const REDUCE = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MILESTONES = [10, 20, 35];
  const MILE_REWARDS = { 10: 80, 20: 180, 35: 400 };
  const STORAGE_KEY = 'journey-demo-v1';

  const ITEMS = [
    { id: 'gear', name: '引擎零件', desc: '演示道具：可在正式活动中兑换增益。', qty: 1, icon: 'item-gear' },
    { id: 'token', name: '紫晶代币', desc: '演示道具：活动代币，仅展示数量。', qty: 50, icon: 'item-token' },
    { id: 'boot', name: '火箭靴', desc: '演示道具：额外前进机会（本页不可用）。', qty: 6, icon: 'item-boot' },
    { id: 'crystal', name: '冰晶碎片', desc: '演示道具：收集用于兑换外观。', qty: 12, icon: 'item-crystal' },
  ];

  // Snow-face centers, clockwise from the flag, in the 586 × 500 board plane.
  // The 28-stop route extends the two long runs by one reference stride each.
  const RING = [
    [183,467], [231,498], [280,530], [325,493], [374,525], [421,556], [471,589],
    [520,622], [476,657], [525,688], [480,723], [433,755], [482,788], [436,823],
    [391,857], [343,829], [299,860], [250,831], [202,799], [155,766], [107,734],
    [58,703], [100,669], [52,636], [97,602], [144,568], [95,536], [139,501],
  ];
  // 格子类型分布（index 0 = 起点）
  const TYPE_PATTERN = [
    'start', 'collect', 'collect', 'coin', 'collect', 'question', 'collect', 'coin',
    'collect', 'chest', 'collect', 'coin', 'collect', 'question',
    'collect', 'coin', 'collect', 'collect', 'chest', 'collect', 'question', 'coin',
    'collect', 'collect', 'coin', 'collect', 'question', 'collect',
  ];

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  const state = {
    coins: 1280,
    expedition: 0,
    claimed: {},
    pos: 0,
    tiles: [],
    busy: false,
    rush: false,
    multiN: 10,
    rewardMult: 1,
    doubleNext: false,
    fault: false,
    circuitBroken: false,
    monitor: null,
  };

  // ---------- monitor simulation ----------
  function createMonitor() {
    const expectedMinutes = [];
    const expected = [];
    const actualMinutes = [];
    const actual = [];
    let simMinute = 0;
    let tick = 0;
    let yellowStreak = 0;
    let status = 'ok'; // ok | yellow | red
    let stopped = false;
    let detectMinutes = null;
    let timer = null;
    // Ten-minute slices. Each player has a staggered expedition count.
    // Count milestone crossings during this slice, then accumulate payouts.
    const players = 10000;
    let faultTicks = 0;
    const alertCopy = $('#presetAlert p').textContent;
    let typing = null;
    function crossings(before, after) {
      let count = 0;
      for (const m of MILESTONES) if (before < m && after >= m) count++;
      return count;
    }
    function sample() {
      simMinute += 10;
      tick += 1;
      faultTicks = state.fault ? faultTicks + 1 : 0;
      let budget = 0, issued = 0;
      for (let id = 0; id < players; id++) {
        const before = (id + tick) % 100;
        const normal = crossings(before, before + 1);
        budget += normal;
        // Cohorts progressively receive the faulty release. Opening three
        // boxes incorrectly advances three additional expedition counts.
        const cohort = Math.floor(id / 100);
        const affected = state.fault && cohort < (faultTicks <= 2 ? 12 : 47);
        issued += stopped ? 0 : affected ? crossings(before,before + 4) : normal;
      }
      const expVal = expected.at(-1) + budget;
      const actVal = actual.at(-1) + issued;
      expectedMinutes.push(simMinute);
      expected.push(expVal);
      actualMinutes.push(simMinute);
      actual.push(actVal);
      if (expected.length > 180) {
        for (const series of [expectedMinutes, expected, actualMinutes, actual]) series.shift();
      }
      const ratio = issued / budget;
      const dev = Math.abs(ratio - 1);
      if (!stopped && status !== 'red') {
        if (dev > 0.5) {
          status = 'red';
          yellowStreak = 0;
          // Detection is automatic. Only the operator can pause payouts.
          detectMinutes = faultTicks * 10;
          const message = alertCopy.replace('2.4', ratio.toFixed(1));
          const paragraph = $('#presetAlert p');
          clearInterval(typing);
          paragraph.textContent = REDUCE ? message : '';
          if (!REDUCE) {
            let length = 0;
            typing = setInterval(() => {
              length += 4;
              paragraph.textContent = message.slice(0,length);
              if (length >= message.length) clearInterval(typing);
            }, 20);
          }
          $('#presetAlert').classList.remove('hidden');
          $('#btnConfirmPause').classList.remove('hidden');
          $('#btnRepair').classList.add('hidden');
          $('#detectMinutes').textContent = String(detectMinutes);
        } else if (dev > 0.3) {
          yellowStreak += 1;
          if (yellowStreak >= 2) status = 'yellow';
        } else {
          yellowStreak = 0;
          status = 'ok';
        }
      }
      if ($('#opsDrawer').classList.contains('open')) renderMonitor();
      updateRecon(expVal, actVal);
      updateAlertStatus();
    }

    function renderMonitor() {
      const el = $('#journey-chart');
      if (!el || !window.JerryMonitor) return;
      $('#simStart').textContent = (expectedMinutes[0] || 0) + ' 分钟';
      $('#simEnd').textContent = simMinute + ' 分钟';
      if (!expected.length) {
        JerryMonitor.render(el, {
          expectedMinutes: [0], expected: [0],
          actualMinutes: [0], actual: [0],
          stopped: false,
        });
        return;
      }
      JerryMonitor.render(el, {
        expectedMinutes: expectedMinutes.slice(),
        expected: expected.slice(),
        actualMinutes: actualMinutes.slice(),
        actual: actual.slice(),
        stopped,
        animate: false,
      });
    }

    function updateRecon(expVal, actVal) {
      $('#reconExpected').textContent = String(expVal);
      $('#reconActual').textContent = String(actVal);
      $('#reconDiff').textContent = String(actVal - expVal);
    }

    function updateAlertStatus() {
      const el = $('#alertStatus');
      el.classList.remove('yellow', 'red');
      if (status === 'red') {
        el.classList.add('red');
        el.textContent = stopped ? '状态：已人工确认 · 阶段奖励发放暂停' : '状态：红色预警 · 等待人工确认，仍在发放';
      } else if (status === 'yellow') {
        el.classList.add('yellow');
        el.textContent = '状态：黄色预警 · 偏离超过 30%';
      } else {
        el.textContent = stopped ? '状态：已恢复监控' : '状态：正常监控中';
      }
    }

    function start() {
      stop();
      // seed first point
      if (!expected.length) {
        expectedMinutes.push(0); expected.push(0);
        actualMinutes.push(0); actual.push(0);
        renderMonitor();
        updateRecon(0, 0);
      }
      timer = setInterval(sample, 1000); // 1s = 10 sim minutes
    }

    function stop() {
      if (timer) clearInterval(timer);
      timer = null;
    }

    function pausePayouts() {
      if (status !== 'red' || stopped) return;
      stopped = state.circuitBroken = true;
      document.body.classList.add('circuit-break');
      clearInterval(typing);
      $('#presetAlert p').textContent = '运营已确认异常，阶段奖励已暂停。核对开宝箱的计数逻辑后，可修复并恢复发放。';
      $('#btnConfirmPause').classList.add('hidden');
      $('#btnRepair').classList.remove('hidden');
      $('#btnRepair').disabled = false;
      updateClaimButton();
      updateAlertStatus();
      renderMonitor();
    }

    function resetCurves() {
      stop();
      expectedMinutes.length = 0;
      expected.length = 0;
      actualMinutes.length = 0;
      actual.length = 0;
      simMinute = 0; faultTicks = 0; tick = 0; yellowStreak = 0;
      status = 'ok'; stopped = false; detectMinutes = null;
      state.circuitBroken = false;
      document.body.classList.remove('circuit-break');
      clearInterval(typing);
      $('#presetAlert').classList.add('hidden');
      $('#btnConfirmPause').classList.add('hidden');
      $('#btnRepair').classList.remove('hidden');
      $('#btnRepair').disabled = true;
      $('#detectMinutes').textContent = '—';
      updateAlertStatus();
      start();
    }

    function repair() {
      state.fault = false;
      $('#faultSwitch').checked = false;
      $('#faultSwitch').removeAttribute('checked');
      stopped = false;
      faultTicks = 0;
      state.circuitBroken = false;
      document.body.classList.remove('circuit-break');
      status = 'ok';
      yellowStreak = 0;
      clearInterval(typing);
      $('#presetAlert').classList.add('hidden');
      $('#btnConfirmPause').classList.add('hidden');
      $('#btnRepair').classList.remove('hidden');
      $('#btnRepair').disabled = true;
      updateClaimButton();
      updateAlertStatus();
      // continue sampling; next points return toward expected
    }

    return { start, stop, resetCurves, pausePayouts, repair, renderMonitor, getDetect: () => detectMinutes };
  }

  // ---------- UI helpers ----------
  function toast(msg, ms = 1800) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.add('hidden'), ms);
  }

  function openModal(html) {
    const root = $('#modalRoot');
    root.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="summaryTitle">${html}</div>`;
    root.querySelector('h3').id = 'summaryTitle';
    root.classList.add('open');
    root.querySelector('.modal-actions button')?.focus({preventScroll:true});
    root.onclick = (e) => { if (e.target === root) root.querySelector(".modal-actions button")?.click(); };
  }
  function closeModal() {
    $('#modalRoot').classList.remove('open');
    $('#modalRoot').innerHTML = '';
  }

  function picture(name, cls = '') {
    return `<picture class="${cls}"><source srcset="assets/${name}.webp" type="image/webp" /><img src="assets/${name}.png" alt="" draggable="false" /></picture>`;
  }

  // ---------- board ----------
  function initTiles() {
    state.tiles = TYPE_PATTERN.map((type, i) => ({
      type,
      progress: type === 'collect' ? 0 : 0,
      full: false,
      index: i,
    }));
  }

  function renderBoard() {
    const board = $('#board');
    $('#boardStage').appendChild($('#hero'));
    board.innerHTML = '';
    const frag = document.createDocumentFragment();
    const shadows = document.createElement('div');
    shadows.className = 'board-shadows';
    frag.appendChild(shadows);
    for (const [i,t] of state.tiles.entries()) {
      const el = document.createElement('div');
      const [x,y] = RING[i];
      el.className = 'tile tile-' + t.type + (t.full ? ' collect-full' : '');
      el.dataset.index = i;
      el.style.setProperty('--phase', (-i * .37) + 's');
      el.style.left = x / 5.86 + '%';
      el.style.top = (y - 400) / 5 + '%';
      el.style.zIndex = Math.round(y);
      const shadow = document.createElement('div');
      shadow.className = 'pad-shadow';
      shadow.style.left = el.style.left;
      shadow.style.top = el.style.top;
      shadows.appendChild(shadow);
      if (t.type === 'collect') {
        el.innerHTML = '<i class="stamp">' + ['◇','⬡','△'][i % 3] + '</i><span class="prog">' + t.progress + '/4</span>';
      } else {
        el.innerHTML = {coin:'<i class="gold">Q</i>',question:'<i class="stamp event">?</i>',start:'<i class="banner"></i>',chest:'<i class="box"><b></b></i>'}[t.type];
      }
      if (!REDUCE) el.animate([
        { translate:'-50% 12%',opacity:0 }, {translate:'-50% -40%',opacity:1,offset:.76},
        {translate:'-50% -34.314%',opacity:1}
      ], { duration:335,delay:i*15,fill:'backwards',easing:'ease-out' });
      frag.appendChild(el);
    }
    board.appendChild(frag);
    placeHero(false);
    mountRollAnchor();
    showRollCard(0);
  }

  function loopCenterPercent() {
    let sx = 0;
    let sy = 0;
    for (const [x, y] of RING) {
      sx += x / 5.86;
      sy += (y - 400) / 5;
    }
    return { x: sx / RING.length, y: sy / RING.length };
  }

  function mountRollAnchor() {
    const board = $('#board');
    const anchor = document.createElement('div');
    anchor.id = 'rollAnchor';
    anchor.className = 'roll-anchor';
    const center = loopCenterPercent();
    anchor.style.left = center.x + '%';
    anchor.style.top = center.y + '%';
    anchor.innerHTML = '<div class="roll-card hidden" id="rollCard" aria-live="polite" aria-hidden="true"><div class="rest-die" aria-hidden="true"><div class="dice3d"></div></div><span id="rollNum"></span></div>';
    board.appendChild(anchor);
  }

  function hideRollCard() {
    const card = $('#rollCard');
    if (!card) return;
    card.classList.add('hidden');
    card.classList.remove('pop');
    card.setAttribute('aria-hidden', 'true');
  }

  function showRollCard(value) {
    const card = $('#rollCard');
    if (!card) return;
    const die = card.querySelector('.dice3d');
    const face = FACE_ROT[value || 5];
    die.innerHTML = $('#dice3d').innerHTML;
    die.style.transform = 'rotateX(-15deg) rotateY(24deg) rotateX(' + face.x + 'deg) rotateY(' + face.y + 'deg)';
    $('#rollNum').textContent = value ? '前进 ' + value + ' 格' : '';
    card.classList.remove('pop');
    card.classList.remove('hidden');
    card.setAttribute('aria-hidden', 'false');
    void card.offsetWidth;
    card.classList.add('pop');
  }

  function tileEl(i) {
    return $(`.tile[data-index="${i}"]`);
  }

  function placeHero(animate) {
    const hero = $('#hero');
    if (hero.parentElement !== $('#board')) $('#board').appendChild(hero);
    const tile = tileEl(state.pos);
    $('#board .active')?.classList.remove('active');
    tile.classList.add('active');
    hero.style.transitionDuration = animate && !REDUCE ? hero.style.getPropertyValue('--hop') : '0s';
    hero.style.left = tile.style.left;
    hero.style.top = tile.style.top;
    hero.style.zIndex = Number(tile.style.zIndex) + 1;
  }

  function cameraFollow() {
    const [x,y] = RING[state.pos];
    $('#board').style.translate = (290-x)*.012+'px '+(650-y)*.012+'px';
  }

  // ---------- stars / snow ----------
  function initDecor() {
    const stars = $('#stars');
    stars.innerHTML = '';
    for (let i = 0; i < 28; i++) {
      const s = document.createElement('span');
      s.className = 'star';
      s.style.left = Math.random() * 100 + '%';
      s.style.top = Math.random() * 55 + '%';
      s.style.animationDelay = (Math.random() * 2.8) + 's';
      stars.appendChild(s);
    }
    const snow = $('#snow');
    snow.innerHTML = '';
    if (REDUCE) return;
    for (let i = 0; i < 18; i++) {
      const f = document.createElement('span');
      f.className = 'flake';
      f.textContent = '❄';
      f.style.left = Math.random() * 100 + '%';
      f.style.animationDuration = (6 + Math.random() * 8) + 's';
      f.style.animationDelay = (-Math.random() * 8) + 's';
      f.style.fontSize = (7 + Math.random() * 8) + 'px';
      f.style.opacity = String(0.35 + Math.random() * 0.4);
      snow.appendChild(f);
    }
  }

  function renderItems() {
    const bar = $('#itemBar');
    bar.innerHTML = ITEMS.map((it) => `
      <button type="button" class="item-slot" data-item="${it.id}" role="listitem" aria-label="${it.name}">
        ${picture(it.icon)}
        <span class="qty">${it.qty}</span>
      </button>`).join('');
  }

  function setCoins(n, animate) {
    const el = $('#coinBal');
    cancelAnimationFrame(setCoins.frame);
    const from = Number(el.textContent);
    state.coins = Math.max(0, Math.round(n));
    if (!animate || REDUCE || state.rush) {
      el.textContent = String(state.coins);
      return;
    }
    const start = performance.now();
    const dur = 450;
    const diff = state.coins - from;
    function frame(t) {
      const p = Math.min(1, (t - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = String(Math.round(from + diff * eased));
      if (p < 1) setCoins.frame = requestAnimationFrame(frame);
    }
    setCoins.frame = requestAnimationFrame(frame);
  }

  function updateMileUI() {
    const e = state.expedition;
    $('#mileText').textContent = `${Math.min(e, 35)}/35`;
    $('#mileBarFill').style.width = `${Math.min(100, (e / 35) * 100)}%`;
    updateClaimButton();
    const badge = $('#btnMileProgress');
    if (badge.classList.contains('claimable') && !REDUCE) {
      badge.classList.remove('bounce');
      void badge.offsetWidth;
      badge.classList.add('bounce');
    }
  }

  function updateClaimButton() {
    const claimable = MILESTONES.some((m) => state.expedition >= m && !state.claimed[m]) && !state.circuitBroken;
    $('#mileDot').classList.toggle('hidden', !claimable);
    const badge = $('#btnMileProgress');
    badge.classList.toggle('claimable', claimable);
    badge.classList.toggle('paused', !!state.circuitBroken);
    const page = $('#stagePage');
    if (page && !page.classList.contains('hidden')) renderStagePage();
  }

  function renderStagePage() {
    const exp = state.expedition;
    const done = MILESTONES.every((m) => state.claimed[m]);
    $('#stageCount').textContent = exp;
    $('#stagePage').style.setProperty('--progress', Math.min(1, exp/35)*360 + 'deg');
    $('#stageLead').textContent = `已探险 ${exp} 次 · 余额 ${state.coins} 演示币`;
    $('#stagePause').classList.toggle('hidden', !state.circuitBroken);
    const rows = MILESTONES.map((m) => {
      const gain = MILE_REWARDS[m] * state.rewardMult;
      const claimed = !!state.claimed[m];
      const reached = exp >= m;
      let action;
      if (claimed) action = '<span class="stage-state">已领取</span>';
      else if (!reached) action = `<span class="stage-state">还差 ${m - exp} 次</span>`;
      else if (state.circuitBroken) action = '<button type="button" class="stage-claim" disabled>暂停发放</button>';
      else action = `<button type="button" class="stage-claim" data-mile="${m}">领取</button>`;
      const cls = claimed ? ' is-claimed' : reached ? ' is-ready' : '';
      return `<article class="stage-tier${cls}"><span class="tier-chest" aria-hidden="true"></span><div><b>${m} 次阶段奖励</b><span>+${gain} 演示币</span></div>${action}</article>`;
    }).join('');
    const note = done ? '<p class="stage-done">三个阶段都已领取</p>' : '';
    $('#stageList').innerHTML = rows + note;
  }

  let stageOpener = null;
  function openStagePage(opener) {
    stageOpener = opener || $('#btnMileProgress');
    renderStagePage();
    const page = $('#stagePage');
    page.classList.remove('hidden');
    page.setAttribute('aria-hidden', 'false');
    $('#stageBack').focus();
  }
  function closeStagePage() {
    const page = $('#stagePage');
    const wasOpen = page && !page.classList.contains('hidden');
    if (!page) return;
    page.classList.add('hidden');
    page.setAttribute('aria-hidden', 'true');
    if (wasOpen && stageOpener && stageOpener.focus) stageOpener.focus();
  }
  function claimMilestone(m) {
    if (state.circuitBroken) {
      toast('奖励发放已暂停');
      return;
    }
    if (state.claimed[m] || state.expedition < m) return;
    state.claimed[m] = true;
    const gain = MILE_REWARDS[m] * state.rewardMult;
    setCoins(state.coins + gain, true);
    toast(`领取 ${m} 次阶段奖励 +${gain}`);
    updateMileUI();
    gameStage.play([523,784,1047],.28);
    if (!REDUCE) $('#stageLead').animate([{transform:'scale(1.09)',color:'#fff'},{transform:'none',color:'#ffe9a0'}],{duration:450});
    persist();
  }

  // ---------- dice ----------
  const PIPS = {
    1: [[50, 50]],
    2: [[28, 28], [72, 72]],
    3: [[28, 28], [50, 50], [72, 72]],
    4: [[28, 28], [72, 28], [28, 72], [72, 72]],
    5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
    6: [[28, 22], [72, 22], [28, 50], [72, 50], [28, 78], [72, 78]],
  };
  // Rotations that bring each pip face toward the camera. Same order as the face classes.
  const FACE_ROT = {
    1: { x: 0, y: 0 },
    2: { x: 0, y: -90 },
    3: { x: 0, y: 180 },
    4: { x: 0, y: 90 },
    5: { x: -90, y: 0 },
    6: { x: 90, y: 0 },
  };

  function buildDice() {
    const dice = $('#dice3d');
    dice.innerHTML = [1, 2, 3, 4, 5, 6].map((n) => {
      const pips = PIPS[n].map(([x, y]) => `<i style="left:${x}%;top:${y}%"></i>`).join('');
      return `<div class="face f${n}">${pips}</div>`;
    }).join('');
  }

  function showDice(value, originEl, fast) {
    return new Promise((resolve) => {
      hideRollCard();
      const phone = $('#phoneStage');
      const flight = $('#diceFlight');
      const mover = $('#diceMover');
      const shadow = $('#diceShadow');
      const dice = $('#dice3d');
      const phoneBox = phone.getBoundingClientRect();
      const from = originEl.getBoundingClientRect();
      const anchor = $('#rollAnchor').getBoundingClientRect();
      const x0 = from.left + from.width / 2 - phoneBox.left;
      const y0 = from.top + 2 - phoneBox.top;
      const x1 = anchor.left - phoneBox.left;
      const y1 = anchor.top - phoneBox.top;
      const end = FACE_ROT[value];
      const turnX = 720 + (Math.random() < 0.5 ? 360 : 0);
      const turnY = 720 + (Math.random() < 0.5 ? 0 : 360);
      const turnZ = 360 + (Math.random() < 0.5 ? 360 : 0);
      const dur = REDUCE || state.rush ? 0 : (fast ? 310 : 820);
      const arc = Math.min(phoneBox.height * .2, fast ? 74 : 144);
      if (dur) gameStage.play([231,311],.085,.048,'triangle');

      function place(p) {
        let along;
        let height;
        if (p < 0.62) {
          const u = p / 0.62;
          along = 1 - Math.pow(1 - u, 2);
          height = 4 * u * (1 - u) * arc;
        } else if (p < 0.82) {
          const u = (p - 0.62) / 0.2;
          along = 1;
          height = Math.sin(u * Math.PI) * (fast ? 16 : 26);
        } else {
          const u = (p - 0.82) / 0.18;
          along = 1;
          height = Math.sin(u * Math.PI) * (fast ? 6 : 10);
        }
        const x = x0 + (x1 - x0) * along;
        const y = y0 + (y1 - y0) * along;
        const settle = Math.min(1, p / 0.9);
        const k = 1 - Math.pow(1 - settle, 3);
        mover.style.transform = `translate3d(${x}px,${y-height}px,0) scale(${.62+.43*height/arc})`;
        dice.style.transform = `rotateX(-15deg) rotateY(24deg) rotateX(${end.x + (1 - k) * turnX}deg) rotateY(${end.y + (1 - k) * turnY}deg) rotateZ(${(1 - k) * turnZ}deg)`;
        const lift = Math.min(1, height / (arc || 1));
        const scale = 1 - 0.42 * lift;
        shadow.style.left = x + 'px';
        shadow.style.top = (y + 20) + 'px';
        shadow.style.opacity = String(0.32 + 0.38 * (1 - lift));
        shadow.style.transform = `translate(-50%, -50%) scale(${scale})`;
      }

      place(0);
      flight.classList.remove('hidden');
      flight.setAttribute('aria-hidden', 'false');
      if (dur === 0) {
        flight.classList.add('hidden');
        flight.setAttribute('aria-hidden', 'true');
        showRollCard(value);
        resolve();
        return;
      }
      const t0 = performance.now();
      function frame(now) {
        const p = state.rush ? 1 : Math.min(1, (now - t0) / dur);
        place(p);
        if (p < 1) requestAnimationFrame(frame);
        else {
          flight.classList.add('hidden');
          flight.setAttribute('aria-hidden', 'true');
          if (!state.rush) gameStage.play([415,623],.105,.046,'triangle');
          showRollCard(value);
          resolve();
        }
      }
      requestAnimationFrame(frame);
    });
  }

  function sparksAtTile(i) {
    if (REDUCE || state.rush) return;
    const el = tileEl(i);
    const fx = $('#fxLayer');
    if (!el || !fx) return;
    const stage = $('#boardStage').getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2 - stage.left;
    const cy = r.top + r.height / 2 - stage.top;
    for (let k = 0; k < 8; k++) {
      const s = document.createElement('span');
      s.className = 'spark';
      const ang = (Math.PI * 2 * k) / 8;
      s.style.left = cx + 'px';
      s.style.top = cy + 'px';
      s.style.setProperty('--dx', Math.cos(ang) * (16 + Math.random() * 18) + 'px');
      s.style.setProperty('--dy', Math.sin(ang) * (12 + Math.random() * 16) + 'px');
      fx.appendChild(s);
      setTimeout(() => s.remove(), 520);
    }
  }

  function wait(ms) {
    return state.rush || REDUCE ? Promise.resolve() : new Promise(r => setTimeout(r, ms));
  }

  function travelLog(message) {
    const log = $('#travelLog');
    log.textContent = message;
    if (!REDUCE && !state.rush && log.animate) log.animate([{opacity:.45,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:190});
  }

  async function jumpTo(nextIndex, fast) {
    const hero = $('#hero');
    const board = $('#board');
    const from = RING[state.pos];
    state.pos = (nextIndex + RING.length) % RING.length;
    const to = RING[state.pos];
    const dx = (to[0] - from[0]) * board.clientWidth / 586;
    const dy = (to[1] - from[1]) * board.clientHeight / 500;
    const dir = dx < 0 ? -1 : 1;
    hero.querySelector('picture').style.transform = 'scaleX(' + dir + ')';
    placeHero(false);
    cameraFollow();
    if (REDUCE || state.rush || !hero.animate) return;
    // Each hop follows the tile plane in x/y, with a separate parabolic height.
    const duration = fast ? 102 : 220;
    const lift = Math.max(14, board.clientWidth * (fast ? .038 : .068));
    const frames = Array.from({length:13}, (_,frame) => {
      const t = frame / 12;
      return { transform:`translate3d(${(t-1)*dx*dir}px, ${(t-1)*dy-4*lift*t*(1-t)}px, 0) rotate(${dir*5*Math.sin(Math.PI*t)}deg)` };
    });
    hero.querySelector('.hero-glow').animate([
      {transform:`translate(${-dx}px,${-dy}px)`},
      {transform:`translate(${-dx/2}px,${-dy/2}px) scale(.54)`,opacity:.28},
      {transform:'none'}
    ],{duration});
    // Keep the shadow on the board, independent of the character's height.
    const sprite = hero.querySelector('img');
    sprite.animate(frames,{duration,easing:'linear'});
    await wait(duration);
    if (state.rush) return;
    const tile = tileEl(state.pos);
    tile.classList.remove('press');
    void tile.offsetWidth;
    tile.classList.add('press');
    const ring = document.createElement('span');
    ring.className = 'ice-wave';
    tile.appendChild(ring);
    setTimeout(()=>ring.remove(),410);
    gameStage.play([370+state.pos%5*36],.099,0,'triangle');
    sparksAtTile(state.pos);
    if (!fast) await wait(38);
  }

  function flyCoinToBalance(fromIndex) {
    if (REDUCE || state.rush) return Promise.resolve();
    return new Promise((resolve) => {
      const el = tileEl(fromIndex);
      const bal = $('#coinBalWrap');
      const fx = $('#fxLayer');
      if (!el || !bal || !fx) { resolve(); return; }
      const stage = $('#boardStage').getBoundingClientRect();
      const a = el.getBoundingClientRect();
      const b = bal.getBoundingClientRect();
      const x0 = a.left + a.width / 2 - stage.left;
      const y0 = a.top + a.height / 3 - stage.top;
      const x1 = b.left + b.width / 2 - stage.left;
      const y1 = b.top + b.height / 2 - stage.top;
      const coin = document.createElement('div');
      coin.className = 'fly-coin';
      coin.textContent = 'Q';
      fx.appendChild(coin);
      const t0 = performance.now();
      const dur = state.multiRun ? 180 : 425;
      function frame(t) {
        const p = Math.min(1, (t - t0) / dur);
        const e = 1 - Math.pow(1 - p, 2);
        const cx = x0 + (x1 - x0) * e;
        const cy = y0 + (y1 - y0) * e - 240 * e * (1 - e);
        coin.style.transform = `translate3d(${cx-9}px,${cy-9}px,0) rotateY(${p*720}deg) scale(${1+.5*Math.sin(p*Math.PI)})`;
        if (p < 1) requestAnimationFrame(frame);
        else {
          coin.remove();
          gameStage.play([784,1047],.25,.06);
          bal.animate([{transform:'scale(1)'},{transform:'scale(1.12)'},{transform:'none'}],{duration:240});
          resolve();
        }
      }
      requestAnimationFrame(frame);
    });
  }

  async function resolveTile(fast, summary) {
    const tile = state.tiles[state.pos];
    const mult = state.rewardMult * (state.doubleNext ? 2 : 1);
    state.doubleNext = false;

    if (tile.type === 'collect') {
      if (!fast) travelLog(tile.full ? '这个收集格已点亮' : '收集进度  ' + (tile.progress+1) + ' / 4');
      if (!tile.full) {
        tile.progress = Math.min(4, tile.progress + 1);
        const tel = tileEl(state.pos);
        const prog = tel && tel.querySelector('.prog');
        if (prog) {
          prog.textContent = `${tile.progress}/4`;
          prog.classList.remove('jump');
          void prog.offsetWidth;
          prog.classList.add('jump');
        }
        if (tile.progress >= 4) {
          tile.full = true;
          // swap art to green collect
          if (tel) {
            tel.classList.add('collect-full');
            const halo = document.createElement('span');
            halo.className = 'halo';
            tel.appendChild(halo);
            setTimeout(() => halo.remove(), 800);
          }
          const gain = 20 * mult;
          summary.collect += gain;
          if (!fast) travelLog('收集完成  +'+gain+' 演示币');
          if (!state.rush) gameStage.play([523,659,784],.23);
          setCoins(state.coins + gain, true);
        }
      }
      await wait(fast ? 40 : 180);
      return;
    }

    if (tile.type === 'coin') {
      const gain = (15 + Math.floor(Math.random() * 10)) * mult;
      summary.coins += gain;
      if (!fast) travelLog('金币格  +'+gain+' 演示币');
      await flyCoinToBalance(state.pos);
      setCoins(state.coins + gain, true);
      await wait(fast ? 40 : 120);
      return;
    }

    if (tile.type === 'start' && !fast) travelLog('回到起点，继续探险');
    if (tile.type === 'question') {
      const roll = Math.floor(Math.random() * 3);
      if (roll === 0) {
        if (!fast) toast('问号事件：前进 2 格');
        summary.events.push('前进2');
        for (let k = 0; k < 2; k++) await jumpTo(state.pos + 1, fast);
        await resolveTile(fast, summary);
      } else if (roll === 1) {
        if (!fast) toast('问号事件：后退 1 格');
        summary.events.push('后退1');
        await jumpTo(state.pos - 1, fast);
        await resolveTile(fast, summary);
      } else {
        if (!fast) travelLog('问号事件 · 下一格奖励双倍');
        summary.events.push('双倍');
        state.doubleNext = true;
      }
      await wait(fast ? 40 : 120);
      return;
    }

    if (tile.type === 'chest') {
      await openChest(fast, summary, mult);
      return;
    }
  }

  async function openChest(fast, summary, mult) {
    const tel = tileEl(state.pos);
    if (tel && !REDUCE && !state.rush) {
      tel.animate(
        [{ transform: 'rotate(0)' }, { transform: 'rotate(-4deg)' }, { transform: 'rotate(4deg)' }, { transform: 'rotate(0)' }],
        { duration: fast ? 120 : 420, iterations: fast ? 1 : 2 }
      );
    }
    await wait(fast ? 60 : 350);

    tel.classList.add("opened");
    // fault: chest counted as expedition
    if (state.fault) {
      state.expedition += 3;
      summary.faultPlus += 3;
      updateMileUI();
      {
        const fx = $('#fxLayer');
        const stage = $('#boardStage').getBoundingClientRect();
        const r = tel.getBoundingClientRect();
        const tag = document.createElement('div');
        tag.className = 'fault-plus';
        tag.textContent = '+3 探险';
        tag.style.left = (r.left + r.width / 2 - stage.left - 20) + 'px';
        tag.style.top = (r.top - stage.top) + 'px';
        fx.appendChild(tag);
        setTimeout(() => tag.remove(), 850);
      }
    }

    const gain = 40 * mult;
    summary.chests += gain;
    if (!fast) travelLog('开启宝箱  +'+gain+' 演示币');

    if (!fast) {
      openModal(`
        <h3>宝箱开启</h3>
        <div class="mini-chests"><div class="mini-chest"></div><div class="mini-chest"></div><div class="mini-chest"></div></div>
        <p>连续开出 3 个小宝箱，获得演示币 <b>${gain}</b></p>
        <div class="modal-actions"><button type="button" class="btn" id="chestOk">收下</button></div>
      `);
      await new Promise((res) => {
        $('#chestOk').onclick = () => { closeModal(); res(); };

      });
    }
    await flyCoinToBalance(state.pos);
    tel.classList.remove("opened");
    setCoins(state.coins + gain, true);
    await wait(fast ? 30 : 100);
  }

  async function doOneDraw(fast, summary, originEl) {
    const value = 1 + Math.floor(Math.random() * 6);
    summary.rolls += 1;
    summary.steps += value;
    if (!state.rush) travelLog(fast ? '自动探险  ' + summary.rolls + ' / 10' : '掷骰中…');
    if (!state.rush) await showDice(value, originEl, fast);
    if (!fast) travelLog('骰子 ' + value + ' 点 · 前进 ' + value + ' 格');
    for (let s = 0; s < value; s++) {
      await jumpTo(state.pos + 1, fast);
    }
    // expedition = dice rolls
    state.expedition += 1;
    updateMileUI();
    await resolveTile(fast, summary);
    persist();
  }

  async function runDraws(n) {
    if (state.busy) return;
    state.busy = true;
    setDrawEnabled(false);
    const fast = n > 1;
    state.multiRun = fast;
    state.rush = false;
    $('#rush').classList.toggle('hidden', !fast || REDUCE);
    $('#btnDrawMulti').hidden = fast && !REDUCE;
    const origin = n > 1 ? $('#btnDrawMulti') : $('#btnDraw1');
    const summary = { rolls: 0, steps: 0, coins: 0, chests: 0, collect: 0, events: [], faultPlus: 0 };
    try {
      for (let i = 0; i < n; i++) {
        await doOneDraw(fast, summary, origin);
      }
      if (n > 1) {
        $('#rush').classList.add('hidden');
        $('#btnDrawMulti').hidden = false;
        if (state.rush) showRollCard(0);
        const total = summary.coins + summary.chests + summary.collect;
        travelLog('十次探险完成 · 获得 ' + total + ' 演示币');
        gameStage.play([523,659,784,1047],.28);
        openModal(`
          <h3>探险结算</h3><div class="summary-total">+${total} <small>演示币</small></div>
          <div class="summary-list">
            <div><span>掷骰次数</span><b>${summary.rolls}</b></div>
            <div><span>前进格数</span><b>${summary.steps}</b></div>
            <div><span>金币格</span><b>+${summary.coins}</b></div>
            <div><span>宝箱</span><b>+${summary.chests}</b></div>
            <div><span>收集完成</span><b>+${summary.collect}</b></div>
            ${summary.faultPlus ? `<div style="color:#E5483A"><span>故障误计探险</span><b>+${summary.faultPlus}</b></div>` : ''}
          </div>
          <div class="modal-actions"><button type="button" class="btn" id="sumOk">继续探险</button></div>
        `);
        await new Promise((res) => {
          $('#sumOk').onclick = () => { closeModal(); res(); };
        });
      }
    } finally {
      $('#diceFlight').classList.add('hidden');
      state.busy = state.rush = state.multiRun = false;
      $('#rush').classList.add('hidden');
      $('#btnDrawMulti').hidden = false;
      setDrawEnabled(true);
      updateClaimButton();
    }
  }

  function setDrawEnabled(on) {
    $('#btnReset').disabled = !on;
    $('#btnRewardMult').disabled = !on;
    $('#btnMilestoneChest').disabled = !on;
    $('#btnMileProgress').disabled = !on;
    $('#btnRules').disabled = !on;
    $('#btnDraw1').disabled = !on;
    $('#btnDrawMulti').disabled = !on;
  }

  // ---------- ops drawer ----------
  function openOps(open) {
    const drawer = $('#opsDrawer');
    const mask = $('#opsMask');
    if (open) {
      drawer.classList.add('open');
      drawer.setAttribute('aria-hidden', 'false');
      mask.classList.remove('hidden');
      state.monitor && state.monitor.renderMonitor();
    } else {
      drawer.classList.remove('open');
      drawer.setAttribute('aria-hidden', 'true');
      mask.classList.add('hidden');
    }
  }

  // ---------- persist ----------
  function persist() {
    const data = {
      coins: state.coins,
      expedition: state.expedition,
      claimed: state.claimed,
      pos: state.pos,
      tiles: state.tiles.map((t) => ({ type: t.type, progress: t.progress, full: t.full })),
      multiN: state.multiN,
      rewardMult: state.rewardMult,
      doubleNext: state.doubleNext,
    };
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (_) {}
  }

  function restore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      state.doubleNext = !!data.doubleNext;
      state.coins = Math.round(data.coins ?? 1280);
      state.expedition = data.expedition ?? 0;
      state.claimed = data.claimed || {};
      state.pos = data.pos ?? 0;
      state.multiN = 10;
      state.rewardMult = data.rewardMult ?? 1;
      if (Array.isArray(data.tiles) && data.tiles.length === 28) {
        state.tiles = data.tiles.map((t, i) => ({
          type: TYPE_PATTERN[i],
          progress: t.progress || 0,
          full: !!t.full,
          index: i,
        }));
      }
      return true;
    } catch (_) { return false; }
  }

  function resetAll() {
    if (state.busy) return;
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* in-memory demo */ }
    state.coins = 1280;
    state.expedition = 0;
    state.claimed = {};
    state.pos = 0;
    state.rewardMult = 1;
    state.doubleNext = false;
    state.fault = false;
    state.circuitBroken = false;
    document.body.classList.remove('circuit-break');
    $('#faultSwitch').checked = false;
    $('#faultSwitch').removeAttribute('checked');
    initTiles();
    renderBoard();
    $('#hero picture').style.transform = '';
    cameraFollow();
    setCoins(state.coins, false);
    updateMileUI();
    state.multiN = 10;
    showRollCard(0);
    travelLog('掷骰前进，探险 10 次领取首个宝箱');
    closeStagePage();
    $('#btnRewardMult').setAttribute('aria-pressed', 'false');
    $('#btnRewardMult').textContent = '×1';
    state.monitor && state.monitor.resetCurves();
    updateClaimButton();
    toast('已重置演示数据');
  }

  // ---------- wire ----------
  function bind() {
    $('#btnReset').onclick = resetAll;
    $('#btnStepPlus').onclick = () => toast('演示版步数卡无限，不扣减');
    $('#btnRules').onclick = () => {
      openModal(`
        <h3>未来之旅规则</h3>
        <ul>
          <li><b>探险次数 = 掷骰子次数</b>；开宝箱、问号事件不计入。</li>
          <li>到达阶段 10 / 20 / 35 次，点棋盘左上角宝箱打开阶段奖励页面领取。</li>
          <li>收集格累计 4 次变绿；金币格获得演示币；问号触发随机事件。</li>
          <li>所有余额均为整数，故障演练开启时，每次开宝箱额外计入 3 次探险。</li>
        </ul>
        <div class="modal-actions"><button type="button" class="btn" id="rulesOk">知道了</button></div>
      `);
      $('#rulesOk').onclick = closeModal;
    };

    $('#rush').onclick = () => {
      state.rush = true;
      $('#rush').classList.add('hidden');
    };
    $('#btnDraw1').onclick = () => runDraws(1);
    $('#btnDrawMulti').onclick = () => runDraws(10);

    $('#btnRewardMult').onclick = () => {
      const on = $('#btnRewardMult').getAttribute('aria-pressed') === 'true';
      if (on) {
        state.rewardMult = 1;
        $('#btnRewardMult').setAttribute('aria-pressed', 'false');
      } else {
        state.rewardMult = 6;
        $('#btnRewardMult').setAttribute('aria-pressed', 'true');
      }
      $('#btnRewardMult').textContent = '×' + state.rewardMult;
      updateClaimButton();
      persist();
    };

    $('#itemBar').onclick = (e) => {
      const btn = e.target.closest('[data-item]');
      if (!btn) return;
      const it = ITEMS.find((x) => x.id === btn.dataset.item);
      if (it) toast(`${it.name}：${it.desc}`);
    };

    $('#stageList').onclick = (e) => {
      const btn = e.target.closest('[data-mile]');
      if (!btn || btn.disabled) return;
      claimMilestone(Number(btn.dataset.mile));
    };
    $('#stageBack').onclick = closeStagePage;
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if ($('#opsDrawer').classList.contains('open')) openOps(false);
      else if ($('#modalRoot').classList.contains('open')) $('#modalRoot .modal-actions button')?.click();
      else if (!$('#stagePage').classList.contains('hidden')) closeStagePage();
    });
    $('#btnMilestoneChest').onclick = (e) => openStagePage(e.currentTarget);
    $('#btnMileProgress').onclick = (e) => openStagePage(e.currentTarget);

    $('#btnOps').onclick = () => openOps(true);
    $('#opsClose').onclick = () => openOps(false);
    $('#opsMask').onclick = () => openOps(false);

    $('#faultSwitch').onchange = (e) => {
      state.fault = !!e.target.checked;
      if (state.fault) {
        e.target.setAttribute('checked', '');
        toast('故障已开启：开宝箱将误计探险次数', 2200);
      } else {
        e.target.removeAttribute('checked');
        state.monitor.repair();
      }
    };
    $('#btnConfirmPause').onclick = () => state.monitor.pausePayouts();
    $('#btnRepair').onclick = () => {
      state.monitor && state.monitor.repair();
      toast('已修复计数逻辑，恢复发放');
      updateClaimButton();
    };
  }

  function boot() {
    initDecor();
    initTiles();
    const ok = restore();
    if (!ok) initTiles();
    renderItems();
    buildDice();
    renderBoard();
    setCoins(state.coins, false);
    state.multiN = 10;
    $('#btnRewardMult').setAttribute('aria-pressed', state.rewardMult === 6 ? 'true' : 'false');
    $('#btnRewardMult').textContent = '×' + state.rewardMult;
    updateMileUI();
    if (state.expedition) travelLog('已探险 ' + state.expedition + ' 次 · 掷骰继续前进');
    bind();
    // place hero after layout
    requestAnimationFrame(() => { placeHero(false); cameraFollow(); });
    window.addEventListener('resize', () => placeHero(false));

    state.monitor = createMonitor();
    state.monitor.start();

    const params = new URLSearchParams(location.search);
    if (params.get('fault') === '1') {
      state.fault = true;
      const sw = $('#faultSwitch');
      sw.checked = true;
      sw.setAttribute('checked', '');
    }
    if (params.get('ops') === '1') {
      openOps(true);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
