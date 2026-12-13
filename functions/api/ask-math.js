// POST /api/ask-math（贏家習作練習「錯題重新練習」的問 AI，2026-12-13）
// 前端送 { prompt }：已經整理好的題目、正確答案、正確算式、孩子的答案和問題（純文字）。
// 用 Cloudflare Workers AI（和寫作園地 /api/write-check 同一個綁定 AI；沒綁定時回 aiReady:false，頁面會建議改用 ChatGPT／Gemini）。
// 只有登入（Cloudflare Access＋USER_MAP 裡的人）才能用。
import { whoAmI, json } from '../_auth.js';

const MODELS = ['@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/meta/llama-3.1-8b-instruct'];
const SYS = '你是台灣的國中數學老師，學生是國二學生。一律用台灣繁體中文回答（不要用簡體字），語氣親切、簡短（10 行以內）。' +
  '數學式用一般文字寫（例如 x²、(2x+3)(x−1)＝0、6/5），不要用 LaTeX。先指出學生錯在哪一步，再一步一步說明正確做法；如果學生的問題和數學無關，請溫和地帶回這一題。';

export async function onRequestPost({ request, env }) {
  const me = await whoAmI(request, env);
  if (!me || !me.name) return json({ ok: false, error: 'auth' }, 401);
  if (!env.AI) return json({ ok: true, aiReady: false });
  let b = {};
  try { b = await request.json(); } catch (e) {}
  const p = String(b.prompt || '').slice(0, 3000);
  if (!p.trim()) return json({ ok: false, error: 'empty' }, 400);
  const list = env.AI_MODEL ? [env.AI_MODEL].concat(MODELS) : MODELS;
  for (const m of list) {
    try {
      const r = await env.AI.run(m, { messages: [{ role: 'system', content: SYS }, { role: 'user', content: p }], max_tokens: 700, temperature: 0.2 });
      const a = String((r && r.response) || '').trim();
      if (a) return json({ ok: true, aiReady: true, answer: a });
    } catch (e) {}
  }
  return json({ ok: false, aiReady: true, error: 'ai' }, 502);
}
