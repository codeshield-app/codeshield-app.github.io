/* CodeShield — cross-function and cross-file data-flow analysis.
   Builds on taint.js:
     1) finds the functions in each file (Python, JavaScript, PHP)
     2) learns which functions RETURN untrusted input (they become sources),
        and which functions return a cleaned value (they become sanitisers)
     3) follows untrusted arguments into the called function's body — in the same
        file or in another file of the project — and reports a sink reached there.
   Still rule-based and deterministic: the same code always gives the same result. */
import { COMMENT_LINE, USER_INPUT } from "./rules.js";
import { taintScan, CLEAN } from "./taint.js";

const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const noStrings = l => l.replace(/(["'`])(?:\\.|(?!\1).)*\1/g, '""');
const callRe = (names, flags = "") => new RegExp(`(?:^|[^\\w$.>])(?:self\\.|this\\.|\\$this->)?(${names.map(reEsc).join("|")})\\s*\\(`, flags);
const LIMIT = 300;   // max function-entry analyses per scan, keeps big projects fast

/* functions defined in a file: { name, params, start, end, bodyFrom } (0-based lines) */
export function functionsIn(lines, lang){
  const fns = [];
  lines.forEach((raw, i) => {
    if (!raw.trim() || COMMENT_LINE.test(raw) || raw.length > 2000) return;
    let m;
    if (lang === "python"){
      if (!(m = raw.match(/^(\s*)(?:async\s+)?def\s+([A-Za-z_]\w*)\s*\(([^)]*)\)/))) return;
      const ind = m[1].length; let end = i;
      for (let k = i + 1; k < lines.length; k++){
        const l = lines[k]; if (!l.trim() || COMMENT_LINE.test(l)) continue;
        if (l.match(/^\s*/)[0].length <= ind) break; end = k;
      }
      const params = m[3].split(",").map(p => p.trim().replace(/^\*+/, "").split(/[:=]/)[0].trim()).filter(p => /^[A-Za-z_]\w*$/.test(p) && p !== "self" && p !== "cls");
      fns.push({ name:m[2], params, start:i, end, bodyFrom:i + 1 });
      return;
    }
    if (lang === "php") m = raw.match(/\bfunction\s+([A-Za-z_]\w*)\s*\(([^)]*)\)/);
    else m = raw.match(/\bfunction\s+([A-Za-z_$][\w$]*)\s*\(([^)]*)\)/)
          || raw.match(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s+)?(?:function\s*)?\(([^)]*)\)\s*(?:=>|\{)/)
          || raw.match(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s+)?([A-Za-z_$][\w$]*)\s*=>/);
    if (!m) return;
    const params = lang === "php"
      ? [...m[2].matchAll(/\$(\w+)/g)].map(x => x[1])
      : m[2].split(",").map(p => p.trim().replace(/^\.\.\./, "").split("=")[0].split(":")[0].trim()).filter(p => /^[A-Za-z_$][\w$]*$/.test(p));
    // body: from this line until the braces balance (a one-line arrow function ends on the same line)
    let depth = 0, opened = false, end = i;
    for (let k = i; k < lines.length && k < i + 3000; k++){
      for (const ch of noStrings(lines[k])){ if (ch === "{"){ depth++; opened = true; } else if (ch === "}") depth--; }
      end = k;
      if ((opened && depth <= 0) || (!opened && k === i && /=>\s*[^{\s]/.test(raw))) break;
    }
    fns.push({ name:m[1], params, start:i, end, bodyFrom:i });
  });
  return fns;
}

/* split the argument list of the call that opens at `from` (index just after "(") */
function callArgs(line, from){
  const args = []; let depth = 0, cur = "", q = null;
  for (let k = from; k < line.length; k++){
    const ch = line[k];
    if (q){ cur += ch; if (ch === q && line[k - 1] !== "\\") q = null; continue; }
    if (ch === '"' || ch === "'" || ch === "`"){ q = ch; cur += ch; continue; }
    if ("([{".includes(ch)) depth++;
    if (")]}".includes(ch)){ if (depth === 0){ if (cur.trim()) args.push(cur.trim()); return args; } depth--; }
    if (ch === "," && depth === 0){ args.push(cur.trim()); cur = ""; continue; }
    cur += ch;
  }
  if (cur.trim()) args.push(cur.trim());
  return args;
}

/* units: [{ path, lang, lines, skip:Set("KIND@line") }]
   returns flow findings: { path, kind, line, raw, var, sourceLine, sourceCode, sourceFile, via:[names] } */
export function analyzeProject(units){
  units.forEach(u => { u.fns = functionsIn(u.lines, u.lang); });
  const byName = new Map();
  units.forEach(u => u.fns.forEach(fn => { if (!byName.has(fn.name)) byName.set(fn.name, []); byName.get(fn.name).push({ u, fn }); }));
  // a call resolves to a function in the same file, or to the only function with that name in the project
  const resolve = (name, from) => {
    const list = byName.get(name) || [], same = list.filter(x => x.u === from);
    if (same.length === 1) return same[0];
    if (!same.length && list.length === 1 && list[0].u.lang === from.lang) return list[0];
    return null;
  };
  const bodyOf = (u, fn) => u.lines.slice(fn.bodyFrom, fn.end + 1);
  const unique = [...byName.keys()].filter(n => byName.get(n).length === 1 || units.length === 1);

  // 1) summaries: which functions return input (sources) and which return a cleaned value (sanitisers)
  const sources = new Set(), passes = new Set(), returns = new Set();
  let srcRe = null;
  for (let round = 0; round < 4; round++){
    let grew = false;
    units.forEach(u => u.fns.forEach(fn => {
      if (sources.has(fn.name)) return;
      let hit = false;
      taintScan(bodyOf(u, fn), u.lang, new Set(), { sources:srcRe, onReturn:() => { hit = true; } });
      if (hit && unique.includes(fn.name)){ sources.add(fn.name); grew = true; }
    }));
    srcRe = sources.size ? callRe([...sources]) : null;
    if (!grew) break;
  }
  units.forEach(u => u.fns.forEach(fn => {
    const body = bodyOf(u, fn);
    if (body.some(l => /^\s*return\b\s*\S/.test(l))) returns.add(fn.name);
    fn.params.forEach(p => {
      let hit = false;
      taintScan(body, u.lang, new Set(), { init:[[p, 0]], sources:srcRe, onReturn:() => { hit = true; } });
      if (hit) passes.add(fn.name);
    });
  }));
  const cleanNames = [...returns].filter(n => !passes.has(n) && !sources.has(n) && unique.includes(n));
  const cleaners = cleanNames.length ? new RegExp(`^\\s*(?:self\\.|this\\.|\\$this->)?(?:${cleanNames.map(reEsc).join("|")})\\s*\\(`) : null;

  // 2) follow untrusted arguments into called functions
  const allNames = [...byName.keys()];
  const anyCall = allNames.length ? callRe(allNames, "g") : null;
  const out = [], seen = new Set(), queue = [];
  const collect = (u, i, raw, isTainted, chain) => {
    if (!anyCall) return;
    anyCall.lastIndex = 0; let m;
    while ((m = anyCall.exec(raw))){
      const t = resolve(m[1], u); if (!t) continue;
      if (t.u === u && t.fn.start === i) continue;            // the definition itself
      const args = callArgs(raw, m.index + m[0].length);
      args.forEach((arg, k) => {
        const kw = arg.match(/^([A-Za-z_]\w*)\s*=(?!=)\s*(.+)$/);
        const idx = kw && u.lang === "python" ? t.fn.params.indexOf(kw[1]) : k;
        const val = kw && u.lang === "python" ? kw[2] : arg;
        if (idx < 0 || idx >= t.fn.params.length) return;
        if (!isTainted(val) || CLEAN.test(val) || (cleaners && cleaners.test(val))) return;
        const key = `${t.u.path}|${t.fn.start}|${idx}`;
        if (seen.has(key)) return; seen.add(key);
        queue.push({ t, idx, origin:chain ? chain.origin : { unit:u, line:i + 1, code:raw.trim().slice(0, 200) }, via:[...(chain ? chain.via : []), t.fn.name] });
      });
    }
  };
  // top level of every file (as before, now aware of source functions and sanitisers)
  units.forEach(u => {
    taintScan(u.lines, u.lang, u.skip, { sources:srcRe, cleaners, onLine:(i, raw, isT) => collect(u, i, raw, isT, null) })
      .forEach(fl => out.push({ path:u.path, ...fl, sourceCode:(u.lines[fl.sourceLine - 1] || "").trim().slice(0, 200) }));
  });
  // inside called functions
  let runs = 0;
  while (queue.length && runs++ < LIMIT){
    const job = queue.shift(), { u, fn } = job.t, p = fn.params[job.idx], off = fn.bodyFrom;
    const skip = new Set([...u.skip].map(s => { const [k, l] = s.split("@"); return `${k}@${l - off}`; }));
    const chain = { origin:job.origin, via:job.via };
    const body = bodyOf(u, fn);
    taintScan(body, u.lang, skip, { init:[[p, 0]], sources:srcRe, cleaners, onLine:(j, raw, isT) => collect(u, j + off, raw, isT, chain) })
      .forEach(fl => {
        const line = fl.line + off;
        // input that enters inside the body itself is found by the top-level pass;
        // anything else here came in through the parameter
        const own = fl.sourceLine ? body[fl.sourceLine - 1] || "" : "";
        if (own && (USER_INPUT.test(own) || (srcRe && srcRe.test(own)))) return;
        out.push({ path:u.path, kind:fl.kind, line, raw:fl.raw, var:fl.var,
          sourceLine:job.origin.line, sourceCode:job.origin.code,
          sourceFile:job.origin.unit !== u ? job.origin.unit.path : null, via:job.via });
      });
  }
  // one finding per file + line + kind
  const uniq = new Map();
  out.forEach(f => { const k = `${f.path}|${f.kind}|${f.line}`; if (!uniq.has(k)) uniq.set(k, f); });
  return [...uniq.values()];
}
