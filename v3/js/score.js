/* ==========================================================================
   Весна · версия 3 — партитура анимации (GSAP 3 + ScrollTrigger + Flip).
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
  if (window.Flip) gsap.registerPlugin(Flip);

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
  function idle(el) {
    if (!el) return;
    gsap.to(el, { scale: 1.03, duration: 8, ease: EASE.idle, yoyo: true, repeat: -1 });
  }
  // запуск партитуры, когда блок вошёл в кадр
  function onEnter(sec, tl, start) {
    var st = ScrollTrigger.create({ trigger: sec, start: start || 'top 72%', once: true, onEnter: function () { tl.play(); } });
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
    var photos = [photo, fPhoto, soft].filter(Boolean), medias = fMedia ? [media, fMedia] : media;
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
    fog(tl, [terms].concat(cta), 0.6, { blur: 10, y: 16, d: 0.8, step: 0.08 });
    // 04 · 900–1600 мс — цены (слой 5): стаггер 80 мс, y 12; back.out — только у стрелки
    rise(tl, prices, 0.9, { y: 12, d: 0.6, step: 0.08 });
    tl.from($('.hero__cta-icon', sec), { scale: 0.6, duration: 0.6, ease: EASE.accent }, 1.0);
    // сообщения жителей: по одному, пауза 900 мс (как уведомления iPhone)
    msgs.forEach(function (m, i) {
      tl.from(m, { autoAlpha: 0, y: -20, scale: 0.96, duration: 0.45, ease: 'back.out(1.1)' }, 1.9 + i * 0.9);
    });
    // 1600 мс — слой 6: фото начинает жить (позже здесь стартует видео-залёт)
    tl.call(function () { idle(photos); }, null, 1.7);
    release();

    // 05 · скролл: камера наезжает к стеклу бассейна (scrub), заголовок уходит с параллаксом 0.6, без затемнения
    var heading = $('.hero__heading', sec);
    var fades = $$('.hero__cta, .hero__prices, .hero__note', sec);
    var scroll = gsap.timeline({
      scrollTrigger: { trigger: sec, start: 'top top', end: 'bottom bottom', scrub: 0.6 }
    });
    scroll.to(medias, { scale: 1.32, ease: 'none', duration: 1 }, 0);
    scroll.to(heading, { yPercent: -60, autoAlpha: 0, ease: 'none', duration: 0.7 }, 0);
    scroll.to(fades, { autoAlpha: 0, y: -14, ease: 'none', duration: 0.18 }, 0);
    if (soft) scroll.to(soft, { autoAlpha: 0, ease: 'none', duration: 0.5 }, 0);   // текст ушёл — размытие под ним тоже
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
    var photo = $('.mf__photo', sec), img = $('img', photo), frame = $('.mf__c', sec), body = $('.mf__body', sec);
    // текст манифеста — на своём месте из лёгкого блюра, без выездов
    var words = gsap.timeline({ paused: true });
    fog(words, $('.mf__mark', sec), 0, { blur: 10, y: 0, d: 0.8 });
    fog(words, $$('.mf__ln', sec), 0.1, { blur: 16, y: 0, d: 1.1, step: 0.15 });
    fog(words, $$('.mf__facts li', sec), 0.6, { blur: 10, y: 0, d: 0.8, step: 0.1 });
    if (!desktop()) {
      var tl = gsap.timeline({ paused: true });
      tl.from(photo, { autoAlpha: 0, duration: 1.2, ease: EASE.photo }, 0.2);
      onEnter(sec, tl, 'top 70%');
      onEnter(sec, words, 'top 40%');
      return;
    }
    // ПК: кадр сменяет кадр на месте, как в ролике. Скролл только выбирает кадр, смена идёт по своему времени:
    // 0 — первый экран (манифест прозрачен) · 1 — гостиная во весь экран (здесь будет видео) · 2 — кадр манифеста
    var state = 0, drift = null;
    gsap.set([photo, frame, body], { autoAlpha: 0 });
    function show(s) {
      if (s === state) return;
      var was = state; state = s;
      sec.classList.toggle('is-shown', s > 0);
      gsap.to(photo, { autoAlpha: s >= 1 ? 1 : 0, duration: 1.1, ease: 'power1.inOut', overwrite: 'auto' });
      if (s === 1 && was === 0) { if (drift) drift.kill(); drift = gsap.fromTo(img, { scale: 1.07 }, { scale: 1, duration: 7, ease: 'sine.out' }); }
      gsap.to(frame, { autoAlpha: s >= 2 ? 1 : 0, duration: 1.1, ease: 'power1.inOut', overwrite: 'auto' });
      if (s >= 2) { gsap.set(body, { autoAlpha: 1 }); words.pause(0); gsap.delayedCall(0.45, function () { if (state >= 2) words.play(0); }); }
      else gsap.to(body, { autoAlpha: 0, duration: 0.4, ease: 'power1.in', overwrite: 'auto' });
    }
    ScrollTrigger.create({
      trigger: sec, start: 'top top', end: 'bottom bottom',
      onUpdate: function (st) { show(st.progress < 0.1 ? 0 : st.progress < 0.5 ? 1 : 2); },
      onLeaveBack: function () { show(0); }
    });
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
    var c = desktop() ? { xPercent: -50, yPercent: -50 } : {};   // на ПК холст отцентрован translate(-50%,-50%)
    tl.fromTo($('.map__canvas', sec), Object.assign({ autoAlpha: 0, scale: 1.04 }, c),
      Object.assign({ autoAlpha: 1, scale: 1, duration: 1.2, ease: EASE.photo }, c), 0);
    tl.fromTo($$('.map__pin', sec), { autoAlpha: 0, y: -12, scale: 0.6 },
      { autoAlpha: 1, y: 0, scale: 1, duration: 0.6, ease: EASE.accent, stagger: 0.08, clearProps: 'transform' }, 0.8);
    var h = $('.map__head h2', sec);
    fog(tl, $$('.ln__i', h).length ? $$('.ln__i', h) : h, 0.9, { step: 0.15 });
    onEnter(sec, tl, 'top 60%');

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
    var n = slides.length, cur = $('[data-hs-cur]', sec), name = $('[data-hs-name]', sec), counter = $('.hs__count', sec);
    var vp = map ? $('.map__viewport', map) : null, mHead = map ? $('.map__head', map) : null;
    // Сцена квартала: широкий экран закреплён, кадры сменяются на месте — без окон и смены формы.
    // Скролл только запускает переход, дальше он идёт по своему времени (как ролик): камера разгоняется сквозь кадр,
    // текст растворяется в лёгкий блюр, следующий кадр «проваливается» из приближения и замедляется,
    // текст возвращается на своё место. Кадр-видео (<video> в .hs__media) играет до конца, на разгоне ускоряется.
    // Вариант появления текста: по умолчанию слово снизу, заголовок слева направо; ?reveal=soft — всё из блюра на месте.
    var SOFT = /[?&]reveal=soft/.test(location.search);
    var stops = (map ? [map] : []).concat(slides), N = stops.length, base = map ? 1 : 0;
    var DIVE = '16% 26%';                    // с карты ныряем в лес в левом верхнем углу — к Лосиному острову
    var rush = document.createElement('div'); rush.className = 'hs__rush'; rush.setAttribute('aria-hidden', 'true');
    pin.appendChild(rush);

    function mediaOf(s) { return s === map ? vp : $('.hs__media', s); }
    function videoOf(s) { return s === map ? null : $('.hs__media video', s); }
    function partsOf(s) {
      if (s === map) return { all: [mHead].concat($$('.map__pin, .map__hint, .map__places', map)).filter(Boolean) };
      return {
        word: $('.hs__word', s), lines: $$('.hs__ln', s),
        soft: $$('.hs__stats li, .hs__chip, .hs__msg', s),
        all: [$('.hs__word', s)].concat($$('.hs__ln, .hs__stats li, .hs__chip, .hs__msg', s)).filter(Boolean)
      };
    }
    slides.forEach(function (sl) { gsap.set(sl, { autoAlpha: 0 }); gsap.set(partsOf(sl).all, { autoAlpha: 0 }); });
    gsap.set(counter, { autoAlpha: 0 });

    // цифры докручиваются, когда помещение «село»
    var lives = slides.map(function (sl) {
      var live = gsap.timeline({ paused: true });
      $$('[data-n]', sl).forEach(function (el, j) { count(live, el, j * 0.12, { d: 1.2, from: Math.round(parseFloat(el.dataset.n) * 0.82) }); });
      return live;
    });

    var at = 0, want = 0, busy = false, z = 2, drift = null;
    // кадр «играет»: видео — с начала до конца, фото — медленный проезд камеры, будто кадр из ролика
    function play(s) {
      if (drift) drift.kill();
      var v = videoOf(s);
      if (v) { v.playbackRate = 1; try { v.currentTime = 0; } catch (e) {} v.play().catch(function () {}); return; }
      var img = s === map ? null : $('.hs__media img', s);
      if (img) drift = gsap.fromTo(img, { scale: 1 }, { scale: 1.07, duration: 9, ease: 'sine.out' });
    }
    function contentIn(s, t0, tl) {
      var p = partsOf(s);
      if (s === map) { tl.fromTo(p.all, { autoAlpha: 0, filter: 'blur(12px)' }, { autoAlpha: 1, filter: 'blur(0px)', duration: 0.9, stagger: 0.03, ease: 'power2.out', clearProps: 'filter' }, t0); return; }
      if (SOFT) {
        tl.fromTo(p.all, { autoAlpha: 0, filter: 'blur(14px)' }, { autoAlpha: 1, filter: 'blur(0px)', duration: 1.1, stagger: 0.05, ease: 'power2.out', clearProps: 'filter' }, t0);
      } else {
        tl.fromTo(p.word, { autoAlpha: 0, yPercent: 100, filter: 'blur(10px)' }, { autoAlpha: 1, yPercent: 0, filter: 'blur(0px)', duration: 1.3, ease: 'expo.out', clearProps: 'filter' }, t0)
          .fromTo(p.lines, { autoAlpha: 0, x: -70, filter: 'blur(10px)' }, { autoAlpha: 1, x: 0, filter: 'blur(0px)', duration: 1.1, stagger: 0.09, ease: 'expo.out', clearProps: 'filter' }, t0 + 0.08)
          .fromTo(p.soft, { autoAlpha: 0, filter: 'blur(12px)' }, { autoAlpha: 1, filter: 'blur(0px)', duration: 0.9, stagger: 0.06, ease: 'power2.out', clearProps: 'filter' }, t0 + 0.3);
      }
    }

    function go() {
      if (busy || want === at) return;
      busy = true;
      var from = stops[at], to = stops[want], fwd = want > at, k = want;
      var mf = mediaOf(from), mt = mediaOf(to), vf = videoOf(from);
      close();
      if (from === map) { var x = $('[data-mc-close]', map); if (x && map.classList.contains('has-open')) x.click(); }
      if (to !== map) gsap.set(to, { zIndex: ++z });
      gsap.set([mf, mt], { transformOrigin: '50% 50%' });
      if (from === map || to === map) gsap.set(vp, { transformOrigin: DIVE });
      var tl = gsap.timeline({ onComplete: function () {
        if (from !== map) gsap.set(from, { autoAlpha: 0 });
        gsap.set(partsOf(from).all, { autoAlpha: 0 });
        gsap.set(mf, { scale: 1, filter: 'none' });
        if (vf) vf.pause();
        busy = false; go();
      } });
      // 1 · текст уходит мягко — растворяется в блюр, без рывка
      tl.to(partsOf(from).all, { autoAlpha: 0, filter: 'blur(14px)', duration: 0.55, ease: 'power1.in', overwrite: 'auto' }, 0);
      // 2 · камера разгоняется сквозь кадр: наезд, размытие движения, свет; видео ускоряется
      tl.fromTo(mf, { scale: 1, filter: 'blur(0px) brightness(1)' },
        { scale: fwd ? (from === map ? 2.6 : 1.38) : 0.86, filter: 'blur(9px) brightness(' + (fwd ? 1.28 : 0.85) + ')', duration: 0.95, ease: 'power2.in' }, 0.08);
      if (vf) tl.to(vf, { playbackRate: 3, duration: 0.8, ease: 'power2.in' }, 0);
      tl.fromTo(rush, { autoAlpha: 0, scale: fwd ? 0.9 : 1.25 }, { autoAlpha: 1, scale: 1.1, duration: 0.5, ease: 'power2.in' }, 0.4)
        .to(rush, { autoAlpha: 0, scale: fwd ? 1.35 : 0.95, duration: 0.7, ease: 'power2.out' }, 0.9);
      // 3 · следующий кадр проваливается из приближения и замедляется до покоя
      if (to === map) tl.to(from, { autoAlpha: 0, duration: 0.45, ease: 'power1.inOut' }, 0.6);
      else tl.fromTo(to, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.45, ease: 'power1.inOut' }, 0.6);
      tl.fromTo(mt, { scale: fwd ? 1.5 : (to === map ? 2.2 : 0.82), filter: 'blur(10px) brightness(' + (fwd ? 1.3 : 0.85) + ')' },
        { scale: 1, filter: 'blur(0px) brightness(1)', duration: 1.5, ease: 'expo.out', immediateRender: false }, 0.6);
      tl.call(play, [to], 0.7);
      // 4 · текст возвращается на своё место из лёгкого полупрозрачного блюра
      contentIn(to, 1.05, tl);
      if (to !== map) {
        var j = k - base;
        tl.call(function () { lives[j].play(0); }, null, 1.2);
        gsap.to(counter, { autoAlpha: 1, duration: 0.4, delay: 0.9, overwrite: true });
        tl.call(function () { cur.textContent = '0' + (j + 1); name.textContent = slides[j].dataset.slide; }, null, 0.9);
      } else gsap.to(counter, { autoAlpha: 0, duration: 0.3, overwrite: true });
      stops.forEach(function (s) { s.classList.toggle('is-on', s === to); });
      at = want;
    }

    // скролл внутри закреплённой сцены выбирает кадр; переход стартует, едва человек начал листать
    var st = ScrollTrigger.create({
      trigger: sec, pin: pin, start: 'top top', anticipatePin: 1, invalidateOnRefresh: true,
      end: function () { return '+=' + innerHeight * (N - 1) * 0.85; },
      onUpdate: function (self) {
        want = Math.max(0, Math.min(N - 1, Math.floor(self.progress * (N - 1) + 0.8)));
        go();
      }
    });
    stops[0].classList.add('is-on');
    if (!map) { gsap.set(slides[0], { autoAlpha: 1 }); onEnter(sec, (function () { var t = gsap.timeline({ paused: true }); contentIn(slides[0], 0, t); t.call(play, [slides[0]], 0); return t; })()); }
    hsApi = { st: st, n: N };
    window.VesnaFly = { st: st, go: function (k) { want = k; go(); }, get at() { return at; } };   // отладка из консоли

    // панель «Подробнее / Отзывы жителей»
    var panel = $('[data-hs-panel]', sec), about = $('[data-hs-about]', sec), reviews = $('[data-hs-reviews]', sec);
    var openSlide = null;
    function showTab(t) {
      $$('.hs__tabs [data-tab]', panel).forEach(function (b) { b.setAttribute('aria-selected', b.dataset.tab === t ? 'true' : 'false'); });
      $$('.hs__pane', panel).forEach(function (p) { p.hidden = p.dataset.pane !== t; });
      gsap.fromTo($('.hs__pane[data-pane="' + t + '"]', panel), { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: EASE.text });
    }
    function open(sl) {
      if (busy) return;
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
      if (sl === stops[want]) gsap.to([$('.hs__text', sl), $('.hs__chips', sl), $('.hs__msg', sl)].filter(Boolean), { autoAlpha: 1, duration: 0.5, ease: EASE.text, delay: 0.2 });
      else gsap.set([$('.hs__text', sl), $('.hs__chips', sl), $('.hs__msg', sl)].filter(Boolean), { autoAlpha: 1, delay: 0.5 });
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
      var st = hsApi.st;                                     // k = 0 — карта, 1…4 — помещения; кадр k включается с 0,2 своего отрезка
      return st.start + (st.end - st.start) * Math.min(1, (k ? k - 0.1 : 0) / (hsApi.n - 1));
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
    var raf = 0;
    function upd() {
      raf = 0;
      var line = header.getBoundingClientRect().height * 0.6;
      var on = light.some(function (el) { var r = el.getBoundingClientRect(); return r.top <= line && r.bottom > line; });
      root.classList.toggle('header-on-light', on);
      var hero = $('.hero'), m = mf ? mf.getBoundingClientRect() : null;
      var inScene = (!!hero && hero.getBoundingClientRect().bottom > line) || (!!m && m.top <= line && m.bottom > line);
      root.classList.toggle('on-hero', !on && inScene);
    }
    addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(upd); }, { passive: true });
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
  }
  var fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  Promise.race([fontsReady, new Promise(function (r) { setTimeout(r, 1500); })]).then(function () {
    requestAnimationFrame(function () { requestAnimationFrame(start); });
  });

  window.VesnaScore = { fog: fog, curtain: curtain, rise: rise, count: count, idle: idle, onEnter: onEnter };
})();
