/* 星途探险。玩家操作和 1 万名虚拟玩家的监控是两条线。 */
(function () {
  "use strict";
  var engine = window.JourneyEngine;
  if (!engine) return;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var coords = engine.coords();
  var runToken = 0;
  var state = fresh();
  var minute = 0;
  var samples = [];
  var yellowStreak = 0;
  var yellowOn = false;
  var redMinute = null;
  var monitorTimer = null;

  function fresh() {
    return {
      index: 0,
      diceRolls: 0,
      bugBonus: 0,
      points: 0,
      shards: 0,
      decor: 0,
      buff: false,
      claimed: {},
      fault: false,
      breaker: false,
      moving: false,
      log: "从发光的这一格出发。探险次数只数掷骰子。"
    };
  }

  function explorations() {
    return state.diceRolls + (state.fault ? state.bugBonus : 0);
  }

  function icon(type) {
    if (type === "start") return '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M8 28 V6 h12 l-3 5 3 5 H8" fill="#2340FF"/></svg>';
    if (type === "points") return '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="9" fill="#f0b429"/><text x="16" y="20" text-anchor="middle" font-size="11" font-weight="700" fill="#5a3b00">分</text></svg>';
    if (type === "shard") return '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 5 L27 25 H5 Z" fill="#1f6b45"/></svg>';
    if (type === "chest") return '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="6" y="13" width="20" height="12" rx="2" fill="#2f6bff"/><path d="M8 13 V11 a8 8 0 0 1 16 0 V13" fill="none" stroke="#d6ff4a" stroke-width="2"/></svg>';
    return '<svg viewBox="0 0 32 32" aria-hidden="true"><text x="16" y="22" text-anchor="middle" font-size="16" font-weight="800" fill="#24324f">?</text></svg>';
  }

  function tokenSvg() {
    return '<svg class="token" id="token" viewBox="0 0 40 46" aria-hidden="true"><ellipse cx="20" cy="40" rx="10" ry="4" fill="#d6ff4a" opacity=".85"/><circle cx="20" cy="14" r="7" fill="#f4f7ff"/><path d="M10 30c2-8 18-8 20 0v6H10z" fill="#7eb6ff"/><rect x="16" y="8" width="8" height="4" rx="1" fill="#d6ff4a"/></svg>';
  }

  function buildBoard() {
    var board = document.getElementById("board");
    var html = coords.map(function (pos, i) {
      var type = engine.TYPES[i];
      return '<div class="tile ' + type + '" data-i="' + i + '" style="grid-column:' + (pos.x + 1) + ';grid-row:' + (pos.y + 1) + '">' + icon(type) + "</div>";
    }).join("");
    html += '<div class="core"><div class="planet"></div><svg class="flag" viewBox="0 0 20 32" aria-hidden="true"><path d="M4 30 V2 h10 l-3 5 3 5 H4" fill="#d6ff4a"/></svg></div>';
    board.innerHTML = html;
    placeToken();
  }

  function placeToken() {
    var tile = document.querySelector('.tile[data-i="' + state.index + '"]');
    if (!tile) return;
    document.querySelectorAll(".tile.here").forEach(function (node) { node.classList.remove("here"); });
    tile.classList.add("here");
    var token = document.getElementById("token");
    if (!token) {
      tile.insertAdjacentHTML("beforeend", tokenSvg());
    } else {
      tile.appendChild(token);
    }
  }

  function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, reduce ? 0 : ms); });
  }

  function paint() {
    document.getElementById("balance").textContent = "演示积分 " + Math.round(state.points).toLocaleString("zh-CN");
    var exp = explorations();
    document.getElementById("chest-pill").textContent = exp + "/35";
    document.getElementById("explore-line").textContent = "探险次数 " + exp + " · 阶段奖励 10 / 20 / 35" + (state.decor ? " · 星环挂件 ×" + state.decor : "");
    document.getElementById("track-fill").style.width = Math.min(100, exp / 35 * 100) + "%";
    document.getElementById("log").textContent = state.log;
    document.getElementById("shard-count").textContent = "碎片 " + state.shards;
    document.getElementById("buff").hidden = !state.buff;
    document.getElementById("craft").hidden = state.shards < 10;
    document.getElementById("fault").checked = state.fault;
    document.getElementById("roll").disabled = state.moving;
    document.getElementById("roll10").disabled = state.moving;
    var stages = document.getElementById("stages");
    if (state.breaker) {
      stages.innerHTML = '<p class="paused">奖励发放暂停，等待运营确认</p>';
    } else {
      stages.innerHTML = engine.MILESTONES.map(function (ms) {
        var done = !!state.claimed[ms.at];
        var ready = !done && exp >= ms.at;
        var cls = done ? "done" : (ready ? "ready" : "");
        var label = done ? "已领" : (ready ? "领取" : "未到");
        return '<button type="button" class="' + cls + '" data-claim="' + ms.at + '"' + (ready ? "" : " disabled") + ">" +
          ms.at + " 次<br>" + label + " · " + ms.points + " 分<br>" + esc(ms.badge) + "</button>";
      }).join("");
    }
  }

  function esc(s) {
    return String(s).replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; });
  }

  async function play(times) {
    if (state.moving) return;
    state.moving = true;
    var token = runToken;
    paint();
    for (var n = 0; n < times; n++) {
      if (token !== runToken) return;
      await rollOnce(times > 1, token);
    }
    if (token === runToken) {
      state.moving = false;
      paint();
    }
  }

  async function rollOnce(fast, token) {
    var face = 1 + Math.floor(Math.random() * 6);
    var die = document.getElementById("die");
    die.textContent = String(face);
    die.classList.remove("shake");
    void die.offsetWidth;
    die.classList.add("shake");
    state.diceRolls += 1;
    state.log = "掷出 " + face + "。";
    paint();
    await sleep(fast ? 70 : 260);
    if (token !== runToken) return;
    for (var step = 0; step < face; step++) {
      state.index = engine.wrap(state.index, 1);
      placeToken();
      await sleep(fast ? 40 : 130);
      if (token !== runToken) return;
    }
    await land(token, fast, 0);
  }

  async function land(token, fast, depth) {
    var type = engine.TYPES[state.index];
    var effect = engine.resolveLanding(type, Math.random, state.buff);
    if (effect.consumeBuff) state.buff = false;
    if (effect.grantBuff) state.buff = true;
    state.points += effect.points;
    state.shards += effect.shards;
    if (effect.chests) state.bugBonus += engine.chestExplorationBonus(state.fault, effect.chests);
    state.log = describe(effect);
    paint();
    if (!effect.move) return;
    if (depth >= 1) {
      state.points += 10;
      state.log += " 问号接得太长，改发 10 演示积分。";
      paint();
      return;
    }
    var dir = effect.move > 0 ? 1 : -1;
    var steps = Math.abs(effect.move);
    for (var i = 0; i < steps; i++) {
      state.index = engine.wrap(state.index, dir);
      placeToken();
      await sleep(fast ? 40 : 120);
      if (token !== runToken) return;
    }
    await land(token, fast, depth + 1);
  }

  function describe(effect) {
    if (effect.event === "start") return "回到起点，这一格没有奖励。";
    if (effect.event === "points") return "积分格 +" + effect.points + " 演示积分。";
    if (effect.event === "shard") return "捡到 1 个星图碎片。";
    if (effect.event === "chest") {
      var extra = state.fault ? "故障开着，探险次数 +" + effect.chests + "。" : "开宝箱不加探险次数。";
      return "宝箱连开 3 个，+" + effect.points + " 演示积分。" + extra;
    }
    if (effect.event === "forward") return "问号：前进 2 格。这次不算探险次数。";
    if (effect.event === "back") return "问号：后退 1 格。这次不算探险次数。";
    return "问号：下一次积分翻倍。这次不算探险次数。";
  }

  function claim(at) {
    if (state.breaker || state.claimed[at] || explorations() < at) return;
    var ms = null;
    engine.MILESTONES.forEach(function (item) { if (item.at === at) ms = item; });
    if (!ms) return;
    state.claimed[at] = ms.badge;
    state.points += ms.points;
    state.log = "领到「" + ms.badge + "」，+" + ms.points + " 演示积分。";
    paint();
  }

  function resetMonitor() {
    minute = 0;
    samples = [];
    yellowStreak = 0;
    yellowOn = false;
    redMinute = null;
    state.breaker = false;
    drawMonitor();
  }

  function tick() {
    if (samples.length >= 90) return;
    minute += 1;
    var row = engine.claimersAt(minute, state.fault);
    samples.push(row);
    var tripped = false;
    if (!state.breaker) {
      var dev = Math.abs(row.deviation);
      if (dev > 0.5) {
        state.breaker = true;
        redMinute = minute;
        tripped = true;
        openMonitor();
      } else if (dev > 0.3) {
        yellowStreak += 1;
        yellowOn = yellowStreak >= 2;
      } else {
        yellowStreak = 0;
        yellowOn = false;
      }
    }
    drawMonitor();
    if (tripped) paint();
  }

  function drawMonitor() {
    var latest = samples.length ? samples[samples.length - 1] : engine.claimersAt(0, false);
    document.getElementById("clock").textContent = "模拟 " + minute + " 分钟";
    var issued = Math.round(latest.actual * engine.STAGE_POINTS);
    var source = Math.round(latest.expected * engine.STAGE_POINTS);
    var gap = issued - source;
    var dev = latest.expected > 0 ? (latest.actual - latest.expected) / latest.expected : 0;
    var gapNote = "";
    if (Math.abs(dev) <= 0.1) gapNote = " · 差额 " + Math.abs(gap).toLocaleString("zh-CN") + "，还在 ±10% 里";
    else if (gap > 0) gapNote = " · 多发 " + gap.toLocaleString("zh-CN");
    else if (gap < 0) gapNote = " · 少发 " + Math.abs(gap).toLocaleString("zh-CN");
    document.getElementById("recon").innerHTML =
      "<div><span>阶段奖励发放</span><b>" + issued.toLocaleString("zh-CN") + "</b></div>" +
      "<div><span>预算来源</span><b>" + source.toLocaleString("zh-CN") + gapNote + "</b></div>";
    var svg = document.getElementById("chart");
    var w = 320;
    var h = 168;
    var pad = 16;
    var max = 1000;
    samples.forEach(function (row) { max = Math.max(max, row.expected, row.actual); });
    function path(key, dash) {
      if (!samples.length) return "";
      var d = samples.map(function (row, i) {
        var x = pad + (i / Math.max(1, samples.length - 1)) * (w - pad * 2);
        var y = h - pad - (row[key] / max) * (h - pad * 2);
        return (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
      }).join(" ");
      var color = key === "expected" ? "#9aa4c7" : (state.breaker ? "#ff5d6c" : "#7dffb2");
      return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="2.5" ' + (dash ? 'stroke-dasharray="5 4"' : "") + "/>";
    }
    svg.innerHTML = path("expected", true) + path("actual", false);
    var alert = document.getElementById("alert");
    if (state.breaker && redMinute != null) {
      var ratio = latest.ratio;
      var shown = (Math.round(ratio * 10) / 10).toFixed(1);
      var ratioNode = document.getElementById("alert-ratio");
      if (!ratioNode) {
        alert.innerHTML = '<div class="alert"><span class="model">预置模型输出</span>' +
          '<p>星途探险的阶段奖励领取量现在是预期的 <b id="alert-ratio">' + shown + '</b> 倍。疑似原因：开宝箱被计进了探险次数，和口径「不计入开宝箱」对不上。阶段奖励已经暂停。建议核对计数，修好再恢复发放。</p>' +
          '<div class="compare"><div>这次发现用了模拟 ' + redMinute + ' 分钟</div><div>没有这套对账时，同类问题要 1～2 天才被看见</div></div>' +
          '<button type="button" class="repair" id="repair">修复并恢复发放</button></div>';
      } else if (ratioNode.textContent !== shown) {
        ratioNode.textContent = shown;
      }
    } else if (yellowOn && state.fault) {
      alert.innerHTML = '<p class="yellow-note">黄色预警：实际领取比预期高出 30% 以上，已经连续两个时间片。</p>';
    } else {
      alert.innerHTML = "";
    }
  }

  function setFault(on) {
    state.fault = on;
    if (!on) state.bugBonus = 0;
    resetMonitor();
    paint();
    if (on) openMonitor();
  }

  function openMonitor() {
    var panel = document.getElementById("monitor");
    panel.open = true;
    panel.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }

  document.getElementById("roll").addEventListener("click", function () { play(1); });
  document.getElementById("roll10").addEventListener("click", function () { play(10); });
  document.getElementById("stages").addEventListener("click", function (event) {
    var btn = event.target.closest("[data-claim]");
    if (!btn) return;
    claim(Number(btn.getAttribute("data-claim")));
  });
  document.getElementById("fault").addEventListener("change", function (event) {
    setFault(event.target.checked);
  });
  document.getElementById("alert").addEventListener("click", function (event) {
    if (event.target.id === "repair") setFault(false);
  });
  document.getElementById("craft").addEventListener("click", function () {
    if (state.shards < 10) return;
    state.shards -= 10;
    state.decor += 1;
    state.log = "用 10 个碎片换了一件星环挂件。这只是演示装饰，不能交易。";
    paint();
  });
  document.getElementById("help").addEventListener("click", function () {
    document.getElementById("mask").hidden = false;
  });
  document.getElementById("close-rule").addEventListener("click", function () {
    document.getElementById("mask").hidden = true;
  });
  document.getElementById("mask").addEventListener("click", function (event) {
    if (event.target.id === "mask") document.getElementById("mask").hidden = true;
  });
  document.getElementById("reset").addEventListener("click", function () {
    runToken += 1;
    state = fresh();
    resetMonitor();
    placeToken();
    paint();
    document.getElementById("die").textContent = "1";
    window.scrollTo(0, 0);
  });

  buildBoard();
  paint();
  drawMonitor();
  monitorTimer = setInterval(tick, 100);
  if (location.hash === "#monitor") {
    setTimeout(function () { openMonitor(); }, 60);
  }
})();
