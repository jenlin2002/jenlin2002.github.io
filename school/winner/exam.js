/* 贏家習作練習・試題卷：分頁、手寫區、上傳照片、看答案（2026-12-13）
   手寫和照片存在這台裝置 localStorage：winnerPad:<頁面>:<題>、winnerPhoto:<頁面>:<題>（照片陣列）。 */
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
    if (b < 0) return c;
    t = Math.max(0, t - 30); b = Math.min(h, b + 30); l = Math.max(0, l - 30); r = Math.min(w, r + 30);
    var o = document.createElement('canvas'); o.width = r - l; o.height = b - t;
    o.getContext('2d').drawImage(c, l, t, r - l, b - t, 0, 0, r - l, b - t);
    return o;
  }
  function workImage(q){
    var ws = q.querySelector('.ws'), c = q.querySelector('.pad canvas'), src = null;
    if (c && get(K('Pad', ws.dataset.k))) src = crop(c);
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
    var q = b.closest('.q'), out = q.querySelector('.chk-out'), info = JSON.parse(q.querySelector('.qtext').textContent);
    var dk = 'winnerChk:' + new Date().toISOString().slice(0, 10), n = +(get(dk) || 0);
    out.hidden = false;
    if (n >= 20){ out.textContent = '今天在這台裝置已經請 AI 看了 20 次，明天再試。'; return; }
    workImage(q).then(function(img){
      if (!img){ out.textContent = '還沒有算式可以看：先在手寫區寫算式，或上傳一張照片。'; return; }
      var mine = [].map.call(q.querySelectorAll('.res s'), function(s){ return s.textContent; })
        .concat([].map.call(q.querySelectorAll('.ansrow input'), function(i){ return i.value; }).filter(Boolean)).join('；');
      b.disabled = true; out.textContent = '🤖 AI 正在看你的算式…（大約 10～20 秒）';
      fetch('/api/check-work', { method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'same-origin',
        body: JSON.stringify({ image: img, q: info.q, ans: info.ans, work: info.work, mine: mine }) })
        .then(function(r){ return r.json().catch(function(){ return { ok: false }; }).then(function(j){ j.status = r.status; return j; }); })
        .then(function(j){
          if (j.status === 401) throw '要在 bmlearn 網站登入才能用。';
          if (j.aiReady === false) throw '家長還沒開啟 Workers AI。';
          if (!j.ok || !j.answer) throw 'AI 這次沒有回答，等一下再試。';
          put(dk, String(n + 1));
          out.innerHTML = '<div class="lb">🤖 AI 批改我的算式</div>' + esc(j.answer).replace(/\n/g, '<br>') +
            '<div class="legend">AI 看手寫字可能看錯，請和上面的正確算式對照；看不懂可以再用「問 AI」。</div>';
        })
        .catch(function(m){ out.textContent = '本站 AI 現在用不了：' + (typeof m === 'string' ? m : '連不上（在本機測試時不會有 AI）。') + ' 也可以把手寫區截圖，用「到 Gemini 問」或「到 ChatGPT 問」貼上圖片。'; })
        .then(function(){ b.disabled = false; });
    });
  });

  /* ---------- 手寫區 ---------- */
  // 手寫區寬 1000、高預設 640（可按「加長」每次 +480，最多 4800）；外框固定高度，右邊有可以拖的捲動條；右上角全螢幕。
  var W = 1000, H0 = 640, HMAX = 4800, STEP = 480;
  function initPad(el){
    if (el.dataset.ready) return; el.dataset.ready = '1';
    var wk = el.closest('.ws').dataset.k, k = K('Pad', wk), hk = K('PadH', wk), H = Math.min(HMAX, Math.max(H0, +get(hk) || H0));
    el.innerHTML = '<div class="bar"><button type="button" data-t="pen" class="on">✏️ 黑筆</button><button type="button" data-t="red">🖍 紅筆</button>' +
      '<button type="button" data-t="eraser">🧽 橡皮擦</button><button type="button" data-a="undo">↩ 復原</button><button type="button" data-a="clear">🗑 清除</button>' +
      '<button type="button" data-a="longer">➕ 加長</button><button type="button" data-a="full" class="fullbtn">⛶ 全螢幕</button></div>' +
      '<div class="pad-area"><div class="pad-scroll"><canvas width="' + W + '" height="' + H + '"></canvas></div>' +
      '<div class="vbar" title="上下拉動"><div class="vthumb"></div></div></div>' +
      '<div class="hint">空白手寫區：用手指、觸控筆或滑鼠寫算式，會自動存在這台裝置。寫不下按「➕ 加長」，用右邊的拉桿上下移動。</div>';
    var c = el.querySelector('canvas'), ctx = c.getContext('2d'), tool = 'pen', down = false, last = null, hist = [];
    var sc = el.querySelector('.pad-scroll'), vb = el.querySelector('.vbar'), th = el.querySelector('.vthumb'), fb = el.querySelector('.fullbtn');
    c.style.aspectRatio = W + '/' + H;
    var saved = get(k);
    if (saved){ var im = new Image(); im.onload = function(){ ctx.drawImage(im, 0, 0); }; im.src = saved; }
    function setH(h){   // 改高度，保留已經寫的內容
      if (h === H) return;
      var keep = ctx.getImageData(0, 0, W, Math.min(H, h));
      H = h; c.height = H; c.style.aspectRatio = W + '/' + H; ctx.putImageData(keep, 0, 0);
      hist = []; put(hk, H === H0 ? null : String(H)); requestAnimationFrame(upd);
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
      el.classList.toggle('full', on); document.body.classList.toggle('padfull', on);
      fb.textContent = on ? '🗗 縮小' : '⛶ 全螢幕';
      requestAnimationFrame(function(){
        if (on && sc.clientWidth){   // 全螢幕時寫字區至少填滿整個畫面（手機直拿時特別需要）
          var need = Math.ceil(sc.clientHeight * W / sc.clientWidth);
          if (need > H){ setH(Math.min(HMAX, need)); save(); }
        }
        upd();
      });
    }
    fb.addEventListener('click', function(){
      var on = !el.classList.contains('full');
      setFull(on);
      try{
        if (on && el.requestFullscreen) el.requestFullscreen().catch(function(){});
        else if (on && el.webkitRequestFullscreen) el.webkitRequestFullscreen();
        else if (!on && (document.fullscreenElement || document.webkitFullscreenElement)) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      }catch(err){}
    });
    function fsChange(){ if (!(document.fullscreenElement || document.webkitFullscreenElement) && el.classList.contains('full') && el._wasFs) setFull(false); el._wasFs = !!(document.fullscreenElement || document.webkitFullscreenElement); }
    document.addEventListener('fullscreenchange', fsChange); document.addEventListener('webkitfullscreenchange', fsChange);
    document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && el.classList.contains('full')) setFull(false); });
    requestAnimationFrame(upd);
    function pt(e){ var r = c.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; }
    function style(){
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over';
      ctx.strokeStyle = tool === 'red' ? '#C8372D' : '#1E2A24';
      ctx.lineWidth = tool === 'eraser' ? 28 : 3.2;
    }
    c.addEventListener('pointerdown', function(e){
      e.preventDefault(); down = true; c.setPointerCapture(e.pointerId);
      hist.push(ctx.getImageData(0, 0, W, H)); if (hist.length > 20) hist.shift();
      style(); last = pt(e); ctx.beginPath(); ctx.arc(last.x, last.y, ctx.lineWidth / 2, 0, 7);
      ctx.fillStyle = ctx.strokeStyle; if (tool !== 'eraser') ctx.fill();
    });
    c.addEventListener('pointermove', function(e){
      if (!down) return; e.preventDefault();
      var p = pt(e); ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke(); last = p;
    });
    function up(){ if (!down) return; down = false; save(); }
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    function blank(){ var d = ctx.getImageData(0, 0, W, H).data; for (var i = 3; i < d.length; i += 4) if (d[i]) return false; return true; }
    function save(){ if (!put(k, blank() ? null : c.toDataURL('image/png'))) alert('這台裝置的儲存空間滿了，手寫沒有存起來。可以先清除舊的手寫或照片。'); }
    el.querySelector('.bar').addEventListener('click', function(e){
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.t){ tool = b.dataset.t; el.querySelectorAll('[data-t]').forEach(function(x){ x.classList.toggle('on', x === b); }); }
      else if (b.dataset.a === 'undo'){ if (hist.length){ ctx.putImageData(hist.pop(), 0, 0); save(); } }
      else if (b.dataset.a === 'clear'){ if (!blank() && confirm('清除這一題的手寫？')){ hist.push(ctx.getImageData(0, 0, W, H)); ctx.clearRect(0, 0, W, H); save(); } }
      else if (b.dataset.a === 'longer'){
        if (H >= HMAX){ alert('已經是最長了。'); return; }
        var top = sc.scrollTop; setH(Math.min(HMAX, H + STEP)); save();
        requestAnimationFrame(function(){ sc.scrollTop = top + sc.clientHeight * 0.6; upd(); });
      }
    });
    el._clear = function(){ ctx.clearRect(0, 0, W, H); setH(H0); hist = []; put(k, null); };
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
  function canon(s, letter){
    s = String(s || '').normalize('NFKC').replace(/[−－–—]/g, '-').replace(/／/g, '/').trim();
    if (letter === 'T'){ return s.replace(/[\s,，、。．.]/g, ''); }
    if (letter){ var m = /[A-D]/i.exec(s.replace(/[()（）]/g, '')); return m ? m[0].toUpperCase() : (s ? '?' : ''); }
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

    function grade(q){
      var id = q.dataset.id, k = KEY[id];
      return inputs(q).map(function(inp, i){ return same(inp.value, k.parts[i]); });
    }
    function trapMsg(id, i, val){
      var k = KEY[id], v = k.parts[i], L = isLetter(v), c = canon(val, L);
      if (c === '?') return L ? '請填 A、B、C、D 其中一個。' : '看不懂這個答案的寫法：只寫數字，兩個答案用逗號隔開，分數寫成 6/5，負號寫 -。';
      for (var j = 0; j < k.traps.length; j++){ var t = k.traps[j]; if (t[0] === i && same(val, L === 'T' ? 'T:' + t[1] : t[1])) return t[2]; }
      return '答案不對。對照下面的正確算式，一步一步找出是哪一步和你寫的不一樣。';
    }
    function render(){
      var started = S.phase !== 'first';
      qs.forEach(function(q){
        var id = q.dataset.id, ok = S.ok[id], allOk = ok && ok.every(Boolean), res = q.querySelector('.res'), mk = q.querySelector('.mk');
        q.classList.remove('ok', 'bad');
        q.querySelector('.chkbox').hidden = !started;   // 送出成績後才能請 AI 批改算式
        if (!started){ res.hidden = true; q.querySelector('.sol').hidden = true; q.querySelector('.ask').hidden = true; mk.textContent = ''; inputs(q).forEach(function(x){ x.disabled = false; }); return; }
        q.classList.add(allOk ? 'ok' : 'bad');
        var everWrong = (S.hist[id] || []).length > 0;
        mk.textContent = allOk ? (everWrong ? '✔ 訂正完成' : '✔ 答對') : '✘ 答錯，請訂正';
        inputs(q).forEach(function(x, i){ x.disabled = S.phase === 'done' || ok[i]; x.classList.toggle('good', ok[i]); x.classList.toggle('wrong', !ok[i]); });
        var h = '';
        (S.hist[id] || []).forEach(function(rec, n){
          rec.forEach(function(r){ h += '<div class="rw"><span class="x">✘ ' + (n === 0 ? '第一次' : '第 ' + n + ' 次訂正') + '寫：<s>' + esc(r.v) + '</s></span>' + esc(r.m) + '</div>'; });
        });
        if (allOk) h += '<div class="rg">✔ ' + (everWrong ? '訂正對了！' : '答對了！') + '</div>';
        res.innerHTML = h; res.hidden = !h;
        q.querySelector('.sol').hidden = false;
        q.querySelector('.ask').hidden = !everWrong;
      });
      var T = total();
      if (S.phase === 'first'){ msg.innerHTML = '共 ' + qs.length + ' 題、' + T + ' 格。全部寫完再送出。'; btn.textContent = '📤 送出成績'; btn.hidden = false; rbtn.hidden = true; }
      else {
        var f = S.first, pct = Math.round(f.right / f.total * 100);
        var base = '第一次成績：答對 <b>' + f.right + ' / ' + f.total + '</b> 格，<b class="big">' + pct + ' 分</b>';
        if (S.phase === 'fix'){
          var left = qs.filter(function(q){ return !S.ok[q.dataset.id].every(Boolean); }).length;
          msg.innerHTML = base + '<br><span class="r">還有 ' + left + ' 題要訂正</span>：看紅色的提示和正確算式，在答案格重新寫，再按「送出訂正」。全部訂正完補送 1 點。';
          btn.textContent = '📤 送出訂正'; btn.hidden = false; rbtn.hidden = true;
        } else {
          msg.innerHTML = base + (f.right < f.total ? '<br><span class="g">🎉 全部訂正完成！補送 1 點。</span>' : '<br><span class="g">🎉 全部答對！</span>');
          btn.hidden = true; rbtn.hidden = false;
        }
      }
    }
    btn.addEventListener('click', function(){
      var todo = qs.filter(function(q){ return S.phase === 'first' || !S.ok[q.dataset.id].every(Boolean); });
      var empty = todo.filter(function(q){ return inputs(q).some(function(x, i){ return !x.disabled && !x.value.trim(); }); });
      if (empty.length){ alert('還有答案格沒寫：' + empty.map(function(q){ return q.querySelector('.no').textContent; }).join('、')); empty[0].scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
      var wrongList = [];
      todo.forEach(function(q){
        var id = q.dataset.id, g = grade(q), prev = S.ok[id], rec = [];
        if (prev) g = g.map(function(x, i){ return prev[i] || x; });
        inputs(q).forEach(function(inp, i){ if (!g[i] && !(prev && prev[i])){ rec.push({ v: inp.value, m: trapMsg(id, i, inp.value) }); } });
        if (rec.length){ (S.hist[id] = S.hist[id] || []).push(rec); wrongList.push(q.querySelector('.no').textContent); }
        S.ok[id] = g;
        if (!g.every(Boolean)) inputs(q).forEach(function(inp, i){ if (!g[i]){ inp.value = ''; S.ans[id][i] = ''; } });
      });
      var allDone = qs.every(function(q){ return S.ok[q.dataset.id].every(Boolean); });
      if (S.phase === 'first'){
        var T = total(), R = qs.reduce(function(a, q){ return a + S.ok[q.dataset.id].filter(Boolean).length; }, 0);
        S.first = { right: R, total: T, at: Date.now() };
        if (window.Points && who) Points.earn({ name: who, label: window.EXAM_LABEL, mode: '贏家重新練習', correct: R, total: T, wrong: wrongList.join('、') });
        S.phase = allDone ? 'done' : 'fix';
      } else if (allDone){
        S.phase = 'done';
        if (window.Points && who) Points.earn({ name: who, label: window.EXAM_LABEL, mode: '訂正完成', correct: 1, total: 1, kind: 'fix-bonus' });
      }
      save(); render();
      document.getElementById('score').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    rbtn.addEventListener('click', function(){
      if (!confirm('清除這次的成績和答案，重新作答？（點數只算第一次）')) return;
      S = { phase: 'first', ans: {}, ok: {}, hist: {} }; save();
      qs.forEach(function(q){ inputs(q).forEach(function(x){ x.value = ''; x.classList.remove('good', 'wrong'); }); });
      render();
    });
    window.addEventListener('beforeunload', function(e){ if (S.phase === 'fix'){ e.preventDefault(); e.returnValue = ''; } });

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
          .catch(function(){ out.innerHTML = '本站 AI 現在用不了（要在 bmlearn 網站登入，而且家長要先開啟 Workers AI）。可以改按「💬 到 ChatGPT 問」或「✨ 到 Gemini 問」。'; });
      });
    });
    render();
  }

  show((location.hash || '#paper').slice(1), true);
})();
