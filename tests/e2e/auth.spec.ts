import { expect, test, type Page } from "@playwright/test";
import {
  createConfirmedUser,
  getAuthLinkPath,
  PASSWORD,
  sql,
  totp,
  uniqueEmail,
} from "./support/fixtures";

async function logIn(page: Page, email: string, password = PASSWORD, path = "/login") {
  await page.goto(path);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}

async function pickLocation(
  page: Page,
  province: string,
  district: string,
  municipality: string,
  label = "Municipality",
) {
  await page.getByLabel("Province").click();
  await page.getByRole("option", { name: province }).click();
  await page.getByLabel("District").click();
  await page.getByRole("option", { name: district, exact: true }).click();
  await page.getByLabel(label).click();
  await page.getByRole("option", { name: municipality }).click();
}

test.describe("route protection", () => {
  for (const path of ["/customer/dashboard", "/provider/dashboard", "/admin/dashboard"]) {
    test(`${path} redirects signed-out visitors to login`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL(new RegExp(`/login\\?next=${encodeURIComponent(path)}`));
    });
  }
});

test.describe("customer account", () => {
  test("registers, confirms email and lands on the dashboard", async ({ page, isMobile }) => {
    test.skip(isMobile, "registration covered once (sign-up rate limits apply per IP)");
    const email = uniqueEmail("customer");
    await page.goto("/register");
    await page.getByLabel("Full name").fill("Sita Sharma");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Mobile number").fill("9841234567");
    await pickLocation(page, "Bagmati Province", "Kathmandu", "Kathmandu Metropolitan City");
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByLabel("Confirm password").fill(PASSWORD);
    await page.getByLabel(/I agree to the/).check();
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/verify-email/);

    // Account exists but cannot log in before confirming.
    const rows = await sql<{ role: string; phone: string; local: string }>(
      `select ur.role::text, p.phone, ll.slug as local from public.profiles p
       join public.user_roles ur on ur.user_id = p.id left join public.local_levels ll on ll.id = p.local_level_id
       where p.email = $1`,
      [email],
    );
    expect(rows).toEqual([{ role: "CUSTOMER", phone: "+9779841234567", local: "kathmandu" }]);

    await page.goto(await getAuthLinkPath(email));
    await expect(page).toHaveURL(/\/customer\/dashboard/);
    await expect(page.getByRole("heading", { name: "Namaste, Sita" })).toBeVisible();
    await expect(page.getByText("No bookings yet")).toBeVisible();
  });

  test("shows validation errors and rejects a weak password", async ({ page }) => {
    await page.goto("/register");
    await page.getByLabel("Password", { exact: true }).fill("short");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText("Enter your full name.")).toBeVisible();
    await expect(page.getByText("Use at least 10 characters.")).toBeVisible();
    await expect(page.getByText("Select your municipality.")).toBeVisible();
    await expect(page.getByText("You must accept the terms to continue.")).toBeVisible();
  });

  test("wrong password shows a generic message", async ({ page }) => {
    const user = await createConfirmedUser("CUSTOMER");
    await logIn(page, user.email, "Wrong-password-999");
    await expect(page.locator("form").getByRole("alert")).toHaveText(
      "Incorrect email or password.",
    );
  });

  test("signed-in customer cannot reach provider or admin areas", async ({ page }) => {
    const user = await createConfirmedUser("CUSTOMER", "Ram Customer");
    await logIn(page, user.email);
    await expect(page).toHaveURL(/\/customer\/dashboard/);

    await page.goto("/provider/dashboard");
    await expect(page).toHaveURL(/\/customer\/dashboard/);

    const res = await page.goto("/admin/dashboard");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  });

  test("login ignores off-site `next` redirects", async ({ page }) => {
    const user = await createConfirmedUser("CUSTOMER");
    await logIn(page, user.email, PASSWORD, "/login?next=//evil.example/steal");
    await expect(page).toHaveURL(/\/customer\/dashboard/);
  });

  test("password reset via emailed link", async ({ page, isMobile }) => {
    test.skip(isMobile, "covered once");
    const user = await createConfirmedUser("CUSTOMER", "Reset Person");
    await page.goto("/forgot-password");
    await page.getByLabel("Email").fill(user.email);
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.getByRole("status")).toContainText("If an account exists");

    await page.goto(await getAuthLinkPath(user.email));
    await expect(page).toHaveURL(/\/reset-password/);
    const newPassword = "Brand-new-password-42";
    await page.getByLabel("New password", { exact: true }).fill(newPassword);
    await page.getByLabel("Confirm new password").fill(newPassword);
    await page.getByRole("button", { name: "Update password" }).click();
    await expect(page).toHaveURL(/\/customer\/dashboard/);

    await page.context().clearCookies();
    await logIn(page, user.email, newPassword);
    await expect(page).toHaveURL(/\/customer\/dashboard/);
  });

  test("suspended account is blocked from the dashboard", async ({ page }) => {
    const user = await createConfirmedUser("CUSTOMER", "Suspended Person");
    await sql(
      `update public.profiles set status = 'SUSPENDED', status_reason = 'E2E test' where id = $1`,
      [user.id],
    );
    await logIn(page, user.email);
    await expect(page).toHaveURL(/\/account-status/);
    await expect(page.getByRole("heading", { name: "Your account is suspended" })).toBeVisible();
  });
});

test.describe("provider account", () => {
  test("registers and sees that verification is required before going live", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "registration covered once (sign-up rate limits apply per IP)");
    const email = uniqueEmail("provider");
    await page.goto("/register/provider");
    await expect(page.getByText(/bookable only after our team approves it/)).toBeVisible();
    await page.getByLabel("Full name").fill("Hari Bahadur Thapa");
    await page.getByLabel(/Business or professional name/).fill("Thapa Electricals");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Mobile number").fill("9801234567");
    await page.getByLabel("Main service").click();
    await page.getByRole("option", { name: "Electrician" }).click();
    await page.getByLabel("Years of experience").fill("7");
    await pickLocation(
      page,
      "Bagmati Province",
      "Lalitpur",
      "Lalitpur Metropolitan City",
      "Base municipality",
    );
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByLabel("Confirm password").fill(PASSWORD);
    await page.getByLabel(/I agree to the/).check();
    await page.getByRole("button", { name: "Create provider account" }).click();
    await expect(page).toHaveURL(/\/verify-email/);

    await page.goto(await getAuthLinkPath(email));
    await expect(page).toHaveURL(/\/provider\/dashboard/);
    await expect(page.getByRole("heading", { name: "Thapa Electricals" })).toBeVisible();
    await expect(page.getByText("Complete your profile and verification")).toBeVisible();

    const [profile] = await sql<{ status: string; years: number; category: string }>(
      `select pp.status::text, pp.years_experience as years, c.slug as category from public.provider_profiles pp
       join public.profiles p on p.id = pp.id join public.service_categories c on c.id = pp.primary_category_id
       where p.email = $1`,
      [email],
    );
    expect(profile).toEqual({ status: "ONBOARDING", years: 7, category: "electrician" });

    // Not publicly visible until approved.
    const res = await page.request.get(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/provider_profiles?select=id&public_name=eq.Thapa%20Electricals`,
      { headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! } },
    );
    expect(await res.json()).toEqual([]);
  });
});

test.describe("staff", () => {
  test("must enrol an authenticator before the admin panel opens", async ({ page, isMobile }) => {
    test.skip(isMobile, "covered once");
    const staff = await createConfirmedUser("CUSTOMER", "Asha Admin");
    await sql(`insert into public.user_roles (user_id, role) values ($1, 'SUPER_ADMIN')`, [
      staff.id,
    ]);

    await logIn(page, staff.email, PASSWORD, "/admin/login");
    await expect(page).toHaveURL(/\/admin\/mfa/);
    await expect(page.getByRole("heading", { name: "Set up two-step verification" })).toBeVisible();

    await page.getByRole("button", { name: "Set up authenticator" }).click();
    await expect(page.getByAltText("QR code for your authenticator app")).toBeVisible();
    await page.getByText("Can't scan? Enter this key manually").click();
    const secret = (await page.locator("details code").textContent())!.trim();

    await page.getByLabel("Code from your app").fill("000000");
    await page.getByRole("button", { name: "Verify" }).click();
    await expect(page.locator("form").getByRole("alert")).toContainText("That code didn't work");

    await page.getByLabel("Code from your app").fill(totp(secret));
    await page.getByRole("button", { name: "Verify" }).click();
    await expect(page).toHaveURL(/\/admin\/dashboard/);
    await expect(page.getByRole("heading", { name: "Platform overview" })).toBeVisible();
    await expect(page.getByText("Registered customers")).toBeVisible();
    await expect(page.getByRole("link", { name: "Audit Logs" })).toBeVisible();

    // Next sign-in asks for a code instead of enrolment.
    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("menuitem", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/$/);
    await logIn(page, staff.email, PASSWORD, "/admin/login");
    await expect(
      page.getByRole("heading", { name: "Enter your authentication code" }),
    ).toBeVisible();
    await page.getByLabel("Authentication code").fill(totp(secret));
    await page.getByRole("button", { name: "Verify" }).click();
    await expect(page.getByRole("heading", { name: "Platform overview" })).toBeVisible();
  });
});
