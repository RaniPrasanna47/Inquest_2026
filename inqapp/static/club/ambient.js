import { Scene, clamp, mix } from "./scene.js?v=5";

// Server-rendered screens only need the point pass. No text textures or lens.
export function startAmbient(canvas, sound) {
  if (!canvas) return;
  const scene = new Scene(canvas, true);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const route = ["hunt", "contacts", "rankings"].find((key) => document.querySelector("." + key)) || "account";
  const quiet = { bass: 0, mid: 0, treble: 0, hit: 0 };
  const state = {
    route, time: 0, dt: 0, x: 0, y: 0, move: 0, pressure: 0, idle: false,
    scroll: 0, levels: quiet, motion: !reduced.matches,
  };
  let targetX = 0, targetY = 0, last = 0, frame;
  function draw(now) {
    if (document.hidden) return;
    if (state.motion) {
      frame = requestAnimationFrame(draw);
      if (now - last < 31 && last) return;
      const dt = Math.min((now - last) / 1000, 0.08);
      last = now;
      state.dt = dt;
      state.time += dt * 0.7;
      state.move = clamp(Math.hypot(targetX - state.x, targetY - state.y));
      state.x = mix(state.x, targetX, 1 - Math.exp(-dt * 5));
      state.y = mix(state.y, targetY, 1 - Math.exp(-dt * 5));
      state.scroll = scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight) * 0.22;
      state.levels = sound.levels();
    }
    scene.draw(state);
  }
  function refresh() {
    cancelAnimationFrame(frame);
    last = 0;
    state.motion = !reduced.matches;
    if (!state.motion) {
      state.x = state.y = state.move = state.scroll = 0;
      state.levels = quiet;
    }
    if (!document.hidden) frame = requestAnimationFrame(draw);
  }
  window.addEventListener("pointermove", (event) => {
    targetX = 2 * event.clientX / innerWidth - 1;
    targetY = 1 - 2 * event.clientY / innerHeight;
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => { targetX = targetY = 0; });
  window.addEventListener("resize", () => { scene.resize(); refresh(); });
  document.addEventListener("visibilitychange", refresh);
  reduced.addEventListener("change", refresh);
  canvas.addEventListener("webglcontextlost", refresh);
  canvas.addEventListener("webglcontextrestored", refresh);
  refresh();
}
