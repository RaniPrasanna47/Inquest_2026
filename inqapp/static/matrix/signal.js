// Torus knots drawn as illuminated scan points. Each clue has its own winding.
(() => {
  const canvas = document.getElementById("signal-art");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const tau = 2 * Math.PI,
    sin = Math.sin,
    cos = Math.cos;
  const level = (Number(canvas.dataset.index) - 1) % 3;
  const [p, q] = [
    [2, 3],
    [2, 5],
    [3, 4],
  ][level] || [2, 3];
  const knot = (t) => [
    (0.53 + 0.235 * cos(q * t)) * cos(p * t),
    (0.53 + 0.235 * cos(q * t)) * sin(p * t),
    0.34 * sin(q * t),
  ];
  const normalize = (arr) => {
    const length = Math.hypot(...arr);
    return arr.map((x) => x / length);
  };
  const points = [];
  for (let n = 0; n < 320; n++) {
    const t = (tau * n) / 320,
      center = knot(t);
    const [a, b, c] = normalize(knot(t + 0.001).map((x, i) => x - center[i]));
    const [x, y] = normalize([b, -a]);
    const r = 0.139 + 0.032 * sin(3 * t);
    for (let j = 0; j < 28; j++) {
      const angle = (j * tau) / 28 + t;
      const u = cos(angle) * r,
        v = sin(angle) * r;
      points.push([
        center[0] + u * x - v * c * y,
        center[1] + u * y + v * c * x,
        center[2] + v * (a * y - b * x),
        0.65 + sin(4 * t + angle) * 0.3,
      ]);
    }
  }
  let last = 0,
    frame,
    visible = false,
    tx = 0,
    ty = 0,
    rx = 0,
    ry = 0;
  const colors = Array.from(
    { length: 24 },
    (_, i) => "hsla(" + (98 - i) + ",100%," + (34 + i * 1.83) + "%," + (0.13 + i * 0.037) + ")",
  );
  function draw(t) {
    const s = canvas.width / 2;
    ctx.setTransform(s, 0, 0, s, s, s);
    ctx.clearRect(-1, -1, 2, 2);
    ctx.lineWidth = 1 / s;
    ctx.strokeStyle = "#b9ff5333";
    ctx.beginPath();
    ctx.arc(0, 0, 0.954, 0, tau);
    ctx.stroke();
    for (let i = 0; i < 120; i++) {
      const angle = (i * tau) / 120;
      const r = i % 10 === 0 ? 0.885 : 0.921;
      ctx.beginPath();
      ctx.moveTo(r * cos(angle), r * sin(angle));
      ctx.lineTo(0.936 * cos(angle), 0.936 * sin(angle));
      ctx.stroke();
    }
    ctx.fillStyle = "#adff2f";
    ctx.beginPath();
    ctx.arc(0.954 * cos(t), 0.954 * sin(t), 0.009, 0, tau);
    ctx.fill();
    rx += (tx - rx) * 0.085;
    ry += (ty - ry) * 0.085;
    const spin = t * 0.34 + rx + level * 0.9,
      tilt = 0.63 + 0.21 * cos(t * 0.48) + ry;
    const a = sin(spin),
      b = cos(spin),
      c = sin(tilt),
      d = cos(tilt);
    const tw = sin(t * 0.23),
      tu = cos(t * 0.23);
    for (const point of points) {
      const x = point[0] * b + point[2] * a,
        y = point[1],
        z = point[2] * b - point[0] * a;
      const h = y * d - z * c,
        depth = z * d + y * c;
      const scale = 0.855 / (1 - depth * 0.16);
      const intensity = Math.max(0, Math.min(23, Math.floor(8 + depth * 13 + point[3] * 7)));
      const size = 0.0034 + intensity * 0.00028;
      ctx.fillStyle = colors[intensity];
      ctx.fillRect((x * tu - h * tw) * scale, (h * tu + x * tw) * scale, size, size);
    }
  }
  function loop(t) {
    if (t - last > 40) {
      last = t;
      draw(t / 1000);
    }
    frame = requestAnimationFrame(loop);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (document.hidden || !visible) return;
    canvas.width = canvas.height = Math.min(
      1200,
      Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio)),
    );
    if (reduced.matches) draw(0.8);
    else frame = requestAnimationFrame(loop);
  }
  canvas.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect();
    tx = (e.clientX - r.left) / r.width - 0.5;
    ty = (e.clientY - r.top) / r.height - 0.5;
  });
  canvas.addEventListener("pointerleave", () => {
    tx = ty = 0;
  });
  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    sync();
  }).observe(canvas);
  new ResizeObserver(sync).observe(canvas);
  document.addEventListener("visibilitychange", sync);
  reduced.addEventListener("change", sync);
})();
