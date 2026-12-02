/* CodeShield — alignment with the Saudi National Cybersecurity Authority (NCA)
   Essential Cybersecurity Controls, ECC-2:2024 (https://nca.gov.sa).
   Control IDs and English wording are taken from the official ECC-2:2024 document.
   Arabic lines are short explanatory translations, not the official Arabic text.
   CodeShield shows "aligned with" — it does not certify compliance. */

export const NCA_DOC = "NCA ECC-2:2024";

export const NCA_CONTROLS = {
  "1-6-3-1": { en:"Using the secure coding standards.", ar:"استخدام معايير التطوير الآمن للبرمجيات" },
  "1-6-3-5": { en:"Reviewing secure configuration, hardening and update packages before launching software.", ar:"مراجعة الإعدادات الآمنة والتحصين قبل إطلاق البرمجيات" },
  "2-2-3-3": { en:"User authorization based on identity and access control principles (need-to-know, least privilege, segregation of duties).", ar:"منح الصلاحيات حسب الحاجة وبأقل قدر ممكن" },
  "2-8-3-1": { en:"Approved cryptographic systems and solutions standards.", ar:"استخدام أنظمة وحلول تشفير معتمدة" },
  "2-8-3-2": { en:"Secure management of cryptographic keys during their lifecycles.", ar:"الإدارة الآمنة لمفاتيح التشفير طوال دورة حياتها" },
  "2-8-3-3": { en:"Encryption of data in-transit and at-rest, as per their classification.", ar:"تشفير البيانات أثناء النقل والتخزين حسب تصنيفها" },
  "2-15-3-3": { en:"Use of secure protocols (e.g. HTTPS).", ar:"استخدام بروتوكولات آمنة مثل HTTPS" },
  "2-15-3-5": { en:"User authentication, and the suitable authentication factors.", ar:"التحقق من هوية المستخدمين بعوامل مناسبة" }
};

/* rule id -> ECC-2:2024 control IDs (first = best fit) */
export const NCA_MAP = {
  SQLI:["1-6-3-1"], NOSQL:["1-6-3-1"], XSS:["1-6-3-1"], CMDI:["1-6-3-1"], SSTI:["1-6-3-1"],
  DESERIAL:["1-6-3-1"], XXE:["1-6-3-1"], PATH:["1-6-3-1"], SSRF:["1-6-3-1"], REDIRECT:["1-6-3-1"],
  UPLOAD:["1-6-3-1"], CORS:["1-6-3-1"], TEMPFILE:["1-6-3-1"],
  WEAKHASH:["2-8-3-1"], WEAKRAND:["2-8-3-1"], CIPHER:["2-8-3-1"],
  SECRET:["2-8-3-2"],
  TLSOFF:["2-8-3-3", "2-15-3-3"], CLEARTEXT:["2-15-3-3", "2-8-3-3"], COOKIE:["2-15-3-3"],
  JWT:["2-8-3-1", "2-15-3-5"],
  DEBUG:["1-6-3-5"],
  PERMS:["2-2-3-3"]
};

export const ncaFor = ruleId => (NCA_MAP[ruleId] || []).map(id => ({ id, ...NCA_CONTROLS[id] }));

/* per-control status for a scan: clear (no findings), open (findings not yet fixed), fixed (all fixes verified) */
export function ncaSummary(findings){
  return Object.entries(NCA_CONTROLS).map(([id, c]) => {
    const rel = findings.filter(f => (NCA_MAP[f.ruleId] || []).includes(id));
    const open = rel.filter(f => !(f.verify && f.verify.status === "verified")).length;
    return { id, ...c, rules:Object.keys(NCA_MAP).filter(r => NCA_MAP[r].includes(id)), total:rel.length, open, fixed:rel.length - open,
      status:!rel.length ? "clear" : open ? "open" : "fixed" };
  });
}
