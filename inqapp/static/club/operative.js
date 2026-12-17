// A live terminal portrait. Each cell has two weights, exposure and green
// reflectance, sampled once from the original design. No image is painted.
const weights = new URL("./operative.bin", import.meta.url);
let pending;
function field() {
  if (!pending)
    pending = fetch(weights)
      .then(async (response) => {
        const data = new Uint8Array(await response.arrayBuffer());
        if (!response.ok || data.length !== 132 * 118 * 2) throw Error("Invalid character field");
        return data;
      })
      .catch((error) => {
        pending = null;
        throw error;
      });
  return pending;
}
const symbols = "01A3C5E789#%<>[]+-=/X4:|1001010110F9";
const n = symbols.length;
const palette = ["#84bb9b", "#c2e7d1", "#f7fff0", "#6bd62a", "#abff27", "#efffbf"];
function makeFont() {
  const atlas = document.createElement("canvas");
  atlas.width = n * 16;
  atlas.height = palette.length * 22;
  const g = atlas.getContext("2d");
  g.textBaseline = "middle";
  g.textAlign = "center";
  g.font = 'bold 21px "Consolas", monospace';
  palette.forEach((color, row) => {
    g.fillStyle = color;
    for (let i = 0; i < n; i++) g.fillText(symbols[i], 8 + 16 * i, 12 + row * 22);
  });
  return atlas;
}

// The outline holds out the streams behind the hood. Traces of different
// thicknesses mark folds, the mechanical jaw, collar and shoulder armor.
const outline =
  "M900 313 Q903 299 929 278 L1070 122 Q1196 -8 1304 -6 Q1420 -9 1497 133 L1532 240 Q1579 308 1580 383 L1631 427 L1608 508 Q1671 549 1669 700 L1674 945 L942 945 L1001 852 L1075 760 L1001 682 L1076 615 L1063 586 L967 494 Q876 332 900 313Z";
const seams = [
  ["M900 319 L907 300 L1010 194 Q1157 18 1275 1 L1345 0 L1412 36", 2.1, 1],
  ["M902 304 L964 274 Q1060 222 1101 257 Q1275 319 1347 397 L1359 443 L1317 527 L1259 605", 1.4, 0.82],
  ["M906 344 Q954 494 996 511 L1066 588 L1076 617 M1001 682 L1076 617 L1170 561", 1.4, 0.88],
  [
    "M1080 396 L1087 442 L1161 548 L1191 550 L1219 555 L1290 514 M1100 389 L1100 456 M1157 395 L1228 354 M1137 442 L1152 395 L1157 395",
    1.3,
    0.7,
  ],
  [
    "M1141 440 L1179 428 L1259 366 M1141 440 L1190 539 L1184 460 L1256 409 M1225 543 L1240 481 L1281 455 L1305 450 L1297 497",
    1.1,
    0.8,
  ],
  ["M1001 682 L1046 668 L1277 532 L1328 492 M1055 920 L1145 789 L1240 674 M1250 773 L1274 613", 2, 0.97],
  [
    "M1273 933 Q1389 611 1580 570 L1642 573 M1231 941 Q1302 698 1490 556 M1374 925 Q1491 675 1633 637",
    1.55,
    0.65,
  ],
  ["M1286 229 L1341 161 L1358 183 L1309 247 Z M1458 718 L1527 697 L1508 717 L1461 736 Z", 1.2, 0.65],
];
const clamp = (v) => Math.min(1, Math.max(0, v));
const mod = (x, m) => x - Math.floor(x / m) * m;
function blend(a, b, t) {
  return a + (b - a) * t;
}
export function mountOperative(canvas) {
  if (!canvas) return () => {};
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const atlas = makeFont();
  // The fabric runs on a slower clock than the loose streams. Refresh a
  // different group of columns each frame and animate the edges at full rate.
  const fabric = document.createElement("canvas");
  fabric.width = 132 * 9;
  fabric.height = 118 * 12;
  const weave = fabric.getContext("2d");
  const hood = new Path2D(outline);
  const paths = seams.map(([d, w, a]) => [new Path2D(d), w, a]);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let seed = 7409;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  let data,
    width,
    height,
    sx,
    sy,
    tx,
    ty,
    frame,
    last = 0,
    t = 0,
    dead = false;
  const columns = Array.from({ length: 132 }, () => []);
  const loose = [];
  let step = -1;
  let mouse = 0,
    aim = 0;
  const streams = Array.from({ length: 119 }, (_, i) => ({
    x: i >= 100 ? 744 + (i - 100) * 13 + rand() * 7 : 427 + rand() * 1600,
    y: rand() * 1710,
    h: i % 4 === 0 ? 19 : 11 + rand() * 6,
    length: 10 + Math.floor(rand() * 32),
    speed: 55 + rand() * 124,
    alpha: i >= 100 ? 0.76 + rand() * 0.24 : 0.27 + rand() * 0.61,
    start: Math.floor(rand() * 900),
  }));
  const eject = Array.from({ length: 154 }, (_, i) => {
    const y = 10 + rand() * 930;
    const x = y < 398 ? 1352 + Math.sqrt(y / 398) * 205 : y < 520 ? 1547 + (y - 398) * 0.35 : 1605;
    return {
      x: x - rand() * 87,
      y,
      h: i % 5 ? 8 + rand() * 6 : 16,
      len: 7 + Math.floor(rand() * 18),
      speed: 68 + rand() * 225,
      offset: rand() * 590,
      alpha: 0.48 + rand() * 0.64,
    };
  });
  function print(id, color, x, y, w, h, opacity, target = ctx) {
    if (opacity < 0.025) return;
    target.globalAlpha = Math.min(1, opacity);
    target.drawImage(atlas, (id % n) * 16, 22 * color, 16, 22, x, y, w, h);
  }
  function glow(x, y, rx, ry, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, "rgba(87,243,0,0)");
    ctx.fillStyle = gradient;
    ctx.globalAlpha = 1;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  function rain() {
    glow(1080, 370, 461, 710, "rgba(71,156,17,.24)");
    glow(1480, 414, 450, 680, "rgba(113,216,17,.25)");
    for (const s of streams) {
      const end = mod(s.y + t * s.speed, 1710);
      const x = s.x + mouse * 8;
      const w = s.h * 0.58;
      const fade = clamp((x - 648) / 200);
      for (let j = 0; j < s.length; j++) {
        const y = end - j * s.h;
        if (y > 981 || y < -98) continue;
        const k = Math.floor(t * 4 + j * 12.1) + s.start;
        const alpha = s.alpha * fade * Math.pow(1 - j / s.length, 1.7);
        print(k, j === 0 ? 5 : j < 3 ? 4 : 3, x, y, w, s.h, alpha * (j < 3 ? 1 : 0.9));
      }
    }
  }
  function indexHood() {
    // Clip at cell boundaries once, so a complex mask never needs to be
    // applied to thousands of individual glyphs during a frame.
    ctx.resetTransform();
    for (let i = 0; i < 132; i++) {
      const x = 888 + i * 6;
      for (let j = 0; j < 118; j++) {
        const k = (j * 132 + i) * 2,
          power = data[k],
          g = data[k + 1];
        if (power < 5 && g < 4) continue;
        const y = j * 8;
        if (!ctx.isPointInPath(hood, x + 3, y + 4)) continue;
        const edge = y < 398 ? 1352 + Math.sqrt(y / 398) * 205 : y < 520 ? 1547 + (y - 398) * 0.35 : 1605;
        const release = Math.pow(clamp((x - edge + 64) / 110), 1.6);
        const color =
          g > power * 0.28 ? (power > 151 ? 5 : power > 47 ? 4 : 3) : power > 94 ? 2 : power > 38 ? 1 : 0;
        const shade = x < 1070 && y > 269 && y < 484 ? 0.53 : 1;
        const tone = shade * Math.pow(Math.max(0, power - 5) / 135, 0.74);
        const hash = i * 517 + j * 1117 + i * j * 19;
        const speed = (0.22 + mod(hash * 0.018, 0.48)) * (0.33 + mod(i * 13.77, 0.95)) * 7;
        const cell = { i, x, y, release, color, tone, hash, speed, highlight: power > 19 ? 0.77 : 0.12 };
        if (release > 0) loose.push(cell);
        else columns[i].push(cell);
      }
    }
  }
  function character(cell, embedded) {
    const { i, x, y, release, color, tone, hash, speed, highlight } = cell;
    const scan = mod(i * 127.35 + t * (78 + mod(i * 19, 111)), 1350);
    const pulse = Math.max(0, 1 - Math.abs(scan - y) / 115);
    const opacity = tone * (1.2 + 0.28 * pulse) + pulse * pulse * highlight;
    const id = hash + Math.floor(t * speed);
    if (embedded) print(id, pulse > 0.8 ? 5 : color, i * 9, y * 1.5, 9, 12, opacity, weave);
    else {
      // Stagger rows into sliding fragments at the cloth edge.
      const shift = release * mod(172 * t + mod(y * 48.4175, 430), 150);
      print(id, pulse > 0.8 ? 5 : color, x + shift, y, 6.6, 8.6, opacity);
    }
  }
  function body() {
    ctx.fillStyle = "#010501";
    ctx.globalAlpha = 1;
    ctx.fill(hood);
    ctx.save();
    glow(1032, 170, 411, 421, "rgba(58,110,19,.15)");
    for (let i = Math.max(0, step); i < columns.length; i += step < 0 ? 1 : 5) {
      weave.clearRect(i * 9, 0, 9, fabric.height);
      for (const cell of columns[i]) character(cell, true);
    }
    step = (step + 1) % 5;
    ctx.globalAlpha = 1;
    ctx.drawImage(fabric, 888, 0, 132 * 6, 118 * 8);
    for (const cell of loose) character(cell, false);
    // Brighter descending strings break across folds of the garment.
    for (let i = 0; i < 37; i++) {
      const x = 910 + mod(i * 163.12, 735);
      const y = mod(t * (68 + mod(i * 13.8, 123)) + i * 143.73, 1310);
      for (let j = 0; j < 23; j++) {
        const yj = y - j * 13;
        if (yj > 938 || yj <= 0) continue;
        const index = (Math.floor(yj / 8) * 132 + Math.floor((x - 888) / 6)) * 2;
        print(
          i * 11 + j * 17 + Math.floor(t * 6),
          j ? 4 : 5,
          x,
          yj,
          8,
          13,
          (1 - j / 23) * (0.08 + 0.86 * clamp(data[index] / 90)),
        );
      }
    }
    ctx.restore();
    ctx.save();
    ctx.lineCap = "round";
    ctx.setLineDash([21, 2, 9, 6, 2, 3, 7, 2]);
    ctx.lineDashOffset = -t * 6;
    for (let i = 0; i < paths.length; i++) {
      const [path, w, a] = paths[i];
      ctx.lineWidth = w;
      ctx.globalAlpha = a;
      ctx.strokeStyle = i === 0 || i === 2 || i === 7 ? "#bbff43" : "#c2e99a";
      ctx.stroke(path);
    }
    ctx.restore();
  }
  function disintegrate() {
    for (const stream of eject) {
      const p = mod(t * stream.speed + stream.offset, 590);
      const w = stream.h * 0.67;
      const y = stream.y + Math.sin(t * 1.5 + stream.x) * 1.5;
      for (let j = 0; j < stream.len; j++) {
        const drift = p - j * w;
        if (drift < 0) break;
        const x = stream.x + drift;
        const a =
          stream.alpha * (1 - (0.83 * j) / stream.len) * clamp(drift / 35) * clamp(1 - (x - 1660) / 230);
        const index = 31 * j + Math.floor(stream.offset + t * 9);
        print(index, j === 0 ? 5 : j < 7 ? 4 : 3, x, y, w, stream.h, a);
        if ((j + Math.floor(stream.offset)) % 9 === 0) {
          ctx.fillStyle = "#abff26";
          ctx.globalAlpha = Math.max(0, a * 0.47);
          ctx.fillRect(x - w * 1.75, y + stream.h * 0.79, w * 2.74, 1.55);
        }
        if (stream.offset % 9 < 1.2 && j < 3) {
          ctx.fillStyle = "#c3ff34";
          ctx.globalAlpha = Math.min(1, a * 0.61);
          ctx.fillRect(x, y + stream.h * 0.31, w * 0.8, stream.h * 0.52);
        }
      }
    }
  }
  function visor() {
    const strength = 0.86 + 0.11 * Math.sin(t * 2.6) + 0.03 * Math.cos(t * 6.6);
    glow(1100, 374, 175, 72, "rgba(105,255,0,.27)");
    glow(959, 375, 338, 3.4, "rgba(171,255,17,.9)");
    glow(1097, 376, 64, 19, "rgba(149,255,0,.76)");
    ctx.save();
    ctx.translate(1079, 373);
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(25, -1);
    ctx.lineTo(138, -36);
    ctx.lineTo(134, -27);
    ctx.lineTo(24, 7);
    ctx.lineTo(6, 8);
    ctx.closePath();
    ctx.globalAlpha = strength;
    ctx.shadowBlur = 22 * sx;
    ctx.shadowColor = "#94ff00";
    ctx.fillStyle = "#b5ff16";
    ctx.fill();
    ctx.shadowBlur = 5 * sx;
    ctx.fillStyle = "#f5ffef";
    ctx.fill();
    ctx.restore();
  }
  function draw() {
    ctx.resetTransform();
    ctx.clearRect(0, 0, width, height);
    ctx.setTransform(sx, 0, 0, sy, tx, ty);
    rain();
    const lift = Math.sin(t * 1.7) * 2.7;
    ctx.translate(3.3 * Math.sin(0.57 * t) - mouse * 9, lift);
    body();
    disintegrate();
    visor();
    ctx.resetTransform();
    ctx.globalAlpha = 1;
    const end = ty + 935 * sy;
    if (end < height - 4) {
      const fade = ctx.createLinearGradient(0, end - 94 * sy, 0, end);
      fade.addColorStop(0, "transparent");
      fade.addColorStop(1, "black");
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = fade;
      ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = "source-over";
    }
  }
  function render(now) {
    if (dead || document.hidden || !data) return;
    if (!motion.matches) {
      frame = requestAnimationFrame(render);
      if (last && now - last < 32) return;
      const dt = Math.min(0.08, (now - last) * 0.001);
      t += dt;
      mouse = blend(mouse, aim, 1 - Math.exp(-dt * 3.6));
      last = now;
    }
    draw();
  }
  function refresh() {
    cancelAnimationFrame(frame);
    last = 0;
    if (!dead && !document.hidden && data) frame = requestAnimationFrame(render);
  }
  function resize() {
    const ratio = Math.min(
      2,
      Math.max(1.22, devicePixelRatio),
      Math.sqrt(1900000 / Math.max(1, canvas.clientWidth * canvas.clientHeight)),
    );
    width = canvas.width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    height = canvas.height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    sx = Math.min(width / 1060, height / 870);
    sy = Math.min(height / 938, sx * 1.19);
    tx = width * 0.5 - 1248 * sx;
    ty = Math.max(0, (height - 944 * sy) / 2);
    refresh();
  }
  function move(event) {
    aim = (2 * event.clientX) / innerWidth - 1;
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  motion.addEventListener("change", refresh);
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("pointermove", move, { passive: true });
  field()
    .then((values) => {
      if (!dead) {
        data = values;
        indexHood();
        refresh();
      }
    })
    .catch((error) => {
      if (!dead) console.warn("Code portrait unavailable", error);
    });
  return () => {
    dead = true;
    cancelAnimationFrame(frame);
    observer.disconnect();
    motion.removeEventListener("change", refresh);
    document.removeEventListener("visibilitychange", refresh);
    window.removeEventListener("pointermove", move);
  };
}
