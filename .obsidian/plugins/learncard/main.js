/*
 * LearnCard for Obsidian — v0.1.0
 *
 * 纯 JS，无需编译。装进 <vault>/.obsidian/plugins/learncard/ 即可。
 * 数据布局与网页版一致：
 *   .learn/decks/<id>.learn.json     卡组（可分享）
 *   .learn/state/<id>.state.json     学习状态（跟人走）
 */

const { Plugin, Modal, Notice, PluginSettingTab, Setting, TFile } = require("obsidian");

const DEFAULTS = {
  baseUrl: "https://api.deepseek.com/v1",
  model: "deepseek-flash",
  apiKey: "",
  questionCount: 5,
};

const LADDER = [1, 3, 7, 21, 60, 180]; // 插件版用固定阶梯；网页版用 FSRS

/* ---------------- 工具 ---------------- */

function hashKey(s) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return "c" + (h >>> 0).toString(36);
}

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"]/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]
  );
}

function safeId(s) {
  return String(s || "").toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "deck";
}

function parseJsonLoose(text) {
  let s = String(text || "").trim();
  s = s.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  try { return JSON.parse(s); } catch (e) {}
  const a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a >= 0 && b > a) { try { return JSON.parse(s.slice(a, b + 1)); } catch (e) {} }
  throw new Error("模型没有返回合法 JSON");
}

/* 评分 → 阶梯评分（1 差 / 2 勉强 / 3 正常 / 4 好） */
function scoreToGrade(score) {
  if (score < 40) return 1;
  if (score < 60) return 2;
  if (score < 85) return 3;
  return 4;
}

/* ---------------- 主插件 ---------------- */

module.exports = class LearnCardPlugin extends Plugin {
  async onload() {
    this.settings = Object.assign({}, DEFAULTS, await this.loadData());

    this.addCommand({
      id: "generate-deck",
      name: "从当前笔记生成卡组",
      callback: () => this.generateFromActiveNote(),
    });

    this.addCommand({
      id: "pick-deck",
      name: "选择卡组开始练习",
      callback: () => this.pickDeckAndStudy(),
    });

    this.addSettingTab(new LearnCardSettingTab(this.app, this));
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }

  /* -------- 网络 -------- */

  async chat(messages, timeoutMs) {
    const base = String(this.settings.baseUrl || "").replace(/\/+$/, "");
    const key = this.settings.apiKey;
    if (!base || !key) throw new Error("先在设置里填 Base URL 和 API Key");

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs || 45000);
    const body = {
      model: this.settings.model,
      messages,
      temperature: 0.2,
      response_format: { type: "json_object" },
    };

    async function call(withFormat) {
      const b = JSON.parse(JSON.stringify(body));
      if (!withFormat) delete b.response_format;
      const res = await fetch(base + "/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
        body: JSON.stringify(b),
        signal: ctrl.signal,
      });
      if (!res.ok) {
        const t = await res.text();
        throw new Error("HTTP " + res.status + ": " + t.slice(0, 200));
      }
      const j = await res.json();
      const txt = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
      if (!txt) throw new Error("模型返回为空");
      return txt;
    }

    try {
      try {
        return await call(true);
      } catch (e) {
        if (/response_format|json_object|HTTP 400/i.test(e.message)) return await call(false);
        throw e;
      }
    } finally {
      clearTimeout(timer);
    }
  }

  /* ---------- 生成卡组 ---------- */

  async generateFromActiveNote() {
    const file = this.app.workspace.getActiveFile();
    if (!file || !(file instanceof TFile)) {
      new Notice("先打开一篇笔记");
      return;
    }
    const raw = await this.app.vault.read(file);
    const material = raw.replace(/^---[\s\S]*?---\s*/, "").trim();
    if (material.length < 200) {
      new Notice("笔记太短了（至少 200 字），写不出有意义的题");
      return;
    }
    if (!this.settings.apiKey) {
      new Notice("先在 LearnCard 设置里填 API Key");
      return;
    }

    const notice = new Notice("正在生成卡组…（20–60 秒）", 0);
    try {
      const text = await this.chat(this.promptFor(material, this.settings.questionCount), 150000);
      let j;
      try { j = parseJsonLoose(text); } catch (e) { notice.hide(); new Notice(e.message); return; }

      const questions = (j.questions || [])
        .filter((q) => q && q.q && Array.isArray(q.points) && q.points.length >= 2)
        .map((q) => ({
          q: String(q.q),
          hint: q.hint || "",
          ref: q.ref || "",
          scope: q.scope === "text" ? "text" : "world",
          points: q.points.slice(0, 6).map(String),
        }));

      if (questions.length < 2) {
        notice.hide();
        new Notice("只生成了 " + questions.length + " 道题，重试一次");
        return;
      }

      const deck = {
        id: safeId(file.basename),
        title: j.title || file.basename,
        sub: questions.length + " 个问题 · 用自己的话说",
        source: { file: file.path, generated: true },
        claims: Array.isArray(j.claims) ? j.claims : null,
        questions,
      };

      await this.ensureFolder(".learn/decks");
      const path = ".learn/decks/" + deck.id + ".learn.json";
      await this.writeJson(path, deck);
      notice.hide();

      new Notice("已生成 " + questions.length + " 题：" + path + "\n运行「选择卡组开始练习」开始", 8000);
    } catch (e) {
      notice.hide();
      new Notice("生成失败：" + (e.message || e), 8000);
    }
  }

  promptFor(material, count) {
    const sys =
      "你是教学设计专家。给你一篇材料，请设计问题，用来检验读者是否真正理解了材料的机制，并对材料本身做一次主张审查。\n\n" +
      "【出题】\n" +
      "1) 每个问题必须考「解释机制」或「边界/迁移」，不能考复述。四个角度：核心逻辑 / 关联 / 场景 / 边界。\n" +
      "   自检：把材料里某句话抄过来就能答对的，不合格。\n" +
      "2) 每道题配 3-4 条要点，每条必须：是一个陈述句（不是主题词）；可反驳；独立成立；有边界；不超过 40 字。\n" +
      "3) 一共 " + count + " 题，题型要混：机制题、推演题、辨析题。\n" +
      "4) hint 指个方向，不透露答案。ref 摘最相关的一段原文（≤150 字）。\n" +
      "5) 每题标 scope：world 考客观事实，text 考这片材料怎么论证的。\n" +
      "6) 问题、提示、要点用简体中文；ref 保留原文。\n\n" +
      "【材料审查】\n" +
      "7) 挑 3-5 条关键断言，每条给：claim（一句话）、type（事实性/机制性/规范性/经验性）、" +
      "grade（A 元分析 / B 单项实验 / C 机制模型 / D 方法原典 / E 作者经验）、boundary（这条不能证明什么）。\n\n" +
      "只输出 JSON：\n" +
      '{"title":"短标题","claims":[{"claim":"","type":"","grade":"","boundary":""}],' +
      '"questions":[{"q":"","hint":"","ref":"","scope":"world","points":["",""]}]}';
    return [
      { role: "system", content: sys },
      { role: "user", content: "【材料】\n" + material },
    ];
  }

  /* ---------- 读写 ---------- */

  async ensureFolder(path) {
    const parts = path.split("/");
    let cur = "";
    for (const p of parts) {
      cur = cur ? cur + "/" + p : p;
      if (!(await this.app.vault.adapter.exists(cur))) {
        await this.app.vault.adapter.mkdir(cur);
      }
    }
  }

  async writeJson(path, obj) {
    await this.app.vault.adapter.write(path, JSON.stringify(obj, null, 2));
  }

  async readJson(path) {
    if (!(await this.app.vault.adapter.exists(path))) return null;
    const raw = await this.app.vault.adapter.read(path);
    return JSON.parse(raw);
  }

  async listDecks() {
    const dir = ".learn/decks";
    if (!(await this.app.vault.adapter.exists(dir))) return [];
    const listing = await this.app.vault.adapter.list(dir);
    const out = [];
    for (const f of listing.files) {
      if (!f.endsWith(".learn.json")) continue;
      try {
        const d = await this.readJson(f);
        if (d && d.id && Array.isArray(d.questions)) out.push({ path: f, deck: d });
      } catch (e) { /* 跳过坏文件 */ }
    }
    return out;
  }

  statePath(id) {
    return ".learn/state/" + id + ".state.json";
  }

  async loadState(id) {
    const s = await this.readJson(this.statePath(id));
    return s && s.kind === "learn-state" ? s : null;
  }

  async saveState(state) {
    await this.ensureFolder(".learn/state");
    await this.writeJson(this.statePath(state.id), state);
  }

  /* ---------- 选择卡组 ---------- */

  async pickDeckAndStudy() {
    const decks = await this.listDecks();
    if (!decks.length) {
      new Notice("还没有卡组。先打开一篇笔记，运行「从当前笔记生成卡组」");
      return;
    }
    new DeckPickerModal(this, decks).open();
  }

  startSession(deck) {
    const state = {
      v: 1,
      kind: "learn-state",
      id: deck.id,
      title: deck.title,
      updatedAt: new Date().toISOString(),
      cards: {},
      history: [],
    };
    new StudyModal(this, deck, state).open();
  }
};

/* ---------------- 卡组选择 ---------------- */

class DeckPickerModal extends Modal {
  constructor(plugin, decks) {
    super(plugin.app);
    this.plugin = plugin;
    this.decks = decks;
  }

  onOpen() {
    const { contentEl, titleEl } = this;
    titleEl.setText("选择卡组");
    this.decks.forEach(({ deck }) => {
      const row = contentEl.createDiv({ cls: "lcd-deck-row" });
      row.createEl("div", { text: deck.title, cls: "lcd-deck-title" });
      row.createEl("div", { text: deck.questions.length + " 题 · " + deck.id, cls: "lcd-deck-meta" });
      row.addEventListener("click", () => {
        this.close();
        this.plugin.startSession(deck);
      });
    });
  }

  onClose() {
    this.contentEl.empty();
  }
}

/* ---------------- 答题 ---------------- */

class StudyModal extends Modal {
  constructor(plugin, deck, state) {
    super(plugin.app);
    this.plugin = plugin;
    this.deck = deck;
    this.state = state;
    this.answers = [];
    this.i = 0;
    this.busy = false;
    this.modalEl.addClass("lcd-modal");
  }

  async onOpen() {
    this.contentEl.addClass("lcd-root");
    await this.renderQuestion();
  }

  onClose() {
    this.contentEl.empty();
  }

  cardKey(q) { return hashKey(q.q); }

  dueCards() {
    const now = Date.now();
    return this.deck.questions.filter((q) => {
      const c = this.state.cards[this.cardKey(q)];
      return !c || !c.due || Date.parse(c.due) <= now;
    });
  }

  async renderQuestion() {
    const pool = this.deck.questions;
    if (this.i >= pool.length) return this.renderReport();
    const q = pool[this.i];

    const { contentEl } = this;
    contentEl.empty();

    const head = contentEl.createDiv({ cls: "lcd-head" });
    head.createSpan({ text: "Q" + (this.i + 1) + " / " + pool.length, cls: "lcd-meta" });
    if (q.scope === "text") head.createSpan({ text: "考论证", cls: "lcd-scope" });

    contentEl.createEl("h2", { text: q.q, cls: "lcd-q" });
    if (q.hint) contentEl.createEl("p", { text: q.hint, cls: "lcd-hint" });

    if (q.ref) {
      const det = contentEl.createEl("details", { cls: "lcd-ref" });
      det.createEl("summary", { text: "看一眼笔记原文" });
      det.createEl("p", { text: q.ref });
    }

    const ta = contentEl.createEl("textarea", { cls: "lcd-input" });
    ta.placeholder = "用你自己的话讲一遍。讲不清的地方，正是还没学会的地方。";
    ta.rows = 6;

    const foot = contentEl.createDiv({ cls: "lcd-foot" });
    const submit = foot.createEl("button", { text: "提交", cls: "mod-cta" });
    const next = foot.createEl("button", { text: "下一题 →", cls: "mod-warning" });
    next.style.display = "none";

    const fb = contentEl.createDiv({ cls: "lcd-feedback" });

    submit.addEventListener("click", async () => {
      const ans = ta.value.trim();
      if (ans.length < 6) {
        new Notice("再写一点——哪怕一句，也得是你自己的话");
        return;
      }
      if (this.busy) return;
      this.busy = true;
      submit.disabled = true;
      submit.textContent = "评估中…";
      fb.empty();
      fb.createEl("p", { text: "正在对照要点…", cls: "lcd-thinking" });

      try {
        const result = await this.grade(q, ans);
        this.applyGrade(q, result);
        this.renderFeedback(fb, q, result);
        ta.disabled = true;
        submit.style.display = "none";
        next.style.display = "";
      } catch (e) {
        fb.empty();
        fb.createEl("p", { text: "没拿到反馈：" + (e.message || e), cls: "lcd-error" });
        submit.disabled = false;
        submit.textContent = "重试";
      } finally {
        this.busy = false;
      }
    });

    next.addEventListener("click", () => {
      this.i += 1;
      this.renderQuestion();
    });
  }

  async grade(q, ans) {
    const pts = q.points.map((p, i) => i + 1 + ". " + p).join("\n");
    const sys =
      "你是严格但友善的学习教练。判断学生的回答覆盖了哪些要点，并给分数。\n\n" +
      "规则：\n" +
      "1) 意思对就算命中，不要求原词。\n" +
      "2) 说了与要点矛盾的内容记为 errors。\n" +
      "3) 不要因为口语化就判未命中。\n" +
      "4) score 是 0-100，衡量「这段解释讲清了多少机制」：讲对机制但漏细节 70-85；只复述现象 40-60；方向错 20 以下。\n" +
      "5) gaps 只针对没命中的要点，写一句「缺这条意味着忽略了什么」。\n" +
      "6) verdict 一句话，指出最关键的问题或最值得肯定的一点。\n" +
      "7) 宁可放过，不要误判。\n\n" +
      "只输出 JSON：\n" +
      '{"hits":[序号],"misses":[序号],"errors":[{"point":序号,"why":""}],"score":0-100,' +
      '"gaps":[{"point":序号,"hint":""}],"verdict":"","followup":""}\n' +
      "序号从 1 开始。";
    const user =
      "【问题】\n" + q.q + "\n\n【学生的回答】\n" + ans + "\n\n【参考要点】\n" + pts +
      (q.ref ? "\n\n【原文片段】\n" + q.ref : "");

    const text = await this.plugin.chat(
      [{ role: "system", content: sys }, { role: "user", content: user }],
      45000
    );
    const j = parseJsonLoose(text);
    const total = q.points.length;
    const dec = (arr) => (arr || []).map((n) => n - 1).filter((n) => n >= 0 && n < total);
    return {
      hits: dec(j.hits),
      misses: dec(j.misses),
      errors: (j.errors || []).map((e) => ({ point: (e.point || 0) - 1, why: e.why || "" }))
        .filter((e) => e.point >= 0 && e.point < total),
      gaps: (j.gaps || []).map((g) => ({ point: (g.point || 0) - 1, hint: g.hint || "" }))
        .filter((g) => g.point >= 0 && g.point < total),
      score: Math.max(0, Math.min(100, Math.round(Number(j.score) || 0))),
      verdict: j.verdict || "",
      question: q.q,
      answer: ans,
    };
  }

  applyGrade(q, r) {
    const key = this.cardKey(q);
    const prev = this.state.cards[key] || { step: 0, reps: 0, lapses: 0 };
    const g = scoreToGrade(r.score);
    let step = prev.step || 0;
    if (g <= 2) step = 0;
    else step = Math.min(step + 1, LADDER.length - 1);
    const days = LADDER[step];
    const due = new Date(Date.now() + days * 86400000).toISOString();

    this.state.cards[key] = {
      step, reps: (prev.reps || 0) + 1,
      lapses: (prev.lapses || 0) + (g === 1 ? 1 : 0),
      due, lastScore: r.score, lastReview: new Date().toISOString(),
    };
    this.state.history.push({
      t: Date.now(), q: r.question, score: r.score, verdict: r.verdict, due, days,
    });
    this.state.updatedAt = new Date().toISOString();
    this.answers.push(r);
    this.plugin.saveState(this.state).catch(() => {});
  }

  renderFeedback(el, q, r) {
    el.empty();
    const head = el.createDiv({ cls: "lcd-fb-head" });
    head.createSpan({ text: String(r.score), cls: "lcd-score" });
    head.createSpan({
      text: r.hits.length + " / " + q.points.length + " 个要点",
      cls: "lcd-meta",
    });

    const ul = el.createEl("ul", { cls: "lcd-pts" });
    q.points.forEach((text, idx) => {
      const hit = r.hits.indexOf(idx) >= 0;
      const err = r.errors.find((e) => e.point === idx);
      const gap = r.gaps.find((g) => g.point === idx);
      const li = ul.createEl("li", { cls: err ? "is-err" : hit ? "is-hit" : "is-miss" });
      li.createSpan({ text: err ? "✕" : hit ? "✓" : "○", cls: "lcd-mk" });
      const body = li.createDiv();
      body.createDiv({ text });
      if (err && err.why) body.createDiv({ text: err.why, cls: "lcd-why" });
      else if (!hit && gap && gap.hint) body.createDiv({ text: gap.hint, cls: "lcd-why" });
    });

    if (r.verdict) el.createEl("p", { text: r.verdict, cls: "lcd-verdict" });

    const next = this.state.cards[this.cardKey(q)];
    if (next && next.due) {
      el.createEl("p", {
        text: "下次复习：" + next.step + " 档（" + Math.round((Date.parse(next.due) - Date.now()) / 86400000) + " 天后）",
        cls: "lcd-next",
      });
    }
  }

  async renderReport() {
    const { contentEl } = this;
    contentEl.empty();
    const total = this.answers.reduce((a, r) => a + (r.hits || []).length, 0);
    const mine = this.answers.reduce((a, r) => a + (r.points || 0), 0);
    const ptsTotal = this.answers.reduce((a, r, i) => a + (this.deck.questions[i] ? this.deck.questions[i].points.length : 0), 0);
    const avg = this.answers.length
      ? Math.round(this.answers.reduce((a, r) => a + r.score, 0) / this.answers.length)
      : 0;

    contentEl.createEl("h2", { text: "这一轮做完了", cls: "lcd-q" });
    const p = contentEl.createEl("p", { cls: "lcd-verdict" });
    p.setText("平均 " + avg + " 分，覆盖 " + total + " / " + ptsTotal + " 个要点。");

    const note = contentEl.createEl("p", { cls: "lcd-hint" });
    note.setText("答题记录和复习排期已经写进 " + this.plugin.statePath(this.deck.id));

    const btn = contentEl.createEl("button", { text: "关闭", cls: "mod-cta" });
    btn.addEventListener("click", () => this.close());
  }
}

/* ---------------- 设置 ---------------- */

class LearnCardSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();

    new Setting(containerEl)
      .setName("Base URL")
      .setDesc("兼容 OpenAI 的接口，末尾到 /v1。DeepSeek 用 https://api.deepseek.com/v1")
      .addText((t) =>
        t.setValue(this.plugin.settings.baseUrl)
          .onChange(async (v) => { this.plugin.settings.baseUrl = v.trim(); await this.plugin.saveSettings(); })
      );

    new Setting(containerEl)
      .setName("模型")
      .setDesc("DeepSeek 目前只认 deepseek-flash 或 deepseek-v4-pro")
      .addText((t) =>
        t.setValue(this.plugin.settings.model)
          .onChange(async (v) => { this.plugin.settings.model = v.trim(); await this.plugin.saveSettings(); })
      );

    new Setting(containerEl)
      .setName("API Key")
      .setDesc("存在插件数据里，不会上传到别处")
      .addText((t) => {
        t.inputEl.type = "password";
        t.setValue(this.plugin.settings.apiKey)
          .onChange(async (v) => { this.plugin.settings.apiKey = v.trim(); await this.plugin.saveSettings(); });
      });

    new Setting(containerEl)
      .setName("每次生成几题")
      .addSlider((s) =>
        s.setLimits(3, 8, 1).setValue(this.plugin.settings.questionCount)
          .setDynamicTooltip()
          .onChange(async (v) => { this.plugin.settings.questionCount = v; await this.plugin.saveSettings(); })
      );

    new Setting(containerEl)
      .setName("数据位置")
      .setDesc("卡组在 .learn/decks/，学习状态在 .learn/state/。和网页版格式相同，可以互相导入。");
  }
}
