import { initialRoute, isInner, updateView, connectRoutes } from "./routes.js?v=6";
import { showPortrait } from "./portrait.js?v=6";
import { club } from "./club.js?v=4";
import { Scene, clamp, mix } from "./scene.js?v=6";
import { sound, resumeSound, count, setSound } from "./frame.js?v=6";
import { Portal } from "./portal.js?v=5";
import { $, all, page, build, mobile, reduced, setTitle } from "./pages.js?v=4";

const body = document.body,
  gate = $("#entry"),
  ui = $("#ui");
const scene = new Scene($("#world"));
const now = () => performance.now() / 1000;
const motion = !reduced;
const state = {
  route: "home",
  time: 0,
  phase: 0,
  move: 0,
  x: 0,
  y: 0,
  pressure: 0,
  radius: 2,
  amplitude: 0,
  scroll: 0,
  idle: false,
  motion,
  lines: [],
  focus: [0, 0.5, 0.1],
  brightness: 1,
};
const pointer = { x: 0, y: 0, px: innerWidth / 2, py: innerHeight / 2, speed: 0, time: now() };
let entered = false,
  started = 0,
  last = 0,
  viewStart = 0,
  previousInput = 0,
  leaving = 0,
  stopPortrait;
let pulseStart = -100,
  pulseForce = 0,
  down = null,
  title = [],
  booting = true;
const chars = "▓|&_+<>░[]/▒";

function decode(text, t, duration = 1) {
  if (reduced || t >= duration) return text;
  const k = clamp((t / duration - 0.1) / 0.9) * text.length;
  const tick = Math.floor(Math.max(0, t) * 16);
  return Array.from(text, (v, i) =>
    i < k || /\s/.test(v) ? v : chars[(tick * (i + 7) + i * i + 2) % chars.length],
  ).join("");
}
const scrambles = new WeakMap();
function scramble(el, delay = 0, duration = 0.5) {
  if (!el || reduced) return;
  const label = el.dataset.original ?? el.textContent;
  el.dataset.original = label;
  if (!el.getAttribute("aria-label")) el.setAttribute("aria-label", label);
  const begin = now() + delay;
  const previous = scrambles.get(el);
  if (previous) cancelAnimationFrame(previous);
  const update = () => {
    if (!el.isConnected) return;
    const t = now() - begin;
    el.textContent = decode(label, t, duration);
    if (t < duration) scrambles.set(el, requestAnimationFrame(update));
  };
  update();
}

const skipIntro = Boolean(
  !gate ||
  location.hash ||
  location.search ||
  (document.referrer && new URL(document.referrer).origin === location.origin),
);
const portal = skipIntro ? null : new Portal($("#aperture"));
// Anchor the green scan to the mark itself, independent of the portal's camera.
if (!skipIntro) {
  const brand = $("#brand");
  let clearTouch;
  function scan(event) {
    if (entered) return;
    clearTimeout(clearTouch);
    const rect = brand.getBoundingClientRect();
    const x = clamp((event.clientX - rect.left) / rect.width);
    const y = clamp((event.clientY - rect.top) / rect.height);
    brand.style.setProperty("--scan-x", (x * 100).toFixed(2) + "%");
    brand.style.setProperty("--scan-y", (7 + y * 83).toFixed(2) + "%");
    brand.classList.add("scanning");
  }
  function reset(event) {
    clearTimeout(clearTouch);
    const clear = () => brand.classList.remove("scanning");
    if (event.pointerType === "touch" && event.type !== "pointercancel")
      clearTouch = setTimeout(clear, 480);
    else clear();
  }
  for (const type of ["pointerenter", "pointerdown", "pointermove"]) brand.addEventListener(type, scan);
  brand.addEventListener("pointerleave", reset);
  brand.addEventListener("pointercancel", reset);
  brand.addEventListener("pointerup", (e) => { if (e.pointerType === "touch") reset(e); });
}
const two = (n) => String(n).padStart(2, "0");
function clock() {
  const d = new Date(),
    offset = -d.getTimezoneOffset();
  $("#date").textContent = [d.getFullYear(), two(d.getMonth() + 1), two(d.getDate())].join(".");
  $(".clock time").textContent =
    [d.getHours(), d.getMinutes(), d.getSeconds()].map(two).join(":") +
    "." +
    String(d.getMilliseconds()).padStart(3, "0");
  $("#zone").textContent =
    "UTC" +
    (offset >= 0 ? "+" : "-") +
    two(Math.floor(Math.abs(offset) / 60)) +
    ":" +
    two(Math.abs(offset) % 60);
}
function meter(t) {
  const n = Math.round(t * 24);
  $("#meter").textContent =
    "[" + "▓".repeat(n) + "░".repeat(24 - n) + "] " + String(Math.round(t * 100)).padStart(3, "0") + "%";
}
const bootStart = now();
let fontsReady = false;
Promise.all([
  document.fonts.load("600 70px Nohemi"),
  document.fonts.load("500 20px Nohemi"),
  document.fonts.load("16px Inter"),
])
  .catch(() => {})
  .finally(() => {
    fontsReady = true;
    if (entered) measure();
  });
function boot() {
  const elapsed = now() - bootStart;
  if (entered) return;
  clock();
  const t = reduced ? 1 : Math.min(fontsReady || elapsed > 1.5 ? 1 : 0.94, clamp(elapsed / 1.08));
  if (booting) {
    meter(t);
    if (t === 1) {
      booting = false;
      gate.classList.add("ready");
      $("#status").textContent = "[ OK ] SIGNAL LOCKED";
      scramble($("#status"), 0, 0.42);
      scramble($("#enter span"), 0, 0.38);
    }
  }
  setTimeout(boot, 85);
}
function orbit() {
  const age = entered ? now() - started : 0;
  if (age > 1.48 || !portal) return;
  portal.draw({
    time: now() - bootStart + 1,
    x: pointer.x,
    y: pointer.y,
    motion,
    pressure: clamp(age / 0.95),
    level: 0,
  });
  if (motion) requestAnimationFrame(orbit);
}

const ring = $("#cursor b"),
  dot = $("#cursor i"),
  cursor = $("#cursor");
let rx = 0,
  ry = 0,
  cursorActive = false;
function moveCursor() {
  rx = mix(rx, pointer.px, 0.31);
  ry = mix(ry, pointer.py, 0.31);
  ring.style.transform = "translate(" + rx + "px," + ry + "px)";
  cursorActive = Math.abs(rx - pointer.px) + Math.abs(ry - pointer.py) > 0.5;
  if (cursorActive) requestAnimationFrame(moveCursor);
}
function wake(e) {
  previousInput = now();
  if (state.idle) {
    if (state.route === "immersive") {
      if (e.type === "pointermove" && previousInput - viewStart < 0.55) return;
      location.hash = "/";
    }
    state.idle = false;
    body.classList.remove("idle");
    ui.inert = false;
    clearNotes();
  }
}
document.addEventListener("pointermove", (e) => {
  if (!state.idle || Math.abs(e.movementX) + Math.abs(e.movementY) > 1) wake(e);
  const t = now(),
    dx = e.clientX - pointer.px,
    dy = e.clientY - pointer.py;
  const speed = clamp(Math.hypot(dx, dy) / Math.max(12, (t - pointer.time) * 1000) / 2.5);
  pointer.px = e.clientX;
  pointer.py = e.clientY;
  pointer.time = t;
  pointer.speed = Math.max(speed, pointer.speed);
  pointer.x = (2 * e.clientX) / innerWidth - 1;
  pointer.y = 1 - (2 * e.clientY) / innerHeight;
  if (entered) sound.move(pointer.x, pointer.y, speed);
  if (e.pointerType === "mouse" && motion) {
    if (!body.classList.contains("custom")) {
      rx = e.clientX;
      ry = e.clientY;
    }
    body.classList.add("custom");
    dot.style.transform = "translate(" + e.clientX + "px," + e.clientY + "px)";
    if (!cursorActive) moveCursor();
  } else body.classList.remove("custom");
});
document.documentElement.addEventListener("pointerleave", () => {
  body.classList.remove("custom");
  pointer.x = pointer.y = 0;
  release();
});
document.addEventListener("pointerover", (e) => {
  const link = e.target.closest("a,button");
  cursor.classList.toggle("hover", !!link || !!e.target.closest("#brand"));
  if (link && !link.contains(e.relatedTarget) && e.pointerType === "mouse") {
    if (entered) sound.hover();
    scramble(link.matches("[data-fx]") ? link : link.querySelector("[data-fx]"), 0, 0.37);
  }
});
function startPulse(force) {
  if (reduced) return;
  pulseStart = now();
  pulseForce = force;
}
function release() {
  if (down === null) return;
  startPulse(0.03 + 0.1 * clamp((now() - down) / 1.6));
  down = null;
}
document.addEventListener("pointerdown", (e) => {
  const wasIdle = state.idle;
  wake(e);
  if (e.pointerType !== "mouse") body.classList.remove("custom");
  if (
    !wasIdle &&
    motion &&
    entered &&
    ["home", "club"].includes(state.route) &&
    e.button === 0 &&
    !e.target.closest("a,button") &&
    !gate?.contains(e.target)
  ) {
    down = now();
  }
});
for (const name of ["pointerup", "pointercancel", "blur"]) window.addEventListener(name, release);

// Ease wheel movement on the long pages. Touch, keyboard and focus scrolling
// stay native. Stop easing when a different input source takes over.
let scrollTarget = null;
const cancelScroll = () => {
  scrollTarget = null;
};
for (const name of ["pointerdown", "keydown", "resize"]) window.addEventListener(name, cancelScroll);
page.addEventListener(
  "wheel",
  (e) => {
    if (state.interior || reduced || e.ctrlKey || !e.deltaY || page.scrollHeight === page.clientHeight) return;
    e.preventDefault();
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? page.clientHeight : 1;
    scrollTarget = clamp(
      (scrollTarget ?? page.scrollTop) + e.deltaY * unit * 1.2,
      0,
      page.scrollHeight - page.clientHeight,
    );
  },
  { passive: false },
);
document.addEventListener("click", (e) => {
  if (entered && e.target.closest("a,button") && !gate?.contains(e.target) && !e.target.closest("#sound"))
    sound.click();
});
window.addEventListener("deviceorientation", (e) => {
  if (entered && motion && e.gamma != null && matchMedia("(pointer:coarse)").matches) {
    pointer.x = clamp(e.gamma / 14, -1, 1);
    pointer.y = clamp((40 - e.beta) / 14, -1, 1);
  }
});
document.addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || $("dialog[open]") || e.defaultPrevented) return;
  if (!entered) {
    if (e.key === "Enter" && !e.target.closest?.("button")) {
      e.preventDefault();
      enter();
    }
    return;
  }
  if (state.idle) {
    wake(e);
    return;
  }
  previousInput = now();
  if (e.key === "Escape" && state.route !== "home" && !e.target.closest("input,textarea,select")) goHome();
  if (
    e.code === "Space" &&
    ["home", "club"].includes(state.route) &&
    !e.target.closest("a,button") &&
    motion
  ) {
    e.preventDefault();
    if (down === null) down = now();
  }
});
document.addEventListener("keyup", (e) => {
  if (e.code === "Space") release();
});
window.addEventListener("wheel", wake, { passive: true });

let noteIndex = 0,
  nextNote = 0;
function clearNotes() {
  $("#notes").replaceChildren();
  nextNote = now() + 1;
}
function addNote(t) {
  const mobileView = mobile();
  const positions = state.idle
    ? [
        [0.08, 0.23],
        [0.62, 0.16],
        [0.53, 0.68],
        [0.12, 0.75],
      ]
    : mobileView
      ? [
          [0.52, 0.235],
          [0.04, 0.178],
          [0.5, 0.595],
          [0.08, 0.63],
        ]
      : [
          [0.74, 0.68],
          [0.74, 0.282],
          [0.038, 0.31],
          [0.115, 0.72],
        ];
  const [nx, ny] = positions[noteIndex % positions.length];
  const el = document.createElement("div");
  el.className = "note";
  el.textContent = club.notes[noteIndex % club.notes.length];
  noteIndex++;
  el.style.left = 100 * nx + "%";
  el.style.top = 100 * ny + "%";
  $("#notes").append(el);
  if (!state.idle) {
    const rect = el.getBoundingClientRect();
    const overlaps = all(".id,.hero h1 em,.intro,.hint").some((item) => {
      const b = item.getBoundingClientRect();
      return (
        b.left < rect.right + 18 &&
        b.right > rect.left - 18 &&
        b.bottom > rect.top - 14 &&
        b.top < rect.bottom + 14
      );
    });
    if (overlaps) {
      el.remove();
      nextNote = t + 0.4;
      return;
    }
  }
  scramble(el, 0, 0.82);
  nextNote = t + 2.2;
  setTimeout(() => {
    el.style.opacity = "0";
    setTimeout(() => el.remove(), 520);
  }, 4300);
}
let nextGlitch = 0,
  glitchAt = -100,
  glitchRow = 0;
function measure() {
  title = all(".hero h1 em").map((el, i) => {
    const bounds = el.getBoundingClientRect();
    return {
      x: bounds.left,
      y: bounds.top + bounds.height * 0.5 + page.scrollTop,
      size: parseFloat(getComputedStyle(el).fontSize),
      text: el.textContent.toUpperCase(),
      slot: i,
      limit: innerWidth - bounds.left - 8,
    };
  });
}
// Keep the heading's final dimensions, text nodes and accent spans while
// running exactly the same scramble clock as the WebGL statements.
function animateHeading(heading) {
  if (!heading) return;
  const letters = [], groups = [];
  const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) groups.push(walker.currentNode);
  const label = heading.textContent;
  for (const node of groups) {
    const fragment = document.createDocumentFragment();
    for (const char of node.data) {
      if (/\s/.test(char)) fragment.append(char);
      else {
        const cell = document.createElement("i");
        cell.className = "route-letter";
        cell.textContent = char;
        fragment.append(cell);
        letters.push(cell);
      }
    }
    node.replaceWith(fragment);
  }
  const start = now();
  heading.animate([
    { opacity: 0, transform: "translateY(.9em)" },
    { opacity: 1, transform: "translateY(0)" },
  ], { duration: 1160, easing: "cubic-bezier(.16,1,.3,1)" });
  let frame = -1;
  function update() {
    if (!heading.isConnected) return;
    const t = now() - start;
    if (t >= 1.6) {
      for (const cell of letters) cell.replaceWith(cell.firstChild);
      heading.normalize();
      return;
    }
    const next = Math.floor(t * 16);
    if (next !== frame) {
      frame = next;
      const text = decode(label, t, 1.6).replace(/\s/g, "");
      letters.forEach((el, i) => { el.dataset.letter = text[i]; });
    }
    requestAnimationFrame(update);
  }
  update();
}
function mount(route, initial = false, doc = null) {
  clearNotes();
  state.route = route;
  cancelScroll();
  state.idle = route === "immersive";
  body.classList.toggle("idle", state.idle);
  ui.inert = state.idle;
  stopPortrait?.();
  stopPortrait = null;
  state.interior = isInner(route);
  updateView(route, doc);
  if (!state.interior) {
    build(route);
    count();
    document.fonts.ready.then(measure);
  } else {
    stopPortrait = showPortrait(page);
    document.dispatchEvent(new Event("inquest:account"));
    if (motion) animateHeading(page.querySelector("h1"));
  }
  page.classList.remove("changing");
  if (!page.querySelector('[aria-invalid="true"]')) page.focus({ preventScroll: true });
  measure();
  viewStart = now() + (initial && motion ? 1.05 : 0);
  nextGlitch = viewStart + 6;
  glitchAt = -100;
  nextNote = viewStart + 1.37;
  leaving = 0;
  previousInput = now();
  sound.setScene(route === "studio" ? "about" : route);
  const delay = initial ? 1.15 : 0.22;
  if (motion) {
    const parts = state.interior
      ? "#main .eyebrow,.iq-operative,.iq-demo,.iq-form,.iq-switch,.subcopy,.organizer,.player-count,.rankings table,.pager"
      : ".id,.intro,.hint,.counter,.event-actions,.contact,.notice,.studio";
    all(parts).forEach((el, i) => {
      el.animate(
        [
          { opacity: 0, transform: "translateY(15px)" },
          { opacity: getComputedStyle(el).opacity, transform: "none" },
        ],
        {
          duration: 820,
          delay: (delay + 0.09 * i) * 1000,
          easing: "cubic-bezier(.16,1,.3,1)",
          fill: "backwards",
        },
      );
    });
    if (initial) {
      all("header,#sound,#side").forEach((el) =>
        el.animate([{ opacity: 0 }, { opacity: getComputedStyle(el).opacity }], {
          delay: 1310,
          duration: 600,
          fill: "backwards",
        }),
      );
      all("nav a").forEach((el, i) => scramble(el, 1.34 + (i % 4) * 0.082, 0.65));
    }
  }
}
function enter(withSound = true, direct = false) {
  if (entered) return;
  entered = true;
  started = last = now();
  if (direct) resumeSound();
  else setSound(withSound);
  pointer.x = pointer.y = pointer.speed = 0;
  if (gate) {
    gate.classList.add("out");
    gate.inert = true;
    $("#status").textContent = "[ >> ] entering inquest";
  }
  mount(initialRoute(), !direct);
  body.classList.add("entered");
  if (direct || reduced) gate?.remove();
  else setTimeout(() => gate.remove(), 1460);
  if (motion && !direct)
    setTimeout(() => {
      if (state.route === "home") startPulse(0.13);
    }, 1500);
  requestAnimationFrame(tick);
}
$("#enter")?.addEventListener("click", () => enter(true));
$("#muted")?.addEventListener("click", () => enter(false));
if (skipIntro) enter(false, true);
else {
  boot();
  orbit();
}
const goHome = connectRoutes({
  ready: () => entered,
  mount,
  leave() {
    $("dialog[open]")?.close();
    release();
    clearNotes();
    leaving = now();
    page.classList.add("changing");
    sound.transition();
    startPulse(0.07);
  },
});
window.addEventListener("resize", () => {
  scene.resize();
  if (!entered && !motion) orbit();
  clearNotes();
  setTitle(state.route);
  measure();
});
document.addEventListener("visibilitychange", () => {
  last = previousInput = now();
});
function statement(age, t) {
  const w = innerWidth,
    h = innerHeight;
  if (!title.length || state.idle) return;
  if (t > nextGlitch && motion) {
    glitchAt = t;
    glitchRow = Math.floor(Math.random() * title.length);
    nextGlitch = t + 3.5 + Math.random() * 3.5;
    sound.scramble(0.38, 0.13);
  }
  title.forEach((line, i) => {
    const progress = age - i * 0.12,
      y = line.y - page.scrollTop;
    if (y < -line.size || y > h + line.size || progress < 0) return;
    const rise = (1 - clamp(progress / 1.4)) ** 6;
    const fx = glitchRow === i && t - glitchAt < 0.68;
    let text = fx ? decode(line.text, t - glitchAt, 0.68) : decode(line.text, progress, 1.6);
    const parallax = [1, 0.55, 0.83, 0.6][i % 4];
    const x = line.x + state.x * 8 * parallax;
    state.lines.push({
      ...line,
      text,
      x,
      y: y + state.y * 4.5 * parallax,
      skew: state.x * 0.027 * parallax,
      rise,
      alpha: clamp(progress * 3),
    });
  });
}
function updateWave(t) {
  if (!sound.playing) {
    $("#sound path").setAttribute("d", "M1 5H19");
    return;
  }
  const v = 2.35 + state.levels.mid * 1.75;
  let d = "";
  for (let i = 0; i < 19; i++)
    d += (i ? "L" : "M") + (i + 1) + " " + (5 + v * Math.sin(i * 0.36 + t * 3)).toFixed(2);
  $("#sound path").setAttribute("d", d);
}

function tick() {
  const t = now(),
    dt = Math.min(0.12, t - last);
  last = t;
  const age = reduced ? 99 : t - viewStart,
    run = t - started;
  if (
    motion &&
    t - previousInput > 40 &&
    state.route === "club" &&
    !state.idle &&
    !$("dialog[open]") &&
    down === null
  ) {
    state.idle = true;
    body.classList.add("idle");
    ui.inert = true;
    clearNotes();
  }
  state.dt = dt;
  if (motion) {
    state.x = mix(state.x, pointer.x, 1 - Math.exp(-dt * 4));
    state.y = mix(state.y, pointer.y, 1 - Math.exp(-dt * 4));
    pointer.speed *= Math.exp(-dt * 2.5);
    state.move = mix(state.move, pointer.speed, 1 - Math.exp(-dt * (pointer.speed > state.move ? 10 : 2)));
    state.time += dt;
    state.phase += (1 + 5 * state.move) * dt;
    const hold = down === null ? 0 : clamp((t - down) / 1.6);
    const attraction = state.route === "contact" && $(".write:hover,.choices [aria-pressed=true]") ? 1 : 0;
    const opening = clamp((run - 1) * 2) * clamp((1.63 - run) * 8);
    state.pressure = mix(state.pressure, Math.max(hold, opening, attraction), 1 - Math.exp(-dt * 14));
    const wave = clamp((t - pulseStart) / 2.2);
    state.radius = 1.5 * (1 - (1 - wave) ** 3);
    state.amplitude = pulseForce * (1 - wave);
    if (!leaving && (state.idle || state.route === "club") && t > nextNote) addNote(t);
  }
  state.levels = motion ? sound.levels() : { bass: 0, mid: 0, treble: 0, hit: 0 };
  if (scrollTarget !== null) {
    const next = mix(page.scrollTop, scrollTarget, 1 - Math.exp(-dt * 7.5));
    if (Math.abs(next - scrollTarget) < 5) {
      page.scrollTop = scrollTarget;
      cancelScroll();
    } else page.scrollTop = next;
  }
  state.scroll = state.interior
    ? scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight) * 0.22
    : page.scrollTop / Math.max(1, page.scrollHeight - page.clientHeight);
  state.brightness = leaving ? 1 - clamp((t - leaving) / 0.48) : clamp((age + 0.25) / 0.66);
  if (motion && !leaving && run < 1.8) state.brightness = 1;
  state.lines = [];
  state.focus = [0, 0.5, 0.1];
  statement(age, t);
  scene.draw(state);
  if (body.classList.contains("scrollable")) {
    $("#progress span").textContent = state.scroll < 0.27 ? "Intro" : "Studio";
    $("#progress i").style.setProperty("--pos", state.scroll * 50 + "px");
  }
  if (motion) updateWave(t);
  if (reduced) setTimeout(() => requestAnimationFrame(tick), 100);
  else requestAnimationFrame(tick);
}
