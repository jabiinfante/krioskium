import { test, expect, describe, beforeAll, afterAll, mock } from "bun:test";
import { join } from "path";
import { startWebServer } from "../src/web-server";
import { state } from "../src/state";

// Mock screen module to avoid xset/xinput calls
mock.module("../src/screen", () => ({
  screen: { on: true },
  screenOff: mock(async () => true),
  screenOn: mock(async () => true),
}));

// Mock CDP to avoid real Chrome connections
mock.module("../src/cdp", () => ({
  takeCdpScreenshot: mock(async () => null),
}));

// Mock getUptime to avoid real system call
mock.module("../src/utils", () => ({
  ...require("../src/utils"),
  getUptime: mock(async () => "up 2 hours"),
}));

const tmpDir = join(import.meta.dir, ".tmp-web");
const port = 17771; // high port to avoid conflicts
let server: any;
const baseUrl = `http://localhost:${port}`;

beforeAll(async () => {
  await Bun.spawn(["mkdir", "-p", tmpDir]).exited;
  server = await startWebServer(port, "https://test.com", "Test Kiosk", "secret123", tmpDir);
});

afterAll(async () => {
  server?.stop();
  await Bun.spawn(["rm", "-rf", tmpDir]).exited;
});

async function login(): Promise<string> {
  const formData = new FormData();
  formData.set("password", "secret123");
  const res = await fetch(`${baseUrl}/login`, {
    method: "POST",
    body: formData,
    redirect: "manual",
  });
  const cookie = res.headers.get("set-cookie") || "";
  return cookie.split(";")[0]!;
}

describe("public routes", () => {
  test("GET /login returns login page", async () => {
    const res = await fetch(`${baseUrl}/login`);
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toContain("Login");
    expect(text).toContain("Test Kiosk");
  });

  test("unauthenticated request redirects to /login", async () => {
    const res = await fetch(baseUrl, { redirect: "manual" });
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/login");
  });

  test("POST /login with wrong password redirects with error", async () => {
    const formData = new FormData();
    formData.set("password", "wrong");
    const res = await fetch(`${baseUrl}/login`, {
      method: "POST",
      body: formData,
      redirect: "manual",
    });
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/login?error=1");
  });

  test("POST /login with correct password sets session cookie", async () => {
    const formData = new FormData();
    formData.set("password", "secret123");
    const res = await fetch(`${baseUrl}/login`, {
      method: "POST",
      body: formData,
      redirect: "manual",
    });
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/");
    expect(res.headers.get("set-cookie")).toContain("krioskium_session=");
  });
});

describe("authenticated routes", () => {
  let cookie: string;

  beforeAll(async () => {
    cookie = await login();
  });

  test("GET / returns admin page", async () => {
    const res = await fetch(baseUrl, { headers: { cookie } });
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toContain("Test Kiosk");
    expect(text).toContain("https://test.com");
  });

  test("GET /api/status returns status JSON", async () => {
    const res = await fetch(`${baseUrl}/api/status`, { headers: { cookie } });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toHaveProperty("kioskStatus");
    expect(data).toHaveProperty("lastAlive");
    expect(data).toHaveProperty("screenOn");
    expect(data).toHaveProperty("systemUptime");
  });

  test("POST /api/restart sets restartRequested", async () => {
    state.restartRequested = false;
    const res = await fetch(`${baseUrl}/api/restart`, {
      method: "POST",
      headers: { cookie },
    });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(state.restartRequested).toBe(true);
  });

  test("GET /api/schedule returns schedule", async () => {
    const res = await fetch(`${baseUrl}/api/schedule`, { headers: { cookie } });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toHaveProperty("screenOn");
    expect(data).toHaveProperty("screenOff");
  });

  test("POST /api/schedule saves valid schedule", async () => {
    const res = await fetch(`${baseUrl}/api/schedule`, {
      method: "POST",
      headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ screenOn: "08:00", screenOff: "22:00" }),
    });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.schedule).toEqual({ screenOn: "08:00", screenOff: "22:00" });
  });

  test("POST /api/schedule rejects invalid times", async () => {
    const res = await fetch(`${baseUrl}/api/schedule`, {
      method: "POST",
      headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ screenOn: "25:00", screenOff: "not-a-time" }),
    });
    const data = await res.json();
    expect(data.schedule).toEqual({ screenOn: null, screenOff: null });
  });

  test("GET /logout clears session cookie", async () => {
    const res = await fetch(`${baseUrl}/logout`, {
      headers: { cookie },
      redirect: "manual",
    });
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/login");
    expect(res.headers.get("set-cookie")).toContain("Max-Age=0");
  });

  test("unknown route returns 404", async () => {
    const res = await fetch(`${baseUrl}/nonexistent`, { headers: { cookie } });
    expect(res.status).toBe(404);
  });
});
