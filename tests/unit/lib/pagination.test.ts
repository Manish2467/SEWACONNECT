import { describe, expect, it } from "vitest";
import {
  buildPageMeta,
  hrefForPage,
  MAX_PAGE_SIZE,
  pageOffset,
  pageRange,
  visiblePages,
} from "@/lib/pagination";

describe("buildPageMeta", () => {
  it("computes total pages", () => {
    expect(buildPageMeta(1, 20, 45)).toEqual({ page: 1, pageSize: 20, total: 45, totalPages: 3 });
  });
  it("clamps page into range and caps page size", () => {
    expect(buildPageMeta(99, 20, 45).page).toBe(3);
    expect(buildPageMeta(-5, 20, 45).page).toBe(1);
    expect(buildPageMeta(1, 10_000, 45).pageSize).toBe(MAX_PAGE_SIZE);
  });
  it("treats an empty result as a single empty page", () => {
    const meta = buildPageMeta(1, 20, 0);
    expect(meta.totalPages).toBe(1);
    expect(pageRange(meta)).toEqual({ from: 0, to: 0 });
  });
});

describe("pageRange / pageOffset", () => {
  it("returns inclusive range and zero-based offset", () => {
    const meta = buildPageMeta(3, 20, 45);
    expect(pageRange(meta)).toEqual({ from: 41, to: 45 });
    expect(pageOffset(meta)).toBe(40);
  });
});

describe("visiblePages", () => {
  it("lists all pages when there are few", () => {
    expect(visiblePages(2, 5)).toEqual([1, 2, 3, 4, 5]);
  });
  it("collapses gaps with ellipses", () => {
    expect(visiblePages(6, 12)).toEqual([1, "ellipsis", 5, 6, 7, "ellipsis", 12]);
    expect(visiblePages(1, 12)).toEqual([1, 2, "ellipsis", 12]);
    expect(visiblePages(12, 12)).toEqual([1, "ellipsis", 11, 12]);
  });
});

describe("hrefForPage", () => {
  it("preserves filters and replaces page", () => {
    expect(hrefForPage("/search", { q: "plumber", district: "kaski", page: "2" }, 3)).toBe(
      "/search?q=plumber&district=kaski&page=3",
    );
  });
  it("omits page=1 for canonical URLs", () => {
    expect(hrefForPage("/search", { q: "plumber", page: "4" }, 1)).toBe("/search?q=plumber");
    expect(hrefForPage("/search", {}, 1)).toBe("/search");
  });
  it("keeps repeated params", () => {
    expect(hrefForPage("/s", { cat: ["a", "b"] }, 2)).toBe("/s?cat=a&cat=b&page=2");
  });
});
