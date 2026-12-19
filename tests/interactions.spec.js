import { expect, test } from "@playwright/test";

// Focused checks for the interactions outside the navigation: the booking demo
// (js/booking.js), the gallery lightbox (js/lightbox.js), the back-to-top
// control rendered by build/shared-footer.js (js/back-to-top.js), and theme
// persistence across a reload and pages. First-paint theme resolution and
// single-page switching are covered by tests/theme-first-paint.spec.js.
// The lightbox cases also cover fullscreen (native and CSS fallback), touch
// swipes, and mobile contact-bar compatibility at short heights.
const DESKTOP = { width: 1280, height: 800 };
const LEGAL_PAGES = ["/privacy.html", "/terms.html", "/cookies.html"];
const BOOKING_UNAVAILABLE = "Interaktywny pokaz wymaga JavaScriptu.";

test.use({ viewport: DESKTOP, reducedMotion: "reduce" });

// Summary status, action label, and described hint for each selection state.
const BOOKING_STATES = {
  empty: { status: "Brak wyboru.", hint: "Wybierz usługę i stylistę, aby zakończyć demo.", ready: false },
  noStylist: { status: "Brakuje stylisty.", hint: "Wybierz stylistę, aby zakończyć demo.", ready: false },
  noService: { status: "Brakuje usługi.", hint: "Wybierz usługę, aby zakończyć demo.", ready: false },
  ready: {
    status: "Wybór kompletny.",
    hint: "Pokaz kończy się na tej stronie — nic nie zostanie wysłane ani zapisane.",
    ready: true,
  },
  completed: {
    status: "Demo zakończone — wizyta nie została umówiona, nic nie wysłano ani nie zapisano.",
    hint: "Zmień usługę lub stylistę, aby powtórzyć demo.",
    ready: false,
    label: "Demo zakończone",
  },
};

const getBooking = (page) => {
  const root = page.locator("[data-booking]");
  return {
    services: root.locator("[data-booking-service]"),
    stylists: root.locator("[data-booking-stylist]"),
    choice: (name) => root.getByRole("button", { name, exact: true }),
    summaryService: root.locator("[data-summary-service]"),
    summaryStylist: root.locator("[data-summary-stylist]"),
    status: root.locator("[data-summary-status]"),
    action: root.locator("[data-booking-cta]"),
  };
};

// Only the selected choice of a step is pressed; every other one states aria-pressed="false".
const expectPressed = async (options, selected) => {
  const values = await options.evaluateAll((nodes) => nodes.map((node) => node.textContent));
  for (const [index, value] of values.entries()) {
    await expect(options.nth(index)).toHaveAttribute("aria-pressed", String(value === selected));
  }
};

// The pressed choices, summary, action state, and its hint are rendered together.
const expectBooking = async (booking, state, { service = null, stylist = null } = {}) => {
  await expectPressed(booking.services, service);
  await expectPressed(booking.stylists, stylist);
  await expect(booking.summaryService).toHaveText(service ?? "—");
  await expect(booking.summaryStylist).toHaveText(stylist ?? "—");
  await expect(booking.status).toHaveText(state.status);
  await expect(booking.action).toHaveText(state.label ?? "Zakończ demo");
  await expect(booking.action).toHaveAttribute("aria-disabled", String(!state.ready));
  await expect(booking.action).toHaveAccessibleDescription(state.hint);
};

test.describe("booking demo without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  for (const viewport of [DESKTOP, { width: 375, height: 812 }]) {
    test(`${viewport.width}px: card links reach the fallback and contact links are keyboard accessible`, async ({ page }) => {
      await page.setViewportSize(viewport);
      const section = page.locator("main #booking");
      for (const name of ["Wybierz usługę: Koloryzacja", "Wybierz stylistę: Leon Zawadzki"]) {
        await page.goto("/");
        await page.getByRole("link", { name, exact: true }).click();
        await expect(page).toHaveURL(/\/#booking$/);
        await expect(section).toBeInViewport();
        await expect(section.getByRole("button")).toHaveCount(0);
        await expect(section.getByRole("group")).toHaveCount(0);
      }

      await expect(section.getByText(BOOKING_UNAVAILABLE)).toBeVisible();
      const links = section.getByRole("link");
      await expect(links).toHaveCount(2);
      for (const [index, href] of ["tel:+48533537091", "mailto:studio@kpcode.pl"].entries()) {
        await expect(links.nth(index)).toHaveAttribute("href", href);
        await page.keyboard.press("Tab");
        await expect(links.nth(index)).toBeFocused();
      }
    });
  }
});

test.describe("booking demo", () => {
  test("keeps both hero actions on one row at the wide installation screenshot size", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready.then(() => undefined));

    const actions = page.locator(".hero__actions");
    await expect(actions.getByRole("link", { name: "Wypróbuj rezerwację", exact: true })).toBeVisible();
    await expect(actions.getByRole("link", { name: "Zobacz usługi", exact: true })).toBeVisible();
    const rows = await actions.getByRole("link").evaluateAll((links) =>
      links.map((link) => link.getBoundingClientRect().top)
    );
    expect(rows).toHaveLength(2);
    expect(Math.abs(rows[0] - rows[1])).toBeLessThan(1);
  });

  test("starts unselected with a focusable, described, unavailable action", async ({ page }) => {
    let releaseMain;
    const mainReleased = new Promise((resolve) => (releaseMain = resolve));
    await page.route("**/js/main.js", async (route) => {
      await mainReleased;
      await route.continue();
    });

    await page.goto("/", { waitUntil: "commit" });
    const booking = getBooking(page);
    const root = page.locator("[data-booking]");
    const unavailable = page.getByText(BOOKING_UNAVAILABLE);

    try {
      await expect(booking.services).toHaveCount(5);
      await expect(booking.stylists).toHaveCount(3);
      await expect(booking.action).toHaveCount(1);
      await expect(root.getByRole("button")).toHaveCount(0);
      await expect(root.locator(".booking__summary")).toBeHidden();
      await expect(unavailable).toBeVisible();
    } finally {
      releaseMain();
    }

    await page.waitForLoadState("load");
    await expect(root.getByRole("button")).toHaveCount(9);
    await expect(unavailable).toBeHidden();
    await expect(root.locator(".booking__summary")).toHaveAttribute("aria-live", "polite");
    await expectBooking(booking, BOOKING_STATES.empty);
    await expect(booking.action).toHaveAttribute("aria-describedby", "booking-requirement");

    // aria-disabled, not disabled: the action stays the Tab stop after the last stylist.
    await booking.choice("Sofia").focus();
    await page.keyboard.press("Tab");
    await expect(booking.action).toBeFocused();

    await page.keyboard.press("Enter");
    await expectBooking(booking, BOOKING_STATES.empty);
    await expect(booking.action).toBeFocused();
  });

  test("keeps the fallback and author contact when the booking module fails to load", async ({ page }) => {
    await page.route("**/js/booking.js", (route) => route.abort());
    const failedRequest = page.waitForEvent("requestfailed", {
      predicate: (request) => new URL(request.url()).pathname === "/js/booking.js",
    });
    await page.goto("/#booking");
    await failedRequest;

    const section = page.locator("main #booking");
    await expect(section.getByText(BOOKING_UNAVAILABLE)).toBeVisible();
    await expect(section.getByRole("button")).toHaveCount(0);
    await expect(section.getByRole("group")).toHaveCount(0);
    const phone = section.getByRole("link", { name: /Zadzwoń do KP_Code/ });
    const email = section.getByRole("link", { name: "Napisz e-mail do KP_Code Digital Studio" });
    await expect(phone).toBeVisible();
    await expect(phone).toHaveAttribute("href", "tel:+48533537091");
    await expect(email).toBeVisible();
    await expect(email).toHaveAttribute("href", "mailto:studio@kpcode.pl");
  });

  test("card links preselect and focus the matching choice and keep the other step", async ({ page }) => {
    await page.goto("/");
    const booking = getBooking(page);
    const section = page.locator('main section[id="booking"]');

    const preselect = async (label, linkName, choice) => {
      const link = page.getByRole("link", { name: linkName, exact: true });
      await expect(link).toHaveText(label);
      await expect(link).toHaveAttribute("href", "#booking");
      await link.click();
      await expect(page).toHaveURL(/\/#booking$/);
      await expect(section).toBeInViewport();
      // Retried until the fragment navigation's focus reset has been followed by the refocus.
      await expect(booking.choice(choice)).toBeFocused();
      await expect(booking.choice(choice)).toBeInViewport();
    };

    await preselect("Wybierz usługę", "Wybierz usługę: Koloryzacja", "Koloryzacja");
    await expectBooking(booking, BOOKING_STATES.noStylist, { service: "Koloryzacja" });

    await preselect("Wybierz stylistę", "Wybierz stylistę: Leon Zawadzki", "Leon");
    await expectBooking(booking, BOOKING_STATES.ready, { service: "Koloryzacja", stylist: "Leon" });

    await preselect("Wybierz usługę", "Wybierz usługę: Strzyżenie", "Strzyżenie");
    await expectBooking(booking, BOOKING_STATES.ready, { service: "Strzyżenie", stylist: "Leon" });

    // Keyboard order continues from the preselected choice, not from the section start.
    await page.keyboard.press("Tab");
    await expect(booking.choice("Koloryzacja")).toBeFocused();
  });

  test("completing the demo sends and stores nothing, and changing either choice resets it", async ({ page }) => {
    await page.goto("/");
    const booking = getBooking(page);

    await booking.choice("Sofia").click();
    await expectBooking(booking, BOOKING_STATES.noService, { stylist: "Sofia" });
    await booking.choice("Stylizacja").click();
    await expectBooking(booking, BOOKING_STATES.ready, { service: "Stylizacja", stylist: "Sofia" });

    const url = page.url();
    const submissions = [];
    page.on("request", (request) => {
      if (request.method() !== "GET" || ["document", "fetch", "xhr", "ping"].includes(request.resourceType())) {
        submissions.push(`${request.method()} ${request.url()}`);
      }
    });

    await booking.action.focus();
    await page.keyboard.press("Enter");
    await expectBooking(booking, BOOKING_STATES.completed, { service: "Stylizacja", stylist: "Sofia" });
    // aria-disabled keeps focus on the action once the demo is complete.
    await expect(booking.action).toBeFocused();
    expect(page.url()).toBe(url);
    expect(submissions).toEqual([]);
    // Nothing is stored apart from the theme preference, which js/theme.js owns.
    const stored = await page.evaluate(() => [
      Object.keys(localStorage).filter((key) => key !== "studio-noir-theme"),
      sessionStorage.length,
    ]);
    expect(stored).toEqual([[], 0]);

    await booking.choice("Maja").click();
    await expectBooking(booking, BOOKING_STATES.ready, { service: "Stylizacja", stylist: "Maja" });

    await booking.action.click();
    await expectBooking(booking, BOOKING_STATES.completed, { service: "Stylizacja", stylist: "Maja" });
    await booking.choice("Pielęgnacja").click();
    await expectBooking(booking, BOOKING_STATES.ready, { service: "Pielęgnacja", stylist: "Maja" });
  });
});

const pad = (value) => String(value).padStart(2, "0");

const getLightbox = (page) => {
  const root = page.locator("[data-lightbox-root]");
  return {
    root,
    thumbnails: page.locator("[data-lightbox]"),
    dialog: page.getByRole("dialog", { name: "Podgląd zdjęcia" }),
    image: root.locator("[data-lightbox-image]"),
    caption: root.locator("[data-lightbox-caption]"),
    description: root.locator("[data-lightbox-description]"),
    counter: root.locator("[data-lightbox-counter]"),
    // Its accessible name follows the state, so it is located by its hook.
    fullscreen: root.locator("[data-lightbox-fullscreen]"),
    close: root.getByRole("button", { name: "Zamknij", exact: true }),
    previous: root.getByRole("button", { name: "Poprzednie zdjęcie" }),
    next: root.getByRole("button", { name: "Następne zdjęcie" }),
  };
};

// The dialog's Tab stops in visual and DOM order.
const lightboxControls = (lightbox) => [lightbox.fullscreen, lightbox.close, lightbox.previous, lightbox.next];

// Make the loaded-candidate cases deterministic despite native lazy loading.
const loadGalleryImages = async (lightbox) => {
  await lightbox.thumbnails.last().scrollIntoViewIfNeeded();
  await lightbox.thumbnails.first().scrollIntoViewIfNeeded();
  await expect.poll(() => lightbox.thumbnails.locator("img").evaluateAll((images) =>
    images.every((img) => img.complete && img.naturalWidth > 0))).toBe(true);
};

// The live caption announces the position and description once; the counter
// repeats the position visually and stays out of the accessibility tree.
const expectLightboxCaption = async (lightbox, index, alt, count) => {
  await expect(lightbox.caption).toHaveText(`Zdjęcie ${index + 1} z ${count}: ${alt}`);
  await expect(lightbox.description).toHaveText(alt);
  await expect(lightbox.counter).toHaveText(`${pad(index + 1)} / ${pad(count)}`);
  await expect(lightbox.counter).toHaveAttribute("aria-hidden", "true");
};

// The dialog shows the thumbnail's image and description; the caption adds its position.
const expectLightboxImage = async (lightbox, index) => {
  const count = await lightbox.thumbnails.count();
  const { src, alt } = await lightbox.thumbnails
    .nth(index)
    .locator("img")
    .evaluate((img) => ({ src: img.currentSrc || img.src, alt: img.alt }));

  await expect(lightbox.image).toHaveJSProperty("src", src);
  await expect(lightbox.image).toHaveAttribute("alt", alt);
  await expectLightboxCaption(lightbox, index, alt, count);
  await expect.poll(() => lightbox.image.evaluate((img) =>
    img.complete && img.naturalWidth > 0 && img.naturalHeight > 0)).toBe(true);
  await expect(lightbox.image).not.toHaveClass(/\bis-loading\b/);
};

// Intersect with the viewport and every clipping ancestor, not just the img box.
// For images, measure the actual object-fit: contain bitmap inside that box.
const lightboxGeometry = (target) => target.evaluate((element) => {
  const box = element.getBoundingClientRect();
  const style = getComputedStyle(element);
  const ring = element.matches(":focus-visible")
    ? parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset) : 0;
  let width = box.width;
  let height = box.height;
  if (element instanceof HTMLImageElement) {
    const scale = Math.min(width / element.naturalWidth, height / element.naturalHeight);
    width = element.naturalWidth * scale;
    height = element.naturalHeight * scale;
  }
  const left = box.left + (box.width - width) / 2 - ring;
  const top = box.top + (box.height - height) / 2 - ring;
  const right = left + width + ring * 2;
  const bottom = top + height + ring * 2;
  let clip = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    const parentStyle = getComputedStyle(parent);
    const rect = parent.getBoundingClientRect();
    if (parentStyle.overflowX !== "visible") {
      clip.left = Math.max(clip.left, rect.left + parent.clientLeft);
      clip.right = Math.min(clip.right, rect.left + parent.clientLeft + parent.clientWidth);
    }
    if (parentStyle.overflowY !== "visible") {
      clip.top = Math.max(clip.top, rect.top + parent.clientTop);
      clip.bottom = Math.min(clip.bottom, rect.top + parent.clientTop + parent.clientHeight);
    }
    // The fixed viewer's ancestors never clip it, including the root element
    // that native fullscreen sets to overflow: hidden.
    if (parentStyle.position === "fixed") break;
  }
  const dialog = element.closest('[role="dialog"]');
  const dialogStyle = getComputedStyle(dialog);
  const availableWidth = dialog.clientWidth - parseFloat(dialogStyle.paddingLeft) -
    parseFloat(dialogStyle.paddingRight);
  const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
  return {
    width, height,
    fullyVisible: left >= clip.left - 1 && right <= clip.right + 1 &&
      top >= clip.top - 1 && bottom <= clip.bottom + 1,
    hit: element.contains(hit),
    focusVisible: element.matches(":focus-visible") && style.outlineStyle === "solid" &&
      parseFloat(style.outlineWidth) >= 2,
    // A useful preview fits the entire bitmap into at least half the viewport's
    // height, unless its natural aspect ratio exhausts the dialog width first.
    usefulHeight: element instanceof HTMLImageElement
      ? Math.min(innerHeight / 2, availableWidth * element.naturalHeight / element.naturalWidth) : 0,
    direction: top < clip.top ? -1 : 1,
  };
});

// Real wheel input proves the scroll range is reachable without locator auto-scroll.
const revealLightboxTarget = async (page, lightbox, target) => {
  const dialogBox = await lightbox.dialog.boundingBox();
  await page.mouse.move(dialogBox.x + dialogBox.width / 2, dialogBox.y + dialogBox.height / 2);
  // Let Chromium update compositor hit testing after native focus scrolling.
  await lightbox.dialog.evaluate(() => new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))));
  for (let step = 0; step < 5; step += 1) {
    const geometry = await lightboxGeometry(target);
    if (geometry.fullyVisible) return;
    const top = await lightbox.dialog.evaluate((dialog) => dialog.scrollTop);
    await page.mouse.wheel(0, geometry.direction * dialogBox.height / 2);
    await expect.poll(() => lightbox.dialog.evaluate((dialog) => dialog.scrollTop)).not.toBe(top);
  }
  expect((await lightboxGeometry(target)).fullyVisible).toBe(true);
};

const expectLightboxFocus = async (control) => {
  await expect(control).toBeFocused();
  await expect.poll(async () => {
    const { fullyVisible, focusVisible, hit } = await lightboxGeometry(control);
    return { fullyVisible, focusVisible, hit };
  }).toEqual({ fullyVisible: true, focusVisible: true, hit: true });
};

// The inert state of every page element outside the viewer, in document order.
const backgroundInertState = (page) => page.evaluate(() =>
  [...document.body.children]
    .filter((element) => !element.matches("[data-lightbox-root]"))
    .map((element) => element.inert));

test.describe("gallery without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  for (const viewport of [DESKTOP, { width: 375, height: 812 }]) {
    test(`${viewport.width}px: shows all photographs and captions without preview controls`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto("/#gallery");
      const gallery = page.locator("[data-gallery]");
      const lightbox = getLightbox(page);

      await expect(gallery.getByRole("button")).toHaveCount(0);
      await expect(gallery.getByRole("link")).toHaveCount(0);
      await expect(gallery.getByRole("img", { name: /\S/ })).toHaveCount(6);
      await expect(gallery.locator(".gallery__caption [id]")).toHaveText([
        "Kolor w ruchu", "Niskie upięcie", "Krótkie cięcie z teksturą",
        "Miedziany refleks", "Gładkie, ciemne włosy", "Naturalne loki",
      ]);
      for (const item of await lightbox.thumbnails.all()) {
        await expect(item.locator(".gallery__caption")).toBeVisible();
        await expect(item.locator(".gallery__preview-icon")).toBeHidden();
        expect(await item.evaluate((element) => element.tabIndex)).toBe(-1);
      }
      await loadGalleryImages(lightbox);
      await expect(lightbox.dialog).toHaveCount(0);
    });
  }
});

test.describe("gallery lightbox", () => {
  test("reuses all six loaded picture candidates without requesting their fallback variants", async ({ page }) => {
    await page.goto("/");
    const lightbox = getLightbox(page);
    await loadGalleryImages(lightbox);
    const sources = await lightbox.thumbnails.locator("img").evaluateAll((images) =>
      images.map((img) => ({ selected: img.currentSrc, fallback: img.src })));
    for (const source of sources) {
      expect(source.selected).not.toBe(source.fallback);
      expect(source.selected).toMatch(/\.avif$/);
    }
    const fallbackRequests = [];
    page.on("request", (request) => {
      if (sources.some((source) => source.fallback === request.url())) fallbackRequests.push(request.url());
    });

    await lightbox.thumbnails.first().click();
    for (let index = 0; index < 6; index += 1) {
      await expectLightboxImage(lightbox, index);
      await lightbox.next.click();
    }
    await expectLightboxImage(lightbox, 0);
    await lightbox.close.click();
    await expect(lightbox.thumbnails.first()).toBeFocused();
    await page.keyboard.press("Enter");
    await expectLightboxImage(lightbox, 0);
    await page.keyboard.press("Escape");
    expect(fallbackRequests).toEqual([]);
  });

  test("uses src for unavailable thumbnails and ignores an older response after rapid navigation", async ({ page }) => {
    let releaseFirst;
    let firstReady;
    let firstFinished;
    const held = new Promise((resolve) => { releaseFirst = resolve; });
    const ready = new Promise((resolve) => { firstReady = resolve; });
    const finished = new Promise((resolve) => { firstFinished = resolve; });
    await page.route("**/assets/img/work/**", async (route) => {
      const url = route.request().url();
      // Failed picture candidates leave the original WebP src as the usable fallback.
      if (url.endsWith(".avif")) return route.abort();
      if (url.endsWith("work-01-800.webp")) {
        const response = await route.fetch();
        firstReady();
        await held;
        await route.fulfill({ response });
        firstFinished();
        return;
      }
      await route.continue();
    });
    await page.goto("/");
    const lightbox = getLightbox(page);
    await lightbox.thumbnails.last().scrollIntoViewIfNeeded();
    await lightbox.thumbnails.first().scrollIntoViewIfNeeded();
    await expect.poll(() => lightbox.thumbnails.locator("img").evaluateAll((images) =>
      images.every((img) => img.complete && img.naturalWidth === 0))).toBe(true);
    const fallback = await lightbox.thumbnails.locator("img").evaluateAll((images) =>
      images.map((img) => ({ src: img.src, alt: img.alt })));
    const expectFallback = async (index) => {
      await expect(lightbox.image).toHaveJSProperty("src", fallback[index].src);
      await expect(lightbox.image).toHaveAttribute("alt", fallback[index].alt);
      await expectLightboxCaption(lightbox, index, fallback[index].alt, 6);
      await expect.poll(() => lightbox.image.evaluate((img) =>
        img.complete && img.naturalWidth > 0 && img.naturalHeight > 0)).toBe(true);
      await expect(lightbox.image).not.toHaveClass(/\bis-loading\b/);
    };

    try {
      await lightbox.thumbnails.first().click();
      await ready;
      await expect(lightbox.image).toHaveJSProperty("src", fallback[0].src);
      // A pending photograph stays hidden until its response arrives.
      await expect(lightbox.image).toHaveClass(/\bis-loading\b/);
      // Dispatch several changes in one task while the first image is still pending.
      await page.evaluate(() => {
        for (const key of ["ArrowRight", "ArrowRight", "ArrowRight", "ArrowRight", "ArrowLeft"]) {
          document.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
        }
      });
      await expectFallback(3);
      releaseFirst();
      await finished;
      await expectFallback(3);
      await page.keyboard.press("Escape");
      await expect(lightbox.thumbnails.nth(3)).toBeFocused();
      await expect(lightbox.image).not.toHaveAttribute("src");
      await page.keyboard.press("Enter");
      await expectFallback(3);
      await lightbox.previous.click();
      await expectFallback(2);
      await lightbox.close.click();
      await expect(lightbox.thumbnails.nth(2)).toBeFocused();
    } finally {
      releaseFirst();
    }
  });

  test("a thumbnail opens a modal dialog that takes focus, isolates the page, locks scrolling, and keeps Tab inside", async ({ page }) => {
    await page.goto("/");
    const lightbox = getLightbox(page);
    const body = page.locator("body");

    await expect(lightbox.thumbnails).toHaveCount(6);
    const previews = page.locator("[data-gallery]").getByRole("button", { name: /^Powiększ / });
    await expect(previews).toHaveCount(6);
    await expect(previews.first()).toHaveAccessibleName("Powiększ Kolor w ruchu");
    await expect(previews.first().locator(".gallery__preview-icon")).toBeVisible();
    await expect(lightbox.root).toHaveAttribute("aria-hidden", "true");
    await expect(lightbox.dialog).toHaveCount(0);

    await loadGalleryImages(lightbox);
    await lightbox.thumbnails.nth(2).click();
    await expect(lightbox.root).toHaveAttribute("aria-hidden", "false");
    await expect(lightbox.dialog).toBeVisible();
    await expect(lightbox.dialog).toHaveAttribute("aria-modal", "true");
    await expect(lightbox.dialog).toHaveAttribute("aria-describedby", "lightbox-caption");
    await expect(lightbox.caption).toHaveAttribute("aria-live", "polite");
    await expect(lightbox.close).toBeFocused();
    await expectLightboxImage(lightbox, 2);
    await expect(body).toHaveCSS("overflow", "hidden");

    // Neither Tab, pointer, nor the accessibility tree reaches the page behind.
    expect((await backgroundInertState(page)).every(Boolean)).toBe(true);
    const outside = page.locator("[data-header] a[href]").first();
    expect(await outside.evaluate((link) => {
      link.focus();
      return document.activeElement === link;
    })).toBe(false);

    // Fullscreen, Close, Previous, and Next are the only Tab stops, in visual
    // order; Tab and Shift+Tab wrap at the ends.
    for (const control of [lightbox.previous, lightbox.next, lightbox.fullscreen, lightbox.close]) {
      await page.keyboard.press("Tab");
      await expect(control).toBeFocused();
    }
    await page.keyboard.press("Shift+Tab");
    await expect(lightbox.fullscreen).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(lightbox.next).toBeFocused();
    await expectLightboxImage(lightbox, 2);

    await page.keyboard.press("Enter");
    await expectLightboxImage(lightbox, 3);
    await expect(lightbox.next).toBeFocused();
  });

  test("Tab wrapping skips hidden, invisible, and disabled controls in the dialog", async ({ page }) => {
    await page.goto("/");
    const lightbox = getLightbox(page);
    await loadGalleryImages(lightbox);
    await lightbox.thumbnails.first().click();
    await lightbox.dialog.evaluate((dialog) => {
      const button = (setup) => {
        const element = document.createElement("button");
        element.type = "button";
        element.textContent = "Test";
        setup(element);
        return element;
      };
      dialog.prepend(button((element) => { element.disabled = true; }));
      dialog.append(
        button((element) => { element.hidden = true; }),
        button((element) => { element.style.visibility = "hidden"; }),
        button((element) => { element.disabled = true; }),
      );
    });

    await lightbox.next.focus();
    await page.keyboard.press("Tab");
    await expect(lightbox.fullscreen).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(lightbox.next).toBeFocused();
  });

  test("arrow keys browse in a loop, and Escape restores scrolling and focuses the current image's thumbnail", async ({ page }) => {
    await page.goto("/");
    const lightbox = getLightbox(page);
    const body = page.locator("body");

    await loadGalleryImages(lightbox);
    await lightbox.thumbnails.first().focus();
    await page.keyboard.press("Enter");
    await expect(lightbox.close).toBeFocused();
    await expectLightboxImage(lightbox, 0);

    await page.keyboard.press("ArrowLeft");
    await expectLightboxImage(lightbox, 5);
    await page.keyboard.press("ArrowRight");
    await expectLightboxImage(lightbox, 0);
    await page.keyboard.press("ArrowRight");
    await expectLightboxImage(lightbox, 1);
    await expect(lightbox.close).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(lightbox.root).toHaveAttribute("aria-hidden", "true");
    await expect(lightbox.root).toBeHidden();
    await expect(lightbox.dialog).toHaveCount(0);
    await expect(lightbox.image).not.toHaveAttribute("src");
    await expect(body).not.toHaveCSS("overflow", "hidden");
    // Focus returns to the thumbnail of the image last shown, not to the one that opened the dialog.
    await expect(lightbox.thumbnails.nth(1)).toBeFocused();
  });

  test("closing restores each page element's previous inert state and the previous scroll lock", async ({ page }) => {
    await page.goto("/");
    const lightbox = getLightbox(page);
    await loadGalleryImages(lightbox);
    await page.evaluate(() => {
      document.querySelector(".mobile-cta").inert = true;
      document.body.style.overflow = "clip";
    });
    const before = await backgroundInertState(page);
    expect(before).toContain(true);
    expect(before).toContain(false);

    await lightbox.thumbnails.nth(4).click();
    await expect(page.locator("body")).toHaveCSS("overflow", "hidden");
    expect((await backgroundInertState(page)).every(Boolean)).toBe(true);

    await page.keyboard.press("Escape");
    await expect(lightbox.thumbnails.nth(4)).toBeFocused();
    expect(await backgroundInertState(page)).toEqual(before);
    expect(await page.evaluate(() => document.body.style.overflow)).toBe("clip");
  });

  test("icons stay painted in forced colors, and only motion-enabled pointers move the arrows", async ({ page }) => {
    await page.goto("/");
    const lightbox = getLightbox(page);
    await loadGalleryImages(lightbox);
    await lightbox.thumbnails.first().click();
    const arrowShift = () => lightbox.next.locator(".lightbox__icon").evaluate((icon) =>
      new DOMMatrixReadOnly(getComputedStyle(icon).transform).e);

    // Reduced motion (this file's default): the hovered arrow keeps its place.
    await lightbox.next.hover();
    expect(await arrowShift()).toBe(0);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await expect.poll(arrowShift).toBeCloseTo(2, 1);
    await page.mouse.move(0, 0);

    await page.emulateMedia({ reducedMotion: "reduce", forcedColors: "active" });
    for (const control of lightboxControls(lightbox)) {
      const icon = await control.locator(".lightbox__icon").evaluate((element) => {
        const style = getComputedStyle(element);
        return { adjust: style.forcedColorAdjust, color: style.backgroundColor, mask: style.maskImage };
      });
      expect(icon.adjust).toBe("none");
      expect(icon.color).not.toBe("rgba(0, 0, 0, 0)");
      expect(icon.mask).toMatch(/url\(/);
    }
  });
});

const fullscreenElementIsViewer = (page) =>
  page.evaluate(() => document.fullscreenElement?.matches("[data-lightbox-root]") ?? false);

// data-fullscreen distinguishes the native API from the CSS fallback; the
// control's name always offers the available action.
const expectFullscreenMode = async (lightbox, mode) => {
  if (mode) {
    await expect(lightbox.root).toHaveAttribute("data-fullscreen", mode);
    await expect(lightbox.fullscreen).toHaveAccessibleName("Wyłącz pełny ekran");
  } else {
    await expect(lightbox.root).not.toHaveAttribute("data-fullscreen");
    await expect(lightbox.fullscreen).toHaveAccessibleName("Włącz pełny ekran");
  }
};

const expectDialogFillsViewport = async (lightbox) => {
  const geometry = await lightbox.dialog.evaluate((dialog) => {
    const { left, top, width, height } = dialog.getBoundingClientRect();
    return { box: [left, top, width, height], viewport: [0, 0, innerWidth, innerHeight] };
  });
  expect(geometry.box).toEqual(geometry.viewport);
};

// Lists each native transition the browser has completed: true for an entry,
// false for an exit. Registered before the viewer's own fullscreenchange listener.
const recordNativeTransitions = (page) => page.addInitScript(() => {
  window.__nativeTransitions = [];
  document.addEventListener("fullscreenchange", () => {
    window.__nativeTransitions.push(document.fullscreenElement !== null);
  });
});

const expectNativeTransitions = (page, transitions) =>
  expect.poll(() => page.evaluate(() => window.__nativeTransitions)).toEqual(transitions);

// The first native entry and every native exit start only once the test releases
// them, so two viewing sessions overlap in a known order; the browser still
// performs and reports every transition itself.
const holdNativeFullscreen = (page) => page.addInitScript(() => {
  const hold = (prototype, method, heldCalls) => {
    const native = prototype[method];
    const gate = Promise.withResolvers();
    const calls = [];
    prototype[method] = function (...args) {
      const start = () => native.apply(this, args);
      const call = calls.length < heldCalls ? gate.promise.then(start) : start();
      calls.push(call);
      return call;
    };
    return { calls, release: gate.resolve };
  };
  window.__nativeEntry = hold(Element.prototype, "requestFullscreen", 1);
  window.__nativeExit = hold(Document.prototype, "exitFullscreen", Infinity);
});

const collectPageErrors = (page) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
};

test.describe("lightbox fullscreen", () => {
  // Real Fullscreen API: Playwright's Chromium grants the request after a trusted
  // click and, without browser UI, delivers Escape to the page instead of
  // handling it itself, so the viewer's own Escape handling is exercised.
  test("native: the control and a double-click toggle it, and external exits and Escape stay in sync", async ({ page }) => {
    await page.goto("/");
    const lightbox = getLightbox(page);
    const errors = collectPageErrors(page);
    await loadGalleryImages(lightbox);
    const imageRequests = [];
    page.on("request", (request) => {
      if (request.url().includes("/assets/img/")) imageRequests.push(request.url());
    });

    await lightbox.thumbnails.nth(1).click();
    await expectFullscreenMode(lightbox, null);
    await lightbox.fullscreen.click();
    await expect.poll(() => fullscreenElementIsViewer(page)).toBe(true);
    await expectFullscreenMode(lightbox, "native");
    await expect(lightbox.fullscreen).toBeFocused();
    await expectDialogFillsViewport(lightbox);
    // Navigation and the caption remain available in fullscreen.
    await lightbox.next.click();
    await expectLightboxImage(lightbox, 2);
    await lightbox.fullscreen.click();
    await expect.poll(() => fullscreenElementIsViewer(page)).toBe(false);
    await expectFullscreenMode(lightbox, null);

    await lightbox.image.dblclick();
    await expect.poll(() => fullscreenElementIsViewer(page)).toBe(true);
    await expectFullscreenMode(lightbox, "native");
    await lightbox.image.dblclick();
    await expect.poll(() => fullscreenElementIsViewer(page)).toBe(false);
    await expectFullscreenMode(lightbox, null);

    // An exit the viewer did not start still resets its state.
    await lightbox.fullscreen.click();
    await expectFullscreenMode(lightbox, "native");
    await page.evaluate(() => document.exitFullscreen());
    await expect.poll(() => fullscreenElementIsViewer(page)).toBe(false);
    await expectFullscreenMode(lightbox, null);
    await expect(lightbox.dialog).toBeVisible();

    // Escape leaves fullscreen first and closes the viewer from the standard view.
    await lightbox.fullscreen.click();
    await expectFullscreenMode(lightbox, "native");
    await page.keyboard.press("Escape");
    await expect.poll(() => fullscreenElementIsViewer(page)).toBe(false);
    await expectFullscreenMode(lightbox, null);
    await expect(lightbox.dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(lightbox.dialog).toHaveCount(0);
    await expect(lightbox.thumbnails.nth(2)).toBeFocused();

    expect(imageRequests).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("native: closing releases fullscreen, restores the page, and the next opening starts in the standard view", async ({ page }) => {
    await page.goto("/");
    const lightbox = getLightbox(page);
    await loadGalleryImages(lightbox);
    const overflow = await page.evaluate(() => document.body.style.overflow);
    const background = await backgroundInertState(page);

    await lightbox.thumbnails.nth(3).click();
    await lightbox.fullscreen.click();
    await expectFullscreenMode(lightbox, "native");
    await lightbox.close.click();
    await expect.poll(() => fullscreenElementIsViewer(page)).toBe(false);
    await expect(lightbox.dialog).toHaveCount(0);
    await expect(lightbox.thumbnails.nth(3)).toBeFocused();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe(overflow);
    expect(await backgroundInertState(page)).toEqual(background);

    await page.keyboard.press("Enter");
    await expect(lightbox.dialog).toBeVisible();
    await expectFullscreenMode(lightbox, null);
    expect(await page.evaluate(() => document.fullscreenElement)).toBeNull();
    await expectLightboxImage(lightbox, 3);
  });

  test("fallback: without the Fullscreen API the viewer fills the viewport with CSS", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(Document.prototype, "fullscreenEnabled", { configurable: true, get: () => false });
    });
    await page.goto("/");
    const lightbox = getLightbox(page);
    const errors = collectPageErrors(page);
    await loadGalleryImages(lightbox);

    await lightbox.thumbnails.first().click();
    await lightbox.fullscreen.click();
    await expectFullscreenMode(lightbox, "fallback");
    expect(await page.evaluate(() => document.fullscreenElement)).toBeNull();
    await expectDialogFillsViewport(lightbox);
    for (const control of lightboxControls(lightbox)) {
      expect((await lightboxGeometry(control)).hit).toBe(true);
    }
    await lightbox.next.click();
    await expectLightboxImage(lightbox, 1);

    await lightbox.image.dblclick();
    await expectFullscreenMode(lightbox, null);
    await lightbox.image.dblclick();
    await expectFullscreenMode(lightbox, "fallback");

    await page.keyboard.press("Escape");
    await expectFullscreenMode(lightbox, null);
    await expect(lightbox.dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(lightbox.dialog).toHaveCount(0);
    await expect(lightbox.thumbnails.nth(1)).toBeFocused();
    await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");

    // The CSS state ends with the viewer.
    await page.keyboard.press("Enter");
    await lightbox.fullscreen.click();
    await expectFullscreenMode(lightbox, "fallback");
    await lightbox.close.click();
    await expect(lightbox.root).not.toHaveAttribute("data-fullscreen");
    await page.keyboard.press("Enter");
    await expectFullscreenMode(lightbox, null);
    expect(errors).toEqual([]);
  });

  test("fallback: a rejected request switches to the CSS view without an uncaught error", async ({ page }) => {
    await page.addInitScript(() => {
      window.__fullscreenRequests = 0;
      Element.prototype.requestFullscreen = function () {
        window.__fullscreenRequests += 1;
        return Promise.reject(new TypeError("Permissions check failed"));
      };
    });
    await page.goto("/");
    const lightbox = getLightbox(page);
    const errors = collectPageErrors(page);
    await loadGalleryImages(lightbox);

    for (let opening = 0; opening < 2; opening += 1) {
      await lightbox.thumbnails.nth(5).click();
      await expectFullscreenMode(lightbox, null);
      await lightbox.fullscreen.click();
      await expectFullscreenMode(lightbox, "fallback");
      await expectDialogFillsViewport(lightbox);
      await lightbox.fullscreen.click();
      await expectFullscreenMode(lightbox, null);
      await lightbox.fullscreen.click();
      await expectFullscreenMode(lightbox, "fallback");
      await lightbox.close.click();
      await expect(lightbox.dialog).toHaveCount(0);
      await expect(lightbox.thumbnails.nth(5)).toBeFocused();
    }
    expect(await page.evaluate(() => window.__fullscreenRequests)).toBe(4);
    expect(errors).toEqual([]);
  });

  test("a request still pending when the viewer closes changes nothing in later openings", async ({ page }) => {
    await recordNativeTransitions(page);
    await page.addInitScript(() => {
      const request = Element.prototype.requestFullscreen;
      window.__heldRequests = [];
      window.__fullscreenStates = [];
      // The first two requests are held for the test to settle later.
      Element.prototype.requestFullscreen = function (options) {
        if (window.__heldRequests.length < 2) {
          const held = Promise.withResolvers();
          window.__heldRequests.push(held);
          return held.promise;
        }
        return request.call(this, options);
      };
      // F9 lets a trusted key press complete a real native request on the viewer,
      // standing in for the browser finishing an earlier session's request late.
      document.addEventListener("keydown", (event) => {
        if (event.key === "F9") request.call(document.querySelector("[data-lightbox-root]"));
      });
      document.addEventListener("DOMContentLoaded", () => {
        const root = document.querySelector("[data-lightbox-root]");
        new MutationObserver(() => window.__fullscreenStates.push(root.dataset.fullscreen ?? null))
          .observe(root, { attributeFilter: ["data-fullscreen"] });
      });
    });
    await page.goto("/");
    const lightbox = getLightbox(page);
    const errors = collectPageErrors(page);
    await loadGalleryImages(lightbox);
    // The viewer awaited the request first, so it has handled the outcome once
    // this later reaction to the same promise runs.
    const settle = (index, outcome) => page.evaluate(async ([index, outcome]) => {
      const held = window.__heldRequests[index];
      if (outcome === "resolve") held.resolve();
      else held.reject(new TypeError("Request denied"));
      await held.promise.catch(() => {});
    }, [index, outcome]);

    // A rejection that arrives after closing applies no fallback to the next opening.
    await lightbox.thumbnails.first().click();
    await lightbox.fullscreen.click();
    // A second activation while the request is pending starts no other request.
    await lightbox.fullscreen.click();
    expect(await page.evaluate(() => window.__heldRequests.length)).toBe(1);
    await page.keyboard.press("Escape");
    await expect(lightbox.dialog).toHaveCount(0);
    await page.keyboard.press("Enter");
    await settle(0, "reject");
    await expectFullscreenMode(lightbox, null);

    // A native entry completing for an earlier session is undone at once.
    await lightbox.fullscreen.click();
    await lightbox.close.click();
    await page.keyboard.press("Enter");
    await page.keyboard.press("F9");
    await expectNativeTransitions(page, [true, false]);
    await settle(1, "resolve");
    await expectFullscreenMode(lightbox, null);
    expect(await page.evaluate(() => window.__fullscreenStates)).toEqual([]);

    // The current session's own request still works.
    await lightbox.fullscreen.click();
    await expect.poll(() => fullscreenElementIsViewer(page)).toBe(true);
    await expectFullscreenMode(lightbox, "native");
    await page.keyboard.press("Escape");
    await expectFullscreenMode(lightbox, null);
    await page.keyboard.press("Escape");
    await expect(lightbox.dialog).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("an earlier session's request completing after the current session's own request keeps fullscreen", async ({ page }) => {
    await holdNativeFullscreen(page);
    await page.goto("/");
    const lightbox = getLightbox(page);
    const errors = collectPageErrors(page);
    await loadGalleryImages(lightbox);

    await lightbox.thumbnails.first().click();
    await lightbox.fullscreen.click();
    await lightbox.close.click();
    await page.keyboard.press("Enter");
    await lightbox.fullscreen.click();
    await expectFullscreenMode(lightbox, "native");

    // The viewer has handled the earlier request once this later reaction runs.
    await page.evaluate(async () => {
      window.__nativeEntry.release();
      await window.__nativeEntry.calls[0];
    });
    expect(await page.evaluate(() => window.__nativeExit.calls.length)).toBe(0);
    await expectFullscreenMode(lightbox, "native");
    expect(await fullscreenElementIsViewer(page)).toBe(true);
    expect(errors).toEqual([]);
  });

  test("a request made while an earlier session's entry is being undone takes effect after that exit", async ({ page }) => {
    await recordNativeTransitions(page);
    await holdNativeFullscreen(page);
    await page.goto("/");
    const lightbox = getLightbox(page);
    const errors = collectPageErrors(page);
    await loadGalleryImages(lightbox);

    await lightbox.thumbnails.first().click();
    await lightbox.fullscreen.click();
    await lightbox.close.click();
    await page.keyboard.press("Enter");

    // The earlier session's entry completes; the viewer's exit stays in progress.
    await page.evaluate(() => window.__nativeEntry.release());
    await expectNativeTransitions(page, [true]);
    expect(await page.evaluate(() => window.__nativeExit.calls.length)).toBeGreaterThan(0);
    await expectFullscreenMode(lightbox, null);

    await lightbox.fullscreen.click();
    await page.evaluate(async () => {
      window.__nativeExit.release();
      await Promise.all(window.__nativeExit.calls);
    });
    await expectFullscreenMode(lightbox, "native");
    expect(await fullscreenElementIsViewer(page)).toBe(true);

    await page.keyboard.press("Escape");
    await expect.poll(() => fullscreenElementIsViewer(page)).toBe(false);
    await expectFullscreenMode(lightbox, null);
    await expect(lightbox.dialog).toBeVisible();
    expect(errors).toEqual([]);
  });
});

// Real touch input through the Chrome DevTools Protocol, so the browser also
// applies its own gesture handling (taps, scrolling) to the same touches.
const touch = async (page, strokes, { pause = 0 } = {}) => {
  const client = await page.context().newCDPSession(page);
  const STEPS = 8;
  const at = (step) => strokes.map(({ from, to }) => ({
    x: from.x + (to.x - from.x) * step / STEPS,
    y: from.y + (to.y - from.y) * step / STEPS,
  }));
  await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
  if (pause) await page.waitForTimeout(pause);
  for (let step = 1; step <= STEPS; step += 1) {
    await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(step) });
  }
  await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await client.detach();
};

const centerOf = async (locator) => {
  const box = await locator.boundingBox();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

const offset = (point, x, y) => ({ x: point.x + x, y: point.y + y });

test.describe("lightbox touch navigation", () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });

  test("a horizontal swipe browses once; short, steep, slow, and two-finger touches do not", async ({ page }) => {
    await page.goto("/");
    const lightbox = getLightbox(page);
    await loadGalleryImages(lightbox);
    await lightbox.thumbnails.first().click();
    await expectLightboxImage(lightbox, 0);
    const stage = await centerOf(lightbox.image);

    await touch(page, [{ from: offset(stage, 80, 0), to: offset(stage, -80, 0) }]);
    await expectLightboxImage(lightbox, 1);
    await touch(page, [{ from: offset(stage, -80, 10), to: offset(stage, 80, -10) }]);
    await expectLightboxImage(lightbox, 0);
    await touch(page, [{ from: offset(stage, -80, 0), to: offset(stage, 80, 0) }]);
    await expectLightboxImage(lightbox, 5);

    const ignored = [
      [{ from: offset(stage, 15, 0), to: offset(stage, -15, 0) }],
      [{ from: offset(stage, 40, -60), to: offset(stage, -40, 60) }],
      [
        { from: offset(stage, 60, -60), to: offset(stage, -60, -60) },
        { from: offset(stage, 60, 60), to: offset(stage, -60, 60) },
      ],
    ];
    for (const strokes of ignored) {
      await touch(page, strokes);
      await expectLightboxImage(lightbox, 5);
    }
    await touch(page, [{ from: offset(stage, 80, 0), to: offset(stage, -80, 0) }], { pause: 1100 });
    await expectLightboxImage(lightbox, 5);
    await expect(lightbox.dialog).toBeVisible();
  });

  // Taps come first: Chromium spends a tap that follows a swipe on stopping its fling.
  test("taps activate the controls, and a swipe starting on a control navigates once without activating it", async ({ page }) => {
    await page.goto("/");
    const lightbox = getLightbox(page);
    await loadGalleryImages(lightbox);
    await lightbox.thumbnails.nth(2).click();
    for (const control of lightboxControls(lightbox)) {
      const box = await control.boundingBox();
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(48);
    }

    await lightbox.next.tap();
    await expectLightboxImage(lightbox, 3);
    await lightbox.previous.tap();
    await expectLightboxImage(lightbox, 2);

    const next = await centerOf(lightbox.next);
    await touch(page, [{ from: next, to: offset(next, -120, 0) }]);
    await expectLightboxImage(lightbox, 3);
    const previous = await centerOf(lightbox.previous);
    await touch(page, [{ from: previous, to: offset(previous, 120, 0) }]);
    await expectLightboxImage(lightbox, 2);
    const close = await centerOf(lightbox.close);
    await touch(page, [{ from: close, to: offset(close, -120, 0) }]);
    await expectLightboxImage(lightbox, 3);
    await expect(lightbox.dialog).toBeVisible();
  });

  test("on a short viewport a vertical swipe scrolls the dialog natively instead of browsing", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 256 });
    await page.goto("/");
    const lightbox = getLightbox(page);
    await loadGalleryImages(lightbox);
    await lightbox.thumbnails.first().click();
    const scrollTop = () => lightbox.dialog.evaluate((dialog) => dialog.scrollTop);
    expect(await lightbox.dialog.evaluate((dialog) => dialog.scrollHeight > dialog.clientHeight)).toBe(true);

    const start = await centerOf(lightbox.dialog);
    await touch(page, [{ from: offset(start, 0, 60), to: offset(start, 0, -60) }]);
    await expect.poll(scrollTop).toBeGreaterThan(0);
    await expectLightboxImage(lightbox, 0);

    await touch(page, [{ from: offset(start, 70, 0), to: offset(start, -70, 0) }]);
    await expectLightboxImage(lightbox, 1);
  });
});

test.describe("lightbox viewport reachability", () => {
  const VIEWPORTS = [
    { width: 320, height: 256 },
    { width: 667, height: 375 },
    { width: 375, height: 812 },
    { width: 900, height: 800 },
    { width: 1440, height: 900 },
  ];

  // The standard view keeps the photograph dominant: on desktop widths it
  // takes most of the viewport height, on portrait phones most of its width.
  const expectDominantImage = (viewport, image) => {
    if (viewport.width >= 900) expect(image.height).toBeGreaterThanOrEqual(viewport.height * 0.75);
    if (viewport.height > viewport.width) expect(image.width).toBeGreaterThanOrEqual(viewport.width * 0.85);
  };

  // Both fullscreen modes share one layout; each must fill the viewport and keep
  // the photograph, caption, and every control reachable.
  const expectFullscreenLayout = async (page, lightbox, mode) => {
    await revealLightboxTarget(page, lightbox, lightbox.fullscreen);
    await lightbox.fullscreen.click();
    await expectFullscreenMode(lightbox, mode);
    expect(await fullscreenElementIsViewer(page)).toBe(mode === "native");
    await expectDialogFillsViewport(lightbox);
    await expect(lightbox.dialog).toHaveCSS("background-color", "rgb(11, 11, 14)");
    await revealLightboxTarget(page, lightbox, lightbox.image);
    const image = await lightboxGeometry(lightbox.image);
    expect(image.fullyVisible).toBe(true);
    expect(image.height).toBeGreaterThanOrEqual(image.usefulHeight - 1);
    await revealLightboxTarget(page, lightbox, lightbox.caption);
    for (const control of lightboxControls(lightbox)) {
      await revealLightboxTarget(page, lightbox, control);
      expect((await lightboxGeometry(control)).hit).toBe(true);
    }
    await lightbox.next.click();
    await expectLightboxImage(lightbox, 1);
    await revealLightboxTarget(page, lightbox, lightbox.fullscreen);
    await lightbox.fullscreen.click();
    await expectFullscreenMode(lightbox, null);
    await expect.poll(() => fullscreenElementIsViewer(page)).toBe(false);
  };

  for (const viewport of VIEWPORTS) {
    for (const colorScheme of ["light", "dark"]) {
      test(`${viewport.width}x${viewport.height} ${colorScheme}: six inspectable images and modal controls`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.emulateMedia({ colorScheme });
        await page.goto("/");
        await page.evaluate(() => document.fonts.ready);
        await expect(page.locator("html")).toHaveClass(new RegExp(`theme--${colorScheme}`));
        const lightbox = getLightbox(page);
        const body = page.locator("body");
        const contactBar = page.locator(".mobile-cta");
        const hasContactBar = viewport.width < 768 &&
          (viewport.height >= viewport.width || viewport.height > 400);
        const overflow = await body.evaluate((element) => element.style.overflow);
        await expect(lightbox.thumbnails).toHaveCount(6);
        await loadGalleryImages(lightbox);
        await lightbox.thumbnails.first().click();
        await expect(lightbox.dialog).toHaveAttribute("aria-modal", "true");
        await expect(lightbox.root).toHaveAttribute("aria-hidden", "false");
        await expect(lightbox.close).toBeFocused();
        await expect(body).toHaveCSS("overflow", "hidden");
        await expect(contactBar).toHaveCSS("display", hasContactBar ? "grid" : "none");
        if (hasContactBar) await expect(contactBar).toHaveCSS("visibility", "hidden");
        await expect(page.getByRole("navigation", { name: "Szybki kontakt" })).toHaveCount(0);
        // The viewer keeps the darkroom palette in both themes.
        await expect(lightbox.dialog).toHaveCSS("background-color", "rgb(20, 20, 24)");
        const pageY = await page.evaluate(() => scrollY);

        for (let index = 0; index < 6; index += 1) {
          await expectLightboxImage(lightbox, index);
          await expect(lightbox.image).toHaveCSS("object-fit", "contain");
          await revealLightboxTarget(page, lightbox, lightbox.image);
          const image = await lightboxGeometry(lightbox.image);
          expect(image.fullyVisible).toBe(true);
          expect(image.height).toBeGreaterThanOrEqual(image.usefulHeight - 1);
          expect(image.width).toBeGreaterThan(0);
          expectDominantImage(viewport, image);
          await revealLightboxTarget(page, lightbox, lightbox.caption);
          for (const control of lightboxControls(lightbox)) {
            await revealLightboxTarget(page, lightbox, control);
            expect((await lightboxGeometry(control)).hit).toBe(true);
            await control.click({ trial: true });
          }
          await lightbox.next.click();
        }
        await expectLightboxImage(lightbox, 0);
        expect(await page.evaluate(() => scrollY)).toBe(pageY);
        expect(await lightbox.dialog.evaluate((dialog) => dialog.scrollWidth)).toBeLessThanOrEqual(
          await lightbox.dialog.evaluate((dialog) => dialog.clientWidth),
        );
        await lightbox.previous.click();
        await expectLightboxImage(lightbox, 5);

        // Keyboard traversal reveals controls and their outlines at both scroll ends.
        // Next is focused after pointer navigation: wrap forward, then backward.
        await lightbox.next.click();
        const [fullscreen, close, previous, next] = lightboxControls(lightbox);
        for (const control of [fullscreen, close, previous, next, fullscreen]) {
          await page.keyboard.press("Tab");
          await expectLightboxFocus(control);
        }
        for (const control of [next, previous, close, fullscreen, next]) {
          await page.keyboard.press("Shift+Tab");
          await expectLightboxFocus(control);
        }
        await page.keyboard.press("Enter");
        await expectLightboxImage(lightbox, 1);
        await page.keyboard.press("ArrowLeft");
        await expectLightboxImage(lightbox, 0);
        await page.keyboard.press("ArrowLeft");
        await expectLightboxImage(lightbox, 5);
        await page.keyboard.press("ArrowRight");
        await expectLightboxImage(lightbox, 0);

        const expectClosed = async (index) => {
          await expect(lightbox.root).toBeHidden();
          await expect(lightbox.root).toHaveAttribute("aria-hidden", "true");
          await expect(lightbox.dialog).toHaveCount(0);
          await expect(lightbox.image).not.toHaveAttribute("src");
          await expect(lightbox.thumbnails.nth(index)).toBeFocused();
          expect(await body.evaluate((element) => element.style.overflow)).toBe(overflow);
          await expect(contactBar).toHaveCSS("display", hasContactBar ? "grid" : "none");
          if (hasContactBar) await expect(contactBar).toHaveCSS("visibility", "visible");
        };
        await page.keyboard.press("Escape");
        await expectClosed(0);
        // Reopening after scrolling must expose Close and the entire first image.
        await page.keyboard.press("Enter");
        await expectLightboxFocus(lightbox.close);
        await expect.poll(() => lightboxGeometry(lightbox.image).then((image) => image.fullyVisible)).toBe(true);
        await page.keyboard.press("ArrowRight");
        await lightbox.close.click();
        await expectClosed(1);
        await page.keyboard.press("Enter");
        await page.keyboard.press("ArrowRight");
        await lightbox.root.locator(".lightbox__overlay").click({ position: { x: 1, y: 1 } });
        await expectClosed(2);
      });

      // Native fullscreen, then the CSS fallback with the API reported unavailable.
      test(`${viewport.width}x${viewport.height} ${colorScheme}: both fullscreen modes keep the photograph and controls reachable`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.emulateMedia({ colorScheme });
        await page.goto("/");
        await expect(page.locator("html")).toHaveClass(new RegExp(`theme--${colorScheme}`));
        const lightbox = getLightbox(page);
        await loadGalleryImages(lightbox);
        await lightbox.thumbnails.first().click();

        await expectFullscreenLayout(page, lightbox, "native");
        await page.evaluate(() => {
          Object.defineProperty(document, "fullscreenEnabled", { configurable: true, get: () => false });
        });
        await page.keyboard.press("ArrowLeft");
        await expectFullscreenLayout(page, lightbox, "fallback");
        await page.keyboard.press("Escape");
        await expect(lightbox.root).toBeHidden();
        await expect(lightbox.thumbnails.nth(1)).toBeFocused();
      });
    }
  }
});

const getBackToTop = (page) => ({
  button: page.locator("[data-back-to-top]"),
  exposed: page.getByRole("button", { name: "Wróć na górę" }),
  trigger: page.locator(".footer__copyright"),
  skipLink: page.locator('a[href="#main"]'),
});

const expectBackToTopShown = async (control) => {
  await expect(control.button).toHaveClass(/\bis-visible\b/);
  await expect(control.button).toBeVisible();
  await expect(control.exposed).toHaveCount(1);
};

// Hidden, visibility removes the control from pointer, Tab, and accessibility-tree access.
const expectBackToTopHidden = async (control) => {
  await expect(control.button).not.toHaveClass(/\bis-visible\b/);
  await expect(control.button).toBeHidden();
  await expect(control.exposed).toHaveCount(0);
};

// Puts the copyright line's top edge `distance` px below the viewport;
// a negative distance brings it that far into view.
const scrollCopyrightBelowViewport = async (control, distance) => {
  await control.trigger.evaluate((trigger, distance) => {
    const top = trigger.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top - window.innerHeight - distance, behavior: "instant" });
  }, distance);
  if (distance > 0) await expect(control.trigger).not.toBeInViewport();
  else await expect(control.trigger).toBeInViewport();
};

// Added after js/back-to-top.js, this listener runs right after its click
// handler and records how far the page has scrolled at that moment.
const recordScrollAfterActivation = (control) =>
  control.button.evaluate((button) => {
    button.addEventListener("click", () => {
      window.__scrollAfterActivation = window.scrollY;
    });
  });

const readScroll = (page) => page.evaluate(() => window.scrollY);

test.describe("back to top", () => {
  test("follows the footer copyright line in both scroll directions and leaves the Tab order while hidden", async ({ page }) => {
    await page.goto("/");
    const control = getBackToTop(page);
    const lastFooterLink = page.locator(".footer a").last();

    await expect(control.button).toHaveCount(1);
    await expectBackToTopHidden(control);

    // Near the end of the page, but short of the copyright line, it stays hidden
    // and Tab from the last footer link passes it by.
    await scrollCopyrightBelowViewport(control, 2);
    await expectBackToTopHidden(control);
    await lastFooterLink.evaluate((link) => link.focus({ preventScroll: true }));
    await page.keyboard.press("Tab");
    await expect(control.button).not.toBeFocused();

    await scrollCopyrightBelowViewport(control, -2);
    await expectBackToTopShown(control);
    await lastFooterLink.evaluate((link) => link.focus({ preventScroll: true }));
    await page.keyboard.press("Tab");
    await expect(control.button).toBeFocused();

    await scrollCopyrightBelowViewport(control, 2);
    await expectBackToTopHidden(control);
    await scrollCopyrightBelowViewport(control, -2);
    await expectBackToTopShown(control);
  });

  test("keyboard activation returns instantly to the top without a fragment and continues from the skip link", async ({ page }) => {
    await page.goto("/");
    const control = getBackToTop(page);
    const url = page.url();

    await control.trigger.scrollIntoViewIfNeeded();
    await expectBackToTopShown(control);
    await recordScrollAfterActivation(control);

    await control.button.focus();
    await page.keyboard.press("Enter");
    // Under reduced motion the page is already at the top when the handler returns.
    expect(await page.evaluate(() => window.__scrollAfterActivation)).toBe(0);
    expect(await readScroll(page)).toBe(0);
    expect(page.url()).toBe(url);
    await expect(control.skipLink).toBeFocused();
    await expectBackToTopHidden(control);

    // The Tab sequence resumes at the start of the page, not at the hidden control.
    await page.keyboard.press("Tab");
    await expect(page.locator("[data-header]").getByRole("link", { name: "Studio Noir" })).toBeFocused();
  });

  test.describe("without reduced motion", () => {
    test.use({ reducedMotion: "no-preference" });

    test("pointer activation scrolls smoothly to the top and releases focus", async ({ page }) => {
      await page.goto("/");
      const control = getBackToTop(page);
      const url = page.url();

      await control.trigger.scrollIntoViewIfNeeded();
      await expectBackToTopShown(control);
      await recordScrollAfterActivation(control);

      await control.button.click();
      // A smooth scroll has not yet moved the page when the handler returns.
      expect(await page.evaluate(() => window.__scrollAfterActivation)).toBeGreaterThan(0);
      await expect.poll(() => readScroll(page)).toBe(0);
      expect(page.url()).toBe(url);
      await expect(control.button).not.toBeFocused();
      await expect(control.skipLink).not.toBeFocused();
      expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
      await expectBackToTopHidden(control);
    });
  });

  test("legal pages share the control, its copyright-line trigger, and the skip-link hand-off", async ({ page }) => {
    for (const route of LEGAL_PAGES) {
      await test.step(route, async () => {
        await page.goto(route);
        const control = getBackToTop(page);
        const url = page.url();

        await expect(control.button).toHaveCount(1);
        await expectBackToTopHidden(control);
        await control.trigger.scrollIntoViewIfNeeded();
        await expectBackToTopShown(control);

        await control.button.focus();
        await page.keyboard.press("Enter");
        expect(await readScroll(page)).toBe(0);
        expect(page.url()).toBe(url);
        await expect(control.skipLink).toBeFocused();
        await expectBackToTopHidden(control);
      });
    }
  });
});

const THEME_LABELS = { light: "Włącz tryb ciemny", dark: "Włącz tryb jasny" };

const expectTheme = async (page, theme) => {
  const other = theme === "light" ? "dark" : "light";
  for (const element of [page.locator("html"), page.locator("body")]) {
    await expect(element).toHaveClass(new RegExp(`\\btheme--${theme}\\b`));
    await expect(element).not.toHaveClass(new RegExp(`\\btheme--${other}\\b`));
  }
  await expect(page.locator("[data-theme-toggle]")).toHaveAttribute("aria-label", THEME_LABELS[theme]);
  expect(await page.evaluate(() => localStorage.getItem("studio-noir-theme"))).toBe(theme);
};

test.describe("theme persistence", () => {
  // A dark system preference, so only the stored choice can keep the pages light.
  test.use({ colorScheme: "dark" });

  test("a toggled theme survives a reload and navigation to a legal page", async ({ page }) => {
    await page.goto("/");
    await expectTheme(page, "dark");

    await page.locator("[data-theme-toggle]").click();
    await expectTheme(page, "light");

    await page.reload();
    await expectTheme(page, "light");

    await page.getByRole("navigation", { name: "Informacje" }).getByRole("link", { name: "Polityka prywatności" }).click();
    await expect(page).toHaveURL(/\/privacy\.html$/);
    await expectTheme(page, "light");
  });
});
