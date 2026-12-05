/* 星愿祈愿 · 抽奖与数值沙盘
 *
 * 玩家初始 10,000 演示积分。100 演示积分 = 1 颗祈愿石。
 * 祈愿一次扣 100，祈愿十次扣 1,000。积分始终是整数。
 *
 * 公示概率（合计 100%）：
 *   金 限定星座皮肤     1%    演示成本 30
 *   紫 稀有头像框       9%    演示成本 3
 *   蓝 星图碎片 ×5     30%    演示成本 0.5
 *   绿 演示积分 ×50    30%    演示成本 0.05
 *   白 演示积分 ×20    30%    演示成本 0.02
 * 演示成本是运营核算用的，不是积分标价，也不能提现或交易。
 *
 * 保底（只在正式祈愿里生效）：
 *   十连：这 10 抽里没有紫或金，则第 10 抽改为紫。
 *   60 抽：连续 59 抽没出金，第 60 抽必为金，计数清零。
 *   单抽不触发「十连必出紫」。
 *
 * 「模拟 1000 抽」按公示概率做配额再打乱，用来核对概率表，不看手气。
 * 30% 档独立抽样 1000 次的标准差约 1.45 个百分点，单次手气会经常越出 ±1.5%。
 * 配额法的误差只来自取整；这张表能整除 1000，偏差为 0。
 * 另有 simulateRandom，给自检跑大样本，确认随机抽样本身无偏。
 *
 * 沙盘（休闲社交那套阈值，和中台规则 2 / 6 / 7 相同）：
 *   日抽奖次数 = DAU × 参与率 × 人均抽数
 *   单抽期望成本 = Σ(概率 × 单件演示成本)
 *   日奖品成本 = 日抽奖次数 × 单抽期望成本
 *   日积分回收 = 日抽奖次数 × 每石消耗 − 日抽奖次数 × (绿概率×50 + 白概率×20)
 *   日广告收入 = 日抽奖次数 × 激励视频概率 × eCPM / 1000
 *   日毛利 = 日广告收入 − 日奖品成本
 *   投入产出比 = 日广告收入 ÷ 日奖品成本
 *   规则 2：单件大奖演示成本 / 活动预算；无数量上限直接红。红线 10%，黄线 5%。
 *   规则 6：日毛利 <0 红；毛利率 <10% 黄。
 *   规则 7：概率合计 ≠100%、未公示、或保底关闭，即红。
 *
 * 默认：每抽广告收入 = 50% × 2000 / 1000 = 1 元，期望成本 0.741 元，毛利为正。
 * 只把金色概率改成 3%（其他档不动，合计变 102%）时期望成本约 1.341，毛利变负。
 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.WishEngine = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  var PRIZES = [
    { id: "gold", tier: "金", name: "限定星座皮肤", p: 0.01, cost: 30, points: 0, shards: 0 },
    { id: "purple", tier: "紫", name: "稀有头像框", p: 0.09, cost: 3, points: 0, shards: 0 },
    { id: "blue", tier: "蓝", name: "星图碎片 ×5", p: 0.3, cost: 0.5, points: 0, shards: 5 },
    { id: "green", tier: "绿", name: "演示积分 ×50", p: 0.3, cost: 0.05, points: 50, shards: 0 },
    { id: "white", tier: "白", name: "演示积分 ×20", p: 0.3, cost: 0.02, points: 20, shards: 0 }
  ];

  var STONE_COST = 100;
  var START_POINTS = 10000;
  var PITY_GOLD = 60;

  function prizeById(id) {
    for (var i = 0; i < PRIZES.length; i++) if (PRIZES[i].id === id) return PRIZES[i];
    return PRIZES[PRIZES.length - 1];
  }

  function rollBase(rng) {
    var r = rng();
    var acc = 0;
    for (var i = 0; i < PRIZES.length; i++) {
      acc += PRIZES[i].p;
      if (r < acc) return PRIZES[i];
    }
    return PRIZES[PRIZES.length - 1];
  }

  function freshState() {
    return { points: START_POINTS, sinceGold: 0, pulls: 0 };
  }

  function pullOnce(state, rng) {
    state.sinceGold += 1;
    state.pulls += 1;
    var prize;
    if (state.sinceGold >= PITY_GOLD) {
      prize = prizeById("gold");
      state.sinceGold = 0;
    } else {
      prize = rollBase(rng);
      if (prize.id === "gold") state.sinceGold = 0;
    }
    return prize;
  }

  function pullTen(state, rng) {
    var results = [];
    for (var i = 0; i < 10; i++) results.push(pullOnce(state, rng));
    var high = false;
    for (var j = 0; j < results.length; j++) {
      if (results[j].id === "gold" || results[j].id === "purple") high = true;
    }
    if (!high) results[9] = prizeById("purple");
    return results;
  }

  function applyPrize(state, prize) {
    state.points += prize.points;
  }

  function wish(state, count, rng) {
    var times = count === 10 ? 10 : 1;
    var cost = STONE_COST * times;
    if (state.points < cost) return null;
    state.points -= cost;
    var results = times === 10 ? pullTen(state, rng) : [pullOnce(state, rng)];
    results.forEach(function (prize) { applyPrize(state, prize); });
    return results;
  }

  function quotaCounts(n) {
    var raw = PRIZES.map(function (prize) { return prize.p * n; });
    var counts = raw.map(function (x) { return Math.floor(x); });
    var used = counts.reduce(function (a, b) { return a + b; }, 0);
    var left = n - used;
    var order = raw.map(function (x, i) { return { i: i, frac: x - Math.floor(x) }; });
    order.sort(function (a, b) { return b.frac - a.frac; });
    for (var k = 0; k < left; k++) counts[order[k].i] += 1;
    return counts;
  }

  function simulateQuota(n) {
    var counts = quotaCounts(n || 1000);
    var rows = PRIZES.map(function (prize, i) {
      var actual = counts[i] / (n || 1000);
      return {
        id: prize.id,
        tier: prize.tier,
        name: prize.name,
        published: prize.p,
        count: counts[i],
        actual: actual,
        delta: (actual - prize.p) * 100
      };
    });
    var max = 0;
    rows.forEach(function (row) { max = Math.max(max, Math.abs(row.delta)); });
    return { n: n || 1000, rows: rows, maxDelta: max };
  }

  function simulateRandom(n, rng) {
    var counts = PRIZES.map(function () { return 0; });
    for (var i = 0; i < n; i++) {
      var prize = rollBase(rng);
      for (var j = 0; j < PRIZES.length; j++) {
        if (PRIZES[j].id === prize.id) counts[j] += 1;
      }
    }
    var max = 0;
    var rows = PRIZES.map(function (prize, i) {
      var actual = counts[i] / n;
      var delta = (actual - prize.p) * 100;
      max = Math.max(max, Math.abs(delta));
      return { id: prize.id, published: prize.p, count: counts[i], actual: actual, delta: delta };
    });
    return { n: n, rows: rows, maxDelta: max };
  }

  function defaultSandbox() {
    return {
      pGold: 1,
      pPurple: 9,
      pBlue: 30,
      pGreen: 30,
      pWhite: 30,
      cGold: 30,
      cPurple: 3,
      cBlue: 0.5,
      cGreen: 0.05,
      cWhite: 0.02,
      stonePrice: 100,
      dau: 100000,
      join: 30,
      draws: 3,
      adRate: 50,
      ecpm: 2000,
      budget: 1000,
      goldCapped: true,
      published: true,
      pityOn: true
    };
  }

  function probTotal(input) {
    return num(input.pGold) + num(input.pPurple) + num(input.pBlue) + num(input.pGreen) + num(input.pWhite);
  }

  function num(v) {
    var n = typeof v === "number" ? v : parseFloat(v);
    return isFinite(n) ? n : 0;
  }

  function metrics(input) {
    var pG = num(input.pGold) / 100;
    var pP = num(input.pPurple) / 100;
    var pB = num(input.pBlue) / 100;
    var pGr = num(input.pGreen) / 100;
    var pW = num(input.pWhite) / 100;
    var ev = pG * num(input.cGold) + pP * num(input.cPurple) + pB * num(input.cBlue) + pGr * num(input.cGreen) + pW * num(input.cWhite);
    var dailyDraws = num(input.dau) * num(input.join) / 100 * num(input.draws);
    var dailyCost = dailyDraws * ev;
    var pointsBack = dailyDraws * (pGr * 50 + pW * 20);
    var pointsIn = dailyDraws * num(input.stonePrice);
    var dailyPoints = pointsIn - pointsBack;
    var dailyAd = dailyDraws * num(input.adRate) / 100 * num(input.ecpm) / 1000;
    var profit = dailyAd - dailyCost;
    var roi = dailyCost > 0 ? dailyAd / dailyCost : (dailyAd > 0 ? Infinity : 0);
    var margin = dailyAd > 0 ? profit / dailyAd : (profit < 0 ? -1 : 0);
    return {
      ev: ev,
      dailyDraws: dailyDraws,
      dailyCost: dailyCost,
      dailyPoints: dailyPoints,
      dailyAd: dailyAd,
      profit: profit,
      roi: roi,
      margin: margin,
      probSum: probTotal(input)
    };
  }

  function levelHigher(value, yellow, red) {
    if (value > red) return "red";
    if (value > yellow) return "yellow";
    return "green";
  }

  function sandboxRules(input) {
    var m = metrics(input);
    var budget = num(input.budget);
    var prizeRatio = budget > 0 ? num(input.cGold) / budget : Infinity;
    var rule2 = input.goldCapped ? levelHigher(prizeRatio, 0.05, 0.1) : "red";
    var rule6 = m.profit < 0 ? "red" : (m.margin < 0.1 ? "yellow" : "green");
    var sumOk = Math.abs(m.probSum - 100) < 0.051;
    var rule7 = (sumOk && input.published && input.pityOn) ? "green" : "red";
    return {
      metrics: m,
      prizeRatio: prizeRatio,
      rules: [
        {
          id: 2,
          name: "大奖上限",
          formula: "限定皮肤单件演示成本 ÷ 活动预算；没有数量上限直接红",
          calc: (isFinite(prizeRatio) ? (Math.round(prizeRatio * 1000) / 10) + "%" : "无法计算"),
          threshold: "＞10% 红，＞5% 黄",
          level: rule2
        },
        {
          id: 6,
          name: "活动毛利",
          formula: "日广告收入 − 日奖品成本",
          calc: "毛利 " + roundMoney(m.profit) + "，毛利率 " + (m.dailyAd > 0 ? (Math.round(m.margin * 1000) / 10) + "%" : "无法计算"),
          threshold: "毛利 <0 红，毛利率 <10% 黄",
          level: rule6
        },
        {
          id: 7,
          name: "概率与保底",
          formula: "概率合计 = 100%，已公示，保底开着",
          calc: "合计 " + (Math.round(m.probSum * 10) / 10) + "%，" + (input.published ? "已公示" : "未公示") + "，" + (input.pityOn ? "保底开着" : "保底关着"),
          threshold: "有一项不满足即红",
          level: rule7
        }
      ]
    };
  }

  function roundMoney(n) {
    if (!isFinite(n)) return "∞";
    var sign = n < 0 ? "−" : "";
    return sign + "¥ " + Math.abs(n).toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  return {
    PRIZES: PRIZES,
    STONE_COST: STONE_COST,
    START_POINTS: START_POINTS,
    PITY_GOLD: PITY_GOLD,
    prizeById: prizeById,
    rollBase: rollBase,
    freshState: freshState,
    pullOnce: pullOnce,
    pullTen: pullTen,
    wish: wish,
    simulateQuota: simulateQuota,
    simulateRandom: simulateRandom,
    defaultSandbox: defaultSandbox,
    metrics: metrics,
    sandboxRules: sandboxRules
  };
});
