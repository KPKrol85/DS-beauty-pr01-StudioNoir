import { expect, test } from "@playwright/test";

const SHOW_DELAY = 15_000;
const DISMISS_KEY = "studio-noir-install-dismissed";
const getBanner = (page) => page.locator("[data-pwa-install]");
const getInstall = (page) => page.getByRole("button", { name: "Zainstaluj", exact: true });
const getDismiss = (page) => page.getByRole("button", { name: "Zamknij zaproszenie do instalacji" });

// Vite dev does not register a worker. Simulate the browser event and keep
// its single-use prompt pending until the test supplies an outcome.
const offerInstall = (page) => page.evaluate(() => {
  window.installPromptCalls = 0;
  const event = new Event("beforeinstallprompt", { cancelable: true });
  event.prompt = () => {
    window.installPromptCalls += 1;
    return new Promise((resolve, reject) => {
      window.finishInstallPrompt = (outcome) => {
        if (outcome === "error") reject(new DOMException("Install event expired", "InvalidStateError"));
        else resolve({ outcome });
      };
    });
  };
  window.dispatchEvent(event);
  return event.defaultPrevented;
});

const advanceToOffer = async (page) => {
  await page.clock.fastForward(SHOW_DELAY);
  await expect(getBanner(page)).toBeVisible();
};

test.use({ reducedMotion: "reduce" });

test.beforeEach(async ({ page }) => {
  const now = new Date("2026-01-01T12:00:00Z");
  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(now.getTime() + 1_000));
});

test("waits 15 seconds and does not steal focus or start the dialog", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  const skipLink = page.locator('a[href="#main"]');
  await expect(skipLink).toBeFocused();
  expect(await offerInstall(page)).toBe(true);

  const elapsed = await page.evaluate(() => performance.now());
  await page.clock.fastForward(SHOW_DELAY - Math.ceil(elapsed) - 1);
  await expect(getBanner(page)).toBeHidden();
  await page.clock.runFor(2);
  await expect(getBanner(page)).toBeVisible();
  await expect(skipLink).toBeFocused();
  expect(await page.evaluate(() => window.installPromptCalls)).toBe(0);

  await getDismiss(page).focus();
  await page.keyboard.press("Shift+Tab");
  await expect(getInstall(page)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(getDismiss(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(getBanner(page)).toBeHidden();
  expect(await page.evaluate((key) => sessionStorage.getItem(key), DISMISS_KEY)).toBe("1");

  await page.reload();
  expect(await offerInstall(page)).toBe(false);
  await page.clock.fastForward(SHOW_DELAY);
  await expect(getBanner(page)).toBeHidden();
});

test("requires a usable event on the homepage and shows promptly after a late event", async ({ page }) => {
  await page.goto("/privacy.html");
  expect(await offerInstall(page)).toBe(false);
  await expect(getBanner(page)).toHaveCount(0);

  await page.goto("/index.html");
  await page.evaluate(() => window.dispatchEvent(new Event("beforeinstallprompt")));
  await page.clock.fastForward(SHOW_DELAY + 1_000);
  await expect(getBanner(page)).toBeHidden();

  expect(await offerInstall(page)).toBe(true);
  await page.clock.runFor(1);
  await expect(getBanner(page)).toBeVisible();
});

for (const outcome of ["accepted", "dismissed", "error"]) {
  test(`consumes the native event once and handles ${outcome}`, async ({ page }) => {
    await page.goto("/");
    await offerInstall(page);
    await advanceToOffer(page);

    await getInstall(page).focus();
    await page.keyboard.press("Enter");
    await expect(getInstall(page)).toBeDisabled();
    await page.keyboard.press("Enter");
    expect(await page.evaluate(() => window.installPromptCalls)).toBe(1);
    await page.evaluate((result) => window.finishInstallPrompt(result), outcome);
    await expect(getBanner(page)).toBeHidden();

    if (outcome === "error") {
      expect(await offerInstall(page)).toBe(true);
      await page.clock.runFor(1);
      await expect(getInstall(page)).toBeEnabled();
    } else {
      expect(await offerInstall(page)).toBe(false);
      if (outcome === "dismissed") {
        await page.reload();
        expect(await offerInstall(page)).toBe(false);
      }
    }
  });
}

test("suppresses a pending invitation after installation through browser controls", async ({ page }) => {
  await page.goto("/");
  await offerInstall(page);
  await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
  await page.clock.fastForward(SHOW_DELAY);
  await expect(getBanner(page)).toBeHidden();
  expect(await offerInstall(page)).toBe(false);
});

test("stays hidden in standalone mode and clears the offer on entry into it", async ({ page }) => {
  await page.addInitScript(() => {
    const originalMatchMedia = window.matchMedia.bind(window);
    const appMode = new EventTarget();
    appMode.matches = location.search === "?standalone";
    window.matchMedia = (query) => query.includes("(display-mode: standalone)") ? appMode : originalMatchMedia(query);
    window.enterAppMode = () => {
      appMode.matches = true;
      appMode.dispatchEvent(new Event("change"));
    };
  });

  await page.goto("/?standalone");
  expect(await offerInstall(page)).toBe(false);
  await page.clock.fastForward(SHOW_DELAY);
  await expect(getBanner(page)).toBeHidden();

  await page.goto("/");
  await offerInstall(page);
  await advanceToOffer(page);
  await page.evaluate(() => window.enterAppMode());
  await expect(getBanner(page)).toBeHidden();
  expect(await offerInstall(page)).toBe(false);
});

test("keeps dismissal working in memory when session storage throws", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "sessionStorage", {
      get: () => { throw new DOMException("Storage blocked", "SecurityError"); },
    });
  });
  await page.goto("/");
  await offerInstall(page);
  await advanceToOffer(page);
  await getDismiss(page).click();
  await expect(getBanner(page)).toBeHidden();
  expect(await offerInstall(page)).toBe(false);
});

test("clears mobile fixed controls and leaves modal navigation and gallery usable", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await offerInstall(page);
  await advanceToOffer(page);

  const banner = getBanner(page);
  const bar = page.getByRole("navigation", { name: "Szybki kontakt" });
  const backToTop = page.getByRole("button", { name: "Wróć na górę" });
  const bounds = await banner.boundingBox();
  expect(bounds.x).toBeGreaterThan(0);
  expect(bounds.x + bounds.width).toBeLessThan(320);
  expect(bounds.y + bounds.height).toBeLessThan((await bar.boundingBox()).y);
  for (const control of [getInstall(page), getDismiss(page)]) {
    const { width, height } = await control.boundingBox();
    expect(width).toBeGreaterThanOrEqual(48);
    expect(height).toBeGreaterThanOrEqual(48);
  }

  await page.getByRole("button", { name: "Otwórz menu" }).click();
  await expect(banner).toBeHidden();
  await expect(getInstall(page)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(banner).toBeVisible();

  const photo = page.locator("button[data-lightbox]").first();
  await photo.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Podgląd zdjęcia" })).toBeVisible();
  await expect(banner).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(banner).toBeVisible();

  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  await expect(backToTop).toBeVisible();
  await expect.poll(async () => {
    const box = await banner.boundingBox();
    return box.y + box.height;
  }).toBeLessThan((await backToTop.boundingBox()).y);
  await backToTop.click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test("steps aside for overlapping keyboard focus and remains reachable by keyboard", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await offerInstall(page);
  await advanceToOffer(page);

  const banner = getBanner(page);
  const next = page.locator(".stylist-card__action").first();
  await page.keyboard.press("Tab");
  const { y } = await banner.boundingBox();
  await next.evaluate((element, bannerTop) => {
    element.focus({ preventScroll: true });
    const { top } = element.getBoundingClientRect();
    window.scrollBy({ top: top - bannerTop - 8, behavior: "instant" });
  }, y);
  await page.clock.runFor(32);
  await expect(next).toBeFocused();
  await expect(banner).toHaveCSS("opacity", "0");
  await expect(banner).toHaveCSS("pointer-events", "none");

  await getDismiss(page).focus();
  await page.keyboard.press("Shift+Tab");
  await expect(getInstall(page)).toBeFocused();
  await expect(banner).toHaveCSS("opacity", "1");
});
