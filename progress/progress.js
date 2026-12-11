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
    '.an-bar2{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 12px}' +
    '.an-bar2 button{border:1px solid #E3D6B8;background:#fff;color:#5B4B30;border-radius:999px;padding:4px 12px;font:inherit;font-size:13px;cursor:pointer}' +
    '.an-bar2 button.on{background:#2F6B4A;border-color:#2F6B4A;color:#fff;font-weight:700}' +
    '.an-sum{font-size:14px;margin:0 0 10px}' +
    '.an-top{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 14px}' +
    '.an-top a{font-size:12.5px;padding:4px 9px;border-radius:8px;background:#FBE3DD;border:1px solid #E7B3A7;color:#8A2E1F;text-decoration:none;cursor:pointer}' +
    '.an-tbl{width:100%;border-collapse:collapse;font-size:13.5px}' +
    '.an-tbl td{padding:6px 6px;border-bottom:1px solid #EADFC4;vertical-align:middle}' +
    '.an-tbl tr.s td{background:#F3EAD3;font-weight:800;font-size:14.5px}' +
    '.an-tbl tr.l td{font-weight:700;cursor:pointer}' +
    '.an-tbl tr.c td:first-child{padding-left:22px;color:#6B5A3A;font-weight:600}' +
    '.an-tbl tr.p td:first-child{padding-left:40px}' +
    '.an-tbl tr.p{cursor:pointer}.an-tbl tr.p:hover td{background:#FFF1DC}.an-tbl tr.p.on td{background:#FFE7B8}' +
    '.an-tbl td.n{text-align:right;white-space:nowrap;color:#5B4B30;width:1%}' +
    '.an-r{display:flex;align-items:center;gap:6px;min-width:120px}' +
    '.an-r i{display:block;height:9px;border-radius:9px;background:#EADFC4;flex:1;position:relative;overflow:hidden}' +
    '.an-r i b{position:absolute;left:0;top:0;bottom:0;border-radius:9px}' +
    '.an-r span{font-weight:800;min-width:40px;text-align:right}' +
    '.an-z{color:#C9BC9C}' +
    '.an-tr{font-size:12px;color:#8A7A5C;white-space:nowrap}' +
    '.an-det{background:#fff;border:1px solid #E3D6B8;border-radius:10px;padding:10px 12px;margin:6px 0 8px}' +
    '.an-det h5{margin:0 0 6px;font-size:14px}' +
    '.an-det div{display:grid;grid-template-columns:92px 22px 1fr;gap:6px;padding:4px 0;border-bottom:1px dashed #EADFC4;font-size:13px}' +
    '.an-det div:last-child{border-bottom:0}' +
    '.an-det .x{color:#B23A2A;font-weight:800}.an-det .o{color:#2F6B4A;font-weight:800}' +
    '.an-det small{display:block;color:#8A7A5C}' +
    '@media (max-width:640px){.an-r{min-width:80px}.an-det div{grid-template-columns:70px 18px 1fr}}' +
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
  // ---------- 錯題分析（2026-12-11）：段考題庫每題歸到「課 → 節 → 重點」，看哪裡常錯 ----------
  // 題目分類：/exam-bank/analysis/<資料夾>.json（exam-bank tools/analysis/tag.py 產生）；
  // 每題對錯：點數後端 action=examrows（讀段考成績試算表裡每次「交卷」的每一題）。
  var ANA = [{ kid: 'BRANDEN', f: '/exam-bank/analysis/kangxuan-social-g8-1.json', folder: 'kangxuan-social-g8-1' }];
  var anaSet = {}, anaRows = {}, anaMsg = {}, anaSubj = '', anaRange = 'all', anaOpen = {}, anaPt = '';
  function anaLoad(name) {
    var sets = ANA.filter(function (a) { return a.kid === name; });
    sets.forEach(function (a) {
      if (anaSet[a.f] !== undefined) return;
      anaSet[a.f] = null;
      fetch(a.f, { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (j) { anaSet[a.f] = j; render(); }, function () { anaSet[a.f] = false; render(); });
    });
    if (!sets.length || anaRows[name] || anaMsg[name] !== undefined) return;   // 讀過（成功或失敗）就不再重讀，失敗訊息才看得到
    anaMsg[name] = '';
    Points.call({ action: 'examrows', name: name, token: toks[name] }).then(function (d) {
      if (d && d.ok) { anaRows[name] = d.rows; anaMsg[name] = null; }
      else anaMsg[name] = !d ? '讀不到段考紀錄，請晚點再試。' :
        d.error === 'unknown-action' ? '錯題分析還沒啟用：家長要先到 Apps Script 貼上新版 Code.gs、部署新版本。' :
        d.error === 'no-exam-sheet' ? '錯題分析還沒設定：家長要在 Code.gs 的 CONFIG.EXAM_SHEET_ID 填上段考成績試算表的 ID，再部署新版本。' :
        d.error === 'exam-sheet-open' ? '打不開段考成績試算表：部署時要允許「查看及管理試算表」，ID 也要正確。' :
        d.error === 'exam-sheet-columns' ? '段考成績試算表找不到「學生、平時考次數、題目、是否正確」這幾欄。' : '讀不到段考紀錄，請晚點再試。';
      render();
    }, function () { anaMsg[name] = '讀不到段考紀錄，請晚點再試。'; render(); });
  }
  function pctCls(r) { return r >= 40 ? '#C0503A' : r >= 20 ? '#E0A030' : '#4E9A6E'; }
  function rateCell(n, w) {
    if (!n) return '<span class="an-z">－</span>';
    var r = Math.round(w / n * 100);
    return '<div class="an-r"><i><b style="width:' + Math.max(r, 2) + '%;background:' + pctCls(r) + '"></b></i><span style="color:' + pctCls(r) + '">' + r + '%</span></div>';
  }
  function renderAna() {
    var sets = ANA.filter(function (a) { return a.kid === kid; });
    if (!sets.length) return '<div class="pg-card">目前只有 BRANDEN 的「康軒社會 八上」段考題庫做了錯題分析，其他科目、MELISSA 的七年級製作中。</div>';
    if (anaMsg[kid]) return '<div class="pg-card">' + anaMsg[kid] + '</div>';
    var set = anaSet[sets[0].f], rows = anaRows[kid];
    if (set === false) return '<div class="pg-card">讀不到題目分類資料。</div>';
    if (!set || !rows) return '<div class="pg-card">讀取錯題分析中…</div>';
    // 考卷名稱（地理第7回＋卷別）→ 檔案，用來連回考卷
    var fileOf = {};
    Object.keys(set.tests).forEach(function (f) {
      var lb = set.tests[f].t.split(/\s*-\s*/)[0], m = /([a-z]?)\.html$/.exec(f.replace(/^[a-z]+\d+/, ''));
      fileOf[lb + '|' + ({ '': 'A', b: 'B', c: 'C' }[m ? m[1] : ''] || 'A')] = f;
    });
    var since = '';
    if (anaRange !== 'all') { var d0 = new Date(); d0.setDate(d0.getDate() - (+anaRange)); since = ymd(d0); }
    var st = {}, all = { n: 0, w: 0 }, tests = {};
    function add(id, ok, day) { var o = st[id] || (st[id] = { n: 0, w: 0, days: {} }); o.n++; if (!ok) o.w++; var dd = o.days[day] || (o.days[day] = [0, 0]); dd[0]++; if (!ok) dd[1]++; }
    var hits = {};   // 重點 → 作答紀錄
    rows.forEach(function (r) {
      var pid = set.q[r[5]];
      if (!pid) return;
      var day = r[0].slice(0, 10);
      if (since && day < since) return;
      var sj = pid.split('-')[0];
      if (anaSubj && sj !== anaSubj) return;
      var ok = !!r[6], lid = pid.replace(/-[^-]+$/, '');
      add(pid, ok, day); add(lid, ok, day); add(sj, ok, day);
      all.n++; if (!ok) all.w++;
      tests[r[1] + '|' + r[2]] = 1;
      (hits[pid] = hits[pid] || []).push(r);
    });
    var h = '<div class="pg-card"><div class="pg-grp" style="margin-top:0">🔍 ' + esc(set.name) + '　段考題庫錯題分析</div>';
    h += '<div class="an-bar2">' + [['', '全部'], ['geo', '地理'], ['hist', '歷史'], ['civ', '公民']].map(function (x) {
      return '<button type="button" data-asubj="' + x[0] + '" class="' + (anaSubj === x[0] ? 'on' : '') + '">' + x[1] + '</button>';
    }).join('') + '<span style="width:12px"></span>' + [['all', '全部時間'], ['30', '最近 30 天'], ['7', '最近 7 天']].map(function (x) {
      return '<button type="button" data-arange="' + x[0] + '" class="' + (anaRange === x[0] ? 'on' : '') + '">' + x[1] + '</button>';
    }).join('') + '</div>';
    if (!all.n) return h + '<p>這段時間還沒有做過' + (anaSubj ? '這一科' : '') + '的段考題庫（康軒社會八上）。</p></div>';
    h += '<p class="an-sum">做過 <b>' + Object.keys(tests).length + '</b> 份考卷、作答 <b>' + all.n + '</b> 題次，答錯 <b style="color:#B23A2A">' + all.w + '</b> 題次（錯誤率 <b>' + Math.round(all.w / all.n * 100) + '%</b>）</p>';
    // 最常錯的重點（至少做過 3 題）
    var names = {}, order = [];
    set.tree.forEach(function (g) { g.l.forEach(function (l) { l.s.forEach(function (s) { s.p.forEach(function (p) { names[p.id] = g.t + ' ' + l.t.split(' ')[0] + ' › ' + p.t; order.push(p.id); }); }); }); });
    var weak = order.filter(function (id) { return !/-x$/.test(id) && st[id] && st[id].n >= 3 && st[id].w; })
      .sort(function (a, b) { return st[b].w / st[b].n - st[a].w / st[a].n || st[b].w - st[a].w; }).slice(0, 8);
    if (weak.length) h += '<div class="pg-grp">🔥 最常錯的重點<small>（至少做過 3 題，點了看題目）</small></div><div class="an-top">' + weak.map(function (id) {
      return '<a data-apt="' + id + '">' + esc(names[id]) + '　錯 ' + st[id].w + '/' + st[id].n + '（' + Math.round(st[id].w / st[id].n * 100) + '%）</a>';
    }).join('') + '</div>';
    function trend(o) {
      var ds = Object.keys(o.days).sort();
      if (ds.length < 2) return '';
      var a = o.days[ds[0]], b = o.days[ds[ds.length - 1]];
      return '第一次 ' + Math.round(a[1] / a[0] * 100) + '% → 最近 ' + Math.round(b[1] / b[0] * 100) + '%';
    }
    h += '<table class="an-tbl"><tr><td style="font-size:12px;color:#8A7A5C">課 › 節 › 重點</td><td class="n" style="font-size:12px;color:#8A7A5C">錯／做過</td><td style="font-size:12px;color:#8A7A5C">錯誤率</td><td class="n" style="font-size:12px;color:#8A7A5C">變化</td></tr>';
    set.tree.forEach(function (g) {
      if (anaSubj && g.id !== anaSubj) return;
      var o = st[g.id] || { n: 0, w: 0, days: {} };
      h += '<tr class="s"><td>' + esc(g.t) + '</td><td class="n">' + (o.n ? o.w + '／' + o.n : '') + '</td><td>' + rateCell(o.n, o.w) + '</td><td class="n an-tr">' + trend(o) + '</td></tr>';
      g.l.forEach(function (l) {
        var lo = st[l.id] || { n: 0, w: 0, days: {} }, open = anaOpen[l.id] || (anaPt && anaPt.indexOf(l.id + '-') === 0);
        h += '<tr class="l" data-alesson="' + l.id + '"><td>' + (open ? '▾ ' : '▸ ') + esc(l.t) + '</td><td class="n">' + (lo.n ? lo.w + '／' + lo.n : '<span class="an-z">還沒做</span>') + '</td><td>' + rateCell(lo.n, lo.w) + '</td><td class="n an-tr">' + trend(lo) + '</td></tr>';
        if (!open) return;
        l.s.forEach(function (s) {
          if (s.t === '本課綜合' && !(st[s.p[0].id] || {}).n) return;
          h += '<tr class="c"><td colspan="4">' + esc(s.t) + '</td></tr>';
          s.p.forEach(function (p) {
            var po = st[p.id] || { n: 0, w: 0, days: {} };
            h += '<tr class="p' + (anaPt === p.id ? ' on' : '') + '" data-apt="' + p.id + '"><td>' + esc(p.t) + '</td><td class="n">' + (po.n ? po.w + '／' + po.n : '') + '</td><td>' + rateCell(po.n, po.w) + '</td><td class="n an-tr">' + trend(po) + '</td></tr>';
            if (anaPt === p.id) {
              var list = (hits[p.id] || []).slice().sort(function (a, b) { return a[0] < b[0] ? 1 : -1; });
              h += '<tr><td colspan="4"><div class="an-det"><h5>' + esc(names[p.id]) + '　作答紀錄（新的在上面）</h5>' + (list.length ? list.map(function (r) {
                var f = fileOf[r[1] + '|' + String(r[2]).replace(/卷$/, '')];
                return '<div><span>' + esc(r[0].slice(5, 16).replace(' ', '　')) + '</span><span class="' + (r[6] ? 'o">✓' : 'x">✗') + '</span><span>' +
                  esc(r[5]) + '…<small>' + (f ? '<a href="/exam-bank/' + esc(set.id) + '/' + esc(f) + '">' + esc(r[1] + ' ' + r[2]) + '</a>' : esc(r[1] + ' ' + r[2])) + '　' + esc(r[3]) + ' 第 ' + esc(r[4]) + ' 題</small></span></div>';
              }).join('') : '<p style="margin:0;color:#8A7A5C">這段時間沒有做到這個重點的題目。</p>') + '</div></td></tr>';
            }
          });
        });
      });
    });
    h += '</table><p class="pg-note" style="color:#8A7A5C">資料是段考成績試算表裡每次「交卷」的第一次作答（訂正不算；「只考上次錯題」那次也算）。題目屬於哪個節、哪個重點是程式依課本關鍵詞自動歸類的（題目分類 ' + esc(set.built) + '），少數題目可能歸錯；沒對到的放在「本課綜合」。點「課」展開節與重點，點「重點」看每一題的作答紀錄。</p></div>';
    return h;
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
      '<button type="button" data-tab="daily" class="' + (tab === 'daily' ? 'on' : '') + '">📅 每日紀錄</button>' +
      '<button type="button" data-tab="ana" class="' + (tab === 'ana' ? 'on' : '') + '">🔍 錯題分析</button></div>';
    if (tab === 'ana') { anaLoad(kid); box.innerHTML = h + renderAna(); return; }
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
    var an = e.target.closest('[data-asubj],[data-arange],[data-alesson],[data-apt]');
    if (an) {
      if (an.dataset.asubj !== undefined) anaSubj = an.dataset.asubj;
      else if (an.dataset.arange) anaRange = an.dataset.arange;
      else if (an.dataset.alesson) { var lo = an.dataset.alesson; anaOpen[lo] = !(anaOpen[lo] || (anaPt && anaPt.indexOf(lo + '-') === 0)); if (!anaOpen[lo] && anaPt.indexOf(lo + '-') === 0) anaPt = ''; }
      else { anaPt = anaPt === an.dataset.apt ? '' : an.dataset.apt; if (anaPt) anaSubj = anaSubj && anaPt.indexOf(anaSubj + '-') !== 0 ? '' : anaSubj; }
      render();
      if (an.dataset.apt && anaPt) { var t = box.querySelector('tr.p.on'); if (t) t.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
      return;
    }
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
