/* ==========================================================================
   Геометрия блоков без замеров на скролле: верх/низ секций в координатах документа
   замеряются, только когда меняется раскладка (ResizeObserver, load, resize, ScrollTrigger.refresh).
   На скролле позиция = кэш − scrollY: ни одного принудительного пересчёта раскладки за кадр.
   Элементы внутри закреплённой сцены считаются от её распорки (.pin-spacer), липкие кадры — от своей секции.
   ========================================================================== */
(function () {
  var list = [], q = 0;
  function docTop(el) {
    var sp = el.closest('.pin-spacer');
    if (sp) { var pin = sp.firstElementChild; return sp.getBoundingClientRect().top + scrollY + (pin ? el.getBoundingClientRect().top - pin.getBoundingClientRect().top : 0); }
    return el.getBoundingClientRect().top + scrollY;
  }
  function measure() {
    q = 0;
    G.y = scrollY;
    list.forEach(function (el) {
      el._gt = docTop(el);
      // сама закреплённая сцена тянется на всю распорку (весь пролёт), а не на один экран
      var sp = el.parentElement, pinned = sp && sp.classList.contains('pin-spacer');
      el._gb = el._gt + (pinned ? sp.offsetHeight : el.offsetHeight);
    });
    G.v++;
  }
  function later() { if (!q) q = requestAnimationFrame(measure); }
  var G = window.VesnaGeo = {
    v: 0,
    add: function (els) { [].concat(els).forEach(function (el) { if (el && list.indexOf(el) < 0) list.push(el); }); later(); },
    y: scrollY,
    top: function (el) { return el._gt == null ? el.getBoundingClientRect().top : el._gt - G.y; },
    bottom: function (el) { return el._gb == null ? el.getBoundingClientRect().bottom : el._gb - G.y; },
    measure: measure, later: later
  };
  // scrollY читаем в событии скролла (раскладка в этот момент чистая), а не в кадре после записей GSAP — там чтение scrollY пересчитывает раскладку
  addEventListener('scroll', function () { G.y = scrollY; }, { passive: true });
  if ('ResizeObserver' in window) new ResizeObserver(later).observe(document.body);
  addEventListener('load', later);
  addEventListener('resize', later);
})();

/* ==========================================================================
   Блоки 3–6: появления, печать текста, счётчики, интерактивная карта
   ========================================================================== */
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var root = document.documentElement;
  /* v3: появления ведёт GSAP (js/score.js) — CSS-оркестровка v2 не включается */

  /* ---------- Печатная машинка: буквы уже на месте (прозрачные), проявляются по одной ---------- */
  function prepareType(el) {
    var out = document.createDocumentFragment();
    [].slice.call(el.childNodes).forEach(function (node) {
      if (node.nodeType === 3) {
        node.textContent.split('').forEach(function (c) {
          var s = document.createElement('span');
          s.className = 'ch';
          s.setAttribute('aria-hidden', 'true');
          s.textContent = c;
          out.appendChild(s);
        });
      } else {
        out.appendChild(node.cloneNode(true));   // <br>
      }
    });
    el.textContent = '';
    el.appendChild(out);
    var caret = document.createElement('span');
    caret.className = 'caret';
    caret.setAttribute('aria-hidden', 'true');
    el.appendChild(caret);
  }
  function runType(el) {
    var chars = el.querySelectorAll('.ch');
    var caret = el.querySelector('.caret');
    var i = 0;
    (function step() {
      if (i >= chars.length) { el.classList.add('is-done'); return; }
      chars[i].classList.add('is-on');
      chars[i].after(caret);
      var c = chars[i].textContent;
      i++;
      setTimeout(step, c === ' ' ? 90 : 38 + Math.random() * 34);
    })();
  }

  /* ---------- Счётчики от 0 до значения ---------- */
  function runCount(el) {
    var to = parseFloat(el.getAttribute('data-count'));
    var dur = 1400 + Math.min(to, 150) * 4;
    var t0 = null;
    el.style.display = 'inline-block';
    var fmt = function (v) { return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0'); };
    el.style.minWidth = '';
    el.textContent = fmt(to);
    el.style.minWidth = el.getBoundingClientRect().width + 'px';   // место под итоговое число занято сразу
    el.textContent = '0';
    requestAnimationFrame(function frame(t) {
      if (t0 === null) t0 = t;
      var p = Math.min((t - t0) / dur, 1);
      el.textContent = fmt(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(frame);
    });
  }

  /* ---------- Строки заголовков: каждая строка в своей маске ---------- */
  function splitLines(el) {
    if (!el.dataset.text) el.dataset.text = el.innerHTML;
    el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
    el.innerHTML = el.dataset.text;
    // слова в span, <br> — принудительный перенос
    var tokens = [];
    [].slice.call(el.childNodes).forEach(function (n) {
      if (n.nodeType === 3) n.textContent.split(/(\s+)/).forEach(function (w) { if (w) tokens.push(w); });
      // скрытый <br> (на телефоне) — обычный пробел, иначе слова по обе стороны склеиваются
      else if (n.nodeName === 'BR') tokens.push(getComputedStyle(n).display !== 'none' ? '\n' : ' ');
      else tokens.push(n.textContent);
    });
    el.textContent = '';
    var spans = [];
    tokens.forEach(function (t) {
      // перенос ставим и в замер: без него последнее слово строки и первое следующей стоят вплотную и считаются одним словом
      if (t === '\n') { el.appendChild(document.createElement('br')); spans.push('\n'); return; }
      var sp = document.createElement('span');
      sp.textContent = t.replace(/ /g, ' ');
      el.appendChild(sp); spans.push(sp);
    });
    // группируем по строкам
    var lines = [], cur = [], top = null;
    spans.forEach(function (sp) {
      if (sp === '\n') { if (cur.length) lines.push(cur); cur = []; top = null; return; }
      var t = sp.offsetTop;
      if (top !== null && t > top + 2 && cur.length) { lines.push(cur); cur = []; }
      top = t; cur.push(sp);
    });
    if (cur.length) lines.push(cur);
    el.textContent = '';
    lines.forEach(function (ws, k) {
      var ln = document.createElement('span'); ln.className = 'ln'; ln.setAttribute('aria-hidden', 'true');
      var inner = document.createElement('span'); inner.className = 'ln__i'; inner.style.setProperty('--li', k);
      inner.textContent = ws.map(function (w) { return w.textContent; }).join('').trim();
      ln.appendChild(inner); el.appendChild(ln);
    });
  }
  var lineEls = [].slice.call(document.querySelectorAll('[data-lines]'));
  function splitAll() { lineEls.forEach(splitLines); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(splitAll); else splitAll();
  splitAll();
  var rsT;
  window.addEventListener('resize', function () { clearTimeout(rsT); rsT = setTimeout(splitAll, 200); });
  if ('ResizeObserver' in window) {
    var widths = new WeakMap();
    var ro = new ResizeObserver(function (list) {
      list.forEach(function (en) {
        var w = Math.round(en.contentRect.width);
        if (widths.get(en.target) !== w) { widths.set(en.target, w); splitLines(en.target); }
      });
    });
    lineEls.forEach(function (el) { ro.observe(el); });
  }

  /* ---------- Партитура: секция входит в кадр — всё внутри играет по своим вступлениям ---------- */
  var typeEls = [].slice.call(document.querySelectorAll('[data-type]'));
  var countEls = [].slice.call(document.querySelectorAll('[data-count]'));
  var seqEls = [].slice.call(document.querySelectorAll('[data-seq]'));
  var wordEls = [].slice.call(document.querySelectorAll('.bigword')).filter(function (w) { return !w.closest('[data-reel]'); });   // в закреплённой сцене словами управляет js/reel.js

  if (root.classList.contains('js-anim')) {
    typeEls.forEach(prepareType);
    countEls.forEach(function (el) { el.textContent = '0'; });

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        // высокий блок (на телефоне) может так и не показаться на 30% — тогда хватит трети экрана
        if (en.intersectionRatio < 0.3 && en.intersectionRect.height < innerHeight * 0.15) return;
        var el = en.target;
        io.unobserve(el);
        el.classList.add('is-in');
        if (el.hasAttribute('data-seq')) {
          el.querySelectorAll('[data-type]').forEach(function (t) { setTimeout(function () { runType(t); }, 350); });
          el.querySelectorAll('[data-count]').forEach(function (c) {
            var inPool = el.classList.contains('pool') || el.classList.contains('frame');
            setTimeout(function () { runCount(c); }, inPool ? 450 : 1650);
          });
          if (el.classList.contains('map')) setTimeout(function () { el.classList.add('is-pins'); }, 1000 + 8 * 90 + 700);
          // планировки: число квартир досчитывается от нуля, после входа фильтры работают без задержек
          if (el.id === 'flats') {
            var num = el.querySelector('[data-count-flats]');
            var to = num ? parseInt(num.textContent, 10) : 0;
            if (num && to > 0) setTimeout(function () {
              var t0 = null, from = 0, cur = parseInt(num.textContent, 10) || to;
              (function step(t) {
                if (t0 === null) t0 = t;
                var p = Math.min((t - t0) / 1100, 1), e = 1 - Math.pow(1 - p, 4);
                var live = parseInt(num.dataset.final || cur, 10);
                num.textContent = Math.round(from + (live - from) * e);
                if (p < 1) requestAnimationFrame(step);
              })(performance.now());
            }, 380);
            setTimeout(function () { el.classList.add('is-settled'); }, 2600);
          }
        }
      });
    }, { threshold: [0, 0.03, 0.06, 0.1, 0.15, 0.2, 0.3], rootMargin: '0px' });

    seqEls.concat(wordEls).forEach(function (el) { io.observe(el); });
  } else {
    seqEls.forEach(function (el) { el.classList.add('is-in', 'is-pins'); });
  }

  /* ==========================================================================
     Кинопереходы: прогресс скролла → CSS-переменные
     ========================================================================== */
  var FX = ['color', 'window'];
  var store = {
    get: function () { try { return JSON.parse(localStorage.getItem('vesna-fx')); } catch (e) { return null; } },
    set: function (v) { try { localStorage.setItem('vesna-fx', JSON.stringify(v)); } catch (e) {} }
  };
  var fxState = { color: true, window: true, words: true, shutter: true, grid: false };
  // эффекты выбраны: тестовая панель убрана, всё нужное всегда включено (старые настройки из панели не читаем)
  try { localStorage.removeItem('vesna-fx'); } catch (e) {}
  if (reduce) FX.forEach(function (k) { fxState[k] = false; });
  function applyFx() {
    FX.forEach(function (k) { root.classList.toggle('fx-' + k, !!fxState[k]); });
    root.classList.toggle('show-grid', !!fxState.grid);
    measure(); tick();
  }

  var clamp = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
  var ease = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var hex = function (h) { h = h.replace('#', ''); return [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); }); };
  var pageBg = document.querySelector('.page-bg');
  var bgSecs = [].slice.call(document.querySelectorAll('[data-bg]')).map(function (el) { return { el: el, c: hex(el.dataset.bg) }; });
  var secMap = document.querySelector('.map'), secPark = document.querySelector('.park'), secPool = document.querySelector('.pool');
  var infraHero = document.querySelector('.infra__hero');
  // карта внутри закреплённой сцены квартала: эффект «окно раскрывается» из v2 не нужен — карта сразу во весь кадр
  var mapView = document.querySelector('.map__viewport');
  if (mapView && mapView.closest('.hs')) mapView = null;
  var vh = innerHeight;

  // прилипающие блоки: прилипают, когда их низ доходит до низа экрана
  function measure() {
    vh = innerHeight;
    [secMap, secPark].forEach(function (s) { if (s) s.style.setProperty('--stick', Math.min(0, vh - s.offsetHeight) + 'px'); });
  }

  function enterOf(el) {           // 0 — верх блока у низа экрана, 1 — верх блока у верха экрана
    var r = el.getBoundingClientRect();
    return clamp((vh - r.top) / vh);
  }
  function wordProgress(sec) {     // слово внизу блока выезжает, пока низ блока входит в кадр
    var r = sec.getBoundingClientRect();     // готово, когда блок встал в кадр (затвор доводит его верх к верху экрана)
    return clamp(Math.max((vh + vh * 0.25 - r.bottom) / (vh * 0.55), (vh * 0.7 - r.top) / (vh * 0.62)));
  }

  var heroSec = document.querySelector('.hero'), heroStage = document.querySelector('.hero__stage');
  window.VesnaGeo.add([heroSec].concat(bgSecs.map(function (s) { return s.el; })));
  var ticking = false;
  // сначала все замеры, потом все записи — иначе браузер пересчитывает раскладку несколько раз за кадр
  var lastBg = '', lastW = '', lastGone = null;
  function tick() {
    ticking = false;
    var Geo = window.VesnaGeo;
    var heroBottom = heroSec ? Geo.bottom(heroSec) : 1;
    var tops = bgSecs.map(function (s) { return Geo.top(s.el); });
    var mapEnter = secMap && mapView ? enterOf(secMap) : 0;

    var gone = heroBottom < -40;
    if (gone !== lastGone) { lastGone = gone; root.classList.toggle('hero-gone', gone); }
    if (pageBg && bgSecs.length) {
      var c = [57, 55, 47];
      bgSecs.forEach(function (s, k) {
        var t = clamp((vh * 0.8 - tops[k]) / (vh * 0.6));
        if (t > 0) c = c.map(function (v, i) { return v + (s.c[i] - v) * ease(t); });
      });
      var bgv = 'rgb(' + c.map(Math.round).join(',') + ')';
      if (bgv !== lastBg) { lastBg = bgv; pageBg.style.setProperty('--page-bg', bgv); }
    }
    if (secMap && mapView) {
      var wv = (1 - ease(clamp(mapEnter / 0.9))).toFixed(3);
      if (wv !== lastW) { lastW = wv; mapView.style.setProperty('--w', wv); }
    }
  }
  var closeCard = null;
  var shutterSecs = [].slice.call(document.querySelectorAll('[data-shutter]'));
  var shutter = document.querySelector('.shutter');
  var shutterBusy = false;
  function fireShutter(sec) {
    if (!shutter || shutterBusy || reduce) return;
    shutterBusy = true;
    shutter.classList.add('is-closed');
    setTimeout(function () {
      shutter.classList.remove('is-closed');
      shutter.classList.remove('is-flash'); shutter.offsetWidth; shutter.classList.add('is-flash');
      sec.classList.remove('is-exposed'); sec.offsetWidth; sec.classList.add('is-exposed');
      setTimeout(function () { shutterBusy = false; }, 420);
      setTimeout(function () { sec.classList.remove('is-exposed'); shutter.classList.remove('is-flash'); }, 1200);
    }, 230);
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(tick); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { measure(); onScroll(); });

  // панель переключения
  var panel = document.querySelector('[data-fx-panel]');
  if (panel) {
    var tgl = panel.querySelector('[data-fx-toggle]'), body = panel.querySelector('.fx-panel__body');
    tgl.addEventListener('click', function () {
      var open = body.hidden; body.hidden = !open; tgl.setAttribute('aria-expanded', String(open));
    });
    panel.querySelectorAll('[data-fx]').forEach(function (cb) {
      cb.checked = !!fxState[cb.dataset.fx];
      cb.addEventListener('change', function () { fxState[cb.dataset.fx] = cb.checked; applyFx(); });
    });
    var gcb = panel.querySelector('[data-fx-grid]');
    gcb.checked = !!fxState.grid;
    gcb.addEventListener('change', function () { fxState.grid = gcb.checked; applyFx(); });
    panel.querySelectorAll('[data-fx-all]').forEach(function (b) {
      b.addEventListener('click', function () {
        var on = b.dataset.fxAll === '1';
        FX.forEach(function (k) { fxState[k] = on; });
        panel.querySelectorAll('[data-fx]').forEach(function (cb) { cb.checked = on; });
        applyFx();
      });
    });
  }
  applyFx();
  window.addEventListener('load', function () { measure(); tick(); });

  /* ==========================================================================
     Интерактивная карта
     ========================================================================== */
  var map = document.querySelector('[data-map]');
  if (!map) return;

  var IMG = 'assets/img/blocks/';
  // порядок = порядок точек и листания стрелками (по схеме квартала)
  // hint — подпись в превью при наведении; facts — строки подробной карточки [подпись, значение].
  // Подтверждено Эли: садик 120 мест и работает до 21:00, продлёнка в школе, детская чаша 1 м.
  // ПРОВЕРИТЬ: остальные цифры — заглушки (часы поликлиники и бассейна, продлёнка до 19:00, свободные квартиры по корпусам)
  var PLACES = [
    { title: 'Детский сад', hint: 'во дворе · до 21:00', img: 'kindergarten-1000.webp?v=1',
      text: 'Садик на 120 мест прямо во дворе: от подъезда 1–3 минуты, без выхода за территорию.',
      facts: [['Мест', '120'], ['Работает', '7:00–21:00'], ['От подъезда', '1–3 мин']] },
    { title: 'Детская площадка', hint: 'в центре двора', img: 'playground.webp',
      text: 'Большой игровой городок в центре двора: горки, канатный комплекс, качели и карусели.',
      facts: [['Возраст', '4–12 лет'], ['Покрытие', 'мягкое'], ['Машин во дворе', 'нет']] },
    { title: 'Школа', hint: '5 минут пешком · продлёнка', img: 'school-1000.webp?v=1',
      text: '5 минут пешком. Ребёнок доходит сам — без машины и без переходов через шоссе.',
      facts: [['Дорога', '5 мин пешком'], ['Продлёнка', 'до 19:00'], ['Переходы через шоссе', 'нет']] },
    { title: 'Площадка для малышей', hint: 'для самых маленьких', img: 'playground-small.webp?v=1',
      text: 'Отдельная площадка для самых маленьких: песочница, качели и домики — подальше от активных игр.',
      facts: [['Возраст', '1–4 года'], ['Покрытие', 'мягкое']] },
    { title: 'Поликлиника', hint: '6 минут пешком', img: 'clinic-1000.webp?v=1',
      text: 'Детское отделение в 6 минутах пешком. Взрослая поликлиника — в соседнем квартале.',
      facts: [['Дорога', '6 мин пешком'], ['Приём', '8:00–20:00'], ['Отделение', 'детское']] },
    { title: 'Корпус 1', hint: 'у леса', img: 'korpus-1.webp?v=2',
      text: 'Корпус у леса: окна на сосны и тихий двор, на крышах — озеленённые террасы.',
      facts: [['Свободных квартир', '18'], ['Ключи', 'III кв. 2028'], ['Окна', 'на лес']], flats: true },
    { title: 'Корпус 2', hint: 'бассейн на 30 этаже', img: 'korpus-2.webp?v=2',
      text: 'Центральный и самый высокий корпус: лобби с ресепшеном, бассейн на 30 этаже.',
      facts: [['Свободных квартир', '24'], ['Этажей', '30'], ['Ключи', 'III кв. 2028']], flats: true },
    { title: 'Корпус 3', hint: 'рядом со школой', img: 'korpus-3.webp?v=2',
      text: 'Рядом со школой и спортплощадкой, выход прямо к детской площадке.',
      facts: [['Свободных квартир', '31'], ['До школы', '4 мин'], ['Ключи', 'III кв. 2028']], flats: true },
    { title: 'Бассейн и детская чаша', hint: '30 этаж · детская чаша', img: '../v3/pool-1280.webp?v=6',
      text: 'На 30 этаже корпуса 2 — два бассейна: взрослый 25 метров и отдельная детская чаша глубиной 1 метр. Только для жителей.',
      facts: [['Взрослый', '25 м'], ['Детская чаша', 'глубина 1 м'], ['Открыт', '7:00–23:00']] }
  ];


  var viewport = map.querySelector('[data-map-viewport]');
  var pins = [].slice.call(map.querySelectorAll('.map__pin'));
  var card = map.querySelector('[data-map-card]');
  var cImg = card.querySelector('[data-mc-img]');
  var cTitle = card.querySelector('[data-mc-title]');
  var cText = card.querySelector('[data-mc-text]');
  var cCount = card.querySelector('[data-mc-count]');
  var cFacts = card.querySelector('[data-mc-facts]');
  var cFlats = card.querySelector('[data-mc-flats]');
  var current = -1;
  var lastPin = null;
  var desktop = window.matchMedia('(min-width: 1024px)');

  pins.forEach(function (p, i) { p.style.setProperty('--n', i); p.setAttribute('aria-expanded', 'false'); });

  function fill(i) {
    var d = PLACES[i];
    cImg.src = IMG + d.img;
    cImg.alt = d.title;
    cTitle.textContent = d.title;
    cText.textContent = d.text;
    cCount.textContent = (i + 1) + '/' + PLACES.length;
    // листалка по киту: на первом слайде левая стрелка серая, на последнем — правая
    card.querySelector('[data-mc-prev]').disabled = i === 0;
    card.querySelector('[data-mc-next]').disabled = i === PLACES.length - 1;
    if (cFacts) cFacts.innerHTML = (d.facts || []).map(function (f) { return '<dt>' + f[0] + '</dt><dd>' + f[1] + '</dd>'; }).join('');
    if (cFlats) cFlats.hidden = !d.flats;
  }

  // превью при наведении (ПК): мини-фото места и название плавно проявляются над точкой; клик — подробная карточка
  var peek = document.createElement('div');
  peek.className = 'map-peek'; peek.setAttribute('aria-hidden', 'true');
  peek.innerHTML = '<img alt="" width="64" height="64" decoding="async"><span><b></b><small></small></span>';
  map.appendChild(peek);
  var peekT = 0;
  function showPeek(i) {
    if (!desktop.matches || i === current) return;
    clearTimeout(peekT);
    var d = PLACES[i], m = map.getBoundingClientRect(), r = pins[i].getBoundingClientRect();
    peek.querySelector('img').src = IMG + d.img;
    peek.querySelector('b').textContent = d.title;
    peek.querySelector('small').textContent = d.hint || '';
    var half = peek.offsetWidth / 2 + 16;                  // у края экрана превью не обрезается
    peek.style.left = Math.round(Math.max(half, Math.min(m.width - half, r.left + r.width / 2 - m.left))) + 'px';
    peek.style.top = Math.round(r.top - m.top - 10) + 'px';
    peek.classList.add('is-on');
  }
  function hidePeek() { clearTimeout(peekT); peekT = setTimeout(function () { peek.classList.remove('is-on'); }, 60); }
  pins.forEach(function (p, i) {
    p.addEventListener('mouseenter', function () { showPeek(i); });
    p.addEventListener('mouseleave', hidePeek);
    p.addEventListener('focus', function () { showPeek(i); });
    p.addEventListener('blur', hidePeek);
  });

  // карточка рядом с точкой: справа, если влезает, иначе слева; по вертикали — по центру точки
  function place(i) {
    if (!desktop.matches) { card.style.left = card.style.top = ''; return; }
    var m = map.getBoundingClientRect();
    var p = pins[i].getBoundingClientRect();
    var w = card.offsetWidth, h = card.offsetHeight;
    var gap = 20, pad = 16;
    var px = p.left + p.width / 2 - m.left, py = p.top + p.height / 2 - m.top;
    var left = px + p.width / 2 + gap;
    var side = 'right';
    if (left + w > m.width - pad) { left = px - p.width / 2 - gap - w; side = 'left'; }
    left = Math.max(pad, Math.min(left, m.width - w - pad));
    var head = map.querySelector('.map__head').getBoundingClientRect();
    var minTop = head.bottom - m.top + pad;          // не залезать на заголовок
    var top = Math.max(minTop, Math.min(py - h / 2, m.height - h - pad));
    card.style.left = Math.round(left) + 'px';
    card.style.top = Math.round(top) + 'px';
    card.style.setProperty('--ox', side === 'right' ? '0%' : '100%');
    card.style.setProperty('--oy', Math.round(py - top) + 'px');
  }

  // на телефоне карта прокручивается вбок — подвести точку к центру
  function bringIntoView(i) {
    if (desktop.matches) return;
    var p = pins[i];
    var x = p.offsetLeft - viewport.clientWidth / 2;
    viewport.scrollTo({ left: x, behavior: reduce ? 'auto' : 'smooth' });
    // карточка лежит внизу экрана — карта приподнимается, чтобы выбранная точка была над ней
    requestAnimationFrame(function () {
      var cardTop = card.hidden ? innerHeight * 0.55 : card.getBoundingClientRect().top;
      var shift = parseFloat(viewport.dataset.lift || 0);
      var pinY = p.getBoundingClientRect().top + p.offsetHeight / 2 + shift;
      var lift = Math.max(0, Math.round(pinY - (cardTop - 48)));
      viewport.dataset.lift = lift;
      viewport.style.transform = lift ? 'translateY(' + -lift + 'px)' : '';
    });
  }
  function dropMap() { viewport.dataset.lift = 0; viewport.style.transform = ''; }

  function setActive(i) {
    pins.forEach(function (p, k) {
      p.classList.toggle('is-active', k === i);
      p.setAttribute('aria-expanded', k === i ? 'true' : 'false');
    });
  }

  function open(i, fromPin) {
    i = (i + PLACES.length) % PLACES.length;
    if (fromPin) lastPin = fromPin;
    var wasOpen = current !== -1;
    current = i;
    setActive(i);
    map.classList.add('has-open');
    peek.classList.remove('is-on');
    bringIntoView(i);

    if (!wasOpen) {
      fill(i);
      card.hidden = false;
      card.style.transition = 'none';         // первая позиция — без «пролёта»
      place(i);
      card.offsetWidth;
      card.style.transition = '';
      requestAnimationFrame(function () { card.classList.add('is-open'); });
      return;
    }
    // переключение: текст гаснет, карточка переезжает к новой точке, текст проявляется
    card.classList.add('is-switching');
    setTimeout(function () {
      fill(i);
      place(i);
      var done = function () { card.classList.remove('is-switching'); };
      if (cImg.complete) setTimeout(done, 60); else { cImg.onload = done; setTimeout(done, 400); }
    }, 180);
  }

  closeCard = close;
  function close() {
    if (current === -1) return;
    current = -1;
    setActive(-1);
    map.classList.remove('has-open');
    card.classList.remove('is-open');
    setTimeout(function () { if (current === -1) card.hidden = true; }, 450);
    dropMap();
    if (lastPin && card.contains(document.activeElement)) lastPin.focus({ preventScroll: true });
  }

  pins.forEach(function (p, i) {
    p.addEventListener('click', function (e) {
      e.stopPropagation();
      if (current === i) close(); else open(i, p);
    });
  });
  card.querySelector('[data-mc-close]').addEventListener('click', close);
  card.querySelector('[data-mc-prev]').addEventListener('click', function () { open(current - 1); });
  card.querySelector('[data-mc-next]').addEventListener('click', function () { open(current + 1); });
  card.addEventListener('click', function (e) { e.stopPropagation(); });

  // клик мимо карточки и Esc — закрыть; стрелки — листать
  document.addEventListener('click', function (e) {
    if (current !== -1 && !card.contains(e.target)) close();
  });
  document.addEventListener('keydown', function (e) {
    if (current === -1) return;
    if (e.key === 'Escape') close();
    else if (map.contains(document.activeElement)) {
      if (e.key === 'ArrowRight') { e.preventDefault(); open(current + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); open(current - 1); }
    }
  });

  // свайп по карточке на телефоне: влево/вправо — листать, вниз — закрыть
  var sx = 0, sy = 0;
  card.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  card.addEventListener('touchend', function (e) {
    var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) open(current + (dx < 0 ? 1 : -1));
    else if (dy > 60) close();
  }, { passive: true });

  window.addEventListener('resize', function () { if (current !== -1) place(current); });

  // телефон: карта стартует с центра квартала
  function centerViewport() {
    if (desktop.matches) return;
    viewport.scrollLeft = (viewport.scrollWidth - viewport.clientWidth) * 0.45;
  }
  var mapImg = map.querySelector('.map__img');
  if (mapImg.complete) centerViewport(); else mapImg.addEventListener('load', centerViewport);
  centerViewport();
  desktop.addEventListener && desktop.addEventListener('change', function () { centerViewport(); if (current !== -1) place(current); });
})();

/* ==========================================================================
   Инфраструктура: фото в галерее мягко плывут внутри рамок при прокрутке
   ========================================================================== */
(function () {
  'use strict';
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var photos = [].slice.call(document.querySelectorAll('.ivb-photo'));
  if (!photos.length) return;
  // фото галереи грузим заранее, сразу после первого экрана — к приходу на блок они уже готовы
  var preload = function () {
    var mi = document.querySelector('.map__img');            // и фото карты — следующий блок
    if (mi) { mi.loading = 'eager'; if (mi.decode) mi.decode().catch(function () {}); }
    photos.forEach(function (ph) {
      var im = ph.querySelector('img');
      im.loading = 'eager';
      if (im.decode) im.decode().catch(function () {});
    });
  };
  // при подходе к блоку: за полтора экрана до инфраструктуры — фото успевают загрузиться и декодироваться,
  // но не отнимают канал у первого экрана и не качаются у тех, кто до блока не долистал
  var near = document.querySelector('#infra') || photos[0];
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es, o) { if (es[0].isIntersecting) { o.disconnect(); preload(); } }, { rootMargin: '0px 0px 150% 0px' }).observe(near);
  } else preload();
  var imgs = photos.map(function (ph) { return ph.querySelector('img'); });
  window.VesnaGeo.add(photos);
  addEventListener('load', function () { setTimeout(tick, 50); });
  var ticking = false;
  function tick() {
    ticking = false;
    var vh = innerHeight;
    var Geo = window.VesnaGeo;
    photos.forEach(function (ph, i) {
      var r = { top: Geo.top(ph), bottom: Geo.bottom(ph) }; r.height = r.bottom - r.top;
      if (r.bottom < -100 || r.top > vh + 100) return;
      // -1 … 1: кадр внизу экрана → вверху; соседние кадры плывут с разной скоростью
      var p = ((r.top + r.height / 2) - vh / 2) / (vh / 2 + r.height / 2);
      var amp = i % 2 ? 4.2 : 3;
      var v = (Math.max(-1, Math.min(1, p)) * amp).toFixed(1);
      if (ph._py !== v) { ph._py = v; imgs[i].style.setProperty('--py', v); }
    });
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(tick); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  tick();
})();

/* ==========================================================================
   Тон плашки сообщения под фон: под каждой плашкой меряем яркость фото (тот же кадр, та же раскладка),
   на светлом — светлое плотное стекло с тёмным текстом (.msg--light), на тёмном и пёстром — тёмное стекло 7% (эталон).
   Пересчёт — при появлении плашки на экране и при ресайзе
   ========================================================================== */
(function () {
  var msgs = Array.prototype.slice.call(document.querySelectorAll('.msg'));
  if (!msgs.length) return;
  var cv = document.createElement('canvas'), SW = 32, SH = 16;
  cv.width = SW; cv.height = SH;
  var cx = cv.getContext('2d', { willReadFrequently: true });

  // фото под плашкой: ближайший контейнер (слайд, первый экран, секция), кадр, который накрывает центр плашки
  function photoUnder(m, r) {
    var box = m.closest('.hs__slide, .hero, section') || document.body;
    var x = r.left + r.width / 2, y = r.top + r.height / 2, best = null, area = 0;
    box.querySelectorAll('img, video').forEach(function (el) {
      if (m.contains(el) || el.closest('.msg, .hero__front')) return;
      var b = el.getBoundingClientRect(), a = b.width * b.height;
      if (x < b.left || x > b.right || y < b.top || y > b.bottom || a <= area) return;
      var ready = el.tagName === 'VIDEO' ? el.readyState >= 2 : (el.complete && el.naturalWidth);
      if (ready) { best = el; area = a; }
    });
    return best;
  }
  // прямоугольник плашки (в координатах экрана) → область исходного кадра с учётом object-fit / object-position
  // у картинок со srcset naturalWidth «поправлен на плотность» (на телефоне 1280w → ~390), а drawImage рисует в реальных пикселях —
  // поэтому меряем по чистой копии того же файла без srcset
  var raw = {};
  function rawOf(el) {
    if (el.tagName === 'VIDEO') return el;
    var src = el.currentSrc || el.src, im = raw[src];
    if (!im) { im = raw[src] = new Image(); im.onload = function () { all(); }; im.src = src; }
    return im.complete && im.naturalWidth ? im : null;
  }
  function srcRect(el, r, im) {
    var b = el.getBoundingClientRect(), cs = getComputedStyle(el);
    var nw = im.videoWidth || im.naturalWidth, nh = im.videoHeight || im.naturalHeight;
    var fit = cs.objectFit, sx, sy, ox = 0, oy = 0;
    if (fit === 'cover' || fit === 'contain') {
      var s = fit === 'cover' ? Math.max(b.width / nw, b.height / nh) : Math.min(b.width / nw, b.height / nh);
      var pos = cs.objectPosition.split(' ').map(function (v) { return v.indexOf('%') > -1 ? parseFloat(v) / 100 : 0.5; });
      ox = (b.width - nw * s) * pos[0]; oy = (b.height - nh * s) * (pos[1] == null ? 0.5 : pos[1]);
      sx = sy = s;
    } else { sx = b.width / nw; sy = b.height / nh; }
    var x0 = (r.left - b.left - ox) / sx, y0 = (r.top - b.top - oy) / sy;
    var w = r.width / sx, h = r.height / sy;
    x0 = Math.max(0, x0); y0 = Math.max(0, y0);
    return [x0, y0, Math.max(1, Math.min(w, nw - x0)), Math.max(1, Math.min(h, nh - y0))];
  }
  function tone(m) {
    var r = m.getBoundingClientRect();
    if (!r.width || r.bottom < -innerHeight || r.top > innerHeight * 2) return;
    var el = photoUnder(m, r); if (!el) return;
    var im = rawOf(el); if (!im) return;
    try {
      var s = srcRect(el, r, im);
      cx.drawImage(im, s[0], s[1], s[2], s[3], 0, 0, SW, SH);
      var d = cx.getImageData(0, 0, SW, SH).data, sum = 0;
      for (var i = 0; i < d.length; i += 4) sum += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
      var L = sum / (d.length / 4);
    } catch (e) { return; }
    // гистерезис: переключаемся только при явной разнице, чтобы плашка не мигала на границе
    var light = m.classList.contains('msg--light') ? L > 0.55 : L > 0.62;
    m.classList.add('msg--tone');
    m.classList.toggle('msg--light', light);
    // светлый тон: белого тем меньше, чем светлее фон — 7% у порога, 5% на самом светлом
    m.style.setProperty('--tone-a', light ? (0.07 - Math.min(1, Math.max(0, (L - 0.62) / 0.3)) * 0.02).toFixed(3) : '');
    m.dataset.lum = L.toFixed(2);
  }
  function all() { msgs.forEach(tone); }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) tone(e.target); }); }, { rootMargin: '20% 0px' });
    msgs.forEach(function (m) { io.observe(m); });
  }
  var t; window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(all, 220); });
  if (document.readyState === 'complete') all(); else window.addEventListener('load', function () { setTimeout(all, 300); });
})();

/* ==========================================================================
   Бесконечные CSS-анимации (пульс точек карты, «запись» камеры, блик кнопки финала) не крутятся за экраном:
   блок вне кадра получает .is-off — его анимации на паузе (см. v3.css)
   ========================================================================== */
(function () {
  if (!('IntersectionObserver' in window)) return;
  var secs = [].slice.call(document.querySelectorAll('main > section, footer'));
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { e.target.classList.toggle('is-off', !e.isIntersecting); });
  }, { rootMargin: '10% 0px' });
  secs.forEach(function (s) { io.observe(s); });
})();
