/* 이지파크 앱 — 구장 찾기 · 구장 상세 · 스코어카드 · 규칙 · 더보기.
   서버·가입 없음. 점수와 단골 구장은 이 기기(localStorage)에만 저장한다. 위치는 '내 주변'을 누를 때만 쓰고 어디에도 보내지 않는다.
   구장 값은 data.json(build_app.py 가 검증된 구장 JSON 에서 만든 것)만 쓴다 — 여기서 사실 문장을 지어내지 않는다. */
(function () {
  'use strict';

  var view = document.getElementById('view');
  var toastEl = document.getElementById('toast');
  var D = null;
  var UA = navigator.userAgent || '';
  var IS_KAKAO = /KAKAOTALK/i.test(UA);
  var IS_INAPP = IS_KAKAO || /NAVER\(inapp|BAND\/|Line\/|FBAN|FBAV|Instagram|DaumApps/i.test(UA);
  var IS_IOS = /iPhone|iPad|iPod/i.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var IS_ANDROID = /Android/i.test(UA);
  var IS_STANDALONE = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  var installEvent = null;
  var STALE_DAYS = 90;
  var WEEK = ['일', '월', '화', '수', '목', '금', '토'];
  var SIDO = ['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '경기', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'];

  // ---------- 그림 기호 ----------
  function svg(body) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>'; }
  var IC = {
    search: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/>'),
    pin: svg('<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
    phone: svg('<path d="M6.6 3h3l1.5 4.2-2 1.5a12 12 0 0 0 6.2 6.2l1.5-2 4.2 1.5v3a2 2 0 0 1-2.2 2A17 17 0 0 1 4.6 5.2 2 2 0 0 1 6.6 3z"/>'),
    route: svg('<path d="M3 11l18-8-8 18-2-8z"/>'),
    map: svg('<path d="M9 4L3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>'),
    share: svg('<path d="M12 15V3M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>'),
    won: svg('<circle cx="12" cy="12" r="9"/><path d="M7.5 9l2 6 2.5-6 2.5 6 2-6M7 12h10"/>'),
    people: svg('<circle cx="9" cy="8" r="3.2"/><path d="M3 20c.6-3.6 3-5.5 6-5.5s5.4 1.9 6 5.5"/><path d="M16 5.2a3.2 3.2 0 0 1 0 5.6M18.5 14.8c1.5.8 2.3 2.4 2.6 5.2"/>'),
    flag: svg('<path d="M7 21V3l11 4.5L7 12"/>'),
    cal: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
    clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5.2l3.4 2"/>')
  };
  var TILE_IC = { '이용료': IC.won, '타지역 주민': IC.people, '규모': IC.flag, '쉬는 날': IC.cal, '운영 시간': IC.clock, '문의': IC.phone };
  var LOGO = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.5"/><path d="M17 29V11l10 4-10 4" fill="#f6c83b" stroke="#f6c83b" stroke-width="1.6" stroke-linejoin="round"/><path d="M17 29V11" stroke="#fff" stroke-width="2" stroke-linecap="round"/><ellipse cx="19" cy="30" rx="7" ry="1.6" fill="#fff" opacity=".45"/></svg>';

  // ---------- 저장 ----------
  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };
  var S = { q: '', sido: LS.get('ep-sido', ''), f: { verified: false, free: false, walkin: false, open: false }, pos: null, vmore: 8, more: 20, homeY: 0, prev: '' };

  // ---------- 도우미 ----------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function norm(s) { return String(s || '').replace(/\s/g, '').toLowerCase(); }
  function now() {
    try { return new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Seoul' })); } catch (e) { return new Date(); }
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function parts(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null; }
  function kdate(s) { var p = parts(s); return p ? p[0] + '년 ' + p[1] + '월 ' + p[2] + '일' : ''; }
  function sdate(s) { var p = parts(s); if (!p) return ''; return (p[0] === now().getFullYear() ? '' : p[0] + '년 ') + p[1] + '월 ' + p[2] + '일'; }
  function daysSince(s) {
    var p = parts(s); if (!p) return 0;
    var t = now(); var a = Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()); var b = Date.UTC(p[0], p[1] - 1, p[2]);
    return Math.round((a - b) / 86400000);
  }
  function checkedText(c) {
    var a = parts(c.ckMin), b = parts(c.ckMax);
    if (!a || !b) return '';
    if (c.ckMin === c.ckMax) return kdate(c.ckMin);
    if (a[0] === b[0]) return a[0] + '년 ' + a[1] + '월 ' + a[2] + '일~' + (a[1] === b[1] ? '' : b[1] + '월 ') + b[2] + '일';
    return kdate(c.ckMin) + '~' + kdate(c.ckMax);
  }
  function isStale(c) { return daysSince(c.ckMin) > STALE_DAYS; }
  function toast(msg, action, fn) {
    toastEl.innerHTML = esc(msg) + (action ? '<button type="button">' + esc(action) + '</button>' : '');
    toastEl.hidden = false;
    if (action) toastEl.querySelector('button').onclick = function () { toastEl.hidden = true; fn(); };
    clearTimeout(toast.t);
    toast.t = setTimeout(function () { toastEl.hidden = true; }, action ? 12000 : 3200);
  }
  function km(a, b, c, d) {
    var p = Math.PI / 180, x = (d - b) * p * Math.cos((a + c) / 2 * p), y = (c - a) * p;
    return Math.sqrt(x * x + y * y) * 6371;
  }
  function distText(v) { return v == null ? '' : (v < 1 ? Math.round(v * 1000) + 'm' : (v < 10 ? v.toFixed(1) : Math.round(v)) + 'km'); }
  function byId(id) { for (var i = 0; i < D.courses.length; i++) if (D.courses[i].id === id) return D.courses[i]; return null; }
  function rowById(id) { for (var i = 0; i < D.index.length; i++) if (D.index[i][0] === id) return D.index[i]; return null; }
  function favs() { return LS.get('ep-fav', []); }
  function isFav(id) { return favs().indexOf(id) >= 0; }
  function toggleFav(id) {
    var a = favs(), i = a.indexOf(id);
    if (i >= 0) a.splice(i, 1); else a.unshift(id);
    LS.set('ep-fav', a);
    return i < 0;
  }
  function cleanAddr(s) { return String(s || '').replace(/\([^)]*\)/g, ' ').replace(/번지\s*일원|\s일원/g, '').replace(/\s+/g, ' ').trim(); }
  function mapLinks(name, addr, lat, lng) {
    // 카카오맵 '지도 URL'(공식): 좌표가 있으면 도착지로 길찾기, 없으면 주소 검색. 네이버 지도는 웹 검색 주소.
    var q = encodeURIComponent(cleanAddr(addr) || name);
    var kakao = (lat && lng) ? 'https://map.kakao.com/link/to/' + encodeURIComponent(name) + ',' + lat + ',' + lng : 'https://map.kakao.com/link/search/' + q;
    return { kakao: kakao, naver: 'https://map.naver.com/p/search/' + q, route: !!(lat && lng) };
  }

  // ---------- 오늘 쉬는지 (요일로만) ----------
  // 문 닫은 구장(data/closures.json): upto = 끝나기 전의 안내(시작 전 포함), closedNow = 오늘이 닫는 기간 안
  function upto(c) { var x = c.closedNow; return x && (!x.until || ymd(now()) <= x.until) ? x : null; }
  function closedNow(c) { var x = upto(c); return x && (!x.from || ymd(now()) >= x.from) ? x : null; }
  function todayPill(c) {
    if (closedNow(c)) return ['closed', c.closedNow.label];
    if (c.offKind === 'none') return ['open', '정기 휴장 요일 없음'];
    if (c.offKind === 'text') return ['', (c.offOrd ? '조례상 휴관: ' : '정기 휴무: ') + c.offLabel];
    if (c.offKind === 'days') return c.off.indexOf(now().getDay()) >= 0 ? ['closed', c.offOrd ? '오늘 조례상 휴관일' : '오늘 정기 휴무'] : ['open', '오늘 정기 휴무 아님'];
    return ['', '쉬는 날 확인 중'];
  }
  function feeLive(c) { return !(c.feeUntil && c.feeUntil < ymd(now())); }       // 기간 한정 요금이 끝났으면 '확인 중'
  function isFreeNow(c) { return c.fee === 'free' && feeLive(c); }
  var VIS = { walkin: '예약 없이', book: '미리 예약', unknown: '확인 중' };
  function feeDd(n, unit) {
    if (n === 0) return '<dd class="free">무료</dd>';
    if (typeof n === 'number') return '<dd>' + (unit ? esc(unit) + ' ' : '') + '<span style="white-space:nowrap"><b>' + n.toLocaleString('ko-KR') + '</b>원</span></dd>';
    return '<dd class="wait">확인 중</dd>';
  }

  // ---------- 목록 카드 ----------
  function favBtn(id, name) {
    var on = isFav(id);
    return '<button type="button" class="fav" data-fav="' + esc(id) + '" aria-pressed="' + on + '" aria-label="' + esc(name) + ' 단골 구장 ' + (on ? '해제' : '저장') + '">★</button>';
  }
  function vCard(c, dist) {
    var p = todayPill(c), rib, warn = false;
    if (closedNow(c)) { rib = c.closedNow.label + ' — 눌러서 확인하세요'; warn = true; }
    else if (p[0] === 'closed') { rib = '오늘은 정기 휴무일이에요'; warn = true; }
    else if (isStale(c)) { rib = '확인한 지 ' + STALE_DAYS + '일이 넘었어요 — 전화로 확인'; warn = true; }
    else rib = '공식 자료 ' + sdate(c.ckMax) + ' 확인';
    return '<li class="course"><a href="#/c/' + esc(c.id) + '"><div class="ph"><span class="pill ' + p[0] + '">' + esc(p[1]) + '</span>' +
      '<span class="loc">' + esc(c.sido + ' ' + c.sgg) + '</span><h3>' + esc(c.name) + '</h3>' +
      (c.holes ? '<span class="holes"><b>' + c.holes + '</b>홀</span>' : '') + '</div>' +
      '<dl class="facts"><div><dt>' + esc(c.who) + '</dt>' + feeDd(feeLive(c) ? c.lfee : null, c.lunit) + '</div>' +
      (c.vfee == null && c.visitor === 'unknown'          // 타지역 요금·이용 방법을 둘 다 모르면 한 칸으로
        ? '<div style="grid-column:span 2"><dt>타지역 주민</dt><dd class="wait">요금·이용 방법 확인 중</dd></div></dl>'
        : '<div><dt>타지역</dt>' + feeDd(c.vfee, c.vunit) + '</div>' +
          '<div><dt>타지역 이용</dt><dd' + (c.visitor === 'unknown' ? ' class="wait"' : '') + '>' + VIS[c.visitor] + '</dd></div></dl>') +
      '<div class="ribbon' + (warn ? ' warn' : '') + '"><span>' + esc(rib) + '</span>' + (dist != null ? '<em>여기서 ' + distText(dist) + '</em>' : '') + '</div></a>' +
      favBtn(c.id, c.name) + '</li>';
  }
  function kCard(r, dist) {
    return '<li class="row"><a href="#/k/' + esc(r[0]) + '"><span class="no"><b>' + (r[5] || '–') + '</b>홀</span>' +
      '<span><span class="loc">' + esc(r[2] + ' ' + r[3]) + '</span><span class="name">' + esc(r[1]) + '</span>' +
      '<span class="meta"><span>협회 목록</span>' + (r[6] ? '<span>협회 공인</span>' : '') + (dist != null ? '<span class="dist">' + distText(dist) + '</span>' : '') + '</span></span></a>' +
      favBtn(r[0], r[1]) + '</li>';
  }

  // ---------- 첫 화면: 구장 찾기 ----------
  function renderHome() {
    var t = now(), free = D.courses.filter(isFreeNow).length;
    view.innerHTML =
      '<section class="hero"><div class="brand">' + LOGO + '<span>' + esc(D.site.name) + '<small>파크골프 이용 안내</small></span></div>' +
      '<div class="hero-body"><p class="eyebrow">' + t.getFullYear() + '년 ' + (t.getMonth() + 1) + '월 ' + t.getDate() + '일 ' + WEEK[t.getDay()] + '요일</p>' +
      '<h1>오늘은 어디서<br>칠까요?</h1><p class="lead">요금·예약·쉬는 날,<br>공식 자료로 확인하고 확인한 날짜를 적어요.</p>' +
      '<form class="search" role="search" data-search>' + IC.search + '<label class="sr" for="q">구장 이름이나 동네로 찾기</label><input id="q" type="search" enterkeyhint="search" autocomplete="off" placeholder="구장 이름·동네 (예: 대산)" value="' + esc(S.q) + '"><button type="button" data-act="clear-q"' + (S.q ? '' : ' hidden') + '>지우기</button></form>' +
      '<div class="btn-col"><button type="button" class="btn sun" data-act="near">' + IC.pin + '내 주변 구장 찾기</button></div><small class="stock">자료 사진</small></div></section>' +
      '<nav class="strip" aria-label="바로가기">' +
      '<button type="button" data-act="go-list"><span><b>구장 찾기</b><span>확인 ' + D.courses.length + '곳 · 전국 ' + D.index.length + '곳</span></span><i aria-hidden="true">→</i></button>' +
      '<button type="button" data-act="go-free"><span><b>무료 구장</b><span>이용료 없는 ' + free + '곳</span></span><i aria-hidden="true">→</i></button>' +
      '<a href="#/score"><span><b>스코어카드</b><span>가입 없이 바로 적기</span></span><i aria-hidden="true">→</i></a>' +
      '<a href="#/rules"><span><b>경기 규칙</b><span>협회 규칙 요점 ' + D.rules.length + '가지</span></span><i aria-hidden="true">→</i></a></nav>' +
      (IS_INAPP && !IS_STANDALONE ? '<div class="wrap">' + inappBox('구장 찾기는 여기서도 쓸 수 있어요. 홈 화면에 앱으로 설치하거나 스코어를 계속 모으려면 인터넷 브라우저로 열어 주세요.') + '</div>' : '') +
      '<div class="wrap"><div id="favbox"></div>' +
      '<div class="sec" id="find"><p class="kicker">구장 찾기</p><h2 class="t">어느 구장으로 갈까요?</h2></div>' +
      '<div class="finder"><label class="sr" for="sido">지역 고르기</label><select id="sido"><option value="">전국</option>' +
      SIDO.map(function (s) { return '<option' + (S.sido === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select>' +
      chip('verified', '확인된 곳만') + chip('free', '무료') + chip('walkin', '타지역도 예약 없이') + chip('open', '오늘 정기 휴무 아님') + '</div></div>' +
      '<div id="list"></div>' +
      '<section class="trustband"><p class="kicker">이렇게 확인해요</p><h2 class="t">헛걸음하지 않도록,<br>공식 자료로만 적어요</h2><div class="trust">' +
      '<div><strong>공식 자료 먼저</strong>시청·구청·시설공단·조례·협회 자료로 확인해요</div><div><strong>확인한 날짜</strong>구장마다 확인한 날을 적고, 90일이 넘으면 알려 드려요</div>' +
      '<div><strong>모르면 확인 중</strong>확인 못 한 건 지어내지 않아요</div><div><strong>두 번 확인</strong>쓴 사람과 다른 사람이 원문과 다시 대조해요</div></div></section>';
    updateFavs();
    updateList();
  }
  function chip(key, label) { return '<button type="button" class="chip" data-f="' + key + '" aria-pressed="' + !!S.f[key] + '">' + label + '</button>'; }
  function updateFavs() {
    var box = document.getElementById('favbox'); if (!box) return;
    var items = favs().map(function (id) {
      var c = byId(id), r = c ? null : rowById(id), p;
      if (c) { p = todayPill(c); return '<a href="#/c/' + esc(c.id) + '"><span class="loc">' + esc(c.sido + ' ' + c.sgg) + '</span><b>' + esc(c.name) + '</b><span class="pill ' + p[0] + '">' + esc(p[1]) + '</span></a>'; }
      if (r) return '<a href="#/k/' + esc(r[0]) + '"><span class="loc">' + esc(r[2] + ' ' + r[3]) + '</span><b>' + esc(r[1]) + '</b><span class="pill">이용 조건 확인 전</span></a>';
      return '';
    }).filter(Boolean);
    box.innerHTML = items.length ? '<div class="sec"><p class="kicker">단골 구장</p><h2 class="t">자주 가는 곳</h2></div><div class="favrow">' + items.join('') + '</div>' : '';
  }
  function updateList() {
    var el = document.getElementById('list'); if (!el) return;
    var needV = S.f.verified || S.f.free || S.f.walkin || S.f.open;
    var q = norm(S.q), today = now().getDay();
    function okV(c) {
      if (S.sido && c.sido !== S.sido) return false;
      if (q && norm(c.name + c.alias.join('') + c.sido + c.sgg + c.addr).indexOf(q) < 0) return false;
      if (S.f.free && !isFreeNow(c)) return false;
      if (S.f.walkin && c.visitor !== 'walkin') return false;
      if (S.f.open && closedNow(c)) return false;
      if (S.f.open && !(c.offKind === 'none' || (c.offKind === 'days' && c.off.indexOf(today) < 0))) return false;
      return true;
    }
    function okK(r) {
      if (needV) return false;
      if (S.sido && r[2] !== S.sido) return false;
      if (q && norm(r[1] + r[2] + r[3] + r[4]).indexOf(q) < 0) return false;
      return true;
    }
    var vs = D.courses.filter(okV), ks = D.index.filter(okK), html = '';
    if (S.pos) {
      var all = vs.filter(function (c) { return c.lat; }).map(function (c) { return { d: km(S.pos.lat, S.pos.lng, c.lat, c.lng), v: c }; })
        .concat(ks.filter(function (r) { return r[7]; }).map(function (r) { return { d: km(S.pos.lat, S.pos.lng, r[7], r[8]), k: r }; }));
      all.sort(function (a, b) { return a.d - b.d; });
      var nogeo = vs.filter(function (c) { return !c.lat; }).length + ks.filter(function (r) { return !r[7]; }).length;
      html += '<div class="wrap"><div class="nearbar"><span>내 위치에서 가까운 순서예요</span><button type="button" data-act="near-off">끄기</button></div>';
      if (!all.length) html += emptyBox();
      else {
        html += '<ul class="cards">' + all.slice(0, S.more).map(function (x) { return x.v ? vCard(x.v, x.d) : kCard(x.k, x.d); }).join('') + '</ul>';
        if (all.length > S.more) html += '<button type="button" class="btn more-btn" data-act="more">더 보기 (' + (all.length - S.more) + '곳 남음)</button>';
      }
      html += '<p class="note">거리는 직선 거리예요. 위치는 이 휴대폰 안에서만 계산하고 어디에도 보내지 않아요.' + (nogeo ? ' 위치 자료가 없는 ' + nogeo + '곳은 이 목록에 없어요.' : '') + '</p></div>';
    } else {
      html += '<div class="wrap"><p class="count" role="status" aria-live="polite">이용 조건 확인 ' + vs.length + '곳' + (needV ? '' : ' · 전국 목록 ' + ks.length + '곳') + '</p>';
      if (!vs.length && !ks.length) html += emptyBox();
      if (vs.length) {
        html += '<ul class="cards">' + vs.slice(0, S.vmore).map(function (c) { return vCard(c, null); }).join('') + '</ul>';
        if (vs.length > S.vmore) html += '<button type="button" class="btn more-btn" data-act="vmore">확인된 구장 더 보기 (' + (vs.length - S.vmore) + '곳 남음)</button>';
      }
      if (needV) html += '<p class="note">무료·예약·휴무 조건은 이용 조건을 확인한 구장에서만 고를 수 있어요. 전국 목록을 보려면 조건을 꺼 주세요.</p>';
      html += '</div>';
      if (ks.length) {
        html += '<section class="band"><p class="kicker">전국 목록</p><h2 class="t">협회에 등록된<br>' + (S.sido ? esc(S.sido) + ' ' : '전국 ') + ks.length + '곳</h2>' +
          '<p>이름·주소·홀 수만 실었어요. 요금·예약·쉬는 날은 공식 자료로 확인하는 대로 채워요.</p><span class="stock">자료 사진</span></section>' +
          '<div class="wrap"><p class="sub" style="margin-top:16px">' + esc(D.indexMeta.label) + ' 기준 · ' + kdate(D.indexMeta.checked) + ' 확인</p>' +
          '<ul class="rows">' + ks.slice(0, S.more).map(function (r) { return kCard(r, null); }).join('') + '</ul>';
        if (ks.length > S.more) html += '<button type="button" class="btn more-btn" data-act="more">더 보기 (' + (ks.length - S.more) + '곳 남음)</button>';
        html += '</div>';
      }
      html += '<div class="wrap"><p class="note">‘오늘 정기 휴무’는 요일로만 알려 드려요. 공휴일·비·행사·봄 잔디 보호로 쉬는 날은 구장 화면의 공지를 확인하세요.</p></div>';
    }
    el.innerHTML = html;
  }
  function emptyBox() { return '<div class="empty" style="margin-top:14px"><b>조건에 맞는 구장이 없어요</b>다른 이름으로 찾거나 지역·조건을 바꿔 보세요.<div class="btn-col" style="margin-top:14px"><button type="button" class="btn" data-act="reset">전체 다시 보기</button></div></div>'; }
  function goList() { var el = document.getElementById('find'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'start' }); }
  function externalUrl() {
    // 안드로이드: 크롬으로 넘기는 intent 주소(안 되면 같은 화면으로 돌아옴). 아이폰 카카오톡: 카카오톡의 '외부 브라우저로 열기' 주소.
    // 앱마다 처리 방식이 달라 안 열릴 수 있으므로 화면에는 항상 '주소 복사'도 함께 둔다.
    var here = location.href.split('#')[0];
    if (IS_ANDROID) return 'intent://' + here.replace(/^https?:\/\//, '') + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(here) + ';end';
    if (IS_KAKAO) return 'kakaotalk://web/openExternal?url=' + encodeURIComponent(here);
    return '';
  }
  function inappBox(extra) {
    var u = externalUrl();
    return '<div class="box warn" style="margin-top:18px"><p><b>' + (IS_KAKAO ? '카카오톡' : '다른 앱') + ' 안에서 열렸어요.</b> ' + extra + '</p>' +
      '<div class="btn-col" style="margin-top:12px">' + (u ? '<a class="btn sun" href="' + esc(u) + '">인터넷 브라우저로 열기</a>' : '') +
      '<button type="button" class="btn" data-copy="' + esc(location.href.split('#')[0]) + '" data-copied="주소를 복사했어요. ' + (IS_IOS ? '사파리' : '크롬이나 삼성 인터넷') + '를 열어 주소 칸에 붙여넣으세요.">주소 복사</button></div></div>';
  }
  function locate() {
    if (!navigator.geolocation) { toast('이 기기에서는 위치를 쓸 수 없어요. 지역을 골라서 찾아보세요.'); return; }
    toast('내 위치를 확인하는 중이에요…');
    navigator.geolocation.getCurrentPosition(function (p) {
      S.pos = { lat: p.coords.latitude, lng: p.coords.longitude }; S.more = 20; S.sido = '';
      var sel = document.getElementById('sido'); if (sel) sel.value = '';
      toastEl.hidden = true; updateList(); goList();
    }, function (err) {
      toast(err && err.code === 1 ? '위치 권한이 꺼져 있어요. 휴대폰 설정에서 켜거나, 지역을 골라서 찾아보세요.' : '위치를 찾지 못했어요. 잠시 뒤 다시 누르거나 지역을 골라 주세요.');
    }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 });
  }

  // ---------- 구장 상세 ----------
  function linkRow(href, title, sub, ext) {
    return '<a href="' + esc(href) + '"' + (ext ? ' target="_blank" rel="noopener"' : '') + '><span>' + esc(title) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span><i aria-hidden="true">' + (ext ? '↗' : '→') + '</i></a>';
  }
  function favStar(id, name) {
    var on = isFav(id);
    return '<button type="button" class="fav" data-favbig="' + esc(id) + '" aria-pressed="' + on + '" aria-label="' + esc(name) + ' 단골 구장 ' + (on ? '해제' : '저장') + '">' + (on ? '★' : '☆') + '</button>';
  }
  function plain(html) {
    return String(html).replace(/<br\s*\/?>/g, ' / ').replace(/<small>(.*?)<\/small>/g, ' ($1)').replace(/<[^>]+>/g, '')
      .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'");
  }
  function courseText(c) {
    var ck = checkedText(c);
    return '[' + D.site.name + '] ' + c.name + ' (' + c.sido + ' ' + c.sgg + ')\n' +
      c.tiles.map(function (t) { return t[0] + ': ' + plain(t[1]); }).join('\n') +
      (ck ? '\n공식 자료 ' + ck + ' 확인 — 출발 전 한 번 더 확인하세요' : '') + '\n' + location.href;
  }
  function todayBox(c) {
    var w = WEEK[now().getDay()] + '요일', p = todayPill(c), msg;
    if (c.offKind === 'days') msg = p[0] === 'closed' ? (c.offOrd ? '오늘(' + w + ')은 조례상 휴관일이에요 — 실제로 쉬는지는 확인 중이니 전화로 확인하세요' : '오늘(' + w + ')은 정기 휴무일이에요') : '오늘(' + w + ')은 정기 휴무일이 아니에요';
    else if (c.offKind === 'none') msg = '정기 휴무 요일이 없는 구장이에요';
    else if (c.offKind === 'text') msg = (c.offOrd ? '조례상 휴관일은 ' : '정기 휴무는 ') + c.offLabel + (c.offOrd && c.offLabel.indexOf('확인') < 0 ? ' — 실제로 쉬는지는 확인 중' : '');
    else msg = '쉬는 날은 아직 확인 중이에요';
    var url = c.closure || c.notice || c.official;
    var a = upto(c);
    if (a) return '<section class="today closed"><p class="st">' + esc(a.label) + '</p><p class="why">' + esc(a.text) + '</p>' +
      (url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener">' + (c.closure ? '휴장 안내 보기' : (c.notice ? '운영 공지 보기' : '운영기관 안내 보기')) + ' ↗</a>' : '') + '</section>';
    return '<section class="today ' + p[0] + '"><p class="st">' + esc(msg) + '</p><p>' + (c.offKind === 'text' ? '오늘(' + w + ')이 해당하는지 확인하세요. ' : '') + '비·행사·잔디 보호로 쉬는 날은 요일로 알 수 없으니 공지를 확인하세요.</p>' +
      (url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener">' + (c.closure ? '휴장 안내 보기' : (c.notice ? '운영 공지 보기' : '운영기관 안내 보기')) + ' ↗</a>' : '') + '</section>';
  }
  function quick(items) {
    return '<div class="quick" style="grid-template-columns:repeat(' + items.length + ',1fr)">' + items.join('') + '</div>';
  }
  function renderCourse(id) {
    var c = byId(id);
    if (!c) { if (!renderIndex(id)) renderMissing(); return; }
    var m = mapLinks(c.name, c.addr, c.lat, c.lng), ck = checkedText(c);
    var h = '<header class="d-hero"><div class="d-top"><a class="back" href="#/">← 구장 목록</a>' + favStar(c.id, c.name) + '</div>' +
      '<p class="loc">' + esc(c.sido + ' ' + c.sgg) + '</p><h1>' + esc(c.name) + '</h1>' +
      '<div class="badges">' + (ck ? '<span class="badge">공식 자료 ' + esc(ck) + ' 확인</span>' : '') + (c.cert ? '<span class="badge">협회 공인 구장</span>' : '') + '</div>' +
      (c.holes ? '<span class="holes"><b>' + c.holes + '</b>홀</span>' : '') + '</header>' + todayBox(c) + '<div class="wrap">';
    if (isStale(c)) h += '<div class="box warn" style="margin-top:16px"><p><b>확인한 지 ' + STALE_DAYS + '일이 넘었어요.</b> 마지막 확인은 ' + esc(kdate(c.ckMin)) + '이에요. 요금·시간·쉬는 날이 바뀌었을 수 있으니 출발 전에 전화로 꼭 확인하세요.</p></div>';
    if (c.elig) {
      var gone = c.elig.until && c.elig.until < ymd(now());
      h += '<div class="box warn" style="margin-top:16px"><p><b>' + (gone ? '입장 조건이 바뀌었을 수 있어요.' : '누가 칠 수 있나요?') + '</b> ' + esc(c.elig.text) + (gone ? ' — 이 기간은 끝났어요. 지금 조건은 전화로 확인하세요.' : '') + '</p></div>';
    }
    var q = [];
    if (c.tel) q.push('<a class="call" href="tel:' + esc(c.tel) + '"><i>' + IC.phone + '</i>전화 걸기</a>');
    q.push('<a href="' + esc(m.kakao) + '" target="_blank" rel="noopener"><i>' + IC.route + '</i>' + (m.route ? '길찾기' : '카카오맵') + '</a>');
    q.push('<a href="' + esc(m.naver) + '" target="_blank" rel="noopener"><i>' + IC.map + '</i>네이버 지도</a>');
    q.push('<button type="button" data-act="share-course" data-id="' + esc(c.id) + '"><i>' + IC.share + '</i>보내기</button>');
    h += quick(q);
    h += '<div class="tiles">' + c.tiles.map(function (t) {
      return '<div class="tile' + ((t[0] === '운영 시간' || t[0] === '문의' || (t[0] === '쉬는 날' && t[1].length > 60)) ? ' wide' : '') + '"><div class="lab">' + (TILE_IC[t[0]] || '') + esc(t[0]) + '</div><div class="val">' + t[1] + '</div></div>';
    }).join('') + '</div>';
    h += '<div class="addr"><span>' + esc(c.addr) + '</span><button type="button" data-copy="' + esc(c.addr) + '">주소 복사</button></div>';
    h += '<div class="btn-col" style="margin-top:16px"><a class="btn primary" href="#/score/new?c=' + esc(c.id) + '">여기서 스코어 적기</a></div>';
    if (c.lines.length) h += '<h2 class="sec-h">가기 전에 알아둘 것</h2><dl class="lines">' + c.lines.map(function (l) { return '<div><dt>' + esc(l[0]) + '</dt><dd>' + esc(l[1]) + '</dd></div>'; }).join('') + '</dl>';
    if (c.pending.length) h += '<h2 class="sec-h">아직 확인 중인 것<small>공식 자료로 확인하지 못해 적지 않았어요. 전화할 때 이것부터 물어보세요</small></h2><ul class="bul">' + c.pending.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
      (c.tel ? '<div class="btn-col" style="margin-top:12px"><a class="btn green" href="tel:' + esc(c.tel) + '">' + IC.phone + '전화로 물어보기 ' + esc(c.phone) + '</a></div>' : '');
    var links = '';
    if (c.page) links += linkRow(c.page, '이 구장 자세한 안내 글', '이지파크 홈페이지에서 읽기', false);
    if (c.resvUrl) links += linkRow(c.resvUrl, '타지역 주민 예약 페이지', c.resvLabel, true);
    if (c.closure) links += linkRow(c.closure, '휴장 안내 보기', c.closureLabel, true);
    if (c.notice) links += linkRow(c.notice, '운영 공지 보기', c.noticeLabel, true);
    if (c.official) links += linkRow(c.official, '운영기관 공식 안내', '', true);
    if (links) h += '<h2 class="sec-h">공식 안내 바로가기</h2><div class="links">' + links + '</div>';
    h += '<h2 class="sec-h">출처·확인일</h2><div class="box src"><p>' + (ck ? '공식 자료를 ' + esc(ck) + '에 확인했어요. ' : '') + '요금·쉬는 날은 바뀔 수 있으니 출발 전 한 번 더 확인하세요.</p><ul style="margin-top:8px">' +
      c.sources.map(function (s) { return '<li>' + (s[1] ? '<a href="' + esc(s[1]) + '" target="_blank" rel="noopener">' + esc(s[0]) + '</a>' : esc(s[0])) + '</li>'; }).join('') + '</ul></div>';
    if (D.site.contact) h += '<p class="note">틀린 곳을 아시면 알려 주세요. <a href="' + esc(D.site.contact.url) + '" target="_blank" rel="noopener">' + esc(D.site.contact.label) + '</a></p>';
    view.innerHTML = h + '</div>';
  }
  function renderIndex(id) {
    var r = rowById(id);
    if (!r) return false;
    var m = mapLinks(r[1], r[4], r[7], r[8]);
    view.innerHTML = '<header class="d-hero idx"><div class="d-top"><a class="back" href="#/">← 구장 목록</a>' + favStar(r[0], r[1]) + '</div>' +
      '<p class="loc">' + esc(r[2] + ' ' + r[3]) + '</p><h1>' + esc(r[1]) + '</h1>' +
      '<div class="badges"><span class="badge">협회 목록 기준</span>' + (r[6] ? '<span class="badge">협회 공인 구장</span>' : '') + '</div>' +
      (r[5] ? '<span class="holes"><b>' + r[5] + '</b>홀</span>' : '') + '</header>' +
      '<section class="today"><p class="st">이용 조건은 아직 확인 전이에요</p><p>요금·예약·쉬는 날을 이지파크가 공식 자료로 확인하지 못했어요. 아래는 ' + esc(D.indexMeta.label) + '에 실린 이름·주소·홀 수예요. 목록 값은 실제와 다를 수 있으니 출발 전에 운영기관(시·군·구청, 시설공단)에 꼭 확인하세요.</p></section>' +
      '<div class="wrap">' + quick([
        '<a href="' + esc(m.kakao) + '" target="_blank" rel="noopener"><i>' + IC.route + '</i>' + (m.route ? '길찾기' : '카카오맵') + '</a>',
        '<a href="' + esc(m.naver) + '" target="_blank" rel="noopener"><i>' + IC.map + '</i>네이버 지도</a>',
        '<a href="#/score/new?k=' + esc(r[0]) + '"><i>' + IC.flag + '</i>스코어 적기</a>'
      ]) +
      '<div class="tiles"><div class="tile"><div class="lab">' + IC.flag + '규모 (협회 목록)</div><div class="val"><b>' + (r[5] ? r[5] + '홀' : '확인 중') + '</b></div></div>' +
      '<div class="tile"><div class="lab">' + IC.won + '이용료·예약·쉬는 날</div><div class="val"><b>확인 전</b></div></div></div>' +
      '<div class="addr"><span>' + esc(r[4]) + '</span><button type="button" data-copy="' + esc(r[4]) + '">주소 복사</button></div>' +
      '<h2 class="sec-h">출처·확인일</h2><div class="box src"><p><a href="' + esc(D.indexMeta.source) + '" target="_blank" rel="noopener">' + esc(D.indexMeta.label) + '</a> — ' + esc(kdate(D.indexMeta.checked)) + '에 목록을 확인했어요.</p></div></div>';
    return true;
  }
  function renderMissing() {
    view.innerHTML = '<header class="p-hero mow"><h1>찾는 화면이 없어요</h1><p>주소가 바뀌었을 수 있어요.</p></header><div class="wrap"><div class="btn-col" style="margin-top:18px"><a class="btn primary" href="#/">구장 찾기로 가기</a></div></div>';
  }

  // ---------- 스코어 ----------
  function games() { return LS.get('ep-games', []); }
  function game(id) { var a = games(); for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
  function putGame(g) {
    g.updated = Date.now();
    var a = games(), i;
    for (i = 0; i < a.length; i++) if (a[i].id === g.id) break;
    if (i < a.length) a[i] = g; else a.unshift(g);
    if (!LS.set('ep-games', a.slice(0, 400))) toast('저장 공간이 부족해서 기록을 저장하지 못했어요.');
  }
  function current() { var id = LS.get('ep-current', null); var g = id ? game(id) : null; return g && !g.done ? g : null; }
  function parKey(g) { return g.courseId || 'n:' + norm(g.course); }
  function total(g, pi) { var t = 0, n = 0; g.scores[pi].forEach(function (v) { if (v != null) { t += v; n++; } }); return { t: t, n: n }; }
  function diff(g, pi) {
    var d = 0, n = 0, miss = false;
    g.scores[pi].forEach(function (v, i) { if (v != null) { if (g.pars[i]) { d += v - g.pars[i]; n++; } else miss = true; } });
    return (!n || miss) ? null : d;
  }
  function diffText(d) { return d == null ? '' : (d === 0 ? '이븐' : (d > 0 ? '+' + d : '−' + (-d))); }
  function initial(name) { return esc(String(name || '?').trim().slice(0, 2)); }

  function renderScoreHome() {
    var cur = current(), done = games().filter(function (g) { return g.done; });
    var h = '<section class="p-hero photo" style="--bg:url(img/play.jpg)"><span class="stock">자료 사진</span><p class="eyebrow">스코어카드</p><h1>가입 없이,<br>숫자만 누르면 돼요</h1><p>4명까지 함께 적고, 기록은 이 휴대폰에만 저장돼요.</p><div class="btn-col">' +
      (cur ? '<a class="btn sun" href="#/score/play">하던 경기 이어서 적기 · ' + esc(cur.course || '이름 없는 구장') + ' ' + (cur.cur + 1) + '번 홀</a><a class="btn line" href="#/score/new">새 경기 시작</a>'
        : '<a class="btn sun" href="#/score/new">새 경기 시작</a>') + '</div></section><div class="wrap">';
    if (IS_INAPP && !IS_STANDALONE) h += inappBox('여기서 적은 점수는 이 앱(' + (IS_KAKAO ? '카카오톡' : '지금 쓰는 앱') + ') 안에만 남고, 나중에 인터넷 브라우저나 설치한 이지파크에서는 보이지 않아요. 기록을 모으려면 먼저 인터넷 브라우저로 열어 주세요.');
    if (done.length) {
      var mine = done.filter(function (g) { return total(g, 0).n === g.holes; });
      var best = function (n) { var b = null; mine.forEach(function (g) { if (g.holes === n) { var t = total(g, 0).t; if (b == null || t < b) b = t; } }); return b; };
      h += '<div class="sec"><p class="kicker">내 기록</p><h2 class="t">지금까지 ' + done.length + '경기</h2><p class="sub">최저 타수는 첫 번째 칸에 적은 사람 기준이에요</p></div>' +
        '<div class="stats" style="margin-top:14px"><div><b>' + done.length + '</b><span>기록한 경기</span></div><div><b>' + (best(18) == null ? '–' : best(18)) + '</b><span>18홀 최저 타수</span></div><div><b>' + (best(9) == null ? '–' : best(9)) + '</b><span>9홀 최저 타수</span></div></div>';
      h += '<h2 class="sec-h">지난 경기</h2><div class="hist">' + done.map(function (g) {
        return '<a href="#/score/g/' + esc(g.id) + '"><span class="when">' + esc(kdate(g.date)) + ' · ' + g.holes + '홀</span><span class="where">' + esc(g.course || '이름 없는 구장') + '</span><span class="who">' +
          g.players.map(function (n, i) { return '<span>' + esc(n) + '<b>' + total(g, i).t + '</b></span>'; }).join('') + '</span></a>';
      }).join('') + '</div><div class="btn-col" style="margin-top:16px"><a class="btn" href="#/more">기록 보관·옮기기는 더보기에서</a></div>';
    } else {
      h += '<div class="empty" style="margin-top:24px"><b>아직 기록한 경기가 없어요</b>새 경기 시작을 누르고 홀마다 타수를 적어 보세요.</div>';
    }
    view.innerHTML = h + '</div>';
  }
  var N = { course: '', courseId: null, holes: 18, names: null };
  function holesGuess(n) { return n === 9 ? 9 : (n === 27 ? 27 : (n === 36 ? 36 : 18)); }
  function renderScoreNew(query) {
    var m = /(?:^|&)c=([^&]+)/.exec(query || ''), k = /(?:^|&)k=([^&]+)/.exec(query || '');
    if (m && byId(decodeURIComponent(m[1]))) { var c = byId(decodeURIComponent(m[1])); N.course = c.name; N.courseId = c.id; N.holes = holesGuess(c.holes); }
    else if (k && rowById(decodeURIComponent(k[1]))) { var r = rowById(decodeURIComponent(k[1])); N.course = r[1]; N.courseId = r[0]; N.holes = holesGuess(r[5]); }
    else if (!query) { N.course = ''; N.courseId = null; }
    if (!N.names) N.names = LS.get('ep-names', ['나', '', '', '']).concat(['', '', '', '']).slice(0, 4);
    view.innerHTML = '<header class="p-hero mow"><a class="back" href="#/score">← 스코어</a><p class="eyebrow">새 경기</p><h1>누구와 몇 홀을<br>치시나요?</h1></header><div class="wrap form">' +
      '<label for="n-course">구장 이름</label><input id="n-course" type="text" maxlength="40" placeholder="예: 대산면 파크골프장 (비워도 돼요)" value="' + esc(N.course) + '">' +
      '<div class="lab">몇 홀을 치나요?</div><div class="seg" role="group" aria-label="홀 수">' + [9, 18, 27, 36].map(function (n) { return '<button type="button" data-holes="' + n + '" aria-pressed="' + (N.holes === n) + '"><b>' + n + '</b>홀</button>'; }).join('') + '</div>' +
      '<div class="lab">함께 치는 분 (4명까지)</div><div class="names">' + N.names.map(function (n, i) {
        return '<div><span class="p' + i + '">' + (i + 1) + '</span><label class="sr" for="n-p' + i + '">' + (i + 1) + '번째 이름</label><input id="n-p' + i + '" type="text" maxlength="8" placeholder="' + (i ? '이름 (비우면 빼요)' : '내 이름') + '" value="' + esc(n) + '"></div>';
      }).join('') + '</div>' +
      '<div class="btn-col" style="margin-top:26px"><button type="button" class="btn sun" data-act="start">기록 시작</button></div>' +
      '<p class="note">기준 타수(파)는 구장마다 달라서 미리 넣지 않았어요. 적는 화면에서 홀마다 3·4·5 중에 고르면 다음부터 그 구장에 기억해 둬요.</p></div>';
  }
  function fill(n) { var a = []; for (var i = 0; i < n; i++) a.push(null); return a; }
  function startGame() {
    var course = (document.getElementById('n-course').value || '').trim();
    var names = [0, 1, 2, 3].map(function (i) { return (document.getElementById('n-p' + i).value || '').trim(); });
    LS.set('ep-names', names);
    N.names = names;
    var players = names.filter(Boolean);
    if (!players.length) players = ['나'];
    var c = N.courseId && byId(N.courseId), r = N.courseId && !c ? rowById(N.courseId) : null;
    var keepId = (c && norm(course) === norm(c.name)) || (r && norm(course) === norm(r[1])) ? N.courseId : null;
    var g = { id: 'g' + Date.now(), date: ymd(now()), course: course, courseId: keepId, holes: N.holes, players: players, scores: players.map(function () { return fill(N.holes); }), pars: fill(N.holes), cur: 0, sel: 0, done: false };
    var saved = (LS.get('ep-pars', {}) || {})[parKey(g)];
    if (saved && saved.length) g.pars = g.pars.map(function (_, i) { return saved[i] || null; });
    putGame(g); LS.set('ep-current', g.id);
    N.course = ''; N.courseId = null;
    location.hash = '#/score/play';
  }
  function nextEmpty(g, from) {
    // 이번 홀에서 아직 안 적은 다음 사람(없으면 지금 사람 그대로)
    for (var k = 1; k <= g.players.length; k++) { var i = (from + k) % g.players.length; if (g.scores[i][g.cur] == null) return i; }
    return from;
  }
  function firstEmpty(g) { for (var i = 0; i < g.players.length; i++) if (g.scores[i][g.cur] == null) return i; return 0; }
  function renderPlay() {
    var g = current();
    if (!g) { location.replace('#/score'); return; }
    var h = g.cur, par = g.pars[h];
    var sel = Math.min(g.sel || 0, g.players.length - 1);
    view.innerHTML = '<div class="playbody"><div class="play-top"><a href="#/score">나가기</a><div class="mid"><b>' + esc(g.course || '이름 없는 구장') + '</b><strong><em>' + (h + 1) + '</em>번 홀 <span>/ ' + g.holes + '홀</span></strong></div><button type="button" data-act="finish">끝내기</button></div>' +
      '<div class="strip2" id="strip">' + g.pars.map(function (_, i) {
        var filled = g.scores.every(function (s) { return s[i] != null; });
        return '<button type="button" data-hole="' + i + '"' + (i === h ? ' aria-current="true"' : '') + ' class="' + (filled ? 'done' : '') + '" aria-label="' + (i + 1) + '번 홀' + (filled ? ' 입력함' : '') + '">' + (i + 1) + '</button>';
      }).join('') + '</div>' +
      '<div class="parpick"><span>이 홀 기준 타수(파)<small>' + (par ? '이 구장에 기억해 둬요' : '몰라도 돼요') + '</small></span><div role="group" aria-label="기준 타수">' +
      [3, 4, 5].map(function (n) { return '<button type="button" data-par="' + n + '" aria-pressed="' + (par === n) + '">' + n + '</button>'; }).join('') + '</div></div>' +
      '<div class="players">' + g.players.map(function (name, pi) {
        var v = g.scores[pi][h], t = total(g, pi), d = diffText(diff(g, pi));
        return '<button type="button" class="player' + (pi === sel ? ' sel' : '') + '" data-sel="' + pi + '" aria-pressed="' + (pi === sel) + '"><span class="who"><i class="p' + pi + '">' + initial(name) + '</i><span><b>' + esc(name) + '</b><small>합계 ' + t.t + '타' + (d ? ' (' + d + ')' : '') + '</small></span></span>' +
          '<output class="' + (v == null ? 'none' : '') + '" aria-label="이번 홀 타수">' + (v == null ? '–' : v) + '</output></button>';
      }).join('') + '</div>' +
      '<div class="controls"><p class="padlab"><b>' + esc(g.players[sel]) + '</b> 님 ' + (h + 1) + '번 홀 타수를 누르세요</p>' +
      '<div class="pad" role="group" aria-label="' + esc(g.players[sel]) + ' 타수">' + [1, 2, 3, 4, 5, 6, 7, 8].map(function (n) {
        return '<button type="button" data-pad="' + n + '"' + (g.scores[sel][h] === n ? ' aria-pressed="true"' : '') + '>' + n + '</button>';
      }).join('') + '</div>' +
      '<div class="padrow"><button type="button" data-pad="clear">지우기</button><button type="button" data-pad="plus">한 타 더 (9타 이상)</button></div>' +
      '<div class="playnav"><button type="button" class="btn" data-act="prev"' + (h === 0 ? ' disabled' : '') + '>◀ 이전 홀</button>' +
      (h === g.holes - 1 ? '<button type="button" class="btn sun" data-act="finish">경기 끝내기</button>' : '<button type="button" class="btn sun" data-act="next">다음 홀 ▶</button>') + '</div></div>' +
      '<p class="note" style="margin:16px 12px 0">이름을 누르면 그분 타수를 고칠 수 있어요. 적는 대로 바로 저장돼서 화면을 꺼도 지워지지 않아요.</p>' +
      '<div class="boardwrap">' + boardHtml(g, true) + '</div></div>';
    var cur = view.querySelector('#strip [aria-current]');
    if (cur) { var st = document.getElementById('strip'); st.scrollLeft = Math.max(0, cur.offsetLeft - st.clientWidth / 2 + 23); }
    var on = view.querySelector('.player.sel');           // 고른 사람이 아래 숫자판에 가리지 않게
    if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest' });
  }
  function parSum(g, idx, last) {
    // 묶음(9홀) 소계, 마지막 묶음은 전체 합계 — 파를 다 고른 경우에만 적는다.
    var use = last ? g.pars.map(function (_, i) { return i; }) : idx, t = 0;
    for (var k = 0; k < use.length; k++) { if (!g.pars[use[k]]) return ''; t += g.pars[use[k]]; }
    return t;
  }
  function boardHtml(g, live) {
    var out = '';
    for (var s = 0; s < g.holes; s += 9) {
      var idx = []; for (var i = s; i < Math.min(s + 9, g.holes); i++) idx.push(i);
      var last = s + 9 >= g.holes;
      out += '<div class="scroll-x" style="margin-top:' + (s ? 12 : 0) + 'px"><table class="board"><thead><tr><th scope="col">홀</th>' + idx.map(function (i) { return '<th scope="col">' + (i + 1) + '</th>'; }).join('') + '<th scope="col" class="sum">' + (last ? '합계' : '소계') + '</th></tr></thead><tbody>';
      if (g.pars.some(Boolean)) {
        out += '<tr class="par"><th scope="row">파</th>' + idx.map(function (i) { return '<td>' + (g.pars[i] || '') + '</td>'; }).join('') + '<td class="sum">' + parSum(g, idx, last) + '</td></tr>';
      }
      g.players.forEach(function (name, pi) {
        var sub = 0; idx.forEach(function (i) { sub += g.scores[pi][i] || 0; });
        out += '<tr><th scope="row">' + esc(name) + '</th>' + idx.map(function (i) { var v = g.scores[pi][i]; return '<td' + (live && i === g.cur ? ' class="cur"' : '') + '>' + (v == null ? '' : v) + '</td>'; }).join('') +
          '<td class="sum">' + (last ? total(g, pi).t : sub) + '</td></tr>';
      });
      out += '</tbody></table></div>';
    }
    return out;
  }
  function ranking(g) {
    var rows = g.players.map(function (n, i) { var t = total(g, i); return { name: n, t: t.t, n: t.n, d: diff(g, i), i: i }; });
    rows.sort(function (a, b) { return a.t - b.t || a.i - b.i; });
    rows.forEach(function (r, i) { r.rank = i && rows[i - 1].t === r.t ? rows[i - 1].rank : i + 1; });
    return rows;
  }
  function renderResult(id) {
    var g = game(id);
    if (!g) { renderMissing(); return; }
    var rows = ranking(g), partial = rows.some(function (r) { return r.n < g.holes; });
    view.innerHTML = '<header class="p-hero mow"><a class="back" href="#/score">← 스코어</a><p class="eyebrow">' + esc(kdate(g.date)) + ' · ' + g.holes + '홀</p><h1>' + esc(g.course || '이름 없는 구장') + '</h1></header><div class="wrap">' +
      (partial ? '<div class="box warn" style="margin-top:18px"><p><b>적지 않은 홀이 있어요.</b> 합계는 적은 홀만 더한 값이에요.</p></div>' : '') +
      '<h2 class="sec-h">결과</h2><ol class="rank">' + rows.map(function (r) {
        return '<li' + (r.rank === 1 ? ' class="top"' : '') + '><span class="no"><b>' + r.rank + '</b>위</span><span class="nm">' + esc(r.name) + '</span><span class="tot">' + r.t + '<small>타</small>' + (diffText(r.d) ? '<em>' + diffText(r.d) + '</em>' : '') + '</span></li>';
      }).join('') + '</ol>' +
      '<div class="btn-col" style="margin-top:18px"><button type="button" class="btn primary" data-act="share-img" data-id="' + esc(g.id) + '">' + IC.share + '점수판 그림으로 보내기·저장</button>' +
      '<div class="btn-row"><button type="button" class="btn" data-act="share-text" data-id="' + esc(g.id) + '">글로 보내기</button><button type="button" class="btn" data-act="edit" data-id="' + esc(g.id) + '">다시 고치기</button></div></div>' +
      '<h2 class="sec-h">홀별 점수</h2>' + boardHtml(g, false) +
      '<div class="btn-col" style="margin-top:26px"><button type="button" class="btn" data-act="again" data-id="' + esc(g.id) + '">같은 분들과 새 경기</button><button type="button" class="btn danger" data-act="del" data-id="' + esc(g.id) + '">이 기록 지우기</button></div></div>';
  }
  function shareText(g) {
    var rows = ranking(g);
    return '[' + D.site.name + ' 스코어] ' + kdate(g.date) + ' ' + (g.course || '') + ' ' + g.holes + '홀\n' +
      rows.map(function (r) { return r.rank + '위 ' + r.name + ' ' + r.t + '타' + (diffText(r.d) ? ' (' + diffText(r.d) + ')' : ''); }).join('\n');
  }
  function shareImage(g) {
    var rows = ranking(g), W = 1080, blocks = Math.ceil(g.holes / 9), hasPar = g.pars.some(Boolean);
    var rowH = 64, tableH = blocks * ((g.players.length + 1 + (hasPar ? 1 : 0)) * rowH + 36);
    var H = 310 + rows.length * 100 + 50 + tableH + 110;
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var x = cv.getContext('2d');
    var SERIF = '"Noto Serif KR","Nanum Myeongjo",serif', SANS = '"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif', NUM = '"Barlow Condensed","Noto Sans KR",sans-serif';
    x.fillStyle = '#fbf8ef'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#0b2b1e'; x.fillRect(0, 0, W, 260);
    x.save(); x.beginPath(); x.rect(0, 0, W, 260); x.clip(); x.globalAlpha = .12; x.fillStyle = '#fff';
    for (var sx = -300; sx < W + 300; sx += 104) { x.beginPath(); x.moveTo(sx, 260); x.lineTo(sx + 52, 260); x.lineTo(sx + 52 + 127, 0); x.lineTo(sx + 127, 0); x.closePath(); x.fill(); }
    x.restore();
    x.fillStyle = '#f6c83b'; x.fillRect(60, 66, 60, 5);
    x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; x.textAlign = 'left';
    x.font = '500 34px ' + SANS; x.fillText(kdate(g.date) + ' · ' + g.holes + '홀', 60, 124);
    x.font = '900 64px ' + SERIF; x.fillText(clip(x, g.course || '파크골프 스코어', W - 120), 60, 208);
    var y = 310;
    rows.forEach(function (r) {
      var top = r.rank === 1;
      x.fillStyle = top ? '#fff3c4' : '#fff'; round(x, 60, y, W - 120, 84, 26); x.fill();
      x.strokeStyle = top ? '#f6c83b' : '#d5e0d6'; x.lineWidth = 2; round(x, 60, y, W - 120, 84, 26); x.stroke();
      x.fillStyle = top ? '#f6c83b' : '#e7f1e6'; x.beginPath(); x.arc(112, y + 42, 30, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#0b2b1e'; x.textAlign = 'center'; x.font = '700 40px ' + NUM; x.fillText(String(r.rank), 112, y + 56);
      x.textAlign = 'left'; x.font = '700 40px ' + SANS; x.fillText(clip(x, r.name, 500), 166, y + 56);
      x.textAlign = 'right'; x.font = '700 58px ' + NUM; x.fillText(String(r.t), W - 132, y + 62);
      x.font = '700 28px ' + SANS; x.fillText('타', W - 92, y + 58);
      if (diffText(r.d)) { x.font = '700 30px ' + SANS; x.fillStyle = '#54655b'; x.fillText(diffText(r.d), W - 250, y + 56); }
      x.textAlign = 'left'; y += 100;
    });
    y += 30;
    var c0 = 60, nameW = 200, sumW = 116, cw = (W - 120 - nameW - sumW) / 9;
    for (var s = 0; s < g.holes; s += 9) {
      var idx = []; for (var i = s; i < Math.min(s + 9, g.holes); i++) idx.push(i);
      var last = s + 9 >= g.holes;
      var line = function (label, cells, sum, head, muted) {
        x.fillStyle = head ? '#14522f' : '#fffdf6'; x.fillRect(c0, y, W - 120, rowH);
        if (!head) { x.fillStyle = '#f3eedd'; x.fillRect(W - 60 - sumW, y, sumW, rowH); }
        x.strokeStyle = '#e0d9c4'; x.lineWidth = 1; x.strokeRect(c0, y, W - 120, rowH);
        x.fillStyle = head ? '#fff' : (muted ? '#8a8368' : '#13201a'); x.textAlign = 'left'; x.font = '700 30px ' + SANS;
        x.fillText(clip(x, label, nameW - 30), c0 + 18, y + 43);
        x.textAlign = 'center'; x.font = (head ? '700 ' : '600 ') + '36px ' + NUM;
        cells.forEach(function (v, k) { x.fillText(v == null ? '' : String(v), c0 + nameW + cw * k + cw / 2, y + 45); });
        x.font = typeof sum === 'number' ? '700 40px ' + NUM : '700 28px ' + SANS;
        x.fillText(sum == null ? '' : String(sum), W - 60 - sumW / 2, y + 45);
        x.textAlign = 'left'; y += rowH;
      };
      line('홀', idx.map(function (i) { return i + 1; }), last ? '합계' : '소계', true);
      if (hasPar) line('파', idx.map(function (i) { return g.pars[i] || ''; }), parSum(g, idx, last), false, true);
      g.players.forEach(function (n, pi) {
        var sub = 0; idx.forEach(function (i) { sub += g.scores[pi][i] || 0; });
        line(n, idx.map(function (i) { return g.scores[pi][i]; }), last ? total(g, pi).t : sub);
      });
      y += 36;
    }
    x.fillStyle = '#54655b'; x.font = '500 28px ' + SANS; x.fillText(D.site.name + ' · 파크골프 스코어카드', 60, H - 50);
    return cv;
  }
  function round(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
  function clip(x, s, w) { s = String(s); if (x.measureText(s).width <= w) return s; while (s.length > 1 && x.measureText(s + '…').width > w) s = s.slice(0, -1); return s + '…'; }
  function sendImage(g) {
    var cv = shareImage(g), name = 'easypark-score-' + g.date + '.png';
    cv.toBlob(function (blob) {
      if (!blob) { toast('그림을 만들지 못했어요. 글로 보내기를 써 주세요.'); return; }
      try {
        var file = new File([blob], name, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          navigator.share({ files: [file], title: D.site.name + ' 스코어', text: shareText(g) }).catch(function () {});
          return;
        }
      } catch (e) { /* 아래 저장으로 */ }
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      toast('점수판 그림을 저장했어요. 사진첩이나 내려받기 폴더를 확인하세요.');
    }, 'image/png');
  }
  function sendText(text, copied) {
    if (navigator.share) { navigator.share({ text: text }).catch(function () {}); return; }
    copy(text, copied || '점수를 복사했어요. 카톡·밴드에 붙여넣기 하세요.');
  }
  function copy(text, msg) {
    var done = function () { toast(msg); };
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done, fallback); } else fallback();
    function fallback() {
      var t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); done(); } catch (e) { toast('복사하지 못했어요.'); }
      t.remove();
    }
  }

  // ---------- 규칙 ----------
  function renderRules() {
    var m = D.rulesMeta || {};
    view.innerHTML = '<header class="p-hero photo" style="--bg:url(img/score.jpg)"><span class="stock">자료 사진</span><p class="eyebrow">' + (m.checked ? esc(kdate(m.checked)) + ' 확인' : '경기 규칙') + '</p><h1>경기 규칙<br>빨리 보기</h1><p>' + esc(m.label || '') + ' 기준</p></header><div class="wrap">' +
      '<p class="note" style="margin:20px 0 16px">대회나 구장에서 따로 안내하는 규칙이 있으면 그 안내를 먼저 따르세요. 아래는 협회 경기규칙의 요점이에요.</p>' +
      '<ul class="rules">' + D.rules.map(function (r) {
        return '<li><h3>' + esc(r.item) + '</h3><p>' + esc(r.text) + '</p>' + (r.penalty ? '<span class="pen">어기면: ' + esc(r.penalty) + '</span>' : '') + '</li>';
      }).join('') + '</ul>' +
      (m.url ? '<div class="links" style="margin-top:16px">' + linkRow(m.url, '협회 규정 원문 보기', '대한파크골프협회', true) + '</div>' : '') + '</div>';
  }

  // ---------- 더보기 ----------
  function renderMore() {
    var f = LS.get('ep-font', 0);
    var reads = D.reads.map(function (r) { return linkRow(r.path, r.title.split(' — ')[0], r.kind === 'news' ? '소식' : '안내 글', false); }).join('');
    view.innerHTML = '<header class="p-hero mow"><p class="eyebrow">더보기</p><h1>글자 크기·앱 설치·<br>기록 보관</h1></header><div class="wrap">' +
      '<h2 class="sec-h">글자 크기</h2><div class="fontpick" role="group" aria-label="글자 크기">' + ['보통', '크게', '아주 크게'].map(function (n, i) { return '<button type="button" data-font="' + i + '" aria-pressed="' + (f === i) + '">' + n + '</button>'; }).join('') + '</div>' +
      '<h2 class="sec-h">휴대폰에 앱으로 설치</h2>' + installHtml() +
      (reads ? '<h2 class="sec-h">읽을거리<small>공식 자료로 확인해 쉽게 쓴 글이에요</small></h2><div class="links">' + reads + linkRow('../about/#fixes', '고친 기록 보기', '틀린 곳을 고치면 날짜와 내용을 남겨요', false) + '</div>' : '') +
      '<h2 class="sec-h">스코어 기록 보관·옮기기</h2><div class="box"><p>기록은 이 휴대폰에만 있어요. 휴대폰을 바꾸거나 인터넷 기록을 지우기 전에 파일로 보관해 두세요.</p>' +
      '<div class="btn-row" style="margin-top:14px"><button type="button" class="btn" data-act="export">파일로 보관</button><button type="button" class="btn" data-act="import">파일에서 가져오기</button></div><input type="file" id="imp" accept="application/json,.json" hidden></div>' +
      '<h2 class="sec-h">내 정보는 어디에 있나요</h2><div class="box"><p>회원 가입이 없어요. 점수와 단골 구장은 이 휴대폰 안에만 저장돼요.</p><p>내 위치는 ‘내 주변 구장 찾기’를 누를 때만 쓰고, 휴대폰 안에서 거리만 계산해요. 어디에도 보내거나 저장하지 않아요.</p></div>' +
      '<div class="links" style="margin-top:10px">' + linkRow('privacy.html', '개인정보 처리방침', '', false) + '</div>' +
      (D.site.contact ? '<h2 class="sec-h">틀린 곳을 알려 주세요</h2><div class="links">' + linkRow(D.site.contact.url, D.site.contact.label, '확인해서 바로 고쳐요', true) + '</div>' : '') +
      '<h2 class="sec-h">사진 출처</h2><div class="box small"><p>화면의 사진은 구장의 실제 모습이 아닌 자료 사진이에요. Wikimedia Commons 자유 이용 사진을 잘라 썼어요.</p>' +
      '<p>첫 화면: PattayaPatrol, <a href="https://commons.wikimedia.org/wiki/File:DZ6_2470_Perfect_day_on_the_green_-_calm_skies_crisp_fairways_and_a_flag_waiting_for_the_next_putt.jpg" target="_blank" rel="noopener">Perfect day on the green</a>, CC BY-SA 4.0</p>' +
      '<p>전국 목록: Monakou, <a href="https://commons.wikimedia.org/wiki/File:%E3%83%91%E3%83%BC%E3%82%AF%E3%82%B4%E3%83%AB%E3%83%95%E5%A0%B4.jpg" target="_blank" rel="noopener">パークゴルフ場</a>, CC BY-SA 4.0</p>' +
      '<p>스코어카드: Keith Blayney, <a href="https://commons.wikimedia.org/wiki/File:ParkGolf-Eniwa_swing.JPG" target="_blank" rel="noopener">ParkGolf-Eniwa swing</a>, CC BY-SA 3.0</p>' +
      '<p>경기 규칙: 掬茶, <a href="https://commons.wikimedia.org/wiki/File:Parkgolf_course_in_Hanadate-bokujo-park.jpg" target="_blank" rel="noopener">Parkgolf course in Hanadate-bokujo-park</a>, CC BY-SA 4.0</p></div>' +
      '<p class="note">' + esc(D.site.name) + ' 앱 · 판 ' + esc(document.getElementById('app').getAttribute('data-version') || '') + (D.indexMeta ? ' · 전국 목록 ' + esc(kdate(D.indexMeta.checked)) + ' 확인' : '') + '</p></div>';
  }
  function installHtml() {
    if (IS_STANDALONE) return '<div class="box"><p><b>이미 앱으로 설치해서 쓰고 계세요.</b> 인터넷이 안 되는 곳에서도 열려요.</p></div>';
    if (IS_INAPP) return inappBox('여기서는 홈 화면에 설치할 수 없어요. 인터넷 브라우저에서 연 다음 설치하세요.').replace(' style="margin-top:18px"', '');
    if (installEvent) return '<div class="box"><p>홈 화면에 아이콘이 생기고, 인터넷이 안 되는 구장에서도 열려요.</p><div class="btn-col" style="margin-top:12px"><button type="button" class="btn primary" data-act="install">앱 설치하기</button></div></div>';
    if (IS_IOS) return '<ol class="steps"><li>사파리 아래쪽의 <b>공유</b> 단추(네모에 화살표)를 눌러요</li><li><b>홈 화면에 추가</b>를 골라요</li><li>오른쪽 위 <b>추가</b>를 누르면 끝이에요</li></ol><p class="note">아이폰은 사파리로 열어야 설치할 수 있어요.</p>';
    if (IS_ANDROID) return '<ol class="steps"><li>브라우저 오른쪽 위(삼성 인터넷은 오른쪽 아래) <b>메뉴</b>를 눌러요</li><li><b>홈 화면에 추가</b> 또는 <b>앱 설치</b>를 골라요</li><li><b>설치</b>를 누르면 홈 화면에 아이콘이 생겨요</li></ol>';
    return '<div class="box"><p>휴대폰으로 이 주소를 열면 홈 화면에 앱으로 설치할 수 있어요. 컴퓨터에서는 주소창 오른쪽의 설치 단추를 누르세요.</p></div>';
  }
  function exportData() {
    var blob = new Blob([JSON.stringify({ app: 'easypark', v: 1, saved: ymd(now()), games: games(), fav: favs(), pars: LS.get('ep-pars', {}) })], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'easypark-기록-' + ymd(now()) + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    toast('기록 파일을 저장했어요.');
  }
  function importData(file) {
    var rd = new FileReader();
    rd.onload = function () {
      try {
        var j = JSON.parse(rd.result);
        if (!j || j.app !== 'easypark' || !Array.isArray(j.games)) throw new Error('형식');
        var have = games(), ids = {}, added = 0;
        have.forEach(function (g) { ids[g.id] = 1; });
        j.games.forEach(function (g) {
          if (g && typeof g.id === 'string' && Array.isArray(g.players) && Array.isArray(g.scores) && Array.isArray(g.pars) && !ids[g.id]) { have.push(g); added++; }
        });
        have.sort(function (a, b) { return a.date < b.date ? 1 : (a.date > b.date ? -1 : 0); });
        LS.set('ep-games', have);
        if (Array.isArray(j.fav)) { var fv = favs(); j.fav.forEach(function (id) { if (typeof id === 'string' && fv.indexOf(id) < 0) fv.push(id); }); LS.set('ep-fav', fv); }
        toast('경기 ' + added + '개를 가져왔어요.');
      } catch (e) { toast('이지파크 기록 파일이 아니에요.'); }
    };
    rd.readAsText(file);
  }

  // ---------- 화면 고르기 ----------
  function route() {
    var raw = location.hash.replace(/^#/, '') || '/', qi = raw.indexOf('?');
    var path = qi < 0 ? raw : raw.slice(0, qi), query = qi < 0 ? '' : raw.slice(qi + 1);
    var seg = path.split('/').filter(Boolean), tab = 'home';
    document.body.classList.remove('playing');
    if (S.prev === '/') S.homeY = window.pageYOffset;
    if (!D) return;
    if (!seg.length) renderHome();
    else if (seg[0] === 'c' && seg[1]) renderCourse(decodeURIComponent(seg[1]));
    else if (seg[0] === 'k' && seg[1]) { if (!renderIndex(decodeURIComponent(seg[1]))) renderMissing(); }
    else if (seg[0] === 'score') {
      tab = 'score';
      if (seg[1] === 'new') renderScoreNew(query);
      else if (seg[1] === 'play') { document.body.classList.add('playing'); renderPlay(); }
      else if (seg[1] === 'g' && seg[2]) renderResult(decodeURIComponent(seg[2]));
      else renderScoreHome();
    }
    else if (seg[0] === 'rules') { tab = 'rules'; renderRules(); }
    else if (seg[0] === 'more') { tab = 'more'; renderMore(); }
    else renderMissing();
    Array.prototype.forEach.call(document.querySelectorAll('.tabbar a'), function (a) {
      if (a.getAttribute('data-tab') === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    window.scrollTo(0, path === '/' && S.prev && S.prev !== '/' ? S.homeY : 0);
    S.prev = path;
  }

  // ---------- 누름 처리 ----------
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-act],[data-f],[data-fav],[data-favbig],[data-copy],[data-holes],[data-hole],[data-par],[data-sel],[data-pad],[data-font]') : null;
    if (!t) return;
    var g, id;
    if (t.hasAttribute('data-f')) { var k = t.getAttribute('data-f'); S.f[k] = !S.f[k]; t.setAttribute('aria-pressed', S.f[k]); S.vmore = 8; S.more = 20; updateList(); return; }
    if (t.hasAttribute('data-fav')) { e.preventDefault(); var on = toggleFav(t.getAttribute('data-fav')); toast(on ? '단골 구장에 저장했어요.' : '단골 구장에서 뺐어요.'); updateFavs(); updateList(); return; }
    if (t.hasAttribute('data-favbig')) { var on2 = toggleFav(t.getAttribute('data-favbig')); toast(on2 ? '단골 구장에 저장했어요.' : '단골 구장에서 뺐어요.'); t.setAttribute('aria-pressed', on2); t.textContent = on2 ? '★' : '☆'; return; }
    if (t.hasAttribute('data-copy')) { copy(t.getAttribute('data-copy'), t.getAttribute('data-copied') || '주소를 복사했어요.'); return; }
    if (t.hasAttribute('data-font')) { setFont(Number(t.getAttribute('data-font'))); renderMore(); return; }
    if (t.hasAttribute('data-holes')) {
      N.holes = Number(t.getAttribute('data-holes'));
      Array.prototype.forEach.call(view.querySelectorAll('[data-holes]'), function (b) { b.setAttribute('aria-pressed', Number(b.getAttribute('data-holes')) === N.holes); });
      return;
    }
    if (t.hasAttribute('data-hole')) { g = current(); if (g) { g.cur = Number(t.getAttribute('data-hole')); g.sel = firstEmpty(g); putGame(g); renderPlay(); } return; }
    if (t.hasAttribute('data-par')) {
      g = current(); if (!g) return;
      var n = Number(t.getAttribute('data-par'));
      g.pars[g.cur] = g.pars[g.cur] === n ? null : n;
      putGame(g);
      var all = LS.get('ep-pars', {}) || {}; all[parKey(g)] = g.pars; LS.set('ep-pars', all);
      renderPlay(); return;
    }
    if (t.hasAttribute('data-sel')) { g = current(); if (g) { g.sel = Number(t.getAttribute('data-sel')); putGame(g); renderPlay(); } return; }
    if (t.hasAttribute('data-pad')) {
      g = current(); if (!g) return;
      var who = Math.min(g.sel || 0, g.players.length - 1), key = t.getAttribute('data-pad'), v = g.scores[who][g.cur];
      if (key === 'clear') g.scores[who][g.cur] = null;
      else if (key === 'plus') g.scores[who][g.cur] = Math.min((v == null ? 8 : v) + 1, 30);
      else { g.scores[who][g.cur] = Number(key); g.sel = nextEmpty(g, who); }
      putGame(g); renderPlay(); return;
    }
    switch (t.getAttribute('data-act')) {
      case 'near': locate(); break;
      case 'near-off': S.pos = null; S.more = 20; updateList(); break;
      case 'more': S.more += 30; updateList(); break;
      case 'vmore': S.vmore += 12; updateList(); break;
      case 'go-list': goList(); break;
      case 'go-free':
        S.f.free = true; S.vmore = 8;
        var fc = view.querySelector('[data-f="free"]'); if (fc) fc.setAttribute('aria-pressed', 'true');
        updateList(); goList(); break;
      case 'reset': S.q = ''; S.sido = ''; S.f = { verified: false, free: false, walkin: false, open: false }; S.pos = null; S.vmore = 8; S.more = 20; LS.set('ep-sido', ''); renderHome(); goList(); break;
      case 'clear-q': S.q = ''; document.getElementById('q').value = ''; t.hidden = true; updateList(); document.getElementById('q').focus(); break;
      case 'start': startGame(); break;
      case 'prev': g = current(); if (g && g.cur > 0) { g.cur--; g.sel = firstEmpty(g); putGame(g); renderPlay(); window.scrollTo(0, 0); } break;
      case 'next': g = current(); if (g && g.cur < g.holes - 1) { g.cur++; g.sel = firstEmpty(g); putGame(g); renderPlay(); window.scrollTo(0, 0); } break;
      case 'finish':
        g = current(); if (!g) break;
        var empty = g.scores.some(function (s) { return s.some(function (x) { return x == null; }); });
        if (empty && !window.confirm('아직 적지 않은 홀이 있어요. 그래도 경기를 끝낼까요?')) break;
        g.done = true; putGame(g); LS.set('ep-current', null); location.hash = '#/score/g/' + g.id; break;
      case 'edit':
        g = game(t.getAttribute('data-id')); if (!g) break;
        if (current() && current().id !== g.id && !window.confirm('적고 있던 다른 경기가 있어요. 그 경기는 그대로 두고 이 기록을 고칠까요?')) break;
        var c0 = current(); if (c0 && c0.id !== g.id) { c0.done = true; putGame(c0); }
        g.done = false; g.cur = 0; g.sel = 0; putGame(g); LS.set('ep-current', g.id); location.hash = '#/score/play'; break;
      case 'again':
        g = game(t.getAttribute('data-id')); if (!g) break;
        N.course = g.course; N.courseId = g.courseId; N.holes = g.holes; N.names = g.players.concat(['', '', '', '']).slice(0, 4);
        location.hash = '#/score/new?again=1'; break;
      case 'del':
        id = t.getAttribute('data-id');
        if (!window.confirm('이 경기 기록을 지울까요? 지우면 되돌릴 수 없어요.')) break;
        LS.set('ep-games', games().filter(function (x) { return x.id !== id; })); location.hash = '#/score'; break;
      case 'share-course': var sc = byId(t.getAttribute('data-id')); if (sc) sendText(courseText(sc), '구장 정보를 복사했어요. 카톡·밴드에 붙여넣기 하세요.'); break;
      case 'share-img': g = game(t.getAttribute('data-id')); if (g) sendImage(g); break;
      case 'share-text': g = game(t.getAttribute('data-id')); if (g) sendText(shareText(g)); break;
      case 'export': exportData(); break;
      case 'import': document.getElementById('imp').click(); break;
      case 'install':
        if (installEvent) { installEvent.prompt(); installEvent.userChoice.then(function () { installEvent = null; if (location.hash.indexOf('more') > 0) renderMore(); }); }
        break;
    }
  });
  document.addEventListener('input', function (e) {
    if (e.target.id === 'q') {
      S.q = e.target.value; S.vmore = 8; S.more = 20;
      var b = view.querySelector('[data-act="clear-q"]'); if (b) b.hidden = !S.q;
      updateList();
    } else if (e.target.id === 'n-course') { N.course = e.target.value; }
    else if (/^n-p\d$/.test(e.target.id) && N.names) { N.names[Number(e.target.id.slice(3))] = e.target.value; }
  });
  document.addEventListener('change', function (e) {
    if (e.target.id === 'sido') { S.sido = e.target.value; LS.set('ep-sido', S.sido); S.vmore = 8; S.more = 20; updateList(); }
    else if (e.target.id === 'imp' && e.target.files && e.target.files[0]) { importData(e.target.files[0]); e.target.value = ''; }
  });
  document.addEventListener('submit', function (e) {
    if (e.target.hasAttribute('data-search')) { e.preventDefault(); var q = document.getElementById('q'); if (q) q.blur(); goList(); }
  });
  window.addEventListener('hashchange', route);
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); installEvent = e; if (location.hash.indexOf('more') > 0) renderMore(); });
  window.addEventListener('appinstalled', function () { installEvent = null; toast('홈 화면에 설치했어요.'); });

  function setFont(i) { i = Math.max(0, Math.min(2, i || 0)); LS.set('ep-font', i); document.documentElement.setAttribute('data-font', String(i)); }
  setFont(LS.get('ep-font', 0));

  // ---------- 시작 ----------
  function load() {
    fetch('data.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (j) {
      D = j; route();
    }).catch(function () {
      view.innerHTML = '<div class="boot"><h1>이지파크</h1><p>구장 정보를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.</p><div class="btn-col" style="margin-top:16px"><button type="button" class="btn sun" id="retry">다시 불러오기</button></div></div>';
      document.getElementById('retry').onclick = load;
    });
  }
  load();

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    var had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').catch(function () {});
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (had) toast('새 정보가 준비됐어요.', '새로 고침', function () { location.reload(); });
      had = true;
    });
  }
})();
