/* CodeShield — home page motion in the style of writing code: a typed terminal command, a
   rotating "detects …" line, a slow background of secure code, a diff card where the real engine
   scans and fixes one line at a time, a terminal log of a real scan, and the feature tabs.
   Everything shown comes from the engine at runtime; nothing is pre-recorded.
   All motion stops with prefers-reduced-motion / lite mode and while the home screen is hidden. */
import { RULES } from "./rules.js";
import { scanCode, verifyFinding } from "./engine.js";
import { $, esc, T, reduceMotion } from "./ui.js";

const still = () => reduceMotion() || document.documentElement.classList.contains("lite");
const homeOn = () => { const h = $("home"); return !!h && !h.hidden && !document.hidden; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* type text into an element, character by character */
async function typeInto(el, text, { speed = 34, alive = () => true } = {}){
  if (still()){ el.textContent = text; return; }
  el.textContent = "";
  for (let i = 1; i <= text.length; i++){
    if (!alive()) return;
    el.textContent = text.slice(0, i);
    await sleep(speed + (text[i - 1] === " " ? 30 : Math.random() * 26));
  }
}
function whenVisible(el, fn, threshold = .3){
  if (!el) return;
  if (!("IntersectionObserver" in window)) return fn();
  const o = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)){ o.disconnect(); fn(); } }, { threshold });
  o.observe(el);
}

/* ---------------- background of secure code ---------------- */
const BG = [
  'cursor.execute("SELECT * FROM users WHERE id=%s", (uid,))', 'el.textContent = name;', 'API_KEY = os.environ["API_KEY"]',
  'token = secrets.token_hex(32)', 'hashed = bcrypt.hashpw(pw, bcrypt.gensalt())', 'requests.get(url, verify=True, timeout=5)',
  'subprocess.run(["ping", "-c", "1", host], check=True)', 'const id = crypto.randomUUID();', 'jwt.verify(token, key, { algorithms:["HS256"] })',
  'res.cookie("sid", sid, { httpOnly:true, secure:true, sameSite:"lax" })', 'path = safe_join(BASE_DIR, name)', '$stmt = $pdo->prepare("SELECT * FROM t WHERE id = ?");',
  'yaml.safe_load(data)', 'app.run(debug=False)', 'Content-Security-Policy: default-src \'self\'', 'if not url.startswith("/"): abort(400)',
  'os.chmod(path, 0o600)', 'json.loads(body)', 'tempfile.mkstemp()', 'escape(user_input)'
];
function codeBg(){
  const el = $("codeBg"); if (!el || el.dataset.on) return;
  el.dataset.on = "1";
  const cols = [0, 1, 2].map(c => {
    const lines = BG.map((_, i) => BG[(i * 7 + c * 5) % BG.length]);
    const block = lines.map(l => `<span>${esc(l)}</span>`).join("");
    return `<div class="cb-col" style="--c:${c}">${block}${block}</div>`;
  });
  el.innerHTML = cols.join("");
}

/* ---------------- hero: typed command + rotating "detects …" ---------------- */
const SHOW = ["SQLI", "XSS", "SECRET", "CMDI", "SSRF", "PATH", "JWT", "WEAKHASH", "DESERIAL", "TLSOFF", "NOSQL", "SSTI"];
let typerRun = 0;
async function heroTyper(){
  const el = $("heroTyper"); if (!el) return;
  const my = ++typerRun, alive = () => my === typerRun;
  const names = () => SHOW.map(id => RULES.find(r => r.id === id)).filter(Boolean).map(r => T(r.en, r.ar));
  if (still()){ el.textContent = names().slice(0, 4).join(T(", ", "، ")) + T("…", "…"); return; }
  let i = 0;
  while (alive()){
    if (!homeOn()){ await sleep(800); continue; }
    const list = names(), word = list[i++ % list.length];
    await typeInto(el, word, { speed:55, alive });
    await sleep(1600);
    for (let k = word.length; k >= 0 && alive(); k--){ el.textContent = word.slice(0, k); await sleep(22); }
    await sleep(260);
  }
}
async function heroCmd(){
  const el = $("heroCmd"); if (!el || el.dataset.done) return;
  el.dataset.done = "1";
  await sleep(350);
  await typeInto(el, " " + el.dataset.cmd, { speed:38 });
}

/* ---------------- "one line is enough": the engine fixes a line live ---------------- */
const LINES = [
  { file:"db.py", lang:"python", code:'cursor.execute("SELECT * FROM users WHERE id=" + uid)' },
  { file:"profile.js", lang:"javascript", code:"el.innerHTML = req.query.name;" },
  { file:"config.py", lang:"python", code:'API_KEY = "sk_live_51H8xQbLmNpQrStUv"' },
  { file:"auth.py", lang:"python", code:"h = hashlib.md5(pw.encode()).hexdigest()" },
  { file:"client.py", lang:"python", code:"requests.get(url, verify=False)" },
  { file:"session.js", lang:"javascript", code:"const token = Math.random().toString(36);" }
];
let diffData = null;
function computeDiffs(){
  if (diffData) return diffData;
  diffData = LINES.map(x => {
    const f = scanCode(x.code, x.lang).findings.find(f => f.patch && f.patch.trim() !== f.raw.trim());
    if (!f) return null;
    const v = verifyFinding({ ...f });
    return { ...x, f, v };
  }).filter(Boolean);
  return diffData;
}
let diffRun = 0, diffIdx = 0;
/* change the step class only, so the reveal class (is-in) stays */
const setSt = (el, st) => { el.classList.remove("st0", "st1", "st2", "st3"); el.classList.add(st); };
function diffShell(d){
  const r = RULES.find(r => r.id === d.f.ruleId);
  const sev = d.f.severity.toLowerCase();
  return `<div class="cc-bar"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="cc-file">${esc(d.file)}</span>
      <span class="dc-pager">${diffData.map((_, k) => `<i class="${k === diffIdx ? "on" : ""}"></i>`).join("")}</span></div>
    <div class="dc-body">
      <div class="dc-row del"><span class="dc-sign">−</span><code class="dc-code" data-k="del"></code></div>
      <div class="dc-flag ${sev}"><span class="sev-badge ${sev}">${esc(T({ HIGH:"High", MEDIUM:"Medium", LOW:"Low" }[d.f.severity], { HIGH:"عالية", MEDIUM:"متوسطة", LOW:"منخفضة" }[d.f.severity]))}</span><b dir="auto">${esc(r ? T(r.en, r.ar) : d.f.ruleId)}</b><span class="mono">${esc(d.f.cwe)}</span></div>
      <div class="dc-row add"><span class="dc-sign">+</span><code class="dc-code" data-k="add"></code></div>
      <div class="dc-proof"><span class="x">${T("original", "الأصل")}: <b>${esc(d.v.evidence[0].result)}</b></span><span class="ar">→</span><span class="ok">${T("fix", "الإصلاح")}: <b>${esc(d.v.evidence[1].result)}</b></span><span class="dc-ok">✓ ${T("verified", "تم التحقق")}</span></div>
    </div>`;
}
async function diffLoop(){
  const card = $("diffCard"); if (!card) return;
  const list = computeDiffs(); if (!list.length){ card.hidden = true; return; }
  const my = ++diffRun, alive = () => my === diffRun;
  while (alive()){
    if (!homeOn()){ await sleep(800); continue; }
    const d = list[diffIdx % list.length];
    card.innerHTML = diffShell(d);
    const del = card.querySelector('[data-k="del"]'), add = card.querySelector('[data-k="add"]');
    if (still()){ del.textContent = d.f.raw.trim(); add.textContent = d.f.patch.trim(); setSt(card, "st3"); return; }
    setSt(card, "st0");
    await typeInto(del, d.f.raw.trim(), { speed:20, alive }); if (!alive()) return;
    await sleep(350); setSt(card, "st1");     // flagged
    await sleep(900); setSt(card, "st2");      // fix typed
    await typeInto(add, d.f.patch.trim(), { speed:20, alive }); if (!alive()) return;
    await sleep(300); setSt(card, "st3");      // proof
    await sleep(3200);
    diffIdx = (diffIdx + 1) % list.length;
  }
}

/* ---------------- terminal log of a real scan ---------------- */
let logRun = 0, logShown = false;
function logLines(code){
  const res = scanCode(code, "python");
  const f = res.findings.find(x => x.ruleId === "SQLI" && x.patch) || res.findings.find(x => x.patch);
  if (!f) return [];
  const v = verifyFinding({ ...f });
  const sevs = { HIGH:0, MEDIUM:0, LOW:0 }; res.findings.forEach(x => sevs[x.severity]++);
  return [
    { c:"cmd", t:"$ codeshield scan app.py" },
    { c:"dim", t:`  ${RULES.length} rules · ${code.split("\n").length} lines`, cm:T("rules applied", "القواعد المطبّقة") },
    { c:"bad", t:`✗ detected   ${f.ruleId.padEnd(6)} app.py:${f.line}  ${f.cwe}`, cm:T("Detected", "مكتشفة") },
    { c:"dim", t:`  - ${f.raw.trim()}` },
    { c:"warn", t:`→ fix ready  app.py:${f.line}`, cm:T("Fix ready", "إصلاح جاهز") },
    { c:"good", t:`  + ${f.patch.trim()}` },
    { c:"ok", t:`✓ verified   original=${v.evidence[0].result}  fix=${v.evidence[1].result}`, cm:T("Verified", "تم التحقق") },
    { c:"dim", t:`  ${res.findings.length} findings · high ${sevs.HIGH} · medium ${sevs.MEDIUM} · low ${sevs.LOW}`, cm:T("whole file", "الملف كاملًا") }
  ];
}
async function termLog(code, replay){
  const el = $("termLog"); if (!el) return;
  const lines = logLines(code), my = ++logRun, alive = () => my === logRun;
  el.innerHTML = `<div class="cc-bar"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="cc-file">terminal</span><span class="cc-tag">${T("real engine output", "مخرجات المحرك الفعلية")}</span></div>
    <ol class="tlog">${lines.map(l => `<li class="${l.c}"><span class="tl-t"></span>${l.cm ? `<span class="tl-cm" dir="auto"># ${esc(l.cm)}</span>` : ""}</li>`).join("")}</ol>`;
  const lis = [...el.querySelectorAll(".tlog li")];
  if (still() || (logShown && !replay)){ lis.forEach((li, k) => { li.querySelector(".tl-t").textContent = lines[k].t; li.classList.add("in"); }); return; }
  logShown = true;
  for (let k = 0; k < lis.length && alive(); k++){
    lis[k].classList.add("in");
    if (lines[k].c === "cmd") await typeInto(lis[k].querySelector(".tl-t"), lines[k].t, { speed:40, alive });
    else { lis[k].querySelector(".tl-t").textContent = lines[k].t; await sleep(lines[k].c === "dim" ? 260 : 520); }
  }
}

/* ---------------- feature tabs ---------------- */
function tabs(){
  const box = document.querySelector("#home .ftabs"); if (!box || box.dataset.on) return;
  box.dataset.on = "1";
  const all = [...box.querySelectorAll(".ft-tab")];
  const pick = i => {
    all.forEach((b, k) => { const on = k === i; b.classList.toggle("on", on); b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1; });
    box.querySelectorAll(".ft-panel").forEach(p => { const on = Number(p.dataset.fp) === i; p.hidden = !on; p.classList.toggle("on", on); });
  };
  box.addEventListener("click", e => { const b = e.target.closest(".ft-tab"); if (b) pick(Number(b.dataset.ft)); });
  box.addEventListener("keydown", e => {
    const b = e.target.closest(".ft-tab"); if (!b) return;
    const i = Number(b.dataset.ft), n = all.length;
    let j = null;
    if (e.key === "ArrowRight") j = (i + 1) % n; else if (e.key === "ArrowLeft") j = (i - 1 + n) % n;
    else if (e.key === "Home") j = 0; else if (e.key === "End") j = n - 1;
    if (j !== null){ e.preventDefault(); pick(j); all[j].focus(); }
  });
  pick(0);
}

/* ---------------- public ---------------- */
let started = false, heroCode = "";
export function initHome(opts = {}){
  heroCode = opts.heroCode || heroCode;
  if (started) return;
  started = true;
  codeBg(); tabs(); heroCmd(); heroTyper();
  whenVisible($("diffCard"), diffLoop, .25);
  whenVisible($("termLog"), () => termLog(heroCode), .35);
}
/* language changed: rebuild the text that comes from JavaScript */
export function rerenderHome(){
  if (!started) return;
  heroTyper();
  if ($("diffCard") && $("diffCard").innerHTML) diffLoop();
  if ($("termLog") && $("termLog").innerHTML) termLog(heroCode);
}
