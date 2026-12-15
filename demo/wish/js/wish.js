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
  const REDEEM_BATCH = 99;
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
      id: 'bronze', name: '青铜宝箱',
      costType: 'chestFrag', cost: 10,
      preview: [{ icon: 'icon-points', label: '300' }, { icon: 'icon-chest-frag', label: '2' }, { icon: 'icon-dog-frag', label: '1' }],
      drops: [
        { w: 60, grant: { points: 300 } },
        { w: 25, grant: { chestFrag: 2 } },
        { w: 15, grant: { dogFrag: 1 } },
      ],
    },
    {
      id: 'silver', name: '白银宝箱',
      costType: 'chestFrag', cost: 80,
      preview: [{ icon: 'icon-points', label: '1200' }, { icon: 'icon-chest-frag', label: '8' }, { icon: 'icon-dog-frag', label: '3' }],
      drops: [
        { w: 50, grant: { points: 1200 } },
        { w: 30, grant: { chestFrag: 8 } },
        { w: 20, grant: { dogFrag: 3 } },
      ],
    },
    {
      id: 'gold', name: '黄金宝箱',
      costType: 'chestFrag', cost: 1000,
      preview: [{ icon: 'icon-points', label: '8000' }, { icon: 'icon-chest-frag', label: '40' }, { icon: 'icon-dog-frag', label: '12' }],
      drops: [
        { w: 45, grant: { points: 8000 } },
        { w: 30, grant: { chestFrag: 40 } },
        { w: 25, grant: { dogFrag: 12 } },
      ],
    },
    {
      id: 'wardog', name: '战犬宝箱',
      costType: 'dogFrag', cost: 100,
      preview: [{ icon: 'icon-wardog', label: '1' }, { icon: 'icon-points', label: '5000' }, { icon: 'icon-dog-frag', label: '20' }],
      drops: [
        { w: 55, grant: { wardog: 1 } },
        { w: 30, grant: { points: 5000, dogFrag: 20 } },
        { w: 15, grant: { dogFrag: 30 } },
      ],
    },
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
      history: [],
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
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* In-memory demo when storage is blocked. */ }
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

  const balanceFrames = new WeakMap();
  function animateNumber(el, to, ms = 420) {
    cancelAnimationFrame(balanceFrames.get(el));
    const from = Number(String(el.textContent).replace(/[^\d-]/g, '')) || 0;
    if (from === to) { el.textContent = String(to); return; }
    if (reduceMotion) { el.textContent = String(to); return; }
    const t0 = performance.now();
    function frame(t) {
      const k = Math.min(1, (t - t0) / ms);
      const eased = 1 - Math.pow(1 - k, 3);
      el.textContent = String(Math.round(from + (to - from) * eased));
      if (k < 1) balanceFrames.set(el,requestAnimationFrame(frame));
    }
    balanceFrames.set(el,requestAnimationFrame(frame));
  }

  function renderBalances() {
    animateNumber($('#stoneBal'), state.stones);
    const sc = $('#shopChestFrag');
    const sd = $('#shopDogFrag');
    if (sc) animateNumber(sc, state.chestFrag);
    if (sd) animateNumber(sd, state.dogFrag);
    const need = nextMilestoneNeed(state.pulls);
    const canClaim = MILESTONES.some(m => state.pulls >= m.need && !state.claimed[m.need]);
    $('#btnMilestone').classList.toggle('ready',canClaim);
    $('#wishProgress').textContent = canClaim ? '已达成目标 · 点击左侧宝箱领取奖励' :
      state.pulls < need ? '再祈愿 ' + (need - state.pulls) + ' 次，领取阶梯奖励' : '已领取所有阶梯奖励';
    $('#mileProgress').textContent = `${state.pulls}/${need}`;
  }

  function openHistory() {
    const draws = state.history.slice().reverse().map((id, i) => {
      const p = PRIZES.find(prize => prize.id === id);
      if (!p) return '';
      return `<li><small>第 ${state.pulls-i} 次</small>
        <img src="${asset(p.icon)}" alt=""><span>${p.name}</span><b>×${p.qty}</b></li>`;
    }).join('');
    showDialog(`
      <div class="dialog" role="dialog" aria-modal="true">
        <div class="dialog-banner">祈愿记录</div>
        <button type="button" class="dialog-x" data-close>×</button>
        <p class="history-note">${draws ? '本机最近 30 次祈愿 · 共祈愿 ' + state.pulls + ' 次' : '还没有记录，祈愿后可在这里查看奖励。'}</p>
        <ol class="history-list">${draws}</ol>
      </div>`);
  }

  function buildPrizeTrack() {
    const track = $('#prizeTrack');
    track.innerHTML = PRIZES.map((p) => `
      <button type="button" class="prize-card ${p.rarity}" title="${p.name}" aria-label="查看${p.name} ×${p.qty} 概率">
        <img src="${asset(p.icon)}" alt="" />
        <span class="qty">×${p.qty}</span>
      </button>`).join('');
    $$('.prize-card',track).forEach((button,i) => {
      const p = PRIZES[i];
      button.onclick = () => toast(`${p.name} ×${p.qty}　概率 ${Number((p.p * 100).toFixed(2))}%`);
    });
  }

  // Built from independent surfaces so the lid can lift away from the base.
  let artId = 0;
  function chestArt(type) {
    const [edge, trim, enamel, shade, stone] = {
      bronze: ['#ffe6a1', '#c87539', '#aa5d3a', '#481d23', '#57f4ec'],
      silver: ['#fbffff', '#819ed1', '#4089bf', '#102954', '#b586ff'],
      gold: ['#fff6a7', '#f6a026', '#e05247', '#62183c', '#ff647c'],
      wardog: ['#fff5be', '#dc9746', '#374584', '#151335', '#2de0fb'],
    }[type];
    const uid = 'loot-' + (++artId);
    const gilt = 'url(#'+uid+'-edge)';
    const face = 'url(#'+uid+'-face)';
    return `<svg class="art" viewBox="0 0 120 108" aria-hidden="true" fill="none">
      <defs>
        <linearGradient id="${uid}-edge" x1=".5" y1="0" x2=".5" y2="1">
          <stop stop-color="white"/><stop offset=".16" stop-color="${edge}"/><stop offset=".46" stop-color="${trim}"/><stop offset=".78" stop-color="${edge}"/><stop offset="1" stop-color="${trim}"/>
        </linearGradient>
        <linearGradient id="${uid}-face" x1="0" y1="0" x2=".15" y2="1">
          <stop stop-color="${enamel}"/><stop offset=".8" stop-color="${shade}"/>
        </linearGradient>
      </defs>
      <ellipse cx="60" cy="93" rx="50" ry="7" fill="#0c061c" opacity=".5"/>
      <g stroke="#1b122c" stroke-width="2" stroke-linejoin="round">
        <rect x="12" y="50" width="96" height="43" rx="7" fill="${gilt}"/>
        <path d="M19 58h82v27H19z" fill="${face}"/>
        <rect x="24" y="55" width="9" height="35" rx="3" fill="${gilt}"/>
        <rect x="87" y="55" width="9" height="35" rx="3" fill="${gilt}"/>
        <path d="m33 67 14 4 8 12H45L33 74Zm54 0-14 4-8 12h10l12-9Z" fill="${trim}" stroke="none" opacity=".7"/>
        <path d="M14 54h92" stroke="#180f25" stroke-width="9"/>
        <g class="chest-light" stroke="none" fill="#fff6c9">
          <path d="m19 53-6-34 21 21 1-28 21 24L63 1l8 32 18-20-4 26 26-21-10 35Z" opacity=".78"/>
          <path d="M15 51h90v5H15z"/>
        </g>
        <g class="chest-lid">
          <path d="M10 51V38q0-20 20-20h60q20 0 20 20v13Z" fill="${gilt}"/>
          <path d="M16 45v-7q0-14 15-14h58q15 0 15 14v7Z" fill="${face}"/>
          <path d="M30 29h60" stroke="${edge}" opacity=".5" stroke-linecap="round"/>
          <path d="M22 48v-9q0-16 10-21h9q-9 6-9 21v9Zm76 0v-9q0-16-10-21h-9q9 6 9 21v9Z" fill="${gilt}"/>
          <rect x="8" y="45" width="104" height="11" rx="4" fill="${gilt}"/>
          <path d="m60 33 19 17-5 16-14 11-14-11-5-16Z" fill="${gilt}"/>
          <path d="m60 40 12 12-12 16-12-16Z" fill="${stone}"/>
          <path d="m60 42-10 10 10 2 10-2Z" stroke="none" fill="white" opacity=".55"/>
          <path d="M60 54v11l10-13Z" stroke="none" fill="#14063d" opacity=".44"/>
          <path d="M92 10l2 8 7 2-7 2-2 8-2-8-7-2 7-2Z" fill="white" stroke="none"/>
        </g>
      </g>
    </svg>`;
  }

  function buildShop() {
    const grid = $('#shopGrid');
    grid.innerHTML = CHESTS.map((c) => `
      <article class="shop-card" data-chest="${c.id}">
        ${chestArt(c.id)}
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
    $$('.tab[data-tab]').forEach((t) => {
      const on = t.dataset.tab === name;
      t.classList.toggle('active', on);
      t.setAttribute('aria-pressed', on ? 'true' : 'false');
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
    dlg.setAttribute('aria-label', dlg.querySelector('.dialog-banner,.redeem-title')?.textContent || '祈愿活动');
    const close = dlg.querySelector('.dialog-x');
    close.setAttribute('aria-label','关闭');
    close.focus({preventScroll:true});
    root.querySelectorAll('[data-close]').forEach((b) => {
      b.addEventListener('click', () => dismissDialog());
    });
    return dlg;
  }

  function dismissDialog() {
    const dlg = $('#modalRoot .dialog');
    if (!dlg) { clearModals(); return; }
    if (dlg.inert || dlg.classList.contains('out')) return;
    if (reduceMotion) { clearModals(); return; }
    dlg.classList.add('out');
    setTimeout(() => { if (dlg.isConnected) clearModals(); }, 180);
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
          <div>我的演示积分 <b id="rqHave">∞</b></div>
        </div>
        <button type="button" class="btn-primary" id="rqGo">立即兑换</button>
      </div>
    `);
    const sync = () => {
      $('#rqVal').textContent = String(redeemQty);
      $('#rqCost').textContent = String(redeemQty * STONE_RATE);
      $('#rqHave').textContent = '∞';
    };
    $('#rqMinus').onclick = () => { redeemQty = Math.max(1, redeemQty - 1); sync(); };
    $('#rqPlus').onclick = () => {
      redeemQty += 1;
      sync();
    };
    $('#rqMax').onclick = () => {
      redeemQty = Math.max(redeemQty, REDEEM_BATCH);
      sync();
    };
    $('#rqGo').onclick = () => {
      state.stones += redeemQty;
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
          <p>消耗祈愿石进行祈愿。1 祈愿石 = 单抽，10 祈愿石 = 十连。祈愿石可由演示积分兑换（1 石 = 1000 演示积分，演示积分无限，不限每日兑换次数）。</p>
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

  // Only the visual layer is animated. The entire draw has already been
  // settled and saved before playback, even if the visitor leaves mid-animation.
  async function playWishFx(n) {
    gameStage.play([293.66, 440, 587.33, 880], .34, .13);
    if (reduceMotion) return;
    const shrine = $('#shrine');
    const host = $('#sparkles');
    const count = n > 1 ? 28 : 16;
    const particles = [];
    shrine.classList.add('charging');
    if (host.animate) {
      const r = shrine.clientWidth;
      for (let i = 0; i < count; i++) {
        const star = document.createElement('i');
        star.className = 'mote';
        const angle = i * (Math.PI * 2 / count);
        const radius = r * (.45 + .18 * Math.random());
        const path = Array.from({ length: 12 }, (_, k) => {
          const t = k / 11, a = angle + 1.85 * t, d = radius * (1 - t);
          return {
            transform: `translate3d(${Math.cos(a) * d}px,${Math.sin(a)*d + r * .32 * (1-t)}px,0) scale(${.5 + t})`,
            opacity: Math.min(1, t * 6)
          };
        });
        host.appendChild(star);
        star.animate(path, { delay: i % 6 * 25, duration: 535, easing: 'cubic-bezier(.46,.05,.8,.7)', fill: 'both' });
        particles.push(star);
      }
    }
    await wait(655);
    particles.forEach(star => star.remove());
    shrine.classList.add('radiant');
    gameStage.play([880, 1174.66, 1479.98], .38, .065);
    await wait(305);
    shrine.classList.remove('charging', 'radiant');
  }

  function showRewardPopup(items) {
    return new Promise(resolve => {
      const layer = document.createElement('dialog');
      layer.className = 'reward-pop';
      layer.setAttribute('aria-labelledby', 'lootTitle');
      layer.innerHTML = `
        <div class="loot">
          <div class="loot-sigil" aria-hidden="true"><i></i></div>
          <h2 id="lootTitle">获得奖励</h2>
          <div class="reward-grid ${items.length === 1 ? 'solo' : ''}" style="--cols:${Math.min(5,items.length)}">
            ${items.map((it,i) => `
              <div class="reward-tile ${it.rarity}" style="--delay:${i * 55}ms">
                <img src="${asset(it.icon)}" alt="">
                <b>×${it.qty}</b><span>${it.name}</span>
              </div>`).join('')}
          </div>
          <button class="accept-loot" type="button" autofocus>收下奖励</button>
        </div>`;
      document.body.appendChild(layer);
      const done = () => {
        layer.remove();
        resolve();
      };
      layer.addEventListener('close', done, {once: true});
      layer.addEventListener('click', () => layer.close ? layer.close() : done(), {once: true});
      if (layer.showModal) layer.showModal();
      else layer.setAttribute('open','');
      if (items.some(it => it.rarity === 'gold')) gameStage.play([587,740,880,1175,1480], .38);
    });
  }

  async function doWish(n) {
    if (busy) return;
    if (state.stones < n) { toast('祈愿石不足，点击余额旁的 + 号兑换'); return; }
    busy = true;
    const stage = $('#phoneStage');
    const trigger = n === 1 ? $('#btnWish1') : $('#btnWish10');
    const locked = [stage, $('.site-chrome'), $('.game-brief')];
    locked.forEach(el => { el.inert = true; });
    stage.setAttribute('aria-busy', 'true');
    try {
      state.stones -= n;
      const got = Array.from({length:n}, () => rollPrize());
      got.forEach(prize => applyGrant(prizeToGrant(prize)));
      state.pulls += n;
      state.history = [...state.history, ...got.map(p => p.id)].slice(-30);
      save();
      renderBalances();
      await playWishFx(n);
      await showRewardPopup(got);
    } finally {
      stage.removeAttribute('aria-busy');
      locked.forEach(el => { el.inert = false; });
      busy = false;
      trigger.focus({preventScroll:true});
    }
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
          ${chestArt(chest.id)}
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
      if (busy) return;
      const haveNow = chest.costType === 'dogFrag' ? state.dogFrag : state.chestFrag;
      if (haveNow < chest.cost) { toast(`${unit}不足`); return; }
      busy = true;
      const dialog = $('#modalRoot .dialog');
      dialog.inert = true;
      dialog.classList.add('unlocking');
      if (chest.costType === 'dogFrag') state.dogFrag -= chest.cost;
      else state.chestFrag -= chest.cost;
      const grant = weightedDrop(chest.drops);
      applyGrant(grant);
      save();
      renderBalances();
      try {
        gameStage.play([330,440,659,988],.21,.11);
        await wait(620);
        clearModals();
        await showRewardPopup(grantToItems(grant));
      } finally { busy = false; }
    };
  }

  /* ---------- Ops sandbox ---------- */
  function sumProb() {
    return Object.values(ops.probs).reduce((s, v) => s + Number(v), 0);
  }

  function expectedValue() {
    return PRIZES.reduce((total, prize) =>
      total + ops.probs[prize.id] / 100 * ops.units[prize.id] * prize.qty, 0);
  }

  function validDistribution() {
    return Object.values(ops.probs).every(p => p >= 0 && p <= 100) && Math.abs(sumProb() - 100) < .00001;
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
    const accRatio = Math.max(0, accountProfit) / Math.max(1, accCap);

    // Compare expected net gains over 50 draws with total player spend.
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

    // A valid distribution still carries a warning because there is no pity mechanic.
    const ps = sumProb();
    const rule7 = validDistribution() ? 'yellow' : 'red';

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
        <h3>奖池测算 · 演示积分</h3>
        <div class="ops-kpi">
          <div class="k"><span>单抽消耗积分</span><b>${fmtInt(c.cost)}</b></div>
          <div class="k"><span>单抽期望成本</span><b>${c.ev.toLocaleString("zh-CN",{maximumFractionDigits:2})}</b></div>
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
        <div class="preset-note">大奖占预计发放价值的 ${(c.jackpotShare * 100).toFixed(1)}%，毛利率 ${(c.margin * 100).toFixed(1)}%。${c.rule7 === 'red' ? '请将各奖项概率调整至合计 100%，当前测算仅供调试。' : '奖池未设保底，规则 7 亮黄灯。'}</div>
      </div>
      <div class="ops-section">
        <h3>风控条（演示）</h3>
        <div>日发放 / 上限 ${(c.grantRatio * 100).toFixed(1)}%</div>
        <div class="risk-bar ${c.grantRatio > 1 ? 'over' : ''}"><i style="width:${Math.min(100, c.grantRatio * 100)}%"></i></div>
        <div>单号日均净收益 / 盈利上限 ${fmtInt(c.accountProfit)} / ${fmtInt(ops.accountProfitCap)}</div>
        <div class="risk-bar ${c.accRatio > 1 ? 'over' : ''}"><i style="width:${Math.min(100, c.accRatio * 100)}%"></i></div>
        <div>50 抽预计盈亏率 ${(c.band * 100).toFixed(1)}%（目标区间 −80%～+80%） ${c.bandOk ? '达标' : '超限'}</div>
        <div class="risk-bar ${c.bandOk ? '' : 'over'}"><i style="width:${Math.min(100, Math.abs(c.band) / 0.8 * 100)}%"></i></div>
      </div>
    `;
  }

  function runOpsSim() {
    const table = PRIZES.map((p) => ({ ...p, p: Number(ops.probs[p.id]) / 100 }));
    const sum = table.reduce((s, p) => s + p.p, 0);
    if (!validDistribution()) {
      toast('请先把概率调到合计 100% 再模拟');
      return;
    }
    table.forEach((p) => { p.p = p.p / sum; });
    const counts = Object.fromEntries(table.map((p) => [p.id, 0]));
    const N = 1000;
    for (let i = 0; i < N; i++) {
      const got = rollPrize(table);
      counts[got.id]++;
    }
    const lines = ['模拟 1,000 抽　实际%　设定%　偏差（百分点）'];
    let maxAbs = 0;
    table.forEach((p) => {
      const actual = counts[p.id] / N * 100;
      const expect = Number(ops.probs[p.id]);
      const diff = actual - expect;
      maxAbs = Math.max(maxAbs, Math.abs(diff));
      lines.push(`${p.name}×${p.qty}  ${actual.toFixed(1)}  ${expect.toFixed(1)}  ${diff >= 0 ? '+' : ''}${diff.toFixed(1)}`);
    });
    lines.push(`最大绝对误差 ${maxAbs.toFixed(2)} 个百分点`);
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
      <div class="ops-quick">
        <button type="button" id="boostJackpot">试算大奖概率 0.6%</button>
        <button type="button" id="restoreOps">恢复默认</button>
      </div>
      <p class="ops-hint">试算将战犬概率调到 0.6%，相应减少积分奖概率。只计算直接抽奖的发放成本，玩家端概率保持不变。</p>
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

    $$('.ops-row',body).forEach((row,i) => {
      const input = row.querySelector('input');
      input.id = 'wish-param-' + i;
      row.querySelector('label').htmlFor = input.id;
      input.min = ['dailyGrantCap', 'accountProfitCap', 'stoneCost'].includes(input.dataset.ops) ? 1 : 0;
      if (input.dataset.prob) input.max = 100;
      if (input.dataset.ops === 'participate') input.max = 1;
    });
    if (!body.dataset.bound) {
      body.dataset.bound = '1';
      body.addEventListener('change', e => {
        const inp = e.target;
        if (inp.matches('input') && !inp.value) inp.value = inp.min;
      });
      body.addEventListener('input', (e) => {
        const inp = e.target;
        if (!inp || !inp.matches || !inp.matches('input')) return;
        const value = Math.max(Number(inp.min),Math.min(Number(inp.max || Infinity),Number(inp.value)));
        if (inp.value && value !== Number(inp.value)) inp.value = value;
        if (inp.dataset.prob) ops.probs[inp.dataset.prob] = value;
        else if (inp.dataset.unit) ops.units[inp.dataset.unit] = value;
        else if (inp.dataset.ops) ops[inp.dataset.ops] = value;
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
        if (e.target.closest('#boostJackpot')) {
          const newPoints = +(ops.probs.pts + ops.probs.wardog - .6).toFixed(4);
          if (!validDistribution() || newPoints < 0) {
            toast('请先恢复默认概率再试算');
            return;
          }
          ops.probs.wardog = .6;
          ops.probs.pts = newPoints;
          renderOps();
        }
        if (e.target.closest('#restoreOps')) {
          ops = defaultOps();
          renderOps();
        }
      });
    }
  }

  function renderOps() {
    renderOpsSummary();
    renderOpsForm();
    $('#opsSummary').scrollTop = 0;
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
    for (let i = 0; i < 15; i++) {
      const spark = document.createElement('i');
      spark.className = 'spark';
      spark.style.left = (i % 2 ? -7 : 81) + Math.random() * 23 + '%';
      spark.style.top = 18 + Math.random() * 81 + '%';
      spark.style.animationDelay = -Math.random() * 4 + 's';
      spark.style.animationDuration = 2 + Math.random() * 2 + 's';
      host.appendChild(spark);
    }
  }

  function resetAll() {
    if (busy) return;
    ops = defaultOps();
    state = defaultState();
    save();
    renderBalances();
    toast('已重置演示数据');
  }

  function bind() {
    $$('.tab[data-tab]').forEach((t) => t.addEventListener('click', () => setTab(t.dataset.tab)));
    $('#btnRedeem').onclick = openRedeem;
    $('#btnMilestone').onclick = openMilestone;
    $('#btnPlaybook').onclick = openPlaybook;
    $('#probability').onclick = openPlaybook;
    $('#btnHistory').onclick = openHistory;
    $('#btnBag').onclick = openBag;
    $('#btnWish1').onclick = () => doWish(1);
    $('#btnWish10').onclick = () => doWish(10);
    $('#btnReset').onclick = resetAll;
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
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || $('.reward-pop')) return;
      if ($('.dialog')) dismissDialog();
      else if ($('#opsDrawer').classList.contains('open')) closeOps();
    });
  }

  function init() {
    // normalize prize probs sum check
    const s = PRIZES.reduce((a, p) => a + p.p, 0);
    if (Math.abs(s - 1) > 1e-6) console.warn('prize sum', s);
    spawnSparkles();
    buildPrizeTrack();
    buildShop();
    $('.chest-ico').innerHTML = chestArt('gold');
    $('#stoneBal').textContent = state.stones;
    renderBalances();
    bind();
  }

  init();
})();
