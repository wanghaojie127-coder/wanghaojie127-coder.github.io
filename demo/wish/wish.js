/* 星愿祈愿。玩家抽奖和沙盘是两套数：沙盘改参数，不会改公示奖池。 */
(function () {
  "use strict";
  var engine = window.WishEngine;
  if (!engine) return;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var POSITIVE = "这个配置能赚钱，可以考虑提高奖品吸引力，换取更高的参与率。";
  var NEGATIVE = "奖品成本超过了广告收入，需要降低奖品成本或提高广告触达。";
  var player = freshPlayer();

  function freshPlayer() {
    return {
      points: engine.START_POINTS,
      sinceGold: 0,
      pulls: 0,
      records: [],
      counts: { gold: 0, purple: 0, blue: 0, green: 0, white: 0 }
    };
  }

  function money(n) {
    if (!isFinite(n)) return "∞";
    var sign = n < 0 ? "−" : "";
    return sign + "¥ " + Math.abs(n).toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function int(n) {
    return Math.round(n).toLocaleString("zh-CN");
  }

  function readSandbox() {
    var input = {};
    document.querySelectorAll("#sand-form [data-k]").forEach(function (el) {
      var key = el.getAttribute("data-k");
      input[key] = el.type === "checkbox" ? el.checked : parseFloat(el.value);
      if (el.type !== "checkbox" && !isFinite(input[key])) input[key] = 0;
    });
    return input;
  }

  function paintPlayer() {
    document.getElementById("points").textContent = int(player.points);
    document.getElementById("stones").textContent = String(Math.floor(player.points / engine.STONE_COST));
    var left = engine.PITY_GOLD - player.sinceGold;
    document.getElementById("pity").textContent = "距金色保底还有 " + left + " 抽";
    var can1 = player.points >= engine.STONE_COST;
    var can10 = player.points >= engine.STONE_COST * 10;
    document.getElementById("once").disabled = !can1;
    document.getElementById("ten").disabled = !can10;
    document.getElementById("strip").innerHTML = engine.PRIZES.map(function (prize) {
      return '<div class="chip ' + prize.id + '"><b>' + player.counts[prize.id] + "</b><span>" + prize.tier + " · " + shortName(prize) + "</span></div>";
    }).join("");
    var list = document.getElementById("records");
    if (!player.records.length) list.innerHTML = '<li class="empty">还没有记录。</li>';
    else list.innerHTML = player.records.map(function (row) {
      return "<li><span class=\"tier\">" + row.tier + "</span><span>" + row.name + "</span></li>";
    }).join("");
  }

  function shortName(prize) {
    if (prize.id === "gold") return "皮肤";
    if (prize.id === "purple") return "头像框";
    if (prize.id === "blue") return "碎片";
    if (prize.id === "green") return "50 分";
    return "20 分";
  }

  function paintSandbox() {
    var pack = engine.sandboxRules(readSandbox());
    var m = pack.metrics;
    var roi = isFinite(m.roi) ? m.roi.toLocaleString("zh-CN", { maximumFractionDigits: 2, minimumFractionDigits: 2 }) : "∞";
    var host = document.getElementById("sand-out");
    host.innerHTML = '<ul class="out">' +
      row("单抽期望成本", "Σ 概率 × 单件演示成本", money(m.ev), false) +
      row("日抽奖次数", "DAU × 参与率 × 人均次数", int(m.dailyDraws) + " 次", false) +
      row("日奖品成本", "日抽奖次数 × 单抽期望成本", money(m.dailyCost), false) +
      row("日积分回收", "次数 × 每石消耗 − 绿白档返还的演示积分", int(m.dailyPoints), false) +
      row("日广告收入", "次数 × 激励视频概率 × eCPM ÷ 1000", money(m.dailyAd), false) +
      row("日毛利", "日广告收入 − 日奖品成本", money(m.profit), true, m.profit >= 0 ? "pos" : "neg") +
      row("投入产出比", "日广告收入 ÷ 日奖品成本", roi, false) +
      "</ul>" +
      '<p class="verdict' + (m.profit >= 0 ? "" : " neg") + '">' + (m.profit >= 0 ? POSITIVE : NEGATIVE) + "</p>" +
      '<div class="rules">' + pack.rules.map(function (rule) {
        var word = rule.level === "red" ? "红" : (rule.level === "yellow" ? "黄" : "绿");
        return '<article class="rule ' + rule.level + '" data-rule="' + rule.id + '" data-level="' + rule.level + '"><header><b>规则 ' + rule.id + " " + rule.name + "</b><span>" + word + "</span></header><p>" + rule.formula + "</p><p>" + rule.calc + " · " + rule.threshold + "</p></article>";
      }).join("") + "</div>";
  }

  function row(name, formula, value, big, cls) {
    return '<li class="' + (big ? "big" : "") + '"><span>' + name + '<span class="f">' + formula + "</span></span><b class=\"" + (cls || "") + "\">" + value + "</b></li>";
  }

  function wish(count) {
    var api = { points: player.points, sinceGold: player.sinceGold, pulls: player.pulls };
    var results = engine.wish(api, count, Math.random);
    if (!results) {
      document.getElementById("banner").textContent = "演示积分不够，这次没有扣，也没有发奖。";
      return;
    }
    player.points = api.points;
    player.sinceGold = api.sinceGold;
    player.pulls = api.pulls;
    results.forEach(function (prize) {
      player.counts[prize.id] += 1;
      player.records.unshift({ tier: prize.tier, name: prize.name });
    });
    player.records = player.records.slice(0, 20);
    var names = results.map(function (prize) { return prize.name; });
    document.getElementById("banner").textContent = count === 10 ? "十连结果已经收下。" : "你抽到了 " + names[0] + "。";
    paintPlayer();
    var grid = document.getElementById("result-grid");
    grid.className = "result-grid" + (results.length === 1 ? " single" : "");
    grid.innerHTML = results.map(function (prize) {
      return '<div class="card ' + prize.id + '"><span>' + prize.tier + "</span><strong>" + prize.name + "</strong></div>";
    }).join("");
    var open = function () { document.getElementById("result").hidden = false; };
    var stage = document.getElementById("shrine");
    if (document.getElementById("skip").checked || reduce) open();
    else {
      stage.classList.add("glow");
      setTimeout(function () {
        stage.classList.remove("glow");
        open();
      }, 700);
    }
  }

  function showSim() {
    var report = engine.simulateQuota(1000);
    var rows = report.rows.map(function (row) {
      var delta = (row.delta >= 0 ? "+" : "") + row.delta.toFixed(1);
      return "<tr><td>" + row.tier + " " + row.name + "</td><td>" + (row.published * 100).toFixed(0) + "%</td><td>" + row.count + "</td><td>" + delta + " 个百分点</td></tr>";
    }).join("");
    document.getElementById("sim-out").innerHTML = '<p class="lead">按公示概率分配 1000 个名额再打乱，用来核对概率表，不看手气，也不含保底。最大偏差 ' + report.maxDelta.toFixed(1) + " 个百分点。</p>" +
      '<table class="sim-table"><thead><tr><th>奖品</th><th>公示</th><th>次数</th><th>偏差</th></tr></thead><tbody>' + rows + "</tbody></table>";
  }

  function resetSandboxFields() {
    var defaults = engine.defaultSandbox();
    Object.keys(defaults).forEach(function (key) {
      var el = document.querySelector('#sand-form [data-k="' + key + '"]');
      if (!el) return;
      if (el.type === "checkbox") el.checked = !!defaults[key];
      else el.value = defaults[key];
    });
  }

  document.getElementById("once").addEventListener("click", function () { wish(1); });
  document.getElementById("ten").addEventListener("click", function () { wish(10); });
  document.getElementById("open-odds").addEventListener("click", function () { document.getElementById("odds").hidden = false; });
  document.getElementById("close-odds").addEventListener("click", function () { document.getElementById("odds").hidden = true; });
  document.getElementById("close-result").addEventListener("click", function () { document.getElementById("result").hidden = true; });
  document.getElementById("odds").addEventListener("click", function (event) { if (event.target.id === "odds") event.currentTarget.hidden = true; });
  document.getElementById("result").addEventListener("click", function (event) { if (event.target.id === "result") event.currentTarget.hidden = true; });
  document.getElementById("sand-form").addEventListener("input", paintSandbox);
  document.getElementById("sand-form").addEventListener("change", paintSandbox);
  document.getElementById("sand-reset").addEventListener("click", function () {
    resetSandboxFields();
    paintSandbox();
  });
  document.getElementById("sim").addEventListener("click", showSim);
  document.getElementById("reset").addEventListener("click", function () {
    player = freshPlayer();
    document.getElementById("banner").textContent = "抽一次，结果会出现在这里。";
    document.getElementById("result").hidden = true;
    document.getElementById("odds").hidden = true;
    document.getElementById("sim-out").innerHTML = "";
    document.getElementById("skip").checked = false;
    resetSandboxFields();
    paintPlayer();
    paintSandbox();
    window.scrollTo(0, 0);
  });

  paintPlayer();
  paintSandbox();
})();
