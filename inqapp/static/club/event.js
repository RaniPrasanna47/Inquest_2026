import { showPortrait } from "./portrait.js?v=6";
import { startAmbient } from "./ambient.js?v=5";
import { sound, resumeSound } from "./frame.js?v=2";
resumeSound();
sound.setScene(document.querySelector(".hunt") ? "home" : "about");
const result = document.querySelector("[data-cue]");
if (result) sound.cue?.(result.dataset.cue);
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const chars = "01+_|▓▒<>~#$@";
const timers = new WeakMap();
function decode(el) {
  if (!el || reduced) return;
  const label = el.dataset.label || el.textContent;
  el.dataset.label = label;
  if (!el.hasAttribute("aria-label")) el.setAttribute("aria-label", label);
  clearInterval(timers.get(el));
  const since = performance.now();
  const tick = setInterval(() => {
    const n = Math.floor((label.length * (performance.now() - since)) / 330);
    el.textContent = Array.from(label, (c, i) =>
      i < n || c === " " ? c : chars[Math.floor(Math.random() * chars.length)],
    ).join("");
    if (n >= label.length) clearInterval(tick);
  }, 42);
  timers.set(el, tick);
}
document.addEventListener("pointerover", (event) => {
  const link = event.target.closest("a,button,summary");
  if (event.pointerType !== "mouse" || !link || link.contains(event.relatedTarget)) return;
  sound.hover();
  decode(link.matches("[data-fx]") ? link : link.querySelector("[data-fx]"));
});
document.addEventListener("click", (e) => {
  if (e.target.closest("a,button,summary") && !e.target.closest("#sound")) sound.click();
});

startAmbient(document.querySelector("canvas.ambient"), sound);
showPortrait(document);
