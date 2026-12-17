// The header, sound engine and WebGL scene stay mounted. Only Django's page
// fragment changes. Ordinary form submissions still go straight to Django.
import { resetClock } from "./frame.js?v=6";
import { page, resolve, reduced } from "./pages.js?v=4";

const body = document.body;
const homePath = document.querySelector(".word-link").pathname;
const destinations = new Map([...document.querySelectorAll(".mast a[data-destination]")]
  .map(a => [a.pathname, a.dataset.destination]));
const stage = document.querySelector("#stage");
let stageSearch = stage.content.firstElementChild ? location.search : null;
const innerRoutes = {
  rankings: ".rankings", contacts: ".contacts", login: ".iq-account--login", signup: ".iq-account--signup"
};
export const isInner = route => Object.hasOwn(innerRoutes, route);

export function initialRoute() {
  if (!page.querySelector("#main")) return resolve();
  const route = Object.keys(innerRoutes).find(key => page.querySelector(innerRoutes[key]));
  if (route) destinations.set(location.pathname, route);
  return route;
}

export function updateView(route, doc) {
  const inner = isInner(route);
  const mode = inner ? "inner" : "club";
  if (body.classList.contains("inner-page") !== inner) {
    for (const style of document.querySelectorAll("link[data-view]")) {
      style.media = style.dataset.view === mode ? "all" : "not all";
    }
    body.classList.toggle("inner-page", inner);
    body.classList.toggle("experience", !inner);
  }
  if (doc) {
    const auth = doc.querySelector(".entry-links");
    if (auth) document.querySelector(".entry-links").replaceChildren(...auth.childNodes);
    if (inner) {
      page.replaceChildren(doc.querySelector("#main"));
      document.title = doc.title;
    } else {
      stage.content.replaceChildren(...doc.querySelector("#stage").content.childNodes);
      stageSearch = location.search;
      resetClock();
    }
  }
  if (inner) {
    body.dataset.page = route;
    body.classList.remove("scrollable");
    for (const a of document.querySelectorAll(".mast a")) {
      if (a.dataset.destination === route) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    }
  } else {
    document.querySelectorAll(".entry-links [aria-current]").forEach(a => a.removeAttribute("aria-current"));
  }
  window.scrollTo({ left: 0, top: 0, behavior: "instant" });
  if (inner) page.scrollTop = 0;
}

async function load(url, route, signal) {
  if (!route && stageSearch === url.search) return null;
  const response = await fetch(url, { signal, credentials: "same-origin", cache: "no-store" });
  if (response.redirected || !response.ok) throw Error("Native navigation required");
  const doc = new DOMParser().parseFromString(await response.text(), "text/html");
  const content = route
    ? doc.querySelector("#main " + innerRoutes[route])
    : doc.querySelector("#stage")?.content.firstElementChild;
  if (!doc.body.hasAttribute("data-shell") || !content) throw Error("Unexpected destination");
  return doc;
}

export function connectRoutes({ leave, mount, ready }) {
  let current = location.href;
  let active;
  const handles = url => url.origin === location.origin &&
    (url.pathname === homePath || destinations.has(url.pathname));

  async function navigate(url, push) {
    if (active?.url === url.href || (!active && url.href === current)) return;
    active?.controller.abort();
    const controller = new AbortController();
    const { signal } = controller;
    const route = destinations.get(url.pathname);
    active = { url: url.href, controller };
    leave();
    page.setAttribute("aria-busy", "true");
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const [doc] = await Promise.all([
        load(url, route, signal),
        new Promise(done => setTimeout(done, reduced ? 0 : 480)),
      ]);
      if (active?.controller !== controller) return;
      if (push && location.href !== url.href) history.pushState(null, "", url);
      mount(route || resolve(), false, doc);
      current = location.href;
    } catch (error) {
      if (active?.controller !== controller) return;
      // Preserve direct URLs, native redirects and server error handling.
      if (location.href === url.href) location.reload();
      else location.assign(url.href);
    } finally {
      clearTimeout(timeout);
      if (active?.controller === controller) {
        page.removeAttribute("aria-busy");
        active = null;
      }
    }
  }

  document.addEventListener("click", event => {
    const a = event.target.closest("a[href]");
    if (!ready() || !a || event.defaultPrevented || event.button !== 0 ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        a.hasAttribute("download") || a.target) return;
    if (a.matches(".skip")) {
      event.preventDefault();
      page.focus();
      return;
    }
    const url = new URL(a.href);
    if (!handles(url) || (url.hash && !url.hash.startsWith("#/"))) return;
    event.preventDefault();
    navigate(url, true);
  }, true);
  const restore = () => {
    const url = new URL(location.href);
    if (ready() && handles(url)) navigate(url, false);
  };
  history.scrollRestoration = "manual";
  window.addEventListener("popstate", restore);
  window.addEventListener("hashchange", restore);
  return () => navigate(new URL(homePath + "#/", location.origin), true);
}
