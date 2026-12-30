// Keyboard-only use: header menus, dialogs, the phone side menu and focus that must not get lost.
import { test, expect } from "@playwright/test";
import { AUTH, openPage, settle } from "./helpers.js";

test.describe("desktop", () => {
  test.use({ storageState: AUTH.admin, viewport: { width: 1440, height: 900 } });

  test("account menu: open, move with arrows, close", async ({ page }) => {
    await openPage(page, "Dashboard");
    const trigger = page.getByRole("button", { name: /account menu/i });
    await expect(trigger).toHaveAttribute("aria-haspopup", "menu");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");

    await trigger.focus();
    await page.keyboard.press("Enter");
    const view = page.getByRole("menuitem", { name: "View profile" });
    const signOut = page.getByRole("menuitem", { name: "Sign out" });
    await expect(view).toBeFocused();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");

    await page.keyboard.press("ArrowDown");
    await expect(signOut).toBeFocused();
    await page.keyboard.press("ArrowDown"); // wraps round
    await expect(view).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(signOut).toBeFocused();
    await page.keyboard.press("Home");
    await expect(view).toBeFocused();
    await page.keyboard.press("End");
    await expect(signOut).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(trigger).toBeFocused();

    await page.keyboard.press("Space");
    await expect(view).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("menu")).toHaveCount(0);

    await trigger.focus();
    await page.keyboard.press("ArrowUp");
    await expect(signOut).toBeFocused();
  });

  test("account menu: mouse opens and closes it", async ({ page }) => {
    await openPage(page, "Dashboard");
    const trigger = page.getByRole("button", { name: /account menu/i });
    await trigger.click();
    await expect(page.getByRole("menu")).toBeVisible();
    await trigger.click();
    await expect(page.getByRole("menu")).toHaveCount(0);
    await trigger.click();
    await page.locator("#main-content").click({ position: { x: 5, y: 5 } });
    await expect(page.getByRole("menu")).toHaveCount(0);
  });

  test("View profile gives focus back to the account button", async ({ page }) => {
    await openPage(page, "Dashboard");
    const trigger = page.getByRole("button", { name: /account menu/i });
    await trigger.focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
  });

  test("notifications: focus moves in, Escape returns it", async ({ page }) => {
    await openPage(page, "Dashboard");
    const trigger = page.getByRole("button", { name: /^Notifications/ });
    await trigger.focus();
    await page.keyboard.press("Enter");
    const panel = page.getByRole("dialog", { name: "Notifications" });
    await expect(panel).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(panel.locator(":focus")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });

  test("a side menu button keeps focus after it is used", async ({ page }) => {
    await openPage(page, "Dashboard");
    const link = page.locator("#app-sidebar").getByRole("button", { name: "User Base", exact: true });
    await link.focus();
    await page.keyboard.press("Enter");
    await expect(link).toHaveAttribute("aria-current", "page");
    await expect(link).toBeFocused();
  });

  test("dialogs keep Tab inside and give focus back", async ({ page }) => {
    await openPage(page, "User Base");
    const trigger = page.getByRole("button", { name: "Add Student" });
    await trigger.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press("Tab");
      // Asked of the page: a date field with its own inner parts does not match ":focus" from outside
      expect(await page.evaluate(() => !!document.activeElement?.closest("[role=dialog]"))).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });

  test("every Tab stop on the dashboard has a visible focus ring and a name", async ({ page }) => {
    await openPage(page, "Dashboard");
    const problems = [];
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press("Tab");
      const found = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        const style = getComputedStyle(el);
        const ring = style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0;
        const name = el.getAttribute("aria-label") || el.innerText || el.labels?.[0]?.innerText || el.title;
        return ring && name?.trim() ? null : `${el.tagName} ${el.className} ring=${ring} name=${name}`;
      });
      if (found) problems.push(found);
    }
    expect(problems).toEqual([]);
  });
});

test.describe("phone", () => {
  test.use({ storageState: AUTH.admin, viewport: { width: 390, height: 844 }, hasTouch: true });

  test("the side menu takes focus, blocks the page and gives focus back", async ({ page }) => {
    await openPage(page, "Dashboard");
    const trigger = page.getByRole("button", { name: "Open menu" });
    await trigger.focus();
    await page.keyboard.press("Enter");
    const drawer = page.locator("#app-sidebar");
    await expect(drawer.getByRole("button", { name: "Close menu" })).toBeFocused();
    await expect(page.locator("#app-content")).toHaveAttribute("inert", "");
    await page.keyboard.press("Escape");
    await expect(page.locator("#app-content")).not.toHaveAttribute("inert", "");
    await expect(trigger).toBeFocused();
  });

  test("touch: the menus open and close by tapping", async ({ page }) => {
    await openPage(page, "Dashboard");
    const trigger = page.getByRole("button", { name: /account menu/i });
    await trigger.tap();
    await expect(page.getByRole("menu")).toBeVisible();
    await page.locator("#main-content").tap({ position: { x: 5, y: 300 } });
    await expect(page.getByRole("menu")).toHaveCount(0);
  });

  test("landing menu: aria-expanded and Escape", async ({ page }) => {
    await page.goto("/");
    await settle(page);
    const button = page.getByRole("button", { name: "Menu", exact: true });
    await button.click();
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Escape");
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await expect(button).toBeFocused();
  });
});
