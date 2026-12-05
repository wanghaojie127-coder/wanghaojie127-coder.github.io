/* 渲染逻辑：读取 window.SITE（assets/content.js）生成页面。改文字请去 content.js。 */
(function () {
  "use strict";
  var S = window.SITE;
  if (!S) return;

  /* ---------- 工具函数 ---------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function isPend(s) { return typeof s === "string" && s.trim().indexOf("待补充") === 0; }
  function filled(s) { return s != null && String(s).trim() !== "" && !isPend(String(s)); }
  // 文本：待补充 → 占位样式；\n → 换行
  function br(s) { return String(s == null ? "" : s).split("\n").map(esc).join("<br>"); }
  function t(s) {
    if (s == null || s === "") return "";
    return String(s).split("\n").map(function (line) {
      return isPend(line) ? '<span class="pend">' + esc(line) + "</span>" : esc(line);
    }).join("<br>");
  }
  function link(href, label, cls) {
    if (!href || isPend(href)) return '<span class="pend">' + esc(label || "待补充") + "</span>";
    var ext = /^https?:/.test(href);
    return '<a class="' + (cls || "") + '" href="' + esc(href) + '"' + (ext ? ' target="_blank" rel="noopener"' : "") + ">" + esc(label) + "</a>";
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  document.title = S.meta.title;
  var md = $('meta[name="description"]'); if (md) md.setAttribute("content", S.meta.description);

  var sections = S.sections.filter(function (s) { return s.visible !== false; });

  /* ---------- 导航 ---------- */
  // 问杰瑞单独放在右侧，中间只留板块。贴纸和文字都在同一个按钮里。
  var jerryNav = (S.jerry && filled(S.jerry.nav))
    ? '<button type="button" class="jerry-nav" data-jerry-open aria-haspopup="dialog" aria-expanded="false" aria-controls="jerry-panel">' +
        '<img class="jerry-ask-mark" src="jerry/stickers/why.png" alt="" width="32" height="32" draggable="false" aria-hidden="true">' +
        '<span class="jerry-ask-label">' + esc(S.jerry.nav) + "</span></button>"
    : "";
  var nav = $("#nav");
  nav.innerHTML = '<div class="wrap">' +
    '<a class="brand" href="#top"><i aria-hidden="true">j</i>' + esc(S.brand) + "</a>" +
    '<ul class="links" id="navlinks">' +
    sections.map(function (s) { return '<li><a href="#' + s.type + '">' + esc(s.nav) + "</a></li>"; }).join("") +
    (S.contact && (filled(S.contact.email) || filled(S.contact.wechat) || filled(S.contact.account))
      ? '<li><a href="#contact">联系</a></li>' : "") + "</ul>" +
    jerryNav +
    '<button class="menu-btn" type="button" aria-expanded="false" aria-controls="navlinks">菜单</button></div>';
  var menuBtn = $(".menu-btn", nav), links = $(".links", nav);
  menuBtn.addEventListener("click", function () {
    var open = links.classList.toggle("show");
    menuBtn.setAttribute("aria-expanded", open);
    menuBtn.textContent = open ? "关闭" : "菜单";
  });
  links.addEventListener("click", function (e) {
    if (e.target.tagName === "A") { links.classList.remove("show"); menuBtn.setAttribute("aria-expanded", "false"); menuBtn.textContent = "菜单"; }
  });
  function syncNavHeight() {
    document.documentElement.style.setProperty("--nav-h", nav.offsetHeight + "px");
  }
  syncNavHeight();
  window.addEventListener("resize", syncNavHeight);
  if (window.ResizeObserver) new ResizeObserver(syncNavHeight).observe(nav);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(syncNavHeight);
  function onScroll() { nav.classList.toggle("scrolled", window.scrollY > 20); }
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();

  /* ---------- 首屏 ---------- */
  var H = S.hero;
  var chart =
    '<svg class="chart" viewBox="0 0 560 300" aria-hidden="true">' +
    '<defs><linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2340FF" stop-opacity=".16"/><stop offset="1" stop-color="#2340FF" stop-opacity="0"/></linearGradient></defs>' +
    '<line class="axis" x1="20" y1="270" x2="540" y2="270"/>' +
    '<path class="area" d="M20 238 C70 236 95 226 130 222 S190 214 220 196 S280 176 310 160 S370 140 400 112 S470 72 540 44 L540 270 L20 270Z"/>' +
    '<path class="line" d="M20 238 C70 236 95 226 130 222 S190 214 220 196 S280 176 310 160 S370 140 400 112 S470 72 540 44"/>' +
    '<circle class="dot" cx="20" cy="238" r="6" style="animation-delay:.5s"/>' +
    '<circle class="dot end" cx="540" cy="44" r="8" style="animation-delay:1.3s"/>' +
    '<text x="20" y="220" style="animation-delay:.6s">200万</text>' +
    '<text x="540" y="24" text-anchor="end" style="animation-delay:1.35s">700万</text>' +
    '<text x="20" y="292" style="animation-delay:.6s;fill:#6B6A63;font-weight:500">2025.03</text>' +
    '<text x="540" y="292" text-anchor="end" style="animation-delay:1.35s;fill:#6B6A63;font-weight:500">2026.03</text>' +
    "</svg>";
  var resumeReady = H.resume.href && !isPend(H.resume.href);
  var resumeNote = H.resume.note && !isPend(H.resume.note) ? "<small>（" + esc(H.resume.note) + "）</small>" : "";
  var resumeBtn = resumeReady
    ? '<a class="btn ghost" href="' + esc(H.resume.href) + '" download>' + esc(H.resume.text) + "</a>"
    : '<span class="btn" aria-disabled="true">' + esc(H.resume.text) + resumeNote + "</span>";
  var jerryHero = (S.jerry && filled(S.jerry.nav))
    ? '<button type="button" class="btn ghost" data-jerry-open aria-haspopup="dialog" aria-expanded="false" aria-controls="jerry-panel">' + esc(S.jerry.nav) + "</button>"
    : "";
  var demoBtn = (H.demo && filled(H.demo.text) && filled(H.demo.href))
    ? '<a class="btn ghost" href="' + esc(H.demo.href) + '">' + esc(H.demo.text) + "</a>"
    : "";
  $("#top").innerHTML = '<div class="wrap">' +
    '<div class="h-top"><b>' + esc(H.name) + "</b><span>" + esc(H.eyebrow) + "</span></div>" +
    '<div class="h-stage"><div class="wordmark" aria-hidden="true">' + esc(H.wordmark) + "</div>" + chart + "</div>" +
    '<div class="h-body">' +
      '<div><h1 class="h-head">' + H.headline.map(function (l) { return "<span>" + esc(l) + "</span>"; }).join("") + "</h1>" +
      '<div class="h-cta"><a class="btn solid" href="' + esc(H.primary.href) + '">' + esc(H.primary.text) + "</a>" + demoBtn + jerryHero + resumeBtn + "</div></div>" +
      '<dl class="h-meta">' + H.meta.map(function (m) { return "<dt>" + esc(m.label) + "</dt><dd>" + t(m.value) + "</dd>"; }).join("") + "</dl>" +
    "</div></div>";

  /* ---------- 各板块 ---------- */
  function head(s) {
    return '<div class="b-head"><div class="tag">' + esc(s.nav) + "</div><div><h2>" + esc(s.title) + "</h2>" +
      (s.subtitle ? "<p>" + t(s.subtitle) + "</p>" : "") + "</div></div>";
  }

  var R = {
    overview: function () {
      var O = S.overview, cols = "ABCD";
      return '<div class="sheet"><div class="stats">' + O.stats.map(function (st, i) {
        var v = st.num != null
          ? '<span class="hlbg"><span data-count="' + st.num + '">' + (reduce ? esc(st.value) : "0") + "</span></span><em>" + esc(st.unit || "") + "</em>"
          : '<span class="hlbg">' + esc(st.value) + "</span>";
        return '<div class="stat' + (st.highlight ? " hl" : "") + '"><span class="ref">' + cols[i] + '1</span><div class="v">' + v + '</div><div class="l">' + t(st.label) + "</div></div>";
      }).join("") + "</div></div>" +
      '<div class="why">' + O.why.map(function (w) { return '<div><h3><i aria-hidden="true"></i>' + esc(w.title) + "</h3><p>" + t(w.text) + "</p></div>"; }).join("") + "</div>";
    },
    cases: function () {
      return '<div class="cases">' + S.cases.map(function (c, i) {
        return '<button class="case" type="button" id="' + esc(c.id) + '" data-case="' + i + '" aria-haspopup="dialog">' +
          '<div class="when">' + esc(c.period) + "<b>" + esc(c.company) + "</b>" + esc(c.role) + "</div>" +
          "<div><h3>" + br(c.title) + "</h3><p>" + t(c.oneLiner) + '</p><div class="chips">' +
          c.tags.map(function (g, j) { return '<span class="chip' + (i === 0 ? " k" : "") + '">' + esc(g) + "</span>"; }).join("") +
          '</div></div><span class="open">查看详情</span></button>';
      }).join("") + "</div>";
    },
    ai: function () {
      var A = S.ai;
      return '<div class="tools">' + A.tools.map(function (x) { return '<div class="tool"><h3>' + esc(x.name) + "</h3><p>" + t(x.use) + "</p></div>"; }).join("") + "</div>" +
        '<div class="story"><div class="flow"><span class="me">Jerry · 需求</span><i>→</i><span>Claude · 策划</span><i>→</i><span>Codex · 审查</span><i>→</i><span>上线</span></div>' +
        "<div><h3>" + esc(A.story.title) + "</h3><p>" + t(A.story.text) + "</p></div></div>";
    },
    lab: function () {
      var L = S.lab;
      var cards = (L.entrances || []).map(function (item, i) {
        var inner = '<span class="no">0' + (i + 1) + "</span><h3>" + esc(item.title) + "</h3><p>" + t(item.text) + "</p>" +
          (filled(item.action) ? '<span class="go">' + esc(item.action) + "</span>" : "") +
          (filled(item.status) ? '<span class="status">' + esc(item.status) + "</span>" : "");
        return filled(item.href)
          ? '<a class="demo-card" href="' + esc(item.href) + '">' + inner + "</a>"
          : '<article class="demo-card">' + inner + "</article>";
      }).join("");
      return (cards ? '<div class="demo-grid">' + cards + "</div>" : "") +
        '<div id="sandbox">' +
        (filled(L.note) ? '<p class="sandbox-note">' + t(L.note) + "</p>" : "") +
        '<div class="lab"><form class="lab-in" onsubmit="return false"><h3>' + esc(L.title) + "<small>黄色格子可编辑</small></h3>" +
        L.params.map(function (p) {
          var id = "p-" + p.key;
          return '<div class="param"><label for="' + id + '">' + esc(p.label) + "</label>" +
            '<div class="box"><input type="number" id="' + id + '" data-k="' + p.key + '" value="' + p.value + '" min="' + p.min + '" max="' + p.max + '" step="' + p.step + '" inputmode="decimal"><span>' + esc(p.unit) + "</span></div>" +
            '<input type="range" aria-label="' + esc(p.label) + '" data-r="' + p.key + '" value="' + p.value + '" min="' + p.min + '" max="' + p.max + '" step="' + p.step + '"></div>';
        }).join("") +
        '<button class="reset" type="button">重置为默认值</button></form>' +
        '<div class="lab-out" aria-live="polite"><h3>每日结果<small>实时计算</small></h3><ul class="out">' +
        '<li><span>每日抽奖总次数<span class="f">DAU × 参与率 × 人均次数</span></span><b data-o="draws"></b></li>' +
        '<li><span>每日演示积分回收量<span class="f">抽奖次数 × 每次消耗演示积分</span></span><b data-o="points"></b></li>' +
        '<li><span>每日奖品成本<span class="f">抽奖次数 × 每次奖品成本</span></span><b data-o="cost"></b></li>' +
        '<li><span>每日广告收入<span class="f">抽奖次数 × 广告概率 × eCPM ÷ 1000</span></span><b data-o="ad"></b></li>' +
        '<li class="big"><span>每日毛利<span class="f">广告收入 − 奖品成本</span></span><b data-o="profit"></b></li>' +
        '<li><span>投入产出比<span class="f">广告收入 ÷ 奖品成本</span></span><b data-o="roi"></b></li>' +
        '</ul><p class="verdict"></p></div></div></div>';
    },
    writing: function () {
      var W = S.writing;
      var posts = (W.articles || []).filter(function (a) {
        return filled(a.date) || filled(a.title) || filled(a.summary) || filled(a.link);
      });
      var accountName = W.account && filled(W.account.name);
      if (!posts.length && !accountName) return "";
      return (posts.length ? '<ul class="posts">' + posts.map(function (a) {
        var go = filled(a.link) ? link(a.link, "阅读全文", "go") : "";
        return '<li class="post"><time>' + t(a.date) + "</time><div><h3>" + t(a.title) + "</h3><p>" + t(a.summary) + "</p></div>" + go + "</li>";
      }).join("") + "</ul>" : "") +
      (accountName ? '<div class="account"><span>' + esc(W.account.label || "") + "</span><b>" + t(W.account.name) + "</b></div>" : "");
    },
    timeline: function () {
      return '<ol class="tl">' + S.timeline.map(function (x) {
        return "<li><time>" + esc(x.date) + '</time><span class="dot" aria-hidden="true"></span><div><h3>' + esc(x.title) + "</h3>" + (x.desc ? "<p>" + t(x.desc) + "</p>" : "") + "</div></li>";
      }).join("") + "</ol>";
    }
  };

  $("#main").innerHTML = sections.map(function (s, i) {
    if (!R[s.type]) return "";
    return '<section class="blk' + (i % 2 ? " alt" : "") + '" id="' + s.type + '" aria-labelledby="h-' + s.type + '"><div class="wrap">' +
      head(s).replace("<h2>", '<h2 id="h-' + s.type + '">') + R[s.type]() + "</div></section>";
  }).join("");

  /* ---------- 联系 ---------- */
  var C = S.contact;
  function contactRow(label, value, asMail) {
    if (!filled(value)) return "";
    var dd = asMail ? '<a href="mailto:' + esc(value) + '">' + esc(value) + "</a>" : t(value);
    return "<div><dt>" + esc(label) + "</dt><dd>" + dd + "</dd></div>";
  }
  var contactRows = contactRow("邮箱", C.email, true) + contactRow("微信", C.wechat, false) + contactRow("公众号", C.account, false);
  $("#contact").innerHTML = '<div class="c-card"><h2>' + esc(C.headline) + "</h2>" +
    (contactRows ? '<dl class="c-list">' + contactRows + "</dl>" : "") +
    '<p class="c-foot">' + esc(C.copyright) + "</p></div>";

  /* ---------- 计数动画 ---------- */
  var counters = $$("[data-count]");
  function runCount(el) {
    var target = +el.getAttribute("data-count"), start = null, dur = 1200;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min(1, (ts - start) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * e);
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  if (!reduce && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { runCount(e.target); io.unobserve(e.target); } });
    }, { threshold: .6 });
    counters.forEach(function (c) { io.observe(c); });
  } else {
    counters.forEach(function (c) { c.textContent = c.getAttribute("data-count"); });
  }

  /* ---------- 导航高亮 ---------- */
  if ("IntersectionObserver" in window) {
    var navIO = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) $$(".links a").forEach(function (a) { a.classList.toggle("on", a.getAttribute("href") === "#" + e.target.id); });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    $$("section.blk, #contact").forEach(function (s) { navIO.observe(s); });
  }

  /* ---------- 案例弹层 ---------- */
  var modal = $("#modal"), lastFocus = null, openIndex = -1;
  var STEPS = [["background", "背景"], ["responsibility", "我负责什么"], ["actions", "关键动作"], ["result", "结果"], ["review", "复盘"]];
  // #hub / #superlink / #huozhong / #huoju 打开对应案例。旧锚点 #workbench 仍打开中台案例。#cases 只回到案例区。
  var CASE_ALIASES = { workbench: "hub" };
  function caseIndexById(id) {
    var key = CASE_ALIASES[id] || id;
    for (var i = 0; i < S.cases.length; i++) if (S.cases[i].id === key) return i;
    return -1;
  }
  function hashId() {
    var raw = location.hash ? location.hash.slice(1) : "";
    if (!raw) return "";
    try { return decodeURIComponent(raw); } catch (e) { return raw; }
  }
  // push / replace 更新地址，不触发 hashchange，也不把页面滚到案例按钮上。
  function writeHash(id, push) {
    var next = "#" + id;
    if (location.hash === next) return;
    var url = location.pathname + location.search + next;
    try {
      if (push) history.pushState(null, "", url);
      else history.replaceState(null, "", url);
    } catch (err) {
      location.hash = next;
    }
  }
  function scrollToCases() {
    var el = document.getElementById("cases");
    if (!el) return;
    var locked = document.body.classList.contains("no-scroll");
    if (locked) document.body.classList.remove("no-scroll");
    var root = document.documentElement;
    var prev = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    el.scrollIntoView({ block: "start" });
    root.style.scrollBehavior = prev;
    if (locked) document.body.classList.add("no-scroll");
  }
  function closesCase(id) {
    if (id === "" || id === "top" || id === "main" || id === "contact" || id === "sandbox") return true;
    for (var i = 0; i < sections.length; i++) if (sections[i].type === id) return true;
    return false;
  }
  function openCase(i, fromHash) {
    var c = S.cases[i];
    if (!c) return;
    if (fromHash && openIndex === i && modal.classList.contains("open")) return;
    if (!modal.classList.contains("open")) lastFocus = document.activeElement;
    var links = (c.links || []).filter(function (l) { return filled(l.href) && filled(l.text); });
    var linkHtml = links.length
      ? '<div class="m-links">' + links.map(function (l) {
          return '<a class="btn ghost" href="' + esc(l.href) + '">' + esc(l.text) + "</a>";
        }).join("") + "</div>"
      : "";
    modal.innerHTML = '<div class="m-box" role="document"><button class="m-close" type="button">关闭</button>' +
      '<div class="when">' + esc(c.period) + " ｜ " + esc(c.company) + " ｜ " + esc(c.role) + "</div>" +
      '<h3 id="m-title">' + br(c.title) + '</h3><p class="sub">' + t(c.oneLiner) + "</p>" +
      '<ol class="steps">' + STEPS.map(function (s) { return "<li><b>" + s[1] + "</b><p>" + t(c[s[0]]) + "</p></li>"; }).join("") + "</ol>" +
      linkHtml + "</div>";
    modal.setAttribute("aria-labelledby", "m-title");
    modal.classList.add("open"); modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("no-scroll");
    ["nav", "top", "main", "contact"].forEach(function (id) { var el = document.getElementById(id); if (el) el.setAttribute("inert", ""); });
    openIndex = i;
    // 地址若正好是案例 id，浏览器会在 load 时再去聚焦那张卡片；卡片在 inert 里，焦点会掉到 body。弹层打开后把焦点放回关闭按钮。
    focusClose();
    if (!fromHash) writeHash(c.id, true);
  }
  function focusClose() {
    if (!modal.classList.contains("open")) return;
    var btn = $(".m-close", modal);
    if (btn) btn.focus();
  }
  function closeCase(fromHash) {
    if (modal.classList.contains("open")) {
      modal.classList.remove("open"); modal.setAttribute("aria-hidden", "true");
      document.body.classList.remove("no-scroll");
      ["nav", "top", "main", "contact"].forEach(function (id) { var el = document.getElementById(id); if (el) el.removeAttribute("inert"); });
      openIndex = -1;
      if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus({ preventScroll: true });
    }
    if (!fromHash) writeHash("cases", false);
  }
  function applyHash() {
    var id = hashId();
    var idx = id ? caseIndexById(id) : -1;
    if (idx >= 0) {
      if (openIndex === idx && modal.classList.contains("open")) return;
      scrollToCases();
      openCase(idx, true);
      return;
    }
    // 不认识的 hash 不打开案例，也不改地址。空 hash 和页内锚点则收起已打开的弹层，方便后退。
    if (modal.classList.contains("open") && closesCase(id)) closeCase(true);
  }
  $$("[data-case]").forEach(function (b) { b.addEventListener("click", function () { openCase(+b.getAttribute("data-case")); }); });
  modal.addEventListener("click", function (e) {
    if (e.target === modal || e.target.classList.contains("m-close")) { closeCase(); return; }
    var a = e.target.closest ? e.target.closest("a") : null;
    if (!a || !modal.contains(a)) return;
    var href = a.getAttribute("href") || "";
    if (href.charAt(0) !== "#") return;
    var id = href.slice(1);
    if (!closesCase(id)) return;
    e.preventDefault();
    closeCase(true);
    if (location.hash !== "#" + id) location.hash = id;
    requestAnimationFrame(function () {
      var el = document.getElementById(id);
      if (el) el.scrollIntoView({ block: "start" });
    });
  });
  document.addEventListener("keydown", function (e) {
    if (!modal.classList.contains("open")) return;
    if (e.key === "Escape") { closeCase(); return; }
    if (e.key === "Tab") { // 焦点限制在弹层内
      var f = $$("button, a[href], input, [tabindex]:not([tabindex='-1'])", modal);
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (!modal.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    }
  });
  window.addEventListener("hashchange", applyHash);
  applyHash();
  window.addEventListener("load", function () {
    if (openIndex < 0) return;
    scrollToCases();
    focusClose();
  });

  /* ---------- 数值沙盘 ---------- */
  var lab = $(".lab");
  if (lab) {
    var P = {};
    S.lab.params.forEach(function (p) { P[p.key] = p; });
    var fmt = function (n, d) { return n.toLocaleString("zh-CN", { maximumFractionDigits: d == null ? 0 : d, minimumFractionDigits: d == null ? 0 : d }); };
    function read(k) {
      var v = parseFloat($('[data-k="' + k + '"]', lab).value);
      if (isNaN(v)) v = P[k].value;
      return Math.min(P[k].max, Math.max(P[k].min, v));
    }
    function calc() {
      var draws = read("dau") * read("join") / 100 * read("draws");
      var points = draws * read("points");
      var cost = draws * read("cost");
      var ad = draws * read("adRate") / 100 * read("ecpm") / 1000;
      var profit = ad - cost;
      var roi = cost > 0 ? ad / cost : Infinity;
      return { draws: draws, points: points, cost: cost, ad: ad, profit: profit, roi: roi };
    }
    function render() {
      var r = calc(), o = function (k) { return $('[data-o="' + k + '"]', lab); };
      o("draws").textContent = fmt(r.draws) + " 次";
      o("points").textContent = fmt(r.points);
      o("cost").textContent = "¥ " + fmt(r.cost, 2);
      o("ad").textContent = "¥ " + fmt(r.ad, 2);
      o("profit").textContent = (r.profit < 0 ? "−¥ " : "¥ ") + fmt(Math.abs(r.profit), 2);
      o("profit").className = r.profit >= 0 ? "pos" : "neg";
      o("roi").textContent = isFinite(r.roi) ? fmt(r.roi, 2) : "∞";
      var v = $(".verdict", lab);
      v.textContent = r.profit >= 0 ? S.lab.positive : S.lab.negative;
      v.classList.toggle("neg", r.profit < 0);
    }
    lab.addEventListener("input", function (e) {
      var k = e.target.getAttribute("data-k") || e.target.getAttribute("data-r");
      if (!k) return;
      var other = e.target.hasAttribute("data-k") ? $('[data-r="' + k + '"]', lab) : $('[data-k="' + k + '"]', lab);
      other.value = e.target.value;
      render();
    });
    lab.addEventListener("change", function (e) {
      var k = e.target.getAttribute("data-k");
      if (k) { var v = read(k); e.target.value = v; $('[data-r="' + k + '"]', lab).value = v; render(); }
    });
    $(".reset", lab).addEventListener("click", function () {
      S.lab.params.forEach(function (p) { $('[data-k="' + p.key + '"]', lab).value = p.value; $('[data-r="' + p.key + '"]', lab).value = p.value; });
      render();
    });
    render();
  }
})();
