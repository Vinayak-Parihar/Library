// No sideways scrolling, clipped text or console errors at the common screen widths.
import { test, expect } from "@playwright/test";
import { AUTH, PAGES, PUBLIC_PAGES, collectErrors, layoutProblems, openPage, settle } from "./helpers.js";

const SIZES = [
  [1440, 900], [1024, 768], [768, 1024], [430, 932], [390, 844], [360, 740],
  [844, 390], // a phone turned sideways
];

const check = async (page, where, errors) => {
  if (process.env.UI_SCREENSHOTS) {
    const size = page.viewportSize();
    await page.screenshot({ path: `${process.env.UI_SCREENSHOTS}/${where.replace(/\W+/g, "-")}-${size.width}.png`, fullPage: true });
  }
  expect.soft(await layoutProblems(page), where).toEqual([]);
  expect.soft(errors.splice(0), `console errors: ${where}`).toEqual([]);
};

for (const [width, height] of SIZES) {
  test.describe(`${width}x${height}`, () => {
    test.use({ viewport: { width, height } });

    test("public pages", async ({ page }) => {
      const errors = collectErrors(page);
      for (const [name, url] of PUBLIC_PAGES) {
        await page.goto(url);
        await settle(page);
        await check(page, name, errors);
      }
    });

    for (const [role, labels] of Object.entries(PAGES)) {
      test.describe(role, () => {
        test.use({ storageState: AUTH[role] });
        test(`${role} pages`, async ({ page }) => {
          const errors = collectErrors(page);
          for (const label of labels) {
            await openPage(page, label);
            await check(page, `${role} ${label}`, errors);
          }
        });
      });
    }
  });
}
