import { test, expect, describe } from "bun:test";
import { hashUrl } from "../src/utils";

describe("hashUrl", () => {
  test("returns a 16-char hex string", () => {
    const result = hashUrl("https://example.com");
    expect(result).toMatch(/^[0-9a-f]{16}$/);
  });

  test("is deterministic (same input = same output)", () => {
    const a = hashUrl("https://example.com");
    const b = hashUrl("https://example.com");
    expect(a).toBe(b);
  });

  test("different URLs produce different hashes", () => {
    const a = hashUrl("https://example.com");
    const b = hashUrl("https://other.com");
    expect(a).not.toBe(b);
  });

  test("handles empty string", () => {
    const result = hashUrl("");
    expect(result).toMatch(/^[0-9a-f]{16}$/);
  });

  test("handles URLs with query params", () => {
    const a = hashUrl("https://example.com?foo=1");
    const b = hashUrl("https://example.com?foo=2");
    expect(a).not.toBe(b);
  });
});
