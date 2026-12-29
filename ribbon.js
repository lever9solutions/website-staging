// Rows of dots along a folding ribbon. band() returns the space it may fill:
// { top, bottom, half }, where dots may rise beside content `half` px from center.
export function createRibbon(canvas, band) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const ink = canvas.getContext("2d");
  const colors = ["#205da9", "#3984d4", "#69addf"];
  const cursor = { x: 0, y: 0, targetX: 0, targetY: 0, strength: 0, active: false };
  let width = 0, height = 0, frame, last, visible = true, phase = 0, drift = 0;
  let waves = [], shape = 0, top, bottom, half;
  let lift = 0, liftTarget = 0, liftX = .5, liftGoal = .5;

  function paint(time) {
    if (!width) return;
    const dt = last == null ? 0 : Math.max(0, Math.min(48, time - last));
    last = time;
    phase += dt * .00055;
    const follow = 1 - Math.exp(-dt / 58);
    const settle = 1 - Math.exp(-dt / 165);
    const goal = band();
    if (top == null || reduce.matches) ({ top, bottom, half } = goal);
    top += (goal.top - top) * settle;
    bottom += (goal.bottom - bottom) * settle;
    half += (goal.half - half) * settle;
    cursor.x += (cursor.targetX - cursor.x) * follow;
    cursor.y += (cursor.targetY - cursor.y) * follow;
    cursor.strength += (Number(cursor.active) - cursor.strength) * (cursor.active ? follow : settle);
    drift += ((cursor.active ? cursor.x / width - .5 : 0) - drift) * settle;
    lift += (liftTarget - lift) * settle;
    liftX += (liftGoal - liftX) * settle;
    waves = waves.filter(wave => time < wave.start + wave.duration);

    const mobile = width < 740;
    const rows = mobile ? 20 : 32;
    const spacing = mobile ? 4.6 : 5;
    const space = Math.max(60, bottom - top);
    const middle = top + space / 2;
    const amplitude = Math.min(300, space * .87);
    const clearance = space * .48;
    const edgeLift = mobile ? 0 : Math.min(310, height * .38);
    const foldPhase = .52 * Math.sin(phase) + .16 * Math.sin(phase * .43);
    const ripplePhase = .75 * Math.sin(phase * .86 + 1) + .25 * Math.sin(phase * 1.65) + drift;
    const columns = [];
    for (let x = 0; x < width + spacing; x += spacing) {
      const u = x / width;
      const edge = Math.abs(u - .5) * 2;
      const margin = Math.max(0, (Math.abs(x - width / 2) - half) / Math.max(120, width / 2 - 274));
      let rise = lift * Math.exp(-26 * (u - liftX) ** 2), twist = 0, glow = rise * .55;
      for (const wave of waves) {
        const progress = Math.max(0, (time - wave.start) / wave.duration);
        if (wave.kind === "unfold") {
          const weight = Math.sin(Math.PI * progress) ** 2 * Math.exp(-10 * (edge - progress) ** 2);
          twist += weight * 1.8;
          rise += weight * Math.sin(u * Math.PI * (2 + wave.shape));
          glow += weight * .7;
        } else {
          const distance = Math.abs(x - wave.x) - progress * (260 + wave.shape * 65);
          const weight = Math.exp(-((distance / 68) ** 2)) * (1 - progress) ** 2;
          rise += weight * Math.sin(distance / 25) * 1.45;
          glow += weight;
        }
      }
      // Quick clicks blend into one swell instead of piling up.
      rise = 1.3 * Math.tanh(rise / 1.3);
      twist = 1.7 * Math.tanh(twist / 1.7);
      columns.push({ x, u, edge, margin, rise, twist, glow });
    }
    ink.clearRect(0, 0, width, height);
    for (let j = 0; j < rows; j++) {
      const v = j / (rows - 1);
      ink.fillStyle = colors[Math.floor(v * colors.length * .999)];
      ink.globalAlpha = (.18 + .54 * Math.sin(Math.PI * (.16 + v * .84))) * (mobile ? .8 : 1);
      ink.beginPath();
      for (const { x, u, edge, margin, rise, twist, glow } of columns) {
        const fold = Math.cos(2 * Math.PI * u + foldPhase + v * 1.76 - .94);
        const ripple = Math.sin(4 * Math.PI * u + v * 2.8 + ripplePhase);
        let y = middle + amplitude * (-fold * .19 + ripple * .19 + (v - .5) * .31)
          + edgeLift * margin ** 2 * (-.72 + ripple * .36)
          - Math.min(amplitude * .19, 36) * (rise + twist * (.5 - v));
        let px = x + 2.5 * Math.sin(v * 4 + phase + 8 * u);
        let radius = (.72 + .27 * edge + Math.min(1, glow) * .85) * (mobile ? .83 : 1);
        if (cursor.strength > .01 && Math.abs(px - cursor.x) < 135) {
          const dx = px - cursor.x, dy = y - cursor.y;
          const force = Math.max(0, 1 - Math.hypot(dx, dy) / 135) ** 2 * cursor.strength;
          px += dx * force * 1.28;
          y += dy * force * 1.28;
          radius += force * 1.25;
        }
        // Ease toward the limits so dots never pile into a straight line.
        const offset = y - middle;
        if (Math.abs(offset) > clearance * .65) {
          const tail = (Math.abs(offset) / clearance - .65) / .35;
          const bounded = middle + Math.sign(offset) * clearance * (.65 + .35 * Math.tanh(tail));
          y = bounded + (y - bounded) * (mobile ? 0 : Math.min(1, margin * 5));
        }
        ink.moveTo(px + radius, y);
        ink.arc(px, y, radius, 0, Math.PI * 2);
      }
      ink.fill();
    }
  }
  function animate(time) {
    paint(time);
    frame = requestAnimationFrame(animate);
  }
  function update() {
    cancelAnimationFrame(frame);
    last = null;
    if (reduce.matches) {
      cursor.active = false;
      cursor.strength = lift = drift = 0;
      waves = [];
      paint(0);
    } else if (visible && !document.hidden) frame = requestAnimationFrame(animate);
  }
  new ResizeObserver(() => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const scale = Math.min(2, devicePixelRatio);
    canvas.width = width * scale;
    canvas.height = height * scale;
    ink.setTransform(scale, 0, 0, scale, 0, 0);
    paint(performance.now());
  }).observe(canvas);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }).observe(canvas);
  document.addEventListener("visibilitychange", update);
  reduce.addEventListener("change", update);
  document.fonts.ready.then(() => { if (reduce.matches) paint(0); });

  function track(event) {
    const rect = canvas.getBoundingClientRect();
    cursor.targetX = event.clientX - rect.left;
    cursor.targetY = event.clientY - rect.top;
    if (cursor.strength < .01) { cursor.x = cursor.targetX; cursor.y = cursor.targetY; }
    cursor.active = !reduce.matches;
  }
  const release = () => { cursor.active = false; };
  const surface = canvas.parentElement;
  surface.addEventListener("pointermove", track);
  surface.addEventListener("pointerdown", event => {
    if (event.target.closest("a, button")) return;
    track(event);
    wave("tap");
  });
  surface.addEventListener("pointerleave", release);
  surface.addEventListener("pointercancel", release);
  surface.addEventListener("pointerup", event => { if (event.pointerType === "touch") release(); });

  function wave(kind) {
    if (reduce.matches) return;
    shape = (shape + 1) % 3;
    waves.push({ kind, shape, start: performance.now(), duration: [1050, 1280, 1160][shape], x: cursor.targetX });
    if (waves.length > 4) waves.shift();
  }
  return {
    wave,
    redraw: () => { if (reduce.matches) paint(0); },
    // Raise the dots below an element, or pass null to let them settle.
    lift(element) {
      liftTarget = element && !reduce.matches ? .9 : 0;
      if (!element) return;
      const rect = element.getBoundingClientRect();
      liftGoal = (rect.left + rect.width / 2) / width;
      if (lift < .05) liftX = liftGoal;
    },
  };
}
