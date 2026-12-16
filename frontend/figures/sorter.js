/**
 * Sorter: a sorting tray with six compartments, one per department, each holding
 * a stack of complaint slips. The compartment under the pointer lifts its top slip
 * out to be read; the others settle, staggered outwards from it. At rest the
 * review compartment, the one a person checks, holds its top slip half raised.
 * The slider is how high the chosen slip rises.
 *
 * The pattern: one of many, on stepped parts. Tweens, a stagger by grid distance,
 * a hit test on each stack's resting top, and identity as a dot code on the rim.
 */
const { Cam, fit, poly, prism, proj, facing, rings, rrect, unproj, tdone, tset, tval, tween, disposer, mk, place, pointer, register } = HL;

const COLS = 3, ROWS = 2, CW = 36, CD = 30, GAP = 6, M = 7, TZ = 10, SLIP = 1.6, STEP = 2.2;
const W = M * 2 + COLS * CW + (COLS - 1) * GAP, D = M * 2 + ROWS * CD + (ROWS - 1) * GAP;
const STACK = [4, 2, 5, 3, 1, 3], NAMES = ["farm", "water", "land", "police", "power", "review"];
const REVIEW = 5, REST_LIFT = 8, MAX_LIFT = 34;
const cell = (i) => { const c = i % COLS, r = Math.floor(i / COLS); return { c, r, x: M + c * (CW + GAP), y: M + r * (CD + GAP) }; };
const top = (i) => TZ + STACK[i] * STEP;
const jitter = (i, k) => [((i * 7 + k * 3) % 5) / 2 - 1, ((i * 3 + k * 5) % 5) / 2 - 1];

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let lift = value;

  const C = Cam(45, 0.5, 1.8);
  const peak = Math.max(...STACK.map((_, i) => top(i))) + MAX_LIFT;
  fit(C, [[0, 0, 0], [W, 0, 0], [0, D, 0], [W, D, 0], [0, 0, peak], [W, 0, peak], [0, D, peak]], 200, 168);
  const P = proj(C), front = facing(C);

  const block = (x0, y0, x1, y1, z0, z1, r, b) => { const [ring, inner] = rings(x0, y0, x1, y1, r, b); return prism(P, front, ring, inner, z0, z1); };
  const flat = (x0, y0, x1, y1, r, z) => poly(rrect(x0, y0, x1, y1, r, 5).map((q) => P(q.u, q.v, z)));
  const solidPath = (parent, paths) => {
    const g = mk("g", {}, parent);
    return { sil: mk("path", { d: paths.sil, class: "sil" }, g), cr: mk("path", { d: paths.crease, class: "nf lo" }, g) };
  };
  const slipAt = (i, k, z) => {
    const { x, y } = cell(i), [jx, jy] = jitter(i, k);
    return block(x + 4 + jx, y + 4 + jy, x + CW - 4 + jx, y + CD - 4 + jy, z, z + SLIP, 1.4, 0.8);
  };

  const g = mk("g", {}, svg);
  // the tray: its body, then the six recessed compartments and their dot codes on the rim
  solidPath(g, block(0, 0, W, D, 0, TZ, 4, 1.6));
  const order = [...Array(COLS * ROWS).keys()].sort((a, b) => (cell(a).c + cell(a).r) - (cell(b).c + cell(b).r));
  for (const i of order) { const { x, y } = cell(i); mk("path", { d: flat(x - 1.5, y - 1.5, x + CW + 1.5, y + CD + 1.5, 3, TZ), class: "nf lo" }, g); }
  const dots = [...Array(COLS * ROWS).keys()].map((i) => {
    const { x, y } = cell(i);
    return Array.from({ length: i + 1 }, (_, k) => {
      const el = mk("circle", { r: 1.1, class: "dot off" }, g);
      place(el, P(x + CW / 2 + (k - i / 2) * 4, y + CD + 3.4, TZ));
      return el;
    });
  });

  // each stack, back to front: the slips that stay, then the top slip that lifts
  const stacks = [];
  for (const i of order) {
    const grp = mk("g", {}, g);
    for (let k = 0; k < STACK[i] - 1; k++) solidPath(grp, slipAt(i, k, TZ + k * STEP));
    stacks[i] = { slip: solidPath(grp, { sil: "", crease: "" }), up: tween(i === REVIEW ? REST_LIFT : 0), last: -1 };
  }

  function draw(i, up) {
    const s = stacks[i];
    if (Math.abs(up - s.last) < 0.01) return;
    s.last = up;
    const q = slipAt(i, STACK[i] - 1, top(i) - STEP + up);
    s.slip.sil.setAttribute("d", q.sil);
    s.slip.cr.setAttribute("d", q.crease);
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    stacks.forEach((s, i) => { draw(i, tval(s.up, now)); if (!tdone(s.up, now)) moving = true; });
    return moving;
  });
  bag.add(B.unregister);

  // hit: each stack's resting top, unprojected onto its own height; the nearest middle wins
  const hit = ([sx, sy]) => {
    let best = -1, bd = Infinity;
    for (let i = 0; i < stacks.length; i++) {
      const { x, y } = cell(i), [wx, wy] = unproj(C, sx, sy, top(i));
      if (wx < x - GAP / 2 || wx > x + CW + GAP / 2 || wy < y - GAP / 2 || wy > y + CD + GAP / 2) continue;
      const d = Math.hypot(wx - x - CW / 2, wy - y - CD / 2);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  };

  let act = -1;
  function setActive(a, force = false) {
    if (a === act && !force) return;
    const now = performance.now(), from = cell(a >= 0 ? a : Math.max(act, 0));
    act = a;
    stacks.forEach((s, i) => {
      const { c, r } = cell(i);
      tset(s.up, a < 0 ? (i === REVIEW ? REST_LIFT : 0) : i === a ? lift : 0, now, (Math.abs(c - from.c) + Math.abs(r - from.r)) * 45);
      const lit = a < 0 ? i === REVIEW : i === a;
      s.slip.sil.classList.toggle("hi", lit);
      dots[i].forEach((el) => el.setAttribute("class", lit ? (a < 0 ? "dot m" : "dot") : "dot off"));
    });
    read.textContent = a < 0 ? "rest" : NAMES[a];
    B.wake();
  }

  setActive(-1, true);
  bag.add(pointer(stage, { move: (p) => setActive(hit(p)), leave: () => setActive(-1) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { lift = v; if (act >= 0) setActive(act, true); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "sorter",
  means: "A sorting tray with six compartments of complaint slips: the one under the pointer lifts its top slip out to be read.",
  rules: [1, 2, 5, 9],
  range: [16, 25, 34],
  tour: [[150, 150], [250, 170], [210, 205], null],
  mount,
});
