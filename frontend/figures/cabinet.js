/**
 * Cabinet: a filing cabinet with three drawers, one for each kind of help
 * (farm advice, complaints, law). The drawer under the pointer slides out and
 * shows its files; the others close, staggered outwards from it. At rest the
 * middle drawer stands half open. The slider is how far a drawer comes out.
 *
 * The pattern: one of many. Tweens, a stagger by distance, a hit test on the
 * drawers' resting centres, and identity carried by a dot code on each front.
 */
const { Cam, fit, open, poly, prism, proj, facing, rings, rrect, ringAt, run, tdone, tset, tval, tween, disposer, mk, place, pointer, register } = HL;

const N = 3, DW = 40, GAP = 6, M = 6, FRONT = 52, Z0 = 12, Z1 = 40, MAXF = 8;
const X1 = M * 2 + N * DW + (N - 1) * GAP;
const REST = [4, 15, 7], SHUT = 1.5, NAMES = ["farm", "complaint", "law"];
const left = (i) => M + i * (DW + GAP);

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let pull = value;

  const C = Cam(45, 0.5, 1.85);
  fit(C, [[-3, -3, 50], [X1 + 3, -3, 50], [X1 + 3, FRONT + 1, 0], [0, FRONT + 40, Z0], [left(2) + DW, FRONT + 40, Z0]], 200, 170);
  const P = proj(C), front = facing(C);

  /** A solid from a footprint, as one {sil, crease} pair of paths. */
  const block = (x0, y0, x1, y1, z0, z1, r, b) => { const [ring, inner] = rings(x0, y0, x1, y1, r, b); return prism(P, front, ring, inner, z0, z1); };
  /** A rounded outline drawn flat on the plane y = yf, in (x, z). */
  const onFace = (u0, v0, u1, v1, r, yf) => poly(rrect(u0, v0, u1, v1, r, 5).map((q) => P(q.u, yf, q.v)));
  const solidPath = (parent, paths, cls = "sil") => {
    const g = mk("g", {}, parent);
    return { sil: mk("path", { d: paths.sil, class: cls }, g), cr: mk("path", { d: paths.crease, class: "nf lo" }, g) };
  };

  const g = mk("g", {}, svg);
  // the cabinet: a recessed plinth, the body, its three openings, then the top
  solidPath(g, block(4, 4, X1 - 4, FRONT - 3, 0, 7, 2, 1));
  solidPath(g, block(0, 0, X1, FRONT, 6, 46, 3, 1.6));
  for (let i = 0; i < N; i++) mk("path", { d: onFace(left(i) - 1.6, Z0 - 1.6, left(i) + DW + 1.6, Z1 + 1.6, 2.4, FRONT), class: "nf lo" }, g);
  solidPath(g, block(-3, -3, X1 + 3, FRONT + 1, 46, 50, 3, 1.4));

  const drawers = [];
  for (let i = 0; i < N; i++) {
    const grp = mk("g", {}, g);
    const body = solidPath(grp, { sil: "", crease: "" });
    const files = Array.from({ length: MAXF }, () => mk("path", { class: "sil" }, grp));
    const handle = mk("path", { class: "nf" }, grp);
    const dots = Array.from({ length: i + 1 }, () => mk("circle", { r: 1.1, class: "dot off" }, grp));
    drawers.push({ body, files, handle, dots, out: tween(REST[i]), last: -1 });
  }

  function draw(i, out) {
    const d = drawers[i], x0 = left(i), x1 = x0 + DW, yf = FRONT + Math.max(out, SHUT);
    if (Math.abs(out - d.last) < 0.01) return;
    d.last = out;
    const q = block(x0, FRONT, x1, yf, Z0, Z1, 2.4, 1.2);
    d.body.sil.setAttribute("d", q.sil);
    d.body.cr.setAttribute("d", q.crease);
    // files stand in the part of the drawer that is out, back to front, their tabs above its rim
    d.files.forEach((el, k) => {
      const y = FRONT + 4 + k * 5;
      el.setAttribute("d", y < yf - 3 ? onFace(x0 + 4 + (k % 2) * 3, Z1, x1 - 4 - ((k + 1) % 2) * 3, Z1 + 5, 1, y) : "");
    });
    d.handle.setAttribute("d", onFace(x0 + DW / 2 - 8, 30, x0 + DW / 2 + 8, 33.4, 1.6, yf));
    d.dots.forEach((el, k) => place(el, P(x0 + DW / 2 + (k - (d.dots.length - 1) / 2) * 4, yf, 21)));
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    drawers.forEach((d, i) => { draw(i, tval(d.out, now)); if (!tdone(d.out, now)) moving = true; });
    return moving;
  });
  bag.add(B.unregister);

  // hit: the nearest resting drawer centre on screen, inside the cabinet's band
  const centre = drawers.map((_, i) => P(left(i) + DW / 2, FRONT, (Z0 + Z1) / 2));
  const half = (centre[1][0] - centre[0][0]) / 2 + 6;
  const top = P(0, 0, 50)[1] - 10, bottom = P(X1, FRONT + 40, 0)[1] + 6;
  const hit = ([x, y]) => {
    if (y < top || y > bottom) return -1;
    const i = centre.reduce((b, c, k) => (Math.abs(c[0] - x) < Math.abs(centre[b][0] - x) ? k : b), 0);
    return Math.abs(centre[i][0] - x) <= half ? i : -1;
  };

  let act = -1;
  function setActive(a, force = false) {
    if (a === act && !force) return;
    const now = performance.now(), from = a >= 0 ? a : Math.max(act, 0);
    act = a;
    drawers.forEach((d, i) => {
      tset(d.out, a < 0 ? REST[i] : i === a ? pull : SHUT, now, Math.abs(i - from) * 45);
      const lit = a < 0 ? false : i === a;
      d.body.sil.classList.toggle("hi", lit);
      d.handle.classList.toggle("hi", lit || (a < 0 && i === 1));
      d.dots.forEach((el) => el.setAttribute("class", lit ? "dot" : a < 0 && i === 1 ? "dot m" : "dot off"));
    });
    read.textContent = a < 0 ? "rest" : NAMES[a];
    B.wake();
  }

  setActive(-1, true);
  bag.add(pointer(stage, { move: (p) => setActive(hit(p)), leave: () => setActive(-1) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { pull = v; if (act >= 0) setActive(act, true); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "cabinet",
  means: "A filing cabinet with three drawers: the one under the pointer slides out with its files, and the others close.",
  rules: [1, 2, 5, 9],
  range: [16, 26, 36],
  tour: [[128, 156], [248, 216], [188, 186], null],
  mount,
});
