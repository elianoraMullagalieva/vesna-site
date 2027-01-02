/* Прогулка по квартире. Сначала фото-заставка с точками; 3D (v5/3d, режим ?inline) грузится в тот же кадр и подменяет её без скачка.
   На компьютере — когда блок на экране и листать перестали, на телефоне — по нажатию на точку */
(function () {
  var sec = document.getElementById('walk'), view = sec && sec.querySelector('[data-pg-view]'); if (!view) return;
  var box = sec.querySelector('[data-pg-spots]'), roomEl = sec.querySelector('[data-pg-room]'), nameEl = sec.querySelector('[data-pg-name]'), tones = [].slice.call(sec.querySelectorAll('[data-tone]'));
  var root = document.documentElement, TONE = ['cherry', 'powder', 'blue'];
  var ROOM = { living: 'Гостиная', sofa: 'Гостиная', window: 'Гостиная', kitchen: 'Кухня', table: 'Столовая', hall: 'Прихожая', bedroom: 'Спальня', bedwin: 'Спальня', wardrobe: 'Гардероб', bath: 'Ванная', river: 'Набережная' };
  // где точки на заставке: доли кадра, снятые из 3D (walk.spots() в стартовой точке)
  var START = { land: [['kitchen', 'Кухня', [0.6297, 0.6687]], ['sofa', 'К библиотеке', [0.2786, 0.6878]]], port: [['kitchen', 'Кухня', [0.7989, 0.5189]], ['sofa', 'К библиотеке', [-0.0097, 0.5312]]] };
  var walk = null, frame = null, tone = 0, want = null, at = 'living', seen = false, els = {}, line = false, tries = 0, dog = 0;
  var can = (function () { try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; } })();
  var touch = matchMedia('(hover: none), (max-width: 1023px)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  if (!can) box.hidden = true;

  /* ---------- точки ---------- */
  function spot(id, name) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'pg__spot';
    b.innerHTML = '<b><i></i><svg viewBox="0 0 14 14" aria-hidden="true"><path d="M9 2L4 7l5 5"/></svg><span></span></b>'; b.querySelector('span').textContent = name;
    b.addEventListener('click', function () { go(id); }); box.append(b); return { b: b, w: b.offsetWidth };
  }
  function put(list) {
    var W = sec.clientWidth, H = sec.clientHeight, ids = {}, pad = W < 1024 ? 12 : Math.max(20, W * .0365 - 11), top = H * .16, low = H - 130, all = [], done = [];
    list.forEach(function (s) {
      ids[s.id] = 1; var e = els[s.id]; if (!e) e = els[s.id] = spot(s.id, s.name); else if (e.n !== s.name) { e.b.querySelector('span').textContent = s.name; e.w = e.b.offsetWidth; } e.n = s.name;
      var x = s.x * W, side = s.side; if (!side && x - 16 < pad) side = -1; if (!side && x + e.w - 16 > W - pad) side = 1;
      // видимая точка у правого края остаётся точкой, просто подпись уходит влево
      var px = side < 0 ? pad : side > 0 ? W - pad - e.w : x - 16, arrow = s.side || (side < 0 && x < 0 ? -1 : 0);
      all.push({ e: e, out: +!!side, x: px, y: Math.min(low, Math.max(top, s.y * H)), arrow: arrow });
    });
    for (var k in els) if (!ids[k]) { els[k].b.remove(); delete els[k]; }
    // сначала точки внутри кадра, потом прижатые к краю: они уступают место, подписи не перекрываются
    all.sort(function (a, b) { return a.out - b.out || a.y - b.y; }).forEach(function (o) {
      var hit = function (y) { return done.some(function (q) { return o.x < q.x + q.e.w + 6 && q.x < o.x + o.e.w + 6 && Math.abs(q.y - y) < 43; }); }, y = o.y, n = 0;
      while (hit(y) && n++ < 40) { y += 4; } if (y > low) { y = o.y; n = 0; while (hit(y) && n++ < 40) y -= 4; } o.y = y; done.push(o);
      o.e.b.classList.toggle('is-left', o.arrow < 0); o.e.b.classList.toggle('is-right', o.arrow > 0); o.e.b.style.transform = 'translate(' + o.x.toFixed(1) + 'px,' + (o.y - 22).toFixed(1) + 'px)';
    });
  }
  // заставка лежит как object-fit: cover, object-position: 50% 0
  function still() {
    if (walk) return; var W = sec.clientWidth, H = sec.clientHeight, p = innerWidth <= innerHeight, r = p ? .5 : 16 / 9, iw = Math.max(W, H * r), ih = iw / r;
    put(START[p ? 'port' : 'land'].map(function (s) { var x = .5 + (s[2][0] - .5) * iw / W; return { id: s[0], name: s[1], x: x, y: s[2][1] * ih / H, side: x < 0 ? -1 : x > 1 ? 1 : 0 }; }));
  }
  function wait(id) { for (var k in els) els[k].b.classList.toggle('is-wait', k === id); }

  /* ---------- 3D ---------- */
  function boot() {
    if (frame || !can) return; frame = document.createElement('iframe'); frame.title = 'Квартира в 3D'; frame.tabIndex = -1; frame.setAttribute('aria-hidden', 'true');
    frame.src = 'v5/3d/index.html?inline&style=' + (tone + 1); view.append(frame); alive();
  }
  function alive() { clearTimeout(dog); dog = setTimeout(fail, 30000); }
  function fail() { if (walk) return; if (frame) frame.remove(); frame = null; var asked = want; want = null; wait(null); if (++tries < 2 && asked) { want = asked; wait(want); boot(); } else if (asked) roomEl.textContent = 'Не открылось, нажмите ещё раз'; }
  window.walkHost = {
    load: function (p) { alive(); if (want) roomEl.textContent = 'Открываем, ' + Math.min(99, Math.round(p)) + ' %'; },
    ready: function (w) {
      clearTimeout(dog); walk = w; walk.on = seen; walk.style(tone, true); walk.onframe = function () { if (!walk.moving) put(walk.spots()); };
      walk.onmove = function (id) { sec.classList.add('is-going', 'is-away'); at = id; head(); };
      walk.onstop = function (id) { at = id; roomEl.textContent = ROOM[id]; var f = box.contains(document.activeElement); put(walk.spots()); sec.classList.remove('is-going'); sec.classList.toggle('is-away', id !== 'living'); if (f && box.firstElementChild && !box.contains(document.activeElement)) box.firstElementChild.focus({ preventScroll: true }); head(); };
      requestAnimationFrame(function () { requestAnimationFrame(function () { sec.classList.add('is-live'); roomEl.textContent = ROOM[at]; if (want) { var id = want; want = null; setTimeout(function () { wait(null); walk.go(id); }, 500); } }); });
    }
  };
  function go(id) {
    // ставим кадр ровно во весь экран: дальше человек уже внутри
    var t = sec.getBoundingClientRect().top; if (Math.abs(t) > 3 && Math.abs(t) < innerHeight) scrollTo({ top: scrollY + t, behavior: calm.matches ? 'auto' : 'smooth' });
    if (walk && sec.classList.contains('is-live')) { walk.go(id); return; }
    want = id; wait(id); roomEl.textContent = 'Открываем…'; boot();
  }

  /* ---------- оттенок: вся квартира сразу ---------- */
  function shot(i) {
    var s = TONE[i], p = view.querySelector('.pg__shot').cloneNode(true), im = p.querySelector('img'), u = 'v5/img/progulka/' + s; p.querySelector('source').srcset = u + '-m.webp'; im.loading = 'eager'; im.srcset = u + '-s.webp 1440w, ' + u + '.webp 2560w'; im.src = u + '.webp';
    (im.decode ? im.decode() : Promise.resolve()).catch(function () {}).then(function () { if (tone !== i || walk) return; var old = [].slice.call(view.querySelectorAll('.pg__shot')); p.classList.add('is-new'); old[old.length - 1].after(p); setTimeout(function () { old.forEach(function (o) { o.remove(); }); p.classList.remove('is-new'); }, calm.matches ? 0 : 1150); });
  }
  tones.forEach(function (b, i) { b.addEventListener('click', function () { if (i === tone) return; tone = i; tones.forEach(function (x, k) { x.setAttribute('aria-pressed', String(k === i)); }); nameEl.textContent = b.dataset.name.replace(' и ', ' и\u00a0'); if (walk) walk.style(i, calm.matches); else shot(i); }); });

  /* ---------- осмотреться: тянем кадр; вертикальный жест и колесо листают страницу ---------- */
  var d = null, far = 0;
  view.addEventListener('pointerdown', function (e) { if (!walk || e.button) return; d = [e.clientX, e.clientY]; far = 0; view.setPointerCapture(e.pointerId); view.classList.add('is-drag'); });
  view.addEventListener('pointermove', function (e) {
    if (d) { var dx = e.clientX - d[0], dy = e.clientY - d[1]; d = [e.clientX, e.clientY]; walk.look(dx * (touch.matches ? 1.4 : 1), e.pointerType === 'touch' ? 0 : dy); far += Math.abs(dx) + Math.abs(dy); if (far > 40) sec.classList.add('is-away'); }
    else if (walk && e.pointerType === 'mouse') { var r = view.getBoundingClientRect(); walk.hover((e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1); }
  });
  ['pointerup', 'pointercancel'].forEach(function (n) { view.addEventListener(n, function () { d = null; view.classList.remove('is-drag'); }); });

  /* ---------- шапка без плашки, пока под ней кадр ---------- */
  function head() { root.classList.toggle('on-walk', line && !/window|bed|bath|river/.test(at)); }
  var idle = 0, tick = 0;
  function scroll() { if (!tick) tick = requestAnimationFrame(function () { tick = 0; if (!seen && !line) return; var r = sec.getBoundingClientRect(), on = r.top <= 40 && r.bottom > 40; if (on !== line) { line = on; head(); } }); if (seen && !frame && !touch.matches) { clearTimeout(idle); idle = setTimeout(near, 350); } }
  function near() { var r = sec.getBoundingClientRect(); if (Math.min(r.bottom, innerHeight) - Math.max(r.top, 0) > innerHeight * .45) boot(); }
  addEventListener('scroll', scroll, { passive: true }); addEventListener('resize', function () { still(); scroll(); });
  new IntersectionObserver(function (e) { seen = e[0].isIntersecting; if (walk) walk.on = seen; scroll(); }).observe(sec);
  still(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { for (var k in els) els[k].w = els[k].b.offsetWidth; still(); });
})();
