const {
  Plugin,
  ItemView,
  requestUrl,
  Notice,
} = require("obsidian");

const VIEW_TYPE = "study-loop-view";
const PANEL_BASE = "http://127.0.0.1:3783";
const DEEP_TUTOR = "http://127.0.0.1:3782";
const PROJECT_ROOT = "D:/SP/Desktop/项目";
const REFRESH_MS = 15000;

class StudyLoopView extends ItemView {
  constructor(leaf) {
    super(leaf);
    this.data = null;
    this.error = null;
    this.loading = false;
    this.timer = null;
  }

  getViewType() {
    return VIEW_TYPE;
  }

  getDisplayText() {
    return "Study Loop";
  }

  getIcon() {
    return "graduation-cap";
  }

  async onOpen() {
    this.render();
    await this.refresh();
    this.timer = window.setInterval(() => this.refresh(), REFRESH_MS);
  }

  async onClose() {
    if (this.timer) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  async refresh() {
    if (this.loading) return;
    this.loading = true;
    try {
      const res = await requestUrl({ url: PANEL_BASE + "/api/overview", method: "GET" });
      this.data = res.json;
      this.error = null;
    } catch (e) {
      this.data = null;
      this.error = "连接不到面板服务（" + PANEL_BASE + "）";
      this.tryStartServer();
    } finally {
      this.loading = false;
      this.render();
    }
  }

  tryStartServer() {
    if (this.starting) return;
    this.starting = true;
    try {
      const { spawn } = require("child_process");
      const path = require("path");
      const python = path.join(PROJECT_ROOT, ".venv", "Scripts", "python.exe");
      const server = path.join(PROJECT_ROOT, "src", "plugin-panel", "server.py");
      const child = spawn(python, [server], {
        detached: true,
        stdio: "ignore",
        cwd: PROJECT_ROOT,
      });
      child.unref();
    } catch (e) {
      // Fall through: the error box already tells the user how to start it manually.
    }
    window.setTimeout(() => {
      this.starting = false;
      this.refresh();
    }, 2500);
  }

  render() {
    const el = this.contentEl;
    el.empty();
    el.addClass("sl-root");

    // Header
    const head = el.createDiv({ cls: "sl-head" });
    head.createSpan({ text: "Study Loop", cls: "sl-title" });
    const status = head.createSpan({ cls: "sl-status" });
    status.createSpan({ cls: "sl-dot " + (this.error ? "off" : "on") });
    status.createSpan({ text: this.error ? "离线" : "在线" });
    const refreshBtn = head.createEl("button", { text: "刷新", cls: "sl-btn sl-refresh" });
    refreshBtn.onclick = () => this.refresh();

    if (this.error) {
      const box = el.createDiv({ cls: "sl-error" });
      box.createEl("div", { text: this.error });
      box.createEl("div", {
        text: "启动方式：双击项目里的「启动插件市场.bat」，或运行 .venv/Scripts/python.exe src/plugin-panel/server.py",
        cls: "sl-hint",
      });
      return;
    }

    const data = this.data || {};
    const plugins = data.plugins || [];
    const dueCards = data.due_cards || [];
    const noteDir = data.note_dir || "20_Notes";

    // Stats
    const stats = el.createDiv({ cls: "sl-stats" });
    const stat = (label, value) => {
      const s = stats.createDiv({ cls: "sl-stat" });
      s.createEl("div", { text: label, cls: "sl-k" });
      s.createEl("div", { text: String(value), cls: "sl-v" });
    };
    stat("插件", plugins.length + " / " + plugins.filter((p) => p.enabled).length + " 开");
    stat("工具", plugins.reduce((n, p) => n + (p.tools || []).length, 0));
    stat("到期", dueCards.length);

    // Due cards
    el.createEl("div", { text: "今日到期", cls: "sl-section" });
    if (!dueCards.length) {
      el.createDiv({ text: "今天没有要复习的卡。", cls: "sl-empty" });
    } else {
      const list = el.createDiv({ cls: "sl-list" });
      for (const c of dueCards) {
        const row = list.createDiv({ cls: "sl-card-row" });
        const info = row.createDiv({ cls: "sl-card-info" });
        info.createEl("div", { text: c.title || c.id, cls: "sl-card-id" });
        if (c.proposition) info.createEl("div", { text: c.proposition, cls: "sl-card-prop" });
        if (c.question) info.createEl("div", { text: "？" + c.question, cls: "sl-card-q" });
        info.createEl("div", {
          text: (c.due || "") + (c.overdue_days ? " · 逾期 " + c.overdue_days + " 天" : ""),
          cls: "sl-card-meta",
        });
        info.onclick = () => this.openNote(noteDir, c.id);
        const btns = row.createDiv({ cls: "sl-review" });
        const pass = btns.createEl("button", { text: "✓ 答对", cls: "sl-mini sl-pass" });
        pass.onclick = (e) => {
          e.stopPropagation();
          this.review(c.id, "pass");
        };
        const retry = btns.createEl("button", { text: "✗ 答错", cls: "sl-mini sl-retry" });
        retry.onclick = (e) => {
          e.stopPropagation();
          this.review(c.id, "retry");
        };
        const quiz = btns.createEl("button", { text: "自测", cls: "sl-mini" });
        quiz.onclick = (e) => {
          e.stopPropagation();
          this.toggleQuiz(c, row);
        };
      }
    }

    // Plugins
    el.createEl("div", { text: "插件", cls: "sl-section" });
    const pcards = el.createDiv({ cls: "sl-plugins" });
    for (const p of plugins) {
      const card = pcards.createDiv({ cls: "sl-plugin" + (p.enabled ? "" : " off") });
      const line = card.createDiv({ cls: "sl-plugin-head" });
      line.createSpan({ text: p.name, cls: "sl-plugin-name" });
      line.createSpan({ text: "v" + p.version, cls: "sl-badge" });
      line.createSpan({
        text: p.enabled ? "已启用" : "已禁用",
        cls: "sl-badge " + (p.enabled ? "on" : "off"),
      });
      card.createEl("div", { text: p.description || "", cls: "sl-plugin-desc" });
      const tools = card.createDiv({ cls: "sl-tools" });
      for (const t of p.tools || []) tools.createSpan({ text: t.id, cls: "sl-tool" });
      const actions = card.createDiv({ cls: "sl-actions" });
      const toggle = actions.createEl("button", {
        text: p.enabled ? "禁用" : "启用",
        cls: "sl-btn",
      });
      toggle.onclick = () => this.toggle(p);
    }

    // Footer
    const foot = el.createDiv({ cls: "sl-foot" });
    const dt = foot.createEl("button", { text: "打开 DeepTutor", cls: "sl-btn" });
    dt.onclick = () => window.open(DEEP_TUTOR, "_blank");
    const panel = foot.createEl("button", { text: "完整面板", cls: "sl-btn" });
    panel.onclick = () => window.open(PANEL_BASE, "_blank");
  }

  openNote(noteDir, cardId) {
    const path = noteDir + "/" + cardId + ".md";
    const file = this.app.vault.getAbstractFileByPath(path);
    if (file) {
      this.app.workspace.openLinkText(path, "", false);
    } else {
      new Notice("找不到笔记：" + path);
    }
  }

  async review(cardId, grade) {
    try {
      const res = await requestUrl({
        url: PANEL_BASE + "/api/review",
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ card_id: cardId, grade }),
      });
      const data = res.json || {};
      if (data.ok) {
        const result = data.result || {};
        new Notice(
          (grade === "pass" ? "答对，" : "答错，") + "下次复习：" + (result.due || "?")
        );
        await this.refresh();
      } else {
        new Notice("记录失败：" + (data.error || "未知错误"));
      }
    } catch (e) {
      new Notice("记录失败：" + e.message);
    }
  }

  toggleQuiz(card, row) {
    const next = row.nextElementSibling;
    if (next && next.classList && next.classList.contains("sl-quiz")) {
      next.remove();
      return;
    }
    const box = document.createElement("div");
    box.className = "sl-quiz";

    const q = document.createElement("div");
    q.className = "sl-quiz-q";
    q.textContent = card.question || "（这张卡没有自测题）";
    box.appendChild(q);

    const input = document.createElement("textarea");
    input.className = "sl-quiz-input";
    input.placeholder = "用自己的话回答，越具体越好…";
    box.appendChild(input);

    const actions = document.createElement("div");
    actions.className = "sl-quiz-actions";
    const submit = document.createElement("button");
    submit.className = "sl-mini";
    submit.textContent = "提交评分";
    actions.appendChild(submit);
    box.appendChild(actions);

    const result = document.createElement("div");
    result.className = "sl-quiz-result";
    box.appendChild(result);

    submit.onclick = async () => {
      const answer = input.value.trim();
      if (!answer) {
        new Notice("先写点什么再提交");
        return;
      }
      submit.disabled = true;
      result.textContent = "评分中…";
      try {
        const res = await requestUrl({
          url: PANEL_BASE + "/api/grade",
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ card_id: card.id, question: card.question, answer }),
        });
        const data = res.json || {};
        if (!data.ok) {
          result.textContent = "失败：" + (data.error || "未知错误");
        } else {
          const r = data.result || {};
          result.textContent = "";
          const score = document.createElement("div");
          score.className = "sl-quiz-score";
          score.textContent = "得分 " + r.score + " · " + r.verdict;
          result.appendChild(score);
          if (r.hits && r.hits.length) {
            const hit = document.createElement("div");
            hit.className = "sl-quiz-hit";
            hit.textContent = "命中：" + r.hits.join("；");
            result.appendChild(hit);
          }
          if (r.misses && r.misses.length) {
            const miss = document.createElement("div");
            miss.className = "sl-quiz-miss";
            miss.textContent = "遗漏：" + r.misses.join("；");
            result.appendChild(miss);
          }
          if (r.feedback) {
            const fb = document.createElement("div");
            fb.className = "sl-quiz-fb";
            fb.textContent = r.feedback;
            result.appendChild(fb);
          }
          new Notice("得分 " + r.score + " · " + r.verdict);
          window.setTimeout(() => this.refresh(), 5000);
        }
      } catch (e) {
        result.textContent = "失败：" + e.message;
      } finally {
        submit.disabled = false;
      }
    };

    row.after(box);
  }

  async toggle(p) {
    try {
      await requestUrl({
        url: PANEL_BASE + "/api/action",
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: p.enabled ? "disable" : "enable", id: p.id }),
      });
      new Notice((p.enabled ? "已禁用 " : "已启用 ") + p.id);
      await this.refresh();
    } catch (e) {
      new Notice("操作失败：" + e.message);
    }
  }
}

class StudyLoopPlugin extends Plugin {
  async onload() {
    this.registerView(VIEW_TYPE, (leaf) => new StudyLoopView(leaf));
    this.addRibbonIcon("graduation-cap", "Study Loop 面板", () => this.activateView());
    this.addCommand({
      id: "open-study-loop-panel",
      name: "打开 Study Loop 面板",
      callback: () => this.activateView(),
    });
  }

  async activateView() {
    const { workspace } = this.app;
    let leaf = workspace.getLeavesOfType(VIEW_TYPE)[0];
    if (!leaf) {
      leaf = workspace.getRightLeaf(false);
      await leaf.setViewState({ type: VIEW_TYPE, active: true });
    }
    workspace.revealLeaf(leaf);
  }

  onunload() {}
}

module.exports = StudyLoopPlugin;
