/* 首頁「📊 學習進度對照表」（2026-11-25）
 * 單元總表：progress/catalog.json（tools/progress/build_catalog.py 掃描各子網站產生）
 * 做過哪些測驗：點數後端 action=progress（存摺＋「測驗紀錄」分頁），回傳 { "測驗名稱・模式": [第一次日期, 最後日期, 次數, 最高%, 第一次%] }
 * 學生看自己的；家長（PARENT）看 BRANDEN、MELISSA 兩個人的。
 */
(function () {
  var box = document.getElementById('progressBoard');
  if (!box) return;
  var KIDS = ['BRANDEN', 'MELISSA'];
  var SEP = '・（( ';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var css = document.createElement('style');
  css.textContent =
    '#progressBoard{margin-top:44px}' +
    '.pg-card{background:#FFF8E6;color:#3B2F1E;border-radius:16px;padding:20px 22px;margin-top:14px}' +
    '.pg-note{font-size:13px;color:#9AA89C;margin:4px 0 0}' +
    '.pg-kids{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0 2px}' +
    '.pg-kids button{border:1px solid #2A4A3C;background:#163026;color:#F7F3E8;border-radius:999px;padding:6px 14px;font:inherit;font-size:13.5px;cursor:pointer}' +
    '.pg-kids button.on{background:#E8B94A;color:#1B3A2F;border-color:#E8B94A;font-weight:700}' +
    '.pg-hub{border-bottom:1px solid #EADFC4;padding:12px 0}' +
    '.pg-hub:last-child{border-bottom:0}' +
    '.pg-row{display:grid;grid-template-columns:130px 1fr 150px;gap:12px;align-items:center;cursor:pointer}' +
    '.pg-name{font-weight:800;font-size:16px;white-space:nowrap}' +
    '.pg-name small{display:block;font-weight:500;font-size:11.5px;color:#8A7A5C}' +
    '.pg-bar{position:relative;height:26px;border-radius:999px;background:#EADFC4;overflow:hidden}' +
    '.pg-bar i{position:absolute;left:0;top:0;bottom:0;background:#4E9A6E;border-radius:999px}' +
    '.pg-bar span{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;color:#3B2F1E}' +
    '.pg-num{font-size:13px;color:#5B4B30;text-align:right;line-height:1.35}' +
    '.pg-num b{font-size:15px;color:#2F6B4A}' +
    '.pg-more{display:none;margin:10px 0 2px}' +
    '.pg-hub.open .pg-more{display:block}' +
    '.pg-grp{margin:8px 0 4px;font-weight:700;font-size:14px;color:#6B5A3A}' +
    '.pg-grp small{font-weight:500;color:#8A7A5C;margin-left:6px}' +
    '.pg-items{display:flex;flex-wrap:wrap;gap:6px}' +
    '.pg-it{display:inline-block;font-size:12.5px;padding:4px 9px;border-radius:8px;border:1px solid #E3D6B8;background:#fff;color:#7A6A4C;text-decoration:none}' +
    '.pg-it.done{background:#E3F2E8;border-color:#9CCBAE;color:#2F6B4A;font-weight:600}' +
    '.pg-it.low{background:#FFF1DC;border-color:#E8B94A;color:#8A5A10}' +
    '.pg-legend{font-size:12.5px;color:#7A6A4C;margin-top:10px}' +
    '.pg-legend .pg-it{pointer-events:none;margin-right:4px}' +
    '.pg-tabs{display:flex;gap:6px;margin:10px 0 0}' +
    '.pg-tabs button{border:0;border-radius:10px 10px 0 0;padding:8px 16px;font:inherit;font-size:14px;font-weight:700;cursor:pointer;background:#163026;color:#C9D6CC}' +
    '.pg-tabs button.on{background:#FFF8E6;color:#1B3A2F}' +
    '.pg-tabs + .pg-card{margin-top:0;border-top-left-radius:0}' +
    '.pg-cal{overflow-x:auto;margin:0 0 14px}' +
    '.pg-cal table{border-collapse:collapse;font-size:12.5px;min-width:100%}' +
    '.pg-cal th,.pg-cal td{border:1px solid #EADFC4;padding:5px 4px;text-align:center;white-space:nowrap}' +
    '.pg-cal th{font-weight:600;color:#6B5A3A;cursor:pointer}' +
    '.pg-cal th.on{background:#E8B94A;color:#1B3A2F}' +
    '.pg-cal td.h{text-align:left;font-weight:700;padding-left:8px}' +
    '.pg-cal td.n{background:#E3F2E8;color:#2F6B4A;font-weight:700;cursor:pointer}' +
    '.pg-cal td.z{color:#C9BC9C}' +
    '.pg-day h4{margin:4px 0 8px;font-size:15px}' +
    '.pg-rec{display:grid;grid-template-columns:52px 1fr auto;gap:8px;align-items:baseline;padding:7px 0;border-bottom:1px dashed #EADFC4;font-size:14px}' +
    '.pg-rec a{color:#3B2F1E;text-decoration:none;font-weight:600}' +
    '.pg-rec small{display:block;color:#8A7A5C;font-size:12px;font-weight:400}' +
    '.pg-rec .t{color:#8A7A5C;font-size:12.5px}' +
    '.pg-rec .s{font-weight:800;white-space:nowrap}' +
    '.pg-rec .s.ok{color:#2F6B4A}.pg-rec .s.mid{color:#B07A12}.pg-rec .s.bad{color:#B23A2A}' +
    '.pg-rec.fix{font-size:13px;color:#2F6B4A}' +
    '.pg-rec .w{display:block;margin-top:3px;font-size:12.5px;color:#B23A2A;line-height:1.6}' +
    '.pg-rec .w i{font-style:normal;color:#D9B7AE;margin:0 3px}' +
    '@media (max-width:640px){.pg-row{grid-template-columns:1fr;gap:6px}.pg-num{text-align:left}.pg-card{padding:16px 14px}}';
  document.head.appendChild(css);

  var cat = null, data = {}, who = '', kid = '', msg = '';
  // 每日紀錄（2026-12-06）：點數後端 action=history，回傳最近 60 天每一次送出的測驗＋訂正完成
  var tab = 'units', hist = {}, histMsg = {}, day = '', toks = {};
  var WD = '日一二三四五六';
  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  // 測驗名稱＋模式 → 哪一區、哪個單元（找不到就顯示原本的名稱）
  var findCache = {};
  function findItem(label, mode) {
    var key = label + (mode ? '・' + mode : '');
    if (findCache[key] !== undefined) return findCache[key];
    var hit = null;
    cat.hubs.forEach(function (hub) {
      hub.groups.forEach(function (g) {
        g.items.forEach(function (it) { if (!hit && it.p.some(function (p) { return matches(key, p); })) hit = { hub: hub, it: it }; });
      });
    });
    return (findCache[key] = hit);
  }
  function renderDaily() {
    var hd = hist[kid];
    if (histMsg[kid]) return '<div class="pg-card">' + histMsg[kid] + '</div>';
    if (!hd) return '<div class="pg-card">讀取每日紀錄中…</div>';
    var byDay = {}, fixDay = {}, cnt = {};
    // 段考題庫「交卷」那筆（2026-12-11）：同一天後來有「送出成績」就不重複算；沒有的話標「還沒訂正完」
    var sent = {};
    hd.rows.forEach(function (r) { if (!/交卷$/.test(r[2])) sent[r[0].slice(0, 10) + '|' + r[1]] = 1; });
    hd.rows.filter(function (r) { return !(/交卷$/.test(r[2]) && sent[r[0].slice(0, 10) + '|' + r[1]]); }).forEach(function (r) {
      var s = r[0].slice(0, 10), f = findItem(r[1], r[2]), k = (f ? f.hub.id : '?') + '|' + s;
      (byDay[s] = byDay[s] || []).push(r);
      cnt[k] = (cnt[k] || 0) + 1;
    });
    hd.fixes.forEach(function (f) { (fixDay[f[0].slice(0, 10)] = fixDay[f[0].slice(0, 10)] || []).push(f); });
    // 最近 14 天 × 各區
    var days = [], now = new Date();
    for (var i = 13; i >= 0; i--) days.push(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i));
    if (!day) day = ymd(now);
    var hubs = cat.hubs.map(function (hb) { return { id: hb.id, name: hb.icon + ' ' + hb.name }; }).concat([{ id: '?', name: '其他' }]);
    var h = '<div class="pg-card"><div class="pg-cal"><table><tr><td class="h">最近 14 天</td>' + days.map(function (d) {
      var s = ymd(d);
      return '<th data-day="' + s + '" class="' + (s === day ? 'on' : '') + '">' + (d.getMonth() + 1) + '/' + d.getDate() + '<br>' + WD.charAt(d.getDay()) + '</th>';
    }).join('') + '</tr>';
    hubs.forEach(function (hb) {
      if (hb.id === '?' && !days.some(function (d) { return cnt['?|' + ymd(d)]; })) return;
      h += '<tr><td class="h">' + esc(hb.name) + '</td>' + days.map(function (d) {
        var s = ymd(d), n = cnt[hb.id + '|' + s] || 0;
        return n ? '<td class="n" data-day="' + s + '">' + n + '</td>' : '<td class="z">－</td>';
      }).join('') + '</tr>';
    });
    h += '</table></div>';
    // 選定那一天的明細
    var dd = new Date(day.replace(/-/g, '/'));
    var recs = byDay[day] || [], fx = fixDay[day] || [];
    h += '<div class="pg-day"><h4>📅 ' + (dd.getMonth() + 1) + '/' + dd.getDate() + '（' + WD.charAt(dd.getDay()) + '）　做了 ' + recs.length + ' 份測驗' + (fx.length ? '、訂正完成 ' + fx.length + ' 份' : '') + '</h4>';
    if (!recs.length && !fx.length) h += '<p style="color:#8A7A5C">這一天沒有送出測驗。</p>';
    recs.slice().reverse().forEach(function (r) {
      var f = findItem(r[1], r[2]), pct = r[4] ? Math.round(r[3] / r[4] * 100) : 0;
      h += '<div class="pg-rec"><span class="t">' + esc(r[0].slice(11, 16)) + '</span><span>' +
        (f ? f.hub.icon + ' <a href="' + esc(f.it.u) + '">' + esc(f.it.t) + '</a>' : esc(r[1])) +
        '<small>' + esc(r[2] || '') + (/交卷$/.test(r[2]) ? '（還沒訂正完、沒按「送出成績」，點數還沒記）' : '') + '</small>' +
        (r[5] ? '<span class="w">✗ 答錯：' + r[5].split('｜').map(esc).join('<i>｜</i>') + '</span>' : '') + '</span>' +
        '<span class="s ' + (pct >= 80 ? 'ok' : pct >= 60 ? 'mid' : 'bad') + '">' + r[3] + ' / ' + r[4] + '（' + pct + '%）</span></div>';
    });
    fx.slice().reverse().forEach(function (f) {
      h += '<div class="pg-rec fix"><span class="t">' + esc(f[0].slice(11, 16)) + '</span><span>✅ 錯題全部訂正完成：' + esc((findItem(f[1], '') || { it: { t: f[1] } }).it.t) + '</span><span></span></div>';
    });
    h += '</div><p class="pg-note" style="color:#8A7A5C">分數是每份測驗<b>第一次送出</b>的成績（訂正不另外算）；紅字是第一次答錯的字或題目（2026-12-06 起的單字、文法、聽力、寫作測驗和圖解單字才有）；點表格上的日期或數字看那一天的明細。紀錄從 ' + esc(hd.from) + ' 起。</p></div>';
    return h;
  }
  function loadHist(name) {
    if (hist[name] || histMsg[name] === '') return;
    histMsg[name] = '';
    Points.call({ action: 'history', name: name, token: toks[name], days: 60 }).then(function (d) {
      if (d && d.ok) { hist[name] = d; histMsg[name] = null; }
      else histMsg[name] = d && d.error === 'unknown-action' ? '每日紀錄還沒啟用：家長要先到 Apps Script 貼上新版 Code.gs、部署新版本。' : '讀不到每日紀錄，請晚點再試。';
      render();
    }, function () { histMsg[name] = '讀不到每日紀錄，請晚點再試。'; render(); });
  }
  function matches(key, p) { return key.indexOf(p) === 0 && (key.length === p.length || SEP.indexOf(key.charAt(p.length)) >= 0); }
  function stat(it, keys, items) {   // 這個單元做過沒有：回傳 [第一次%, 最高%, 次數, 最後日期] 或 null
    var best = null;
    keys.forEach(function (k) {
      if (!it.p.some(function (p) { return matches(k, p); })) return;
      var v = items[k];
      if (!best) best = [v[4], v[3], v[2], v[1], v[0]];
      else {
        if (v[0] < best[4]) { best[4] = v[0]; best[0] = v[4]; }
        best[1] = Math.max(best[1], v[3]); best[2] += v[2]; if (v[1] > best[3]) best[3] = v[1];
      }
    });
    return best;
  }
  function forKid(arr, k) { return arr.filter(function (x) { return !x.k || x.k === k; }); }

  function render() {
    var h = '<div class="section-title">📊 學習進度對照表</div>';
    if (msg) { box.innerHTML = h + '<div class="pg-card">' + msg + '</div>'; return; }
    if (!cat) { box.innerHTML = h + '<div class="pg-card">讀取中…</div>'; return; }
    var kids = Object.keys(data);
    if (kids.length > 1) h += '<div class="pg-kids">' + kids.map(function (k) { return '<button type="button" data-kid="' + k + '" class="' + (k === kid ? 'on' : '') + '">' + k + '</button>'; }).join('') + '</div>';
    var d = data[kid];
    if (!d) { box.innerHTML = h + '<div class="pg-card">讀取中…</div>'; return; }
    h += '<div class="pg-tabs"><button type="button" data-tab="units" class="' + (tab === 'units' ? 'on' : '') + '">📊 單元進度</button>' +
      '<button type="button" data-tab="daily" class="' + (tab === 'daily' ? 'on' : '') + '">📅 每日紀錄</button></div>';
    if (tab === 'daily') {
      loadHist(kid); box.innerHTML = h + renderDaily();
      var cal = box.querySelector('.pg-cal'); if (cal) cal.scrollLeft = cal.scrollWidth;   // 手機上先看到最近幾天
      return;
    }
    var items = d.items || {}, keys = Object.keys(items);
    h += '<div class="pg-card">';
    cat.hubs.forEach(function (hub) {
      var groups = hub.groups.filter(function (g) { return !g.kid || g.kid === kid; });
      var all = 0, done = 0, sum = 0, inner = '';
      groups.forEach(function (g) {
        var its = forKid(g.items, kid), gd = 0, chips = '';
        its.forEach(function (it) {
          var s = stat(it, keys, items);
          all++;
          if (s) { done++; gd++; sum += s[0]; }
          var tip = s ? '第一次 ' + s[0] + '%、最高 ' + s[1] + '%、做過 ' + s[2] + ' 次、最後 ' + s[3] : '還沒做';
          chips += '<a class="pg-it' + (s ? (s[1] < 60 ? ' low' : ' done') : '') + '" href="' + esc(it.u) + '" title="' + esc(tip) + '">' + (s ? '✓ ' : '') + esc(it.t) + (s ? '　' + s[1] + '%' : '') + '</a>';
        });
        if (its.length) inner += '<div class="pg-grp">' + esc(g.name) + '<small>' + gd + ' / ' + its.length + '</small></div><div class="pg-items">' + chips + '</div>';
      });
      if (!all) return;
      var pct = Math.round(done / all * 100);
      h += '<div class="pg-hub" data-hub="' + hub.id + '"><div class="pg-row"><div class="pg-name">' + hub.icon + ' ' + esc(hub.name) + '<small>點開看每個單元 ▾</small></div>' +
        '<div class="pg-bar"><i style="width:' + pct + '%"></i><span>' + done + ' / ' + all + '（' + pct + '%）</span></div>' +
        '<div class="pg-num">' + (done ? '第一次平均 <b>' + Math.round(sum / done) + '%</b>' : '還沒開始') + '</div></div>' +
        '<div class="pg-more">' + inner + '</div></div>';
    });
    h += '<div class="pg-legend"><span class="pg-it done">✓ 做過</span><span class="pg-it low">✓ 最高不到 60%</span><span class="pg-it">還沒做</span>　百分比是最高答對率；滑鼠停在單元上看第一次、最高、次數、日期。</div></div>';
    h += '<p class="pg-note">「做過」＝有送出過那一份測驗（點數存摺和測驗紀錄，' + (d.since ? '每次送出都記錄，從 ' + esc(d.since.slice(0, 10)) + ' 起' : '目前只看得到有賺到點數的那幾次') + '）。單元總表更新：' + esc(cat.built) + '。</p>';
    var open = {};
    box.querySelectorAll('.pg-hub.open').forEach(function (x) { open[x.dataset.hub] = 1; });
    box.innerHTML = h;
    box.querySelectorAll('.pg-hub').forEach(function (x) { if (open[x.dataset.hub]) x.classList.add('open'); });
  }
  box.addEventListener('click', function (e) {
    var b = e.target.closest('[data-kid]');
    if (b) { kid = b.dataset.kid; render(); return; }
    var tb = e.target.closest('[data-tab]');
    if (tb) { tab = tb.dataset.tab; render(); return; }
    var dy = e.target.closest('[data-day]');
    if (dy) { day = dy.dataset.day; render(); return; }
    var r = e.target.closest('.pg-row');
    if (r) r.parentNode.classList.toggle('open');
  });

  function load(name, token) {
    return Points.call({ action: 'progress', name: name, token: token }).then(function (d) {
      if (d && d.ok) { data[name] = d; return true; }
      if (d && d.error === 'unknown-action') msg = '進度功能還沒啟用：家長要先到 Apps Script 貼上新版 Code.gs、部署新版本。';
      return false;
    });
  }
  function start() {
    if (!window.Points || !Points.enabled || !Points.call) { msg = '點數系統沒有啟用，看不到進度。'; render(); return; }
    who = (Points.who && Points.who()) || '';
    var adminTok = Points.tokenOf('PARENT');
    var list = [];
    if (who === 'PARENT' || (!who && adminTok)) list = KIDS.map(function (k) { return [k, adminTok]; });
    else if (who && Points.tokenOf(who)) list = [[who, Points.tokenOf(who)]];
    list.forEach(function (x) { toks[x[0]] = x[1]; });
    if (!list.length) { msg = '登入後就會顯示你做過哪些單元。'; render(); return; }
    kid = list[0][0];
    render();
    Promise.all(list.map(function (x) { return load(x[0], x[1]).catch(function () { return false; }); })).then(function (ok) {
      if (!ok.some(Boolean) && !msg) msg = '讀不到進度，請晚點再試。';
      if (!data[kid]) kid = Object.keys(data)[0] || kid;
      render();
    });
  }
  fetch('/progress/catalog.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (c) { cat = c; render(); }, function () { msg = '讀不到單元總表。'; render(); });
  render();
  // points.js 會先問 /api/me（Cloudflare 登入）才知道是誰，稍等一下再讀
  var tries = 0;
  (function wait() {
    if (window.Points && Points.who && (Points.who() || ++tries > 20)) return start();
    if (tries > 20) return start();
    tries++; setTimeout(wait, 250);
  })();
})();
