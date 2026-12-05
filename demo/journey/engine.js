/* 星途探险 · 棋盘与监控计算
 *
 * 棋盘 24 格，顺时针，起点在底边中间偏右：
 *   起点 1、积分格 8、碎片格 6、宝箱格 4、问号格 5。
 *
 * 探险次数 = 掷骰子次数。开宝箱、问号事件（前进 / 后退 / 双倍）不加探险次数。
 * 故障演练打开时，每开一次宝箱（3 个小宝箱）额外 +3。
 *
 * 监控（10,000 名虚拟玩家，和你自己掷的那几下不是同一笔账）：
 *   现实 1 秒 = 模拟 10 分钟，时间片 = 1 模拟分钟，所以每 100ms 走 1 分钟。
 *
 *   预期领取人数（第 1 档，累计）：
 *     E(t) = N / (1 + exp(-(t - 48) / 10))
 *     N = 10000，中心在第 48 分钟，坡度 10。这是正常规则下「满 10 次探险」的计划曲线。
 *
 *   正常模式实际人数：
 *     A(t) = E(t) × (1 + 0.08 × sin(t / 2.5))
 *     偏离始终落在 ±8% 以内，低于 30% 黄线和 50% 红线。
 *     连掷多少次都不会改这条曲线。
 *
 *   故障模式实际人数：
 *     开宝箱被计进探险次数后，领取速度逐渐快过计划。
 *     倍数 r(t) = 1 + 1.4 × min(1, t / 40)²
 *     A(t) = E(t) × r(t)
 *     t = 19 分钟起单片偏离超过 30%，第 20 分钟凑满连续 2 片 → 黄。
 *     t = 24 分钟偏离超过 50% → 红，并熔断。现实时间约 2.4 秒。
 *     t = 40 分钟倍数到顶 2.4，之后保持，不超过 3 倍。
 *
 *   对账：第 1 档每人 100 演示积分。
 *     发放 = 实际领取人数 × 100
 *     预算来源 = 预期领取人数 × 100
 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.JourneyEngine = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  var COLS = 8;
  var ROWS = 6;
  var PLAYERS = 10000;
  var STAGE_POINTS = 100;

  var TYPES = [
    "start",
    "points", "shard", "question", "chest", "points", "shard",
    "points", "question", "shard", "points", "chest", "question",
    "points", "shard", "points", "chest", "question", "shard",
    "points", "question", "shard", "chest", "points"
  ];

  function coords() {
    var list = [];
    var x;
    var y;
    for (x = 4; x <= 7; x++) list.push({ x: x, y: 5 });
    for (y = 4; y >= 1; y--) list.push({ x: 7, y: y });
    for (x = 7; x >= 0; x--) list.push({ x: x, y: 0 });
    for (y = 1; y <= 4; y++) list.push({ x: 0, y: y });
    for (x = 0; x <= 3; x++) list.push({ x: x, y: 5 });
    return list;
  }

  function randInt(rng, min, max) {
    return min + Math.floor(rng() * (max - min + 1));
  }

  function wrap(index, delta) {
    var n = TYPES.length;
    return ((index + delta) % n + n) % n;
  }

  /* 只描述落地效果，不改探险次数。次数由调用方按「是不是骰子」另计。 */
  function resolveLanding(type, rng, buffActive) {
    if (type === "start") {
      return { points: 0, shards: 0, move: 0, grantBuff: false, consumeBuff: false, chests: 0, event: "start" };
    }
    if (type === "points") {
      var gain = randInt(rng, 10, 50);
      if (buffActive) gain *= 2;
      return { points: gain, shards: 0, move: 0, grantBuff: false, consumeBuff: !!buffActive, chests: 0, event: "points" };
    }
    if (type === "shard") {
      return { points: 0, shards: 1, move: 0, grantBuff: false, consumeBuff: false, chests: 0, event: "shard" };
    }
    if (type === "chest") {
      var pts = 0;
      for (var i = 0; i < 3; i++) pts += randInt(rng, 20, 80);
      if (buffActive) pts *= 2;
      return { points: pts, shards: 0, move: 0, grantBuff: false, consumeBuff: !!buffActive, chests: 3, event: "chest" };
    }
    var roll = rng();
    if (roll < 1 / 3) {
      return { points: 0, shards: 0, move: 2, grantBuff: false, consumeBuff: false, chests: 0, event: "forward" };
    }
    if (roll < 2 / 3) {
      return { points: 0, shards: 0, move: -1, grantBuff: false, consumeBuff: false, chests: 0, event: "back" };
    }
    return { points: 0, shards: 0, move: 0, grantBuff: true, consumeBuff: false, chests: 0, event: "double" };
  }

  /* 故障时，一次开宝箱（3 个小宝箱）给探险次数 +3；正常模式是 0。 */
  function chestExplorationBonus(fault, chests) {
    if (!fault) return 0;
    return chests > 0 ? chests : 0;
  }

  function expectedClaimers(minute) {
    var t = Math.max(0, minute);
    return PLAYERS / (1 + Math.exp(-(t - 48) / 10));
  }

  function faultRatio(minute) {
    var x = Math.min(1, Math.max(0, minute) / 40);
    return 1 + 1.4 * x * x;
  }

  function normalRatio(minute) {
    return 1 + 0.08 * Math.sin(minute / 2.5);
  }

  function claimersAt(minute, fault) {
    var expected = expectedClaimers(minute);
    var ratio = fault ? faultRatio(minute) : normalRatio(minute);
    return {
      minute: minute,
      expected: expected,
      actual: expected * ratio,
      ratio: ratio,
      deviation: ratio - 1
    };
  }

  function alarmAt(minute, fault) {
    var sample = claimersAt(minute, fault);
    var dev = Math.abs(sample.deviation);
    return {
      sample: sample,
      yellowSlice: dev > 0.3,
      redSlice: dev > 0.5
    };
  }

  /* 从第 1 分钟走到 maxMinute，返回第一次黄、第一次红。 */
  function scan(fault, maxMinute) {
    var yellowStreak = 0;
    var yellowAt = null;
    var redAt = null;
    var peak = 0;
    var peakAt = 0;
    var series = [];
    var limit = maxMinute || 80;
    for (var t = 1; t <= limit; t++) {
      var row = alarmAt(t, fault);
      series.push(row.sample);
      if (row.sample.ratio > peak) {
        peak = row.sample.ratio;
        peakAt = t;
      }
      if (row.yellowSlice) {
        yellowStreak += 1;
        if (yellowStreak >= 2 && yellowAt == null) yellowAt = t;
      } else {
        yellowStreak = 0;
      }
      if (row.redSlice && redAt == null) redAt = t;
    }
    return { yellowAt: yellowAt, redAt: redAt, peak: peak, peakAt: peakAt, series: series };
  }

  function reconcile(sample) {
    return {
      issued: Math.round(sample.actual * STAGE_POINTS),
      source: Math.round(sample.expected * STAGE_POINTS)
    };
  }

  var MILESTONES = [
    { at: 10, points: 100, badge: "启航" },
    { at: 20, points: 200, badge: "远航" },
    { at: 35, points: 400, badge: "星途" }
  ];

  return {
    COLS: COLS,
    ROWS: ROWS,
    PLAYERS: PLAYERS,
    STAGE_POINTS: STAGE_POINTS,
    TYPES: TYPES,
    MILESTONES: MILESTONES,
    coords: coords,
    wrap: wrap,
    randInt: randInt,
    resolveLanding: resolveLanding,
    chestExplorationBonus: chestExplorationBonus,
    expectedClaimers: expectedClaimers,
    faultRatio: faultRatio,
    normalRatio: normalRatio,
    claimersAt: claimersAt,
    scan: scan,
    reconcile: reconcile
  };
});
