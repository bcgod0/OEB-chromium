const params = new URLSearchParams(location.search);
const initialUrl = params.get("url") || "";

const topbarFrame = document.getElementById("seb-topbar-frame");
const examFrame = document.getElementById("seb-exam-frame");
const taskbarFrame = document.getElementById("seb-taskbar-frame");

let presentationSettings = {
  showStartupAnimation: true,
  taskbarMode: "auto",
  taskbarScale: 100,
  defaultWindowsCursor: false,
  config: { taskbar: {} },
};

let currentTitle = "Safe Exam Browser";
let currentFavicon = "";
let currentTaskbarHeight = 40;
let reloadWarningEnabled = true;

function getTaskbarHeight(taskbarCfg = {}, scale = 100) {
  const base = Math.max(32, Math.min(80, Number(taskbarCfg.height) || 40));
  const pct = Math.max(50, Math.min(300, Number(scale) || 100));
  return Math.max(20, Math.min(240, Math.round((base * pct) / 100)));
}

function sendMeta() {
  const payload = {
    type: "SEB_PAGE_META",
    title: currentTitle || "Safe Exam Browser",
    favicon: currentFavicon || "",
  };
  document.title = payload.title;
  topbarFrame.contentWindow?.postMessage(payload, "*");
  taskbarFrame.contentWindow?.postMessage(payload, "*");
}

function applyShellSettings(settings = {}) {
  presentationSettings = { ...presentationSettings, ...settings };
  const tb = presentationSettings.config?.taskbar || {};
  const visible =
    presentationSettings.taskbarMode === "show" ||
    (presentationSettings.taskbarMode !== "hide" && tb.visible !== false);

  reloadWarningEnabled = tb.reloadWarning !== false;
  currentTaskbarHeight = visible ? getTaskbarHeight(tb, presentationSettings.taskbarScale) : 0;

  const topbarParams = new URLSearchParams({
    reloadWarning: reloadWarningEnabled ? "1" : "0",
    cursor: presentationSettings.defaultWindowsCursor ? "1" : "0",
  });
  const topbarUrl = browser.runtime.getURL(`seb/assets/topbar.html?${topbarParams}`);
  if (topbarFrame.src !== topbarUrl) {
    topbarFrame.src = topbarUrl;
  }

  if (visible) {
    taskbarFrame.hidden = false;
    const tbParams = new URLSearchParams({
      height: String(currentTaskbarHeight),
      clock: tb.showClock === false ? "0" : "1",
      keyboard: tb.showKeyboard === false ? "0" : "1",
      network: tb.showNetwork === false ? "0" : "1",
      audio: tb.showAudio ? "1" : "0",
      reload: "0",
      reloadWarning: reloadWarningEnabled ? "1" : "0",
      quit: tb.showQuit === false ? "0" : "1",
      cursor: presentationSettings.defaultWindowsCursor ? "1" : "0",
    });
    const tbUrl = browser.runtime.getURL(`seb/assets/taskbar.html?${tbParams}`);
    if (taskbarFrame.src !== tbUrl) {
      taskbarFrame.src = tbUrl;
    }
    taskbarFrame.style.height = `${currentTaskbarHeight}px`;
  } else {
    taskbarFrame.hidden = true;
    taskbarFrame.style.height = "0px";
  }

  examFrame.style.bottom = `${currentTaskbarHeight}px`;
  examFrame.style.height = `calc(100vh - 64px - ${currentTaskbarHeight}px)`;
  sendMeta();
}

function reloadExamFrame() {
  if (!reloadWarningEnabled || confirm("Would you like to reload the current page?")) {
    try {
      examFrame.contentWindow?.location.reload();
    } catch {
      if (examFrame.src) {
        examFrame.src = examFrame.src;
      }
    }
  }
}

async function openQuitDialog() {
  if (document.getElementById("seb-quit-frame")) return;
  const req = await browser.runtime.sendMessage({ type: "SEB_GET_QUIT_REQUIREMENTS" });
  if (!req?.ok || !req.allowQuit) return;
  const frame = document.createElement("iframe");
  frame.id = "seb-quit-frame";
  frame.title = "Quit Safe Exam Browser";
  const quitParams = new URLSearchParams({
    password: req.passwordRequired ? "1" : "0",
    disabled: "0",
    cursor: presentationSettings.defaultWindowsCursor ? "1" : "0",
    hideCursorOnQuit:
      ["custom-page", "screenshot"].includes(presentationSettings.afterQuit) &&
      !presentationSettings.showCursorOnBlack
        ? "1"
        : "0",
  });
  frame.src = browser.runtime.getURL(`seb/assets/quit.html?${quitParams}`);
  document.body.append(frame);
}

function sendToExamFrame(message) {
  examFrame.contentWindow?.postMessage(message, "*");
}

window.addEventListener("message", async (event) => {
  const quitFrame = document.getElementById("seb-quit-frame");

  // Messages from topbar
  if (event.source === topbarFrame.contentWindow) {
    const data = event.data;
    if (!data) return;
    if (data.type === "SEB_TOPBAR_READY") {
      sendMeta();
    } else if (data.type === "SEB_TOPBAR_MENU_STATE") {
      topbarFrame.style.height = data.open ? "160px" : "64px";
    } else if (data.type === "SEB_RELOAD_REQUEST") {
      reloadExamFrame();
    } else if (data.type === "SEB_ZOOM_CHANGE") {
      const zoom = Math.max(50, Math.min(200, Number(data.zoom) || 100));
      sendToExamFrame({ type: "SEB_SHELL_ZOOM", zoom });
    } else if (data.type === "SEB_FIND_IN_PAGE") {
      sendToExamFrame({ type: "SEB_SHELL_FIND", query: String(data.query || "") });
    }
    return;
  }

  // Messages from taskbar
  if (event.source === taskbarFrame.contentWindow) {
    const data = event.data;
    if (!data) return;
    if (data.type === "SEB_TASKBAR_READY") {
      sendMeta();
    } else if (data.type === "SEB_TASKBAR_HOVER") {
      const h = currentTaskbarHeight || 40;
      taskbarFrame.style.height = `${data.open ? h + Math.round((48 * h) / 40) : h}px`;
    } else if (data.type === "SEB_QUIT_REQUEST") {
      await openQuitDialog();
    } else if (data.type === "SEB_AUDIO_TOGGLE") {
      sendToExamFrame({ type: "SEB_SHELL_AUDIO_TOGGLE" });
    }
    return;
  }

  // Messages from quit dialog
  if (quitFrame && event.source === quitFrame.contentWindow) {
    const data = event.data;
    if (!data) return;
    if (data.type === "SEB_QUIT_CANCEL") {
      quitFrame.remove();
    } else if (data.type === "SEB_QUIT_SUBMIT") {
      let res;
      try {
        res = await browser.runtime.sendMessage({
          type: "SEB_QUIT",
          confirmed: true,
          password: data.password || "",
        });
      } catch (err) {
        res = { ok: false, error: err.message };
      }
      if (!res?.ok) {
        quitFrame.contentWindow?.postMessage(
          { type: "SEB_QUIT_ERROR", error: res?.error || "Could not quit." },
          "*"
        );
      }
    }
    return;
  }

  // Messages from inside the exam iframe
  if (event.source === examFrame.contentWindow) {
    const data = event.data;
    if (!data) return;
    if (data.type === "SEB_SHELL_PAGE_META") {
      if (typeof data.title === "string" && data.title.trim()) {
        currentTitle = data.title.trim();
      }
      if (typeof data.favicon === "string") {
        currentFavicon = data.favicon.trim();
      }
      sendMeta();
    } else if (data.type === "SEB_SHELL_AUDIO_STATE") {
      taskbarFrame.contentWindow?.postMessage(
        { type: "SEB_AUDIO_STATE", muted: Boolean(data.muted) },
        "*"
      );
    } else if (data.type === "SEB_SHELL_PAGE_CLICK") {
      topbarFrame.contentWindow?.postMessage({ type: "SEB_CLOSE_TOPBAR_MENU" }, "*");
    }
  }
});

browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message?.type) {
    case "SEB_APPLY_PRESENTATION":
      applyShellSettings(message.settings || {});
      sendResponse({ ok: true });
      break;
    case "SEB_UNLOAD_PRESENTATION":
      if (examFrame.src && /^https?:/i.test(examFrame.src)) {
        location.replace(examFrame.src);
      }
      sendResponse({ ok: true });
      break;
    case "SEB_BEGIN_QUIT_BLACKOUT": {
      let blackout = document.getElementById("seb-blackout");
      if (!blackout) {
        blackout = document.createElement("div");
        blackout.id = "seb-blackout";
        document.body.append(blackout);
      }
      blackout.style.cursor = message.showCursor ? "default" : "none";
      requestAnimationFrame(() => setTimeout(() => sendResponse({ ok: true }), 0));
      return true;
    }
    case "SEB_END_QUIT_BLACKOUT":
      document.getElementById("seb-blackout")?.remove();
      sendResponse({ ok: true });
      break;
    default:
      return false;
  }
  return false;
});

async function init() {
  if (initialUrl && /^https?:\/\//i.test(initialUrl)) {
    examFrame.src = initialUrl;
    try {
      currentTitle = new URL(initialUrl).hostname;
    } catch {}
  }

  try {
    const res = await browser.runtime.sendMessage({ type: "SEB_GET_PAGE_PRESENTATION" });
    if (res?.ok && res.presentation?.settings) {
      applyShellSettings(res.presentation.settings);
      if (res.presentation.settings.fullscreenOnReload) {
        browser.runtime.sendMessage({ type: "SEB_PAGE_READY" }).catch(() => {});
      }
      if (res.presentation.afterReload) {
        browser.runtime.sendMessage({ type: "SEB_TRANSITION_FINISHED" }).catch(() => {});
      }
      return;
    }
  } catch {}

  applyShellSettings(presentationSettings);
}

init();

