const root = document.documentElement;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Mobile menu
const hamburger = document.querySelector(".hamburger");
const menu = document.querySelector(".menu");
const setMenu = (open) => {
  menu.classList.toggle("is-open", open);
  hamburger.setAttribute("aria-expanded", String(open));
};
hamburger.addEventListener("click", () => setMenu(!menu.classList.contains("is-open")));
menu.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && menu.classList.contains("is-open")) { setMenu(false); hamburger.focus(); }
});

// Navbar: a line once the page has scrolled
const header = document.querySelector(".site-header");
const markHeader = () => header.classList.toggle("scrolled", scrollY > 8);
markHeader();

document.querySelectorAll(".current-year").forEach((el) => { el.textContent = new Date().getFullYear(); });

// ---- Browser bars and the area past the page's ends ----
const isSafari = "GestureEvent" in window; // Mac, iPhone and iPad
const isMacSafari = isSafari && !CSS.supports("-webkit-touch-callout", "none");
const isDark = () => root.dataset.theme === "dark";

// the browser's own bar takes the navbar's color, also halfway through a light/dark switch
const paintBars = () => { document.querySelector('meta[name="theme-color"]').content = getComputedStyle(header).backgroundColor; };
paintBars();
addEventListener("pageshow", () => { markHeader(); paintBars(); }); // going back can land part-way down the page
addEventListener("scroll", markHeader, { passive: true });

// Pulling the page past an end shows the navbar color at the top and the footer color at the bottom
(() => {
  const add = (cls, parent) => {
    const el = document.createElement("div");
    el.className = cls;
    el.setAttribute("aria-hidden", "true");
    parent.append(el);
  };
  if (isMacSafari) { // it colors its top bar from html/body, so those follow the navbar and a block behind the page does the rest
    root.classList.add("is-mac-safari");
    add("bar-fill", header);
    add("past-end", document.body);
    root.style.setProperty("--edge", "var(--top)");
    return;
  }
  let last = "";
  // While the page is pinched, the area around it keeps the page color the whole time. Zooming changes the scroll numbers, so they would flip the color
  // halfway. It starts when a second finger lands and ends once the zoom is back to normal and the bounce is over.
  let fingers = false, gesture = false, heldUntil = 0, release;
  const pinched = () => fingers || gesture || performance.now() < heldUntil || Math.abs((window.visualViewport ? window.visualViewport.scale : 1) - 1) > .01;
  const hold = () => { heldUntil = performance.now() + 700; clearTimeout(release); release = setTimeout(setEdge, 720); setEdge(); };
  const setEdge = () => {
    const v = !pinched() && scrollY / Math.max(1, root.scrollHeight - innerHeight) > 0.5 ? "var(--foot)" : "var(--top)";
    if (v !== last) { root.style.setProperty("--edge", v); last = v; }
  };
  ["scroll", "resize", "load", "pageshow"].forEach((t) => addEventListener(t, setEdge, { passive: true }));
  const on = (type, fn) => window.addEventListener(type, fn, { passive: true });
  on("touchstart", (e) => { if (e.touches.length > 1) { fingers = true; hold(); } else gesture = false; });
  ["touchend", "touchcancel"].forEach((t) => on(t, (e) => { if (fingers && e.touches.length < 2) { fingers = false; hold(); } }));
  on("gesturestart", () => { gesture = true; hold(); });
  on("gestureend", () => { gesture = false; hold(); });
  if (window.visualViewport) window.visualViewport.addEventListener("resize", () => { if (pinched()) hold(); else setEdge(); });
  setEdge();
})();

// Keeps the browser's bar in step with a fade. Safari only re-reads its top strip when a pinned element comes or goes, so there a tiny invisible one is swapped on every frame.
let fadeRun = 0;
function followFade(ms) {
  const run = ++fadeRun, end = performance.now() + ms;
  let dot;
  const step = (now) => {
    dot?.remove();
    if (run !== fadeRun) return;
    paintBars();
    if (now > end) return;
    if (isSafari) {
      dot = document.createElement("div");
      dot.style.cssText = "position:fixed;left:0;top:50%;width:1px;height:1px;pointer-events:none";
      document.body.append(dot);
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// ---- Light and dark (each page's <head> applies the saved choice before anything is drawn) ----
(() => {
  const button = document.querySelector(".theme-toggle");
  const apply = (dark) => {
    if (dark) root.dataset.theme = "dark"; else delete root.dataset.theme;
    button.setAttribute("aria-label", dark ? "Switch to Light Mode" : "Switch to Dark Mode");
    paintBars();
  };
  apply(isDark());
  let timer;
  const change = () => {
    const dark = !isDark();
    try { localStorage.setItem("theme", dark ? "dark" : "light"); } catch {}
    if (calm) { apply(dark); followFade(200); return; }
    root.classList.add("theme-switching");
    void root.offsetWidth; // start from the old colors
    apply(dark);
    followFade(600);
    clearTimeout(timer);
    timer = setTimeout(() => root.classList.remove("theme-switching"), 500);
  };
  button.addEventListener("click", change);
  // coming back with the back button, or changing it in another tab
  const reload = () => { try { apply(localStorage.getItem("theme") === "dark"); } catch {} };
  addEventListener("pageshow", (e) => { if (e.persisted) reload(); });
  addEventListener("storage", (e) => { if (e.key === "theme") reload(); });
})();

// Scroll fade: pieces on screen at load show right away, and ones peeking in at the bottom wait for the first scroll
(() => {
  const pieces = [...document.querySelectorAll(".reveal")];
  const show = (el) => el.classList.add("in");
  if (calm || !("IntersectionObserver" in window)) { pieces.forEach(show); return; }
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting || e.boundingClientRect.bottom < 0) { show(e.target); io.unobserve(e.target); }
  }), { rootMargin: "0px 0px -6% 0px" });
  const fits = root.scrollHeight <= innerHeight + 4;
  const waiting = pieces.filter((el) => {
    if (fits || el.getBoundingClientRect().top < innerHeight * 0.75) { show(el); return false; }
    return true;
  });
  const start = () => waiting.forEach((el) => io.observe(el));
  if (scrollY > 0) start();
  else addEventListener("scroll", start, { once: true, passive: true });
  document.addEventListener("focusin", (e) => { const el = e.target.closest(".reveal"); if (el) show(el); });
})();

// Resizing the window reflows the page: keep what is being read in the same spot
(() => {
  let width = innerWidth, spot = null, timer = 0, resizing = false;
  const remember = () => {
    spot = null;
    if (scrollY < 80) return;
    for (const el of document.querySelectorAll("main :is(h1, h2, h3, p, img, label)")) {
      const r = el.getBoundingClientRect();
      if (r.height && r.top >= 60 && r.top < innerHeight * 0.55) { spot = { el, y: r.top }; return; }
    }
  };
  const hold = () => {
    if (!spot) return;
    const off = spot.el.getBoundingClientRect().top - spot.y;
    if (Math.abs(off) > 1) scrollBy({ top: off, behavior: "instant" });
  };
  addEventListener("scroll", () => {
    if (resizing) return;
    clearTimeout(timer);
    timer = setTimeout(remember, 150);
  }, { passive: true });
  addEventListener("resize", () => {
    if (innerWidth === width) return; // phones: the address bar only changes the height
    width = innerWidth;
    resizing = true;
    root.style.overflowAnchor = "none";
    hold();
    clearTimeout(timer);
    timer = setTimeout(() => { hold(); resizing = false; root.style.overflowAnchor = ""; }, 300);
  });
  ["wheel", "touchmove", "keydown"].forEach((t) => addEventListener(t, () => { if (resizing) spot = null; }, { passive: true }));
})();
