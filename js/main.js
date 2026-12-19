import { initReveal } from "./reveal.js";
import { initHeader } from "./header.js";
import { initNav } from "./nav.js";
import { initLightbox } from "./lightbox.js";
import { initGalleryFocus } from "./gallery-focus.js";
import { initBooking } from "./booking.js";
import { initTheme } from "./theme.js";
import { initBackToTop } from "./back-to-top.js";
import { initPwaInstall } from "./pwa-install.js";

const init = () => {
  initPwaInstall();
  initHeader();
  initNav();
  initReveal();
  initLightbox();
  initGalleryFocus();
  initBooking();
  initTheme();
  initBackToTop();

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Tab" || event.defaultPrevented) return;

    // Let native Tab scrolling finish before restoring smooth fragment scrolling.
    const root = document.documentElement;
    root.classList.add("is-tabbing");
    window.requestAnimationFrame(() => root.classList.remove("is-tabbing"));
  });
};

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/service-worker.js").catch((error) => {
      console.error("Service worker registration failed:", error);
    });
  });
}
