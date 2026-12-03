/* CodeShield — lightweight code editor for the Live Scanner.
   A transparent <textarea> sits on top of a syntax-highlighted <pre>, with a line-number gutter.
   After a scan, flagged lines get a coloured marker and background; clicking a marker opens
   that finding. Everything is plain DOM — the textarea stays the source of truth. */

const KW = {
  python:"and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield self",
  javascript:"async await break case catch class const continue debugger default delete do else export extends false finally for function if import in instanceof let new null of return super switch this throw true try typeof undefined var void while with yield require module",
  php:"abstract and array as break case catch class clone const continue declare default do echo else elseif empty endif endforeach endwhile extends false final finally fn for foreach function global if implements include include_once instanceof interface isset list namespace new null or print private protected public require require_once return static switch throw trait true try unset use var while",
  ruby:"alias and begin break case class def defined? do else elsif end ensure false for if in module next nil not or redo rescue retry return self super then true undef unless until when while yield require",
  shell:"if then else elif fi case esac for while until do done in function return export local readonly set unset echo exit source sudo"
};
const KWSET = {}; Object.keys(KW).forEach(k => KWSET[k] = new Set(KW[k].split(" ")));

const esc = s => s.replace(/[&<>]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;" }[c]));

/* one-pass tokenizer; good enough for display, never used for detection */
export function highlight(code, lang){
  const hashComment = lang === "python" || lang === "shell" || lang === "ruby" || lang === "php";
  const slashComment = lang === "javascript" || lang === "php";
  const kw = KWSET[lang] || KWSET.javascript;
  const parts = [];
  if (slashComment) parts.push(String.raw`\/\*[\s\S]*?(?:\*\/|$)`, String.raw`\/\/[^\n]*`);
  if (hashComment) parts.push(String.raw`#[^\n]*`);
  parts.push(String.raw`"""[\s\S]*?(?:"""|$)`, String.raw`'''[\s\S]*?(?:'''|$)`,
    String.raw`"(?:\\.|[^"\\\n])*"?`, String.raw`'(?:\\.|[^'\\\n])*'?`, "`(?:\\\\.|[^`\\\\])*`?",
    String.raw`\b\d+(?:\.\d+)?\b`, String.raw`\$?[A-Za-z_][\w$]*`);
  const re = new RegExp(parts.join("|"), "g");
  let out = "", last = 0, m;
  while ((m = re.exec(code))){
    const t = m[0];
    out += esc(code.slice(last, m.index));
    const c0 = t[0];
    let cls = "";
    if (t.startsWith("//") || t.startsWith("/*") || (c0 === "#" && hashComment)) cls = "c";
    else if (c0 === '"' || c0 === "'" || c0 === "`") cls = "s";
    else if (/^\d/.test(t)) cls = "n";
    else if (kw.has(t)) cls = "k";
    else if (c0 === "$") cls = "v";
    else if (code[m.index + t.length] === "(") cls = "f";
    out += cls ? `<span class="t${cls}">${esc(t)}</span>` : esc(t);
    last = m.index + t.length;
  }
  return out + esc(code.slice(last)) + "\n";
}

export function initEditor({ textarea, root, langOf, onMarker }){
  const shell = root;
  shell.classList.add("editor");
  shell.innerHTML = `<div class="ed-gutter" aria-hidden="true"><div class="ed-gin"></div></div>
    <div class="ed-main"><div class="ed-layer" aria-hidden="true"><div class="ed-marks"></div><pre class="ed-hl"><code></code></pre></div></div>
    <div class="ed-status" aria-live="polite"><span class="ed-pos"></span><span class="ed-lang"></span></div>`;
  const main = shell.querySelector(".ed-main");
  main.appendChild(textarea);
  textarea.classList.add("ed-input");
  textarea.setAttribute("wrap", "off");
  const gin = shell.querySelector(".ed-gin"), layer = shell.querySelector(".ed-layer"), code = shell.querySelector(".ed-hl code"), marksEl = shell.querySelector(".ed-marks");
  const posEl = shell.querySelector(".ed-pos"), langEl = shell.querySelector(".ed-lang");
  let marks = [], raf = 0, lineCount = 0;

  function paint(){
    raf = 0;
    const v = textarea.value, lang = langOf(v);
    code.innerHTML = highlight(v, lang);
    const n = Math.max(1, v.split("\n").length);
    if (n !== lineCount){
      lineCount = n;
      let g = ""; for (let i = 1; i <= n; i++) g += `<span data-ln="${i}">${i}</span>`;
      gin.innerHTML = g;
      shell.style.setProperty("--gw", String(Math.max(2, String(n).length)) + "ch");
    }
    paintMarks();
    langEl.textContent = { python:"Python", javascript:"JavaScript", php:"PHP", ruby:"Ruby", shell:"Shell" }[lang] || "";
    sync();
  }
  function paintMarks(){
    gin.querySelectorAll(".mk").forEach(s => { s.className = ""; s.removeAttribute("title"); s.removeAttribute("role"); s.removeAttribute("tabindex"); });
    const byLine = new Map();
    marks.forEach(m => { const cur = byLine.get(m.line); if (!cur || rank(m.severity) < rank(cur.severity)) byLine.set(m.line, m); });
    marksEl.innerHTML = [...byLine.values()].map(m => `<div class="ed-mark ${m.severity.toLowerCase()}${m.verified ? " ok" : ""}" data-line="${m.line}" style="top:calc(var(--pad) + ${(m.line - 1)} * var(--lh))"></div>`).join("");
    byLine.forEach(m => {
      const s = gin.querySelector(`[data-ln="${m.line}"]`); if (!s) return;
      s.className = "mk " + m.severity.toLowerCase() + (m.verified ? " ok" : "");
      s.title = m.title || ""; s.dataset.fid = m.fid; s.setAttribute("role", "button"); s.setAttribute("tabindex", "0");
    });
  }
  const rank = s => ({ HIGH:0, MEDIUM:1, LOW:2 }[s] ?? 3);
  function sync(){
    layer.style.transform = `translate(${-textarea.scrollLeft}px, ${-textarea.scrollTop}px)`;
    gin.style.transform = `translateY(${-textarea.scrollTop}px)`;
  }
  function caret(){
    const v = textarea.value.slice(0, textarea.selectionStart), line = v.split("\n").length, col = v.length - v.lastIndexOf("\n");
    posEl.textContent = `Ln ${line}, Col ${col}`;
  }
  const schedule = () => { if (!raf) raf = requestAnimationFrame(paint); };
  textarea.addEventListener("input", () => { if (marks.length){ marks = []; shell.classList.add("stale"); } schedule(); caret(); });
  textarea.addEventListener("scroll", sync, { passive:true });
  ["keyup", "click", "focus"].forEach(ev => textarea.addEventListener(ev, caret));
  /* Tab inserts spaces instead of leaving the editor; Esc then Tab still moves focus on */
  let escaped = false;
  textarea.addEventListener("keydown", e => {
    if (e.key === "Escape"){ escaped = true; return; }
    if (e.key === "Tab" && !escaped && !e.shiftKey && !e.ctrlKey && !e.metaKey){
      e.preventDefault();
      const s = textarea.selectionStart, en = textarea.selectionEnd;
      textarea.setRangeText("    ", s, en, "end");
      textarea.dispatchEvent(new Event("input"));
    }
    if (e.key !== "Tab") escaped = false;
  });
  const hit = e => { const s = e.target.closest(".mk[data-fid]"); if (s) onMarker && onMarker(Number(s.dataset.fid)); };
  gin.addEventListener("click", hit);
  gin.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " "){ e.preventDefault(); hit(e); } });
  paint(); caret();

  return {
    refresh:() => { schedule(); },
    setMarkers(list){ marks = list || []; shell.classList.remove("stale"); paintMarks(); },
    clearMarkers(){ marks = []; paintMarks(); },
    focusLine(line){
      const lh = parseFloat(getComputedStyle(shell).getPropertyValue("--lh")) || 22;
      const target = (line - 1) * lh - textarea.clientHeight / 3;
      textarea.scrollTo({ top:Math.max(0, target), behavior:"smooth" });
      const s = gin.querySelector(`[data-ln="${line}"]`);
      marksEl.querySelectorAll(".ed-mark").forEach(m => m.classList.remove("pulse"));
      const mk = marksEl.querySelector(`.ed-mark[data-line="${line}"]`);
      if (mk){ void mk.offsetWidth; mk.classList.add("pulse"); }
      if (s){ s.classList.remove("flash"); void s.offsetWidth; s.classList.add("flash"); }
    },
    setBusy(on){ shell.classList.toggle("busy", !!on); }
  };
}
