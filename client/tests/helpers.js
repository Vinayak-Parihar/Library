import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect } from "@playwright/test";

export const ACCOUNTS = {
  admin: { email: "admin@example.com", password: "UiAdmin123" },
  student: { email: "student@example.com", password: "UiStudent123" },
};
export const AUTH = {
  admin: fileURLToPath(new URL("../test-results/.auth/admin.json", import.meta.url)),
  student: fileURLToPath(new URL("../test-results/.auth/student.json", import.meta.url)),
};

export const PUBLIC_PAGES = [
  ["landing", "/"],
  ["login", "/login"],
  ["forgot password", "/password/forgot"],
  ["reset password", `/password/reset/${"0".repeat(40)}`],
  ["set password", `/password/setup/${"0".repeat(40)}`],
];

// The signed-in app changes pages through the side menu, not the address bar
export const PAGES = {
  admin: ["Dashboard", "Library Visits", "Catalog", "AI Picks", "Inventory", "Categories", "User Base", "Change Requests", "Suggestions"],
  student: ["Dashboard", "Library Check-in", "Catalog", "AI Picks", "My Records", "Suggestions"],
};

// Checks must see the finished page: axe skips anything still faded out
export const settle = async (page) => {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(700); // pages fade their sections in, with delays of up to 0.4 s
  await page.waitForFunction(
    () =>
      !document.querySelector(".animate-spin, [style*='spin ']") &&
      !/Loading…/.test(document.getElementById("main-content")?.innerText ?? "") &&
      // Decoration (inside aria-hidden), such as the light on the home page cards or the parts of
      // the Send button's paper plane, is invisible until it is used
      [...document.querySelectorAll("[style*='opacity']")].every((el) => el.closest("[aria-hidden='true']") || el.style.opacity !== "0")
  );
};

export const openPage = async (page, label) => {
  await page.goto("/dashboard");
  await settle(page);
  if (label === "Dashboard") return;
  const openMenu = page.getByRole("button", { name: "Open menu" });
  if (await openMenu.isVisible()) await openMenu.click();
  await page.locator("#app-sidebar").getByRole("button", { name: label, exact: true }).click();
  await settle(page);
};

export const axe = async (page) => {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
    .analyze();
  return violations.map((v) => ({
    rule: v.id,
    impact: v.impact,
    help: v.help,
    count: v.nodes.length,
    where: v.nodes.slice(0, 4).map((n) => n.target.join(" ")),
  }));
};

// Fails on critical and serious problems; prints the rest so they are not hidden
export const expectNoSeriousViolations = async (page, where) => {
  const violations = await axe(page);
  for (const v of violations) console.log(`AXE|${where}|${v.impact}|${v.rule}|${v.count}|${v.where.join(" , ")}`);
  const serious = violations.filter((v) => ["critical", "serious"].includes(v.impact));
  expect.soft(serious, where).toEqual([]);
};

export const collectErrors = (page) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    // Failed requests are expected for a visitor (401) and for unused links
    if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) errors.push(message.text());
  });
  return errors;
};

// Nothing may make the page scroll sideways, no text may be cut off without an ellipsis,
// and no words may be squeezed into a strip a letter or two wide
export const layoutProblems = (page) =>
  page.evaluate(() => {
    const problems = [];
    const width = document.documentElement.clientWidth;
    const main = document.getElementById("main-content")?.parentElement;
    for (const box of [document.documentElement, main].filter(Boolean)) {
      if (box.scrollWidth > box.clientWidth + 1) problems.push(`sideways scroll: ${box.scrollWidth} > ${box.clientWidth}`);
    }
    for (const el of document.querySelectorAll("body *")) {
      const box = el.getBoundingClientRect();
      if (!box.width || !box.height || el.closest("[inert], .skip-link, .rtable-cards thead, .sr-only")) continue;
      const style = getComputedStyle(el);
      if (style.visibility === "hidden") continue;
      const text = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!text) continue;
      if (el.textContent.trim().length > 8 && box.width < 40 && box.height > 80) {
        problems.push(`squeezed: "${el.textContent.trim().slice(0, 40)}"`);
      }
      const scroller = el.closest(".overflow-x-auto, [style*='overflow-x: auto']");
      if (!scroller && box.right > width + 1) problems.push(`off screen: "${el.textContent.trim().slice(0, 40)}"`);
      if (["hidden", "clip"].includes(style.overflowX) && style.textOverflow !== "ellipsis" && el.scrollWidth > el.clientWidth + 1) {
        problems.push(`cut off: "${el.textContent.trim().slice(0, 40)}"`);
      }
    }
    return [...new Set(problems)];
  });
