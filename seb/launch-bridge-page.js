(() => {
  const CHANNEL = "oeb-seb-launch-v1";
  const originalOpen = window.open;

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

  function capture(url) {
    const target = String(url || "");
    if (!isSebLaunchUrl(target) || navigator.userActivation?.isActive === false) {
      return false;
    }
    window.postMessage({ channel: CHANNEL, type: "launch", url: target }, "*");
    return true;
  }

  window.open = function (url, ...args) {
    if (capture(url)) return null;
    return Reflect.apply(originalOpen, this, [url, ...args]);
  };

  for (const method of ["assign", "replace"]) {
    const descriptor = Object.getOwnPropertyDescriptor(Location.prototype, method);
    if (!descriptor?.writable || typeof descriptor.value !== "function") continue;
    Object.defineProperty(Location.prototype, method, {
      ...descriptor,
      value(url) {
        if (capture(url)) return;
        return Reflect.apply(descriptor.value, this, [url]);
      },
    });
  }
})();