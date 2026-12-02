/* CodeShield — field study ("التجربة الميدانية").
   Measures learning with a short pre-test, a learning session in the Academy, and the
   same test afterwards. Answers are anonymous and stay in this browser. A participant on
   another device gets a short result code that the researcher adds to the results here. */

const KEY = "codeshield-pilot";
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || { people:[] }; } catch (e) { return { people:[] }; } };
const save = d => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} };

/* same 8 questions before and after; the first option is the correct one (shown shuffled) */
export const QUESTIONS = [
  { q:"أي سطر فيه ثغرة حقن SQL؟", code:true, o:[`query = "SELECT * FROM users WHERE id=" + uid`, `cursor.execute("SELECT * FROM users WHERE id = %s", (uid,))`, `print("SELECT an option")`] },
  { q:"ما أفضل طريقة لإصلاح حقن SQL؟", o:["استعلام بمعاملات (Parameterized query)", "حذف المسافات من مدخل المستخدم", "تشفير قاعدة البيانات"] },
  { q:"ما الخطر في هذا السطر؟", code:`el.innerHTML = name`, o:["البرمجة عابرة المواقع (XSS): ينفّذ كود المهاجم", "يبطّئ الصفحة فقط", "لا يوجد أي خطر"] },
  { q:"أين نحفظ مفتاح API السري؟", o:["في متغيرات البيئة على الخادم", "داخل الكود حتى لا ننساه", "في تعليق داخل الكود"] },
  { q:"أي خوارزمية مناسبة لحفظ كلمات المرور؟", o:["bcrypt", "MD5", "SHA-1"] },
  { q:"ما المشكلة في هذا السطر؟", code:`return redirect(request.args.get("next"))`, o:["إعادة توجيه مفتوحة: المهاجم يوجّه الزائر لموقع مزيّف", "حقن SQL", "لا توجد مشكلة"] },
  { q:"ماذا يفعل verify=False هنا؟", code:`requests.get(url, verify=False)`, o:["يعطّل التحقق من شهادة الأمان (TLS)", "يسرّع الطلب بأمان", "يشفّر البيانات"] },
  { q:"ما الخطر في هذا السطر؟", code:`open(request.args["file"]).read()`, o:["اجتياز المسار: قراءة ملفات غير مسموحة", "البرمجة عابرة المواقع (XSS)", "لا يوجد خطر"] }
];
const N = QUESTIONS.length;

/* deterministic shuffle so the option order differs between questions but not between reloads */
const order = (i, phase) => { const a = [0, 1, 2]; let s = (i + 1) * (phase === "post" ? 7 : 3); for (let k = a.length - 1; k > 0; k--){ s = (s * 9301 + 49297) % 233280; const j = Math.floor(s / 233280 * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };

/* progress is kept in localStorage so a reload (e.g. a phone switching apps to send the
   result code) doesn't lose the answers or the final code */
const SKEY = "codeshield-pilot-state", LKEY = "codeshield-pilot-last";
let st = (() => { try { return JSON.parse(localStorage.getItem(SKEY)) || { view:"intro" }; } catch (e) { return { view:"intro" }; } })(); // intro | pre | learn | post | done | results
const keepSt = () => { try { localStorage.setItem(SKEY, JSON.stringify(st)); } catch (e) {} };
const lastCode = () => { try { return localStorage.getItem(LKEY) || ""; } catch (e) { return ""; } };
const scale = (name, label, val) => `<div class="pl-scale"><div class="pl-q">${label}</div><div class="pl-dots">${[1, 2, 3, 4, 5].map(n => `<button class="pl-dot ${val === n ? "on" : ""}" data-pl="${name}" data-v="${n}">${n}</button>`).join("")}</div><div class="pl-ends"><span>ضعيفة جدًا</span><span>ممتازة</span></div></div>`;

function testHTML(phase, esc){
  const ans = st[phase] || (st[phase] = Array(N).fill(-1));
  const conf = phase === "pre" ? "cPre" : "cPost";
  const done = ans.every(a => a >= 0) && st[conf];
  return `<div class="card pl-card">
    <div class="pl-top"><b>${phase === "pre" ? "١ · الاختبار القبلي" : "٣ · الاختبار البعدي"}</b><span class="row" style="gap:8px;align-items:center"><span class="note">${ans.filter(a => a >= 0).length} / ${N}</span><button class="btn sm" data-pl="back">إلغاء</button></span></div>
    ${QUESTIONS.map((Q, i) => `<div class="pl-item"><div class="pl-q">${i + 1}. ${esc(Q.q)}</div>
      ${typeof Q.code === "string" ? `<div class="finding-code ltr">${esc(Q.code)}</div>` : ""}
      <div class="pl-opts">${order(i, phase).map(k => `<button class="pl-opt ${ans[i] === k ? "on" : ""} ${Q.code === true ? "ltr mono" : ""}" data-pl="ans" data-ph="${phase}" data-i="${i}" data-k="${k}">${esc(Q.o[k])}</button>`).join("")}</div></div>`).join("")}
    ${scale(conf, "كم تقيّم/ين قدرتك على اكتشاف ثغرة أمنية في كود؟", st[conf])}
    ${phase === "post" ? scale("use", "كم كان كودشيلد مفيدًا لك؟", st.use) + `<div class="pl-scale"><div class="pl-q">هل ساعدك الشرح بالعربي على الفهم؟</div><div class="pl-dots">${[["1", "نعم"], ["0", "لا"]].map(([v, l]) => `<button class="pl-dot wide ${st.ar === +v ? "on" : ""}" data-pl="ar" data-v="${v}">${l}</button>`).join("")}</div></div>` : ""}
    <button class="btn primary" data-pl="${phase === "pre" ? "toLearn" : "finish"}" ${done && (phase === "pre" || (st.use && st.ar !== undefined)) ? "" : "disabled"}>${phase === "pre" ? "التالي: وقت التعلّم ←" : "إنهاء وعرض النتيجة"}</button>
  </div>`;
}

const score = a => a.filter(x => x === 0).length;
const codeOf = p => `CS-${p.pre}-${p.post}-${p.cPre}${p.cPost}-${p.use}${p.ar}`;
function parseCode(c){
  const m = String(c).trim().toUpperCase().match(/^CS-(\d)-(\d)-([1-5])([1-5])-([1-5])([01])$/);
  if (!m || +m[1] > N || +m[2] > N) return null;
  return { pre:+m[1], post:+m[2], cPre:+m[3], cPost:+m[4], use:+m[5], ar:+m[6], src:"code", at:new Date().toISOString().slice(0, 10) };
}

function stats(people){
  const n = people.length, avg = k => n ? people.reduce((s, p) => s + p[k], 0) / n : 0;
  return { n, pre:avg("pre"), post:avg("post"), cPre:avg("cPre"), cPost:avg("cPost"), use:avg("use"),
    ar:n ? people.filter(p => p.ar).length / n : 0, improved:n ? people.filter(p => p.post > p.pre).length / n : 0 };
}
const f1 = x => (Math.round(x * 10) / 10).toLocaleString("ar-SA");
const pct = x => Math.round(x * 100).toLocaleString("ar-SA") + "٪";

function chart(s){
  const W = 520, H = 210, bar = 70, max = N;
  const y = v => H - 34 - (v / max) * (H - 70);
  const bars = [["قبل", s.pre, "#a8842f", 140], ["بعد", s.post, "#006c35", 310]];
  return `<svg class="pl-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="متوسط الدرجة قبل وبعد" style="direction:ltr">
    ${[0, 2, 4, 6, 8].map(v => `<line x1="60" x2="${W - 40}" y1="${y(v)}" y2="${y(v)}" stroke="currentColor" stroke-opacity=".12"/><text x="50" y="${y(v) + 4}" font-size="11" text-anchor="end" fill="currentColor" opacity=".6">${v}</text>`).join("")}
    ${bars.map(([l, v, c, x]) => `<rect x="${x}" y="${y(v)}" width="${bar}" height="${H - 34 - y(v)}" rx="6" fill="${c}"/><text x="${x + bar / 2}" y="${y(v) - 8}" font-size="15" font-weight="700" text-anchor="middle" fill="currentColor">${f1(v)} / ${N}</text><text x="${x + bar / 2}" y="${H - 12}" font-size="13" text-anchor="middle" fill="currentColor">${l}</text>`).join("")}
  </svg>`;
}

function resultsHTML(esc){
  const d = load(), s = stats(d.people);
  return `<div class="card pl-card">
    <div class="pl-top"><b>📊 نتائج التجربة الميدانية</b><button class="btn sm" data-pl="back">رجوع</button></div>
    ${s.n ? `<div class="pl-kpis">
      <div><b>${s.n.toLocaleString("ar-SA")}</b><small>مشاركة</small></div>
      <div><b>${f1(s.pre)} ← ${f1(s.post)}</b><small>متوسط الدرجة من ${N}</small></div>
      <div><b>${pct(s.improved)}</b><small>تحسّنت درجتهم</small></div>
      <div><b>${f1(s.cPre)} ← ${f1(s.cPost)}</b><small>الثقة من ٥</small></div>
      <div><b>${f1(s.use)} / ٥</b><small>مدى الفائدة</small></div>
      <div><b>${pct(s.ar)}</b><small>الشرح العربي ساعدهم</small></div>
    </div>${chart(s)}
    <table class="pl-table"><tr><th>#</th><th>قبل</th><th>بعد</th><th>الثقة</th><th>الفائدة</th><th>المصدر</th></tr>
      ${d.people.map((p, i) => `<tr><td>${i + 1}</td><td>${p.pre}</td><td>${p.post}</td><td>${p.cPre} ← ${p.cPost}</td><td>${p.use}</td><td>${p.src === "code" ? "رمز" : "هذا الجهاز"}</td></tr>`).join("")}</table>`
    : `<p class="note">لا توجد مشاركات بعد.</p>`}
    <div class="pl-add"><input id="plCode" class="input ltr" placeholder="CS-3-7-24-51" aria-label="رمز نتيجة مشاركة"><button class="btn sm" data-pl="addCode">أضيفي رمز مشاركة</button></div>
    <div class="row" style="margin-top:10px;gap:8px;flex-wrap:wrap">
      ${s.n ? `<button class="btn soft sm" data-pl="csv">⬇ تنزيل النتائج CSV</button>` : ""}
      ${s.n ? `<button class="btn soft sm" data-pl="clear">حذف كل النتائج</button>` : ""}
    </div>
    <p class="note" style="margin-top:10px">المشاركات مجهولة الهوية، ونفس الأسئلة الثمانية قبل التعلّم وبعده. النتائج محفوظة في هذا المتصفح فقط.</p>
  </div>`;
}

export function pilotHTML(T, esc){
  if (st.view === "pre" || st.view === "post") return testHTML(st.view, esc);
  if (st.view === "results") return resultsHTML(esc);
  if (st.view === "learn") return `<div class="card pl-card">
    <div class="pl-top"><b>٢ · وقت التعلّم (حوالي ١٠ دقائق)</b></div>
    <ol class="pl-steps"><li>شاهدي درسين من <b>الدروس المرئية</b> 🎬</li><li>العبي جولة من <b>صيد الثغرات</b> 🎯 (مستوى مبتدئ)</li><li>افحصي المثال في <b>الفاحص المباشر</b>، وافتحي ثغرة واحدة واقرئي شرحها وإصلاحها</li></ol>
    <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn soft sm" data-actab="videos">🎬 الدروس المرئية</button><button class="btn soft sm" data-actab="hunt">🎯 صيد الثغرات</button><button class="btn soft sm" data-go="scanner">الفاحص المباشر</button></div>
    <p class="note" style="margin-top:10px">تقدّمك في التجربة محفوظ. ارجعي لتبويب «التجربة الميدانية» إذا خلصتِ.</p>
    <button class="btn primary" data-pl="toPost" style="margin-top:8px">خلصت التعلّم: ابدئي الاختبار البعدي ←</button>
  </div>`;
  if (st.view === "done"){ const p = st.last; return `<div class="card pl-card pl-done">
    <div class="pl-big">🎉</div><h3>شكرًا لمشاركتك!</h3>
    <div class="pl-kpis"><div><b>${p.pre} / ${N}</b><small>قبل</small></div><div><b>${p.post} / ${N}</b><small>بعد</small></div><div><b>${p.post - p.pre >= 0 ? "+" : ""}${p.post - p.pre}</b><small>التحسّن</small></div></div>
    <p>إذا كنت تشارك/ين من جهازك، أرسل/ي هذا الرمز للباحثة (تعليق في المنشور أو رسالة):</p><div class="pl-code ltr">${codeOf(p)}</div>
    <button class="btn primary" data-pl="again">مشاركة جديدة</button>
  </div>`; }
  return `<div class="card pl-card">
    <div class="pl-top"><b>🧪 التجربة الميدانية</b><button class="btn sm" data-pl="results">📊 النتائج</button></div>
    <p>نقيس هل كودشيلد يساعد فعلًا على فهم الأمن السيبراني: اختبار قصير من ${N.toLocaleString("ar-SA")} أسئلة، ثم ١٠ دقائق تعلّم في الأكاديمية، ثم نفس الاختبار مرة ثانية.</p>
    <ul class="pl-steps"><li>مدة المشاركة: حوالي ١٥ دقيقة</li><li>مجهولة الهوية، بدون اسم أو حساب</li><li>الإجابات تبقى في هذا الجهاز فقط</li></ul>
    <button class="btn primary" data-pl="start">ابدأ المشاركة ←</button>
    ${lastCode() ? `<p class="note" style="margin-top:12px">شاركت قبل؟ رمز نتيجتك الأخيرة:</p><div class="pl-code ltr">${esc(lastCode())}</div>` : ""}
  </div>`;
}

export function initPilot(rerender, toast){
  /* floating "back to the study" button: the learning step sends people to other tabs and
     screens, and without it they couldn't find their way back to the post-test */
  const fab = document.createElement("button");
  fab.type = "button"; fab.dataset.go = "learn"; fab.dataset.pl = "resume";
  fab.textContent = "🧪 رجوع للتجربة الميدانية ←";
  fab.style.cssText = "position:fixed;bottom:18px;left:50%;transform:translateX(-50%);z-index:60;display:none;white-space:nowrap;max-width:calc(100% - 32px);background:#1B8354;color:#fff;border:0;border-radius:999px;padding:12px 20px;font:inherit;font-weight:700;font-size:15px;box-shadow:0 6px 20px rgba(0,0,0,.25);cursor:pointer";
  document.body.appendChild(fab);
  const sync = () => { fab.style.display = ["pre", "learn", "post"].includes(st.view) && !document.querySelector(".screen.active .pl-card") ? "block" : "none"; };
  document.addEventListener("click", () => setTimeout(sync, 150));
  addEventListener("popstate", () => setTimeout(sync, 150));
  setTimeout(sync, 600);

  document.addEventListener("click", e => {
    const b = e.target.closest("[data-pl]"); if (!b) return;
    const a = b.dataset.pl, v = +b.dataset.v;
    if (a === "start" || a === "again"){ st = { view:"pre" }; }
    else if (a === "ans"){ st[b.dataset.ph][+b.dataset.i] = +b.dataset.k; }
    else if (["cPre", "cPost", "use", "ar"].includes(a)){ st[a] = v; }
    else if (a === "toLearn") st.view = "learn";
    else if (a === "toPost") st.view = "post";
    else if (a === "finish"){
      const p = { pre:score(st.pre), post:score(st.post), cPre:st.cPre, cPost:st.cPost, use:st.use, ar:st.ar, src:"local", at:new Date().toISOString().slice(0, 10) };
      const d = load(); d.people.push(p); save(d); st = { view:"done", last:p };
      try { localStorage.setItem(LKEY, codeOf(p)); } catch (e) {}
    }
    else if (a === "resume"){
      setTimeout(() => { const t = document.querySelector("[data-actab=pilot]"); if (t) t.click();
        setTimeout(() => { const c = document.querySelector(".screen.active .pl-card"); if (c) c.scrollIntoView({ block:"start" }); sync(); }, 80); }, 80);
      return;
    }
    else if (a === "results") st.view = "results";
    else if (a === "back") st = { view:"intro" };
    else if (a === "addCode"){
      const el = document.getElementById("plCode"), p = parseCode(el && el.value);
      if (!p){ toast && toast("الرمز غير صحيح. مثال: CS-3-7-24-51"); return; }
      const d = load(); d.people.push(p); save(d); toast && toast("تمت إضافة المشاركة ✓");
    }
    else if (a === "csv"){
      const d = load(), rows = [["participant", "pre_score", "post_score", "max", "confidence_pre", "confidence_post", "usefulness", "arabic_helped", "source", "date"]]
        .concat(d.people.map((p, i) => [i + 1, p.pre, p.post, N, p.cPre, p.cPost, p.use, p.ar, p.src, p.at]));
      const url = URL.createObjectURL(new Blob(["﻿" + rows.map(r => r.join(",")).join("\n")], { type:"text/csv" }));
      const l = document.createElement("a"); l.href = url; l.download = "codeshield-field-study.csv"; l.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
      return;
    }
    else if (a === "clear"){ if (!confirm("حذف كل نتائج التجربة من هذا الجهاز؟ لا يمكن التراجع.")) return; save({ people:[] }); }
    else return;
    keepSt();
    const keep = window.scrollY; rerender(); if (a === "ans" || ["cPre", "cPost", "use", "ar"].includes(a)) window.scrollTo(0, keep);
  });
}
