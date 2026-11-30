/* ==========================================================================
   Закреплённая сцена (scrollytelling): карта → парк → бассейн → спортзал → коворкинг.
   Сцена прилипает к экрану (position: sticky), а скролл внутри неё — это перемотка:
   вперёд — следующий кадр открывается, назад — отматывается обратно.

   Прогресс P = сколько экранов-кадров прокручено (0 … N-1). Переход из кадра k в k+1
   занимает отрезок [k, k+1]; в начале отрезка кадр k ещё стоит (можно покликать карту),
   потом поверх мягкой маской снизу открывается следующий, слово выезжает, текст
   проявляется по партитуре. Скролл сглаживается — без рывков от колеса мыши.
   ========================================================================== */
(function () {
  'use strict';

  var reel = document.querySelector('[data-reel]');
  if (!reel) return;
  var stage = reel.querySelector('.reel__stage');
  var scenes = [].slice.call(reel.querySelectorAll('[data-scene]'));
  var N = scenes.length;
  if (N < 2) return;

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- длина перемотки ---------- */
  var SEG = 1.35;        // экранов скролла на один переход
  var TAIL = 0.5;        // последний кадр стоит ещё полэкрана, потом сцена отпускает
  var vh = 0, segPx = 0;

  function layout() {
    vh = stage.offsetHeight || window.innerHeight;
    segPx = vh * SEG;
    reel.style.height = Math.round(vh + (N - 1) * segPx + vh * TAIL) + 'px';
  }

  /* ---------- помощники ---------- */
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var span = function (t, a, b) { return clamp((t - a) / (b - a), 0, 1); };
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
  var easeInOut = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var fmt = function (v) { return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); };

  // переход внутри отрезка: первые 18% кадр стоит, затем перемотка
  function trans(t) { return span(t, 0.18, 0.96); }

  /* ---------- счётчики: место под итоговое число занято сразу ---------- */
  var counters = scenes.map(function (sc) {
    return [].slice.call(sc.querySelectorAll('[data-count]')).map(function (el, i) {
      var to = parseFloat(el.getAttribute('data-count'));
      el.style.display = 'inline-block';
      el.textContent = fmt(to);
      el.style.minWidth = el.getBoundingClientRect().width + 'px';
      el.textContent = '0';
      return { el: el, to: to, i: i, last: -1 };
    });
  });

  /* ---------- состояние ---------- */
  var target = 0, cur = 0, raf = 0, lastT = 0;

  function readScroll() {
    var top = reel.getBoundingClientRect().top;
    target = clamp(-top / segPx, 0, N - 1);
  }

  function setVar(el, name, v) {
    var s = v.toFixed(4);
    if (el['_' + name] !== s) { el['_' + name] = s; el.style.setProperty(name, s); }
  }

  function render(P) {
    var active = Math.round(P);
    for (var k = 0; k < N; k++) {
      var sc = scenes[k];
      // вход: переход из кадра k-1 в k
      var tin = k === 0 ? 1 : (P >= k ? 1 : P <= k - 1 ? 0 : trans(P - (k - 1)));
      // уход: переход из k в k+1
      var tout = k === N - 1 ? 0 : (P >= k + 1 ? 1 : P <= k ? 0 : trans(P - k));

      // партитура входа
      var m  = easeInOut(span(tin, 0.00, 0.62));   // кадр открывается
      var w  = easeOut(span(tin, 0.14, 0.86));     // слово выезжает и долго «доезжает»
      var h  = easeOut(span(tin, 0.42, 0.80));     // заголовок
      var s  = easeOut(span(tin, 0.58, 0.92));     // цифры
      var p1 = easeOut(span(tin, 0.74, 0.96));     // плашки
      var p2 = easeOut(span(tin, 0.82, 1.00));
      var o  = easeInOut(span(tout, 0.00, 0.42));  // уход: текст растворяется раньше, чем откроется новый кадр

      if (k > 0) {
        setVar(sc, '--km', m); setVar(sc, '--kw', w); setVar(sc, '--kh', h);
        setVar(sc, '--ks', s); setVar(sc, '--kp1', p1); setVar(sc, '--kp2', p2);
      }
      setVar(sc, '--ko', o);

      var off = (k > 0 && tin <= 0) || tout >= 1;
      if (sc._off !== off) { sc._off = off; sc.classList.toggle('is-off', off); }
      var full = m >= 1;
      if (sc._full !== full) { sc._full = full; sc.classList.toggle('m-full', full); }
      var act = k === active;
      if (sc._act !== act) { sc._act = act; sc.classList.toggle('is-active', act); }

      // отсчёт цифр привязан к перемотке: назад — отматывается
      counters[k].forEach(function (c) {
        var cp = k === 0 ? 1 : easeOut(span(tin, 0.58 + c.i * 0.06, 0.98));
        var v = Math.round(c.to * cp);
        if (v !== c.last) { c.last = v; c.el.textContent = fmt(v); }
      });
    }
    // карта: открытая карточка закрывается, как только кадр начинает уходить
    if (P > 0.2 && scenes[0].classList.contains('has-open')) {
      var x = scenes[0].querySelector('[data-mc-close]');
      if (x) x.click();
    }
  }

  function frame(t) {
    raf = 0;
    var dt = lastT ? Math.min(64, t - lastT) : 16;
    lastT = t;
    var k = reduce ? 1 : 1 - Math.exp(-dt / 110);   // мягкое догоняние скролла
    cur += (target - cur) * k;
    if (Math.abs(target - cur) < 0.0004) cur = target;
    render(cur);
    if (cur !== target) raf = requestAnimationFrame(frame);
    else lastT = 0;
  }
  function kick() {
    readScroll();
    if (Math.abs(target - cur) > 1.2) cur = target;   // прыжок из меню: сразу в нужный кадр, без перемотки через все сцены
    if (document.hidden) { cur = target; render(cur); return; }   // фоновая вкладка: без сглаживания, сразу в точку
    if (!raf) raf = requestAnimationFrame(frame);
  }

  // для меню: где по скроллу полностью открыт кадр k
  window.VesnaReel = {
    y: function (k) { return reel.getBoundingClientRect().top + window.pageYOffset + clamp(k, 0, N - 1) * segPx; }
  };

  layout();
  readScroll();
  cur = target;
  render(cur);

  window.addEventListener('scroll', kick, { passive: true });
  var lastW = window.innerWidth;
  window.addEventListener('resize', function () {
    // на телефоне адресная строка меняет высоту — пересчитываем, только если экран реально другой
    var w = window.innerWidth;
    if (w !== lastW || Math.abs((stage.offsetHeight || 0) - vh) > 120) { lastW = w; layout(); }
    kick();
  });
  window.addEventListener('load', function () { layout(); kick(); });
})();
