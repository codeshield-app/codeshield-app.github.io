/* CodeShield — shared UI kit: language helpers, notifications, side drawer, modal,
   motion (reveal on scroll, count-up, page transitions) and small SVG charts.
   No dependencies; every animation respects prefers-reduced-motion and a "lite" mode
   for low-power devices. */

export const $ = id => document.getElementById(id);
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
export const isAr = () => document.documentElement.lang !== "en";
export const T = (en, ar) => isAr() ? ar : en;
export const nf = (n, opts) => Number(n).toLocaleString(isAr() ? "ar-SA" : "en-US", opts);
export const pctText = (x, digits = 0) => (x * 100).toFixed(digits).replace(/\.0+$/, "") + "%";

/* ---------------- device capability ---------------- */
const mq = q => window.matchMedia ? matchMedia(q) : { matches:false, addEventListener(){} };
const rmq = mq("(prefers-reduced-motion: reduce)");
export const reduceMotion = () => rmq.matches;
export const lite = () => document.documentElement.classList.contains("lite");
(function detectLite(){
  const mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 8;
  if (mem <= 2 || cores <= 2) document.documentElement.classList.add("lite");
})();

/* Arabic text with embedded Latin terms: isolate each Latin run so punctuation stays in place
   and highlight it as a technical term. Input is plain text; output is safe HTML. */
export function arText(text, cls = "term"){
  const raw = String(text ?? "");
  if (!isAr()) return esc(raw);
  const re = /[A-Za-z][A-Za-z0-9_.\-+/:#=()'"*$]*(?:[ ][A-Za-z0-9][A-Za-z0-9_.\-+/:#=()'"*$]*)*/g;
  let out = "", last = 0, m;
  while ((m = re.exec(raw))){
    const t = m[0].replace(/[.,:;)]+$/, "");
    out += esc(raw.slice(last, m.index)) + `<bdi class="${cls}">${esc(t)}</bdi>`;
    last = m.index + t.length;
    re.lastIndex = last;
  }
  return out + esc(raw.slice(last));
}

/* ---------------- notifications ---------------- */
const TOAST_IC = {
  success:'<path d="M5 12.5l4.2 4.2L19 7"/>',
  error:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5.5M12 16.4v.1"/>',
  warn:'<path d="M12 4l9 16H3z"/><path d="M12 10v4.5M12 17.4v.1"/>',
  info:'<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.6v.1"/>'
};
export function toast(msg, type){
  const host = $("toast"); if (!host) return;
  if (!type) type = /✓|تم |Done|copied|verified|Downloaded|ready/i.test(msg) ? "success" : /✗|تعذّر|Could not|not verified|لم يتحقق|damaged|تالف/i.test(msg) ? "error" : "info";
  const el = document.createElement("div");
  el.className = "toast-item " + type;
  el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${TOAST_IC[type] || TOAST_IC.info}</svg><span></span>`;
  el.querySelector("span").textContent = msg;
  host.appendChild(el);
  while (host.children.length > 3) host.firstElementChild.remove();
  requestAnimationFrame(() => el.classList.add("show"));
  const kill = () => { el.classList.remove("show"); el.classList.add("hide"); setTimeout(() => el.remove(), 300); };
  el.addEventListener("click", kill);
  setTimeout(kill, type === "error" ? 4600 : 3200);
}

/* ---------------- focus trap shared by drawer and modal ---------------- */
const FOCUSABLE = 'a[href],button:not([disabled]),textarea,input,select,[tabindex]:not([tabindex="-1"])';
function trap(e, root){
  if (e.key !== "Tab") return;
  const f = [...root.querySelectorAll(FOCUSABLE)].filter(x => x.offsetParent !== null);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
}

/* ---------------- side drawer (findings, rules) ---------------- */
export const drawer = (() => {
  let ctx = null, lastFocus = null, onClose = null;
  const el = () => $("drawer");
  function open(html, context, closeCb){
    const d = el(); if (!d) return;
    const wasOpen = d.classList.contains("open");
    if (!wasOpen) lastFocus = document.activeElement;
    ctx = context || null; onClose = closeCb || null;
    d.querySelector(".drawer-body").innerHTML = html;
    d.hidden = false;
    d.setAttribute("aria-hidden", "false");
    document.body.classList.add("drawer-on");
    requestAnimationFrame(() => {
      d.classList.add("open");
      d.querySelector(".drawer-body").scrollTop = 0;
      if (!wasOpen){ const h = d.querySelector("[data-drawer-focus]") || d.querySelector(".drawer-x"); h && h.focus({ preventScroll:true }); }
    });
    stagger(d.querySelectorAll(".drawer-body [data-dstag]"), 40);
  }
  function update(html){
    const d = el(); if (!d || !d.classList.contains("open")) return;
    const body = d.querySelector(".drawer-body"), top = body.scrollTop;
    body.innerHTML = html; body.scrollTop = top;
  }
  function close(){
    const d = el(); if (!d || !d.classList.contains("open")) return;
    d.classList.remove("open"); d.setAttribute("aria-hidden", "true");
    document.body.classList.remove("drawer-on");
    const cb = onClose; ctx = null; onClose = null;
    setTimeout(() => { if (!d.classList.contains("open")) d.hidden = true; }, reduceMotion() ? 0 : 320);
    if (lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll:true });
    cb && cb();
  }
  document.addEventListener("click", e => {
    if (e.target.closest("[data-drawer-close]")) close();
  });
  document.addEventListener("keydown", e => {
    const d = el(); if (!d || !d.classList.contains("open")) return;
    if (e.key === "Escape" && !document.querySelector(".yt-modal.open")){ e.preventDefault(); close(); }
    else trap(e, d.querySelector(".drawer-panel"));
  });
  return { open, update, close, context:() => ctx, isOpen:() => !!(el() && el().classList.contains("open")) };
})();

/* ---------------- confirm dialog (replaces window.confirm for a consistent look) ---------------- */
export function confirmBox({ title, text, ok, cancel, danger }){
  return new Promise(resolve => {
    const wrap = document.createElement("div");
    wrap.className = "cbox"; wrap.setAttribute("role", "alertdialog"); wrap.setAttribute("aria-modal", "true");
    wrap.innerHTML = `<div class="cbox-card"><h3>${esc(title)}</h3><p>${esc(text)}</p>
      <div class="row end"><button class="btn" data-c="0">${esc(cancel || T("Cancel", "إلغاء"))}</button>
      <button class="btn ${danger ? "danger-solid" : "primary"}" data-c="1">${esc(ok || T("OK", "موافق"))}</button></div></div>`;
    const prev = document.activeElement;
    document.body.appendChild(wrap);
    requestAnimationFrame(() => { wrap.classList.add("on"); wrap.querySelector('[data-c="1"]').focus(); });
    const done = v => { wrap.classList.remove("on"); setTimeout(() => wrap.remove(), 220); prev && prev.focus && prev.focus(); document.removeEventListener("keydown", key, true); resolve(v); };
    const key = e => { if (e.key === "Escape"){ e.stopPropagation(); done(false); } else trap(e, wrap); };
    document.addEventListener("keydown", key, true);
    wrap.addEventListener("click", e => { const b = e.target.closest("[data-c]"); if (b) done(b.dataset.c === "1"); else if (e.target === wrap) done(false); });
  });
}

/* ---------------- motion ---------------- */
export function stagger(nodes, step = 60, start = 0){
  if (reduceMotion()) return;
  [...nodes].forEach((n, i) => { n.style.setProperty("--d", Math.min(start + i * step, 900) + "ms"); n.classList.remove("in-st"); void n.offsetWidth; n.classList.add("in-st"); });
}

let io = null;
export function reveal(root = document){
  const items = root.querySelectorAll("[data-reveal]:not(.is-in)");
  if (reduceMotion() || !("IntersectionObserver" in window)){ items.forEach(n => n.classList.add("is-in")); return; }
  io = io || new IntersectionObserver(entries => entries.forEach(en => {
    if (!en.isIntersecting) return;
    const n = en.target; n.classList.add("is-in"); io.unobserve(n);
    countUp(n);
    n.dispatchEvent(new CustomEvent("cs:reveal"));
  }), { rootMargin:"0px 0px -8% 0px", threshold:.12 });
  items.forEach(n => {
    const p = n.parentElement;
    if (p && p.hasAttribute("data-stagger")) n.style.setProperty("--i", [...p.children].indexOf(n));
    io.observe(n);
  });
}

/* numbers with data-count animate from 0 when shown; data-dec keeps decimals; data-suffix appends */
export function countUp(root){
  const list = root.matches && root.matches("[data-count]") ? [root] : [...root.querySelectorAll("[data-count]")];
  list.forEach(n => {
    if (n.dataset.counted) return;
    n.dataset.counted = "1";
    const to = Number(n.dataset.count), dec = Number(n.dataset.dec || 0), suf = n.dataset.suffix || "";
    const o = { minimumFractionDigits:dec, maximumFractionDigits:dec };
    const fmt = v => (n.closest("[data-latin]") ? Number(v).toLocaleString("en-US", o) : nf(v, o)) + suf;   // code-styled numbers keep Latin digits
    if (!isFinite(to)) return;
    if (reduceMotion() || lite() || !to){ n.textContent = fmt(to); return; }
    const t0 = performance.now(), dur = 900;
    const step = now => { const k = Math.min(1, (now - t0) / dur); n.textContent = fmt(to * (1 - Math.pow(1 - k, 3))); if (k < 1 && n.isConnected) requestAnimationFrame(step); };
    n.textContent = fmt(0); requestAnimationFrame(step);
  });
}

/* ---------------- tiny SVG charts ---------------- */
/* circular gauge: value 0..1 (or null = no data) */
export function gauge(value, { size = 120, stroke = 10, tone = "accent", label = "", sub = "" } = {}){
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, has = value !== null && value !== undefined && isFinite(value);
  const v = has ? Math.max(0, Math.min(1, value)) : 0;
  return `<div class="gauge ${has ? "" : "nodata"} t-${tone}" style="--c:${c.toFixed(2)};--v:${v}" role="img" aria-label="${esc(label)} ${has ? pctText(v, 1) : T("no data", "لا توجد بيانات")}">
    <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><circle class="g-bg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}"/>
    <circle class="g-fg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${c.toFixed(2)}"/></svg>
    <div class="g-in"><b>${has ? `<span data-count="${(v * 100).toFixed(1)}" data-dec="${v * 100 % 1 ? 1 : 0}" data-suffix="%">${pctText(v, 1)}</span>` : "—"}</b>${sub ? `<small>${sub}</small>` : ""}</div></div>`;
}
/* animate gauges inside root when visible */
export function armGauges(root){
  root.querySelectorAll(".gauge:not(.nodata)").forEach(g => {
    const fg = g.querySelector(".g-fg"), c = Number(getComputedStyle(g).getPropertyValue("--c")) || Number(fg.getAttribute("stroke-dasharray")), v = Number(g.style.getPropertyValue("--v"));
    const set = () => { fg.style.strokeDashoffset = String(c * (1 - v)); countUp(g); };
    if (reduceMotion()) { fg.style.transition = "none"; set(); return; }
    if (!("IntersectionObserver" in window)) return set();
    const o = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)){ o.disconnect(); requestAnimationFrame(set); } }, { threshold:.3 });
    o.observe(g);
  });
}

/* sparkline from an array of numbers (0..100 scale by default) */
export function sparkline(vals, { w = 120, h = 36, min = 0, max = 100, cls = "" } = {}){
  if (!vals || vals.length < 2) return "";
  const xs = i => (i * (w - 4) / (vals.length - 1) + 2).toFixed(1), ys = v => (h - 3 - (v - min) / ((max - min) || 1) * (h - 6)).toFixed(1);
  const d = vals.map((v, i) => `${i ? "L" : "M"}${xs(i)},${ys(v)}`).join(" ");
  const up = vals[vals.length - 1] >= vals[0];
  return `<svg class="spark ${up ? "up" : "down"} ${cls}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true" dir="ltr">
    <path class="sp-area" d="${d} L${xs(vals.length - 1)},${h} L${xs(0)},${h} Z"/><path class="sp-line" d="${d}"/>
    <circle cx="${xs(vals.length - 1)}" cy="${ys(vals[vals.length - 1])}" r="2.6"/></svg>`;
}

/* donut from segments [{ v, cls, label }] */
export function donut(segs, { size = 150, stroke = 20, center = "", sub = "" } = {}){
  const total = segs.reduce((s, x) => s + x.v, 0), r = (size - stroke) / 2, c = 2 * Math.PI * r;
  let acc = 0;
  const arcs = total ? segs.filter(s => s.v).map(s => {
    const len = s.v / total * c, gap = segs.filter(x => x.v).length > 1 ? 2 : 0;
    const out = `<circle class="d-seg ${s.cls}" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}" stroke-dasharray="${Math.max(0, len - gap).toFixed(2)} ${c.toFixed(2)}" stroke-dashoffset="${(-acc).toFixed(2)}"><title>${esc(s.label)}: ${s.v}</title></circle>`;
    acc += len; return out;
  }).join("") : "";
  return `<div class="donut"><svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true"><g transform="rotate(-90 ${size / 2} ${size / 2})">
    <circle class="d-bg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}"/>${arcs}</g></svg>
    <div class="d-in"><b>${center}</b><small>${sub}</small></div></div>`;
}

/* delta badge (only when a real comparison exists) */
export function delta(cur, prev, { invert = false, unit = "" } = {}){
  if (prev === null || prev === undefined || !isFinite(prev) || !isFinite(cur)) return "";
  const d = cur - prev;
  if (d === 0) return `<span class="delta flat" title="${T("No change since the previous scan", "بدون تغيير عن الفحص السابق")}">● ${T("no change", "بدون تغيير")}</span>`;
  const good = invert ? d < 0 : d > 0;
  return `<span class="delta ${good ? "up" : "down"}" title="${T("Compared with the previous scan", "مقارنة بالفحص السابق")}">${d > 0 ? "▲" : "▼"} <bdi>${d > 0 ? "+" : ""}${nf(d)}${unit}</bdi></span>`;
}
