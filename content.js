// Dark Reader stops on a page that has <meta name="darkreader-lock">.
// We add it while our theme is on, so the two extensions do not fight.
const setDarkReaderLock = (enabled) => {
  let meta = document.querySelector('meta[name="darkreader-lock"]');
  if (enabled && !meta) {
    meta = document.createElement("meta");
    meta.name = "darkreader-lock";
    (document.head || document.documentElement).appendChild(meta);
  } else if (!enabled && meta) {
    meta.remove();
  }
};

const setDark = (enabled) => {
  document.documentElement.setAttribute("data-gr-dark", enabled ? "active" : "");
  setDarkReaderLock(enabled);
};

setDark(true);

chrome.storage.sync.get("enabled", ({ enabled }) => {
  setDark(enabled !== false);
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.action === "toggle") {
    setDark(msg.enabled);
  }
});

const swapLogo = () => {
  const logo = document.querySelector(".siteHeader__logo");
  if (logo) {
    logo.style.backgroundImage = `url(${chrome.runtime.getURL("images/goodreads-logo.svg")})`;
  }
};

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", swapLogo);
} else {
  swapLogo();
}
