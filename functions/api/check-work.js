// POST /api/check-work（贏家習作練習：🤖 批改我的算式、提示、追問、讀最後答案，2026-12-13）
// AI 順序和段考題庫 /api/work-check 一樣（共用 ../_ai.js）：Workers AI（綁定 AI）→ Gemini（Secret GEMINI_API_KEY）。
// 批改、提示、舉例、追問都先用上面免費的，都失敗才用 Claude（Secret ANTHROPIC_API_KEY，扣儲值；2027-01-01 使用者決定）；辨識不用 Claude。
// 2027-01-01 使用者要求拿掉「🔎 辨識整理」：ocr、ocr1、page 和各處的 lines 頁面已經不用，留著給還開著舊頁面的人。
// 用法：
//   { mode:'ocr', n, image }：辨識整理，圖上 n 行（左邊紅色編號）→ 回 { lines:[n 個字串] }
//   { mode:'ocr1', image }：訂正一行 → 回 { lines:[1 個字串] }
//   { mode:'page', image }：好幾行黏在一起，AI 自己分行 → 回 { lines:[不固定幾行] }（2026-12-27）
//   { mode:'tutor', kind:'hint'|'example'|'stuck'|'full'（完整解答，段考題庫數學用）, q, ans, work, lines 或 image（可省略）, prev } → 提示，不給答案 → { answer }
//   { mode:'ask', open, q, ans, work, lines 或 image（可省略）, log:[{r:'ai'|'me', t}], ask } → 💬 追問，帶前面的對話 → { answer }
//   { lines:[…], q, ans, work, mine }：孩子確認過的算式文字 → 文字模型逐行批改 → { answer }
//   { mode:'final', q, slots:['x＝',…], lines 或 image }：從算式抄出最後答案（只用免費 AI）→ { answers:[和 slots 一樣多個字串，沒寫的是空字串] }
//   沒有 mode、沒有 lines，有 image：直接看圖批改 → { answer }
// 只有登入（Cloudflare Access＋USER_MAP 裡的人）才能用。
import { whoAmI, json } from '../_auth.js';
import { ready, runAI } from '../_ai.js';

const SYS = '你是台灣的國中數學、理化老師，正在批改國中學生寫在紙上或平板上的算式。一律用台灣繁體中文（不要簡體字），' +
  '語氣親切、簡短。數學式用一般文字寫（例如 x²、(2x+3)(x−1)＝0、6/5），不要用 LaTeX，也不要用 Markdown（不要 **、#）。如果圖片看不清楚或沒有算式，就老實說看不清楚，不要亂猜。';
const OCR_SYS = '你是把手寫數學算式抄成文字的助手。照學生寫的抄，不要計算、不要幫忙改錯、不要加說明。' +
  '用一般文字：次方寫 x²、x³，乘號 ×，除號 ÷，減號 −，等號 ＝，根號 √，分數寫 a/b（分子或分母有好幾項時加括號，例如 (x+1)/2），「或」照寫。' +
  '不是算式的塗鴉、單獨的點或短線，抄成空字串 ""。看不清楚的字寫 ?。';

function head(b) {
  return '題目：' + b.q + '\n正確答案：' + b.ans + (b.work.length ? '\n正確算式：' + b.work.join('；') : '') + '\n' + (b.mine ? '學生填的最後答案：' + b.mine + '\n' : '');
}

function parseList(a) {
  a = String(a || '');
  const m = a.match(/\[[\s\S]*\]/);
  if (m) { try { const v = JSON.parse(m[0]); if (Array.isArray(v)) return v.map((x) => String(x == null ? '' : x).trim()); } catch (e) {} }
  // 沒有照 JSON 回：一行一個，去掉行首編號
  const ls = a.split('\n').map((s) => s.replace(/^\s*(\d+[.、)）]|[-*•])\s*/, '').replace(/^["「]|["」],?$/g, '').trim()).filter(Boolean);
  return ls.length ? ls : null;
}

export async function onRequestPost({ request, env }) {
  const me = await whoAmI(request, env);
  if (!me || !me.name) return json({ ok: false, error: 'auth' }, 401);
  if (!ready(env)) return json({ ok: true, aiReady: false });
  let b = {};
  try { b = await request.json(); } catch (e) {}
  const info = { q: String(b.q || '').slice(0, 1500), ans: String(b.ans || '').slice(0, 300), work: (Array.isArray(b.work) ? b.work : []).slice(0, 12).map((x) => String(x).slice(0, 300)), mine: String(b.mine || '').slice(0, 300) };
  let r;
  // 段考題庫數學（exam-bank/scratchpad.js，2027-01-02）：圖上可能有題目附圖（b.fig），紅線下面才是手寫（b.hand）；沒有帶這兩個欄位的是贏家頁，圖片就是手寫
  const seeImg = (now) => !b.fig ? '圖片是學生' + now + '寫的算式。\n' : b.hand ? '圖片上面是題目的附圖，紅線下面是學生' + now + '寫的算式。\n' : '圖片是題目的附圖；學生還沒有寫算式。\n';

  if (b.mode === 'tutor') {
    const ask = {
      hint: '學生說「給我提示」。看學生寫到哪裡，只提示下一步的方向或要用的觀念，用一個問題引導，最多 3 句。',
      example: '學生說「舉個例子」。出一題觀念相同、數字不同而且比較簡單的題目，一步一步示範怎麼做，最後請學生回到原題試試看。',
      stuck: '學生說「還是不懂」。換一種更簡單的說法解釋觀念，再示範原題的下一步（只有一步），最多 5 句。',
      full: '學生已經作答完，要看完整解答。請照題目一步一步寫出完整解法，每步一行，說明用了什麼觀念；最後的答案要和上面的正確答案一致。自己先驗算，不確定的步驟要說不確定，不要硬湊。',
    }[b.kind];
    if (!ask) return json({ ok: false, error: 'kind' }, 400);
    const ls = (Array.isArray(b.lines) ? b.lines : []).slice(0, 30).map((x) => String(x).slice(0, 200));
    const im = String(b.image || ''), useImg = !ls.length && /^data:image\/(jpeg|png|webp);base64,/.test(im) && im.length <= 4e6;
    r = await runAI(env, { sys: SYS, image: useImg ? im : undefined, maxT: b.kind === 'full' ? 1000 : 600, timeoutMs: 20000, claude: 'last', effort: 'low', text: head(info) +
      (b.kind === 'full' ? '' : '（正確答案和算式只給你參考，絕對不要告訴學生最後答案，也不要把整題做完。）\n') +
      (ls.length ? '學生目前寫的算式：\n' + ls.join('\n') + '\n' : useImg ? seeImg('目前') : '學生還沒有寫算式。\n') +
      (b.prev ? '你上一次的提示：' + String(b.prev).slice(0, 800) + '\n' : '') + ask });
    return r.value ? json({ ok: true, aiReady: true, answer: r.value, model: r.model, tried: r.tried }) : json({ ok: false, aiReady: true, error: 'ai', tried: r.tried }, 502);
  }

  if (b.mode === 'ask') {
    const ask = String(b.ask || '').trim().slice(0, 300);
    if (!ask) return json({ ok: false, error: 'ask' }, 400);
    const ls = (Array.isArray(b.lines) ? b.lines : []).slice(0, 30).map((x) => String(x).slice(0, 200));
    const im = String(b.image || ''), useImg = !ls.length && /^data:image\/(jpeg|png|webp);base64,/.test(im) && im.length <= 4e6;
    const log = (Array.isArray(b.log) ? b.log : []).slice(0, 10).map((x) => (x && x.r === 'me' ? '學生：' : '老師（你）：') + String((x && x.t) || '').slice(0, 1500));
    r = await runAI(env, { sys: SYS, image: useImg ? im : undefined, maxT: 700, timeoutMs: 20000, claude: 'last', effort: 'low', text: head(info) +
      (b.open ? '' : '（正確答案和算式只給你參考，不要告訴學生最後答案，也不要把整題做完。）\n') +
      (ls.length ? '學生寫的算式：\n' + ls.join('\n') + '\n' : useImg ? seeImg('') : '') +
      '\n前面的對話：\n' + log.join('\n\n') + '\n\n學生現在追問：' + ask + '\n\n' +
      '請直接回答這個問題，說明為什麼，需要時用簡單的數字舉例；不要重複前面整段批改，最多 8 行。如果前面批改說錯了，就更正。和這一題或數學、理化無關的問題，請學生回到題目。' });
    return r.value ? json({ ok: true, aiReady: true, answer: r.value, model: r.model, tried: r.tried }) : json({ ok: false, aiReady: true, error: 'ai', tried: r.tried }, 502);
  }

  if (b.mode === 'final') {   // 2027-01-01：孩子不用另外填最後答案。不給 AI 正確答案，免得它照抄正解
    const slots = (Array.isArray(b.slots) ? b.slots : []).slice(0, 8).map((x) => String(x).slice(0, 40));
    const ls = (Array.isArray(b.lines) ? b.lines : []).slice(0, 30).map((x) => String(x).slice(0, 200));
    const im = String(b.image || ''), okImg = /^data:image\/(jpeg|png|webp);base64,/.test(im) && im.length <= 4e6;
    if (!slots.length || (!ls.length && !okImg)) return json({ ok: false, error: 'final' }, 400);
    const one = (s) => { const v = parseList(s); return v && /\[/.test(s) && v.length === slots.length ? v : null; };
    r = await runAI(env, { sys: OCR_SYS, image: ls.length ? undefined : im, maxT: 300, jsonOut: true, accept: (s) => one(String(s || '')), timeoutMs: 15000, text:
      '題目：' + info.q + '\n' + (ls.length ? '學生寫的算式：\n' + ls.join('\n') + '\n' : '圖片是學生手寫的算式。\n') +
      '請找出學生自己寫的最後答案（通常在最後一行），照他寫的抄下來。就算寫錯也照抄，絕對不要自己計算或改正；沒有寫出最後答案就抄成空字串 ""。\n' +
      '要抄的答案依序是：' + slots.map((s, i) => (i + 1) + '. 「' + s + '」').join('；') + '\n' +
      '只輸出一個 JSON 陣列，剛好 ' + slots.length + ' 個字串。只寫答案本身，不要寫「x＝」和單位；兩個答案用逗號隔開，例如 x＝a 或 x＝b 抄成 "a, b"；分數寫 a/b；選擇題只寫選項字母。' });
    return r.value ? json({ ok: true, aiReady: true, answers: r.value, model: r.model }) : json({ ok: false, aiReady: true, error: 'ai', tried: r.tried }, 502);
  }

  if (Array.isArray(b.lines) && b.lines.length) {
    // 孩子已經「辨識整理」並確認過每一行：用文字批改（文字模型算數學比看圖模型準）
    const lines = b.lines.slice(0, 30).map((x) => String(x).slice(0, 200));
    r = await runAI(env, { sys: SYS, maxT: 900, timeoutMs: 25000, claude: 'last', text: head(info) +
      '學生自己寫的算式（已經確認過辨識沒錯）：\n' + lines.map((t, i) => (i + 1) + '. ' + t).join('\n') + '\n\n' +
      '請照下面格式回答：\n【逐行批改】每一行寫「行號. ✔ 對」或「行號. ✘ 錯：錯在哪裡、應該是什麼」（第一個錯的地方要說清楚，後面因為前面錯而跟著錯的可以一起說）。\n' +
      '【結論】最後答案對不對，一句話。\n【建議】下次要注意什麼，1～2 句。' });
    return r.value ? json({ ok: true, aiReady: true, answer: r.value, model: r.model, tried: r.tried }) : json({ ok: false, aiReady: true, error: 'ai', tried: r.tried }, 502);
  }

  const img = String(b.image || '');
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(img) || img.length > 4e6) return json({ ok: false, error: 'image' }, 400);

  if (b.mode === 'page') {
    r = await runAI(env, { sys: OCR_SYS, image: img, maxT: 900, jsonOut: true, accept: parseList, timeoutMs: 25000, text:
      '圖片裡是學生手寫的數學算式，可能有好幾行，行距很近，也可能寫歪。直式分數的分子、分數線、分母是同一行。' +
      '請由上到下，一行算式抄成一個字串，只輸出一個 JSON 陣列，例如 ["5x²−x＝6","5x²−x−6＝0"]。' });
    return r.value ? json({ ok: true, aiReady: true, lines: r.value.filter(Boolean).slice(0, 40), model: r.model }) : json({ ok: false, aiReady: true, error: 'ai', tried: r.tried }, 502);
  }

  if (b.mode === 'ocr' || b.mode === 'ocr1') {
    const n = b.mode === 'ocr' ? Math.max(1, Math.min(12, +b.n || 1)) : 1;
    const text = b.mode === 'ocr'
      ? '圖片裡有 ' + n + ' 行手寫的數學算式，每一行左邊有紅色的編號 1～' + n + '（編號不是算式的一部分）。' +
        '請照順序把每一行抄成文字，只輸出一個 JSON 陣列，剛好 ' + n + ' 個字串，例如 ["5x²−x＝6","5x²−x−6＝0"]。'
      : '圖片裡是一行手寫的數學算式。請把它抄成文字，只輸出一個 JSON 陣列，裡面一個字串，例如 ["(5x+6)(x−1)＝0"]。';
    // 一行最多約 60 個 token；單一模型 15 秒沒回就換下一個（2026-12-16 加快）
    r = await runAI(env, { sys: OCR_SYS, text, image: img, maxT: Math.min(700, 80 + n * 60), jsonOut: true, accept: parseList, timeoutMs: 15000 });
    if (!r.value) return json({ ok: false, aiReady: true, error: 'ai', tried: r.tried }, 502);
    const arr = r.value.slice(0, n);
    while (arr.length < n) arr.push('?');
    return json({ ok: true, aiReady: true, lines: arr, model: r.model });
  }

  r = await runAI(env, { sys: SYS, image: img, maxT: 900, timeoutMs: 25000, claude: 'last', text: head(info) +
    '圖片是學生自己寫的算式。請照下面三點回答（每點 1～3 行）：\n' +
    '1.【我看到的算式】把圖片上的算式一行一行抄出來（看不清楚的地方寫「看不清楚」）。\n' +
    '2.【批改】和正確算式比對，指出從哪一步開始錯、錯在哪裡；如果都對，就說哪裡做得好。\n' +
    '3.【建議】下次要注意什麼。' });
  return r.value ? json({ ok: true, aiReady: true, answer: r.value, model: r.model, tried: r.tried }) : json({ ok: false, aiReady: true, error: 'ai', tried: r.tried }, 502);
}
