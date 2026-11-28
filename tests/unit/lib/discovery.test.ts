import { describe, expect, it } from "vitest";
import { addDays, dayOfWeek, nepalLocalToIso, nepalToday } from "@/lib/datetime";
import { formatPrice, formatTime, initials } from "@/lib/format";
import { activeFilterCount, parseSearchParams, toQueryString } from "@/lib/search/params";
import { bookingRequestSchema } from "@/lib/validation/booking";

describe("parseSearchParams", () => {
  it("parses valid URL params", () => {
    const p = parseSearchParams({
      q: " plumber ",
      district: "305",
      verified: "1",
      rating: "4",
      sort: "rating",
      page: "2",
    });
    expect(p).toMatchObject({
      q: "plumber",
      district: 305,
      verified: true,
      rating: 4,
      sort: "rating",
      page: 2,
    });
    expect(activeFilterCount(p)).toBe(3);
  });

  it("drops invalid or hostile values instead of failing", () => {
    const p = parseSearchParams({
      district: "abc",
      rating: "9",
      sort: "drop table",
      page: "-1",
      category: "../../etc",
      availableOn: "tomorrow",
      q: ["first", "second"],
    });
    expect(p).toMatchObject({
      district: undefined,
      rating: undefined,
      sort: "recommended",
      page: undefined,
      category: undefined,
      availableOn: undefined,
      q: "first",
    });
  });

  it("caps text length", () => {
    expect(parseSearchParams({ q: "x".repeat(500) }).q).toHaveLength(100);
  });

  it("round-trips through the query string, omitting defaults", () => {
    const qs = toQueryString({
      q: "ac repair",
      district: 305,
      verified: true,
      sort: "recommended",
      page: 1,
    });
    expect(qs).toBe("?q=ac+repair&district=305&verified=1");
    expect(parseSearchParams(Object.fromEntries(new URLSearchParams(qs)))).toMatchObject({
      q: "ac repair",
      district: 305,
      verified: true,
    });
    expect(toQueryString({})).toBe("");
  });
});

describe("formatting", () => {
  it("formats every pricing type without inventing prices", () => {
    expect(formatPrice("FIXED", 2500)).toBe("NPR 2,500");
    expect(formatPrice("STARTING_FROM", 800)).toBe("From NPR 800");
    expect(formatPrice("HOURLY", 600)).toBe("NPR 600 per hour");
    expect(formatPrice("REQUIRES_INSPECTION", null)).toBe("Price after inspection");
    expect(formatPrice("CUSTOM_QUOTE", null)).toBe("Custom quotation");
    expect(formatPrice("FIXED", null)).toBe("Price on request");
  });

  it("formats times compactly", () => {
    expect(formatTime("09:00:00")).toBe("9 AM");
    expect(formatTime("13:30:00")).toBe("1:30 PM");
    expect(formatTime("00:00:00")).toBe("12 AM");
  });

  it("builds initials from words that start with a letter", () => {
    expect(initials("Demo Electrician (Kathmandu)")).toBe("DE");
    expect(initials("Sita Kumari Sharma")).toBe("SS");
    expect(initials("राम बहादुर")).toBe("रब");
    expect(initials("  ")).toBe("?");
  });
});

describe("Nepal time helpers", () => {
  it("converts Nepal wall-clock time (UTC+05:45) to UTC", () => {
    expect(nepalLocalToIso("2026-12-03", "10:00")).toBe("2026-12-03T04:15:00.000Z");
    expect(nepalLocalToIso("2026-12-03", "05:00")).toBe("2026-12-02T23:15:00.000Z");
    expect(() => nepalLocalToIso("2026-13-40", "10:00")).toThrow();
  });

  it("computes today in Nepal, not UTC", () => {
    // 20:00 UTC on 3 Dec is 01:45 on 4 Dec in Nepal.
    expect(nepalToday(new Date("2026-12-03T20:00:00Z"))).toBe("2026-12-04");
  });

  it("adds days and finds weekdays", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(dayOfWeek("2026-11-28")).toBe(6); // Saturday
  });
});

describe("booking request schema", () => {
  const valid = {
    providerServiceId: "8a9d3c1e-4d5b-4f6a-9b7c-1d2e3f4a5b6c",
    description: "Kitchen lights stopped working",
    problemDetails: "",
    localLevelId: "1",
    ward: "",
    addressLine: "Baneshwor",
    landmark: "",
    date: addDays(nepalToday(), 2),
    startTime: "10:00",
    durationHours: "2",
    contactPhone: "9841234567",
    specialInstructions: "",
  };

  it("accepts a valid request and normalises fields", () => {
    const r = bookingRequestSchema.safeParse(valid);
    expect(r.success).toBe(true);
    expect(r.data).toMatchObject({
      localLevelId: 1,
      ward: undefined,
      durationHours: 2,
      contactPhone: "+9779841234567",
    });
  });

  it("rejects past dates, far-future dates and odd times", () => {
    const issues = (o: object) =>
      bookingRequestSchema.safeParse({ ...valid, ...o }).error?.issues.map((i) => i.path[0]);
    expect(issues({ date: addDays(nepalToday(), -1) })).toContain("date");
    expect(issues({ date: addDays(nepalToday(), 120) })).toContain("date");
    expect(issues({ startTime: "03:00" })).toContain("startTime");
    expect(issues({ durationHours: "5" })).toContain("durationHours");
    expect(issues({ description: "short" })).toContain("description");
  });
});
