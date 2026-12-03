/* CodeShield — optional neural text-to-speech for Academy lessons (Netlify Function).
   Disabled until two environment variables are set in Netlify (Site settings → Environment variables):
     AZURE_SPEECH_KEY     — an Azure AI Speech resource key
     AZURE_SPEECH_REGION  — its region, e.g. "uaenorth" or "westeurope"
   Optional: AZURE_VOICE_AR (default ar-SA-HamedNeural), AZURE_VOICE_EN (default en-US-AndrewNeural).
   The key never reaches the browser. Only lesson sentences are sent here — never the user's code.
   Without the variables this endpoint answers 404 and the site uses the browser's own voice. */

const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers:{ "content-type":"application/json", "cache-control":"no-store" } });
const xml = s => String(s).replace(/[<>&'"]/g, c => ({ "<":"&lt;", ">":"&gt;", "&":"&amp;", "'":"&apos;", '"':"&quot;" }[c]));
const PROSODY = { calm:{ rate:"0%", pitch:"0%" }, warn:{ rate:"-6%", pitch:"-4%" }, good:{ rate:"+3%", pitch:"+4%" }, question:{ rate:"-2%", pitch:"+5%" } };

export default async (req) => {
  const key = process.env.AZURE_SPEECH_KEY, region = process.env.AZURE_SPEECH_REGION;
  if (!key || !region) return json({ ok:false, reason:"not_configured" }, 404);
  const voiceAr = process.env.AZURE_VOICE_AR || "ar-SA-HamedNeural", voiceEn = process.env.AZURE_VOICE_EN || "en-US-AndrewNeural";

  if (req.method === "GET") return json({ ok:true, provider:"azure", voices:[voiceAr, voiceEn] });
  if (req.method !== "POST") return json({ ok:false }, 405);

  /* only this site may use the endpoint */
  const origin = req.headers.get("origin"), site = process.env.URL;
  if (site && origin && new URL(origin).host !== new URL(site).host) return json({ ok:false, reason:"origin" }, 403);

  let body;
  try { body = await req.json(); } catch (e) { return json({ ok:false, reason:"bad_json" }, 400); }
  const text = String(body.text || "").trim();
  if (!text || text.length > 600) return json({ ok:false, reason:"length" }, 400);
  const lang = body.lang === "en" ? "en" : "ar";
  const p = PROSODY[body.tone] || PROSODY.calm;
  const voice = lang === "ar" ? voiceAr : voiceEn;
  const ssml = `<speak version="1.0" xml:lang="${lang === "ar" ? "ar-SA" : "en-US"}"><voice name="${xml(voice)}"><prosody rate="${p.rate}" pitch="${p.pitch}">${xml(text)}</prosody></voice></speak>`;

  const r = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method:"POST",
    headers:{ "Ocp-Apim-Subscription-Key":key, "Content-Type":"application/ssml+xml", "X-Microsoft-OutputFormat":"audio-24khz-48kbitrate-mono-mp3", "User-Agent":"codeshield-tts" },
    body:ssml
  });
  if (!r.ok) return json({ ok:false, reason:"provider_" + r.status }, 502);
  return new Response(r.body, { headers:{ "content-type":"audio/mpeg", "cache-control":"public, max-age=604800" } });
};

export const config = { path:"/api/tts" };
