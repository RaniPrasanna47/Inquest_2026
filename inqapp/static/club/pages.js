import { club } from "./club.js?v=4";

export const $ = (s) => document.querySelector(s);
export const all = (s) => Array.from(document.querySelectorAll(s));
export const page = $("#page");
export const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
export const mobile = () => innerWidth <= 768;
export const escapeHTML = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const esc = escapeHTML;
const id = (one = club.name, two = club.subtitle) =>
  `<div class="id">${esc(one)}<span>${esc(two)}</span></div>`;
const cue = '<button class="hint" data-down>Scroll</button>';
const button = (label, href, desc = "", arrow = "→", cls = "") =>
  `<a class="button ${cls}" href="${esc(href)}"><span><span data-fx>${esc(label)}</span>${desc ? "<small>" + esc(desc) + "</small>" : ""}</span><b>${arrow}</b></a>`;

export function resolve() {
  const [, part] = location.hash.split("/");
  if (part === "work") {
    history.replaceState(history.state, "", "#/");
    return "home";
  }
  return (
    {
      club: "club",
      getintouch: "contact",
      "privacy-policy": "privacy",
      subscribe: "newsletter",
      about: "about",
      studio: "studio",
      immersive: "immersive",
    }[part] || "home"
  );
}

export function setTitle(route) {
  const h = page.querySelector(".hero h1");
  if (!h) return;
  const key = route === "studio" ? "about" : route;
  const title = (mobile() && club.mobile[key]) || club.titles[key];
  if (!title) return;
  h.innerHTML = title
    .map(([label, col]) => {
      const t = 0.2 + (col - 1) * 0.06;
      return `<span style="--col:${col};--start:${t};--end:${1 - t}"><em style="font-style:normal">${esc(label)}</em></span>`;
    })
    .join(" ");
}

function about() {
  return `<section class="hero">${id()}<h1></h1>${cue}<p class="intro">${esc(club.about)}</p></section>
  <section class="grid studio"><h2>What happens at an open studio?</h2>
  ${club.sessions.map(([n, heading, text]) => `<h3><small>${n}</small>${esc(heading)}</h3><p class="bodycopy">${esc(text)}</p>`).join("")}
  ${button("Get in touch", "#/getintouch")}</section>`;
}
function choices(title, values) {
  return `<div class="micro">${title}<div role="group" aria-label="${title}" class="choices">${values.map((v) => `<button aria-pressed="false">${v}</button>`).join("")}</div></div>`;
}
function contact() {
  return `<section class="hero">${id("get in touch", "membership and collaborations")}<h1></h1>
    <div class="contact grid">
      <div class="options">
        ${choices("I'm interested in", ["Joining", "Web design", "Development", "Print", "Something else"])}
        ${choices("When", ["This week", "Next month", "Just exploring"])}
      </div>
      <div class="email">
        <a class="address" href="${club.email ? "mailto:" + esc(club.email) : "/contact-us/"}">${esc(club.email || "Meet the event heads")} <b>↗</b></a>
        <p class="micro subject">Subject &nbsp;<span aria-live="polite">Hello</span></p>
        <div class="actions">${button(club.email ? "Write to us" : "Draft email", "mailto:" + club.email + "?subject=Hello", club.email ? "opens a draft in your mail app" : "choose a recipient in your mail app", "↗", "write")}
          <button class="button" id="copy"><span aria-live="polite">${club.email ? "Copy address" : "Copy subject"}</span><b>→</b></button>
        </div>
      </div>
    </div></section>`;
}
function setupContact() {
  all(".choices button").forEach(
    (btn) =>
      (btn.onclick = () => {
        const down = btn.getAttribute("aria-pressed") === "true";
        for (const b of btn.parentElement.children) b.setAttribute("aria-pressed", "false");
        btn.setAttribute("aria-pressed", String(!down));
        const selected = all(".choices [aria-pressed=true]").map((b) => b.textContent);
        const subject = selected.join(" — ") || "Hello";
        $(".subject span").textContent = subject;
        $(".write").href =
          "mailto:" +
          club.email +
          "?subject=" +
          encodeURIComponent(subject) +
          "&body=" +
          encodeURIComponent("Hi " + club.name + ",\n\n");
        if (club.email) $(".address").href = $(".write").href;
      }),
  );
  $("#copy").onclick = async () => {
    const lbl = $("#copy span");
    try {
      await navigator.clipboard.writeText(club.email || $(".subject span").textContent);
      lbl.textContent = "Copied";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(club.email ? $(".address").firstChild : $(".subject span"));
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      lbl.textContent = "Select and copy";
    }
    setTimeout(() => (lbl.textContent = club.email ? "Copy address" : "Copy subject"), 2000);
  };
}
function notice(privacy) {
  const link =
    "mailto:" +
    club.email +
    "?subject=" +
    encodeURIComponent("Club newsletter") +
    "&body=" +
    encodeURIComponent("Hi " + club.name + ",\n\nPlease add me to the club newsletter.\n");
  return `<section class="hero">${id(privacy ? "privacy policy" : "newsletter", club.name)}<h1></h1>
    <div class="notice">${
      privacy
        ? "<p>The local preview keeps practice progress in a session cookie and remembers your sound choice in this tab. It uses fictional accounts and has no tracking scripts. Email drafts open in your mail app. You choose the recipient and whether to send.</p>" +
          button("Back to main", "#/")
        : !club.email
          ? "<p>Want news about Inquest and upcoming studio sessions? Ask the event heads where to follow club announcements.</p>" +
            button("Meet the organizers", "/contact-us/")
          : "<p>Get new projects and invitations to open studio sessions. Request a place on the mailing list by email.</p>" +
            button("Request updates", link, "opens a draft in your mail app", "↗")
    }</div></section>`;
}

export function build(route) {
  document.body.dataset.page = route;
  document.body.classList.toggle("scrollable", ["about", "studio"].includes(route));
  page.innerHTML = {
    home: () => $("#stage").innerHTML,
    club: () =>
      `<section class="hero">${id()}<h1></h1><span class="hint">Hold to breathe in, release</span><p class="intro">${esc(club.intro)}</p></section>`,
    about,
    studio: about,
    contact,
    privacy: () => notice(true),
    newsletter: () => notice(false),
    immersive: () => "",
  }[route]();
  if (route === "contact") setupContact();
  const down = $("[data-down]");
  if (down)
    down.onclick = () =>
      page.scrollTo({
        top: $(".hero").offsetHeight,
        behavior: reduced ? "instant" : "smooth",
      });
  setTitle(route);
  const titles = {
    home: "INQUEST / Online treasure hunt",
    club: club.subtitle,
    contact: "Get in touch",
    newsletter: "Newsletter",
    privacy: "Privacy policy",
  };
  document.title = (titles[route] || route[0].toUpperCase() + route.slice(1)) + " · " + club.name;
  page.scrollTop = route === "studio" ? $(".hero").offsetHeight : 0;
  for (const link of all("nav a")) {
    if (link.hash && link.hash === (location.hash || "#/")) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
}
