import { test, expect, describe, beforeEach } from "bun:test";
import { screen } from "../src/screen";

// Note: screenOff/screenOn functions depend on xset/xinput (X11 system tools).
// They are tested indirectly through web-server.test.ts with mocks.
// Here we only test the exported screen state object.

describe("screen state", () => {
  beforeEach(() => {
    screen.on = true;
  });

  test("initial screen state is on", () => {
    expect(screen.on).toBe(true);
  });

  test("screen state is mutable", () => {
    screen.on = false;
    expect(screen.on).toBe(false);
  });

  test("screen state is a plain object with 'on' property", () => {
    expect(screen).toHaveProperty("on");
    expect(typeof screen.on).toBe("boolean");
  });
});
