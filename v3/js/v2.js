/* ==========================================================================
   Весна · версия 2 — логика блоков 06–13.
   Всё анимируется только transform/opacity, таймеры стоят на паузе, пока блок вне экрана.
   ========================================================================== */
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fineHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function rub(n) { return fmt(n) + ' ₽'; }
  function mln(n) { return (Math.round(n / 10000) / 100).toFixed(2).replace(/\.?0+$/, '').replace('.', ',') + ' млн'; }

  // видим ли элемент (для пауз таймеров)
  function watch(el, cb, margin) {
    if (!('IntersectionObserver' in window)) { cb(true); return; }
    new IntersectionObserver(function (es) { es.forEach(function (e) { cb(e.isIntersecting); }); }, { rootMargin: margin || '0px' }).observe(el);
  }

  /* ======================================================================
     Формы: имя + телефон + галочка обязательны, интересы — по желанию
     ====================================================================== */
  function phoneMask(input) {
    var rest = '';
    function fmtP(d) {
      var s = '+7 (' + d.slice(0, 3);
      if (d.length > 3) s += ') ' + d.slice(3, 6);
      if (d.length > 6) s += '-' + d.slice(6, 8);
      if (d.length > 8) s += '-' + d.slice(8, 10);
      return s;
    }
    // префикс +7 и каретка в конец: иначе после клика каретка может остаться перед «+7» и цифры перепутаются
    input.addEventListener('focus', function () { if (!input.value) { input.value = '+7 ('; requestAnimationFrame(function () { input.setSelectionRange(input.value.length, input.value.length); }); } });
    input.addEventListener('blur', function () { if (!rest) input.value = ''; });
    input.addEventListener('input', function () {
      var v = input.value, d = v.replace(/\D/g, '');
      if (v.indexOf('+7') > -1) d = v.replace('+7', '').replace(/\D/g, '');
      else if (d.length >= 11 && /^[78]/.test(d)) d = d.slice(1);
      if (!rest && (d === '8' || d === '7')) d = '';
      if (d.length > 10 && /^[78]/.test(d)) d = d.slice(1);
      rest = d.slice(0, 10);
      input.value = fmtP(rest);
    });
    return { ok: function () { return rest.length === 10; }, reset: function () { rest = ''; } };
  }

  /* Кнопка отправки по киту: загрузка — «Отправляем…» и три точки вместо стрелки, повторно не нажимается;
     ошибка отправки — текст под кнопкой без красного и «Отправить ещё раз». В демо отправка всегда успешна,
     состояние ошибки можно посмотреть, добавив к адресу ?form=error */
  var FORM_FAIL = /[?&]form=error/.test(location.search);
  function btnState(btn, state, label) {
    var t = btn.firstElementChild, ar = btn.lastElementChild;
    if (!btn._label) { btn._label = t.innerHTML; btn._arrow = ar.textContent; }
    btn.classList.toggle('is-loading', state === 'loading');
    btn.setAttribute('aria-busy', state === 'loading' ? 'true' : 'false');
    t.innerHTML = state === 'loading' ? 'Отправляем…' : (label || btn._label);
    ar.textContent = state === 'loading' ? '···' : btn._arrow;
  }
  window.VesnaBtnState = btnState;
  window.VesnaFormFail = FORM_FAIL;

  $$('[data-form]').forEach(function (form) {
    var name = form.elements.name, phone = form.elements.phone, agree = form.elements.agree;
    var send = $('.v2-form__send', form), hint = $('.v2-form__hint', form), err = $('.v2-form__err', form);
    var mask = phoneMask(phone);
    var single = !!$('[data-single]', form);

    // имя — только не пустое; телефон — 10 цифр после +7
    function okName() { return name.value.trim().length > 0; }
    function valid() { return okName() && mask.ok() && agree.checked; }
    function sync() { send.setAttribute('aria-disabled', valid() ? 'false' : 'true'); if (valid()) hint.textContent = ''; }
    function bad(i, on) { i.closest('.v2-field').classList.toggle('is-bad', on); }
    // ошибку показываем после ухода из поля, а не во время ввода
    [name, phone].forEach(function (i) {
      i.addEventListener('input', function () { i._touched = true; bad(i, false); sync(); });
      i.addEventListener('blur', function () { if (i._touched) bad(i, i === name ? !okName() : !mask.ok()); });
    });
    agree.addEventListener('change', function () { agree.closest('.v2-agree').classList.remove('is-bad'); sync(); });

    $$('.v2-pill', form).forEach(function (p) {
      p.addEventListener('click', function () {
        var on = p.getAttribute('aria-pressed') !== 'true';
        if (single) $$('.v2-pill', form).forEach(function (q) { q.setAttribute('aria-pressed', 'false'); });
        p.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (send.classList.contains('is-loading')) return;
      var miss = [];
      if (!okName()) { bad(name, true); miss.push('имя'); }
      if (!mask.ok()) { bad(phone, true); miss.push('телефон'); }
      if (!agree.checked) {
        var ag = agree.closest('.v2-agree'); ag.classList.remove('is-bad'); void ag.offsetWidth; ag.classList.add('is-bad');
        miss.push('согласие');
      }
      if (miss.length) {
        hint.textContent = 'Чтобы продолжить, заполните: ' + miss.join(', ') + '.';
        (miss[0] === 'имя' ? name : miss[0] === 'телефон' ? phone : agree).focus();
        return;
      }
      if (err) err.hidden = true;
      btnState(send, 'loading');
      setTimeout(function () {
        if (FORM_FAIL) { btnState(send, 'idle', 'Отправить ещё раз'); if (err) err.hidden = false; return; }
        btnState(send, 'idle');
        var n = name.value.trim(), ph = phone.value.replace(/ /g, ' ');   // номер не разрывается на две строки
        var picked = $$('.v2-pill[aria-pressed="true"]', form).map(function (p) { return p.textContent.trim().toLowerCase(); });
        var text = form.getAttribute('data-form') === 'chat'
          ? n + ', ссылка на чат придёт в SMS на ' + ph + '.' + (picked.length ? ' Отметили интересы: ' + picked.join(', ') + ' — позовём в нужные группы.' : '') + ' Пока можно выбрать планировку.'
          : n + ', менеджер позвонит на ' + ph + ' в рабочее время, чтобы подтвердить бронь. Цена держится 14 дней.';
        $('[data-done-text]', form).textContent = text;
        $('.v2-form__body', form).hidden = true;
        $('.v2-form__done', form).hidden = false;
        form.classList.add('is-done');
      }, 900);
    });
    // «Выбрать планировку» в «Спасибо» — к карточкам каталога
    var go = $('.v2-form__go', form);
    if (go) go.addEventListener('click', function (e) {
      var el = document.querySelector(go.getAttribute('data-go'));
      if (!el) return;
      e.preventDefault();
      var hdr = document.querySelector('.site-header');
      window.scrollTo({ top: el.getBoundingClientRect().top + window.pageYOffset - (hdr ? hdr.offsetHeight : 0) - 24, behavior: 'smooth' });
    });
    sync();
  });

  /* ======================================================================
     05e · Лента событий: стрелки, перетаскивание мышью, полоса прогресса
     ====================================================================== */
  var life = $('[data-life]');
  if (life) {
    var lsec = life.closest('section'), bar = $('.lf-progress i', lsec), arrows = $$('[data-lf]', lsec), lraf = 0;
    function step() { var c = $('.lf-card', life); return c ? c.getBoundingClientRect().width + (parseFloat(getComputedStyle($('.lf-list', life)).columnGap) || 24) : 400; }
    function upd() {
      lraf = 0;
      var max = life.scrollWidth - life.clientWidth, k = max > 0 ? life.scrollLeft / max : 0;
      var vis = Math.min(1, life.clientWidth / life.scrollWidth);
      var w = bar.parentNode.clientWidth;
      bar.style.setProperty('--w', (vis * 100).toFixed(2) + '%');
      bar.style.setProperty('--x', (k * w * (1 - vis)).toFixed(1) + 'px');
      arrows[0].disabled = life.scrollLeft < 4;
      arrows[1].disabled = life.scrollLeft > max - 4;
      var cards = $$('.lf-card', life), cur = Math.min(cards.length, Math.round(life.scrollLeft / step()) + 1);
      var cEl = $('[data-lf-cur]', lsec), tEl = $('[data-lf-total]', lsec);
      if (cEl) cEl.textContent = (cur < 10 ? '0' : '') + cur;
      if (tEl) tEl.textContent = (cards.length < 10 ? '0' : '') + cards.length;
    }
    life.addEventListener('scroll', function () { if (!lraf) lraf = requestAnimationFrame(upd); }, { passive: true });
    window.addEventListener('resize', upd);
    arrows.forEach(function (b) { b.addEventListener('click', function () { life.scrollBy({ left: +b.getAttribute('data-lf') * step(), behavior: reduce ? 'auto' : 'smooth' }); }); });
    life.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); life.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * step(), behavior: 'smooth' }); } });
    // перетаскивание мышью (на тачпаде и телефоне лента и так листается)
    if (fineHover) {
      var dx = 0, sl = 0, down = false, moved = false;
      life.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse' || e.button) return; down = true; moved = false; dx = e.clientX; sl = life.scrollLeft; });
      window.addEventListener('pointermove', function (e) {
        if (!down) return;
        var d = e.clientX - dx;
        if (!moved && Math.abs(d) > 5) { moved = true; life.classList.add('is-drag'); }
        if (moved) life.scrollLeft = sl - d;
      });
      window.addEventListener('pointerup', function () {
        if (!down) return; down = false;
        if (moved) {
          life.classList.remove('is-drag');
          var s = step(), to = Math.round(life.scrollLeft / s) * s;   // докатываем до ближайшей карточки
          life.scrollTo({ left: to, behavior: 'smooth' });
        }
      });
    }
    upd();
  }

  /* ======================================================================
     06 · Мини-карточки активностей
     ====================================================================== */
  var acts = $$('.nb-act');
  var nbSec = $('#neighbors');
  function syncPop() { if (nbSec) nbSec.classList.toggle('has-pop', acts.some(function (a) { return a.classList.contains('is-open'); })); }
  function closeActs(except) { acts.forEach(function (a) { if (a !== except) { a.classList.remove('is-open'); $('.nb-act__btn', a).setAttribute('aria-expanded', 'false'); } }); syncPop(); }
  acts.forEach(function (a) {
    var btn = $('.nb-act__btn', a), t = 0;
    function open() { clearTimeout(t); closeActs(a); a.classList.add('is-open'); btn.setAttribute('aria-expanded', 'true'); syncPop(); }
    function close() { a.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false'); syncPop(); }
    btn.addEventListener('click', function () { a.classList.contains('is-open') ? close() : open(); });
    if (fineHover) {
      a.addEventListener('mouseenter', function () { clearTimeout(t); t = setTimeout(open, 90); });
      a.addEventListener('mouseleave', function () { clearTimeout(t); t = setTimeout(close, 380); });
    }
    // «Хочу с ними»: отмечаем интерес в форме и подводим к ней
    $('.nb-pop__go', a).addEventListener('click', function () {
      var want = this.getAttribute('data-interest'), form = $('#nb-form');
      $$('.v2-pill', form).forEach(function (p) { if (p.textContent.trim() === want) p.setAttribute('aria-pressed', 'true'); });
      close();
      var top = form.getBoundingClientRect().top + window.pageYOffset - Math.max(90, window.innerHeight * .12);
      window.scrollTo({ top: top, behavior: reduce ? 'auto' : 'smooth' });
      setTimeout(function () { form.elements.name.focus({ preventScroll: true }); }, reduce ? 0 : 650);
    });
  });
  document.addEventListener('click', function (e) { if (!e.target.closest('.nb-act')) closeActs(null); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeActs(null); });

  /* ======================================================================
     06 · Уведомления iOS: приходят по одному, новое сверху, старые съезжают вниз
     ====================================================================== */
  var stack = $('[data-ios]');
  if (stack) {
    var MSGS = [
      ['Аня, корпус 2', 'Кто завтра на пробежку в 7:30? Стартуем от лобби', 'a1'],
      ['Илья', 'Я в деле. Возьму с собой Марата', 'a7'],
      ['Ольга, корпус 1', 'В субботу собираем детей на керамику\u00a0— пишите, кто с нами 🙌', 'a6'],
      ['Денис', 'Мафия во вторник в лаунже. Нужно ещё трое игроков', 'a10'],
      ['Марина, корпус 3', 'Нашли хорошего мастера по шторам, делюсь контактом', 'a9'],
      ['Сергей', 'В пятницу кино на крытой террасе\u00a0— несите пледы', 'a14']
    ];
    var TIMES = ['сейчас', '1 мин назад', '2 мин назад', '4 мин назад'];
    var MAX = 2, GAP = 10, idx = 0, live = [], timer = 0, running = false, started = false;

    function make(m) {
      var el = document.createElement('div');
      el.className = 'ios-note';
      el.innerHTML = '<div class="ios-note__ava"><img class="ios-note__mono" src="assets/img/v2/ava/' + m[2] + '.webp?v=4" alt="" width="64" height="64" decoding="async"></div>' +
        '<div class="ios-note__main"><div class="ios-note__head"><p class="ios-note__name"></p><span class="ios-note__time">сейчас</span></div><p class="ios-note__text"></p></div>';
      el.querySelector('.ios-note__name').textContent = m[0];
      el.querySelector('.ios-note__text').textContent = m[1];
      return el;
    }
    function layout() {
      var y = 0, u = parseFloat(getComputedStyle(stack).width) / 372;
      live.forEach(function (n, i) {
        var h = n.offsetHeight;
        n.style.setProperty('--y', y + 'px');
        n.style.setProperty('--s', i === 0 ? 1 : (1 - i * 0.025).toFixed(3));
        n.style.setProperty('--o', i >= MAX ? 0 : (1 - i * 0.12).toFixed(2));
        n.querySelector('.ios-note__time').textContent = TIMES[Math.min(i, TIMES.length - 1)];
        y += h + GAP * u;
      });
    }
    function push() {
      var m = MSGS[idx % MSGS.length]; idx++;
      var el = make(m), txt = el.querySelector('.ios-note__text');
      el.classList.add('is-typing'); txt.textContent = 'печатает…';
      setTimeout(function () { el.classList.remove('is-typing'); txt.textContent = m[1]; layout(); }, 1100);
      el.style.setProperty('--y', '-24px');
      el.style.setProperty('--s', '.94');
      stack.appendChild(el);
      live.unshift(el);
      void el.offsetWidth;                         // старт анимации с позиции «над стопкой»
      el.classList.add('is-in');
      layout();
      if (live.length > MAX) {
        var old = live.pop();
        old.style.setProperty('--o', 0);
        setTimeout(function () { old.remove(); }, 700);
      }
    }
    function tick() { if (!running) return; push(); timer = setTimeout(tick, 3400); }
    function start() {
      if (running) return;
      running = true;
      if (!started) {
        started = true;
        // первые два — сразу после того, как открылась сцена (оркестр: фото → форма → сообщения)
        timer = setTimeout(function () { push(); timer = setTimeout(function () { push(); timer = setTimeout(tick, 3400); }, 520); }, reduce ? 0 : 1250);
      } else timer = setTimeout(tick, 1200);
    }
    function stop() { running = false; clearTimeout(timer); }
    watch(stack, function (v) { (v && !document.hidden) ? start() : stop(); }, '-10% 0px');
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); });
    window.addEventListener('resize', function () { if (live.length) layout(); });
  }

  /* ======================================================================
     08 · Ипотечный калькулятор
     Ставки — ориентир по программам банков-партнёров с субсидией застройщика
     (бизнес-класс, Москва, 2026). В макете помечено как прототип.
     ====================================================================== */
  var mg = $('[data-mortgage]');
  if (mg) {
    var BANKS = { sber: 'Сбербанк', alfa: 'Альфа-Банк', vtb: 'ВТБ' };
    var PROGS = {
      family: { name: 'Семейная ипотека', rate: { sber: 5.4, alfa: 5.9, vtb: 6.2 } },
      it:     { name: 'IT-ипотека',       rate: { sber: 5.9, alfa: 6.2, vtb: 6.4 } },
      mil:    { name: 'Военная ипотека',  rate: { sber: 6.9, alfa: 7.2, vtb: 7.4 } },
      base:   { name: 'Ипотека с субсидией застройщика', rate: { sber: 8.9, alfa: 9.4, vtb: 9.9 } }
    };
    var M2 = 662500;                 // средняя цена м² в похожих ЖК бизнес-класса — для подписи «2-комн. · 64 м²»
    var MATCAP = 690266;             // материнский капитал — в счёт взноса
    var TRADE = 0.15;                // трейд-ин: оценим вашу квартиру, ориентир — до 15% стоимости в зачёт
    var st = { price: 42400000, pct: 30, term: 25, conds: { kids: true }, trade: false, bank: null };
    var out = {}; $$('[data-out]', mg.closest('section')).forEach(function (el) { out[el.getAttribute('data-out')] = el; });
    var inPrice = $('[data-in="price"]', mg), inPct = $('[data-in="pct"]', mg);
    var bankEls = $$('[data-bank]', mg.closest('section'));

    function prog() { var c = st.conds; return c.kids ? 'family' : c.it ? 'it' : c.mil ? 'mil' : 'base'; }
    function annuity(L, ratePct, years) { var r = ratePct / 1200, n = years * 12; return r ? L * r / (1 - Math.pow(1 + r, -n)) : L / n; }
    function flatLabel(p) {
      var a = Math.round(p / M2), rooms = a < 40 ? 'Студия' : a < 55 ? '1-комн.' : a < 80 ? '2-комн.' : a < 110 ? '3-комн.' : '4-комн.';
      return rooms + ' · ' + a + ' м²';
    }
    function fill(input) { var p = (input.value - input.min) / (input.max - input.min) * 100; input.parentNode.style.setProperty('--f', p + '%'); }

    var shownPay = 0, payRaf = 0, dimT = 0, payTo = 0, resCard = out.pay.closest('.mg-result');
    function animatePay(to) {
      if (reduce || !shownPay) { shownPay = to; out.pay.textContent = rub(to); return; }
      payTo = to;
      cancelAnimationFrame(payRaf);
      if (resCard) resCard.classList.add('is-recalc');
      clearTimeout(dimT);
      dimT = setTimeout(countUp, 400);
    }
    function countUp() {
      if (resCard) resCard.classList.remove('is-recalc');
      var from = shownPay, to = payTo, t0 = performance.now();
      (function step(t) {
        var k = Math.min(1, (t - t0) / 600), e = 1 - Math.pow(1 - k, 3);
        shownPay = from + (to - from) * e;
        out.pay.textContent = rub(Math.round(shownPay / 100) * 100);
        if (k < 1) payRaf = requestAnimationFrame(step); else shownPay = to;
      })(t0);
    }

    function calc() {
      var price = st.price, down = price * st.pct / 100;
      var extra = (st.conds.mat ? MATCAP : 0) + (st.trade ? price * TRADE : 0);
      var loan = Math.max(0, price - down - extra);
      var p = PROGS[prog()];
      var list = Object.keys(BANKS).map(function (k) { return { k: k, rate: p.rate[k], pay: annuity(loan, p.rate[k], st.term) }; })
        .sort(function (a, b) { return a.pay - b.pay; });
      var best = list[0].k;
      var sel = st.bank && p.rate[st.bank] ? st.bank : best;
      var cur = list.filter(function (x) { return x.k === sel; })[0];

      out.price.textContent = rub(price);
      out.flat.textContent = flatLabel(price);
      out.down.textContent = rub(down);
      out.pct.textContent = st.pct + '%';
      out.term.textContent = st.term + ' ' + (st.term === 25 || st.term === 20 || st.term === 30 ? 'лет' : 'лет');
      var notes = [];
      if (st.conds.mat) notes.push('+ маткапитал ' + mln(MATCAP).replace(' млн', ' млн'));
      if (st.trade) notes.push('+ трейд-ин ~' + mln(price * TRADE));
      out.note.textContent = notes.join(' · ');
      out.prog.textContent = p.name + ' · ' + String(cur.rate).replace('.', ',') + '%';
      out.bank.textContent = '· ' + BANKS[sel];
      animatePay(Math.round(cur.pay / 100) * 100);
      var downAll = down + extra;
      out.barDown.style.flexGrow = Math.max(.04, downAll / price);
      out.barLoan.style.flexGrow = Math.max(.04, loan / price);
      out.downM.textContent = mln(downAll);
      out.loanM.textContent = mln(loan);
      out.loan.textContent = rub(loan);
      out.overLbl.textContent = 'Переплата за ' + st.term + ' лет';
      out.over.textContent = rub(Math.round(Math.max(0, cur.pay * st.term * 12 - loan) / 10000) * 10000);

      // карточки банков: порядок по выгоде, «Выгоднее всего» — у лучшей, рамка — у выбранной
      var grid = bankEls[0].parentNode;
      list.forEach(function (x, i) {
        var el = grid.querySelector('[data-bank="' + x.k + '"]');
        el.style.order = i;
        el.querySelector('.mg-bank__rate').textContent = 'ставка ' + String(x.rate).replace('.', ',') + '%';
        el.querySelector('.mg-bank__pay b').textContent = rub(Math.round(x.pay / 100) * 100);
        el.classList.toggle('is-best', x.k === best);
        el.classList.toggle('is-on', x.k === sel);
        el.setAttribute('aria-pressed', x.k === sel ? 'true' : 'false');
      });
    }

    inPrice.addEventListener('input', function () { st.price = +inPrice.value; fill(inPrice); calc(); });
    inPct.addEventListener('input', function () { st.pct = +inPct.value; fill(inPct); calc(); });
    $$('[data-term]', mg).forEach(function (b) {
      b.addEventListener('click', function () {
        st.term = +b.getAttribute('data-term');
        $$('[data-term]', mg).forEach(function (x) { x.setAttribute('aria-checked', x === b ? 'true' : 'false'); });
        calc();
      });
    });
    $$('[data-cond]', mg).forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-cond'), on = b.getAttribute('aria-pressed') !== 'true';
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        st.conds[k] = on;
        st.bank = null;                       // условия поменялись — снова показываем самый выгодный банк
        calc();
      });
    });
    $('[data-toggle="trade"]', mg).addEventListener('click', function () {
      st.trade = !st.trade; this.setAttribute('aria-pressed', st.trade ? 'true' : 'false'); calc();
    });
    bankEls.forEach(function (b) { b.addEventListener('click', function () { st.bank = b.getAttribute('data-bank'); calc(); }); });
    fill(inPrice); fill(inPct); calc();
  }

  /* ======================================================================
     09 · Фото у пункта «что входит»: едет к строке под курсором
     ====================================================================== */
  var best = $('[data-best]');
  if (best && fineHover) {
    var flo = $('.bs-float', best), imgs = $$('img', flo), rows = $$('.bs-row', best), curRow = null, mx = 0;
    var ROT = [12.26, -7, 9, -10, 6, -5];
    function moveTo(row) {
      var bt = best.getBoundingClientRect(), rt = row.getBoundingClientRect();
      var y = rt.top - bt.top + rt.height / 2 - flo.offsetHeight / 2;
      flo.style.setProperty('--fy', y + 'px');
      var i = rows.indexOf(row);
      flo.style.setProperty('--fr', ROT[i % ROT.length] + 'deg');
      var k = row.getAttribute('data-i');
      imgs.forEach(function (im) { im.classList.toggle('is-on', im.getAttribute('data-i') === k); });
      rows.forEach(function (r) { r.classList.toggle('is-on', r === row); });
    }
    rows.forEach(function (row) {
      row.addEventListener('mouseenter', function () { curRow = row; best.classList.add('is-hover'); moveTo(row); });
      row.addEventListener('focus', function () { curRow = row; best.classList.add('is-hover'); moveTo(row); });
      row.addEventListener('blur', function () { best.classList.remove('is-hover'); rows.forEach(function (r) { r.classList.remove('is-on'); }); });
    });
    best.addEventListener('mousemove', function (e) {
      // лёгкий сдвиг за курсором по горизонтали — фото «тянется» к руке
      var bt = best.getBoundingClientRect(), left = flo.offsetLeft + flo.offsetWidth / 2;
      mx = Math.max(-140, Math.min(260, (e.clientX - bt.left - left) * 0.18));
      flo.style.setProperty('--fx', mx.toFixed(1) + 'px');
    });
    best.addEventListener('mouseleave', function () { best.classList.remove('is-hover'); rows.forEach(function (r) { r.classList.remove('is-on'); }); curRow = null; });
  }

  /* ======================================================================
     10 · Сданные дома: клик/наведение по дому — меняется главное фото
     ====================================================================== */
  var built = $('[data-built]');
  if (built) {
    var HOUSES = [
      { img: 'assets/img/v2/house-severny.webp', name: 'Квартал Северный', meta: '218 квартир · Мытищи · сдан в 2021', year: '2021', badge: 'Первый дом' },
      { img: 'assets/img/v2/house-yaroslavskaya.webp', name: 'Дом на Ярославской', meta: '164 квартиры · Москва · сдан в 2022', year: '2022', badge: 'Сдан в срок' },
      { img: 'assets/img/v2/house-parkovy.webp', name: 'Парковый квартал', meta: '310 квартир · Королёв · сдан в 2023', year: '2023', badge: 'Сдан в срок' },
      { img: 'assets/img/v2/house-tihiy.webp', name: 'Клубный дом Тихий', meta: '96 квартир · сдан в 2025 · на 2 месяца раньше срока', year: '2025', badge: 'Последний сданный' }
    ];
    var main = $('.bt-main', built), mainImg = $('[data-main]', built), items = $$('.bt-item', built), curK = 3, swapT = 0;
    function show(k) {
      if (k === curK) return;
      curK = k;
      var h = HOUSES[k];
      items.forEach(function (it) { it.classList.toggle('is-on', +it.getAttribute('data-k') === k); });
      main.classList.add('is-swap');
      var next = new Image(); next.decoding = 'async'; next.src = h.img;
      clearTimeout(swapT);
      swapT = setTimeout(function () {
        var nimg = mainImg.cloneNode(); nimg.src = h.img; nimg.alt = h.name; nimg.classList.add('is-out');
        mainImg.parentNode.insertBefore(nimg, mainImg.nextSibling);
        var old = mainImg; mainImg = nimg;
        requestAnimationFrame(function () { requestAnimationFrame(function () { nimg.classList.remove('is-out'); old.classList.add('is-out'); }); });
        setTimeout(function () { old.remove(); }, 700);
        $('[data-m="name"]', main).textContent = h.name;
        $('[data-m="meta"]', main).textContent = h.meta;
        $('[data-m="year"]', main).textContent = h.year;
        $('[data-m="count"]', main).textContent = '0' + (k + 1) + ' / 04';
        $('[data-m="badge"]', main).textContent = h.badge;
        main.classList.remove('is-swap');
      }, 180);
    }
    items.forEach(function (it) {
      var k = +it.getAttribute('data-k');
      it.addEventListener('click', function () { show(k); });
      if (fineHover) it.addEventListener('mouseenter', function () { show(k); });
    });
  }

  /* ---------- счётчики «788 · 4 · 2» ---------- */
  $$('[data-countup]').forEach(function (el) {
    var to = +el.getAttribute('data-countup'), done = false;
    el.style.minWidth = el.offsetWidth ? el.offsetWidth + 'px' : '';
    if (reduce) return;
    el.textContent = '0';
    // в ленте событий карточки уезжают вбок за экран — запускаем по появлению всего блока, а не каждой карточки
    var trigger = el.closest('.lf-track') ? el.closest('section') : el;
    watch(trigger, function (v) {
      if (!v || done) return; done = true;
      var t0 = performance.now() + 450;
      (function step(t) {
        var k = Math.max(0, Math.min(1, (t - t0) / 1400)), e = 1 - Math.pow(1 - k, 4);
        el.textContent = fmt(to * e);
        if (k < 1) requestAnimationFrame(step);
      })(performance.now());
    }, '-15% 0px');
  });

  /* ---------- даты стройки — от сегодняшнего дня, чтобы ничего не спорило ---------- */
  (function () {
    var M = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
    var d = new Date(), y = new Date(d.getTime() - 864e5);
    $$('[data-today]').forEach(function (el) { el.textContent = 'на ' + d.getDate() + ' ' + M[d.getMonth()]; });
    $$('[data-fresh]').forEach(function (el) { el.textContent = 'обновлено ' + y.getDate() + ' ' + M[y.getMonth()]; });
  })();

  /* ---------- «Лучшее»: без мыши (телефон, планшет) фото у пункта листаются при прокрутке ---------- */
  var bestT = $('[data-best]');
  if (bestT && !fineHover && 'IntersectionObserver' in window) {
    var fl = $('.bs-float', bestT), fimgs = $$('img', fl), frows = $$('.bs-row', bestT);
    var io2 = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var row = e.target, k = row.getAttribute('data-i');
        bestT.classList.add('is-hover');
        frows.forEach(function (r) { r.classList.toggle('is-on', r === row); });
        fimgs.forEach(function (im) { im.classList.toggle('is-on', im.getAttribute('data-i') === k); });
        fl.style.setProperty('--fy', (row.offsetTop + row.offsetHeight / 2 - fl.offsetHeight / 2) + 'px');
        fl.style.setProperty('--fr', (frows.indexOf(row) % 2 ? -6 : 8) + 'deg');
      });
    }, { rootMargin: '-45% 0px -45% 0px' });
    frows.forEach(function (r) { io2.observe(r); });
  }

  /* ======================================================================
     11 · Камера: часы идут, камеры переключаются
     ====================================================================== */
  var cam = $('[data-cam]');
  if (cam) {
    var clock = $('[data-clock]', cam), clockT = 0;
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function tickClock() {
      var d = new Date();
      clock.textContent = pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + '.' + d.getFullYear() + '  ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
    }
    watch(cam, function (v) { clearInterval(clockT); if (v) { tickClock(); clockT = setInterval(tickClock, 1000); } });
    var VIEWS = {
      '2': { z: 1, ox: '50%', oy: '50%', label: 'Камера 02 · Корпус 1 · Вид с севера', name: 'Корпус 1', meta: 'монолит · 11 из 17 этажей', archive: false },
      '1': { z: 1.55, ox: '72%', oy: '42%', label: 'Камера 01 · Корпус 2 · Вид с юга', name: 'Корпус 2', meta: 'монолит · 6 из 17 этажей', archive: false },
      'archive': { z: 1.25, ox: '80%', oy: '75%', label: 'Архив · 5 ноября · Корпус 3', name: 'Корпус 3', meta: 'котлован · фундаментная плита', archive: true }
    };
    $$('[data-view]', cam).forEach(function (b) {
      b.addEventListener('click', function () {
        var v = VIEWS[b.getAttribute('data-view')];
        $$('[data-view]', cam).forEach(function (x) { x.classList.toggle('is-on', x === b); });
        cam.style.setProperty('--z', v.z); cam.style.setProperty('--ox', v.ox); cam.style.setProperty('--oy', v.oy);
        $('[data-cam-img]', cam).style.setProperty('--z', v.z);
        $('[data-cam-img]', cam).style.setProperty('--ox', v.ox);
        $('[data-cam-img]', cam).style.setProperty('--oy', v.oy);
        cam.classList.toggle('is-archive', v.archive);
        $('[data-cam-label]', cam).textContent = v.label;
        $('[data-cam-name]', cam).textContent = v.name;
        $('[data-cam-meta]', cam).textContent = v.meta;
        $('.cs-live', cam).style.visibility = v.archive ? 'hidden' : '';
      });
    });
  }
})();
