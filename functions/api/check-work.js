// POST /api/check-work（贏家習作練習「🤖 請 AI 看我的算式」，2026-12-13）
// 前端送 { image: 'data:image/jpeg;base64,…'（手寫區或照片，已縮到 1024px 以內）, q, ans, work[], mine }。
// 用 Cloudflare Workers AI 的看圖模型（和 /api/ask-math、/api/write-check 同一個綁定 AI）：
//   預設 @cf/meta/llama-3.2-11b-vision-instruct；可在 Cloudflare 變數設 VISION_MODEL 換別的。
//   這個模型第一次要先送 { prompt: 'agree' } 同意 Meta 授權——程式遇到要求同意的錯誤會自動送一次再重試。
//   圖片格式文件只寫了舊的 image 欄位（位元組陣列，已標示 deprecated），新的寫法是放在 messages 裡；兩種都試。
// 只有登入（Cloudflare Access＋USER_MAP 裡的人）才能用。
import { whoAmI, json } from '../_auth.js';

const MODEL = '@cf/meta/llama-3.2-11b-vision-instruct';
const SYS = '你是台灣的國中數學、理化老師，正在批改國二學生寫在紙上或平板上的算式。一律用台灣繁體中文（不要簡體字），' +
  '語氣親切、簡短。數學式用一般文字寫（例如 x²、(2x+3)(x−1)＝0、6/5），不要用 LaTeX。如果圖片看不清楚或沒有算式，就老實說看不清楚，不要亂猜。';

function prompt(b) {
  return '題目：' + b.q + '\n正確答案：' + b.ans + '\n正確算式：' + (b.work || []).join('；') + '\n' +
    (b.mine ? '學生填的最後答案：' + b.mine + '\n' : '') +
    '圖片是學生自己寫的算式。請照下面三點回答（每點 1～3 行）：\n' +
    '1.【我看到的算式】把圖片上的算式一行一行抄出來（看不清楚的地方寫「看不清楚」）。\n' +
    '2.【批改】和正確算式比對，指出從哪一步開始錯、錯在哪裡；如果都對，就說哪裡做得好。\n' +
    '3.【建議】下次要注意什麼。';
}

function bytesOf(dataUrl) {
  const b64 = String(dataUrl).split(',')[1] || '';
  const bin = atob(b64);
  const a = new Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return a;
}

async function tryRun(env, model, input) {
  try { return await env.AI.run(model, input); }
  catch (e) {
    if (/agree/i.test(String(e && e.message))) {        // 第一次要同意授權
      await env.AI.run(model, { prompt: 'agree' }).catch(() => {});
      return await env.AI.run(model, input);
    }
    throw e;
  }
}

export async function onRequestPost({ request, env }) {
  const me = await whoAmI(request, env);
  if (!me || !me.name) return json({ ok: false, error: 'auth' }, 401);
  if (!env.AI) return json({ ok: true, aiReady: false });
  let b = {};
  try { b = await request.json(); } catch (e) {}
  const img = String(b.image || '');
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(img) || img.length > 2_000_000) return json({ ok: false, error: 'image' }, 400);
  const info = { q: String(b.q || '').slice(0, 1500), ans: String(b.ans || '').slice(0, 300), work: (Array.isArray(b.work) ? b.work : []).slice(0, 12).map((x) => String(x).slice(0, 300)), mine: String(b.mine || '').slice(0, 300) };
  const model = env.VISION_MODEL || MODEL;
  const text = prompt(info);
  const tries = [
    // 新寫法：圖片放在 messages 裡
    { messages: [{ role: 'system', content: SYS }, { role: 'user', content: [{ type: 'text', text }, { type: 'image_url', image_url: { url: img } }] }], max_tokens: 900, temperature: 0.2 },
    // 舊寫法：image 欄位（位元組陣列）
    { messages: [{ role: 'system', content: SYS }, { role: 'user', content: text }], image: bytesOf(img), max_tokens: 900, temperature: 0.2 },
  ];
  let last = '';
  for (const input of tries) {
    try {
      const r = await tryRun(env, model, input);
      const a = String((r && (r.response || (r.result && r.result.response))) || '').trim();
      if (a) return json({ ok: true, aiReady: true, answer: a, model });
      last = 'empty';
    } catch (e) { last = String((e && e.message) || e).slice(0, 200); }
  }
  return json({ ok: false, aiReady: true, error: 'ai', detail: last }, 502);
}
