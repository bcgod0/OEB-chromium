const params = new URLSearchParams(location.search);
const enabled = (name) => params.get(name) === "1";

if (enabled("cursor")) {
  const style = document.createElement("style");
  style.textContent = `
    html, body, .chrome, .chrome * { cursor: url("../icons/aero_arrow.png") 0 0, default !important; }
    button.tool-btn, button.tool-btn *, button.zoom-btn, button.zoom-btn *, button.search-btn, button.search-btn * { cursor: url("../icons/aero_link.png") 6 0, pointer !important; }
    .search-input { cursor: url("../icons/aero_beam.png") 8 9, text !important; }
  `;
  document.head.append(style);
}

const pageTitle = document.getElementById("pageTitle");
const pageFavicon = document.getElementById("pageFavicon");
const reloadBtn = document.getElementById("reloadBtn");
const menuBtn = document.getElementById("menuBtn");
const menu = document.getElementById("sebMenu");
const zoomInBtn = document.getElementById("zoomInBtn");
const zoomOutBtn = document.getElementById("zoomOutBtn");
const zoomValue = document.getElementById("zoomValue");
const searchInput = document.getElementById("searchInput");
const searchBtn = document.getElementById("searchBtn");
const minimizeBtn = document.getElementById("minimizeBtn");
const maximizeBtn = document.getElementById("maximizeBtn");

let zoomPercent = 100;
let menuOpen = false;

function setMenuOpen(open) {
  menuOpen = Boolean(open);
  menu.hidden = !menuOpen;
  menuBtn.setAttribute("aria-expanded", String(menuOpen));
  parent.postMessage({ type: "SEB_TOPBAR_MENU_STATE", open: menuOpen }, "*");
  if (menuOpen) {
    setTimeout(() => searchInput.focus({ preventScroll: true }), 0);
  }
}

function updateZoom(next) {
  zoomPercent = Math.max(50, Math.min(200, next));
  zoomValue.textContent = `${zoomPercent}%`;
  parent.postMessage({ type: "SEB_ZOOM_CHANGE", zoom: zoomPercent }, "*");
}

function runSearch() {
  const query = searchInput.value;
  if (!query) return;
  parent.postMessage({ type: "SEB_FIND_IN_PAGE", query }, "*");
}

reloadBtn.addEventListener("click", () => {
  parent.postMessage({ type: "SEB_RELOAD_REQUEST", warning: enabled("reloadWarning") }, "*");
});

menuBtn.addEventListener("click", () => {
  setMenuOpen(!menuOpen);
});

zoomInBtn.addEventListener("click", () => updateZoom(zoomPercent + 10));
zoomOutBtn.addEventListener("click", () => updateZoom(zoomPercent - 10));

searchBtn.addEventListener("click", runSearch);
searchInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    runSearch();
  } else if (event.key === "Escape") {
    setMenuOpen(false);
  }
});

minimizeBtn.addEventListener("click", () => {
  parent.postMessage({ type: "SEB_WINDOW_MINIMIZE" }, "*");
});

maximizeBtn.addEventListener("click", () => {
  parent.postMessage({ type: "SEB_WINDOW_TOGGLE_MAXIMIZE" }, "*");
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menuOpen) {
    setMenuOpen(false);
  }
});

window.addEventListener("message", (event) => {
  if (event.source !== parent || !event.data) return;
  if (event.data.type === "SEB_PAGE_META") {
    if (typeof event.data.title === "string" && event.data.title.trim()) {
      pageTitle.textContent = event.data.title.trim();
    }
    if (typeof event.data.favicon === "string" && event.data.favicon.trim()) {
      pageFavicon.src = event.data.favicon.trim();
      pageFavicon.hidden = false;
    } else {
      pageFavicon.hidden = true;
    }
  } else if (event.data.type === "SEB_CLOSE_TOPBAR_MENU" && menuOpen) {
    setMenuOpen(false);
  }
});

pageFavicon.addEventListener("error", () => {
  pageFavicon.hidden = true;
});

parent.postMessage({ type: "SEB_TOPBAR_READY" }, "*");

