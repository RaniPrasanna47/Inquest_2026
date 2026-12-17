import { Sound } from "./audio.js?v=2";

export const sound = new Sound();
window.InquestSound = sound;
const key = "wdct.inquest.sound";
const control = document.querySelector("#sound");
const mode = control.querySelector("[data-mode]");
function render() {
  const playing = sound.playing;
  const waiting = sound.enabled && !sound.clue && !playing;
  mode.textContent = playing ? "Sound on" : waiting ? "Resume sound" : sound.enabled ? "Sound paused" : "Play sound";
  control.title = playing || (sound.enabled && sound.clue) ? "Mute soundtrack" : mode.textContent;
  control.setAttribute("aria-label", control.title);
  control.setAttribute("aria-pressed", String(playing));
  control.classList.toggle("waiting", waiting);
}
sound.onchange = render;
export function setSound(on, restore = false) {
  if (sound.enabled !== on) sound.toggle({ restore });
  else if (on && !restore && !sound.playing) {
    sound.sync(true);
    sound.cue("activate");
  }
  render();
  try {
    sessionStorage.setItem(key, sound.enabled ? "on" : "off");
  } catch {}
}
export function resumeSound() {
  let on = false;
  try {
    on = sessionStorage.getItem(key) === "on";
  } catch {}
  setSound(on, true);
}
control.onclick = () => setSound(sound.clue ? !sound.enabled : !sound.playing);
window.addEventListener("pageshow", (e) => {
  if (e.persisted) resumeSound();
});
const clue = document.querySelector(".audio-clue");
clue?.addEventListener("play", () => sound.setCluePlaying(true));
clue?.addEventListener("pause", () => sound.setCluePlaying(false));

const el = (s) => document.querySelector(s);
let seconds, deadline, active;
export function resetClock() {
  const counter = el("#stage")?.content.querySelector(".counter");
  seconds = counter?.dataset.seconds;
  deadline = seconds ? Date.now() + Number(seconds) * 1000 : Date.parse(counter?.dataset.start);
  active = Date.now() < deadline;
}
resetClock();
export function count() {
  const panel = el(".counter");
  if (!Number.isFinite(deadline) || !panel) return;
  const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
  const fields = [
    Math.floor(left / 86400),
    Math.floor(left / 3600) % 24,
    Math.floor(left / 60) % 60,
    left % 60,
  ];
  panel.querySelectorAll("[data-unit]").forEach((node, i) => {
    const next = String(fields[i]).padStart(2, "0");
    if (node.textContent !== next) node.textContent = next;
  });
  if (active && left === 0) {
    active = false;
    location.replace(
      document.body.hasAttribute("data-preview") ? (seconds ? "/?phase=ended" : "/?phase=live") : "/#/",
    );
  }
}
if (el("#stage")) setInterval(count, 500);
