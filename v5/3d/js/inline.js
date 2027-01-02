/* Прогулка по точкам — режим ?inline: картинка живёт прямо в блоке сайта (v5/js/progulka.js), весь интерфейс рисует страница.
   Узел — место, где стоишь: p [x, z] камеры, l [x, y, z] куда смотришь. Ребро — точка, на которую нажимают:
   at — где она висит в комнате, via — через что идём (двери), чтобы не проходить сквозь стены и мебель.
   Координаты — метры квартиры: x — к реке, z — от окна столовой вглубь. Высота глаз 1,55 м */
export const NODES = {
  living:   { room: 'living',   p: [8.3, .74],   l: [4.7, 1.0, 4.1],  s: .18, top: 1, lp: [4.7, .8, 4.1] },
  sofa:     { room: 'living',   p: [5.5, .86],   l: [7.25, 1.08, 5.6] },
  window:   { room: 'living',   p: [7.75, 4.15], l: [20, .7, 8.2] },
  kitchen:  { room: 'kitchen',  p: [3.8, 1.25],  l: [1.6, 1.0, 4.7] },
  table:    { room: 'kitchen',  p: [3.6, 4.6],   l: [1.6, .9, .6] },
  hall:     { room: 'hall',     p: [3.25, 7.05], l: [3.85, 1.15, 9.7] },
  bedroom:  { room: 'bedroom',  p: [4.98, 9.1],  l: [7.3, .86, 7.25] },
  bedwin:   { room: 'bedroom',  p: [7.9, 9.2],   l: [20, .9, .6] },
  wardrobe: { room: 'wardrobe', p: [5.24, 9.66], l: [4.72, 1.05, 12.6] },
  bath:     { room: 'bath',     p: [6.5, 10.92], l: [8.8, .95, 10.92] },
  river:    { room: 'river', t: 59 }
};
export const EDGES = {
  living:   [['kitchen', 'Кухня', [3.3, 1.0, 3.5]], ['sofa', 'К библиотеке', [6.3, 1.0, 5.3]], ['window', 'К реке', [9.2, 1.2, 3.4]]],
  sofa:     [['window', 'К окну', [9.3, 1.35, 4.3]], ['hall', 'Прихожая', [3.7, 1.3, 6.3], [[4.9, 1.6], [4.0, 3.4], [3.72, 5.4]]], ['kitchen', 'Кухня', [2.4, 1.1, 3.9]], ['living', 'Гостиная', [7.9, 1.2, .9]]],
  window:   [['living', 'Гостиная', [8.2, 1.2, .8]], ['sofa', 'К библиотеке', [6.0, 1.3, 5.6]]],
  kitchen:  [['hall', 'Прихожая', [3.6, 1.2, 6.4], [[3.74, 3.3], [3.68, 5.5]]], ['table', 'К столу', [2.0, .95, 2.1], [[3.8, 3.0]]], ['living', 'Гостиная', [6.6, .9, 2.4]]],
  table:    [['hall', 'Прихожая', [3.7, 1.3, 6.3], [[3.68, 5.5]]], ['kitchen', 'Кухня', [3.2, 1.1, 1.2], [[3.8, 3.0]]], ['living', 'Гостиная', [6.4, 1.0, 2.4], [[4.2, 2.4], [5.6, .9]]]],
  hall:     [['bedroom', 'Спальня', [4.34, 1.25, 9.05], [[3.25, 8.0], [3.6, 8.65], [4.25, 9.02]]], ['kitchen', 'Кухня', [3.5, 1.3, 5.6], [[3.68, 5.5], [3.74, 3.3]]]],
  bedroom:  [['bedwin', 'К окну', [9.2, 1.25, 7.9], [[6.4, 9.15]]], ['wardrobe', 'Гардероб', [5.3, 1.3, 9.9], [[5.24, 9.45]]], ['hall', 'Прихожая', [4.3, 1.3, 9.05], [[4.1, 9.02], [3.4, 8.5]]]],
  bedwin:   [['bedroom', 'Спальня', [5.6, 1.2, 9.0], [[6.4, 9.15]]]],
  wardrobe: [['bath', 'Ванная', [6.14, 1.3, 11.05], [[5.36, 10.5], [5.95, 11.05]]], ['bedroom', 'Спальня', [5.25, 1.3, 9.2], [[5.24, 9.5]]]],
  bath:     [['river', 'На набережную', [9.5, 1.35, 10.75]], ['wardrobe', 'Гардероб', [6.14, 1.3, 11.05], [[6.0, 11.05], [5.42, 10.75]]]],
  river:    [['living', 'Домой', null]]
};
const EYE = 1.55, LAND = { ref: 16 / 9, fov: 57 }, PORT = { ref: .5, fov: 80 }, RAD = Math.PI / 180;

export function walker({ THREE, cam, F, spline, t2w, w2t, seekT, basePose, calm }) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), sm = x => (x = Math.min(1, Math.max(0, x)), x * x * (3 - 2 * x));
  const pos = V(0, 0, 0), tmp = V(0, 0, 0), look = V(0, 0, 0);
  let at = 'living', yaw = 0, pit = 0, shift = 0, top = 0, mv = null, uy = 0, up = 0, ty = 0, tp = 0, px = 0, py = 0, qx = 0, qy = 0;
  const W = { on: true, get at() { return at; }, get moving() { return !!mv; }, plan: false, onframe: null, onmove: null, onstop: null };
  const aim = (p, l) => { const dx = l[0] - p[0], dz = l[2] - p[1], dy = l[1] - EYE; return [Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz))]; };
  const tall = () => innerWidth < innerHeight, view = id => { const n = NODES[id]; return aim(n.p, tall() && n.lp || n.l); }, lift = id => tall() ? (NODES[id].s ? .05 : 0) : NODES[id].s || 0;
  W.place = id => { at = id; mv = null; const n = NODES[id]; uy = up = ty = tp = 0; if (n.t) { seekT(n.t); return; } [yaw, pit] = view(id); pos.set(n.p[0], F + EYE, n.p[1]); shift = lift(id); top = n.top || 0; };
  W.go = id => {
    if (mv || id === at) return false; const from = NODES[at], to = NODES[id], e = (EDGES[at] || []).find(x => x[0] === id);
    yaw = wrap(yaw + uy); pit += up; uy = up = ty = tp = 0;
    if (calm || from.t) { W.onmove && W.onmove(id); W.place(id); W.onstop && W.onstop(id); return true; }
    if (to.t) { const a = t2w(41.6), b = t2w(to.t); mv = { id, k: 'fly', u: 0, d: (b - a) * .62, a, b, y0: yaw, p0: pit, from: pos.clone() }; }
    else {
      const pts = [pos.clone(), ...((e && e[3]) || []).map(q => V(q[0], F + EYE, q[1])), V(to.p[0], F + EYE, to.p[1])], c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), len = c.getLength(), v = view(id);
      mv = { id, k: 'walk', c, len, u: 0, d: Math.max(1.7, .9 + len / 1.55), y0: yaw, p0: pit, y1: v[0], p1: v[1], s0: shift, s1: lift(id), t0: top, t1: to.top || 0 };
    }
    W.onmove && W.onmove(id); return true;
  };
  W.look = (dx, dy) => { if (mv) return; ty = ty + dx * .0036; tp = Math.max(-.6, Math.min(.6, tp + dy * .0028)); };
  W.hover = (x, y) => { px = x; py = y; };
  // кадр ведёт себя как object-fit: cover; в стартовой точке (top: 1) прижат к верху, как object-position: 50% 0, — живая картинка ложится точно на фото-заставку, а под заголовком всегда потолок
  function lens() { const a = cam.aspect, r = a >= 1 ? LAND : PORT, h = Math.tan(r.fov * RAD / 2) * (a > r.ref ? r.ref / a : 1); cam.fov = 2 * Math.atan(h) / RAD; cam.near = .05; const H = innerHeight * (a > r.ref ? a / r.ref : 1); const o = shift * H + top * (H - innerHeight) / 2; if (Math.abs(o) > .05) cam.setViewOffset(innerWidth, innerHeight, 0, -o, innerWidth, innerHeight); else if (cam.view) cam.clearViewOffset(); cam.updateProjectionMatrix(); }
  W.pose = dt => {
    if (mv) {
      mv.u = Math.min(1, mv.u + dt / mv.d); const u = mv.u;
      if (mv.k === 'fly') { // из ванной через окно к набережной — по готовому пролёту
        const k = .5 - Math.cos(Math.PI * u) / 2; seekT(w2t(mv.a + (mv.b - mv.a) * k)); basePose(0); const w = 1 - sm(u / .12); if (w > 0) { cam.position.lerp(mv.from, w); cam.rotation.order = 'YXZ'; cam.rotation.y += wrap(mv.y0 - cam.rotation.y) * w; cam.rotation.x += (mv.p0 - cam.rotation.x) * w; }
        if (u >= 1) { at = mv.id; mv = null; W.onstop && W.onstop(at); } return;
      }
      const k = .5 - Math.cos(Math.PI * Math.min(1, u / .94)) / 2; mv.c.getPointAt(k, pos); pos.y = F + EYE + Math.sin(k * mv.len * 4.2) * .012 * Math.sin(Math.PI * Math.min(1, u / .94));
      let y = mv.y0 + wrap(mv.y1 - mv.y0) * sm(u), p = mv.p0 + (mv.p1 - mv.p0) * sm(u);
      if (mv.len > 1.7) { mv.c.getTangentAt(Math.min(1, k + .06), tmp); const w = sm(u / .3) * (1 - sm((u - .5) / .42)); y += wrap(Math.atan2(-tmp.x, -tmp.z) - y) * w * .9; p += (-.06 - p) * w * .8; }
      const lim = 1.75 * dt, dy = wrap(y - yaw); yaw = wrap(yaw + Math.max(-lim, Math.min(lim, dy * Math.min(1, dt * 7)))); pit += (p - pit) * Math.min(1, dt * 5); shift = mv.s0 + (mv.s1 - mv.s0) * sm(u * 1.4); top = mv.t0 + (mv.t1 - mv.t0) * sm(u * 1.4);
      if (u >= 1) { const q = Math.abs(wrap(mv.y1 - yaw)) + Math.abs(mv.p1 - pit); if (q < .004) { yaw = mv.y1; pit = mv.p1; at = mv.id; mv = null; W.onstop && W.onstop(at); } }
    } else if (NODES[at].t) { basePose(dt); const q = Math.min(1, dt * 7); uy += (ty - uy) * q; up += (tp - up) * q; cam.rotation.y += uy; cam.rotation.x += up; return; }
    const q = Math.min(1, dt * 7); uy += (ty - uy) * q; up += (tp - up) * q; qx += (px - qx) * Math.min(1, dt * 2.5); qy += (py - qy) * Math.min(1, dt * 2.5);
    lens(); cam.position.copy(pos); cam.rotation.order = 'YXZ'; cam.rotation.set(Math.max(-1.2, Math.min(1.2, pit + up - qy * .022)), yaw + uy - qx * .035, 0);
  };
  // где сейчас на экране точки этого места: доли ширины и высоты; side — точка за краем кадра, её прижимаем к краю
  W.spots = () => (EDGES[at] || []).map(([id, name, a]) => { if (!a) return { id, name, x: .5, y: .62, side: 0 }; tmp.set(a[0], F + a[1], a[2]); look.copy(tmp).applyMatrix4(cam.matrixWorldInverse); const front = look.z < -.05, lx = look.x; tmp.project(cam); const x = (tmp.x + 1) / 2, y = (1 - tmp.y) / 2, out = !front || x < .02 || x > .98; return { id, name, x: out ? (lx < 0 ? 0 : 1) : x, y: front ? Math.min(.8, Math.max(.2, y)) : .5, side: out ? (lx < 0 ? -1 : 1) : 0, raw: [x, y, front] }; });
  W.debug = (p, l, s = 0) => { mv = null; [yaw, pit] = aim(p, l); pos.set(p[0], F + EYE, p[1]); shift = s; uy = up = ty = tp = 0; };
  W.place('living'); return W;
}
