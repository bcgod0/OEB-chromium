(() => {
  const originalSendMessage = browser.runtime.sendMessage.bind(browser.runtime);
  const MAX_SEB_SIZE = 8388608;

  function isSebLink(value) {
    if (/^sebs?:\/\//i.test(value)) {
      return !/^sebs?:\/\/application\/seb(?:;|$)/i.test(value);
    }
    try {
      const url = new URL(value, location.href);
      return /^https?:$/.test(url.protocol) &&
        (/(?:^|[/?=&])[^/?=&]*\.seb(?:$|[?#&])/i.test(value) ||
          /\/mod\/quiz\/accessrule\/seb\/config\.php$/i.test(url.pathname));
    } catch {
      return false;
    }
  }

  function normalizeUrl(value) {
    if (/^sebs?:\/\//i.test(value)) {
      return value.replace(/^sebs:/i, "https:").replace(/^seb:/i, "http:");
    }
    return new URL(value, location.href).href;
  }

  function getFilename(response) {
    const disposition = response.headers.get("content-disposition") || "";
    const match = disposition.match(/filename\*?\s*=\s*(?:UTF-8'')?"?([^";]+)/i);
    if (match?.[1]) {
      try {
        return decodeURIComponent(match[1]);
      } catch {
        return match[1];
      }
    }
    return decodeURIComponent(new URL(response.url).pathname.split("/").pop() || "") ||
      "configuration.seb";
  }

  async function captureFromPage(message) {
    const url = normalizeUrl(message.url);
    const response = await fetch(url, {
      credentials: "include",
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok || !response.body) return null;

    const bytes = new Uint8Array(await response.arrayBuffer());
    if (!bytes.length || bytes.length > MAX_SEB_SIZE) return null;
    return originalSendMessage({
      type: "SEB_PROCESS_BYTES",
      bytes: Array.from(bytes),
      filename: getFilename(response),
      source: message.source || "page SEB link",
    });
  }

  browser.runtime.sendMessage = function (message, ...args) {
    if (
      message?.type !== "SEB_CAPTURE_URL" ||
      (message.method || "GET").toUpperCase() !== "GET" ||
      typeof message.url !== "string" ||
      !isSebLink(message.url)
    ) {
      return originalSendMessage(message, ...args);
    }

    return captureFromPage(message).then(
      (result) => result || originalSendMessage(message, ...args),
      () => originalSendMessage(message, ...args),
    );
  };
})();