/* 活动运营 AI 中台 · 规则引擎（纯计算，不写死红黄绿）
 * 浏览器里挂到 window.HubEngine，Node 里 module.exports。
 *
 * 8 条规则的阈值：
 *   预算占用   >100% 红，>90% 黄（三个业务相同）
 *   大奖上限   无数量上限直接红；否则 价值/预算 > 红线红，> 黄线黄
 *   积分通胀   产出/消耗 > 红线红，> 黄线黄
 *   新号套利   奖励/获取成本 >1 红，>0.7 黄；没有活跃门槛时，没到红也至少黄
 *   人均产出   日最高/日人均 > 红线红，> 黄线黄
 *   活动毛利   收入−成本 <0 红；毛利率 <10% 黄
 *   概率保底   概率合计不是 100%、未公示、或保底不可达，任一即红
 *   积分守恒   有一笔发放对不上来源即红
 *
 * 黄线没有按业务单独给表，按休闲社交的比例外推，并在界面上写出来：
 *   通胀黄线 = 红线 × (1.2/1.5)
 *   人均黄线 = 红线 × (3/5)
 *   大奖黄线 = 红线 × (5%/10%)
 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.HubEngine = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  var BIZ = {
    social: {
      id: "social",
      name: "休闲社交",
      inflationRed: 1.5,
      inflationYellow: 1.2,
      outputRed: 5,
      outputYellow: 3,
      prizeRed: 0.1,
      prizeYellow: 0.05
    },
    rpg: {
      id: "rpg",
      name: "仙侠 RPG",
      inflationRed: 1.3,
      inflationYellow: 1.04,
      outputRed: 3,
      outputYellow: 1.8,
      prizeRed: 0.15,
      prizeYellow: 0.075
    },
    td: {
      id: "td",
      name: "塔防策略",
      inflationRed: 1.6,
      inflationYellow: 1.28,
      outputRed: 6,
      outputYellow: 3.6,
      prizeRed: 0.08,
      prizeYellow: 0.04
    }
  };

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function num(v, fallback) {
    var n = typeof v === "number" ? v : parseFloat(v);
    return isFinite(n) ? n : (fallback == null ? 0 : fallback);
  }

  function round(n, d) {
    var p = Math.pow(10, d || 0);
    return Math.round(n * p) / p;
  }

  function presetA() {
    return {
      id: "A",
      name: "春节拉新冲榜",
      demand: "春节 7 天，做个邀请好友冲榜活动，预算 5 万，前 10 名给大奖，目标拉新 3 万。",
      days: 7,
      budget: 50000,
      targetNew: 30000,
      inviteReward: 0.5,
      grandValue: 2000,
      grandCount: 10,
      grandCapped: false,
      stageCost: 0,
      chestCost: 0,
      chestInSheet: true,
      hasGacha: false,
      pulls: 0,
      probs: { gold: 0, purple: 0, blue: 0, green: 0, white: 0 },
      costs: { gold: 0, purple: 0, blue: 0, green: 0, white: 0 },
      pointsOut: 110000,
      pointsIn: 100000,
      newUserReward: 6,
      acquireCost: 12,
      activeGate: false,
      dailyMax: 30,
      dailyAvg: 12,
      revenue: 60000,
      published: true,
      pityReachable: true,
      pityN: 0,
      unsourced: false
    };
  }

  function presetB() {
    return {
      id: "B",
      name: "星途探险",
      demand: "做一个跳格子活动，掷骰子前进，满 10/20/35 次探险给阶段奖励，宝箱格给额外奖励，活动 7 天。",
      days: 7,
      budget: 20000,
      targetNew: 0,
      inviteReward: 0,
      grandValue: 900,
      grandCount: 1,
      grandCapped: true,
      stageCost: 12400,
      chestCost: 6000,
      chestInSheet: false,
      hasGacha: false,
      pulls: 0,
      probs: { gold: 0, purple: 0, blue: 0, green: 0, white: 0 },
      costs: { gold: 0, purple: 0, blue: 0, green: 0, white: 0 },
      pointsOut: 102000,
      pointsIn: 100000,
      newUserReward: 4,
      acquireCost: 20,
      activeGate: true,
      dailyMax: 24,
      dailyAvg: 16,
      revenue: 28000,
      published: true,
      pityReachable: true,
      pityN: 0,
      unsourced: false
    };
  }

  function presetC() {
    return {
      id: "C",
      name: "星愿祈愿",
      demand: "用积分换祈愿石抽奖，单抽和十连，最高奖是限定皮肤，要有保底。",
      days: 7,
      budget: 10000,
      targetNew: 0,
      inviteReward: 0,
      grandValue: 900,
      grandCount: 1,
      grandCapped: true,
      stageCost: 0,
      chestCost: 0,
      chestInSheet: true,
      hasGacha: true,
      pulls: 8000,
      probs: { gold: 1, purple: 9, blue: 30, green: 30, white: 29.5 },
      costs: { gold: 30, purple: 3, blue: 0.5, green: 0.05, white: 0.02 },
      pointsOut: 167200,
      pointsIn: 800000,
      newUserReward: 8,
      acquireCost: 20,
      activeGate: true,
      dailyMax: 200,
      dailyAvg: 80,
      revenue: 12000,
      published: true,
      pityReachable: true,
      pityN: 60,
      unsourced: false
    };
  }

  function presets() {
    return { A: presetA(), B: presetB(), C: presetC() };
  }

  function probSum(scene) {
    var p = scene.probs || {};
    return num(p.gold) + num(p.purple) + num(p.blue) + num(p.green) + num(p.white);
  }

  function evCost(scene) {
    var p = scene.probs || {};
    var c = scene.costs || {};
    var keys = ["gold", "purple", "blue", "green", "white"];
    var sum = 0;
    keys.forEach(function (k) {
      sum += (num(p[k]) / 100) * num(c[k]);
    });
    return sum;
  }

  /* 规则引擎看到的奖励总成本。宝箱没写进预算表时，这里照样加回去。 */
  function totalCost(scene) {
    var base = num(scene.stageCost) + num(scene.chestCost);
    if (scene.id === "A") {
      base += num(scene.grandCount) * num(scene.grandValue) + num(scene.targetNew) * num(scene.inviteReward);
    }
    if (scene.hasGacha) base += num(scene.pulls) * evCost(scene);
    return base;
  }

  function band(value, yellow, red) {
    if (value > red) return "red";
    if (value > yellow) return "yellow";
    return "green";
  }

  function pct(n) {
    return round(n * 100, 1) + "%";
  }

  function money(n) {
    if (!isFinite(n)) return "—";
    var digits = Math.abs(n - Math.round(n)) < 0.001 ? 0 : 2;
    return round(n, digits).toLocaleString("zh-CN") + " 元";
  }

  function ratioText(n) {
    if (!isFinite(n)) return "无法计算";
    return round(n, 2) + " 倍";
  }

  function evaluate(raw, biz) {
    var scene = raw || presetA();
    biz = biz || BIZ.social;
    var cost = totalCost(scene);
    var budget = num(scene.budget);
    var budgetRatio = budget > 0 ? cost / budget : Infinity;
    var prizeRatio = budget > 0 ? num(scene.grandValue) / budget : Infinity;
    var pointsIn = num(scene.pointsIn);
    var pointsOut = num(scene.pointsOut);
    var inflation = pointsIn > 0 ? pointsOut / pointsIn : (pointsOut > 0 ? Infinity : 0);
    var acquire = num(scene.acquireCost);
    var newbie = acquire > 0 ? num(scene.newUserReward) / acquire : (num(scene.newUserReward) > 0 ? Infinity : 0);
    var avg = num(scene.dailyAvg);
    var output = avg > 0 ? num(scene.dailyMax) / avg : (num(scene.dailyMax) > 0 ? Infinity : 0);
    var revenue = num(scene.revenue);
    var profit = revenue - cost;
    var margin = revenue > 0 ? profit / revenue : (profit < 0 ? -1 : 0);
    var sum = scene.hasGacha ? probSum(scene) : 100;
    var sumOk = Math.abs(sum - 100) < 0.051;
    var published = scene.hasGacha ? !!scene.published : true;
    var pityOk = scene.hasGacha ? !!scene.pityReachable : true;

    var rules = [];

    var r1Level = band(budgetRatio, 0.9, 1);
    rules.push({
      id: 1,
      name: "预算占用",
      formula: "预计奖励总成本 ÷ 活动预算",
      calc: money(cost) + " ÷ " + money(budget) + " = " + (isFinite(budgetRatio) ? pct(budgetRatio) : "无法计算"),
      threshold: "＞100% 红，＞90% 黄",
      level: r1Level,
      suggestion: r1Level === "green"
        ? "通过。"
        : (r1Level === "red"
          ? "奖励成本已经超过预算。先减奖励，或把预算提高到 " + money(Math.ceil(cost / 0.85)) + " 以上。"
          : "占用进了黄区。宝箱或其他漏计的奖励要算进预算，并把预算留到 90% 以下，例如 " + money(Math.ceil(cost / 0.85)) + "。")
    });

    var r2Level = scene.grandCapped ? band(prizeRatio, biz.prizeYellow, biz.prizeRed) : "red";
    var prizeCapText = scene.grandCapped ? "有上限，按 " + num(scene.grandCount) + " 份" : "没有数量上限";
    rules.push({
      id: 2,
      name: "大奖上限",
      formula: "单个奖品价值 ÷ 活动预算；没有数量上限直接红",
      calc: money(num(scene.grandValue)) + " ÷ " + money(budget) + " = " + (isFinite(prizeRatio) ? pct(prizeRatio) : "无法计算") + "（" + prizeCapText + "）",
      threshold: "红线 " + pct(biz.prizeRed) + "，黄线 " + pct(biz.prizeYellow) + "；无上限直接红",
      level: r2Level,
      suggestion: !scene.grandCapped
        ? "大奖没有数量上限，这条直接是红。先写成「每人 1 份，共 " + (num(scene.grandCount) || 10) + " 份」。"
        : (r2Level === "green"
          ? "通过。"
          : "单个大奖占预算 " + pct(prizeRatio) + "，高过" + (r2Level === "red" ? "红" : "黄") + "线。把大奖价值降到 " + money(budget * biz.prizeYellow * 0.9) + " 以内，或提高预算。")
    });

    var r3Level = band(inflation, biz.inflationYellow, biz.inflationRed);
    rules.push({
      id: 3,
      name: "积分通胀",
      formula: "活动期积分产出 ÷ 积分消耗",
      calc: Math.round(pointsOut).toLocaleString("zh-CN") + " ÷ " + Math.round(pointsIn).toLocaleString("zh-CN") + " = " + ratioText(inflation),
      threshold: "红线 " + biz.inflationRed + " 倍，黄线 " + biz.inflationYellow + " 倍",
      level: r3Level,
      suggestion: r3Level === "green"
        ? "通过。"
        : "产出是消耗的 " + ratioText(inflation) + "，高过" + (r3Level === "red" ? "红" : "黄") + "线。少发一点，或补上对应的消耗。"
    });

    var r4Level = band(newbie, 0.7, 1);
    if (!scene.activeGate && r4Level !== "red") r4Level = "yellow";
    rules.push({
      id: 4,
      name: "新号套利",
      formula: "新号可得奖励价值 ÷ 单个新号获取成本；口径没有活跃门槛则至少黄",
      calc: money(num(scene.newUserReward)) + " ÷ " + money(acquire) + " = " + ratioText(newbie) + (scene.activeGate ? "（有活跃门槛）" : "（没有活跃门槛）"),
      threshold: "＞1 红，＞0.7 黄；无活跃门槛至少黄",
      level: r4Level,
      suggestion: r4Level === "green"
        ? "通过。"
        : (!scene.activeGate
          ? "计数口径没写活跃门槛，新号注册就能拿奖。邀请成功要改成「被邀请人 3 日活跃才计」。"
          : "新号能拿走的奖励相对获取成本过高（" + ratioText(newbie) + "）。把新号可得奖励降到获取成本的 0.7 倍以下。")
    });

    var r5Level = band(output, biz.outputYellow, biz.outputRed);
    rules.push({
      id: 5,
      name: "人均产出上限",
      formula: "单用户日最高可得积分 ÷ 日人均积分",
      calc: round(num(scene.dailyMax), 1) + " ÷ " + round(avg, 1) + " = " + ratioText(output),
      threshold: "红线 " + biz.outputRed + " 倍，黄线 " + biz.outputYellow + " 倍",
      level: r5Level,
      suggestion: r5Level === "green"
        ? "通过。"
        : "单人一天最多能拿到人均的 " + ratioText(output) + "，高过" + (r5Level === "red" ? "红" : "黄") + "线。给单人加上限。"
    });

    var r6Level = profit < 0 ? "red" : (margin < 0.1 ? "yellow" : "green");
    rules.push({
      id: 6,
      name: "活动毛利",
      formula: "预计收入 − 奖励成本；毛利率 = 毛利 ÷ 预计收入",
      calc: money(revenue) + " − " + money(cost) + " = " + money(profit) + "，毛利率 " + (revenue > 0 ? pct(margin) : "无法计算"),
      threshold: "毛利 <0 红，毛利率 <10% 黄",
      level: r6Level,
      suggestion: r6Level === "green"
        ? "通过。"
        : (profit < 0
          ? "这笔活动算下来是亏的。提高广告收入，或把奖励成本降下来。"
          : "有毛利，但毛利率不到 10%。再留一点空间，别贴着线做。")
    });

    var r7Level = (sumOk && published && pityOk) ? "green" : "red";
    var r7Calc = scene.hasGacha
      ? "概率合计 " + round(sum, 2) + "%，" + (published ? "已公示" : "未公示") + "，" + (pityOk ? "保底可达" : "保底不可达")
      : "这个活动按名次发奖，没有随机概率。公示为确定性奖励。";
    rules.push({
      id: 7,
      name: "概率与保底",
      formula: "概率合计是否为 100%，是否公示，保底是否可达",
      calc: r7Calc,
      threshold: "有一项不满足即红",
      level: r7Level,
      suggestion: r7Level === "green"
        ? "通过。"
        : (!sumOk
          ? "概率合计是 " + round(sum, 2) + "%，不是 100%。把差的部分补到最后一档，或整体归一。"
          : (!published
            ? "概率没有公示。活动页上要能打开完整概率表。"
            : "保底按现在的配置到不了。写清十连和累计保底，并且真的发得出来。"))
    });

    var r8Level = scene.unsourced ? "red" : "green";
    rules.push({
      id: 8,
      name: "积分守恒",
      formula: "每一笔积分发放都要有扣减或预算来源",
      calc: scene.unsourced ? "存在对不上来源的发放" : "每笔发放都能对上预算或扣减",
      threshold: "有无来源发放即红",
      level: r8Level,
      suggestion: r8Level === "green" ? "通过。" : "有积分发出去但没有预算或扣减。先补来源，再允许发放。"
    });

    return {
      rules: rules,
      cost: cost,
      budgetRatio: budgetRatio,
      profit: profit,
      margin: margin,
      probSum: sum,
      allGreen: rules.every(function (r) { return r.level === "green"; })
    };
  }

  function normalizeProbs(probs) {
    var keys = ["gold", "purple", "blue", "green", "white"];
    var next = { gold: 0, purple: 0, blue: 0, green: 0, white: 0 };
    var sum = 0;
    keys.forEach(function (k) {
      next[k] = Math.max(0, num(probs && probs[k]));
      sum += next[k];
    });
    if (sum <= 0) return { gold: 1, purple: 9, blue: 30, green: 30, white: 30 };
    var used = 0;
    keys.forEach(function (k, i) {
      if (i === keys.length - 1) return;
      next[k] = round(next[k] / sum * 100, 1);
      used += next[k];
    });
    next.white = round(100 - used, 1);
    if (next.white < 0) {
      next.green = round(next.green + next.white, 1);
      next.white = 0;
    }
    return next;
  }

  /* 按当前业务的黄线把方案改到全绿。数值是算出来的，不是一张写死的「通过」配置。 */
  function adopt(raw, biz) {
    var scene = clone(raw);
    biz = biz || BIZ.social;
    scene.grandCapped = true;
    scene.activeGate = true;
    scene.published = true;
    scene.pityReachable = true;
    scene.unsourced = false;
    scene.chestInSheet = true;
    if (!scene.grandCount || scene.grandCount < 1) scene.grandCount = scene.id === "A" ? 10 : 1;
    if (scene.hasGacha) scene.probs = normalizeProbs(scene.probs);

    for (var pass = 0; pass < 8; pass++) {
      var cost = totalCost(scene);
      if (!(scene.budget > 0) || cost / scene.budget > 0.9) {
        scene.budget = Math.max(1, Math.ceil(cost / 0.85));
      }
      if (!(scene.budget > 0) || scene.grandValue / scene.budget > biz.prizeYellow) {
        scene.grandValue = Math.floor(scene.budget * biz.prizeYellow * 0.9 * 100) / 100;
        if (scene.grandValue < 0) scene.grandValue = 0;
      }
      if (!(scene.pointsIn > 0)) scene.pointsIn = 1;
      if (scene.pointsOut / scene.pointsIn > biz.inflationYellow) {
        scene.pointsOut = Math.floor(scene.pointsIn * biz.inflationYellow * 0.95);
      }
      if (!(scene.acquireCost > 0)) scene.acquireCost = 1;
      if (scene.newUserReward / scene.acquireCost > 0.7) {
        scene.newUserReward = Math.floor(scene.acquireCost * 0.6 * 100) / 100;
      }
      if (!(scene.dailyAvg > 0)) scene.dailyAvg = 1;
      if (scene.dailyMax / scene.dailyAvg > biz.outputYellow) {
        scene.dailyMax = Math.floor(scene.dailyAvg * biz.outputYellow * 0.9 * 100) / 100;
      }
      cost = totalCost(scene);
      var profit = scene.revenue - cost;
      var margin = scene.revenue > 0 ? profit / scene.revenue : -1;
      if (profit < 0 || margin < 0.1) {
        scene.revenue = Math.max(1, Math.ceil(cost / 0.8));
      }
    }
    return scene;
  }

  function plans() {
    return {
      A: "活动目标：春节 7 天，预算 5 万，拉新 3 万。\n玩法：好友完成注册就计入冲榜，按邀请人数排名。\n奖励：前 10 名给大奖，每成功邀请 1 人再给一份小奖。\n节奏：前两天预热，中间四天冲榜，最后一天结算。",
      B: "活动目标：做 7 天跳格子，用阶段奖励把人留住。\n玩法：掷骰子往前走。探险次数只数掷骰子，开宝箱和问号事件不算。\n奖励：满 10、20、35 次领阶段奖励；宝箱格再开 3 个小宝箱。\n节奏：每天推进一小段，第 7 天冲 35 次那一档。",
      C: "活动目标：用演示积分换祈愿石抽奖，最高奖是限定星座皮肤。\n玩法：单抽 1 颗，十连 10 颗。十连至少出紫色，累计 60 抽必出金色。\n奖励：金 1%，紫 9%，蓝 30%，绿 30%，白 29.5%。\n节奏：活动 7 天，概率放在页面上给玩家看。"
    };
  }

  function countingRows(scene) {
    if (scene.id === "A") {
      var inviteMiss = scene.activeGate
        ? "未满 3 日活跃的邀请、同一设备重复注册"
        : "同一设备重复注册";
      return [
        {
          name: "邀请成功",
          include: "好友完成注册",
          exclude: inviteMiss,
          cap: "同一设备只计 1 次",
          warn: scene.activeGate ? "" : "口径不完整，可能被刷：没写被邀请人需 3 日活跃"
        },
        {
          name: "冲榜大奖",
          include: "邀请成功后的排名",
          exclude: "自己注册、重复绑定",
          cap: scene.grandCapped ? ("前 " + num(scene.grandCount) + " 名，各 1 份") : "未设数量上限",
          warn: scene.grandCapped ? "" : "大奖没有数量上限"
        },
        {
          name: "预算",
          include: "榜单大奖、邀请奖励",
          exclude: "运营自己的投放不从这里出",
          cap: "活动预算 " + money(num(scene.budget)),
          warn: ""
        }
      ];
    }
    if (scene.id === "B") {
      return [
        {
          name: "探险次数",
          include: "掷骰子前进",
          exclude: "开宝箱、问号事件、道具位移",
          cap: "无",
          warn: ""
        },
        {
          name: "阶段奖励",
          include: "探险次数达到 10 / 20 / 35",
          exclude: "开宝箱次数、问号事件",
          cap: "每档每用户 1 次",
          warn: ""
        },
        {
          name: "宝箱奖励",
          include: "走到宝箱格并打开",
          exclude: "不计入探险次数",
          cap: "每格每圈 1 次",
          warn: ""
        }
      ];
    }
    var sum = round(probSum(scene), 2);
    return [
      {
        name: "祈愿次数",
        include: "单抽，以及十连里的每一抽",
        exclude: "不消耗祈愿石的操作",
        cap: "无",
        warn: ""
      },
      {
        name: "金色保底",
        include: "连续未出金的抽取",
        exclude: "出金后从 0 重新计",
        cap: "第 " + (num(scene.pityN) || 60) + " 抽必出金",
        warn: scene.pityReachable ? "" : "保底写成了不可达"
      },
      {
        name: "十连保底",
        include: "同一次十连中的 10 抽",
        exclude: "拆开的单抽不触发十连保底",
        cap: "至少 1 个紫色及以上",
        warn: ""
      },
      {
        name: "概率合计",
        include: "金、紫、蓝、绿、白五档",
        exclude: "保底补发不另算一档概率",
        cap: "合计应为 100%（当前 " + sum + "%）",
        warn: Math.abs(sum - 100) < 0.051 ? "" : "概率合计不是 100%"
      }
    ];
  }

  function casesFor(scene) {
    var sum = scene.hasGacha ? round(probSum(scene), 2) : 100;
    var common = [
      "积分扣减失败时，奖励不应发放。",
      "同一笔请求并发打两次，只发放一次奖励。"
    ];
    if (scene.id === "A") {
      return [
        "被邀请人未满 3 日活跃时，邀请成功次数不应增加。",
        "同一设备注册多个账号，邀请分只计一次。",
        scene.grandCapped
          ? "前 " + num(scene.grandCount) + " 名之外，不再发放大奖。"
          : "当前大奖没有数量上限，这条用例现在会失败：发放份数必须有上限。",
        "奖励总成本不得超过活动预算 " + money(num(scene.budget)) + "。",
        common[0],
        common[1]
      ];
    }
    if (scene.id === "B") {
      return [
        "开宝箱后，探险次数不应增加。",
        "问号事件里的前进或后退，不增加探险次数。",
        "探险次数达到 10、20、35 才可领取对应阶段奖励，每档只领一次。",
        "并发重复请求开宝箱，只发放一次奖励。",
        "宝箱奖励必须算进奖励总成本。当前宝箱成本 " + money(num(scene.chestCost)) + "。",
        "阶段奖励暂停时，玩家不能领到 10 / 20 / 35 次的奖励。"
      ];
    }
    return [
      "概率合计应等于 100%。当前合计 " + sum + "%。",
      "十连之内至少出现紫色及以上；拆开的单抽不吃这条保底。",
      "连续 " + (num(scene.pityN) || 60) + " 抽未出金时，下一抽必出金，然后计数清零。",
      "单抽消耗 100 演示积分，十连消耗 1000。积分不够时不发放。",
      "公示的概率表和配置里的五档概率一致。",
      common[0],
      common[1]
    ];
  }

  function configJson(scene) {
    var body = {
      scene: scene.id,
      name: scene.name,
      days: scene.days,
      budget: num(scene.budget),
      rewardCost: round(totalCost(scene), 2),
      grandPrize: {
        value: num(scene.grandValue),
        count: num(scene.grandCount),
        capped: !!scene.grandCapped
      },
      points: { out: num(scene.pointsOut), in: num(scene.pointsIn) },
      newUser: {
        reward: num(scene.newUserReward),
        acquireCost: num(scene.acquireCost),
        activeGate: !!scene.activeGate
      },
      daily: { max: num(scene.dailyMax), avg: num(scene.dailyAvg) },
      revenue: num(scene.revenue),
      sourced: !scene.unsourced
    };
    if (scene.id === "A") {
      body.invite = { targetNew: num(scene.targetNew), rewardEach: num(scene.inviteReward) };
    }
    if (scene.id === "B") {
      body.stageRewardCost = num(scene.stageCost);
      body.chestRewardCost = num(scene.chestCost);
      body.chestInBudgetSheet = !!scene.chestInSheet;
      body.note = scene.chestInSheet
        ? "宝箱奖励已经算进预算。"
        : "宝箱奖励由规则引擎补进总成本，预算表预设里没写这一笔。";
    }
    if (scene.hasGacha) {
      body.pulls = num(scene.pulls);
      body.probability = scene.probs;
      body.probabilitySum = round(probSum(scene), 2);
      body.unitCost = scene.costs;
      body.published = !!scene.published;
      body.pityReachable = !!scene.pityReachable;
      body.pityAt = num(scene.pityN) || 60;
      body.chestInBudgetSheet = true;
    }
    return body;
  }

  /* 上线监控用的 7 天预期累计成本，直接拿规则算出来的总成本均摊。 */
  function expectedCurve(scene) {
    var cost = totalCost(scene);
    var days = Math.max(1, num(scene.days) || 7);
    var points = [];
    for (var d = 1; d <= days; d++) {
      points.push({ day: d, value: round(cost * d / days, 2) });
    }
    return points;
  }

  return {
    BIZ: BIZ,
    presets: presets,
    evaluate: evaluate,
    adopt: adopt,
    plans: plans,
    countingRows: countingRows,
    casesFor: casesFor,
    configJson: configJson,
    expectedCurve: expectedCurve,
    totalCost: totalCost,
    probSum: probSum,
    evCost: evCost
  };
});
