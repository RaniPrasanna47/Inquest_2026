import { club } from "./club.js?v=5";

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
      about: "club",
      studio: "club",
      getintouch: "club",
      "privacy-policy": "privacy",
      subscribe: "newsletter",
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

const eventHeads = [
  {
    number: "01",
    name: "Praphul Chandra",
    portrait: "Praphul_Chandra.png",
    linkedin: "praphul-chandra-ganapathri",
    instagram: "praphul_chandra_370",
    github: "praphulchandra-nitdgp",
  },
  {
    number: "02",
    name: "Ishita Baskey",
    portrait: "Ishita_Baskey.png",
    linkedin: "ishita-baskey-4a42812ab",
  },
  {
    number: "03",
    name: "Rani Prasanna",
    portrait: "Rani_Prasanna.png",
    linkedin: "g-rani-prasanna-14a72a324",
    instagram: "prasanna30_04",
    github: "RaniPrasanna47",
  },
];

function eventHeadCard(head) {
  const socials = [
    `<a href="https://www.linkedin.com/in/${esc(head.linkedin)}" rel="noopener noreferrer" target="_blank" aria-label="${esc(head.name)} on LinkedIn"><svg class="ic"><use href="#linkedin"/></svg></a>`,
    head.instagram
      ? `<a href="https://www.instagram.com/${esc(head.instagram)}/" rel="noopener noreferrer" target="_blank" aria-label="${esc(head.name)} on Instagram"><svg class="ic"><use href="#instagram"/></svg></a>`
      : "",
    head.github
      ? `<a href="https://github.com/${esc(head.github)}" rel="noopener noreferrer" target="_blank" aria-label="${esc(head.name)} on GitHub"><svg class="ic"><use href="#github"/></svg></a>`
      : "",
  ].join("");

  return `<article class="organizer">
    <div class="headshot">
      <img src="/static/img/${esc(head.portrait)}" alt="${esc(head.name)}">
      <span>${esc(head.number)} /</span>
    </div>
    <h2>${esc(head.name)}</h2>
    <div class="socials">${socials}</div>
  </article>`;
}

function meetEventHeads() {
  return `<section class="console contacts" id="event-heads" aria-labelledby="event-heads-title">
    <div class="eyebrow"><span class="slashes"></span>CCA / NIT Durgapur</div>
    <h2 id="event-heads-title" class="screen-title">Meet the <span>Event Heads</span></h2>
    <p class="subcopy">The people behind Inquest. Connect with our event team.</p>
    <div class="heads">${eventHeads.map(eventHeadCard).join("")}</div>
  </section>`;
}

function clubPage() {
  return `<section class="hero">${id()}<h1></h1>${cue}
    <p class="intro">${esc(club.intro)}</p>
  </section>
  <section class="grid studio">
    <h2>About WDCT</h2>
    <p class="bodycopy">${esc(club.about)}</p>
    <h2>What happens at an open studio?</h2>
    ${club.sessions
      .map(([n, heading, text]) => `<h3><small>${esc(n)}</small>${esc(heading)}</h3><p class="bodycopy">${esc(text)}</p>`)
      .join("")}
  </section>
  ${meetEventHeads()}`;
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
  document.body.classList.toggle("scrollable", route === "club");
  page.innerHTML = {
    home: () => $("#stage").innerHTML,
    club: clubPage,
    privacy: () => notice(true),
    newsletter: () => notice(false),
    immersive: () => "",
  }[route]();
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
    newsletter: "Newsletter",
    privacy: "Privacy policy",
  };
  document.title = (titles[route] || route[0].toUpperCase() + route.slice(1)) + " · " + club.name;
  page.scrollTop = 0;
  for (const link of all("nav a")) {
    if (link.hash && link.hash === (location.hash || "#/")) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
}
