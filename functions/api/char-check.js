// POST /api/char-check（課本習作重點複習・國文手寫練習：AI 認手寫國字，2026-12-09）
// 頁面 textbook-review/write.js 按「👀 對答案」時送來：一排格子的手寫圖（PNG dataURL，每格一個字）＋格數 n。
// 只請 AI「照寫的樣子認字」，不告訴 AI 正確答案（避免它被答案帶著判對），比對在頁面做。
// 順序：Gemini 輕量模型先（認中文手寫比 Workers AI 準、免費額度較多；各模型額度分開，429 換下一個）
//       → 都不行再用 Cloudflare Workers AI 看圖模型。
// 需要 Secret `GEMINI_API_KEY`（和 /api/work-check 同一把）；只有登入的人能用。
import { whoAmI, json } from '../_auth.js';

const GEMINI_MODELS = ['gemini-flash-lite-latest', 'gemini-2.5-flash-lite', 'gemini-2.5-flash'];
const MODELS = [
  '@cf/meta/llama-4-scout-17b-16e-instruct',
  '@cf/mistralai/mistral-small-3.1-24b-instruct',
  '@cf/google/gemma-3-12b-it',
];

const SYSTEM = 'You transcribe children\'s handwriting exactly as written. Reply with ONLY a JSON object, no other text.';

function task(n) {
  return 'The image shows ' + n + ' box(es) in one row, left to right. Each box contains ONE handwritten Traditional Chinese character (Taiwan) written by a 13-year-old student on a tablet.\n' +
    'Transcribe the character in each box EXACTLY as written. Do NOT correct mistakes and do NOT guess an intended word: ' +
    'if the strokes look like a different character (for example a different radical, such as 稍 instead of 梢), give that different character. ' +
    'Answer in Traditional Chinese characters, never Simplified. If a box is empty, unreadable, or not a real character, use "?".\n' +
    'Return JSON exactly like {"chars":["字"' + (n > 1 ? ',"字"' : '') + ']} with exactly ' + n + ' item(s).';
}

function parse(s, n) {
  s = String(s || '');
  const a = s.indexOf('{'), z = s.lastIndexOf('}');
  if (a < 0 || z <= a) return null;
  let o;
  try { o = JSON.parse(s.slice(a, z + 1)); } catch (e) { return null; }
  if (!o || !Array.isArray(o.chars)) return null;
  const chars = o.chars.slice(0, n).map((c) => {
    const t = Array.from(String(c || '').trim());
    return t.length === 1 ? t[0] : '?';
  });
  while (chars.length < n) chars.push('?');
  return chars;
}

function pick(res) {
  if (!res) return '';
  if (typeof res === 'string') return res;
  if (res.response != null) return typeof res.response === 'string' ? res.response : JSON.stringify(res.response);
  if (res.choices && res.choices[0] && res.choices[0].message) return res.choices[0].message.content;
  if (res.result) return pick(res.result);
  return '';
}

async function runGemini(env, m, img, n) {
  const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(m) + ':generateContent', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM }] },
      contents: [{ role: 'user', parts: [{ text: task(n) }, { inline_data: { mime_type: 'image/png', data: img.split(',')[1] } }] }],
      generationConfig: { temperature: 0, maxOutputTokens: 1024, responseMimeType: 'application/json' },
    }),
  });
  if (!r.ok) throw new Error('gemini ' + r.status);
  const j = await r.json();
  const c = j.candidates && j.candidates[0];
  const parts = (c && c.content && c.content.parts) || [];
  return parts.filter((p) => p.text && !p.thought).map((p) => p.text).join('');
}

function runWorkers(env, m, img, n) {
  return env.AI.run(m, {
    messages: [
      { role: 'system', content: SYSTEM },
      { role: 'user', content: [{ type: 'text', text: task(n) }, { type: 'image_url', image_url: { url: img } }] },
    ],
    max_tokens: 200, temperature: 0,
  });
}

export async function onRequestPost({ request, env }) {
  const me = await whoAmI(request, env);
  if (!me || !me.name) return json({ ok: false, error: 'auth' }, 401);
  if (!env.AI && !env.GEMINI_API_KEY) return json({ ok: false, aiReady: false });
  let b = {};
  try { b = await request.json(); } catch (e) {}
  const img = String(b.image || '');
  const n = Math.max(1, Math.min(6, parseInt(b.n, 10) || 1));
  if (!/^data:image\/png;base64,/.test(img)) return json({ ok: false, error: 'noimage' }, 400);
  if (img.length > 1.5e6) return json({ ok: false, error: 'big' }, 413);
  const tried = [];
  if (env.GEMINI_API_KEY) {
    const gl = env.GEMINI_CHAR_MODEL ? [env.GEMINI_CHAR_MODEL].concat(GEMINI_MODELS) : GEMINI_MODELS;
    for (const m of gl) {
      try {
        const chars = parse(await runGemini(env, m, img, n), n);
        if (chars) return json({ ok: true, aiReady: true, chars, model: 'Gemini ' + m });
        tried.push(m + ': unparsable');
      } catch (e) { tried.push(m + ': ' + String(e && e.message).slice(0, 120)); }   // 429 等 → 換下一個模型（額度分開算）
    }
  }
  if (env.AI) {
    for (const m of MODELS) {
      try {
        const chars = parse(pick(await runWorkers(env, m, img, n)), n);
        if (chars) return json({ ok: true, aiReady: true, chars, model: m });
        tried.push(m + ': unparsable');
      } catch (e) { tried.push(m + ': ' + String(e && e.message).slice(0, 120)); }
    }
  }
  return json({ ok: false, aiReady: true, error: 'ai', tried });
}
