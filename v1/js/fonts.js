/*
 * Реестр шрифтов-кандидатов вместо Helvetica Neue.
 * Все — бесплатные (OFL), с кириллицей, грузятся с Google Fonts.
 * Выбор: ?font=<id> в адресе → запоминается в localStorage → иначе DEFAULT_FONT.
 */
(function () {
  var DEFAULT_FONT = 'onest';

  /*
   * light / regular — подобранная толщина: столько же «краски» в знаке, сколько у Helvetica Neue
   * Light (300) и Regular (400) при одинаковой высоте заглавных. Замер — fonts.html.
   */
  var FONTS = [
    { id: 'helvetica',      name: 'Helvetica Neue', family: "'Helvetica Neue'", gf: null, light: 300, regular: 400, note: 'эталон из макета, есть только на Apple' },
    { id: 'onest',          name: 'Onest',          family: "'Onest'",          gf: 'Onest:wght@100..900',          light: 250, regular: 410 },
    { id: 'commissioner',   name: 'Commissioner',   family: "'Commissioner'",   gf: 'Commissioner:wght@100..900',   light: 300, regular: 430 },
    { id: 'geist',          name: 'Geist',          family: "'Geist'",          gf: 'Geist:wght@100..900',          light: 280, regular: 410 },
    { id: 'geologica',      name: 'Geologica',      family: "'Geologica'",      gf: 'Geologica:wght@100..900',      light: 150, regular: 280 },
    { id: 'ibm-plex',       name: 'IBM Plex Sans',  family: "'IBM Plex Sans'",  gf: 'IBM+Plex+Sans:wght@100..700',  light: 330, regular: 400 },
    { id: 'libre-franklin', name: 'Libre Franklin', family: "'Libre Franklin'", gf: 'Libre+Franklin:wght@100..900', light: 310, regular: 400 },
    { id: 'golos',          name: 'Golos Text',     family: "'Golos Text'",     gf: 'Golos+Text:wght@400..900',     light: 400, regular: 400, note: 'нет Light, самое тонкое — Regular' },
    { id: 'manrope',        name: 'Manrope',        family: "'Manrope'",        gf: 'Manrope:wght@200..800',        light: 340, regular: 500, note: 'с характером: мягкая геометрия' },
    { id: 'jost',           name: 'Jost',           family: "'Jost'",           gf: 'Jost:wght@100..900',           light: 360, regular: 440, note: 'с характером: геометрия в духе Futura, на Helvetica не похож' }
  ];

  var FALLBACK = ", 'Helvetica Neue', Arial, sans-serif";

  function byId(id) {
    for (var i = 0; i < FONTS.length; i++) if (FONTS[i].id === id) return FONTS[i];
    return null;
  }

  function cssHref(list) {
    var fams = list.filter(function (f) { return f.gf; }).map(function (f) { return 'family=' + f.gf; });
    return fams.length ? 'https://fonts.googleapis.com/css2?' + fams.join('&') + '&display=swap' : null;
  }

  // Подключение без блокировки отрисовки (правило 09)
  function load(list) {
    var href = cssHref(list);
    if (!href) return Promise.resolve();
    return new Promise(function (resolve) {
      var link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.onload = link.onerror = function () { resolve(); };
      document.head.appendChild(link);
    });
  }

  function pick() {
    var fromUrl = new URLSearchParams(location.search).get('font');
    if (fromUrl && byId(fromUrl)) {
      // Превью в iframe на странице сравнения не перезаписывают выбор
      if (window.self === window.top) {
        try { localStorage.setItem('hero-font', fromUrl); } catch (e) {}
      }
      return byId(fromUrl);
    }
    var saved = null;
    try { saved = localStorage.getItem('hero-font'); } catch (e) {}
    return byId(saved) || byId(DEFAULT_FONT);
  }

  function apply(font) {
    var root = document.documentElement;
    root.dataset.font = font.id;
    root.style.setProperty('--font', font.family + FALLBACK);
    root.style.setProperty('--font-fvs', font.fvs || 'normal');
    // ?wl= ?wr= ?wls= ?wrs= — ручная подстройка весов для сверки с макетом
    var q = new URLSearchParams(location.search);
    var w = {
      light: q.get('wl') || font.light,
      regular: q.get('wr') || font.regular,
      lightSm: q.get('wls') || font.lightSm || font.light,
      regularSm: q.get('wrs') || font.regularSm || font.regular
    };
    root.style.setProperty('--w-title', w.light);
    root.style.setProperty('--w-light', w.light);
    root.style.setProperty('--w-regular', w.regular);
    root.style.setProperty('--w-light-sm', w.lightSm);
    root.style.setProperty('--w-regular-sm', w.regularSm);
  }

  window.HeroFonts = { FONTS: FONTS, byId: byId, load: load, pick: pick, apply: apply, cssHref: cssHref, FALLBACK: FALLBACK };

  // Страница первого экрана: сразу применяем выбранный шрифт
  if (document.documentElement.hasAttribute('data-hero-page')) {
    var current = pick();
    apply(current);
    load([current]);
  }
})();
