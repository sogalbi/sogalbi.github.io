/* 이지파크 홈페이지 — 쪽 안에서만 움직이는 것: 글자 크기, 목차 바로가기, 휴대폰 메뉴, 머리 띠,
   홈 지역판의 이름·동네 찾기, 지역 목록의 찾기·이용료·시군구 고르기, '오늘 정기 휴무' 표시.
   구장 줄과 글은 HTML 에 이미 있다. 자바스크립트가 없어도 지역 목록의 구장 줄은 모두 보이고, 시·군·구 단추는 링크로 움직인다. */
(function () {
  'use strict';
  var fontLevels = [1, 1.1, 1.2];
  var fontIndex = 0;
  try { fontIndex = Math.max(0, Math.min(2, Number(localStorage.getItem('easypark-font')) || 0)); } catch (_) {}
  function applyFont() {
    document.documentElement.style.setProperty('--reading-scale', fontLevels[fontIndex]);
    document.querySelectorAll('[data-font-change]').forEach(function (button) {
      var direction = Number(button.dataset.fontChange);
      button.disabled = (direction < 0 && fontIndex === 0) || (direction > 0 && fontIndex === 2);
    });
    try { localStorage.setItem('easypark-font', String(fontIndex)); } catch (_) {}
  }
  document.querySelectorAll('[data-font-change]').forEach(function (button) {
    button.addEventListener('click', function () {
      fontIndex = Math.max(0, Math.min(2, fontIndex + Number(button.dataset.fontChange)));
      applyFont();
    });
  });
  applyFont();
  var jump = document.getElementById('article-jump');
  if (jump) jump.addEventListener('change', function () {
    var target = document.getElementById(jump.value);
    if (target) target.scrollIntoView({ block: 'start' });
  });

  // 휴대폰 메뉴
  var menu = document.querySelector('.menu-btn'), nav = document.getElementById('site-nav');
  if (menu && nav) {
    menu.addEventListener('click', function () { var open = nav.classList.toggle('open'); menu.setAttribute('aria-expanded', String(open)); });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) { nav.classList.remove('open'); menu.setAttribute('aria-expanded', 'false'); } });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && nav.classList.contains('open')) { nav.classList.remove('open'); menu.setAttribute('aria-expanded', 'false'); menu.focus(); } });
  }

  // 머리 띠 — 홈에서는 사진 위에 투명하게 있다가, 내려가면 바탕이 생긴다
  var topBar = document.querySelector('.top');
  if (topBar && document.body.classList.contains('home')) {
    var onScroll = function () { topBar.classList.toggle('stuck', window.scrollY > 24); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  function normalize(value) { return value.replace(/\s/g, '').toLocaleLowerCase('ko-KR'); }

  // '오늘 정기 휴무' — 매주 같은 요일에 쉬는 구장만(요일 번호가 data-offdays 에 있다). 그날이 아니면 아무것도 보이지 않는다.
  // 문 닫은 구장(data-closure, data/closures.json)은 닫는 기간에만 '휴장 안내'를 보이고, 그동안 요일 표시는 감춘다.
  function markToday(root) {
    var now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Seoul' }));
    var day = now.getDay();
    var iso = now.getFullYear() + '-' + ('0' + (now.getMonth() + 1)).slice(-2) + '-' + ('0' + now.getDate()).slice(-2);
    root.querySelectorAll('[data-closure]').forEach(function (mark) {
      var from = mark.getAttribute('data-from'), until = mark.getAttribute('data-until');
      mark.hidden = !((!from || iso >= from) && (!until || iso <= until));
    });
    root.querySelectorAll('[data-offdays]').forEach(function (mark) {
      var closure = mark.parentNode.querySelector('[data-closure]');
      mark.hidden = !!(closure && !closure.hidden) || mark.getAttribute('data-offdays').split(',').map(Number).indexOf(day) < 0;
    });
  }
  markToday(document);

  // 지역 목록 — 이름·동네 찾기 + 이용료 + 시·군·구
  document.querySelectorAll('.listing').forEach(function (box) {
    var input = box.querySelector('input[type=search]');
    var groups = Array.from(box.querySelectorAll('.grp'));
    var feeButtons = Array.from(box.querySelectorAll('[data-filter]'));
    var picks = Array.from(box.querySelectorAll('[data-pick]'));
    var pickNav = box.querySelector('.picks');
    var status = box.querySelector('[role=status]');
    var empty = box.querySelector('.empty-results');
    var names = picks.map(function (p) { return p.dataset.pick; });
    var fee = 'all', pick = '';
    try {
      var asked = new URLSearchParams(location.search).get('fee');      // 홈 '무료 구장' 띠에서 오면 ?fee=free
      if (asked === 'free' || asked === 'paid') fee = asked;
    } catch (_) {}
    function readHash() {
      var hash = '';
      try { hash = decodeURIComponent(location.hash.slice(1)); } catch (_) {}
      pick = names.indexOf(hash) > 0 ? hash : '';
    }
    function update() {
      var query = normalize(input.value), count = 0;
      groups.forEach(function (group) {
        var inPick = !pick || group.dataset.group === pick, shown = 0;
        group.querySelectorAll('[data-course]').forEach(function (row) {
          var match = inPick && row.dataset.search.indexOf(query) >= 0 && (fee === 'all' || row.dataset.fee === fee);
          row.parentNode.hidden = !match;
          if (match) shown += 1;
        });
        group.hidden = shown === 0;
        count += shown;
      });
      feeButtons.forEach(function (button) { button.setAttribute('aria-pressed', String(button.dataset.filter === fee)); });
      picks.forEach(function (link) {
        if (link.dataset.pick === pick) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current');
      });
      status.textContent = (pick ? pick + ' ' : '') + count + '곳' +
        (fee === 'free' ? ' · 관내 무료만' : fee === 'paid' ? ' · 관내 유료만' : '') + ' · 요금은 관내 이용 기준';
      empty.hidden = count !== 0;
    }
    input.addEventListener('input', function () { if (input.value) pick = ''; update(); });   // 이름으로 찾을 때는 지역 전체에서
    feeButtons.forEach(function (button) { button.addEventListener('click', function () { fee = button.dataset.filter; update(); }); });
    picks.forEach(function (link) {
      link.addEventListener('click', function (e) {
        e.preventDefault();
        pick = link.dataset.pick;
        input.value = '';
        try { history.replaceState(null, '', pick ? '#' + encodeURIComponent(pick) : location.pathname + location.search); } catch (_) {}
        update();
      });
    });
    box.querySelectorAll('[data-reset]').forEach(function (button) {
      button.addEventListener('click', function () { input.value = ''; fee = 'all'; pick = ''; update(); input.focus(); });
    });
    window.addEventListener('hashchange', function () { readHash(); update(); });
    // 목록을 내려가다가 다른 시·군·구를 고르려면 — 고르기 단추가 화면 위로 지나간 뒤에만 보인다
    var toPick = box.querySelector('.to-pick');
    if (toPick && pickNav && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        toPick.classList.toggle('show', !entries[0].isIntersecting && entries[0].boundingClientRect.top < 0);
      }).observe(pickNav);
      toPick.addEventListener('click', function () { pickNav.scrollIntoView({ block: 'center' }); });
    }
    readHash();
    update();
  });

  // 홈 지역판 — 글자를 넣으면 지역 칸 대신 구장 줄이 나온다. 색인(/courses.json)은 처음 쓸 때 한 번만 읽는다.
  var board = document.querySelector('.board');
  if (board) {
    var q = board.querySelector('input[type=search]');
    var map = board.querySelector('.sido-map');
    var results = board.querySelector('.find-results');
    var list = results.querySelector('.rows');
    var state = results.querySelector('[role=status]');
    var none = results.querySelector('.empty-results');
    var LIMIT = 30, index = null, loading = null;
    var load = function () {
      if (!loading) loading = fetch('/courses.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) { index = d; });
      return loading;
    };
    var show = function () {
      var query = normalize(q.value);
      if (!query) { results.hidden = true; map.hidden = false; return; }
      load().then(function () {
        if (normalize(q.value) !== query) return;        // 읽는 동안 글자가 바뀌었으면 새 글자로 다시 불린다
        var hits = index.filter(function (item) { return item[0].indexOf(query) >= 0; });
        list.innerHTML = hits.slice(0, LIMIT).map(function (item) { return item[1]; }).join('');
        markToday(list);
        list.hidden = hits.length === 0;
        none.hidden = hits.length !== 0;
        state.textContent = !hits.length ? '' : '‘' + q.value.trim() + '’ 구장 ' + hits.length + '곳' +
          (hits.length > LIMIT ? ' · 먼저 ' + LIMIT + '곳만 보여요. 이름을 더 적어 보세요' : ' · 요금은 관내 이용 기준');
        map.hidden = true;
        results.hidden = false;
      }).catch(function () {
        loading = null;
        list.hidden = true; none.hidden = true;
        state.textContent = '구장 목록을 불러오지 못했어요. 잠시 뒤 다시 해 보시거나 아래에서 지역을 골라 주세요.';
        map.hidden = false; results.hidden = false;
      });
    };
    q.addEventListener('focus', function () { load().catch(function () { loading = null; }); });
    q.addEventListener('input', show);
    results.querySelector('[data-reset]').addEventListener('click', function () { q.value = ''; show(); q.focus(); });
    if (q.value) show();      // 뒤로 가기로 돌아왔을 때 남아 있는 글자
  }
})();

/* 문 닫은 구장(data/closures.json): 닫는 기간 안이면 알약에 휴장 안내를, 기간이 지나면 평소 요일 표시로 되돌리고 띠를 감춘다. */
(function () {
  'use strict';
  var d = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Seoul' }));
  var iso = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  document.querySelectorAll('[data-alert]').forEach(function (e) {
    var from = e.getAttribute('data-from'), until = e.getAttribute('data-until'), weekly = e.getAttribute('data-weekly');
    function show(text, cls) { e.textContent = text; e.className = cls; }
    if ((!from || iso >= from) && (!until || iso <= until)) return show(e.getAttribute('data-alert'), 'pill closed');
    if (weekly === null) return show(e.getAttribute('data-static'), 'pill');
    var off = weekly.split(',').filter(Boolean).map(Number);
    if (!off.length) return show('쉬는 날 확인 중', 'pill');
    if (off.indexOf(d.getDay()) >= 0) return show('오늘 정기 휴무', 'pill closed');
    show('오늘 정기 휴무 아님', 'pill open');
  });
  document.querySelectorAll('.closed-now').forEach(function (e) {
    var until = e.getAttribute('data-until');
    if (until && iso > until) e.hidden = true;
  });
})();
