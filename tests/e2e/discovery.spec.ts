import { expect, test, type Page } from "@playwright/test";
import { createConfirmedUser, PASSWORD, sql } from "./support/fixtures";

/** Next date (YYYY-MM-DD, Nepal time) at least `days` ahead that is (or is not) a Saturday. */
function nepalDate(days: number, saturday = false): string {
  const nowNpt = new Date(Date.now() + (5 * 60 + 45) * 60_000);
  const d = new Date(
    Date.UTC(nowNpt.getUTCFullYear(), nowNpt.getUTCMonth(), nowNpt.getUTCDate() + days),
  );
  while ((d.getUTCDay() === 6) !== saturday) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

async function openDemoElectrician(page: Page) {
  await page.goto("/search?q=electrician");
  await page.getByRole("link", { name: "Demo Electrician (Kathmandu)", exact: true }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Demo Electrician (Kathmandu)" }),
  ).toBeVisible();
}

test.describe("homepage", () => {
  test("shows database-driven sections and no fabricated content", async ({ page }) => {
    await page.goto("/");
    const services = page.getByRole("region", { name: "Popular services" });
    await expect(services.getByRole("link", { name: /Electrician/ })).toContainText("1 provider");
    await expect(services.getByRole("link", { name: /Pest Control/ })).toContainText(
      "No providers yet",
    );
    await expect(page.getByRole("heading", { name: "Recently added professionals" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Popular locations" })).toBeVisible();
    await expect(page.getByText(/testimonial/i)).toHaveCount(0);

    await page.getByText("Is my booking confirmed when I submit a request?").click();
    await expect(page.getByText(/Submitting the form sends a request/)).toBeVisible();
  });

  test("hero search finds a professional and opens the profile", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("What do you need?").fill("plumber");
    await page.getByLabel("Where?").fill("Patan");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await expect(page).toHaveURL(/\/search\?q=plumber&location=Patan/);
    await expect(page.getByText("1 professional found")).toBeVisible();
    await page.getByRole("link", { name: "Demo Plumber (Lalitpur)", exact: true }).click();
    await expect(page).toHaveURL(/\/providers\/demo-plumber/);
  });
});

test.describe("search and categories", () => {
  test("filters and sort are applied in the database and kept in the URL", async ({
    page,
    isMobile,
  }) => {
    await page.goto("/search");
    await expect(page.getByText("7 professionals found")).toBeVisible();

    if (isMobile) await page.getByRole("button", { name: /^Filters/ }).click();
    const panel = isMobile
      ? page.getByRole("dialog")
      : page.getByRole("complementary", { name: "Filters" });
    await panel.getByLabel("Province").click();
    await page.getByRole("option", { name: "Gandaki Province" }).click();
    await panel.getByRole("button", { name: "Apply filters" }).click();
    await expect(page).toHaveURL(/province=4/);
    await expect(page.getByText("1 professional found")).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Demo AC Repair (Pokhara)", exact: true }),
    ).toBeVisible();

    // Shareable: reloading the URL gives the same result.
    await page.reload();
    await expect(page.getByText("1 professional found")).toBeVisible();
  });

  test("sort by highest rated", async ({ page }) => {
    await page.goto("/search");
    await page.getByLabel("Sort by").click();
    await page.getByRole("option", { name: "Highest rated" }).click();
    await expect(page).toHaveURL(/sort=rating/);
    await expect(page.locator("article h3").first()).toHaveText("Demo Electrician (Kathmandu)");
  });

  test("empty results show a helpful state", async ({ page }) => {
    await page.goto("/search?q=zzzz-no-such-service");
    await expect(
      page.getByRole("heading", { name: "No professionals match your search" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Browse services" })).toBeVisible();
  });

  test("services index filters categories and links to category pages", async ({ page }) => {
    await page.goto("/services");
    await page.getByLabel("Filter services").fill("plumb");
    await expect(page.getByRole("link", { name: /Plumber/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Electrician/ })).toHaveCount(0);
    await page.getByRole("link", { name: /Plumber/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Plumber" })).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Demo Plumber (Lalitpur)", exact: true }),
    ).toBeVisible();
  });

  // These routes stream (partial prerendering), so the status line is sent before the
  // database lookup completes; Next.js renders the not-found page and injects noindex.
  for (const path of ["/services/not-a-category", "/providers/not-a-provider-xyz"]) {
    test(`${path} renders not-found and is not indexable`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
      await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
    });
  }
});

test.describe("provider profile", () => {
  test("shows scoped verification, real reviews and no private data", async ({ page }) => {
    await openDemoElectrician(page);
    await expect(page.getByText("Identity document reviewed (demo data)")).toBeVisible();
    await expect(page.getByText(/not a guarantee of safety/).first()).toBeVisible();
    await expect(
      page.getByText("Demo O. · House wiring and electrical repairs · Verified booking"),
    ).toBeVisible();
    await expect(page.getByText("From NPR 800").first()).toBeVisible();
    await expect(page.getByText(/Demonstration profile/)).toBeVisible();

    const html = await page.content();
    expect(html).not.toContain("+9779800000000");
    expect(html).not.toContain("@example.invalid");
    expect(html).not.toContain("verification-documents");
    // Demo profiles must never be indexed.
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });
});

test.describe("booking request", () => {
  test("signed-out visitors are sent to login and returned to the form", async ({ page }) => {
    const user = await createConfirmedUser("CUSTOMER", "Bina Request");
    await openDemoElectrician(page);
    await page.getByRole("link", { name: "Request service" }).click();
    await expect(page).toHaveURL(/\/login\?next=%2Fproviders%2Fdemo-electrician/);
    await page.getByLabel("Email").fill(user.email);
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.getByRole("heading", { name: "Request a service" })).toBeVisible();
  });

  test("customer submits a request that awaits provider acceptance", async ({ page }) => {
    const user = await createConfirmedUser("CUSTOMER", "Kiran Customer");
    await page.goto("/login?next=/search");
    await page.getByLabel("Email").fill(user.email);
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: "Log in" }).click();
    await page.waitForURL((url) => url.pathname === "/search");
    await openDemoElectrician(page);
    await page.getByRole("link", { name: "Request service" }).click();

    await expect(page.getByText(/not a confirmed appointment/)).toBeVisible();
    await page
      .getByLabel("Describe the job")
      .fill("Two kitchen switches stopped working after rain.");
    await page.getByRole("combobox", { name: "Municipality" }).click();
    await page.getByRole("option", { name: /Kathmandu Metropolitan City/ }).click();
    await page.getByLabel("Street / tole").fill("Baneshwor, House 12");

    // A Saturday is outside the provider's hours: hinted on the client, rejected by the database.
    await page.getByLabel("Preferred date").fill(nepalDate(2, true));
    await expect(page.getByText(/doesn't work on Saturdays/)).toBeVisible();
    await page.getByRole("combobox", { name: "Start time" }).click();
    await page.getByRole("option", { name: "10 AM" }).click();
    await page.getByLabel("Phone number").fill("9841000001");
    await page.getByRole("button", { name: "Send booking request" }).click();
    await expect(page.getByText("The professional isn't available at that time.")).toBeVisible();
    await expect(page.getByText("Check the highlighted fields.")).toBeVisible();

    await page.getByLabel("Preferred date").fill(nepalDate(2));
    await expect(page.getByText(/Working hours on/)).toBeVisible();
    await page.getByRole("button", { name: "Send booking request" }).click();

    await expect(page).toHaveURL(/\/customer\/bookings\/[0-9a-f-]{36}\?created=1/);
    await expect(page.getByText("Request sent")).toBeVisible();
    await expect(page.getByText(/not confirmed until they accept it/)).toBeVisible();
    await expect(page.getByText("Pending", { exact: true })).toBeVisible();
    await expect(page.getByText(/^Reference SC-\d{6}-[0-9A-Z]{5}$/)).toBeVisible();

    const [row] = await sql<{ status: string; notified: boolean; phone: string }>(
      `select b.status::text, d.contact_phone as phone,
              exists (select 1 from public.notifications n where n.user_id = b.provider_id and n.type = 'booking.request_received'
                      and n.data ->> 'booking_id' = b.id::text) as notified
       from public.bookings b join public.booking_private_details d on d.booking_id = b.id
       where b.customer_id = $1`,
      [user.id],
    );
    expect(row).toEqual({ status: "PENDING", notified: true, phone: "+9779841000001" });
  });
});

test.describe("content, contact and SEO", () => {
  for (const [path, heading] of [
    ["/about", "About SewaConnect"],
    ["/how-it-works", "How it works"],
    ["/become-a-provider", "Become a service provider"],
    ["/faq", "Frequently asked questions"],
    ["/provider-guidelines", "Provider guidelines"],
    ["/customer-guidelines", "Customer guidelines"],
    ["/terms-and-conditions", "Terms and conditions"],
    ["/privacy-policy", "Privacy policy"],
    ["/contact", "Contact us"],
  ] as const) {
    test(`${path} renders`, async ({ page }) => {
      const res = await page.goto(path);
      expect(res?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        new RegExp(`${path}$`),
      );
    });
  }

  test("legal pages are marked as drafts pending legal review", async ({ page }) => {
    await page.goto("/terms-and-conditions");
    await expect(page.getByText(/pending review by a qualified Nepali lawyer/)).toBeVisible();
  });

  test("contact form stores a message; honeypot submissions are discarded", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "covered once (rate limited per IP)");
    const subject = `E2E contact ${Date.now()}`;
    await page.goto("/contact");
    await page.getByLabel("Your name").fill("Asha Tester");
    await page.getByLabel("Email").fill("asha@e2e.test");
    await page.getByLabel("Subject").fill(subject);
    await page
      .getByLabel("Message")
      .fill("Hello, I would like to know more about provider onboarding.");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByRole("status")).toContainText("your message has been sent");
    const rows = await sql<{ n: number }>(
      `select count(*)::int as n from public.contact_messages where subject = $1`,
      [subject],
    );
    expect(rows[0]!.n).toBe(1);

    const botSubject = `${subject} bot`;
    await page.goto("/contact");
    await page.getByLabel("Your name").fill("Bot");
    await page.getByLabel("Email").fill("bot@e2e.test");
    await page.getByLabel("Subject").fill(botSubject);
    await page.getByLabel("Message").fill("Buy cheap things now at this website please.");
    await page.locator("#website").fill("http://spam.example", { force: true });
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByRole("status")).toBeVisible();
    const bot = await sql<{ n: number }>(
      `select count(*)::int as n from public.contact_messages where subject = $1`,
      [botSubject],
    );
    expect(bot[0]!.n).toBe(0);
  });

  test("sitemap lists public pages but not demo profiles; robots blocks private areas", async ({
    request,
  }) => {
    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toContain("/services/electrician");
    expect(sitemap).toContain("/how-it-works");
    expect(sitemap).not.toContain("/providers/demo-");
    expect(sitemap).not.toContain("/admin");

    const robots = await (await request.get("/robots.txt")).text();
    for (const path of ["/admin", "/customer", "/provider/", "/api/"])
      expect(robots).toContain(`Disallow: ${path}`);
    expect(robots).not.toMatch(/Disallow: \/providers\b/);
  });

  test("default Open Graph image is served", async ({ request }) => {
    const res = await request.get("/opengraph-image");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toBe("image/png");
  });
});
