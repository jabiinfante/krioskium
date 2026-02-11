import { join } from "path";
import { takeCdpScreenshot } from "./cdp";
import { getAdminPage } from "./pages/admin-page";
import { getLoginPage } from "./pages/login-page";
import { loadSchedule, saveSchedule, type ScreenSchedule } from "./schedule";
import { screen, screenOff, screenOn } from "./screen";
import { state } from "./state";
import { getUptime } from "./utils";

export async function startWebServer(
  port: number,
  url: string,
  title: string,
  password: string,
  configDir: string,
) {
  const scheduleFile = join(configDir, "schedule.json");

  // Load or generate persistent signing key for session tokens
  const keyFile = join(configDir, "session.key");
  let sessionKey: string;
  try {
    sessionKey = await Bun.file(keyFile).text();
  } catch {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    sessionKey = Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    await Bun.write(keyFile, sessionKey);
  }

  const signToken = (payload: string): string => {
    const hasher = new Bun.CryptoHasher("sha256", sessionKey);
    hasher.update(payload);
    return payload + "." + hasher.digest("hex");
  };

  const verifyToken = (token: string): boolean => {
    const dot = token.lastIndexOf(".");
    if (dot === -1) return false;
    const payload = token.substring(0, dot);
    return signToken(payload) === token;
  };

  const generateToken = () => signToken(String(Date.now()));

  const isAuthenticated = (req: Request): boolean => {
    const cookie = req.headers.get("cookie") || "";
    const match = cookie.match(/krioskium_session=([^\s;]+)/);
    return match ? verifyToken(match[1]!) : false;
  };

  const loginPage = getLoginPage(title);

  const server = Bun.serve({
    port,
    async fetch(req) {
      const path = new URL(req.url).pathname;

      // Login page (public)
      if (path === "/login" && req.method === "GET") {
        return new Response(loginPage, {
          headers: { "Content-Type": "text/html" },
        });
      }

      // Login action (public)
      if (path === "/login" && req.method === "POST") {
        const formData = await req.formData();
        const submitted = formData.get("password");

        if (submitted === password) {
          const token = generateToken();
          return new Response(null, {
            status: 302,
            headers: {
              Location: "/",
              "Set-Cookie": `krioskium_session=${token}; HttpOnly; SameSite=Strict; Path=/`,
            },
          });
        }
        return new Response(null, {
          status: 302,
          headers: { Location: "/login?error=1" },
        });
      }

      // All other routes require auth
      if (!isAuthenticated(req)) {
        return new Response(null, {
          status: 302,
          headers: { Location: "/login" },
        });
      }

      if (path === "/") {
        return new Response(getAdminPage(url, title), {
          headers: { "Content-Type": "text/html" },
        });
      }

      if (path === "/api/status") {
        return Response.json({
          systemUptime: await getUptime(),
          kioskStatus: state.kioskStatus,
          lastAlive: state.lastAlive,
          runningSince: state.startTime,
          screenOn: screen.on,
        });
      }

      if (path === "/api/screen/off" && req.method === "POST") {
        const ok = await screenOff();
        return Response.json({ ok, screenOn: screen.on });
      }

      if (path === "/api/screen/on" && req.method === "POST") {
        const ok = await screenOn();
        return Response.json({ ok, screenOn: screen.on });
      }

      if (path === "/api/restart" && req.method === "POST") {
        state.restartRequested = true;
        if (state.currentProc) {
          state.currentProc.kill();
        }
        return Response.json({ ok: true });
      }

      if (path === "/api/reboot" && req.method === "POST") {
        Bun.spawn(["sudo", "reboot"], { stdout: "ignore", stderr: "ignore" });
        return Response.json({ ok: true });
      }

      if (path === "/api/schedule" && req.method === "GET") {
        const schedule = await loadSchedule(scheduleFile);
        return Response.json(schedule);
      }

      if (path === "/api/schedule" && req.method === "POST") {
        const body = (await req.json()) as Record<string, unknown>;
        const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
        const scheduleOn =
          typeof body.screenOn === "string" && timeRegex.test(body.screenOn)
            ? body.screenOn
            : null;
        const scheduleOff =
          typeof body.screenOff === "string" && timeRegex.test(body.screenOff)
            ? body.screenOff
            : null;
        const schedule: ScreenSchedule = {
          screenOn: scheduleOn,
          screenOff: scheduleOff,
        };
        await saveSchedule(scheduleFile, schedule);
        return Response.json({ ok: true, schedule });
      }

      if (path === "/api/screenshot") {
        const buffer = await takeCdpScreenshot();
        if (buffer) {
          return new Response(buffer, {
            headers: { "Content-Type": "image/png" },
          });
        }
        return new Response("Screenshot failed: CDP connection error", {
          status: 500,
        });
      }

      if (path === "/logout") {
        return new Response(null, {
          status: 302,
          headers: {
            Location: "/login",
            "Set-Cookie":
              "krioskium_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0",
          },
        });
      }

      return new Response("Not found", { status: 404 });
    },
  });

  console.log(`Web admin running at http://localhost:${port}`);
  return server;
}
