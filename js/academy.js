import { tile, glyph } from "./icons.js";
/* CodeShield Academy — "Vulnerability Hunt" game + one lesson per rule.
   Every challenge is assembled from the labelled test cases and then checked by the
   real engine, so the "right answer" is exactly what CodeShield itself detects. */
import { RULES } from "./rules.js";
import { CASES } from "./benchmark.js";
import { scanCode } from "./engine.js";
import { videosHTML, initVideos } from "./videos.js";
import { pilotHTML, initPilot } from "./pilot.js";
import { progress, track, levelOf, BADGES, DAILY_GOAL } from "./progress.js";

const FILLERS = {
  python:[
    "import logging", "from flask import Flask, jsonify", "app = Flask(__name__)", "def get_profile(user_id):",
    "user = db.session.get(User, user_id)", "return jsonify(user.to_dict())", "items = [x for x in data if x.active]",
    "total = sum(item.price for item in cart)", "logger.info(\"request handled\")", "@app.route(\"/health\")",
    "if not user:", "abort(404)", "page_size = 20", "orders = Order.query.filter_by(owner=current_user.id).all()"
  ],
  javascript:[
    "const express = require(\"express\");", "const router = express.Router();", "const items = await Item.find({ active: true });",
    "res.json({ ok: true });", "const total = cart.reduce((s, i) => s + i.price, 0);", "if (!user) return res.status(404).end();",
    "logger.info(\"request handled\");", "const port = process.env.PORT || 3000;", "app.listen(port);",
    "const fullName = `${user.first} ${user.last}`;", "router.get(\"/health\", (req, res) => res.send(\"ok\"));", "module.exports = router;"
  ],
  php:[
    "require_once 'config.php';", "$items = getActiveItems();", "$total = array_sum($prices);", "if (!$user) { http_response_code(404); exit; }",
    "error_log('request handled');", "$title = 'Dashboard';", "foreach ($items as $item) { render_item($item); }", "$pageSize = 20;"
  ],
  ruby:[ "require 'json'", "class SessionsController < ApplicationController", "def show", "end", "render json: { ok: true }", "@page = 1" ],
  shell:[ "set -euo pipefail", "echo \"Deploying...\"", "cd /srv/app", "git pull --ff-only", "npm ci", "systemctl restart app" ]
};

const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const pick = (a, n) => shuffle(a).slice(0, n);

/* build one verified challenge from a vulnerable test case */
function makeChallenge(c, size){
  const block = c.code.split("\n");
  for (let attempt = 0; attempt < 6; attempt++){
    const fill = pick(FILLERS[c.lang] || FILLERS.python, Math.max(0, size - block.length));
    const at = Math.floor(Math.random() * (fill.length + 1));
    const lines = [...fill.slice(0, at), ...block, ...fill.slice(at)];
    const res = scanCode(lines.join("\n"), c.lang);
    if (res.findings.length === 1 && res.findings[0].ruleId === c.rule){
      return { lines, answer:res.findings[0].line, rule:c.rule, lang:c.lang, flow:!!res.findings[0].flow, finding:res.findings[0] };
    }
  }
  return null;
}

export const LEVELS_GAME = {
  easy:  { en:"Beginner",     ar:"مبتدئ",  size:4, flow:false, mult:1,   time:45 },
  medium:{ en:"Intermediate", ar:"متوسط",  size:6, flow:false, mult:1.5, time:40 },
  hard:  { en:"Advanced",     ar:"محترف",  size:7, flow:true,  mult:2,   time:35 }
};

export function buildRound(level, n = 10){
  const L = LEVELS_GAME[level];
  const pos = CASES.filter(c => c.vuln);
  let pool = L.flow ? [...shuffle(pos.filter(c => c.flow)), ...shuffle(pos.filter(c => !c.flow))] : shuffle(pos.filter(c => !c.flow));
  const out = [], seenRules = {};
  for (const c of pool){
    if (out.length >= n) break;
    if ((seenRules[c.rule] || 0) >= 2) continue;          // variety: max 2 per rule
    const ch = makeChallenge(c, L.size);
    if (ch){ out.push(ch); seenRules[c.rule] = (seenRules[c.rule] || 0) + 1; }
  }
  return L.flow ? shuffle(out) : out;
}

function options(rule){
  const others = pick(RULES.filter(r => r.id !== rule).map(r => r.id), 3);
  return shuffle([rule, ...others]);
}

/* ---------------------------------------------------------------- UI */
export function initAcademy(ui){
  const { $, T, esc, toast } = ui;
  let tab = "videos";
  let game = null;          // { level, qs, i, phase, picked, opts, chosen, score, xp, timer, left }
  let lessonOpen = null, lessonQuiz = null;

  const ruleName = id => { const r = RULES.find(x => x.id === id); return T(r.en, r.ar); };

  function greeting(){
    const h = new Date().getHours();
    const g = h < 12 ? T("Good morning", "صباح الخير") : h < 18 ? T("Good afternoon", "مساء الخير") : T("Good evening", "مساء النور");
    const n = progress().name;
    return `${g}${n ? (state_lang() === "ar" ? "، " : ", ") + esc(n) : ""}`;
  }
  const state_lang = () => document.documentElement.lang;

  function renderHeader(){
    const P = progress(), L = levelOf(P.xp);
    const goal = Math.min(1, P.dayXp / DAILY_GOAL);
    const week = [...Array(7)].map((_, k) => { const d = new Date(); d.setDate(d.getDate() - (6 - k)); const key = d.toLocaleDateString("en-CA");
      return { on:(P.history[key] || 0) > 0, label:d.toLocaleDateString(state_lang() === "ar" ? "ar-SA" : "en-GB", { weekday:"narrow" }) }; });
    const done = Object.keys(P.lessons).length, next = RULES.find(r => !P.lessons[r.id]);
    $("acadHeader").innerHTML = `
      <div class="acad-top">
        <div class="card acad-next">
          <div class="an-label">${done ? T("Continue learning", "كمّل من حيث وقفت") : T("Start here", "ابدأ من هنا")}</div>
          ${next ? `<h3>${esc(T(next.en, next.ar))}</h3>
          <p class="note">${T(`Lesson ${done + 1} of ${RULES.length} · about 3 minutes · +20 XP`, `الدرس ${(done + 1).toLocaleString("ar-SA")} من ${RULES.length.toLocaleString("ar-SA")} · تقريبًا ٣ دقايق · ‎+٢٠ نقطة`)}</p>
          <div class="an-bar"><span style="width:${Math.round(done / RULES.length * 100)}%"></span></div>
          <div class="an-cta"><button class="btn primary" data-ac="open" data-rule="${next.id}">${done ? T("Continue lesson →", "كمّل الدرس ←") : T("Start the first lesson →", "ابدأ أول درس ←")}</button><button class="btn outline" data-actab="hunt">${T("Practise: Vulnerability Hunt", "تدرّب: صيد الثغرات")}</button></div>`
          : `<h3>${T("You finished every lesson", "خلّصت كل الدروس")}</h3><p class="note">${T("Keep your streak with a hunt round.", "حافظ على تواصلك بجولة صيد.")}</p><div class="an-cta"><button class="btn primary" data-actab="hunt">${T("Play a round →", "العب جولة ←")}</button></div>`}
        </div>
        <div class="card acad-me">
          <div class="am-head"><span class="profile-level">${L.ic}</span><div><b>${greeting()}</b><div class="note">${T(L.en, L.ar)} · <span class="ltr">${P.xp} XP</span></div></div>
            <button class="btn sm ghost-btn" data-ac="name">${P.name ? T("Edit name", "تعديل الاسم") : T("Add your name", "أضف اسمك")}</button></div>
          <div class="xpbar"><span style="width:${Math.round(L.pct * 100)}%"></span></div>
          ${L.next ? `<div class="note am-next">${T(`${L.next.xp - P.xp} XP to ${L.next.en}`, `باقي ${L.next.xp - P.xp} نقطة لـ${L.next.ar}`)}</div>` : ""}
          <div class="am-stats">
            <div title="${T("day streak", "أيام متواصلة")}"><b>${P.streak}</b><small>${T("day streak", "أيام متواصلة")}</small></div>
            <div><b>${P.dayXp}/${DAILY_GOAL}</b><small>${T("today's goal", "هدف اليوم")}</small></div>
            <div><b>${Object.keys(P.badges).length}/${BADGES.length}</b><small>${T("badges", "الشارات")}</small></div>
          </div>
        </div>
      </div>`;
    const cnt = { lessons:`${done}/${RULES.length}`, badges:`${Object.keys(P.badges).length}/${BADGES.length}` };
    document.querySelectorAll("[data-actab]").forEach(b => { const c = b.querySelector(".tab-n"); if (c && cnt[b.dataset.actab]) c.textContent = cnt[b.dataset.actab]; });
    document.querySelectorAll("[data-actab]").forEach(b => b.classList.toggle("active", b.dataset.actab === tab));
  }

  /* ---------- game ---------- */
  function startRound(level){
    const qs = buildRound(level);
    game = { level, qs, i:0, phase:"line", picked:null, chosen:null, opts:options(qs[0].rule), score:0, lineOk:0, xp:0, left:LEVELS_GAME[level].time, streak:0, best:0, bonus:0 };
    startTimer(); renderBody();
  }
  function startTimer(){
    clearInterval(game && game.timer);
    if (!game) return;
    game.left = LEVELS_GAME[game.level].time;
    game.timer = setInterval(() => {
      if (!game || game.phase === "result") return clearInterval(game && game.timer);
      game.left--;
      const bar = document.getElementById("huntTime");
      if (bar){ bar.style.width = (game.left / LEVELS_GAME[game.level].time * 100) + "%"; bar.classList.toggle("low", game.left <= 10); }
      if (game.left <= 0){ clearInterval(game.timer); finishQuestion(true); }
    }, 1000);
  }
  function finishQuestion(timeout){
    const q = game.qs[game.i], L = LEVELS_GAME[game.level];
    const lineOk = game.picked === q.answer, typeOk = game.chosen === q.rule;
    // streak: consecutive fully-correct answers multiply XP (×1.5 from 3 in a row, ×2 from 5)
    if (lineOk && typeOk) game.streak++; else game.streak = 0;
    game.best = Math.max(game.best, game.streak);
    const combo = game.streak >= 5 ? 2 : game.streak >= 3 ? 1.5 : 1;
    const speed = lineOk && typeOk && !timeout ? Math.round(game.left / L.time * 4) : 0;   // up to +4 for a fast answer
    const gained = Math.round(((lineOk ? 5 : 0) + (typeOk ? 5 : 0) + speed) * L.mult * combo);
    game.phase = "result"; game.timeout = !!timeout; game.lastGain = gained; game.lastCombo = combo; game.lastSpeed = speed;
    if (lineOk) game.lineOk++;
    if (lineOk && typeOk) game.score++;
    game.xp += gained;
    sfx(lineOk && typeOk);
    clearInterval(game.timer);
    track("hunt", { correct:lineOk && typeOk, rule:q.rule, flow:q.flow, xp:gained });
    renderBody();
  }
  function next(){
    game.i++;
    if (game.i >= game.qs.length){
      game.phase = "done";
      game.rank = saveScore({ xp:game.xp, score:game.score, total:game.qs.length, level:game.level, best:game.best });
      const res = track("round", { perfect:game.score === game.qs.length });
      game.newBadges = res && res.newBadges || [];
      const LG = LEVELS_GAME[game.level];   // booth mode listens for this to offer the hall of fame
      window.dispatchEvent(new CustomEvent("codeshield:round", { detail:{ score:game.score, total:game.qs.length, xp:game.xp, level:game.level, levelEn:LG.en, levelAr:LG.ar } }));
    } else {
      game.phase = "line"; game.picked = null; game.chosen = null; game.opts = options(game.qs[game.i].rule); startTimer();
    }
    renderBody();
  }

  /* ---------- sound + champions board (local to this browser) ---------- */
  let actx = null;
  function sfx(ok){
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const notes = ok ? [660, 880] : [220, 165];
      notes.forEach((f, k) => { const o = actx.createOscillator(), g = actx.createGain(); o.type = ok ? "triangle" : "sawtooth";
        o.frequency.value = f; g.gain.setValueAtTime(.08, actx.currentTime + k * .12); g.gain.exponentialRampToValueAtTime(.0001, actx.currentTime + k * .12 + .18);
        o.connect(g); g.connect(actx.destination); o.start(actx.currentTime + k * .12); o.stop(actx.currentTime + k * .12 + .2); });
    } catch (e) {}
  }
  const BOARD_KEY = "codeshield-champions";
  const loadBoard = () => { try { return JSON.parse(localStorage.getItem(BOARD_KEY)) || []; } catch (e) { return []; } };
  function saveScore(s){
    const who = (progress && progress().name) || T("Player", "لاعب");
    const row = { ...s, name:who, at:Date.now() };
    const list = [...loadBoard(), row].sort((a, b) => b.xp - a.xp).slice(0, 5);
    try { localStorage.setItem(BOARD_KEY, JSON.stringify(list)); } catch (e) {}
    const i = list.findIndex(r => r.at === row.at);
    return i >= 0 ? i + 1 : null;
  }
  function boardHTML(){
    const list = loadBoard();
    if (!list.length) return "";
    const medal = [tile("medal", "gold"), tile("medal", "silver"), tile("medal", "bronze"), "4", "5"];
    return `<div class="champ"><div class="label">${glyph("trophy")} ${T("Champions board", "لوحة الأبطال")}</div>
      ${list.map((r, k) => `<div class="champ-row"><span class="m">${medal[k]}</span><span class="n">${esc(r.name)}</span><span class="note">${T(LEVELS_GAME[r.level].en, LEVELS_GAME[r.level].ar)} · ${r.score}/${r.total}</span><b class="ltr">${r.xp} XP</b></div>`).join("")}</div>`;
  }

  function huntHTML(){
    if (!game) return `
      <div class="card card-pad hunt-intro">
        <div class="hunt-hero">${tile("target", "red")}</div>
        <h3>${T("Vulnerability Hunt", "صيد الثغرات")}</h3>
        <p class="note">${T("Each round has 10 short code snippets. Tap the vulnerable line, then name the flaw. Every challenge is checked by the CodeShield engine itself.",
          "كل جولة فيها ١٠ مقاطع كود قصيرة. اضغط على السطر المصاب، ثم حدّد نوع الثغرة. كل تحدٍّ يتحقّق منه محرك كودشيلد نفسه.")}</p>
        <div class="levels">${Object.entries(LEVELS_GAME).map(([k, L]) => `
          <button class="card level-card" data-ac="start" data-level="${k}">
            <b>${T(L.en, L.ar)}</b>
            <span class="note">${L.size} ${T("lines", "أسطر")} · ${L.time}${T("s", " ث")}${L.flow ? ` · ${T("data flow", "تدفّق بيانات")}` : ""}</span>
            <span class="chip meta">×${L.mult} XP</span>
          </button>`).join("")}</div>
        <p class="note" style="margin-top:10px">${glyph("flame")} ${T("3 correct in a row = ×1.5 XP, 5 in a row = ×2. Faster answers earn a speed bonus.", "٣ إجابات صحيحة متتالية = ×١٫٥ نقاط، و٥ متتالية = ×٢. والإجابة الأسرع تكسبك نقاط سرعة إضافية.")}</p>
        ${boardHTML()}
      </div>`;
    if (game.phase === "done") return `
      <div class="card card-pad hunt-intro">
        <div class="hunt-hero">${game.score === game.qs.length ? tile("trophy", "gold") : game.score >= 7 ? tile("party", "green") : tile("bolt", "navy")}</div>
        <h3>${T("Round complete", "انتهت الجولة")}</h3>
        <div class="round-stats">
          <div><b>${game.score}/${game.qs.length}</b><span>${T("fully correct", "إجابة كاملة")}</span></div>
          <div><b>${game.lineOk}/${game.qs.length}</b><span>${T("lines found", "سطر صحيح")}</span></div>
          <div><b class="ltr">+${game.xp}</b><span>XP</span></div>
          <div><b>${glyph("flame")} ${game.best}</b><span>${T("best streak", "أطول سلسلة")}</span></div>
        </div>
        ${game.rank ? `<p class="champ-new">${glyph("trophy")} ${T(`You're #${game.rank} on the champions board!`, `دخلت لوحة الأبطال في المركز ${game.rank}!`)}</p>` : ""}
        ${boardHTML()}
        ${game.newBadges.length ? `<p class="note">${T("New badges:", "شارات جديدة:")} ${game.newBadges.map(b => `${b.ic} ${T(b.en, b.ar)}`).join(" · ")}</p>` : ""}
        <div class="row" style="justify-content:center;margin-top:14px">
          <button class="btn primary" data-ac="start" data-level="${game.level}">${T("Play again", "جولة جديدة")}</button>
          <button class="btn" data-ac="quit">${T("Change level", "غيّر المستوى")}</button>
        </div>
      </div>`;
    const q = game.qs[game.i], L = LEVELS_GAME[game.level], res = game.phase === "result";
    const f = q.finding;
    return `
      <div class="card card-pad">
        <div class="hunt-top">
          <span class="chip meta">${T(L.en, L.ar)}</span>
          <span class="note">${T("Question", "سؤال")} ${game.i + 1}/${game.qs.length} · <b class="ltr">${game.xp} XP</b>${game.streak >= 2 ? ` · <b class="streak">${glyph("flame")} ${game.streak}${game.streak >= 5 ? " ×2" : game.streak >= 3 ? " ×1.5" : ""}</b>` : ""}</span>
          <button class="btn sm" data-ac="quit">${T("Quit", "خروج")}</button>
        </div>
        <div class="timebar"><span id="huntTime" style="width:${res ? 0 : game.left / L.time * 100}%"></span></div>
        <p class="hunt-q">${game.phase === "line" ? T("1 · Tap the vulnerable line", "١ · اضغط على السطر المصاب")
          : game.phase === "type" ? T("2 · What kind of flaw is it?", "٢ · ما نوع الثغرة؟") : (game.timeout ? glyph("clock") + " " + T("Time's up", "انتهى الوقت") : "")}</p>
        <div class="hunt-code ltr">${q.lines.map((ln, k) => {
          const n = k + 1;
          const cls = res ? (n === q.answer ? "ok" : n === game.picked ? "bad" : "") : (n === game.picked ? "sel" : "");
          const src = res && q.flow && f.flow && n === f.flow.sourceLine ? " src" : "";
          return `<button class="hl ${cls}${src}" data-ac="line" data-n="${n}" ${game.phase !== "line" ? "tabindex='-1'" : ""}><span class="ln">${n}</span><span class="tx">${esc(ln)}</span></button>`;
        }).join("")}</div>
        ${game.phase === "type" || res ? `<div class="opts">${game.opts.map(id => {
          const cls = res ? (id === q.rule ? "ok" : id === game.chosen ? "bad" : "") : "";
          return `<button class="btn opt ${cls}" data-ac="type" data-rule="${id}" ${res ? "disabled" : ""}>${esc(ruleName(id))}</button>`; }).join("")}</div>` : ""}
        ${res ? `
          <div class="box ${game.picked === q.answer && game.chosen === q.rule ? "fix" : "lab"}" style="margin-top:14px">
            ${game.lastGain ? `<div class="gain">+${game.lastGain} XP${game.lastSpeed ? ` · ${glyph("bolt")} ${T("speed", "سرعة")} +${game.lastSpeed}` : ""}${game.lastCombo > 1 ? ` · ${glyph("flame")} ×${game.lastCombo}` : ""}</div>` : ""}
            <div class="label">${game.picked === q.answer && game.chosen === q.rule ? T("Correct! ", "إجابة صحيحة! ") : T("The answer: ", "الإجابة: ")}${esc(ruleName(q.rule))} — ${T("line", "سطر")} ${q.answer}${q.flow ? ` · ${T(`input enters on line ${f.flow.sourceLine}`, `المدخل يدخل في سطر ${f.flow.sourceLine}`)}` : ""}</div>
            <p>${esc(T(f.why_en, f.why_ar))}</p>
            <p style="margin-top:6px"><b>${T("Fix:", "الإصلاح:")}</b> ${esc(T(f.fix_en, f.fix_ar))}</p>
          </div>
          <div class="row" style="margin-top:12px;justify-content:flex-end"><button class="btn primary" data-ac="next">${game.i + 1 < game.qs.length ? T("Next →", "التالي ←") : T("See results", "النتيجة")}</button></div>` : ""}
      </div>`;
  }

  /* ---------- lessons ---------- */
  function lessonData(id){
    const ex = CASES.find(c => c.rule === id && c.vuln && !c.flow) || CASES.find(c => c.rule === id && c.vuln);
    const safe = CASES.find(c => c.rule === id && !c.vuln);
    let fixed = null;
    if (ex){ const f = scanCode(ex.code, ex.lang).findings.find(x => x.ruleId === id); if (f && f.autoPatch) fixed = ex.code.split("\n").map((l, k) => k + 1 === f.line ? f.patch : l).join("\n"); }
    return { ex, safe, fixed };
  }
  const SEV = { HIGH:["High", "عالية"], MEDIUM:["Medium", "متوسطة"], LOW:["Low", "منخفضة"] };
  const sev = x => T(...(SEV[x] || [x, x]));
  function lessonsHTML(){
    const P = progress();
    if (lessonOpen){
      const r = RULES.find(x => x.id === lessonOpen), d = lessonData(r.id), done = !!P.lessons[r.id];
      if (!lessonQuiz) lessonQuiz = { order:shuffle(["safe", "vuln"]), chosen:null };
      const q = lessonQuiz;
      return `
        <div class="card card-pad lesson">
          <div class="row" style="justify-content:space-between"><button class="btn sm" data-ac="lessons">${T("← All lessons", "→ كل الدروس")}</button>
            <span class="row"><span class="chip ${r.severity.toLowerCase()}">${sev(r.severity)}</span><span class="chip meta">${r.cwe}</span>${done ? `<span class="chip vstate verified">✓ ${T("Completed", "مكتمل")}</span>` : ""}</span></div>
          <h3>${esc(T(r.en, r.ar))}</h3>
          <div class="lesson-sec"><div class="label">${T("What is it?", "ما هي؟")}</div><p>${esc(T(r.why_en, r.why_ar))}</p></div>
          ${d.ex ? `<div class="lesson-sec"><div class="label">${T("Vulnerable example", "مثال مصاب")}</div><div class="finding-code ltr">${esc(d.ex.code)}</div></div>` : ""}
          ${d.fixed ? `<div class="lesson-sec"><div class="label" style="color:var(--success)">${T("After the fix", "بعد الإصلاح")}</div><div class="code ltr" style="border-inline-start:3px solid var(--success)">${esc(d.fixed)}</div></div>` : ""}
          <div class="lesson-sec"><div class="label">${T("How to protect yourself", "كيف تحمي كودك")}</div><p>${esc(T(r.fix_en, r.fix_ar))}</p></div>
          <p class="note ltr">${esc(r.owasp)}</p>
          ${d.safe && d.ex ? `
          <div class="box lab" style="margin-top:14px">
            <div class="label">${T("Quick check: which snippet is SAFE?", "اختبار سريع: أي الكودين آمن؟")}</div>
            <div class="quiz">${q.order.map(k => {
              const c = k === "safe" ? d.safe : d.ex;
              const cls = q.chosen ? (k === "safe" ? "ok" : q.chosen === k ? "bad" : "") : "";
              return `<button class="quiz-opt ${cls}" data-ac="quiz" data-k="${k}" ${q.chosen ? "disabled" : ""}><span class="ltr">${esc(c.code)}</span></button>`; }).join("")}</div>
            ${q.chosen ? `<p style="margin-top:8px">${q.chosen === "safe" ? T("Correct — lesson complete! +20 XP the first time.", "صحيح — اكتمل الدرس! +٢٠ نقطة في أول مرة.") : T("Not quite — the highlighted one is safe. Try the next lesson or come back later.", "ليست هذه — المحدّد بالأخضر هو الآمن. جرّب مرة أخرى لاحقًا.")}</p>
              <div class="row" style="margin-top:8px">${q.chosen !== "safe" ? `<button class="btn sm" data-ac="retry">${T("Try again", "حاول مرة أخرى")}</button>` : ""}${nextLessonBtn(r.id)}</div>` : ""}
          </div>` : ""}
        </div>`;
    }
    const nDone = Object.keys(P.lessons).length;
    return `<div class="lesson-head"><b>${T(`You've completed ${nDone} of ${RULES.length} lessons`, `أكملت ${nDone.toLocaleString("ar-SA")} من ${RULES.length.toLocaleString("ar-SA")} درس`)}</b><span class="note">${T("Each lesson: what it is, an example, the fix, and a quick check.", "كل درس فيه: وش هي الثغرة، ومثال، والإصلاح، واختبار سريع.")}</span><div class="an-bar"><span style="width:${Math.round(nDone / RULES.length * 100)}%"></span></div></div>
    <div class="lesson-grid">${RULES.map(r => `
      <button class="card lesson-card ${P.lessons[r.id] ? "done" : ""}" data-ac="open" data-rule="${r.id}">
        <span class="row" style="justify-content:space-between;width:100%"><span class="chip ${r.severity.toLowerCase()}">${sev(r.severity)}</span>${P.lessons[r.id] ? `<span class="done-tag">✓ ${T("Done", "مكتمل")}</span>` : "<span class='note'>+20 XP</span>"}</span>
        <b>${esc(T(r.en, r.ar))}</b><span class="note ltr">${r.cwe}</span>
      </button>`).join("")}</div>`;
  }
  function nextLessonBtn(id){
    const i = RULES.findIndex(r => r.id === id), n = RULES[i + 1];
    return n ? `<button class="btn primary sm" data-ac="open" data-rule="${n.id}">${T("Next lesson →", "الدرس التالي ←")}</button>` : "";
  }

  function badgesHTML(){
    const P = progress();
    return `<div class="badge-grid">${BADGES.map(b => `
      <div class="card badge-card ${P.badges[b.id] ? "got" : ""}">
        <div class="badge-ic">${b.ic}</div><b>${esc(T(b.en, b.ar))}</b><span class="note">${esc(T(b.d_en, b.d_ar))}</span>
        ${P.badges[b.id] ? `<span class="chip vstate verified">${T("Earned", "حصلت عليها")} · ${P.badges[b.id]}</span>` : `<span class="chip line">${glyph("lock")} ${T("Locked", "مقفلة")}</span>`}
      </div>`).join("")}</div>`;
  }

  function renderBody(){
    renderHeader();
    $("acadBody").innerHTML = tab === "hunt" ? huntHTML() : tab === "lessons" ? lessonsHTML() : tab === "videos" ? videosHTML(T, esc) : tab === "pilot" ? pilotHTML(T, esc) : badgesHTML();
    if (tab === "videos") vids.refresh();
  }
  const vids = initVideos(T, esc, () => renderBody());
  initPilot(() => renderBody(), toast);

  document.addEventListener("click", e => {
    const t = e.target.closest("[data-actab]");
    if (t){ tab = t.dataset.actab; if (tab !== "videos") vids.stop(); if (tab !== "lessons"){ lessonOpen = null; lessonQuiz = null; } renderBody(); return; }
    const a = e.target.closest("[data-ac]"); if (!a) return;
    const act = a.dataset.ac;
    if (act === "start") startRound(a.dataset.level);
    else if (act === "quit"){ clearInterval(game && game.timer); game = null; renderBody(); }
    else if (act === "line" && game && game.phase === "line"){ game.picked = Number(a.dataset.n); game.phase = "type"; renderBody(); }
    else if (act === "type" && game && game.phase === "type"){ game.chosen = a.dataset.rule; finishQuestion(false); }
    else if (act === "next") next();
    else if (act === "open"){ lessonOpen = a.dataset.rule; lessonQuiz = null; tab = "lessons"; renderBody(); (document.getElementById("acadBody") || document.getElementById("learn")).scrollIntoView({ block:"start" }); }
    else if (act === "lessons"){ lessonOpen = null; lessonQuiz = null; renderBody(); }
    else if (act === "quiz" && lessonQuiz && !lessonQuiz.chosen){ lessonQuiz.chosen = a.dataset.k; if (a.dataset.k === "safe") track("lesson", { rule:lessonOpen }); renderBody(); }
    else if (act === "retry"){ lessonQuiz = null; renderBody(); }
    else if (act === "name"){ ui.askName(); }
  });

  return { render:renderBody, renderHeader, isPlaying:() => !!game && game.phase !== "done" };
}
