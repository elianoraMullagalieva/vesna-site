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
  // пункты меню по киту (561:444 · «Меню открыто»): 10 разделов, номер слева
  var ITEMS = [
    { t: 'Квартиры',         go: '#flats' },
    { t: 'Планировки',       go: '#flats .cards' },
    { t: 'Квартал на карте', go: 'reel:0' },
    { t: 'Удобства',         go: 'reel:1' },
    { t: 'Соседи',           go: '#neighbors' },
    { t: 'Как купить',       go: '#buy' },
    { t: 'Ипотека',          go: '#mortgage' },
    { t: 'Сданные дома',     go: '#built' },
    { t: 'Ход стройки',      go: '#construction' },
    { t: 'Контакты',         go: '.ft' }
  ];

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
    var off = go === '#flats' || go === '#infra' ? (hdr ? hdr.offsetHeight : 0) * 0.4 : go === '#flats .cards' ? (hdr ? hdr.offsetHeight : 0) + 24 : 0;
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
        '<a class="nav__tel" href="tel:+74951250810" aria-label="Позвонить: +7 (495) 125-08-10"><svg aria-hidden="true"><use href="#i-phone-fill"/></svg><span>+7 (495) 125-08-10</span></a>' +
        '<button type="button" class="nav__call" data-callback>Заказать звонок</button>' +
      '</div>' +
      '<ul class="nav__list">' + ITEMS.map(function (it, i) {
        return '<li class="nav__item" style="--i:' + i + '"><a class="nav__link" href="' + (it.go.charAt(0) === '#' ? it.go.split(' ')[0] : '#map') + '" data-go="' + it.go + '" data-i="' + i + '">' +
          '<span class="nav__num">' + (i < 9 ? '0' : '') + (i + 1) + '</span><i class="nav__dot" aria-hidden="true"></i><span>' + it.t + '</span><span class="nav__go" aria-hidden="true">↗</span></a></li>';
      }).join('') + '</ul>' +
      '<div class="nav__side">' +
        '<p class="nav__cap">Отдел продаж · ежедневно 9:00–21:00</p>' +
        '<a class="nav__phone" href="tel:+74951250810">+7 (495) 125-08-10</a>' +
        '<p class="nav__addr">Москва, Ярославское шоссе · офис на&nbsp;площадке</p>' +
        '<button type="button" class="nav__cta" data-callback><span>Заказать звонок</span><span aria-hidden="true">↗</span></button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(nav);

  var menuBtn = document.querySelector('.menu-btn');
  var links = [].slice.call(nav.querySelectorAll('.nav__link'));
  var navOpen = false, lastFocus = null;

  // текущий раздел — последний пункт, чьё начало уже выше середины экрана
  function markCurrent() {
    var line = window.pageYOffset + window.innerHeight * 0.5, cur = -1;
    ITEMS.forEach(function (it, i) { var y = targetY(it.go); if (y != null && y <= line) cur = i; });
    links.forEach(function (a, i) { if (i === cur) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
  }

  /* верхняя строка меню — точно поверх шапки: та же высота (в т. ч. высокая шапка над первым экраном),
     те же места и кегли у крестика, логотипа, телефона и «Заказать звонок» — при появлении ничего не двоится */
  var navTop = nav.querySelector('.nav__top');
  var PAIRS = [
    ['.site-header .menu-btn', '.nav__close', 'box'],
    ['.site-header .logo', '.nav__logo', 'font'],
    ['.site-header .contacts', '.nav__tel', 'font'],
    ['.site-header .hdr-tel', '.nav__tel', 'box'],
    ['.site-header .callback', '.nav__call', 'btn']
  ];
  function alignTop() {
    var hdr = document.querySelector('.site-header');
    if (!hdr) return;
    navTop.style.height = Math.round(hdr.getBoundingClientRect().height) + 'px';
    var base = navTop.getBoundingClientRect();
    PAIRS.forEach(function (p) {
      var src = document.querySelector(p[0]), dst = nav.querySelector(p[1]);
      if (!src || !dst) return;
      var r = src.getBoundingClientRect();
      if (!r.width) return;                          // элемента шапки нет на этой ширине — оставляем раскладку меню
      var st = dst.style, cs = getComputedStyle(src);
      st.position = 'absolute'; st.margin = '0'; st.transform = 'translateY(-50%)';
      st.left = (r.left - base.left) + 'px'; st.top = (r.top + r.height / 2 - base.top) + 'px';
      if (p[2] === 'box') { st.width = r.width + 'px'; st.height = Math.max(r.height, 40) + 'px'; }
      if (p[2] === 'font') {
        var t = src.querySelector('.logo__text, .contacts__phone') || src;
        var ts = getComputedStyle(t);
        st.fontSize = ts.fontSize; st.fontFamily = ts.fontFamily; st.textTransform = ts.textTransform; st.letterSpacing = ts.letterSpacing; st.fontWeight = ts.fontWeight; st.gap = getComputedStyle(src.querySelector('.contacts__phone') || src).columnGap;
        var mk = src.querySelector('.logo__mark, .contacts__icon, svg'), dm = dst.querySelector('svg');
        if (mk && dm) {
          var mr = mk.getBoundingClientRect(); dm.style.width = mr.width + 'px'; dm.style.height = mr.height + 'px';
          var su = mk.querySelector('use'), du = dm.querySelector('use');
          if (su && du) { du.setAttribute('href', su.getAttribute('href')); dm.style.transform = getComputedStyle(mk).transform; }
        }
      }
      if (p[2] === 'btn') { st.setProperty('font-size', cs.fontSize, 'important'); st.setProperty('height', r.height + 'px', 'important'); st.setProperty('width', r.width + 'px', 'important'); st.setProperty('padding', '0', 'important'); st.setProperty('justify-content', 'center', 'important'); }
    });
  }
  window.addEventListener('resize', function () { if (navOpen) alignTop(); });

  function openNav() {
    if (navOpen) return;
    navOpen = true;
    lastFocus = document.activeElement;
    alignTop();
    markCurrent();
    nav.classList.add('is-open');
    html.classList.add('nav-open');
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'true');
    lock(true);
    setTimeout(function () { var f = nav.querySelector('.nav__close'); if (f) f.focus({ preventScroll: true }); }, 60);
  }
  function closeNav(keepFocus) {
    if (!navOpen) return;
    navOpen = false;
    nav.classList.remove('is-open');
    html.classList.remove('nav-open');
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
    lock(false);
    if (!keepFocus && lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  if (menuBtn) {
    menuBtn.setAttribute('aria-controls', 'site-nav');
    menuBtn.setAttribute('aria-expanded', 'false');
    menuBtn.addEventListener('click', openNav);
  }
  nav.addEventListener('click', function (e) {
    if (e.target.closest('[data-nav-close]')) { closeNav(); return; }
    var a = e.target.closest('.nav__link');
    if (a) {
      e.preventDefault();
      // прыжок под закрытым меню, потом фон гаснет за 300 мс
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
        '<label class="cb__field" data-err="Напишите, как к\u00a0вам обращаться"><input name="name" type="text" autocomplete="given-name" maxlength="60" placeholder=" "><span>Имя</span></label>' +
        '<label class="cb__field" data-err="Нужен номер целиком: +7 и\u00a010 цифр"><input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder=" "><span>Телефон</span></label>' +
        '<label class="cb__agree"><input name="agree" type="checkbox"><span class="cb__box" aria-hidden="true"></span><span>Я даю <a href="#" onclick="return false">согласие на обработку персональных данных</a> и подтверждаю, что ознакомлен(а) с <a href="#" onclick="return false">Политикой обработки персональных данных</a></span></label>' +
        '<button type="submit" class="cb__send"><span>Жду звонка</span><span aria-hidden="true">↗</span></button>' +
        '<p class="cb__err" aria-live="polite" hidden>Не получилось отправить. Проверьте интернет и нажмите ещё раз — данные сохранились.</p>' +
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
    if (cbErr) cbErr.hidden = true;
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
    if (v.indexOf('+7') > -1) d = v.replace('+7', '').replace(/\D/g, '');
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
  phone.addEventListener('focus', function () { if (!phone.value) { phone.value = '+7 ('; requestAnimationFrame(function () { phone.setSelectionRange(phone.value.length, phone.value.length); }); } });
  phone.addEventListener('blur', function () { if (!rest) phone.value = ''; });
  phone.addEventListener('input', function () {
    var d = restOf(phone.value);
    if (!rest && (d === '8' || d === '7')) d = '';
    if (d.length > 10 && (d.charAt(0) === '8' || d.charAt(0) === '7')) d = d.slice(1);
    rest = d.slice(0, 10);
    phone.value = fmtPhone(rest);
  });

  var cbSend = form.querySelector('.cb__send'), cbErr = form.querySelector('.cb__err');
  phone.addEventListener('input', function () { phone._touched = true; phone.parentNode.classList.remove('is-bad'); });
  phone.addEventListener('blur', function () { if (phone._touched) phone.parentNode.classList.toggle('is-bad', digits() !== 10); });
  form.elements.agree.addEventListener('change', function () { form.querySelector('.cb__agree').classList.remove('is-bad'); });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (cbSend.classList.contains('is-loading')) return;
    var okPhone = digits() === 10;
    var okAgree = form.elements.agree.checked;
    phone.parentNode.classList.toggle('is-bad', !okPhone);
    form.querySelector('.cb__agree').classList.toggle('is-bad', !okAgree);
    if (!okPhone) { phone.focus(); return; }
    if (!okAgree) return;
    var bs = window.VesnaBtnState || function () {};
    cbErr.hidden = true;
    bs(cbSend, 'loading');
    setTimeout(function () {
      if (window.VesnaFormFail) { bs(cbSend, 'idle', 'Отправить ещё раз'); cbErr.hidden = false; return; }
      bs(cbSend, 'idle');
      send();
      var name = form.elements.name.value.trim();
      done.querySelector('.cb__title').textContent = name ? 'Спасибо, ' + name + '!' : 'Спасибо!';
      done.querySelector('.cb__sub').textContent = 'Перезвоним на ' + phone.value.replace(/ /g, ' ') + ' в течение 15 минут в рабочее время.';
      form.hidden = true;
      done.hidden = false;
      cb.classList.add('is-done');
      form.reset();
      rest = '';
      phone._touched = false;
    }, 900);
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
