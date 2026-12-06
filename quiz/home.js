/* 이지파크 문제 풀기 — 소개(첫 화면)에서 하는 일 세 가지.
   1) 예시 문제를 그 자리에서 풀기: 답을 고르면 채점하고 근거 원문을 편다. 문제·보기·풀이 글은 build_quiz.py 가 은행 그대로 넣어 둔 것이다.
   2) 여기서 푼 것도 푸는 화면(app.html)과 같은 기록(localStorage)에 남긴다.
   3) 풀던 문제가 있으면 첫 단추를 「이어서 풀기」로 바꾼다. */
(function () {
  'use strict';
  var KEY = 'easypark-quiz-v1';
  var CIR = ['①', '②', '③', '④', '⑤', '⑥'];

  function load() {
    var s;
    try { s = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { s = {}; }
    if (!s || typeof s !== 'object') s = {};
    if (!s.hist || typeof s.hist !== 'object') s.hist = {};
    return s;
  }
  function rec(id, ok) {
    var s = load(), h = s.hist[id] || (s.hist[id] = { n: 0, c: 0 });   // 다른 창에서 바뀐 기록을 덮지 않게 그때그때 다시 읽는다
    h.n++; if (ok) h.c++;
    h.last = ok ? 1 : 0; h.t = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* 저장 못 해도 풀기는 된다 */ }
  }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  /* 위 메뉴: 사진 위에서는 비치고, 내려가면 유리 띠가 된다 */
  var nav = document.getElementById('nav');
  function onScroll() { if (nav) nav.classList.toggle('solid', (window.pageYOffset || document.documentElement.scrollTop || 0) > 24); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* 푸는 화면의 「사진 출처」에서 왔으면 펼쳐 둔다 */
  if (location.hash === '#photos') { var cr = document.getElementById('photos'); if (cr) cr.open = true; }

  /* 풀던 문제가 있으면 이어서 */
  var cur = load().cur, main = document.getElementById('cta-main');
  if (main && cur && !cur.done && cur.ids && cur.ids.length) {
    main.textContent = '풀던 문제 이어서 풀기';
    main.setAttribute('href', 'app.html#/play');
  }

  /* 「카톡으로 받기」 신청 단추를 눌렀다는 것만 이 기기에 적어 둔다 — 푸는 화면이 같은 권유를 되풀이하지 않게 */
  document.addEventListener('click', function (e) {
    if (!e.target.closest || !e.target.closest('[data-daily]')) return;
    var s = load();
    s.daily = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (err) { /* 저장 못 해도 신청은 된다 */ }
  });

  /* 예시 문제 */
  var cards = [].slice.call(document.querySelectorAll('.sample'));
  function answer(card, btn, btns, ans) {
    var ok = btn.getAttribute('data-v') === ans;
    card.setAttribute('data-done', '1');
    btns.forEach(function (b) {
      b.disabled = true;
      b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      if (b.getAttribute('data-v') === ans) b.classList.add('good');
      if (b === btn) { b.classList.add('chosen'); if (!ok) b.classList.add('bad'); }
    });
    var why = card.querySelector('.why'), v = why.querySelector('.verdict');
    v.className = 'verdict ' + (ok ? 'ok' : 'no');
    v.querySelector('i').textContent = ok ? '○' : '／';
    v.querySelector('b').textContent = ok ? '맞았어요' : '틀렸어요';
    why.hidden = false;
    rec(card.getAttribute('data-id'), ok);
    try { why.focus({ preventScroll: true }); } catch (e) { /* 옛 브라우저 */ }
    if (why.scrollIntoView) why.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  cards.forEach(function (card, i) {
    var ans = card.getAttribute('data-ans'), btns = [].slice.call(card.querySelectorAll('[data-v]'));
    if (card.getAttribute('data-type') === 'opts') {
      // 푸는 화면과 같이 보기 순서를 섞는다(자리로 답을 외우지 않게)
      var box = card.querySelector('.opts');
      shuffle(btns).forEach(function (b, k) { b.querySelector('.num').textContent = CIR[k]; box.appendChild(b); });
    }
    card.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target : null;
      if (!t) return;
      var b = t.closest('[data-v]');
      if (b && !card.getAttribute('data-done')) return answer(card, b, btns, ans);
      if (t.closest('[data-next]') && cards[i + 1]) {
        card.hidden = true;
        cards[i + 1].hidden = false;
        var q = cards[i + 1].querySelector('.q');
        if (q) { q.setAttribute('tabindex', '-1'); try { q.focus({ preventScroll: true }); } catch (e2) { /* 옛 브라우저 */ } }
        var box2 = document.getElementById('try');
        if (box2 && box2.scrollIntoView) box2.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
  });
})();
