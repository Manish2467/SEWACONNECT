import { expect, test } from "@playwright/test";

test.describe("public foundation", () => {
  test("homepage renders the hero and core sections", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { level: 1, name: "Find Trusted Professionals Near You." }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "How it works" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Why SewaConnect" })).toBeVisible();
    await expect(page.getByRole("contentinfo")).toContainText("not a guarantee of safety");
  });

  test("hero search submits a shareable GET request to /search", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("What do you need?").fill("electrician");
    await page.getByLabel("Where?").fill("Lalitpur");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await expect(page).toHaveURL(/\/search\?q=electrician&location=Lalitpur$/);
  });

  test("has no horizontal overflow", async ({ page }) => {
    await page.goto("/");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("sends baseline security headers", async ({ request }) => {
    const res = await request.get("/");
    const h = res.headers();
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["x-frame-options"]).toBe("DENY");
    expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["strict-transport-security"]).toContain("max-age=");
    expect(h["x-powered-by"]).toBeUndefined();
  });

  test("unknown routes show the branded 404", async ({ page }) => {
    const res = await page.goto("/definitely-not-a-page");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  });
});

test.describe("mobile navigation", () => {
  test("menu opens and lists primary links", async ({ page, isMobile }) => {
    test.skip(!isMobile, "mobile only");
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("link", { name: "Find Professionals" })).toBeVisible();
    await expect(dialog.getByRole("link", { name: "Become a Provider" })).toBeVisible();
    await expect(dialog.getByRole("link", { name: "Log in" })).toBeVisible();
  });
});

test.describe("production guards (no auth yet, so private areas must be unreachable)", () => {
  for (const path of [
    "/admin",
    "/admin/dashboard",
    "/customer/dashboard",
    "/provider/dashboard",
    "/dev/components",
  ]) {
    test(`${path} returns 404 in production`, async ({ page }) => {
      const res = await page.goto(path);
      expect(res?.status()).toBe(404);
      await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
      await expect(page.locator("body")).not.toContainText("Platform overview");
    });
  }
});
