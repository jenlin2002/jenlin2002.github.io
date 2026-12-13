// POST /api/check-work（贏家習作練習「🤖 請 AI 看我的算式」，2026-12-13）
// 前端送 { image: 'data:image/jpeg;base64,…'（手寫區或照片，已縮到 1024px 以內）, q, ans, work[], mine }。
// 用 Cloudflare Workers AI 的看圖模型（和 /api/ask-math、/api/write-check 同一個綁定 AI）：
//   預設 @cf/meta/llama-3.2-11b-vision-instruct；可在 Cloudflare 變數設 VISION_MODEL 換別的。
//   這個模型第一次要先送 { prompt: 'agree' } 同意 Meta 授權——程式遇到要求同意的錯誤會自動送一次再重試。
//   圖片格式文件只寫了舊的 image 欄位（位元組陣列，已標示 deprecated），新的寫法是放在 messages 裡；兩種都試。
// 三種用法：
//   { mode:'ocr', n, image }：辨識整理，圖上 n 行（左邊紅色編號）→ 回 { lines:[n 個字串] }
//   { mode:'ocr1', image }：訂正一行 → 回 { lines:[1 個字串] }
//   { lines:[…], q, ans, work, mine }：孩子確認過的算式文字 → 用文字模型 llama-3.3-70b 逐行批改 → { answer }
//   沒有 mode、沒有 lines：直接看圖批改 → { answer }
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
  const info = { q: String(b.q || '').slice(0, 1500), ans: String(b.ans || '').slice(0, 300), work: (Array.isArray(b.work) ? b.work : []).slice(0, 12).map((x) => String(x).slice(0, 300)), mine: String(b.mine || '').slice(0, 300) };

  // ③ 孩子已經「辨識整理」並確認過每一行：用文字批改（文字模型算數學比看圖模型準）
  if (Array.isArray(b.lines) && b.lines.length) {
    const lines = b.lines.slice(0, 30).map((x) => String(x).slice(0, 200));
    const p = '題目：' + info.q + '\n正確答案：' + info.ans + '\n正確算式：' + info.work.join('；') + '\n' +
      (info.mine ? '學生填的最後答案：' + info.mine + '\n' : '') +
      '學生自己寫的算式（已經確認過辨識沒錯）：\n' + lines.map((t, i) => (i + 1) + '. ' + t).join('\n') + '\n\n' +
      '請照下面格式回答：\n【逐行批改】每一行寫「行號. ✔ 對」或「行號. ✘ 錯：錯在哪裡、應該是什麼」（第一個錯的地方要說清楚，後面因為前面錯而跟著錯的可以一起說）。\n' +
      '【結論】最後答案對不對，一句話。\n【建議】下次要注意什麼，1～2 句。';
    for (const m of TEXT_MODELS) {
      try {
        const r = await env.AI.run(m, { messages: [{ role: 'system', content: SYS }, { role: 'user', content: p }], max_tokens: 900, temperature: 0.2 });
        const a = String((r && r.response) || '').trim();
        if (a) return json({ ok: true, aiReady: true, answer: a, model: m });
      } catch (e) {}
    }
    return json({ ok: false, aiReady: true, error: 'ai' }, 502);
  }

  const img = String(b.image || '');
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(img) || img.length > 2_000_000) return json({ ok: false, error: 'image' }, 400);
  const model = env.VISION_MODEL || MODEL;
  let text = prompt(info), sys = SYS, maxT = 900;
  const n = Math.max(1, Math.min(12, +b.n || 1));
  if (b.mode === 'ocr') {          // ① 辨識整理：圖上每一行左邊有紅色編號 1～n
    sys = OCR_SYS; maxT = 700;
    text = '圖片裡有 ' + n + ' 行手寫的數學算式，每一行左邊有紅色的編號 1～' + n + '（編號不是算式的一部分）。' +
      '請照順序把每一行抄成文字，只輸出一個 JSON 陣列，剛好 ' + n + ' 個字串，例如 ["5x²−x＝6","5x²−x−6＝0"]。';
  } else if (b.mode === 'ocr1') {  // ② 訂正一行：只有一行手寫
    sys = OCR_SYS; maxT = 200;
    text = '圖片裡是一行手寫的數學算式。請把它抄成文字，只輸出一個 JSON 陣列，裡面一個字串，例如 ["(5x+6)(x−1)＝0"]。';
  }
  const tries = [
    // 新寫法：圖片放在 messages 裡
    { messages: [{ role: 'system', content: sys }, { role: 'user', content: [{ type: 'text', text }, { type: 'image_url', image_url: { url: img } }] }], max_tokens: maxT, temperature: 0.1 },
    // 舊寫法：image 欄位（位元組陣列）
    { messages: [{ role: 'system', content: sys }, { role: 'user', content: text }], image: bytesOf(img), max_tokens: maxT, temperature: 0.1 },
  ];
  let last = '';
  for (const input of tries) {
    try {
      const r = await tryRun(env, model, input);
      const a = String((r && (r.response || (r.result && r.result.response))) || '').trim();
      if (!a) { last = 'empty'; continue; }
      if (b.mode === 'ocr' || b.mode === 'ocr1') {
        const arr = parseList(a);
        if (!arr) { last = 'not-json: ' + a.slice(0, 120); continue; }
        const want = b.mode === 'ocr' ? n : 1;
        while (arr.length < want) arr.push('?');
        return json({ ok: true, aiReady: true, lines: arr.slice(0, want), model });
      }
      return json({ ok: true, aiReady: true, answer: a, model });
    } catch (e) { last = String((e && e.message) || e).slice(0, 200); }
  }
  return json({ ok: false, aiReady: true, error: 'ai', detail: last }, 502);
}

const TEXT_MODELS = ['@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/meta/llama-3.1-8b-instruct'];
const OCR_SYS = '你是把手寫數學算式抄成文字的助手。照學生寫的抄，不要計算、不要幫忙改錯、不要加說明。' +
  '用一般文字：次方寫 x²、x³，乘號 ×，除號 ÷，減號 −，等號 ＝，根號 √，分數寫 a/b（分子或分母有好幾項時加括號，例如 (x+1)/2），「或」照寫。看不清楚的字寫 ?。';

function parseList(a) {
  const m = a.match(/\[[\s\S]*\]/);
  if (m) { try { const v = JSON.parse(m[0]); if (Array.isArray(v)) return v.map((x) => String(x).trim()); } catch (e) {} }
  // 沒有照 JSON 回：一行一個，去掉行首編號
  const ls = a.split('\n').map((s) => s.replace(/^\s*(\d+[.、)）]|[-*•])\s*/, '').replace(/^["「]|["」],?$/g, '').trim()).filter(Boolean);
  return ls.length ? ls : null;
}
