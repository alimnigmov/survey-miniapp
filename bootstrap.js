/* The URL fragment is never sent in HTTP requests. Remove our payload before loading the SDK. */
(() => {
  let pack = null;
  try {
    const params = new URLSearchParams(location.hash.slice(1));
    const encoded = params.get("cfg");
    if (encoded && encoded.length < 20000) {
      const base = encoded.replaceAll("-", "+").replaceAll("_", "/");
      const bytes = Uint8Array.from(atob(base + "=".repeat((4 - base.length % 4) % 4)), c => c.charCodeAt(0));
      pack = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    }
    params.delete("cfg");
    const hash = params.toString();
    history.replaceState(null, "", location.pathname + location.search + (hash ? "#" + hash : ""));
  } catch {
    pack = null;
  }
  Object.defineProperty(window, "__readSurveyPack", {
    configurable: true,
    value: () => { const value = pack; pack = null; return value; },
  });
})();
