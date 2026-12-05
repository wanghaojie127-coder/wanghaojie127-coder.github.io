/* 运营活动中台演示页。方案文字是预置的，规则数字每次现算。 */
(function () {
  "use strict";
  var engine = window.HubEngine;
  if (!engine) return;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var STEPS = ["选择业务", "活动需求", "生成方案", "配置与口径", "规则校验", "验收用例", "上线监控"];
  var state = blank();

  function blank() {
    var presets = engine.presets();
    return {
      bizId: "social",
      sceneId: "A",
      scenes: { A: presets.A, B: presets.B, C: presets.C },
      demands: { A: presets.A.demand, B: presets.B.demand, C: presets.C.demand },
      dirty: { A: false, B: false, C: false },
      step: 0,
      typed: "",
      typeToken: 0,
      adopted: false
    };
  }

  function scene() { return state.scenes[state.sceneId]; }
  function biz() { return engine.BIZ[state.bizId]; }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function getPath(obj, path) {
    var parts = path.split(".");
    var cur = obj;
    for (var i = 0; i < parts.length; i++) cur = cur[parts[i]];
    return cur;
  }

  function setPath(obj, path, value) {
    var parts = path.split(".");
    var cur = obj;
    for (var i = 0; i < parts.length - 1; i++) cur = cur[parts[i]];
    cur[parts[parts.length - 1]] = value;
  }

  function fields() {
    var s = scene();
    var list = [
      { group: "预算和大奖", key: "budget", label: "活动预算", unit: "元", step: "100" },
      { group: "预算和大奖", key: "grandValue", label: "单个大奖价值", unit: "元", step: "10" },
      { group: "预算和大奖", key: "grandCount", label: "大奖份数（估算）", unit: "份", step: "1" },
      { group: "预算和大奖", key: "grandCapped", label: "大奖有数量上限", type: "bool" }
    ];
    if (s.id === "A") {
      list.push(
        { group: "预算和大奖", key: "targetNew", label: "目标拉新", unit: "人", step: "100" },
        { group: "预算和大奖", key: "inviteReward", label: "每次邀请奖励", unit: "元", step: "0.1" }
      );
    }
    if (s.id === "B") {
      list.push(
        { group: "预算和大奖", key: "stageCost", label: "阶段奖励成本", unit: "元", step: "100" },
        { group: "预算和大奖", key: "chestCost", label: "宝箱奖励成本", unit: "元", step: "100" },
        { group: "预算和大奖", key: "chestInSheet", label: "预算表已经列入宝箱奖励", type: "bool" }
      );
    }
    if (s.hasGacha) {
      list.push(
        { group: "概率", key: "pulls", label: "预计抽奖次数", unit: "次", step: "100" },
        { group: "概率", key: "probs.gold", label: "金色概率", unit: "%", step: "0.1" },
        { group: "概率", key: "probs.purple", label: "紫色概率", unit: "%", step: "0.1" },
        { group: "概率", key: "probs.blue", label: "蓝色概率", unit: "%", step: "0.1" },
        { group: "概率", key: "probs.green", label: "绿色概率", unit: "%", step: "0.1" },
        { group: "概率", key: "probs.white", label: "白色概率", unit: "%", step: "0.1" },
        { group: "概率", key: "costs.gold", label: "金色单件演示成本", unit: "元", step: "0.01" },
        { group: "概率", key: "costs.purple", label: "紫色单件演示成本", unit: "元", step: "0.01" },
        { group: "概率", key: "costs.blue", label: "蓝色单件演示成本", unit: "元", step: "0.01" },
        { group: "概率", key: "costs.green", label: "绿色单件演示成本", unit: "元", step: "0.01" },
        { group: "概率", key: "costs.white", label: "白色单件演示成本", unit: "元", step: "0.01" },
        { group: "概率", key: "published", label: "概率已在活动页公示", type: "bool" },
        { group: "概率", key: "pityReachable", label: "保底按配置能够达到", type: "bool" }
      );
    }
    list.push(
      { group: "积分", key: "pointsOut", label: "活动期积分产出", unit: "分", step: "100" },
      { group: "积分", key: "pointsIn", label: "活动期积分消耗", unit: "分", step: "100" },
      { group: "积分", key: "dailyMax", label: "单用户日最高积分", unit: "分", step: "1" },
      { group: "积分", key: "dailyAvg", label: "日人均积分", unit: "分", step: "1" },
      { group: "积分", key: "revenue", label: "预计收入", unit: "元", step: "100" },
      { group: "积分", key: "unsourced", label: "有一笔积分对不上来源", type: "bool" },
      { group: "新号", key: "newUserReward", label: "新号可得奖励", unit: "元", step: "0.1" },
      { group: "新号", key: "acquireCost", label: "单个新号获取成本", unit: "元", step: "0.1" },
      { group: "新号", key: "activeGate", label: "计数口径写了活跃门槛", type: "bool" }
    );
    return list;
  }

  function fieldHtml(list) {
    var groups = [];
    list.forEach(function (item) {
      var last = groups[groups.length - 1];
      if (!last || last.name !== item.group) groups.push({ name: item.group, items: [item] });
      else last.items.push(item);
    });
    return groups.map(function (group) {
      return '<fieldset class="group"><h3>' + esc(group.name) + "</h3>" + group.items.map(function (item) {
        if (item.type === "bool") {
          return '<div class="field check"><label for="f-' + esc(item.key) + '">' + esc(item.label) + '</label><input id="f-' + esc(item.key) + '" data-k="' + esc(item.key) + '" type="checkbox"' + (getPath(scene(), item.key) ? " checked" : "") + "></div>";
        }
        var value = getPath(scene(), item.key);
        return '<div class="field"><label for="f-' + esc(item.key) + '">' + esc(item.label) + '</label><div class="box"><input id="f-' + esc(item.key) + '" data-k="' + esc(item.key) + '" type="number" inputmode="decimal" step="' + esc(item.step) + '" value="' + esc(value) + '"><span>' + esc(item.unit) + "</span></div></div>";
      }).join("") + "</fieldset>";
    }).join("");
  }

  function rulesHtml() {
    var report = engine.evaluate(scene(), biz());
    var reds = report.rules.filter(function (r) { return r.level === "red"; }).length;
    var yellows = report.rules.filter(function (r) { return r.level === "yellow"; }).length;
    var summary = report.allGreen
      ? "8 条都是绿的。"
      : ("现在 " + reds + " 条红，" + yellows + " 条黄。");
    var note = state.adopted ? '<p class="warn">已按修改建议改完，8 条规则重新算过。</p>' : "";
    return note + '<p class="summary" id="rule-summary">' + esc(summary) + "</p>" +
      '<div class="rules" id="rule-list">' + report.rules.map(function (rule) {
        var word = rule.level === "red" ? "红" : (rule.level === "yellow" ? "黄" : "绿");
        return '<article class="rule ' + rule.level + '" data-rule="' + rule.id + '" data-level="' + rule.level + '">' +
          "<header><b>" + rule.id + " " + esc(rule.name) + '</b><span class="tag ' + rule.level + '">' + word + "</span></header>" +
          '<p class="formula">' + esc(rule.formula) + "</p>" +
          '<p class="calc">' + esc(rule.calc) + "</p>" +
          '<p class="th">阈值：' + esc(rule.threshold) + "</p>" +
          '<p class="say">' + esc(rule.suggestion) + "</p></article>";
      }).join("") + "</div>";
  }

  function curveSvg() {
    var points = engine.expectedCurve(scene());
    var max = 0;
    points.forEach(function (p) { if (p.value > max) max = p.value; });
    if (max <= 0) max = 1;
    var w = 320;
    var h = 150;
    var pad = 18;
    var d = points.map(function (p, i) {
      var x = pad + (points.length === 1 ? 0 : i / (points.length - 1)) * (w - pad * 2);
      var y = h - pad - (p.value / max) * (h - pad * 2);
      return (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
    }).join(" ");
    var last = points[points.length - 1];
    return '<svg class="curve" viewBox="0 0 320 150" role="img" aria-label="7 天预期奖励成本">' +
      '<path d="' + d + '" fill="none" stroke="#2340FF" stroke-width="3" stroke-linejoin="round"/>' +
      '<text x="18" y="16" fill="#6B6A63" font-size="12">预期累计成本</text>' +
      '<text x="300" y="146" text-anchor="end" fill="#141413" font-size="12">第 ' + last.day + " 天 " + Math.round(last.value).toLocaleString("zh-CN") + " 元</text></svg>";
  }

  function body() {
    var s = scene();
    var report = engine.evaluate(s, biz());
    if (state.step === 0) {
      var rows = ["social", "rpg", "td"].map(function (id) {
        var item = engine.BIZ[id];
        return '<tr class="' + (id === state.bizId ? "on" : "") + '"><td>' + esc(item.name) + "</td><td>" + item.inflationRed + "</td><td>" + item.outputRed + " 倍</td><td>" + Math.round(item.prizeRed * 100) + "%</td></tr>";
      }).join("");
      return "<h2>同一套规则，换业务只换阈值</h2><p>8 条规则的算法不动。休闲社交、仙侠、塔防用的红线不一样，黄线按休闲社交的比例外推。</p>" +
        '<table class="param-table"><thead><tr><th>业务</th><th>积分通胀红线</th><th>人均产出红线</th><th>大奖占预算红线</th></tr></thead><tbody>' + rows + "</tbody></table>" +
        "<p class=\"fine\">当前是「" + esc(biz().name) + "」。到规则校验那一步改一个参数，或换上面的业务，结论会重算。</p>";
    }
    if (state.step === 1) {
      return "<h2>" + esc(s.name) + "</h2><p>需求可以改字。改了也还是用这套预置方案，演示版不会临时编一个新活动。</p>" +
        '<label class="fine" for="demand">运营怎么说</label>' +
        '<textarea id="demand" class="demand" data-demand>' + esc(state.demands[s.id]) + "</textarea>" +
        (state.dirty[s.id] ? '<p class="warn">演示版使用预置结果。</p>' : "");
    }
    if (state.step === 2) {
      return "<h2>方案</h2>" +
        '<div class="model"><span class="model-badge">预置模型输出</span><p id="typed">' + esc(state.typed) + (state.typed.length < engine.plans()[s.id].length && !reduce ? '<i class="caret"> </i>' : "") + "</p></div>";
    }
    if (state.step === 3) {
      var rows3 = engine.countingRows(s).map(function (row) {
        return '<tr class="' + (row.warn ? "warn" : "") + '"><td>' + esc(row.name) + "</td><td>" + esc(row.include) + "</td><td>" + esc(row.exclude) + (row.warn ? '<div class="warn">' + esc(row.warn) + "</div>" : "") + "</td><td>" + esc(row.cap) + "</td></tr>";
      }).join("");
      var chestNote = s.id === "B" && !s.chestInSheet ? '<p class="warn">预算表没写宝箱奖励。规则引擎仍会把这笔成本加回去。</p>' : "";
      return "<h2>配置和计数口径</h2><p>左边是抽出来的配置，右边是这个活动到底在数什么。口径缺了，后面的规则会黄。</p>" +
        '<div class="cols"><details><summary>JSON 配置</summary><pre>' + esc(JSON.stringify(engine.configJson(s), null, 2)) + "</pre></details>" +
        "<div><table class=\"count\"><thead><tr><th>口径</th><th>计入</th><th>不计入</th><th>上限</th></tr></thead><tbody>" + rows3 + "</tbody></table>" + chestNote + "</div></div>";
    }
    if (state.step === 4) {
      return "<h2>8 条规则，当场重算</h2><p>改黄色格子里的数，结论马上变。采纳会按当前业务的黄线把没通过的项改掉。</p>" +
        fieldHtml(fields()) + '<div id="rule-host">' + rulesHtml() + "</div>" +
        '<div class="actions"><button class="solid" type="button" id="adopt">一键采纳修改建议</button></div>';
    }
    if (state.step === 5) {
      var items = engine.casesFor(s).map(function (line) { return "<li>" + esc(line) + "</li>"; }).join("");
      return "<h2>验收用例</h2><p>从当前口径和规则生成。数改了，句子里的数字跟着改。</p><ol class=\"cases\">" + items + "</ol>";
    }
    return "<h2>上线之后对这条线</h2><p>预期成本按规则引擎算出的总成本，在 " + (s.days || 7) + " 天里均摊。当前总成本 " + Math.round(report.cost).toLocaleString("zh-CN") + " 元。</p>" +
      curveSvg() +
      '<div class="actions"><a class="solid" href="../journey/#monitor">去星途探险里模拟一次线上故障</a></div>' +
      '<p class="fine">过去会跳到星途探险，并打开下面的监控面板。</p>';
  }

  function shell() {
    var bizOptions = ["social", "rpg", "td"].map(function (id) {
      var item = engine.BIZ[id];
      return '<option value="' + id + '"' + (id === state.bizId ? " selected" : "") + ">" + esc(item.name) + "</option>";
    }).join("");
    var scenes = ["A", "B", "C"].map(function (id) {
      var item = state.scenes[id];
      return '<button type="button" data-scene="' + id + '" class="' + (id === state.sceneId ? "on" : "") + '">' + esc(item.name) + "</button>";
    }).join("");
    var steps = STEPS.map(function (name, i) {
      return '<button type="button" class="step-btn' + (i === state.step ? " on" : "") + '" data-step="' + i + '"><b>0' + i + "</b>" + esc(name) + "</button>";
    }).join("");
    var prev = state.step > 0 ? '<button type="button" class="ghost" data-goto="' + (state.step - 1) + '">上一步</button>' : "";
    var next = state.step < 6 ? '<button type="button" class="ghost" data-goto="' + (state.step + 1) + '">下一步</button>' : "";
    return '<div class="context"><div class="biz-row"><label for="biz">接入业务</label><select id="biz">' + bizOptions + '</select><span class="hint">规则逻辑不变，只换业务参数。</span></div><div class="scene-row" role="tablist">' + scenes + "</div></div>" +
      '<div class="workspace"><div class="steps">' + steps + '</div><div class="stage" id="stage">' + body() + '</div></div>' +
      '<div class="actions">' + prev + next + "</div>";
  }

  function render() {
    document.getElementById("app").innerHTML = shell();
    if (state.step === 2) startType();
  }

  function startType() {
    var text = engine.plans()[state.sceneId];
    state.typeToken += 1;
    var token = state.typeToken;
    if (reduce) {
      state.typed = text;
      paintTyped();
      return;
    }
    if (state.typed === text) {
      paintTyped();
      return;
    }
    state.typed = "";
    var i = 0;
    var stepMs = Math.max(16, Math.round(3000 / text.length));
    var timer = setInterval(function () {
      if (token !== state.typeToken) {
        clearInterval(timer);
        return;
      }
      i += 1;
      state.typed = text.slice(0, i);
      paintTyped();
      if (i >= text.length) clearInterval(timer);
    }, stepMs);
  }

  function paintTyped() {
    var node = document.getElementById("typed");
    if (!node) return;
    var text = engine.plans()[state.sceneId];
    var done = state.typed.length >= text.length;
    node.innerHTML = esc(state.typed) + (done || reduce ? "" : '<i class="caret"> </i>');
  }

  function refreshRules() {
    var host = document.getElementById("rule-host");
    if (host) host.innerHTML = rulesHtml();
  }

  function onClick(event) {
    var stepBtn = event.target.closest("[data-step]");
    if (stepBtn) {
      go(Number(stepBtn.getAttribute("data-step")));
      return;
    }
    var gotoBtn = event.target.closest("[data-goto]");
    if (gotoBtn) {
      go(Number(gotoBtn.getAttribute("data-goto")));
      return;
    }
    var sceneBtn = event.target.closest("[data-scene]");
    if (sceneBtn) {
      state.sceneId = sceneBtn.getAttribute("data-scene");
      state.typed = "";
      state.adopted = false;
      state.typeToken += 1;
      render();
      return;
    }
    if (event.target.id === "adopt") {
      state.scenes[state.sceneId] = engine.adopt(scene(), biz());
      state.adopted = true;
      render();
    }
  }

  function go(n) {
    if (n === state.step) return;
    if (n === 2) state.typed = "";
    state.step = n;
    state.typeToken += 1;
    render();
  }

  function onInput(event) {
    if (event.target.hasAttribute("data-demand")) {
      state.demands[state.sceneId] = event.target.value;
      var dirty = event.target.value.trim() !== engine.presets()[state.sceneId].demand;
      if (dirty !== state.dirty[state.sceneId]) {
        state.dirty[state.sceneId] = dirty;
        render();
        var box = document.getElementById("demand");
        if (box) {
          box.focus();
          var len = box.value.length;
          box.setSelectionRange(len, len);
        }
      }
      return;
    }
    var key = event.target.getAttribute("data-k");
    if (!key) return;
    if (event.target.type === "checkbox") setPath(scene(), key, event.target.checked);
    else {
      var n = parseFloat(event.target.value);
      if (!isFinite(n)) return;
      setPath(scene(), key, n);
    }
    state.adopted = false;
    if (state.step === 4) refreshRules();
  }

  function onBiz(event) {
    state.bizId = event.target.value;
    state.adopted = false;
    render();
  }

  document.getElementById("app").addEventListener("click", onClick);
  document.getElementById("app").addEventListener("input", onInput);
  document.getElementById("app").addEventListener("change", function (event) {
    if (event.target.id === "biz") onBiz(event);
    else onInput(event);
  });
  document.getElementById("reset").addEventListener("click", function () {
    state = blank();
    render();
    window.scrollTo(0, 0);
  });
  render();
})();
