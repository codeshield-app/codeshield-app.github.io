import { tile, glyph } from "./icons.js";
/* CodeShield — "video lessons": short animated lessons with Arabic captions and
   optional narration (the browser's own speech engine). Everything runs locally,
   so the lessons work offline and add no large video files. */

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

let player = null;   // { v, i, playing, sound, timer }

function speak(text, onEnd){
  const s = window.speechSynthesis;
  if (!s || !player || !player.sound){ return false; }
  s.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const ar = s.getVoices().find(v => /^ar/i.test(v.lang));
  if (ar) u.voice = ar;
  u.lang = ar ? ar.lang : "ar-SA"; u.rate = 0.95;
  u.onend = onEnd; s.speak(u);
  return true;
}

function show(T){
  if (!player) return;
  const { v, i } = player, sc = v.scenes[i];
  const stage = document.getElementById("vlStage"); if (!stage) { stop(); return; }
  stage.innerHTML = `<div class="vl-scene">${sc.html}</div>`;
  document.getElementById("vlCap").textContent = sc.cap;
  document.getElementById("vlBar").style.width = ((i + 1) / v.scenes.length * 100) + "%";
  document.getElementById("vlStep").textContent = `${i + 1} / ${v.scenes.length}`;
  clearTimeout(player.timer);
  if (!player.playing) return;
  const advance = () => { if (!player || !player.playing) return; if (player.i < v.scenes.length - 1){ player.i++; show(T); } else { player.playing = false; updateBtn(T); } };
  const spoken = speak(sc.cap, () => { player && (player.timer = setTimeout(advance, 700)); });
  if (!spoken) player.timer = setTimeout(advance, Math.max(3800, sc.cap.length * 85));
}

function updateBtn(T){ const b = document.getElementById("vlPlay"); if (b) b.innerHTML = glyph(player && player.playing ? "pause" : "play"); }
function stop(){ if (player){ clearTimeout(player.timer); window.speechSynthesis && speechSynthesis.cancel(); } player = null; }

/* hand-picked explainers by other creators on YouTube (links only, verified to exist);
   they need internet, so they open in a new tab and the offline lessons above stay primary */
export const YT = [
  { id:"Bd8xANF5hjg", ar:true,  t:"شرح ثغرة الحقن SQL Injection للمبرمجين", by:"theadvphp", tag:"SQL" },
  { id:"tMkS_o_iXOc", ar:true,  t:"شرح ثغرة SQL Injection بالتفصيل للمبتدئين", by:"GenTiL Security", tag:"SQL" },
  { id:"biyvUvtG4fk", ar:true,  t:"ثغرة XSS: شرح وأمثلة آمنة وطرق الحماية", by:"professional computer", tag:"XSS" },
  { id:"z_3VcU_FEI4", ar:true,  t:"أهم ١٠ مخاطر أمنية في تطبيقات الويب (OWASP Top 10)", by:"Sudanese Developers Association", tag:"OWASP" },
  { id:"Z3gDVZuCI3s", ar:true,  t:"ما هي قائمة OWASP Top 10؟", by:"محمد مصلح", tag:"OWASP" },
  { id:"ciNHn38EyRc", ar:false, t:"Running an SQL Injection Attack", by:"Computerphile", tag:"SQL" },
  { id:"L5l9lSnNMxg", ar:false, t:"Cracking Websites with Cross Site Scripting", by:"Computerphile", tag:"XSS" },
  { id:"8ZtInClXe1Q", ar:false, t:"How NOT to Store Passwords!", by:"Computerphile", tag:"كلمات المرور" },
  { id:"4YOpILi9Oxs", ar:false, t:"7 Security risks you should never take as a developer", by:"Fireship", tag:"عام" }
];
const ytHTML = (T, esc) => `<div class="yt-sec">
  <h3 class="yt-h">${tile("play","red")} ${T("Learn more on YouTube", "تعلّم أكثر من يوتيوب")}</h3>
  <p class="note">${T("Explainers by other developers and educators, picked to match the lessons above. They need internet and open on YouTube.", "شروحات من مبرمجين وصنّاع محتوى آخرين، اخترناها لتكمّل الدروس فوق. تحتاج إنترنت وتفتح في يوتيوب.")}</p>
  <div class="yt-grid">${YT.map(v => `<a class="card yt-card" href="https://www.youtube.com/watch?v=${v.id}" target="_blank" rel="noopener noreferrer">
    <span class="yt-play">▶</span><span class="yt-meta"><b ${v.ar ? "" : `dir="ltr"`}>${esc(v.t)}</b><small><span class="yt-tag">${esc(v.tag)}</span> ${v.ar ? "عربي" : "English"} · ${esc(v.by)}</small></span></a>`).join("")}</div>
  <p class="note" style="margin-top:8px">${T("All rights belong to their creators. CodeShield isn't affiliated with these channels.", "الحقوق محفوظة لأصحابها، وكودشيلد غير مرتبط بهذه القنوات.")}</p>
</div>`;

export function videosHTML(T, esc){
  if (player) return playerHTML(T, esc);
  return `<div class="vl-grid">${VIDEOS.map(v => `
    <button class="card vl-card" data-vid="open" data-id="${v.id}">
      <div class="vl-thumb"><span>${v.icon}</span><i>▶</i></div>
      <div class="vl-meta"><b>${esc(T(v.title_en, v.title_ar))}</b><small>${v.scenes.length} ${T("scenes", "مشاهد")} · NCA ${v.nca}</small></div>
    </button>`).join("")}</div>
    <p class="note" style="margin-top:12px">${T("Animated lessons with Arabic captions. Narration uses your device's Arabic voice when available, and everything works offline.", "دروس متحركة بشرح عربي مكتوب، وبصوت عربي إذا كان متوفرًا في جهازك، وتشتغل بدون إنترنت.")}</p>${ytHTML(T, esc)}`;
}

function playerHTML(T, esc){
  const v = player.v;
  return `<div class="card vl-player">
    <div class="vl-top"><b>${v.icon} ${esc(T(v.title_en, v.title_ar))}</b><button class="btn sm" data-vid="close">✕ ${T("Close", "إغلاق")}</button></div>
    <div class="vl-stage" id="vlStage"></div>
    <div class="vl-cap" id="vlCap"></div>
    <div class="vl-progress"><div id="vlBar"></div></div>
    <div class="vl-ctrl">
      <button class="btn sm" data-vid="prev" aria-label="prev">${glyph("prev")}</button>
      <button class="btn primary sm" id="vlPlay" data-vid="play" aria-label="play">${glyph("pause")}</button>
      <button class="btn sm" data-vid="next" aria-label="next">${glyph("next")}</button>
      <span class="note" id="vlStep"></span>
      <button class="btn soft sm" data-vid="sound" id="vlSound">${player.sound ? glyph("sound") : glyph("mute")}</button>
      <button class="btn soft sm" data-go="learn" data-ac="open" data-rule="${v.id}">${glyph("book")} ${T("Full lesson", "الدرس الكامل")}</button>
    </div>
  </div>`;
}

export function initVideos(T, esc, rerender){
  document.addEventListener("click", e => {
    const a = e.target.closest("[data-vid]"); if (!a) return;
    const act = a.dataset.vid;
    if (act === "open"){ player = { v:VIDEOS.find(x => x.id === a.dataset.id), i:0, playing:true, sound:true, timer:null }; rerender(); show(T); updateBtn(T); return; }
    if (!player) return;
    if (act === "close"){ stop(); rerender(); }
    else if (act === "play"){ player.playing = !player.playing; if (!player.playing) speechSynthesis && speechSynthesis.cancel(); updateBtn(T); show(T); }
    else if (act === "next" && player.i < player.v.scenes.length - 1){ player.i++; show(T); }
    else if (act === "prev" && player.i > 0){ player.i--; show(T); }
    else if (act === "sound"){ player.sound = !player.sound; if (!player.sound) speechSynthesis && speechSynthesis.cancel(); document.getElementById("vlSound").innerHTML = player.sound ? glyph("sound") : glyph("mute"); show(T); }
  });
  return { stop, isOpen:() => !!player, refresh:() => { if (player){ show(T); updateBtn(T); } } };
}
