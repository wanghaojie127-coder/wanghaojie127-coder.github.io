/**
 * 站内「杰瑞」聊天。形象来自前公司蛋蛋虎 IP，员工可用。
 * 页面上只称杰瑞，不称蛋蛋虎，也不写成个人原创 IP。
 *
 * 把 CHAT_ENDPOINT 改成后端地址（例如 "/chat"）即可接入真实接口：
 *   POST { message, history }  →  { text, sticker?, projects?, cases? }
 * sticker 必须是 STICKERS 里的 id；也可以把 [[sticker:id]] 写在 text 里。
 * 问到具体项目时，把 [[project:id]] 写在 text 里（id：workbench、superlink、huozhong、huoju）。
 * 需要「看全部案例」时，可写 [[cases]]。
 * 未配置时走本地演示回复。
 */
const CHAT_ENDPOINT = null;

const STICKERS = {
  hi: { label: "Hi", file: "jerry/stickers/hi.png" },
  why: { label: "为什么", file: "jerry/stickers/why.png" },
  "for-you": { label: "给你", file: "jerry/stickers/for-you.png" },
  wow: { label: "哇哦", file: "jerry/stickers/wow.png" },
  bang: { label: "棒棒", file: "jerry/stickers/bang.png" },
  ok: { label: "OK", file: "jerry/stickers/ok.png" },
  takeoff: { label: "起飞", file: "jerry/stickers/takeoff.png" },
  "thanks-boss": { label: "谢谢老板", file: "jerry/stickers/thanks-boss.png" },
  happy: { label: "嗨森", file: "jerry/stickers/happy.png" },
  fighting: { label: "加油", file: "jerry/stickers/fighting.png" },
  congrats: { label: "恭喜恭喜", file: "jerry/stickers/congrats.png" },
  angry: { label: "生气", file: "jerry/stickers/angry.png" },
  emo: { label: "emo", file: "jerry/stickers/emo.png" },
  "no-way": { label: "别搞", file: "jerry/stickers/no-way.png" },
  cry: { label: "呜呜呜", file: "jerry/stickers/cry.png" },
  think: { label: "思考", file: "jerry/stickers/think.png" },
};

const CASES_URL = "https://haojiewang.com/#cases";

const PROJECTS = {
  workbench: {
    id: "workbench",
    url: "https://haojiewang.com/#workbench",
    title: "游戏活动运营 AI 工作台",
    meta: "一群科技，2026.03–2026.10，AI 产品经理",
    summary:
      "用大模型生成方案、规则引擎算账、RAG 补上下文，活动方案从需求到可评审由 2～3 天缩短至 0.5～1 天。",
    results: "召回率 65%→92%，误报率 30%→8%，成本误差 ±15%→0，采纳率 40%→70%。",
  },
  superlink: {
    id: "superlink",
    url: "https://haojiewang.com/#superlink",
    title: "超级链接 APP（社交游戏平台 + AI 新手引导）",
    meta: "一群科技，2025.03–2026.03，AI 产品经理",
    summary:
      "休闲社交游戏平台，注册用户从 200 万增长至 700 万，次日留存从 30% 提升至 38%，半年活动广告收入 800 万。",
    results: "",
  },
  huozhong: {
    id: "huozhong",
    url: "https://haojiewang.com/#huozhong",
    title: "火种商业平台（AI 智能营销系统）",
    meta: "怒浪体育，2024.03–2024.12，AI 产品经理",
    summary: "连接品牌方、主理人、代理商。品牌方端和主理人端 0-1，代理商端 2.0，AI 营销助手 3.0。",
    results: "曝光转化 10%→14%，客单价 5600→7100元，发布耗时 30分钟→5分钟。",
  },
  huoju: {
    id: "huoju",
    url: "https://haojiewang.com/#huoju",
    title: "火聚 APP",
    meta: "怒浪体育，2023.06–2024.12，产品经理",
    summary:
      "运动线下活动社交平台。月活动发布量提升 20%，minifun 带动月 GMV 提升 50%，7 日留存从 25% 提升至 40%。",
    results: "",
  },
};

const CHIPS = {
  intro: "介绍一下你自己",
  cases: "看项目案例",
  workbench: "游戏活动运营 AI 工作台",
  superlink: "超级链接是怎么增长的",
  skills: "你擅长什么",
  why: "为什么想做 AI 产品经理",
};

const CHIP_QUESTIONS = [
  CHIPS.intro,
  CHIPS.cases,
  CHIPS.workbench,
  CHIPS.superlink,
  CHIPS.skills,
  CHIPS.why,
];

// 每条回复最多带这些相关追问，不另编问题。已经问过的会再滤掉。
const FOLLOWUPS = {
  opening: [CHIPS.intro, CHIPS.cases, CHIPS.skills],
  intro: [CHIPS.cases, CHIPS.skills, CHIPS.why],
  workbench: [CHIPS.superlink, CHIPS.cases, CHIPS.skills],
  superlink: [CHIPS.workbench, CHIPS.cases, CHIPS.skills],
  huozhong: [CHIPS.cases, CHIPS.workbench, CHIPS.superlink],
  huoju: [CHIPS.cases, CHIPS.workbench, CHIPS.superlink],
  cases: [CHIPS.workbench, CHIPS.superlink, CHIPS.skills],
  skills: [CHIPS.why, CHIPS.cases, CHIPS.workbench],
  why: [CHIPS.cases, CHIPS.skills, CHIPS.workbench],
  generic: [CHIPS.intro, CHIPS.cases, CHIPS.skills],
};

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
  const tagline = copy.tagline || "游戏客服，有问题可以问我";
  const placeholder = copy.placeholder || "输入你的问题";
  const sendLabel = copy.send || "发送";
  const closeLabel = copy.close || "关闭";
  root.setAttribute("aria-hidden", "true");
  root.innerHTML =
    '<div class="jerry-backdrop" data-jerry-close></div>' +
    '<section class="jerry-panel" id="jerry-panel" role="dialog" aria-modal="false" aria-labelledby="jerry-title">' +
      '<header class="jerry-top">' +
        '<div class="jerry-row">' +
          '<img class="jerry-avatar" src="jerry/stickers/hi.png" alt="" width="44" height="44">' +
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

function uniqueIds(ids) {
  const seen = new Set();
  const out = [];
  for (const id of ids) {
    if (!id || seen.has(id) || !PROJECTS[id]) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

function parseModelOutput(payload) {
  let text = (payload && payload.text) || "";
  let sticker = payload && payload.sticker ? String(payload.sticker) : null;
  const foundStickers = [];
  const foundProjects = Array.isArray(payload && payload.projects)
    ? payload.projects.slice()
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
    face.src = "jerry/stickers/hi.png";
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
  if (/电话|微信|邮箱|联系方式|怎么联系/.test(t)) return "generic";
  if (/游戏活动运营|AI 工作台|AI工作台|工作台|workbench/i.test(t)) return "workbench";
  if (/超级链接|superlink|怎么增长/i.test(t)) return "superlink";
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

function demoAdapter(message) {
  const t = message.trim();
  const rules = [
    {
      test: /电话|微信|邮箱|联系方式|怎么联系/,
      text: "我这边不能提供或猜测私人联系方式。有问题可以直接在这儿问我，或先看作品集里的案例。",
    },
    {
      test: /游戏活动运营|AI 工作台|AI工作台|工作台|workbench/i,
      text:
        "游戏活动运营 AI 工作台是我在一群科技做的，2026.03–2026.10，当时我是 AI 产品经理。用大模型生成方案、规则引擎算账、RAG 补上下文，活动方案从需求到可评审由 2～3 天缩短至 0.5～1 天。关键结果：召回率 65%→92%，误报率 30%→8%，成本误差 ±15%→0，采纳率 40%→70%。\n\n" +
        projectTags(["workbench"]),
    },
    {
      test: /超级链接|superlink|怎么增长/i,
      text:
        "超级链接 APP 是休闲社交游戏平台，带 AI 新手引导。我在一群科技做这个项目，2025.03–2026.03，当时我是 AI 产品经理。注册用户从 200 万增长至 700 万，次日留存从 30% 提升至 38%，半年活动广告收入 800 万。\n\n" +
        projectTags(["superlink"]),
    },
    {
      test: /火种|huozhong|智能营销/i,
      text:
        "火种商业平台是 AI 智能营销系统。我在怒浪体育做这个项目，2024.03–2024.12，当时我是 AI 产品经理。连接品牌方、主理人、代理商。品牌方端和主理人端 0-1，代理商端 2.0，AI 营销助手 3.0。关键结果：曝光转化 10%→14%，客单价 5600→7100元，发布耗时 30分钟→5分钟。\n\n" +
        projectTags(["huozhong"]),
    },
    {
      test: /火聚|huoju|minifun/i,
      text:
        "火聚 APP 是运动线下活动社交平台。我在怒浪体育做这个项目，2023.06–2024.12，当时我是产品经理。月活动发布量提升 20%，minifun 带动月 GMV 提升 50%，7 日留存从 25% 提升至 40%。\n\n" +
        projectTags(["huoju"]),
    },
    {
      test: /看项目案例|项目案例|全部项目|全部案例|看作品|有哪些项目|做过哪些|四个项目|作品集/,
      text:
        "这是我做过的四个项目。点卡片可以打开作品集里的对应案例。\n\n" +
        projectTags(["workbench", "superlink", "huozhong", "huoju"], true),
    },
    {
      test: /你擅长|擅长什么|你会什么|能力范围/,
      text: "我擅长游戏和活动运营侧的 AI 产品，范围包括 Prompt、规则引擎算账、RAG、评测（召回率、误报率、GSB），以及增长与活动变现。",
    },
    {
      test: /为什么想做|想做 AI 产品|想做AI产品|为什么.*产品经理/,
      text: "我已经做过游戏活动运营 AI 工作台，也做过超级链接的增长。希望继续做 AI 产品经理，把这类方法用在活动运营和增长的具体问题上。",
    },
    {
      test: /你是谁|介绍一下|你叫什么|自我介绍/,
      text: "我是王豪杰，也可以叫我杰瑞。26 岁，本科，正在找 AI 产品经理工作。做过游戏活动运营 AI 工作台、超级链接、火种商业平台和火聚这四个项目。想看某个项目可以点下面的问题，或直接问我。",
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
      text: "先缓一缓也没关系。要是想了解我做过的项目，可以看作品集里的案例，或先看我的简历。",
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
        text: "这个问题我一下子说不准，也不想编。可以看我的简历，也可以先看作品集里的案例。[[cases]]",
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
  ["top", "main", "contact"].forEach((id) => {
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
      text: "你好，我是杰瑞。可以点下面的问题，也可以自己问。问到具体项目时，我会给你作品集里对应案例的链接。",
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
