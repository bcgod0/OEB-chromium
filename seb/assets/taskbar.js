const parameters = new URLSearchParams(location.search);
const enabled = (name) => parameters.get(name) === "1";

if (enabled("cursor")) {
  const style = document.createElement("style");
  style.textContent = `
    html, body, .taskbar, .taskbar * { cursor: url("../icons/aero_arrow.png") 0 0, default !important; }
    button.control, button.control * { cursor: url("../icons/aero_link.png") 6 0, pointer !important; }
  `;
  document.head.append(style);
}

const height = Math.max(20, Math.min(240, Number(parameters.get("height")) || 40));
document.documentElement.style.setProperty("--taskbar-height", `${height}px`);
document.documentElement.style.setProperty("--taskbar-scale", String(height / 40));

const controls = {
  audio: document.getElementById("audioControl"),
  battery: document.getElementById("batteryControl"),
  batteryCharge: document.getElementById("batteryCharge"),
  batteryPlug: document.getElementById("batteryPlug"),
  network: document.getElementById("networkControl"),
  wifiGlobe: document.getElementById("wifiGlobe"),
  keyboard: document.getElementById("keyboardControl"),
  clock: document.getElementById("clockControl"),
  shutdown: document.getElementById("shutdownControl"),
};

controls.audio.hidden = !enabled("audio");
controls.network.hidden = !enabled("network");
controls.keyboard.hidden = !enabled("keyboard");
controls.clock.hidden = !enabled("clock");
controls.shutdown.hidden = !enabled("quit");

const language = (navigator.language || "en").split("-")[0];
controls.keyboard.textContent = {
  de: "DE",
  fr: "FR",
  it: "IT",
  es: "ES",
  nl: "NL",
  pt: "PT",
  pl: "PL",
}[language] || "ENG";

function updateTime() {
  const now = new Date();
  let hours = now.getHours();
  const period = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;
  const hh = String(hours).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  document.getElementById("time").textContent = `${hh}:${mm} ${period}`;

  const dd = String(now.getDate()).padStart(2, "0");
  const mo = String(now.getMonth() + 1).padStart(2, "0");
  const yy = String(now.getFullYear()).slice(-2);
  document.getElementById("date").textContent = `${dd}-${mo}-${yy}`;
}

function updateNetwork() {
  const online = navigator.onLine;
  controls.network.style.opacity = online ? "1" : "0.45";
  controls.wifiGlobe.style.display = online ? "block" : "none";
  controls.network.title = online ? "Network connected" : "Network disconnected";
}

updateTime();
setInterval(updateTime, 1000);
updateNetwork();
addEventListener("online", updateNetwork);
addEventListener("offline", updateNetwork);

if (navigator.getBattery) {
  navigator.getBattery().then((battery) => {
    controls.battery.hidden = false;
    const render = () => {
      const level = Math.max(0, Math.min(1, battery.level));
      controls.batteryCharge.setAttribute("width", String(28.4 * level));
      controls.batteryCharge.setAttribute("fill", level < 0.1 ? "#d32f2f" : level < 0.25 ? "#ff9800" : "#2ea84b");
      controls.batteryPlug.style.display = battery.charging ? "block" : "none";
      controls.battery.title = `${Math.round(100 * level)}%${battery.charging ? " charging" : " remaining"}`;
    };
    battery.addEventListener("levelchange", render);
    battery.addEventListener("chargingchange", render);
    render();
  }).catch(() => {});
}

const appControl = document.getElementById("appControl");
const windowPopup = document.getElementById("windowPopup");
const windowPopupTitle = document.getElementById("windowPopupTitle");
let hoverHideTimer;

function setPopupVisible(visible) {
  clearTimeout(hoverHideTimer);
  if (visible) {
    windowPopup.hidden = false;
    parent.postMessage({ type: "SEB_TASKBAR_HOVER", open: true }, "*");
  } else {
    hoverHideTimer = setTimeout(() => {
      windowPopup.hidden = true;
      parent.postMessage({ type: "SEB_TASKBAR_HOVER", open: false }, "*");
    }, 80);
  }
}

appControl.addEventListener("mouseenter", () => setPopupVisible(true));
appControl.addEventListener("mouseleave", () => setPopupVisible(false));
windowPopup.addEventListener("mouseenter", () => setPopupVisible(true));
windowPopup.addEventListener("mouseleave", () => setPopupVisible(false));

controls.audio.addEventListener("click", () => {
  parent.postMessage({ type: "SEB_AUDIO_TOGGLE" }, "*");
});

controls.shutdown.addEventListener("click", () => {
  parent.postMessage({ type: "SEB_QUIT_REQUEST" }, "*");
});

addEventListener("message", (event) => {
  if (event.source !== parent) return;
  if (event.data?.type === "SEB_AUDIO_STATE") {
    document.getElementById("audioWaves").style.display = event.data.muted ? "none" : "block";
    controls.audio.title = event.data.muted ? "Unmute audio" : "Mute audio";
  } else if (event.data?.type === "SEB_PAGE_META" && typeof event.data.title === "string" && event.data.title.trim()) {
    windowPopupTitle.textContent = event.data.title.trim();
  }
});

parent.postMessage({ type: "SEB_TASKBAR_READY" }, "*");
