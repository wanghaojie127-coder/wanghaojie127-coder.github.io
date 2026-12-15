/**
 * 站内「杰瑞」聊天。形象来自前公司蛋蛋虎 IP，员工可用。
 * 页面上只称杰瑞，不称蛋蛋虎，也不写成个人原创 IP。
 *
 * 把 CHAT_ENDPOINT 改成后端地址（例如 "/chat"）即可接入真实接口：
 *   POST { message, history }  →  { text, sticker?, projects?, cases? }
 * sticker 必须是 STICKERS 里的 id；也可以把 [[sticker:id]] 写在 text 里。
 * 问到具体项目时，把 [[project:id]] 写在 text 里（id：hub、superlink、huozhong、huoju）。
 * 旧 id workbench 与 hub 是同一个中台案例。
 * 需要「看全部案例」时，可写 [[cases]]。
 * 未配置时走本地演示回复。
 */
const CHAT_ENDPOINT = null;

const siteRoot = new URL("../", document.currentScript.src);
const siteUrl = path => new URL(path, siteRoot).href;
const STICKERS = {
  hi: { label: "Hi", file: siteUrl("jerry/stickers/hi.png") },
  why: { label: "为什么", file: siteUrl("jerry/stickers/why.png") },
  "for-you": { label: "给你", file: siteUrl("jerry/stickers/for-you.png") },
  wow: { label: "哇哦", file: siteUrl("jerry/stickers/wow.png") },
  bang: { label: "棒棒", file: siteUrl("jerry/stickers/bang.png") },
  ok: { label: "OK", file: siteUrl("jerry/stickers/ok.png") },
  takeoff: { label: "起飞", file: siteUrl("jerry/stickers/takeoff.png") },
  "thanks-boss": { label: "谢谢老板", file: siteUrl("jerry/stickers/thanks-boss.png") },
  happy: { label: "嗨森", file: siteUrl("jerry/stickers/happy.png") },
  fighting: { label: "加油", file: siteUrl("jerry/stickers/fighting.png") },
  congrats: { label: "恭喜恭喜", file: siteUrl("jerry/stickers/congrats.png") },
  angry: { label: "生气", file: siteUrl("jerry/stickers/angry.png") },
  emo: { label: "emo", file: siteUrl("jerry/stickers/emo.png") },
  "no-way": { label: "别搞", file: siteUrl("jerry/stickers/no-way.png") },
  cry: { label: "呜呜呜", file: siteUrl("jerry/stickers/cry.png") },
  think: { label: "思考", file: siteUrl("jerry/stickers/think.png") },
};

const CASES_URL = siteUrl("index.html#work");

const PROJECTS = {
  hub: {
    id: "hub",
    url: siteUrl("work/hub/index.html"),
    title: "活动运营中台 AI 化升级",
    meta: "一群科技，2026.03–2026.10，AI 产品经理",
    summary: "模型生成方案，规则引擎测算成本。上线后实时对账，人工确认后才能熔断。异常发现从 1～3 天缩至 30 分钟内。",
    results: "上线前漏洞检出率从 70% 提升至 95%，累计拦截 6 个高危漏洞，超发损失下降 80%。",
  },
  superlink: {
    id: "superlink",
    url: siteUrl("index.html#superlink"),
    title: "超级链接 APP（社交游戏平台 + 动态激励）",
    meta: "一群科技，2025.03–2026.03，AI 产品经理",
    summary: "负责用户增长与商业化落地，广告收入 7 个月累计 3,200 万。",
    results: "注册用户 200万→700万，活动板块 800万，广告 ARPU +18%，积分成本占广告收入 35%→26%。",
  },
  huozhong: {
    id: "huozhong",
    url: siteUrl("index.html#huozhong"),
    title: "火种商业平台（AI 智能营销系统）",
    meta: "怒浪体育，2024.03–2024.12，产品经理",
    summary: "连接品牌方、主理人、代理商三端，累计服务品牌 100+，处理营销需求 2 万+。",
    results: "曝光转化 10%→14%，客单价 5600→7100元，发布耗时 30分钟→5分钟，需求转化 20%→30%。",
  },
  huoju: {
    id: "huoju",
    url: siteUrl("index.html#huoju"),
    title: "火聚 APP",
    meta: "怒浪体育，2022.11–2024.12，产品经理",
    summary: "运动线下活动社交平台。月活动发布 1200→1800 场，互动竞猜带动月 GMV 40万→60万，7 日留存 25%→40%。",
    results: "",
  },
};

const CHIPS = {
  intro: "介绍一下你自己",
  cases: "看项目案例",
  hub: "活动运营中台 AI 化升级",
  superlink: "超级链接是怎么增长的",
  skills: "你擅长什么",
  why: "为什么想做 AI 产品经理",
};

const CHIP_QUESTIONS = [
  CHIPS.intro,
  CHIPS.cases,
  CHIPS.hub,
  CHIPS.superlink,
  CHIPS.skills,
  CHIPS.why,
];

// 每条回复最多带这些相关追问，不另编问题。已经问过的会再滤掉。
const FOLLOWUPS = {
  opening: [CHIPS.intro, CHIPS.cases, CHIPS.skills],
  intro: [CHIPS.cases, CHIPS.skills, CHIPS.why],
  hub: [CHIPS.superlink, CHIPS.cases, CHIPS.skills],
  superlink: [CHIPS.hub, CHIPS.cases, CHIPS.skills],
  huozhong: [CHIPS.cases, CHIPS.hub, CHIPS.superlink],
  huoju: [CHIPS.cases, CHIPS.hub, CHIPS.superlink],
  cases: [CHIPS.hub, CHIPS.superlink, CHIPS.skills],
  skills: [CHIPS.why, CHIPS.cases, CHIPS.hub],
  why: [CHIPS.cases, CHIPS.skills, CHIPS.hub],
  contact: [CHIPS.cases, CHIPS.hub, CHIPS.skills],
  boundary: [CHIPS.hub, CHIPS.cases, CHIPS.skills],
  generic: [CHIPS.intro, CHIPS.cases, CHIPS.skills],
};

const PRIVATE_INFO = "这部分涉及前公司内部信息，我不方便透露，欢迎在面试中当面交流项目本身。";
const CONTACT_EMAIL = "wanghaojie127@gmail.com";

const MAX_CHIPS = 3;

const STICKER_TAG = /\[\[sticker:\s*([a-z0-9-]+)\s*\]\]/gi;
const PROJECT_TAG = /\[\[project:\s*([a-z0-9-]+)\s*\]\]/gi;
const CASES_TAG = /\[\[cases\]\]/gi;

const state = {
  history: [],
  lastBotHadSticker: false,
  busy: false,
  asked: new Set(),
  intent: "opening",
  lastBotRow: null,
};

const el = {
  root: null,
  transcript: null,
  form: null,
  input: null,
  send: null,
};

let panelOpen = false;
let opener = null;

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}

function mount() {
  const root = document.getElementById("jerry");
  if (!root) return false;
  const copy = (window.SITE && window.SITE.jerry) || {};
  const name = copy.name || "杰瑞";
  const tagline = copy.tagline || "项目与经历问答 · 根据简历和案例资料回答";
  const placeholder = copy.placeholder || "输入你的问题";
  const sendLabel = copy.send || "发送";
  const closeLabel = copy.close || "关闭";
  root.setAttribute("aria-hidden", "true");
  root.innerHTML =
    '<div class="jerry-backdrop" data-jerry-close></div>' +
    '<section class="jerry-panel" id="jerry-panel" role="dialog" aria-modal="true" aria-labelledby="jerry-title">' +
      '<header class="jerry-top">' +
        '<div class="jerry-row">' +
          '<img class="jerry-avatar" src="' + STICKERS.hi.file + '" alt="" width="44" height="44">' +
          '<h2 id="jerry-title">' + esc(name) + "</h2>" +
          '<button type="button" class="jerry-close" data-jerry-close>' + esc(closeLabel) + "</button>" +
        "</div>" +
        '<p class="jerry-tag">' + esc(tagline) + "</p>" +
      "</header>" +
      '<div class="jerry-transcript" id="jerry-transcript" role="log" aria-live="polite" aria-relevant="additions"></div>' +
      '<form class="jerry-composer" id="jerry-composer" autocomplete="off">' +
        '<label class="jerry-sr" for="jerry-input">' + esc(placeholder) + "</label>" +
        '<textarea id="jerry-input" name="message" rows="1" enterkeyhint="send" placeholder="' + esc(placeholder) + '" maxlength="2000" required></textarea>' +
        '<button type="submit" id="jerry-send">' + esc(sendLabel) + "</button>" +
      "</form>" +
    "</section>";
  el.root = root;
  el.transcript = document.getElementById("jerry-transcript");
  el.form = document.getElementById("jerry-composer");
  el.input = document.getElementById("jerry-input");
  el.send = document.getElementById("jerry-send");
  return Boolean(el.transcript && el.form && el.input && el.send);
}

function canonicalProjectId(id) {
  const key = String(id || "").toLowerCase();
  if (key === "workbench") return "hub";
  return key;
}

function uniqueIds(ids) {
  const seen = new Set();
  const out = [];
  for (const id of ids) {
    const key = canonicalProjectId(id);
    if (!key || seen.has(key) || !PROJECTS[key]) continue;
    seen.add(key);
    out.push(key);
  }
  return out;
}

function parseModelOutput(payload) {
  let text = (payload && payload.text) || "";
  let sticker = payload && payload.sticker ? String(payload.sticker) : null;
  const foundStickers = [];
  const foundProjects = Array.isArray(payload && payload.projects)
    ? payload.projects.map(canonicalProjectId)
    : [];
  let showCases = Boolean(payload && payload.cases);

  text = text.replace(STICKER_TAG, (_, id) => {
    foundStickers.push(id);
    return "";
  });
  text = text.replace(PROJECT_TAG, (_, id) => {
    foundProjects.push(id);
    return "";
  });
  text = text.replace(CASES_TAG, () => {
    showCases = true;
    return "";
  });
  text = text.replace(/\n{3,}/g, "\n\n").trim();
  if (!sticker && foundStickers.length) sticker = foundStickers[0];
  if (sticker && !STICKERS[sticker]) sticker = null;
  return { text, sticker, projects: uniqueIds(foundProjects), showCases };
}

function applyStickerPolicy({ text, sticker, projects, showCases }) {
  // 每条最多一张；不能连续两条都带表情包；未知 id 已在 parse 时丢掉。
  if (sticker && state.lastBotHadSticker) sticker = null;
  return { text, sticker, projects, showCases };
}

function renderProjectCard(project) {
  const card = document.createElement("a");
  card.className = "project-card";
  card.href = project.url;
  card.target = "_blank";
  card.rel = "noopener noreferrer";

  const title = document.createElement("div");
  title.className = "project-card-title";
  title.textContent = project.title;

  const meta = document.createElement("div");
  meta.className = "project-card-meta";
  meta.textContent = project.meta;

  const summary = document.createElement("div");
  summary.className = "project-card-summary";
  summary.textContent = project.summary;

  const go = document.createElement("div");
  go.className = "project-card-go";
  go.textContent = "查看案例";

  card.append(title, meta, summary, go);
  return card;
}

function appendMessage({
  role,
  text,
  sticker,
  projects = [],
  showCases = false,
  typing = false,
}) {
  const row = document.createElement("article");
  row.className = `msg ${role}`;

  const main = document.createElement("div");
  main.className = "msg-main";

  if (role === "bot") {
    const face = document.createElement("img");
    face.className = "face";
    face.src = STICKERS.hi.file;
    face.alt = "";
    main.appendChild(face);
  }

  const stack = document.createElement("div");
  stack.className = "stack";

  if (typing) {
    const dots = document.createElement("div");
    dots.className = "typing";
    dots.setAttribute("aria-label", "正在输入");
    dots.innerHTML = "<span></span><span></span><span></span>";
    stack.appendChild(dots);
    main.appendChild(stack);
    row.appendChild(main);
    el.transcript.appendChild(row);
    el.transcript.scrollTop = el.transcript.scrollHeight;
    return row;
  }

  if (sticker && STICKERS[sticker]) {
    const wrap = document.createElement("div");
    wrap.className = "sticker";
    const img = document.createElement("img");
    img.src = STICKERS[sticker].file;
    img.alt = STICKERS[sticker].label;
    wrap.appendChild(img);
    stack.appendChild(wrap);
  }

  if (text) {
    const bubble = document.createElement("div");
    bubble.className = "bubble";
    bubble.textContent = text;
    stack.appendChild(bubble);
  }

  if (role === "bot" && (projects.length || showCases)) {
    const cards = document.createElement("div");
    cards.className = "project-cards";
    for (const id of projects) {
      cards.appendChild(renderProjectCard(PROJECTS[id]));
    }
    if (showCases) {
      const all = document.createElement("a");
      all.className = "cases-link";
      all.href = CASES_URL;
      all.target = "_blank";
      all.rel = "noopener noreferrer";
      all.textContent = "看全部案例";
      cards.appendChild(all);
    }
    stack.appendChild(cards);
    row.classList.add("has-cards");
  }

  main.appendChild(stack);
  row.appendChild(main);
  el.transcript.appendChild(row);
  el.transcript.scrollTop = el.transcript.scrollHeight;
  return row;
}

function setBusy(busy) {
  state.busy = busy;
  el.send.disabled = busy;
  el.input.disabled = busy;
  document.querySelectorAll(".jerry-panel .jerry-chip").forEach((btn) => {
    btn.disabled = busy;
  });
}

function scrollToLatest() {
  if (!el.transcript) return;
  el.transcript.scrollTop = el.transcript.scrollHeight;
}

function clearChips() {
  if (!el.transcript) return;
  el.transcript.querySelectorAll(".suggest").forEach((node) => node.remove());
}

function normalizeAsk(s) {
  return String(s || "")
    .trim()
    .replace(/[\u3000\s]+/g, "")
    .replace(/[。！？!?.,，、~～]+/g, "")
    .toLowerCase();
}

function rememberAsked(message) {
  const norm = normalizeAsk(message);
  if (!norm) return;
  for (const question of CHIP_QUESTIONS) {
    const key = normalizeAsk(question);
    if (key && norm.includes(key)) state.asked.add(question);
  }
}

// 和 demoAdapter 同一顺序，追问才跟得上刚才那条回答。
function classifyIntent(message) {
  const t = message.trim();
  if (!t) return "opening";
  if (/电话|微信|邮箱|联系方式|怎么联系/.test(t)) return "contact";
  if (/红包|被罚|罚款|处罚|罚了|罚过|交易|转让|提现|兑换现金|价格|多少钱/.test(t)) return "boundary";
  if (/次留|次日留存/.test(t)) return "superlink";
  if (/多少人|几个人|团队/.test(t)) return "hub";
  if (/哪几款|哪些游戏|什么游戏|游戏叫什么|游戏名字|其他游戏|几款游戏/.test(t)) return "hub";
  if (/超级积分|共创/.test(t)) return "superlink";
  if (/后来收入|转做中台|转去负责|广告渠道/.test(t)) return "hub";
  if (/活动运营\s*AI\s*中台|AI\s*中台|中台|hub|workbench/i.test(t)) return "hub";
  if (/动态激励|广告收益|广告收入|800\s*万|ARPU|积分成本|超级链接|superlink|怎么增长|200\s*万|700\s*万|用户增长/i.test(t)) return "superlink";
  if (/火种|huozhong|智能营销/i.test(t)) return "huozhong";
  if (/火聚|huoju|minifun/i.test(t)) return "huoju";
  if (/看项目案例|项目案例|全部项目|全部案例|看作品|有哪些项目|做过哪些|四个项目|作品集/.test(t)) return "cases";
  if (/你擅长|擅长什么|你会什么|能力范围/.test(t)) return "skills";
  if (/为什么想做|想做 AI 产品|想做AI产品|为什么.*产品经理/.test(t)) return "why";
  if (/你是谁|介绍一下|你叫什么|自我介绍/.test(t)) return "intro";
  return "generic";
}

function pickFollowups(intent) {
  const list = FOLLOWUPS[intent] || FOLLOWUPS.generic;
  const out = [];
  for (const question of list) {
    if (state.asked.has(question)) continue;
    out.push(question);
    if (out.length >= MAX_CHIPS) break;
  }
  return out;
}

function renderChips(row) {
  clearChips();
  if (row) state.lastBotRow = row;
  const host = state.lastBotRow;
  if (!host || !host.isConnected || !host.classList.contains("bot")) return;
  if (el.input && el.input.value.trim()) return;

  const questions = pickFollowups(state.intent);
  if (!questions.length) return;

  const suggest = document.createElement("div");
  suggest.className = "suggest";
  suggest.setAttribute("aria-label", "还可以问");
  for (const question of questions) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "jerry-chip";
    btn.textContent = question;
    btn.addEventListener("click", () => {
      handleSend(question);
    });
    suggest.appendChild(btn);
  }
  // 放在气泡/卡片下面单独一行，头像仍贴在气泡旁，不跟 chips 齐底。
  host.appendChild(suggest);
  scrollToLatest();
}

function syncChipsWithDraft() {
  if (state.busy) return;
  if (el.input && el.input.value.trim()) clearChips();
  else renderChips(state.lastBotRow);
}

function resizeInput() {
  const box = el.input;
  box.style.height = "auto";
  box.style.height = Math.min(box.scrollHeight, 120) + "px";
}

async function requestReply(message, history) {
  if (CHAT_ENDPOINT) {
    const res = await fetch(CHAT_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, history }),
    });
    if (!res.ok) throw new Error("chat request failed");
    return res.json();
  }
  return demoAdapter(message, history);
}

function projectTags(ids, withCases = false) {
  const tags = ids.map((id) => `[[project:${id}]]`).join("");
  return tags + (withCases ? "[[cases]]" : "");
}

function superlinkAnswer() {
  return (
    "超级链接 APP 是面向年轻用户的休闲社交游戏平台，我在一群科技做 AI 产品经理，时间是 2025.03–2026.03。我用「新人集结令」冲榜拉新，用签到和抽奖做留存，并通过激励视频解锁每日免费次数。平台注册用户从 200 万增至 700 万。广告收入 7 个月累计 3,200 万，活动板块贡献 800 万。积分按单次广告的实际收益换算，每日广告次数参考用户近 7 天表现调整。新策略先用 5% 流量做 A/B 实验，经人工确认后推广。广告 ARPU 提升 18%，积分成本占广告收入的比例从 35% 降至 26%，策略迭代从 2 周缩至 2 天。\n\n" +
    projectTags(["superlink"])
  );
}

function demoAdapter(message) {
  const t = message.trim();
  const rules = [
    {
      test: /电话|微信|邮箱|联系方式|怎么联系/,
      text: "邮箱是 " + CONTACT_EMAIL + "。",
    },
    {
      test: /红包/,
      text: "红包事故是其他产品同事负责的功能，我用它说明积分不守恒是全公司的共性问题。" + PRIVATE_INFO,
    },
    {
      test: /被罚|罚款|处罚|罚了|罚过/,
      text: PRIVATE_INFO,
    },
    {
      test: /超级积分[\s\S]{0,24}(交易|价格|多少钱|提现|转让)|(交易|价格|多少钱|提现|转让)[\s\S]{0,24}超级积分/,
      text:
        "超级积分是用户可创建的社群积分，用来运营自己的小圈子，后来因政策合规调整陆续下线。这件事让我更重视规则边界和风控。" +
        PRIVATE_INFO,
    },
    {
      test: /交易|转让|提现|兑换现金|价格|多少钱|值多少/,
      text: PRIVATE_INFO,
    },
    {
      test: /超级积分|共创玩法|社群积分/,
      text: "超级积分是平台里的用户共创社交玩法：用户可创建社群积分、运营自己的小圈子，社交裂变很强。后来因政策合规调整陆续下线。这件事让我更重视规则边界和风控。",
    },
    {
      test: /哪几款|哪些游戏|什么游戏|游戏叫什么|游戏名字|其他游戏|几款游戏/,
      text: "中台服务的是公司 4 款游戏。具体名字我不说。\n\n" + projectTags(["hub"]),
    },
    {
      test: /次留|次日留存/,
      text: "简历未列出超级链接的次日留存数据。\n\n" + projectTags(["superlink"]),
    },
    {
      test: /多少人|几个人|团队/,
      text: "我带 2 名产品助理，协同研发和测试，并与各游戏的产品、运营和数值策划协调上线。\n\n" + projectTags(["hub"]),
    },
    {
      test: /后来收入|转做中台|转去负责|广告渠道/,
      text:
        "2026 年初广告渠道调整，公司把业务拆分为 IM 和游戏两部分；之后公司需要服务多款游戏的活动能力，我转去负责中台的 AI 化升级。\n\n" +
        projectTags(["hub"]),
    },
    {
      test: /用户增长|怎么来的|200\s*万|700\s*万/,
      text: superlinkAnswer(),
    },
    {
      test: /评测|检出率|漏洞|熔断|超发|风险规则|异常发现|玩法仿真|复盘/,
      text: "我把历史活动和事故整理成 200 条评测用例。上线前漏洞检出率从 70% 提高到 95%，累计拦截 6 个高危漏洞。上线后用仿真结果核对实际发放，按 8 条风险规则分三级预警，熔断前要人工确认。超发损失下降 80%，复盘缩短到 2 小时内。\n\n" + projectTags(["hub"]),
    },
    {
      test: /活动运营\s*AI\s*中台|AI\s*中台|中台|hub|workbench/i,
      text:
        "我在一群科技担任 AI 产品经理，负责已有活动运营中台的 AI 化升级。我把策划、仿真、监控和复盘交给不同的 Agent，规则引擎负责计算，熔断前由人工确认。异常发现从 1～3 天缩至 30 分钟内，超发损失下降 80%。方案出稿由 3～5 天缩至 0.5～1 天。\n\n" +
        projectTags(["hub"]),
    },
    {
      test: /动态激励|广告收益|广告收入|800\s*万|ARPU|积分成本|超级链接|superlink|怎么增长/i,
      text: superlinkAnswer(),
    },
    {
      test: /火种|huozhong|智能营销/i,
      text:
        "火种商业平台是 AI 智能营销系统。我在怒浪体育做这个项目，2024.03–2024.12，当时我是产品经理。它连接品牌方、主理人、代理商三端，累计服务品牌 100+，处理营销需求 2 万+。品牌方端和主理人端 0-1，AI 营销助手将品牌需求解析为任务卡。曝光转化 10%→14%，客单价 5600→7100 元，发布耗时 30 分钟→5 分钟，需求转化 20%→30%。\n\n" +
        projectTags(["huozhong"]),
    },
    {
      test: /火聚|huoju|minifun/i,
      text:
        "火聚 APP 是运动线下活动社交平台。我在怒浪体育做这个项目，2022.11–2024.12，当时我是产品经理。月活动发布从 1200 场到 1800 场。minifun 是互动竞猜玩法（使用平台虚拟道具，不可提现），带动月 GMV 从 40 万到 60 万。7 日留存从 25% 到 40%。\n\n" +
        projectTags(["huoju"]),
    },
    {
      test: /看项目案例|项目案例|全部项目|全部案例|看作品|有哪些项目|做过哪些|四个项目|作品集/,
      text: "这是我做过的四个项目。点卡片可以查看对应的项目案例。\n\n" + projectTags(["hub", "superlink", "huozhong", "huoju"], true),
    },
    {
      test: /你擅长|擅长什么|你会什么|能力范围/,
      text: "我擅长活动数值设计、积分风控、增长变现和 AI 中台。我会按任务划分 Agent、规则引擎和人工审核的职责，用历史事故设计验收用例。",
    },
    {
      test: /为什么想做|想做 AI 产品|想做AI产品|为什么.*产品经理/,
      text: "我负责过已有活动运营中台的 AI 化升级，也做过超级链接的增长和变现。希望继续做 AI 产品经理，把这套方法用在活动运营和增长的具体问题上。",
    },
    {
      test: /你是谁|介绍一下|你叫什么|自我介绍/,
      text: "我是王豪杰，也可以叫我杰瑞。本科，正在找 AI 产品经理工作。做过活动运营中台 AI 化升级、超级链接、火种商业平台和火聚这四个项目。想看某个项目可以点下面的问题，或直接问我。",
    },
    {
      test: /chatgpt|claude|deepseek|豆包|蜡笔小新|大模型|人工智能/i,
      text: "我是杰瑞。想了解我做过的项目，可以点下面的问题，或直接问我。",
    },
    {
      test: /充值|付款|支付|到账|退款|订单/,
      text: "支付和到账这类问题，我没有具体游戏的资料，不能随便答。你看我的简历就好。",
    },
    {
      test: /账号|密码|找回|封号|实名/,
      text: "账号找回这类步骤，我这边没有接入具体游戏的资料，不能编一套流程。你看我的简历就好。",
    },
    {
      test: /活动|奖励|兑换|礼包|兑换码|怎么领/,
      text: "具体活动和奖励规则，我这边没有接入具体游戏的资料，不能凭印象回答。你看我的简历就好。",
    },
    {
      test: /谢谢|感谢|多谢/,
      text: "不客气。还有问题随时找我。",
    },
    {
      test: /你好|嗨|在吗|早上好|晚上好|下午好/,
      text: "我在，有什么可以帮你的？可以点下面的问题，也可以直接问。",
    },
    {
      test: /恭喜|过关|通关|赢了|过了|清了/,
      text: "恭喜你，这次打得漂亮。",
      sticker: "congrats",
    },
    {
      test: /加油|打不过|太难|过不去|好难/,
      text: "别急，慢慢来。要是想了解我做过的项目，可以点下面的问题。",
      sticker: "fighting",
    },
    {
      test: /难过|伤心|郁闷|受挫/,
      text: "先缓一缓也没关系。要是想了解我做过的项目，可以看项目案例，或先看我的简历。",
      sticker: "cry",
    },
    {
      test: /棒|厉害|赞/,
      text: "谢谢你。有需要再叫我。",
      sticker: "bang",
    },
  ];

  const hit = rules.find((rule) => rule.test.test(t));
  const reply = hit
    ? { text: hit.text, sticker: hit.sticker || null }
    : {
        text: "这个问题我一下子说不准，也不想编。可以看我的简历，也可以先看项目案例。[[cases]]",
      };

  // 演示回复也要像真的一样稍等一下，方便看排版。
  const delay = 550 + Math.min(800, t.length * 20);
  return new Promise((resolve) => setTimeout(() => resolve(reply), delay));
}

async function handleSend(raw) {
  const message = raw.trim();
  if (!message || state.busy) return;

  el.input.value = "";
  resizeInput();
  clearChips();
  rememberAsked(message);
  state.intent = classifyIntent(message);
  appendMessage({ role: "user", text: message });
  state.history.push({ role: "user", text: message });
  scrollToLatest();

  setBusy(true);
  const typing = appendMessage({ role: "bot", typing: true });
  scrollToLatest();

  try {
    const history = state.history.map(({ role, text }) => ({ role, text }));
    const payload = await requestReply(message, history);
    const parsed = applyStickerPolicy(parseModelOutput(payload));
    typing.remove();
    const botRow = appendMessage({
      role: "bot",
      text: parsed.text,
      sticker: parsed.sticker,
      projects: parsed.projects,
      showCases: parsed.showCases,
    });
    renderChips(botRow);
    state.history.push({
      role: "bot",
      text: parsed.text,
      sticker: parsed.sticker || undefined,
    });
    state.lastBotHadSticker = Boolean(parsed.sticker);
  } catch (err) {
    typing.remove();
    const botRow = appendMessage({
      role: "bot",
      text: "刚才没有接到回复。请稍后再试一次。",
    });
    renderChips(botRow);
    state.lastBotHadSticker = false;
    console.error(err);
  } finally {
    setBusy(false);
    if (panelOpen && el.input) el.input.focus({ preventScroll: true });
  }
}

function setInert(on) {
  ["intro", "nav", "main", "contact"].forEach((id) => {
    const node = document.getElementById(id);
    if (!node) return;
    if (on) node.setAttribute("inert", "");
    else node.removeAttribute("inert");
  });
}

function setExpanded(on) {
  document.querySelectorAll("[data-jerry-open]").forEach((btn) => {
    btn.setAttribute("aria-expanded", on ? "true" : "false");
  });
}

function closeMobileNav() {
  const menuBtn = document.querySelector("#nav .menu-btn");
  const links = document.getElementById("navlinks");
  if (!menuBtn || !links || menuBtn.getAttribute("aria-expanded") !== "true") return;
  links.classList.remove("show");
  menuBtn.setAttribute("aria-expanded", "false");
  menuBtn.textContent = "菜单";
}

function openPanel(trigger) {
  if (!el.root || panelOpen) return;
  panelOpen = true;
  opener = trigger || null;
  closeMobileNav();
  el.root.classList.add("open");
  el.root.setAttribute("aria-hidden", "false");
  document.body.classList.add("no-scroll");
  setExpanded(true);
  const coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
  if (coarse) {
    const closeBtn = el.root.querySelector(".jerry-close");
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  } else if (el.input) {
    el.input.focus({ preventScroll: true });
  }
  setInert(true);
  scrollToLatest();
}

function closePanel(opts) {
  if (!el.root || !panelOpen) return;
  panelOpen = false;
  el.root.classList.remove("open");
  el.root.setAttribute("aria-hidden", "true");
  const modalOpen = document.getElementById("modal") && document.getElementById("modal").classList.contains("open");
  if (!modalOpen) {
    document.body.classList.remove("no-scroll");
    setInert(false);
  }
  setExpanded(false);
  const restore = !opts || opts.restore !== false;
  if (restore && opener && typeof opener.focus === "function") opener.focus({ preventScroll: true });
  opener = null;
}

function boot() {
  if (!mount()) return;

  const opening = applyStickerPolicy(
    parseModelOutput({
      text: "你好，我是杰瑞。想了解我的工作经历，还是看看项目？你可以直接问我，也可以选一个问题。",
      sticker: "hi",
    })
  );
  const openingRow = appendMessage({
    role: "bot",
    text: opening.text,
    sticker: opening.sticker,
  });
  renderChips(openingRow);
  state.history.push({
    role: "bot",
    text: opening.text,
    sticker: opening.sticker || undefined,
  });
  state.lastBotHadSticker = Boolean(opening.sticker);

  el.form.addEventListener("submit", (event) => {
    event.preventDefault();
    handleSend(el.input.value);
  });

  el.input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleSend(el.input.value);
    }
  });

  el.input.addEventListener("input", () => {
    resizeInput();
    syncChipsWithDraft();
  });

  document.querySelectorAll("[data-jerry-open]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (panelOpen) closePanel();
      else openPanel(btn);
    });
  });

  el.root.addEventListener("click", (event) => {
    if (event.target.closest("[data-jerry-close]")) closePanel();
  });

  const nav = document.getElementById("nav");
  if (nav) {
    nav.addEventListener("click", (event) => {
      if (event.target.closest("a")) closePanel({ restore: false });
    });
  }

  document.addEventListener("keydown", (event) => {
    if (!panelOpen || event.key !== "Escape") return;
    event.preventDefault();
    closePanel();
  });

  window.addEventListener("hashchange", () => {
    if (!panelOpen) return;
    const id = location.hash ? location.hash.slice(1) : "";
    if (id) closePanel({ restore: false });
  });
}

boot();
