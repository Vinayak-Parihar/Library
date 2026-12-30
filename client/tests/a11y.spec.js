// Automated WCAG checks with axe-core on every page and dialog.
import { test } from "@playwright/test";
import { AUTH, PAGES, PUBLIC_PAGES, expectNoSeriousViolations, openPage, settle } from "./helpers.js";

for (const [size, viewport] of [["desktop", { width: 1440, height: 900 }], ["phone", { width: 390, height: 844 }]]) {
  test.describe(`${size}`, () => {
    test.use({ viewport });

    for (const [name, url] of PUBLIC_PAGES) {
      test(`public: ${name}`, async ({ page }) => {
        await page.goto(url);
        await settle(page);
        await expectNoSeriousViolations(page, `${size} ${name}`);
      });
    }

    for (const [role, labels] of Object.entries(PAGES)) {
      test.describe(role, () => {
        test.use({ storageState: AUTH[role] });
        for (const label of labels) {
          test(`${role}: ${label}`, async ({ page }) => {
            await openPage(page, label);
            await expectNoSeriousViolations(page, `${size} ${role} ${label}`);
          });
        }
      });
    }
  });
}

test.describe("open menus and dialogs", () => {
  test.use({ storageState: AUTH.admin, viewport: { width: 1440, height: 900 } });

  test("account menu", async ({ page }) => {
    await openPage(page, "Dashboard");
    await page.getByRole("button", { name: "Account menu" }).click();
    await expectNoSeriousViolations(page, "account menu");
  });

  test("notifications", async ({ page }) => {
    await openPage(page, "Dashboard");
    await page.getByRole("button", { name: /^Notifications/ }).click();
    await expectNoSeriousViolations(page, "notifications");
  });

  for (const [name, where, button] of [
    ["add book", "Catalog", /add new book/i],
    ["add student", "User Base", /add (student|user)/i],
    ["import students", "User Base", /import/i],
    ["new admin", "Dashboard", "New Admin"],
  ]) {
    test(`dialog: ${name}`, async ({ page }) => {
      await openPage(page, where);
      await page.getByRole("button", { name: button }).first().click();
      await page.getByRole("dialog").waitFor();
      await expectNoSeriousViolations(page, `dialog ${name}`);
    });
  }
});
