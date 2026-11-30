/* ==========================================================================
   Запасной вариант для старых браузеров (Safari 11.1–15.3 и подобных).
   Включается ТОЛЬКО если браузер не понимает clamp(), round() или svh/lvh/dvh —
   современные браузеры выходят из скрипта на первой строке.

   Что делает: берёт стили сайта и переписывает на то, что старый Safari понимает:
     clamp(a, b, c)          → max(a, min(b, c))      (min/max есть с Safari 11.1)
     round(nearest, X, 1px)  → X
     100svh / lvh / dvh      → 100vh
     :where(.v2) …           → … (без обёртки; общий сброс у сайта и так есть)
   Пути url(../…) правятся, потому что стиль переезжает из css/ в саму страницу.
   ========================================================================== */
(function () {
  'use strict';
  var S = window.CSS && CSS.supports;
  if (!S) return;
  var needClamp = !CSS.supports('width', 'clamp(1px, 2px, 3px)');
  var needRound = !CSS.supports('width', 'round(nearest, 1px, 1px)');
  var needSvh = !CSS.supports('height', '1svh');
  var needWhere = !CSS.supports('selector(:where(a))');
  if (!needClamp && !needSvh && !needWhere) return;     // round() у сайта уже со своим запасным вариантом
  document.documentElement.classList.add('legacy-css');

  // разбор функции с вложенными скобками: name( … ) → [аргументы]
  function rewriteFn(css, name, map) {
    var out = '', i = 0, key = name + '(';
    while (true) {
      var at = css.indexOf(key, i);
      if (at < 0) { out += css.slice(i); break; }
      var prev = css.charAt(at - 1);
      if (/[\w-]/.test(prev)) { out += css.slice(i, at + key.length); i = at + key.length; continue; }
      out += css.slice(i, at);
      var depth = 1, j = at + key.length, args = [], start = j;
      for (; j < css.length && depth; j++) {
        var c = css.charAt(j);
        if (c === '(') depth++;
        else if (c === ')') { depth--; if (!depth) break; }
        else if (c === ',' && depth === 1) { args.push(css.slice(start, j)); start = j + 1; }
      }
      args.push(css.slice(start, j));
      args = args.map(function (a) { return rewriteAll(a.trim()); });
      out += map(args);
      i = j + 1;
    }
    return out;
  }
  function rewriteAll(css) {
    if (needRound) css = rewriteFn(css, 'round', function (a) { return a.length === 3 ? a[1] : a.length === 2 ? a[0] : 'round(' + a.join(', ') + ')'; });
    if (needClamp) css = rewriteFn(css, 'clamp', function (a) { return 'max(' + a[0] + ', min(' + a[1] + ', ' + a[2] + '))'; });
    return css;
  }
  function transform(css) {
    css = rewriteAll(css);
    if (needSvh) css = css.replace(/(\d)(svh|lvh|dvh)\b/g, '$1vh').replace(/(\d)(svw|lvw|dvw)\b/g, '$1vw');
    if (needWhere) css = css.replace(/:where\(\.v2\)\s*/g, '').replace(/:where\(([^)]*)\)/g, '$1');
    css = css.replace(/url\((['"]?)\.\.\//g, 'url($1');
    return css;
  }

  function run() {
    var links = [].slice.call(document.querySelectorAll('link[rel="stylesheet"]')).filter(function (l) {
      return l.href.indexOf(location.origin) === 0 && /\/css\//.test(l.href);
    });
    links.forEach(function (l) {
      var x = new XMLHttpRequest();
      x.open('GET', l.href, true);
      x.onload = function () {
        if (x.status < 200 || x.status >= 300) return;
        var st = document.createElement('style');
        st.setAttribute('data-legacy-from', l.getAttribute('href'));
        if (l.media) st.media = l.media;
        st.textContent = transform(x.responseText);
        l.parentNode.insertBefore(st, l.nextSibling);
        l.disabled = true;
      };
      x.send();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})();
