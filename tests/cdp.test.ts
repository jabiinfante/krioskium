import { test, expect, describe } from "bun:test";
import { CDP_PORT, injectCdpCss, takeCdpScreenshot } from "../src/cdp";

describe("CDP_PORT", () => {
  test("is 9222", () => {
    expect(CDP_PORT).toBe(9222);
  });
});

describe("injectCdpCss", () => {
  test("returns false when CDP is not available", async () => {
    const result = await injectCdpCss("body { display: none; }");
    expect(result).toBe(false);
  });
});

describe("takeCdpScreenshot", () => {
  test("returns null when CDP is not available", async () => {
    const result = await takeCdpScreenshot();
    expect(result).toBeNull();
  });
});
