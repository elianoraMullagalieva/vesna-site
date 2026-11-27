/* ==========================================================================
   Отрисовка планировок в стиле архитектурного буклета:
   кремовый лист, толстые чёрные стены, тонкие контуры мебели, пол доской,
   плитка в мокрых зонах, подписи антиквой.
   Все размеры плана — в сантиметрах. Толщина линий и кегль — в пикселях
   итоговой картинки (через коэффициент k = см на 1 px).
   ========================================================================== */
(function (root) {
  'use strict';

  var C = {
    paper: '#EFECE9',      // фон листа — тёплый светлый, на тон светлее #EDEAE7
    wall: '#141414',
    ink: '#333333',
    hatch: '#D3D3D3',
    tile: '#D6D6D6',
    text: '#1F1F1F',
    sub: '#666666'
  };

  var NS = 'http://www.w3.org/2000/svg';
  // цвет листа можно переопределить снаружи: --plan-paper на любом родителе (для примерки оттенков)
  var PAPER = 'var(--plan-paper, ' + C.paper + ')';
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function n(v) { return Math.round(v * 100) / 100; }

  /* ---------- примитивы SVG (строкой — быстро и годится для PNG) ---------- */
  function rect(x, y, w, h, r, a) { return '<rect x="' + n(x) + '" y="' + n(y) + '" width="' + n(w) + '" height="' + n(h) + '"' + (r ? ' rx="' + n(r) + '"' : '') + (a || '') + '/>'; }
  function line(x1, y1, x2, y2, a) { return '<line x1="' + n(x1) + '" y1="' + n(y1) + '" x2="' + n(x2) + '" y2="' + n(y2) + '"' + (a || '') + '/>'; }
  function circ(cx, cy, r, a) { return '<circle cx="' + n(cx) + '" cy="' + n(cy) + '" r="' + n(r) + '"' + (a || '') + '/>'; }
  function ell(cx, cy, rx, ry, a) { return '<ellipse cx="' + n(cx) + '" cy="' + n(cy) + '" rx="' + n(rx) + '" ry="' + n(ry) + '"' + (a || '') + '/>'; }
  function path(d, a) { return '<path d="' + d + '"' + (a || '') + '/>'; }

  /* ==========================================================================
     Мебель. Каждая фигура рисуется в своих координатах (w × h),
     «спиной» к верхней стене: кровать — изголовьем вверх, диван — спинкой вверх.
     ========================================================================== */
  var F = {};

  F.bed = function (w, h, o) {
    var s = '';
    s += rect(0, 0, w, h, 7);
    s += rect(0, 0, w, 9, 3);                                  // изголовье
    var pw = o.single ? w - 18 : (w - 24) / 2;
    s += rect(9, 15, pw, 32, 7);                               // подушки
    if (!o.single) s += rect(15 + pw, 15, pw, 32, 7);
    s += rect(2, 56, w - 4, h - 58, 8);                        // одеяло
    s += line(4, 70, w - 4, 70);                               // отворот
    s += path('M' + n(w * 0.58) + ' ' + n(h - 2) + ' Q ' + n(w * 0.8) + ' ' + n(h * 0.8) + ' ' + n(w - 2) + ' ' + n(h * 0.66));
    return s;
  };
  F.bedSingle = function (w, h, o) { return F.bed(w, h, { single: true }); };

  // тумбочка с лампой: круг и черта, как в образце
  F.round = function (w, h) {
    var r = Math.min(w, h) / 2;
    return circ(w / 2, h / 2, r) + line(w / 2, h / 2 - r, w / 2, h / 2 + r);
  };

  F.sofa = function (w, h) {
    var s = rect(0, 0, w, h, 9);
    s += rect(0, 0, w, 19, 7);                                 // спинка
    s += rect(0, 0, 17, h, 7) + rect(w - 17, 0, 17, h, 7);     // подлокотники
    var cnt = w > 210 ? 3 : 2, cw = (w - 34) / cnt;
    for (var i = 0; i < cnt; i++) s += rect(17 + i * cw + 1.5, 21, cw - 3, h - 25, 5);
    return s;
  };

  F.armchair = function (w, h) {
    var s = rect(0, 0, w, h, 14);
    s += path('M 3 ' + n(h * 0.55) + ' L 3 14 Q 3 3 14 3 L ' + n(w - 14) + ' 3 Q ' + n(w - 3) + ' 3 ' + n(w - 3) + ' 14 L ' + n(w - 3) + ' ' + n(h * 0.55));
    s += rect(13, 15, w - 26, h - 22, 8);
    return s;
  };

  F.coffeeOval = function (w, h) {
    var r = Math.min(w, h) / 2;
    var s = rect(0, 0, w, h, r);
    s += circ(w * 0.42, h / 2, Math.min(w, h) * 0.12);
    s += rect(w * 0.58, h * 0.36, Math.min(w, h) * 0.22, Math.min(w, h) * 0.28, 2);
    return s;
  };
  F.coffeeRound = function (w, h) { var r = Math.min(w, h) / 2; return circ(w / 2, h / 2, r) + circ(w / 2, h / 2, r * 0.32); };

  F.rug = function (w, h) { return rect(0, 0, w, h, 2) + rect(6, 6, w - 12, h - 12, 1, ' class="thin"'); };
  F.rugRound = function (w, h) { var r = Math.min(w, h) / 2; return circ(w / 2, h / 2, r) + circ(w / 2, h / 2, r - 6, ' class="thin"'); };

  F.media = function (w, h) {
    return rect(0, 0, w, h, 2) + line(w * 0.16, 5, w * 0.84, 5, ' class="bold"') + circ(w * 0.08, h * 0.6, Math.min(4, h * 0.2));
  };

  F.dresser = function (w, h) {
    var s = rect(0, 0, w, h, 1), cnt = Math.max(2, Math.round(w / 55));
    for (var i = 1; i < cnt; i++) s += line(w * i / cnt, 0, w * i / cnt, h);
    return s + line(0, h - 4, w, h - 4, ' class="thin"');
  };

  // шкаф: штанга с плечиками
  F.wardrobe = function (w, h) {
    var s = rect(0, 0, w, h, 1);
    s += line(4, h / 2, w - 4, h / 2, ' class="thin"');
    for (var x = 10; x < w - 6; x += 9) s += line(x - 3, h / 2 - h * 0.3, x + 3, h / 2 + h * 0.3, ' class="thin"');
    return s;
  };
  F.closet = F.wardrobe;

  F.shelf = function (w, h) {
    var s = rect(0, 0, w, h, 1), long = w > h, L = long ? w : h, step = 32;
    for (var t = step; t < L - 8; t += step) s += long ? line(t, 0, t, h) : line(0, t, w, t);
    return s;
  };

  F.chair = function (w, h) {
    return rect(0, 0, w, h, 8) + path('M 4 ' + n(h * 0.4) + ' L 4 8 Q 4 4 8 4 L ' + n(w - 8) + ' 4 Q ' + n(w - 4) + ' 4 ' + n(w - 4) + ' 8 L ' + n(w - 4) + ' ' + n(h * 0.4));
  };

  function chairAt(cx, cy, ang) {
    var cw = 42, ch = 42;
    return '<g transform="translate(' + n(cx) + ' ' + n(cy) + ') rotate(' + ang + ') translate(' + (-cw / 2) + ' ' + (-ch / 2) + ')">' + F.chair(cw, ch) + '</g>';
  }

  // стол со стульями (стулья — снаружи габарита стола)
  F.tableRect = function (w, h, o) {
    var s = '', long = w >= h, L = long ? w : h, per = Math.max(1, Math.floor(L / 62)), gap = 26;
    for (var i = 0; i < per; i++) {
      var t = L * (i + 0.5) / per;
      if (long) { s += chairAt(t, -gap, 0) + chairAt(t, h + gap, 180); }
      else { s += chairAt(-gap, t, 270) + chairAt(w + gap, t, 90); }
    }
    if (o.ends) {
      if (long) s += chairAt(-gap, h / 2, 270) + chairAt(w + gap, h / 2, 90);
      else s += chairAt(w / 2, -gap, 0) + chairAt(w / 2, h + gap, 180);
    }
    s += rect(0, 0, w, h, 3);
    s += circ(w / 2, h / 2, Math.min(w, h) * 0.12, ' class="thin"');
    return s;
  };
  F.tableRound = function (w, h, o) {
    var r = Math.min(w, h) / 2, s = '', cnt = o.chairs || 4;
    for (var i = 0; i < cnt; i++) {
      var a = (i / cnt) * Math.PI * 2 + (o.off || 0);
      s += chairAt(w / 2 + Math.cos(a) * (r + 24), h / 2 + Math.sin(a) * (r + 24), a * 180 / Math.PI + 90);
    }
    return s + circ(w / 2, h / 2, r) + circ(w / 2, h / 2, r * 0.25, ' class="thin"');
  };

  // остров с барными стульями
  F.island = function (w, h, o) {
    var s = rect(0, 0, w, h, 2) + rect(5, 5, w - 10, h - 10, 1, ' class="thin"');
    var cnt = o.n || 2, side = o.stools || 'left';
    for (var i = 0; i < cnt; i++) {
      var t = (i + 0.5) / cnt;
      if (side === 'left') s += circ(-20, h * t, 15);
      if (side === 'right') s += circ(w + 20, h * t, 15);
      if (side === 'top') s += circ(w * t, -20, 15);
      if (side === 'bottom') s += circ(w * t, h + 20, 15);
    }
    return s;
  };

  // кухонная столешница: мойка и варочная панель по долям длины
  F.counter = function (w, h, o) {
    var s = rect(0, 0, w, h, 1) + line(0, h - 4, w, h - 4, ' class="thin"');
    if (o.sink != null) {
      var sx = w * o.sink;
      s += rect(sx - 34, 9, 32, h - 22, 5) + rect(sx + 2, 9, 32, h - 22, 5) + circ(sx, 6, 2.5);
    }
    if (o.hob != null) {
      var hx = w * o.hob;
      s += rect(hx - 30, 6, 60, h - 14, 2, ' class="thin"');
      [[-14, 18], [14, 18], [-14, h - 22], [14, h - 22]].forEach(function (p, i) { s += circ(hx + p[0], p[1] + 2, i % 3 ? 7 : 9); });
    }
    return s;
  };

  F.fridge = function (w, h, o) {
    return rect(0, 0, w, h, 2) + rect(4, 4, w - 8, h - 8, 1, ' class="thin"') + label(w / 2, h / 2 + 3, 'ХОЛ.', o.k * 7.5, 'tag');
  };

  F.washer = function (w, h, o) {
    var r = Math.min(w, h);
    return rect(0, 0, w, h, 3) + circ(w / 2, h / 2 + 2, r * 0.3) + circ(w / 2, h / 2 + 2, r * 0.2, ' class="thin"');
  };

  F.bathtub = function (w, h) {
    var s = rect(0, 0, w, h, 6);
    s += rect(7, 7, w - 14, h - 14, Math.min(w, h) / 2 - 7);
    s += circ(w - 22, h / 2, 3);
    return s;
  };

  F.shower = function (w, h) {
    return rect(0, 0, w, h, 1) + line(0, 0, w, h, ' class="thin"') + line(w, 0, 0, h, ' class="thin"') + circ(w / 2, h / 2, 4);
  };

  F.toilet = function (w, h) {
    var tank = h * 0.27;
    var s = rect(w * 0.08, 0, w * 0.84, tank, 3);
    s += ell(w / 2, tank + (h - tank) / 2, w * 0.46, (h - tank) / 2 - 1);
    s += ell(w / 2, tank + (h - tank) / 2 + 2, w * 0.3, (h - tank) / 2 - 9, ' class="thin"');
    return s;
  };

  F.vanity = function (w, h) {
    var s = rect(0, 0, w, h, 2), cnt = w > 120 ? 2 : 1;
    for (var i = 0; i < cnt; i++) {
      var cx = w * (i + 0.5) / cnt;
      s += rect(cx - 20, 12, 40, h - 22, 10) + circ(cx, 7, 2.5);
    }
    return s;
  };
  F.sinkSmall = function (w, h) { return rect(0, 0, w, h, 2) + rect(7, 10, w - 14, h - 17, 8) + circ(w / 2, 6, 2); };

  F.desk = function (w, h) { return rect(0, 0, w, h, 1) + rect(w * 0.62, 6, w * 0.28, h * 0.42, 1, ' class="thin"'); };

  F.lounger = function (w, h) {
    return rect(0, 0, w, h, 10) + rect(4, 4, w - 8, h * 0.28, 7) + line(6, h * 0.66, w - 6, h * 0.66, ' class="thin"');
  };

  // растение: листья вокруг центра
  F.plant = function (w, h) {
    var r = Math.min(w, h) / 2, s = '', cnt = 9;
    for (var i = 0; i < cnt; i++) {
      var a = i * 360 / cnt;
      s += '<g transform="translate(' + n(w / 2) + ' ' + n(h / 2) + ') rotate(' + n(a) + ')">' + ell(0, -r * 0.55, r * 0.17, r * 0.45) + line(0, -r * 0.15, 0, -r * 0.92, ' class="thin"') + '</g>';
    }
    return s + circ(w / 2, h / 2, r * 0.16);
  };

  /* ---------- подписи ---------- */
  function label(x, y, t, size, cls) {
    return '<text x="' + n(x) + '" y="' + n(y) + '" font-size="' + n(size) + '" class="' + (cls || '') + '" text-anchor="middle">' + t + '</text>';
  }
  // «Кухня-гостиная» → вторая часть курсивом, как Living <i>Room</i> в образце
  function roomName(t) {
    var parts = t.split(/(?=[-\s])/);
    if (parts.length < 2) return esc(t);
    return esc(parts[0]) + '<tspan font-style="italic">' + esc(parts.slice(1).join('')) + '</tspan>';
  }
  function dims(w, h) {
    var f = function (v) { return (Math.round(v / 5) * 5 / 100).toFixed(2).replace(/0$/, '').replace('.', ','); };
    return f(w) + ' × ' + f(h);
  }

  /* ==========================================================================
     Стены. Сегмент: ['H', y, x1, x2, t, gaps] или ['V', x, y1, y2, t, gaps]
     gap: [a, b, 'win'] — окно; [a, b, 'door', 'a'|'b', ±1] — дверь (петля и
     сторона открывания); [a, b, 'open'] — проём.
     ========================================================================== */
  function wallSvg(w) {
    var dir = w[0], c = w[1], a = w[2], b = w[3], t = w[4], gaps = (w[5] || []).slice().sort(function (p, q) { return p[0] - q[0]; });
    var pieces = [], cur = a - t / 2;
    gaps.forEach(function (g) { pieces.push([cur, g[0]]); cur = g[1]; });
    pieces.push([cur, b + t / 2]);
    var s = '';
    pieces.forEach(function (p) {
      if (p[1] - p[0] <= 0.5) return;
      s += dir === 'H' ? rect(p[0], c - t / 2, p[1] - p[0], t, 0, ' class="wall"') : rect(c - t / 2, p[0], t, p[1] - p[0], 0, ' class="wall"');
    });
    return s;
  }

  function openingSvg(w) {
    var dir = w[0], c = w[1], t = w[4], s = '';
    (w[5] || []).forEach(function (g) {
      var a = g[0], b = g[1], type = g[2], L = b - a;
      if (type === 'win') {
        s += dir === 'H'
          ? rect(a, c - t / 2, L, t, 0, ' class="win"') + line(a, c, b, c, ' class="thin"')
          : rect(c - t / 2, a, t, L, 0, ' class="win"') + line(c, a, c, b, ' class="thin"');
        // откосы окна — тонкая линия наружу, как в образце
        s += dir === 'H'
          ? line(a, c - t / 2 - 6, b, c - t / 2 - 6, ' class="thin"') + line(a, c - t / 2 - 6, a, c - t / 2, ' class="thin"') + line(b, c - t / 2 - 6, b, c - t / 2, ' class="thin"')
          : '';
      }
      if (type === 'door') {
        var hinge = g[3] || 'a', sw = g[4] || 1, ang = (g[5] || 62) * Math.PI / 180;
        var hp, d, nrm;
        if (dir === 'H') { hp = [hinge === 'a' ? a : b, c]; d = [hinge === 'a' ? 1 : -1, 0]; nrm = [0, sw]; }
        else { hp = [c, hinge === 'a' ? a : b]; d = [0, hinge === 'a' ? 1 : -1]; nrm = [sw, 0]; }
        var cl = [hp[0] + d[0] * L, hp[1] + d[1] * L];
        var op = [hp[0] + L * (Math.cos(ang) * d[0] + Math.sin(ang) * nrm[0]), hp[1] + L * (Math.cos(ang) * d[1] + Math.sin(ang) * nrm[1])];
        var cross = d[0] * nrm[1] - d[1] * nrm[0];
        var sweep = cross > 0 ? 1 : 0;
        s += path('M ' + n(cl[0]) + ' ' + n(cl[1]) + ' A ' + n(L) + ' ' + n(L) + ' 0 0 ' + sweep + ' ' + n(op[0]) + ' ' + n(op[1]), ' class="arc"');
        // полотно — тонкий прямоугольник 4 см
        var th = 4, px = -(op[1] - hp[1]) / L * th, py = (op[0] - hp[0]) / L * th;
        s += path('M ' + n(hp[0]) + ' ' + n(hp[1]) + ' L ' + n(op[0]) + ' ' + n(op[1]) + ' L ' + n(op[0] + px) + ' ' + n(op[1] + py) + ' L ' + n(hp[0] + px) + ' ' + n(hp[1] + py) + ' Z', ' class="leaf"');
        // четверти проёма
        s += dir === 'H'
          ? line(a, c - t / 2, a, c + t / 2, ' class="thin"') + line(b, c - t / 2, b, c + t / 2, ' class="thin"')
          : line(c - t / 2, a, c + t / 2, a, ' class="thin"') + line(c - t / 2, b, c + t / 2, b, ' class="thin"');
      }
    });
    return s;
  }

  /* ---------- пол ---------- */
  function floorSvg(r, id) {
    if (r.f === 'none') return '';
    var s = '<clipPath id="' + id + '">' + rect(r.x, r.y, r.w, r.h) + '</clipPath>';
    s += rect(r.x, r.y, r.w, r.h, 0, ' style="fill:' + PAPER + '"');
    var g = '';
    var f = r.f || 'wood';
    if (f === 'wood') { for (var x = r.x + 6; x < r.x + r.w; x += 12) g += line(x, r.y, x, r.y + r.h); }
    if (f === 'woodH' || f === 'deck') { var st = f === 'deck' ? 15 : 12; for (var y = r.y + 6; y < r.y + r.h; y += st) g += line(r.x, y, r.x + r.w, y); }
    if (f === 'tile') {
      for (var tx = r.x + 30; tx < r.x + r.w; tx += 30) g += line(tx, r.y, tx, r.y + r.h);
      for (var ty = r.y + 30; ty < r.y + r.h; ty += 30) g += line(r.x, ty, r.x + r.w, ty);
    }
    s += '<g clip-path="url(#' + id + ')" class="' + (f === 'tile' ? 'tileline' : 'hatch') + '">' + g + '</g>';
    return s;
  }

  /* ---------- терраса/лоджия: настил и ограждение двойной линией ---------- */
  function terraceSvg(t, id) {
    var s = floorSvg({ x: t.x, y: t.y, w: t.w, h: t.h, f: 'deck' }, id);
    var o = 7, sides = t.sides || 'tlr';
    var X1 = t.x, Y1 = t.y, X2 = t.x + t.w, Y2 = t.y + t.h;
    // ограждение — двойная линия по открытым сторонам
    if (sides.indexOf('t') > -1) s += line(X1, Y1, X2, Y1, ' class="rail"') + line(X1 + (sides.indexOf('l') > -1 ? o : 0), Y1 + o, X2 - (sides.indexOf('r') > -1 ? o : 0), Y1 + o, ' class="rail"');
    if (sides.indexOf('b') > -1) s += line(X1, Y2, X2, Y2, ' class="rail"') + line(X1 + (sides.indexOf('l') > -1 ? o : 0), Y2 - o, X2 - (sides.indexOf('r') > -1 ? o : 0), Y2 - o, ' class="rail"');
    if (sides.indexOf('l') > -1) s += line(X1, Y1, X1, Y2, ' class="rail"') + line(X1 + o, Y1 + (sides.indexOf('t') > -1 ? o : 0), X1 + o, Y2 - (sides.indexOf('b') > -1 ? o : 0), ' class="rail"');
    if (sides.indexOf('r') > -1) s += line(X2, Y1, X2, Y2, ' class="rail"') + line(X2 - o, Y1 + (sides.indexOf('t') > -1 ? o : 0), X2 - o, Y2 - (sides.indexOf('b') > -1 ? o : 0), ' class="rail"');
    return s;
  }

  /* ==========================================================================
     Сборка: план → SVG строкой
     ========================================================================== */
  /* ==========================================================================
     Геометрия для проверки: габариты мебели (со стульями), створки дверей, стены
     ========================================================================== */
  var FIXED = { bed: 1, bedSingle: 1, round: 1, counter: 1, fridge: 1, wardrobe: 1, closet: 1, bathtub: 1, shower: 1,
                toilet: 1, vanity: 1, sinkSmall: 1, washer: 1, island: 1, shelf: 1 };   // эти стоят у стены по смыслу
  var SOFT = { rug: 1, rugRound: 1 };                                         // ковры можно перекрывать
  var GAP = 12;                                                              // воздух от стены до мебели, см

  function box(x, y, w, h) { return { x1: x, y1: y, x2: x + w, y2: y + h }; }
  function hit(a, b, pad) { pad = pad || 0; return a.x1 < b.x2 + pad && a.x2 + pad > b.x1 && a.y1 < b.y2 + pad && a.y2 + pad > b.y1; }
  // попадание в створку: прямоугольник задевает четверть круга радиусом L от петли
  function hitAny(a, o, pad) {
    if (!hit(a, o, pad)) return false;
    if (!o.door) return true;
    var cx = Math.max(a.x1 - pad, Math.min(o.hx, a.x2 + pad)), cy = Math.max(a.y1 - pad, Math.min(o.hy, a.y2 + pad));
    return Math.hypot(cx - o.hx, cy - o.hy) < o.L;
  }
  function area(a, b) { return Math.max(0, Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1)) * Math.max(0, Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1)); }

  // габарит предмета в плане, включая стулья вокруг стола и барные стулья
  function itemBox(it) {
    var type = it[0], x = it[1], y = it[2], w = it[3], h = it[4], o = it[6] || {}, rot = it[5] || 0;
    var b = box(x, y, w, h), e = 47;
    if (type === 'tableRect') {
      if (w >= h) { b.y1 -= e; b.y2 += e; if (o.ends) { b.x1 -= e; b.x2 += e; } }
      else { b.x1 -= e; b.x2 += e; if (o.ends) { b.y1 -= e; b.y2 += e; } }
    }
    if (type === 'tableRound') {
      var cnt = o.chairs || 4, r0 = Math.min(w, h) / 2, cx0 = x + w / 2, cy0 = y + h / 2;
      for (var ci = 0; ci < cnt; ci++) {
        var aa = (ci / cnt) * Math.PI * 2 + (o.off || 0), px = cx0 + Math.cos(aa) * (r0 + 24), py = cy0 + Math.sin(aa) * (r0 + 24);
        b.x1 = Math.min(b.x1, px - 21); b.x2 = Math.max(b.x2, px + 21); b.y1 = Math.min(b.y1, py - 21); b.y2 = Math.max(b.y2, py + 21);
      }
    }
    if (type === 'island') {
      var sd = o.stools || 'left';
      if (sd === 'left') b.x1 -= 37; if (sd === 'right') b.x2 += 37; if (sd === 'top') b.y1 -= 37; if (sd === 'bottom') b.y2 += 37;
    }
    if (rot % 90 !== 0) { var cx = x + w / 2, cy = y + h / 2, r = Math.max(w, h) * 0.62; b = box(cx - r, cy - r, 2 * r, 2 * r); }
    return b;
  }

  function wallRects(plan) {
    var out = [];
    plan.walls.forEach(function (w) {
      var dir = w[0], c = w[1], a = w[2], bb = w[3], t = w[4], gaps = (w[5] || []).slice().sort(function (p, q) { return p[0] - q[0]; });
      var cur = a - t / 2;
      gaps.forEach(function (g) { push(cur, g[0]); cur = g[1]; });
      push(cur, bb + t / 2);
      function push(p0, p1) {
        if (p1 - p0 <= 0.5) return;
        out.push(dir === 'H' ? box(p0, c - t / 2, p1 - p0, t) : box(c - t / 2, p0, t, p1 - p0));
      }
    });
    return out;
  }

  // зона, которую заметает дверь (квадрат L×L от петли в сторону открывания)
  function doorZones(plan) {
    var out = [];
    plan.walls.forEach(function (w) {
      (w[5] || []).forEach(function (g) {
        if (g[2] !== 'door') return;
        var L = g[1] - g[0], sw = g[4] || 1, c = w[1];
        var hinge = g[3] || 'a', zb, hx, hy;
        if (w[0] === 'H') { zb = box(g[0], sw > 0 ? c : c - L, L, L); hx = hinge === 'a' ? g[0] : g[1]; hy = c; }
        else { zb = box(sw > 0 ? c : c - L, g[0], L, L); hx = c; hy = hinge === 'a' ? g[0] : g[1]; }
        zb.hx = hx; zb.hy = hy; zb.L = L; zb.door = true;
        out.push(zb);
      });
    });
    return out;
  }

  // мягкая мебель и столы не прижимаются к стенам: отодвигаем на GAP
  function nudge(plan, walls) {
    plan.furn.forEach(function (it) {
      if (FIXED[it[0]] || it[0] === 'plant') return;
      for (var pass = 0; pass < 3; pass++) {
        var moved = false;
        walls.forEach(function (r) {
          var b = itemBox(it);
          if (!hit(b, r, GAP - 0.5)) return;
          var opts = [
            [(b.x2 + GAP) - r.x1, -1, 0], [r.x2 - (b.x1 - GAP), 1, 0],
            [(b.y2 + GAP) - r.y1, 0, -1], [r.y2 - (b.y1 - GAP), 0, 1]
          ].sort(function (p, q) { return p[0] - q[0]; });
          var m = opts[0];
          if (m[0] > 60) return;                       // стена далеко «внутри» — не наш случай
          it[1] += m[1] * m[0]; it[2] += m[2] * m[0]; moved = true;
        });
        if (!moved) break;
      }
    });
  }

  // ширина текста (для поиска места под подпись)
  var mctx = null;
  function textW(t, px, weight) {
    if (!mctx) mctx = document.createElement('canvas').getContext('2d');
    mctx.font = (weight || 400) + ' ' + px + 'px Onest, sans-serif';
    return mctx.measureText(t).width;
  }

  /* ==========================================================================
     Сборка: план → SVG строкой (+ отчёт о пересечениях)
     ========================================================================== */
  var uid = 0;
  function render(plan, pxW, opts) {
    opts = opts || {};
    uid++;
    plan = JSON.parse(JSON.stringify(plan));
    // растения — акцент, а не узор: одно на небольшую квартиру, не больше двух на большую
    var plantMax = plan.W > 1000 ? 2 : 1, plants = 0;
    plan.furn = plan.furn.filter(function (it) { return it[0] !== 'plant' || ++plants <= plantMax; });
    // наружный контур тоньше — чертёж легче и изящнее (24 → 17 см), перегородки без изменений
    plan.walls.forEach(function (w) { if (w[4] >= 20) w[4] = Math.round(w[4] * 0.7); });
    var pad = opts.pad != null ? opts.pad : 70;
    var minX = 0, minY = 0, maxX = plan.W, maxY = plan.H;
    (plan.terraces || []).forEach(function (t) { minX = Math.min(minX, t.x); minY = Math.min(minY, t.y); maxX = Math.max(maxX, t.x + t.w); maxY = Math.max(maxY, t.y + t.h); });
    minX -= pad; minY -= pad; maxX += pad; maxY += pad;
    if (opts.micro) maxY += 46;                          // полоса под линейку масштаба и стрелку севера
    var vbW = maxX - minX, vbH = maxY - minY;
    var k = vbW / pxW;                     // см на 1 px итоговой картинки
    var pxH = Math.round(vbH / k);

    var walls = wallRects(plan), doors = doorZones(plan);
    nudge(plan, walls);

    var css = '' +
      '.f{fill:' + PAPER + ';stroke:' + C.ink + ';stroke-width:' + n(1.4 * k) + ';stroke-linejoin:round;stroke-linecap:round}' +
      '.f .thin,.thin{stroke-width:' + n(0.9 * k) + ';fill:none;stroke:' + C.ink + '}' +
      '.f .bold{stroke-width:' + n(2.2 * k) + '}' +
      '.wall{fill:' + C.wall + '}' +
      '.win{fill:' + PAPER + ';stroke:' + C.ink + ';stroke-width:' + n(0.9 * k) + '}' +
      '.leaf{fill:' + PAPER + ';stroke:' + C.ink + ';stroke-width:' + n(1 * k) + '}' +
      '.arc{fill:none;stroke:' + C.ink + ';stroke-width:' + n(0.7 * k) + '}' +
      '.hatch line{stroke:' + C.hatch + ';stroke-width:' + n(1 * k) + '}' +
      '.tileline line{stroke:' + C.tile + ';stroke-width:' + n(1 * k) + '}' +
      '.rail{fill:none;stroke:' + C.ink + ';stroke-width:' + n(0.9 * k) + '}' +
      'text{font-family:"Onest",sans-serif;fill:' + C.text + '}' +
      'text.name{font-weight:400;letter-spacing:-.01em}' +
      'text.dim{fill:' + C.sub + ';font-weight:300}' +
      'text.tag{font-weight:400;fill:' + C.sub + ';letter-spacing:.06em;stroke:none}';

    // стили только для этого чертежа: на странице их может быть несколько с разной толщиной линий
    var sid = 'pd' + uid;
    css = css.split('}').filter(function (r) { return r.trim(); }).map(function (r) {
      var parts = r.split('{');
      return parts[0].split(',').map(function (sel) { return '#' + sid + ' ' + sel.trim(); }).join(',') + '{' + parts[1] + '}';
    }).join('');
    var s = '<svg xmlns="' + NS + '" id="' + sid + '" viewBox="' + n(minX) + ' ' + n(minY) + ' ' + n(vbW) + ' ' + n(vbH) + '" width="' + pxW + '" height="' + pxH + '">';
    s += '<style>' + css + '</style>';
    s += rect(minX, minY, vbW, vbH, 0, ' style="fill:' + PAPER + '"');

    (plan.terraces || []).forEach(function (t, i) { s += terraceSvg(t, 'p' + uid + 't' + i); });
    plan.rooms.forEach(function (r, i) { s += floorSvg(r, 'p' + uid + 'r' + i); });

    s += '<g class="f">';
    plan.furn.forEach(function (it) {
      var type = it[0], x = it[1], y = it[2], w = it[3], h = it[4], rot = it[5] || 0, o = it[6] || {};
      o.k = k;
      var sideways = Math.round(rot / 90) % 2 !== 0;
      var lw = sideways ? h : w, lh = sideways ? w : h;
      if (!F[type]) return;
      s += '<g transform="translate(' + n(x + w / 2) + ' ' + n(y + h / 2) + ') rotate(' + rot + ') translate(' + n(-lw / 2) + ' ' + n(-lh / 2) + ')">' + F[type](lw, lh, o) + '</g>';
    });
    s += '</g>';

    plan.walls.forEach(function (w) { s += wallSvg(w); });
    plan.walls.forEach(function (w) { s += openingSvg(w); });

    /* ---------- подписи: ищем свободное место в комнате ---------- */
    // кегль привязан к масштабу: на больших планах чуть мельче в пикселях, чтобы не спорить с комнатами
    var sc = Math.sqrt(0.9 / k);
    var namePx = opts.nameSize || Math.max(16, Math.min(24, 21 * sc)), dimPx = opts.dimSize || Math.max(12, Math.min(16, 14.5 * sc));
    var nameSize = namePx * k, dimSize = dimPx * k;
    var obst = [];
    plan.furn.forEach(function (it) { obst.push(itemBox(it)); });   // ковры тоже: линия ковра не должна резать подпись
    var blocked = obst.concat(doors);
    var report = [];
    var placed = [];

    plan.rooms.concat(plan.labels || []).forEach(function (r) {
      if (!r.n) return;
      var dt0 = (r.d === false || opts.noDims) ? '' : (typeof r.d === 'string' ? r.d : dims(r.dw || r.w - 12, r.dh || r.h - 12));
      var area0 = r.room || (r.w ? [r.x, r.y, r.w, r.h] : null);
      var px0 = r.lx != null ? r.lx : (area0 ? area0[0] + area0[2] / 2 : 0);
      var py0 = r.ly != null ? r.ly : (area0 ? area0[1] + area0[3] / 2 : 0);
      // варианты: полный размер с размерами комнаты → без размеров → чуть мельче
      // в маленьких комнатах (санузел, гардеробная) подпись мельчает ступенями, но не наезжает на мебель
      var tries = dt0 ? [[1, dt0], [1, ''], [0.86, ''], [0.76, ''], [0.68, '']] : [[1, ''], [0.86, ''], [0.76, ''], [0.68, '']];
      var best = null, fs = 1, dt = '', bw = 0, bh = 0, soft = null;
      for (var tI = 0; tI < tries.length && !best; tI++) {
        fs = tries[tI][0]; dt = tries[tI][1];
        bw = Math.max(textW(r.n, namePx * fs, 400), dt ? textW(dt, dimPx, 300) : 0) * k + 8;
        bh = nameSize * fs * 1.0 + (dt ? dimSize * 1.5 : 0) + 4;
        if (!area0) break;
        var cands = [];
        var gap = fs < 0.7 ? 3 : 6, edge = fs < 0.7 ? 2 : 4;   // на мелком кегле зазоры тоже тоньше
        for (var cy = area0[1] + bh / 2 + edge; cy <= area0[1] + area0[3] - bh / 2 - edge; cy += 3)
          for (var cx = area0[0] + bw / 2 + edge; cx <= area0[0] + area0[2] - bw / 2 - edge; cx += 3)
            cands.push([cx, cy, (cx - px0) * (cx - px0) + (cy - py0) * (cy - py0)]);
        cands.sort(function (p, q) { return p[2] - q[2]; });
        for (var i = 0; i < cands.length; i++) {
          var lb = box(cands[i][0] - bw / 2, cands[i][1] - bh / 2, bw, bh);
          if (walls.some(function (o) { return hit(lb, o, fs < 0.7 ? 1 : 2); })) continue;
          if (placed.some(function (o) { return hit(lb, o, 6); })) continue;
          if (blocked.some(function (o) { return hitAny(lb, o, gap); })) {
            // запасной вариант на самом мелком кегле: место, где подпись меньше всего задевает предметы
            if (tI === tries.length - 1) {
              var ov = 0;
              obst.forEach(function (o) { ov += area(lb, o); });
              doors.forEach(function (d) { if (hitAny(lb, d, 0)) ov += 1e6; });   // створку двери не перекрываем никогда
              if (!soft || ov < soft[3]) soft = [cands[i][0], cands[i][1], 0, ov];
            }
            continue;
          }
          best = cands[i]; break;
        }
      }
      // мини-версия: если подписи совсем негде встать чисто — лучше без неё, чем поверх мебели
      if (!best && opts.dropTight) { report.push('подпись «' + r.n + '» скрыта в мини-версии'); return; }
      if (!best && soft) { best = soft; report.push('подпись «' + r.n + '» стоит на мелком кегле с касанием'); }
      if (!best) { best = [px0, py0]; report.push('подпись «' + r.n + '» не нашла свободного места'); }
      placed.push(box(best[0] - bw / 2, best[1] - bh / 2, bw, bh));
      var top = best[1] - bh / 2 + 2;
      var base = top + nameSize * fs * 0.8;
      s += '<text x="' + n(best[0]) + '" y="' + n(base) + '" font-size="' + n(nameSize * fs) + '" class="name" text-anchor="middle">' + esc(r.n) + '</text>';
      if (dt) s += label(best[0], base + dimSize * 1.45, dt, dimSize, 'dim');
    });

    /* ---------- отчёт: мебель на мебели, мебель в створке двери, мебель у стены ---------- */
    var items = plan.furn.filter(function (it) { return !SOFT[it[0]] && it[0] !== 'plant'; });
    for (var i2 = 0; i2 < items.length; i2++) {
      var bi = itemBox(items[i2]);
      for (var j = i2 + 1; j < items.length; j++) {
        if (area(bi, itemBox(items[j])) > 30) report.push(items[i2][0] + '@' + items[i2][1] + ',' + items[i2][2] + ' × ' + items[j][0] + '@' + items[j][1] + ',' + items[j][2]);
      }
      doors.forEach(function (d) { if (hitAny(bi, d, -2)) report.push('дверь задевает ' + items[i2][0] + '@' + items[i2][1] + ',' + items[i2][2]); });
      walls.forEach(function (wr) { if (area(box(bi.x1 + 3, bi.y1 + 3, bi.x2 - bi.x1 - 6, bi.y2 - bi.y1 - 6), wr) > 0) report.push('в стене: ' + items[i2][0] + '@' + items[i2][1] + ',' + items[i2][2]); });
    }

    /* ---------- микроэлементы альбома: линейка 0 · 1 · 2 м и стрелка севера ---------- */
    if (opts.micro) {
      var by = Math.max(plan.H, (plan.terraces || []).reduce(function (m, t) { return Math.max(m, t.y + t.h); }, 0)) + 34;
      var bx = 0, bh = 4.5 * k, fs = 10.5 * k;
      s += '<g class="micro">';
      s += rect(bx, by, 100, bh, 0, ' fill="' + C.wall + '"') + rect(bx + 100, by, 100, bh, 0, ' fill="none" stroke="' + C.wall + '" stroke-width="' + n(1 * k) + '"');
      [0, 100, 200].forEach(function (x, i) {
        s += '<text x="' + n(bx + x) + '" y="' + n(by + bh + fs * 1.25) + '" font-size="' + n(fs) + '" class="dim" text-anchor="' + (i ? 'middle' : 'start') + '">' + (i === 2 ? '2 м' : i) + '</text>';
      });
      var nx = maxX - pad - 6 * k, ny = by + bh / 2, r = 11 * k;
      s += circ(nx, ny, r, ' fill="none" stroke="' + C.ink + '" stroke-width="' + n(0.9 * k) + '"');
      s += path('M ' + n(nx) + ' ' + n(ny - r * 0.8) + ' L ' + n(nx + r * 0.42) + ' ' + n(ny + r * 0.55) + ' L ' + n(nx) + ' ' + n(ny + r * 0.25) + ' Z', ' fill="' + C.wall + '"');
      s += path('M ' + n(nx) + ' ' + n(ny - r * 0.8) + ' L ' + n(nx - r * 0.42) + ' ' + n(ny + r * 0.55) + ' L ' + n(nx) + ' ' + n(ny + r * 0.25) + ' Z', ' fill="none" stroke="' + C.wall + '" stroke-width="' + n(0.8 * k) + '"');
      s += '<text x="' + n(nx - r - 6 * k) + '" y="' + n(ny + fs * 0.36) + '" font-size="' + n(fs) + '" class="dim" text-anchor="end">С</text>';
      s += '</g>';
    }
    s += '</svg>';
    return { svg: s, w: pxW, h: pxH, report: report };
  }

  /* ---------- зеркальная копия планировки (как в реальных секциях дома) ---------- */
  function mirror(p) {
    var W = p.W;
    var flipRot = function (r) { return (360 - (r || 0)) % 360; };
    var q = JSON.parse(JSON.stringify(p));
    q.rooms.forEach(function (r) { r.x = W - r.x - r.w; if (r.lx != null) r.lx = W - r.lx; });
    (q.terraces || []).forEach(function (t) { t.x = W - t.x - t.w; if (t.sides) t.sides = t.sides.replace(/[lr]/g, function (c) { return c === 'l' ? 'r' : 'l'; }); });
    (q.labels || []).forEach(function (l) { if (l.room) l.room = [W - l.room[0] - l.room[2], l.room[1], l.room[2], l.room[3]]; if (l.lx != null) l.lx = W - l.lx; });
    q.furn.forEach(function (it) {
      it[1] = W - it[1] - it[3];
      it[5] = flipRot(it[5]);
      var o = it[6];
      if (o && o.stools) o.stools = o.stools === 'left' ? 'right' : o.stools === 'right' ? 'left' : o.stools;
    });
    q.walls.forEach(function (w) {
      if (w[0] === 'H') {
        var a = w[2], b = w[3]; w[2] = W - b; w[3] = W - a;
        (w[5] || []).forEach(function (g) { var ga = g[0]; g[0] = W - g[1]; g[1] = W - ga; if (g[2] === 'door') g[3] = g[3] === 'a' ? 'b' : 'a'; });
      } else {
        w[1] = W - w[1];
        (w[5] || []).forEach(function (g) { if (g[2] === 'door') g[4] = -(g[4] || 1); });
      }
    });
    return q;
  }

  root.PlanDraw = { render: render, mirror: mirror, colors: C };
})(window);
