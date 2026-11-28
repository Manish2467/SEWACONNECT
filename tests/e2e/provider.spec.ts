import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { createConfirmedUser, PASSWORD, sql } from "./support/fixtures";

async function logIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL((u) => u.pathname === "/provider/dashboard");
}

/** A JPEG carrying an EXIF marker, to prove metadata is stripped on upload. */
async function jpegWithExif(): Promise<Buffer> {
  return sharp({ create: { width: 400, height: 300, channels: 3, background: "#176b50" } })
    .jpeg()
    .withExif({ IFD0: { Copyright: "SECRET-EXIF-MARKER", ImageDescription: "taken at home" } })
    .toBuffer();
}

async function pick(page: Page, label: string, option: string | RegExp) {
  await page.getByRole("combobox", { name: label }).click();
  await page.getByRole("option", { name: option }).click();
}

test.describe("provider onboarding and verification", () => {
  test.skip(({ isMobile }) => isMobile, "full journey covered once on desktop");

  test("completes all 7 steps, uploads documents safely and submits for review", async ({
    page,
    browser,
  }) => {
    test.setTimeout(120_000);
    const provider = await createConfirmedUser("PROVIDER", "Ramesh Electric");
    await logIn(page, provider.email);
    await expect(page.getByText("Profile setup")).toBeVisible();
    await page.getByRole("link", { name: "Continue setup" }).click();

    // 1. Personal
    await expect(page.getByRole("heading", { name: "Personal information" })).toBeVisible();
    await page.getByLabel("Legal full name").fill("Ramesh Kumar Shrestha");
    await page.getByLabel("Mobile number").fill("9841555666");
    await page.getByRole("button", { name: "Save and continue" }).click();

    // 2. Professional + photo (EXIF must be stripped)
    await expect(page.getByRole("heading", { name: "Professional profile" })).toBeVisible();
    await page
      .getByLabel("Upload profile photo")
      .setInputFiles({ name: "me.jpg", mimeType: "image/jpeg", buffer: await jpegWithExif() });
    await expect(page.getByAltText("Your profile photo")).toBeVisible({ timeout: 15_000 });
    await page.getByLabel("Public name").fill("Shrestha Electricals");
    await page.getByLabel("Headline").fill("Home wiring, repairs and fittings");
    await page
      .getByLabel("About your work")
      .fill(
        "I have worked on residential wiring across Kathmandu for over ten years, safely and on time.",
      );
    await page.getByLabel("Years of experience").fill("11");
    await page.getByRole("checkbox", { name: "Nepali" }).check();
    await page.getByRole("button", { name: "Save and continue" }).click();

    // 3. Services (inspection pricing hides the price field)
    await expect(page.getByRole("heading", { name: "Your services" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();
    await page.getByRole("button", { name: "Add a service" }).click();
    const dialog = page.getByRole("dialog");
    await pick(page, "Category", "Electrician");
    await dialog.getByLabel("Service title").fill("House wiring and repairs");
    await pick(page, "Pricing", "Price after inspection");
    await expect(dialog.getByLabel("Price (NPR)")).toHaveCount(0);
    await pick(page, "Pricing", "Fixed price");
    await dialog.getByLabel("Price (NPR)").fill("1500");
    await dialog.getByRole("button", { name: "Add service" }).click();
    await expect(page.getByText("Electrician · NPR 1,500")).toBeVisible();
    await page.getByRole("button", { name: "Continue" }).click();

    // 4. Locations
    await expect(page.getByRole("heading", { name: "Where you work" })).toBeVisible();
    await pick(page, "Province", "Bagmati Province");
    await pick(page, "District", "Kathmandu");
    await page.getByRole("checkbox", { name: "Kathmandu Metropolitan City" }).check();
    await page.getByRole("checkbox", { name: "Kirtipur Municipality" }).check();
    await page.getByRole("button", { name: "Save and continue" }).click();

    // 5. Experience
    await expect(
      page.getByRole("heading", { name: "Experience and qualifications" }),
    ).toBeVisible();
    await page.getByLabel("Role or job").fill("Electrician");
    await page.getByLabel("From (year)").fill("2014");
    await page.getByRole("button", { name: "Add experience" }).click();
    await expect(page.getByText("2014–present")).toBeVisible();
    await page
      .getByLabel("Training and qualifications (optional)")
      .fill("CTEVT Level 1 Electrician, 2015");
    await page.getByRole("button", { name: "Save and continue" }).click();

    // 6. Documents
    await expect(page.getByRole("heading", { name: "Supporting documents" })).toBeVisible();
    await pick(page, "Identity document", "Citizenship certificate");
    await page.getByLabel("Last 4 characters of document number").fill("4321");
    await pick(page, "Province", "Bagmati Province");
    await pick(page, "District", "Lalitpur");
    await pick(page, "Municipality (home address)", "Lalitpur Metropolitan City");
    await page.getByLabel("Ward").fill("5");
    await page.getByRole("button", { name: "Save details" }).click();
    await expect(page.getByText("Details saved")).toBeVisible();

    // A disguised file (HTML named .jpg) is rejected by content sniffing.
    await page.getByLabel("Upload verification document").setInputFiles({
      name: "id.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from("<html><script>alert(1)</script></html>"),
    });
    await expect(page.getByText("That file type isn't accepted.")).toBeVisible({ timeout: 15_000 });

    await page.getByLabel("Upload verification document").setInputFiles({
      name: "citizenship-front.jpg",
      mimeType: "image/jpeg",
      buffer: await jpegWithExif(),
    });
    await expect(page.getByText("citizenship-front.jpg")).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: "Continue" }).click();

    // 7. Review and submit
    await expect(page.getByRole("heading", { name: "Review and submit" })).toBeVisible();
    await expect(page.getByText("Set your working hours").filter({ visible: true })).toBeVisible(); // optional item, shown but not blocking
    await page.getByRole("button", { name: "Submit for verification" }).click();
    await expect(page).toHaveURL(/\/provider\/verification/);
    await expect(page.getByText("Submitted. A reviewer will pick it up soon.")).toBeVisible();

    // Database state
    const [state] = await sql<{
      app: string;
      provider: string;
      phone: string;
      photo: string;
      doc_path: string;
      doc_mime: string;
      doc_id: string;
      areas: number;
    }>(
      `select va.status::text as app, pp.status::text as provider, p.phone, pp.photo_path as photo,
              vd.storage_path as doc_path, vd.mime_type as doc_mime, vd.id::text as doc_id,
              (select count(*)::int from public.provider_service_areas a where a.provider_id = pp.id) as areas
       from public.provider_profiles pp join public.profiles p on p.id = pp.id
       join public.verification_applications va on va.provider_id = pp.id
       join public.verification_documents vd on vd.application_id = va.id
       where pp.id = $1`,
      [provider.id],
    );
    expect(state).toMatchObject({
      app: "SUBMITTED",
      provider: "PENDING_VERIFICATION",
      phone: "+9779841555666",
      doc_mime: "image/webp",
      areas: 2,
    });
    expect(state!.photo).toMatch(new RegExp(`^providers/${provider.id}/[0-9a-f-]{36}\\.webp$`));
    expect(state!.doc_path).toMatch(
      new RegExp(`^${provider.id}/[0-9a-f-]{36}/[0-9a-f-]{36}\\.webp$`),
    );

    // The public photo has no EXIF metadata left.
    const photo = await page.request.get(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/public-media/${state!.photo}`,
    );
    expect(photo.ok()).toBe(true);
    const meta = await sharp(await photo.body()).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.exif).toBeUndefined();

    // Private document: not publicly reachable; the owner gets a short-lived signed link.
    const publicTry = await page.request.get(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/verification-documents/${state!.doc_path}`,
    );
    expect(publicTry.ok()).toBe(false);
    const own = await page.request.get(`/api/files/verification-documents/${state!.doc_id}`, {
      maxRedirects: 0,
    });
    expect(own.status()).toBe(302);
    expect(own.headers()["location"]).toContain("/storage/v1/object/sign/verification-documents/");

    // S14: another provider cannot open it (404, reveals nothing).
    const other = await createConfirmedUser("PROVIDER", "Other Provider");
    const ctx = await browser.newContext();
    const otherPage = await ctx.newPage();
    await logIn(otherPage, other.email);
    const denied = await otherPage.request.get(
      `/api/files/verification-documents/${state!.doc_id}`,
      { maxRedirects: 0 },
    );
    expect(denied.status()).toBe(404);
    await ctx.close();
  });

  test("working hours and time off", async ({ page }) => {
    const provider = await createConfirmedUser("PROVIDER", "Hours Tester");
    await logIn(page, provider.email);
    await page.goto("/provider/availability");
    await page.getByRole("button", { name: /Use Sun–Fri/ }).click();
    await page.getByRole("button", { name: "Save working hours" }).click();
    await expect(page.getByText("Working hours saved")).toBeVisible();
    const [hours] = await sql<{ n: number }>(
      `select count(*)::int as n from public.provider_availability where provider_id = $1`,
      [provider.id],
    );
    expect(hours!.n).toBe(12);

    // Overlapping windows on the same day are rejected before saving.
    await page.getByRole("button", { name: "Add hours" }).first().click();
    await page.getByLabel("Sunday start").last().fill("10:00");
    await page.getByLabel("Sunday end").last().fill("11:00");
    await page.getByRole("button", { name: "Save working hours" }).click();
    await expect(page.getByText("Working hours on the same day can't overlap.")).toBeVisible();

    await page.getByLabel("From").fill("2027-01-10");
    await page.getByLabel("To (inclusive)").fill("2027-01-12");
    await page.getByRole("button", { name: "Add time off" }).click();
    await expect(page.getByText("Time off added")).toBeVisible();
    const [leave] = await sql<{ lower: string; upper: string }>(
      `select lower(period)::text as lower, upper(period)::text as upper from public.provider_unavailable_periods where provider_id = $1`,
      [provider.id],
    );
    // Whole Nepal days, stored in UTC: 10 Jan 00:00 NPT → 13 Jan 00:00 NPT.
    expect(leave).toEqual({ lower: "2027-01-09 18:15:00+00", upper: "2027-01-12 18:15:00+00" });
  });

  test("changing a verified legal name removes the identity badge until re-verified", async ({
    page,
  }) => {
    const provider = await createConfirmedUser("PROVIDER", "Verified Person");
    // Simulate an approved provider with an identity credential.
    await sql(
      `with app as (insert into public.verification_applications (provider_id, status) values ($1, 'APPROVED') returning id)
       insert into public.provider_credentials (provider_id, credential_type, label, verification_application_id)
       select $1, 'IDENTITY', 'Identity document reviewed', id from app`,
      [provider.id],
    );
    await sql(`update public.provider_profiles set status = 'ACTIVE' where id = $1`, [provider.id]);

    await logIn(page, provider.email);
    await page.goto("/provider/settings");
    await expect(
      page.getByText(/Changing your legal name removes your identity badge/),
    ).toBeVisible();
    await page.getByLabel("Legal full name").fill("Verified Person Changed");
    await page.getByLabel("Mobile number").fill("9841000002");
    await page.getByRole("button", { name: "Save" }).last().click();
    await expect(page.getByText("Personal details saved")).toBeVisible();

    const [row] = await sql<{ status: string; active: number }>(
      `select pp.status::text as status,
              (select count(*)::int from public.provider_credentials pc where pc.provider_id = pp.id and pc.revoked_at is null) as active
       from public.provider_profiles pp where pp.id = $1`,
      [provider.id],
    );
    expect(row).toEqual({ status: "ONBOARDING", active: 0 });

    await page.goto("/provider/verification");
    await expect(
      page.getByText(/identity badge was removed after your legal name changed/),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Start a new application" })).toBeVisible();
  });
});
