/**
 * 神像祈愿 · 演示逻辑
 *
 * 阶梯奖励（演示整数，写在此处备查）：
 *  - 30 次：800 演示积分 + 5 宝箱碎片
 *  - 100 次：2500 演示积分 + 15 宝箱碎片 + 3 战犬碎片
 *  - 300 次：8000 演示积分 + 40 宝箱碎片 + 10 战犬碎片
 *  - 600 次：20000 演示积分 + 80 宝箱碎片 + 25 战犬碎片 + 1 自动合成周卡
 *
 * 宝箱开启掉落（按权重随机 1 条，全为整数）：
 *  - 青铜（10 宝箱碎片）：60% → 300 演示积分；25% → 2 宝箱碎片；15% → 1 战犬碎片
 *  - 白银（80 宝箱碎片）：50% → 1200 演示积分；30% → 8 宝箱碎片；20% → 3 战犬碎片
 *  - 黄金（1000 宝箱碎片）：45% → 8000 演示积分；30% → 40 宝箱碎片；25% → 12 战犬碎片
 *  - 战犬宝箱（100 战犬碎片）：55% → 1 战犬；30% → 5000 演示积分 + 20 战犬碎片；15% → 30 战犬碎片
 *
 * 保底：本演示未实现 pity / 保底，仅按公示概率独立抽取。
 */
(() => {
  'use strict';

  const STORAGE_KEY = 'haojie-wish-demo-v1';
  const STONE_RATE = 1000; // 1 祈愿石 = 1000 演示积分
  const DAILY_CAP = 25;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** @type {Array<{id:string,name:string,qty:number,p:number,rarity:'blue'|'purple'|'gold',icon:string,kind:string,unit:number}>} */
  const PRIZES = [
    { id: 'wardog', name: '战犬', qty: 1, p: 0.005, rarity: 'gold', icon: 'icon-wardog', kind: 'wardog', unit: 50000 },
    { id: 'dog5', name: '战犬碎片', qty: 5, p: 0.02, rarity: 'purple', icon: 'icon-dog-frag', kind: 'dogFrag', unit: 800 },
    { id: 'dog3', name: '战犬碎片', qty: 3, p: 0.03, rarity: 'purple', icon: 'icon-dog-frag', kind: 'dogFrag', unit: 800 },
    { id: 'dog1', name: '战犬碎片', qty: 1, p: 0.045, rarity: 'blue', icon: 'icon-dog-frag', kind: 'dogFrag', unit: 800 },
    { id: 'chest19', name: '宝箱碎片', qty: 19, p: 0.01, rarity: 'purple', icon: 'icon-chest-frag', kind: 'chestFrag', unit: 100 },
    { id: 'chest9', name: '宝箱碎片', qty: 9, p: 0.04, rarity: 'blue', icon: 'icon-chest-frag', kind: 'chestFrag', unit: 100 },
    { id: 'chest3', name: '宝箱碎片', qty: 3, p: 0.12, rarity: 'blue', icon: 'icon-chest-frag', kind: 'chestFrag', unit: 100 },
    { id: 'week', name: '自动合成周卡', qty: 1, p: 0.13, rarity: 'purple', icon: 'icon-weekcard', kind: 'weekcard', unit: 2000 },
    { id: 'pts', name: '演示积分', qty: 300, p: 0.60, rarity: 'blue', icon: 'icon-points', kind: 'points', unit: 1 },
  ];

  const MILESTONES = [
    { need: 30, rewards: { points: 800, chestFrag: 5 } },
    { need: 100, rewards: { points: 2500, chestFrag: 15, dogFrag: 3 } },
    { need: 300, rewards: { points: 8000, chestFrag: 40, dogFrag: 10 } },
    { need: 600, rewards: { points: 20000, chestFrag: 80, dogFrag: 25, weekcard: 1 } },
  ];

  const CHESTS = [
    {
      id: 'bronze', name: '青铜宝箱', art: 'chest-bronze',
      costType: 'chestFrag', cost: 10,
      preview: [{ icon: 'icon-points', label: '300' }, { icon: 'icon-chest-frag', label: '2' }, { icon: 'icon-dog-frag', label: '1' }],
      drops: [
        { w: 60, grant: { points: 300 } },
        { w: 25, grant: { chestFrag: 2 } },
        { w: 15, grant: { dogFrag: 1 } },
      ],
    },
    {
      id: 'silver', name: '白银宝箱', art: 'chest-silver',
      costType: 'chestFrag', cost: 80,
      preview: [{ icon: 'icon-points', label: '1200' }, { icon: 'icon-chest-frag', label: '8' }, { icon: 'icon-dog-frag', label: '3' }],
      drops: [
        { w: 50, grant: { points: 1200 } },
        { w: 30, grant: { chestFrag: 8 } },
        { w: 20, grant: { dogFrag: 3 } },
      ],
    },
    {
      id: 'gold', name: '黄金宝箱', art: 'chest-gold',
      costType: 'chestFrag', cost: 1000,
      preview: [{ icon: 'icon-points', label: '8000' }, { icon: 'icon-chest-frag', label: '40' }, { icon: 'icon-dog-frag', label: '12' }],
      drops: [
        { w: 45, grant: { points: 8000 } },
        { w: 30, grant: { chestFrag: 40 } },
        { w: 25, grant: { dogFrag: 12 } },
      ],
    },
    {
      id: 'wardog', name: '战犬宝箱', art: 'chest-wardog',
      costType: 'dogFrag', cost: 100,
      preview: [{ icon: 'icon-wardog', label: '1' }, { icon: 'icon-points', label: '5000' }, { icon: 'icon-dog-frag', label: '20' }],
      drops: [
        { w: 55, grant: { wardog: 1 } },
        { w: 30, grant: { points: 5000, dogFrag: 20 } },
        { w: 15, grant: { dogFrag: 30 } },
      ],
    },
  ];

  const MARQUEE = [
    '幸运星啊啊 抽中了【战犬】！',
    '旺财本旺 抽中了【战犬碎片×5】',
    'JerryDemo 抽中了【宝箱碎片×19】',
    '青石夜行 抽中了【自动合成周卡】',
    '小爪爪_ 抽中了【战犬碎片×3】',
    '像素胡狼 抽中了【演示积分×300】',
    '夜航员7 抽中了【宝箱碎片×9】',
    '沙盒玩家 抽中了【战犬】！',
  ];

  function defaultState() {
    return {
      points: 50000,
      stones: 20,
      chestFrag: 0,
      dogFrag: 0,
      wardog: 0,
      weekcard: 0,
      pulls: 0,
      claimed: {}, // need -> true
      dailyRedeemed: 0,
      skipAnim: false,
    };
  }

  function defaultOps() {
    const probs = {};
    const units = {};
    PRIZES.forEach((p) => { probs[p.id] = +(p.p * 100).toFixed(2); units[p.id] = p.unit; });
    return {
      probs,
      units,
      stoneCost: STONE_RATE,
      dau: 10000,
      participate: 0.30,
      pullsPerUser: 5,
      dailyGrantCap: 80000000,
      accountProfitCap: 20000,
    };
  }

  let state = load() || defaultState();
  let ops = defaultOps();
  let busy = false;
  let redeemQty = 1;

  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return { ...defaultState(), ...JSON.parse(raw) };
    } catch { return null; }
  }
  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.add('hidden'), 1800);
  }

  function asset(name) {
    return `assets/${name}.webp`;
  }

  function iconForKind(kind) {
    const map = {
      points: 'icon-points',
      chestFrag: 'icon-chest-frag',
      dogFrag: 'icon-dog-frag',
      wardog: 'icon-wardog',
      weekcard: 'icon-weekcard',
      stones: 'wish-stone',
    };
    return map[kind] || 'icon-points';
  }

  function nextMilestoneNeed(pulls) {
    for (const m of MILESTONES) {
      if (pulls < m.need) return m.need;
    }
    return MILESTONES[MILESTONES.length - 1].need;
  }

  function animateNumber(el, to, ms = 420) {
    const from = Number(String(el.textContent).replace(/[^\d-]/g, '')) || 0;
    if (from === to) { el.textContent = String(to); return; }
    if (reduceMotion) { el.textContent = String(to); return; }
    const t0 = performance.now();
    function frame(t) {
      const k = Math.min(1, (t - t0) / ms);
      const eased = 1 - Math.pow(1 - k, 3);
      el.textContent = String(Math.round(from + (to - from) * eased));
      if (k < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function renderBalances() {
    animateNumber($('#stoneBal'), state.stones);
    const sc = $('#shopChestFrag');
    const sd = $('#shopDogFrag');
    if (sc) animateNumber(sc, state.chestFrag);
    if (sd) animateNumber(sd, state.dogFrag);
    const need = nextMilestoneNeed(state.pulls);
    $('#mileProgress').textContent = `${state.pulls}/${need}`;
    $('#skipAnim').checked = !!state.skipAnim;
  }

  function buildMarquee() {
    const track = $('#marqueeTrack');
    const items = [...MARQUEE, ...MARQUEE].map((t) => `<span>${t}</span>`).join('');
    track.innerHTML = items;
  }

  function buildPrizeTrack() {
    const track = $('#prizeTrack');
    track.innerHTML = PRIZES.map((p) => `
      <div class="prize-card ${p.id === 'wardog' ? 'hl' : ''}" title="${p.name}">
        <img src="${asset(p.icon)}" alt="${p.name}" />
        <span class="qty">×${p.qty}</span>
      </div>
    `).join('');
  }

  function buildShop() {
    const grid = $('#shopGrid');
    grid.innerHTML = CHESTS.map((c) => `
      <article class="shop-card" data-chest="${c.id}">
        <img class="art" src="${asset(c.art)}" alt="${c.name}" />
        <h3>${c.name}</h3>
        <div class="shop-rewards">
          ${c.preview.map((r) => `
            <div class="r"><img src="${asset(r.icon)}" alt="" /><b>${r.label}</b></div>
          `).join('')}
        </div>
        <button type="button" class="shop-open" data-open="${c.id}">
          <img src="${asset(c.costType === 'dogFrag' ? 'icon-dog-frag' : 'icon-chest-frag')}" alt="" />
          ×${c.cost} 开启
        </button>
      </article>
    `).join('');
  }

  function setTab(name) {
    if (name === 'market') {
      toast('演示版未开放');
      return;
    }
    $$('.tab').forEach((t) => {
      const on = t.dataset.tab === name;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $('#panelWish').classList.toggle('hidden', name !== 'wish');
    $('#panelShop').classList.toggle('hidden', name !== 'shop');
    if (name === 'shop') renderBalances();
  }

  function openOverlay() {
    $('#overlay').classList.remove('hidden');
  }
  function closeOverlay() {
    $('#overlay').classList.add('hidden');
  }

  function clearModals() {
    const root = $('#modalRoot');
    root.innerHTML = '';
    closeOverlay();
  }

  function showDialog(html) {
    openOverlay();
    const root = $('#modalRoot');
    root.innerHTML = html;
    const dlg = root.querySelector('.dialog');
    root.querySelectorAll('[data-close]').forEach((b) => {
      b.addEventListener('click', () => dismissDialog());
    });
    return dlg;
  }

  function dismissDialog() {
    const dlg = $('#modalRoot .dialog');
    if (!dlg) { clearModals(); return; }
    if (reduceMotion) { clearModals(); return; }
    dlg.classList.add('out');
    setTimeout(clearModals, 180);
  }

  function openRedeem() {
    redeemQty = 1;
    showDialog(`
      <div class="dialog dark" role="dialog" aria-modal="true">
        <button type="button" class="dialog-x" data-close>×</button>
        <img class="redeem-art" src="${asset('wish-stone')}" alt="祈愿石" />
        <h3 class="redeem-title">兑换祈愿石</h3>
        <div class="stepper">
          <button type="button" id="rqMinus">−</button>
          <div class="val" id="rqVal">1</div>
          <button type="button" id="rqPlus">+</button>
          <button type="button" class="btn-max" id="rqMax">MAX</button>
        </div>
        <div class="meta-lines">
          <div>需消耗 <b id="rqCost">1000</b> 演示积分</div>
          <div>我的演示积分 <b id="rqHave">${state.points}</b></div>
          <div>今日已兑 <b id="rqDaily">${state.dailyRedeemed}</b> / ${DAILY_CAP}</div>
        </div>
        <button type="button" class="btn-primary" id="rqGo">立即兑换</button>
      </div>
    `);
    const sync = () => {
      $('#rqVal').textContent = String(redeemQty);
      $('#rqCost').textContent = String(redeemQty * STONE_RATE);
      $('#rqHave').textContent = String(state.points);
      $('#rqDaily').textContent = String(state.dailyRedeemed);
    };
    $('#rqMinus').onclick = () => { redeemQty = Math.max(1, redeemQty - 1); sync(); };
    $('#rqPlus').onclick = () => {
      if (state.dailyRedeemed + redeemQty >= DAILY_CAP) {
        toast('每日最多可兑换 25 个祈愿石');
        return;
      }
      redeemQty = Math.min(DAILY_CAP - state.dailyRedeemed, redeemQty + 1);
      if (redeemQty < 1) redeemQty = 1;
      sync();
    };
    $('#rqMax').onclick = () => {
      const left = DAILY_CAP - state.dailyRedeemed;
      if (left <= 0) { toast('每日最多可兑换 25 个祈愿石'); return; }
      const byPoints = Math.floor(state.points / STONE_RATE);
      redeemQty = Math.max(1, Math.min(left, byPoints || 1));
      sync();
    };
    $('#rqGo').onclick = () => {
      if (state.dailyRedeemed >= DAILY_CAP) {
        toast('每日最多可兑换 25 个祈愿石');
        return;
      }
      if (state.dailyRedeemed + redeemQty > DAILY_CAP) {
        toast('每日最多可兑换 25 个祈愿石');
        return;
      }
      const cost = redeemQty * STONE_RATE;
      if (state.points < cost) { toast('演示积分不足'); return; }
      state.points -= cost;
      state.stones += redeemQty;
      state.dailyRedeemed += redeemQty;
      save();
      renderBalances();
      dismissDialog();
      toast(`兑换成功，获得祈愿石 ×${redeemQty}`);
    };
    sync();
  }

  function openMilestone() {
    const rows = MILESTONES.map((m) => {
      const claimed = !!state.claimed[m.need];
      const ready = state.pulls >= m.need && !claimed;
      const parts = [];
      if (m.rewards.points) parts.push(`<div class="ico"><img src="${asset('icon-points')}" alt=""/><span class="q">${m.rewards.points}</span></div>`);
      if (m.rewards.chestFrag) parts.push(`<div class="ico"><img src="${asset('icon-chest-frag')}" alt=""/><span class="q">${m.rewards.chestFrag}</span></div>`);
      if (m.rewards.dogFrag) parts.push(`<div class="ico"><img src="${asset('icon-dog-frag')}" alt=""/><span class="q">${m.rewards.dogFrag}</span></div>`);
      if (m.rewards.weekcard) parts.push(`<div class="ico"><img src="${asset('icon-weekcard')}" alt=""/><span class="q">${m.rewards.weekcard}</span></div>`);
      let btn;
      if (claimed) btn = `<button type="button" class="mile-claim done" disabled>✓</button>`;
      else if (ready) btn = `<button type="button" class="mile-claim" data-claim="${m.need}">领取</button>`;
      else btn = `<button type="button" class="mile-claim" disabled>领取</button>`;
      return `
        <div class="mile-row">
          <div class="top"><span>目标次数：${m.need}</span><span>${Math.min(state.pulls, m.need)}/${m.need}</span></div>
          <div class="reward">${parts.join('')}</div>
          ${btn}
        </div>`;
    }).join('');
    showDialog(`
      <div class="dialog" role="dialog" aria-modal="true">
        <div class="dialog-banner">目标次数奖励</div>
        <button type="button" class="dialog-x" data-close>×</button>
        <div class="mile-list">${rows}</div>
      </div>
    `);
    $$('[data-claim]').forEach((b) => {
      b.onclick = () => {
        const need = Number(b.dataset.claim);
        const m = MILESTONES.find((x) => x.need === need);
        if (!m || state.claimed[need] || state.pulls < need) return;
        applyGrant(m.rewards);
        state.claimed[need] = true;
        save();
        renderBalances();
        dismissDialog();
        showRewardPopup(grantToItems(m.rewards));
      };
    });
  }

  function openPlaybook() {
    const rows = PRIZES.map((p) => `
      <tr><td>${p.name}</td><td>×${p.qty}</td><td>${(p.p * 100).toFixed(1).replace(/\.0$/, '')}%</td></tr>
    `).join('');
    showDialog(`
      <div class="dialog" role="dialog" aria-modal="true">
        <div class="dialog-banner">玩法说明</div>
        <button type="button" class="dialog-x" data-close>×</button>
        <div class="playbook-body">
          <p>消耗祈愿石进行祈愿。1 祈愿石 = 单抽，10 祈愿石 = 十连。祈愿石可由演示积分兑换（1 石 = 1000 演示积分，每日最多兑 25 个）。</p>
          <p>累计祈愿次数可领取阶梯奖励；宝箱碎片 / 战犬碎片可在兑换商城开启宝箱。</p>
          <p><b>概率公示</b>（合计 100%；本演示无保底）：</p>
          <table>
            <thead><tr><th>奖品</th><th>数量</th><th>概率</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>
    `);
  }

  function openBag() {
    const items = [
      { name: '演示积分', kind: 'points', count: state.points },
      { name: '祈愿石', kind: 'stones', count: state.stones },
      { name: '宝箱碎片', kind: 'chestFrag', count: state.chestFrag },
      { name: '战犬碎片', kind: 'dogFrag', count: state.dogFrag },
      { name: '战犬', kind: 'wardog', count: state.wardog },
      { name: '自动合成周卡', kind: 'weekcard', count: state.weekcard },
    ];
    showDialog(`
      <div class="dialog" role="dialog" aria-modal="true">
        <div class="dialog-banner">背包</div>
        <button type="button" class="dialog-x" data-close>×</button>
        <div class="bag-grid">
          ${items.map((it) => `
            <div class="bag-item">
              <img src="${asset(iconForKind(it.kind))}" alt="" />
              <div class="n">${it.name}</div>
              <div class="c">×${it.count}</div>
            </div>`).join('')}
        </div>
      </div>
    `);
  }

  function applyGrant(grant) {
    if (grant.points) state.points += grant.points;
    if (grant.chestFrag) state.chestFrag += grant.chestFrag;
    if (grant.dogFrag) state.dogFrag += grant.dogFrag;
    if (grant.wardog) state.wardog += grant.wardog;
    if (grant.weekcard) state.weekcard += grant.weekcard;
    if (grant.stones) state.stones += grant.stones;
  }

  function grantToItems(grant) {
    const out = [];
    if (grant.points) out.push({ name: '演示积分', qty: grant.points, icon: 'icon-points', rarity: 'blue' });
    if (grant.chestFrag) out.push({ name: '宝箱碎片', qty: grant.chestFrag, icon: 'icon-chest-frag', rarity: 'blue' });
    if (grant.dogFrag) out.push({ name: '战犬碎片', qty: grant.dogFrag, icon: 'icon-dog-frag', rarity: 'purple' });
    if (grant.wardog) out.push({ name: '战犬', qty: grant.wardog, icon: 'icon-wardog', rarity: 'gold' });
    if (grant.weekcard) out.push({ name: '自动合成周卡', qty: grant.weekcard, icon: 'icon-weekcard', rarity: 'purple' });
    return out;
  }

  function rollPrize(table = PRIZES) {
    const r = Math.random();
    let acc = 0;
    for (const p of table) {
      acc += p.p;
      if (r <= acc) return p;
    }
    return table[table.length - 1];
  }

  function prizeToGrant(p) {
    const g = {};
    if (p.kind === 'points') g.points = p.qty;
    else if (p.kind === 'chestFrag') g.chestFrag = p.qty;
    else if (p.kind === 'dogFrag') g.dogFrag = p.qty;
    else if (p.kind === 'wardog') g.wardog = p.qty;
    else if (p.kind === 'weekcard') g.weekcard = p.qty;
    return g;
  }

  function wait(ms) {
    if (reduceMotion) return Promise.resolve();
    return new Promise((r) => setTimeout(r, ms));
  }

  async function playWishFx() {
    const shrine = $('#shrine');
    const stage = $('#phoneStage');
    shrine.classList.add('charging');
    await wait(380);
    shrine.classList.add('shake');
    stage.style.transform = '';
    await wait(360);
    shrine.classList.remove('charging', 'shake');
  }

  function showRewardPopup(items) {
    return new Promise((resolve) => {
      const layer = document.createElement('div');
      layer.className = 'reward-pop';
      const colors = ['#ff7ab8', '#9dff9a', '#9ad0ff', '#ffd56a', '#d2a6ff'];
      const confetti = Array.from({ length: 36 }, (_, i) => {
        const left = Math.random() * 100;
        const delay = Math.random() * 0.4;
        const dur = 1.4 + Math.random() * 1.2;
        const c = colors[i % colors.length];
        return `<i style="left:${left}%;background:${c};animation-duration:${dur}s;animation-delay:${delay}s"></i>`;
      }).join('');
      let body;
      if (items.length === 1) {
        const it = items[0];
        body = `
          <div class="reward-banner">获得奖励</div>
          <div class="reward-item">
            <img src="${asset(it.icon)}" alt="${it.name}" />
            <span class="qty">${it.qty}</span>
          </div>`;
      } else {
        body = `
          <div class="reward-banner">获得奖励</div>
          <div class="reward-multi">
            ${items.map((it, i) => `
              <div class="cell" style="animation-delay:${i * 0.05}s">
                <img src="${asset(it.icon)}" alt="" />
                <b>${it.qty}</b>
              </div>`).join('')}
          </div>`;
      }
      layer.innerHTML = `<div class="confetti">${confetti}</div>${body}<div class="reward-hint">点击屏幕任意区域继续</div>`;
      document.body.appendChild(layer);
      const done = () => {
        layer.remove();
        resolve();
      };
      layer.addEventListener('click', done, { once: true });
      if (reduceMotion) setTimeout(done, 50);
    });
  }

  function showReveal(prizes) {
    return new Promise(async (resolve) => {
      if (state.skipAnim || reduceMotion) {
        await showRewardPopup(prizes.map((p) => ({ name: p.name, qty: p.qty, icon: p.icon, rarity: p.rarity })));
        resolve();
        return;
      }
      const layer = document.createElement('div');
      layer.className = 'reveal-layer';
      const multi = prizes.length > 1;
      layer.innerHTML = `<div class="reveal-cards">${prizes.map((p, i) => `
        <div class="flip-card ${multi ? '' : 'single'} r-${p.rarity}" data-i="${i}">
          <div class="flip-inner">
            <div class="flip-face flip-back"></div>
            <div class="flip-face flip-front">
              <img src="${asset(p.icon)}" alt="${p.name}" />
              <span class="qty">×${p.qty}</span>
            </div>
          </div>
        </div>`).join('')}</div>`;
      document.body.appendChild(layer);
      const cards = $$('.flip-card', layer);
      for (let i = 0; i < cards.length; i++) {
        await wait(multi ? 120 : 80);
        cards[i].classList.add('show');
        if (prizes[i].rarity === 'gold') {
          const flash = document.createElement('div');
          flash.className = 'gold-flash';
          document.body.appendChild(flash);
          await wait(400);
          flash.remove();
        }
      }
      await wait(500);
      layer.remove();
      await showRewardPopup(prizes.map((p) => ({ name: p.name, qty: p.qty, icon: p.icon, rarity: p.rarity })));
      resolve();
    });
  }

  async function doWish(n) {
    if (busy) return;
    if (state.stones < n) { toast('祈愿石不足，请先兑换'); return; }
    busy = true;
    const btn = n === 1 ? $('#btnWish1') : $('#btnWish10');
    btn.classList.add('pressed');
    await wait(90);
    btn.classList.remove('pressed');

    state.stones -= n;
    const got = [];
    for (let i = 0; i < n; i++) {
      const p = rollPrize();
      got.push(p);
      applyGrant(prizeToGrant(p));
    }
    state.pulls += n;
    save();
    renderBalances();

    if (!(state.skipAnim || reduceMotion)) {
      await playWishFx();
    }
    await showReveal(got);
    busy = false;
  }

  function weightedDrop(drops) {
    const sum = drops.reduce((s, d) => s + d.w, 0);
    let r = Math.random() * sum;
    for (const d of drops) {
      r -= d.w;
      if (r <= 0) return d.grant;
    }
    return drops[drops.length - 1].grant;
  }

  function openChestConfirm(chest) {
    const have = chest.costType === 'dogFrag' ? state.dogFrag : state.chestFrag;
    const unit = chest.costType === 'dogFrag' ? '战犬碎片' : '宝箱碎片';
    showDialog(`
      <div class="dialog" role="dialog" aria-modal="true">
        <div class="dialog-banner">开启确认</div>
        <button type="button" class="dialog-x" data-close>×</button>
        <div class="confirm-body">
          <img src="${asset(chest.art)}" alt="" style="width:96px;height:96px;margin:0 auto 8px;object-fit:contain" />
          <div>开启【${chest.name}】？</div>
          <div>消耗 <b>${chest.cost}</b> ${unit}（拥有 ${have}）</div>
        </div>
        <div class="confirm-actions">
          <button type="button" class="btn-ghost" data-close>取消</button>
          <button type="button" class="btn-primary btn-warn" id="confirmOpen">开启</button>
        </div>
      </div>
    `);
    $('#confirmOpen').onclick = async () => {
      const haveNow = chest.costType === 'dogFrag' ? state.dogFrag : state.chestFrag;
      if (haveNow < chest.cost) { toast(`${unit}不足`); return; }
      if (chest.costType === 'dogFrag') state.dogFrag -= chest.cost;
      else state.chestFrag -= chest.cost;
      const grant = weightedDrop(chest.drops);
      applyGrant(grant);
      save();
      renderBalances();
      dismissDialog();
      // simple open animation: brief shake then reward
      if (!(state.skipAnim || reduceMotion)) await wait(280);
      await showRewardPopup(grantToItems(grant));
    };
  }

  /* ---------- Ops sandbox ---------- */
  function sumProb() {
    return Object.values(ops.probs).reduce((s, v) => s + Number(v), 0);
  }

  function expectedValue() {
    return PRIZES.reduce((s, p) => {
      const prob = Number(ops.probs[p.id]) / 100;
      const unit = Number(ops.units[p.id]);
      // unit is per fragment / item; qty multiplies
      const value = unit * (p.kind === 'points' ? p.qty : p.qty);
      // for points unit=1 so value=qty; for frags unit is per piece
      return s + prob * (p.kind === 'points' ? Number(ops.units[p.id]) * p.qty : Number(ops.units[p.id]) * p.qty);
    }, 0);
  }

  function computeOps() {
    const cost = Number(ops.stoneCost) || 0;
    const ev = expectedValue();
    const dau = Number(ops.dau) || 0;
    const part = Number(ops.participate) || 0;
    const ppu = Number(ops.pullsPerUser) || 0;
    const dailyPulls = dau * part * ppu;
    const dailySpend = dailyPulls * cost;
    const dailyGrant = dailyPulls * ev;
    const profitRate = cost > 0 ? (ev - cost) / cost : 0;

    // risk: daily grant
    const grantCap = Number(ops.dailyGrantCap) || 1;
    const grantRatio = dailyGrant / grantCap;

    // per-account daily profit cap (approx EV*ppu - cost*ppu)
    const accountProfit = (ev - cost) * ppu;
    const accCap = Number(ops.accountProfitCap) || 1;
    const accRatio = Math.abs(accountProfit) / Math.max(1, accCap);

    // 50-pull profit band approx using relative std — demo heuristic
    // Use poisson-like variance proxy: show if mean profit of 50 pulls outside -80%~+80% of spend
    const spend50 = cost * 50;
    const meanProfit50 = (ev - cost) * 50;
    const band = spend50 > 0 ? meanProfit50 / spend50 : 0;
    const bandOk = band >= -0.8 && band <= 0.8;

    // Rule 2 大奖上限：战犬价值占 EV 比例
    const jackpotShare = ev > 0
      ? ((Number(ops.probs.wardog) / 100) * Number(ops.units.wardog) * 1) / ev
      : 0;
    let rule2 = 'green';
    if (jackpotShare > 0.45) rule2 = 'red';
    else if (jackpotShare > 0.30) rule2 = 'yellow';

    // Rule 6 活动毛利：1 - EV/cost
    const margin = cost > 0 ? 1 - ev / cost : 0;
    let rule6 = 'green';
    if (margin < 0) rule6 = 'red';
    else if (margin < 0.15) rule6 = 'yellow';

    // Rule 7 概率与保底：合计 100%；本演示无保底 → 只要合计≈100% 即为绿，否则红
    const ps = sumProb();
    let rule7 = Math.abs(ps - 100) < 0.05 ? 'green' : 'red';
    // 无保底时标黄提示（仍可玩）
    if (rule7 === 'green') rule7 = 'yellow'; // 无保底可达性 → 黄

    return {
      cost, ev, dailySpend, dailyGrant, profitRate, grantRatio, accRatio, band, bandOk,
      rule2, rule6, rule7, jackpotShare, margin, ps, accountProfit, meanProfit50, spend50,
    };
  }

  function renderOpsSummary() {
    const el = $('#opsSummary');
    if (!el) return;
    const c = computeOps();
    const fmtInt = (n) => Math.round(n).toLocaleString('zh-CN');
    el.innerHTML = `
      <div class="ops-section">
        <h3>实时输出</h3>
        <div class="ops-kpi">
          <div class="k"><span>单抽期望成本</span><b>${fmtInt(c.cost)}</b></div>
          <div class="k"><span>单抽期望发放</span><b>${fmtInt(c.ev)}</b></div>
          <div class="k"><span>概率合计</span><b>${c.ps.toFixed(2)}%</b></div>
          <div class="k"><span>日消耗积分</span><b>${fmtInt(c.dailySpend)}</b></div>
          <div class="k"><span>日发放价值</span><b>${fmtInt(c.dailyGrant)}</b></div>
          <div class="k"><span>玩家平均盈亏率</span><b>${(c.profitRate * 100).toFixed(1)}%</b></div>
        </div>
      </div>
      <div class="ops-section">
        <h3>中台规则 2 / 6 / 7</h3>
        <div class="rule-pills">
          <span class="rule-pill ${c.rule2}">规则2 大奖上限</span>
          <span class="rule-pill ${c.rule6}">规则6 活动毛利</span>
          <span class="rule-pill ${c.rule7}">规则7 概率与保底</span>
        </div>
        <div class="preset-note">大奖占 EV ${(c.jackpotShare * 100).toFixed(1)}%；毛利 ${(c.margin * 100).toFixed(1)}%；本演示无保底，规则7 以黄灯提示。</div>
      </div>
      <div class="ops-section">
        <h3>风控条（演示）</h3>
        <div>日发放 / 上限 ${(c.grantRatio * 100).toFixed(1)}%</div>
        <div class="risk-bar ${c.grantRatio > 1 ? 'over' : ''}"><i style="width:${Math.min(100, c.grantRatio * 100)}%"></i></div>
        <div>单号日盈利 / 上限 ${fmtInt(Math.abs(c.accountProfit))} / ${fmtInt(ops.accountProfitCap)}</div>
        <div class="risk-bar ${c.accRatio > 1 ? 'over' : ''}"><i style="width:${Math.min(100, c.accRatio * 100)}%"></i></div>
        <div>50 抽盈亏相对花费：${(c.band * 100).toFixed(1)}%（目标区间 −80%～+80%） ${c.bandOk ? '达标' : '超限'}</div>
        <div class="risk-bar ${c.bandOk ? '' : 'over'}"><i style="width:${Math.min(100, Math.abs(c.band) / 0.8 * 50)}%"></i></div>
      </div>
    `;
  }

  function runOpsSim() {
    const table = PRIZES.map((p) => ({ ...p, p: Number(ops.probs[p.id]) / 100 }));
    const sum = table.reduce((s, p) => s + p.p, 0);
    if (Math.abs(sum - 1) > 0.02) {
      toast('请先把概率调到合计约 100% 再模拟');
      return;
    }
    table.forEach((p) => { p.p = p.p / sum; });
    const counts = Object.fromEntries(table.map((p) => [p.id, 0]));
    const N = 1000;
    for (let i = 0; i < N; i++) {
      const got = rollPrize(table);
      counts[got.id]++;
    }
    const lines = ['N=1000  实际%  公示%  误差pp'];
    let maxAbs = 0;
    table.forEach((p) => {
      const actual = counts[p.id] / N * 100;
      const expect = Number(ops.probs[p.id]);
      const diff = actual - expect;
      maxAbs = Math.max(maxAbs, Math.abs(diff));
      lines.push(`${p.name}×${p.qty}  ${actual.toFixed(1)}  ${expect.toFixed(1)}  ${diff >= 0 ? '+' : ''}${diff.toFixed(1)}`);
    });
    lines.push(`最大绝对误差 ${maxAbs.toFixed(2)} pp （验收 ±1.5）`);
    const box = $('#simBox');
    box.classList.remove('hidden');
    box.textContent = lines.join('\n');
  }

  function renderOpsForm() {
    const body = $('#opsBody');
    const probRows = PRIZES.map((p) => `
      <div class="ops-row">
        <label>${p.name}×${p.qty} 概率%</label>
        <input type="number" step="0.1" min="0" data-prob="${p.id}" value="${ops.probs[p.id]}" />
      </div>
      <div class="ops-row">
        <label>${p.name} 单价</label>
        <input type="number" step="1" min="0" data-unit="${p.id}" value="${ops.units[p.id]}" />
      </div>`).join('');

    body.innerHTML = `
      <p class="ops-hint">改下方参数，上方期望成本与风控灯即时更新。</p>
      <div class="ops-section">
        <h3>可编辑参数</h3>
        ${probRows}
        <div class="ops-row"><label>祈愿石成本（演示积分）</label><input type="number" data-ops="stoneCost" value="${ops.stoneCost}" /></div>
        <div class="ops-row"><label>DAU</label><input type="number" data-ops="dau" value="${ops.dau}" /></div>
        <div class="ops-row"><label>参与率</label><input type="number" step="0.01" data-ops="participate" value="${ops.participate}" /></div>
        <div class="ops-row"><label>人均抽数</label><input type="number" step="0.1" data-ops="pullsPerUser" value="${ops.pullsPerUser}" /></div>
        <div class="ops-row"><label>日发放上限</label><input type="number" data-ops="dailyGrantCap" value="${ops.dailyGrantCap}" /></div>
        <div class="ops-row"><label>单号日盈利上限</label><input type="number" data-ops="accountProfitCap" value="${ops.accountProfitCap}" /></div>
      </div>
      <div class="ops-section">
        <h3>模拟</h3>
        <button type="button" class="btn-sim" id="btnSim">模拟 1000 抽</button>
        <div class="sim-box hidden" id="simBox"></div>
      </div>
    `;

    if (!body.dataset.bound) {
      body.dataset.bound = '1';
      body.addEventListener('input', (e) => {
        const inp = e.target;
        if (!inp || !inp.matches || !inp.matches('input')) return;
        if (inp.dataset.prob) ops.probs[inp.dataset.prob] = Number(inp.value);
        else if (inp.dataset.unit) ops.units[inp.dataset.unit] = Number(inp.value);
        else if (inp.dataset.ops) ops[inp.dataset.ops] = Number(inp.value);
        else return;
        const box = body.querySelector('#simBox');
        if (box) {
          box.classList.add('hidden');
          box.textContent = '';
        }
        renderOpsSummary();
      });
      body.addEventListener('click', (e) => {
        if (e.target.closest('#btnSim')) runOpsSim();
      });
    }
  }

  function renderOps() {
    renderOpsSummary();
    renderOpsForm();
  }

  function openOps() {
    $('#opsMask').classList.remove('hidden');
    $('#opsDrawer').classList.add('open');
    $('#opsDrawer').setAttribute('aria-hidden', 'false');
    renderOps();
  }
  function closeOps() {
    $('#opsDrawer').classList.remove('open');
    $('#opsDrawer').setAttribute('aria-hidden', 'true');
    $('#opsMask').classList.add('hidden');
  }

  function spawnSparkles() {
    if (reduceMotion) return;
    const host = $('#sparkles');
    const s = document.createElement('span');
    s.className = 'spark';
    s.style.left = `${35 + Math.random() * 30}%`;
    s.style.top = `${62 + Math.random() * 12}%`;
    host.appendChild(s);
    setTimeout(() => s.remove(), 900);
  }

  function resetAll() {
    state = defaultState();
    save();
    renderBalances();
    toast('已重置演示数据');
  }

  function bind() {
    $$('.tab').forEach((t) => t.addEventListener('click', () => setTab(t.dataset.tab)));
    $('#btnRedeem').onclick = openRedeem;
    $('#btnMilestone').onclick = openMilestone;
    $('#btnPlaybook').onclick = openPlaybook;
    $('#btnBag').onclick = openBag;
    $('#btnWish1').onclick = () => doWish(1);
    $('#btnWish10').onclick = () => doWish(10);
    $('#skipAnim').onchange = (e) => { state.skipAnim = e.target.checked; save(); };
    $('#btnReset').onclick = resetAll;
    $('#btnGameBack').onclick = () => { location.href = '../../index.html'; };
    $('#btnOps').onclick = openOps;
    $('#opsClose').onclick = closeOps;
    $('#opsMask').onclick = closeOps;
    $('#overlay').onclick = () => dismissDialog();
    $('#shopGrid').addEventListener('click', (e) => {
      const b = e.target.closest('[data-open]');
      if (!b) return;
      const chest = CHESTS.find((c) => c.id === b.dataset.open);
      if (chest) openChestConfirm(chest);
    });
    setInterval(spawnSparkles, 2200);
  }

  function init() {
    // normalize prize probs sum check
    const s = PRIZES.reduce((a, p) => a + p.p, 0);
    if (Math.abs(s - 1) > 1e-6) console.warn('prize sum', s);
    buildMarquee();
    buildPrizeTrack();
    buildShop();
    renderBalances();
    bind();
  }

  init();
})();
