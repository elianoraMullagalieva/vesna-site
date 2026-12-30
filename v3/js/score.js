/* ==========================================================================
   Весна · версия 3 — партитура анимации (GSAP 3 + ScrollTrigger).
   Тайминги, кривые и амплитуды — из подписей под кадрами Figma «4 · На верстку».

   Инструменты оркестра (одни на весь сайт):
     fog     — «из тумана»: blur 18→0, y 24, прозрачность · 900 мс · expo.out
     curtain — фото-занавес: clip-path снизу + scale 1.06→1 · 1200 мс · quart.out
     rise    — подъём деталей: y 12–40, прозрачность · quart.out / expo.out
     count   — докрутка цифры от «почти финала» · power2.out
     idle    — после входа фото медленно дышит 1→1.03 за 8 с · sine.inOut
   Правила: слои стартуют с шагом 120–250 мс и перекрываются, вход 1,4–2,2 с,
   back.out(1.2) — не больше одного акцента на экран.
   ========================================================================== */
(function () {
  'use strict';
  var root = document.documentElement;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function release() { root.classList.remove('gs-pre'); }
  if (reduce || !window.gsap || !window.ScrollTrigger) { release(); return; }
  gsap.registerPlugin(ScrollTrigger);

  var EASE = { text: 'expo.out', photo: 'quart.out', num: 'power2.out', idle: 'sine.inOut', accent: 'back.out(1.2)' };
  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return [].slice.call((c || document).querySelectorAll(s)); }
  function dl(el) { var v = parseFloat(getComputedStyle(el).getPropertyValue('--dl')); return isNaN(v) ? 0 : v / 1000; }
  var desktop = function () { return innerWidth >= 1024; };

  /* ---------- инструменты ---------- */
  function fog(tl, els, at, o) {
    o = o || {};
    if (!els || (els.length === 0)) return;
    // fromTo с явным финалом: конечное состояние не зависит от того, что было в момент создания
    tl.fromTo(els,
      { autoAlpha: 0, y: o.y == null ? 24 : o.y, filter: 'blur(' + (o.blur || 18) + 'px)' },
      { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: o.d || 0.9, ease: EASE.text, stagger: o.step || 0, clearProps: 'filter,transform' }, at);
  }
  function curtain(tl, fig, at, o) {
    if (!fig) return;
    o = o || {};
    var img = fig.tagName === 'IMG' ? fig : $('img, video', fig);
    tl.fromTo(fig, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: o.d || 1.2, ease: EASE.photo, clearProps: 'clipPath' }, at);
    if (img && img !== fig) tl.from(img, { scale: 1.06, duration: (o.d || 1.2) + 0.3, ease: EASE.photo }, at);
  }
  function rise(tl, els, at, o) {
    o = o || {};
    if (!els || els.length === 0) return;
    tl.fromTo(els, { autoAlpha: 0, y: o.y == null ? 12 : o.y },
      { autoAlpha: 1, y: 0, duration: o.d || 0.6, ease: o.ease || EASE.text, stagger: o.step || 0, clearProps: 'transform' }, at);
  }
  // число в тексте: «2 500 000», «5,4», «788» — докручиваем от доли финала, формат сохраняем
  function count(tl, el, at, o) {
    o = o || {};
    var raw = el.getAttribute('data-count') || el.textContent;
    var m = raw.replace(/\s| /g, '').match(/-?\d+(?:[.,]\d+)?/);
    if (!m) return;
    var dec = (m[0].split(/[.,]/)[1] || '').length;
    var to = parseFloat(m[0].replace(',', '.'));
    var from = o.from != null ? o.from : to * 0.92;
    var prefix = el.textContent.slice(0, el.textContent.search(/\d/));
    var tail = el.textContent.slice(el.textContent.search(/\d[\d\s .,]*/) ).replace(/^[\d\s .,]+/, '');
    var fmt = function (v) {
      var s = v.toFixed(dec).replace('.', ',');
      var parts = s.split(',');
      parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
      return prefix + parts.join(',') + tail;
    };
    var st = { v: from };
    el.textContent = fmt(from);
    tl.to(st, { v: to, duration: o.d || 1.4, ease: EASE.num, onUpdate: function () { el.textContent = fmt(st.v); } }, at);
  }
  // медленное «дыхание» кадра — только пока кадр на экране: вне экрана бесконечная анимация не тратит кадры
  function idle(el) {
    var els = [].concat(el).filter(Boolean); if (!els.length) return;
    var tw = gsap.to(els, { scale: 1.03, duration: 8, ease: EASE.idle, yoyo: true, repeat: -1, paused: true });
    if (!('IntersectionObserver' in window)) { tw.play(); return; }
    new IntersectionObserver(function (es) { if (es[0].isIntersecting) tw.play(); else tw.pause(); }).observe(els[0]);
  }
  // запуск партитуры, когда блок вошёл в кадр
  function onEnter(sec, tl, start) {
    var go = function () { tl.play(); };
    var st = ScrollTrigger.create({ trigger: sec, start: start || 'top 72%', once: true, onEnter: go, onEnterBack: go, onLeave: go });
    // страница открыта уже прокрученной (якорь, перезагрузка): блок на экране или выше — играем сразу
    if (st.start <= scrollY + 1) tl.play();
  }

  /* ==========================================================================
     Этап 01 · Первый экран — оркестр входа 1,6 с, затем наезд камеры скроллом
     ========================================================================== */
  function hero() {
    var sec = $('.hero'); if (!sec) return;
    var media = $('.hero__media', sec), photo = $('.hero__photo', sec), film = $('.hero__film', sec);
    // резкая башня (слой над «Весной») повторяет все движения фото
    var fMedia = $('.hero__front-media', sec), fPhoto = $('.hero__front-photo', sec);
    var soft = $('.hero__soft', sec);                     // мягкая копия: размытие объектива только под текстом
    var photos = [photo, soft].filter(Boolean), medias = media;
    var PLANE = root.classList.contains('exit-plane');    // ?exit=plane — кадр целиком уезжает вверх одной плоскостью
    // резкая башня — копия кадра: каждый кадр берёт ровно те же transform и прозрачность, что у фона, — разъехаться не может
    if (fMedia && fPhoto) gsap.ticker.add(function () {
      if (root.classList.contains('hero-gone')) return;   // первый экран ушёл — копировать нечего
      var a = media.style.transform, b = photo.style.transform, o = photo.style.opacity, v = photo.style.visibility;
      if (fMedia.style.transform !== a) fMedia.style.transform = a;
      if (fPhoto.style.transform !== b) fPhoto.style.transform = b;
      if (fPhoto.style.opacity !== o) fPhoto.style.opacity = o;
      if (fPhoto.style.visibility !== v) fPhoto.style.visibility = v;
    });
    var headerParts = $$('.site-header .menu-btn, .site-header .logo, .site-header .contacts, .site-header .callback, .hero .location');
    var title = $('.hero__title-i', sec), terms = $('.hero__terms', sec);
    var cta = $$('.hero__cta > span', sec), prices = $$('.hero__prices .price', sec), msgs = $$('.hero__note .msg', sec);

    var tl = gsap.timeline({ delay: 0.1 });
    // 01 · 0 мс — пусто: тёплый белый фон
    // 02 · 0–1600 мс — фото проявляется (слой 1), навигация (слой 2) с 200 мс
    tl.from(photos, { autoAlpha: 0, scale: 1.06, duration: 1.6, ease: EASE.photo }, 0);
    rise(tl, headerParts, 0.2, { y: 8, d: 0.5, step: 0.05 });
    // 03 · 350–1250 мс — «Весна» из тумана (слой 3); подзаголовок и кнопка — слой 4 с 600 мс
    fog(tl, title, 0.35, { blur: 18, y: 24, d: 0.9 });
    fog(tl, $('.hero__mark', sec), 0.5, { blur: 10, y: 0, d: 0.8 });   // знак над «Весной» — вместе с ней, а не раньше фото
    fog(tl, [terms, $('.hero__badge', sec), $('.hero__cta', sec)].filter(Boolean), 0.6, { blur: 10, y: 16, d: 0.8, step: 0.08 });
    // 04 · 900–1600 мс — цены (слой 5): стаггер 80 мс, y 12; back.out — только у стрелки
    rise(tl, prices, 0.9, { y: 12, d: 0.6, step: 0.08 });
    tl.from($('.hero__cta-icon', sec), { scale: 0.6, duration: 0.6, ease: EASE.accent }, 1.0);
    // сообщения жителей: по одному, пауза 900 мс (как уведомления iPhone)
    msgs.forEach(function (m, i) {
      tl.from(m, { autoAlpha: 0, y: -20, scale: 0.96, duration: 0.45, ease: 'back.out(1.1)' }, 1.9 + i * 0.9);
    });
    // «дыхание» фото на первом экране убрано: три полноэкранных слоя (фото, размытая копия, башня) перерисовывались каждый кадр — первый экран шёл рывками
    // первый экран уже показан страховкой (3 с, медленная сеть) — вход не проигрываем, сразу финал
    if (root.classList.contains('gs-late')) tl.progress(1);
    release();

    // 05 · скролл: камера наезжает к стеклу бассейна (scrub), заголовок уходит с параллаксом 0.6, без затемнения
    var scroll = gsap.timeline({
      scrollTrigger: { trigger: sec, start: 'top top', end: 'bottom bottom', scrub: 0.6 }
    });
    scroll.to(medias, { scale: 1.06, ease: 'none', duration: 1 }, 0);   // лёгкий наезд: крыша не заезжает под шапку
    // текст, цены и сообщение — одной волной растворяются на месте (без сдвига вверх), вместе с размытием под текстом
    if (!PLANE) {
      var wave = [$('.hero__mark', sec), $('.hero__title', sec), $('.hero__badge', sec), terms, $('.hero__cta', sec)].concat($$('.hero__prices .price', sec), $$('.hero__note .msg', sec)).filter(Boolean);   // сами плашки, не их контейнеры: прозрачность/фильтр на родителе отключают блюр стекла
      var out = gsap.timeline({ scrollTrigger: { trigger: sec, start: 'top top', end: function () { return '+=' + innerHeight * 0.3; }, scrub: 0.5 } });
      out.to(wave, { autoAlpha: 0, filter: 'blur(12px)', duration: 0.5, stagger: 0.07, ease: 'power1.in' }, 0);
      if (soft) out.to(soft, { autoAlpha: 0, duration: 0.5 }, 0.2);
    }
    if (film && film.readyState !== undefined) {
      scroll.to(film, { autoAlpha: 1, duration: 0.05 }, 0.02);
      ScrollTrigger.create({ trigger: sec, start: 'top top', end: 'bottom bottom', onUpdate: function (s) {
        if (film.duration) film.currentTime = s.progress * film.duration;
      } });
    }
  }

  /* ==========================================================================
     Этап 02 · Квартира · манифест — фото снизу, манифест построчно из тумана
     ========================================================================== */
  function manifest() {
    var sec = $('#manifest'); if (!sec) return;
    var photo = $('.mf__photo', sec), img = $('img', photo), say = $('.mf__say', sec);
    // текст манифеста — на своём месте из лёгкого блюра, без выездов
    var words = gsap.timeline({ paused: true });
    fog(words, say, 0, { blur: 10, y: 0, d: 0.8 });
    if (!desktop()) {
      var tl = gsap.timeline({ paused: true });
      tl.from(photo, { autoAlpha: 0, duration: 1.2, ease: EASE.photo }, 0.2);
      onEnter(sec, tl, 'top 70%');
      onEnter(sec, words, 'top 20%');
      return;
    }
    // ПК: кадр сменяет кадр на месте; скролл — перемотка (вперёд и назад), без таймеров:
    // A — текст первого экрана уже растворился, камера разгоняется сквозь кадр, гостиная «проваливается» из приближения;
    // B (?exit=plane) — первый экран уезжает вверх одной плоскостью, под ним уже стоит гостиная
    var PLANE = root.classList.contains('exit-plane');
    var hb = $('.hero__bg'), hf = $('.hero__front');
    gsap.set(say, { autoAlpha: 0 });
    gsap.set(photo, { autoAlpha: PLANE ? 1 : 0 });
    var tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: {
      trigger: sec, start: 'top top', end: 'bottom bottom', scrub: 0.8,
      onUpdate: function (st) { sec.classList.toggle('is-shown', PLANE || st.progress > 0.2); }
    } });
    if (!PLANE) {
      gsap.set([hb, hf], { transformOrigin: '63% 50%' });
      tl.fromTo([hb, hf], { scale: 1, filter: 'blur(0px) brightness(1)' }, { scale: 1.25, filter: 'blur(8px) brightness(1.2)', duration: 0.3, ease: 'power2.in', immediateRender: false }, 0.06)
        .fromTo(photo, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.14 }, 0.2)
        .fromTo(img, { scale: 1.4, filter: 'blur(10px) brightness(1.25)' }, { scale: 1, filter: 'blur(0px) brightness(1)', duration: 0.32, ease: 'power2.out' }, 0.2);
    }
    // гостиная проявилась — следом из лёгкого блюра сообщение соседей, дальше кадр просто стоит
    var c0 = PLANE ? 0.62 : 0.5;
    tl.fromTo(say, { autoAlpha: 0, filter: 'blur(10px)' }, { autoAlpha: 1, filter: 'blur(0px)', duration: 0.12 }, c0)
      .to({}, { duration: 1 - (c0 + 0.12) });
  }


  /* ==========================================================================
     Этап 03 · Планировки — заголовок из тумана, счётчик докручивается, фильтры и карточки волной;
     клик — планировка вырастает из карточки на весь экран (FLIP 600 мс, expo.inOut)
     ========================================================================== */
  function plans() {
    var sec = $('#flats'); if (!sec) return;
    var tl = gsap.timeline({ paused: true });
    fog(tl, $('.plans__title', sec), 0, { blur: 18, y: 24, d: 0.9 });
    fog(tl, $('.plans__lede', sec), 0.2, { blur: 10, y: 16, d: 0.8 });
    var num = $('.plans__total-num', sec);
    if (num) tl.add(function () {
      var to = parseInt(num.textContent, 10) || 0, st = { v: Math.round(to * 0.8) };
      gsap.to(st, { v: to, duration: 1.4, ease: EASE.num, onUpdate: function () { num.textContent = Math.round(st.v); } });
    }, 0.3);
    rise(tl, $$('.filters .chip, .filters .range', sec), 0.5, { y: 10, d: 0.5, step: 0.03 });
    rise(tl, $$('.cards .card', sec).slice(0, 9), 0.6, { y: 40, d: 0.8, step: 0.09, ease: EASE.photo });
    onEnter(sec, tl);

    // FLIP: панель раскрывается из прямоугольника карточки
    var drawer = $('[data-drawer]'), panel = drawer && $('.drawer__panel', drawer);
    if (!drawer || !panel) return;
    var fromCard = null;
    sec.addEventListener('click', function (e) { var c = e.target.closest('.card'); if (c) fromCard = c; }, true);
    function rectClip(el) {
      var r = el.getBoundingClientRect(), W = innerWidth, H = innerHeight;
      return 'inset(' + Math.max(0, r.top) + 'px ' + Math.max(0, W - r.right) + 'px ' + Math.max(0, H - r.bottom) + 'px ' + Math.max(0, r.left) + 'px round 6px)';
    }
    new MutationObserver(function () {
      if (!desktop()) return;
      var open = drawer.classList.contains('is-open');
      if (open && !drawer._open) {
        drawer._open = true;
        var g = gsap.timeline();
        if (fromCard) g.fromTo(panel, { clipPath: rectClip(fromCard) }, { clipPath: 'inset(0px 0px 0px 0px round 0px)', duration: 0.6, ease: 'expo.inOut', clearProps: 'clipPath' }, 0);
        g.from($$('.drawer__content > *', drawer), { autoAlpha: 0, y: 16, duration: 0.5, ease: EASE.text, stagger: 0.04 }, 0.35);
      } else if (!open && drawer._open) {
        drawer._open = false;
        if (fromCard) gsap.fromTo(panel, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }, { clipPath: rectClip(fromCard), duration: 0.42, ease: 'expo.inOut', clearProps: 'clipPath' });
      }
    }).observe(drawer, { attributes: true, attributeFilter: ['class'] });

    // «План / Вид из окна» — кроссфейд 400 мс
    drawer.addEventListener('click', function (e) {
      var tab = e.target.closest('.dw__tab'); if (!tab) return;
      var view = tab.dataset.view, box = tab.closest('.dw__view');
      $$('.dw__tab', box).forEach(function (t) { t.setAttribute('aria-selected', t === tab ? 'true' : 'false'); });
      var win = $('.dw__window', box);
      gsap.to(win, { autoAlpha: view === 'window' ? 1 : 0, duration: 0.4, ease: 'power1.inOut' });
      if (view === 'window') gsap.fromTo($('img', win), { scale: 1.06 }, { scale: 1, duration: 1.2, ease: EASE.photo });
    });
  }

  /* ==========================================================================
     Этап 04 · Детям есть чем заняться — заголовок из тумана, фото по очереди снизу (стаггер 150 мс),
     подписи — через 200 мс после своего фото
     ========================================================================== */
  function kids() {
    var sec = $('#infra'); if (!sec) return;
    var tl = gsap.timeline({ paused: true });
    var h = $('.iv-head h2', sec);
    fog(tl, $$('.ln__i', h).length ? $$('.ln__i', h) : h, 0, { step: 0.15 });
    fog(tl, $('.iv-lede', sec), 0.25, { blur: 10, y: 16, d: 0.8 });
    $$('.ivb-item', sec).forEach(function (it, i) {
      var at = 0.4 + i * 0.15;
      curtain(tl, $('.ivb-photo', it), at, { d: 1 });
      fog(tl, $('h3', it), at + 0.2, { blur: 10, y: 14, d: 0.7 });
      fog(tl, $('p', it), at + 0.28, { blur: 8, y: 12, d: 0.7 });
    });
    onEnter(sec, tl);
  }

  /* ==========================================================================
     Этап 04b · Карта квартала — карта проявляется (scale 1.04→1), точки «падают» по очереди
     (back.out(1.2) — единственный акцент экрана), заголовок из тумана
     ========================================================================== */
  function quarterMap() {
    var sec = $('#map'); if (!sec) return;
    var tl = gsap.timeline({ paused: true });
    var c = desktop() ? { xPercent: -50, yPercent: -50, x: 0, y: 0 } : { x: 0, y: 0 };   // на ПК холст отцентрован translate(-50%,-50%); x/y = 0 — иначе GSAP добавлял сдвиг из CSS второй раз и карта уезжала на полширины
    var scene = $('#kvartal') || sec;
    // карта видна сразу, как только край блока вошёл в экран (без чёрного кадра до проявления), и садится вместе со скроллом:
    // к моменту, когда блок встал во весь экран, — ровно на месте
    gsap.fromTo($('.map__canvas', sec), Object.assign({ scale: 1.08 }, c), Object.assign({ scale: 1, ease: 'none', immediateRender: true,
      scrollTrigger: { trigger: scene, start: 'top bottom', end: 'top top', scrub: 0.6 } }, c));
    tl.fromTo($$('.map__pin', sec), { autoAlpha: 0, y: -12, scale: 0.6 },
      { autoAlpha: 1, y: 0, scale: 1, duration: 0.6, ease: EASE.accent, stagger: 0.07, clearProps: 'transform' }, 0.15);
    var h = $('.map__head h2', sec);
    fog(tl, $$('.ln__i', h).length ? $$('.ln__i', h) : h, 0, { step: 0.15 });
    onEnter(scene, tl, 'top 35%');

    // телефон и планшет: быстрые кнопки мест открывают точку; подсказка гаснет после первого касания
    var pins = $$('.map__pin', sec), places = $$('.map__place', sec), vp = $('.map__viewport', sec);
    places.forEach(function (b) {
      b.addEventListener('click', function (e) { e.stopPropagation(); sec.classList.add('is-touched'); var p = pins[+b.dataset.place]; if (p) p.click(); });
    });
    new MutationObserver(function () {
      places.forEach(function (b, i) { b.classList.toggle('is-active', pins[i] && pins[i].classList.contains('is-active')); });
    }).observe(sec, { subtree: true, attributes: true, attributeFilter: ['class'] });
    if (vp) ['scroll', 'touchstart', 'pointerdown'].forEach(function (ev) { vp.addEventListener(ev, function () { sec.classList.add('is-touched'); }, { passive: true, once: true }); });
  }

  /* ==========================================================================
     Этап 05 · Инфраструктура — одна закреплённая сцена с картой: пролёт сквозь кадр между помещениями (scrub);
     цифры докручиваются, когда помещение «село»;
     клик — снизу выезжает стеклянная панель «Подробнее / Отзывы жителей»
     ========================================================================== */
  var HS_ABOUT = {
    park: 'Лосиный остров — 3&nbsp;000 гектаров леса в&nbsp;черте Москвы. От&nbsp;двора до&nbsp;входа в&nbsp;парк 6&nbsp;минут пешком: велодорожки летом, лыжня и&nbsp;каток зимой.',
    pool: 'Два бассейна на&nbsp;30 этаже: взрослый 25&nbsp;метров глубиной 1,3–1,7&nbsp;м и&nbsp;детский глубиной 1&nbsp;м. Панорамные окна на&nbsp;лес, лаунж с&nbsp;мини-баром у&nbsp;лифтов. Только для жителей.',
    gym: '230&nbsp;м² на&nbsp;верхнем этаже: кардиозона у&nbsp;окон, свободные веса и&nbsp;функциональная зона. Вход по&nbsp;ключу жителя.',
    cowork: '120&nbsp;м² в&nbsp;своём доме: 30 рабочих мест, переговорная и&nbsp;тихая комната для звонков. Открыт для жителей круглосуточно.'
  };
  var HS_REVIEWS = {
    park: [['a10', 'Денис', 'Зимой там лыжня прямо от&nbsp;входа, прошлой зимой катался']],
    pool: [['a7', 'Илья', 'Отдельная, метр глубиной. Нам на&nbsp;экскурсии показывали план 👍']],
    gym: [['a14', 'Сергей', 'В&nbsp;7 утра там почти никого, если что&nbsp;— я&nbsp;там']],
    cowork: [['a1', 'Аня, корпус 2', 'Удобно: не&nbsp;надо ехать в&nbsp;офис ради одного созвона']]
  };
  function msgHTML(r) {
    return '<div class="msg"><span class="msg__ava"><img src="assets/img/v2/ava/' + r[0] + '.webp?v=3" alt="" width="64" height="64"></span>' +
      '<span class="msg__main"><span class="msg__head"><b class="msg__name">' + r[1] + '</b><span class="msg__time">сейчас</span></span>' +
      '<span class="msg__text">' + r[2] + '</span></span></div>';
  }
  var hsApi = null;
  function hscroll() {
    var sec = $('#kvartal'); if (!sec) return;
    var pin = $('.hs__pin', sec), slides = $$('.hs__slide', sec), map = $('#map', sec);
    var n = slides.length;
    var mHead = map ? $('.map__head', map) : null;
    // Сцена квартала, закрепление как в v2: экран стоит, скролл — это перемотка.
    // Вперёд — следующий кадр открывается мягкой маской снизу, назад — отматывается. Первые 18% отрезка кадр стоит
    // (карту можно кликать), после жеста сцена доводится до ближайшего кадра. Скролл сглажен — без рывков колеса.
    var HOLD = 0.18;
    var MH = map ? 0.8 : 0;          // карта стоит дольше остальных кадров: её разглядывают и нажимают точки
    function parts(s) {
      if (s === map) return { out: [mHead].concat($$('.map__hint, .map__places', map)).filter(Boolean) };   // точки — классом .pins-off в tick()
      return {
        word: $('.hs__word', s), lines: $$('.hs__ln', s), media: $$('.hs__media', s), winter: $('.hs__media--winter', s),
        say1: $('.hs__say--park1', s), say2: $('.hs__say--park2', s),
        soft: $$('.hs__stats li, .hs__note, .hs__chip, .hs__say:not(.hs__say--park1):not(.hs__say--park2), .hs__msg', s),
        out: $$('.hs__text, .hs__chips, .hs__msg, .hs__word', s)
      };
    }
    slides.forEach(function (sl, i) { gsap.set(sl, { zIndex: i + 2, '--m': 0 }); });
    // парк (Эли, 04.12): сначала лето — текст, потом «Летом велосипеды»; следующий шаг скролла — кадр сменяется на зиму
    // и приходит «Зимой лыжи и каток». Зима — свой шаг сцены, поэтому кадры после парка сдвинуты на WX.
    var WX = 0.8, starts = [], acc = MH;
    slides.forEach(function (sl) { starts.push(acc); acc += 1 + ($('.hs__media--winter', sl) ? WX : 0); });

    var tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: sec, pin: pin, start: 'top top', scrub: 0.9, anticipatePin: 1, invalidateOnRefresh: true,
        end: function () { return '+=' + innerHeight * ((n + MH + WX) * 1.1 + 0.4); }
      },
      onUpdate: tick
    });
    tl.addLabel('map', 0);
    slides.forEach(function (sl, k) {
      var at = starts[k], prev = k ? slides[k - 1] : map, p = parts(sl), q = prev ? parts(prev) : null;
      // уходит текущий: текст гаснет на месте, кадр чуть приближается
      if (q) tl.to(q.out, { autoAlpha: 0, duration: 0.25, ease: 'power1.in' }, at + HOLD);
      if (q && q.media) tl.to(q.media, { scale: 1.06, duration: 0.8, ease: 'power1.in' }, at + HOLD);
      // приходит следующий: мягкая маска снизу вверх, кадр садится из лёгкого приближения
      tl.fromTo(sl, { '--m': 0 }, { '--m': 1, duration: 0.7, ease: 'power2.inOut' }, at + HOLD + 0.02)
        .fromTo(p.media, { scale: 1.12 }, { scale: 1, duration: 0.8, ease: 'power2.out' }, at + HOLD + 0.02)
        .fromTo(p.word, { autoAlpha: 0, yPercent: 100 }, { autoAlpha: 1, yPercent: 0, duration: 0.35, ease: 'power2.out' }, at + 0.55)
        .fromTo(p.lines, { autoAlpha: 0, x: -50 }, { autoAlpha: 1, x: 0, duration: 0.3, stagger: 0.05, ease: 'power2.out' }, at + 0.6)
        .fromTo(p.soft, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, stagger: 0.09 }, at + 0.58);
      if (p.say1) tl.fromTo(p.say1, { autoAlpha: 0, y: 14, filter: 'blur(8px)' }, { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.18, ease: 'power2.out' }, at + 0.8);
      tl.addLabel('s' + k, at + 1);
      if (p.winter) {
        tl.fromTo(p.winter, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.45, ease: 'power1.inOut' }, at + 1 + HOLD)
          .addLabel('s' + k + 'w', at + 1 + WX);
        // зимний кадр (Эли, 04.12): летнее сообщение уходит вместе с летом, приходит только зимнее; слово «Парк» остаётся светлым
        if (p.say1) tl.to(p.say1, { autoAlpha: 0, filter: 'blur(8px)', duration: 0.15, ease: 'power1.in' }, at + 1 + HOLD + 0.22);
        if (p.say2) tl.fromTo(p.say2, { autoAlpha: 0, y: 14, filter: 'blur(8px)' }, { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.18, ease: 'power2.out' }, at + 1 + HOLD + 0.4);
      }
    });
    tl.to({}, { duration: 0.4 }).addLabel('end');           // последний кадр: дальше сцена отпускает

    // доводка до кадра: жест закончился — сцена доезжает до ближайшего кадра в сторону жеста (не перескакивая через кадры)
    var marks = Object.keys(tl.labels).map(function (k) { return tl.labels[k]; }).sort(function (a, b) { return a - b; });
    var settled = 0, snapT = 0, snapping = false;
    function posOf(t) { var st = tl.scrollTrigger; return st.start + (st.end - st.start) * t / tl.duration(); }
    var lastY = scrollY, dir = 1;
    function snapNow() {
      var st = tl.scrollTrigger;
      if (!st.isActive) {
        settled = st.progress >= 1 ? marks[marks.length - 1] : 0;
        // подъезд к сцене сверху: верх блока в верхней половине экрана — доводим, чтобы карта встала ровно во весь экран
        var gap = st.start - scrollY;
        if (dir > 0 && gap > 2 && gap < innerHeight * 0.5) { snapping = true; window.scrollTo({ top: st.start, behavior: 'smooth' }); }
        return;
      }
      var t = st.progress * tl.duration(), target = settled;
      // сопротивление: короткий жест возвращает на текущий кадр, следующий открывается, только если пройдено ≥ 28% пути к нему
      var nx = marks.filter(function (m) { return m > settled + 0.001; })[0], pv = marks.filter(function (m) { return m < settled - 0.001; }).pop();
      if (t > settled + 0.03 && nx != null) {
        target = (t - settled) / (nx - settled) >= 0.28 ? marks.filter(function (m) { return m >= t - 0.03; })[0] : settled;
      } else if (t < settled - 0.03 && pv != null) {
        target = (settled - t) / (settled - pv) >= 0.28 ? marks.filter(function (m) { return m <= t + 0.03; }).pop() : settled;
      }
      if (target == null) return;
      settled = target;
      if (Math.abs(posOf(target) - scrollY) > 2) { snapping = true; window.scrollTo({ top: posOf(target), behavior: 'smooth' }); }
    }
    addEventListener('scroll', function () {
      var y = scrollY; if (y !== lastY) { dir = y > lastY ? 1 : -1; lastY = y; }
      clearTimeout(snapT);
      snapT = setTimeout(function () { if (snapping) { snapping = false; return; } snapNow(); }, 140);
    }, { passive: true });
    gsap.set($$('.hs__word, .hs__ln, .hs__stats li, .hs__note, .hs__chip, .hs__say, .hs__msg', sec), { autoAlpha: 0 });

    // цифры докручиваются, когда помещение «село»
    var lives = slides.map(function (sl) {
      var live = gsap.timeline({ paused: true });
      $$('[data-n]', sl).forEach(function (el, j) { count(live, el, j * 0.12, { d: 1.2, from: Math.round(parseFloat(el.dataset.n) * 0.82) }); });
      return live;
    });
    var last = -2, pinsOff = false;
    function tick() {
      var t = tl.time(), idx = -1;
      for (var k = 0; k < n; k++) if (t >= starts[k] + 0.6) idx = k;
      if (idx !== last) {
        last = idx;
        slides.forEach(function (s, j) { s.classList.toggle('is-on', j === idx); });
        if (map) map.classList.toggle('is-on', idx < 0);
      }
      for (var j = 0; j < n; j++) {
        if (t >= starts[j] + 0.9 && !lives[j].played) { lives[j].played = true; lives[j].play(0); }
        if (t < starts[j] + 0.3 && lives[j].played) lives[j].played = false;
      }
      if (openSlide) { var oi = +openSlide.dataset.i, la = tl.labels['s' + oi], lw = tl.labels['s' + oi + 'w'];
        if (Math.abs(t - la) > 0.15 && !(lw != null && t >= la - 0.15 && t <= lw + 0.15)) close(); }
      if (map) { var off = t > MH + HOLD; if (off !== pinsOff) { pinsOff = off; map.classList.toggle('pins-off', off); } }
      if (map && t > MH + HOLD && map.classList.contains('has-open')) { var x = $('[data-mc-close]', map); if (x) x.click(); }
    }
    if (map) map.classList.add('is-on');
    hsApi = { st: tl.scrollTrigger, n: n + (map ? 1 : 0), tl: tl };
    window.VesnaFly = { st: tl.scrollTrigger, tl: tl };       // отладка из консоли

    // панель «Подробнее / Отзывы жителей»
    var panel = $('[data-hs-panel]', sec), about = $('[data-hs-about]', sec), reviews = $('[data-hs-reviews]', sec);
    var openSlide = null;
    function showTab(t) {
      $$('.hs__tabs [data-tab]', panel).forEach(function (b) { b.setAttribute('aria-selected', b.dataset.tab === t ? 'true' : 'false'); });
      $$('.hs__pane', panel).forEach(function (p) { p.hidden = p.dataset.pane !== t; });
      gsap.fromTo($('.hs__pane[data-pane="' + t + '"]', panel), { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: EASE.text });
    }
    function open(sl) {
      openSlide = sl;
      var id = sl.id;
      about.innerHTML = HS_ABOUT[id] || '';
      var rs = (HS_REVIEWS[id] || []).slice();
      var own = $('.hs__msg', sl);
      reviews.innerHTML = (own ? own.outerHTML.replace(/hs__msg[^"]*/, '').replace(/style="[^"]*"/, '') : '') + rs.map(msgHTML).join('');
      showTab('about');
      panel.hidden = false;
      gsap.to([$('.hs__text', sl), $('.hs__chips', sl), own].filter(Boolean), { autoAlpha: 0, duration: 0.35, ease: 'power2.in' });
      gsap.fromTo(panel, { yPercent: 120, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.7, ease: 'expo.inOut' });
    }
    function close() {
      if (!openSlide) return;
      var sl = openSlide; openSlide = null;
      gsap.to(panel, { yPercent: 120, autoAlpha: 0, duration: 0.5, ease: 'expo.inOut', onComplete: function () { panel.hidden = true; } });
      gsap.to([$('.hs__text', sl), $('.hs__chips', sl), $('.hs__msg', sl)].filter(Boolean), { autoAlpha: 1, duration: 0.5, ease: EASE.text, delay: 0.2 });
    }
    sec.addEventListener('click', function (e) {
      if (e.target.closest('#map')) return;                 // клики по карте — у карты свои
      if (e.target.closest('[data-hs-panel]')) { if (e.target.closest('[data-hs-close]')) close(); else { var t0 = e.target.closest('.hs__tabs [data-tab]'); if (t0) showTab(t0.dataset.tab); } return; }
      var b = e.target.closest('[data-hs-open]'); if (b) { if (openSlide === b) close(); else open(b); return; }
    });
    addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    ScrollTrigger.create({ trigger: sec, start: 'top bottom', end: 'bottom top', onLeave: close, onLeaveBack: close });
  }

  /* ==========================================================================
     Этапы 06–13 — партитуры по подписям кадров
     ========================================================================== */
  function lines(h) { return h ? ($$('.ln__i', h).length ? $$('.ln__i', h) : h) : null; }
  // 06 соседи и 12 финал: заголовок построчно, фото снизу, форма поднимается
  function stageForm(sec, o) {
    if (!sec) return;
    var tl = gsap.timeline({ paused: true });
    fog(tl, $$('.v2-crumbs, .v2-topline .v2-s', sec).slice(0, 1), 0, { blur: 8, y: 10, d: 0.6 });
    fog(tl, lines($('.v2-mega, .v2-h2', sec)), 0.1, { step: o.step });
    fog(tl, $$('.v2-side, .v2-pills, .fn-info, .nb-points', sec), 0.35, { blur: 10, y: 14, d: 0.8, step: 0.08 });
    var stage = $('.v2-stage', sec), img = $('.v2-stage__img', sec);
    if (stage) {
      tl.fromTo(stage, { clipPath: 'inset(100% 0% 0% 0% round 4px)' }, { clipPath: 'inset(0% 0% 0% 0% round 4px)', duration: 1.2, ease: EASE.photo, clearProps: 'clipPath' }, o.photo);
      if (img) tl.fromTo(img, { scale: 1.06 }, { scale: 1, duration: 1.5, ease: EASE.photo }, o.photo);
    }
    rise(tl, $('.v2-form', sec), o.form, { y: 30, d: 0.8, ease: EASE.photo });
    if (img) tl.call(function () { idle(img); }, null, o.photo + 1.4);
    onEnter(sec, tl);
  }
  function late() {
    stageForm($('#neighbors'), { step: 0.15, photo: 0.6, form: 1.0 });
    stageForm($('#final'), { step: 0.18, photo: 0.5, form: 1.1 });

    // 07 способы покупки: заголовок из тумана, билеты волной (стаггер 120 мс); «+» — комбинация раскрывается
    var by = $('#buy');
    if (by) {
      var t7 = gsap.timeline({ paused: true });
      fog(t7, $('.by-head h2', by), 0, {});
      fog(t7, $('.by-lede', by), 0.2, { blur: 10, y: 16, d: 0.8 });
      rise(t7, $$('.by-combo > *', by), 0.35, { y: 10, d: 0.6, step: 0.08 });
      rise(t7, $$('.by-card', by), 0.45, { y: 40, d: 0.8, step: 0.12, ease: EASE.photo });
      $$('.by-card', by).forEach(function (c, i) {
        var at = 0.75 + i * 0.12;
        t7.fromTo($('.by-big span', c), { autoAlpha: 0, filter: 'blur(14px)', y: 16 }, { autoAlpha: 1, filter: 'blur(0px)', y: 0, duration: 0.9, ease: EASE.text, clearProps: 'filter' }, at);
      });
      onEnter(by, t7);
      var plus = $('.by-plus', by), sum = $('#by-sum'), lns = $$('.by-sum__ln, .by-sum__go', by);
      plus.addEventListener('click', function () {
        var open = plus.getAttribute('aria-expanded') !== 'true';
        plus.setAttribute('aria-expanded', open ? 'true' : 'false');
        by.classList.toggle('is-combo', open);
        gsap.to(plus, { rotation: open ? 45 : 0, duration: 0.6, ease: 'expo.inOut' });
        if (open) {
          sum.hidden = false;
          gsap.fromTo(sum, { height: 0 }, { height: 'auto', duration: 0.6, ease: 'expo.inOut' });
          gsap.fromTo(lns, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: EASE.text, stagger: 0.08, delay: 0.25 });
        } else {
          gsap.to(sum, { height: 0, duration: 0.5, ease: 'expo.inOut', onComplete: function () { sum.hidden = true; } });
        }
      });
    }

    // 09 лучшее: фото из темноты 1400 мс, заголовок по слову (шаг 180 мс), строки сверху вниз (70 мс), зачёркивание слева направо
    var bs = $('#best');
    if (bs) {
      var t9 = gsap.timeline({ paused: true });
      var ph = $('.bs-photo', bs);
      if (ph) t9.fromTo(ph, { filter: 'brightness(0)' }, { filter: 'brightness(1)', duration: 1.4, ease: EASE.photo, clearProps: 'filter' }, 0);
      fog(t9, $$('.bs-w', bs), 0.2, { blur: 18, y: 24, d: 0.9, step: 0.18 });
      rise(t9, $$('.bs-lead, .bs-thead', bs), 0.8, { y: 12, d: 0.6, step: 0.1 });
      var rows = $$('.bs-row', bs);
      rise(t9, rows, 1.0, { y: 14, d: 0.6, step: 0.07 });
      t9.fromTo($$('.bs-old', bs), { backgroundSize: '0% 1px' }, { backgroundSize: '100% 1px', duration: 0.4, ease: 'power2.out', stagger: 0.07 }, 1.3);
      onEnter(bs, t9);
    }

    // 11 стройка: кадр камеры включается как экран (яркость 0→1 за 600 мс, scale 1.02→1)
    var cs = $('#construction');
    if (cs) {
      var t11 = gsap.timeline({ paused: true });
      fog(t11, lines($('.v2-h2', cs)), 0, { step: 0.15 });
      var cam = $('.cs-cam', cs);
      if (cam) t11.fromTo(cam, { filter: 'brightness(0)', scale: 1.02 }, { filter: 'brightness(1)', scale: 1, duration: 0.6, ease: 'power2.out', clearProps: 'filter,transform' }, 0.3);
      rise(t11, $$('.cs-side > *, .cs-track, .cs-escrow, .cs-docs', cs), 0.6, { y: 14, d: 0.6, step: 0.08 });
      onEnter(cs, t11);
    }

    // 13 футер: огромное «весна» поднимается из-под линии по буквам (60 мс), фото проявляется поверх
    var ft = $('.ft');
    if (ft) {
      var word = $('.ft-word span', ft);
      if (word && !word.dataset.split) {
        word.dataset.split = '1';
        word.innerHTML = word.textContent.split('').map(function (ch) { return '<i class="ft-ch">' + ch + '</i>'; }).join('');
      }
      var t13 = gsap.timeline({ paused: true });
      t13.fromTo($$('.ft-ch', ft), { yPercent: 100 }, { yPercent: 0, duration: 1, ease: EASE.text, stagger: 0.06 }, 0);
      curtain(t13, $('.ft-photo', ft), 0.45, { d: 1.2 });
      rise(t13, $$('.ft-cols > *, .ft-notes', ft), 0.2, { y: 12, d: 0.6, step: 0.08 });
      t13.call(function () { idle($('.ft-photo img', ft)); }, null, 1.8);
      onEnter(ft, t13, 'top 80%');
    }
  }

  // меню сайта (js/ui.js): «Квартал» и сцены 1–4 → координаты скролла
  window.VesnaReel = {
    y: function (k) {
      if (!hsApi) { var h = $('#kvartal'); return h ? h.getBoundingClientRect().top + scrollY : 0; }
      var st = hsApi.st, tl = hsApi.tl;                      // k = 0 — карта, 1…4 — помещения
      return st.start + (st.end - st.start) * (k ? tl.labels['s' + (k - 1)] : 0) / tl.duration();
    }
  };

  /* ==========================================================================
     Остальные блоки v2-разметки: переводим на инструменты оркестра
     [data-lines] — строки из тумана, шаг 150 мс; [data-a=curtain] — фото снизу;
     [data-a=fade] — детали; [data-a=pop] — плашки и кнопки волной
     ========================================================================== */
  var handled = ['manifest', 'flats', 'infra', 'map', 'neighbors', 'final', 'buy', 'best', 'construction'];
  function generic() {
    $$('[data-seq]').forEach(function (sec) {
      if (handled.indexOf(sec.id) >= 0 || sec.classList.contains('ft') || sec.closest('[data-reel]')) return;
      var tl = gsap.timeline({ paused: true });
      $$('[data-a="curtain"]', sec).forEach(function (f) { curtain(tl, f, dl(f)); });
      $$('[data-lines]', sec).forEach(function (h) { fog(tl, $$('.ln__i', h).length ? $$('.ln__i', h) : h, dl(h) + 0.1, { step: 0.15 }); });
      var fades = $$('[data-a="fade"]', sec);
      fades.forEach(function (f, i) { fog(tl, f, dl(f) + 0.3 + i * 0.06, { blur: 10, y: 16, d: 0.8 }); });
      var pops = $$('[data-a="pop"]', sec);
      pops.forEach(function (p, i) { rise(tl, p, dl(p) + 0.55 + i * 0.08, { y: 12, d: 0.6 }); });
      $$('[data-count]', sec).forEach(function (c) { count(tl, c, 0.4); });
      onEnter(sec, tl);
    });
  }

  /* ==========================================================================
     Слайдшоу в карточке (.ivb-show): кадр стоит data-show мс (4 с), затем бесшовное растворение
     в следующий; камера всё время медленно едет, поэтому смена читается как монтаж одного ролика.
     Кадр-видео играет свою длину. Вне экрана слайдшоу на паузе.
     ========================================================================== */
  function shows() {
    $$('.ivb-show').forEach(function (box) {
      var shots = $$('.ivb-shot', box), n = shots.length;
      if (n < 2) { if (shots[0]) idle(shots[0]); return; }
      var hold = +box.dataset.show || 4000, i = 0, timer = 0, visible = false, busy = false;
      var dots = document.createElement('div'); dots.className = 'ivb-show__dots'; dots.setAttribute('aria-hidden', 'true');
      dots.innerHTML = shots.map(function () { return '<i><b></b></i>'; }).join('');
      box.appendChild(dots);
      var bars = $$('b', dots), bar = null;
      gsap.set(shots, { zIndex: function (k) { return n - k; } });
      function dur(el) { return el.tagName === 'VIDEO' && el.duration ? el.duration * 1000 : hold; }
      function run() {
        var el = shots[i];
        if (el.tagName === 'VIDEO') { el.currentTime = 0; el.play().catch(function () {}); }
        gsap.set(bars, { scaleX: function (k) { return k < i ? 1 : 0; } });
        bar = gsap.fromTo(bars[i], { scaleX: 0 }, { scaleX: 1, duration: dur(el) / 1000, ease: 'none' });
        gsap.fromTo(el, { scale: 1 }, { scale: 1.07, duration: dur(el) / 1000 + 1.6, ease: 'none', overwrite: 'auto' });   // медленный наезд — длится и сквозь растворение
        timer = setTimeout(next, dur(el));
      }
      function next() {
        if (!visible) return;
        busy = true;
        var a = shots[i], j = (i + 1) % n, b = shots[j];
        gsap.set(b, { visibility: 'visible', zIndex: n + 1 });
        gsap.set(a, { zIndex: n });
        var tl = gsap.timeline({ onComplete: function () {
          gsap.set(a, { autoAlpha: 0 });
          if (a.tagName === 'VIDEO') a.pause();
          i = j; busy = false; run();
        } });
        // бесшовно: следующий кадр растворяется поверх, оба продолжают медленный проезд камеры — без окон и рамок
        tl.fromTo(b, { autoAlpha: 0 }, { autoAlpha: 1, duration: 1.4, ease: 'power1.inOut' }, 0);
      }
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        if (visible && !busy && !timer) run();
        if (!visible) { clearTimeout(timer); timer = 0; if (bar) bar.kill(); }
      }, { threshold: 0.35 }).observe(box);
    });
  }

  /* ---------- шапка темнеет над светлыми блоками ---------- */
  function headerTone() {
    var header = $('.site-header'); if (!header) return;
    // первый экран и манифест — одна сцена: шапка тёмная и не меняет цвет, пока не кончится манифест
    var mf = $('#manifest');
    var light = $$('[data-light]').filter(function (el) { return el !== mf; });
    var raf = 0, G = window.VesnaGeo, hero = $('.hero'), hh = 0;
    // позиции блоков — из кэша (замер только при смене раскладки), высота шапки — из ResizeObserver
    var bleeds = $$('[data-bleed]');
    var toned = $$('main > section[data-bg], footer[data-bg]');   // тон стекла шапки = цвет блока под ней   // бесшовные кадры во весь экран (лес, небо до верхнего края) — шапка без плашки
    G.add(light.concat([mf, hero], bleeds, toned).filter(Boolean));
    var hdrRO = 'ResizeObserver' in window ? new ResizeObserver(function (e) { hh = e[0].target.offsetHeight; }) : null;
    if (hdrRO) hdrRO.observe(header);
    function box(el) { return { top: G.top(el), bottom: G.bottom(el) }; }
    var lastTone = '';
    function upd() {
      raf = 0;
      var line = (hh || header.offsetHeight) * 0.6;
      var on = light.some(function (el) { var r = box(el); return r.top <= line && r.bottom > line; });
      var m = mf ? box(mf) : null;
      if (m) m.height = m.bottom - m.top;
      // манифест уезжает вверх (липкий кадр отпустило) — дальше шапка компактная на светлом стекле, а не поверх заголовка.
      // Липкий кадр высотой в экран отпускает, когда низ секции поднимается выше низа экрана
      if (!on && m && m.bottom < innerHeight - 2 && m.bottom > line) on = true;
      // ПК, сцена манифеста: гостиная во весь экран — шапка компактная на стекле (тёмная шапка на тёмном кадре не видна);
      // кадр манифеста — компактная светлая (высокая шапка налезала на окно с фото). Пороги — по таймлайну manifest()
      var living = false;
      if (m && innerWidth >= 1024 && m.top <= 0 && m.bottom > line) {
        var p = -m.top / Math.max(1, m.height - innerHeight);
        if (p > 0.22) living = true;
      }
      // гостиная во весь экран — шапка белая без плашки (header-bleed ниже), как над остальными фото (Эли, 04.12)
      root.classList.toggle('header-on-light', on);
      // подложка шапки — стекло в тон блока под ней: над светлым — светлое (текст тёмный), над тёмным — тёмное (текст белый)
      var under = toned.filter(function (el) { var r = box(el); return r.top <= line && r.bottom > line; })[0];
      var tone = (under && under.getAttribute('data-bg')) || (on ? '#ffffff' : '#111111');
      if (tone !== lastTone) { lastTone = tone; root.style.setProperty('--hdr-bg', tone); }
      var inScene = (!!hero && G.bottom(hero) > line) || (!!m && m.top <= line && m.bottom > line);
      root.classList.toggle('on-hero', !on && inScene && !living);
      // два положения шапки: крупное — только на первом экране, пока не начали листать; дальше — мини
      root.classList.toggle('hdr-mini', !(!on && inScene && !living && (window.pageYOffset || 0) < 24));
      // за пределами первого экрана над тёмными блоками — та же компактная шапка, но на тёмном стекле: ни логотип, ни телефон не ложатся на текст
      root.classList.toggle('header-on-dark', !on && (!inScene || living));
      // без подложки: фото во весь экран — гостиная манифеста, карта и кадры квартала
      root.classList.toggle('header-bleed', !on && (living || bleeds.some(function (el) { var r = box(el); return r.top <= line && r.bottom > line; })));
    }
    addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(upd); }, { passive: true });
    ScrollTrigger.addEventListener('refresh', function () { G.measure(); upd(); });
    upd();
  }

  /* ---------- старт: после шрифтов и разбивки строк (blocks.js) ---------- */
  function start() {
    hero();
    manifest();
    plans();
    kids();
    quarterMap();
    hscroll();
    late();
    generic();
    shows();
    headerTone();
    ScrollTrigger.refresh();
    toHash();
  }

  /* ---------- якорь в адресе (#built, #final…): браузер прокручивает к нему до того, как сцена квартала
     вставит свою распорку (+5 экранов), и блоки ниже квартала оказываются далеко внизу.
     После пересчёта сцен доводим ещё раз — и ещё раз после load, если человек сам не начал листать ---------- */
  var touched = false;
  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (ev) { addEventListener(ev, function () { touched = true; }, { passive: true, once: true }); });
  function hashY() {
    var h = location.hash, el = null;
    if (!h || h.length < 2) return null;
    try { el = document.querySelector(decodeURIComponent(h)); } catch (e) { return null; }
    if (!el) return null;
    if (el.closest('.pin-spacer') && hsApi) {                 // внутри сцены квартала: карта — начало сцены, помещения — свои кадры
      var st = hsApi.st, tl = hsApi.tl, sl = el.closest('.hs__slide');
      var t = sl ? tl.labels['s' + sl.dataset.i] : 0;
      return st.start + (st.end - st.start) * (t || 0) / tl.duration();
    }
    return el.getBoundingClientRect().top + scrollY;
  }
  function toHash() {
    if (touched) return;
    var y = hashY();
    if (y != null && Math.abs(y - scrollY) > 2) window.scrollTo({ top: Math.max(0, Math.round(y)), behavior: 'instant' });
  }
  addEventListener('load', function () { setTimeout(function () { ScrollTrigger.refresh(); toHash(); }, 60); });
  /* каталог отфильтровали, раскрылся блок: высота страницы другая — пересчитываем, где появляются блоки ниже,
     иначе последним (подвал с контактами) не хватает скролла и они остаются невидимыми.
     refresh(true) ждёт конца прокрутки — страница под пальцем не дёргается.
     Сцены первого экрана, манифеста и квартала не слушаем: их высота зависит только от окна */
  if ('ResizeObserver' in window) addEventListener('load', function () {
    var seen = new Map(), t = 0;
    var ro = new ResizeObserver(function (list) {
      var moved = false;
      list.forEach(function (e) {
        var hh = Math.round(e.contentRect.height), was = seen.get(e.target);
        if (was !== undefined && Math.abs(was - hh) > 1) moved = true;
        seen.set(e.target, hh);
      });
      if (!moved) return;
      clearTimeout(t);
      t = setTimeout(function () { ScrollTrigger.refresh(true); }, 200);
    });
    $$('main > section').forEach(function (s) { if (!s.matches('.hero, #manifest, #kvartal')) ro.observe(s); });
  });
  var fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  Promise.race([fontsReady, new Promise(function (r) { setTimeout(r, 1500); })]).then(function () {
    requestAnimationFrame(function () { requestAnimationFrame(start); });
  });

  window.VesnaScore = { fog: fog, curtain: curtain, rise: rise, count: count, idle: idle, onEnter: onEnter };
})();
