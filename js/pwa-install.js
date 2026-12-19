const SHOW_DELAY = 15_000;
const DISMISS_KEY = "studio-noir-install-dismissed";
// Match the width and offset of the global focus outline in css/base.css.
const FOCUS_CLEARANCE = 5;

const wasDismissed = () => {
  try {
    return window.sessionStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
};

export const initPwaInstall = () => {
  const banner = document.querySelector("[data-pwa-install]");
  const install = banner?.querySelector("[data-pwa-install-action]");
  const dismiss = banner?.querySelector("[data-pwa-install-dismiss]");
  if (!install || !dismiss) return;

  const appMode = window.matchMedia("(display-mode: standalone), (display-mode: minimal-ui), (display-mode: window-controls-overlay)");
  const isApp = () => appMode.matches || navigator.standalone === true;
  if (isApp() || wasDismissed()) return;

  let deferredPrompt;
  let timer;
  let suppressed = false;
  let prompting = false;
  let focusListeners;
  let cornerObserver;
  let focusFrame = null;

  const updateFocusClearance = () => {
    const active = document.activeElement;
    let overlaps = false;
    if (active?.matches(":focus-visible") && !banner.contains(active)) {
      const { top, right, bottom, left } = active.getBoundingClientRect();
      const panel = banner.getBoundingClientRect();
      overlaps = right + FOCUS_CLEARANCE > panel.left && left - FOCUS_CLEARANCE < panel.right &&
        bottom + FOCUS_CLEARANCE > panel.top && top - FOCUS_CLEARANCE < panel.bottom;
    }
    banner.classList.toggle("is-obscuring-focus", overlaps);
  };

  const scheduleFocusUpdate = () => {
    if (focusFrame !== null) return;
    focusFrame = window.requestAnimationFrame(() => {
      focusFrame = null;
      updateFocusClearance();
    });
  };

  const hide = () => {
    window.clearTimeout(timer);
    if (focusFrame !== null) {
      window.cancelAnimationFrame(focusFrame);
      focusFrame = null;
    }
    deferredPrompt = undefined;
    banner.hidden = true;
    focusListeners?.abort();
    cornerObserver?.disconnect();
  };

  const suppress = () => {
    suppressed = true;
    hide();
  };

  const dismissForSession = () => {
    suppress();
    try {
      window.sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // The in-memory suppression still applies to the current document.
    }
  };

  const show = () => {
    if (!deferredPrompt || suppressed || isApp() || wasDismissed()) {
      hide();
      return;
    }

    banner.hidden = false;
    updateFocusClearance();
    focusListeners = new AbortController();
    const { signal } = focusListeners;
    document.addEventListener("focusin", updateFocusClearance, { signal });
    document.addEventListener("focusout", scheduleFocusUpdate, { signal });
    window.addEventListener("scroll", scheduleFocusUpdate, { capture: true, passive: true, signal });
    window.addEventListener("resize", scheduleFocusUpdate, { signal });

    // The existing control can move the banner after scroll observers run.
    const backToTop = document.querySelector("[data-back-to-top]");
    if (backToTop) {
      cornerObserver = new MutationObserver(updateFocusClearance);
      cornerObserver.observe(backToTop, { attributeFilter: ["class"] });
    }
  };

  window.addEventListener("beforeinstallprompt", (event) => {
    if (suppressed || prompting || isApp() || wasDismissed() || typeof event.prompt !== "function") return;

    event.preventDefault();
    deferredPrompt = event;
    if (!banner.hidden) return;

    window.clearTimeout(timer);
    // Installability may be reported before or after the 15-second page delay.
    timer = window.setTimeout(show, Math.max(0, SHOW_DELAY - performance.now()));
  });

  install.addEventListener("click", async () => {
    if (banner.hidden || !deferredPrompt || prompting || suppressed || isApp()) return;

    const event = deferredPrompt;
    deferredPrompt = undefined;
    prompting = true;
    install.setAttribute("aria-disabled", "true");

    try {
      // The saved event is single-use. Call prompt() in the click's user gesture.
      const { outcome } = await event.prompt();
      if (outcome === "dismissed") dismissForSession();
      else if (outcome === "accepted") suppress();
    } catch {
      // The event can expire. A new browser event can offer installation again.
    } finally {
      hide();
      prompting = false;
      install.removeAttribute("aria-disabled");
    }
  });

  dismiss.addEventListener("click", dismissForSession);
  window.addEventListener("appinstalled", suppress);
  // A restored document can inherit a dismissal made on a subsequent page load.
  window.addEventListener("pageshow", () => {
    if (isApp() || wasDismissed()) suppress();
  });
  appMode.addEventListener?.("change", () => {
    if (isApp()) hide();
  });
};
