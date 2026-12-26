(() => {
  const CHANNEL = "oeb-seb-launch-v1";
  if (window !== window.top || !/^https?:$/.test(location.protocol)) return;

  function isSebLaunchUrl(value) {
    if (/^sebs?:\/\//i.test(value)) return true;
    try {
      const url = new URL(value, location.href);
      return /^https?:$/.test(url.protocol) &&
        (/\.seb$/i.test(url.pathname) ||
          /\/mod\/quiz\/accessrule\/seb\/config\.php$/i.test(url.pathname));
    } catch {
      return false;
    }
  }

  window.addEventListener("message", (event) => {
    if (
      event.source !== window ||
      event.data?.channel !== CHANNEL ||
      event.data?.type !== "launch" ||
      typeof event.data.url !== "string" ||
      navigator.userActivation?.isActive === false
    ) {
      return;
    }

    const rawUrl = event.data.url;
    if (!isSebLaunchUrl(rawUrl)) return;
    const url = /^sebs?:\/\//i.test(rawUrl) ? rawUrl : new URL(rawUrl, location.href).href;
    browser.runtime.sendMessage({
      type: "SEB_CAPTURE_URL",
      url,
      source: "page SEB launch",
      autoLaunch: true,
      pageUrl: location.href,
    }).catch(() => {});
  });

  const inject = () => {
    const script = document.createElement("script");
    script.src = browser.runtime.getURL("seb/launch-bridge-page.js");
    script.async = false;
    script.addEventListener("load", () => script.remove(), { once: true });
    script.addEventListener("error", () => script.remove(), { once: true });
    (document.head || document.documentElement).appendChild(script);
  };

  if (document.documentElement) {
    inject();
  } else {
    const observer = new MutationObserver(() => {
      if (!document.documentElement) return;
      observer.disconnect();
      inject();
    });
    observer.observe(document, { childList: true });
  }
})();