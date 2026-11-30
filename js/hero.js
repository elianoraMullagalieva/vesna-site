/*
 * Первый экран «Весна»
 * 1. Стирание букв там, где они заходят за дом (маска по силуэту башни).
 * 2. Прогресс скролла секции → исчезновение текстов и проигрывание видео скроллом.
 * 3. Видео: на старте виден точный кадр из макета (картинка). Если кадр видео 16:9 закрывает
 *    экран в той же композиции — видео встаёт ровно поверх картинки. Если нет (телефон,
 *    планшет в вертикали) — картинка при скролле «наезжает» до кадра видео и передаёт ему эстафету.
 *
 * Отладка: ?debug — контур силуэта, ?scroll=0.2 — прокрутить секцию на долю длины.
 */
(function () {
  'use strict';

  var hero = document.querySelector('[data-hero]');
  if (!hero) return;

  var root = document.documentElement;
  var stage = hero.querySelector('.hero__stage');
  var bg = hero.querySelector('.hero__bg');
  var media = hero.querySelector('[data-hero-media]');
  var heading = hero.querySelector('.hero__heading');
  var title = hero.querySelector('[data-hero-title]');
  var video = hero.querySelector('canvas[data-sets]');   // кадры ролика рисуются сюда
  var debug = new URLSearchParams(location.search).has('debug');

  /*
   * Силуэт главной башни (верх перил и парапета) в пикселях картинки «Итог дом 4к» (6016 по ширине).
   * Найден по контрасту с небом и упрощён до точности ~1.5 px.
   * На старте под буквами всегда эта картинка (ПК — её чёткий верх, мобилка — с дорисованным небом).
   */
  var SILHOUETTE = {
    width: 6016,
    STILL: [[2040,7600],[2040,1750.0],[2051,1741.0],[2052,1724.0],[2056,1719.0],[2123,1668.0],[2124,1609.0],[2128,1605.0],[2408,1394.0],[2428,1375.0],[2478,1335.0],[2648,1207.0],[2758,1118.0],[2911,1000.0],[2931,983.0],[2932,958.0],[2985,916.0],[3005,897.0],[3024,897.0],[3025,905.0],[3027,904.0],[3070,863.0],[3084,863.0],[3100,867.0],[3290,921.0],[3313,927.0],[3323,927.0],[3325,930.0],[3435,959.0],[3490,920.0],[3504,920.0],[3624,949.0],[3644,956.0],[3645,1015.0],[3647,1016.0],[3819,1062.0],[4084,1138.0],[4086,1142.0],[4087,1256.0],[4180,1286.0],[4182,1780.0],[4187,1746.0],[4190,1745.0],[4193,1733.0],[4199,1733.0],[4199,7600]],
  };
  var silhouette = SILHOUETTE.STILL;

  /* ---------- Положение заглавных: строка line-height:1 → верх заглавной буквы ---------- */
  var ctx = document.createElement('canvas').getContext('2d');

  // Ширина «Весна» в Helvetica Neue Light (макет), в em. Другие шрифты подгоняем трекингом,
  // чтобы «а» заходила за дом так же, как в макете
  var REF_WORD_EM = 2.761;
  var capEm = 0.7, capOffsetEm = 0.15;   // высота заглавной и её отступ от верха строки, в em
  var TRACK_FIX_MAX = 0.03;

  function measureCapOffset() {
    var cs = getComputedStyle(title);
    ctx.font = cs.fontWeight + ' 100px ' + cs.fontFamily;

    var word = title.textContent.trim();
    var fix = (REF_WORD_EM - ctx.measureText(word).width / 100) / word.length;
    fix = Math.max(-TRACK_FIX_MAX, Math.min(TRACK_FIX_MAX, fix));
    title.style.setProperty('--title-track-fix', fix.toFixed(4) + 'em');

    var m = ctx.measureText('Н');
    if (!m.fontBoundingBoxAscent || !m.actualBoundingBoxAscent) return;
    var ascent = m.fontBoundingBoxAscent / 100;
    var descent = m.fontBoundingBoxDescent / 100;
    var cap = m.actualBoundingBoxAscent / 100;
    var offset = (1 - (ascent + descent)) / 2 + ascent - cap;
    title.style.setProperty('--cap-offset', offset.toFixed(4) + 'em');
    capEm = cap;
    capOffsetEm = offset;
  }

  /* ---------- Маска: буквы растворяются внутри силуэта ----------
     Считается по реальным положениям на экране (с учётом «наезда» и масштаба заголовка),
     поэтому на мобилке «а» плавно выходит из-за крыши, пока дом уезжает в окно. */
  var featherPx = null, lastMaskUrl = '';
  function updateMask() {
    var m = media.getBoundingClientRect();
    var t = title.getBoundingClientRect();
    var W = title.offsetWidth, H = title.offsetHeight;
    var s = t.width / W || 1;                       // масштаб заголовка на мобильной сцене
    var k = m.width / SILHOUETTE.width;
    var toLocal = function (x, y) { return [(x - t.left) / s, (y - t.top) / s]; };

    var pts = silhouette.map(function (p) { return toLocal(m.left + p[0] * k, m.top + p[1] * k); });

    // Видимая часть фона: на мобилке он обрезается до окна
    var b = bg.getBoundingClientRect();
    var c = clipNow || [0, 0, 0, 0];
    var v0 = toLocal(b.left + c[3], b.top + c[0]), v1 = toLocal(b.right - c[1], b.bottom - c[2]);

    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    pts.forEach(function (p) {
      minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
      minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]);
    });
    minX = Math.max(minX, v0[0]); maxX = Math.min(maxX, v1[0]);
    minY = Math.max(minY, v0[1]); maxY = Math.min(maxY, v1[1]);

    // Край среза: чётко по контуру, лишь сглаживание на 0.7 px экрана
    if (featherPx == null) featherPx = parseFloat(getComputedStyle(title).getPropertyValue('--cut-feather')) || 0.7;   // читаем один раз
    var feather = featherPx / s;

    if (maxX < 0 || minX > W || maxY < 0 || minY > H || minX >= maxX || minY >= maxY) {
      if (lastMaskUrl !== 'none') { lastMaskUrl = 'none'; title.style.webkitMaskImage = title.style.maskImage = 'none'; }
    } else {
      // Маска без размытия: край и так сглаживается браузером (0.7 px), а фильтр размытия
      // заставлял пересчитывать картинку маски на каждом кадре прокрутки — главный источник лагов
      var poly = pts.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('L');
      var svg =
        '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '">' +
        '<defs><clipPath id="v"><rect x="' + v0[0].toFixed(1) + '" y="' + v0[1].toFixed(1) + '" width="' + (v1[0] - v0[0]).toFixed(1) + '" height="' + (v1[1] - v0[1]).toFixed(1) + '"/></clipPath>' +
        '<mask id="m"><rect width="' + W + '" height="' + H + '" fill="#fff"/><path clip-path="url(#v)" d="M' + poly + 'Z"/></mask></defs>' +
        '<rect width="' + W + '" height="' + H + '" mask="url(#m)"/></svg>';
      var url = 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';
      if (url !== lastMaskUrl) {
        lastMaskUrl = url;
        title.style.webkitMaskImage = url;
        title.style.maskImage = url;
      }
    }

    if (debug) drawDebug(m, k);
  }

  function drawDebug(m, k) {
    var s = stage.getBoundingClientRect();
    var layer = stage.querySelector('.hero__debug');
    if (!layer) {
      layer = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      layer.setAttribute('class', 'hero__debug');
      layer.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:5;overflow:visible';
      stage.appendChild(layer);
    }
    var pts = silhouette.map(function (p) {
      return (m.left + p[0] * k - s.left).toFixed(1) + ',' + (m.top + p[1] * k - s.top).toFixed(1);
    }).join(' ');
    layer.innerHTML = '<polygon points="' + pts + '" fill="rgba(255,0,120,.12)" stroke="#ff0078" stroke-width="1"/>';
  }

  /* ---------- Ролик: последовательность кадров на canvas (Image Sequence on Scroll) ----------
     Без видеодекодера и перемотки: на каждый шаг скролла рисуется ровно нужный кадр-картинка.
     Кадры грузятся поэтапно: сначала каждый 16-й, потом 8-й, 4-й… — скролл работает сразу,
     плавность догружается. Пока нужного кадра нет, рисуется ближайший загруженный. */
  var PORTRAIT_MQ = '(max-width: 767.98px), (max-width: 1199.98px) and (orientation: portrait)';
  var ZOOM_SPAN = 0.12;          // доля скролла на «наезд» картинки до кадра ролика
  var TEXT_OUT = 0.012;          // к этой доле скролла тексты уже погасли (см. .hero__fade в CSS)
  var FADE_IN = 0.026;           // ПК: с TEXT_OUT до FADE_IN стартовая картинка сменяется роликом; ролик стоит
  var FRAME_RADIUS = 14;         // скругление квадратного окна на мобилке, px            // ПК: за эту долю скролла чёткий стартовый кадр сменяется роликом
  var still = { x: 0, y: 0, w: 1 };
  var zoom = null;               // { z, tx, ty } — куда двигать картинку, чтобы совпасть с роликом
  var videoReady = false;
  var videoSrc = '';
  var videoFrame = null;         // кадр ролика в пикселях исходной картинки: [x, y, w, h]
  var seq = null;                // { path, count, imgs: [], drawn: -1 }
  var ctx2d = video ? video.getContext('2d') : null;

  function pickSource() {
    if (!video) return '';
    return matchMedia(PORTRAIT_MQ).matches ? 'portrait' : 'desktop';
  }

  // Вариант кадров: ?frames=short | upscale (по умолчанию — data-default)
  var variant = new URLSearchParams(location.search).get('frames');

  function prepareVideo() {
    var mode = pickSource();
    var d = video.dataset;
    var sets = JSON.parse(d.sets);
    var name = sets[variant] ? variant : d.default;
    var key = mode + ':' + name;
    if (!mode || key === videoSrc) return false;
    videoSrc = key;
    videoReady = false;
    video.classList.remove('is-ready');
    var set = sets[name];
    var base = d.frame.split(' ').map(Number);                       // весь кадр на картинке
    videoFrame = (mode === 'portrait' ? d.framePortrait : d.frame).split(' ').map(Number);  // что показываем
    var imgW = set.size[0], imgH = set.size[1];
    var cw = Math.round(videoFrame[2] / base[2] * imgW), ch = Math.round(videoFrame[3] / base[3] * imgH);
    seq = { path: set.path, count: set.count, start: set.start || 0, imgs: [], drawn: -1,
            timeline: buildTimeline(set.count, set.fast || []),
            keys: set.keys || [], keyPath: set.keyPath, keyImgs: {}, keyBmps: {}, bmps: {}, pend: {},
            m: frameMatrix(set.affine, base, videoFrame, imgW, imgH, cw, ch) };
    video.width = cw;
    video.height = ch;
    ctx2d.imageSmoothingEnabled = true;
    ctx2d.imageSmoothingQuality = 'medium';   // масштаб кадра ~1:1 — 'high' только тратит время на каждый кадр
    layoutVideo();
    return true;
  }

  /*
   * Кадры ролика чуть отличаются от стартовой картинки (сжаты по высоте ~5%, сдвинуты).
   * affine — замер «картинка → кадр»: u = a0·s + a1·t + a2, v = b0·s + b1·t + b2,
   * где (s, t) — точка картинки в масштабе кадра. Рисуем кадр обратным преобразованием —
   * первый кадр ложится на картинку с точностью ~2 px, переход бесшовный.
   */
  function frameMatrix(af, base, fr, imgW, imgH, cw, ch) {
    var a0 = af[0], a1 = af[1], a2 = af[2], b0 = af[3], b1 = af[4], b2 = af[5];
    var det = a0 * b1 - a1 * b0;
    var i0 = b1 / det, i1 = -a1 / det, i2 = (a1 * b2 - b1 * a2) / det;
    var j0 = -b0 / det, j1 = a0 / det, j2 = (b0 * a2 - a0 * b2) / det;
    var kx = base[2] / imgW, ky = base[3] / imgH;   // кадр → пиксели картинки
    var sx = cw / fr[2], sy = ch / fr[3];           // пиксели картинки → canvas
    return [sx * kx * i0, sy * ky * j0, sx * kx * i1, sy * ky * j1,
            sx * kx * i2 + sx * (base[0] - fr[0]), sy * ky * j2 + sy * (base[1] - fr[1])];
  }

  /*
   * Темп листания: на спуске/подъёме камеры кадры идут на FAST быстрее, на остальных — медленнее,
   * общая длина прокрутки та же. timeline[k] — доля скролла, на которой показывается кадр k.
   */
  var FAST = parseFloat(new URLSearchParams(location.search).get('fast')) || 1;   // 1 — ровно, без ускорения; ?fast=1.24 — с ускорением
  function buildTimeline(count, fast) {
    var w = [], i, total = 0;
    for (i = 0; i < count - 1; i++) {
      var inFast = fast.some(function (r) { return i >= r[0] && i < r[1]; });
      w.push(inFast ? 1 / FAST : 1);
      total += w[i];
    }
    var t = [0];
    for (i = 0; i < w.length; i++) t.push(t[i] + w[i] / total);
    return t;
  }

  // Доля скролла 0…1 → дробный номер кадра
  function frameAt(u) {
    var t = seq.timeline, lo = 0, hi = t.length - 1;
    if (u <= 0) return 0;
    if (u >= 1) return hi;
    while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (t[mid] <= u) lo = mid; else hi = mid; }
    return lo + (u - t[lo]) / (t[hi] - t[lo]);
  }

  function frameUrl(i) {
    return seq.path.replace(/#+/, function (h) { return String(i + seq.start).padStart(h.length, '0'); });
  }

  // Порядок загрузки: 0, 16, 32… затем 8, 24… затем 4, 12… — грубо по всей длине, потом точнее
  function loadVideo() {
    if (!seq) return;
    var s0 = seq, order = [], seen = {};
    for (var step = 16; step >= 1; step /= 2) {
      for (var i = 0; i < s0.count; i += step) if (!seen[i]) { seen[i] = 1; order.push(i); }
    }
    if (!seen[s0.count - 1]) order.splice(1, 0, s0.count - 1);
    var next = 0, active = 0, MAX = 6;
    // Чёткие ключевые картинки — сразу после первого грубого прохода по кадрам
    var keysQueued = false;
    function loadKeys() {
      if (keysQueued) return;
      keysQueued = true;
      s0.keys.forEach(function (k) {
        var img = new Image();
        img.decoding = 'async';
        img.onload = function () {
          s0.keyImgs[k] = img;
          if (window.createImageBitmap) fetch(img.src).then(function (r) { return r.blob(); }).then(function (bl) { return createImageBitmap(bl); }).then(function (b) { s0.keyBmps[k] = b; requestTick(); }, function () {});
          requestTick();
        };
        img.src = s0.keyPath.replace(/#+/, function (h) { return String(k + s0.start).padStart(h.length, '0'); });
      });
    }
    function pump() {
      if (next > Math.ceil(s0.count / 16)) loadKeys();
      while (active < MAX && next < order.length && seq === s0) {
        (function (i) {
          var img = new Image();
          img.decoding = 'async';
          active++;
          img.onload = function () {
            active--;
            s0.imgs[i] = img;
            if (i === 0 && seq === s0) { videoReady = true; video.classList.add('is-ready'); }
            if (i < 30 && seq === s0 && canBmp) { wantQueue.push(i); pumpBitmaps(); }
            requestTick();
            pump();
          };
          img.onerror = function () { active--; pump(); };
          img.src = frameUrl(i);
        })(order[next++]);
      }
    }
    pump();
  }

  // Ближайший загруженный кадр к нужному
  function nearestFrame(i) {
    var imgs = seq.imgs;
    if (imgs[i]) return i;
    for (var d = 1; d < seq.count; d++) {
      if (imgs[i - d]) return i - d;
      if (imgs[i + d]) return i + d;
    }
    return -1;
  }

  /*
   * Кадры 2560×1440: если рисовать прямо из <img>, браузер раскодирует JPEG в момент прокрутки
   * в основном потоке — отсюда лаги. Поэтому кадры вокруг текущего места заранее раскодируются
   * в фоне (createImageBitmap) и держатся готовыми; дальние освобождаются, чтобы не съедать память.
   */
  var BMP_AHEAD = 26, BMP_BEHIND = 8, BMP_KEEP = 40, BMP_INFLIGHT = 4;
  /*
   * Раскодирование — в отдельном потоке (Web Worker). createImageBitmap(<img>) в Chrome
   * раскодирует JPEG в основном потоке и блокирует прокрутку (замер: 2,7 с за проход ролика).
   * Воркер берёт кадр из кэша браузера (fetch), раскодирует его у себя и передаёт готовую
   * картинку без копирования. Основной поток только рисует.
   */
  var worker = null;
  try {
    if (window.Worker && window.createImageBitmap && window.Blob) {
      var src = 'self.onmessage=function(e){var d=e.data;fetch(d.url).then(function(r){return r.blob()}).then(function(b){return createImageBitmap(b)}).then(function(bm){self.postMessage({k:d.k,id:d.id,bmp:bm},[bm])},function(){self.postMessage({k:d.k,id:d.id,err:1})})}';
      worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
    }
  } catch (err) { worker = null; }
  var canBmp = !!worker;
  var inflight = 0, wantQueue = [], seqId = 0;
  if (worker) worker.onmessage = function (e) {
    var d = e.data;
    inflight--;
    var s0 = seq;
    if (!s0 || d.id !== s0.id) { if (d.bmp && d.bmp.close) d.bmp.close(); pumpBitmaps(); return; }
    delete s0.pend[d.k];
    if (d.err || !d.bmp) { pumpBitmaps(); return; }
    s0.bmps[d.k] = d.bmp;
    var ks = Object.keys(s0.bmps).map(Number);
    if (ks.length > BMP_KEEP) {
      var c = Math.round(videoCurrent);
      ks.sort(function (x, y) { return Math.abs(y - c) - Math.abs(x - c); });
      ks.slice(0, ks.length - BMP_KEEP).forEach(function (x) { if (x === s0.drawnIdx) return; if (s0.bmps[x].close) s0.bmps[x].close(); delete s0.bmps[x]; });
    }
    pumpBitmaps();
    requestTick();
  };
  function makeBitmap(s0, k) {
    if (!worker || s0.bmps[k] || s0.pend[k]) return;
    if (!s0.id) s0.id = ++seqId;
    s0.pend[k] = 1;
    inflight++;
    worker.postMessage({ k: k, id: s0.id, url: new URL(frameUrl(k), location.href).href });
  }
  function pumpBitmaps() {
    while (inflight < BMP_INFLIGHT && wantQueue.length) { var k = wantQueue.shift(); makeBitmap(seq, k); }
  }
  function prefetchBitmaps(center, dir) {
    if (!canBmp || !seq) return;
    var s0 = seq, q = [];
    for (var d = 0; d <= BMP_AHEAD; d++) {
      var f = center + d * (dir < 0 ? -1 : 1), bk = center - d * (dir < 0 ? -1 : 1);
      if (f >= 0 && f < s0.count) q.push(f);
      if (d <= BMP_BEHIND && d > 0 && bk >= 0 && bk < s0.count) q.push(bk);
    }
    wantQueue = q.filter(function (k) { return !s0.bmps[k] && !s0.pend[k]; });
    pumpBitmaps();
  }
  function nearestBitmap(i, range) {
    if (!canBmp) return -1;
    if (seq.bmps[i]) return i;
    for (var d = 1; d <= range; d++) {
      if (seq.bmps[i - d]) return i - d;
      if (seq.bmps[i + d]) return i + d;
    }
    return -1;
  }

  function drawFrame(i) {
    // Во время прокрутки рисуем ТОЛЬКО заранее раскодированные кадры: раскодирование JPEG 2560×1440
    // в момент отрисовки занимает 30–80 мс и даёт рывки. Если нужного кадра ещё нет — остаётся
    // ближайший готовый (на глаз незаметно), а нужный подтянется следующим кадром.
    var b = nearestBitmap(i, 40);
    if (b < 0 && canBmp && seq.drawn >= 0) return;      // готовых нет — держим текущий кадр, без рывка
    var j = b >= 0 ? b : nearestFrame(i);              // самый первый кадр, пока ничего не готово
    var src = b >= 0 ? seq.bmps[b] : seq.imgs[j];
    var a = keyFrame === j ? Math.round(keyAlpha * 100) / 100 : 0;
    if (j < 0 || (j === seq.drawn && a === seq.drawnAlpha && src === seq.drawnSrc)) return;
    var m = seq.m;
    ctx2d.setTransform(1, 0, 0, 1, 0, 0);
    ctx2d.clearRect(0, 0, video.width, video.height);
    ctx2d.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
    ctx2d.globalAlpha = 1;
    ctx2d.drawImage(src, 0, 0);
    var key = seq.keyBmps[j] || seq.keyImgs[j];
    if (a > 0 && key) {
      ctx2d.globalAlpha = a;
      ctx2d.drawImage(key, 0, 0);
      ctx2d.globalAlpha = 1;
    }
    seq.drawn = j;
    seq.drawnIdx = b;
    seq.drawnAlpha = a;
    seq.drawnSrc = src;
    // кадр ещё не тот, что нужен, — дорисуем, когда он раскодируется
    if (b >= 0 && b !== i) requestTick();
  }

  // Финальное чёткое фото поверх последнего кадра (keyFrame) и его прозрачность
  var keyFrame = -1, keyAlpha = 0;

  function layoutVideo() {
    if (!video || !videoFrame) return;
    var W = bg.clientWidth, H = bg.clientHeight;
    still = { x: media.offsetLeft, y: media.offsetTop, w: media.offsetWidth };
    var k = still.w / SILHOUETTE.width;
    // Где окажется видео, если совместить его с картинкой
    var A = { x: still.x + videoFrame[0] * k, y: still.y + videoFrame[1] * k, w: videoFrame[2] * k, h: videoFrame[3] * k };
    var covers = A.x <= 0.5 && A.y <= 0.5 && A.x + A.w >= W - 0.5 && A.y + A.h >= H - 0.5;
    var R = A;
    zoom = null;
    scene = null;
    if (videoSrc.indexOf('portrait') === 0) {
      scene = layoutScene(W);
      R = scene.sq;
    } else if (!covers) {
      var c0 = Math.max(W / A.w, H / A.h);
      R = { w: A.w * c0, h: A.h * c0 };
      R.x = (W - R.w) / 2;
      R.y = (H - R.h) / 2;
    }
    if (R !== A) {
      var c = R.w / A.w;
      zoom = { z: c, tx: R.x - still.x - c * (A.x - still.x), ty: R.y - still.y - c * (A.y - still.y),
               clip: videoSrc.indexOf('portrait') === 0 ? [R.y, W - R.x - R.w, H - R.y - R.h, R.x] : null };
    }
    video.style.left = R.x + 'px';
    video.style.top = R.y + 'px';
    video.style.width = R.w + 'px';
    video.style.height = R.h + 'px';
    // На старте под буквами всегда чёткая картинка — режем по её контуру
    silhouette = SILHOUETTE.STILL;
    lastE = -1;                    // после пересчёта — заново применить сцену и маску
  }

  /*
   * Мобильная сцена: экран сжимается в квадратное окно, тексты перестраиваются вокруг него.
   *  — «Весна» уменьшается (TITLE_SCALE) и садится над окном, подзаголовок едет вместе с ней;
   *  — подпись «Три дома…» гаснет, кнопка и цены опускаются на её место и остаются внизу;
   *  — логотип, меню и плашка ВДНХ остаются на своих местах.
   */
  var TITLE_SCALE = 0.86;
  var TITLE_OVERLAP = 0.3;       // «Весна» заходит на окно на эту долю высоты букв
  var STORY_GAP = 12;            // от окна до полосок прогресса, px
  var scene = null;
  var clipNow = null;            // текущая обрезка фона [top, right, bottom, left], px

  function gutPx() { return Math.min(48, Math.round(bg.clientWidth * 24 / 390)); }

  function layoutScene(W) {
    var cta = hero.querySelector('.hero__cta');
    var note = hero.querySelector('.hero__note');
    var menu = document.querySelector('.menu-btn');
    // Замеряем положения в покое — без transform сцены
    applyScene(0, true);
    var st = stage.getBoundingClientRect();
    var fs = parseFloat(getComputedStyle(title).fontSize);
    var capTop = title.getBoundingClientRect().top - st.top + (0.12 + capOffsetEm) * fs;
    var capH = capEm * fs * TITLE_SCALE;
    var termsH = hero.querySelector('.hero__terms').offsetHeight;

    // сверху: шапка → подзаголовок → видимая часть «Весна»; дальше буквы заходят на окно
    var topMin = menu.getBoundingClientRect().bottom - st.top + 16 + termsH + 0.1 * fs + capH * (1 - TITLE_OVERLAP);
    var shift = note.offsetHeight + parseFloat(getComputedStyle(note).marginTop);
    // цены гаснут — кнопка опускается и на их место: внизу без пустоты, окну больше места
    var prices = hero.querySelector('.hero__prices');
    var ctaShift = shift + (prices ? prices.offsetHeight + parseFloat(getComputedStyle(prices).marginTop) : 0);
    var ctaTop = cta.getBoundingClientRect().top - st.top + parseFloat(getComputedStyle(cta).paddingTop) + ctaShift;
    var info = story ? STORY_GAP + story.offsetHeight : 0;       // инфоблок под окном
    var avail = ctaTop - 14 - topMin - info;
    // Окно — карточка с полями по краям экрана и скруглением: вокруг остаётся небо, а не чёрная пустота
    // пропорции окна = пропорции вырезанного куска кадра (data-frame-portrait), сейчас вертикальные 4:5
    var ar = videoFrame[3] / videoFrame[2];
    var S = Math.max(140, Math.min(W - gutPx() * 2, avail / ar));
    var Hh = S * ar;
    var top = topMin + Math.max(0, (avail - Hh) / 2);

    return {
      sq: { x: (W - S) / 2, y: top, w: S, h: Hh },
      full: S >= W - 1,
      titleDy: top - capH * (1 - TITLE_OVERLAP) - capTop,
      titleOrigin: (0.12 * fs).toFixed(1) + 'px ' + ((0.12 + capOffsetEm) * fs).toFixed(1) + 'px',
      shift: shift,
      ctaShift: ctaShift
    };
  }

  // e — степень перехода 0…1
  function applyScene(e, reset) {
    var on = !!scene && !reset;
    var cta = hero.querySelector('.hero__cta'), prices = hero.querySelector('.hero__prices');
    heading.style.transform = on && e > 0 ? 'translateY(' + (scene.titleDy * e).toFixed(2) + 'px)' : '';
    title.style.transformOrigin = on ? scene.titleOrigin : '';
    title.style.transform = on && e > 0 ? 'scale(' + (1 - (1 - TITLE_SCALE) * e).toFixed(4) + ')' : '';
    var dy = on && e > 0 ? 'translateY(' + (scene.shift * e).toFixed(2) + 'px)' : '';
    cta.style.transform = on && e > 0 ? 'translateY(' + (scene.ctaShift * e).toFixed(2) + 'px)' : '';
    prices.style.transform = dy;
    prices.style.pointerEvents = on && e > 0.3 ? 'none' : '';

    if (!story || reset) return;
    if (!on) { story.style.cssText = ''; stage.style.removeProperty('--e'); return; }
    // Полоски и подпись — по ширине контента (как кнопка и цены), под окном
    var q = scene.sq, gut = gutPx();
    story.style.left = gut + 'px';
    story.style.top = (q.y + q.h + STORY_GAP) + 'px';
    story.style.width = (bg.clientWidth - gut * 2) + 'px';
    story.style.setProperty('--e', e.toFixed(3));
    stage.style.setProperty('--e', e.toFixed(3));
  }

  // Главы «истории»: какая активна и насколько заполнены полоски
  var story = hero.querySelector('.story');
  var chapters = story ? [].slice.call(story.querySelectorAll('.story__caps li')) : [];
  var line = story && story.querySelector('.story__line b');
  var counter = story && story.querySelector('.story__count');
  var chapterAt = chapters.map(function (li) { return parseFloat(li.dataset.at) || 0; });
  var activeChapter = -1;

  function updateStory(f) {          // f — доля ролика 0…1
    if (!chapters.length) return;
    var n = 0;
    for (var i = 0; i < chapterAt.length; i++) if (f >= chapterAt[i] - 1e-6) n = i;
    if (line) line.style.setProperty('--fill', clamp01(f).toFixed(4));
    var pct = Math.round(clamp01(f) * 100) + '%';
    if (counter && counter.textContent !== pct) counter.textContent = pct;
    if (n !== activeChapter) {
      if (chapters[activeChapter]) chapters[activeChapter].classList.remove('is-active');
      chapters[n].classList.add('is-active');
      activeChapter = n;
    }
  }

  function ease(u) { return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; }
  function clamp01(v) { return Math.min(1, Math.max(0, v)); }

  /* ---------- Скролл ---------- */
  var progress = 0;
  var lastE = -1;
  var videoTarget = 0;
  var videoCurrent = 0;
  var ticking = false;
  var visible = true;

  function readProgress() {
    var r = hero.getBoundingClientRect();
    var vh = stage.offsetHeight;
    var travel = hero.offsetHeight - vh;
    var p = travel > 1 ? -r.top / travel : -r.top / vh;
    return clamp01(p);
  }

  var lastPv = '', lastFaded = null, lastEnded = null;
  function frame() {
    ticking = false;
    progress = readProgress();
    // --p на корне: его читают и элементы шапки
    // --p нужен CSS только в первые ~2% прокрутки (тексты гаснут, тень под шапкой проявляется).
    // Дальше значение не меняется — не трогаем корень, иначе браузер пересчитывает стили всей страницы каждый кадр
    var pv = Math.min(progress, 0.02).toFixed(4);
    if (pv !== lastPv) { lastPv = pv; root.style.setProperty('--p', pv); }
    var faded = progress >= TEXT_OUT;
    if (faded !== lastFaded) { lastFaded = faded; root.classList.toggle('is-faded', faded); }
    var ended = progress >= 0.94;   // последний кадр — проявляется манифест «Квартира — это стены…»
    if (ended !== lastEnded) { lastEnded = ended; root.classList.toggle('hero-end', ended); }

    if (!video) return;
    var span = zoom ? ZOOM_SPAN : 0;

    // «Наезд» картинки до кадра видео
    if (zoom) {
      var e = ease(clamp01(progress / span));
      media.style.transform = e > 0
        ? 'translate(' + (zoom.tx * e).toFixed(2) + 'px,' + (zoom.ty * e).toFixed(2) + 'px) scale(' + (1 + (zoom.z - 1) * e).toFixed(5) + ')'
        : '';
      // Мобилка: края кадра «уходят» к квадратному окну
      clipNow = zoom.clip && e > 0 ? zoom.clip.map(function (v) { return v * e; }) : null;
      bg.style.clipPath = clipNow
        ? 'inset(' + clipNow.map(function (v) { return v.toFixed(1) + 'px'; }).join(' ') + ' round ' + ((scene && scene.full ? 0 : FRAME_RADIUS) * e).toFixed(1) + 'px)'
        : '';
      applyScene(e);
      // Пока дом уезжает в окно, «а» выходит из-за крыши: срез пересчитываем каждый кадр
      if (e !== lastE) {
        lastE = e;
        if (e < 0.85) updateMask();
        else if (lastMaskUrl !== 'none') { lastMaskUrl = 'none'; title.style.webkitMaskImage = title.style.maskImage = 'none'; }
      }
      video.style.opacity = videoReady ? clamp01((progress - span * 0.7) / (span * 0.3)).toFixed(3) : 0;
    } else {
      // Ролик совмещён с картинкой: мягко проявляем его за первые ~3% скролла
      media.style.transform = '';
      bg.style.clipPath = '';
      clipNow = null;
      applyScene(0);
      video.style.opacity = videoReady ? clamp01((progress - TEXT_OUT) / (FADE_IN - TEXT_OUT)).toFixed(3) : 0;
    }

    // Проигрывание скроллом: номер кадра по прогрессу, с лёгким сглаживанием
    if (videoReady && seq) {
      // ПК: пока стартовая картинка сменяется роликом, стоим на первом кадре — без двоения
      var hold = zoom ? span : FADE_IN;
      videoTarget = frameAt(clamp01((progress - hold) / (1 - hold)));
      // Финал: на последнем кадре всегда проявляется чёткое фото (последний ключевой кадр)
      var endKey = seq.keys.length ? seq.keys[seq.keys.length - 1] : -1;
      var k = endKey >= 0 && seq.keyImgs[endKey] && seq.imgs[endKey] && videoTarget >= endKey - 0.5 ? endKey : -1;
      if (k >= 0) { keyFrame = k; videoTarget = k; }
      // Проявление — мягко (~0.4 с), уход — быстро, как только скролл двинулся
      var aim = k >= 0 && Math.abs(videoCurrent - k) < 0.5 ? 1 : 0;
      keyAlpha += (aim - keyAlpha) * (aim ? 0.12 : 0.35);
      if (Math.abs(aim - keyAlpha) < 0.01) keyAlpha = aim;
      if (keyAlpha === 0 && k < 0) keyFrame = -1;
      prefetchBitmaps(Math.round(videoTarget), videoTarget >= videoCurrent ? 1 : -1);
      videoCurrent += (videoTarget - videoCurrent) * 0.25;
      if (Math.abs(videoTarget - videoCurrent) < 0.05) videoCurrent = videoTarget;
      drawFrame(Math.round(videoCurrent));
      if (keyAlpha !== aim) requestTick();
      if (scene) updateStory(videoCurrent / (seq.count - 1));
      if (videoCurrent !== videoTarget) requestTick();
    }
  }

  function requestTick() {
    if (ticking || !visible) return;
    ticking = true;
    requestAnimationFrame(frame);
  }

  if (video) {
    if (debug) window.__heroSeq = function () {
      return { drawn: seq && seq.drawn, loaded: seq ? seq.imgs.filter(Boolean).length : 0, count: seq && seq.count, mode: videoSrc, key: keyFrame, alpha: keyAlpha, keys: seq ? Object.keys(seq.keyImgs).length : 0 };
    };
    prepareVideo();
    // Кадры грузим после первого экрана, чтобы не тормозить его
    if (document.readyState === 'complete') loadVideo();
    else window.addEventListener('load', loadVideo);
  }

  // Не считаем ничего, пока секция вне экрана
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible) requestTick();
    }, { rootMargin: '100px' }).observe(hero);
  }

  /* ---------- Пересчёт ---------- */
  function relayout() {
    measureCapOffset();
    if (video && videoSrc) {
      if (prepareVideo()) loadVideo();
      else layoutVideo();
    }
    updateMask();
    requestTick();
  }

  window.addEventListener('scroll', function () { requestTick(); updateHeaderTone(); }, { passive: true });

  /* Шапка над светлыми блоками (data-light) становится тёмной, чтобы читалась */
  var lightBlocks = [].slice.call(document.querySelectorAll('[data-light]'));
  var header = document.querySelector('.site-header');
  function updateHeaderTone() {
    if (!header || !lightBlocks.length) return;
    var line = header.getBoundingClientRect().height * 0.6;
    var on = lightBlocks.some(function (el) { var r = el.getBoundingClientRect(); return r.top <= line && r.bottom > line; });
    root.classList.toggle('header-on-light', on);
  }
  updateHeaderTone();
  window.addEventListener('resize', relayout);
  if ('ResizeObserver' in window) new ResizeObserver(relayout).observe(stage);
  if (document.fonts) {
    document.fonts.ready.then(relayout);
    document.fonts.addEventListener && document.fonts.addEventListener('loadingdone', relayout);
  }

  relayout();

  // Отладка: ?scroll=0.2 — прокрутить секцию на долю её длины
  var debugScroll = parseFloat(new URLSearchParams(location.search).get('scroll'));
  if (!isNaN(debugScroll)) {
    window.addEventListener('load', function () {
      window.scrollTo(0, debugScroll * Math.max(hero.offsetHeight - stage.offsetHeight, stage.offsetHeight));
      frame();
    });
  }
})();
