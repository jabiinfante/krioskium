import { test, expect, describe } from "bun:test";
import { getLoginPage } from "../../src/pages/login-page";

describe("getLoginPage", () => {
  const html = getLoginPage("My Kiosk");

  test("returns valid HTML document", () => {
    expect(html).toStartWith("<!DOCTYPE html>");
    expect(html).toContain("</html>");
  });

  test("includes the title", () => {
    expect(html).toContain("<title>Login - My Kiosk</title>");
    expect(html).toContain("My Kiosk");
  });

  test("includes Tailwind CSS CDN", () => {
    expect(html).toContain("cdn.tailwindcss.com");
  });

  test("includes password input", () => {
    expect(html).toContain('type="password"');
    expect(html).toContain('name="password"');
  });

  test("form posts to /login", () => {
    expect(html).toContain('action="/login"');
    expect(html).toContain('method="POST"');
  });

  test("includes error message element", () => {
    expect(html).toContain('id="error"');
    expect(html).toContain("Invalid password");
  });

  test("includes error detection script", () => {
    expect(html).toContain("error=1");
  });
});
