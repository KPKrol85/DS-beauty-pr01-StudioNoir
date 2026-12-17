import { wrapTabFocus } from "./wrap-tab-focus.js";

const ENTER_FULLSCREEN_LABEL = "Włącz pełny ekran";
const EXIT_FULLSCREEN_LABEL = "Wyłącz pełny ekran";

// An intentional swipe travels at least one control width, mostly
// horizontally, within a second; shorter or steeper touches are ignored.
const SWIPE_DISTANCE = 48;
const SWIPE_RATIO = 2;
const SWIPE_DURATION = 1000;

const FOCUSABLE_SELECTOR =
  'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

// Hidden, unrendered, disabled, and inert controls are not Tab stops.
const isFocusable = (element) =>
  element instanceof HTMLElement &&
  !element.matches(":disabled") &&
  !element.closest('[hidden], [inert], [aria-hidden="true"]') &&
  element.getClientRects().length > 0 &&
  getComputedStyle(element).visibility !== "hidden";

const pad = (value) => String(value).padStart(2, "0");

export const initLightbox = () => {
  const root = document.querySelector("[data-lightbox-root]");
  const items = [...document.querySelectorAll("[data-lightbox]")];
  if (!root || !items.length) return;

  const find = (selector) => root.querySelector(selector);
  const dialog = find('[role="dialog"]');
  const image = find("[data-lightbox-image]");
  const closeButton = find("button[data-lightbox-close]");
  const fullscreenButton = find("[data-lightbox-fullscreen]");
  const previousButton = find("[data-lightbox-previous]");
  const nextButton = find("[data-lightbox-next]");
  const counter = find("[data-lightbox-counter]");
  const position = find("[data-lightbox-position]");
  const description = find("[data-lightbox-description]");
  if (![
    dialog, image, closeButton, fullscreenButton, previousButton, nextButton,
    counter, position, description,
  ].every(Boolean)) return;

  // Upgrade the static cards in place, keeping their pictures and captions.
  const triggers = items.map((item) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = item.className;
    button.dataset.lightbox = item.dataset.lightbox;
    button.setAttribute("aria-labelledby", item.dataset.lightbox);
    button.append(...item.childNodes);
    item.replaceWith(button);
    return button;
  });

  let currentIndex = 0;
  let isOpen = false;
  let previousOverflow = "";
  // Each page element outside the viewer, with the inert state it had before opening.
  let background = [];
  // Every closing ends a viewing session, so fullscreen work still pending from
  // an earlier session never changes a later one.
  let session = 0;
  let fullscreenMode = null; // "native", "fallback", or null
  let nativeRequestSession = null;
  let pendingNativeRequest = null;
  let pendingNativeExit = null;
  let swipe = null;

  const render = () => {
    const thumbnail = triggers[currentIndex].querySelector("img");
    // Reuse a loaded picture candidate and its on-demand cache entry.
    const selectedSource = thumbnail.complete && thumbnail.naturalWidth > 0
      ? thumbnail.currentSrc : "";
    image.src = selectedSource || thumbnail.src;
    image.alt = thumbnail.alt;
    // While a new request is pending, the element still holds the previous bitmap.
    image.classList.toggle("is-loading", !image.complete);

    const number = currentIndex + 1;
    counter.textContent = `${pad(number)} / ${pad(triggers.length)}`;
    position.textContent = `Zdjęcie ${number} z ${triggers.length}:`;
    description.textContent = thumbnail.alt;
  };

  // complete stays false while a newer request is pending, so a superseded
  // response never reveals its image under the current caption.
  const settleImage = () => {
    if (image.complete) image.classList.remove("is-loading");
  };

  const navigate = (step) => {
    currentIndex = (currentIndex + step + triggers.length) % triggers.length;
    render();
  };

  const previous = () => navigate(-1);
  const next = () => navigate(1);

  const getFocusableElements = () =>
    [...dialog.querySelectorAll(FOCUSABLE_SELECTOR)].filter(isFocusable);

  // The rest of the page leaves the Tab order and the accessibility tree while
  // the viewer is open; each element's previous inert state is restored.
  const setBackgroundInert = (inert) => {
    if (inert) {
      background = [...document.body.children]
        .filter((element) => element instanceof HTMLElement && !element.contains(root))
        .map((element) => [element, element.inert]);
      background.forEach(([element]) => {
        element.inert = true;
      });
      return;
    }

    background.forEach(([element, wasInert]) => {
      element.inert = wasInert;
    });
    background = [];
  };

  const setFullscreenMode = (mode) => {
    fullscreenMode = mode;
    if (mode) {
      root.dataset.fullscreen = mode;
    } else {
      delete root.dataset.fullscreen;
    }
    fullscreenButton.setAttribute("aria-label", mode ? EXIT_FULLSCREEN_LABEL : ENTER_FULLSCREEN_LABEL);
  };

  // Native fullscreen belongs to the open session once that session requests it,
  // even when an earlier session's request is the one that completes.
  const ownsNativeFullscreen = () => isOpen && nativeRequestSession === session;

  // Resolves once the browser has left fullscreen; null when there is nothing to release.
  const releaseNativeFullscreen = () => {
    if (document.fullscreenElement !== root) return null;
    pendingNativeExit ??= document.exitFullscreen().catch(() => {}).finally(() => {
      pendingNativeExit = null;
    });
    return pendingNativeExit;
  };

  // Native fullscreen is used where the document allows it; otherwise, or when
  // the request is rejected, the viewer fills the viewport with CSS instead.
  const enterFullscreen = async () => {
    const request = session;
    if (document.fullscreenEnabled && typeof root.requestFullscreen === "function") {
      if (pendingNativeRequest === request) return;
      pendingNativeRequest = request;
      try {
        // The browser drops a request made while an earlier exit is in progress.
        if (pendingNativeExit) await pendingNativeExit;
        if (request !== session) return;
        nativeRequestSession = request;
        // The fullscreenchange listener records the state once the browser applies it.
        await root.requestFullscreen({ navigationUI: "hide" });
        if (!ownsNativeFullscreen()) releaseNativeFullscreen();
        return;
      } catch {
        // Rejected, for example by a permissions policy: use the fallback.
      } finally {
        if (pendingNativeRequest === request) pendingNativeRequest = null;
      }
    }

    if (request === session && isOpen) setFullscreenMode("fallback");
  };

  const exitFullscreen = () => {
    if (fullscreenMode === "fallback") {
      setFullscreenMode(null);
    } else {
      releaseNativeFullscreen();
    }
  };

  const toggleFullscreen = () => {
    if (fullscreenMode) {
      exitFullscreen();
    } else {
      enterFullscreen();
    }
  };

  const open = (index) => {
    isOpen = true;
    currentIndex = index;
    render();
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    setBackgroundInert(true);
    root.classList.add("is-open");
    root.setAttribute("aria-hidden", "false");
    closeButton.focus();
  };

  const focusCurrentTrigger = () => {
    const currentTrigger = triggers[currentIndex];
    if (document.contains(currentTrigger)) {
      currentTrigger.focus();
    }
  };

  const close = () => {
    if (!isOpen) return;
    isOpen = false;
    session += 1;
    swipe = null;
    // Fullscreen ends with the viewer; a native exit completes asynchronously.
    setFullscreenMode(null);
    const nativeExit = releaseNativeFullscreen();
    root.classList.remove("is-open");
    root.setAttribute("aria-hidden", "true");
    image.removeAttribute("src");
    document.body.style.overflow = previousOverflow;
    setBackgroundInert(false);
    focusCurrentTrigger();

    // The page outside a fullscreen element stays inert until the exit
    // completes, so focus returns then unless it has already moved on.
    const closedSession = session;
    nativeExit?.then(() => {
      const { activeElement } = document;
      const focusLost = !activeElement || activeElement === document.body || root.contains(activeElement);
      if (session === closedSession && focusLost) focusCurrentTrigger();
    });
  };

  triggers.forEach((trigger, index) => {
    trigger.addEventListener("click", () => {
      open(index);
    });
  });

  previousButton.addEventListener("click", previous);
  nextButton.addEventListener("click", next);
  fullscreenButton.addEventListener("click", toggleFullscreen);
  image.addEventListener("dblclick", toggleFullscreen);
  image.addEventListener("load", settleImage);
  image.addEventListener("error", settleImage);

  root.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("[data-lightbox-close]")) {
      close();
    }
  });

  // Also follows exits the page did not start, such as the browser's own Esc
  // handling, and undoes a request that settles after its session ended.
  document.addEventListener("fullscreenchange", () => {
    if (document.fullscreenElement === root) {
      if (ownsNativeFullscreen()) {
        setFullscreenMode("native");
      } else {
        releaseNativeFullscreen();
      }
    } else if (fullscreenMode === "native") {
      setFullscreenMode(null);
    }
  });

  // Passive listeners never block vertical scrolling, pinch zoom, or panning;
  // only a one-finger swipe at the page's own scale browses.
  dialog.addEventListener("touchstart", (event) => {
    const zoomed = (window.visualViewport?.scale ?? 1) > 1;
    const [touch] = event.touches;
    swipe = event.touches.length === 1 && !zoomed
      ? { x: touch.clientX, y: touch.clientY, time: event.timeStamp }
      : null;
  }, { passive: true });

  dialog.addEventListener("touchmove", (event) => {
    if (event.touches.length > 1) swipe = null;
  }, { passive: true });

  dialog.addEventListener("touchend", (event) => {
    const start = swipe;
    swipe = null;
    if (!start || event.touches.length > 0) return;

    const [touch] = event.changedTouches;
    const distanceX = touch.clientX - start.x;
    const distanceY = touch.clientY - start.y;
    if (
      Math.abs(distanceX) >= SWIPE_DISTANCE &&
      Math.abs(distanceX) >= Math.abs(distanceY) * SWIPE_RATIO &&
      event.timeStamp - start.time <= SWIPE_DURATION
    ) {
      navigate(distanceX < 0 ? 1 : -1);
    }
  }, { passive: true });

  dialog.addEventListener("touchcancel", () => {
    swipe = null;
  }, { passive: true });

  document.addEventListener("keydown", (event) => {
    if (!isOpen) return;

    // Escape leaves fullscreen first; only the standard view closes.
    if (event.key === "Escape") {
      if (fullscreenMode) {
        exitFullscreen();
      } else {
        close();
      }
      return;
    }

    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      if (event.key === "ArrowLeft") previous();
      else next();
      return;
    }

    if (event.key !== "Tab") return;

    wrapTabFocus(event, getFocusableElements());
  });
};
