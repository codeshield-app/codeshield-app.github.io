/* CodeShield — user interface: navigation, Live Scanner, project scan, dashboard,
   rules knowledge base, pre-launch checklist, guided demo. The scan engine, rules,
   storage and exports live in their own modules and are unchanged by the UI. */
import { tile, glyph } from "./icons.js";
import { RULES } from "./rules.js";
import { ENGINE_VERSION, detectLanguage, scanCode, scanProject, verifyFinding, summarize, securityScore, langFromPath } from "./engine.js";
import { db, toRecord, kv } from "./db.js";
import { fetchRepo } from "./github.js";
import { printReport } from "./report.js";
import { SAMPLES } from "./samples.js";
import { runBenchmark, CASES } from "./benchmark.js";
import { applyFixes, diffLines, buildSarif, extFor } from "./export.js";
import { loadProgress, onProgress, track, setName, progress, levelOf } from "./progress.js";
import { initAcademy } from "./academy.js";
import { ncaFor, NCA_DOC, ncaSummary, NCA_CONTROLS } from "./nca.js";
import { ATTACKS } from "./attacks.js";
import { initBooth } from "./booth.js";
import { SINKS } from "./taint.js";
import { RULE_DOCS, ENGINE_LIMITS, OWASP_2021, owaspCode } from "./ruledocs.js";
import { VIDEOS, YT } from "./videos.js";
import { initEditor } from "./editor.js";
import { stopAll as ttsStop } from "./tts.js";
import { initHome, rerenderHome } from "./home.js";
import { $, esc, toast, drawer, confirmBox, reveal, stagger, countUp, gauge, armGauges, sparkline, donut, delta, arText, nf, reduceMotion } from "./ui.js";

/* ---------------- state ---------------- */
const blankFilter = () => ({ sev:"ALL", q:"", rule:"", st:"ALL" });
const state = { lang:"ar", theme:"light", scans:{ scan:null, repo:null }, filter:{ scan:blankFilter(), repo:blankFilter() } };
const T = (en, ar) => state.lang === "ar" ? ar : en;
const store = {
  get:k => { try { return localStorage.getItem("codeshield-" + k); } catch (e) { return null; } },
  set:(k, v) => { try { localStorage.setItem("codeshield-" + k, v); } catch (e) {} }
};
const wait = ms => new Promise(r => setTimeout(r, ms));
const frame = () => new Promise(r => requestAnimationFrame(() => r()));
const LANGS = { python:"Python", javascript:"JavaScript", php:"PHP", ruby:"Ruby", shell:"Shell" };
const DATAFLOW_RULES = new Set(Object.keys(SINKS));

/* ---------------- i18n ---------------- */
function applyI18n(){
  document.querySelectorAll("[data-en]").forEach(el => {
    if (el.dataset.ar === undefined) el.dataset.ar = el.innerHTML;
    el.innerHTML = state.lang === "ar" ? el.dataset.ar : el.dataset.en;
  });
  document.querySelectorAll("[data-ph-en]").forEach(el => {
    if (el.dataset.phAr === undefined) el.dataset.phAr = el.placeholder;
    el.placeholder = state.lang === "ar" ? el.dataset.phAr : el.dataset.phEn;
  });
  document.querySelectorAll("[data-aria-en]").forEach(el => {
    if (el.dataset.ariaAr === undefined) el.dataset.ariaAr = el.getAttribute("aria-label") || "";
    el.setAttribute("aria-label", state.lang === "ar" ? el.dataset.ariaAr : el.dataset.ariaEn);
  });
  document.querySelectorAll("[data-title-en]").forEach(el => {
    if (el.dataset.titleAr === undefined) el.dataset.titleAr = el.getAttribute("title") || "";
    el.setAttribute("title", state.lang === "ar" ? el.dataset.titleAr : el.dataset.titleEn);
  });
}
document.addEventListener("click", e => {
  const s = e.target.closest(".skip-link"); if (!s) return;
  e.preventDefault(); document.querySelector("main")?.focus();
});
function setLang(lang){
  state.lang = lang; store.set("lang", lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  $("langBtn").textContent = lang === "ar" ? "EN" : "ع";
  applyI18n();
  rerenderAll();
  if (tour.el) tourRender();
  requestAnimationFrame(moveNavInd);
}
const SUN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>';
const MOON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 019.5 4a8.5 8.5 0 1010.5 10.5z"/></svg>';
function setTheme(theme){
  state.theme = theme; store.set("theme2", theme);
  document.body.classList.toggle("light", theme === "light");
  document.documentElement.style.colorScheme = theme;
  const b = $("themeBtn"); b.innerHTML = theme === "light" ? MOON : SUN;
  b.setAttribute("aria-pressed", String(theme === "dark"));
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "light" ? "#ffffff" : "#0a0f1a");
}

/* ---------------- navigation ---------------- */
const SCREENS = ["home", "scanner", "github", "learn", "dashboard", "rules", "checklist", "about"];
const scrollMem = {};
let current = null;
function moveNavInd(){
  const nav = $("nav"), on = nav.querySelector(".nav-btn.active"), ind = nav.querySelector(".nav-ind");
  if (!ind) return;
  if (!on || getComputedStyle(nav).position === "fixed"){ ind.style.opacity = "0"; return; }
  ind.style.opacity = "1"; ind.style.width = on.offsetWidth + "px"; ind.style.transform = `translateX(${on.offsetLeft}px)`;
}
function closeMenu(){ $("nav").classList.remove("open"); document.body.classList.remove("menu-on"); $("menuBtn").setAttribute("aria-expanded", "false"); }
function go(screen, push = true, opts = {}){
  if (!SCREENS.includes(screen)) screen = "home";
  closeMenu();
  if (current === screen && !opts.force){
    if (opts.fromNav) window.scrollTo({ top:0, behavior:reduceMotion() ? "auto" : "smooth" });
    return;
  }
  if (current) scrollMem[current] = window.scrollY;
  drawer.close(); ttsStop();
  if (academy && current === "learn") academy.stop();
  const el = $(screen);
  document.querySelectorAll(".screen").forEach(s => { const on = s.id === screen; s.classList.toggle("active", on); s.toggleAttribute("hidden", !on); });
  document.querySelectorAll(".nav-btn").forEach(b => { const on = b.dataset.go === screen; b.classList.toggle("active", on); on ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"); });
  current = screen;
  if (push && location.hash !== "#" + screen) history.pushState(null, "", "#" + screen);
  if (screen === "dashboard") renderDashboard();
  if (screen === "learn" && academy) academy.render();
  if (screen === "checklist") renderChecklist();
  if (screen === "rules") renderRules();
  window.scrollTo({ top:opts.fromNav ? (scrollMem[screen] || 0) : 0 });
  if (!reduceMotion()){ el.classList.remove("enter"); void el.offsetWidth; el.classList.add("enter"); }
  reveal(el); armGauges(el);
  requestAnimationFrame(moveNavInd);
  if (screen === "home"){ heroDemo.arm(); initHome({ heroCode:HERO_CODE }); }
}

/* ---------------- shared rendering ---------------- */
const sevLabel = s => T({ HIGH:"High", MEDIUM:"Medium", LOW:"Low" }[s] || s, { HIGH:"عالية", MEDIUM:"متوسطة", LOW:"منخفضة" }[s]);
const ruleName = r => T(r.en, r.ar);
const ORDER = { HIGH:0, MEDIUM:1, LOW:2 };
const sortF = arr => [...arr].sort((a, b) => ORDER[a.severity] - ORDER[b.severity] || (a.file || "").localeCompare(b.file || "") || a.line - b.line);
const statusOf = f => f.verify ? (f.verify.status === "verified" ? "verified" : "failed") : (f.patch && f.patch.trim() !== f.raw.trim() ? "ready" : "open");
const STATUS = { open:["Detected", "مكتشفة"], ready:["Fix ready", "إصلاح جاهز"], failed:["Not verified", "لم ينجح التحقق"], verified:["Verified", "تم التحقق"] };
const statusChip = f => { const s = statusOf(f); return `<span class="st-chip ${s}">${s === "verified" ? "✓ " : s === "failed" ? "✗ " : ""}${T(...STATUS[s])}</span>`; };
const flowLabel = f => f.flow.sourceFile ? T("cross-file flow", "تدفّق بين الملفات") : (f.flow.via || []).length ? T("cross-function flow", "تدفّق بين الدوال") : T("data flow", "تدفّق بيانات");
const pct = (n, d) => d ? Math.round(n / d * 100) : null;

/* security ring: green arc = safe share (clockwise), red arc = risk share (counter-clockwise) */
const RING_C = 2 * Math.PI * 28;
const ringPrev = {};
let scanFresh = false;
function ring(){
  return `<div class="ring ring2"><svg viewBox="0 0 66 66"><circle class="bg" cx="33" cy="33" r="28" fill="none" stroke-width="6"/>
    <circle class="safe" cx="33" cy="33" r="28" fill="none" stroke-width="6" stroke-linecap="round" stroke-dasharray="0 ${RING_C}"/>
    <circle class="risk" cx="33" cy="33" r="28" fill="none" stroke-width="6" stroke-linecap="round" stroke-dasharray="0 ${RING_C}"/></svg><b>0</b></div>`;
}
function scoreWhy(scan){
  const s = scan.summary, open = s.total - s.verified;
  const txt = !s.total ? T("No findings matched the active rules, so the score is 100.", "لم تطابق أي ثغرة القواعد الفعّالة، فالمؤشر 100.")
    : !open ? T(`All ${s.total} flaws are closed by verified fixes, so the score is back to 100.`, `كل الثغرات (${s.total}) أُغلقت بإصلاحات مُتحقَّق منها، فعاد المؤشر إلى 100.`)
    : T(`The score is ${scan.score} because ${open} flaw(s) are still open in ${scan.lines} lines (high severity weighs most). Every verified fix raises it.`,
        `المؤشر ${scan.score} لأن هناك ${open} ثغرة مفتوحة في ${scan.lines} سطر، والعالية تخصم أكثر. كل إصلاح يُتحقَّق منه يرفعه.`);
  return `<div class="score-why ${open ? "" : "ok"}">${glyph(open ? "chart" : "shieldok")}<span>${txt}</span></div>`;
}
function celebrate(from, n){
  document.querySelector(".celebrate")?.remove();
  const box = document.createElement("div");
  box.className = "celebrate"; box.setAttribute("role", "status");
  const cols = ["#2fb47a", "#3ccf8e", "#f5c451", "#ffffff", "#8fe3b9", "#1B8354"];
  const bits = reduceMotion() ? "" : Array.from({ length:34 }, (_, i) =>
    `<i style="--x:${(Math.random() * 2 - 1) * 260}px;--y:${-120 - Math.random() * 200}px;--r:${Math.random() * 720 - 360}deg;--d:${Math.random() * 0.25}s;background:${cols[i % cols.length]}"></i>`).join("");
  box.innerHTML = `<div class="cel-card">${bits}${tile("trophy", "gold")}
    <div class="cel-num"><span>${from}</span><b>→</b><strong>100</strong></div>
    <h4>${T("Every fix proven", "كل الإصلاحات مُثبتة")}</h4>
    <p>${T(`${n} fixes verified: each flaw failed on the original and passed on the fix.`, `تم إثبات ${n} إصلاح: كل ثغرة فشلت على الكود الأصلي ونجحت على الإصلاح.`)}</p>
    <button class="btn primary sm" data-cel="close">${T("Great", "تمام")}</button></div>`;
  document.body.appendChild(box);
  requestAnimationFrame(() => box.classList.add("on"));
  const close = () => { box.classList.remove("on"); setTimeout(() => box.remove(), 300); };
  box.addEventListener("click", e => { if (e.target === box || e.target.closest("[data-cel]")) close(); });
  setTimeout(close, 6000);
}
function drawRing(el, safe, grow){
  const gap = safe > 0 && safe < 100 ? 3.2 : 0;
  const g = Math.max(0, RING_C * safe / 100 * grow - gap), r = Math.max(0, RING_C * (100 - safe) / 100 * grow - gap);
  el.querySelector(".safe").setAttribute("stroke-dasharray", `${g} ${RING_C}`);
  el.querySelector(".risk").setAttribute("stroke-dasharray", `${r} ${RING_C}`);
  el.querySelector("b").textContent = Math.round(safe * Math.min(1, grow * 1.0001));
  el.classList.toggle("low", safe < 50); el.classList.toggle("full", safe >= 100 && grow >= 1);
}
function animateRing(el, from, to, fresh){
  if (!el) return;
  if (reduceMotion()){ drawRing(el, to, 1); return; }
  const dur = fresh ? 1300 : 900, t0 = performance.now(), ease = k => 1 - Math.pow(1 - k, 3);
  const step = now => {
    const k = Math.min(1, (now - t0) / dur), e = ease(k);
    if (fresh) drawRing(el, to, e); else drawRing(el, from + (to - from) * e, 1);
    if (k < 1 && el.isConnected) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* summary strip: score ring + stat tiles + severity distribution (all from the scan itself) */
function renderSummary(el, scan){
  if (!el) return;
  const nca = document.getElementById(el.id + "Nca");
  if (!scan){ el.innerHTML = ""; if (nca) nca.innerHTML = ""; return; }
  const s = scan.summary, key = el.id + "|" + scan.source + "|" + scan.label + "|" + scan.lines, prev = ringPrev[el.id];
  const fresh = scanFresh || !prev || prev.key !== key;
  const tot = s.total, share = n => tot ? Math.round(n / tot * 100) : 0;
  const tileHTML = (cls, n, label, sub) => `<div class="stat-tile ${cls}"><span class="st-k">${label}</span><b data-count="${n}">${n}</b>${sub || ""}</div>`;
  el.innerHTML = `
    <div class="sum-strip">
      <div class="sum-score" title="${T("Approximate score: open findings lower it, verified fixes restore it.", "مؤشر تقريبي: الثغرات المفتوحة تخفضه، والإصلاحات المُتحقَّقة ترفعه.")}">${ring()}
        <div><span class="st-k">${T("Security score", "مؤشر الأمان")}</span><span class="ring-legend"><i class="g"></i>${T("safe", "آمن")} <i class="r"></i>${T("risk", "خطر")}</span><small class="note">${nf(scan.lines)} ${T("lines", "سطر")}${scan.ms !== undefined ? ` · <bdi>${scan.ms < 1 ? "<1" : Math.round(scan.ms)} ms</bdi>` : ""}</small></div></div>
      <div class="sum-tiles">
        ${tileHTML("total", tot, T("Findings", "الثغرات"))}
        ${tileHTML("high", s.HIGH, T("High", "عالية"), `<span class="mini-bar"><i style="width:${share(s.HIGH)}%"></i></span>`)}
        ${tileHTML("medium", s.MEDIUM, T("Medium", "متوسطة"), `<span class="mini-bar"><i style="width:${share(s.MEDIUM)}%"></i></span>`)}
        ${tileHTML("low", s.LOW, T("Low", "منخفضة"), `<span class="mini-bar"><i style="width:${share(s.LOW)}%"></i></span>`)}
        ${tileHTML("ok", s.verified, T("Verified", "مُتحقَّق"), `<span class="st-sub">${tot ? `${s.verified}/${tot}` : "—"}</span>`)}
      </div>
    </div>
    ${tot ? `<div class="sev-dist" aria-label="${T("Severity distribution", "توزيع الخطورة")}">
      <div class="sd-bar">${["HIGH", "MEDIUM", "LOW"].filter(k => s[k]).map(k => `<span class="${k.toLowerCase()}" style="flex:${s[k]}" title="${sevLabel(k)}: ${s[k]}"></span>`).join("")}</div>
      <div class="sd-legend">${["HIGH", "MEDIUM", "LOW"].map(k => `<span><i class="${k.toLowerCase()}"></i>${sevLabel(k)} <b>${share(s[k])}%</b></span>`).join("")}<span class="note">${T(`of ${tot} findings · the engine uses three severity levels`, `من أصل ${tot} ثغرة · يصنّف المحرك الخطورة في ثلاثة مستويات`)}</span></div>
    </div>` : ""}
    ${scoreWhy(scan)}`;
  const ringEl = el.querySelector(".ring2");
  if (fresh){ animateRing(ringEl, 0, scan.score, true); countUp(el); stagger(el.querySelectorAll(".stat-tile, .sum-score, .sev-dist, .score-why"), 60); }
  else {
    el.querySelectorAll("[data-count]").forEach(n => n.textContent = n.dataset.count);
    if (prev.score !== scan.score) animateRing(ringEl, prev.score, scan.score, false); else drawRing(ringEl, scan.score, 1);
  }
  ringPrev[el.id] = { key, score:scan.score };
  if (nca) nca.innerHTML = ncaPanelHTML(scan.findings);
}

/* NCA ECC-2:2024 alignment overview for the current scan */
function ncaPanelHTML(findings){
  const rows = ncaSummary(findings), ok = rows.filter(r => r.status !== "open").length;
  return `<details class="nca-panel card" ${findings.length ? "open" : ""}>
    <summary class="nca-head"><b>${glyph("shieldok")} ${T("Alignment with NCA controls", "التوافق مع ضوابط الهيئة الوطنية للأمن السيبراني")} <bdi>ECC-2:2024</bdi></b>
      <span class="nca-score">${ok} / ${rows.length} ${T("controls with no open findings", "ضوابط بدون ملاحظات مفتوحة")}</span></summary>
    <div class="nca-grid">${rows.map(r => `<div class="nca-c ${r.status}" title="${esc(r.en)}">
      <span class="mono">${r.id}</span><small>${esc(T(r.en, r.ar))}</small>
      <em>${r.status === "clear" ? "✓ " + T("no findings", "لا ملاحظات") : r.status === "fixed" ? "✓ " + T("all fixed and verified", "تم الإصلاح والتحقق") : "⚠ " + r.open + " " + T("open", "مفتوحة")}</em></div>`).join("")}</div>
    <p class="note">${T("Indicative only: shows which controls the code findings relate to. It is not a compliance certificate.", "مؤشر استرشادي يوضّح الضوابط المرتبطة بثغرات الكود، وليس شهادة امتثال.")}</p>
  </details>`;
}

/* ---------------- findings list (compact cards) ---------------- */
function applyFilter(list, target){
  const f = state.filter[target], q = f.q.trim().toLowerCase();
  return list.filter(x => (f.sev === "ALL" || x.severity === f.sev) && (!f.rule || x.ruleId === f.rule)
    && (f.st === "ALL" || (f.st === "VERIFIED" ? statusOf(x) === "verified" : statusOf(x) !== "verified"))
    && (!q || [x.name_en, x.name_ar, x.cwe, x.ruleId, x.file, x.snippet, x.owasp].some(v => String(v || "").toLowerCase().includes(q))));
}
function filterBar(target, all, shown){
  const f = state.filter[target], n = s => s === "ALL" ? all.length : all.filter(x => x.severity === s).length;
  const rules = [...new Set(all.map(x => x.ruleId))].map(id => RULES.find(r => r.id === id)).filter(Boolean);
  const nv = all.filter(x => statusOf(x) === "verified").length;
  return `<div class="filterbar">
    <div class="seg sev-chips" role="group" aria-label="${T("Filter by severity", "تصفية حسب الخطورة")}">${["ALL", "HIGH", "MEDIUM", "LOW"].filter(s => s === "ALL" || n(s)).map(s =>
      `<button class="fchip ${s.toLowerCase()} ${f.sev === s ? "on" : ""}" aria-pressed="${f.sev === s}" data-action="filter-sev" data-target="${target}" data-sev="${s}">${s === "ALL" ? T("All", "الكل") : `<i></i>${sevLabel(s)}`} <b>${n(s)}</b></button>`).join("")}</div>
    <div class="seg" role="group" aria-label="${T("Filter by status", "تصفية حسب الحالة")}">${[["ALL", T("Any status", "كل الحالات")], ["OPEN", T("Open", "مفتوحة")], ["VERIFIED", `✓ ${T("Verified", "مُتحقَّق")} ${nv}`]].map(([k, t]) =>
      `<button class="fchip ${f.st === k ? "on" : ""}" aria-pressed="${f.st === k}" data-action="filter-st" data-target="${target}" data-st="${k}">${t}</button>`).join("")}</div>
    ${rules.length > 1 ? `<select class="select sm" data-filter-rule="${target}" aria-label="${T("Filter by type", "تصفية حسب النوع")}"><option value="">${T("All types", "كل الأنواع")}</option>${rules.map(r => `<option value="${r.id}" ${f.rule === r.id ? "selected" : ""}>${esc(ruleName(r))}</option>`).join("")}</select>` : ""}
    <label class="search sm"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/></svg><input type="search" data-filter-q="${target}" value="${esc(f.q)}" placeholder="${T("Search: name, CWE, file…", "ابحث: الاسم، CWE، الملف…")}" aria-label="${T("Search findings", "ابحث في النتائج")}"></label>
    ${shown.length !== all.length ? `<span class="note">${T(`Showing ${shown.length} of ${all.length}`, `يعرض ${shown.length} من ${all.length}`)} <button class="linkbtn" data-action="filter-clear" data-target="${target}">${T("Clear", "إزالة التصفية")}</button></span>` : ""}
  </div>`;
}
const filterEmpty = target => `<div class="empty sm"><div class="big">⌕</div>${T("No findings match this filter.", "لا توجد نتائج تطابق هذه التصفية.")} <button class="linkbtn" data-action="filter-clear" data-target="${target}">${T("Clear filters", "إزالة التصفية")}</button></div>`;

function cardHTML(f, prio){
  const nca = ncaFor(f.ruleId)[0];
  return `<button class="fcard sev-${f.severity.toLowerCase()} st-${statusOf(f)}" data-action="open-f" data-fid="${f.id}" aria-label="${esc(T(f.name_en, f.name_ar))} — ${sevLabel(f.severity)} — ${T("line", "سطر")} ${f.line}">
    <span class="fc-rail" aria-hidden="true"></span>
    <span class="fc-main">
      <span class="fc-top"><span class="sev-badge ${f.severity.toLowerCase()}">${sevLabel(f.severity)}</span>${prio ? `<span class="prio-tag">${glyph("target")} ${T("Fix first", "ابدأ بها")}</span>` : ""}${statusChip(f)}</span>
      <b class="fc-name">${esc(T(f.name_en, f.name_ar))}</b>
      <span class="fc-meta"><span class="mono">${f.file ? "" : "L"}${f.file ? "" : f.line}</span><span class="mono">${f.cwe}</span><span class="mono">${owaspCode(f.owasp)}</span>${nca ? `<span class="mono nca">ECC ${nca.id}</span>` : ""}${f.flow ? `<span class="flow" title="${flowLabel(f)}">⇢ ${flowLabel(f)}</span>` : ""}</span>
      ${f.file ? `<span class="fc-file mono">${esc(f.file.split("/").pop())}:${f.line}</span>` : ""}
    </span>
    <span class="fc-go" aria-hidden="true">${glyph("next")}</span>
  </button>`;
}
const prioIds = scan => new Set(sortF(scan.findings.filter(f => statusOf(f) !== "verified")).slice(0, 3).map(f => f.id));

function renderScanFindings(){
  const box = $("scanFindings"), scan = state.scans.scan;
  $("scanResults").classList.toggle("has", !!scan);
  refreshFixBars();
  renderSummary($("scanSummary"), scan);
  if (!scan){ box.innerHTML = `<div class="empty start">
    <div class="start-ic"><svg viewBox="0 0 24 24"><path d="M8 6l-6 6 6 6M16 6l6 6-6 6"/></svg></div>
    <b>${T("Paste your code, then press Scan", "الصق كودك في المحرر، ثم اضغط «افحص الكود»")}</b>
    <p>${T("No code handy? Try a ready example. One click scans it:", "لا يوجد كود لديك؟ جرّب مثالًا جاهزًا، ضغطة واحدة ويُفحص:")}</p>
    <div class="start-samples">
      <button class="btn soft sm" data-sample="python">Python</button>
      <button class="btn soft sm" data-sample="javascript">JavaScript</button>
      <button class="btn soft sm" data-sample="php">PHP</button>
      <button class="btn outline sm" data-sample="challenge">${T("Judge challenge", "تحدّي الحكم")}</button>
    </div>
    <ul class="start-hints"><li>${glyph("shieldok")} ${T(`${RULES.length} rules + data-flow tracking`, `${RULES.length} قاعدة مع تتبّع تدفّق البيانات`)}</li><li>${glyph("lock")} ${T("Runs in your browser — nothing is uploaded", "يعمل داخل متصفحك — لا يُرفع شيء")}</li><li><kbd>Ctrl</kbd>+<kbd>Enter</kbd> ${T("to scan", "للفحص")}</li></ul></div>`; return; }
  if (!scan.findings.length){ box.innerHTML = `<div class="empty"><div class="big">${tile("shieldok", "green")}</div><b>${T("No flaw matched the active rules.", "لم تطابق أي ثغرة القواعد الفعّالة.")}</b><p class="note">${T("That is not a guarantee of safety: the engine is rule-based and line-oriented.", "هذا ليس ضمانًا للأمان: المحرك يعتمد على القواعد ويعمل سطرًا بسطر.")}</p></div>`; return; }
  const shown = applyFilter(scan.findings, "scan"), prio = prioIds(scan);
  box.innerHTML = filterBar("scan", scan.findings, shown) + shareBar(scan)
    + `<div class="f-list" role="list">${shown.length ? sortF(shown).map(f => cardHTML(f, prio.has(f.id))).join("") : filterEmpty("scan")}</div>`;
  if (scanFresh){
    stagger(box.querySelectorAll(".fcard"), 45, 200);
    scanFresh = false;
  }
  if (drawer.isOpen() && drawer.context() && drawer.context().kind === "finding") markActiveCard(drawer.context().fid);
}

/* "download the fixed file" — active once at least one fix is verified */
function fixBtn(target, file, scan){
  const list = scan.findings.filter(f => file === null || f.file === file);
  const ok = list.filter(f => f.verify && f.verify.status === "verified").length;
  return `<button class="btn soft sm" data-action="download-fixed" data-target="${target}" ${file !== null ? `data-file="${esc(file)}"` : ""} ${ok ? "" : "disabled"}
    title="${ok ? T(`${ok} of ${list.length} fixes verified and ready to apply.`, `${ok} من ${list.length} إصلاحات مُتحقَّقة وجاهزة للتطبيق.`) : T("Verify fixes to download a fixed file.", "بعد التحقق من الإصلاحات يمكن تنزيل ملف مُصلَّح.")}">
    ⬇ ${T("Fixed file", "الملف المُصلَّح")}${ok ? ` <b>${ok}</b>` : ""}</button>`;
}
function refreshFixBars(){
  document.querySelectorAll("[data-action='download-fixed']").forEach(btn => {
    const target = btn.dataset.target, file = btn.dataset.file === undefined ? null : btn.dataset.file;
    const scan = state.scans[target];
    if (!scan){ btn.disabled = true; btn.querySelector("b")?.remove(); return; }
    const tmp = document.createElement("div"); tmp.innerHTML = fixBtn(target, file, scan).trim();
    btn.replaceWith(tmp.firstChild);
  });
}
function exportMenu(target){
  return `<div class="menu-wrap"><button class="btn sm" data-menu aria-haspopup="menu" aria-expanded="false">${glyph("box")} ${T("Export", "تصدير")} <span aria-hidden="true">▾</span></button>
    <div class="menu" role="menu">
      <button role="menuitem" data-action="pdf" data-target="${target}"><b>${T("PDF report", "تقرير PDF")}</b><small>${T("Printable, with the NCA table", "للطباعة، مع جدول ضوابط الهيئة")}</small></button>
      <button role="menuitem" data-action="sarif" data-target="${target}"><b>SARIF 2.1.0</b><small>${T("For GitHub code scanning", "لـ GitHub Code Scanning")}</small></button>
      <button role="menuitem" data-action="json" data-target="${target}"><b>JSON</b><small>${T("Full findings and evidence", "النتائج والأدلة كاملة")}</small></button>
    </div></div>`;
}

function renderRepo(){
  const el = $("repoResult"), scan = state.scans.repo;
  if (!scan){ el.innerHTML = ""; return; }
  const closedFiles = new Set([...el.querySelectorAll("details.file-group:not([open])")].map(d => d.dataset.file));
  const byFile = {}, shown = applyFilter(scan.findings, "repo"), prio = prioIds(scan);
  sortF(shown).forEach(f => (byFile[f.file] = byFile[f.file] || []).push(f));
  const files = Object.keys(byFile).sort((a, b) => byFile[b].filter(f => f.severity === "HIGH").length - byFile[a].filter(f => f.severity === "HIGH").length || byFile[b].length - byFile[a].length);
  el.innerHTML = `
    <div class="card results has" id="repoResults">
      <div class="res-head">
        <div><div class="eyebrow">${scan.source === "github" ? T("REPOSITORY", "المستودع") : T("UPLOADED FILES", "ملفات من جهازك")}</div>
        <h3 class="ltr">${scan.url ? `<a href="${esc(scan.url)}" target="_blank" rel="noopener noreferrer">${esc(scan.label)}</a> <span class="muted" style="font-size:13px">@${esc(scan.branch)}</span>` : esc(scan.label)}</h3>
        <p class="note">${nf(scan.files)} ${T("files scanned", "ملف مفحوص")} · ${nf(scan.lines)} ${T("lines", "سطر")} · ${files.length} ${T("files with findings", "ملف فيه ثغرات")}${scan.crossFile ? ` · ${scan.crossFile} ${T("cross-file flows", "تدفّق بين الملفات")}` : ""}${scan.truncated ? ` · ${T(`first ${scan.files} of ${scan.totalCandidates} files`, `أول ${scan.files} من ${scan.totalCandidates} ملف`)}` : ""}</p></div>
        <div class="res-actions">
          <button class="btn primary sm" data-action="verify-all" data-target="repo">${glyph("shieldok")} ${T("Verify all fixes", "تحقّق من كل الإصلاحات")}</button>
          ${exportMenu("repo")}
        </div>
      </div>
      <div id="repoSummary"></div>
      ${scan.findings.length ? filterBar("repo", scan.findings, shown) : ""}
      ${files.length ? `<div class="file-groups">${files.map(file => `
        <details class="file-group" data-file="${esc(file)}" ${closedFiles.has(file) ? "" : "open"}>
          <summary><span class="fg-path mono">${esc(file)}</span>
            <span class="fg-meta">${["HIGH", "MEDIUM", "LOW"].map(s => { const n = byFile[file].filter(f => f.severity === s).length; return n ? `<span class="sev-badge ${s.toLowerCase()}">${n} ${sevLabel(s)}</span>` : ""; }).join("")}${fixBtn("repo", file, scan)}</span></summary>
          <div class="f-list grid">${byFile[file].map(f => cardHTML(f, prio.has(f.id))).join("")}</div>
        </details>`).join("")}</div>`
      : scan.findings.length ? filterEmpty("repo") : `<div class="empty"><div class="big">${tile("shieldok", "green")}</div>${T("No flaw matched the active rules in this repository.", "لم تطابق أي ثغرة القواعد الفعّالة في هذا المستودع.")}</div>`}
    </div>
    <div id="repoSummaryNca"></div>`;
  renderSummary($("repoSummary"), scan);
}

/* ---------------- finding detail drawer ---------------- */
function locate(fid){
  for (const key of ["scan", "repo"]){
    const scan = state.scans[key];
    const f = scan && scan.findings.find(x => x.id === fid);
    if (f) return { scan, key, f };
  }
  return null;
}
const REASONS = {
  ok:["Recorded: the check failed on the original and passed on the fix. Fix verified.", "مُسجَّل: فشل الفحص على الأصل ونجح على الإصلاح. تم التحقق من الإصلاح."],
  not_reproduced:["Could not reproduce the flaw on the original line, so there is nothing to prove.", "تعذّر إعادة إنتاج الثغرة على السطر الأصلي، فلا يوجد ما يُثبَت."],
  unchanged:["The fix is empty or identical to the vulnerable line.", "الإصلاح فارغ أو مطابق للسطر المصاب."],
  still_vulnerable:["The same flaw is still detected in the fixed code.", "الثغرة نفسها ما زالت موجودة في الكود المعدَّل."],
  new_issue:["The fix introduces a new issue: ", "الإصلاح أدخل ثغرة جديدة: "]
};
function contextHTML(scan, f){
  const src = f.file ? scan.codes && scan.codes[f.file] : scan.code;
  if (!src) return `<pre class="code-ctx" dir="ltr"><span class="cl hit"><i>${f.line}</i>${esc(f.snippet)}</span></pre>`;
  const lines = src.split(/\r?\n/), a = Math.max(1, f.line - 2), b = Math.min(lines.length, f.line + 2);
  let out = "";
  for (let n = a; n <= b; n++){
    const cls = n === f.line ? "hit" : f.flow && n === f.flow.sourceLine && !f.flow.sourceFile ? "src" : "";
    out += `<span class="cl ${cls}"><i>${n}</i>${esc(lines[n - 1].slice(0, 400)) || " "}</span>`;
  }
  return `<pre class="code-ctx" dir="ltr">${out}</pre>`;
}
function proofHTML(f){
  const v = f.verify, e0 = v && v.evidence[0], e1 = v && v.evidence[1];
  const s1 = !v ? "" : e0.result === "FAIL" ? "red" : "";
  const s2 = !v ? "" : e1.result === "PASS" ? "green" : "red";
  const st1 = !v ? T("not run yet", "لم يُشغَّل بعد") : e0.result === "FAIL" ? T("✗ failed — flaw reproduced", "✗ فشل — الثغرة موجودة فعلًا") : T("passed — not reproduced", "نجح — لم تظهر الثغرة");
  const st2 = !v ? T("not run yet", "لم يُشغَّل بعد") : e1.result === "PASS" ? T("✓ passed — flaw closed", "✓ نجح — الثغرة أُغلقت")
    : e1.result === "NOT_RUN" ? T("not run — nothing changed", "لم يُشغَّل — لا يوجد تعديل") : T("✗ failed — still vulnerable", "✗ فشل — ما زال مصابًا");
  const st3 = !v ? T("waiting for both checks", "بانتظار الفحصين") : v.status === "verified" ? T("✓ fix verified", "✓ تم التحقق من الإصلاح") : T("✗ not verified", "✗ لم يتحقق");
  return `<ol class="proof-steps ${v && v.status === "verified" ? "verified" : ""}">
    <li class="pstep ${s1}"><b>1 · ${T("Check on original", "الفحص على الأصل")}</b><span class="st">${st1}</span></li>
    <li class="pstep ${s2}"><b>2 · ${T("Check on fixed code", "الفحص على الإصلاح")}</b><span class="st">${st2}</span></li>
    <li class="pstep ${v ? (v.status === "verified" ? "green" : "red") : "gen"}"><b>3 · ${T("Fix status", "حالة الإصلاح")}</b><span class="st">${st3}</span></li>
  </ol>`;
}
function ncaBoxHTML(ruleId){
  const list = ncaFor(ruleId);
  if (!list.length) return "";
  return `<div class="callout nca"><div class="co-h">${glyph("shieldok")} ${T("Saudi NCA controls (ECC-2:2024)", "ضوابط الهيئة الوطنية للأمن السيبراني (ECC-2:2024)")}</div>
    ${list.map(c => `<p><b class="mono">${c.id}</b> · ${esc(T(c.en, c.ar))}</p>`).join("")}
    <small>${T("Alignment reference only; it does not certify compliance. Arabic lines are explanatory translations.", "للإرشاد فقط ولا يُعد شهادة امتثال. والنص العربي ترجمة توضيحية للضابط.")}</small></div>`;
}
function findingDrawerHTML(hit, tab){
  const { scan, key, f } = hit;
  const list = sortF(applyFilter(scan.findings, key)), i = list.findIndex(x => x.id === f.id);
  const prev = list[i - 1], next = list[i + 1], atk = ATTACKS[f.ruleId], v = f.verify, doc = RULE_DOCS[f.ruleId] || {}, nca = ncaFor(f.ruleId);
  const tabs = [["overview", T("The flaw", "الثغرة")], ["fix", T("Fix & proof", "الإصلاح والإثبات")], ["test", T("Unit test", "اختبار الوحدة")], ["std", T("Standards", "المعايير")]];
  const changed = f.patch.trim() !== f.raw.trim();
  let pane = "";
  if (tab === "overview") pane = `
    <div class="dw-sec" data-dstag><div class="dw-label">${f.flow ? T("Where the input ends up", "أين يصل المدخل") : T("Vulnerable line", "السطر المصاب")}</div>${contextHTML(scan, f)}</div>
    ${f.flow ? `<div class="dw-sec flow-box" data-dstag><div class="dw-label">${glyph("flow")} ${f.flow.sourceFile ? T("Data flow across files", "تدفّق البيانات عبر الملفات") : (f.flow.via || []).length ? T("Data flow across functions", "تدفّق البيانات عبر الدوال") : T("Data flow across lines", "تدفّق البيانات عبر الأسطر")}</div>
      <ol class="flow-steps">
        <li class="src"><span class="mono">${f.flow.sourceFile ? esc(f.flow.sourceFile) + " · " : ""}${T("line", "سطر")} ${f.flow.sourceLine}</span><b>${T("untrusted input enters", "يدخل مدخل غير موثوق")}</b><code dir="ltr">${esc(f.flow.sourceCode)}</code></li>
        ${(f.flow.via || []).map(n => `<li><b>${T("passed into the function", "ينتقل إلى الدالة")}</b><code dir="ltr">${esc(n)}()</code></li>`).join("")}
        ${f.flow.sourceFile ? `<li><b>${T("crosses into the file", "ينتقل إلى الملف")}</b><code dir="ltr">${esc(f.file || "")}</code></li>` : ""}
        <li class="sink"><span class="mono">${T("line", "سطر")} ${f.line} · <bdi>${esc(f.flow.var)}</bdi></span><b>${T("reaches a dangerous call", "يصل إلى استدعاء خطِر")}</b></li>
      </ol></div>` : ""}
    <div class="dw-sec" data-dstag><div class="dw-label">${T("Why it is dangerous", "لماذا هي خطيرة؟")}</div><p class="prose">${arText(T(f.why_en, f.why_ar))}</p></div>
    ${atk ? `<div class="dw-sec callout danger" data-dstag><div class="co-h">${glyph("sword")} ${T("How would an attacker use this?", "كيف يستغلها المهاجم؟")}</div>
      <div class="attack-in"><span>${T("Attacker sends", "المهاجم يرسل")}</span><code dir="ltr">${esc(atk.input)}</code></div><p>${arText(T(atk.en, atk.ar))}</p>
      <small>${T("Teaching example — never test on systems you don't own.", "مثال تعليمي — لا تجرّبه أبدًا على أنظمة لا تملكها.")}</small></div>` : ""}
    <div class="dw-sec row" data-dstag><button class="btn primary sm" data-action="dw-tab" data-tab="fix">${glyph("wrench")} ${T("See the fix", "اعرض الإصلاح")}</button>
      <button class="btn soft sm" data-go="learn" data-ac="open" data-rule="${f.ruleId}">${glyph("book")} ${T("Learn it in the Academy", "تعلّمها في الأكاديمية")}</button></div>`;
  else if (tab === "fix") pane = `
    <div class="dw-sec callout ok" data-dstag><div class="co-h">${glyph("wrench")} ${T("Suggested fix", "الإصلاح المقترح")}</div><p>${arText(T(f.fix_en, f.fix_ar))}</p></div>
    <div class="dw-sec lab" id="dwLab" data-dstag>
      <div class="dw-label">${glyph("flask")} ${T("Proof Lab — verify the fix", "مختبر الإثبات — تحقّق من الإصلاح")}</div>
      <p class="note">${f.autoPatch ? T("CodeShield drafted the fixed code. Edit it if you like, then run the verification.", "جهّز كودشيلد الكود المعدَّل. عدّله إن أردت، ثم شغّل التحقق.")
                       : T("No safe automatic rewrite for this pattern — write your fix in the right-hand box, then run the verification.", "لا يوجد إصلاح تلقائي آمن لهذا النمط — اكتب إصلاحك في خانة الكود المعدَّل ثم شغّل التحقق.")}</p>
      <div class="sbs">
        <div class="sbs-col bad"><div class="sbs-h">✗ ${T("Original (vulnerable)", "الأصل (مصاب)")} <span class="mono">L${f.line}</span></div><pre dir="ltr"><code>${esc(f.raw)}</code></pre></div>
        <div class="sbs-col good"><div class="sbs-h">✓ ${T("Fixed code (editable)", "الكود المعدَّل (قابل للتعديل)")}</div>
          <textarea class="patch-input" data-patch="${f.id}" spellcheck="false" dir="ltr" aria-label="${T("Fixed code", "الكود المعدَّل")}">${esc(f.patch)}</textarea></div>
      </div>
      <div class="row">
        <button class="btn primary" data-action="verify" data-fid="${f.id}">▶ ${T("Run verification", "شغّل التحقق")}</button>
        ${f.autoPatch ? `<button class="btn sm" data-action="reset" data-fid="${f.id}">${T("Reset fix", "استرجع الإصلاح المقترح")}</button>` : ""}
        <button class="btn sm" data-action="copy-fix" data-fid="${f.id}">${glyph("copy")} ${T("Copy fixed code", "انسخ الكود المعدَّل")}</button>
      </div>
      ${proofHTML(f)}
      ${v ? `<p class="verdict ${v.status}">${esc(T(REASONS[v.reason][0], REASONS[v.reason][1]) + (v.reason === "new_issue" ? v.newRules.join(", ") : ""))}</p>
        <details class="evidence-d"><summary>${T("Evidence log", "سجل الدليل")} <span class="mono">${esc(v.at)}</span></summary>
        <div class="evidence" dir="ltr">${v.evidence.map(e => e.step === "original"
          ? `[${e.t}] original · rule ${esc(e.rule)} on the vulnerable line → <span class="${e.result === "FAIL" ? "bad" : ""}">${e.result}</span>`
          : `[${e.t}] patched  · all ${e.rules} rules on the fixed code → <span class="${e.result === "PASS" ? "ok" : "bad"}">${e.result}</span>${e.hits.length ? " (" + esc(e.hits.join(", ")) + ")" : ""}`).join("\n")}</div></details>` : ""}
      ${changed ? (() => { const d = diffLines(f); return `<div class="dw-label" style="margin-top:14px">${T("Change (diff)", "التغيير (Diff)")}</div>
        <div class="diff" dir="ltr">${d.minus.map(x => `<div class="del"><i>-</i>${esc(x)}</div>`).join("")}${d.plus.map(x => `<div class="add"><i>+</i>${esc(x)}</div>`).join("")}</div>`; })() : ""}
      <p class="note sm">${T("Evidence type: a rule re-check of the original and the fixed code, recorded with a timestamp. The fix is not applied to your file until you download the fixed file.",
        "نوع الدليل: إعادة فحص بالقواعد للكود الأصلي والمعدَّل، مُسجَّلة بتوقيت. ولا يُطبَّق الإصلاح على ملفك إلا عند تنزيل الملف المُصلَّح.")}</p>
    </div>`;
  else if (tab === "test") pane = `
    <div class="dw-sec" data-dstag><div class="dw-label">${glyph("flask")} ${T("Generated unit test — not run here", "اختبار وحدة مُولَّد — لا يُشغَّل هنا")}</div>
      <p class="note">${T("Written to fail on the vulnerable version and pass after the fix, for your own test suite. Rename the function under test to match your code.",
        "مكتوب ليفشل على النسخة المصابة وينجح بعد الإصلاح، لتضيفه إلى اختبارات مشروعك. غيّر اسم الدالة المُختبَرة لتطابق كودك.")}</p>
      <figure class="cblock test"><figcaption><span class="cb-ic">⚗</span>${T("Unit test", "اختبار الوحدة")}<span class="cb-lang">${LANGS[f.lang] || ""}</span><button class="cb-copy" data-action="copy-test" data-fid="${f.id}" aria-label="${T("Copy test", "انسخ الاختبار")}">${glyph("copy")}</button></figcaption>
      <pre dir="ltr"><code>${esc(f.proof)}</code></pre></figure></div>`;
  else pane = `
    <div class="dw-sec std-grid" data-dstag>
      <div class="std-item"><small>CWE</small><b class="mono">${f.cwe}</b></div>
      <div class="std-item"><small>OWASP Top 10</small><b class="mono">${esc(f.owasp)}</b></div>
      <div class="std-item"><small>${T("Rule", "القاعدة")}</small><b class="mono">${f.ruleId}</b></div>
      <div class="std-item"><small>${T("Detection", "طريقة الاكتشاف")}</small><b>${f.flow ? T("Data-flow tracking", "تتبّع تدفّق البيانات") : T("Line rule", "قاعدة سطرية")}</b></div>
    </div>
    <div data-dstag>${ncaBoxHTML(f.ruleId)}</div>
    <div class="dw-sec callout warn" data-dstag><div class="co-h">${T("Rule limits", "حدود القاعدة")}</div><p>${arText(T(doc.limits_en || "", doc.limits_ar || ""))}</p></div>
    <div class="dw-sec" data-dstag><button class="btn soft sm" data-action="rule-link" data-rule-id="${f.ruleId}">${glyph("book")} ${T("Open in the rules catalog", "افتح في دليل القواعد")}</button></div>`;
  return `
    <header class="dw-head sev-${f.severity.toLowerCase()}">
      <div class="dw-top">
        <span class="sev-badge ${f.severity.toLowerCase()}">${sevLabel(f.severity)}</span>${statusChip(f)}
        <span class="dw-nav"><button class="icon-btn sm" data-action="open-f" data-fid="${prev ? prev.id : ""}" ${prev ? "" : "disabled"} aria-label="${T("Previous finding", "الثغرة السابقة")}">${glyph("prev")}</button>
          <span class="mono">${i + 1} / ${list.length}</span>
          <button class="icon-btn sm" data-action="open-f" data-fid="${next ? next.id : ""}" ${next ? "" : "disabled"} aria-label="${T("Next finding", "الثغرة التالية")}">${glyph("next")}</button></span>
        <button class="icon-btn sm drawer-x" data-drawer-close aria-label="${T("Close", "إغلاق")}">✕</button>
      </div>
      <h2 id="drawerTitle" tabindex="-1" data-drawer-focus>${esc(T(f.name_en, f.name_ar))}</h2>
      <div class="dw-chips"><span class="chip mono">${f.file ? esc(f.file) + ":" : T("line ", "سطر ")}${f.line}</span><span class="chip mono">${f.cwe}</span><span class="chip mono">${owaspCode(f.owasp)}</span>${nca.map(c => `<span class="chip nca mono">ECC ${c.id}</span>`).join("")}${f.flow ? `<span class="chip flow">⇢ ${flowLabel(f)}</span>` : ""}</div>
      <div class="dw-tabs" role="tablist">${tabs.map(([k, t]) => `<button role="tab" aria-selected="${k === tab}" class="${k === tab ? "on" : ""}" data-action="dw-tab" data-tab="${k}">${t}${k === "fix" && v ? ` <i class="dot ${v.status}"></i>` : ""}</button>`).join("")}</div>
    </header>
    <div class="dw-pane" role="tabpanel">${pane}</div>`;
}
function markActiveCard(fid){
  document.querySelectorAll(".fcard.active").forEach(c => c.classList.remove("active"));
  document.querySelectorAll(`.fcard[data-fid="${fid}"]`).forEach(c => c.classList.add("active"));
}
function openFinding(fid, tab){
  const hit = locate(fid); if (!hit) return;
  const ctx = drawer.context();
  tab = tab || (ctx && ctx.kind === "finding" ? ctx.tab : "overview");
  drawer.open(findingDrawerHTML(hit, tab), { kind:"finding", fid, tab }, () => document.querySelectorAll(".fcard.active").forEach(c => c.classList.remove("active")));
  markActiveCard(fid);
  if (hit.key === "scan" && editor) editor.focusLine(hit.f.line);
}
function refreshDrawer(){
  const ctx = drawer.context(); if (!ctx || ctx.kind !== "finding") return;
  const hit = locate(ctx.fid); if (!hit){ drawer.close(); return; }
  drawer.update(findingDrawerHTML(hit, ctx.tab));
}
function rerenderFinding(fid){
  const hit = locate(fid); if (!hit) return;
  refreshScan(hit.scan);
  const prio = prioIds(hit.scan);
  document.querySelectorAll(`.fcard[data-fid="${fid}"]`).forEach(el => {
    const tmp = document.createElement("div"); tmp.innerHTML = cardHTML(hit.f, prio.has(fid)).trim();
    const n = tmp.firstChild; if (el.classList.contains("active")) n.classList.add("active"); el.replaceWith(n);
  });
  renderSummary(hit.key === "scan" ? $("scanSummary") : $("repoSummary"), hit.scan);
  refreshFixBars();
  if (hit.key === "scan") setEditorMarks();
  refreshDrawer();
  persistSoon(hit.scan);
}

/* ---------------- scans ---------------- */
function buildScan(source, label, findings, lines, extra = {}){
  const scan = { source, label, findings, lines, files:1, engine:ENGINE_VERSION, ...extra };
  refreshScan(scan);
  return scan;
}
function refreshScan(scan){
  scan.summary = summarize(scan.findings);
  scan.score = securityScore(scan.findings, scan.lines);
}
async function persist(scan){
  try {
    const rec = toRecord(scan);
    if (scan.dbId){ rec.id = scan.dbId; rec.at = scan.dbAt; await db.put(rec); }
    else { scan.dbId = await db.add(rec); scan.dbAt = rec.at; }
  } catch (e) { /* history is a convenience; scanning still works without it */ }
}
let persistTimer;
const persistSoon = scan => { clearTimeout(persistTimer); persistTimer = setTimeout(() => persist(scan), 400); };

let editor = null, scanBusy = false;
function setEditorMarks(){
  const scan = state.scans.scan; if (!editor) return;
  if (!scan){ editor.clearMarkers(); return; }
  editor.setMarkers(scan.findings.map(f => ({ line:f.line, severity:f.severity, fid:f.id, verified:statusOf(f) === "verified", title:T(f.name_en, f.name_ar) })));
}
function scanStatus(kind, info){
  const el = $("scanStatus"); if (!el) return;
  if (kind === "idle"){ el.className = "scan-status"; el.innerHTML = `<span class="ss-dot"></span>${T("Ready", "جاهز للفحص")} · <bdi>${RULES.length}</bdi> ${T("rules", "قاعدة")}`; return; }
  if (kind === "run"){
    el.className = "scan-status run";
    el.innerHTML = `<span class="ss-spin" aria-hidden="true"></span><span class="ss-steps">${[T("Detect language", "تحديد اللغة"), T(`${RULES.length} line rules`, `${RULES.length} قاعدة سطرية`), T("Data-flow", "تدفّق البيانات"), T("Results", "النتائج")].map((s, i) => `<span style="--i:${i}">${s}</span>`).join("")}</span>`;
    return;
  }
  el.className = "scan-status done";
  el.innerHTML = `<span class="ss-dot"></span>${T("Done", "اكتمل")}: <b>${info.n}</b> ${T("findings", "ثغرة")} · ${nf(info.lines)} ${T("lines", "سطر")} · ${LANGS[info.lang] || info.lang} · <bdi>${info.ms < 1 ? "<1" : Math.round(info.ms)} ms</bdi>`;
}
async function runScan(opts = {}){
  const code = $("codeInput").value;
  if (!code.trim()){ toast(T("Paste some code first.", "الصق كودًا أولًا."), "warn"); $("codeInput").focus(); return; }
  if (scanBusy) return;
  scanBusy = true;
  const btn = $("scanBtn");
  const lang = detectLanguage(code, $("langHint").value);
  state.filter.scan = blankFilter();
  const t0 = performance.now();
  const res = scanCode(code, lang);
  const ms = performance.now() - t0;
  state.scans.scan = buildScan("paste", `${LANGS[lang]} · ${res.lineCount} ${T("lines", "سطر")}`, res.findings, res.lineCount, { lang, code, ms });
  drawer.close();
  if (!opts.instant && !reduceMotion()){
    btn.classList.add("loading"); btn.disabled = true; editor && editor.setBusy(true); scanStatus("run");
    $("scanResults").classList.add("busy");
    await frame(); await wait(560);   // short, visible sweep over the editor; the scan itself already finished (time shown is real)
    btn.classList.remove("loading"); btn.disabled = false; editor && editor.setBusy(false); $("scanResults").classList.remove("busy");
  }
  scanFresh = true;
  renderScanFindings();
  setEditorMarks();
  scanStatus("done", { n:res.findings.length, lines:res.lineCount, lang, ms });
  persist(state.scans.scan);
  track("scan");
  scanBusy = false;
  const s = state.scans.scan.summary;
  if (!opts.quiet) toast(s.total ? T(`${s.total} finding(s) — ${s.HIGH} high.`, `${s.total} ثغرة — منها ${s.HIGH} عالية الخطورة.`) : T("No issues matched the active rules.", "لم تطابق أي ثغرة القواعد الفعّالة."), s.total ? (s.HIGH ? "warn" : "info") : "success");
  if (innerWidth < 1100 && !opts.instant) $("scanResults").scrollIntoView({ behavior:reduceMotion() ? "auto" : "smooth", block:"start" });
}

async function runRepo(){
  const input = $("repoInput").value.trim();
  if (!input){ toast(T("Paste a repository link first.", "الصق رابط المستودع أولًا."), "warn"); return; }
  const btn = $("repoBtn"), bar = $("repoBar"), status = $("repoStatus");
  btn.disabled = true; btn.classList.add("loading"); bar.style.width = "3%"; bar.parentElement.classList.add("on");
  try {
    const repo = await fetchRepo(input, p => {
      if (p.phase === "meta") status.textContent = T("Reading repository…", "جارٍ قراءة المستودع…");
      else { bar.style.width = Math.round(p.done / p.total * 100) + "%"; status.textContent = `${T("Downloading", "تنزيل")} ${p.done}/${p.total} · ${p.path}`; }
    });
    const s = scanFiles("github", `${repo.owner}/${repo.repo}`, repo.files,
      { url:repo.url, branch:repo.branch, truncated:repo.truncated, totalCandidates:repo.totalCandidates });
    bar.style.width = "100%";
    status.textContent = T(`Done: ${repo.files.length} files, ${s.findings.length} findings. Nothing was uploaded.`, `تم: ${repo.files.length} ملف، ${s.findings.length} ثغرة. لم يُرفع أي شيء.`);
    toast(T("Repository scanned ✓", "تم فحص المستودع ✓"), "success");
  } catch (e) {
    bar.style.width = "0";
    const msg = {
      bad_url:["That doesn't look like a GitHub repository link.", "هذا لا يبدو رابط مستودع GitHub."],
      not_found:["Repository not found, or it is private.", "المستودع غير موجود أو خاص."],
      private:["Private repositories are not supported.", "المستودعات الخاصة غير مدعومة."],
      rate_limited:["GitHub's hourly limit was reached for this network. Try again later.", "وصلت شبكتك للحد الساعي في GitHub. حاول لاحقًا."]
    }[e.message] || ["Could not read the repository (" + e.message + ").", "تعذّرت قراءة المستودع (" + e.message + ")."];
    status.textContent = T(msg[0], msg[1]);
    toast(T(msg[0], msg[1]), "error");
  } finally { btn.disabled = false; btn.classList.remove("loading"); setTimeout(() => bar.parentElement.classList.remove("on"), 900); }
}

/* scan a set of files { path, lang, code } (GitHub or local upload) */
function scanFiles(source, label, files, extra = {}){
  const codes = {};
  files.forEach(f => { codes[f.path] = f.code; });
  const t0 = performance.now();
  const pr = scanProject(files);
  extra = { crossFile:pr.crossFile, crossFunction:pr.crossFunction, ms:performance.now() - t0, ...extra };
  state.filter.repo = blankFilter();
  state.scans.repo = buildScan(source, label, pr.findings, pr.lineCount, { files:files.length, codes, ...extra });
  scanFresh = true;
  drawer.close();
  renderRepo();
  scanFresh = false;
  stagger($("repoResult").querySelectorAll(".fcard"), 30, 200);
  persist(state.scans.repo);
  track("project_scan");
  $("repoResult").scrollIntoView({ behavior:reduceMotion() ? "auto" : "smooth", block:"start" });
  return state.scans.repo;
}

/* local files: drag & drop or file / folder picker. Read with the File API — nothing leaves the browser. */
const MAX_LOCAL = 300, MAX_LOCAL_BYTES = 500 * 1024;
async function scanLocal(fileList){
  const all = [...fileList].map(f => ({ f, path:f.webkitRelativePath || f.name }));
  const picked = all.filter(x => langFromPath(x.path) && x.f.size <= MAX_LOCAL_BYTES && !/(^|\/)(node_modules|vendor|dist|build|\.git|venv|\.venv|__pycache__)\//.test(x.path)).slice(0, MAX_LOCAL);
  if (!picked.length){ toast(T("No supported source files (.py .js .php .rb .sh …) were found.", "لم يُعثر على ملفات برمجية مدعومة (‎.py .js .php .rb .sh‎ …)."), "warn"); return; }
  $("repoStatus").textContent = T(`Reading ${picked.length} files locally…`, `قراءة ${picked.length} ملف محليًا…`);
  try {
    const files = await Promise.all(picked.map(async x => ({ path:x.path, lang:langFromPath(x.path), code:await x.f.text() })));
    const root = picked[0].path.includes("/") ? picked[0].path.split("/")[0] : (picked.length === 1 ? picked[0].path : T(`${picked.length} files`, `${picked.length} ملفات`));
    const s = scanFiles("upload", root, files);
    $("repoStatus").textContent = T(`Done: ${files.length} files, ${s.findings.length} findings. Read locally — nothing was uploaded.`, `تم: ${files.length} ملف، ${s.findings.length} ثغرة. قُرئت محليًا — لم يُرفع أي شيء.`);
    toast(T(`${files.length} files scanned ✓`, `تم فحص ${files.length} ملف ✓`), "success");
  } catch (e) {
    $("repoStatus").textContent = T("Could not read one of the files.", "تعذّرت قراءة أحد الملفات.");
    toast(T("Could not read one of the files.", "تعذّرت قراءة أحد الملفات."), "error");
  }
}

function downloadText(text, name, type = "text/plain"){
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type:type + ";charset=utf-8" }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function copyText(text, okMsg, fallbackEl){
  const done = () => toast(okMsg, "success");
  const legacy = () => { if (fallbackEl){ fallbackEl.select(); document.execCommand("copy"); done(); } else prompt(T("Copy:", "انسخ:"), text); };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, legacy); else legacy();
}

/* stable key so the same fix only earns XP once */
const fkey = (scan, f) => `${scan.source}|${scan.source === "paste" ? f.raw.trim() : scan.label + "|" + f.file}|${f.line}|${f.ruleId}`;

/* ---------------- click handling ---------------- */
document.addEventListener("click", e => {
  /* dropdown menus */
  const mb = e.target.closest("[data-menu]");
  document.querySelectorAll(".menu-wrap.open").forEach(w => { if (!mb || w !== mb.parentElement){ w.classList.remove("open"); w.querySelector("[data-menu]").setAttribute("aria-expanded", "false"); } });
  if (mb){ const w = mb.parentElement, on = !w.classList.contains("open"); w.classList.toggle("open", on); mb.setAttribute("aria-expanded", String(on)); if (on) w.querySelector('[role="menuitem"]')?.focus(); return; }

  const goEl = e.target.closest("[data-go]");
  if (goEl){ go(goEl.dataset.go, true, { fromNav:!!goEl.closest("#nav") }); return; }
  const a = e.target.closest("[data-action]");
  if (!a) return;
  const fid = Number(a.dataset.fid), act = a.dataset.action;
  if (act === "open-f"){ if (fid) openFinding(fid); }
  else if (act === "dw-tab"){ const ctx = drawer.context(); if (!ctx) return; ctx.tab = a.dataset.tab; const hit = locate(ctx.fid); if (hit){ drawer.update(findingDrawerHTML(hit, ctx.tab)); stagger(document.querySelectorAll(".drawer-body [data-dstag]"), 40); document.querySelector(".drawer-body").scrollTop = 0; } }
  else if (act === "verify"){
    const hit = locate(fid); if (!hit) return;
    const ta = document.querySelector(`[data-patch="${fid}"]`);
    const before = hit.scan.score;
    const v = verifyFinding(hit.f, ta ? ta.value : undefined);
    if (v.status === "verified") track("verify", { key:fkey(hit.scan, hit.f) });
    rerenderFinding(fid);
    const steps = document.querySelector(".drawer-body .proof-steps"); if (steps && !reduceMotion()){ steps.classList.add("just"); }
    toast(v.status === "verified" ? T("Fix verified ✓", "تم التحقق من الإصلاح ✓") : T("Not verified — see the evidence.", "لم يتحقق الإصلاح — راجع الدليل."), v.status === "verified" ? "success" : "error");
    if (before < 100 && hit.scan.score === 100) setTimeout(() => celebrate(before, hit.scan.summary.verified), 600);
  } else if (act === "share-scan"){
    shareScan();
  } else if (act === "rule-link"){
    go("rules"); openRule(a.dataset.ruleId);
  } else if (act === "open-rule"){
    openRule(a.dataset.ruleId);
  } else if (act === "copy-fix"){
    const ta = document.querySelector(`[data-patch="${fid}"]`); if (!ta) return;
    copyText(ta.value, T("Fixed code copied ✓", "تم نسخ الكود المعدَّل ✓"), ta);
  } else if (act === "copy-test"){
    const hit = locate(fid); if (hit) copyText(hit.f.proof, T("Test copied ✓", "تم نسخ الاختبار ✓"));
  } else if (act === "filter-sev"){
    state.filter[a.dataset.target].sev = a.dataset.sev; rerenderTarget(a.dataset.target);
  } else if (act === "filter-st"){
    state.filter[a.dataset.target].st = a.dataset.st; rerenderTarget(a.dataset.target);
  } else if (act === "filter-clear"){
    state.filter[a.dataset.target] = blankFilter(); rerenderTarget(a.dataset.target);
  } else if (act === "reset"){
    const hit = locate(fid); if (!hit) return;
    hit.f.patch = hit.f.autoPatch || hit.f.raw; hit.f.verify = null;
    rerenderFinding(fid);
  } else if (act === "verify-all"){
    const scan = state.scans[a.dataset.target];
    if (!scan || !scan.findings.length){ toast(T("Scan some code first.", "افحص كودًا أولًا."), "warn"); return; }
    const before = scan.score;
    scan.findings.forEach(f => { if (verifyFinding(f).status === "verified") track("verify", { key:fkey(scan, f) }); });
    refreshScan(scan);
    a.dataset.target === "scan" ? (renderScanFindings(), setEditorMarks()) : renderRepo();
    refreshDrawer();
    if (before < 100 && scan.score === 100) setTimeout(() => celebrate(before, scan.summary.verified), 950);
    persist(scan);
    toast(T(`${scan.summary.verified} of ${scan.summary.total} fixes verified.`, `تم التحقق من ${scan.summary.verified} من ${scan.summary.total} إصلاحات.`), scan.summary.verified === scan.summary.total ? "success" : "info");
  } else if (act === "pdf"){
    const scan = state.scans[a.dataset.target];
    if (!scan){ toast(T("Nothing to export yet.", "لا توجد نتائج للتصدير بعد."), "warn"); return; }
    printReport(scan, state.lang);
    toast(T("Choose “Save as PDF” in the print window.", "اختر «حفظ كـ PDF» في نافذة الطباعة."), "info");
  } else if (act === "json"){
    const scan = state.scans[a.dataset.target];
    if (!scan){ toast(T("Nothing to export yet.", "لا توجد نتائج للتصدير بعد."), "warn"); return; }
    downloadJSON(scanJSON(scan), "codeshield-report.json");
  } else if (act === "sarif"){
    const scan = state.scans[a.dataset.target];
    if (!scan){ toast(T("Nothing to export yet.", "لا توجد نتائج للتصدير بعد."), "warn"); return; }
    downloadText(JSON.stringify(buildSarif(scan, ENGINE_VERSION), null, 2), "codeshield.sarif", "application/sarif+json");
    toast(T("SARIF downloaded — import it into GitHub code scanning or any SARIF viewer.", "تم تنزيل SARIF ✓ يمكن استيراده في GitHub Code Scanning أو أي عارض SARIF."), "success");
  } else if (act === "download-fixed"){
    const scan = state.scans[a.dataset.target]; if (!scan) return;
    const file = a.dataset.file;
    const code = file ? scan.codes[file] : scan.code;
    const res = applyFixes(code, scan.findings.filter(f => file ? f.file === file : true));
    const base = file ? file.split("/").pop() : "codeshield-fixed" + extFor(scan.lang);
    downloadText(res.code, base.replace(/(\.[^.]+)?$/, m => ".fixed" + (m || "")));
    toast(T(`${res.applied} fix(es) applied${res.skipped ? `, ${res.skipped} skipped (same line)` : ""}.`, `طُبّق ${res.applied} إصلاح${res.skipped ? `، وتُرك ${res.skipped} (على نفس السطر)` : ""} ✓`), "success");
  } else if (act === "run-bench"){
    renderBenchmark(true); toast(T("Test suite re-run ✓", "أُعيد تشغيل مجموعة الاختبار ✓"), "success");
  } else if (act === "del-scan"){
    db.remove(Number(a.dataset.id)).then(() => { renderDashboard(); toast(T("Scan deleted.", "تم حذف الفحص."), "info"); });
  } else if (act === "rf-sev"){ ruleF.sev = a.dataset.sev; renderRules(); }
  else if (act === "rf-clear"){ Object.assign(ruleF, { q:"", sev:"ALL", cat:"", cwe:"", ecc:"" }); $("ruleFilter").value = ""; renderRules(); }
  else if (act === "check-reset"){ resetChecklist(); }
  else if (act === "check-filter"){ checkView = a.dataset.f; renderChecklist(); }
  else if (act === "hero-replay"){ heroDemo.play(true); }
});
const rerenderTarget = t => t === "repo" ? renderRepo() : renderScanFindings();

document.addEventListener("keydown", e => {
  if (e.key === "Escape"){
    const w = document.querySelector(".menu-wrap.open");
    if (w){ w.classList.remove("open"); w.querySelector("[data-menu]").focus(); return; }
    if ($("nav").classList.contains("open")){ closeMenu(); $("menuBtn").focus(); }
  }
  const m = e.target.closest && e.target.closest(".menu");
  if (m && (e.key === "ArrowDown" || e.key === "ArrowUp")){
    e.preventDefault(); const it = [...m.querySelectorAll('[role="menuitem"]')], i = it.indexOf(document.activeElement);
    it[(i + (e.key === "ArrowDown" ? 1 : -1) + it.length) % it.length].focus();
  }
  /* drawer: arrow keys move between findings when focus is not in a text field */
  if (drawer.isOpen() && !/^(TEXTAREA|INPUT|SELECT)$/.test(document.activeElement.tagName) && (e.key === "ArrowLeft" || e.key === "ArrowRight") && !tour.el){
    const ctx = drawer.context(); if (!ctx || ctx.kind !== "finding") return;
    const rtl = document.documentElement.dir === "rtl", fwd = e.key === (rtl ? "ArrowLeft" : "ArrowRight");
    const b = document.querySelector(`.dw-nav [data-action="open-f"]:${fwd ? "last-of-type" : "first-of-type"}`);
    if (b && !b.disabled) b.click();
  }
});

document.addEventListener("input", e => {
  const ta = e.target.closest("[data-patch]");
  if (ta){ const hit = locate(Number(ta.dataset.patch)); if (hit) hit.f.patch = ta.value; return; }
  const t = e.target.dataset && e.target.dataset.filterQ;
  if (t){
    state.filter[t].q = e.target.value; const pos = e.target.selectionStart;
    rerenderTarget(t);
    const box = document.querySelector(`[data-filter-q="${t}"]`); if (box){ box.focus(); box.setSelectionRange(pos, pos); }
  }
});
document.addEventListener("change", e => {
  const t = e.target.dataset && e.target.dataset.filterRule;
  if (t){ state.filter[t].rule = e.target.value; rerenderTarget(t); }
});

function scanJSON(scan){
  return {
    tool:"CodeShield", engine:"rule-based v" + scan.engine + " + proof lab",
    generated_at:new Date().toISOString(), source:scan.source, target:scan.label,
    lines_scanned:scan.lines, files_scanned:scan.files, security_score:scan.score,
    summary:{ total:scan.summary.total, high:scan.summary.HIGH, medium:scan.summary.MEDIUM, low:scan.summary.LOW, verified:scan.summary.verified },
    findings:scan.findings.map(f => ({
      rule:f.ruleId, cwe:f.cwe, owasp:f.owasp, severity:f.severity, file:f.file, line:f.line, snippet:f.snippet,
      data_flow:f.flow ? { variable:f.flow.var, source_line:f.flow.sourceLine } : undefined,
      explanation:f.why_en, suggested_fix:f.fix_en, patched_code:f.patch, verification_test:f.proof,
      verification:f.verify ? { status:f.verify.status, at:f.verify.at, evidence:f.verify.evidence } : { status:"test_generated_not_run" }
    }))
  };
}
function downloadJSON(obj, name){
  downloadText(JSON.stringify(obj, null, 2), name, "application/json");
  toast(T("Downloaded ✓", "تم التنزيل ✓"), "success");
}

/* ---------------- dashboard (security indicators) ----------------
   Every number below is computed from the scans saved in this browser (IndexedDB) or from the
   engine's own labelled test suite. Formulas and denominators are shown with each indicator. */
const noData = (msg) => `<div class="nodata">${glyph("chart")}<span>${msg || T("Not enough data yet", "لا توجد بيانات كافية")}</span></div>`;
function fmtDate(iso, withTime = true){
  return new Date(iso).toLocaleString(state.lang === "ar" ? "ar-SA" : "en-GB", withTime ? { dateStyle:"medium", timeStyle:"short" } : { day:"numeric", month:"short" });
}
async function renderDashboard(){
  let rows = [];
  const box = $("dashBody");
  try { rows = await db.all(); } catch (e) {
    box.innerHTML = `<div class="card card-pad">${noData(T("This browser blocks local storage, so history is unavailable here.", "هذا المتصفح يمنع التخزين المحلي، لذلك السجل غير متاح هنا."))}</div>`;
    renderEngineBoard(); return;
  }
  const allF = rows.flatMap(r => r.findings || []);
  const verified = allF.filter(f => f.status === "verified").length;
  const last = rows[0], prev = rows[1];
  const lastVerified = last ? last.findings.filter(f => f.status === "verified").length : 0;
  const trend = rows.slice(0, 20).reverse();
  const sev = { HIGH:0, MEDIUM:0, LOW:0 }; allF.forEach(f => sev[f.severity] = (sev[f.severity] || 0) + 1);
  const counts = {}; allF.forEach(f => counts[f.rule] = (counts[f.rule] || 0) + 1);
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 7);
  $("dashMeta").innerHTML = rows.length ? `<span class="live-dot"></span>${T("Your local data", "بياناتك المحلية")} · ${nf(rows.length)} ${T("saved scans", "فحص محفوظ")} · ${T("last update", "آخر تحديث")} <bdi>${fmtDate(last.at)}</bdi>`
    : `<span class="live-dot off"></span>${T("No saved scans yet", "لا توجد فحوصات محفوظة بعد")}`;

  const vRate = allF.length ? verified / allF.length : null;
  const highShare = last && last.summary.total ? last.summary.HIGH / last.summary.total : null;
  box.innerHTML = `
    <div class="ticker" data-stagger>
      <div class="tk card" data-reveal="up">
        <div class="tk-h"><span>${T("Security score · latest scan", "مؤشر الأمان · آخر فحص")}</span>${last ? delta(last.score, prev ? prev.score : null) : ""}</div>
        <div class="tk-v">${last ? `<b data-count="${last.score}">${last.score}</b><small>/100</small>` : "—"}</div>
        <div class="tk-f">${trend.length >= 2 ? sparkline(trend.map(r => r.score)) : `<span class="note">${T("Run two scans to see a trend", "شغّل فحصين لتظهر الحركة")}</span>`}</div>
        <p class="formula">${T("Weighted open findings per 1,000 lines (high 10, medium 4, low 1), decaying from 100.", "الثغرات المفتوحة الموزونة لكل ١٠٠٠ سطر (عالية ١٠، متوسطة ٤، منخفضة ١)، تنقص من 100.")}</p>
      </div>
      <div class="tk card" data-reveal="up">
        <div class="tk-h"><span>${T("Findings · latest scan", "الثغرات · آخر فحص")}</span>${last ? delta(last.summary.total, prev ? prev.summary.total : null, { invert:true }) : ""}</div>
        <div class="tk-v">${last ? `<b data-count="${last.summary.total}">${last.summary.total}</b><small>${T("in", "في")} ${nf(last.lines)} ${T("lines", "سطر")}</small>` : "—"}</div>
        <div class="tk-f">${trend.length >= 2 ? sparkline(trend.map(r => r.summary.total), { min:0, max:Math.max(...trend.map(r => r.summary.total), 1) }).replace('class="spark', 'class="spark inv') : `<span class="note">${last ? `${last.summary.HIGH} ${T("high", "عالية")}` : ""}</span>`}</div>
        <p class="formula">${last ? `<bdi class="mono">${esc(last.label)}</bdi>` : T("No scan yet", "لا يوجد فحص بعد")}</p>
      </div>
      <div class="tk card" data-reveal="up">
        <div class="tk-h"><span>${T("Verified fixes · all scans", "الإصلاحات المُتحقَّقة · كل الفحوصات")}</span></div>
        <div class="tk-v">${vRate !== null ? `<b data-count="${(vRate * 100).toFixed(1)}" data-dec="${(vRate * 100) % 1 ? 1 : 0}" data-suffix="%">${Math.round(vRate * 100)}%</b>` : "—"}</div>
        <div class="tk-f">${vRate !== null ? `<span class="pbar"><i style="width:${vRate * 100}%"></i></span>` : ""}</div>
        <p class="formula">${allF.length ? T(`${verified} verified ÷ ${allF.length} recorded findings`, `${verified} مُتحقَّق ÷ ${allF.length} ثغرة مسجّلة`) : T("Not enough data yet", "لا توجد بيانات كافية")}</p>
      </div>
      <div class="tk card" data-reveal="up">
        <div class="tk-h"><span>${T("Scans recorded", "الفحوصات المسجّلة")}</span></div>
        <div class="tk-v">${rows.length ? `<b data-count="${rows.length}">${rows.length}</b>` : "0"}</div>
        <div class="tk-f"><span class="note">${rows.length ? `${T("since", "منذ")} <bdi>${fmtDate(rows[rows.length - 1].at, false)}</bdi>` : T("Every scan is saved here automatically", "كل فحص يُحفظ هنا تلقائيًا")}</span></div>
        <p class="formula">${rows.length ? `${rows.filter(r => r.source === "paste").length} ${T("pasted", "ملصوق")} · ${rows.filter(r => r.source === "github").length} GitHub · ${rows.filter(r => r.source === "upload").length} ${T("uploaded", "مرفوع")}` : "IndexedDB"}</p>
      </div>
    </div>

    <div class="dash-grid">
      <section class="card chart-card" data-reveal="up">
        <div class="panel-title"><h3>${T("Security score between scans", "تطوّر مؤشر الأمان بين الفحوصات")}</h3>${trend.length >= 2 ? `<span class="note">${T(`last ${trend.length} scans`, `آخر ${trend.length} فحص`)}</span>` : ""}</div>
        <div class="chart-wrap">${scoreChartHTML(trend)}</div>
      </section>
      <section class="card" data-reveal="up">
        <div class="panel-title"><h3>${T("Severity distribution", "توزيع الخطورة")}</h3><span class="note">${T("all recorded findings", "كل الثغرات المسجّلة")}</span></div>
        <div class="sev-board">${allF.length ? `${donut([{ v:sev.HIGH, cls:"high", label:sevLabel("HIGH") }, { v:sev.MEDIUM, cls:"medium", label:sevLabel("MEDIUM") }, { v:sev.LOW, cls:"low", label:sevLabel("LOW") }], { center:nf(allF.length), sub:T("findings", "ثغرة") })}
          <ul class="sev-legend">${["HIGH", "MEDIUM", "LOW"].map(k => `<li><i class="${k.toLowerCase()}"></i><span>${sevLabel(k)}</span><b>${nf(sev[k])}</b><em>${pct(sev[k], allF.length)}%</em></li>`).join("")}</ul>` : noData()}</div>
        ${allF.length ? `<p class="formula">${T(`Share = findings of that level ÷ ${allF.length} recorded findings. Rescans of the same code are counted again.`, `النسبة = ثغرات المستوى ÷ ${allF.length} ثغرة مسجّلة. إعادة فحص الكود نفسه تُحسب مرة أخرى.`)}</p>` : ""}
      </section>
    </div>

    <div class="dash-grid">
      <section class="card" data-reveal="up">
        <div class="panel-title"><h3>${T("Most frequent flaw types", "أكثر أنواع الثغرات تكرارًا")}</h3></div>
        <div class="bars">${top.length ? top.map(([id, n]) => { const r = RULES.find(x => x.id === id); return `<div class="bar-row"><span class="name" title="${esc(r ? ruleName(r) : id)}">${esc(r ? ruleName(r) : id)}</span><span class="bar ${r ? r.severity.toLowerCase() : ""}"><span style="--w:${n / top[0][1] * 100}%"></span></span><span class="num">${n}</span><span class="pc">${pct(n, allF.length)}%</span></div>`; }).join("") : noData()}</div>
      </section>
      <section class="card" data-reveal="up">
        <div class="panel-title"><h3>${T("Latest scan at a glance", "آخر فحص بنظرة")}</h3></div>
        <div class="gauges">${gauge(last && last.summary.total ? lastVerified / last.summary.total : null, { tone:"ok", label:T("Verified", "مُتحقَّق"), sub:T("verified", "مُتحقَّق") })}
          ${gauge(highShare, { tone:"danger", label:T("High share", "نسبة العالية"), sub:T("high severity", "عالية الخطورة") })}</div>
        <p class="formula">${last && last.summary.total ? T(`${lastVerified} of ${last.summary.total} verified · ${last.summary.HIGH} of ${last.summary.total} high`, `${lastVerified} من ${last.summary.total} مُتحقَّق · ${last.summary.HIGH} من ${last.summary.total} عالية`) : T("Not enough data yet", "لا توجد بيانات كافية")}</p>
      </section>
    </div>

    <section class="card" data-reveal="up">
      <div class="panel-title"><h3>${T("History", "السجل")}</h3>
        <div class="row"><button class="btn sm" id="histExport">${T("Export history", "تصدير السجل")}</button><button class="btn danger sm" id="histClear" ${rows.length ? "" : "disabled"}>${T("Clear history", "مسح السجل")}</button></div></div>
      <div class="table-wrap">${rows.length ? `<table class="tbl"><thead><tr>
        <th>${T("Date", "التاريخ")}</th><th>${T("Source", "المصدر")}</th><th>${T("Target", "الهدف")}</th><th>${T("Lines", "الأسطر")}</th>
        <th>${T("Findings", "الثغرات")}</th><th>${T("High", "عالية")}</th><th>${T("Verified", "مُتحقَّق")}</th><th>${T("Score", "المؤشر")}</th><th>${T("Change", "التغير")}</th><th></th></tr></thead><tbody>
      ${rows.map((r, i) => { const pv = rows[i + 1]; return `<tr>
        <td>${fmtDate(r.at)}</td>
        <td><span class="src-tag ${r.source}">${r.source === "github" ? "GitHub" : r.source === "upload" ? T("Uploaded", "مرفوع") : T("Pasted", "ملصوق")}</span></td>
        <td class="mono tgt" title="${esc(r.label)}">${esc(r.label)}</td><td>${nf(r.lines)}</td>
        <td>${r.summary.total}</td><td class="c-high">${r.summary.HIGH}</td>
        <td class="c-ok">${r.findings.filter(f => f.status === "verified").length}</td><td><b class="score-pill ${r.score >= 80 ? "ok" : r.score >= 50 ? "mid" : "bad"}">${r.score}</b></td>
        <td>${pv ? delta(r.score, pv.score) : `<span class="note">—</span>`}</td>
        <td><button class="icon-btn sm danger" data-action="del-scan" data-id="${r.id}" aria-label="${T("Delete", "حذف")}">✕</button></td></tr>`; }).join("")}
      </tbody></table>` : `<div class="empty"><div class="big">${tile("folder", "navy")}</div><b>${T("No scans yet", "لا توجد فحوصات بعد")}</b><p class="note">${T("Every scan you run is saved here, in this browser only.", "كل فحص تشغّله يُحفظ هنا، في هذا المتصفح فقط.")}</p><button class="btn primary sm" data-go="scanner">${T("Run your first scan", "شغّل أول فحص")}</button></div>`}</div>
    </section>`;
  $("histClear").addEventListener("click", async () => {
    const ok = await confirmBox({ title:T("Clear history?", "مسح السجل؟"), text:T("Delete all saved scans from this browser? This cannot be undone.", "حذف كل الفحوصات المحفوظة من هذا المتصفح؟ لا يمكن التراجع."), ok:T("Delete all", "احذف الكل"), danger:true });
    if (!ok) return;
    try { await db.clear(); } catch (e) {}
    renderDashboard(); toast(T("History cleared.", "تم مسح السجل."), "info");
  });
  $("histExport").addEventListener("click", async () => {
    try { downloadJSON({ tool:"CodeShield", exported_at:new Date().toISOString(), scans:await db.all() }, "codeshield-history.json"); } catch (e) { toast(T("Could not export.", "تعذّر التصدير."), "error"); }
  });
  renderEngineBoard();
  reveal(box); armGauges(box);
  box.querySelectorAll(".bar span").forEach(s => requestAnimationFrame(() => s.style.width = s.style.getPropertyValue("--w")));
}

/* engine self-test board (data from the labelled test suite, not from the user's scans) */
function renderEngineBoard(){
  const b = getBench(), el = $("engineBoard"); if (!el) return;
  const pass = (b.tp + b.tn) / b.total, tested = RULES.filter(r => { const p = b.per[r.id]; return p && (p.tp + p.fn + p.fp + p.tn) > 0; }).length;
  const clean = RULES.filter(r => { const p = b.per[r.id]; return p && !p.fn && !p.fp; }).length;
  el.innerHTML = `
    <div class="panel-title"><h3>${glyph("flask")} ${T("Engine self-test", "الاختبار الذاتي للمحرك")}</h3><span class="data-tag">${T("Engine test data — not your scans", "بيانات اختبار المحرك — ليست من فحوصاتك")}</span></div>
    <div class="gauges four">
      ${gauge(pass, { tone:"ok", label:T("Cases passed", "حالات ناجحة"), sub:T("cases passed", "حالات ناجحة") })}
      ${gauge(b.detection, { tone:"accent", label:T("Detection", "الاكتشاف"), sub:T("detection", "الاكتشاف") })}
      ${gauge(b.precision, { tone:"info", label:T("Precision", "الدقة"), sub:T("precision", "الدقة") })}
      ${gauge(b.falsePositiveRate, { tone:"warn", label:T("False alarms", "إنذار كاذب"), sub:T("false alarms", "إنذار كاذب") })}
    </div>
    <div class="formula-grid">
      <p class="formula">${T(`Cases passed = (${b.tp} caught + ${b.tn} correctly silent) ÷ ${b.total} cases`, `الحالات الناجحة = (${b.tp} مكتشفة + ${b.tn} سليمة بصمت صحيح) ÷ ${b.total} حالة`)}</p>
      <p class="formula">${T(`Detection = ${b.tp} ÷ ${b.positives} vulnerable cases`, `الاكتشاف = ${b.tp} ÷ ${b.positives} حالة مصابة`)}</p>
      <p class="formula">${T(`Precision = ${b.tp} ÷ ${b.tp + b.fp} reported`, `الدقة = ${b.tp} ÷ ${b.tp + b.fp} نتيجة مُبلَّغ عنها`)}</p>
      <p class="formula">${T(`False alarms = ${b.fp} ÷ ${b.negatives} safe cases`, `الإنذار الكاذب = ${b.fp} ÷ ${b.negatives} حالة سليمة`)}</p>
    </div>
    <div class="eng-strip"><span><b>${tested}</b> / ${RULES.length} ${T("rules tested", "قاعدة مُختبَرة")}</span><span><b>${clean}</b> ${T("rules with no misses or false alarms", "قاعدة بلا أخطاء")}</span><span><b>${b.flowOk}/${b.flowTotal}</b> ${T("data-flow cases", "حالة تدفّق بيانات")}</span><span class="note">${T(`run in ${b.ms} ms when this page loaded`, `شُغّلت في ${b.ms} ms عند فتح الصفحة`)}</span></div>`;
  armGauges(el);
}

function scoreChartHTML(pts){
  if (pts.length < 2) return noData(T("Run at least two scans to see the trend.", "شغّل فحصين على الأقل لتظهر حركة المؤشر."));
  const W = 560, H = 230, L = 34, R = 14, Tp = 16, B = 30, xs = i => L + i * (W - L - R) / (pts.length - 1), ys = v => Tp + (1 - v / 100) * (H - Tp - B);
  const line = pts.map((r, i) => `${i ? "L" : "M"}${xs(i).toFixed(1)},${ys(r.score).toFixed(1)}`).join(" ");
  const area = `${line} L${xs(pts.length - 1).toFixed(1)},${H - B} L${L},${H - B} Z`;
  const d = r => new Date(r.at).toLocaleDateString(state.lang === "ar" ? "ar-SA" : "en-GB", { day:"numeric", month:"short" });
  const sc = pts.map(p => p.score), mx = Math.max(...sc), mn = Math.min(...sc), avg = Math.round(sc.reduce((a, b) => a + b, 0) / sc.length);
  const first = sc[0], last = sc[sc.length - 1], diff = last - first;
  return `<svg class="score-chart" viewBox="0 0 ${W} ${H}" dir="ltr" role="img" aria-label="${T("Security score per scan", "مؤشر الأمان لكل فحص")}">
      <defs><linearGradient id="scoreFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".30"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>
      ${[0, 50, 80, 100].map(v => `<line x1="${L}" x2="${W - R}" y1="${ys(v)}" y2="${ys(v)}" class="grid ${v === 80 ? "goal" : ""}"/><text x="${L - 6}" y="${ys(v) + 4}" class="axis" text-anchor="end">${v}</text>`).join("")}
      <path d="${area}" fill="url(#scoreFill)" class="area"/><path d="${line}" class="line" pathLength="1"/>
      ${pts.map((r, i) => `<g class="pt"><circle cx="${xs(i)}" cy="${ys(r.score)}" r="4.5" class="${r.score >= 80 ? "ok" : r.score >= 50 ? "mid" : "bad"}"/><circle cx="${xs(i)}" cy="${ys(r.score)}" r="13" class="hit"><title>${d(r)} · ${esc(r.label)}: ${r.score}</title></circle></g>
        <text x="${xs(i)}" y="${H - 9}" class="axis" text-anchor="${i === 0 ? "start" : i === pts.length - 1 ? "end" : "middle"}">${pts.length <= 6 || i % Math.ceil(pts.length / 6) === 0 || i === pts.length - 1 ? d(r) : ""}</text>`).join("")}
    </svg>
    <div class="chart-stats"><span>${T("High", "الأعلى")} <b>${mx}</b></span><span>${T("Low", "الأدنى")} <b>${mn}</b></span><span>${T("Average", "المتوسط")} <b>${avg}</b></span>
      <span>${T("First → latest", "الأول ← الأخير")} ${delta(last, first)}</span></div>`;
}

/* ---------------- rules knowledge base ---------------- */
const ruleF = { q:"", sev:"ALL", cat:"", cwe:"", ecc:"" };
let bench = null;
function getBench(){ if (!bench){ const t0 = performance.now(); bench = runBenchmark(); bench.ms = Math.round(performance.now() - t0); } return bench; }
function testStatus(id){
  const p = getBench().per[id]; if (!p || !(p.tp + p.fn + p.fp + p.tn)) return { cls:"none", text:T("No test cases", "لا توجد حالات اختبار") };
  const ok = !p.fn && !p.fp;
  return { cls:ok ? "pass" : "fail", text:ok ? T(`Passed ${p.tp + p.tn}/${p.tp + p.tn} cases`, `اجتاز ${p.tp + p.tn}/${p.tp + p.tn} حالة`) : T(`${p.fn} missed · ${p.fp} false alarms`, `${p.fn} فائتة · ${p.fp} إنذار كاذب`), p };
}
function ruleMatches(r){
  const q = ruleF.q.trim().toLowerCase();
  return (ruleF.sev === "ALL" || r.severity === ruleF.sev) && (!ruleF.cat || owaspCode(r.owasp) === ruleF.cat)
    && (!ruleF.cwe || r.cwe === ruleF.cwe) && (!ruleF.ecc || ncaFor(r.id).some(c => c.id === ruleF.ecc))
    && (!q || [r.en, r.ar, r.cwe, r.owasp, r.id, ...ncaFor(r.id).map(c => c.id)].join(" ").toLowerCase().includes(q));
}
function renderRules(){
  const list = RULES.filter(ruleMatches);
  const cats = [...new Set(RULES.map(r => owaspCode(r.owasp)))].sort();
  const cwes = [...new Set(RULES.map(r => r.cwe))].sort((a, b) => parseInt(a.slice(4)) - parseInt(b.slice(4)));
  const eccs = Object.keys(NCA_CONTROLS);
  const sevN = s => RULES.filter(r => s === "ALL" || r.severity === s).length;
  $("ruleStats").innerHTML = `<span><b>${RULES.length}</b> ${T("rules", "قاعدة")}</span><span><b>${cwes.length}</b> CWE</span><span><b>${cats.length}</b> ${T("OWASP categories", "فئة OWASP")}</span><span><b>${eccs.length}</b> ${T("NCA controls", "ضوابط الهيئة")}</span><span><b>${DATAFLOW_RULES.size}</b> ${T("with data-flow tracking", "مع تتبّع تدفّق البيانات")}</span>`;
  $("ruleFilters").innerHTML = `
    <div class="seg" role="group" aria-label="${T("Severity", "الخطورة")}">${["ALL", "HIGH", "MEDIUM", "LOW"].map(s => `<button class="fchip ${s.toLowerCase()} ${ruleF.sev === s ? "on" : ""}" aria-pressed="${ruleF.sev === s}" data-action="rf-sev" data-sev="${s}">${s === "ALL" ? T("All", "الكل") : `<i></i>${sevLabel(s)}`} <b>${sevN(s)}</b></button>`).join("")}</div>
    <select class="select sm" data-rf="cat" aria-label="${T("Vulnerability type (OWASP)", "نوع الثغرة (OWASP)")}"><option value="">${T("All types (OWASP)", "كل الأنواع (OWASP)")}</option>${cats.map(c => `<option value="${c}" ${ruleF.cat === c ? "selected" : ""}>${c} · ${esc(T(...(OWASP_2021[c] || [c, c])))}</option>`).join("")}</select>
    <select class="select sm" data-rf="cwe" aria-label="CWE"><option value="">${T("All CWE", "كل CWE")}</option>${cwes.map(c => `<option value="${c}" ${ruleF.cwe === c ? "selected" : ""}>${c}</option>`).join("")}</select>
    <select class="select sm" data-rf="ecc" aria-label="ECC-2:2024"><option value="">${T("All NCA controls", "كل ضوابط الهيئة")}</option>${eccs.map(c => `<option value="${c}" ${ruleF.ecc === c ? "selected" : ""}>ECC ${c}</option>`).join("")}</select>
    <span class="note">${T(`Showing ${list.length} of ${RULES.length}`, `يعرض ${list.length} من ${RULES.length}`)}</span>
    ${list.length !== RULES.length ? `<button class="linkbtn" data-action="rf-clear">${T("Clear filters", "إزالة التصفية")}</button>` : ""}`;
  $("ruleList").innerHTML = list.length ? list.map(r => {
    const ts = testStatus(r.id), nca = ncaFor(r.id);
    return `<button class="rule-card sev-${r.severity.toLowerCase()}" data-action="open-rule" data-rule-id="${r.id}" data-reveal="up">
      <span class="rc-top"><span class="sev-badge ${r.severity.toLowerCase()}">${sevLabel(r.severity)}</span><span class="mono rc-id">${r.id}</span></span>
      <b class="rc-name">${esc(ruleName(r))}</b>
      <span class="rc-desc">${esc(T(r.why_en, r.why_ar).split(/(?<=[.!؟?])\s/)[0])}</span>
      <span class="rc-chips"><span class="chip mono">${r.cwe}</span><span class="chip mono" title="${esc(r.owasp)}">${owaspCode(r.owasp)}</span>${nca.map(c => `<span class="chip nca mono">ECC ${c.id}</span>`).join("")}${DATAFLOW_RULES.has(r.id) ? `<span class="chip flow">⇢ ${T("data flow", "تدفّق")}</span>` : ""}</span>
      <span class="rc-test ${ts.cls}">${ts.cls === "pass" ? "✓" : ts.cls === "fail" ? "!" : "–"} ${ts.text}</span>
    </button>`; }).join("") : `<div class="empty">${T("No rule matches these filters.", "لا توجد قاعدة تطابق هذه التصفية.")} <button class="linkbtn" data-action="rf-clear">${T("Clear filters", "إزالة التصفية")}</button></div>`;
  reveal($("ruleList"));
}
function ruleDrawerHTML(r){
  const doc = RULE_DOCS[r.id] || {}, ts = testStatus(r.id), nca = ncaFor(r.id), atk = ATTACKS[r.id];
  const bad = CASES.find(c => c.rule === r.id && c.vuln && !c.flow) || CASES.find(c => c.rule === r.id && c.vuln);
  const good = bad && (CASES.find(c => c.rule === r.id && !c.vuln && c.lang === bad.lang) || CASES.find(c => c.rule === r.id && !c.vuln));
  const sec = (n, title, body, cls = "") => `<section class="kb-sec ${cls}" data-dstag><h3><span class="n">${n}</span>${title}</h3>${body}</section>`;
  const idx = RULES.filter(ruleMatches), i = idx.findIndex(x => x.id === r.id), prev = idx[i - 1], next = idx[i + 1];
  return `
    <header class="dw-head sev-${r.severity.toLowerCase()}">
      <div class="dw-top"><span class="sev-badge ${r.severity.toLowerCase()}">${sevLabel(r.severity)}</span><span class="chip mono">${r.id}</span>
        <span class="dw-nav">${i >= 0 ? `<button class="icon-btn sm" data-action="open-rule" data-rule-id="${prev ? prev.id : ""}" ${prev ? "" : "disabled"} aria-label="${T("Previous rule", "القاعدة السابقة")}">${glyph("prev")}</button><span class="mono">${i + 1} / ${idx.length}</span><button class="icon-btn sm" data-action="open-rule" data-rule-id="${next ? next.id : ""}" ${next ? "" : "disabled"} aria-label="${T("Next rule", "القاعدة التالية")}">${glyph("next")}</button>` : ""}</span>
        <button class="icon-btn sm drawer-x" data-drawer-close aria-label="${T("Close", "إغلاق")}">✕</button></div>
      <h2 id="drawerTitle" tabindex="-1" data-drawer-focus>${esc(ruleName(r))}</h2>
      <div class="dw-chips"><span class="chip mono">${r.cwe}</span><span class="chip mono">${esc(r.owasp)}</span>${nca.map(c => `<span class="chip nca mono">ECC ${c.id}</span>`).join("")}<span class="rc-test ${ts.cls}">${ts.text}</span></div>
    </header>
    <div class="dw-pane kb">
      ${sec(1, T("What is it?", "ما هي الثغرة؟"), `<p class="prose">${arText(T(r.why_en, r.why_ar))}</p>`)}
      ${sec(2, T("How does it happen?", "كيف تحدث؟"), `<p class="prose">${arText(T(doc.how_en || "", doc.how_ar || ""))}</p>${atk ? `<div class="attack-in"><span>${T("Attacker sends", "المهاجم يرسل")}</span><code dir="ltr">${esc(atk.input)}</code></div><p class="prose sm">${arText(T(atk.en, atk.ar))}</p>` : ""}`)}
      ${sec(3, T("Why is it dangerous?", "لماذا تعتبر خطيرة؟"), `<p class="prose">${T(`Severity: <b>${sevLabel(r.severity)}</b>. `, `مستوى الخطورة: <b>${sevLabel(r.severity)}</b>. `)}${arText(T(r.why_en.split(/(?<=\.)\s/).slice(1).join(" ") || r.why_en, r.why_ar.split(/(?<=\.)\s/).slice(1).join(" ") || r.why_ar))}</p>`)}
      ${bad ? sec(4, T("Unsafe vs safe code", "كود غير آمن وكود آمن"), `<div class="compare">
        <figure class="cblock bad"><figcaption><span class="cb-ic">✗</span>${T("Unsafe", "غير آمن")}<span class="cb-lang">${LANGS[bad.lang] || bad.lang}</span></figcaption><pre dir="ltr"><code>${esc(bad.code)}</code></pre></figure>
        ${good ? `<figure class="cblock good"><figcaption><span class="cb-ic">✓</span>${T("Safe", "آمن")}<span class="cb-lang">${LANGS[good.lang] || good.lang}</span></figcaption><pre dir="ltr"><code>${esc(good.code)}</code></pre></figure>` : ""}</div>
        <p class="note">${T("Both come from CodeShield's labelled test set: the engine must flag the first and stay quiet on the second.", "المثالان من مجموعة اختبار كودشيلد: يجب أن يكتشف المحرك الأول ويسكت عن الثاني.")}</p>`) : ""}
      ${sec(5, T("How to fix it", "كيف تُصلح؟"), `<div class="callout ok"><p>${arText(T(r.fix_en, r.fix_ar))}</p></div>`)}
      ${sec(6, T("How the engine detects it", "كيف يكتشفها المحرك؟"), `<p class="prose">${arText(T(doc.detect_en || "", doc.detect_ar || ""))}</p><p class="note">${DATAFLOW_RULES.has(r.id) ? T("Also followed by data-flow tracking across lines, functions and files.", "تُتتبَّع أيضًا بتدفّق البيانات عبر الأسطر والدوال والملفات.") : T("Line rule only (no data-flow tracking for this rule).", "قاعدة سطرية فقط (لا يوجد تتبّع تدفّق بيانات لهذه القاعدة).")}</p>`)}
      ${sec(7, T("Standards", "المعايير المرتبطة"), `<div class="std-grid"><div class="std-item"><small>CWE</small><b class="mono">${r.cwe}</b></div><div class="std-item"><small>OWASP Top 10 (2021)</small><b class="mono">${esc(r.owasp)}</b></div></div>${ncaBoxHTML(r.id)}`)}
      ${sec(8, T("Limits — what it may miss", "حدود القاعدة — ما قد لا تكتشفه"), `<div class="callout warn"><p>${arText(T(doc.limits_en || "", doc.limits_ar || ""))}</p><small>${esc(T(ENGINE_LIMITS.en, ENGINE_LIMITS.ar))}</small></div>`)}
      ${ts.p ? sec(9, T("Test results", "نتائج الاختبار"), `<div class="test-grid"><span class="ok"><b>${ts.p.tp}</b>${T("caught", "اكتُشفت")}</span><span class="${ts.p.fn ? "bad" : ""}"><b>${ts.p.fn}</b>${T("missed", "فاتت")}</span><span class="${ts.p.fp ? "bad" : ""}"><b>${ts.p.fp}</b>${T("false alarms", "إنذار كاذب")}</span><span><b>${ts.p.tn}</b>${T("correctly silent", "سليمة صحيحة")}</span></div>`) : ""}
      <div class="row" data-dstag><button class="btn primary sm" data-go="learn" data-ac="open" data-rule="${r.id}">${glyph("book")} ${T("Open the lesson", "افتح الدرس")}</button></div>
    </div>`;
}
function openRule(id){
  const r = RULES.find(x => x.id === id); if (!r) return;
  drawer.open(ruleDrawerHTML(r), { kind:"rule", id });
}
document.addEventListener("change", e => { const k = e.target.dataset && e.target.dataset.rf; if (k){ ruleF[k] = e.target.value; renderRules(); } });

/* ---------------- accuracy (benchmark) ---------------- */
function renderBenchmark(rerun){
  if (rerun) bench = null;
  const b = getBench(), p = x => (x * 100).toFixed(1).replace(/\.0$/, "") + "%";
  const sa = $("statAcc"); if (sa){ sa.dataset.count = (b.detection * 100).toFixed(1); sa.dataset.dec = (b.detection * 100) % 1 ? 1 : 0; sa.dataset.suffix = "%"; sa.textContent = p(b.detection); delete sa.dataset.counted; }
  $("benchBox").innerHTML = `
    <div class="gauges four card card-pad">
      ${gauge(b.detection, { tone:"ok", label:T("Detection rate", "معدّل الاكتشاف"), sub:`${b.tp}/${b.positives} ${T("caught", "مكتشفة")}` })}
      ${gauge(b.precision, { tone:"info", label:T("Precision", "الدقة"), sub:T("reported are real", "النتائج الحقيقية") })}
      ${gauge(b.falsePositiveRate, { tone:"warn", label:T("False-positive rate", "الإنذار الكاذب"), sub:`${b.fp}/${b.negatives} ${T("safe cases", "حالة سليمة")}` })}
      ${gauge(b.flowTotal ? b.flowOk / b.flowTotal : null, { tone:"accent", label:T("Data-flow cases", "حالات تدفّق البيانات"), sub:`${b.flowOk}/${b.flowTotal}` })}
    </div>
    <div class="card" style="margin-top:14px">
      <div class="panel-title"><h3>${T("Per rule", "لكل قاعدة")}</h3>
        <div class="row"><span class="note">${b.total} ${T("cases", "حالة")} · ${b.ms} ms</span><button class="btn sm" data-action="run-bench">↻ ${T("Run again", "أعد التشغيل")}</button></div></div>
      <div class="table-wrap"><table class="tbl"><thead><tr><th>${T("Rule", "القاعدة")}</th><th>CWE</th><th>${T("Caught", "اكتُشف")}</th><th>${T("Missed", "فات")}</th><th>${T("False alarms", "إنذار كاذب")}</th><th>${T("Correctly silent", "سليم وصحيح")}</th><th>${T("Status", "الحالة")}</th></tr></thead><tbody>
      ${RULES.map(r => { const q = b.per[r.id] || { tp:0, fn:0, fp:0, tn:0 }, ok = !q.fn && !q.fp; return `<tr><td><button class="linkbtn" data-action="open-rule" data-rule-id="${r.id}">${esc(ruleName(r))}</button></td><td class="mono">${r.cwe}</td>
        <td class="c-ok">${q.tp}</td><td class="${q.fn ? "c-high" : "muted"}">${q.fn}</td><td class="${q.fp ? "c-high" : "muted"}">${q.fp}</td><td>${q.tn}</td><td><span class="rc-test ${ok ? "pass" : "fail"}">${ok ? "✓" : "!"}</span></td></tr>`; }).join("")}
      </tbody></table></div>
    </div>
    ${b.misses.length ? `<div class="card card-pad" style="margin-top:12px"><div class="dw-label">${T("Cases the engine gets wrong", "حالات يخطئ فيها المحرك")}</div>${b.misses.map(m => `<pre class="code-ctx" dir="ltr" style="margin-top:6px">${m.kind === "missed" ? "MISSED" : "FALSE POSITIVE"} · ${m.rule}\n${esc(m.code)}</pre>`).join("")}</div>` : ""}
    <p class="note" style="margin-top:12px">${T("Honest note: this is CodeShield's own labelled test set, written alongside the rules — a regression check, not an independent benchmark. Real-world accuracy will be lower; measuring against the OWASP Benchmark is on the roadmap.",
      "ملاحظة بصراحة: هذه مجموعة اختبار خاصة بكودشيلد كُتبت مع القواعد — هدفها كشف أي تراجع، وليست معيارًا مستقلًا. الدقة في المشاريع الحقيقية ستكون أقل، والقياس على OWASP Benchmark ضمن خارطة الطريق.")}</p>`;
  armGauges($("benchBox"));
}

/* ---------------- guided demo (exhibition tour) ---------------- */
const tour = { i:-1, el:null, focus:null };
const tourSqli = () => state.scans.scan && state.scans.scan.findings.find(f => f.ruleId === "SQLI");
const TOUR = [
  { title:["Paste your code", "الصق كودك"],
    text:() => T("We'll use a small Python file with real-world mistakes. You can paste any Python, JavaScript, PHP, Ruby or shell code here.",
                 "نستخدم ملف بايثون صغيرًا فيه أخطاء أمنية شائعة. ويمكنك لصق أي كود Python أو JavaScript أو PHP أو Ruby أو Shell هنا."),
    run:() => { go("scanner"); state.filter.scan = blankFilter(); state.scans.scan = null; drawer.close(); renderScanFindings(); $("codeInput").value = SAMPLES.python; $("langHint").value = "python"; editor && editor.refresh(); setEditorMarks(); scanStatus("idle"); },
    target:() => $("codeShell") },
  { title:["Scan", "افحص"],
    text:() => { const s = state.scans.scan.summary;
      return T(`${s.total} vulnerabilities found in under a second, ${s.HIGH} of them high severity. ${RULES.length} rules check every line, and data-flow tracking follows untrusted input across lines, functions and files. Nothing was sent to a server.`,
               `اكتُشفت ${s.total} ثغرة في أقل من ثانية، منها ${s.HIGH} عالية الخطورة. ${RULES.length} قاعدة تفحص كل سطر، ومتتبّع البيانات يلاحق المدخل غير الموثوق عبر الأسطر والدوال والملفات. ولم يُرسل أي شيء لأي خادم.`); },
    run:() => runScan({ instant:true, quiet:true }), target:() => $("scanSummary") },
  { title:["Understand it", "افهم الثغرة"],
    text:() => T("SQL injection: user input is glued into a database query. Every finding opens in a side panel with its severity, CWE, the exact line, and why it is dangerous, in full Arabic.",
                 "حقن SQL: مدخل المستخدم ملصوق داخل استعلام قاعدة البيانات. كل ثغرة تُفتح في لوحة جانبية مع خطورتها ورقمها في CWE والسطر بالضبط وشرح بالعربي لسبب خطورتها."),
    run:() => { const f = tourSqli(); if (f) openFinding(f.id, "overview"); }, target:() => document.querySelector(".drawer-panel") },
  { title:["Fix it", "أصلحها"],
    text:() => T("CodeShield drafts the fixed code next to the original: the value is passed as a parameter, so the database never treats it as SQL. You can edit the fix before checking it.",
                 "كودشيلد يجهّز الكود المعدَّل بجانب الأصل: القيمة تُمرَّر كمعامل منفصل، فلا تعاملها قاعدة البيانات كأمر SQL. ويمكنك تعديل الإصلاح قبل التحقق منه."),
    run:() => { const f = tourSqli(); if (f) openFinding(f.id, "fix"); }, target:() => document.getElementById("dwLab") },
  { title:["Prove it", "أثبت الإصلاح"],
    text:() => T(`The Proof Lab re-scans both versions: the original FAILS (the flaw is real), the fixed code PASSES all ${RULES.length} rules. Only then is the fix marked verified, with timestamped evidence.`,
                 `مختبر الإثبات يعيد فحص النسختين: الأصل يفشل (أي أن الثغرة حقيقية)، والمعدَّل ينجح في كل القواعد الـ${RULES.length}. بعدها فقط يصبح الإصلاح «مُتحقَّقًا منه»، مع دليل مسجّل بالوقت.`),
    run:() => { const f = tourSqli(); if (f){ verifyFinding(f); openFinding(f.id, "fix"); rerenderFinding(f.id); } }, target:() => document.querySelector(".drawer-body .proof-steps") },
  { title:["Your turn", "دورك"],
    text:() => T("Find it, fix it, prove it. Try your own code, scan a GitHub repository, or learn in the Academy.",
                 "اكتشفها، أصلحها، وأثبت الإصلاح. جرّب كودك أنت، أو افحص مستودع GitHub، أو تعلّم في الأكاديمية."),
    run:() => {}, target:() => null,
    extra:() => `<div class="tour-links"><button class="btn soft sm" data-tour="own">${T("Try my own code", "أجرّب كودي")}</button><button class="btn soft sm" data-tour="github">GitHub</button><button class="btn soft sm" data-tour="learn">${T("Academy", "الأكاديمية")}</button></div>` }
];
function tourFocus(el){
  if (tour.focus) tour.focus.classList.remove("tour-focus");
  tour.focus = el || null;
  if (el){ el.classList.add("tour-focus"); el.scrollIntoView({ behavior:reduceMotion() ? "auto" : "smooth", block:"start" }); }
}
function tourRender(){
  const s = TOUR[tour.i], n = TOUR.length;
  tour.el.innerHTML = `
    <div class="tour-top"><span class="tour-step">${T("Step", "خطوة")} ${tour.i + 1} / ${n}</span>
      <div class="tour-dots">${TOUR.map((_, k) => `<span class="${k === tour.i ? "on" : k < tour.i ? "done" : ""}"></span>`).join("")}</div>
      <button class="tour-x" data-tour="close" aria-label="${T("Close demo", "إغلاق العرض")}">✕</button></div>
    <h3>${T(s.title[0], s.title[1])}</h3>
    <p>${esc(s.text())}</p>
    ${s.extra ? s.extra() : ""}
    <div class="tour-nav">
      <button class="btn sm" data-tour="back" ${tour.i ? "" : "disabled"}>${T("Back", "السابق")}</button>
      <button class="btn primary sm" data-tour="next">${tour.i === n - 1 ? T("Finish", "إنهاء") : T("Next", "التالي")}</button>
    </div>`;
  setTimeout(() => tourFocus(s.target()), 60);
}
function tourGo(i){
  if (i < 0 || i >= TOUR.length) return;
  if (i < tour.i) for (let k = 0; k <= i; k++) TOUR[k].run();
  else for (let k = tour.i + 1; k <= i; k++) TOUR[k].run();
  tour.i = i; tourRender();
}
function tourClose(){
  tourFocus(null);
  if (tour.el){ tour.el.remove(); tour.el = null; }
  tour.i = -1;
  document.body.classList.remove("touring");
  if (location.hash === "#demo") history.replaceState(null, "", "#scanner");
}
function demo(){
  if (!tour.el){
    tour.el = document.createElement("div"); tour.el.className = "tour"; tour.el.setAttribute("role", "dialog"); tour.el.setAttribute("aria-live", "polite");
    tour.el.setAttribute("aria-label", T("Guided demo", "جولة تعريفية"));
    document.body.appendChild(tour.el);
  }
  document.body.classList.add("touring");
  $("welcome").classList.remove("show");
  tour.i = -1; tourGo(0);
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-tour]"); if (!b) return;
  const a = b.dataset.tour;
  if (a === "next") tour.i === TOUR.length - 1 ? tourClose() : tourGo(tour.i + 1);
  else if (a === "back") tourGo(tour.i - 1);
  else if (a === "close") tourClose();
  else if (a === "own"){ tourClose(); drawer.close(); go("scanner"); $("codeInput").value = ""; state.scans.scan = null; renderScanFindings(); editor && editor.refresh(); setEditorMarks(); scanStatus("idle"); $("codeInput").focus(); }
  else { tourClose(); go(a); }
});
document.addEventListener("keydown", e => {
  if (!tour.el || /^(TEXTAREA|INPUT|SELECT)$/.test(document.activeElement.tagName)) return;
  const rtl = document.documentElement.dir === "rtl";
  if (e.key === "Escape") tourClose();
  else if (e.key === "Enter" || e.key === (rtl ? "ArrowLeft" : "ArrowRight")){ e.preventDefault(); tour.i === TOUR.length - 1 ? tourClose() : tourGo(tour.i + 1); }
  else if (e.key === (rtl ? "ArrowRight" : "ArrowLeft")){ e.preventDefault(); tourGo(tour.i - 1); }
});

/* ---------------- share a scan ----------------
   The pasted code travels inside the link's #fragment, which browsers never send to a server. */
const SHARE_MAX = 8000;
const b64url = s => { const b = new TextEncoder().encode(s); let bin = ""; for (let i = 0; i < b.length; i++) bin += String.fromCharCode(b[i]); return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const unb64url = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)));
function shareBar(scan){
  if (!scan || scan.source !== "paste") return "";
  return `<div class="sharebar"><button class="linkbtn" data-action="share-scan">${glyph("link")} ${T("Share this scan", "شارك هذا الفحص")}</button>
    <span class="note">${T("The code goes inside the link itself, not to any server. Don't share it if the code holds real secrets.", "الكود يوضع داخل الرابط نفسه ولا يذهب لأي خادم. لا تشاركه إذا كان فيه أسرار حقيقية.")}</span></div>`;
}
function shareScan(){
  const scan = state.scans.scan; if (!scan || !scan.code) return;
  if (scan.code.length > SHARE_MAX){ toast(T(`Too long to share (over ${SHARE_MAX} characters).`, `الكود أطول من أن يُشارك (أكثر من ${SHARE_MAX} حرف).`), "warn"); return; }
  const url = `${location.origin}${location.pathname}#scan=${b64url(scan.code)}&l=${scan.lang || ""}`;
  copyText(url, T("Link copied ✓ anyone who opens it sees this scan.", "تم نسخ الرابط ✓ أي شخص يفتحه يرى هذا الفحص."));
}
function openShared(){
  const m = location.hash.match(/^#scan=([A-Za-z0-9_-]+)(?:&l=(\w*))?/); if (!m) return false;
  try {
    const code = unb64url(m[1]); go("scanner", false);
    $("codeInput").value = code; if (m[2] && LANGS[m[2]]) $("langHint").value = m[2];
    editor && editor.refresh();
    runScan({ quiet:true }); toast(T("Opened a shared scan.", "انفتح فحص مُشارَك معك."), "info");
  } catch (e) { go("scanner", false); toast(T("This shared link is damaged.", "رابط المشاركة هذا تالف."), "error"); }
  return true;
}

/* ---------------- pre-launch checklist ----------------
   Manual ticks: they record what the developer confirmed, not an automatic check. */
const CHECKS = [
  { id:"input", ic:["code", "navy"], group:["Input protection", "حماية المدخلات"], items:[
    { id:"sql", rule:"SQLI", en:["Parameterised queries everywhere", "Every database query passes values as parameters, never by building strings."], ar:["استعلامات معلمنة في كل مكان", "كل استعلامات قاعدة البيانات تمرّر القيم كمعاملات، دون دمج نصوص."] },
    { id:"xss", rule:"XSS", en:["Output is escaped", "User input is escaped (or set as text) before it is shown on a page."], ar:["ترميز المخرجات", "مدخلات المستخدم تُرمَّز (أو تُعرض كنص) قبل ظهورها في الصفحة."] },
    { id:"validate", en:["Server-side validation", "Type, length and format of every input are checked on the server, not only in the browser."], ar:["تحقّق من جهة الخادم", "نوع كل مدخل وطوله وصيغته تُفحص على الخادم، لا في المتصفح فقط."] },
    { id:"upload", rule:"UPLOAD", en:["Safe file uploads", "Uploaded files are checked for type, size and name, and stored outside the web root."], ar:["رفع ملفات آمن", "الملفات المرفوعة يُتحقق من نوعها وحجمها واسمها، وتُحفظ خارج مجلد الموقع العام."] },
    { id:"paths", rule:"PATH", en:["No raw paths from users", "File paths built from user input are validated and kept inside an allowed folder."], ar:["لا مسارات خام من المستخدم", "مسارات الملفات القادمة من المستخدم يُتحقق منها وتبقى داخل مجلد مسموح."] } ] },
  { id:"auth", ic:["key", "amber"], group:["Authentication & authorisation", "المصادقة والصلاحيات"], items:[
    { id:"authz", en:["Permissions checked on the server", "Every protected endpoint checks that the current user may do this action."], ar:["الصلاحيات تُفحص على الخادم", "كل نقطة وصول محمية تتحقق أن المستخدم الحالي مسموح له بهذا الإجراء."] },
    { id:"jwt", rule:"JWT", en:["Token signatures verified", "JWT and other tokens are always verified, with an expiry; the 'none' algorithm is rejected."], ar:["التحقق من توقيع الرموز", "رموز JWT وغيرها يُتحقق من توقيعها دائمًا مع مدة صلاحية، وتُرفض الخوارزمية none."] },
    { id:"cookies", rule:"COOKIE", en:["Secure session cookies", "Session cookies are Secure, HttpOnly and SameSite."], ar:["كعكات جلسة آمنة", "كعكات الجلسة فيها Secure و HttpOnly و SameSite."] },
    { id:"ratelimit", en:["Login is rate-limited", "Repeated failed logins are slowed down or temporarily locked."], ar:["تقييد محاولات الدخول", "محاولات الدخول الفاشلة المتكررة تُبطَّأ أو تُقفل مؤقتًا."] } ] },
  { id:"secrets", ic:["lock", "red"], group:["Secrets", "حماية المعلومات السرية"], items:[
    { id:"secrets", rule:"SECRET", en:["No secrets in the code", "No passwords, API keys or tokens are written in the code — they come from environment variables."], ar:["لا أسرار داخل الكود", "لا توجد كلمات مرور أو مفاتيح أو رموز مكتوبة في الكود، وكلها من متغيّرات البيئة."] },
    { id:"gitignore", en:[".env is ignored", "The .env file and any key files are listed in .gitignore and never pushed."], ar:["تجاهل ملف ‎.env‎", "ملف ‎.env‎ وأي ملفات مفاتيح مضافة إلى ‎.gitignore‎ ولا تُرفع أبدًا."] },
    { id:"rotate", en:["Leaked keys rotated", "Any key that was ever committed or shared has been replaced with a new one."], ar:["تغيير المفاتيح المكشوفة", "أي مفتاح رُفع أو شورك يومًا تم استبداله بمفتاح جديد."] } ] },
  { id:"crypto", ic:["shield", "green"], group:["Encryption & data", "التشفير وحماية البيانات"], items:[
    { id:"https", rule:"CLEARTEXT", en:["HTTPS everywhere", "The whole site and every API call use HTTPS."], ar:["HTTPS في كل مكان", "الموقع كاملًا وكل استدعاءات الواجهات البرمجية تعمل عبر HTTPS."] },
    { id:"tls", rule:"TLSOFF", en:["Certificate checks stay on", "TLS certificate verification is never turned off."], ar:["التحقق من الشهادات مفعّل", "التحقق من شهادات TLS لا يُعطَّل أبدًا."] },
    { id:"hash", rule:"WEAKHASH", en:["Slow password hashing", "Passwords are stored with bcrypt, scrypt or Argon2 — not MD5 or SHA-1."], ar:["تجزئة بطيئة لكلمات المرور", "كلمات المرور تُخزَّن بـ bcrypt أو scrypt أو Argon2، لا MD5 أو SHA-1."] },
    { id:"cipher", rule:"CIPHER", en:["Modern encryption", "Data is encrypted with AES-GCM or another modern mode — no DES, RC4 or ECB."], ar:["تشفير حديث", "البيانات تُشفَّر بـ AES-GCM أو نمط حديث آخر، دون DES أو RC4 أو ECB."] },
    { id:"rand", rule:"WEAKRAND", en:["Secure random values", "Tokens and reset codes come from a cryptographic random generator."], ar:["قيم عشوائية آمنة", "الرموز ورموز الاستعادة تُولَّد من مولّد عشوائي تشفيري."] } ] },
  { id:"deps", ic:["box", "purple"], group:["Libraries & dependencies", "المكتبات والاعتماديات"], items:[
    { id:"deps", en:["Dependencies audited", "Libraries are up to date and audited (npm audit, pip-audit…). CodeShield does not check this."], ar:["فحص الاعتماديات", "المكتبات محدّثة ومفحوصة (npm audit أو pip-audit). كودشيلد لا يفحص هذا."] },
    { id:"lockfile", en:["Lock file committed", "The lock file is committed so every install uses the same versions."], ar:["ملف القفل مرفوع", "ملف القفل (lock) مرفوع حتى يستخدم كل تثبيت الإصدارات نفسها."] },
    { id:"unused", en:["Unused packages removed", "Packages the project no longer uses are uninstalled."], ar:["إزالة الحزم غير المستخدمة", "الحزم التي لم يعد المشروع يستخدمها أُزيلت."] } ] },
  { id:"server", ic:["db", "navy"], group:["Server configuration", "إعدادات الخادم"], items:[
    { id:"debug", rule:"DEBUG", en:["Debug mode off", "Debug mode is off in production."], ar:["وضع التصحيح مقفل", "وضع التصحيح (Debug) مقفل في النسخة المنشورة."] },
    { id:"cors", rule:"CORS", en:["Tight CORS", "CORS only allows your own sites, not *."], ar:["سياسة CORS محدودة", "CORS يسمح لمواقعك فقط، وليس للجميع (*)."] },
    { id:"perms", rule:"PERMS", en:["Least file permissions", "Files and folders have the narrowest permissions they need (no 777)."], ar:["أقل صلاحيات للملفات", "صلاحيات الملفات والمجلدات أقل ما تحتاجه (بدون 777)."] },
    { id:"headers", en:["Security headers set", "Content-Security-Policy, X-Content-Type-Options and Referrer-Policy are configured."], ar:["ترويسات الأمان مضبوطة", "ضُبطت ترويسات Content-Security-Policy و X-Content-Type-Options و Referrer-Policy."] } ] },
  { id:"logs", ic:["chart", "teal"], group:["Errors & logs", "رسائل الأخطاء والسجلات"], items:[
    { id:"errors", en:["Generic error messages", "Users see simple error messages — no stack traces or SQL errors."], ar:["رسائل أخطاء عامة", "يرى المستخدم رسائل أخطاء بسيطة، دون تتبّع الكود أو أخطاء SQL."] },
    { id:"logs", en:["No secrets in logs", "Logs never contain passwords, tokens or personal data."], ar:["لا أسرار في السجلات", "السجلات لا تحتوي كلمات مرور أو رموزًا أو بيانات شخصية."] },
    { id:"monitor", en:["Security events logged", "Failed logins and permission errors are logged so they can be reviewed."], ar:["تسجيل الأحداث الأمنية", "محاولات الدخول الفاشلة وأخطاء الصلاحيات تُسجَّل لمراجعتها."] } ] },
  { id:"deploy", ic:["target", "gold"], group:["Deployment", "إعدادات النشر"], items:[
    { id:"scan", en:["Scanned with CodeShield", "The whole project was scanned and the high findings are fixed and verified."], ar:["فُحص بكودشيلد", "المشروع كامل فُحص، والثغرات العالية أُصلحت وتم التحقق منها."] },
    { id:"envsep", en:["Separate environments", "Production uses its own settings, keys and database — not the development ones."], ar:["فصل البيئات", "بيئة الإنتاج لها إعداداتها ومفاتيحها وقاعدة بياناتها، منفصلة عن التطوير."] },
    { id:"defaults", en:["No default accounts", "Default and test accounts are removed and admin pages are not public."], ar:["لا حسابات افتراضية", "الحسابات الافتراضية والتجريبية محذوفة، وصفحات الإدارة غير مكشوفة للعامة."] },
    { id:"backup", en:["Backup tested", "There is a backup, and you have restored it at least once."], ar:["نسخة احتياطية مجرّبة", "توجد نسخة احتياطية، وجرّبت استعادتها مرة واحدة على الأقل."] } ] }
];
let ticks = {}, checkView = "all";
try { ticks = JSON.parse(store.get("checklist") || "{}"); } catch (e) { ticks = {}; }
const ALL_CHECKS = CHECKS.flatMap(g => g.items);
function readiness(p){
  if (p === 100) return [T("Every point confirmed", "كل البنود مؤكَّدة"), "ok"];
  if (p >= 75) return [T("Almost there", "قريب من الجاهزية"), "good"];
  if (p >= 40) return [T("In progress", "قيد التقدّم"), "mid"];
  return [T("Just started", "في البداية"), "low"];
}
function checkSummaryHTML(){
  const done = ALL_CHECKS.filter(i => ticks[i.id]).length, p = Math.round(done / ALL_CHECKS.length * 100), [label, cls] = readiness(p);
  const open = CHECKS.filter(g => g.items.some(i => !ticks[i.id]));
  return `<div class="ck-ring" style="--p:${p / 100}"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="g-bg" cx="60" cy="60" r="52"/><circle class="g-fg" cx="60" cy="60" r="52" pathLength="100" stroke-dasharray="100" stroke-dashoffset="${100 - p}"/></svg><b>${p}%</b></div>
    <div class="ck-sum-body">
      <span class="ready-tag ${cls}">${label}</span>
      <h3>${T(`${done} of ${ALL_CHECKS.length} points confirmed`, `${done} من ${ALL_CHECKS.length} بندًا مؤكَّدًا`)}</h3>
      <div class="ck-groups-mini">${CHECKS.map(g => { const d = g.items.filter(i => ticks[i.id]).length; return `<a href="#ck-${g.id}" class="cgm ${d === g.items.length ? "full" : ""}" data-ckjump="${g.id}" title="${esc(T(...g.group))}"><span>${esc(T(...g.group))}</span><i style="--w:${d / g.items.length * 100}%"></i><b>${d}/${g.items.length}</b></a>`; }).join("")}</div>
      <p class="note">${p === 100 ? T("All manual points are confirmed. This reflects your own confirmation, not an automatic check — it does not mean the project is fully secure. Keep scanning after every change.", "كل البنود اليدوية مؤكَّدة. هذا يعكس تأكيدك أنت وليس فحصًا آليًا، ولا يعني أن المشروع آمن تمامًا. استمر في الفحص بعد كل تغيير.")
        : T(`Still open: ${open.map(g => g.group[0]).join(", ")}.`, `ما زال مفتوحًا: ${open.map(g => g.group[1]).join("، ")}.`)}</p>
    </div>`;
}
function renderChecklist(){
  const box = $("checkBody");
  box.innerHTML = `
    <div class="card ck-summary" id="ckSummary">${checkSummaryHTML()}</div>
    <div class="ck-toolbar">
      <div class="seg" role="group">${[["all", T("All", "الكل")], ["todo", T("Not done", "غير المكتملة")], ["done", T("Done", "المكتملة")]].map(([k, t]) => `<button class="fchip ${checkView === k ? "on" : ""}" aria-pressed="${checkView === k}" data-action="check-filter" data-f="${k}">${t}</button>`).join("")}</div>
      <span class="note">${glyph("lock")} ${T("Saved in this browser only · manual confirmation, not an automatic scan", "تُحفظ في هذا المتصفح فقط · تأكيد يدوي وليس فحصًا آليًا")}</span>
      <button class="btn sm" data-action="check-reset">${T("Reset list", "إعادة ضبط القائمة")}</button>
    </div>
    <div class="ck-grid">${CHECKS.map(g => {
      const d = g.items.filter(i => ticks[i.id]).length, items = g.items.filter(i => checkView === "all" || (checkView === "done") === !!ticks[i.id]);
      if (!items.length) return "";
      return `<section class="card ck-group ${d === g.items.length ? "complete" : ""}" id="ck-${g.id}" data-reveal="up">
        <header class="ckg-head"><span class="ckg-ic">${tile(...g.ic)}</span><div><h3>${esc(T(...g.group))}</h3><span class="note"><b class="ckg-n">${d}/${g.items.length}</b> ${T("confirmed", "مؤكَّد")}</span></div>
          <span class="ckg-done">✓ ${T("Complete", "مكتملة")}</span></header>
        <div class="ckg-bar"><i style="width:${d / g.items.length * 100}%"></i></div>
        <ul class="ck-items">${items.map(i => `<li><label class="ck-item ${ticks[i.id] ? "on" : ""}">
          <input type="checkbox" data-check="${i.id}" ${ticks[i.id] ? "checked" : ""}><span class="ck-box" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7"/></svg></span>
          <span class="ck-text"><b>${esc(T(...[i.en[0], i.ar[0]]))}</b><small>${arText(T(i.en[1], i.ar[1]))}</small></span>
          ${i.rule ? `<button class="linkbtn" data-action="rule-link" data-rule-id="${i.rule}">${T("Rule", "القاعدة")} ›</button>` : ""}</label></li>`).join("")}</ul>
      </section>`; }).join("") || `<div class="empty">${T("Nothing in this view.", "لا يوجد شيء في هذا العرض.")}</div>`}</div>
    <div class="row" style="margin-top:16px"><button class="btn primary" data-go="scanner">${glyph("search")} ${T("Scan my code now", "افحص كودي الآن")}</button><button class="btn" data-go="github">${T("Scan a whole project", "افحص مشروعًا كاملًا")}</button></div>`;
  reveal(box);
}
async function resetChecklist(){
  const ok = await confirmBox({ title:T("Reset the checklist?", "إعادة ضبط القائمة؟"), text:T("All ticks will be removed from this browser.", "ستُزال كل العلامات من هذا المتصفح."), ok:T("Reset", "إعادة الضبط"), danger:true });
  if (!ok) return;
  ticks = {}; store.set("checklist", "{}"); renderChecklist(); toast(T("Checklist reset.", "أُعيد ضبط القائمة."), "info");
}
document.addEventListener("change", e => {
  const id = e.target.dataset && e.target.dataset.check; if (!id) return;
  ticks[id] = e.target.checked; if (!ticks[id]) delete ticks[id];
  store.set("checklist", JSON.stringify(ticks));
  /* update in place so the tick animation plays */
  const lab = e.target.closest(".ck-item"); lab.classList.toggle("on", e.target.checked);
  if (e.target.checked && !reduceMotion()){ lab.classList.remove("pop"); void lab.offsetWidth; lab.classList.add("pop"); }
  const g = e.target.closest(".ck-group"), grp = CHECKS.find(x => "ck-" + x.id === g.id), d = grp.items.filter(i => ticks[i.id]).length;
  g.querySelector(".ckg-n").textContent = `${d}/${grp.items.length}`; g.querySelector(".ckg-bar i").style.width = d / grp.items.length * 100 + "%";
  const was = g.classList.contains("complete"); g.classList.toggle("complete", d === grp.items.length);
  if (!was && d === grp.items.length){ toast(T(`${grp.group[0]}: complete ✓`, `${grp.group[1]}: مكتملة ✓`), "success"); }
  $("ckSummary").innerHTML = checkSummaryHTML();
  if (ALL_CHECKS.every(i => ticks[i.id]) && e.target.checked) toast(T("Every point confirmed ✓ — keep scanning after each change.", "كل البنود مؤكَّدة ✓ — استمر في الفحص بعد كل تغيير."), "success");
});
document.addEventListener("click", e => {
  const j = e.target.closest("[data-ckjump]"); if (!j) return;
  e.preventDefault(); document.getElementById("ck-" + j.dataset.ckjump)?.scrollIntoView({ behavior:reduceMotion() ? "auto" : "smooth", block:"start" });
});

/* ---------------- home: live hero demo (real engine output) ---------------- */
const HERO_CODE = `import hashlib

API_KEY = "sk_live_51H8xQbLmNpQrStUv"

def get_user(cursor, uid):
    cursor.execute("SELECT * FROM users WHERE id=" + uid)

h = hashlib.md5(pw.encode()).hexdigest()`;
const heroDemo = (() => {
  let armed = false, timers = [], data = null;
  const setS = (el, cls) => { el.classList.remove("s0", "s1", "s2", "s3", "s4"); el.classList.add(cls); };
  function compute(){
    const res = scanCode(HERO_CODE, "python");
    const fix = res.findings.find(f => f.ruleId === "SQLI" && f.autoPatch) || res.findings.find(f => f.autoPatch);
    let v = null;
    if (fix){ const copy = { ...fix }; v = verifyFinding(copy); data = { res, fix, copy, v }; } else data = { res, fix:null, v:null };
    return data;
  }
  function render(){
    const el = $("heroDemo"); if (!el) return;
    const { res, fix, copy, v } = data || compute();
    const lines = HERO_CODE.split("\n"), byLine = {};
    res.findings.forEach(f => { (byLine[f.line] = byLine[f.line] || []).push(f); });
    el.innerHTML = `
      <div class="hd-bar"><span class="dots"><i></i><i></i><i></i></span><span class="hd-file mono">app.py</span><span class="hd-state"><span class="hd-s s1">${T("Scanning…", "جارٍ الفحص…")}</span><span class="hd-s s2">${T(`${res.findings.length} findings`, `${res.findings.length} ثغرات`)}</span><span class="hd-s s4">✓ ${T("Fix proven", "إصلاح مُثبت")}</span></span>
        <button class="hd-replay" data-action="hero-replay" aria-label="${T("Replay", "إعادة العرض")}">↻</button></div>
      <div class="hd-body">
        <pre class="hd-code" dir="ltr">${lines.map((l, i) => {
          const n = i + 1, fs = byLine[n], f0 = fs && fs[0], isFix = fix && n === fix.line;
          return `<span class="hl-l ${f0 ? "flag " + f0.severity.toLowerCase() : ""} ${isFix ? "fixline" : ""}" style="--i:${i}"><i>${n}</i><span class="orig">${esc(l) || " "}</span>${isFix ? `<span class="patched">${esc(copy.patch)}</span>` : ""}</span>`;
        }).join("")}<span class="hd-sweep" aria-hidden="true"></span></pre>
        <div class="hd-side">
          ${res.findings.map((f, k) => `<div class="hd-f ${f.severity.toLowerCase()} ${fix && f.id === fix.id ? "main" : ""}" style="--k:${k}"><span class="sev-badge ${f.severity.toLowerCase()}">${sevLabel(f.severity)}</span><b>${esc(T(f.name_en, f.name_ar))}</b><span class="mono">L${f.line} · ${f.cwe}</span></div>`).join("")}
          ${v ? `<div class="hd-proof"><span class="x">${T("Original", "الأصل")}: <b>${v.evidence[0].result}</b></span><span class="ar">→</span><span class="ok">${T("Fix", "الإصلاح")}: <b>${v.evidence[1].result}</b></span><small>${T(`re-checked with all ${RULES.length} rules`, `أُعيد فحصه بكل القواعد الـ${RULES.length}`)}</small></div>` : ""}
        </div>
      </div>
      <p class="hd-note">${T("Live output: this panel runs the real engine on the snippet when the page opens.", "مخرجات حقيقية: هذه اللوحة تشغّل المحرك الفعلي على المقطع عند فتح الصفحة.")}</p>`;
  }
  function play(force){
    const el = $("heroDemo"); if (!el) return;
    timers.forEach(clearTimeout); timers = [];
    render();
    if (reduceMotion()){ setS(el, "s4"); return; }
    setS(el, "s0");
    const at = (ms, cls) => timers.push(setTimeout(() => setS(el, cls), ms));
    const t0 = force ? 900 : 1100; at(t0, "s1"); at(t0 + 1200, "s2"); at(t0 + 2600, "s3"); at(t0 + 3900, "s4");
  }
  function arm(){
    const el = $("heroDemo"); if (!el) return;
    if (armed){ return; }
    armed = true; render(); setS(el, "s0");
    if (!("IntersectionObserver" in window)) return play();
    const o = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)){ o.disconnect(); play(); } }, { threshold:.35 });
    o.observe(el);
  }
  return { arm, play, render:() => { if (armed) render(); } };
})();

function fillHomeStats(){
  const b = getBench();
  const set = (id, v, extra = {}) => { const el = $(id); if (!el) return; el.dataset.count = v; Object.assign(el.dataset, extra); delete el.dataset.counted; el.textContent = el.closest("[data-latin]") ? String(v) : nf(v); };
  set("statRules", RULES.length);
  set("statCwe", new Set(RULES.map(r => r.cwe)).size);
  set("statCases", b.total);
  set("statEcc", Object.keys(NCA_CONTROLS).length);
  set("statLessons", RULES.length);
  set("statVideos", VIDEOS.length + YT.length);
  set("statOwasp", new Set(RULES.map(r => owaspCode(r.owasp))).size);
  const sa = $("statAcc"); if (sa){ sa.dataset.count = (b.detection * 100).toFixed(1); sa.dataset.dec = (b.detection * 100) % 1 ? 1 : 0; sa.dataset.suffix = "%"; delete sa.dataset.counted; sa.textContent = (b.detection * 100).toFixed(0) + "%"; }
  document.querySelectorAll("[data-rules-n]").forEach(el => el.textContent = nf(RULES.length));
  document.querySelectorAll("[data-cases-n]").forEach(el => el.textContent = nf(b.total));
}

/* ---------------- wiring ---------------- */
function rerenderAll(){
  renderScanFindings(); setEditorMarks(); renderRepo(); renderBenchmark(); fillHomeStats(); heroDemo.render(); rerenderHome();
  if (state.scans.scan && $("scanStatus").classList.contains("done")) scanStatus("done", { n:state.scans.scan.findings.length, lines:state.scans.scan.lines, lang:state.scans.scan.lang, ms:state.scans.scan.ms });
  else scanStatus("idle");
  if ($("rules").classList.contains("active")) renderRules();
  if (academy){ renderHomeProgress(); if ($("learn").classList.contains("active")) academy.render(); }
  if ($("dashboard").classList.contains("active")) renderDashboard();
  if ($("checklist").classList.contains("active")) renderChecklist();
  const ctx = drawer.context();
  if (ctx && ctx.kind === "finding") refreshDrawer(); else if (ctx && ctx.kind === "rule"){ const r = RULES.find(x => x.id === ctx.id); if (r) drawer.update(ruleDrawerHTML(r)); }
  if (booth && booth.isOpen()) booth.open();
  reveal(document); countUp(document);
}

$("langBtn").addEventListener("click", () => setLang(state.lang === "ar" ? "en" : "ar"));
$("themeBtn").addEventListener("click", () => setTheme(state.theme === "dark" ? "light" : "dark"));
$("menuBtn").addEventListener("click", () => {
  const on = !$("nav").classList.contains("open");
  $("nav").classList.toggle("open", on); document.body.classList.toggle("menu-on", on); $("menuBtn").setAttribute("aria-expanded", String(on));
  if (on) $("nav").querySelector(".nav-btn")?.focus();
});
$("navScrim").addEventListener("click", closeMenu);
$("scanBtn").addEventListener("click", () => runScan());
$("clearBtn").addEventListener("click", () => {
  $("codeInput").value = ""; state.scans.scan = null; drawer.close(); renderScanFindings(); editor && editor.refresh(); setEditorMarks(); scanStatus("idle"); $("codeInput").focus();
});
$("sampleSel").addEventListener("change", e => {
  const k = e.target.value; if (!k) return;
  $("codeInput").value = SAMPLES[k]; $("langHint").value = k === "challenge" ? "python" : k; e.target.value = ""; editor && editor.refresh(); runScan();
});
$("langHint").addEventListener("change", () => editor && editor.refresh());
document.addEventListener("click", e => {
  const b = e.target.closest("[data-sample]"); if (!b) return;
  const sel = $("sampleSel"); sel.value = b.dataset.sample; sel.dispatchEvent(new Event("change"));
});
$("codeInput").addEventListener("keydown", e => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter"){ e.preventDefault(); runScan(); } });
$("repoBtn").addEventListener("click", runRepo);
$("repoInput").addEventListener("keydown", e => { if (e.key === "Enter") runRepo(); });
document.querySelectorAll("[data-repo]").forEach(b => b.addEventListener("click", () => { $("repoInput").value = b.dataset.repo; runRepo(); }));
$("ruleFilter").addEventListener("input", e => { ruleF.q = e.target.value; renderRules(); });
$("demoBtn").addEventListener("click", demo);
window.addEventListener("popstate", () => location.hash === "#booth" ? booth.open() : (booth.isOpen() && booth.close(), location.hash === "#demo" ? demo() : openShared() || go(location.hash.slice(1), false)));
window.addEventListener("resize", () => requestAnimationFrame(moveNavInd));
let lastY = 0;
window.addEventListener("scroll", () => {
  const y = window.scrollY, h = document.querySelector("header.site");
  h.classList.toggle("scrolled", y > 8);
  lastY = y;
}, { passive:true });

/* local upload: picker, folder picker, drag & drop */
$("fileInput").addEventListener("change", e => { scanLocal(e.target.files); e.target.value = ""; });
$("folderInput").addEventListener("change", e => { scanLocal(e.target.files); e.target.value = ""; });
const drop = $("dropZone");
["dragenter", "dragover"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add("over"); }));
["dragleave", "drop"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove("over"); }));
drop.addEventListener("drop", async e => {
  const items = [...(e.dataTransfer.items || [])];
  const entries = items.map(i => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean);
  if (!entries.length){ scanLocal(e.dataTransfer.files); return; }
  const files = [];
  const walk = (entry, path) => new Promise(res => {
    if (entry.isFile) entry.file(f => { Object.defineProperty(f, "webkitRelativePath", { value:path + f.name }); files.push(f); res(); }, () => res());
    else if (entry.isDirectory){
      const reader = entry.createReader(), all = [];
      const read = () => reader.readEntries(async batch => {
        if (!batch.length){ await Promise.all(all.map(en => walk(en, path + entry.name + "/"))); res(); }
        else { all.push(...batch); read(); }
      }, () => res());
      read();
    } else res();
  });
  await Promise.all(entries.map(en => walk(en, "")));
  scanLocal(files);
});

/* offline support (installable app) */
if ("serviceWorker" in navigator && location.protocol.startsWith("http")){
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}

/* ---------------- academy, progress, welcome ---------------- */
let academy = null, booth = null;

function renderHomeProgress(){
  const P = progress(), L = levelOf(P.xp);
  const el = $("homeProgress"); if (!el) return;
  const any = P.xp > 0 || P.name;
  el.hidden = !any;
  if (!any) return;
  el.innerHTML = `
    <div class="card card-pad home-prog">
      <div class="profile-level">${L.ic}</div>
      <div style="flex:1;min-width:0">
        <b>${P.name ? T(`Welcome back, ${esc(P.name)}`, `أهلًا ${esc(P.name)}`) : T("Your progress", "تقدّمك")}</b>
        <div class="note">${T(L.en, L.ar)} · <bdi>${P.xp} XP</bdi> · ${glyph("flame")} ${P.streak} ${T("days", "يوم")} · ${Object.keys(P.badges).length} ${T("badges", "شارة")}</div>
        <div class="xpbar"><span style="width:${Math.round(L.pct * 100)}%"></span></div>
      </div>
      <button class="btn primary" data-go="learn">${glyph("target")} ${T("Continue in the Academy", "تابع في الأكاديمية")}</button>
    </div>`;
}

const pops = [];
let popBusy = false;
function pop(icon, title, sub){
  pops.push({ icon, title, sub });
  if (popBusy) return;
  const showNext = () => {
    const p = pops.shift(); if (!p){ popBusy = false; return; }
    popBusy = true;
    const el = $("badgePop");
    el.innerHTML = `<div class="bp-ic">${p.icon}</div><div><b>${esc(p.title)}</b><div class="note">${esc(p.sub)}</div></div>`;
    el.classList.add("show");
    setTimeout(() => { el.classList.remove("show"); setTimeout(showNext, 350); }, 2600);
  };
  showNext();
}

onProgress((P, evt) => {
  if (evt.type === "xp" && evt.amount) toast(`+${evt.amount} XP`, "success");
  if (evt.levelUp) pop(evt.levelUp.ic, T("Level up!", "مستوى جديد!"), T(evt.levelUp.en, evt.levelUp.ar));
  (evt.newBadges || []).forEach(b => pop(b.ic, T("New badge", "شارة جديدة"), T(b.en, b.ar)));
  renderHomeProgress();
  if (academy && $("learn").classList.contains("active")) academy.renderHeader();
});

function askName(first){
  const ov = $("welcome");
  ov.classList.toggle("first", !!first);
  $("welName").value = progress().name || "";
  ov.classList.add("show");
  setTimeout(() => $("welName").focus(), 50);
}
function closeWelcome(save){
  if (save) setName($("welName").value);
  $("welcome").classList.remove("show");
  kv.set("welcomed", true).catch(() => {});
  renderHomeProgress();
  if (academy && $("learn").classList.contains("active")) academy.render();
}
$("welStart").addEventListener("click", () => closeWelcome(true));
$("welSkip").addEventListener("click", () => closeWelcome(false));
$("welName").addEventListener("keydown", e => { if (e.key === "Enter") closeWelcome(true); if (e.key === "Escape") closeWelcome(false); });

/* ---------------- boot ---------------- */
const sysDark = window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches;
setTheme(store.get("theme2") || (sysDark ? "dark" : "light"));
editor = initEditor({ textarea:$("codeInput"), root:$("codeShell"), langOf:code => detectLanguage(code, $("langHint").value), onMarker:fid => openFinding(fid) });
academy = initAcademy({ $, T, esc, toast, askName:() => askName(false) });
setLang(store.get("lang") || "ar");
booth = initBooth({ T, esc, go });
document.querySelectorAll(".screen:not(.active)").forEach(s => s.hidden = true);
if (location.hash === "#booth"){ go("home", false); booth.open(); }
else if (/^#lesson=[A-Z]+$/.test(location.hash)){ const id = location.hash.slice(8); go("learn", false); setTimeout(() => { const b = document.createElement("button"); b.dataset.ac = "open"; b.dataset.rule = id; b.hidden = true; document.body.appendChild(b); b.click(); b.remove(); }, 60); }
else if (location.hash === "#pilot"){ go("learn", false); setTimeout(() => { const t = document.querySelector("[data-actab=pilot]"); if (t) t.click(); }, 60); }
else if (location.hash === "#demo") demo(); else if (!openShared()) go(location.hash.slice(1) || "home", false, { force:true });

loadProgress().then(async () => {
  renderHomeProgress();
  if ($("learn").classList.contains("active")) academy.render();
  let welcomed = false;
  try { welcomed = await kv.get("welcomed"); } catch (e) { welcomed = true; }
  if (!welcomed && !tour.el && !booth.isOpen()) askName(true);
});

/* exposed for debugging in the console */
window.CodeShield = { state, RULES };

/* About › Architecture: the same 3D icon tiles as the rest of the site */
document.querySelectorAll("[data-tile]").forEach(n => { const [name, tone] = n.dataset.tile.split(":"); n.innerHTML = tile(name, tone); });
