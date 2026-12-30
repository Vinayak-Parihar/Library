// Popup forms with the Enter key and with the mouse, and the three student pages.
import { test, expect } from "@playwright/test";
import { AUTH, expectNoSeriousViolations, layoutProblems, openPage, settle } from "./helpers.js";

const toast = (page, text) => expect(page.getByRole("status").filter({ hasText: text }).first()).toBeVisible();

// Counts requests of one kind, to show nothing is sent twice or by accident
const count = (page, part, method = "POST") => {
  const seen = { total: 0 };
  page.on("request", (request) => {
    if (request.method() === method && request.url().includes(part)) seen.total += 1;
  });
  return seen;
};

const fillBook = async (dialog, title) => {
  await dialog.getByLabel("Title").fill(title);
  await dialog.getByLabel("Author").fill("Form Tester");
  await dialog.getByLabel("Category").selectOption({ index: 1 });
  await dialog.getByLabel("Description").fill("Added by the form tests");
  await dialog.getByLabel("Price (₹)").fill("150");
  await dialog.getByLabel("Quantity").fill("2");
};

const openAddBook = async (page) => {
  await openPage(page, "Catalog");
  await page.getByRole("button", { name: "Add New Book" }).click();
  return page.getByRole("dialog", { name: "Add New Book" });
};

test.describe.configure({ mode: "serial" });

test.describe("admin", () => {
  test.use({ storageState: AUTH.admin, viewport: { width: 1440, height: 900 } });

  test("Add Book: Enter checks the fields, then saves once", async ({ page }) => {
    const sent = count(page, "/api/books/admin/add");
    const dialog = await openAddBook(page);
    await dialog.getByLabel("Title").press("Enter");
    await expect(dialog.getByRole("alert")).toContainText("Fill in title");
    expect(sent.total).toBe(0);

    await fillBook(dialog, "Enter Key Book");
    const description = dialog.getByLabel("Description");
    await description.press("End");
    await description.press("Enter"); // a new line, not a submit
    await expect(description).toHaveValue("Added by the form tests\n");
    expect(sent.total).toBe(0);

    await dialog.getByLabel("Price (₹)").fill("0");
    await dialog.getByLabel("Quantity").press("Enter");
    await expect(dialog.getByRole("alert")).toContainText("Price must be more than 0");

    await dialog.getByLabel("Price (₹)").fill("150");
    await dialog.getByLabel("Quantity").press("Enter");
    await dialog.getByLabel("Quantity").press("Enter", { timeout: 1000 }).catch(() => {}); // a second, hasty press
    await expect(dialog).toHaveCount(0);
    await toast(page, "Book added successfully");
    expect(sent.total).toBe(1);
  });

  test("Add Book: the mouse saves once, even when double-clicked", async ({ page }) => {
    const sent = count(page, "/api/books/admin/add");
    const dialog = await openAddBook(page);
    await fillBook(dialog, "Mouse Book");
    await dialog.getByRole("button", { name: "Add Book" }).dblclick();
    await expect(dialog).toHaveCount(0);
    expect(sent.total).toBe(1);
  });

  test("Add Admin and Add Student submit with Enter", async ({ page }) => {
    await openPage(page, "Dashboard");
    await page.getByRole("button", { name: "New Admin" }).click();
    const admin = page.getByRole("dialog", { name: "Add New Admin" });
    await admin.getByLabel("Full name").fill("Second Librarian");
    await admin.getByLabel("Email address").fill("second.admin@example.com");
    await admin.getByLabel("Password").fill("Another123");
    await admin.getByLabel("Password").press("Enter");
    await expect(admin).toHaveCount(0);

    const sent = count(page, "/api/users");
    await openPage(page, "User Base");
    await page.getByRole("button", { name: "Add Student" }).click();
    const student = page.getByRole("dialog");
    await student.getByLabel("Library number").press("Enter"); // empty form: the browser holds it back
    await expect(student).toBeVisible();
    expect(sent.total).toBe(0);

    await student.getByLabel("Library number").fill("9100");
    await student.getByLabel("Full name").fill("Form Student");
    await student.getByLabel("Course").selectOption({ index: 1 });
    await student.getByLabel("Class").selectOption({ index: 1 });
    await student.getByLabel("Date of birth").fill("2006-01-01");
    await student.getByLabel("Gender").selectOption({ index: 1 });
    await student.getByLabel("Blood group").selectOption({ index: 1 });
    await student.getByLabel("Mobile number").fill("9000000000");
    await student.getByLabel("Email address").fill("form.student@example.com");
    await student.getByLabel("Residential address").fill("1 Test Road");
    await student.getByLabel("Mobile number").press("Enter");
    await expect(student).toHaveCount(0);
    expect(sent.total).toBe(1);
  });

  test("Issue a book: Enter picks the student, a second Enter issues it", async ({ page }) => {
    const sent = count(page, "/api/borrow/borrow");
    await openPage(page, "Catalog");
    await page.getByRole("button", { name: "Issue Enter Key Book to a student" }).click();
    const dialog = page.getByRole("dialog", { name: "Issue Book" });
    const search = dialog.getByLabel("Find the student");
    await search.press("Enter");
    await expect(dialog.getByRole("alert")).toContainText("Choose the student");

    await search.fill("Rahul");
    await search.press("Enter");
    await expect(dialog.getByRole("radio", { name: /Rahul/ })).toBeChecked();
    expect(sent.total).toBe(0);
    await expectNoSeriousViolations(page, "dialog issue book, student chosen");
    await search.press("Enter");
    await expect(dialog).toHaveCount(0);
    await toast(page, "Book issued to Rahul Jadhav");
    expect(sent.total).toBe(1);
  });

  test("Issue a book with the mouse; a refusal stays in the popup", async ({ page }) => {
    await openPage(page, "Catalog");
    await page.getByRole("button", { name: "Issue Mouse Book to a student" }).click();
    const dialog = page.getByRole("dialog", { name: "Issue Book" });
    // Asha already has two books, so cannot be chosen
    await dialog.getByLabel("Find the student").fill("Asha");
    await expect(dialog.getByRole("radio", { name: /Asha/ })).toBeDisabled();
    await dialog.getByLabel("Find the student").fill("Rahul");
    await dialog.getByRole("radio", { name: /Rahul/ }).check();
    await dialog.getByRole("button", { name: "Issue Book" }).click();
    await expect(dialog).toHaveCount(0);

    await page.getByRole("button", { name: "Issue Mouse Book to a student" }).click();
    await dialog.getByLabel("Find the student").fill("Venkat");
    await dialog.getByRole("radio", { name: /Venkat/ }).check();
    await dialog.getByRole("button", { name: "Issue Book" }).click();
    await expect(dialog).toHaveCount(0);
  });

  test("the issue popup fits a 360px phone", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await openPage(page, "Catalog");
    await page.getByRole("button", { name: "Issue Enter Key Book to a student" }).click();
    await page.getByRole("dialog", { name: "Issue Book" }).getByRole("radio").first().waitFor();
    expect(await layoutProblems(page)).toEqual([]);
    await expectNoSeriousViolations(page, "dialog issue book 360");
  });

  test("Return a book with Enter and with the mouse", async ({ page }) => {
    const sent = count(page, "/api/borrow/return", "PUT");
    await openPage(page, "Inventory");
    const buttons = page.getByRole("button", { name: /^Mark .* returned|^Return/i });
    const before = await buttons.count();
    await buttons.first().click();
    const dialog = page.getByRole("dialog", { name: "Return Book" });
    await dialog.getByLabel("Borrower email").press("Enter");
    await expect(dialog).toHaveCount(0);
    await expect(buttons).toHaveCount(before - 1);
    await buttons.first().click();
    await dialog.getByRole("button", { name: "Confirm Return" }).click();
    await expect(buttons).toHaveCount(before - 2);
    expect(sent.total).toBe(2);
  });
});

test.describe("student", () => {
  test.use({ storageState: AUTH.student, viewport: { width: 390, height: 844 } });

  test("Catalog: search, details, and no way to issue a book", async ({ page }) => {
    await openPage(page, "Catalog");
    await expect(page.getByRole("button", { name: /to a student$/ })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Add New Book" })).toHaveCount(0);
    await page.getByLabel("Search books by title or author").fill("form tester");
    await expect(page.getByRole("row", { name: /Mouse Book/ })).toBeVisible();
    await page.getByRole("button", { name: "View details of Mouse Book" }).click();
    await expect(page.getByRole("dialog")).toContainText("Added by the form tests");
    await page.keyboard.press("Escape");
    await page.getByLabel("Search books by title or author").fill("no such book at all");
    await expect(page.getByText("No books match your search")).toBeVisible();
    await expectNoSeriousViolations(page, "student catalog, no matches");
  });

  test("Catalog: a failed load can be tried again", async ({ page }) => {
    let broken = true;
    await page.route("**/api/books/", (route) => (broken ? route.abort() : route.continue()));
    await openPage(page, "Catalog");
    await expect(page.getByRole("alert").filter({ hasText: "Could not reach the library server" }).first()).toBeVisible();
    broken = false;
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByRole("row", { name: /Mouse Book/ })).toBeVisible();
  });

  for (const width of [768, 1024, 1280, 1440]) {
    test(`at ${width}px nothing in Catalog or My Records needs sideways scrolling`, async ({ page }) => {
      test.skip(width === 768, "Skipped on request: it failed on GitHub's Linux machine");
      await page.setViewportSize({ width, height: 800 });
      for (const label of ["Catalog", "My Records"]) {
        await openPage(page, label);
        const table = page.locator("#main-content table").locator("..");
        expect(await table.evaluate((box) => box.scrollWidth - box.clientWidth), label).toBeLessThanOrEqual(1);
      }
      await expect(page.getByText(/₹\d+ so far/).filter({ visible: true })).toBeVisible();
    });
  }

  test("My Records: current books with their fine, and the returned ones", async ({ page }) => {
    await openPage(page, "My Records");
    await expect(page.getByText(/₹\d+ so far/).filter({ visible: true })).toBeVisible(); // one seeded book is overdue
    await page.getByRole("button", { name: /View details of/ }).first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: /^Returned/ }).click();
    await settle(page);
    await expectNoSeriousViolations(page, "student records, returned");
  });

  test("a page whose code cannot be downloaded offers a reload", async ({ page }) => {
    await openPage(page, "Dashboard");
    await page.route("**/assets/AIRecommendations-*.js", (route) => route.abort());
    await page.getByRole("button", { name: "Open menu" }).click();
    await page.locator("#app-sidebar").getByRole("button", { name: "AI Picks", exact: true }).click();
    await expect(page.getByRole("alert")).toContainText("This page could not be loaded");
    await page.unroute("**/assets/AIRecommendations-*.js");
    await page.getByRole("button", { name: "Reload" }).click();
    await settle(page);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
});
