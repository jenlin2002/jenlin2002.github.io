// 共用 AI 呼叫（贏家習作練習 /api/check-work、/api/ask-math 用，2026-12-13）
// 和 /api/work-check（段考題庫 AI 看過程）同一套順序：
//   1. Cloudflare Workers AI（綁定 AI，CLOUDFLARE-SETUP.md 第九節）
//   2. Google Gemini（Secret GEMINI_API_KEY，第十節）：Workers AI 沒開、額度用完或都失敗時才用
// 兩個都沒有 → ready(env) 是 false。

export const VISION_MODELS = [
  '@cf/meta/llama-4-scout-17b-16e-instruct',
  '@cf/mistralai/mistral-small-3.1-24b-instruct',
  '@cf/meta/llama-3.2-11b-vision-instruct',
  '@cf/google/gemma-4-26b-a4b-it',   // 2026-12-27：gemma-3-12b、llama-3.1-8b-instruct 已列入 Cloudflare 停用名單，換掉
];
export const TEXT_MODELS = ['@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/meta/llama-3.1-8b-instruct-fp8'];
const GEMINI_MODELS = ['gemini-flash-latest', 'gemini-2.5-flash'];

export function ready(env) { return !!(env.AI || env.GEMINI_API_KEY); }

function pick(res) {
  if (!res) return '';
  if (typeof res === 'string') return res;
  if (res.response != null) return typeof res.response === 'string' ? res.response : JSON.stringify(res.response);
  if (res.choices && res.choices[0] && res.choices[0].message) return res.choices[0].message.content;
  if (res.result) return pick(res.result);
  return '';
}

async function cfVision(env, m, sys, text, image, maxT) {
  if (m.indexOf('llama-3.2-11b-vision') >= 0) {
    // 這個模型用 image 位元組陣列；第一次用要先同意 Meta 授權（送 "agree"）
    const bytes = Array.from(Uint8Array.from(atob(image.split(',')[1]), (c) => c.charCodeAt(0)));
    const call = () => env.AI.run(m, { messages: [{ role: 'system', content: sys }, { role: 'user', content: text }], image: bytes, max_tokens: maxT, temperature: 0.1 });
    try { return await call(); } catch (e) {
      if (/agree/i.test(String(e && e.message))) { await env.AI.run(m, { prompt: 'agree' }); return await call(); }
      throw e;
    }
  }
  return env.AI.run(m, {
    messages: [{ role: 'system', content: sys }, { role: 'user', content: [{ type: 'text', text }, { type: 'image_url', image_url: { url: image } }] }],
    max_tokens: maxT, temperature: 0.1,
  });
}

async function gemini(env, m, sys, text, image, jsonOut) {
  const parts = [{ text }];
  if (image) parts.push({ inline_data: { mime_type: image.slice(5, image.indexOf(';')), data: image.split(',')[1] } });
  const cfg = { temperature: 0.1, maxOutputTokens: 4096 };
  if (jsonOut) cfg.responseMimeType = 'application/json';
  const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(m) + ':generateContent', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: 'user', parts }], generationConfig: cfg }),
  });
  if (!r.ok) throw new Error('gemini ' + r.status);
  const j = await r.json();
  const c = j.candidates && j.candidates[0];
  return ((c && c.content && c.content.parts) || []).filter((p) => p.text && !p.thought).map((p) => p.text).join('');
}

// 依序試各模型，accept(回答文字) 回傳非 null 就用它。回 { value, model } 或 { tried }。
// timeoutMs：單一模型等太久就放棄、換下一個（2026-12-16 加，辨識手寫時遇到慢的模型不要一直等）
function withTimeout(p, ms) {
  if (!ms) return p;
  let t;
  return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej(new Error('timeout ' + ms + 'ms')), ms); })]).finally(() => clearTimeout(t));
}
export async function runAI(env, { sys, text, image, maxT = 900, jsonOut = false, accept, timeoutMs = 0 }) {
  const tried = [];
  const ok = accept || ((s) => (String(s || '').trim() ? String(s).trim() : null));
  if (env.AI) {
    const list = image ? (env.VISION_MODEL ? [env.VISION_MODEL].concat(VISION_MODELS) : VISION_MODELS)
                       : (env.AI_MODEL ? [env.AI_MODEL].concat(TEXT_MODELS) : TEXT_MODELS);
    for (const m of list) {
      try {
        const res = await withTimeout(image ? cfVision(env, m, sys, text, image, maxT)
                          : env.AI.run(m, { messages: [{ role: 'system', content: sys }, { role: 'user', content: text }], max_tokens: maxT, temperature: 0.2 }), timeoutMs);
        const v = ok(pick(res));
        if (v != null) return { value: v, model: m };
        tried.push(m + ': unparsable');
      } catch (e) { tried.push(m + ': ' + String((e && e.message) || e).slice(0, 120)); }
    }
  }
  if (env.GEMINI_API_KEY) {
    const gl = env.GEMINI_MODEL ? [env.GEMINI_MODEL].concat(GEMINI_MODELS) : GEMINI_MODELS;
    for (const m of gl) {
      try {
        const v = ok(await withTimeout(gemini(env, m, sys, text, image, jsonOut), timeoutMs));
        if (v != null) return { value: v, model: 'Gemini ' + m };
        tried.push(m + ': unparsable');
      } catch (e) {
        tried.push(m + ': ' + String((e && e.message) || e).slice(0, 120));
        if (/gemini 429/.test(String(e && e.message))) break;   // 今天免費額度用完
      }
    }
  }
  return { tried };
}
