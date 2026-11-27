/* ==========================================================================
   Прелоадер «Весны» и вход первого экрана.
   Кубик складывается из развёртки (WebGL, по мотивам Metal Unfold — Originkit),
   металл светлый, почти белый, с лёгкой теплотой. Минимум деталей: логотип, кубик,
   счётчик 000 → 100 и тонкая линия. Счётчик идёт по реальной загрузке: шрифты,
   стартовая картинка, первый кадр ролика. Минимум ~1,6 с, максимум ~4,5 с.
   Потом прелоадер уходит шторкой вверх, а первый экран собирается по партитуре.
   ?noloader — пропустить (для разработки).
   ========================================================================== */
(function () {
  'use strict';
  var root = document.documentElement;
  var el = document.querySelector('[data-loader]');
  if (!el) return;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (/[?&]noloader/.test(location.search)) { el.remove(); root.classList.remove('is-loading'); return; }

  var MIN_MS = 1600, MAX_MS = 4500;
  var t0 = performance.now();

  /* ---------------------------------------------------------------- кубик */
  var canvas = el.querySelector('canvas');
  var stopCube = startCube(canvas);

  function startCube(cv) {
    if (!cv || reduce) return function () {};
    var gl = cv.getContext('webgl', { alpha: true, antialias: true, depth: true, premultipliedAlpha: true });
    if (!gl) { cv.remove(); return function () {}; }

    var PANEL = 0.5, THICK = 0.07, CHAMFER = 0.045, PARTS = 6;
    var NET = [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [2, 0, 0]];
    var CYCLE = 2.1;                          // секунд на «развёртка → кубик → развёртка» (быстро, это прелоадер)
    var F_EXPAND = 0.31, F_COLLAPSE = 0.29, F_REST = 0.4, HOLD = 0.34;
    var SPIN = 64 * Math.PI / 180, PITCH = 22 * Math.PI / 180, YAW = Math.PI / 4, FOV = 28 * Math.PI / 180, DIST = 6.4;

    var VERT = [
      'precision highp float;',
      'attribute vec3 aPos; attribute vec3 aNrm; attribute float aPart;',
      'uniform vec4 uQ[6]; uniform vec3 uT[6];',
      'uniform float uSpin, uYaw, uPitch, uDist, uFov, uAspect;',
      'varying vec3 vN; varying vec3 vP;',
      'vec3 qrot(vec4 q, vec3 v){ return v + 2.0*cross(q.xyz, cross(q.xyz, v) + q.w*v); }',
      'vec3 rotY(vec3 p, float a){ float c=cos(a), s=sin(a); return vec3(c*p.x+s*p.z, p.y, -s*p.x+c*p.z); }',
      'vec3 rotX(vec3 p, float a){ float c=cos(a), s=sin(a); return vec3(p.x, c*p.y-s*p.z, s*p.y+c*p.z); }',
      'void main(){',
      '  int pid = int(aPart + 0.5); vec4 q = uQ[0]; vec3 t = uT[0];',
      '  for (int k = 1; k < 6; k++) { if (k == pid) { q = uQ[k]; t = uT[k]; } }',
      '  vec3 pw = rotY(qrot(q, aPos) + t, uSpin);',
      '  vN = rotY(qrot(q, aNrm), uSpin); vP = pw;',
      '  vec3 v = rotX(rotY(pw, -uYaw), uPitch); v.z -= uDist;',
      '  float f = 1.0/tan(uFov*0.5), zn = 0.05, zf = 200.0;',
      '  gl_Position = vec4(v.x*f/uAspect, v.y*f, ((zf+zn)/(zn-zf))*v.z + (2.0*zf*zn)/(zn-zf), -v.z);',
      '}'
    ].join('\n');

    // Окружение — светлая студия с тёплым оттенком: светлое небо, мягкий горизонт, глубокая земля
    var FRAG = [
      'precision highp float;',
      'varying vec3 vN; varying vec3 vP;',
      'uniform vec3 uCamPos; uniform vec3 uBase; uniform float uRough; uniform float uReflect;',
      'const float PI = 3.14159265359;',
      'const vec3 SKY_LOW = vec3(0.62, 0.62, 0.64);',
      'const vec3 SKY_HIGH = vec3(1.00, 0.98, 0.96);',
      'const vec3 GROUND_DEEP = vec3(0.38, 0.37, 0.37);',
      'const vec3 GROUND_NEAR = vec3(0.66, 0.64, 0.62);',
      'const vec3 HORIZON = vec3(0.86, 0.82, 0.78);',
      'const vec3 BOX_A_DIR = vec3(-0.5774, 0.5774, -0.5774);',
      'const vec3 BOX_B_DIR = vec3(0.5774, -0.5774, -0.5774);',
      'const vec3 BOX_C_DIR = vec3(-0.5774, -0.5774, 0.5774);',
      'const vec3 BOX_A = vec3(1.95, 1.92, 1.88);',
      'const vec3 BOX_B = vec3(1.20, 1.16, 1.12);',
      'const vec3 BOX_C = vec3(0.95, 0.94, 0.94);',
      'float lobe(vec3 R, vec3 d, float s){ return pow(max(dot(R, d), 0.0), s); }',
      'vec3 env(vec3 R, float r){',
      '  float t = clamp(R.y*0.5 + 0.5, 0.0, 1.0);',
      '  vec3 ground = mix(GROUND_DEEP, GROUND_NEAR, smoothstep(-0.85, -0.02, R.y));',
      '  vec3 sky = mix(SKY_LOW, SKY_HIGH, smoothstep(0.02, 0.90, R.y));',
      '  float e = 0.006 + 0.45*r*r;',
      '  vec3 c = mix(ground, sky, smoothstep(0.5 - e, 0.5 + e, t));',
      '  c += HORIZON*exp(-(R.y*R.y)/(0.004 + 0.30*r*r))*(1.0 - 0.6*r);',
      '  c += BOX_A*lobe(R, BOX_A_DIR, mix(500.0, 5.0, r));',
      '  c += BOX_B*lobe(R, BOX_B_DIR, mix(260.0, 4.0, r));',
      '  c += BOX_C*lobe(R, BOX_C_DIR, mix(200.0, 3.0, r));',
      '  return c;',
      '}',
      'float dGGX(float NoH, float a){ float a2=a*a; float d=NoH*NoH*(a2-1.0)+1.0; return a2/(PI*d*d); }',
      'float vSmith(float NoV, float NoL, float a){ float a2=a*a; float gv=NoL*sqrt(NoV*NoV*(1.0-a2)+a2); float gl=NoV*sqrt(NoL*NoL*(1.0-a2)+a2); return 0.5/max(gv+gl, 1e-5); }',
      'vec3 fS(vec3 f0, float u){ return f0 + (1.0 - f0)*pow(1.0 - u, 5.0); }',
      'vec3 aces(vec3 x){ return clamp((x*(2.51*x + 0.03))/(x*(2.43*x + 0.59) + 0.14), 0.0, 1.0); }',
      'vec3 srgb(vec3 c){ c = clamp(c, 0.0, 1.0); return mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4)) - 0.055, step(vec3(0.0031308), c)); }',
      'vec3 light(vec3 N, vec3 V, vec3 L, vec3 f0, float a, vec3 col){',
      '  vec3 H = normalize(L + V); float NoL = max(dot(N, L), 0.0); float NoV = max(dot(N, V), 1e-4);',
      '  return dGGX(max(dot(N, H), 0.0), a)*vSmith(NoV, NoL, a)*fS(f0, max(dot(V, H), 0.0))*col*NoL;',
      '}',
      'void main(){',
      '  vec3 N = normalize(vN); vec3 V = normalize(uCamPos - vP);',
      '  float r = clamp(uRough, 0.03, 1.0); float a = r*r;',
      '  vec3 f0 = clamp(uBase*uReflect, vec3(0.0), vec3(1.0));',
      '  float NoV = max(dot(N, V), 1e-4); vec3 R = reflect(-V, N);',
      '  vec3 Fe = f0 + (max(vec3(1.0 - r), f0) - f0)*pow(1.0 - NoV, 5.0);',
      '  vec3 col = env(R, r)*Fe;',
      '  col += light(N, V, BOX_A_DIR, f0, a, vec3(0.58, 0.54, 0.50));',
      '  col += light(N, V, BOX_B_DIR, f0, a, vec3(0.22, 0.20, 0.18));',
      '  gl_FragColor = vec4(srgb(aces(col)), 1.0);',
      '}'
    ].join('\n');

    function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
    var prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { cv.remove(); return function () {}; }
    gl.useProgram(prog);

    /* --- геометрия: шесть пластин с фаской (фаска ловит горизонт — это и делает металл металлом) --- */
    var pos = [], nrm = [], part = [], idx = [];
    function norm(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
    function box(half, c0, pid) {
      var c = Math.min(CHAMFER, Math.min(half[0], half[1], half[2]) * 0.49), h = half, i = [h[0] - c, h[1] - c, h[2] - c];
      function facet(vs, n) {
        var p0 = vs[0], p1 = vs[1], p2 = vs[2];
        var e1 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], e2 = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
        var g = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
        var ord = g[0] * n[0] + g[1] * n[1] + g[2] * n[2] >= 0 ? vs : vs.slice().reverse();
        var base = pos.length / 3;
        ord.forEach(function (v) { pos.push(v[0] + c0[0], v[1] + c0[1], v[2] + c0[2]); nrm.push(n[0], n[1], n[2]); part.push(pid); });
        for (var k = 1; k < ord.length - 1; k++) idx.push(base, base + k, base + k + 1);
      }
      function at(a, av, b, bv, w, wv) { var p = [0, 0, 0]; p[a] = av; p[b] = bv; p[w] = wv; return p; }
      var a, b, w, s, sa, sb;
      for (a = 0; a < 3; a++) { b = (a + 1) % 3; w = (a + 2) % 3;
        [-1, 1].forEach(function (s) {
          facet([at(a, s * h[a], b, -i[b], w, -i[w]), at(a, s * h[a], b, i[b], w, -i[w]), at(a, s * h[a], b, i[b], w, i[w]), at(a, s * h[a], b, -i[b], w, i[w])], at(a, s, b, 0, w, 0));
        });
      }
      for (a = 0; a < 3; a++) for (b = a + 1; b < 3; b++) { w = 3 - a - b;
        [-1, 1].forEach(function (sa) { [-1, 1].forEach(function (sb) {
          facet([at(a, sa * h[a], b, sb * i[b], w, i[w]), at(a, sa * i[a], b, sb * h[b], w, i[w]), at(a, sa * i[a], b, sb * h[b], w, -i[w]), at(a, sa * h[a], b, sb * i[b], w, -i[w])], norm(at(a, sa, b, sb, w, 0)));
        }); });
      }
      [-1, 1].forEach(function (sx) { [-1, 1].forEach(function (sy) { [-1, 1].forEach(function (sz) {
        facet([[sx * h[0], sy * i[1], sz * i[2]], [sx * i[0], sy * h[1], sz * i[2]], [sx * i[0], sy * i[1], sz * h[2]]], norm([sx, sy, sz]));
      }); }); });
    }
    for (var k = 0; k < PARTS; k++) box([PANEL, THICK, PANEL], NET[k], k);

    function buf(data, attr, size) {
      var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      var loc = gl.getAttribLocation(prog, attr); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    }
    buf(pos, 'aPos', 3); buf(nrm, 'aNrm', 3); buf(part, 'aPart', 1);
    var ibo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    var U = function (n) { return gl.getUniformLocation(prog, n); };
    var uSpin = U('uSpin'), uYaw = U('uYaw'), uPitch = U('uPitch'), uDist = U('uDist'), uFov = U('uFov'), uAspect = U('uAspect');
    var uCam = U('uCamPos'), uBase = U('uBase'), uRough = U('uRough'), uRefl = U('uReflect');
    var uQ = [], uT = [];
    for (k = 0; k < PARTS; k++) { uQ.push(U('uQ[' + k + ']')); uT.push(U('uT[' + k + ']')); }
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.frontFace(gl.CCW); gl.clearColor(0, 0, 0, 0);

    // светлый металл с лёгкой теплотой — без золота на тёмном
    var toLin = function (c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    gl.uniform3f(uBase, toLin(246), toLin(244), toLin(240));   // светлый тёплый металл, почти белый
    gl.uniform1f(uRough, 0.24);
    gl.uniform1f(uRefl, 0.96);
    gl.uniform1f(uYaw, YAW); gl.uniform1f(uPitch, PITCH); gl.uniform1f(uDist, DIST); gl.uniform1f(uFov, FOV);
    gl.uniform3f(uCam, Math.sin(YAW) * Math.cos(PITCH) * DIST, Math.sin(PITCH) * DIST, Math.cos(YAW) * Math.cos(PITCH) * DIST);

    /* --- кватернионы и шарниры --- */
    function qAxis(ax, ang) { var s = Math.sin(ang / 2); return [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(ang / 2)]; }
    function qMul(a, b) { return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]; }
    function qRot(q, v) {
      var t = [2 * (q[1] * v[2] - q[2] * v[1]), 2 * (q[2] * v[0] - q[0] * v[2]), 2 * (q[0] * v[1] - q[1] * v[0])];
      return [v[0] + q[3] * t[0] + (q[1] * t[2] - q[2] * t[1]), v[1] + q[3] * t[1] + (q[2] * t[0] - q[0] * t[2]), v[2] + q[3] * t[2] + (q[0] * t[1] - q[1] * t[0])];
    }
    function hinge(q, pv) { var r = qRot(q, pv); return { q: q, t: [pv[0] - r[0], pv[1] - r[1], pv[2] - r[2]] }; }
    function compose(p, c) { var rt = qRot(p.q, c.t); return { q: qMul(p.q, c.q), t: [rt[0] + p.t[0], rt[1] + p.t[1], rt[2] + p.t[2]] }; }
    var AX = [1, 0, 0], AZ = [0, 0, 1];
    function poses(ext) {
      var th = Math.PI / 2 * ext;
      var p0 = { q: [0, 0, 0, 1], t: [0, 0, 0] };
      var p1 = hinge(qAxis(AZ, th), [PANEL, 0, 0]);
      var p2 = hinge(qAxis(AZ, -th), [-PANEL, 0, 0]);
      var p3 = hinge(qAxis(AX, -th), [0, 0, PANEL]);
      var p4 = hinge(qAxis(AX, th), [0, 0, -PANEL]);
      var p5 = compose(p1, hinge(qAxis(AZ, th), [1 + PANEL, 0, 0]));
      var f = Math.min(th / (Math.PI / 2), 1), g = [-0.5 * (1 - f), -0.5 * f, 0];
      return [p0, p1, p2, p3, p4, p5].map(function (p) { return { q: p.q, t: [p.t[0] + g[0], p.t[1] + g[1], p.t[2] + g[2]] }; });
    }
    var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); }, easeIn = function (t) { return t * t * t; };
    function extension(u) {
      var rem = 1 - HOLD, tR = rem * F_REST, tE = rem * F_EXPAND, tC = rem * F_COLLAPSE, p = u - Math.floor(u);
      if (p < tR) return 0;
      if (p < tR + tE) return easeOut((p - tR) / tE);
      if (p < tR + tE + HOLD) return 1;
      return 1 - easeIn(Math.min((p - tR - tE - HOLD) / tC, 1));
    }

    var bw = 0, bh = 0;
    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = Math.max(1, Math.round(cv.clientWidth * dpr)), h = Math.max(1, Math.round(cv.clientHeight * dpr));
      if (w === bw && h === bh) return;
      bw = w; bh = h; cv.width = w; cv.height = h; gl.viewport(0, 0, w, h);
    }
    // начинаем сразу с раскладывания, без паузы на «семечке»
    var cycle = (1 - HOLD) * F_REST, spin = 0.6, last = -1, raf = 0, alive = true;
    function frame(now) {
      if (!alive) return;
      raf = requestAnimationFrame(frame);
      var dt = last < 0 ? 0 : Math.min(Math.max((now - last) / 1000, 0), 0.1);
      last = now;
      spin = (spin + dt * SPIN) % (Math.PI * 2);
      cycle = (cycle + dt / CYCLE) % 1;
      resize();
      var ps = poses(extension(cycle));
      for (var k = 0; k < PARTS; k++) { gl.uniform4f(uQ[k], ps[k].q[0], ps[k].q[1], ps[k].q[2], ps[k].q[3]); gl.uniform3f(uT[k], ps[k].t[0], ps[k].t[1], ps[k].t[2]); }
      gl.uniform1f(uSpin, spin);
      gl.uniform1f(uAspect, bw / Math.max(bh, 1));
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
    }
    raf = requestAnimationFrame(frame);
    return function () { alive = false; cancelAnimationFrame(raf); };
  }

  /* ------------------------------------------------- реальная загрузка */
  var tasks = { fonts: 0, image: 0, frame: 0 };
  var W = { fonts: 0.2, image: 0.5, frame: 0.3 };
  function done(k) { tasks[k] = 1; }

  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { done('fonts'); }); else done('fonts');

  function watchImage() {
    var img = document.querySelector('.hero__media img');
    if (!img) return done('image');
    var finish = function () { (img.decode ? img.decode() : Promise.resolve()).then(function () { done('image'); }, function () { done('image'); }); };
    if (img.complete && img.naturalWidth) finish(); else { img.addEventListener('load', finish, { once: true }); img.addEventListener('error', function () { done('image'); }, { once: true }); }
  }
  function watchFrame() {
    var v = document.querySelector('.hero__video');
    if (!v) return done('frame');
    if (v.classList.contains('is-ready')) return done('frame');
    var mo = new MutationObserver(function () { if (v.classList.contains('is-ready')) { mo.disconnect(); done('frame'); } });
    mo.observe(v, { attributes: true, attributeFilter: ['class'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { watchImage(); watchFrame(); }); else { watchImage(); watchFrame(); }

  /* -------------------------------------------- счётчик, стадии, линия */
  var numEl = el.querySelector('[data-loader-num]');
  var stageEls = [].slice.call(el.querySelectorAll('[data-loader-stage]'));
  var shown = 0, stageNow = -1, leaving = false;

  function target() {
    var t = performance.now() - t0;
    var real = tasks.fonts * W.fonts + tasks.image * W.image + tasks.frame * W.frame;
    if (t > MAX_MS) real = 1;
    // не быстрее минимальной длительности — иначе из кэша всё мелькнёт за кадр
    return Math.min(real, t / MIN_MS);
  }
  function loop() {
    if (leaving) return;
    var tg = target();
    // плавно догоняем реальную загрузку, но без «вечного хвоста» 97…99
    shown = Math.min(tg, shown + Math.max((tg - shown) * 0.14, tg >= 1 ? 0.018 : 0.004));
    var n = Math.round(shown * 100);
    numEl.textContent = (n < 10 ? '00' : n < 100 ? '0' : '') + n;
    el.style.setProperty('--lp', shown.toFixed(4));
    var st = Math.min(stageEls.length - 1, Math.floor(shown * stageEls.length * 0.999));
    if (st !== stageNow) {
      stageNow = st;
      stageEls.forEach(function (s, i) { s.classList.toggle('is-on', i === st); s.classList.toggle('is-past', i < st); });
    }
    if (shown >= 1) { leave(); return; }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  /* -------------------------------------------------------------- уход */
  function leave() {
    leaving = true;
    el.classList.add('is-done');
    var introOk = window.scrollY < 40 && !reduce;
    setTimeout(function () {
      el.classList.add('is-leaving');
      root.classList.remove('is-loading');
      if (introOk) heroIntro(); else if (window.dispatchEvent) window.dispatchEvent(new Event('resize'));
      setTimeout(function () { stopCube(); el.remove(); }, reduce ? 300 : 1000);
    }, reduce ? 0 : 260);
  }

  /* ---------------------------------- оркестр первого экрана: ~1,5 с */
  function heroIntro() {
    if (!Element.prototype.animate) return;
    var E = 'cubic-bezier(.19, 1, .22, 1)';
    var q = function (s) { return [].slice.call(document.querySelectorAll(s)); };
    var anims = [];
    function play(els, frames, o) {
      els.forEach(function (n, i) {
        if (!n || n.offsetParent === null && getComputedStyle(n).position !== 'fixed') return;
        anims.push(n.animate(frames, { duration: o.d || 900, delay: (o.at || 0) + i * (o.step || 0), easing: o.e || E, fill: 'backwards' }));
      });
    }
    /* Оркестр входа: у каждого слоя свой момент, длительность, кривая и амплитуда.
       Ничего не выходит одновременно — главный герой первым, остальные по очереди с паузами.
       Кривые: EXPO — долгое мягкое «доезжание» (главные слои), QUINT — короткий точный выход
       (подписи), SOFT — едва заметный перелёт (плашки цен), без рывков. */
    var EXPO = 'cubic-bezier(.16, 1, .3, 1)', QUINT = 'cubic-bezier(.22, 1, .36, 1)', SOFT = 'cubic-bezier(.34, 1.25, .64, 1)';
    // 1 · сцена: кадр проявляется из тени, долго и спокойно — фон для всего остального
    play(q('.hero__bg'), [{ filter: 'brightness(.5)' }, { filter: 'none' }], { d: 1700, at: 0, e: 'cubic-bezier(.25, .1, .25, 1)' });
    // 2 · главный герой: «Весна» поднимается из-под невидимой линии — самая большая амплитуда
    play(q('.hero__title-i'), [
      { translate: '0 38%', clipPath: 'inset(-12% -4% 100% -4%)', opacity: 0.2 },
      { translate: '0 0', clipPath: 'inset(-12% -4% -12% -4%)', opacity: 1 }
    ], { d: 1250, at: 300, e: EXPO });
    // 3 · подпись над словом: короткие точные выходы по одному
    play(q('.hero__terms > *'), [{ opacity: 0, translate: '0 8px' }, { opacity: 1, translate: '0 0' }], { d: 650, at: 760, step: 110, e: QUINT });
    // 4 · шапка: лёгкий спуск сверху слева направо — второстепенный слой, амплитуда меньше
    play(q('.site-header .menu-btn, .site-header .logo, .site-header .contacts, .site-header .callback'),
      [{ opacity: 0, translate: '0 -10px' }, { opacity: 1, translate: '0 0' }], { d: 700, at: 960, step: 70, e: QUINT });
    play(q('.hero__content .location'), [{ opacity: 0, translate: '0 -8px' }, { opacity: 1, translate: '0 0' }], { d: 700, at: 1030, e: QUINT });
    // 5 · действие: кнопка выходит, её линия прорисовывается слева направо
    play(q('.hero__cta'), [{ opacity: 0, translate: '0 12px', clipPath: 'inset(-20% 100% -20% 0)' }, { opacity: 1, translate: '0 0', clipPath: 'inset(-20% 0 -20% 0)' }], { d: 900, at: 1220, e: EXPO });
    // 6 · цены: по одной, с едва заметным перелётом
    play(q('.hero__prices .price'), [{ opacity: 0, translate: '0 14px', scale: '.94' }, { opacity: 1, translate: '0 0', scale: '1' }], { d: 800, at: 1380, step: 95, e: SOFT });
    // 7 · финальный акцент: знак доворачивается, текст заметки проявляется последним
    play(q('.hero__note-mark'), [{ opacity: 0, rotate: '-90deg', scale: '.7' }, { opacity: 1, rotate: '0deg', scale: '1' }], { d: 1000, at: 1600, e: EXPO });
    play(q('.hero__note p'), [{ opacity: 0, translate: '0 8px' }, { opacity: 1, translate: '0 0' }], { d: 700, at: 1720, e: QUINT });
    // мобильная подпись под окном
    play(q('.story__row, .story__line, .story__place'), [{ opacity: 0, translate: '0 12px' }, { opacity: 1, translate: '0 0' }], { d: 750, at: 1300, step: 90, e: QUINT });


  }
})();
