/* 이지파크 홈페이지 — 쪽 안에서만 움직이는 것: 글자 크기, 목차 바로가기, 구장 찾기(검색·이용료 고르기), 휴대폰 메뉴.
   모든 내용은 HTML 에 이미 있다. 자바스크립트가 없어도 구장 카드·글은 모두 보인다. */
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

  // 구장 찾기
  function normalize(value) { return value.replace(/\s/g, '').toLocaleLowerCase('ko-KR'); }
  document.querySelectorAll('.course-finder').forEach(function (finder) {
    var input = finder.querySelector('input[type=search]');
    var cards = Array.from(finder.querySelectorAll('[data-course]'));
    var buttons = Array.from(finder.querySelectorAll('[data-filter]'));
    var grid = finder.querySelector('.grid');
    var ask = finder.querySelector('.ask-card');
    var currentFilter = 'all';
    function fit(shown) {
      // '찾는 구장이 없나요?' 카드가 마지막 줄의 남은 칸을 채우게
      if (!ask) return;
      var cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length, r = shown % cols;
      ask.style.gridColumn = 'span ' + (r ? cols - r : cols);
    }
    function update() {
      var query = normalize(input.value);
      var count = 0;
      cards.forEach(function (card) {
        var matches = normalize(card.dataset.search).includes(query) &&
          (currentFilter === 'all' || card.dataset.fee === currentFilter);
        card.hidden = !matches;
        if (matches) count += 1;
      });
      buttons.forEach(function (button) { button.setAttribute('aria-pressed', String(button.dataset.filter === currentFilter)); });
      finder.querySelector('[role=status]').textContent = count + '곳 · 요금은 관내 이용 기준';
      finder.querySelector('.empty-results').hidden = count !== 0;
      fit(count);
    }
    input.addEventListener('input', update);
    buttons.forEach(function (button) { button.addEventListener('click', function () { currentFilter = button.dataset.filter; update(); }); });
    finder.querySelectorAll('[data-reset]').forEach(function (button) {
      button.addEventListener('click', function () { input.value = ''; currentFilter = 'all'; update(); input.focus(); });
    });
    // 첫 화면 '무료 구장만 보기' — 무료로 골라 구장 목록으로
    document.querySelectorAll('[data-free]').forEach(function (link) {
      link.addEventListener('click', function (e) {
        e.preventDefault(); input.value = ''; currentFilter = 'free'; update();
        var sec = document.getElementById('courses') || finder;
        sec.scrollIntoView({ block: 'start' });
      });
    });
    window.addEventListener('resize', function () { fit(cards.filter(function (c) { return !c.hidden; }).length); });
    update();
  });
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
