import { mountOperative } from "./operative.js?v=6";

export function showPortrait(root) {
  const account = root.querySelector(".iq-account");
  if (!account) return;
  const canvas = document.createElement("canvas");
  canvas.className = "iq-operative";
  canvas.setAttribute("aria-hidden", "true");
  account.prepend(canvas);
  return mountOperative(canvas);
}
