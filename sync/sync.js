/* 成長學習館：跨裝置同步（2026-12-16，單字小森林）
 * 把這台裝置的「單字答對／答錯紀錄」（vocabWords:<登入者>，國中2000字、WORD UP 測驗與單字卡共用）和
 * 「單字小森林進度」（forest:<登入者>）送到存摺試算表「個人資料」分頁合併（Code.gs action kvsync），再把合併後的結果存回來。
 * 合併規則：同一個字只要有一台裝置答對就是答對（'m'）；森林玩過次數取最大，小雞依代碼合併。
 * 什麼時候同步：打開頁面 1.5 秒後、離開或切走頁面時、單字小森林頁打開時（KVSync.sync()）。
 * 只送上次同步後改過的字（每次最多 150 個字一批），因為點數後端用 GET 網址傳資料，網址不能太長。
 * 沒登入、沒有登入憑證、後端還沒更新時安靜略過（照舊只存在這台裝置）。
 * 載入：dict.js 會自動載入（全站頁面都有 dict.js）；單字小森林頁直接載入。 */
(function () {
  if (window.KVSync) return;
  var CHUNK = 150, running = null, TODAY = new Date().toISOString().slice(0, 10);
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function readJ(k, d) { try { var o = JSON.parse(get(k) || ''); return o && typeof o === 'object' ? o : d; } catch (e) { return d; } }
  function who() {
    try { if (window.Points && Points.who) { var n = Points.who(); if (n) return n; } } catch (e) {}
    var n2 = String(get('quizStudentName') || '').trim();
    return (!n2 || /^訪客/.test(n2)) ? '' : n2.toUpperCase();
  }
  function tokenOf(n) {
    try { if (window.Points && Points.tokenOf) return Points.tokenOf(n) || ''; } catch (e) {}
    return readJ('quizPointsTokens', {})[n] || '';
  }
  function needPoints() {
    return new Promise(function (ok) {
      if (window.Points) return ok();
      var old = document.querySelector('script[src*="points.js"]');
      if (old) { var t = setInterval(function () { if (window.Points) { clearInterval(t); ok(); } }, 200); setTimeout(function () { clearInterval(t); ok(); }, 6000); return; }
      var s = document.createElement('script'); s.src = '/points.js?v=20261122a'; s.onload = s.onerror = function () { ok(); };
      (document.head || document.documentElement).appendChild(s);
    });
  }
  // 和 Code.gs kvMerge_ 同樣的規則（同步途中這台又有新紀錄時，本機也要合併）
  function mergeWords(a, b) {
    var out = {};
    [a, b].forEach(function (o) { Object.keys(o || {}).forEach(function (w) { var v = o[w]; if ((v === 'm' || v === 'w') && out[w] !== 'm') out[w] = v; }); });
    return out;
  }
  function mergeForest(a, b) {
    var f = { played: {}, chicks: [] }, seen = {};
    [a, b].forEach(function (o) {
      o = o || {};
      Object.keys(o.played || {}).forEach(function (u) { var n = Number(o.played[u]) || 0; if (n > (f.played[u] || 0)) f.played[u] = n; });
      (o.chicks || []).forEach(function (c) { if (!c) return; var id = String(c.id || (c.u + '|' + c.w + '|' + c.d)); if (seen[id]) return; seen[id] = 1; c.id = id; f.chicks.push(c); });
    });
    return f;
  }
  function changed(name) {
    var vw = readJ('vocabWords:' + name, {}), sent = readJ('kvSent:' + name, {}), diff = {};
    Object.keys(vw).forEach(function (w) { if (sent[w] !== vw[w]) diff[w] = vw[w]; });
    return diff;
  }
  var lastAt = 0;
  function sync(force) {
    var name = who();
    if (!name || !tokenOf(name) || get('kvOldBackend') === TODAY) return Promise.resolve(false);
    if (running) return running;
    if (!force && Date.now() - lastAt < 5000) return Promise.resolve(false);
    running = needPoints().then(function () {
      if (!window.Points || !Points.call) return false;
      var diff = changed(name), keys = Object.keys(diff), batches = [];
      for (var i = 0; i < keys.length; i += CHUNK) {
        var part = {}; keys.slice(i, i + CHUNK).forEach(function (w) { part[w] = diff[w]; }); batches.push(part);
      }
      if (!batches.length) batches.push(null);
      var result = null;
      return batches.reduce(function (pr, part, k) {
        return pr.then(function (stop) {
          if (stop) return true;
          var q = { action: 'kvsync', name: name, token: tokenOf(name) };
          if (part) q.vocabWords = JSON.stringify(part);
          if (k === 0) q.forest = JSON.stringify(readJ('forest:' + name, {}));
          return Points.call(q).then(function (d) {
            if (d && d.ok && d.data) { result = d.data; return false; }
            if (d && d.error === 'unknown-action') set('kvOldBackend', TODAY);
            return true;
          });
        });
      }, Promise.resolve(false)).then(function () {
        if (!result) return false;
        var words = mergeWords(readJ('vocabWords:' + name, {}), result.vocabWords);
        set('vocabWords:' + name, JSON.stringify(words));
        set('kvSent:' + name, JSON.stringify(result.vocabWords || {}));
        set('forest:' + name, JSON.stringify(mergeForest(readJ('forest:' + name, {}), result.forest)));
        set('kvSyncAt:' + name, String(Date.now()));
        try { document.dispatchEvent(new CustomEvent('kvsync', { detail: { name: name } })); } catch (e) {}
        return true;
      });
    }).catch(function () { return false; }).then(function (r) { running = null; lastAt = Date.now(); return r; });
    return running;
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') sync(true); });
  window.addEventListener('pagehide', function () { sync(true); });
  setTimeout(function () { sync(true); }, 1500);
  window.KVSync = { sync: sync, mergeWords: mergeWords, mergeForest: mergeForest, oldBackend: function () { return get('kvOldBackend') === TODAY; } };
})();
