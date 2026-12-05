/* node demo/self-check.js
 * 三个 Demo 的规则、监控和抽奖自检。不启动页面。
 */
var assert = require("assert");
var hub = require("./hub/engine");
var journey = require("./journey/engine");
var wish = require("./wish/engine");

function levels(scene, biz) {
  var report = hub.evaluate(scene, biz);
  var map = {};
  report.rules.forEach(function (rule) { map[rule.id] = rule.level; });
  return { map: map, allGreen: report.allGreen, report: report };
}

function expectMap(actual, expected, label) {
  Object.keys(expected).forEach(function (id) {
    assert.strictEqual(actual[id], expected[id], label + " 规则 " + id + " 应为 " + expected[id] + "，实际 " + actual[id]);
  });
}

var social = hub.BIZ.social;
var rpg = hub.BIZ.rpg;
var td = hub.BIZ.td;
var presets = hub.presets();

var a = levels(presets.A, social);
expectMap(a.map, { 1: "green", 2: "red", 3: "green", 4: "yellow", 5: "green", 6: "green", 7: "green", 8: "green" }, "场景 A 休闲社交");

var b = levels(presets.B, social);
expectMap(b.map, { 1: "yellow", 2: "green", 3: "green", 4: "green", 5: "green", 6: "green", 7: "green", 8: "green" }, "场景 B 休闲社交");
assert.ok(hub.countingRows(presets.B).every(function (row) { return !row.warn; }), "场景 B 计数口径应完整");
assert.ok(hub.countingRows(presets.A).some(function (row) { return row.warn && row.warn.indexOf("3 日活跃") >= 0; }), "场景 A 邀请口径应标黄");

var c = levels(presets.C, social);
expectMap(c.map, { 1: "green", 2: "yellow", 3: "green", 4: "green", 5: "green", 6: "green", 7: "red", 8: "green" }, "场景 C 休闲社交");
assert.ok(Math.abs(hub.probSum(presets.C) - 99.5) < 0.001, "场景 C 概率合计应为 99.5");

var aRpg = levels(presets.A, rpg);
assert.strictEqual(aRpg.map[3], "yellow", "仙侠通胀黄线更紧，场景 A 的 1.10 倍应转黄");
assert.strictEqual(aRpg.map[5], "yellow", "仙侠人均黄线更紧，场景 A 的 2.5 倍应转黄");
var bTd = levels(presets.B, td);
assert.strictEqual(bTd.map[2], "yellow", "塔防大奖黄线 4%，场景 B 的 4.5% 应转黄");
var cTd = levels(presets.C, td);
assert.strictEqual(cTd.map[2], "red", "塔防大奖红线 8%，场景 C 的 9% 应转红");

["A", "B", "C"].forEach(function (id) {
  [social, rpg, td].forEach(function (biz) {
    var fixed = hub.adopt(presets[id], biz);
    var report = hub.evaluate(fixed, biz);
    assert.ok(report.allGreen, id + " 采纳后在「" + biz.name + "」应全绿：" + report.rules.filter(function (r) { return r.level !== "green"; }).map(function (r) { return r.id + r.level; }).join(","));
  });
});

var edited = JSON.parse(JSON.stringify(presets.A));
edited.budget = 1000;
var editedLevels = levels(edited, social);
assert.strictEqual(editedLevels.map[1], "red", "预算改小后规则 1 应转红");
var editedFixed = hub.adopt(edited, social);
assert.ok(hub.evaluate(editedFixed, social).allGreen, "改坏后再采纳应回到全绿");

var curve = hub.expectedCurve(presets.B);
assert.strictEqual(curve.length, 7);
assert.ok(curve[6].value > curve[0].value, "预期曲线应逐日上升");

var normal = journey.scan(false, 120);
assert.strictEqual(normal.yellowAt, null, "正常模式 120 分钟不应出现黄警");
assert.strictEqual(normal.redAt, null, "正常模式 120 分钟不应出现红警");
assert.ok(normal.peak < 1.1, "正常模式偏离应小于 10%");

var fault = journey.scan(true, 80);
assert.ok(fault.yellowAt >= 20 && fault.yellowAt <= 40, "黄警应落在模拟 20～40 分钟，实际 " + fault.yellowAt);
assert.ok(fault.redAt >= 20 && fault.redAt <= 40, "红警应落在模拟 20～40 分钟，实际 " + fault.redAt);
assert.ok(fault.redAt > fault.yellowAt, "应先黄后红");
assert.ok(fault.peak >= 2 && fault.peak <= 3, "故障峰值应在 2～3 倍，实际 " + fault.peak);
assert.ok(Math.abs(journey.faultRatio(40) - 2.4) < 0.001, "第 40 分钟倍数应为 2.4");

assert.strictEqual(journey.chestExplorationBonus(false, 3), 0, "正常开宝箱不加探险次数");
assert.strictEqual(journey.chestExplorationBonus(true, 3), 3, "故障开宝箱 +3");
var counts = { start: 0, points: 0, shard: 0, chest: 0, question: 0 };
journey.TYPES.forEach(function (type) { counts[type] += 1; });
assert.deepStrictEqual(counts, { start: 1, points: 8, shard: 6, chest: 4, question: 5 });
assert.strictEqual(journey.coords().length, 24);

var rngSeq = [0.99, 0.5, 0.1];
var cursor = 0;
function seqRng() { return rngSeq[cursor++] == null ? 0.99 : rngSeq[cursor - 1]; }
var question = journey.resolveLanding("question", seqRng, false);
assert.strictEqual(question.event, "double");
assert.strictEqual(question.chests, 0);
var points = journey.resolveLanding("points", function () { return 0; }, true);
assert.ok(points.points >= 20 && points.points <= 100 && points.points % 2 === 0, "双倍后的积分仍是偶数且在范围内");
assert.strictEqual(points.consumeBuff, true);

var pity = wish.freshState();
var whiteRng = function () { return 0.99; };
for (var i = 0; i < 59; i++) {
  var got = wish.pullOnce(pity, whiteRng);
  assert.notStrictEqual(got.id, "gold", "前 59 抽不该被保底抬成金");
}
assert.strictEqual(pity.sinceGold, 59);
var forced = wish.pullOnce(pity, whiteRng);
assert.strictEqual(forced.id, "gold", "第 60 抽必须是金");
assert.strictEqual(pity.sinceGold, 0, "出金后保底计数清零");

var ten = wish.freshState();
var lows = wish.pullTen(ten, whiteRng);
var hasHigh = lows.some(function (prize) { return prize.id === "gold" || prize.id === "purple"; });
assert.ok(hasHigh, "十连至少有一个紫或金");
assert.strictEqual(lows[9].id, "purple", "10 张全低时，第 10 张改为紫");

var player = wish.freshState();
var before = player.points;
var once = wish.wish(player, 1, whiteRng);
assert.ok(once, "积分够时应该能抽");
assert.strictEqual(player.points, before - 100 + once[0].points, "扣 100 后再加上奖品积分，结果仍是整数");
assert.strictEqual(player.points % 1, 0);

var quota = wish.simulateQuota(1000);
assert.ok(quota.maxDelta <= 1.5, "1000 抽配额偏差应在 ±1.5 个百分点内，实际 " + quota.maxDelta);
quota.rows.forEach(function (row) {
  assert.ok(Math.abs(row.actual - row.published) < 0.0001, row.id + " 应贴着公示概率");
});

var random = wish.simulateRandom(50000, Math.random);
assert.ok(random.maxDelta < 1.5, "5 万次随机抽样最大偏差应小于 1.5 个百分点，实际 " + random.maxDelta.toFixed(3));

var sandbox = wish.defaultSandbox();
var baseRules = wish.sandboxRules(sandbox);
assert.strictEqual(baseRules.rules[0].level, "green", "默认规则 2 应为绿");
assert.strictEqual(baseRules.rules[1].level, "green", "默认规则 6 应为绿");
assert.strictEqual(baseRules.rules[2].level, "green", "默认规则 7 应为绿");
assert.ok(baseRules.metrics.profit > 0, "默认配置应赚钱");

var goldUp = Object.assign({}, sandbox, { pGold: 3 });
var goldRules = wish.sandboxRules(goldUp);
assert.strictEqual(goldRules.rules[1].level, "red", "金色概率改到 3% 后毛利应变负、规则 6 转红");
assert.strictEqual(goldRules.rules[2].level, "red", "金色概率改到 3% 且其他档不动，合计不是 100%，规则 7 转红");

var uncapped = Object.assign({}, sandbox, { goldCapped: false });
assert.strictEqual(wish.sandboxRules(uncapped).rules[0].level, "red", "大奖无上限应让规则 2 转红");

var sumBad = Object.assign({}, sandbox, { pWhite: 20 });
assert.strictEqual(wish.sandboxRules(sumBad).rules[2].level, "red", "概率合计不是 100% 时规则 7 转红");

console.log("self-check ok");
console.log("journey fault yellow", fault.yellowAt, "red", fault.redAt, "peak", fault.peak.toFixed(2));
console.log("wish random max delta pp", random.maxDelta.toFixed(3));
