/*
 * Блок 2 — Планировки
 * Фильтры (комнатность, двойные ползунки цены/площади/этажа, срок, отделка, особенности),
 * сортировка, карточки планировок, карточка планировки с выбором квартиры.
 * На ПК фильтры слева, на планшете/телефоне — в нижней шторке.
 */
(function () {
  'use strict';

  var root = document.querySelector('.plans');
  if (!root) return;

  /* ---------- Данные ----------
     ДЕМО: типовые планировки и квартиры в них сгенерированы для проверки фильтров.
     Цены согласованы с первым экраном (студии от 40, 1-ком от 52, 3-ком от 70 млн).
     Заменить на выгрузку от застройщика: [{id, rooms, area, price, floor, korpus, term, fin, feat}] */
  var NAMES = { s: 'Студия', 1: '1-комнатная', 2: '2-комнатная', 3: '3-комнатная', 4: '4-комнатная' };
  // неразрывные пробелы: «кв. 2028» не разрывается, год не остаётся один на строке
  var TERMS = { '2028-3': 'III\u00a0кв.\u00a02028', '2028-4': 'IV\u00a0кв.\u00a02028' };
  var FINS = { pre: 'Предчистовая', turn: 'Под ключ' };
  var FEATS = { park: 'Вид на парк', corner: 'Угловая', terr: 'С террасой' };

  var LAYOUTS = [
    { id: 'S1', r: 's', area: 38.4,  base: 40.0, fin: ['pre', 'turn'], feat: [],                 floors: [2, 14], korp: [1, 2] },
    { id: 'S2', r: 's', area: 42.1,  base: 43.2, fin: ['pre'],         feat: ['corner'],         floors: [3, 18], korp: [1] },
    { id: 'K1', r: '1', area: 46.8,  base: 52.0, fin: ['pre', 'turn'], feat: [],                 floors: [2, 16], korp: [1, 2] },
    { id: 'K2', r: '1', area: 51.3,  base: 56.4, fin: ['turn'],        feat: ['park'],           floors: [9, 22], korp: [2] },
    { id: 'D1', r: '2', area: 65.9,  base: 61.0, fin: ['pre', 'turn'], feat: [],                 floors: [2, 17], korp: [1, 2] },
    { id: 'D2', r: '2', area: 71.2,  base: 66.5, fin: ['pre'],         feat: ['park'],           floors: [8, 22], korp: [1] },
    { id: 'D3', r: '2', area: 78.5,  base: 72.0, fin: ['turn'],        feat: ['corner', 'park'], floors: [10, 23], korp: [2] },
    { id: 'T1', r: '3', area: 84.3,  base: 70.0, fin: ['pre', 'turn'], feat: [],                 floors: [3, 16], korp: [1] },
    { id: 'T2', r: '3', area: 92.7,  base: 79.0, fin: ['turn'],        feat: ['park'],           floors: [9, 22], korp: [1, 2] },
    { id: 'T3', r: '3', area: 100.1, base: 84.0, fin: ['pre', 'turn'], feat: ['corner', 'park'], floors: [12, 23], korp: [2] },
    { id: 'F1', r: '4', area: 118.6, base: 88.5, fin: ['turn'],        feat: ['park', 'terr'],   floors: [20, 24], korp: [1, 2] },
    { id: 'F2', r: '4', area: 135.8, base: 93.0, fin: ['turn'],        feat: ['corner', 'park', 'terr'], floors: [22, 24], korp: [2] }
  ];

  // детерминированный «случай» — одинаковые данные при каждой загрузке
  var seed = 7;
  function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }

  var FLATS = [];
  LAYOUTS.forEach(function (L) {
    L.korp.forEach(function (k) {
      for (var f = L.floors[0]; f <= L.floors[1]; f++) {
        // часть квартир уже продана; верхний этаж планировки оставляем в продаже, чтобы она не пропала
        if (rnd() > 0.55 && f !== L.floors[1]) continue;
        var price = L.base * (1 + 0.0028 * (f - L.floors[0])) + (k === 2 ? 0.4 : 0);
        price = Math.min(96, Math.round(price * 10) / 10);
        FLATS.push({
          id: L.id + '-' + k + '-' + f,
          layout: L.id,
          r: L.r,
          area: L.area,
          price: price,
          floor: f,
          korp: k,
          term: k === 1 ? '2028-3' : '2028-4',
          fin: L.fin.length > 1 ? L.fin[rnd() < 0.5 ? 0 : 1] : L.fin[0],
          feat: L.feat.filter(function (x) { return x !== 'park' || f >= 9; })
        });
      }
    });
  });
  var byLayout = {};
  LAYOUTS.forEach(function (L) { byLayout[L.id] = L; });

  /* ---------- Форматирование ---------- */
  function fmtNum(v, dec) { return v.toLocaleString('ru-RU', { minimumFractionDigits: dec, maximumFractionDigits: dec }); }
  function mln(v) { return fmtNum(v, v % 1 ? 1 : 0) + ' млн ₽'; }   // 40 млн, 43,2 млн
  function rub(v) { return Math.round(v * 1e6).toLocaleString('ru-RU') + ' ₽'; }
  function m2(v) { return fmtNum(v, v % 1 ? 1 : 0) + ' м²'; }
  function plural(n, one, few, many) {
    var a = n % 10, b = n % 100;
    if (a === 1 && b !== 11) return one;
    if (a >= 2 && a <= 4 && (b < 10 || b >= 20)) return few;
    return many;
  }
  function floorsTxt(a, b) { return a === b ? a + ' этаж' : 'этажи ' + a + '–' + b; }
  // III кв. 2028 / III–IV кв. 2028
  function termsTxt(map) {
    var t = Object.keys(map).sort();
    return t.length > 1 ? 'III\u2060–\u2060IV\u00a0кв.\u00a02028' : TERMS[t[0]];   // \u2060 — не переносить у тире
  }

  /* ---------- Границы ползунков — по данным ---------- */
  function extent(key, step) {
    var lo = Infinity, hi = -Infinity;
    FLATS.forEach(function (f) { lo = Math.min(lo, f[key]); hi = Math.max(hi, f[key]); });
    return [Math.floor(lo / step) * step, Math.ceil(hi / step) * step];
  }
  var BOUNDS = { price: extent('price', 0.5), area: extent('area', 1), floor: extent('floor', 1) };

  /* ---------- Состояние ---------- */
  var state = {
    rooms: new Set(), term: new Set(), fin: new Set(), feat: new Set(),
    price: BOUNDS.price.slice(), area: BOUNDS.area.slice(), floor: BOUNDS.floor.slice(),
    sort: 'price-asc'
  };

  function match(f, skip) {
    if (state.rooms.size && !state.rooms.has(f.r)) return false;
    if (state.term.size && !state.term.has(f.term)) return false;
    if (state.fin.size && !state.fin.has(f.fin)) return false;
    if (state.feat.size) { for (var x of state.feat) if (f.feat.indexOf(x) < 0) return false; }
    if (skip !== 'price' && (f.price < state.price[0] || f.price > state.price[1])) return false;
    if (skip !== 'area' && (f.area < state.area[0] || f.area > state.area[1])) return false;
    if (skip !== 'floor' && (f.floor < state.floor[0] || f.floor > state.floor[1])) return false;
    return true;
  }

  function activeCount() {
    var n = 0;
    ['rooms', 'term', 'fin', 'feat'].forEach(function (k) { if (state[k].size) n++; });
    ['price', 'area', 'floor'].forEach(function (k) {
      if (state[k][0] !== BOUNDS[k][0] || state[k][1] !== BOUNDS[k][1]) n++;
    });
    return n;
  }

  /* ==========================================================================
     Двойной ползунок: два бегунка, тянутся мышью и пальцем, клавиатура, поля «от/до»
     ========================================================================== */
  function DualRange(el, key, onChange) {
    var step = parseFloat(el.dataset.step) || 1;
    var dec = parseInt(el.dataset.dec, 10) || 0;
    var unit = el.dataset.unit || '';
    var min = BOUNDS[key][0], max = BOUNDS[key][1];
    var label = el.closest('fieldset').querySelector('legend').textContent.replace(/,.*$/, '');

    el.innerHTML =
      // «40 — 94 млн ₽» крупными цифрами; каждую можно кликнуть и вписать своё
      '<div class="range__fields">' +
        '<label class="range__field"><span class="visually-hidden">от</span><input inputmode="decimal" data-k="a" aria-label="' + label + ' от"></label>' +
        '<span class="range__dash" aria-hidden="true">—</span>' +
        '<label class="range__field"><span class="visually-hidden">до</span><input inputmode="decimal" data-k="b" aria-label="' + label + ' до"></label>' +
        '<span class="range__unit">' + unit + '</span>' +
      '</div>' +
      '<div class="range__track">' +
        '<div class="range__fill"></div>' +
        '<div class="range__thumb" data-k="a" role="slider" tabindex="0" aria-label="' + label + ': минимум"></div>' +
        '<div class="range__thumb" data-k="b" role="slider" tabindex="0" aria-label="' + label + ': максимум"></div>' +
      '</div>' +
      '<div class="range__ends"><span>' + fmtNum(min, min % 1 ? dec : 0) + '</span><span>' + fmtNum(max, max % 1 ? dec : 0) + ' ' + unit + '</span></div>';

    var track = el.querySelector('.range__track');
    var thumbs = { a: el.querySelector('.range__thumb[data-k="a"]'), b: el.querySelector('.range__thumb[data-k="b"]') };
    var inputs = { a: el.querySelector('input[data-k="a"]'), b: el.querySelector('input[data-k="b"]') };
    var val = state[key];

    // ширина поля — по длине числа, чтобы «40 — 94» стояли рядом, а не в широких коробках
    function fitInput(inp) { inp.style.setProperty('--len', Math.max(1, inp.value.length)); }

    function snap(v) { return Math.min(max, Math.max(min, Math.round((v - min) / step) * step + min)); }
    function pct(v) { return ((v - min) / (max - min)) * 100; }

    function paint(skipInput) {
      el.style.setProperty('--a', pct(val[0]) + '%');
      el.style.setProperty('--b', pct(val[1]) + '%');
      ['a', 'b'].forEach(function (k, i) {
        var t = thumbs[k];
        t.setAttribute('aria-valuemin', i ? val[0] : min);
        t.setAttribute('aria-valuemax', i ? max : val[1]);
        t.setAttribute('aria-valuenow', val[i]);
        t.setAttribute('aria-valuetext', fmtNum(val[i], val[i] % 1 ? dec : 0) + ' ' + unit);
        if (skipInput !== k) inputs[k].value = fmtNum(val[i], val[i] % 1 ? dec : 0);
        fitInput(inputs[k]);
      });
      // если бегунки сошлись у правого края — левый поверх, чтобы его можно было вытащить
      thumbs.a.style.zIndex = val[0] >= max - step / 2 ? 3 : '';
    }

    function set(i, v, skipInput) {
      v = snap(v);
      if (i === 0) v = Math.min(v, val[1]); else v = Math.max(v, val[0]);
      if (v === val[i]) return;
      val[i] = v;
      paint(skipInput);
      onChange();
    }
    this.reset = function () { val[0] = min; val[1] = max; paint(); };
    this.paint = paint;

    // --- перетаскивание ---
    var drag = null;
    function valueAt(clientX) {
      var r = track.getBoundingClientRect();
      return min + Math.min(1, Math.max(0, (clientX - r.left) / r.width)) * (max - min);
    }
    function start(e, i) {
      drag = { i: i, id: e.pointerId, x: e.clientX, decided: val[0] !== val[1] };
      track.setPointerCapture(e.pointerId);
      thumbs[i ? 'b' : 'a'].classList.add('is-drag');
      e.preventDefault();
    }
    track.addEventListener('pointerdown', function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      var v = valueAt(e.clientX);
      var t = e.target.closest('.range__thumb');
      var i;
      if (t) i = t.dataset.k === 'a' ? 0 : 1;
      else {
        // клик по треку: ближайший бегунок прыгает в точку и сразу тянется
        i = Math.abs(v - val[0]) <= Math.abs(v - val[1]) ? 0 : 1;
        if (val[0] === val[1]) i = v < val[0] ? 0 : 1;
        set(i, v);
      }
      start(e, i);
      thumbs[i ? 'b' : 'a'].focus({ preventScroll: true });
    });
    track.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var v = valueAt(e.clientX);
      if (!drag.decided && Math.abs(e.clientX - drag.x) > 2) {
        // бегунки в одной точке — тянем тот, в чью сторону повели
        var was = drag.i;
        drag.i = e.clientX < drag.x ? 0 : 1;
        drag.decided = true;
        if (was !== drag.i) {
          thumbs[was ? 'b' : 'a'].classList.remove('is-drag');
          thumbs[drag.i ? 'b' : 'a'].classList.add('is-drag');
        }
      }
      set(drag.i, v);
    });
    function end(e) {
      if (!drag || (e && e.pointerId !== drag.id)) return;
      thumbs.a.classList.remove('is-drag');
      thumbs.b.classList.remove('is-drag');
      drag = null;
    }
    track.addEventListener('pointerup', end);
    track.addEventListener('pointercancel', end);
    track.addEventListener('lostpointercapture', end);

    // --- клавиатура ---
    ['a', 'b'].forEach(function (k, i) {
      thumbs[k].addEventListener('keydown', function (e) {
        var big = Math.max(step, (max - min) / 10);
        var d = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step, PageDown: -big, PageUp: big }[e.key];
        if (e.key === 'Home') { set(i, i ? val[0] : min); e.preventDefault(); return; }
        if (e.key === 'End') { set(i, i ? max : val[1]); e.preventDefault(); return; }
        if (d === undefined) return;
        if (e.shiftKey) d *= 10;
        set(i, val[i] + d);
        e.preventDefault();
      });
    });

    // --- поля «от/до»: ввод руками, применяется по Enter или при уходе из поля ---
    ['a', 'b'].forEach(function (k, i) {
      var inp = inputs[k];
      function commit() {
        var v = parseFloat(String(inp.value).replace(/\s/g, '').replace(',', '.'));
        if (isNaN(v)) { paint(); return; }
        v = Math.min(max, Math.max(min, v));
        // ввели «от» больше «до» — меняем местами, а не обрезаем
        if (i === 0 && v > val[1]) { val[0] = snap(val[1]); val[1] = snap(v); }
        else if (i === 1 && v < val[0]) { val[1] = snap(val[0]); val[0] = snap(v); }
        else val[i] = snap(v);
        paint();
        onChange();
      }
      inp.addEventListener('change', commit);
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { commit(); inp.blur(); } });
      inp.addEventListener('focus', function () { inp.select(); });
      inp.addEventListener('input', function () { fitInput(inp); });
    });

    paint();
  }

  /* ==========================================================================
     Отрисовка
     ========================================================================== */
  var cardsEl = root.querySelector('[data-cards]');
  var emptyEl = root.querySelector('[data-empty]');

  var PLAN_SVG =
    '<svg viewBox="0 0 160 120" aria-hidden="true">' +
      '<path d="M8 8h144v104H8z"/><path d="M8 62h58M66 8v34M66 52v60M106 62h46M106 62v50"/>' +
      '<path d="M118 8v24" stroke-dasharray="3 4"/>' +
    '</svg>';
  // чертёж планировки, если он уже нарисован (planirovki/); иначе — заглушка
  var drawnCache = {};
  function drawnPlan(id, big) {
    var key = id + (big ? '-big' : '');
    if (key in drawnCache) return drawnCache[key];
    var src = window.PLANS && window.PlanDraw ? window.PLANS.filter(function (p) { return p.id === id; })[0] : null;
    drawnCache[key] = src ? window.PlanDraw.render(src, big ? 900 : 520, big ? { pad: 50 } : { pad: 22, noDims: true, nameSize: 15, dropTight: true }).svg : '';
    return drawnCache[key];
  }
  var ARROW = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h14M12 5l5 5-5 5"/></svg>';

  var cardEls = {};          // id планировки → <li>, чтобы не пересоздавать при каждом движении ползунка
  var lastGroups = [];

  function groupFlats(list) {
    var g = {};
    list.forEach(function (f) {
      var x = g[f.layout] || (g[f.layout] = { L: byLayout[f.layout], flats: [], min: Infinity, f0: 99, f1: 0, terms: {} });
      x.flats.push(f);
      x.min = Math.min(x.min, f.price);
      x.f0 = Math.min(x.f0, f.floor);
      x.f1 = Math.max(x.f1, f.floor);
      x.terms[f.term] = 1;
    });
    var arr = Object.keys(g).map(function (k) { return g[k]; });
    var s = state.sort;
    arr.sort(function (a, b) {
      if (s === 'price-asc') return a.min - b.min;
      if (s === 'price-desc') return b.min - a.min;
      if (s === 'area-asc') return a.L.area - b.L.area;
      return b.L.area - a.L.area;
    });
    return arr;
  }

  function cardHTML(x) {
    var L = x.L;
    var tags = L.feat.length ? '<span class="tag">' + FEATS[L.feat[0]] + '</span>' : '<span></span>';
    return '<article class="card">' +
      '<div class="card__head">' + tags + '<span class="tag tag--warm" data-c-left></span></div>' +
      (drawnPlan(L.id) ? '<div class="plan-ph plan-ph--drawn">' + drawnPlan(L.id) + '</div>'
                       : '<div class="plan-ph">' + PLAN_SVG + '<span class="plan-ph__tag">Планировка ' + L.id + '</span></div>') +
      '<div class="card__body">' +
        '<p class="card__rooms">' + NAMES[L.r] + '</p>' +
        '<p class="card__area">' + m2(L.area) + '</p>' +
        '<p class="card__price" data-c-price></p>' +
        '<p class="card__meta" data-c-meta></p>' +
        '<span class="arrow" aria-hidden="true">' + ARROW + '</span>' +
      '</div>' +
      '<button class="card__btn" type="button" data-open="' + L.id + '" aria-label="' + NAMES[L.r] + ', ' + m2(L.area) + ' — подробнее"></button>' +
    '</article>';
  }

  function updateCard(li, x) {
    li.querySelector('[data-c-price]').textContent = 'от ' + mln(x.min);
    // две строки: этажи / срок ключей — срок целиком, без разрыва на тире и без одинокого года
    li.querySelector('[data-c-meta]').innerHTML =
      '<span>' + floorsTxt(x.f0, x.f1) + '</span><span>ключи\u00a0' + termsTxt(x.terms) + '</span>';
    var n = x.flats.length;
    li.querySelector('[data-c-left]').textContent = n + ' ' + plural(n, 'квартира', 'квартиры', 'квартир');
  }

  function render() {
    var list = FLATS.filter(function (f) { return match(f); });
    var groups = groupFlats(list);
    lastGroups = groups;

    // карточки: переиспользуем существующие, новые появляются с анимацией
    var keep = {};
    groups.forEach(function (x, i) {
      var li = cardEls[x.L.id];
      if (!li) {
        li = document.createElement('li');
        li.innerHTML = cardHTML(x);
        li.firstChild.style.setProperty('--i', Math.min(i, 8));
        cardEls[x.L.id] = li;
      }
      updateCard(li, x);
      keep[x.L.id] = 1;
      cardsEl.appendChild(li);           // appendChild переставляет — порядок по сортировке
    });
    Object.keys(cardEls).forEach(function (id) {
      if (!keep[id]) { cardEls[id].remove(); delete cardEls[id]; }
    });
    emptyEl.hidden = groups.length > 0;
    cardsEl.hidden = groups.length === 0;

    // счётчики
    var n = list.length, gN = groups.length;
    root.querySelector('[data-count-flats]').textContent = n;
    root.querySelector('[data-count-flats-txt]').textContent = plural(n, 'квартира', 'квартиры', 'квартир') + ' под ваши условия';
    root.querySelector('[data-count-layouts]').textContent = gN
      ? gN + ' ' + plural(gN, 'планировка', 'планировки', 'планировок') + ' · ' + n + ' ' + plural(n, 'квартира', 'квартиры', 'квартир') + ' в продаже'
      : 'Ничего не найдено';
    root.querySelector('[data-apply-label]').textContent = n
      ? 'Показать ' + n + ' ' + plural(n, 'квартиру', 'квартиры', 'квартир')
      : 'Ничего не найдено';
    var a = activeCount(), badge = root.querySelector('[data-filters-badge]');
    badge.hidden = !a;
    badge.textContent = a;

  }

  // при движении ползунка — не чаще раза в кадр
  var pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(function () { pending = false; render(); });
  }

  /* ---------- Фильтры ---------- */
  var ranges = {};
  root.querySelectorAll('[data-range]').forEach(function (el) {
    var key = el.dataset.range;
    ranges[key] = new DualRange(el, key, schedule);
  });

  function syncChips(key) {
    root.querySelectorAll('[data-filter="' + key + '"] .chip').forEach(function (c) {
      c.setAttribute('aria-pressed', state[key].has(c.dataset.v) ? 'true' : 'false');
    });
  }
  root.querySelectorAll('[data-filter]').forEach(function (g) {
    var key = g.dataset.filter;
    g.addEventListener('click', function (e) {
      var c = e.target.closest('.chip');
      if (!c) return;
      var v = c.dataset.v;
      if (state[key].has(v)) state[key].delete(v); else state[key].add(v);
      syncChips(key);       // быстрые кнопки и кнопки в шторке — синхронно
      render();
    });
  });

  /* ---------- Сортировка: своё меню (listbox) ---------- */
  (function () {
    var box = root.querySelector('[data-sort]');
    var btn = box.querySelector('.sort__btn');
    var menu = box.querySelector('.sort__menu');
    var label = box.querySelector('[data-sort-label]');
    var opts = [].slice.call(menu.querySelectorAll('[role="option"]'));
    var cur = 0;

    function highlight(i) {
      cur = (i + opts.length) % opts.length;
      opts.forEach(function (o, k) { o.classList.toggle('is-active', k === cur); });
    }
    function open() {
      menu.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      highlight(opts.findIndex(function (o) { return o.getAttribute('aria-selected') === 'true'; }));
      menu.focus({ preventScroll: true });
    }
    function close(refocus) {
      if (menu.hidden) return;
      menu.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
      if (refocus) btn.focus({ preventScroll: true });
    }
    function choose(i) {
      var o = opts[i];
      opts.forEach(function (x) { x.setAttribute('aria-selected', x === o ? 'true' : 'false'); });
      label.textContent = o.textContent;
      state.sort = o.dataset.v;
      close(true);
      render();
    }
    btn.addEventListener('click', function () { if (menu.hidden) open(); else close(false); });
    btn.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { open(); e.preventDefault(); }
    });
    menu.addEventListener('click', function (e) {
      var o = e.target.closest('[role="option"]');
      if (o) choose(opts.indexOf(o));
    });
    menu.addEventListener('mousemove', function (e) {
      var o = e.target.closest('[role="option"]');
      if (o) highlight(opts.indexOf(o));
    });
    menu.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { highlight(cur + 1); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { highlight(cur - 1); e.preventDefault(); }
      else if (e.key === 'Home') { highlight(0); e.preventDefault(); }
      else if (e.key === 'End') { highlight(opts.length - 1); e.preventDefault(); }
      else if (e.key === 'Enter' || e.key === ' ') { choose(cur); e.preventDefault(); }
      else if (e.key === 'Escape') { close(true); e.stopPropagation(); }
      else if (e.key === 'Tab') close(false);
    });
    document.addEventListener('pointerdown', function (e) { if (!box.contains(e.target)) close(false); });
  })();

  function resetAll() {
    ['rooms', 'term', 'fin', 'feat'].forEach(function (k) { state[k].clear(); syncChips(k); });
    Object.keys(ranges).forEach(function (k) { ranges[k].reset(); });
    render();
  }
  root.querySelectorAll('[data-reset]').forEach(function (b) { b.addEventListener('click', resetAll); });

  /* ---------- Шторка фильтров (планшет/телефон) ---------- */
  var filters = root.querySelector('#filters');
  var openBtn = root.querySelector('[data-open-filters]');
  var scrim = document.createElement('div');
  scrim.className = 'filters-scrim';
  root.appendChild(scrim);
  var sheetMQ = matchMedia('(max-width: 1023.98px)');

  var viaKeyboard = false;
  document.addEventListener('keydown', function () { viaKeyboard = true; }, true);
  document.addEventListener('pointerdown', function () { viaKeyboard = false; }, true);

  function lock(on) {
    document.documentElement.classList.toggle('is-locked', on);
    root.classList.toggle('is-raised', on);
  }
  function openFilters() {
    filters.classList.add('is-open');
    scrim.classList.add('is-open');
    openBtn.setAttribute('aria-expanded', 'true');
    lock(true);
    if (viaKeyboard) setTimeout(function () { filters.querySelector('.filters__scroll .chip').focus({ preventScroll: true }); }, 50);
  }
  function closeFilters() {
    if (!filters.classList.contains('is-open')) return;
    filters.classList.remove('is-open');
    scrim.classList.remove('is-open');
    openBtn.setAttribute('aria-expanded', 'false');
    lock(false);
    if (viaKeyboard) openBtn.focus({ preventScroll: true });
  }
  openBtn.addEventListener('click', openFilters);
  scrim.addEventListener('click', closeFilters);
  root.querySelectorAll('[data-close-filters]').forEach(function (b) { b.addEventListener('click', closeFilters); });
  sheetMQ.addEventListener('change', function () { if (!sheetMQ.matches) closeFilters(); });

  /* ---------- Карточка планировки ---------- */
  var drawer = root.querySelector('[data-drawer]');
  var panel = drawer.querySelector('.drawer__panel');
  var content = drawer.querySelector('[data-drawer-content]');
  var lastFocus = null;
  var current = null;     // { L, flats, all, picked }

  function flatRow(f, checked) {
    return '<li class="flat"><label>' +
      '<input type="radio" name="flat" value="' + f.id + '"' + (checked ? ' checked' : '') + '>' +
      '<span class="flat__info">' + f.floor + ' этаж · корпус ' + f.korp +
        '<small>' + FINS[f.fin] + ' · ключи ' + TERMS[f.term] + '</small></span>' +
      '<span class="flat__price">' + mln(f.price) + '</span>' +
    '</label></li>';
  }

  function drawDrawer() {
    var L = current.L;
    var shown = current.showAll ? current.all : current.flats;
    var picked = current.picked;
    var tags = L.feat.map(function (x) { return '<span class="tag">' + FEATS[x] + '</span>'; }).join('') +
      L.fin.map(function (x) { return '<span class="tag">' + FINS[x] + '</span>'; }).join('');
    var rest = current.all.length - current.flats.length;
    content.innerHTML =
      '<p class="dw__rooms">' + NAMES[L.r] + ' · планировка ' + L.id + '</p>' +
      '<h3 class="dw__title" id="drawer-title">' + m2(L.area) + '</h3>' +
      // v3: «план / вид из окна» — переключение кроссфейдом (js/score.js). 3D-вид добавим, когда будут рендеры
      '<div class="dw__view">' +
        '<div class="dw__tabs" role="tablist"><button type="button" class="dw__tab" role="tab" aria-selected="true" data-view="plan">План</button>' +
        '<button type="button" class="dw__tab" role="tab" aria-selected="false" data-view="window">Вид из окна</button></div>' +
        '<div style="position:relative">' +
        (drawnPlan(L.id, true) ? '<div class="dw__plan plan-ph plan-ph--drawn">' + drawnPlan(L.id, true) + '</div>'
                               : '<div class="dw__plan plan-ph">' + PLAN_SVG + '<span class="plan-ph__tag">Здесь будет чертёж планировки</span></div>') +
        '<figure class="dw__window"><img src="assets/img/v3/' + (picked.floor >= 12 ? 'view-high' : 'view-low') + '.webp" alt="Вид из окна, ' + picked.floor + ' этаж" loading="lazy">' +
        '<figcaption>' + picked.floor + ' этаж · ' + (picked.floor >= 12 ? 'лес и река до горизонта' : 'парк под окнами') + '</figcaption></figure>' +
        '</div>' +
      '</div>' +
      '<div class="dw__tags">' + tags + '</div>' +
      '<p class="dw__h">' + (current.showAll ? 'Все квартиры этой планировки' : 'Квартиры под ваши условия') +
        ' · ' + shown.length + '</p>' +
      '<ul class="flats">' + shown.map(function (f) { return flatRow(f, f.id === picked.id); }).join('') + '</ul>' +
      (rest > 0 ? '<div class="flats__more"><button type="button" class="link-btn" data-toggle-all>' +
        (current.showAll ? 'Только подходящие под фильтры' : 'Показать ещё ' + rest + ' ' + plural(rest, 'квартиру', 'квартиры', 'квартир') + ' с этой планировкой') +
        '</button></div>' : '') +
      '<div class="dw__sum">' +
        '<div class="dw__sum-row"><span>' + picked.floor + ' этаж · корпус ' + picked.korp + '</span><b>' + rub(picked.price) + '</b></div>' +
        '<div class="dw__actions">' +
          '<a class="pill-btn pill-btn--dark" href="#callback" data-book>Забронировать</a>' +
          '<a class="pill-btn" href="#callback">Записаться на просмотр</a>' +
        '</div>' +
      '</div>';
  }

  function openDrawer(id) {
    var g = lastGroups.find(function (x) { return x.L.id === id; });
    if (!g) return;
    var all = FLATS.filter(function (f) { return f.layout === id; }).sort(function (a, b) { return a.price - b.price; });
    var flats = g.flats.slice().sort(function (a, b) { return a.price - b.price; });
    current = { L: g.L, flats: flats, all: all, picked: flats[0], showAll: false };
    drawDrawer();
    lastFocus = document.activeElement;
    drawer.hidden = false;
    lock(true);
    panel.scrollTop = 0;
    requestAnimationFrame(function () { requestAnimationFrame(function () { drawer.classList.add('is-open'); }); });
    panel.focus({ preventScroll: true });
  }
  function closeDrawer() {
    if (drawer.hidden) return;
    drawer.classList.remove('is-open');
    panel.style.transform = '';
    lock(false);
    setTimeout(function () { drawer.hidden = true; }, 450);
    if (lastFocus && viaKeyboard) lastFocus.focus({ preventScroll: true });
  }

  cardsEl.addEventListener('click', function (e) {
    var b = e.target.closest('[data-open]');
    if (b) openDrawer(b.dataset.open);
  });
  drawer.addEventListener('click', function (e) {
    if (e.target.closest('[data-close-drawer]')) { closeDrawer(); return; }
    if (e.target.closest('[data-toggle-all]')) {
      current.showAll = !current.showAll;
      drawDrawer();
      return;
    }
    if (e.target.closest('a[href="#callback"]')) closeDrawer();
  });
  drawer.addEventListener('change', function (e) {
    if (e.target.name !== 'flat') return;
    current.picked = current.all.find(function (f) { return f.id === e.target.value; });
    var row = content.querySelector('.dw__sum-row');
    row.innerHTML = '<span>' + current.picked.floor + ' этаж · корпус ' + current.picked.korp + '</span><b>' + rub(current.picked.price) + '</b>';
  });

  // Esc закрывает; Tab не уходит за пределы открытой карточки
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closeDrawer(); closeFilters(); return; }
    if (e.key !== 'Tab' || drawer.hidden) return;
    var f = panel.querySelectorAll('button, a[href], input, [tabindex]:not([tabindex="-1"])');
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { last.focus(); e.preventDefault(); }
    else if (!e.shiftKey && document.activeElement === last) { first.focus(); e.preventDefault(); }
  });

  // Телефон: карточку можно смахнуть вниз, когда она прокручена к началу
  (function swipe(target, close) {
    var y0 = null, dy = 0;
    target.addEventListener('touchstart', function (e) {
      if (!sheetMQ.matches || target.scrollTop > 0) { y0 = null; return; }
      y0 = e.touches[0].clientY; dy = 0;
    }, { passive: true });
    target.addEventListener('touchmove', function (e) {
      if (y0 === null) return;
      dy = e.touches[0].clientY - y0;
      if (dy > 0) { target.style.transition = 'none'; target.style.transform = 'translateY(' + dy + 'px)'; }
    }, { passive: true });
    target.addEventListener('touchend', function () {
      if (y0 === null) return;
      target.style.transition = '';
      target.style.transform = '';
      if (dy > 110) close();
      y0 = null;
    });
  })(panel, closeDrawer);

  render();
})();

/* ==========================================================================
   Мини-шапка каталога на телефоне: когда панель с комнатностью и «Фильтрами»
   уезжает вверх, под шапкой сайта выезжает её компактная копия и держится,
   пока на экране карточки квартир. Кнопки копии нажимают оригинальные —
   логика фильтров одна, состояние синхронизируется само.
   ========================================================================== */
(function () {
  'use strict';
  var plans = document.getElementById('flats');
  if (!plans) return;
  var bar = plans.querySelector('.results__bar');
  var cards = plans.querySelector('[data-cards]');
  var quick = [].slice.call(plans.querySelectorAll('.chips--quick .chip'));
  var openBtn = plans.querySelector('[data-open-filters]');
  var badge = plans.querySelector('[data-filters-badge]');
  if (!bar || !cards || !quick.length || !openBtn) return;
  var mq = window.matchMedia('(max-width: 1023.98px)');
  var header = document.querySelector('.site-header');

  var mini = document.createElement('div');
  mini.className = 'pl-mini';
  mini.setAttribute('aria-hidden', 'true');
  mini.innerHTML = '<div class="pl-mini__chips">' + quick.map(function (c, i) {
    return '<button type="button" class="pl-mini__chip" tabindex="-1" data-i="' + i + '" aria-pressed="' + c.getAttribute('aria-pressed') + '">' + c.textContent + '</button>';
  }).join('') + '</div>' +
    '<button type="button" class="pl-mini__btn" tabindex="-1"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 6h14M3 14h14"/><circle cx="7" cy="6" r="2"/><circle cx="13" cy="14" r="2"/></svg><span class="pl-mini__txt">Фильтры</span><span class="pl-mini__badge" hidden></span></button>';
  document.body.appendChild(mini);
  var mChips = [].slice.call(mini.querySelectorAll('.pl-mini__chip'));
  var mBadge = mini.querySelector('.pl-mini__badge');

  mini.addEventListener('click', function (e) {
    var c = e.target.closest('.pl-mini__chip');
    if (c) {
      quick[+c.getAttribute('data-i')].click();
      // список стал короче или длиннее — возвращаем к началу каталога: панель фильтров, счётчик и первые карточки
      requestAnimationFrame(function () {
        var top = (header ? header.getBoundingClientRect().bottom : 0) + 12;
        var y = bar.getBoundingClientRect().top + window.pageYOffset - top;
        if (window.pageYOffset > y) window.scrollTo({ top: y, behavior: 'smooth' });
        kick();
      });
      return;
    }
    if (e.target.closest('.pl-mini__btn')) openBtn.click();
  });

  function sync() {
    quick.forEach(function (c, i) { mChips[i].setAttribute('aria-pressed', c.getAttribute('aria-pressed')); });
    if (badge) { mBadge.hidden = badge.hidden; mBadge.textContent = badge.textContent; }
  }
  var mo = new MutationObserver(sync);
  quick.forEach(function (c) { mo.observe(c, { attributes: true, attributeFilter: ['aria-pressed'] }); });
  if (badge) mo.observe(badge, { attributes: true, childList: true, characterData: true, subtree: true });

  var on = false, raf = 0;
  function check() {
    raf = 0;
    if (!mq.matches) { if (on) { on = false; mini.classList.remove('is-on'); } return; }   // ПК: мини-шапки нет — ничего не замеряем
    var top = header ? header.getBoundingClientRect().bottom : 0;
    var want = false;
    if (!document.documentElement.classList.contains('is-locked')) {
      var b = bar.getBoundingClientRect(), c = cards.getBoundingClientRect();
      want = b.bottom < top && c.bottom > top + 160;      // панель ушла вверх, а карточки ещё на экране
    }
    if (want !== on) {
      on = want;
      if (on) mini.style.setProperty('--pl-mini-top', Math.round(top) + 'px');
      mini.classList.toggle('is-on', on);
      mini.setAttribute('aria-hidden', on ? 'false' : 'true');
      mChips.concat(mini.querySelector('.pl-mini__btn')).forEach(function (el) { el.tabIndex = on ? 0 : -1; });
    }
  }
  function kick() { if (!raf) raf = requestAnimationFrame(check); }
  window.addEventListener('scroll', kick, { passive: true });
  window.addEventListener('resize', kick);
  sync(); kick();
})();
