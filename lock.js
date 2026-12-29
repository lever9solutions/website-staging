// Draws the padlock line by line. `progress` runs from 0 (outline only) to 1 (complete).
const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const artwork = new Image();
const lockLayers = new WeakMap();
export const lockReady = new Promise(resolve => { artwork.onload = resolve; });
artwork.src = "public/security-lock.webp";

function prepare(canvas) {
  const ratio = Math.min(2, devicePixelRatio);
  const width = Math.max(1, canvas.clientWidth), height = Math.max(1, canvas.clientHeight);
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  const context = canvas.getContext("2d");
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  return { context, width, height };
}

export function drawLock(canvas, progress = 0) {
  if (!artwork.complete || !artwork.naturalWidth) return;
  const { context, width, height } = prepare(canvas);

  const amount = clamp(progress);
  const imageWidth = artwork.width;
  const imageHeight = artwork.height;
  const sourceX = imageWidth * .18;
  const sourceY = imageHeight * .055;
  const sourceWidth = imageWidth * .64;
  const sourceHeight = imageHeight * .82;
  const sourceAspect = sourceWidth / sourceHeight;
  const drawWidth = Math.min(width * .96, height * .92 * sourceAspect);
  const drawHeight = drawWidth / sourceAspect;
  const drawX = (width - drawWidth) / 2;
  const drawY = (height - drawHeight) / 2;
  const smooth = (value) => value * value * (3 - 2 * value);
  const point = (x, y) => ({ x: drawX + x * drawWidth, y: drawY + y * drawHeight });
  const points = (coordinates) => coordinates.map(([x, y]) => point(x, y));
  const arc = (centerX, centerY, radiusX, radiusY, start, end, steps = 40) => Array.from(
    { length: steps + 1 },
    (_, index) => {
      const angle = start + (end - start) * (index / steps);
      return point(centerX + Math.cos(angle) * radiusX, centerY + Math.sin(angle) * radiusY);
    },
  );
  const tracePartial = (targetContext, pathPoints, localProgress, closed = false) => {
    const route = closed ? [...pathPoints, pathPoints[0]] : pathPoints;
    const lengths = route.slice(1).map((pathPoint, index) => Math.hypot(
      pathPoint.x - route[index].x,
      pathPoint.y - route[index].y,
    ));
    const totalLength = lengths.reduce((total, length) => total + length, 0);
    let remaining = totalLength * clamp(localProgress);
    let endpoint = route[0];
    targetContext.beginPath();
    targetContext.moveTo(route[0].x, route[0].y);
    for (let index = 0; index < lengths.length; index += 1) {
      const from = route[index];
      const to = route[index + 1];
      if (remaining >= lengths[index]) {
        targetContext.lineTo(to.x, to.y);
        endpoint = to;
        remaining -= lengths[index];
        continue;
      }
      const ratio = lengths[index] ? remaining / lengths[index] : 0;
      endpoint = {
        x: from.x + (to.x - from.x) * ratio,
        y: from.y + (to.y - from.y) * ratio,
      };
      targetContext.lineTo(endpoint.x, endpoint.y);
      break;
    }
    return endpoint;
  };

  const drawArtwork = (alpha, filter = "none") => {
    context.save();
    context.globalCompositeOperation = "source-over";
    context.globalAlpha = alpha;
    context.filter = filter;
    context.drawImage(
      artwork,
      sourceX,
      sourceY,
      sourceWidth,
      sourceHeight,
      drawX,
      drawY,
      drawWidth,
      drawHeight,
    );
    context.restore();
  };

  drawArtwork(.07);

  const outerShackle = [
    point(.27, .43),
    point(.27, .24),
    ...arc(.5, .24, .23, .2, Math.PI, Math.PI * 2),
    point(.73, .43),
  ];
  const middleShackle = [
    point(.3, .43),
    point(.3, .245),
    ...arc(.5, .245, .2, .165, Math.PI, Math.PI * 2),
    point(.7, .43),
  ];
  const innerShackle = [
    point(.34, .43),
    point(.34, .25),
    ...arc(.5, .25, .16, .13, Math.PI, Math.PI * 2),
    point(.66, .43),
  ];
  const outerHousing = points([
    [.16, .43], [.1, .49], [.1, .82], [.16, .9],
    [.84, .9], [.9, .82], [.9, .49], [.84, .43],
  ]);
  const innerHousing = points([
    [.18, .455], [.125, .505], [.125, .8], [.18, .875],
    [.82, .875], [.875, .8], [.875, .505], [.82, .455],
  ]);
  const leftArmor = points([
    [.18, .47], [.13, .52], [.13, .59], [.21, .66],
    [.21, .77], [.145, .83], [.19, .86], [.27, .86],
    [.31, .81], [.31, .55], [.25, .47],
  ]);
  const rightArmor = leftArmor.map((pathPoint) => ({
    x: drawX + drawWidth - (pathPoint.x - drawX),
    y: pathPoint.y,
  }));
  const tracePaths = [
    { path: outerShackle, start: .01, end: .28 },
    { path: middleShackle, start: .05, end: .31 },
    { path: innerShackle, start: .09, end: .34 },
    { path: points([[.23, .43], [.23, .39], [.31, .39], [.31, .43]]), start: .19, end: .34, closed: true },
    { path: points([[.69, .43], [.69, .39], [.77, .39], [.77, .43]]), start: .21, end: .36, closed: true },
    { path: outerHousing, start: .26, end: .54, closed: true },
    { path: innerHousing, start: .31, end: .58, closed: true },
    { path: leftArmor, start: .39, end: .66, closed: true },
    { path: rightArmor, start: .42, end: .69, closed: true },
    { path: points([[.24, .45], [.76, .45], [.7, .55], [.3, .55]]), start: .46, end: .65, closed: true },
    { path: points([[.3, .55], [.3, .81], [.26, .86]]), start: .5, end: .69 },
    { path: points([[.7, .55], [.7, .81], [.74, .86]]), start: .52, end: .71 },
    { path: points([[.28, .84], [.72, .84], [.76, .88], [.24, .88]]), start: .57, end: .75, closed: true },
    { path: arc(.5, .69, .15, .15, -Math.PI / 2, Math.PI * 1.5, 56), start: .58, end: .8, closed: true },
    { path: arc(.5, .69, .12, .12, -Math.PI / 2, Math.PI * 1.5, 48), start: .63, end: .84, closed: true },
    { path: arc(.5, .69, .064, .064, -Math.PI / 2, Math.PI * 1.5, 36), start: .7, end: .88, closed: true },
    { path: points([[.47, .735], [.47, .81], [.53, .81], [.53, .735]]), start: .76, end: .91 },
    { path: arc(.17, .5, .014, .014, 0, Math.PI * 2, 18), start: .73, end: .83, closed: true },
    { path: arc(.83, .5, .014, .014, 0, Math.PI * 2, 18), start: .75, end: .85, closed: true },
    { path: arc(.17, .81, .014, .014, 0, Math.PI * 2, 18), start: .77, end: .87, closed: true },
    { path: arc(.83, .81, .014, .014, 0, Math.PI * 2, 18), start: .79, end: .89, closed: true },
  ];
  for (let index = 0; index < 9; index += 1) {
    const y = .57 + index * .023;
    tracePaths.push({ path: points([[.1, y], [.17, y]]), start: .68 + index * .012, end: .83 + index * .012 });
    tracePaths.push({ path: points([[.83, y], [.9, y]]), start: .69 + index * .012, end: .84 + index * .012 });
  }
  tracePaths.push(
    { path: points([[.42, .48], [.58, .48]]), start: .8, end: .92 },
    { path: points([[.4, .84], [.6, .84]]), start: .82, end: .94 },
  );

  let layers = lockLayers.get(canvas);
  if (!layers) {
    layers = {
      maskCanvas: document.createElement("canvas"),
      revealedArtwork: document.createElement("canvas"),
    };
    lockLayers.set(canvas, layers);
  }
  const layerWidth = Math.max(1, Math.round(width));
  const layerHeight = Math.max(1, Math.round(height));
  const { maskCanvas, revealedArtwork } = layers;
  if (maskCanvas.width !== layerWidth || maskCanvas.height !== layerHeight) {
    maskCanvas.width = layerWidth;
    maskCanvas.height = layerHeight;
    revealedArtwork.width = layerWidth;
    revealedArtwork.height = layerHeight;
  }
  const maskContext = maskCanvas.getContext("2d");
  maskContext.clearRect(0, 0, layerWidth, layerHeight);
  maskContext.lineCap = "round";
  maskContext.lineJoin = "round";
  maskContext.lineWidth = Math.max(12, drawWidth * .04);
  maskContext.strokeStyle = "#fff";

  let tracer = null;
  tracePaths.forEach(({ path, start, end, closed }) => {
    const local = smooth(clamp((amount - start) / (end - start)));
    if (local <= 0) return;
    const endpoint = tracePartial(maskContext, path, local, closed);
    maskContext.stroke();
    if (local < 1) tracer = endpoint;
  });

  const revealedContext = revealedArtwork.getContext("2d");
  revealedContext.globalCompositeOperation = "source-over";
  revealedContext.clearRect(0, 0, layerWidth, layerHeight);
  revealedContext.drawImage(
    artwork,
    sourceX,
    sourceY,
    sourceWidth,
    sourceHeight,
    drawX,
    drawY,
    drawWidth,
    drawHeight,
  );
  revealedContext.globalCompositeOperation = "destination-in";
  revealedContext.drawImage(maskCanvas, 0, 0);
  context.save();
  context.globalCompositeOperation = "source-over";
  context.globalAlpha = 1;
  context.drawImage(revealedArtwork, 0, 0);
  context.restore();

  const completion = smooth(clamp((amount - .91) / .09));
  if (completion > 0) {
    drawArtwork(completion * .5);
  }

  if (tracer) {
    context.save();
    context.globalCompositeOperation = "source-over";
    context.strokeStyle = "rgba(83, 159, 255, .5)";
    context.lineWidth = .7;
    context.beginPath();
    context.moveTo(tracer.x - 9, tracer.y);
    context.lineTo(tracer.x + 9, tracer.y);
    context.moveTo(tracer.x, tracer.y - 9);
    context.lineTo(tracer.x, tracer.y + 9);
    context.stroke();
    context.shadowColor = "rgba(83, 159, 255, .95)";
    context.shadowBlur = 10;
    context.fillStyle = "rgba(133, 194, 255, .96)";
    context.beginPath();
    context.arc(tracer.x, tracer.y, 1.8, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }
}
