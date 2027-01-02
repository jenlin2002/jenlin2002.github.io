/* 贏家習作練習・試題卷：分頁、手寫區、上傳照片、看答案（2026-12-13）
   手寫和照片存在這台裝置 localStorage：winnerPad:<頁面>:<題>（2027-01-02 起存筆跡 {bg,bd,s,h}；以前存的是 PNG，打開時當底圖 bg）、winnerPhoto:<頁面>:<題>（照片陣列）。 */
(function(){
  'use strict';
  var PAGE = document.body.dataset.page || location.pathname;
  function K(kind, k){ return 'winner' + kind + ':' + PAGE + ':' + k; }
  function get(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
  function put(k, v){ try{ if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; }catch(e){ return false; } }

  /* ---------- 分頁 ---------- */
  var secs = document.querySelectorAll('main > section[data-tab]');
  var btns = document.querySelectorAll('.tabs button');
  function show(t, noScroll){
    var found = false;
    secs.forEach(function(s){ var on = s.dataset.tab === t; s.hidden = !on; if (on) found = true; });
    if (!found) return show('paper', noScroll);
    btns.forEach(function(b){ b.classList.toggle('on', b.dataset.tab === t); });
    if (location.hash !== '#' + t) history.replaceState(null, '', '#' + t);
    secs.forEach(function(s){ if (!s.hidden) s.querySelectorAll('.pad').forEach(initPad); });
    if (!noScroll) window.scrollTo({ top: document.querySelector('.tabs').offsetTop, behavior: 'smooth' });
  }
  btns.forEach(function(b){ b.addEventListener('click', function(){ show(b.dataset.tab); }); });
  document.addEventListener('click', function(e){
    var a = e.target.closest('a.go[data-jump]');
    if (!a) return;
    e.preventDefault(); show('redo', true);
    var el = document.getElementById(a.dataset.jump);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  /* ---------- 看答案 ---------- */
  document.addEventListener('click', function(e){
    var b = e.target.closest('.reveal');
    if (!b) return;
    var s = b.nextElementSibling, open = s.hidden;
    s.hidden = !open; b.textContent = open ? '🙈 收起答案' : '👀 看答案';
    var cb = b.closest('.q').querySelector('.chkbox');
    if (cb && open) cb.hidden = false;      // 額外練習：看過答案後才能請 AI 批改算式
  });

  /* ---------- 🤖 請 AI 看我的算式（/api/check-work，Workers AI 看圖模型） ---------- */
  function crop(c){   // 只送有寫字的範圍（手寫區加長後，整張縮小字會太小）
    var x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height).data, w = c.width, h = c.height, t = h, b = -1, l = w, r = -1;
    for (var y = 0; y < h; y += 2) for (var i = 0; i < w; i += 2) if (d[(y * w + i) * 4 + 3]){ if (y < t) t = y; if (y > b) b = y; if (i < l) l = i; if (i > r) r = i; }
    if (b < 0) return null;
    t = Math.max(0, t - 30); b = Math.min(h, b + 30); l = Math.max(0, l - 30); r = Math.min(w, r + 30);
    var o = document.createElement('canvas'); o.width = r - l; o.height = b - t;
    o.getContext('2d').drawImage(c, l, t, r - l, b - t, 0, 0, r - l, b - t);
    return o;
  }
  function workImage(q){
    var ws = q.querySelector('.ws'), pad = q.querySelector('.pad'), src = pad && pad._work ? pad._work() : null;   // 只有正式算式，草稿、塗鴉不送
    var done = function(img){
      var s = Math.min(1, 1024 / Math.max(img.width, img.height)), cv = document.createElement('canvas'), x = cv.getContext('2d');
      cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, cv.width, cv.height);   // 手寫區是透明的，先鋪白底
      x.drawImage(img, 0, 0, cv.width, cv.height);
      return cv.toDataURL('image/jpeg', 0.8);
    };
    if (src) return Promise.resolve(done(src));
    var L = []; try{ L = JSON.parse(get(K('Photo', ws.dataset.k)) || '[]'); }catch(e){}
    if (!L.length) return Promise.resolve(null);
    return new Promise(function(res){ var im = new Image(); im.onload = function(){ res(done(im)); }; im.onerror = function(){ res(null); }; im.src = L[L.length - 1]; });
  }
  document.addEventListener('click', function(e){
    var b = e.target.closest('.chkbtn'); if (!b) return;
    var q = b.closest('.q'); grade(q, q.querySelector('.chk-out'), b);
  });
  /* 2027-01-01 使用者要求：錯題重新練習不用全部做完才批改。某一題按「🤖 批改我的算式」＝確認這一題：
     記下第一次的答案（之後不能改，計分用這個），AI 馬上分析；全部做完按「✅ 確認交卷」才一起計分。 */
  function grade(q, out, b){
    var first = locked(q), fix = !first && q._canRefix && q._canRefix();
    if (!first && !fix) return gradeAI(q, out, b);
    out.hidden = false;
    workImage(q).then(function(w){
      if (!w){ chatStop(out); out.textContent = '還沒有算式可以看：先用黑色的 ✏️ 筆在手寫區寫算式，或上傳一張照片（草稿和塗鴉 AI 不看）。（這一題還沒' + (fix ? '批改' : '確認') + '，答案還可以改）'; return; }
      if (!q._filled()) return readAns(q, out, b, fix, w);
      if (first){ if (locked(q)) q._confirm(); gradeAI(q, out, b); }
      else { gradeAI(q, out, b); q._refix(); }   // 先把答案交給 AI，再判斷對錯（答錯會清空答案格）
    });
  }
  /* 最後答案沒填（2027-01-01 使用者要求可以省略）：請 AI 從手寫算式把最後答案抄出來填進答案格。
     第一次作答要孩子看過、再按一次才算確認（AI 可能看錯字，計分只算這一次）；訂正時讀到的答案是對的就直接批改。 */
  function readAns(q, out, b, fix, img){
    var info = JSON.parse(q.querySelector('.qtext').textContent), cap = dayCount('Read', 60), pk = K('Pad', q.querySelector('.ws').dataset.k), was = get(pk), SL = q._slots();
    chatStop(out);
    if (cap.over){ out.textContent = '今天在這台裝置請 AI 讀答案的次數用完了（60 次），請自己填「最後答案」，再按一次。'; return; }
    var body = { mode: 'final', q: info.q, slots: SL.map(function(s){ return s.label; }), image: img };
    b.disabled = true; out.textContent = '🔎 AI 正在從你的算式找最後答案…';
    aiPost(body).then(function(j){
      cap.add(); b.disabled = false;
      if (get(pk) !== was){ out.textContent = '✍️ 手寫剛才改過了，寫好後再按一次。'; return; }
      if (!q._fill(SL, j.answers || [])){ out.textContent = '🔎 在算式裡找不到清楚的最後答案。請在最後一行寫出答案（例如 x＝…），或點「最後答案」的格子自己填，再按一次。'; return; }
      if (fix && q._right()) return grade(q, out, b);
      q._ask(true);
      out.innerHTML = '<div class="lb">🔎 我讀到的最後答案</div>' + SL.map(function(s){ return '<b class="rd">' + esc(s.label) + ' ' + esc(s.inp.value) + '</b>'; }).join('<br>') +
        '<div>和你寫的一樣嗎？<br>✅ 一樣：按「✅ 答案沒錯，批改」。<br>✏️ 不一樣：點「最後答案」的格子改好再按。</div>' + (fix ? '' : '<div class="legend">按了就算確認這一題，計分用這個答案。</div>');
    }).catch(function(m){ b.disabled = false; out.textContent = 'AI 現在讀不到你的答案：' + (typeof m === 'string' ? m : '發生錯誤。') + ' 請點「最後答案」的格子自己填，再按一次。'; });
  }
  function gradeAI(q, out, b){
    var info = JSON.parse(q.querySelector('.qtext').textContent);
    chatStop(out);
    var now = [].map.call(q.querySelectorAll('.ansrow input'), function(i){ return i.value; }).filter(Boolean).join('；');
    var old = [].map.call(q.querySelectorAll('.res s'), function(x){ return x.textContent; }).filter(function(v, i, a){ return v !== now && a.indexOf(v) === i; }).join('；');
    var mine = now ? now + (old ? '（這是訂正後的答案，之前寫錯的是 ' + old + '）' : '') : old;
    var dk = 'winnerChk:' + new Date().toISOString().slice(0, 10), n = +(get(dk) || 0);
    out.hidden = false;
    if (n >= 40){ out.textContent = '今天在這台裝置已經請 AI 看了 40 次，明天再試。'; return; }
    workImage(q).then(function(img){
      if (!img){ out.textContent = '還沒有算式可以看：先用黑色的 ✏️ 筆在手寫區寫算式，或上傳一張照片（草稿和塗鴉 AI 不看）。'; return; }
      var body = { q: info.q, ans: info.ans, work: info.work, mine: mine, image: img };
      b.disabled = true;
      out.textContent = '🤖 AI 正在看你的算式…（大約 10～20 秒）';
      aiPost(body)
        .then(function(j){
          if (!j.answer) throw 'AI 這次沒有回答，等一下再試。';
          put(dk, String(n + 1));
          out.innerHTML = '<div class="lb">🤖 AI 批改我的算式</div>' + esc(j.answer).replace(/\n/g, '<br>') +
            '<div class="legend">' + aiBy(j) + 'AI 看手寫字可能看錯，請和正確算式對照；還有疑問，在「💬 追問」輸入問題。</div>';
          chatStart(q, out, j.answer, true);
        })
        .catch(function(m){ out.textContent = '本站 AI 現在用不了：' + (typeof m === 'string' ? m : '連不上（在本機測試時不會有 AI）。') + ' 也可以把手寫區截圖，用「到 Gemini 問」或「到 ChatGPT 問」貼上圖片。'; })
        .then(function(){ b.disabled = false; });
    });
  }

  /* ---------- 💬 追問（2027-01-01 使用者要求）：批改、提示、解答之後可以接著問，帶著前面的對話 ----------
     輸入框：全螢幕在黃框裡（.tw-fu），一般畫面接在批改結果下面。對話只在這次打開頁面時有，換別的提示或重新批改就重新開始。 */
  var FU = '<span class="fu-lb">💬 追問</span><input type="text" maxlength="300" autocomplete="off" aria-label="追問 AI 老師" placeholder="看不懂哪裡？例如：為什麼不能寫成 x²−9？"><button type="submit">送出</button>';
  function fuForm(out, cls){
    var f = document.createElement('form'); f.className = cls; f.hidden = true; f.innerHTML = FU; out._fu = f;
    f.addEventListener('submit', function(e){ e.preventDefault(); follow(out); });
    return f;
  }
  function chatStop(out){ out._chat = null; out._last = null; if (out._fu) out._fu.hidden = true; }
  function chatStart(q, out, text, open){   // open：答案已經公開（批改、完整解答），追問時可以講到答案
    if (!out._fu) out.after(fuForm(out, 'fu'));
    out._last = null; out._chat = { q: q, open: !!open || q.classList.contains('opened'), log: [{ r: 'ai', t: text }] };
    out._fu.hidden = false; out._fu.querySelector('input').value = '';
  }
  function follow(out){
    var C = out._chat, inp = out._fu.querySelector('input'), b = out._fu.querySelector('button'), t = inp.value.trim();
    if (!C || b.disabled) return;
    if (!t){ inp.focus(); return; }
    var box = document.createElement('div'), a = document.createElement('div'), cap = dayCount('Follow', 40);
    box.className = 'fu-turn'; box.innerHTML = '<div class="fu-q">🙋 ' + esc(t) + '</div>'; box.appendChild(a); out._last = box; out.appendChild(box);
    if (cap.over){ a.textContent = '今天在這台裝置已經追問了 40 次，明天再問。'; return; }
    a.textContent = '🤖 AI 老師想一下…'; b.disabled = true; inp.value = '';
    var info = JSON.parse(C.q.querySelector('.qtext').textContent);
    workImage(C.q).then(function(img){
      var body = { mode: 'ask', open: C.open, q: info.q, ans: info.ans, work: info.work, log: C.log.slice(-9), ask: t };
      if (C.log.length > 9) body.log = [C.log[0]].concat(C.log.slice(-8));   // 第一則（批改）一定要帶
      if (img) body.image = img;
      return aiPost(body);
    }).then(function(j){
      if (!j.answer) throw 'AI 這次沒有回答，等一下再試。';
      cap.add(); C.log.push({ r: 'me', t: t }, { r: 'ai', t: j.answer });
      a.innerHTML = esc(j.answer).replace(/\n/g, '<br>') + '<div class="legend">' + aiBy(j) + '</div>';
    }).catch(function(m){
      a.textContent = '這個問題沒有送成功：' + (typeof m === 'string' ? m : '發生錯誤。') + '（問題還在輸入框，可以再送一次）';
      if (out._chat === C && !inp.value) inp.value = t;
    }).then(function(){ b.disabled = false; });
  }

  /* ---------- 🤖 全螢幕：左邊手寫、右邊 AI 老師（2026-12-27） ----------
     左下角的手寫框固定 16:10（和 Wacom Intuos S／M 的書寫區一樣），貼齊螢幕左邊和下緣，所以數位板只要框選一次。
     錯題重新練習的每一題，按「批改我的算式」確認之前，提示、例子、完整解答都鎖住（不影響第一次的分數）；額外練習不計分，隨時可以用。 */
  function locked(q){ return q.classList.contains('rq') && !q.classList.contains('opened'); }
  function tutorKit(el, q){
    var side = el.querySelector('.tw-side'), row = el.querySelector('.tw-row'), out = side.querySelector('.tw-out'), top = el.querySelector('.tw-q'), info = JSON.parse(q.querySelector('.qtext').textContent), prev = '';
    var ans = q.querySelector('.ansrow'), mark = document.createComment('ansrow'), body = document.createElement('div');
    var idle = side.querySelector('.tw-idle');
    body.className = 'tw-body'; row.after(fuForm(out, 'bar tw-fu'));
    function lock(){ var L = locked(q); row.classList.toggle('locked', L); 
      var st = q._state ? q._state() : '', k = side.querySelector('.tw-lock'); k.innerHTML = st; k.hidden = !st;
      var sb = el.querySelector('[data-a="submit"]'), sl = q._submitLabel ? q._submitLabel() : ''; sb.hidden = !sl; if (sl) sb.textContent = sl;
      row.querySelector('[data-tw="grade"]').textContent = q._gradeLabel ? q._gradeLabel() : '🤖 批改我的算式';
      return L; }
    if (q.classList.contains('rq')) q._lock = lock;
    function say(t){ chatStop(out); idle.hidden = true; out.hidden = false; out.textContent = t; }
    function act(kind, b){
      if (lock() && kind !== 'grade'){ say('🔒 先自己算，寫完按「🤖 批改我的算式」。這一題確認之後，就可以要提示、看例子和完整解答。'); return; }
      idle.hidden = true; out.hidden = false;
      if (kind === 'grade') return grade(q, out, b);
      if (kind === 'full'){ out.innerHTML = q.querySelector('.sol').innerHTML; chatStart(q, out, '（顯示了這一題的完整解答）', true); return; }
      var cap = dayCount('Tutor', 40);
      if (cap.over) return say('今天在這台裝置已經問了 40 次，明天再試。');
      say('🤖 AI 老師想一下…'); b.disabled = true;
      workImage(q).then(function(img){
        var body = { mode: 'tutor', kind: kind, q: info.q, ans: info.ans, work: info.work, prev: prev };
        if (img) body.image = img;
        return aiPost(body);
      }).then(function(j){
        cap.add(); prev = j.answer || '';
        out.innerHTML = '<div class="lb">🤖 AI 老師</div>' + esc(prev).replace(/\n/g, '<br>') + '<div class="legend">' + aiBy(j) + 'AI 也可能說錯，自己再想一想；還有疑問，在「💬 追問」輸入問題。</div>';
        chatStart(q, out, prev, false);
      }).catch(function(m){ say('AI 老師現在用不了：' + (typeof m === 'string' ? m : '發生錯誤。')); }).then(function(){ b.disabled = false; });
    }
    new MutationObserver(function(){   // 筆捲不到右邊欄：回答超出畫面時自動捲到「AI 老師」
      side.scrollTop = 0; var h = side.querySelector('.tw-h');   // 追問時捲到最新的那一題
      if (out.getBoundingClientRect().bottom > side.getBoundingClientRect().bottom) side.scrollTop = (out._last || h).getBoundingClientRect().top - side.getBoundingClientRect().top - 8;
    }).observe(out, { childList: true, characterData: true, subtree: true });
    row.addEventListener('click', function(e){ var b = e.target.closest('[data-tw]'); if (b){ KP.hide(); act(b.dataset.tw, b); } });
    var KP = keypad(el, row);
    function size(){   // 手寫框 16:10；觸控平板不用配合數位板，直接用滿高度
      var w = innerWidth, h = innerHeight, sw = Math.max(320, w * 0.208), th = Math.max(84, h * 0.12);
      var zw = Math.min(w - sw, (h - th) * 1.6), zh = zw / 1.6;
      if (window.matchMedia && matchMedia('(pointer:coarse)').matches){ zw = w - sw; zh = h - th; }
      el.style.setProperty('--zw', Math.floor(zw) + 'px'); el.style.setProperty('--zh', Math.floor(zh) + 'px');
      if (body.parentNode !== top) top.appendChild(body);   // 題目太長、上面放不下時，移到右邊欄
      top.classList.remove('long'); if (top.scrollHeight > top.clientHeight + 4){ top.classList.add('long'); side.prepend(body); }
      var d = window.devicePixelRatio || 1;
      side.querySelector('.tw-px').textContent = '左 0、上 ' + Math.round((h - Math.floor(zh)) * d) + '、右 ' + Math.round(Math.floor(zw) * d) + '、下 ' + Math.round(h * d);
    }
    return { act: act, size: size,
      open: function(){
        top.innerHTML = '<b class="no">' + q.querySelector('.no').innerHTML + '</b><span class="tw-see">題目在右邊 ➡</span>';
        body.innerHTML = q.querySelector('.qt').innerHTML + (q.querySelector('.opts') ? q.querySelector('.opts').outerHTML : '');
        if (ans && ans.parentNode === q){ ans.before(mark); row.querySelector('.tw-ans').appendChild(ans); KP.sys(ans, false); }
        lock(); size();
      },
      close: function(){
        KP.hide(); if (ans) KP.sys(ans, true);
        if (mark.parentNode) mark.replaceWith(ans);
      } };
  }
  /* 黃框裡的小鍵盤（2027-01-01）：Windows 的螢幕鍵盤由系統決定要不要跳出來，用筆時不一定會出現，所以全螢幕時用自己的 */
  function keypad(el, row){
    var box = document.createElement('div'), inp = null; box.className = 'tw-keys'; box.hidden = true; row.after(box);
    function kind(x){ var p = x.placeholder || ''; return /A～D/.test(p) ? 'L' : /打文字/.test(p) ? '' : 'N'; }
    function hide(){ box.hidden = true; inp = null; }
    function open(e){
      var x = e.target.closest('.ansrow input'); if (!x || x.disabled || !el.classList.contains('tutor') || !kind(x)) return;
      inp = x;
      box.innerHTML = (kind(x) === 'L' ? 'ABCD' : '1234567890-/,.√±()').split('').map(function(k){ return '<button type="button" data-k="' + k + '">' + k + '</button>'; }).join('') +
        '<button type="button" data-k="del" aria-label="刪除一個字">⌫</button><button type="button" data-k="clr">清空</button><button type="button" data-k="ok" class="ok">完成</button>';
      box.style.top = (row.offsetTop + row.offsetHeight + 4) + 'px'; box.hidden = false;
    }
    row.addEventListener('pointerdown', open); row.addEventListener('focusin', open);
    box.addEventListener('pointerdown', function(e){ e.preventDefault(); });   // 不要搶走答案格的游標
    box.addEventListener('click', function(e){
      var b = e.target.closest('button'), k = b && b.dataset.k; if (!k || !inp) return;
      if (k === 'ok' || inp.disabled){ inp.blur(); return hide(); }
      var s = inp.selectionStart, t = inp.selectionEnd;
      if (k === 'clr') inp.value = '';
      else if (k === 'del'){ if (s === t && s > 0) s--; inp.setRangeText('', s, t, 'end'); }
      else if (/[A-D]/.test(k)) inp.value = k;
      else inp.setRangeText(k, s, t, 'end');
      inp.dispatchEvent(new Event('input', { bubbles: true })); inp.focus();
    });
    el.querySelector('.pad-area').addEventListener('pointerdown', hide);
    return { hide: hide, sys: function(a, on){ a.querySelectorAll('input').forEach(function(x){ if (on || !kind(x)) x.removeAttribute('inputmode'); else x.setAttribute('inputmode', 'none'); }); } };
  }

  /* ---------- 手寫區 ---------- */
  // 手寫區寬 1000、高預設 640（可按「加長」每次 +480，最多 4800）；外框固定高度，右邊有可以拖的捲動條；右上角全螢幕。
  var W = 1000, H0 = 640, HMAX = 4800, STEP = 480;
  /* 筆跡（2027-01-02 使用者要求和段考題庫一樣有草稿筆等工具；畫法照 exam-bank/scratchpad.js）
     種類：p＝正式（黑）、r＝紅筆、d＝草稿（灰，AI 不看）、x＝塗鴉（橘，AI 不看）、e＝橡皮擦、v＝「訂正 N」分隔線。
     存檔：每筆 [種類, 第幾次訂正, "x,y,壓力,毫秒,…"]（和前一點的差，x、y 以 0.5 為單位）；紅筆轉成草稿記成 dr，轉回來還是紅的。 */
  var RES = 1.5;
  function setT(s, to){ if (to === 'd'){ if (s.t === 'r') s.r = true; s.t = 'd'; } else s.t = s.r ? 'r' : 'p'; }
  function drawStroke(x, s, upto){
    var P = s.pts, n = upto == null ? P.length : upto; if (!n) return;
    x.save();
    if (s.t === 'v'){
      var y = P[0][1], lb = '訂正 ' + (s.k || 1), m = W / 2; x.font = '700 20px "Noto Sans TC",sans-serif'; var w = x.measureText(lb).width / 2 + 12;
      x.strokeStyle = x.fillStyle = '#c0392b'; x.lineWidth = 2; x.setLineDash([10, 7]); x.beginPath(); x.moveTo(P[0][0], y); x.lineTo(m - w, y); x.moveTo(m + w, y); x.lineTo(P[1][0], y); x.stroke();
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(lb, m, y); x.restore(); return;
    }
    var fat = s.t === 'e' || s.t === 'x', base = fat ? 28 : 3.2;
    x.globalCompositeOperation = s.t === 'e' ? 'destination-out' : 'source-over'; x.lineCap = x.lineJoin = 'round';
    x.strokeStyle = x.fillStyle = { d: '#93a4b8', x: '#f0a868', r: '#C8372D' }[s.t] || '#1E2A24';
    if (n === 1){ x.beginPath(); x.arc(P[0][0], P[0][1], (fat ? base : base * (0.5 + P[0][2])) / 2, 0, 7); x.fill(); }
    for (var i = 1; i < n; i++){ x.lineWidth = fat ? base : base * (0.5 + (P[i - 1][2] + P[i][2]) / 2); x.beginPath(); x.moveTo(P[i - 1][0], P[i - 1][1]); x.lineTo(P[i][0], P[i][1]); x.stroke(); }
    x.restore();
  }
  function ink(raw){
    var I = { s: [], h: [], bg: '', bd: false, im: null, ready: null };   // bg＝以前存的整張圖片；bd＝底圖已經變成草稿
    function enc(s){
      if (s.d) return s.d; var a = [0, 0, 0, s.pts[0][3]], o = [];   // 一筆寫完就不會再變，存起來不用每次重算
      s.pts.forEach(function(q){ o.push(Math.round((q[0] - a[0]) * 2), Math.round((q[1] - a[1]) * 2), Math.round(q[2] * 20), Math.max(0, Math.min(999, q[3] - a[3]))); a = q; });
      return o.join(',');
    }
    function dec(d){ var v = d.split(',').map(Number), x = 0, y = 0, t = 0, P = []; for (var i = 0; i + 3 < v.length; i += 4){ x += v[i] / 2; y += v[i + 1] / 2; t += v[i + 3]; P.push([x, y, v[i + 2] / 20, t]); } return P; }
    function bgLoad(){ I.im = null; if (!I.bg) return; var im = new Image(); im.onload = function(){ I.im = im; if (I.ready) I.ready(); }; im.src = I.bg; }
    I.any = function(){ return !!I.bg || I.s.length > 0; };
    I.copy = function(){ return { s: I.s, h: I.h, bg: I.bg, bd: I.bd }; };
    I.set = function(o){ var old = I.bg; I.s = o.s || []; I.h = o.h || []; I.bg = o.bg || ''; I.bd = !!o.bd; if (I.bg !== old) bgLoad(); };
    I.pack = function(){
      if (!I.any()) return null;
      return JSON.stringify({ bg: I.bg || undefined, bd: I.bd || undefined, h: I.h, s: I.s.map(function(s){ var d = enc(s); if (s !== I.s[I.s.length - 1]) s.d = d; return [s.t + (s.t === 'd' && s.r ? 'r' : ''), s.k || 0, d]; }) });
    };
    I.lowest = function(formal){ var m = I.im && !(formal && I.bd) ? I.bgH() : 0; I.s.forEach(function(s){ if (s.t !== 'e' && !(formal && !/[pr]/.test(s.t))) s.pts.forEach(function(q){ if (q[1] > m) m = q[1]; }); }); return m; };
    I.bgH = function(){   // 底圖最下面有字的位置
      if (I._bh && I._bh[0] === I.bg) return I._bh[1];
      var w = 200, h = Math.round(I.im.naturalHeight * w / I.im.naturalWidth), cv = document.createElement('canvas'), x = cv.getContext('2d'), b = 0; cv.width = w; cv.height = h; x.drawImage(I.im, 0, 0, w, h);
      var d = x.getImageData(0, 0, w, h).data; for (var i = d.length - 1; i > 0; i -= 4) if (d[i] > 20){ b = (i >> 2) / w * W / w; break; }
      I._bh = [I.bg, b]; return b;
    };
    I.draw = function(x, k, formal, upto){   // formal：只畫正式算式（給 AI）；upto＝[第幾筆, 幾點]：重播用
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, x.canvas.width, x.canvas.height); x.setTransform(k, 0, 0, k, 0, 0);
      if (I.im && !(formal && I.bd)){ x.save(); if (I.bd) x.globalAlpha = 0.4; x.drawImage(I.im, 0, 0, W, W * I.im.naturalHeight / I.im.naturalWidth); x.restore(); }
      I.s.forEach(function(s, i){ if ((formal && /[dxv]/.test(s.t)) || (upto && i > upto[0])) return; drawStroke(x, s, upto && i === upto[0] ? upto[1] : null); });
    };
    I.render = function(k, H, formal){   // 另外畫一張；沒有東西回 null
      var h = Math.min(H, I.lowest(formal) + 40); if (h <= 40) return null;
      var cv = document.createElement('canvas'); cv.width = W * k; cv.height = Math.round(h * k); I.draw(cv.getContext('2d'), k, formal);
      if (!formal){ var x = cv.getContext('2d'); x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#FBF8EF'; x.fillRect(0, 0, W, h); }
      return cv;
    };
    if (/^data:/.test(raw || '')) I.set({ bg: raw });
    else if (raw) try{ var o = JSON.parse(raw); I.set({ bg: o.bg, bd: o.bd, h: o.h, s: o.s.map(function(a){ return { t: a[0].charAt(0), r: a[0] === 'dr', k: a[1], d: a[2], pts: dec(a[2]) }; }) }); }catch(e){}
    return I;
  }
  function initPad(el){
    if (el.dataset.ready) return; el.dataset.ready = '1';
    var wk = el.closest('.ws').dataset.k, k = K('Pad', wk), hk = K('PadH', wk), H = Math.min(HMAX, Math.max(H0, +get(hk) || H0));
    el.innerHTML = '<div class="tw-q"></div><div class="tw-zone"><div class="bar"><button type="button" data-t="p" class="on" title="正式算式（黑色，AI 會看）">✏️ 筆</button>' +
      '<button type="button" data-t="d" title="草稿（灰色，AI 不看）">✎ 草稿筆</button><button type="button" data-t="x" title="塗鴉（橘色粗筆，AI 不看，也不能轉正式）">🖍 塗鴉筆</button>' +
      '<button type="button" data-t="s" title="框住草稿→變成正式算式；框住正式→改回草稿">⬚ 轉正式</button><button type="button" data-t="r" title="紅色，AI 也會看">🔴 紅筆</button>' +
      '<button type="button" data-t="e">🧽 橡皮擦</button><button type="button" data-a="undo">↶ 復原</button><button type="button" data-a="clear">🗑 清除</button>' +
      '<button type="button" data-a="longer">＋ 加長</button><button type="button" data-a="rewrite" title="目前的算式變灰色留著對照，在紅線下面重寫">🔁 重寫訂正</button>' +
      '<button type="button" data-a="replay">▶ 重播</button><button type="button" data-a="png" title="把這一題的手寫內容下載成圖片，存在這台裝置（不會上傳）">⬇ 下載過程</button>' +
      '<button type="button" data-a="fix" class="fixbtn" hidden>✏️ 訂正這一題</button><button type="button" data-a="first" class="firstbtn" hidden>👀 看第一次</button>' +
      '<button type="button" data-a="full" class="fullbtn">⛶ 全螢幕＋AI 老師</button></div>' +
      /* 要按的全部放在黃框裡：數位板只對應黃框，筆點不到右邊欄（2027-01-01） */
      '<div class="bar tw-row"><div class="tw-ans"></div><button type="button" data-tw="hint">💡 給我提示</button><button type="button" data-tw="example">🧩 舉個例子</button>' +
      '<button type="button" data-tw="stuck">🤔 還是不懂</button><button type="button" data-tw="full">📖 完整解答</button><button type="button" data-tw="grade" class="main">🤖 批改我的算式</button>' +
      '<span class="tw-nav"><button type="button" data-a="submit" class="main" hidden>✅ 全部做完，計分</button><button type="button" data-a="prev">◀ 上一題</button><button type="button" data-a="next">下一題 ▶</button></span></div>' +
      '<div class="pad-area"><div class="pad-first"></div><div class="pad-scroll"><canvas></canvas></div>' +
      '<div class="vbar" title="上下拉動"><div class="vthumb"></div></div><div class="pad-flash" aria-live="polite" hidden></div></div>' +
      '<div class="hint">✏️ 黑筆寫正式算式；試算用 ✎ 草稿筆（灰色，AI 不看，想保留就按「⬚ 轉正式」框起來）；亂畫用 🖍 塗鴉筆（AI 不看橘色，但被蓋住的黑字還是看得到，寫錯要改請用 🧽 橡皮擦）。會自動存在這台裝置；寫到底會自動加長，用右邊的拉桿上下移動。</div></div>' +
      '<div class="tw-side"><div class="tw-h">🤖 AI 老師</div>' +
      '<div class="tw-lock" hidden></div>' +
      '<div class="tw-idle">按左邊黃框裡的按鈕，提示、解答和批改結果會顯示在這裡。</div><div class="tw-out" hidden></div>' +
      '<details class="tw-set"><summary>🖊 Wacom 數位板怎麼設定</summary>在 Wacom Center 的「鏡射」把螢幕範圍框到<b>左下角的黃色框</b>（數位板那邊維持整塊）。以這個螢幕的左上角為 0，框的位置是：<b class="tw-px"></b>。每一題的框都在同一個位置，設定一次就好。</details></div>';
    var qEl = el.closest('.q'), T = tutorKit(el, qEl);
    var c = el.querySelector('canvas'), ctx = c.getContext('2d'), I = ink(get(k)), tool = 'p', cur = null, box = null, bak = null, pen = false, playing = 0;
    var sc = el.querySelector('.pad-scroll'), vb = el.querySelector('.vbar'), th = el.querySelector('.vthumb'), fb = el.querySelector('.fullbtn');
    function fitC(){ c.width = W * RES; c.height = H * RES; c.style.aspectRatio = W + '/' + H; redraw(); }
    function redraw(){
      I.draw(ctx, RES);
      if (!box) return;
      var x = Math.min(box[0], box[2]), y = Math.min(box[1], box[3]), w = Math.abs(box[2] - box[0]), h = Math.abs(box[3] - box[1]);
      ctx.save(); ctx.setLineDash([8, 5]); ctx.strokeStyle = '#2f5d8a'; ctx.lineWidth = 2; ctx.fillStyle = 'rgba(47,93,138,.08)'; ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h); ctx.restore();
    }
    I.ready = redraw; fitC();
    var flEl = el.querySelector('.pad-flash'), flT;
    function flash(m){ flEl.textContent = m; flEl.hidden = false; clearTimeout(flT); flT = setTimeout(function(){ flEl.hidden = true; }, 2800); }
    function setH(h){   // 改高度，保留已經寫的內容
      if (h === H) return;
      H = h; fitC(); put(hk, H === H0 ? null : String(H)); requestAnimationFrame(upd);
    }
    /* 右邊的拉桿：拖動圓塊或點軌道都可以捲動（觸控裝置上手指在寫字區不能捲，所以要有這個） */
    function upd(){
      var sh = sc.scrollHeight, ch = sc.clientHeight, tH = vb.clientHeight, hh = Math.max(36, tH * Math.min(1, ch / sh));
      th.style.height = hh + 'px';
      th.style.top = (sh > ch + 1 ? (tH - hh) * sc.scrollTop / (sh - ch) : 0) + 'px';
      vb.classList.toggle('off', sh <= ch + 1);
    }
    var drag = null;
    vb.addEventListener('pointerdown', function(e){
      e.preventDefault(); try{ vb.setPointerCapture(e.pointerId); }catch(err){}
      var tr = th.getBoundingClientRect();
      drag = (e.target === th) ? e.clientY - tr.top : th.offsetHeight / 2;
      move(e);
    });
    function move(e){
      if (drag == null) return;
      var r = vb.getBoundingClientRect(), hh = th.offsetHeight, room = r.height - hh;
      var f = room > 0 ? Math.min(1, Math.max(0, (e.clientY - r.top - drag) / room)) : 0;
      sc.scrollTop = f * (sc.scrollHeight - sc.clientHeight);
    }
    vb.addEventListener('pointermove', move);
    vb.addEventListener('pointerup', function(){ drag = null; }); vb.addEventListener('pointercancel', function(){ drag = null; });
    sc.addEventListener('scroll', upd); window.addEventListener('resize', upd);
    if (window.ResizeObserver) new ResizeObserver(upd).observe(sc);
    /* 全螢幕：支援的瀏覽器用真的全螢幕；iPhone 等不支援的，用整個畫面蓋滿的方式 */
    function setFull(on){
      var tw = on && innerWidth >= 1000 && innerWidth > innerHeight, was = el.classList.contains('tutor');
      el.classList.toggle('full', on); el.classList.toggle('tutor', tw); document.body.classList.toggle('padfull', on);
      fb.textContent = on ? '🗗 縮小' : '⛶ 全螢幕＋AI 老師';
      if (tw && !was) T.open(); else if (!tw && was) T.close(); else if (tw) T.size();
      requestAnimationFrame(function(){
        if (on && sc.clientWidth){   // 全螢幕時寫字區至少填滿整個畫面（手機直拿時特別需要）
          var need = Math.ceil(sc.clientHeight * W / sc.clientWidth);
          if (need > H){ setH(Math.min(HMAX, need)); save(); }
        }
        upd();
      });
    }
    el._setFull = setFull;
    window.addEventListener('resize', function(){ if (el.classList.contains('full')) setFull(true); });
    fb.addEventListener('click', function(){
      var on = !el.classList.contains('full');
      setFull(on);
      try{
        var de = document.documentElement;   // 整頁全螢幕，換題時才不用離開再進來
        if (on && de.requestFullscreen) de.requestFullscreen().catch(function(){});
        else if (on && de.webkitRequestFullscreen) de.webkitRequestFullscreen();
        else if (!on && (document.fullscreenElement || document.webkitFullscreenElement)) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      }catch(err){}
    });
    function fsChange(){ if (!(document.fullscreenElement || document.webkitFullscreenElement) && el.classList.contains('full') && el._wasFs) setFull(false); el._wasFs = !!(document.fullscreenElement || document.webkitFullscreenElement); }
    document.addEventListener('fullscreenchange', fsChange); document.addEventListener('webkitfullscreenchange', fsChange);
    document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && el.classList.contains('full')) setFull(false); });
    requestAnimationFrame(upd);
    function pt(e){
      var r = c.getBoundingClientRect(), pr = e.pointerType === 'pen' ? (e.pressure || 0.5) : 0.5;
      return [Math.round((e.clientX - r.left) * W / r.width * 2) / 2, Math.round((e.clientY - r.top) * H / r.height * 2) / 2, Math.round(pr * 20) / 20, Date.now()];
    }
    c.addEventListener('pointerdown', function(e){
      if (e.pointerType === 'pen') pen = true;
      if ((pen && e.pointerType === 'touch') || e.button > 0) return;   // 有用筆時忽略手掌
      e.preventDefault(); stopPlay(); try{ c.setPointerCapture(e.pointerId); }catch(err){}
      var q = pt(e);
      if (tool === 's'){ box = [q[0], q[1], q[0], q[1]]; return; }
      bak = null; cur = { t: tool, pts: [q] }; I.s.push(cur); I.h.push('s'); drawStroke(ctx, cur);
    });
    c.addEventListener('pointermove', function(e){
      if (box){ var b = pt(e); box[2] = b[0]; box[3] = b[1]; redraw(); return; }
      if (!cur) return; e.preventDefault();
      var L = e.getCoalescedEvents ? e.getCoalescedEvents() : []; if (!L.length) L = [e];   // 數位板取樣比畫面更新快，全部的點都畫，寫快時才不會變折線
      L.forEach(function(ev){
        var q = pt(ev), a = cur.pts[cur.pts.length - 1];
        if (Math.abs(q[0] - a[0]) + Math.abs(q[1] - a[1]) < 1.5) return;   // 太近的點不存，省空間
        cur.pts.push(q); drawStroke(ctx, { t: cur.t, pts: [a, q] });
      });
    });
    function up(){
      if (box) return convertBox();
      if (!cur) return; cur = null; save();
      if (H - I.lowest() < 60 && H < HMAX){ setH(Math.min(HMAX, H + STEP)); save(); }   // 寫到底自動加長
    }
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    function save(){ if (!put(k, I.pack())) alert('這台裝置的儲存空間滿了，手寫沒有存起來。可以先清除舊的手寫或照片。'); }
    function convertBox(){   // 框裡有草稿 → 轉正式；只有正式 → 改回草稿
      var b = box, x1 = Math.min(b[0], b[2]), x2 = Math.max(b[0], b[2]), y1 = Math.min(b[1], b[3]), y2 = Math.max(b[1], b[3]); box = null;
      if (x2 - x1 < 6 || y2 - y1 < 6) return redraw();
      var inside = [], dr, ids, to;
      I.s.forEach(function(s, i){
        if (!/[pdr]/.test(s.t)) return;
        var n = s.pts.filter(function(q){ return q[0] >= x1 && q[0] <= x2 && q[1] >= y1 && q[1] <= y2; }).length;
        if (n >= s.pts.length * 0.6) inside.push(i);
      });
      dr = inside.filter(function(i){ return I.s[i].t === 'd'; }); ids = dr.length ? dr : inside; to = dr.length ? 'p' : 'd';
      if (ids.length){ bak = null; ids.forEach(function(i){ setT(I.s[i], to); }); I.h.push({ c: ids, to: to }); save(); }
      redraw(); flash(!ids.length ? '框裡沒有筆跡' : to === 'p' ? '✔ ' + ids.length + ' 筆草稿轉成正式算式' : '↩ ' + ids.length + ' 筆改回草稿');
    }
    function pick(v){ tool = v; c.style.cursor = v === 's' ? 'cell' : 'crosshair'; el.querySelectorAll('[data-t]').forEach(function(x){ x.classList.toggle('on', x.dataset.t === v); }); }
    function undo(){
      if (!I.h.length && bak){ I.set(bak); bak = null; }   // 拿回剛剛清除的
      else {
        var h = I.h.pop(); if (!h) return;
        if (h === 's') I.s.pop();
        else { if (h.div) I.s.pop(); if (h.bg) I.bd = false; h.c.forEach(function(i){ if (I.s[i]) setT(I.s[i], h.to === 'p' ? 'd' : 'p'); }); }
      }
      redraw(); save();
    }
    function rewrite(){   // 🔁 目前的算式變灰色留著對照（AI 不再看），在紅線下面重寫
      var ids = [], bg = !!I.bg && !I.bd; I.s.forEach(function(s, i){ if (/[pr]/.test(s.t)) ids.push(i); });
      if (!ids.length && !bg) return flash('目前沒有正式算式可以訂正');
      if (!el.classList.contains('full') && !confirm('把目前的算式變成灰色（留著對照，AI 不再看），在下面重寫正確的算式？\n按「↶ 復原」可以取消。')) return;
      var y = Math.min(HMAX - 300, I.lowest() + 28), n = I.s.filter(function(s){ return s.t === 'v'; }).length + 1;
      bak = null; ids.forEach(function(i){ setT(I.s[i], 'd'); }); if (bg) I.bd = true;
      I.s.push({ t: 'v', k: n, pts: [[12, y, 0.5, 0], [W - 12, y, 0.5, 0]] }); I.h.push({ c: ids, to: 'd', div: true, bg: bg });
      pick('p'); if (H < y + 300) setH(Math.min(HMAX, Math.ceil(y + 300))); redraw(); save();
      requestAnimationFrame(function(){ var to = (y + 290) * sc.clientWidth / W - sc.clientHeight; if (to > sc.scrollTop) sc.scrollTop = to; upd(); });
      flash('🔁 用黑色 ✏️ 筆在紅線下面重寫，寫完再按「🤖 批改我的算式」');
    }
    function stopPlay(){ if (playing){ cancelAnimationFrame(playing); playing = 0; redraw(); } }
    function play(){   // ▶ 照寫的順序重播：筆畫內照實際速度，筆畫間停 0.3 秒，最長 20 秒
      stopPlay(); var seq = [], T = 0, i = 0;
      I.s.forEach(function(s, n){ s.pts.forEach(function(q, m){ T += m ? Math.max(0, Math.min(q[3] - s.pts[m - 1][3], 120)) : 300; seq.push([n, m + 1, T]); }); });
      if (!seq.length) return flash(I.bg ? '以前寫的只有圖片，不能重播；新寫的才可以' : '還沒有手寫內容');
      var sp = Math.max(1, T / 20000), t0 = performance.now();
      sc.scrollTop = 0;
      playing = requestAnimationFrame(function step(now){
        while (i < seq.length && seq[i][2] <= (now - t0) * sp) i++;
        I.draw(ctx, RES, false, i ? seq[i - 1] : [0, 0]);
        playing = i < seq.length ? requestAnimationFrame(step) : 0;
      });
    }
    function png(){
      var cv = I.render(1.5, H); if (!cv) return flash('還沒有手寫內容');
      var a = document.createElement('a'); a.href = cv.toDataURL('image/png');
      a.download = (document.title + '_' + qEl.querySelector('.no').textContent).replace(/[\\/:*?"<>|\s｜]+/g, '_') + '_算式.png';
      document.body.appendChild(a); a.click(); a.remove();
    }
    el._work = function(){ var cv = I.render(1.5, H, true); return cv && crop(cv); };
    el.querySelector('.tw-zone').addEventListener('click', function(e){
      var b = e.target.closest('.bar button'); if (!b) return;
      if (b.dataset.t){ stopPlay(); pick(b.dataset.t); if (tool === 's') flash('拉一個框，把要變成正式算式的草稿框起來'); }
      else if (b.dataset.a === 'undo'){ stopPlay(); undo(); }
      else if (b.dataset.a === 'clear'){ if (I.any() && (el.classList.contains('full') || confirm('清除這一題的手寫（草稿也會清掉）？'))){ stopPlay(); bak = I.copy(); I.set({}); redraw(); save(); flash('已清除，按「↶ 復原」可以拿回來'); } }   // 跳確認框會離開全螢幕；全螢幕時直接清
      else if (b.dataset.a === 'rewrite'){ stopPlay(); rewrite(); }
      else if (b.dataset.a === 'replay') play();
      else if (b.dataset.a === 'png') png();
      else if (b.dataset.a === 'longer'){
        if (H >= HMAX){ alert('已經是最長了。'); return; }
        var top = sc.scrollTop; setH(Math.min(HMAX, H + STEP)); save();
        requestAnimationFrame(function(){ sc.scrollTop = top + sc.clientHeight * 0.6; upd(); });
      }
      else if (b.dataset.a === 'prev' || b.dataset.a === 'next'){
        var ps = [].slice.call(el.closest('section').querySelectorAll('.pad')), to = ps[ps.indexOf(el) + (b.dataset.a === 'next' ? 1 : -1)];
        if (!to) return;
        setFull(false); to._setFull(true); to._wasFs = !!(document.fullscreenElement || document.webkitFullscreenElement); to.closest('.q').scrollIntoView({ block: 'start' });
      }
      else if (b.dataset.a === 'submit'){ fb.click(); document.getElementById('submitBtn').click(); }
      else if (b.dataset.a === 'fix') qEl._fix();
      else if (b.dataset.a === 'first') firstView(!el.classList.contains('firstview'));
    });
    el._clear = function(){ stopPlay(); I.set({}); bak = null; setH(H0); redraw(); put(k, null); put(fk, null); firstView(false); el._fixBtns(); };
    /* ✏️ 訂正這一題（2027-01-01 使用者要求）：第一次的算式（手寫、照片）收進 winnerFirst:<頁面>:<題>，換一張空白的；「👀 看第一次」可以切回去對照 */
    var fk = K('First', wk), ws = el.closest('.ws'), fbn = el.querySelector('.firstbtn');
    function firstGet(){ try{ return JSON.parse(get(fk) || 'null'); }catch(e){ return null; } }
    function firstView(on){
      var F = on && firstGet(), v = el.querySelector('.pad-first');
      el.classList.toggle('firstview', !!F); fbn.textContent = F ? '✍️ 回到訂正' : '👀 看第一次';
      v.innerHTML = F ? '<div class="typed-h">👀 第一次的算式（只能看）　答案寫：<b>' + esc(F.ans) + '</b></div>' + (F.pad ? '<img src="' + F.pad + '" alt="第一次的算式">' : '') +
        (F.photos || []).map(function(p){ return '<img src="' + p + '" alt="第一次的照片">'; }).join('') : '';
      if (!on) requestAnimationFrame(upd);
    }
    el._archive = function(ans){
      stopPlay(); var cv = I.render(1, H), png1 = cv ? cv.toDataURL('image/png') : null, pk = K('Photo', wk), P = get(k), ph = get(pk), old = get(fk), L = [];
      try{ L = JSON.parse(ph || '[]'); }catch(e){}
      put(k, null); put(pk, null);   // 先空出位置再存，免得同一張存兩份把空間用完
      if (!put(fk, JSON.stringify({ ans: ans, pad: png1, photos: L }))){ put(fk, old); put(k, P); put(pk, ph); alert('這台裝置的儲存空間滿了，第一次的算式沒辦法另外保留。請先清除舊的手寫或照片，再按「✏️ 訂正這一題」。'); return false; }
      I.set({}); bak = null; setH(H0); redraw(); sc.scrollTop = 0; ws._draw(); firstView(false);
      if (el.classList.contains('full')) setFull(true);   // 重新把寫字區填滿畫面
      return true;
    };
    el._fixBtns = function(){   // 由 redoInit 的 render 呼叫
      el.querySelector('.fixbtn').hidden = !(qEl._canFix && qEl._canFix());
      fbn.hidden = !(qEl._judged && qEl._judged() && get(fk)); if (fbn.hidden && el.classList.contains('firstview')) firstView(false);
    };
    el._fixBtns();
  }

  /* ---------- 呼叫 /api/check-work ---------- */
  function aiPost(body){
    return fetch('/api/check-work', { method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(body) })
      .then(function(r){ return r.json().catch(function(){ return { ok: false }; }).then(function(j){ j.status = r.status; return j; }); }, function(){ throw '連不上（在本機測試時不會有 AI）。'; })
      .then(function(j){
        if (j.status === 401) throw '要在 bmlearn 網站登入才能用。';
        if (j.aiReady === false) throw '網站還沒設定 AI（家長要在 Cloudflare 開 Workers AI 綁定，或加 Claude、Gemini 金鑰）。';
        if (!j.ok){
          var why = (j.tried || []).join('｜'); if (why) console.warn('AI tried:', why);
          if (/credit balance/i.test(why)) throw 'Claude 額度用完了，備用的 AI 也沒有回答，請家長儲值。';
          if (/neuron|quota|allocation|429/i.test(why)) throw '今天的免費 AI 額度可能用完了（每天早上 8 點重新計算）。';
          if (/timeout/i.test(why)) throw 'AI 太久沒有回應，等一下再試。';
          throw 'AI 這次沒有回答，等一下再試。' + (why ? '（原因：' + why.slice(0, 160) + '）' : '');
        }
        return j;
      });
  }
  function aiBy(j){   // 註明是哪個 AI 回答的；Claude 失敗改用備用時也寫出來，家長才知道要處理
    var m = j.model || '', t = (j.tried || []).join('｜');
    return (/^Claude/.test(m) ? '由 Claude 回答。' : m ? '由免費 AI（' + esc(m) + '）回答。' : '') +
      (/claude/i.test(t) ? (/credit balance/i.test(t) ? 'Claude 額度用完了，請家長儲值。' : 'Claude 這次沒有回答。') : '');
  }
  function dayCount(kind, max){   // 每台裝置每天的次數
    var dk = 'winner' + kind + ':' + new Date().toISOString().slice(0, 10), n = +(get(dk) || 0);
    return { over: n >= max, add: function(){ put(dk, String(n + 1)); } };
  }

  /* ---------- 上傳照片 ---------- */
  function photos(ws){
    var k = K('Photo', ws.dataset.k), box = ws.querySelector('.pimgs'), inp = ws.querySelector('input[type=file]');
    function list(){ try{ return JSON.parse(get(k) || '[]'); }catch(e){ return []; } }
    function draw(extra){
      var L = list().concat(extra || []);
      box.innerHTML = L.map(function(src, i){ return '<div class="pimg"><img src="' + src + '" alt="作答照片"><button type="button" data-i="' + i + '">✕ 刪除</button></div>'; }).join('') +
        (extra && extra.length ? '<div class="pnote">照片太大或空間不夠，沒有存起來（重新整理會不見）。</div>' : '');
    }
    inp.addEventListener('change', function(){
      var f = inp.files && inp.files[0]; inp.value = ''; if (!f) return;
      var rd = new FileReader();
      rd.onload = function(){
        var im = new Image();
        im.onload = function(){
          var s = Math.min(1, 1400 / Math.max(im.width, im.height)), cv = document.createElement('canvas');
          cv.width = Math.round(im.width * s); cv.height = Math.round(im.height * s);
          cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
          var url = cv.toDataURL('image/jpeg', 0.72), L = list(); L.push(url);
          if (put(k, JSON.stringify(L))) draw(); else draw([url]);
        };
        im.src = rd.result;
      };
      rd.readAsDataURL(f);
    });
    box.addEventListener('click', function(e){
      var b = e.target.closest('button[data-i]');
      if (b){ if (!confirm('刪除這張照片？')) return; var L = list(); L.splice(+b.dataset.i, 1); put(k, L.length ? JSON.stringify(L) : null); draw(); return; }
      var img = e.target.closest('img');
      if (img){ var z = document.createElement('div'); z.className = 'zoom'; z.innerHTML = '<img src="' + img.src + '" alt="">'; z.onclick = function(){ z.remove(); }; document.body.appendChild(z); }
    });
    ws._clear = function(){ put(k, null); draw(); };
    ws._draw = function(){ draw(); };
    draw();
  }
  document.querySelectorAll('.ws').forEach(photos);

  document.querySelectorAll('.clearall').forEach(function(b){
    b.addEventListener('click', function(){
      if (!confirm('清除這一頁所有題目的手寫和照片？清除後不能復原。')) return;
      var sec = b.closest('section');
      sec.querySelectorAll('.pad').forEach(function(p){ initPad(p); p._clear(); });
      sec.querySelectorAll('.ws').forEach(function(w){ w._clear(); });
    });
  });

  /* ---------- 錯題重新練習：送出成績、批改、訂正（照段考題庫規則：第一次計分，訂正到全對補 1 點） ---------- */
  var keyEl = document.getElementById('examKey');
  if (keyEl) redoInit(JSON.parse(keyEl.textContent));

  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function gcd(a, b){ a = Math.abs(a); b = Math.abs(b); while (b){ var t = a % b; a = b; b = t; } return a || 1; }
  function num(t){   // "6/5"、"-1"、"0.2" → "6/5"、"-1"、"1/5"；看不懂回 null
    var m = /^([+-]?\d+(?:\.\d+)?)(?:\/([+-]?\d+(?:\.\d+)?))?$/.exec(t);
    if (!m) return null;
    function fr(x){ var d = (x.split('.')[1] || '').length, p = Math.pow(10, d); return [Math.round(parseFloat(x) * p), p]; }
    var a = fr(m[1]), b = m[2] ? fr(m[2]) : [1, 1], n = a[0] * b[1], d = a[1] * b[0];
    if (!d) return null;
    if (d < 0){ n = -n; d = -d; }
    var g = gcd(n, d); n /= g; d /= g;
    return d === 1 ? String(n) : n + '/' + d;
  }
  // 根號答案（2026-12-22）：-1±√5、(5±√41)/2、-1±2√2/3 → 算成小數再比；√ 可打 r 或 sqrt，± 可打 +-
  function evalExpr(t){
    var i = 0;
    function peek(){ return t[i]; }
    function atom(){
      var c = peek();
      if (c === '(') { i++; var v = expr(); if (peek() !== ')') throw 0; i++; return v; }
      if (c === '√') { i++; var r = atom(); if (r < 0) throw 0; return Math.sqrt(r); }
      var m = /^\d+(?:\.\d+)?/.exec(t.slice(i)); if (!m) throw 0; i += m[0].length; return parseFloat(m[0]);
    }
    function unary(){ if (peek() === '-') { i++; return -unary(); } if (peek() === '+') { i++; return unary(); } return atom(); }
    function term(){
      var v = unary();
      for (;;){ var c = peek();
        if (c === '*') { i++; v *= unary(); }
        else if (c === '/') { i++; var d = unary(); if (!d) throw 0; v /= d; }
        else if (c === '√' || c === '(' || (c && /\d/.test(c))) { v *= atom(); }   // 2√2、3(…) 省略乘號
        else return v; }
    }
    function expr(){ var v = term(); for (;;){ var c = peek(); if (c === '+') { i++; v += term(); } else if (c === '-') { i++; v -= term(); } else return v; } }
    var v = expr(); if (i !== t.length) throw 0; return v;
  }
  function canonRoot(s){
    s = s.replace(/[a-z]\s*=/gi, ' ').replace(/\bor\b/gi, ',').replace(/sqrt|r/gi, '√').replace(/\+-|\+\/-/g, '±')
         .replace(/重根|或|和|及|答/g, ',').replace(/[（]/g, '(').replace(/[）]/g, ')').replace(/[×xX]/g, '*');
    var out = [], bad = false;
    s.split(/[,，、;；]+/).forEach(function(p){
      p = p.replace(/\s+/g, ''); if (!p) return;
      var alts = p.indexOf('±') >= 0 ? [p.replace('±', '+'), p.replace('±', '-')] : [p];
      alts.forEach(function(a){ try{ var v = evalExpr(a); if (!isFinite(v)) throw 0; var k = (Math.round(v * 1e6) / 1e6).toFixed(6); if (out.indexOf(k) < 0) out.push(k); }catch(e){ bad = true; } });
    });
    return bad ? '?' : 'R' + out.sort().join(',');
  }
  function canon(s, letter){
    s = String(s || '').normalize('NFKC').replace(/[−－–—]/g, '-').replace(/／/g, '/').trim();
    if (letter === 'T'){ return s.replace(/[\s,，、。．.]/g, ''); }
    if (letter){ var m = /[A-D]/i.exec(s.replace(/[()（）]/g, '')); return m ? m[0].toUpperCase() : (s ? '?' : ''); }
    if (/[√±]|sqrt|\+-|\dr\d|(^|[^o])r\d/i.test(s)) return canonRoot(s);
    s = s.replace(/[a-z]\s*=/gi, ' ').replace(/重根|或|和|及|\bor\b|\band\b|答/gi, ',').replace(/[()（）]/g, '')
         .replace(/大卡|卡|公克|克|分鐘|°C|℃|°|倍|度/g, '');
    var out = [], bad = false;
    s.split(/[,，、;；\s]+/).forEach(function(t){ if (!t) return; var v = num(t); if (v == null) bad = true; else if (out.indexOf(v) < 0) out.push(v); });
    if (bad) return '?';
    return out.sort().join(',');
  }
  // 正解的種類：選項字母、文字（T:甲|甲杯，可以有好幾個寫法）、數字
  function isLetter(v){ return /^[A-D]$/.test(v) ? true : (/^T:/.test(v) ? 'T' : false); }
  function same(val, v){
    var L = isLetter(v);
    if (L === 'T') return v.slice(2).split('|').some(function(a){ return canon(val, 'T') === canon(a, 'T'); });
    return canon(val, L) === canon(v, L);
  }

  function redoInit(KEY){
    var who = get('quizStudentName') || '';
    var SK = 'winnerRedo:' + PAGE + ':' + (who || 'guest');
    var S = (function(){ try{ return JSON.parse(get(SK) || 'null'); }catch(e){ return null; } })() || { phase: 'first', ans: {}, ok: {}, hist: {} };
    S.conf = S.conf || {};   // 已經按「批改我的算式」確認過的題
    S.one = S.one || {};     // 第一次的答案（計分只用這個）
    S.fixing = S.fixing || {};   // 按過「✏️ 訂正這一題」的題
    var qs = Array.prototype.slice.call(document.querySelectorAll('#redoQs .rq'));
    var btn = document.getElementById('submitBtn'), rbtn = document.getElementById('restartBtn'), msg = document.querySelector('#score .sc-msg');
    function save(){ put(SK, JSON.stringify(S)); }
    function inputs(q){ return Array.prototype.slice.call(q.querySelectorAll('.ansrow input')); }
    function total(){ return qs.reduce(function(a, q){ return a + KEY[q.dataset.id].parts.length; }, 0); }

    qs.forEach(function(q){
      var id = q.dataset.id;
      inputs(q).forEach(function(inp, i){
        if (S.ans[id] && S.ans[id][i] != null) inp.value = S.ans[id][i];
        inp.addEventListener('input', function(){ (S.ans[id] = S.ans[id] || [])[i] = inp.value; save(); });
      });
    });

    function vals(q){ return inputs(q).map(function(x){ return x.value; }); }
    function allOk(id){ return !!S.ok[id] && S.ok[id].every(Boolean); }
    function judged(id){ return S.phase !== 'first' || !!S.conf[id]; }
    function judge(q, V, prev){   // 對答案；prev＝之前已經對的格。錯的格記進 hist（第 1 筆是第一次，後面是訂正）
      var id = q.dataset.id, rec = [];
      S.ok[id] = KEY[id].parts.map(function(p, i){
        if ((prev && prev[i]) || same(V[i], p)) return true;
        rec.push({ v: V[i], m: trapMsg(id, i, V[i]) }); return false;
      });
      if (!prev) S.hist[id] = [];
      if (rec.length) (S.hist[id] = S.hist[id] || []).push(rec);
    }
    function confirmQ(q){ q._pend = false; var id = q.dataset.id, V = vals(q); S.ans[id] = V; S.one[id] = V.slice(); S.conf[id] = true; judge(q, V); }
    function clearWrong(q){ var id = q.dataset.id; inputs(q).forEach(function(x, i){ if (!S.ok[id][i]){ x.value = ''; S.ans[id][i] = ''; } }); }
    function refix(q){ q._pend = false; var id = q.dataset.id; judge(q, vals(q), S.ok[id]); clearWrong(q); if (S.phase === 'fix' && qs.every(function(x){ return allOk(x.dataset.id); })) S.phase = 'ready'; }
    qs.forEach(function(q){   // 2027-01-01 以前確認過的題：補上第一次的答案和對錯
      var id = q.dataset.id;
      if (S.phase === 'first' && S.conf[id] && !S.one[id]){ S.one[id] = (S.ans[id] || []).slice(); judge(q, S.one[id]); }
    });
    qs.forEach(function(q){
      var id = q.dataset.id;
      q._filled = function(){ return inputs(q).every(function(x){ return x.value.trim(); }); };
      q._slots = function(){ return inputs(q).map(function(x, i){ return { i: i, inp: x, label: x.parentNode.textContent.trim() }; }).filter(function(s){ return !s.inp.disabled && !s.inp.value.trim(); }); };
      q._fill = function(SL, A){   // AI 抄出來的答案填進空格；看不懂的不填。回傳是不是全部填好
        SL.forEach(function(s, n){
          var L = isLetter(KEY[id].parts[s.i]), v = String(A[n] == null ? '' : A[n]).replace(/[−－–]/g, '-').trim(), c = canon(v, L);
          if (s.inp.value.trim() || !c || c === '?' || /\?/.test(v)) return;
          s.inp.value = L === true ? c : L ? v : v.replace(/[a-z]\s*[=＝]\s*/gi, '').replace(/\s*(或|和|\bor\b)\s*/gi, ', ');
          s.inp.dispatchEvent(new Event('input', { bubbles: true }));
        });
        return q._filled();
      };
      q._right = function(){ return inputs(q).every(function(x, i){ return (S.ok[id] && S.ok[id][i]) || same(x.value, KEY[id].parts[i]); }); };
      q._ask = function(on){ q._pend = on; render(); };
      q._gradeLabel = function(){ return q._pend && q._filled() ? '✅ 答案沒錯，批改' : q._fixing() ? '🤖 批改我的訂正' : '🤖 批改我的算式'; };
      q._confirm = function(){ confirmQ(q); save(); render(); };
      q._judged = function(){ return judged(id); };
      q._fixing = function(){ return judged(id) && !allOk(id) && !!S.fixing[id]; };
      q._canFix = function(){ return judged(id) && !allOk(id) && !S.fixing[id]; };
      q._canRefix = function(){ return q._fixing() || (S.phase === 'fix' && !allOk(id) && q._filled()); };
      q._fix = function(){
        var pad = q.querySelector('.pad');
        if (!q._canFix() || !pad._archive((S.one[id] || (S.hist[id] && S.hist[id][0] || []).map(function(r){ return r.v; })).join('；'))) return;
        S.fixing[id] = true; clearWrong(q); save(); render();
        var x = inputs(q).filter(function(i){ return !i.disabled; })[0];
        if (x && !pad.classList.contains('full')) pad.scrollIntoView({ behavior: 'smooth', block: 'center' });
      };
      q._refix = function(){ refix(q); save(); render(); tick(); };
      q._submitLabel = function(){ return S.phase === 'first' ? (qs.every(function(x){ return S.conf[x.dataset.id]; }) ? '✅ 全部做完，計分' : '') : S.phase === 'ready' ? '📤 送出成績' : ''; };
      q._state = function(){
        if (!judged(id)) return '🔒 寫完按「🤖 批改我的算式」。最後答案可以不填，AI 會從算式讀出來請你確認；確認後計分用這個答案';
        var n = (S.hist[id] || []).length, left = qs.filter(function(x){ return !S.conf[x.dataset.id]; }).length, bad = qs.filter(function(x){ return judged(x.dataset.id) && !allOk(x.dataset.id); }).length;
        return (allOk(id) ? '<span class="g">✔ ' + (n ? '訂正完成！' : '這一題答對') + '</span>' :
            S.fixing[id] ? (n > 1 ? '<span class="r">✘ 第 ' + (n - 1) + ' 次訂正還是不對，再試一次。</span>' : '') + '<b>✏️ 訂正中</b>：重寫算式，再按「🤖 批改我的訂正」（最後答案可以不填）' :
            '<span class="r">✘ 這一題答錯</span>，按「✏️ 訂正這一題」換一張空白的重算') + '<br>' +
          (S.phase === 'first' ? (left ? '還有 ' + left + ' 題沒做' : '全部做完了，按「✅ 全部做完，計分」') + (bad ? '；' + bad + ' 題還沒訂正好' : '') :
            S.phase === 'fix' ? '還有 ' + bad + ' 題要訂正' : S.phase === 'ready' ? '全部訂正完了，按「📤 送出成績」才記點' : '');
      };
    });
    function trapMsg(id, i, val){
      var k = KEY[id], v = k.parts[i], L = isLetter(v), c = canon(val, L);
      if (c === '?') return L ? '請填 A、B、C、D 其中一個。' : '看不懂這個答案的寫法：只寫數字，兩個答案用逗號隔開，分數寫成 6/5，負號寫 -；根號打 √ 或 r（例如 -1±r5、(5+-r41)/2）。';
      for (var j = 0; j < k.traps.length; j++){ var t = k.traps[j]; if (t[0] === i && same(val, L === 'T' ? 'T:' + t[1] : t[1])) return t[2]; }
      return '答案不對。對照下面的正確算式，一步一步找出是哪一步和你寫的不一樣。';
    }
    function render(){
      var started = S.phase !== 'first';
      qs.forEach(function(q){
        var id = q.dataset.id, ok = S.ok[id], right = allOk(id), res = q.querySelector('.res'), mk = q.querySelector('.mk'), jud = judged(id), fx = q._fixing();
        q.classList.remove('ok', 'bad');
        q.querySelector('.chkbox').hidden = false; q.classList.toggle('opened', jud);
        q.querySelector('.chkbtn').textContent = q._gradeLabel();
        if (!jud){
          res.hidden = true; q.querySelector('.sol').hidden = true; q.querySelector('.ask').hidden = true; mk.textContent = '';
          inputs(q).forEach(function(x){ x.classList.remove('good', 'wrong'); x.disabled = false; }); return;
        }
        q.classList.add(right ? 'ok' : 'bad');
        var everWrong = (S.hist[id] || []).length > 0;
        mk.textContent = right ? (everWrong ? '✔ 訂正完成' : '✔ 答對') : fx ? '✏️ 訂正中' : '✘ 答錯，請訂正';
        inputs(q).forEach(function(x, i){ x.disabled = S.phase === 'done' || ok[i] || (!started && !fx); x.classList.toggle('good', ok[i]); x.classList.toggle('wrong', !ok[i]); });
        var h = '';
        (S.hist[id] || []).forEach(function(rec, n){
          rec.forEach(function(r){ h += '<div class="rw"><span class="x">✘ ' + (n === 0 ? '第一次' : '第 ' + n + ' 次訂正') + '寫：<s>' + esc(r.v) + '</s></span>' + esc(r.m) + '</div>'; });
        });
        if (right) h += '<div class="rg">✔ ' + (everWrong ? '訂正對了！' : '答對了！') + '</div>';
        res.innerHTML = h; res.hidden = !h;
        q.querySelector('.sol').hidden = false;
        q.querySelector('.ask').hidden = !(started && everWrong);
      });
      qs.forEach(function(q){ var p = q.querySelector('.pad'); if (q._lock) q._lock(); if (p._fixBtns) p._fixBtns(); });
      var T = total();
      // 2026-12-16（使用者要求全站和單字配對一樣）：「✅ 確認交卷」只批改（不記點）→ 訂正到全對 →「📤 送出成績」才記點（第一次的分數）＋有訂正補 1 點
      if (S.phase === 'first'){ msg.innerHTML = '共 ' + qs.length + ' 題、' + T + ' 格，已確認 ' + qs.filter(function(q){ return S.conf[q.dataset.id]; }).length + ' 題。每題寫完可以先按「🤖 批改我的算式」，答錯的按「✏️ 訂正這一題」馬上重算；全部做完再交卷計分（只算第一次的答案）。'; btn.textContent = '✅ 確認交卷'; btn.hidden = false; rbtn.hidden = true; }
      else {
        var f = S.first, pct = Math.round(f.right / f.total * 100);
        var base = '第一次成績：答對 <b>' + f.right + ' / ' + f.total + '</b> 格，<b class="big">' + pct + ' 分</b>' + (f.ms != null ? '　⏱ 作答時間 <b>' + timeText(f.ms) + '</b>' : '');
        if (S.phase === 'fix'){
          var left = qs.filter(function(q){ return !S.ok[q.dataset.id].every(Boolean); }).length;
          msg.innerHTML = base + '<br><span class="r">還有 ' + left + ' 題要訂正</span>：按「✏️ 訂正這一題」重算，寫完按「🤖 批改我的訂正」；或直接在答案格重新寫，再按「送出訂正」。全部訂正完按「📤 送出成績」才記點數（再補送 1 點）。';
          btn.textContent = '📤 送出訂正'; btn.hidden = false; rbtn.hidden = true;
        } else if (S.phase === 'ready'){
          msg.innerHTML = base + '<br><span class="g">' + (f.right < f.total ? '🎉 全部訂正完成！' : '🎉 全部答對！') + '</span>按「📤 送出成績」才會記點數' + (f.right < f.total ? '（再補送 1 點）' : '') + '；送出前不要離開這一頁。';
          btn.textContent = '📤 送出成績'; btn.hidden = false; rbtn.hidden = true;
        } else {
          msg.innerHTML = base + (f.right < f.total ? '<br><span class="g">🎉 全部訂正完成！補送 1 點。</span>' : '<br><span class="g">🎉 全部答對！</span>');
          btn.hidden = true; rbtn.hidden = false;
        }
      }
    }
    btn.addEventListener('click', function(){
      if (S.phase === 'ready'){   // 送出成績：第一次的分數記點；有訂正再補送 1 點
        var F = S.first;
        if (window.Points && who) Points.earn({ name: who, label: window.EXAM_LABEL, mode: '贏家重新練習', correct: F.right, total: F.total,
          wrong: [F.ms != null ? '⏱ ' + timeText(F.ms) : '', (F.wrong || []).join('、')].filter(Boolean).join('｜') });   // 首頁每日紀錄會把「⏱ …｜」拆開顯示成作答時間
        if (F.right < F.total && window.Points && who) setTimeout(function(){ Points.earn({ name: who, label: window.EXAM_LABEL, mode: '訂正完成', correct: 1, total: 1, kind: 'fix-bonus' }); }, 2500);
        S.phase = 'done'; save(); render();
        document.getElementById('score').scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      var was = S.phase, todo = qs.filter(function(q){ return was === 'first' ? !S.conf[q.dataset.id] : !allOk(q.dataset.id); });
      var empty = todo.filter(function(q){ return inputs(q).some(function(x){ return !x.disabled && !x.value.trim(); }); });
      if (empty.length){ alert('還有答案格沒寫：' + empty.map(function(q){ return q.querySelector('.no').textContent; }).join('、')); empty[0].scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
      if (was === 'first'){
        if (run) addTime();
        run = false;
        todo.forEach(confirmQ);
        var R = 0, wrongList = [];
        qs.forEach(function(q){   // 分數只看第一次的答案；已經先訂正好的題不用再做
          var id = q.dataset.id, g = KEY[id].parts.map(function(p, i){ return same(S.one[id][i], p); });
          R += g.filter(Boolean).length; if (!g.every(Boolean)) wrongList.push(q.querySelector('.no').textContent);
          if (!S.fixing[id]) clearWrong(q);
        });
        S.first = { right: R, total: total(), at: Date.now(), wrong: wrongList, ms: S.ms || 0 };
        S.phase = qs.every(function(q){ return allOk(q.dataset.id); }) ? 'ready' : 'fix';
      } else todo.forEach(refix);
      save(); render(); tick();
      document.getElementById('score').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    rbtn.addEventListener('click', function(){
      if (!confirm('清除這次的成績和答案，重新作答？（點數只算第一次）')) return;
      S = { phase: 'first', ans: {}, ok: {}, hist: {}, conf: {}, one: {}, fixing: {}, ms: 0 }; save();
      qs.forEach(function(q){ inputs(q).forEach(function(x){ x.value = ''; x.classList.remove('good', 'wrong'); }); });
      render();
    });
    window.addEventListener('beforeunload', function(e){ if (S.phase === 'fix' || S.phase === 'ready'){ e.preventDefault(); e.returnValue = ''; } });

    /* ---------- ⏱ 測驗計時（2026-12-26 使用者要求，規則同段考題庫 exam-bank/sync.js） ----------
       第一次打開「錯題重新練習」分頁（已登入）開始計時，第一次「確認交卷」成功才停；看已經批改的題、訂正時暫停（2027-01-01）。
       離開頁面暫停，已經寫了答案或算式的話下次接著算（存在 S.ms）；休眠超過 30 分鐘的空檔不算。 */
    var clk = document.createElement('div'), run = false, lastT = 0, savedT = 0, redoSec = document.getElementById('redo');
    clk.className = 'exam-clock'; clk.hidden = true; clk.setAttribute('role', 'timer'); clk.setAttribute('aria-label', '測驗時間');
    document.body.appendChild(clk);
    var began = Object.keys(S.ans).some(function(id){ return (S.ans[id] || []).some(function(v){ return v && v.trim(); }); }) ||
      [].some.call(redoSec.querySelectorAll('.ws'), function(w){ return get(K('Pad', w.dataset.k)) || get(K('Photo', w.dataset.k)); });
    if (S.phase === 'first' && !began) S.ms = 0;
    function p2(n){ return (n < 10 ? '0' : '') + n; }
    function timeText(ms){
      var s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60);
      return (h ? h + ' 小時 ' : '') + (h || m ? m + ' 分 ' : '') + (s % 60) + ' 秒';
    }
    var cur = null;   // 正在做哪一題：全螢幕那一題，不然就是最後碰過的那一題
    ['pointerdown', 'focusin'].forEach(function(n){ document.addEventListener(n, function(e){ var q = e.target.closest && e.target.closest('#redoQs .rq'); if (q){ if (run) addTime(); cur = q; } }, true); });
    function paused(){ var f = document.querySelector('.pad.full'), q = f ? f.closest('.rq') : cur; return S.phase === 'first' && !!q && !!S.conf[q.dataset.id]; }
    function addTime(){ var now = Date.now(), d = now - lastT; if (paused()){ lastT = now; return; } if (d > 0 && d < 1800000) S.ms = (S.ms || 0) + d; lastT = now; }
    function placeClock(){   // 固定在右上角：避開上面的分頁列；手寫區全螢幕時移到工具列下面（真的全螢幕只看得到手寫區裡面的東西）
      var full = document.querySelector('.pad.full'), host = full || document.body, bar = full ? full.querySelector('.bar') : document.querySelector('.tabs');
      if (clk.parentNode !== host) host.appendChild(clk);
      if (full && full.classList.contains('tutor')){ clk.style.top = '10px'; return; }
      var r = bar.getBoundingClientRect();
      clk.style.top = (full || r.top <= 1 ? Math.max(full ? 0 : 54, r.bottom + 6) : 54) + 'px';
    }
    function tick(){
      if (S.phase !== 'first') run = false;
      else if (!run && !redoSec.hidden && !document.querySelector('.pts-gate')){ run = true; lastT = Date.now(); }
      if (run){ addTime(); if (Date.now() - savedT > 5000){ savedT = Date.now(); save(); } }
      var ms = S.phase === 'first' ? S.ms || 0 : S.first && S.first.ms;
      clk.hidden = S.phase === 'first' ? !run && redoSec.hidden : ms == null;   // 還沒打開重新練習、或計時功能之前的舊成績，不顯示
      if (clk.hidden) return;
      var s = Math.floor(ms / 1000), h = Math.floor(s / 3600);
      clk.classList.toggle('stop', S.phase !== 'first');
      clk.textContent = (S.phase !== 'first' ? '✅ 用時 ' : paused() ? '⏸ ' : '⏱ ') + (h ? h + ':' : '') + p2(Math.floor(s % 3600 / 60)) + ':' + p2(s % 60);
      placeClock();
    }
    setInterval(tick, 500);
    window.addEventListener('scroll', placeClock, { passive: true }); window.addEventListener('resize', placeClock);
    window.addEventListener('pagehide', function(){ if (run && S.phase === 'first'){ addTime(); save(); } });

    /* 問 AI */
    qs.forEach(function(q){
      var box = q.querySelector('.ask'), out = box.querySelector('.ask-a'), info = JSON.parse(q.querySelector('.qtext').textContent);
      function prompt(){
        var id = q.dataset.id, mine = (S.hist[id] || []).map(function(rec){ return rec.map(function(r){ return r.v; }).join('；'); }).join(' → ');
        var ques = box.querySelector('.ask-q').value.trim() || '我哪裡算錯了？', steps = box.querySelector('.ask-w').value.trim();
        return '你是台灣的國中數學老師，請用繁體中文、國二學生聽得懂的方式回答，不要太長。\n' +
          '題目：' + info.q + '\n正確答案：' + info.ans + '\n正確算式：' + info.work.join('；') + '\n' +
          (mine ? '我寫的答案：' + mine + '\n' : '') + (steps ? '我的算式：' + steps + '\n' : '') +
          '我的問題：' + ques + '\n請先指出我錯在哪一步，再一步一步說明正確做法。';
      }
      box.querySelector('.ask-b').addEventListener('click', function(e){
        var b = e.target.closest('button'); if (!b) return;
        var p = prompt();
        if (b.dataset.ai === 'gpt'){ window.open('https://chatgpt.com/?q=' + encodeURIComponent(p), '_blank', 'noopener'); return; }
        if (b.dataset.ai === 'gemini'){
          try{ navigator.clipboard.writeText(p); }catch(err){}
          window.open('https://gemini.google.com/app', '_blank', 'noopener');
          out.hidden = false; out.innerHTML = '✨ 已經把問題複製好了：在 Gemini 的輸入框<b>貼上</b>（手機長按→貼上）再送出。<details><summary>複製的內容</summary><pre>' + esc(p) + '</pre></details>';
          return;
        }
        var dk = 'winnerAsk:' + new Date().toISOString().slice(0, 10), n = +(get(dk) || 0);
        if (n >= 30){ out.hidden = false; out.textContent = '今天在這台裝置已經問了 30 次，明天再問，或改用 ChatGPT／Gemini。'; return; }
        out.hidden = false; out.textContent = '🤖 AI 想一下…';
        fetch('/api/ask-math', { method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ prompt: p }) })
          .then(function(r){ return r.ok ? r.json() : Promise.reject(r.status); })
          .then(function(j){
            if (!j.aiReady) throw 'off';
            if (!j.answer) throw 'empty';
            put(dk, String(n + 1));
            out.innerHTML = '<div class="lb">🤖 AI 老師</div>' + esc(j.answer).replace(/\n/g, '<br>') + '<div class="legend">AI 也可能算錯，和上面的正確算式對照著看。</div>';
          })
          .catch(function(){ out.innerHTML = '本站 AI 現在用不了（要在 bmlearn 網站登入，而且網站要先設定好 AI）。可以改按「💬 到 ChatGPT 問」或「✨ 到 Gemini 問」。'; });
      });
    });
    render();
  }

  /* 附件：原始試卷照片，點一下放大看（滾輪／拖曳捲動，＋－ 縮放，Esc 關閉） */
  (function(){
    var L = [].slice.call(document.querySelectorAll('#orig .orig-l a')); if (!L.length) return;
    var ov = null, i = 0, z = 1;
    function miss(a){ if (a.classList.contains('miss')) return; a.classList.add('miss'); a.querySelector('span').textContent += '：照片讀不到'; }
    L.forEach(function(a, n){
      var im = a.querySelector('img');
      im.addEventListener('error', function(){ miss(a); });
      if (im.complete && im.src && !im.naturalWidth && im.loading !== 'lazy') miss(a);
      a.addEventListener('click', function(e){ if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); if (!a.classList.contains('miss')) open(n); });
    });
    function size(keep){
      var v = ov.querySelector('.ov-v'), im = v.querySelector('img'); if (!im.naturalWidth) return;
      var cx = (v.scrollLeft + v.clientWidth / 2) / (v.scrollWidth || 1), cy = (v.scrollTop + v.clientHeight / 2) / (v.scrollHeight || 1);
      im.style.width = Math.round(Math.min(v.clientWidth, v.clientHeight * im.naturalWidth / im.naturalHeight) * z) + 'px';
      ov.querySelector('[data-o="out"]').disabled = z <= 1; ov.querySelector('[data-o="in"]').disabled = z >= 5;
      if (keep){ v.scrollLeft = cx * v.scrollWidth - v.clientWidth / 2; v.scrollTop = cy * v.scrollHeight - v.clientHeight / 2; }
      else v.scrollLeft = v.scrollTop = 0;
    }
    function load(){
      z = 1;
      ov.querySelector('b').textContent = '📎 原始試卷 ' + L[i].querySelector('span').textContent + '（' + (i + 1) + ' / ' + L.length + '）';
      ov.querySelector('[data-o="prev"]').disabled = i === 0; ov.querySelector('[data-o="next"]').disabled = i === L.length - 1;
      ov.querySelector('.ov-v img').src = L[i].href;
    }
    function act(o){
      if (o === 'x') return close();
      if (o === 'prev' && i > 0){ i--; load(); }
      if (o === 'next' && i < L.length - 1){ i++; load(); }
      if (o === 'in' && z < 5){ z = Math.min(5, z * 1.4); size(true); }
      if (o === 'out' && z > 1){ z = Math.max(1, z / 1.4); size(true); }
    }
    function key(e){ var k = { Escape: 'x', ArrowLeft: 'prev', ArrowRight: 'next', '+': 'in', '=': 'in', '-': 'out' }[e.key]; if (k){ e.preventDefault(); act(k); } }
    function onsize(){ size(true); }
    function open(n){
      i = n; ov = document.createElement('div'); ov.className = 'ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', '原始試卷照片');
      ov.innerHTML = '<div class="ov-bar"><b></b><button type="button" data-o="prev">← 上一張</button><button type="button" data-o="next">下一張 →</button><button type="button" data-o="out">－ 縮小</button><button type="button" data-o="in">＋ 放大</button><button type="button" class="ov-x" data-o="x">✕ 關閉</button></div><div class="ov-v"><img alt="原始試卷照片"></div>';
      document.body.appendChild(ov); document.body.style.overflow = 'hidden';
      ov.querySelector('img').addEventListener('load', function(){ size(false); });
      ov.addEventListener('click', function(e){ var b = e.target.closest('[data-o]'); if (b) act(b.dataset.o); });
      document.addEventListener('keydown', key); window.addEventListener('resize', onsize);
      load(); ov.querySelector('.ov-x').focus();
    }
    function close(){ if (!ov) return; ov.remove(); ov = null; document.body.style.overflow = ''; document.removeEventListener('keydown', key); window.removeEventListener('resize', onsize); L[i].focus(); }
  })();

  show((location.hash || '#paper').slice(1), true);
})();
