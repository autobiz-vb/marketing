/* ============================================================
   ЛОГИКА ПРИЛОЖЕНИЯ
   Хранилище вынесено в объект Store — при подключении бэкенда
   достаточно заменить его реализацию, остальной код не меняется.
   ============================================================ */

/* ---------- Хранилище прогресса ---------- */
const Store = {
  key: "vkads-course-v1",
  cache: null,

  load() {
    if (this.cache) return this.cache;
    try { this.cache = JSON.parse(localStorage.getItem(this.key)) || {}; }
    catch (e) { this.cache = {}; }
    if (!this.cache.modules) this.cache.modules = {};
    if (!this.cache.checks) this.cache.checks = {};
    return this.cache;
  },
  save() {
    try { localStorage.setItem(this.key, JSON.stringify(this.cache)); } catch (e) {}
    // Точка расширения: здесь же можно отправлять прогресс на сервер.
    // if (window.Backend) Backend.sync(this.cache);
  },
  getModule(id) { return this.load().modules[id] || null; },
  setModule(id, data) { this.load().modules[id] = data; this.save(); },
  getCheck(k) { return !!this.load().checks[k]; },
  toggleCheck(k) { const d = this.load(); d.checks[k] = !d.checks[k]; this.save(); return d.checks[k]; },
  reset() { this.cache = { modules: {}, checks: {} }; this.save(); }
};

/* ---------- Утилиты ---------- */
const $ = (s, r) => (r || document).querySelector(s);
const el = (t, c, h) => { const n = document.createElement(t); if (c) n.className = c; if (h != null) n.innerHTML = h; return n; };
const eq = (a, b) => a.length === b.length && a.every(x => b.includes(x));
const plural = (n, f) => { const c = n % 100, d = n % 10; return f[(c > 4 && c < 21) || d === 0 || d > 4 ? 2 : d === 1 ? 0 : 1]; };

const app = $("#app");
let state = { view: "home", mod: 0, qi: 0, answers: [], picked: [], checked: false };

/* ---------- Прогресс ---------- */
function overall() {
  let done = 0, sum = 0;
  COURSE.modules.forEach(m => {
    const r = Store.getModule(m.id);
    if (r) { done++; sum += r.score; }
  });
  return { done, total: COURSE.modules.length, avg: done ? Math.round(sum / done) : 0 };
}
function setBar() {
  const o = overall();
  $("#pbar > i").style.width = (o.done / o.total * 100) + "%";
}

/* ---------- Рендер блоков контента ---------- */
function renderBlocks(blocks, modId) {
  const box = el("div");
  blocks.forEach((b, bi) => {
    if (b.t === "p") box.append(el("p", null, b.v));
    else if (b.t === "h") box.append(el("h3", null, b.v));
    else if (b.t === "list") {
      const ul = el("ul");
      b.items.forEach(i => ul.append(el("li", null, i)));
      box.append(ul);
    }
    else if (b.t === "ol") {
      const ol = el("ol");
      b.items.forEach(i => ol.append(el("li", null, i)));
      box.append(ol);
    }
    else if (b.t === "callout") {
      const names = { fact: "Официально подтверждено", tip: "Практическая рекомендация", warn: "Важно", limit: "Ограничение" };
      const c = el("div", "callout " + b.kind);
      c.append(el("div", "ct", b.title || names[b.kind] || ""));
      c.append(el("div", null, b.v));
      box.append(c);
    }
    else if (b.t === "legend") {
      const g = el("div", "legend");
      [["fact", "Зелёные блоки — официально подтверждённые факты"],
       ["tip", "Бирюзовые — практические рекомендации"],
       ["warn", "Жёлтые — важные предостережения"],
       ["limit", "Красные — ограничения и неподтверждённые возможности"]
      ].forEach(([k, t]) => {
        const d = el("div", null, t);
        d.style.background = `var(--${k === "fact" ? "ok" : k === "tip" ? "tip" : k === "warn" ? "warn" : "err"}-soft)`;
        d.style.borderColor = `var(--${k === "fact" ? "ok" : k === "tip" ? "tip" : k === "warn" ? "warn" : "err"})`;
        g.append(d);
      });
      box.append(g);
    }
    else if (b.t === "table") {
      const wrap = el("div", "tbl-scroll");
      const t = el("table");
      const thead = el("thead"), htr = el("tr");
      b.head.forEach(h => htr.append(el("th", null, h)));
      thead.append(htr); t.append(thead);
      const tb = el("tbody");
      b.rows.forEach(r => {
        const tr = el("tr");
        r.forEach((c, i) => { const td = el("td", null, c); td.dataset.h = b.head[i] || ""; tr.append(td); });
        tb.append(tr);
      });
      t.append(tb); wrap.append(t); box.append(wrap);
    }
    else if (b.t === "check") {
      const ul = el("ul", "check");
      b.items.forEach((it, i) => {
        const key = modId + "-" + bi + "-" + i;
        const li = el("li", Store.getCheck(key) ? "on" : "");
        li.append(el("span", "bx", "✓"));
        li.append(el("span", null, it));
        li.onclick = () => li.classList.toggle("on", Store.toggleCheck(key));
        ul.append(li);
      });
      box.append(ul);
    }
  });
  return box;
}

/* ============================================================
   ЭКРАН: ГЛАВНАЯ
   ============================================================ */
function viewHome() {
  app.innerHTML = "";
  const o = overall();

  const hero = el("div", "card hero fade");
  hero.append(el("h2", null, COURSE.title));
  hero.append(el("p", null, COURSE.subtitle));
  hero.append(el("div", "meta", COURSE.meta));
  app.append(hero);

  const inst = el("div", "install", "<span>Установите курс на телефон — откроется как приложение, без браузерной строки.</span>");
  const ib = el("button", null, "Установить");
  ib.onclick = doInstall; inst.append(ib);
  inst.id = "install"; app.append(inst);
  maybeShowInstall();

  const stats = el("div", "stats");
  stats.append(el("div", "stat", `<b>${o.done}/${o.total}</b><span>модулей пройдено</span>`));
  stats.append(el("div", "stat", `<b>${o.done ? o.avg + "%" : "—"}</b><span>средний результат</span>`));
  app.append(stats);

  COURSE.modules.forEach((m, i) => {
    const r = Store.getModule(m.id);
    const d = el("div", "mod" + (r ? " done" : ""));
    d.append(el("div", "mod-n", r ? "✓" : String(i + 1)));
    const b = el("div", "mod-b");
    b.append(el("h3", null, m.title));
    b.append(el("p", null, m.lead));
    const tags = el("div", "mod-tags");
    tags.append(el("span", "tag", `${m.minutes} мин`));
    tags.append(el("span", "tag", `${m.quiz.length} ${plural(m.quiz.length, ["вопрос", "вопроса", "вопросов"])}`));
    if (r) tags.append(el("span", "tag score" + (r.score < COURSE.passScore ? " low" : ""), r.score + "%"));
    b.append(tags);
    d.append(b);
    d.onclick = () => go("lesson", i);
    app.append(d);
  });

  const src = el("button", "btn ghost sm", "Список источников");
  src.onclick = () => go("sources");
  app.append(src);

  if (o.done) {
    const rs = el("button", "btn ghost sm", "Сбросить прогресс");
    rs.onclick = () => { if (confirm("Удалить весь прогресс и результаты тестов?")) { Store.reset(); go("home"); } };
    app.append(rs);
  }

  app.append(el("div", "foot", COURSE.intro));
  setBar();
}

/* ============================================================
   ЭКРАН: УРОК
   ============================================================ */
function viewLesson() {
  const m = COURSE.modules[state.mod];
  app.innerHTML = "";
  const c = el("div", "card lesson fade");
  c.append(el("div", "qn", `Модуль ${state.mod + 1} из ${COURSE.modules.length}`));
  c.append(el("h2", null, m.title));
  c.append(el("p", "lead", m.lead));
  c.append(renderBlocks(m.blocks, m.id));
  app.append(c);

  const b = el("button", "btn", `Перейти к тесту · ${m.quiz.length} ${plural(m.quiz.length, ["вопрос", "вопроса", "вопросов"])}`);
  b.onclick = () => { state.qi = 0; state.answers = []; state.picked = []; state.checked = false; go("quiz", state.mod); };
  app.append(b);
  window.scrollTo(0, 0);
}

/* ============================================================
   ЭКРАН: ТЕСТ
   ============================================================ */
function viewQuiz() {
  const m = COURSE.modules[state.mod];
  const q = m.quiz[state.qi];
  const multi = q.type === "multi";
  const isTF = q.type === "tf";
  const opts = isTF ? ["Верно", "Неверно"] : q.options;
  const correct = isTF ? [q.answer ? 0 : 1] : q.correct;

  app.innerHTML = "";
  const c = el("div", "card fade");

  const head = el("div", "quiz-head");
  head.append(el("span", "qn", `ВОПРОС ${state.qi + 1} / ${m.quiz.length}`));
  const labels = { multi: "неск. ответов", tf: "верно / неверно", single: "один ответ" };
  head.append(el("span", "qtype", q.scenario ? "кейс" : labels[q.type]));
  c.append(head);

  if (q.scenario) c.append(el("div", "scenario", q.scenario));
  c.append(el("div", "qtext", q.q));
  if (multi) c.append(el("div", "qhint", "Верных ответов может быть несколько"));

  const box = el("div", "opts");
  opts.forEach((text, i) => {
    const o = el("div", "opt " + (multi ? "checkbox" : "radio"));
    o.append(el("span", "mk", multi ? "✓" : "●"));
    o.append(el("span", null, text));
    if (state.picked.includes(i)) o.classList.add("sel");

    if (state.checked) {
      o.classList.add("locked");
      const isC = correct.includes(i), isP = state.picked.includes(i);
      if (isC && isP) o.classList.add("correct");
      else if (!isC && isP) o.classList.add("wrong");
      else if (isC && !isP) o.classList.add("miss");
    } else {
      o.onclick = () => {
        if (multi) {
          const k = state.picked.indexOf(i);
          k === -1 ? state.picked.push(i) : state.picked.splice(k, 1);
        } else {
          state.picked = [i];
        }
        render();
      };
    }
    box.append(o);
  });
  c.append(box);

  if (state.checked) {
    const ok = eq(state.picked, correct);
    const v = el("div", "verdict " + (ok ? "good" : "bad"));
    v.append(el("div", "vt", ok ? "Верно" : "Неверно"));
    v.append(el("div", null, q.why));
    c.append(v);
  }
  app.append(c);

  if (!state.checked) {
    const b = el("button", "btn", "Проверить");
    b.disabled = state.picked.length === 0;
    b.onclick = () => {
      state.checked = true;
      state.answers[state.qi] = { picked: state.picked.slice(), ok: eq(state.picked, correct) };
      render();
    };
    app.append(b);
  } else {
    const last = state.qi === m.quiz.length - 1;
    const b = el("button", "btn", last ? "Показать результат" : "Следующий вопрос");
    b.onclick = () => {
      if (last) { finish(); }
      else { state.qi++; state.picked = []; state.checked = false; render(); window.scrollTo(0, 0); }
    };
    app.append(b);
  }
  window.scrollTo(0, 0);
}

function finish() {
  const m = COURSE.modules[state.mod];
  const right = state.answers.filter(a => a && a.ok).length;
  const score = Math.round(right / m.quiz.length * 100);
  const prev = Store.getModule(m.id);
  Store.setModule(m.id, {
    score: prev && prev.score > score ? prev.score : score,
    lastScore: score,
    right, total: m.quiz.length,
    date: new Date().toISOString()
  });
  go("result", state.mod);
}

/* ============================================================
   ЭКРАН: РЕЗУЛЬТАТ
   ============================================================ */
function viewResult() {
  const m = COURSE.modules[state.mod];
  const right = state.answers.filter(a => a && a.ok).length;
  const score = Math.round(right / m.quiz.length * 100);
  const pass = score >= COURSE.passScore;
  const col = pass ? "var(--ok)" : "var(--warn)";

  app.innerHTML = "";
  const c = el("div", "card result fade");
  const R = 58, L = 2 * Math.PI * R;
  c.append(el("div", "ring", `
    <svg width="132" height="132">
      <circle cx="66" cy="66" r="${R}" stroke="var(--border)" stroke-width="11" fill="none"/>
      <circle cx="66" cy="66" r="${R}" stroke="${col}" stroke-width="11" fill="none"
        stroke-linecap="round" stroke-dasharray="${L}" stroke-dashoffset="${L * (1 - score / 100)}"/>
    </svg>
    <div class="val" style="color:${col}">${score}%</div>`));
  c.append(el("h2", null, pass ? "Модуль пройден" : "Стоит повторить"));
  c.append(el("p", null, `${right} из ${m.quiz.length} ${plural(m.quiz.length, ["вопроса", "вопросов", "вопросов"])} — «${m.title}»`));
  c.append(el("p", null, pass ? "Материал усвоен. Разберите пояснения к ошибкам и переходите дальше."
                              : `Порог — ${COURSE.passScore}%. Вернитесь к теории: ниже отмечено, где были ошибки.`));

  const rev = el("div", "rev");
  rev.append(el("h3", null, "Разбор ответов"));
  m.quiz.forEach((q, i) => {
    const a = state.answers[i];
    const ok = a && a.ok;
    const it = el("div", "rev-item " + (ok ? "ok" : "no"));
    it.append(el("span", "ic", ok ? "✓" : "✕"));
    it.append(el("span", null, `<b>${i + 1}.</b> ${q.q}` + (ok ? "" : `<br><span style="color:var(--text-dim)">${q.why}</span>`)));
    rev.append(it);
  });
  c.append(rev);
  app.append(c);

  const row = el("div", "btn-row");
  const again = el("button", "btn ghost", "Пройти заново");
  again.onclick = () => { state.qi = 0; state.answers = []; state.picked = []; state.checked = false; go("quiz", state.mod); };
  row.append(again);

  const next = el("button", "btn", state.mod < COURSE.modules.length - 1 ? "Следующий модуль" : "К списку модулей");
  next.onclick = () => state.mod < COURSE.modules.length - 1 ? go("lesson", state.mod + 1) : go("home");
  row.append(next);
  app.append(row);

  const home = el("button", "btn ghost sm", "К списку модулей");
  home.onclick = () => go("home");
  app.append(home);
  setBar();
  window.scrollTo(0, 0);
}

/* ============================================================
   ЭКРАН: ИСТОЧНИКИ
   ============================================================ */
function viewSources() {
  app.innerHTML = "";
  const c = el("div", "card lesson src fade");
  c.append(el("h2", null, COURSE.sources.title));
  c.append(el("p", "lead", "Основные материалы, на которые опиралось исследование."));
  COURSE.sources.groups.forEach(g => {
    c.append(el("h3", null, g.name));
    const ul = el("ul");
    g.items.forEach(i => ul.append(el("li", null, i)));
    c.append(ul);
  });
  app.append(c);
  const b = el("button", "btn ghost", "Назад");
  b.onclick = () => go("home");
  app.append(b);
  window.scrollTo(0, 0);
}

/* ============================================================
   РОУТЕР
   ============================================================ */
function render() {
  const views = { home: viewHome, lesson: viewLesson, quiz: viewQuiz, result: viewResult, sources: viewSources };
  (views[state.view] || viewHome)();
  $("#back").style.visibility = state.view === "home" ? "hidden" : "visible";
  const m = COURSE.modules[state.mod];
  $("#ttl").innerHTML = state.view === "home"
    ? `VK Реклама 2026 <span class="sub">Интерактивный курс</span>`
    : state.view === "sources" ? "Источники"
    : `${m.title} <span class="sub">Модуль ${state.mod + 1} из ${COURSE.modules.length}</span>`;
}

function go(view, mod) {
  state.view = view;
  if (mod != null) state.mod = mod;
  history.pushState({ view, mod: state.mod }, "");
  render();
}

function back() {
  if (state.view === "quiz" || state.view === "result") go("lesson", state.mod);
  else go("home");
}

window.addEventListener("popstate", e => {
  if (e.state) { state.view = e.state.view; state.mod = e.state.mod; render(); }
  else { state.view = "home"; render(); }
});

/* ---------- Установка PWA ---------- */
let deferredPrompt = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferredPrompt = e; maybeShowInstall(); });
function maybeShowInstall() {
  const n = $("#install");
  if (n && deferredPrompt && !window.matchMedia("(display-mode: standalone)").matches) n.classList.add("show");
}
function doInstall() {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  deferredPrompt.userChoice.then(() => { deferredPrompt = null; const n = $("#install"); if (n) n.classList.remove("show"); });
}

/* ---------- Старт ---------- */
$("#back").onclick = back;
history.replaceState({ view: "home", mod: 0 }, "");
render();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}
