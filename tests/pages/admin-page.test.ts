import { test, expect, describe } from "bun:test";
import { getAdminPage } from "../../src/pages/admin-page";

describe("getAdminPage", () => {
  const html = getAdminPage("https://myapp.com", "Test Kiosk");

  test("returns valid HTML document", () => {
    expect(html).toStartWith("<!DOCTYPE html>");
    expect(html).toContain("</html>");
  });

  test("includes the title in page title", () => {
    expect(html).toContain("<title>Test Kiosk - Krioskium</title>");
  });

  test("includes the URL in the page body", () => {
    expect(html).toContain("https://myapp.com");
  });

  test("includes the title in the heading", () => {
    expect(html).toContain("Test Kiosk");
  });

  test("includes Tailwind CSS CDN", () => {
    expect(html).toContain("cdn.tailwindcss.com");
  });

  test("includes control buttons", () => {
    expect(html).toContain("Restart Browser");
    expect(html).toContain("Turn Off Screen");
    expect(html).toContain("Reboot System");
    expect(html).toContain("Screenshot");
  });

  test("includes status elements", () => {
    expect(html).toContain('id="kiosk-status"');
    expect(html).toContain('id="screen-status"');
    expect(html).toContain('id="uptime"');
    expect(html).toContain('id="last-alive"');
  });

  test("includes schedule panel", () => {
    expect(html).toContain('id="schedule-panel"');
    expect(html).toContain('id="schedule-on"');
    expect(html).toContain('id="schedule-off"');
  });

  test("includes API fetch calls in script", () => {
    expect(html).toContain("/api/status");
    expect(html).toContain("/api/restart");
    expect(html).toContain("/api/schedule");
    expect(html).toContain("/api/screenshot");
  });

  test("includes URL with query params verbatim", () => {
    const result = getAdminPage("https://example.com/path?a=1&b=2", "Kiosk");
    expect(result).toContain("https://example.com/path?a=1&b=2");
  });
});
