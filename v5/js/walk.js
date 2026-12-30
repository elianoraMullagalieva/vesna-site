/* Три интерьера: оттенок и комната меняются на месте, 3D грузится только по нажатию «Войти» */
(function () {
  var sec = document.getElementById('walk'), d = document.getElementById('walk-full'); if (!sec || !d) return;
  var ROOMS = { living: ['Гостиная', 13.6], kitchen: ['Кухня', 19.6], bedroom: ['Спальня', 29.4], wardrobe: ['Гардероб', 35.8], bath: ['Ванная', 40.2] };
  var STYLES = ['cherry', 'powder', 'blue'], NAMES = ['Олива и вишня', 'Олива и пудра', 'Олива и голубой'];
  var stage = sec.querySelector('.walk__open'), room = 'living', style = 'cherry', turn = 0, demo, mob = matchMedia('(max-width: 1023px)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  var url = function (r, s, k) { return 'v5/img/walk/' + r + '-' + s + (k || '') + '.webp?v=2'; }, main = function (r, s) { return url(r, s, mob.matches ? '-m' : ''); }, seen = {};
  function warm(r, s) { var u = main(r, s); if (seen[u]) return; seen[u] = new Image(); seen[u].src = u; }
  function press(list, on) { list.forEach(function (b) { b.setAttribute('aria-pressed', String(on(b))); }); }
  var sb = [].slice.call(sec.querySelectorAll('[data-style]')), rb = [].slice.call(sec.querySelectorAll('[data-room]'));
  function show(r, s) {
    if (r === room && s === style) return;
    var kind = r === room ? 'is-tone' : 'is-room', my = ++turn; room = r; style = s;
    press(sb, function (b) { return b.dataset.style === s; }); press(rb, function (b) { return b.dataset.room === r; });
    if (kind === 'is-room') { sb.forEach(function (b) { b.querySelector('img').src = url(r, b.dataset.style, '-s'); }); var on = rb.filter(function (b) { return b.dataset.room === r; })[0], box = on.parentNode; if (box.scrollWidth > box.clientWidth) box.scrollTo({ left: on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2, behavior: calm.matches ? 'auto' : 'smooth' }); }
    var p = document.createElement('picture'), so = document.createElement('source'), im = new Image(); p.className = 'walk__shot ' + kind; so.media = '(max-width: 1023px)'; so.srcset = url(r, s, '-m'); im.alt = ROOMS[r][0] + ', интерьер «' + NAMES[STYLES.indexOf(s)] + '»'; p.append(so, im); im.src = url(r, s);
    var put = function () { if (my !== turn) return; stage.append(p); var done = function () { while (p.previousElementSibling) p.previousElementSibling.remove(); p.classList.remove('is-tone', 'is-room'); }; if (calm.matches) done(); else p.addEventListener('animationend', function (e) { if (e.target === p) setTimeout(done, kind === 'is-room' ? 400 : 0); }); STYLES.forEach(function (k) { warm(r, k); }); };
    (im.decode ? im.decode() : Promise.resolve()).then(put, put);
  }
  function stop() { clearInterval(demo); demo = 0; }
  sb.forEach(function (b) { b.addEventListener('click', function () { stop(); show(room, b.dataset.style); }); });
  rb.forEach(function (b) { b.addEventListener('click', function () { stop(); show(b.dataset.room, style); }); b.addEventListener('pointerenter', function () { warm(b.dataset.room, style); }); });
  /* первый раз на экране блок сам показывает все три оттенка и возвращается к первому */
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (e, o) { if (e[0].isIntersecting) { o.disconnect(); STYLES.forEach(function (k) { warm(room, k); }); } }, { rootMargin: '500px' }).observe(sec);
    var used = false; sec.addEventListener('pointerdown', function () { used = true; stop(); }); sec.addEventListener('keydown', function () { used = true; stop(); });
    if (!calm.matches) new IntersectionObserver(function (e, o) { if (!e[0].isIntersecting) return; o.disconnect(); var n = 0; if (used) return; demo = setInterval(function () { show(room, STYLES[++n % 3]); if (n === 3) stop(); }, 3600); }, { threshold: .6 }).observe(stage);
  }
  /* 3D открывается в выбранной комнате и оттенке, а выбранное внутри возвращается в блок */
  var frame = d.querySelector('[data-walk-frame]'), last;
  function open(e) { e.preventDefault(); stop(); last = e.currentTarget; var f = document.createElement('iframe'); f.title = 'Прогулка по квартире'; f.allow = 'fullscreen'; f.src = 'v5/3d/index.html?embed&style=' + (STYLES.indexOf(style) + 1) + '&t=' + ROOMS[room][1]; frame.replaceChildren(f); d.showModal(); document.documentElement.style.overflow = 'hidden'; f.addEventListener('load', function () { f.contentWindow.focus(); }); }
  function shut() {
    var f = frame.firstElementChild, i = -1; try { i = [].findIndex.call(f.contentDocument.querySelectorAll('#sty button'), function (b) { return b.getAttribute('aria-pressed') === 'true'; }); } catch (err) {}
    frame.replaceChildren(); document.documentElement.style.overflow = ''; if (last) last.focus({ preventScroll: true }); if (i >= 0) show(room, STYLES[i]);
  }
  document.querySelectorAll('[data-walk-open]').forEach(function (b) { b.addEventListener('click', open); });
  d.querySelector('[data-walk-close]').addEventListener('click', function () { d.close(); }); d.addEventListener('close', shut);
  addEventListener('message', function (e) { if (e.origin === location.origin && e.data === 'walk:close' && d.open) d.close(); });
})();
