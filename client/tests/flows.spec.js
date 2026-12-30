// The main admin and student tasks, done through the screens, with an axe check inside each dialog.
// External services (Cloudinary, Groq, SMTP) are switched off: those tests check the message shown.
import { test, expect } from "@playwright/test";
import { AUTH, expectNoSeriousViolations, openPage, settle } from "./helpers.js";

const toast = (page, text) => expect(page.getByRole("status").filter({ hasText: text }).first()).toBeVisible();

// A 1x1 PNG
const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

test.describe("admin", () => {
  test.use({ storageState: AUTH.admin, viewport: { width: 1440, height: 900 } });

  test("check a visitor out", async ({ page }) => {
    await openPage(page, "Library Visits");
    const button = page.getByRole("button", { name: /^Check out / }).first();
    const name = (await button.getAttribute("aria-label")).replace("Check out ", "");
    await button.click();
    await toast(page, `${name} checked out`);
    await expect(page.getByRole("row", { name: new RegExp(name) })).toContainText("By admin");
  });

  test("save the opening hours", async ({ page }) => {
    await openPage(page, "Library Visits");
    const edit = page.getByRole("button", { name: "Edit", exact: true });
    await edit.click();
    const dialog = page.getByRole("dialog", { name: "Edit opening hours" });
    await expectNoSeriousViolations(page, "dialog opening hours");
    await dialog.getByRole("checkbox", { name: "Sunday" }).uncheck();
    await dialog.getByRole("button", { name: "Save hours" }).click();
    await toast(page, /saved/i);
    await expect(dialog).toHaveCount(0);

    await edit.click();
    await expect(dialog.getByRole("checkbox", { name: "Sunday" })).not.toBeChecked();
    await dialog.getByRole("checkbox", { name: "Sunday" }).check();
    await dialog.getByLabel("Sunday opens").fill("00:00");
    await dialog.getByLabel("Sunday closes").fill("23:59");
    await dialog.getByRole("button", { name: "Save hours" }).click();
    await expect(dialog).toHaveCount(0);
  });

  test("add and remove a holiday", async ({ page }) => {
    await openPage(page, "Library Visits");
    const date = new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10);
    await page.getByRole("button", { name: "Add holiday" }).click();
    const dialog = page.getByRole("dialog", { name: "Add holiday" });
    await expectNoSeriousViolations(page, "dialog add holiday");
    await dialog.getByLabel("Date").fill(date);
    await dialog.getByLabel("Reason").fill("Browser test day");
    await dialog.getByRole("button", { name: "Add holiday" }).click();
    await expect(dialog).toHaveCount(0);
    const remove = page.getByRole("button", { name: "Remove Browser test day" });
    await expect(remove).toBeVisible();
    await remove.click();
    await expect(remove).toHaveCount(0);
  });

  test("import students from a file", async ({ page }) => {
    await openPage(page, "User Base");
    await page.getByRole("button", { name: "Import", exact: true }).click();
    const dialog = page.getByRole("dialog");
    const csv = [
      "SR.NO,LIB.NO,FULL NAME,COURSE,CLASS,DOB,GENDER,B-GROUP,MOB. NO,ADDRESS,EMAIL",
      "1,8001,Imported Student,BCA,FY,2006-01-01,MALE,A+,9000000000,Test Road,imported@example.com",
      "2,8002,Broken Row,BCA,FY,not-a-date,MALE,A+,9000000000,Test Road,broken@example.com",
    ].join("\n");
    await dialog.getByLabel(/Choose a student file/).setInputFiles({ name: "students.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
    await dialog.getByRole("button", { name: "Check file" }).click();
    const confirm = dialog.getByRole("button", { name: "Import 1 student" });
    await expect(confirm).toBeVisible();
    await expectNoSeriousViolations(page, "dialog import preview");
    await confirm.click();
    await toast(page, /Imported 1 student/);
    await expectNoSeriousViolations(page, "dialog import result");
    await dialog.getByRole("button", { name: "History" }).click();
    await expect(dialog.getByText("students.csv")).toBeVisible();
    await expectNoSeriousViolations(page, "dialog import history");
  });

  test("close the library early and reopen it", async ({ page }) => {
    await openPage(page, "Dashboard");
    await page.getByRole("button", { name: "Close library now" }).click();
    const dialog = page.getByRole("dialog", { name: "Close the library" });
    await expectNoSeriousViolations(page, "dialog close library");
    await dialog.getByRole("button", { name: "Close library" }).click();
    await page.getByRole("button", { name: "Reopen library" }).click();
    await expect(page.getByRole("button", { name: "Close library now" })).toBeVisible();
  });

  test("book cover upload without Cloudinary shows an error", async ({ page }) => {
    await openPage(page, "Catalog");
    await page.getByRole("button", { name: "Add New Book" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Title").fill("Cover test book");
    await dialog.getByLabel("Author").fill("Tester");
    await dialog.getByLabel("Category").selectOption({ index: 1 });
    await dialog.getByLabel("Description").fill("Checks the upload error");
    await dialog.getByLabel("Price (₹)").fill("100");
    await dialog.getByLabel("Quantity").fill("1");
    await dialog.getByLabel("Cover image").setInputFiles({ name: "cover.png", mimeType: "image/png", buffer: PIXEL });
    const answer = page.waitForResponse((r) => r.url().includes("/api/books/admin/add"));
    await dialog.getByRole("button", { name: "Add Book" }).click();
    const response = await answer;
    console.log(`FLOW|cover upload|${response.status()}|${(await response.json()).message}`);
    expect(response.ok()).toBe(false);
    await toast(page, "Image upload is not set up on this server");
    await expect(dialog).toBeVisible(); // what was typed is not lost
  });

  test("view and edit a student, book details and issue dialogs", async ({ page }) => {
    await openPage(page, "User Base");
    for (const [button, name] of [[/^View Asha/, "dialog view student"], [/^Edit Asha/, "dialog edit student"]]) {
      await page.getByRole("button", { name: button }).click();
      await page.getByRole("dialog").waitFor();
      await settle(page);
      await expectNoSeriousViolations(page, name);
      await page.keyboard.press("Escape");
    }
    await openPage(page, "Catalog");
    for (const [button, name] of [[/^View details of/, "dialog book details"], [/to a student$/, "dialog issue book"]]) {
      await page.getByRole("button", { name: button }).first().click();
      await page.getByRole("dialog").waitFor();
      await expectNoSeriousViolations(page, name);
      await page.keyboard.press("Escape");
    }
  });

  test("full change request and admin profile", async ({ page }) => {
    await openPage(page, "Change Requests");
    await page.getByRole("button", { name: /view full request/ }).click();
    await page.getByRole("dialog").waitFor();
    await expectNoSeriousViolations(page, "dialog full request");
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: /account menu/i }).click();
    await page.getByRole("menuitem", { name: "View profile" }).click();
    await page.getByRole("dialog").waitFor();
    await settle(page);
    await expectNoSeriousViolations(page, "dialog admin profile");
  });
});

test.describe("student", () => {
  test.use({ storageState: AUTH.student, viewport: { width: 390, height: 844 } });

  test("profile and scanner dialogs", async ({ page }) => {
    await openPage(page, "Dashboard");
    await page.getByRole("button", { name: /account menu/i }).click();
    await page.getByRole("menuitem", { name: "View profile" }).click();
    await page.getByRole("dialog").waitFor();
    await settle(page);
    await expectNoSeriousViolations(page, "dialog student profile");
    await page.keyboard.press("Escape");

    // Some browsers have no camera API (Playwright's WebKit on Windows); the app then explains why
    const camera = await page.evaluate(() => !!navigator.mediaDevices?.getUserMedia);
    await page.getByRole("button", { name: "Scan library QR code" }).click();
    if (camera) {
      await page.getByRole("dialog", { name: "Scan library QR code" }).waitFor();
      await expectNoSeriousViolations(page, "dialog scanner");
    } else {
      console.log("FLOW|scanner|no camera API in this browser");
      await page.getByText("Scanning here needs a secure https:// address").waitFor();
    }
  });

  test("AI Picks says it is not set up", async ({ page }) => {
    await openPage(page, "AI Picks");
    await expect(page.getByText("AI recommendations are not set up yet.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Get AI Recommendations" })).toBeDisabled();
    await expectNoSeriousViolations(page, "ai not set up");
  });
});

// The AI service is switched off here, so these tests answer for /ai/status (and /ai/recommend)
// themselves. They check the screen only; the server's own answers are tested in server/tests.
test.describe("AI Picks screen", () => {
  test.use({ storageState: AUTH.student, viewport: { width: 1440, height: 900 } });

  const open = async (page) => {
    await page.route("**/api/ai/status", (route) => route.fulfill({ json: { success: true, available: true } }));
    await openPage(page, "AI Picks");
    await page.getByRole("button", { name: "Science" }).click();
  };

  test("a refused request shows the server's message", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: "Get AI Recommendations" }).click();
    await expect(page.getByRole("alert")).toContainText("not set up on this server");
    await expectNoSeriousViolations(page, "ai error");
  });

  test("results say whether each book can be had", async ({ page }) => {
    const pick = (title, inLibrary, available) => ({ title, author: "A", reason: "R", category: "Science", match: 90, inLibrary, available });
    await page.route("**/api/ai/recommend", (route) =>
      route.fulfill({ json: { success: true, recommendations: [pick("One", true, true), pick("Two", true, false), pick("Three", false, false)] } })
    );
    await open(page);
    await page.getByRole("button", { name: "Get AI Recommendations" }).click();
    for (const label of ["Available", "All copies out", "Not in library"]) {
      await expect(page.getByText(label, { exact: true })).toBeVisible();
    }
    await expectNoSeriousViolations(page, "ai results");
  });
});

test("forgot password confirms that a link was sent", async ({ page }) => {
  await page.goto("/password/forgot");
  await settle(page);
  await page.getByLabel(/email/i).fill("student@example.com");
  const answer = page.waitForResponse((r) => r.url().includes("/password/forgot") && r.request().method() === "POST");
  await page.locator("form button[type=submit]").click();
  expect((await answer).ok()).toBe(true);
  await settle(page);
  await expectNoSeriousViolations(page, "forgot password sent");
});
