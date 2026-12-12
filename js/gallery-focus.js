const revealFocusedItem = (item, header, contactBar) => {
  const { bottom: headerBottom } = header.getBoundingClientRect();
  const { top: barTop, height: barHeight } = contactBar.getBoundingClientRect();
  const availableHeight = barTop - headerBottom;
  if (!barHeight || availableHeight <= 0) return;

  const { top, bottom, height } = item.getBoundingClientRect();
  const { outlineWidth, outlineOffset } = getComputedStyle(item);
  const ring = Math.max(0, parseFloat(outlineWidth) + parseFloat(outlineOffset));
  // Tall cards can only show part of their outline. Keep the details in view.
  const bounds = height + 2 * ring <= availableHeight
    ? { top: top - ring, bottom: bottom + ring }
    : item.querySelector(".gallery__details")?.getBoundingClientRect();
  if (!bounds || bounds.bottom - bounds.top > availableHeight) return;

  // The root's scroll behavior already follows the reduced-motion preference.
  if (bounds.bottom > barTop) {
    window.scrollBy({ top: Math.ceil(bounds.bottom - barTop) });
  } else if (bounds.top < headerBottom) {
    window.scrollBy({ top: Math.floor(bounds.top - headerBottom) });
  }
};

export const initGalleryFocus = () => {
  const gallery = document.querySelector("[data-gallery]");
  const header = document.querySelector("[data-header]");
  const contactBar = document.querySelector(".mobile-cta");
  if (!gallery || !header || !contactBar) return;

  const mobileViewport = window.matchMedia("(max-width: 767px)");
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Tab" || event.defaultPrevented || !mobileViewport.matches) return;

    const previous = document.activeElement;
    // Let the browser move focus and start its own focus scroll first.
    window.requestAnimationFrame(() => {
      const item = gallery.querySelector(".gallery__item:focus-visible");
      if (item && item !== previous) revealFocusedItem(item, header, contactBar);
    });
  });
};
