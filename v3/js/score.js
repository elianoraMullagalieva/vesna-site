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
    tl.from(els, {
      autoAlpha: 0, y: o.y == null ? 24 : o.y, filter: 'blur(' + (o.blur || 18) + 'px)',
      duration: o.d || 0.9, ease: EASE.text, stagger: o.step || 0, clearProps: 'filter'
    }, at);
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
    tl.from(els, { autoAlpha: 0, y: o.y == null ? 12 : o.y, duration: o.d || 0.6, ease: o.ease || EASE.text, stagger: o.step || 0 }, at);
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
    ScrollTrigger.create({ trigger: sec, start: start || 'top 72%', once: true, onEnter: function () { tl.play(); } });
  }

  /* ==========================================================================
     Этап 01 · Первый экран — оркестр входа 1,6 с, затем наезд камеры скроллом
     ========================================================================== */
  function hero() {
    var sec = $('.hero'); if (!sec) return;
    var media = $('.hero__media', sec), photo = $('.hero__photo', sec), film = $('.hero__film', sec);
    var headerParts = $$('.site-header .menu-btn, .site-header .logo, .site-header .contacts, .site-header .callback, .hero .location');
    var title = $('.hero__title-i', sec), terms = $('.hero__terms', sec);
    var cta = $$('.hero__cta > span', sec), prices = $$('.hero__prices .price', sec), msgs = $$('.hero__note .msg', sec);

    var tl = gsap.timeline({ delay: 0.1 });
    // 01 · 0 мс — пусто: тёплый белый фон
    // 02 · 0–1600 мс — фото проявляется (слой 1), навигация (слой 2) с 200 мс
    tl.from(photo, { autoAlpha: 0, scale: 1.06, duration: 1.6, ease: EASE.photo }, 0);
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
    tl.call(function () { idle(photo); }, null, 1.7);
    release();

    // 05 · скролл: камера наезжает к стеклу бассейна (scrub), заголовок уходит с параллаксом 0.6, без затемнения
    var heading = $('.hero__heading', sec);
    var fades = $$('.hero__cta, .hero__prices, .hero__note', sec);
    var scroll = gsap.timeline({
      scrollTrigger: { trigger: sec, start: 'top top', end: 'bottom bottom', scrub: 0.6 }
    });
    scroll.to(media, { scale: 1.32, ease: 'none', duration: 1 }, 0);
    scroll.to(heading, { yPercent: -60, autoAlpha: 0, ease: 'none', duration: 0.7 }, 0);
    scroll.to(fades, { autoAlpha: 0, y: -14, ease: 'none', duration: 0.18 }, 0);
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
    var photo = $('.mf__photo', sec), img = $('img', photo);
    // вход: фото проявляется и чуть поднимается (200–1400 мс); обрезку окна ведёт только скролл
    var tl = gsap.timeline({ paused: true });
    tl.from(photo, { autoAlpha: 0, duration: 1.2, ease: EASE.photo }, 0.2)
      .from(img, { yPercent: 5, duration: 1.4, ease: EASE.photo }, 0.2);
    onEnter(sec, tl, 'top 70%');
    // текст: манифест построчно из тумана (шаг 150 мс), детали стаггером 100 мс
    var words = gsap.timeline({ paused: true });
    rise(words, $('.mf__mark', sec), 0, { y: 10, d: 0.6 });
    fog(words, $$('.mf__ln', sec), 0.1, { blur: 16, y: 24, d: 0.9, step: 0.15 });
    rise(words, $$('.mf__facts li', sec), 0.8, { y: 12, d: 0.6, step: 0.1 });
    if (!desktop()) { onEnter(sec, words, 'top 40%'); return; }
    // скролл: фото уезжает в окно справа и освобождает место манифесту
    gsap.timeline({
      scrollTrigger: { trigger: sec, start: 'top top', end: '+=100%', scrub: 0.8,
        onUpdate: function (s) { if (s.progress > 0.45 && words.progress() === 0) words.play(); } }
    })
      .fromTo(photo, { clipPath: 'inset(0% 0% 0% 0% round 0px)' }, { clipPath: 'inset(9% 4% 7% 50% round 6px)', ease: 'power2.inOut', duration: 1, immediateRender: false }, 0)
      .to(img, { xPercent: 12, scale: 1.04, ease: 'power2.inOut', duration: 1 }, 0);
  }

  /* ==========================================================================
     Остальные блоки v2-разметки: переводим на инструменты оркестра
     [data-lines] — строки из тумана, шаг 150 мс; [data-a=curtain] — фото снизу;
     [data-a=fade] — детали; [data-a=pop] — плашки и кнопки волной
     ========================================================================== */
  var handled = ['manifest'];
  function generic() {
    $$('[data-seq]').forEach(function (sec) {
      if (handled.indexOf(sec.id) >= 0 || sec.closest('[data-reel]')) return;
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

  /* ---------- шапка темнеет над светлыми блоками ---------- */
  function headerTone() {
    var header = $('.site-header'); if (!header) return;
    var light = $$('[data-light]');
    var raf = 0;
    function upd() {
      raf = 0;
      var line = header.getBoundingClientRect().height * 0.6;
      var on = light.some(function (el) { var r = el.getBoundingClientRect(); return r.top <= line && r.bottom > line; });
      root.classList.toggle('header-on-light', on);
    }
    addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(upd); }, { passive: true });
    upd();
  }

  /* ---------- старт: после шрифтов и разбивки строк (blocks.js) ---------- */
  function start() {
    hero();
    manifest();
    generic();
    headerTone();
    ScrollTrigger.refresh();
  }
  var fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  Promise.race([fontsReady, new Promise(function (r) { setTimeout(r, 1500); })]).then(function () {
    requestAnimationFrame(function () { requestAnimationFrame(start); });
  });

  window.VesnaScore = { fog: fog, curtain: curtain, rise: rise, count: count, idle: idle, onEnter: onEnter };
})();
