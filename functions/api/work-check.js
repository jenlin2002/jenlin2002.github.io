// POST /api/work-check（段考題庫數學：AI 看手寫算式過程，2026-12-07）
// 頁面 exam-bank/scratchpad.js 交卷後按「🤖 AI 看過程」送來：手寫區圖片（PNG dataURL）＋題目、選項、學生答案、正解。
// 順序（使用者 2026-12-07 決定「先用 Workers AI，之後再用 Gemini」）：
//   1. Cloudflare Workers AI 看圖模型（和寫作園地同一個 AI 綁定，CLOUDFLARE-SETUP.md 第九節）
//      可選：Variables 設 VISION_MODEL 指定先用哪個模型。
//   2. Google Gemini API 備援（有設 Secret `GEMINI_API_KEY` 才用；免費方案）：Workers AI 額度用完或都失敗時才用。
//      可選：Variables 設 GEMINI_MODEL 指定模型（預設 gemini-flash-latest，失敗再試 gemini-3.6-flash、gemini-3.5-flash-lite）
// 都沒有時回 aiReady:false。AI 意見只給孩子參考，不影響計分、點數。只有登入的人能用。
import { whoAmI, json } from '../_auth.js';
import { runAI } from '../_ai.js';

const GEMINI_MODELS = ['gemini-flash-latest', 'gemini-3.6-flash', 'gemini-3.5-flash-lite'];
const MODELS = [
  '@cf/meta/llama-4-scout-17b-16e-instruct',
  '@cf/mistralai/mistral-small-3.1-24b-instruct',
  '@cf/google/gemma-3-12b-it',
  '@cf/meta/llama-3.2-11b-vision-instruct',
];

function clip(s, n) { return String(s == null ? '' : s).slice(0, n); }

function describe(b) {
  const lines = [];
  lines.push('Subject: ' + (b.subject === '自然' || b.subject === '理化' ? 'junior high natural science (physics, chemistry, biology, earth science)' : 'junior high math') + ' (Taiwan, grade 7-8). Page: ' + clip(b.title, 80));
  if (b.stem) lines.push('Problem: ' + clip(b.stem, 1200));
  (Array.isArray(b.parts) ? b.parts.slice(0, 6) : []).forEach((p, i) => {
    lines.push('--- ' + (p.label ? 'Part ' + clip(p.label, 10) : 'Question'));
    if (p.q) lines.push('Question text: ' + clip(p.q, 1200));
    if (Array.isArray(p.options) && p.options.length) lines.push('Options: ' + p.options.slice(0, 6).map((o) => clip(o, 200)).join(' | '));
    lines.push('Student final answer: ' + (clip(p.student, 200) || '(blank)'));
    lines.push('Correct answer: ' + (clip(p.correct, 300) || '(unknown)'));
  });
  return lines.join('\n');
}

const SYSTEM =
  'You are a careful, kind math and science teacher in Taiwan checking a junior high student\'s handwritten working (算式過程). ' +
  'For science calculations, also check units and that the right formula is used. ' +
  'The image is the student\'s handwriting on a blank pad. Math in the question text is written in LaTeX between $ signs. ' +
  'Write ALL Chinese in Traditional Chinese as used in Taiwan (繁體中文), never Simplified Chinese; keep it short and easy for a 13-year-old. ' +
  'Reply with ONLY a JSON object, no other text.';

function task(b) {
  return describe(b) + '\n\n' +
    (b.fig ? 'The top part of the image, ABOVE the red line, is the printed figure of the problem (use it to understand the problem, never copy it as working). The student\'s handwriting is BELOW the red line.\n' : '') +
    'Look at the handwritten working in the image. Do this:\n' +
    '1. Copy each handwritten line in order (plain text math, e.g. 3x+5=20, x^2, sqrt(2), 3/4). If a symbol is unreadable, write ? for it. Do not invent lines that are not in the image. ' +
    'IGNORE anything that is not math working: doodles, drawings, scribbled-over or blacked-out marks, and lines that are crossed out with a stroke. ' +
    'If you are not sure whether a mark is a digit/symbol or a doodle, write ? instead of guessing.\n' +
    '2. Check each line against the previous one. Mark the FIRST line that is mathematically wrong; later lines that follow correctly from a wrong line may be marked ok but mention it.\n' +
    '3. Use the correct answer given above to judge, but judge the working itself, not only the final number.\n' +
    'Return JSON exactly in this shape:\n' +
    '{"steps":[{"line":"copied line","ok":true,"note":"empty if fine; if wrong, what is wrong in Traditional Chinese (1 short sentence)"}],' +
    '"verdict":"right | wrong | unclear | empty",' +
    '"comment":"1-2 sentences in Traditional Chinese: praise what is good, and the most important thing to fix (do not just give the whole solution)"}\n' +
    'verdict: right = working is correct and reaches the correct answer; wrong = there is a mistake; unclear = you cannot read the handwriting well enough; empty = no real working in the image. At most 12 steps.';
}

function pick(res) {
  if (!res) return '';
  if (typeof res === 'string') return res;
  if (res.response != null) return res.response;
  if (res.choices && res.choices[0] && res.choices[0].message) return res.choices[0].message.content;
  if (res.result) return pick(res.result);
  return '';
}

function parse(s) {
  let o = null;
  if (s && typeof s === 'object') o = s;
  else {
    s = String(s || '');
    const a = s.indexOf('{'), z = s.lastIndexOf('}');
    if (a < 0 || z <= a) return null;
    try { o = JSON.parse(s.slice(a, z + 1)); } catch (e) { return null; }
  }
  const v = ['right', 'wrong', 'unclear', 'empty'].indexOf(String(o.verdict || '').trim().toLowerCase()) >= 0 ? String(o.verdict).trim().toLowerCase() : 'unclear';
  return {
    verdict: v,
    steps: (Array.isArray(o.steps) ? o.steps : []).slice(0, 12).map((t) => ({ line: clip(t && t.line, 200), ok: !(t && t.ok === false), note: clip(t && t.note, 200) })),
    comment: clip(o.comment, 400),
  };
}

async function runModel(env, m, b) {
  const text = task(b);
  if (m.indexOf('llama-3.2-11b-vision') >= 0) {
    // 這個模型用 image 位元組陣列；第一次用要先同意 Meta 授權（送 "agree"）
    const bytes = Array.from(Uint8Array.from(atob(b.image.split(',')[1]), (c) => c.charCodeAt(0)));
    const call = () => env.AI.run(m, { messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: text }], image: bytes, max_tokens: 900, temperature: 0.2 });
    try { return await call(); } catch (e) {
      if (/agree/i.test(String(e && e.message))) { await env.AI.run(m, { prompt: 'agree' }); return await call(); }
      throw e;
    }
  }
  return env.AI.run(m, {
    messages: [
      { role: 'system', content: SYSTEM },
      { role: 'user', content: [{ type: 'text', text }, { type: 'image_url', image_url: { url: b.image } }] },
    ],
    max_tokens: 900, temperature: 0.2,
  });
}

// Google Gemini API（REST，金鑰放 header，不放網址）
async function runGemini(env, m, b) {
  const mt = b.image.slice(5, b.image.indexOf(';'));
  const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(m) + ':generateContent', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM }] },
      contents: [{ role: 'user', parts: [{ text: task(b) }, { inline_data: { mime_type: mt, data: b.image.split(',')[1] } }] }],
      generationConfig: { temperature: 0.2, maxOutputTokens: 4096, responseMimeType: 'application/json' },
    }),
  });
  if (!r.ok) throw new Error('gemini ' + r.status);
  const j = await r.json();
  const c = j.candidates && j.candidates[0];
  const parts = (c && c.content && c.content.parts) || [];
  return parts.filter((p) => p.text && !p.thought).map((p) => p.text).join('');
}

export async function onRequestPost({ request, env }) {
  const me = await whoAmI(request, env);
  if (!me || !me.name) return json({ ok: false, error: 'auth' }, 401);
  if (!env.AI && !env.GEMINI_API_KEY && !env.ANTHROPIC_API_KEY) return json({ ok: false, aiReady: false });
  let b = {};
  try { b = await request.json(); } catch (e) {}
  const img = String(b.image || '');
  if (!/^data:image\/(png|jpeg);base64,/.test(img)) return json({ ok: false, error: 'noimage' }, 400);
  if (img.length > 4e6) return json({ ok: false, error: 'big' }, 413);
  b.image = img;
  const tried = [];
  // 1. Workers AI（主要）
  if (env.AI) {
    const list = env.VISION_MODEL ? [env.VISION_MODEL].concat(MODELS) : MODELS;
    for (const m of list) {
      try {
        const o = parse(pick(await runModel(env, m, b)));
        if (o) { o.model = m; return json({ ok: true, aiReady: true, ai: o }); }
        tried.push(m + ': unparsable');
      } catch (e) { tried.push(m + ': ' + clip(e && e.message, 120)); }
    }
  }
  // 2. Gemini（備援：Workers AI 額度用完或都失敗時）
  if (env.GEMINI_API_KEY) {
    const gl = env.GEMINI_MODEL ? [env.GEMINI_MODEL].concat(GEMINI_MODELS) : GEMINI_MODELS;
    for (const m of gl) {
      try {
        const o = parse(await runGemini(env, m, b));
        if (o) { o.model = 'Gemini ' + m; return json({ ok: true, aiReady: true, ai: o }); }
        tried.push(m + ': unparsable');
      } catch (e) {
        tried.push(m + ': ' + clip(e && e.message, 120));
        if (/gemini 429/.test(String(e && e.message))) break;   // Gemini 今天免費額度也用完
      }
    }
  }
  // 3. Claude（付費）：只有數學頁（b.claude），前面免費的都失敗才用（2027-01-02，和贏家頁同一個順序）
  if (b.claude && env.ANTHROPIC_API_KEY) {
    const r = await runAI({ ANTHROPIC_API_KEY: env.ANTHROPIC_API_KEY, CLAUDE_MODEL: env.CLAUDE_MODEL }, { sys: SYSTEM, text: task(b), image: img, accept: parse, claude: 'last', effort: 'low' });
    if (r.value) return json({ ok: true, aiReady: true, ai: Object.assign(r.value, { model: r.model }) });
    tried.push(...r.tried);
  }
  return json({ ok: false, aiReady: true, error: 'ai', tried });
}
