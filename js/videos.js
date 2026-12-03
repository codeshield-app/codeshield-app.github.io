import { tile, glyph } from "./icons.js";
import { speakOnce, stopAll, canSpeak } from "./tts.js";
/* CodeShield — video lessons.
   1) Short animated lessons drawn in HTML/CSS with Arabic captions and narration from the device's
      voice. They run locally, so they work offline and add no large video files.
   2) YouTube explainers played inside the site (privacy-enhanced mode). */

const code = s => `<pre class="vl-code">${s}</pre>`;
const bad = s => `<span class="vl-bad">${s}</span>`;
const good = s => `<span class="vl-good">${s}</span>`;

export const VIDEOS = [
  { id:"SQLI", icon:tile("db", "red"), title_ar:"حقن SQL في دقيقة", title_en:"SQL injection in one minute", nca:"1-6-3-1", scenes:[
    { cap:"هذا موقع يسأل المستخدم عن رقمه، ويجيب بياناته من قاعدة البيانات.", html:`<div class="vl-form"><label>رقم المستخدم</label><div class="vl-input vl-type">5</div></div>` },
    { cap:"المبرمج لصق رقم المستخدم مباشرة داخل أمر قاعدة البيانات.", html:code(`query = "SELECT * FROM users WHERE id=" + ${bad("user_id")}`) },
    { cap:"المستخدم الطيب يكتب خمسة، فيرجع له حسابه هو بس.", html:code(`SELECT * FROM users WHERE id=5`) + `<div class="vl-result ok">مستخدم واحد</div>` },
    { cap:"لكن المهاجم يكتب: خمسة أو واحد يساوي واحد.", html:`<div class="vl-form"><label>رقم المستخدم</label><div class="vl-input vl-type attacker">5 OR 1=1</div></div>` },
    { cap:"فيتغير معنى الأمر نفسه، ويرجع للمهاجم كل المستخدمين.", html:code(`SELECT * FROM users WHERE id=5 ${bad("OR 1=1")}`) + `<div class="vl-result bad">كل المستخدمين!</div>` },
    { cap:"الإصلاح: نرسل المدخل لحاله كبيانات، مو كجزء من الأمر.", html:code(`cursor.execute("SELECT * FROM users WHERE id = %s", (${good("user_id")},))`) },
    { cap:"ومختبر الإثبات يتأكد: الثغرة كانت موجودة، والإصلاح سدّها بدون ثغرة جديدة.", html:`<div class="vl-proof"><div class="f">✗ الأصل: فشل</div><div class="p">✓ الإصلاح: نجح بكل القواعد</div></div><div class="vl-nca">الضابط <bdi dir="ltr">1-6-3-1</bdi> · استخدام معايير التطوير الآمن</div>` }
  ]},
  { id:"XSS", icon:tile("code", "amber"), title_ar:"البرمجة عابرة المواقع (XSS)", title_en:"Cross-site scripting (XSS)", nca:"1-6-3-1", scenes:[
    { cap:"موقع يرحّب بالمستخدم باسمه.", html:`<div class="vl-page">مرحبًا، <b>نورة</b></div>` },
    { cap:"المبرمج حط الاسم داخل الصفحة كأنه كود HTML.", html:code(`greeting.innerHTML = "Hello, " + ${bad("name")}`) },
    { cap:"المهاجم يكتب بدل اسمه كود صغير.", html:`<div class="vl-form"><label>الاسم</label><div class="vl-input vl-type attacker">&lt;img src=x onerror=steal()&gt;</div></div>` },
    { cap:"والمتصفح ما يعرضه كنص، بل ينفّذه! فيقدر يسرق بيانات الزوار.", html:`<div class="vl-page danger">تم تنفيذ كود المهاجم!</div>` },
    { cap:"الإصلاح: نعرض المدخل كنص عادي، فما يتنفذ أبدًا.", html:code(`greeting.${good("textContent")} = "Hello, " + name`) },
    { cap:"وكودشيلد يثبت إن الإصلاح سد الثغرة.", html:`<div class="vl-proof"><div class="f">✗ الأصل: فشل</div><div class="p">✓ الإصلاح: نجح</div></div><div class="vl-nca">الضابط <bdi dir="ltr">1-6-3-1</bdi></div>` }
  ]},
  { id:"SECRET", icon:tile("key", "gold"), title_ar:"الأسرار المكتوبة داخل الكود", title_en:"Hard-coded secrets", nca:"2-8-3-2", scenes:[
    { cap:"مبرمج كتب مفتاح الخدمة السري داخل الكود نفسه.", html:code(`API_KEY = ${bad('"sk_live_9f2a..."')}`) },
    { cap:"ورفع الكود على GitHub. والمهاجمين عندهم برامج تدور على هالمفاتيح طول الوقت.", html:`<div class="vl-page danger">تم العثور على مفتاح مكشوف في مستودع عام</div>` },
    { cap:"وبالمفتاح، يقدر المهاجم يستخدم الخدمة على حسابك.", html:`<div class="vl-result bad">فاتورة غير متوقعة</div>` },
    { cap:"الإصلاح: نحفظ المفتاح في متغيرات البيئة على السيرفر، مو داخل الكود.", html:code(`API_KEY = ${good('os.environ["API_KEY"]')}`) },
    { cap:"وهذا يتوافق مع ضابط الإدارة الآمنة لمفاتيح التشفير.", html:`<div class="vl-proof"><div class="p">✓ لا توجد أسرار في الكود</div></div><div class="vl-nca">الضابط <bdi dir="ltr">2-8-3-2</bdi> · الإدارة الآمنة للمفاتيح</div>` }
  ]},
  { id:"WEAKHASH", icon:tile("unlock", "navy"), title_ar:"كلمات المرور وخوارزمية MD5", title_en:"Passwords and MD5", nca:"2-8-3-1", scenes:[
    { cap:"موقع يحفظ كلمات المرور بخوارزمية اسمها MD5.", html:code(`hash = hashlib.${bad("md5")}(password)`) },
    { cap:"المشكلة إن MD5 سريعة جدًا، فالمهاجم يجرب مليارات كلمات المرور كل ثانية.", html:`<div class="vl-result bad">5f4dcc3b... ← "password" في ثانية</div>` },
    { cap:"الإصلاح: خوارزمية بطيئة مصممة لكلمات المرور، مثل bcrypt.", html:code(`hash = ${good("bcrypt.hashpw")}(password, bcrypt.gensalt())`) },
    { cap:"وهذا يتوافق مع ضابط استخدام حلول التشفير المعتمدة.", html:`<div class="vl-proof"><div class="f">✗ الأصل: فشل</div><div class="p">✓ الإصلاح: نجح</div></div><div class="vl-nca">الضابط <bdi dir="ltr">2-8-3-1</bdi> · حلول تشفير معتمدة</div>` }
  ]}
];


/* ================= animated lesson player (local, offline) ================= */
let player = null;   // { v, i, playing, sound, timer }

function show(T){
  if (!player) return;
  const { v, i } = player, sc = v.scenes[i];
  const stage = document.getElementById("vlStage"); if (!stage){ stop(); return; }
  stage.innerHTML = `<div class="vl-scene">${sc.html}</div>`;
  const cap = document.getElementById("vlCap"); cap.textContent = sc.cap; cap.classList.remove("in"); void cap.offsetWidth; cap.classList.add("in");
  document.getElementById("vlBar").style.width = ((i + 1) / v.scenes.length * 100) + "%";
  document.getElementById("vlStep").textContent = `${i + 1} / ${v.scenes.length}`;
  document.querySelectorAll(".vl-dots button").forEach((b, k) => { b.classList.toggle("on", k === i); b.classList.toggle("done", k < i); });
  clearTimeout(player.timer);
  stopAll();
  if (!player.playing) return;
  const advance = () => { if (!player || !player.playing) return; if (player.i < v.scenes.length - 1){ player.i++; show(T); } else { player.playing = false; updateBtn(T); } };
  const spoken = player.sound && speakOnce(sc.cap, { lang:"ar", onend:() => { if (player) player.timer = setTimeout(advance, 650); } });
  if (!spoken) player.timer = setTimeout(advance, Math.max(3800, sc.cap.length * 85));
}
function updateBtn(T){
  const b = document.getElementById("vlPlay"); if (!b) return;
  b.innerHTML = glyph(player && player.playing ? "pause" : "play");
  b.setAttribute("aria-label", player && player.playing ? T("Pause", "إيقاف مؤقت") : T("Play", "تشغيل"));
}
function stop(){ if (player){ clearTimeout(player.timer); } stopAll(); player = null; }

/* ================= YouTube lessons, played inside the site =================
   Hand-picked explainers by other creators (links verified to exist). The thumbnail is a plain
   image from i.ytimg.com; the player (youtube-nocookie.com, privacy-enhanced mode) is created only
   after the visitor presses play, so nothing from YouTube loads before that. */
export const YT = [
  { url:"https://www.youtube.com/watch?v=Bd8xANF5hjg", ar:true,  t:"شرح ثغرة الحقن SQL Injection للمبرمجين", by:"theadvphp", tag:"SQL" },
  { url:"https://youtu.be/tMkS_o_iXOc",                 ar:true,  t:"شرح ثغرة SQL Injection بالتفصيل للمبتدئين", by:"GenTiL Security", tag:"SQL" },
  { url:"https://www.youtube.com/watch?v=biyvUvtG4fk", ar:true,  t:"ثغرة XSS: شرح وأمثلة آمنة وطرق الحماية", by:"professional computer", tag:"XSS" },
  { url:"https://www.youtube.com/watch?v=z_3VcU_FEI4", ar:true,  t:"أهم ١٠ مخاطر أمنية في تطبيقات الويب (OWASP Top 10)", by:"Sudanese Developers Association", tag:"OWASP" },
  { url:"https://www.youtube.com/watch?v=Z3gDVZuCI3s", ar:true,  t:"ما هي قائمة OWASP Top 10؟", by:"محمد مصلح", tag:"OWASP" },
  { url:"https://www.youtube.com/watch?v=ciNHn38EyRc", ar:false, t:"Running an SQL Injection Attack", by:"Computerphile", tag:"SQL" },
  { url:"https://www.youtube.com/watch?v=L5l9lSnNMxg", ar:false, t:"Cracking Websites with Cross Site Scripting", by:"Computerphile", tag:"XSS" },
  { url:"https://www.youtube.com/watch?v=8ZtInClXe1Q", ar:false, t:"How NOT to Store Passwords!", by:"Computerphile", tag:"Passwords" },
  { url:"https://www.youtube.com/watch?v=4YOpILi9Oxs", ar:false, t:"7 Security risks you should never take as a developer", by:"Fireship", tag:"General" }
];
const TAG_AR = { Passwords:"كلمات المرور", General:"عام" };

/* video id from youtube.com/watch?v=, youtu.be/, youtube.com/shorts/, youtube.com/embed/ and youtube-nocookie.com/embed/ */
export function ytId(url){
  try {
    const u = new URL(String(url).trim());
    const host = u.hostname.replace(/^www\.|^m\./, "");
    let id = "";
    if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0];
    else if (/^(youtube\.com|youtube-nocookie\.com|music\.youtube\.com)$/.test(host)){
      if (u.pathname === "/watch") id = u.searchParams.get("v") || "";
      else { const m = u.pathname.match(/^\/(?:shorts|embed|live|v)\/([^/?#]+)/); if (m) id = m[1]; }
    }
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch (e) { return null; }
}
const thumb = (id, q = "hqdefault") => `https://i.ytimg.com/vi/${id}/${q}.jpg`;
const embed = id => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1&playsinline=1`;

const ytCardHTML = (v, T, esc) => {
  const id = ytId(v.url); if (!id) return "";
  return `<button class="yt-card" data-yt="${id}" data-reveal="up" aria-label="${T("Play video:", "شغّل المقطع:")} ${esc(v.t)}">
    <span class="yt-thumb"><img src="${thumb(id)}" alt="" loading="lazy" decoding="async" width="480" height="360" data-yt-img>
      <span class="yt-fallback" aria-hidden="true">${glyph("play")}</span>
      <span class="yt-playbtn" aria-hidden="true"><svg viewBox="0 0 68 48"><path class="b" d="M66.5 7.7a8.5 8.5 0 00-6-6C55.2.3 34 .3 34 .3s-21.2 0-26.5 1.4a8.5 8.5 0 00-6 6C.1 13 .1 24 .1 24s0 11 1.4 16.3a8.5 8.5 0 006 6C12.8 47.7 34 47.7 34 47.7s21.2 0 26.5-1.4a8.5 8.5 0 006-6C67.9 35 67.9 24 67.9 24s0-11-1.4-16.3z"/><path class="p" d="M27 34V14l18 10z"/></svg></span>
      <span class="yt-lang">${v.ar ? "عربي" : "English"}</span></span>
    <span class="yt-meta"><b ${v.ar ? "" : `dir="ltr"`}>${esc(v.t)}</b><small><span class="yt-tag">${esc(v.ar ? v.tag : T(v.tag, TAG_AR[v.tag] || v.tag))}</span> <span ${/[a-z]/i.test(v.by) ? `dir="ltr"` : ""}>${esc(v.by)}</span></small></span>
  </button>`;
};

const ytHTML = (T, esc) => `<section class="yt-sec">
  <div class="sec-head"><div><h3 class="yt-h">${tile("play", "red")} ${T("Explainers from YouTube", "شروحات من يوتيوب")}</h3>
  <p class="note">${T("Hand-picked videos by other educators that extend the lessons. They play right here, in YouTube's privacy-enhanced mode, and need an internet connection.",
    "مقاطع مختارة من مبرمجين وصنّاع محتوى آخرين تكمّل الدروس. تُشغَّل هنا داخل الموقع بوضع الخصوصية المحسّن من يوتيوب، وتحتاج اتصالًا بالإنترنت.")}</p></div></div>
  <div class="yt-grid" data-stagger>${YT.map(v => ytCardHTML(v, T, esc)).join("")}</div>
  <p class="note" style="margin-top:10px">${T("All rights belong to their creators. CodeShield isn't affiliated with these channels.", "الحقوق محفوظة لأصحابها، وكودشيلد غير مرتبط بهذه القنوات.")}</p>
</section>`;

export function videosHTML(T, esc){
  if (player) return playerHTML(T, esc);
  return `<section>
    <div class="sec-head"><div><h3>${T("Interactive animated lessons", "دروس متحركة تفاعلية")}</h3>
      <p class="note">${T("Short scene-by-scene lessons with Arabic captions and narration from your device's voice. They work offline.", "دروس قصيرة مشهدًا بمشهد، بشرح عربي مكتوب وقراءة صوتية من صوت جهازك، وتعمل بدون إنترنت.")}</p></div></div>
    <div class="vl-grid" data-stagger>${VIDEOS.map(v => `
    <button class="vl-card" data-vid="open" data-id="${v.id}" data-reveal="up">
      <span class="vl-thumb"><span class="vl-ic">${v.icon}</span><span class="vl-go">${glyph("play")}</span></span>
      <span class="vl-meta"><b>${esc(T(v.title_en, v.title_ar))}</b><small>${v.scenes.length} ${T("scenes", "مشاهد")} · <bdi>NCA ${v.nca}</bdi></small></span>
    </button>`).join("")}</div></section>${ytHTML(T, esc)}`;
}

function playerHTML(T, esc){
  const v = player.v;
  return `<div class="card vl-player">
    <div class="vl-top"><b>${v.icon} ${esc(T(v.title_en, v.title_ar))}</b><button class="btn sm" data-vid="close">✕ ${T("Close", "إغلاق")}</button></div>
    <div class="vl-stage" id="vlStage"></div>
    <div class="vl-cap" id="vlCap" aria-live="polite"></div>
    <div class="vl-progress"><div id="vlBar"></div></div>
    <div class="vl-ctrl">
      <button class="btn sm" data-vid="prev" aria-label="${T("Previous scene", "المشهد السابق")}">${glyph("prev")}</button>
      <button class="btn primary sm" id="vlPlay" data-vid="play" aria-label="${T("Pause", "إيقاف مؤقت")}">${glyph("pause")}</button>
      <button class="btn sm" data-vid="next" aria-label="${T("Next scene", "المشهد التالي")}">${glyph("next")}</button>
      <span class="vl-dots">${v.scenes.map((_, k) => `<button data-vid="go" data-k="${k}" aria-label="${T("Scene", "المشهد")} ${k + 1}"></button>`).join("")}</span>
      <span class="note" id="vlStep"></span>
      <button class="btn soft sm" data-vid="sound" id="vlSound" aria-pressed="${player.sound}">${player.sound ? glyph("sound") : glyph("mute")} ${T("Narration", "الصوت")}</button>
      <button class="btn soft sm" data-go="learn" data-ac="open" data-rule="${v.id}">${glyph("book")} ${T("Full lesson", "الدرس الكامل")}</button>
    </div>
    <p class="note vl-voice">${canSpeak("ar") ? T("Narration uses your device's Arabic voice (synthetic, not a recorded human).", "القراءة بصوت جهازك العربي (صوت مُولَّد وليس تسجيلًا بشريًا).") : T("No Arabic voice on this device — captions only. Microsoft Edge includes natural Arabic voices.", "لا يوجد صوت عربي في جهازك — يُعرض الشرح مكتوبًا فقط. متصفح Microsoft Edge يتضمّن أصواتًا عربية طبيعية.")}</p>
  </div>`;
}

/* ---------------- YouTube theatre ---------------- */
function openYT(id, card, T, esc){
  const v = YT.find(x => ytId(x.url) === id) || { t:"", by:"" };
  const m = document.getElementById("ytModal"); if (!m) return;
  stop(); stopAll();
  const online = navigator.onLine !== false;
  m.querySelector(".yt-dialog").innerHTML = `
    <div class="yt-bar"><b ${v.ar ? "" : `dir="ltr"`}>${esc(v.t)}</b><button class="icon-btn" data-yt-close aria-label="${T("Close video", "إغلاق المقطع")}">✕</button></div>
    <div class="yt-frame">${online
      ? `<img class="yt-poster" src="${thumb(id)}" alt=""><div class="yt-spin" aria-hidden="true"></div>
         <iframe title="${esc(v.t)}" src="${embed(id)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" loading="eager"></iframe>`
      : `<div class="yt-off">${glyph("clock")}<b>${T("You're offline", "أنت غير متصل بالإنترنت")}</b><span>${T("YouTube videos need an internet connection. The animated lessons above work offline.", "مقاطع يوتيوب تحتاج اتصالًا بالإنترنت. الدروس المتحركة في الأعلى تعمل بدون إنترنت.")}</span></div>`}</div>
    <div class="yt-foot"><span class="note"><span ${/[a-z]/i.test(v.by) ? `dir="ltr"` : ""}>${esc(v.by)}</span> · ${T("privacy-enhanced mode", "وضع الخصوصية المحسّن")}</span>
      <span class="note">${T("If the video does not start, check your connection or try again.", "إذا لم يبدأ المقطع، تحقّق من الاتصال ثم أعد المحاولة.")}</span></div>`;
  const ifr = m.querySelector("iframe");
  if (ifr) ifr.addEventListener("load", () => m.querySelector(".yt-frame").classList.add("ready"), { once:true });
  m.hidden = false;
  m._from = card;
  const dlg = m.querySelector(".yt-dialog");
  /* FLIP: grow from the thumbnail into the player */
  const src = card && card.querySelector(".yt-thumb");
  if (src && !matchMedia("(prefers-reduced-motion: reduce)").matches){
    const a = src.getBoundingClientRect();
    requestAnimationFrame(() => {
      const b = dlg.getBoundingClientRect();
      dlg.style.transition = "none";
      dlg.style.transform = `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})`;
      dlg.style.transformOrigin = "0 0"; dlg.style.opacity = ".4";
      requestAnimationFrame(() => { dlg.style.transition = ""; dlg.style.transform = ""; dlg.style.opacity = ""; m.classList.add("open"); });
    });
  } else m.classList.add("open");
  document.body.classList.add("modal-on");
  setTimeout(() => { const x = m.querySelector("[data-yt-close]"); x && x.focus({ preventScroll:true }); }, 60);
}
function closeYT(){
  const m = document.getElementById("ytModal"); if (!m || m.hidden) return;
  m.classList.remove("open"); document.body.classList.remove("modal-on");
  setTimeout(() => { m.hidden = true; m.querySelector(".yt-dialog").innerHTML = ""; }, 260);   // removing the iframe stops playback
  if (m._from && m._from.isConnected) m._from.focus({ preventScroll:true });
}

export function initVideos(T, esc, rerender){
  document.addEventListener("click", e => {
    const yc = e.target.closest("[data-yt]");
    if (yc){ openYT(yc.dataset.yt, yc, T, esc); return; }
    if (e.target.closest("[data-yt-close]") || e.target.id === "ytModal"){ closeYT(); return; }
    const a = e.target.closest("[data-vid]"); if (!a) return;
    const act = a.dataset.vid;
    if (act === "open"){ player = { v:VIDEOS.find(x => x.id === a.dataset.id), i:0, playing:true, sound:true, timer:null }; rerender(); show(T); updateBtn(T); document.getElementById("acadBody")?.scrollIntoView({ block:"start", behavior:"smooth" }); return; }
    if (!player) return;
    if (act === "close"){ stop(); rerender(); }
    else if (act === "play"){ player.playing = !player.playing; if (!player.playing) stopAll(); updateBtn(T); show(T); }
    else if (act === "next" && player.i < player.v.scenes.length - 1){ player.i++; show(T); }
    else if (act === "prev" && player.i > 0){ player.i--; show(T); }
    else if (act === "go"){ player.i = Number(a.dataset.k); show(T); }
    else if (act === "sound"){ player.sound = !player.sound; if (!player.sound) stopAll(); a.innerHTML = (player.sound ? glyph("sound") : glyph("mute")) + " " + T("Narration", "الصوت"); a.setAttribute("aria-pressed", String(player.sound)); show(T); }
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && document.querySelector(".yt-modal.open")) closeYT(); });
  /* broken thumbnail: try the smaller one, then show the fallback tile (no inline handlers — strict CSP) */
  document.addEventListener("error", e => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || !img.matches("[data-yt-img]")) return;
    if (!img.dataset.tried){ img.dataset.tried = "1"; img.src = img.src.replace("hqdefault", "mqdefault"); }
    else img.closest(".yt-thumb").classList.add("noimg");
  }, true);
  return { stop:() => { stop(); closeYT(); }, isOpen:() => !!player, refresh:() => { if (player){ show(T); updateBtn(T); } } };
}
