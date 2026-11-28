import { describe, expect, it } from "vitest";
import { formatMimeList, UPLOAD_RULES, validateFiles, type FileLike } from "@/lib/validation/files";

const MB = 1024 * 1024;
const file = (name: string, type: string, size = 1 * MB): FileLike => ({ name, type, size });

describe("validateFiles", () => {
  const rule = UPLOAD_RULES.bookingPhotos;

  it("accepts allowed images within the size limit", () => {
    const { accepted, rejected } = validateFiles(
      [file("a.jpg", "image/jpeg"), file("b.png", "image/png")],
      rule,
    );
    expect(accepted.map((f) => f.name)).toEqual(["a.jpg", "b.png"]);
    expect(rejected).toEqual([]);
  });

  it("rejects disallowed types, including SVG and HTML", () => {
    const { accepted, rejected } = validateFiles(
      [
        file("x.svg", "image/svg+xml"),
        file("y.html", "text/html"),
        file("z.pdf", "application/pdf"),
      ],
      rule,
    );
    expect(accepted).toEqual([]);
    expect(rejected).toEqual([
      { code: "bad_type", name: "x.svg" },
      { code: "bad_type", name: "y.html" },
      { code: "bad_type", name: "z.pdf" },
    ]);
  });

  it("rejects files over the size limit", () => {
    const { rejected } = validateFiles(
      [file("big.jpg", "image/jpeg", rule.maxSizeBytes + 1)],
      rule,
    );
    expect(rejected).toEqual([{ code: "too_large", name: "big.jpg" }]);
  });

  it("accepts a file exactly at the size limit", () => {
    const { accepted } = validateFiles([file("edge.jpg", "image/jpeg", rule.maxSizeBytes)], rule);
    expect(accepted).toHaveLength(1);
  });

  it("enforces the file count including already-selected files, reporting once", () => {
    const { accepted, rejected } = validateFiles(
      [file("1.jpg", "image/jpeg"), file("2.jpg", "image/jpeg"), file("3.jpg", "image/jpeg")],
      { ...rule, maxFiles: 3 },
      2,
    );
    expect(accepted.map((f) => f.name)).toEqual(["1.jpg"]);
    expect(rejected).toEqual([{ code: "too_many" }]);
  });

  it("allows PDFs for verification documents", () => {
    const { accepted } = validateFiles(
      [file("cert.pdf", "application/pdf")],
      UPLOAD_RULES.verificationDocuments,
    );
    expect(accepted).toHaveLength(1);
  });
});

describe("formatMimeList", () => {
  it("produces readable, de-duplicated labels", () => {
    expect(formatMimeList(["image/jpeg", "image/png", "image/webp", "application/pdf"])).toBe(
      "JPG, PNG, WEBP, PDF",
    );
  });
});
