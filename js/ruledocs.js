/* CodeShield — knowledge-base text for every rule: how the flaw happens, how THIS engine
   detects it (written from the actual tests in rules.js / taint.js), and the rule's limits.
   Kept apart from rules.js so the detection engine is untouched. */

export const ENGINE_LIMITS = {
  en:"Every rule looks at one line at a time, plus a data-flow tracker that follows untrusted input through straight assignments, into functions and across files. It does not follow object fields, dynamic calls, framework configuration or runtime behaviour.",
  ar:"كل قاعدة تفحص سطرًا واحدًا في كل مرة، ومعها متتبّع لتدفّق البيانات يلاحق المدخل غير الموثوق عبر الإسنادات المباشرة وداخل الدوال وبين الملفات. ولا يتتبّع حقول الكائنات أو الاستدعاءات الديناميكية أو إعدادات الأطر أو سلوك البرنامج أثناء التشغيل."
};

export const RULE_DOCS = {
  SQLI:{
    how_en:"A developer builds the SQL text by gluing user input into it (+, ., f-strings, % or ${…}). The input then becomes part of the command itself.",
    how_ar:"يبني المطوّر نص استعلام SQL بلصق مدخل المستخدم داخله (بعلامة + أو . أو f-string أو % أو ${…})، فيصبح المدخل جزءًا من الأمر نفسه.",
    detect_en:"A line that holds an SQL string (SELECT…FROM, INSERT INTO, UPDATE…SET, DELETE FROM or WHERE…=) and joins a value into it with +, ., %, an f-string, a template ${…} or $_GET/$_POST directly.",
    detect_ar:"سطر يحتوي نص SQL (مثل SELECT…FROM أو INSERT INTO أو UPDATE…SET أو DELETE FROM أو WHERE…=) ويُدمج فيه متغيّر بعلامة + أو . أو % أو f-string أو ${…} أو ‎$_GET/$_POST مباشرة.",
    limits_en:"A query assembled over several lines, or one without SQL keywords on the same line (for example an ORM raw() call), can be missed. Concatenating a constant is safe but may still be flagged.",
    limits_ar:"قد تفوته الاستعلامات التي تُبنى على عدة أسطر، أو التي لا تظهر كلماتها في السطر نفسه (مثل raw() في بعض مكتبات ORM). ودمج قيمة ثابتة آمن لكنه قد يُعلَّم أحيانًا."
  },
  WEAKHASH:{
    how_en:"Passwords or tokens are hashed with MD5 or SHA-1. If the database leaks, these fast hashes are cracked with ready-made tables or brute force.",
    how_ar:"تُجزَّأ كلمات المرور أو الرموز بخوارزمية MD5 أو SHA-1. وإذا تسرّبت قاعدة البيانات تنكسر هذه التجزئات السريعة بجداول جاهزة أو بالتخمين.",
    detect_en:"Calls to md5( / sha1( / hashlib.md5 / hashlib.sha1, MessageDigest.getInstance(\"MD5\" or \"SHA-1\") and createHash(\"md5\" or \"sha1\").",
    detect_ar:"استدعاءات md5( أو sha1( أو hashlib.md5 أو hashlib.sha1، و MessageDigest.getInstance مع MD5 أو SHA-1، و createHash مع md5 أو sha1.",
    limits_en:"It cannot tell a password hash from a harmless checksum, so a non-security MD5 is also flagged. Fast but unbroken hashes (plain SHA-256 for passwords) are not flagged.",
    limits_ar:"لا يميّز بين تجزئة كلمة مرور وبين مجموع تحقّق عادي، فيُعلَّم MD5 حتى لو لم يُستخدم لغرض أمني. ولا يُعلَّم استخدام SHA-256 السريع لكلمات المرور."
  },
  SECRET:{
    how_en:"An API key, token or password is typed straight into the source, then committed, shared or published with the code.",
    how_ar:"يُكتب مفتاح API أو رمز وصول أو كلمة مرور مباشرة داخل الشيفرة، ثم يُرفع أو يُشارَك أو يُنشر مع الكود.",
    detect_en:"Known key formats (sk_live_, sk_test_, ghp_, gho_, github_pat_, AKIA…, AIza…), private-key headers, and assignments of password / secret / api_key / token-like names to a literal of 6+ characters — unless the value comes from the environment or a secrets manager.",
    detect_ar:"صيغ مفاتيح معروفة (sk_live_ و ghp_ و github_pat_ و AKIA… و AIza…)، وترويسات المفاتيح الخاصة، وإسناد قيمة نصية من ٦ أحرف فأكثر لمتغيّر اسمه مثل password أو secret أو api_key أو token — إلا إذا كانت القيمة من متغيّرات البيئة أو مدير أسرار.",
    limits_en:"A key with an unknown format stored under a generic name, a secret split across lines or encoded in base64 is missed. Dummy values in tests may be flagged.",
    limits_ar:"يفوته المفتاح ذو الصيغة غير المعروفة إذا خُزّن باسم عام، أو السر المقسّم على عدة أسطر أو المرمَّز بـ base64. وقد تُعلَّم قيم تجريبية في ملفات الاختبار."
  },
  CMDI:{
    how_en:"Text the user controls reaches a shell or a code evaluator (eval, os.system, exec…). Characters like ; or && then start extra commands.",
    how_ar:"يصل نص يتحكّم به المستخدم إلى الشِل أو إلى مُقيّم كود (مثل eval أو os.system أو exec)، فتبدأ رموز مثل ; أو && أوامر إضافية.",
    detect_en:"eval(, new Function(, os.system(, subprocess with shell=True, child_process.exec / execSync, PHP shell_exec / passthru / proc_open / popen / system($…), and exec(\"…\" + …).",
    detect_ar:"‏eval( و new Function( و os.system( و subprocess مع shell=True و child_process.exec أو execSync، ودوال PHP مثل shell_exec و passthru و proc_open و popen و system($…)، و exec(\"…\" + …).",
    limits_en:"eval and os.system are flagged even with a constant argument, on purpose. Shell helpers from other libraries (execa, sh…) are not covered.",
    limits_ar:"يُعلَّم eval و os.system حتى مع وسيط ثابت، وهذا مقصود للحذر. ولا تغطي القاعدة مكتبات تشغيل أوامر أخرى مثل execa أو sh."
  },
  XSS:{
    how_en:"User input is written into the page as HTML (innerHTML, document.write, echo …). The browser then runs any script hidden inside it.",
    how_ar:"يُكتب مدخل المستخدم داخل الصفحة على أنه HTML (عبر innerHTML أو document.write أو echo)، فينفّذ المتصفح أي سكربت مخفي داخله.",
    detect_en:"innerHTML / outerHTML assignments, document.write, dangerouslySetInnerHTML, v-html and PHP echo $_GET/$_POST. The data-flow tracker also follows input into echo, print, res.send and innerHTML on later lines unless it is escaped.",
    detect_ar:"إسناد innerHTML أو outerHTML، و document.write، و dangerouslySetInnerHTML، و v-html، و echo $_GET/$_POST في PHP. ويتتبّع متتبّع البيانات المدخل حتى يصل إلى echo أو print أو res.send أو innerHTML في أسطر لاحقة ما لم يُرمَّز.",
    limits_en:"insertAdjacentHTML, jQuery .html() and templates with auto-escaping turned off are not covered. innerHTML with a constant string is still flagged.",
    limits_ar:"لا تغطي insertAdjacentHTML ولا ‎.html()‎ في jQuery ولا القوالب التي أُوقف فيها الترميز التلقائي. ويُعلَّم innerHTML حتى لو كانت القيمة ثابتة."
  },
  DESERIAL:{
    how_en:"Data from outside is turned back into objects with a format that can run code while loading (pickle, Marshal, PHP unserialize, unsafe YAML).",
    how_ar:"تُحوَّل بيانات قادمة من الخارج إلى كائنات بصيغة قادرة على تنفيذ كود أثناء التحميل (مثل pickle و Marshal و unserialize في PHP و YAML غير الآمن).",
    detect_en:"pickle.load(s), cPickle.load(s), Marshal.load, unserialize( and yaml.load without SafeLoader / safe_load.",
    detect_ar:"‏pickle.load أو loads، و cPickle، و Marshal.load، و unserialize(، و yaml.load بدون SafeLoader أو safe_load.",
    limits_en:"It cannot tell whether the data is trusted (a local file is flagged too). Java ObjectInputStream, .NET BinaryFormatter and node-serialize are not covered.",
    limits_ar:"لا يعرف إن كانت البيانات موثوقة (فيُعلَّم حتى الملف المحلي). ولا تغطي ObjectInputStream في Java ولا BinaryFormatter في ‎.NET ولا node-serialize."
  },
  TLSOFF:{
    how_en:"Certificate checking is switched off to silence an error. Anyone on the network can then pretend to be the server and read or change the traffic.",
    how_ar:"يُعطَّل التحقق من الشهادة لإسكات خطأ ما، فيستطيع أي شخص على الشبكة انتحال الخادم وقراءة البيانات أو تعديلها.",
    detect_en:"verify=False (outside JWT lines), rejectUnauthorized: false, InsecureSkipVerify: true, NODE_TLS_REJECT_UNAUTHORIZED=0 and CURLOPT_SSL_VERIFYPEER / VERIFYHOST set to false or 0.",
    detect_ar:"‏verify=False (خارج أسطر JWT)، و rejectUnauthorized: false، و InsecureSkipVerify: true، و NODE_TLS_REJECT_UNAUTHORIZED=0، و CURLOPT_SSL_VERIFYPEER أو VERIFYHOST بقيمة false أو 0.",
    limits_en:"Custom SSL contexts (CERT_NONE, _create_unverified_context) and a verify flag passed through a variable are not detected.",
    limits_ar:"لا يكتشف سياقات SSL المخصّصة (مثل CERT_NONE و ‎_create_unverified_context) ولا قيمة verify الممرَّرة عبر متغيّر."
  },
  WEAKRAND:{
    how_en:"A token, password or reset code is generated with Math.random() or Python's random module, whose output can be predicted.",
    how_ar:"يُولَّد رمز أو كلمة مرور أو رمز استعادة بـ Math.random() أو بوحدة random في بايثون، ومخرجاتهما قابلة للتوقّع.",
    detect_en:"An assignment to a name containing token, password, secret, otp, nonce, session, salt, key or reset whose value uses Math.random() or random.random / randint / choice / randrange on the same line.",
    detect_ar:"إسناد لمتغيّر يحتوي اسمه token أو password أو secret أو otp أو nonce أو session أو salt أو key أو reset، وقيمته تستخدم Math.random() أو random.random أو randint أو choice أو randrange في السطر نفسه.",
    limits_en:"It depends on the variable name: a random value created in a helper and used as a token elsewhere is missed.",
    limits_ar:"يعتمد على اسم المتغيّر؛ فإذا وُلّدت القيمة في دالة مساعدة ثم استُخدمت كرمز في مكان آخر فقد تفوته."
  },
  UPLOAD:{
    how_en:"An uploaded file is saved under the name and type the user sent. An attacker uploads a script (e.g. shell.php) and opens it from the server.",
    how_ar:"يُحفظ الملف المرفوع بالاسم والنوع الذي أرسله المستخدم، فيرفع المهاجم سكربتًا (مثل shell.php) ثم يفتحه من الخادم.",
    detect_en:"PHP move_uploaded_file( without an allow-list check (in_array, pathinfo, allowed, whitelist) on the same line, or $_FILES[…]['name'] used directly with move_uploaded_file / fopen / file_put_contents.",
    detect_ar:"‏move_uploaded_file( في PHP بدون فحص قائمة مسموحات (in_array أو pathinfo أو allowed أو whitelist) في السطر نفسه، أو استخدام ‎$_FILES[…]['name']‎ مباشرة مع move_uploaded_file أو fopen أو file_put_contents.",
    limits_en:"PHP only. A check written on another line is not seen, so a safe upload can still be flagged. Python and Node upload handlers are not covered.",
    limits_ar:"خاصة بـ PHP فقط. والفحص المكتوب في سطر آخر لا يُرى، فقد يُعلَّم رفع آمن. ولا تغطي معالجات الرفع في بايثون أو Node."
  },
  PATH:{
    how_en:"A file name from the request is passed to open / readFile / include. Input like ../../etc/passwd climbs out of the intended folder.",
    how_ar:"يُمرَّر اسم ملف قادم من الطلب إلى open أو readFile أو include، فيخرج مدخل مثل ‎../../etc/passwd‎ من المجلد المقصود.",
    detect_en:"File functions (open, readFile, createReadStream, sendFile, send_file, file_get_contents, fopen, include, unlink…) on a line with direct request input and no basename / secure_filename / realpath. Data flow is followed through variables, functions and files.",
    detect_ar:"دوال الملفات (open و readFile و sendFile و file_get_contents و fopen و include و unlink وغيرها) في سطر فيه مدخل طلب مباشر بدون basename أو secure_filename أو realpath. ويُتتبَّع تدفّق البيانات عبر المتغيّرات والدوال والملفات.",
    limits_en:"Custom sanitisation under other names is not recognised, and framework helpers (static file servers) are not analysed.",
    limits_ar:"لا يتعرّف على دوال التنظيف المخصّصة بأسماء أخرى، ولا يحلّل أدوات الأطر مثل خوادم الملفات الثابتة."
  },
  SSRF:{
    how_en:"The server fetches a URL that the user chose. The attacker points it at internal services (cloud metadata, admin panels) the server can reach.",
    how_ar:"يجلب الخادم رابطًا اختاره المستخدم، فيوجّهه المهاجم إلى خدمات داخلية يصل إليها الخادم (مثل بيانات السحابة أو لوحات الإدارة).",
    detect_en:"HTTP clients (requests.get/post, urlopen, fetch, axios, http.get, got, curl_init, file_get_contents, HttpClient) with request input on the same line, or reached through data flow. An allow-list named ALLOWED_HOSTS / allowlist counts as a guard.",
    detect_ar:"عملاء HTTP (مثل requests.get و urlopen و fetch و axios و http.get و curl_init و file_get_contents) مع مدخل طلب في السطر نفسه أو عبر تدفّق البيانات. وتُعدّ قائمة مسموحات باسم ALLOWED_HOSTS أو allowlist حماية.",
    limits_en:"An allow-list under another name is not recognised. Redirect-based and DNS-rebinding SSRF are outside what a line rule can see.",
    limits_ar:"لا يتعرّف على قائمة مسموحات باسم آخر. وأنواع SSRF المعتمدة على إعادة التوجيه أو DNS rebinding خارج ما تراه قاعدة سطرية."
  },
  REDIRECT:{
    how_en:"The app redirects to whatever address is in a parameter such as ?next=. A phishing link on your domain sends visitors to a fake site.",
    how_ar:"يعيد التطبيق التوجيه إلى أي عنوان في معامل مثل ‎?next=‎، فيرسل رابط تصيّد على نطاقك الزوّار إلى موقع مزيّف.",
    detect_en:"redirect / res.redirect / HttpResponseRedirect / redirect_to / sendRedirect or a Location header with request input. url_for / reverse are treated as safe, and a startswith(\"/\") check guards a tracked variable.",
    detect_ar:"‏redirect أو res.redirect أو HttpResponseRedirect أو redirect_to أو sendRedirect أو ترويسة Location مع مدخل طلب. وتُعدّ url_for و reverse آمنة، ويُعدّ فحص startswith(\"/\") حماية للمتغيّر المتتبَّع.",
    limits_en:"A startswith(\"/\") guard alone does not stop //evil.com, but the engine accepts it — review such guards by hand.",
    limits_ar:"فحص startswith(\"/\") وحده لا يمنع ‎//evil.com‎، لكن المحرك يقبله حماية — راجع هذه الفحوص يدويًا."
  },
  DEBUG:{
    how_en:"Debug mode is left on in production. Errors then show stack traces, settings and sometimes an interactive console to anyone.",
    how_ar:"يُترك وضع التصحيح مفعّلًا في بيئة الإنتاج، فتظهر الأخطاء لأي زائر مع تتبّع الكود والإعدادات وأحيانًا وحدة تحكّم تفاعلية.",
    detect_en:"app.run(… debug=True), a line starting with DEBUG = True, and PHP display_errors turned on.",
    detect_ar:"‏app.run(… debug=True)، وسطر يبدأ بـ DEBUG = True، وتفعيل display_errors في PHP.",
    limits_en:"Debug switched on from environment variables or config formats it does not read is missed; a development-only settings file is flagged too.",
    limits_ar:"يفوته التفعيل عبر متغيّرات البيئة أو ملفات إعداد بصيغ لا يقرؤها، ويُعلَّم أيضًا ملف إعداد مخصّص للتطوير فقط."
  },
  CORS:{
    how_en:"The API answers every origin (Access-Control-Allow-Origin: *), so any website can call it from a visitor's browser.",
    how_ar:"تجيب الواجهة البرمجية كل المصادر (Access-Control-Allow-Origin: *)، فيستطيع أي موقع استدعاءها من متصفح الزائر.",
    detect_en:"Access-Control-Allow-Origin set to *, origin(s) = \"*\", CORS(app) or cors() with no options, and CORS_ORIGIN_ALLOW_ALL / CORS_ALLOW_ALL_ORIGINS = True.",
    detect_ar:"ضبط Access-Control-Allow-Origin على *، و origin = \"*\"، و CORS(app) أو cors() بدون خيارات، و CORS_ALLOW_ALL_ORIGINS = True.",
    limits_en:"Echoing the request's Origin header back (often worse than *) is not detected. Public APIs that allow * on purpose are flagged.",
    limits_ar:"لا يكتشف إعادة ترويسة Origin القادمة كما هي (وهي غالبًا أسوأ من *). وتُعلَّم الواجهات العامة التي تسمح بـ * عن قصد."
  },
  JWT:{
    how_en:"A JWT is decoded without checking its signature (or the 'none' algorithm is accepted), so anyone can forge a token with any identity.",
    how_ar:"يُفكّ رمز JWT دون التحقق من توقيعه (أو يُقبل الخوارزمية none)، فيستطيع أي شخص تزوير رمز بأي هوية.",
    detect_en:"verify_signature: False, verify=False on a jwt line, algorithms containing \"none\", and jwt.decode(… complete: true).",
    detect_ar:"‏verify_signature: False، و verify=False في سطر jwt، و algorithms تحتوي \"none\"، و jwt.decode(… complete: true).",
    limits_en:"Missing expiry checks, weak signing secrets and algorithm confusion are not covered.",
    limits_ar:"لا تغطي غياب فحص انتهاء الصلاحية، ولا ضعف مفتاح التوقيع، ولا الخلط بين الخوارزميات."
  },
  CIPHER:{
    how_en:"Data is encrypted with a broken cipher (DES, RC4, Blowfish) or with AES in ECB mode, which leaks patterns of the original data.",
    how_ar:"تُشفَّر البيانات بخوارزمية مكسورة (DES أو RC4 أو Blowfish) أو بـ AES في نمط ECB الذي يكشف أنماط البيانات الأصلية.",
    detect_en:"DES / DES3 / ARC4 / RC4 / Blowfish .new(, MODE_ECB, createCipher(iv) with des / rc4 / bf / aes-*-ecb, Java Cipher.getInstance(\"DES\" / \"RC4\" / \"AES/ECB\" / plain \"AES\") and openssl_encrypt with those ciphers.",
    detect_ar:"‏DES و DES3 و ARC4 و RC4 و Blowfish مع ‎.new(‎، و MODE_ECB، و createCipher مع des أو rc4 أو bf أو aes-ecb، و Cipher.getInstance في Java مع DES أو RC4 أو AES/ECB أو AES وحدها، و openssl_encrypt بهذه الخوارزميات.",
    limits_en:"A fixed IV, key reuse and missing authentication (CBC without a MAC) are not detected.",
    limits_ar:"لا يكتشف متجه التهيئة الثابت، ولا إعادة استخدام المفتاح، ولا غياب التحقق من السلامة (CBC بدون MAC)."
  },
  XXE:{
    how_en:"An XML parser is set to resolve external entities, so a crafted document can read local files or make the server send requests.",
    how_ar:"يُضبط محلّل XML ليحلّ الكيانات الخارجية، فيستطيع مستند مُعدّ خصيصًا قراءة ملفات محلية أو جعل الخادم يرسل طلبات.",
    detect_en:"resolve_entities=True, load_dtd=True, LIBXML_NOENT, libxml_disable_entity_loader(false), the external-general-entities feature set to true and noent: true.",
    detect_ar:"‏resolve_entities=True، و load_dtd=True، و LIBXML_NOENT، و libxml_disable_entity_loader(false)، وتفعيل external-general-entities، و noent: true.",
    limits_en:"Parsers that are unsafe by default without any setting on the line (some older Java parsers) are not detected.",
    limits_ar:"لا يكتشف المحلّلات غير الآمنة افتراضيًا دون أي إعداد ظاهر في السطر (مثل بعض محلّلات Java القديمة)."
  },
  COOKIE:{
    how_en:"Session cookies are sent without Secure or HttpOnly, so they travel over plain HTTP or can be read by injected scripts.",
    how_ar:"تُرسل كعكات الجلسة بدون Secure أو HttpOnly، فتنتقل عبر HTTP غير مشفّر أو تقرؤها سكربتات محقونة.",
    detect_en:"secure / httponly / httpOnly / http_only set to False, SESSION_COOKIE_SECURE / HTTPONLY = False and PHP session.cookie_secure / httponly turned off.",
    detect_ar:"ضبط secure أو httponly أو httpOnly على False، و SESSION_COOKIE_SECURE أو HTTPONLY = False، وإيقاف session.cookie_secure أو httponly في PHP.",
    limits_en:"Cookies set without the flags at all (simply omitted) are not detected, and SameSite is not checked.",
    limits_ar:"لا يكتشف الكعكات التي تُضبط دون ذكر هذه الخصائص أصلًا، ولا يفحص SameSite."
  },
  NOSQL:{
    how_en:"The request body is passed straight into a MongoDB query, so a value like {\"$ne\": null} turns a login check into 'match anything'.",
    how_ar:"يُمرَّر جسم الطلب مباشرة إلى استعلام MongoDB، فتحوّل قيمة مثل {\"$ne\": null} فحص الدخول إلى «طابق أي شيء».",
    detect_en:"The $where operator, and find / findOne / updateOne / deleteMany / countDocuments … called with req.body, req.query or req.params as the whole filter.",
    detect_ar:"المعامل ‎$where‎، واستدعاء find أو findOne أو updateOne أو deleteMany أو countDocuments وغيرها مع req.body أو req.query أو req.params كمرشّح كامل.",
    limits_en:"A filter built in a separate variable, or operators injected through nested fields, is missed.",
    limits_ar:"يفوته المرشّح المبني في متغيّر منفصل، أو المعاملات المحقونة عبر حقول متداخلة."
  },
  CLEARTEXT:{
    how_en:"The app talks to a server over http:// or ws://, so anyone on the network can read or change the data on the way.",
    how_ar:"يتصل التطبيق بخادم عبر http:// أو ws://، فيستطيع أي شخص على الشبكة قراءة البيانات أو تعديلها في الطريق.",
    detect_en:"An http:// or ws:// URL literal (localhost, 127.0.0.1, w3.org, schemas.* and example.com excluded) on a line with an HTTP client, a WebSocket or a *_URL setting.",
    detect_ar:"رابط http:// أو ws:// مكتوب كنص (مع استثناء localhost و 127.0.0.1 و w3.org و example.com) في سطر فيه عميل HTTP أو WebSocket أو إعداد ينتهي بـ ‎_URL‎.",
    limits_en:"URLs coming from config files or environment variables are not seen; internal networks where HTTP may be acceptable are flagged.",
    limits_ar:"لا يرى الروابط القادمة من ملفات الإعداد أو متغيّرات البيئة، ويُعلّم الشبكات الداخلية التي قد يكون HTTP فيها مقبولًا."
  },
  SSTI:{
    how_en:"User input is used as the template itself (not as a value inside it). Template syntax like {{ … }} then runs on the server.",
    how_ar:"يُستخدم مدخل المستخدم بوصفه القالب نفسه (لا قيمة داخله)، فتُنفَّذ صيغ القوالب مثل {{ … }} على الخادم.",
    detect_en:"render_template_string, Template(, Environment().from_string, ejs.render, Handlebars.compile, pug.render or nunjucks.renderString with request input on the line or through data flow.",
    detect_ar:"‏render_template_string و Template( و from_string و ejs.render و Handlebars.compile و pug.render و nunjucks.renderString مع مدخل طلب في السطر أو عبر تدفّق البيانات.",
    limits_en:"No sanitiser is accepted, because none makes a user-written template safe. Other engines (Twig, Velocity…) are not covered.",
    limits_ar:"لا تُقبل أي دالة تنظيف، لأنه لا يوجد ما يجعل قالبًا كتبه المستخدم آمنًا. ولا تغطي محركات قوالب أخرى مثل Twig."
  },
  TEMPFILE:{
    how_en:"A temporary file name is chosen first and the file is created later. Another process can create that file in between and take it over.",
    how_ar:"يُختار اسم ملف مؤقت أولًا ثم يُنشأ الملف لاحقًا، فتستطيع عملية أخرى إنشاء الملف بالاسم نفسه في المنتصف والاستيلاء عليه.",
    detect_en:"tempfile.mktemp(, os.tempnam( and tmpnam(.",
    detect_ar:"‏tempfile.mktemp( و os.tempnam( و tmpnam(.",
    limits_en:"Predictable names built by hand (\"/tmp/\" + name) are not detected.",
    limits_ar:"لا يكتشف الأسماء المتوقّعة المبنية يدويًا مثل \"/tmp/\" + name."
  },
  PERMS:{
    how_en:"Files or folders are given 777 permissions (or umask 0), so every user and process on the machine can change them.",
    how_ar:"تُعطى الملفات أو المجلدات صلاحيات 777 (أو umask 0)، فيستطيع كل مستخدم وكل عملية على الجهاز تعديلها.",
    detect_en:"chmod / chmodSync with 777, shell chmod 777 or a+rwx, and umask(0).",
    detect_ar:"‏chmod أو chmodSync مع 777، و chmod 777 أو a+rwx في الشِل، و umask(0).",
    limits_en:"Other loose modes (666, 775) and Windows ACLs are not checked.",
    limits_ar:"لا يفحص صلاحيات واسعة أخرى مثل 666 أو 775، ولا صلاحيات ويندوز (ACL)."
  }
};

/* OWASP Top 10 (2021) category names for filters */
export const OWASP_2021 = {
  A01:["Broken Access Control", "التحكم في الوصول المعطوب"],
  A02:["Cryptographic Failures", "إخفاقات التشفير"],
  A03:["Injection", "الحقن"],
  A04:["Insecure Design", "التصميم غير الآمن"],
  A05:["Security Misconfiguration", "سوء الإعدادات الأمنية"],
  A07:["Identification & Authentication Failures", "إخفاقات التعريف والمصادقة"],
  A08:["Software & Data Integrity Failures", "إخفاقات سلامة البرمجيات والبيانات"],
  A10:["Server-Side Request Forgery", "تزوير الطلبات من جهة الخادم"]
};
export const owaspCode = s => (String(s).match(/A\d{2}/) || [""])[0];
