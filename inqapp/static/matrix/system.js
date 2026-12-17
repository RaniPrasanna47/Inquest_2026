(() => {
  "use strict";
  const $ = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const sound = (name) => window.InquestSound?.cue(name);
  const header = $(".mast"),
    toggle = $(".menu-toggle"),
    menu = $(".navigation");
  function setMenu(open) {
    header.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  }
  toggle.addEventListener("click", (event) => {
    const open = !header.classList.contains("open");
    setMenu(open);
    if (open && event.detail === 0) $("a", menu).focus();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && header.classList.contains("open")) {
      setMenu(false);
      e.preventDefault();
      toggle.focus();
    }
  });
  document.addEventListener("pointerdown", (e) => {
    if (!header.contains(e.target)) setMenu(false);
  });
  document.addEventListener("focusin", (e) => {
    if (!header.contains(e.target)) setMenu(false);
  });
  matchMedia("(max-width:900px)").addEventListener("change", () => setMenu(false));

  document.addEventListener("click", (e) => {
    const trigger = e.target.closest("[data-dialog]");
    if (!trigger) return;
    const dialog = document.getElementById(trigger.dataset.dialog);
    if (dialog) {
      dialog.showModal();
      dialog.scrollTop = 0;
      sound("open");
    }
  });
  for (const panel of all("dialog")) {
    panel.addEventListener("click", (event) => {
      if (event.target === panel || event.target.closest("[data-close]")) panel.close();
    });
    panel.addEventListener("close", () => sound("close"));
  }
  for (const detail of all("details"))
    detail.addEventListener("toggle", () => sound(detail.open ? "open" : "close"));
  menu.addEventListener("click", () => setMenu(false));

  // A short inter-page splice. Normal links keep their URL, focus and new-tab behavior.
  let leaving = false,
    reset;
  function restore() {
    document.body.classList.remove("leaving");
    leaving = false;
    setMenu(false);
    clearTimeout(reset);
  }
  window.addEventListener("pageshow", restore);
  document.addEventListener("click", (event) => {
    const link = event.target.closest("a[href]");
    if (
      !link ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      link.target ||
      link.hasAttribute("download") ||
      link.origin !== location.origin ||
      (link.hash && link.pathname === location.pathname && location.search === link.search) ||
      motion.matches
    )
      return;
    event.preventDefault();
    if (leaving) return;
    leaving = true;
    const modal = $("dialog[open]");
    if (modal) modal.close();
    document.body.classList.add("leaving");
    setTimeout(() => location.assign(link.href), 195);
    reset = setTimeout(restore, 1800);
  });

  // Several depths of sparse falling code, rendered at a capped frame rate.
  const canvas = $(".rain");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const symbols =
    "0123456789ACDEFGHIJKLMNOPQRSTUVWXYZ{}<>+*|:アイウエオカキクケコサシスセソナニヌネノマミムメモラリルレロ";
  const glyph = () => symbols[Math.floor(Math.random() * symbols.length)];
  let w,
    h,
    streams = [],
    last = 0,
    frame = 0;
  function createStream(randomize) {
    const size = Math.round(9 + Math.random() * 6),
      len = 6 + Math.floor(Math.random() * 17);
    return {
      x: Math.random() * w,
      y: randomize ? Math.random() * (h + size * len) : -Math.random() * 260,
      len,
      size,
      speed: 19 + Math.random() * 53,
      alpha: 0.19 + Math.random() * 0.43,
      chars: Array.from({ length: len }, glyph),
    };
  }
  function resize() {
    const ratio = Math.min(1.5, devicePixelRatio || 1);
    w = innerWidth;
    h = innerHeight;
    canvas.width = Math.floor(w * ratio);
    canvas.height = Math.floor(h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    streams = Array.from({ length: Math.min(108, Math.ceil(w / 20)) }, () => createStream(true));
  }
  function paint(t) {
    frame = requestAnimationFrame(paint);
    if (t - last < 48) return;
    const dt = Math.min(95, t - last) * 0.001;
    last = t;
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < streams.length; i++) {
      const s = streams[i];
      s.y += s.speed * dt;
      if (s.y - s.len * s.size > h) {
        streams[i] = createStream(false);
        continue;
      }
      ctx.font = s.size + "px monospace";
      for (let j = 0; j < s.len; j++) {
        const y = s.y - j * s.size;
        if (y < -s.size || y > h + s.size) continue;
        if (Math.random() < 0.012) s.chars[j] = glyph();
        ctx.fillStyle = j === 0 ? "#c6ff86" : "#83ff23";
        ctx.globalAlpha = s.alpha * (1 - j / s.len) * (j === 0 ? 0.91 : 0.63);
        ctx.fillText(s.chars[j], s.x, y);
      }
    }
  }
  function syncCanvas() {
    cancelAnimationFrame(frame);
    if (!motion.matches && !document.hidden) {
      resize();
      frame = requestAnimationFrame(paint);
    }
  }
  let resizeId;
  window.addEventListener("resize", () => {
    clearTimeout(resizeId);
    resizeId = setTimeout(syncCanvas, 175);
  });
  motion.addEventListener("change", syncCanvas);
  document.addEventListener("visibilitychange", syncCanvas);
  syncCanvas();
})();
