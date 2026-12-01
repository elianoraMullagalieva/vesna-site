/* ==========================================================================
   Меню и окно «Заказать звонок».
   • Меню открывается кнопкой в шапке. Переход в раздел — мгновенный прыжок под
     закрытым занавесом: длинный скролл через видео первого экрана не проигрывается.
   • Окно звонка ловит все ссылки на #callback: шапка, меню, «Забронировать» и
     «Записаться на просмотр» в карточке квартиры (тогда в окне видно, какая квартира).
   • Это демо: заявка никуда не отправляется — для реальной отправки подключить бота/CRM
     в send() ниже.
   ========================================================================== */
(function () {
  'use strict';

  var html = document.documentElement;
  var IMG = 'assets/img/';
  // основные разделы — крупно, с фото при наведении; сцены квартала — второй строкой, мелко
  var ITEMS = [
    { t: 'Квартиры',            go: '#flats',        img: 'v3/hero-1280.webp',              cap: 'Каталог · 12 планировок' },
    { t: 'Инфраструктура',      go: '#infra',        img: 'blocks/kindergarten-1000.webp',  cap: 'Сад, школа, поликлиника — пешком' },
    { t: 'Квартал',             go: 'reel:0',        img: 'v3/park-1280.webp',              cap: 'Парк, бассейн, спортзал, коворкинг' },
    { t: 'Жизнь в квартале',    go: '#life',         img: 'v2/terrace-open.webp',           cap: 'Пробежки, мафия, ужины на террасе' },
    { t: 'Чат соседей',         go: '#neighbors',    img: 'v2/chat.webp',                   cap: 'Знакомьтесь до новоселья' },
    { t: 'Способы покупки',     go: '#buy',          img: 'v3/tradein-1280.webp',           cap: '100% оплата, ипотека, трейд-ин' },
    { t: 'Ипотека',             go: '#mortgage',     img: 'v2/best-lobby.webp',             cap: 'Платёж в трёх банках за минуту' },
    { t: 'Лучшее в стоимости',  go: '#best',         img: 'v2/best.webp',                   cap: 'Потолки 3,1 м, окна в пол, отделка' },
    { t: 'Сданные дома',        go: '#built',        img: 'v2/house-tihiy.webp',            cap: '4 дома, последний — раньше срока' },
    { t: 'Ход стройки',         go: '#construction', img: 'v2/construction.webp',           cap: 'Камера на площадке 24/7' }
  ];
  var SCENES = [
    { t: 'Парк', go: 'reel:1' }, { t: 'Бассейн', go: 'reel:2' }, { t: 'Спортзал', go: 'reel:3' }, { t: 'Коворкинг', go: 'reel:4' }
  ];
  var PHONE_ICON = '<svg aria-hidden="true"><use href="#i-phone"/></svg>';

  function lock(on) {
    html.classList.toggle('ui-locked', on);
    document.body.classList.toggle('ui-locked', on);
  }

  /* ---------- куда прыгать ---------- */
  function targetY(go) {
    if (go.indexOf('reel:') === 0) {
      var k = +go.slice(5);
      if (window.VesnaReel) return window.VesnaReel.y(k);
      go = '#map';
    }
    var el = document.querySelector(go);
    if (!el) return null;
    var hdr = document.querySelector('.site-header');
    var off = go === '#flats' || go === '#infra' ? (hdr ? hdr.offsetHeight : 0) * 0.4 : 0;
    return el.getBoundingClientRect().top + window.pageYOffset - off;
  }
  function jump(go) {
    var y = targetY(go);
    if (y == null) return;
    window.scrollTo({ top: Math.max(0, Math.round(y)), behavior: 'instant' });
  }

  /* ---------- меню ---------- */
  var nav = document.createElement('div');
  nav.className = 'nav';
  nav.id = 'site-nav';
  nav.setAttribute('role', 'dialog');
  nav.setAttribute('aria-modal', 'true');
  nav.setAttribute('aria-label', 'Меню');
  nav.innerHTML =
    '<div class="nav__in">' +
      '<div class="nav__top">' +
        '<button type="button" class="nav__close" aria-label="Закрыть меню" data-nav-close></button>' +
        '<a class="nav__logo" href="./"><svg aria-hidden="true"><use href="#i-mark"/></svg>Мелон Строй</a>' +
        '<span class="nav__loc">ЖК «Весна» · 15 минут пешком до ВДНХ</span>' +
      '</div>' +
      '<ul class="nav__list">' + ITEMS.map(function (it, i) {
        return '<li class="nav__item"><a class="nav__link" href="' + (it.go.charAt(0) === '#' ? it.go : '#map') + '" data-go="' + it.go + '" data-i="' + i + '" style="--i:' + i + '">' +
          '<span class="nav__num">0' + (i + 1) + '</span><span>' + it.t + '</span></a></li>';
      }).join('') + '</ul>' +
      '<p class="nav__scenes"><span>Внутри квартала</span>' + SCENES.map(function (sc) { return '<a href="#map" class="nav__scene" data-go="' + sc.go + '">' + sc.t + '</a>'; }).join('') + '</p>' +
      '<div class="nav__media" aria-hidden="true"><span class="nav__cap"></span></div>' +
      '<div class="nav__foot">' +
        '<div><a class="nav__phone" href="tel:+74951250810">+7 (495) 125-08-10</a><p class="nav__hours">Ежедневно с 9:00 до 21:00</p></div>' +
        '<button type="button" class="nav__cta" data-callback>' + PHONE_ICON + 'Заказать звонок</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(nav);

  var menuBtn = document.querySelector('.menu-btn');
  var media = nav.querySelector('.nav__media');
  var cap = nav.querySelector('.nav__cap');
  var imgs = [], navOpen = false, lastFocus = null;
  var desktop = window.matchMedia('(min-width: 1024px)');

  function buildImgs() {
    if (imgs.length || !desktop.matches) return;
    imgs = ITEMS.map(function (it) {
      var im = new Image();
      im.alt = '';
      im.decoding = 'async';
      im.src = IMG + it.img;
      media.appendChild(im);
      return im;
    });
  }
  function show(i) {
    if (!imgs.length) return;
    imgs.forEach(function (im, j) { im.classList.toggle('is-on', j === i); });
    cap.textContent = ITEMS[i].cap;
  }

  function openNav() {
    if (navOpen) return;
    navOpen = true;
    lastFocus = document.activeElement;
    buildImgs();
    show(0);
    nav.classList.add('is-open');
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'true');
    lock(true);
    setTimeout(function () { var f = nav.querySelector('.nav__close'); if (f) f.focus({ preventScroll: true }); }, 60);
  }
  function closeNav(keepFocus) {
    if (!navOpen) return;
    navOpen = false;
    nav.classList.remove('is-open');
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
    lock(false);
    if (!keepFocus && lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  if (menuBtn) {
    menuBtn.setAttribute('aria-controls', 'site-nav');
    menuBtn.setAttribute('aria-expanded', 'false');
    menuBtn.addEventListener('click', openNav);
  }
  nav.addEventListener('mouseover', function (e) {
    var a = e.target.closest('.nav__link');
    if (a) show(+a.getAttribute('data-i'));
  });
  nav.addEventListener('focusin', function (e) {
    var a = e.target.closest('.nav__link');
    if (a) show(+a.getAttribute('data-i'));
  });
  nav.addEventListener('click', function (e) {
    if (e.target.closest('[data-nav-close]')) { closeNav(); return; }
    var a = e.target.closest('.nav__link, .nav__scene');
    if (a) {
      e.preventDefault();
      // прыжок под закрытым занавесом, потом занавес уезжает вверх
      lock(false);
      jump(a.getAttribute('data-go'));
      closeNav(true);
      return;
    }
    if (e.target.closest('[data-callback]')) { e.preventDefault(); closeNav(true); setTimeout(function () { openCb('call'); }, 250); }
  });

  /* ---------- окно «Заказать звонок» ---------- */
  var TEXT = {
    call: ['Заказать звонок', 'Оставьте номер — менеджер перезвонит в течение 15 минут с 9:00 до 21:00 и ответит на вопросы о квартирах и условиях покупки.'],
    book: ['Забронировать квартиру', 'Закрепим квартиру за вами и перезвоним, чтобы подтвердить бронь и рассказать про условия.'],
    view: ['Запись на просмотр', 'Перезвоним, подберём удобное время и покажем шоурум и строительную площадку.']
  };
  var cb = document.createElement('div');
  cb.className = 'cb';
  cb.innerHTML =
    '<div class="cb__scrim" data-cb-close></div>' +
    '<div class="cb__panel" role="dialog" aria-modal="true" aria-labelledby="cb-title" tabindex="-1">' +
      '<button type="button" class="cb__x" aria-label="Закрыть" data-cb-close></button>' +
      '<form class="cb__form" novalidate>' +
        '<p class="cb__kicker">Обратный звонок</p>' +
        '<h2 class="cb__title" id="cb-title"></h2>' +
        '<p class="cb__sub"></p>' +
        '<p class="cb__flat" hidden><span></span><b></b></p>' +
        '<label class="cb__field"><span>Имя</span><input name="name" type="text" autocomplete="given-name" maxlength="60"></label>' +
        '<label class="cb__field"><span>Телефон</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel"></label>' +
        '<label class="cb__agree"><input name="agree" type="checkbox"><span class="cb__box" aria-hidden="true"></span><span>Я даю <a href="#" onclick="return false">согласие на обработку персональных данных</a> и подтверждаю, что ознакомлен(а) с <a href="#" onclick="return false">Политикой обработки персональных данных</a></span></label>' +
        '<button type="submit" class="cb__send"><span>Жду звонка</span><span aria-hidden="true">↗</span></button>' +
        '<p class="cb__demo">Демо-версия сайта: заявка никуда не отправляется</p>' +
      '</form>' +
      '<div class="cb__done" hidden>' +
        '<div class="cb__tick"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>' +
        '<h2 class="cb__title">Спасибо!</h2>' +
        '<p class="cb__sub"></p>' +
        '<button type="button" class="cb__send" data-cb-close><span>Хорошо</span><span aria-hidden="true">↗</span></button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(cb);

  var form = cb.querySelector('.cb__form');
  var done = cb.querySelector('.cb__done');
  var panel = cb.querySelector('.cb__panel');
  var flatBox = cb.querySelector('.cb__flat');
  var phone = form.elements.phone;
  var cbOpen = false, cbFocus = null;

  function openCb(kind, flat) {
    var t = TEXT[kind] || TEXT.call;
    cb.querySelector('#cb-title').textContent = t[0];
    form.querySelector('.cb__sub').textContent = t[1];
    flatBox.hidden = !flat;
    if (flat) { flatBox.firstChild.textContent = flat[0]; flatBox.lastChild.textContent = flat[1]; }
    form.hidden = false;
    done.hidden = true;
    cb.classList.remove('is-done');
    [].forEach.call(cb.querySelectorAll('.is-bad'), function (el) { el.classList.remove('is-bad'); });
    cbFocus = document.activeElement;
    cbOpen = true;
    cb.classList.add('is-open');
    lock(true);
    setTimeout(function () { (window.matchMedia('(hover: hover)').matches ? form.elements.name : panel).focus({ preventScroll: true }); }, 80);
  }
  function closeCb() {
    if (!cbOpen) return;
    cbOpen = false;
    cb.classList.remove('is-open');
    // шторка карточки квартиры могла остаться с блокировкой скролла — снимаем только свою
    lock(false);
    if (cbFocus && cbFocus.focus) cbFocus.focus({ preventScroll: true });
  }
  cb.addEventListener('click', function (e) { if (e.target.closest('[data-cb-close]')) closeCb(); });

  // маска телефона: +7 (999) 123-45-67. Первая «8» (привычка набирать 8-999…) — это не код города, отбрасываем
  var rest = '';
  function restOf(v) {
    var d = v.replace(/\D/g, '');
    if (v.trim().indexOf('+7') === 0) d = d.slice(1);
    else if (d.length >= 11 && (d.charAt(0) === '8' || d.charAt(0) === '7')) d = d.slice(1);   // вставили 8 999 … целиком
    return d;
  }
  function fmtPhone(d) {
    var s = '+7 (' + d.slice(0, 3);
    if (d.length > 3) s += ') ' + d.slice(3, 6);      // скобка — только когда есть следующие цифры, иначе её не стереть
    if (d.length > 6) s += '-' + d.slice(6, 8);
    if (d.length > 8) s += '-' + d.slice(8, 10);
    return s;
  }
  function digits() { return rest.length; }
  phone.addEventListener('focus', function () { if (!phone.value) phone.value = '+7 ('; });
  phone.addEventListener('blur', function () { if (!rest) phone.value = ''; });
  phone.addEventListener('input', function () {
    var d = restOf(phone.value);
    if (!rest && (d === '8' || d === '7')) d = '';
    if (d.length > 10 && (d.charAt(0) === '8' || d.charAt(0) === '7')) d = d.slice(1);
    rest = d.slice(0, 10);
    phone.value = fmtPhone(rest);
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var okPhone = digits() === 10;
    var okAgree = form.elements.agree.checked;
    phone.parentNode.classList.toggle('is-bad', !okPhone);
    form.querySelector('.cb__agree').classList.toggle('is-bad', !okAgree);
    if (!okPhone) { phone.focus(); return; }
    if (!okAgree) return;
    send();
    var name = form.elements.name.value.trim();
    done.querySelector('.cb__title').textContent = name ? 'Спасибо, ' + name + '!' : 'Спасибо!';
    done.querySelector('.cb__sub').textContent = 'Перезвоним на ' + phone.value.replace(/ /g, '\u00a0') + ' в течение 15 минут в рабочее время.';
    form.hidden = true;
    done.hidden = false;
    cb.classList.add('is-done');
    form.reset();
    rest = '';
  });
  function send() { /* демо: сюда — отправка в Telegram-бота или CRM */ }

  /* ---------- все ссылки на #callback ---------- */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href="#callback"]');
    if (!a || nav.contains(a)) return;
    e.preventDefault();
    var kind = 'call', flat = null;
    var dw = a.closest('.drawer');
    if (dw) {
      kind = a.hasAttribute('data-book') ? 'book' : 'view';
      var rooms = dw.querySelector('.dw__rooms'), area = dw.querySelector('.dw__title'), row = dw.querySelector('.dw__sum-row');
      if (row) flat = [((rooms ? rooms.textContent.split(' · ')[0] : '') + ', ' + (area ? area.textContent : '') + ' · ' + row.firstChild.textContent).replace(/^, /, ''), row.lastChild.textContent];
    }
    openCb(kind, flat);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (cbOpen) closeCb(); else if (navOpen) closeNav();
  });
})();
