// A cloud of dots that rearranges itself into 3D shapes, drawn in the same style as the ribbon.
const TAU = Math.PI * 2;
const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const smooth = value => value * value * (3 - 2 * value);

function seeded(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
const onSphere = (i, n, radius) => {
  const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963;
  return [Math.cos(a) * r * radius, y * radius, Math.sin(a) * r * radius];
};
const between = (a, b, t) => a.map((value, k) => value + (b[k] - value) * t);
// Spread n dots along line segments, in proportion to their length.
function along(segments, n) {
  const lengths = segments.map(({ a, b }) => Math.hypot(...a.map((value, k) => b[k] - value)));
  const total = lengths.reduce((sum, length) => sum + length, 0);
  return Array.from({ length: n }, (_, i) => {
    let at = (i + .5) / n * total, k = 0;
    while (k < lengths.length - 1 && at > lengths[k]) at -= lengths[k++];
    return { point: between(segments[k].a, segments[k].b, clamp(at / lengths[k])), segment: segments[k], i };
  });
}
function box(size, accent) {
  const corners = [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => [x * size, y * size, z * size])));
  const edges = [];
  corners.forEach((a, i) => corners.forEach((b, j) => {
    if (j > i && a.filter((value, k) => value !== b[k]).length === 1) edges.push({ a, b, accent });
  }));
  return { corners, edges };
}
// Floor plan walls. The highlighted wall is the one that moves between drawings.
function plan(wall, height) {
  const w = (x1, z1, x2, z2, accent) => ({ a: [x1, 0, z1], b: [x2, 0, z2], accent });
  const walls = [w(-1, -.7, 1, -.7), w(1, -.7, 1, .7), w(1, .7, -1, .7), w(-1, .7, -1, -.7), w(-1, 0, -.35, 0), w(-.35, -.7, -.35, -.2),
    w(-.35, .2, -.35, .7), w(.45, .15, 1, .15), w(wall, -.7, wall, .15, true), w(wall, -.25, 1, -.25, true)];
  return n => along(walls, n).map(({ point, segment, i }) => {
    const level = (i * 7 % 6) / 5;
    return [point[0], .12 - level * height * (segment.accent ? 1.5 : 1), point[2], segment.accent && height > .1 ? 1 : 0];
  });
}

// A small world: open ground with three objects on it. In "found", one of them is picked out.
function world(found) {
  const solid = (x, z, w, h, d, floor = .38) => {
    const corner = (a, b, c) => [x + a * w / 2, floor - (b + 1) * h / 2, z + c * d / 2];
    const edges = [], signs = [-1, 1];
    for (const a of signs) for (const b of signs) edges.push({ a: corner(-1, a, b), b: corner(1, a, b) }, { a: corner(a, -1, b), b: corner(a, 1, b) }, { a: corner(a, b, -1), b: corner(a, b, 1) });
    return edges;
  };
  const objects = [solid(-.45, -.28, .46, .62, .4), solid(.38, -.34, .3, 1.02, .3)];
  const chosen = solid(.2, .32, .5, .32, .34);
  // Short corner marks around the chosen object.
  const marks = solid(.2, .32, .7, .54, .54, .42).flatMap(({ a, b }) => [{ a, b: between(a, b, .24) }, { a: b, b: between(b, a, .24) }]);
  return n => {
    const ground = Math.floor(n * .4), columns = Math.ceil(Math.sqrt(ground * 1.35)), rows = Math.ceil(ground / columns);
    const dots = Array.from({ length: ground }, (_, i) => [(i % columns / (columns - 1) - .5) * 1.64, .4, (Math.floor(i / columns) / (rows - 1) - .5) * 1.24, 0]);
    const rest = n - ground, a = Math.floor(rest * .52), b = Math.floor(rest * .26);
    return dots.concat(
      along(objects.flat(), a).map(({ point }) => [...point, 0]),
      along(chosen, b).map(({ point }) => [...point, found ? 1 : 0]),
      along(found ? marks : chosen, rest - a - b).map(({ point }) => [...point, found ? 1 : 0]));
  };
}

// Each shape returns n dots as [x, y, z, highlighted].
const shapes = {
  cloud(n) {
    const random = seeded(7);
    return Array.from({ length: n }, () => {
      const [x, y, z] = onSphere(Math.floor(random() * 900), 900, .35 + random() * 1.15);
      return [x * 1.25, y * .85, z, 0];
    });
  },
  globe: n => Array.from({ length: n }, (_, i) => {
    const ring = Math.floor(n * .82);
    if (i < ring) return [...onSphere(i, ring, .74), 0];
    const a = (i - ring) / (n - ring) * TAU;
    return [Math.cos(a) * 1.08, Math.sin(a) * .34, Math.sin(a) * 1.02, 1];
  }),
  network(n) {
    const nodes = [[0, 0, 0], [-.85, -.45, .2], [-.6, .55, -.45], [.1, -.82, -.3], [.8, -.5, .25], [.9, .32, -.35], [.3, .8, .35], [-.3, -.2, -.85], [-.95, .1, -.2], [.35, .1, .85]];
    const links = [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 9], [1, 8], [2, 8], [3, 4], [5, 6], [1, 3], [4, 5]];
    const hot = 4, split = Math.floor(n * .56);
    const dots = Array.from({ length: split }, (_, i) => {
      const k = i % nodes.length, per = Math.floor(split / nodes.length);
      const [x, y, z] = onSphere(Math.floor(i / nodes.length) % per, per, k === 0 ? .23 : k === hot ? .2 : .13);
      return [nodes[k][0] + x, nodes[k][1] + y, nodes[k][2] + z, k === hot ? 1 : 0];
    });
    const lines = links.map(([a, b]) => ({ a: nodes[a], b: nodes[b], accent: a === hot || b === hot }));
    return dots.concat(along(lines, n - split).map(({ point, segment }) => [...point, segment.accent ? 1 : 0]));
  },
  frame(n) {
    const outer = box(.64), inner = box(.31, true);
    const joins = outer.corners.map((a, i) => ({ a, b: inner.corners[i] }));
    return along([...outer.edges, ...inner.edges, ...inner.edges, ...joins], n).map(({ point, segment }) => [...point, segment.accent ? 1 : 0]);
  },
  layers(n) {
    const side = Math.floor(Math.sqrt(n / 4));
    return Array.from({ length: n }, (_, i) => {
      const level = i % 4, k = Math.floor(i / 4) % (side * side);
      return [(k % side / (side - 1) - .5) * 1.4, .6 - level * .4, (Math.floor(k / side) / (side - 1) - .5) * 1.4, level === 3 ? 1 : 0];
    });
  },
  spiral: n => Array.from({ length: n }, (_, i) => {
    const t = Math.floor(i / 6) / Math.ceil(n / 6), a = t * TAU * 2.6, r = .88 - t * .3 + (i % 6 - 2.5) * .045;
    return [Math.cos(a) * r, .82 - t * 1.64, Math.sin(a) * r, t > .74 ? 1 : 0];
  }),
  // Rings at different depths around six blades. The last two values place a dot on its blade.
  lens(n) {
    const rings = [[.92, .16, 0], [.92, -.06, 0], [.92, -.28, 0], [.83, .24, 0], [.76, .24, 0], [.64, .12, 1]];
    const blades = Math.floor(n * .34), around = n - blades;
    const total = rings.reduce((sum, [r]) => sum + r, 0);
    const dots = rings.flatMap(([r, z, hot], k) => {
      const count = k === rings.length - 1 ? 0 : Math.floor(around * r / total);
      return Array.from({ length: count }, (_, i) => [Math.cos(i / count * TAU) * r, Math.sin(i / count * TAU) * r, z, hot]);
    });
    const left = around - dots.length, [r, z, hot] = rings.at(-1);
    for (let i = 0; i < left; i++) dots.push([Math.cos(i / left * TAU) * r, Math.sin(i / left * TAU) * r, z, hot]);
    for (let i = 0; i < blades; i++) dots.push([0, 0, .08, 0, i % 6, Math.floor(i / 6) / Math.ceil(blades / 6)]);
    return dots;
  },
  scan: world(false),
  found: world(true),
  ripple: n => Array.from({ length: n }, (_, i) => {
    const core = Math.floor(n * .16);
    if (i < core) return [...onSphere(i, core, .15), 1];
    // Rings with evenly spaced dots, wider rings holding more of them.
    const t = (i - core + .5) / (n - core), r = .24 + Math.round(Math.sqrt(t) * 9) / 9 * .66, a = i * 2.399963;
    return [Math.cos(a) * r, 0, Math.sin(a) * r, 0];
  }),
  planBefore: plan(.1, 0),
  planAfter: plan(.45, .14),
  planRaised: plan(.45, .5),
};

// Shapes that keep moving on their own. Each changes a copy of one dot, given the time in seconds.
const living = {
  // The blades slowly open and close, like a lens finding its focus.
  lens(dot, time, tilt, [, , , , blade, along]) {
    if (blade === undefined) return;
    const open = .3 + Math.sin(time * .9) * .15, a = blade / 6 * TAU + open * 1.6, edge = a + TAU / 3;
    const length = (open + Math.sqrt(4 * .62 ** 2 - 3 * open ** 2)) / 2 * along;
    dot[0] = Math.cos(a) * open + Math.cos(edge) * length;
    dot[1] = Math.sin(a) * open + Math.sin(edge) * length;
    dot[3] = length < open ? 1 : 0;
  },
  // A line of light passes over everything.
  scan(dot, time) {
    const gap = Math.abs(dot[0] - Math.sin(time * 1.1) * .95);
    if (gap < .09) { dot[3] = 1; dot[1] -= (1 - gap / .09) * .035; }
  },
  found(dot, time) {
    if (dot[3] > .5) dot[1] -= .03 + Math.sin(time * 2) * .02;
  },
  // Waves travel outward from the center.
  ripple(dot, time) {
    const r = Math.hypot(dot[0], dot[2]);
    if (r < .2) return;
    const wave = Math.sin(r * 11 - time * 3.2);
    dot[1] += wave * .075;
    if (wave > .72) dot[3] = 1;
  },
};
// Shapes seen from a steady angle instead of turning all the way around.
const pitches = { lens: .2, scan: .52, found: .52, ripple: .55 };

// Returns set(position): 0 shows the first shape, 1 the second, and values between blend them.
export function createDots(canvas, names, { still = false } = {}) {
  const ink = canvas.getContext("2d");
  const count = innerWidth < 740 ? 950 : 1600;
  const flat = names[0].startsWith("plan");
  const forms = names.map((name, k) => {
    const dots = shapes[name](count);
    if (!flat) {
      // Both views of the small world share an order, so only the chosen object moves.
      const random = seeded(31 + (name === "found" && names.includes("scan") ? names.indexOf("scan") : k));
      for (let i = dots.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [dots[i], dots[j]] = [dots[j], dots[i]];
      }
    }
    return dots;
  });
  const steady = names.some(name => name in pitches);
  const pitchOf = k => pitches[names[k]] ?? .38;
  const moves = names.map(name => living[name]);
  const spare = [[0, 0, 0, 0], [0, 0, 0, 0]];
  const alive = (k, i, seconds, slot) => {
    const dot = forms[k][i];
    if (!moves[k]) return dot;
    const copy = spare[slot];
    copy[0] = dot[0]; copy[1] = dot[1]; copy[2] = dot[2]; copy[3] = dot[3];
    moves[k](copy, seconds, tilt, dot);
    return copy;
  };
  const colors = ["#9cc8ec", "#5b9edd", "#2264bc", "#12458f"];
  const tilt = { x: 0, y: 0, goalX: 0, goalY: 0 };
  let width = 0, height = 0, target = 0, at = 0, turn = .5, last, frame, visible = false;

  function paint(time) {
    if (!width) return;
    const dt = last == null ? 0 : clamp(time - last, 0, 48);
    last = time;
    const ease = still ? 1 : 1 - Math.exp(-dt / 110);
    at += (target - at) * ease;
    tilt.x += (tilt.goalX - tilt.x) * ease * .6;
    tilt.y += (tilt.goalY - tilt.y) * ease * .6;
    turn += dt * .00022;
    const from = clamp(Math.floor(at), 0, forms.length - 1), to = Math.min(from + 1, forms.length - 1);
    const mix = at - from;
    const seconds = still ? 1.2 : time / 1000;
    const yaw = (steady ? Math.sin(turn * 1.8) * .26 : flat ? .5 + Math.sin(turn * 1.6) * .22 : turn + at * .55) + tilt.x * .5;
    const pitch = (flat ? .85 : steady ? pitchOf(from) + (pitchOf(to) - pitchOf(from)) * smooth(mix) : .38) + tilt.y * .3;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const scale = Math.min(width * .43, height * .41);
    const paths = colors.map(() => new Path2D());
    const swell = Math.sin(Math.PI * mix) * .16;
    for (let i = 0; i < count; i++) {
      const a = alive(from, i, seconds, 0), b = mix ? alive(to, i, seconds, 1) : a;
      // Dots leave one after another, so the change reads as a flow.
      const t = smooth(clamp(mix * 1.5 - (i % 97) / 97 * .5));
      const out = 1 + swell * Math.sin(i * 1.7);
      const x = (a[0] + (b[0] - a[0]) * t) * out, y = (a[1] + (b[1] - a[1]) * t) * out, z = (a[2] + (b[2] - a[2]) * t) * out;
      const hot = a[3] + (b[3] - a[3]) * t;
      const rx = x * cy + z * sy, rz = z * cy - x * sy;
      const ry = y * cp + rz * sp, depth = rz * cp - y * sp;
      const near = 3.4 / (3.4 - depth);
      const px = width / 2 + rx * scale * near, py = height / 2 + ry * scale * near;
      const radius = (width < 420 ? .8 : 1.05) * near * near * (1 + hot * .55);
      const path = paths[hot > .5 ? 3 : depth < -.35 ? 0 : depth < .3 ? 1 : 2];
      path.moveTo(px + radius, py);
      path.arc(px, py, radius, 0, TAU);
    }
    ink.clearRect(0, 0, width, height);
    paths.forEach((path, i) => { ink.fillStyle = colors[i]; ink.fill(path); });
  }
  function animate(time) {
    paint(time);
    frame = requestAnimationFrame(animate);
  }
  function update() {
    cancelAnimationFrame(frame);
    last = null;
    if (still) paint(0);
    else if (visible && !document.hidden) frame = requestAnimationFrame(animate);
  }
  new ResizeObserver(() => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const ratio = Math.min(2, devicePixelRatio);
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ink.setTransform(ratio, 0, 0, ratio, 0, 0);
    paint(performance.now());
  }).observe(canvas);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }).observe(canvas);
  document.addEventListener("visibilitychange", update);
  if (!still) {
    canvas.closest("section").addEventListener("pointermove", event => {
      if (event.pointerType === "touch") return;
      tilt.goalX = event.clientX / innerWidth - .5;
      tilt.goalY = event.clientY / innerHeight - .5;
    });
  }
  return position => {
    target = clamp(position, 0, forms.length - 1);
    if (still) paint(0);
  };
}
