/* 이지파크 문제 풀기 — 푸는 화면(app.html): 대시보드 · 문제 풀기 · 결과. 서비스 소개는 index.html(home.js).
   2급 지도자 필기 연습 문제를 풀고, 틀린 문제만 다시 풀고, 근거 원문을 바로 본다.
   가입 없음. 기록은 이 기기(localStorage)에만 남는다.
   문제·보기·풀이·근거 글은 data.json 에 있는 그대로 보여 주기만 한다(여기서 사실 문장을 새로 쓰지 않는다).
   보기는 풀 때마다 순서를 섞는다 — 자리(몇 번)로 답을 외우지 않게. */
(function () {
  'use strict';
  var KEY = 'easypark-quiz-v1';
  var CIR = ['①', '②', '③', '④', '⑤', '⑥'];
  var KIND = { ox: 'O·X', opts: '사지선다', short: '단답형' };
  // O·X 는 글자 대신 그림으로 그린다(좁은 숫자 글꼴의 O 가 숫자 0 처럼 보여서)
  var OXSVG = {
    O: '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="23" fill="none" stroke="currentColor" stroke-width="8"/></svg>',
    X: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M12 12l40 40M52 12L12 52" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round"/></svg>'
  };
  var SUB_NOTE = { '경기규칙': '파크골프 표준교재 과목', '시험 안내': '과목 밖 · 덤' };
  var app = document.getElementById('app');
  var view = document.getElementById('view');
  var askEl = document.getElementById('ask');
  var D = null, BY = {}, LEC = {}, S = load(), askCb = null;

  /* ---------- 기록 ---------- */
  function load() {
    var s;
    try { s = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { s = {}; }
    if (!s || typeof s !== 'object') s = {};
    if (!s.hist || typeof s.hist !== 'object') s.hist = {};
    s.font = +s.font || 0;
    return s;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 저장 못 해도 풀기는 된다 */ } }
  function rec(id, ok) {
    var h = S.hist[id] || (S.hist[id] = { n: 0, c: 0 });
    h.n++; if (ok) h.c++;
    h.last = ok ? 1 : 0; h.t = Date.now();
  }
  function isWrong(id) { var h = S.hist[id]; return !!h && h.last === 0; }
  function isRight(id) { var h = S.hist[id]; return !!h && h.last === 1; }
  function stats(list) {
    var s = { total: list.length, seen: 0, right: 0, wrong: 0 };
    list.forEach(function (id) { var h = S.hist[id]; if (!h) return; s.seen++; if (h.last === 1) s.right++; else s.wrong++; });
    return s;
  }

  /* ---------- 작은 도구 ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function norm(s) { return String(s == null ? '' : s).replace(/[\s·.,'"‘’“”()\-~]/g, '').toLowerCase(); }
  function allIds() { return D.items.map(function (q) { return q.id; }); }
  function blank(a) { return !a || a.v == null || a.v === ''; }
  function judge(q, v) {
    if (q.type === 'short') {                                // 띄어쓰기·기호 차이는 같은 답. 은행에 적어 둔 다른 표기(accept)도 같은 답
      var n = norm(v);
      return n !== '' && (n === norm(q.ans) || (q.accept || []).some(function (x) { return norm(x) === n; }));
    }
    return v === q.ans;
  }
  /* 문제 꼴 이름: 은행에 꼴(form — 사례형·빈칸 채우기…)이 적혀 있으면 그 이름, 없으면 기본 유형 */
  function kindOf(q) { return q.form || KIND[q.type]; }
  /* 문제 아래 상자: ㄱ.ㄴ.ㄷ. 으로 시작하면 〈보기〉, 아니면 상황 설명 */
  function boxHtml(q) {
    if (!q.box || !q.box.length) return '';
    var pick = /^[ㄱ-ㅎ][.)]/.test(q.box[0]), h = '<div class="qbox" role="group" aria-label="' + (pick ? '보기 글' : '상황') + '"><p class="qbox-k" aria-hidden="true">' + (pick ? '보기' : '상황') + '</p><ul>';
    q.box.forEach(function (x) { h += '<li>' + esc(x) + '</li>'; });
    return h + '</ul></div>';
  }
  function ansText(q) { return q.type === 'opts' ? q.opts[q.ans] : q.ans; }
  function myText(q, a) {
    if (blank(a)) return '답을 내지 않았어요';
    return q.type === 'opts' ? q.opts[a.v] : a.v;
  }
  function noteOf(q) {
    var n = (q.note || '').trim();
    if (!n) return '';
    if (q.type === 'opts' && q.opts[q.ans].indexOf(n) === 0) return '';      // 풀이가 정답 보기 글과 같으면 되풀이하지 않는다
    if (q.type === 'short' && norm(n) === norm(q.ans)) return '';
    return n;
  }
  function ym(d) { var m = /^(\d{4})-(\d{2})/.exec(d || ''); return m ? (+m[1]) + '년 ' + (+m[2]) + '월' : ''; }
  function applyFont() { document.documentElement.setAttribute('data-font', String(S.font || 0)); }

  /* ---------- 화면 바꾸기 ---------- */
  function show(html, cls, keep) {
    document.body.className = cls || '';
    view.className = keep ? 'still' : '';        // 같은 화면을 다시 그릴 때(답을 고른 직후)는 떠오르는 움직임 없이 바로
    view.innerHTML = html;
    if (!keep) window.scrollTo(0, 0);
  }
  function go(h) { if ((location.hash || '#/') === h) route(); else location.hash = h; }
  function route() {
    var h = location.hash || '#/', m;
    closeAsk();
    if (h === '#/play') return play();
    if (h === '#/result') return result();
    // 소개 화면에서 넘어오는 주소: #/start/today(바로 풀기), #/to/s-subjects(대시보드의 그 자리로)
    if ((m = /^#\/start\/([a-z]+)(?:\/(.+))?$/.exec(h))) return startFromLink(m[1], m[2]);
    if ((m = /^#\/to\/([\w-]+)$/.exec(h))) { home(); return jump(m[1]); }
    return home();
  }
  function startFromLink(kind, arg) {
    var c = S.cur;
    // 풀던 문제가 있으면 말없이 버리지 않는다 — 대시보드에서 「이어서 풀기 / 그만두기」를 고르게 한다
    if (['today', 'wrong', 'sheet', 'mock', 'subject', 'lecture'].indexOf(kind) < 0 || (c && !c.done && Object.keys(c.a).length)) return location.replace('#/');
    try { arg = arg ? decodeURIComponent(arg) : null; } catch (e) { arg = null; }
    startSession(kind, arg, true);
  }
  function jump(id) {
    var el = document.getElementById(id);
    if (!el) return;
    if (el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    try { el.focus({ preventScroll: true }); } catch (e) { /* 옛 브라우저 */ }
  }
  function askBox(msg, yes, cb) {
    askCb = cb;
    askEl.innerHTML = '<div class="ask-in" role="dialog" aria-modal="true" aria-label="확인"><p>' + esc(msg) + '</p>'
      + '<div class="btn-row"><button type="button" class="btn" data-act="ask-no">아니요</button>'
      + '<button type="button" class="btn primary" data-act="ask-yes">' + esc(yes) + '</button></div></div>';
    askEl.hidden = false;
    var b = askEl.querySelector('[data-act="ask-yes"]');
    if (b) b.focus();
  }
  function closeAsk() { askEl.hidden = true; askEl.innerHTML = ''; askCb = null; }

  /* ---------- 묶음 만들기 ---------- */
  function startSession(kind, arg, fromLink) {
    var all = allIds(), list = [], label = '', sheet = false, n;
    // 주소로 들어온 시작(fromLink)은 뒤로 가기에 남기지 않는다 — 뒤로 눌렀을 때 새 묶음이 또 시작되지 않게
    var move = fromLink ? function (h) { location.replace(h); } : go;
    if (kind === 'today') {
      // 틀렸던 문제 조금(3개까지) + 아직 안 푼 문제 → 모자라면 나머지
      var wrong = shuffle(all.filter(isWrong)), fresh = shuffle(all.filter(function (id) { return !S.hist[id]; })), right = shuffle(all.filter(isRight));
      list = shuffle(wrong.slice(0, 3).concat(fresh, wrong.slice(3), right).slice(0, D.today));
      label = '오늘의 ' + list.length + '문제';
    } else if (kind === 'subject') {
      list = shuffle(all.filter(function (id) { return BY[id].subject === arg; }));
      label = arg;
    } else if (kind === 'lecture') {
      n = +arg;
      list = all.filter(function (id) { return BY[id].lecture === n && BY[id].from === 'lecture'; })
        .concat(all.filter(function (id) { return BY[id].lecture === n && BY[id].from !== 'lecture'; }));
      label = '제' + n + '강 ' + (LEC[n] ? LEC[n].subject : '');
    } else if (kind === 'wrong') {
      list = shuffle(all.filter(isWrong));
      label = '틀린 문제 다시 풀기';
    } else if (kind === 'again') {
      list = shuffle((arg || []).filter(function (id) { return BY[id]; }));
      label = '틀린 문제 다시 풀기';
    } else if (kind === 'sheet') {
      // 은행에 든 과목별 문제 수 비율대로 뽑아(과목마다 적어도 하나) 과목 순서로 늘어놓는다 — 시험지처럼.
      // 실제 시험의 과목별 문항 수는 알려져 있지 않아, 은행 비율을 따른다.
      n = Math.min(+arg || 10, all.length);
      var pools = D.subjects.map(function (s) { return shuffle(all.filter(function (id) { return BY[id].subject === s; })); });
      var quota = pools.map(function (p) { return Math.min(p.length, Math.max(1, Math.floor(p.length / all.length * n))); });
      var total = quota.reduce(function (x, y) { return x + y; }, 0);
      while (total !== n) {
        // 모자라면 남은 문제가 가장 많은 과목에 하나 더, 넘치면 가장 많이 받은 과목에서 하나 덜
        var best = -1;
        for (var p = 0; p < pools.length; p++) {
          if (total < n) { if (quota[p] < pools[p].length && (best < 0 || pools[p].length - quota[p] > pools[best].length - quota[best])) best = p; }
          else if (quota[p] > 1 && (best < 0 || quota[p] > quota[best])) best = p;
        }
        if (best < 0) break;
        quota[best] += total < n ? 1 : -1;
        total += total < n ? 1 : -1;
      }
      pools.forEach(function (pool, i) { list = list.concat(pool.slice(0, quota[i])); });
      label = '시험지 ' + list.length + '문제';
      sheet = true;
    } else if (kind === 'mock') {
      // 만들어 둔 모의고사 한 회 — 문제 순서는 만든 그대로(보기 순서만 아래에서 섞는다), 시험지처럼 다 풀고 채점
      var st = (D.sets || []).filter(function (x) { return x.no === +arg; })[0];
      if (st && st.ids.every(function (id) { return BY[id]; })) { list = st.ids.slice(); label = st.title; sheet = true; }
    }
    if (!list.length) return move('#/');
    var perm = {};
    list.forEach(function (id) {
      var q = BY[id];
      if (q.type === 'opts') perm[id] = shuffle(q.opts.map(function (_, i) { return i; }));
    });
    S.cur = { kind: kind, label: label, sheet: sheet, ids: list, perm: perm, i: 0, a: {}, done: false, t: Date.now() };
    save();
    move('#/play');
  }

  /* ---------- 대시보드 (푸는 화면의 처음) ----------
     휴대폰: 위 띠(이름·소개로 가기) → 사진 머리(오늘의 문제) → 내 기록 → 과목별 → 강의별 → 시험지 → 알아 두세요.
     PC: 왼쪽에 메뉴가 서고, 아래 구역이 두 칸(과목·강의 | 시험지·알아 두세요)으로 놓인다. */
  var LOGO = '<svg viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="23" r="22" fill="none" stroke="currentColor" stroke-opacity=".55" stroke-width="1.4"/>'
    + '<ellipse cx="20" cy="33" rx="8" ry="2" fill="currentColor" opacity=".5"/><path d="M20 33V11" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'
    + '<path d="M21 11.4l12.5 4.8L21 21.2z" fill="#F6C83B"/></svg>';     // 홈페이지 로고와 같은 그림
  /* 오늘 푼 문제 고리 — 오늘(이 기기의 날짜) 답을 낸 문제 수를 「오늘의 문제」 수에 견준다. 채워도 더 풀 수 있다(막지 않는다). */
  /* 만들어 둔 모의고사(은행의 sets)를 문제 순서 그대로 — 시험지처럼 다 풀고 한꺼번에 채점한다 */
  function mockHtml() {
    var sets = (D.sets || []).filter(function (s) { return s.ids.every(function (id) { return BY[id]; }); });
    if (!sets.length) return '';
    var any = false;
    var h = '<h3>모의고사 그대로 풀기</h3><p>만들어 둔 모의고사를 문제 순서 그대로 풀어요. 보기 순서는 풀 때마다 섞어요.</p><div class="btn-col">';
    sets.forEach(function (s) {
      var done = s.ids.every(function (id) { return !!S.hist[id]; });
      var right = s.ids.filter(function (id) { return S.hist[id] && S.hist[id].last === 1; }).length;
      if (done) any = true;
      h += '<button type="button" class="btn" data-act="start" data-kind="mock" data-arg="' + s.no + '">' + esc(s.title)
        + ' · ' + (done ? right + ' / ' + s.ids.length : s.ids.length + '문제') + '</button>';
    });
    return h + '</div>' + (any ? '<p class="fine">「7 / 10」 같은 숫자는 그 회차 문제를 마지막으로 풀었을 때 맞힌 수예요.</p>' : '');
  }
  function ringHtml(all, goal) {
    var t0 = new Date(); t0.setHours(0, 0, 0, 0);
    var n = all.filter(function (id) { var h = S.hist[id]; return !!h && h.t >= +t0; }).length;
    var C = 2 * Math.PI * 52, part = Math.min(1, n / goal) * C;
    return '<div class="ring" role="img" aria-label="오늘 푼 문제 ' + n + '개. 오늘의 문제는 ' + goal + '개예요.">'
      + '<svg viewBox="0 0 120 120" aria-hidden="true"><circle class="ring-bg" cx="60" cy="60" r="52"/>'
      + (n ? '<circle class="ring-fg" cx="60" cy="60" r="52" stroke-dasharray="' + part.toFixed(1) + ' ' + C.toFixed(1) + '"/>' : '') + '</svg>'
      + '<span aria-hidden="true"><b>' + n + '</b><i>/ ' + goal + '</i></span><small aria-hidden="true">' + (n >= goal ? '오늘 몫을 채웠어요' : '오늘 푼 문제') + '</small></div>';
  }
  var BUBBLE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5c-5 0-9 3.2-9 7.2 0 2.6 1.7 4.9 4.2 6.2l-.8 3.1c-.1.5.4.8.8.6l3.7-2.4c.4 0 .7.1 1.1.1 5 0 9-3.3 9-7.4s-4-7.4-9-7.4z" fill="currentColor"/></svg>';
  /* 「카톡으로 매일 받기」 신청 칸 — 대시보드와 결과 화면에 같은 것을 쓴다. 설정(data.json 의 daily)이 없으면 그리지 않는다.
     신청 단추를 한 번 누른 기기에는 권유를 되풀이하지 않고 한 줄만 남긴다. pending = 미리 보기에서 신청 주소가 아직 없는 상태. */
  function dailyBox(id) {
    var d = D.daily, lite = !id;      // 결과 화면(id 없음)에서는 옅은 칸 — 「틀린 문제 다시 풀기」가 먼저 보이게
    if (!d) return '';
    var done = !!S.daily && !d.pending;
    if (done && lite) return '';
    var open = '<section class="dailybox' + (lite ? ' lite' : '') + (done ? ' done' : '') + '"' + (id ? ' id="' + id + '" tabindex="-1"' : '') + ' aria-label="카톡으로 매일 받기 신청">';
    if (done) {
      return open + '<p>' + esc(d.done) + '</p><a href="' + esc(d.url) + '" target="_blank" rel="noopener" data-act="daily">카카오톡 채널 다시 열기</a></section>';
    }
    var cls = 'btn' + (lite ? '' : ' sun');
    return open + '<h2>' + esc(d.title) + '</h2><p>' + esc(d.lead) + '</p>'
      + (d.pending
        ? '<span class="' + cls + ' off" aria-disabled="true">' + BUBBLE + esc(d.button) + '</span><p class="fine">미리 보기 안내 · 카카오톡 채널 주소가 아직 없어서 단추가 꺼져 있어요.</p>'
        : '<a class="' + cls + '" href="' + esc(d.url) + '" target="_blank" rel="noopener" data-act="daily">' + BUBBLE + esc(d.button) + '</a>')
      + (d.note ? '<p class="fine">' + esc(d.note) + '</p>' : '') + '</section>';
  }
  function home() {
    var all = allIds(), st = stats(all), c = S.cur && !S.cur.done ? S.cur : null, n = Math.min(D.today, all.length), h = '';
    h += '<div class="dash-wrap"><aside class="side"><a class="brand" href="index.html" aria-label="이지파크 문제 풀기 소개로 가기">' + LOGO + '<span>이지파크<small>문제 풀기</small></span></a>'
      + '<nav class="side-nav" aria-label="바로 가기">'
      + '<button type="button" class="go" data-act="start" data-kind="today">오늘의 ' + n + '문제 풀기</button>'
      + '<button type="button" data-act="jump" data-arg="s-record">내 기록</button>'
      + '<button type="button" data-act="jump" data-arg="s-subjects">과목별로 풀기</button>'
      + (D.lectures.length ? '<button type="button" data-act="jump" data-arg="s-lectures">강의별로 풀기</button>' : '')
      + '<button type="button" data-act="jump" data-arg="s-sheet">' + ((D.sets || []).length ? '시험지·모의고사' : '시험지처럼 풀기') + '</button>'
      + (D.daily ? '<button type="button" data-act="jump" data-arg="s-daily">카톡으로 받기</button>' : '')
      + '<button type="button" data-act="jump" data-arg="s-about">알아 두세요</button></nav>'
      + '<a class="side-back" href="index.html">문제 풀기 소개</a></aside><div class="main">';

    h += '<div class="dash-top"><header class="banner"><div class="banner-in"><div class="banner-top"><p class="eyebrow">2급 지도자 필기 · 연습 문제 ' + all.length + '개</p>';
    if (c) {
      h += '<h1>풀던 문제가 있어요</h1><p class="lead">' + esc(c.label) + ' · ' + (c.i + 1) + ' / ' + c.ids.length + '</p>' + ringHtml(all, n) + '</div>'
        + '<div class="banner-btns"><button type="button" class="btn sun" data-act="resume">이어서 풀기</button><button type="button" class="btn line" data-act="drop">그만두기</button></div>';
    } else {
      h += '<h1>오늘의 ' + n + '문제</h1><p class="lead">틀렸던 문제와 아직 안 푼 문제를 섞어 드려요. 풀면 바로 정답과 근거 원문이 나와요.</p>' + ringHtml(all, n) + '</div>'
        + '<div class="banner-btns"><button type="button" class="btn sun" data-act="start" data-kind="today">오늘의 ' + n + '문제 풀기</button>'
        + (st.wrong ? '<button type="button" class="btn line" data-act="start" data-kind="wrong">틀린 문제 다시 풀기 · ' + st.wrong + '개</button>' : '') + '</div>';
    }
    h += (D.photo_credit ? '<span class="stock">' + esc(D.photo_credit) + '</span>' : '') + '</div></header>';

    h += '<section class="tally" id="s-record" tabindex="-1" aria-label="내 기록">'
      + '<div><b>' + st.seen + '</b><span>푼 문제<small>전체 ' + st.total + '개</small></span></div>'
      + '<div><b>' + st.right + '</b><span>맞힌 문제</span></div>'
      + '<div class="' + (st.wrong ? 'hot' : '') + '"><b>' + st.wrong + '</b><span>다시 풀 문제</span></div></section></div>';

    h += '<div class="cols"><div class="col">';
    h += '<h2 class="sec-h" id="s-subjects" tabindex="-1">과목별로 풀기</h2><div class="rows">';
    D.subjects.forEach(function (s) {
      var ids = all.filter(function (id) { return BY[id].subject === s; }), x = stats(ids);
      h += '<button type="button" class="row" data-act="start" data-kind="subject" data-arg="' + esc(s) + '">'
        + '<span class="row-t"><b>' + esc(s) + '</b>' + (SUB_NOTE[s] ? '<small>' + SUB_NOTE[s] + '</small>' : '') + '</span>'
        + '<span class="row-n"><b>' + ids.length + '</b>문제</span>'
        + '<span class="bar" aria-hidden="true"><i style="width:' + Math.round(x.right / ids.length * 100) + '%"></i></span>'
        + '<span class="row-s">' + (x.seen ? x.right + '문제 맞힘' + (x.wrong ? ' · ' + x.wrong + '문제 다시' : '') : '아직 안 풀었어요') + '</span></button>';
    });
    h += '</div>';

    if (D.lectures.length) {
      h += '<h2 class="sec-h" id="s-lectures" tabindex="-1">강의별로 풀기<small>강의마다 확인 문제를 풀어요.</small></h2><div class="lecs">';
      D.lectures.forEach(function (l) {
        var ids = all.filter(function (id) { return BY[id].lecture === l.no; }), x = stats(ids);
        if (!ids.length) return;
        h += '<button type="button" class="lec' + (x.right === ids.length ? ' done' : '') + '" data-act="start" data-kind="lecture" data-arg="' + l.no + '">'
          + '<span class="no">제' + l.no + '강</span><b>' + esc(l.subject) + '</b>'
          + '<span class="st">' + (x.right === ids.length ? '모두 맞힘' : ids.length + '문제' + (x.seen ? ' · ' + x.right + ' 맞힘' : '')) + '</span></button>';
      });
      h += '</div>';
    }

    h += '</div><div class="col"><section class="paperbox" id="s-sheet" tabindex="-1"><h2>시험지처럼 풀기</h2><p>정답을 바로 보여 주지 않아요. 다 풀고 나서 한꺼번에 채점해요.</p><div class="btn-row">';
    var seen = {};
    D.sheets.forEach(function (n) {
      n = Math.min(n, all.length);
      if (seen[n]) return; seen[n] = 1;
      h += '<button type="button" class="btn primary" data-act="start" data-kind="sheet" data-arg="' + n + '">' + n + '문제</button>';
    });
    h += '</div>' + mockHtml() + '</section>' + dailyBox('s-daily');

    h += '<section class="about" id="s-about" tabindex="-1"><h2>알아 두세요</h2><ul>'
      + '<li>연습용 문제예요. 기출 문제가 아니고, 실제 시험의 문항 수·배점·형식과 다를 수 있어요.</li>'
      + '<li>문제마다 근거가 되는 규정 원문을 함께 보여 드려요.</li>'
      + (D.checked ? '<li>' + ym(D.checked) + '에 원문과 대조해 확인한 문제예요.</li>' : '')
      + '</ul>';
    if (D.basis && D.basis.length) {
      h += '<details><summary>문제를 만든 기준 보기</summary><ul class="basis">' + D.basis.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul></details>';
    }
    h += '<div class="tools"><button type="button" data-act="font">글자 크기 바꾸기</button>'
      + (st.seen ? '<button type="button" data-act="reset">기록 지우기</button>' : '')
      + (D.photo_url ? '<a href="' + esc(D.photo_url) + '">사진 출처</a>' : '')
      + '<a href="index.html">문제 풀기 소개</a>'
      + '<a href="' + esc(D.home || '/') + '">이지파크 홈페이지</a></div></section>';
    h += '</div></div></div></div>';
    show(h, 'dash');
  }

  /* ---------- 푸는 화면 ---------- */
  function mark(chosen, judged, correct) {
    if (!judged) return chosen ? ' on' : '';
    return (correct ? ' good' : '') + (chosen ? ' chosen' : '') + (chosen && !correct ? ' bad' : '');
  }
  function answerHtml(c, q, a, judged) {
    var v = a ? a.v : null, h = '';
    if (q.type === 'ox') {
      h = '<div class="ox" role="group" aria-label="O 또는 X 고르기">';
      ['O', 'X'].forEach(function (x) {
        h += '<button type="button" class="oxb' + mark(x === v, judged, x === q.ans) + '" data-act="pick" data-v="' + x + '"' + (judged ? ' disabled' : '')
          + ' aria-pressed="' + (x === v) + '" aria-label="' + (x === 'O' ? 'O, 맞는 말' : 'X, 틀린 말') + '"><b>' + OXSVG[x] + '</b><span>' + (x === 'O' ? '맞는 말' : '틀린 말') + '</span></button>';
      });
      return h + '</div>';
    }
    if (q.type === 'opts') {
      var order = c.perm[q.id] || q.opts.map(function (_, i) { return i; });
      h = '<div class="opts" role="group" aria-label="보기 고르기">';
      order.forEach(function (oi, pos) {
        h += '<button type="button" class="opt' + mark(oi === v, judged, oi === q.ans) + '" data-act="pick" data-v="' + oi + '"' + (judged ? ' disabled' : '')
          + ' aria-pressed="' + (oi === v) + '"><span class="num">' + CIR[pos] + '</span><span class="txt">' + esc(q.opts[oi]) + '</span></button>';
      });
      return h + '</div>';
    }
    return '<div class="short"><label for="sa">답을 써 보세요</label>'
      + '<input id="sa" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" value="' + esc(v || '') + '"' + (judged ? ' readonly' : '') + '>'
      + (!judged && !c.sheet ? '<button type="button" class="btn green" data-act="short">정답 확인</button>' : '') + '</div>';
  }
  function refsHtml(q) {
    var h = '<div class="refs"><h3>근거 원문</h3>';
    q.refs.forEach(function (r) { h += '<figure><figcaption>' + esc(r.ref) + '</figcaption><blockquote>' + esc(r.quote) + '</blockquote></figure>'; });
    return h + '</div>';
  }
  function explainHtml(q) {
    var note = noteOf(q), h = '';
    if (note) h += '<p class="note2"><b>풀이</b>' + esc(note) + '</p>';
    h += refsHtml(q);
    if (q.lecture && LEC[q.lecture]) h += '<p class="again">다시 볼 강의 · 제' + q.lecture + '강 ' + esc(LEC[q.lecture].subject) + '</p>';
    return h;
  }
  function whyHtml(q, a) {
    var h = '<section class="why" id="why" tabindex="-1" aria-label="채점 결과와 풀이">';
    if (a.ok === null) {
      h += '<p class="verdict wait"><b>정답은 「' + esc(q.ans) + '」</b></p>'
        + '<div class="selfmark"><p>내가 떠올린 답과 같았나요?</p><div class="btn-row">'
        + '<button type="button" class="btn green" data-act="self" data-v="1">맞았어요</button>'
        + '<button type="button" class="btn" data-act="self" data-v="0">틀렸어요</button></div></div>';
    } else {
      h += '<p class="verdict ' + (a.ok ? 'ok' : 'no') + '"><i aria-hidden="true">' + (a.ok ? '○' : '／') + '</i><b>' + (a.ok ? '맞았어요' : '틀렸어요') + '</b></p>'
        + '<p class="right">정답 <mark>' + esc(ansText(q)) + '</mark></p>';
    }
    return h + explainHtml(q) + '</section>';
  }
  function play(keep) {
    var c = S.cur;
    if (!c || c.done || !c.ids.length) return go('#/');
    var n = c.ids.length, id = c.ids[c.i], q = BY[id], a = c.a[id], last = c.i === n - 1;
    var judged = !c.sheet && !!a && a.ok !== undefined;      // 바로 채점: 답을 낸 뒤(ok 가 true·false·null)
    var h = '<div class="play"><header class="pbar">'
      + '<button type="button" class="ib" data-act="quit" aria-label="그만하고 처음으로"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>'
      + '<div class="prog"><span class="lab">' + esc(c.label) + '</span><span class="cnt"><b>' + (c.i + 1) + '</b> / ' + n + '</span>'
      + '<span class="track" aria-hidden="true"><i style="width:' + Math.round((c.i + 1) / n * 100) + '%"></i></span></div>'
      + '<button type="button" class="ib txt" data-act="font" aria-label="글자 크기 바꾸기">가</button></header>'
      + '<article class="sheet"><p class="qmeta"><span>' + esc(q.subject) + '</span><span>' + esc(kindOf(q)) + '</span></p>'
      + '<h1 class="q"><span class="qn">' + (c.i + 1) + '.</span>' + esc(q.q) + '</h1>' + boxHtml(q)
      + answerHtml(c, q, a, judged) + (judged ? whyHtml(q, a) : '') + '</article><footer class="pfoot">';
    if (c.sheet) {
      h += '<div class="btn-row"><button type="button" class="btn" data-act="prev"' + (c.i ? '' : ' disabled') + '>이전</button>'
        + (last ? '<button type="button" class="btn sun" data-act="grade">채점하기</button>' : '<button type="button" class="btn primary" data-act="next">다음</button>') + '</div>';
    } else if (judged && a.ok !== null) {
      h += '<button type="button" class="btn primary" data-act="next">' + (last ? '결과 보기' : '다음 문제') + '</button>';
    } else if (!judged) {
      h += '<button type="button" class="btn ghost" data-act="skip">잘 모르겠어요 · 정답 보기</button>';
    }
    h += '</footer></div>';
    show(h, 'playing', keep);
    if (keep && judged) {
      var w = document.getElementById('why');
      if (w) {
        try { w.focus({ preventScroll: true }); } catch (e) { /* 옛 브라우저 */ }
        if (w.scrollIntoView) w.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  }
  function here() { var c = S.cur; return { c: c, id: c.ids[c.i], q: BY[c.ids[c.i]], a: c.a[c.ids[c.i]] }; }
  function settled(x) { return !x.c.sheet && !!x.a && x.a.ok !== undefined; }
  function pick(v) {
    var x = here();
    if (x.q.type === 'opts') v = +v;
    if (x.c.sheet) { x.c.a[x.id] = { v: v }; save(); return play(true); }
    if (settled(x)) return;
    var ok = judge(x.q, v);
    x.c.a[x.id] = { v: v, ok: ok }; rec(x.id, ok); save(); play(true);
  }
  function submitShort() {
    var x = here(), el = document.getElementById('sa'), v = el ? el.value.trim() : '';
    if (x.c.sheet || settled(x)) return;
    if (judge(x.q, v)) { x.c.a[x.id] = { v: v, ok: true }; rec(x.id, true); }
    else x.c.a[x.id] = { v: v, ok: null };                   // 글자가 다르면 스스로 맞춰 보게 한다(띄어쓰기·맞춤법 차이)
    save(); play(true);
  }
  function selfMark(ok) {
    var x = here();
    if (!x.a || x.a.ok !== null) return;
    x.a.ok = ok; rec(x.id, ok); save(); play(true);
  }
  function skip() {
    var x = here();
    if (x.c.sheet || settled(x)) return;
    x.c.a[x.id] = { v: null, ok: false }; rec(x.id, false); save(); play(true);
  }
  function next() {
    var c = S.cur;
    if (c.i < c.ids.length - 1) { c.i++; save(); play(); }
    else if (!c.sheet) { c.done = true; save(); go('#/result'); }
  }
  function prev() { var c = S.cur; if (c.i > 0) { c.i--; save(); play(); } }
  function grade() {
    var c = S.cur;
    c.ids.forEach(function (id) {
      var a = c.a[id] || (c.a[id] = { v: null });
      a.ok = blank(a) ? false : judge(BY[id], a.v);
      rec(id, a.ok);
    });
    c.done = true; save(); go('#/result');
  }
  function gradeAsk() {
    var c = S.cur, n = c.ids.filter(function (id) { return blank(c.a[id]); }).length;
    if (n) askBox('안 푼 문제가 ' + n + '개 있어요. 그대로 채점할까요?', '채점하기', grade); else grade();
  }

  /* ---------- 결과 ---------- */
  function result(keep) {
    var c = S.cur;
    if (!c) return go('#/');
    if (!c.done) return go('#/play');
    var n = c.ids.length, okOf = function (id) { return !!c.a[id] && c.a[id].ok === true; };
    var right = c.ids.filter(okOf).length, wrong = n - right, h = '';
    h += '<header class="rhead"><p class="eyebrow">' + esc(c.label) + '</p>'
      + '<div class="score"><b>' + right + '</b><span>/ ' + n + '</span></div>'
      + '<p class="rmsg">' + (wrong ? n + '문제 가운데 ' + right + '문제를 맞혔어요.' : n + '문제를 모두 맞혔어요.') + '</p><ul class="rsub">';
    D.subjects.forEach(function (s) {
      var ids = c.ids.filter(function (id) { return BY[id].subject === s; });
      if (ids.length) h += '<li><span>' + esc(s) + '</span><b>' + ids.filter(okOf).length + ' / ' + ids.length + '</b></li>';
    });
    h += '</ul></header><div class="wrap"><div class="btn-col top">';
    if (wrong) h += '<button type="button" class="btn sun" data-act="again">틀린 ' + wrong + '문제 다시 풀기</button>';
    h += '<button type="button" class="btn' + (wrong ? '' : ' primary') + '" data-act="home">처음으로</button></div>' + dailyBox();
    h += '<h2 class="sec-h">문제별로 보기<small>틀린 문제는 펼쳐 두었어요.</small></h2><ol class="rlist">';
    c.ids.forEach(function (id, i) {
      var q = BY[id], a = c.a[id], ok = okOf(id);
      h += '<li class="' + (ok ? 'ok' : 'no') + '"><details' + (ok ? '' : ' open') + '><summary><i aria-hidden="true">' + (ok ? '○' : '／') + '</i>'
        + '<span><span class="sr">' + (ok ? '맞음' : '틀림') + '. </span>' + (i + 1) + '. ' + esc(q.q) + '</span></summary><div class="rbody">' + boxHtml(q)
        + (ok ? '' : '<p class="mine">내 답 <b>' + esc(myText(q, a)) + '</b></p>')
        + '<p class="right">정답 <mark>' + esc(ansText(q)) + '</mark></p>' + explainHtml(q)
        + (q.type === 'short' && !blank(a) ? '<button type="button" class="fix" data-act="fix" data-id="' + esc(id) + '">' + (ok ? '틀린 것으로 고치기' : '내 답도 맞아요 · 맞은 것으로 고치기') + '</button>' : '')
        + '</div></details></li>';
    });
    h += '</ol></div>';
    var was = keep ? [].map.call(view.querySelectorAll('.rlist details'), function (d) { return d.open; }) : null;
    show(h, 'resulting', keep);
    if (was) [].forEach.call(view.querySelectorAll('.rlist details'), function (d, i) { d.open = !!was[i]; });     // 고치기를 눌러도 펼친 칸은 그대로
  }
  function fix(id) {
    var a = S.cur.a[id], h = S.hist[id];
    if (!a) return;
    a.ok = !a.ok;
    if (h) { h.c = Math.max(0, h.c + (a.ok ? 1 : -1)); h.last = a.ok ? 1 : 0; }
    save(); result(true);
  }

  /* ---------- 누르기 ---------- */
  app.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!b || b.disabled) return;
    var act = b.getAttribute('data-act'), v = b.getAttribute('data-v');
    if (act === 'ask-yes') { var cb = askCb; closeAsk(); if (cb) cb(); return; }
    if (act === 'ask-no') return closeAsk();
    if (act === 'reload') return location.reload();
    if (act === 'font') { S.font = ((S.font || 0) + 1) % 3; save(); return applyFont(); }
    if (act === 'start') return startSession(b.getAttribute('data-kind'), b.getAttribute('data-arg'));
    if (act === 'jump') return jump(b.getAttribute('data-arg'));
    if (act === 'daily') { S.daily = Date.now(); return save(); }      // 링크는 그대로 열린다. 칸은 다음에 그릴 때 한 줄로 줄어든다
    if (act === 'resume') return go('#/play');
    if (act === 'drop') { S.cur = null; save(); return home(); }
    if (act === 'reset') {
      return askBox('이 기기에 남은 풀이 기록을 모두 지울까요? 지우면 되돌릴 수 없어요.', '지우기', function () { S = { hist: {}, font: S.font, daily: S.daily }; save(); home(); });
    }
    if (act === 'home' || act === 'quit') return go('#/');
    if (act === 'again') {
      var c = S.cur;
      return startSession('again', c.ids.filter(function (id) { return !(c.a[id] && c.a[id].ok === true); }));
    }
    if (act === 'fix') return fix(b.getAttribute('data-id'));
    if (!S.cur || S.cur.done) return;
    if (act === 'pick') return pick(v);
    if (act === 'short') return submitShort();
    if (act === 'self') return selfMark(v === '1');
    if (act === 'skip') return skip();
    if (act === 'next') return next();
    if (act === 'prev') return prev();
    if (act === 'grade') return gradeAsk();
  });
  view.addEventListener('input', function (e) {
    var c = S.cur;
    if (e.target.id !== 'sa' || !c || c.done || !c.sheet) return;
    c.a[c.ids[c.i]] = { v: e.target.value.trim() };
    save();
  });
  view.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || e.target.id !== 'sa' || !S.cur || S.cur.done) return;
    e.preventDefault();
    if (S.cur.sheet) { if (S.cur.i < S.cur.ids.length - 1) next(); } else submitShort();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !askEl.hidden) closeAsk(); });

  /* ---------- 시작 ---------- */
  applyFont();
  fetch('data.json?v=' + encodeURIComponent(app.getAttribute('data-version') || ''))
    .then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
    .then(function (d) {
      D = d;
      d.items.forEach(function (q) { BY[q.id] = q; });
      d.lectures.forEach(function (l) { LEC[l.no] = l; });
      if (S.cur && (!S.cur.ids || S.cur.ids.some(function (id) { return !BY[id]; }))) { S.cur = null; save(); }   // 은행이 바뀌어 없는 문제가 섞인 묶음은 버린다
      window.addEventListener('hashchange', route);
      route();
    })
    .catch(function () {
      view.innerHTML = '<div class="boot"><h1>문제를 불러오지 못했어요</h1><p>인터넷 연결을 확인하고 다시 열어 주세요.</p>'
        + '<p><button type="button" class="btn sun" data-act="reload">다시 열기</button></p></div>';
    });
})();
