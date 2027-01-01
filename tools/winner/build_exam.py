"""贏家習作練習：把一張考卷做成網站試題卷（2026-12-13）。

用法：python tools/winner/build_exam.py exam_branden_math_p11
  資料檔 tools/winner/<名稱>.py 定義 EXAM（頁面資訊）與 Q（題目清單），格式見 exam_branden_math_p11.py。
  輸出 school/winner/<EXAM['out']>，三個分頁：
    ① 試卷詳解：每題原題、孩子的答案、對錯、正確算式、分析說明（答錯紅色、看不清楚橘色）
    ② 錯題重新練習：redo=True 的題目空白卷，每題大手寫區（手指／觸控筆）＋上傳照片＋看答案
    ③ 額外練習：每題 extra 同題型再 1 題，一樣手寫／上傳／看答案
  手寫和照片只存在這台裝置（localStorage，school/winner/exam.js）。
"""
import importlib, io, json, os, re, sys
from html import escape

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
V = '20270101i'
PHOTO = '/textbook-review/img/winner/'


def F(a, b):
    """直式分數。"""
    return '<span class="fr"><span>%s</span><span>%s</span></span>' % (a, b)


COLORS = ['#E8B94A', '#8FB3D9', '#E0796A', '#7FB69A']


def G(lines, xr=(0, 10), yr=(0, 100), xt=(), yt=(), xl='加熱時間', yl='溫度', hl=None, w=240, h=160):
    """簡單的折線圖（溫度—時間圖等）。lines＝[(標籤, [(x,y),…]), …]；xt／yt＝刻度；hl＝虛線水平線的 y。"""
    L, B, R, T = 34, 26, 10, 10
    pw, ph = w - L - R, h - B - T
    X = lambda x: L + (x - xr[0]) / (xr[1] - xr[0]) * pw
    Y = lambda y: T + ph - (y - yr[0]) / (yr[1] - yr[0]) * ph
    s = ['<svg class="gr" viewBox="0 0 %d %d" width="%d" role="img" aria-label="%s—%s 圖">' % (w, h, w, yl, xl)]
    s.append('<path d="M%d %d V%d H%d" fill="none" stroke="#C9D3CB" stroke-width="1.5"/>' % (L, T, T + ph, L + pw))
    for x in xt:
        s.append('<text x="%.1f" y="%d" font-size="10" fill="#C9D3CB" text-anchor="middle">%s</text>' % (X(x), T + ph + 12, x))
    for y in yt:
        s.append('<text x="%d" y="%.1f" font-size="10" fill="#C9D3CB" text-anchor="end">%s</text>' % (L - 4, Y(y) + 3, y))
    if hl is not None:
        s.append('<path d="M%d %.1f H%d" stroke="#9AA89C" stroke-dasharray="3 3"/>' % (L, Y(hl), L + pw))
    for i, ln in enumerate(lines):
        lab, pts = ln[0], ln[1]
        c = COLORS[i % 4]
        s.append('<polyline fill="none" stroke="%s" stroke-width="2.2" points="%s"/>' % (c, ' '.join('%.1f,%.1f' % (X(a), Y(b)) for a, b in pts)))
        if lab and len(ln) > 2 and ln[2] == 'start':   # 標籤放在線的起點右邊
            a, b = pts[0]
            s.append('<text x="%.1f" y="%.1f" font-size="11" font-weight="700" fill="%s">%s</text>' % (X(a) + 4, Y(b) + (12 if i % 2 else -4), c, lab))
        elif lab:
            a, b = pts[-1]
            s.append('<text x="%.1f" y="%.1f" font-size="11" font-weight="700" fill="%s">%s</text>' % (min(X(a) + 3, w - 22), Y(b) - 4, c, lab))
    s.append('<text x="%d" y="%d" font-size="10" fill="#9AA89C" text-anchor="end">%s</text>' % (L + pw, h - 2, xl))
    s.append('<text x="2" y="%d" font-size="10" fill="#9AA89C">%s</text>' % (T + 2, yl))
    s.append('</svg>')
    return ''.join(s)


def TBL(rows):
    """小表格：rows[0] 是標題列。"""
    return '<table class="qtbl">' + ''.join('<tr>' + ''.join(('<th>%s</th>' if i == 0 else '<td>%s</td>') % c for c in r) + '</tr>' for i, r in enumerate(rows)) + '</table>'


LET = 'ABCD'


def opts_html(opts):
    if not opts:
        return ''
    return '<ol class="opts">' + ''.join('<li><b>(%s)</b> %s</li>' % (LET[i], o) for i, o in enumerate(opts)) + '</ol>'


def lines(ws):
    return ''.join('<div>%s</div>' % w for w in ws)


def tools(k):
    return ('<div class="ws" data-k="%s">'
            '<div class="pad"></div>'
            '<div class="photo"><label class="pbtn">📷 上傳照片<input type="file" accept="image/*"></label><div class="pimgs"></div></div>'
            '</div>') % k


CHK = ('<div class="chkbox" hidden><button type="button" class="chkbtn">🤖 請 AI 看我的算式</button>'
       '<span class="legend">AI 直接看手寫區（或最後一張照片）的算式。</span><div class="chk-out" hidden></div></div>')


def qtext(q_html, opts, ans, work):
    return '<script type="application/json" class="qtext">%s</script>' % json.dumps(
        {'q': strip(q_html + ' ' + ' '.join('(%s) %s' % (LET[i], o) for i, o in enumerate(opts or []))),
         'ans': strip(ans), 'work': [strip(w) for w in work]}, ensure_ascii=False).replace('</', '<\\/')


def paper(Q):
    h, sec = [], None
    for q in Q:
        if q.get('sec') and q['sec'] != sec:
            sec = q['sec']
            h.append('<h3 class="sec">%s</h3>' % sec)
        st = {True: ('ok', '✔ 答對'), False: ('bad', '✘ 答錯'), '?': ('unk', '？ 字跡看不清楚')}[q['ok']]
        h.append('<div class="q %s" id="p-%s">' % (st[0], q['id']))
        h.append('<div class="qh"><span class="no">%s</span><span class="mk">%s</span></div>' % (q['no'], st[1]))
        h.append('<div class="qt">%s</div>%s' % (q['q'], opts_html(q.get('opts'))))
        h.append('<div class="mine">BRANDEN 的答案：<b>%s</b></div>' % q['mine'])
        wt = '正確算式（請訂正）' if q['ok'] is not True else '正確算式'
        h.append('<div class="work"><div class="lb">%s</div>%s<div class="fa">答：%s</div></div>' % (wt, lines(q['work']), q['ans']))
        h.append('<div class="why"><div class="lb">分析說明</div>%s</div>' % q['why'])
        if q.get('redo'):
            h.append('<a class="go" href="#redo" data-jump="r-%s">✏️ 到「重新練習」再做一次</a>' % q['id'])
        h.append('</div>')
    return '\n'.join(h)


def redo(Q, KEYS):
    h = []
    for q in Q:
        if not q.get('redo'):
            continue
        parts = KEYS[q['id']][0]
        h.append('<div class="q blank rq" id="r-%s" data-id="%s"><div class="qh"><span class="no">%s</span><span class="mk"></span></div>' % (q['id'], q['id'], q['no']))
        h.append('<div class="qt">%s</div>%s' % (q['q'], opts_html(q.get('opts'))))
        h.append(tools('r-' + q['id']))
        h.append(CHK)
        h.append('<div class="ansrow"><span class="lb2">✍️ 最後答案：</span>' + ''.join(
            '<label class="ai-in">%s <input type="text" data-p="%d" autocomplete="off" placeholder="%s"></label>'
            % (lab, i, ph(v)) for i, (lab, v) in enumerate(parts)) + '</div>')
        h.append('<div class="res" hidden></div>')
        h.append('<div class="sol" hidden><div class="lb">正確算式</div>%s<div class="fa">答：%s</div></div>' % (lines(q['work']), q['ans']))
        h.append('<div class="ask" hidden><div class="lb">🤖 還是不懂？問 AI</div>'
                 '<textarea class="ask-q" rows="2" placeholder="想問什麼？例如：為什麼不能兩邊同除以 (x+1)？"></textarea>'
                 '<textarea class="ask-w" rows="2" placeholder="（選填）把你的算式打在這裡，AI 幫你找錯在哪一步"></textarea>'
                 '<div class="ask-b"><button type="button" data-ai="site">🤖 問本站 AI（免費）</button>'
                 '<button type="button" data-ai="gpt">💬 到 ChatGPT 問</button><button type="button" data-ai="gemini">✨ 到 Gemini 問</button></div>'
                 '<div class="ask-a" hidden></div></div>')
        h.append(qtext(q['q'], q.get('opts'), q['ans'], q['work']))
        h.append('</div>')
    return '\n'.join(h)


def ph(v):
    if len(v) == 1 and v in LET:
        return '填 A～D'
    if v.startswith('T:'):
        return '打文字'
    if '√' in v or '±' in v:
        return '例如 -1±r5（√ 打 r）'
    return '只寫數字' if ',' not in v else '例如 6/5, -1'


def strip(s):
    """題目轉成純文字（給 AI）：直式分數改成 a/b。"""
    s = re.sub(r'<span class="fr"><span>(.*?)</span><span>(.*?)</span></span>', lambda m: '(%s)/(%s)' % (m.group(1), m.group(2)) if len(m.group(1)) > 2 or len(m.group(2)) > 2 else '%s/%s' % (m.group(1), m.group(2)), s)
    s = re.sub(r'<svg.*?</svg>', '（附圖）', s, flags=re.S)
    s = re.sub(r'</t[dh]>', ' ', s)
    s = re.sub(r'<br\s*/?>|</div>|</tr>', ' ', s)
    return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', s)).strip()


def extra(Q):
    h, n = [], 0
    for q in Q:
        e = q.get('extra')
        if not e:
            continue
        n += 1
        h.append('<div class="q blank" id="x-%s"><div class="qh"><span class="no">練習 %d</span><span class="tag">對應 %s・%s</span></div>' % (q['id'], n, q['no'], e['tag']))
        h.append('<div class="qt">%s</div>' % e['q'])
        h.append(tools('x-' + q['id']))
        h.append('<button type="button" class="reveal">👀 看答案</button><div class="sol" hidden><div class="lb">正確算式</div>%s<div class="fa">答：%s</div></div>' % (lines(e['work']), e['ans']))
        h.append(CHK)
        h.append(qtext(e['q'], None, e['ans'], e['work']))
        h.append('</div>')
    return '\n'.join(h)


def photos(E):
    """原始試卷照片（EXAM['photos']＝[(檔名, 說明)…]）。這個 repo 是公開的，照片有姓名、分數，一律放 Private 的 textbook-review/img/winner/。"""
    L = E.get('photos') or []
    if not L:
        return ''
    a = ''.join('<a href="%s%s" target="_blank" rel="noopener"><img src="%s%s" alt="原始試卷%s" loading="lazy"><span>%s</span></a>' % (PHOTO, f, PHOTO, f, c, c) for f, c in L)
    return '<div class="orig" id="orig"><div class="lb">📎 附件：原始試卷照片（%d 張，點一下放大）</div><div class="orig-l">%s</div></div>' % (len(L), a)


def build(name):
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    m = importlib.import_module(name)
    E, Q = m.EXAM, m.Q
    bad = [q['no'] for q in Q if q['ok'] is False]
    unk = [q['no'] for q in Q if q['ok'] == '?']
    nre = sum(1 for q in Q if q.get('redo'))
    nex = sum(1 for q in Q if q.get('extra'))
    tb = ''.join('<a href="%s">%s</a>' % (u, t) for t, u in E.get('textbook', []))
    summ = ('全卷 %d 題（小題分開算）：答對 %d 題，<b class="r">答錯 %d 題</b>（%s）%s。' %
            (len(Q), len(Q) - len(bad) - len(unk), len(bad), '、'.join(bad),
             ('，<b class="o">看不清楚 %d 題</b>（%s）' % (len(unk), '、'.join(unk))) if unk else ''))
    html = TPL.format(V=V, page=E['page'], title=escape(E['title']), kid=E['kid'], eyebrow=E['eyebrow'], sub=E['sub'],
                      back_href=E['back'][0], back_t=E['back'][1], tb=tb, summ=summ, nre=nre, nex=nex,
                      paper=paper(Q), photos=photos(E), redo=redo(Q, m.KEYS), extra=extra(Q),
                      keys=json.dumps({k: {'parts': [v for _, v in p], 'traps': t} for k, (p, t) in m.KEYS.items()}, ensure_ascii=False),
                      label=escape(E['label']))
    out = os.path.join(ROOT, 'school', 'winner', E['out'])
    io.open(out, 'w', encoding='utf-8', newline='\n').write(html)
    print('wrote', out, len(Q), 'questions,', nre, 'redo,', nex, 'extra')


TPL = '''<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{kid} {title}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500;700;900&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="exam.css?v={V}">
</head>
<body data-page="{page}">
<header>
  <a class="home-link" href="{back_href}">{back_t}</a>
  <div id="ptsHome"></div>
  <div class="eyebrow">{eyebrow}</div>
  <h1>{title}</h1>
  <div class="sub">{sub}</div>
</header>
<main>
  <nav class="tabs">
    <button type="button" data-tab="paper">📄 試卷詳解</button>
    <button type="button" data-tab="redo">✏️ 錯題重新練習（{nre}）</button>
    <button type="button" data-tab="extra">➕ 額外練習（{nex}）</button>
  </nav>
  <div class="tb"><b>📖 對應課本習作（第三次段考）：</b>{tb}</div>

  <section id="paper" data-tab="paper">
    <p class="intro">{summ}<br><span class="legend"><i class="r">紅色</i>＝答錯（附正確算式，請訂正）　<i class="o">橘色</i>＝字跡看不清楚　<i class="g">綠色</i>＝答對（附算式和分析）</span></p>
    {photos}
    {paper}
  </section>

  <section id="redo" data-tab="redo" hidden>
    <p class="intro">把做錯的題目再做一次：在<b>手寫區</b>用手指或觸控筆寫算式（或寫在紙上<b>拍照上傳</b>），每題寫完按「🤖 批改我的算式」：<b>最後答案</b>可以自己填，也可以不填，AI 會從算式讀出來給你看，沒錯就再按一次。按了就是<b>確認這一題</b>（答案不能再改，計分用這個答案），AI 馬上分析手寫區（或照片）的算式。答錯的按「✏️ 訂正這一題」馬上重算，第一次的算式會留著（按「👀 看第一次」對照）。全部做完按「✅ 確認交卷」一起計分；錯的題目<b>訂正</b>到全對後按「📤 送出成績」（全部訂正完補送 1 點），訂正時也可以問 AI。<br>
    <span class="legend">答案格：兩個根用逗號隔開，順序不限，分數寫成 6/5、負號寫 -（例如 6/5, -1）；有根號的打 √ 或 r、± 打 +-（例如 -1+-r5、(5+-r41)/2）。手寫和照片只存在這台裝置。</span></p>
    <div class="all"><button type="button" class="clearall">🗑 清除這一頁的所有手寫和照片</button></div>
    <div id="redoQs">
    {redo}
    </div>
    <div class="score" id="score">
      <div class="sc-msg"></div>
      <button type="button" id="submitBtn">📤 送出成績</button>
      <button type="button" id="restartBtn" hidden>🔄 清除紀錄、重新作答</button>
    </div>
  </section>
  <script type="application/json" id="examKey">{keys}</script>
  <script>window.EXAM_LABEL = "{label}";</script>

  <section id="extra" data-tab="extra" hidden>
    <p class="intro">每一種做錯的題型，再給 1 題類似的新題目。一樣先自己寫，再看答案。</p>
    <div class="all"><button type="button" class="clearall">🗑 清除這一頁的所有手寫和照片</button></div>
    {extra}
  </section>
</main>
<footer>題目照考卷抄錄；正確算式、分析說明和額外練習是本站整理的。</footer>
<script src="exam.js?v={V}"></script>
<script src="/points.js?v=20261129a"></script>
<script>if (window.Points) Points.mount(document.getElementById('ptsHome'), {{ compact: true }});</script>
</body>
</html>
'''

if __name__ == '__main__':
    for a in sys.argv[1:]:
        build(a)
