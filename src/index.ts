import { spawn } from "bun";
import { homedir } from "os";
import { join } from "path";
import { parseArgs } from "util";
import { CDP_PORT, injectCdpCss } from "./cdp";
import { loadSchedule } from "./schedule";
import { screen, screenOff, screenOn } from "./screen";
import { state } from "./state";
import {
  findBrowser,
  getDisplayDimensions,
  hashUrl,
  showHelp,
} from "./utils";
import { startWebServer } from "./web-server";

async function main() {
  const display = await getDisplayDimensions();

  const { values } = parseArgs({
    args: Bun.argv.slice(2),
    options: {
      url: { type: "string", short: "u", default: "https://example.com" },
      width: { type: "string", short: "w", default: String(display.width) },
      height: { type: "string", short: "h", default: String(display.height) },
      x: { type: "string", default: "0" },
      y: { type: "string", default: "0" },
      browser: { type: "string", short: "b" },
      timeout: { type: "string", short: "t", default: "600000" },
      port: { type: "string", short: "p", default: "7771" },
      "no-web": { type: "boolean", default: false },
      "trust-origin": { type: "boolean", default: false },
      title: { type: "string", default: "unknown kiosk" },
      "no-kiosk": { type: "boolean", default: false },
      "hide-cursor": { type: "boolean", default: false },
      password: { type: "string", default: "1234" },
      help: { type: "boolean", default: false },
    },
    strict: true,
    allowPositionals: true,
  });

  if (values.help) {
    showHelp(display.width, display.height);
    process.exit(0);
  }

  const url = values.url!;
  const width = parseInt(values.width!);
  const height = parseInt(values.height!);
  const posX = parseInt(values.x!);
  const posY = parseInt(values.y!);
  const timeout = parseInt(values.timeout!);
  const port = parseInt(values.port!);
  const webEnabled = !values["no-web"];
  const trustOrigin = values["trust-origin"];
  const title = values.title!;
  const hideCursor = values["hide-cursor"];
  const password = values.password;

  if (webEnabled && !password) {
    console.error(
      "--password is required when web admin is enabled. Use --no-web to disable.",
    );
    process.exit(1);
  }

  const browser = values.browser ?? (await findBrowser());
  if (!browser) {
    console.error(
      "No Chrome/Chromium browser found. Install one or use --browser <path>",
    );
    process.exit(1);
  }

  const profileHash = hashUrl(url);
  const configDir = join(
    homedir(),
    ".config",
    "krioskium-manager",
    profileHash,
  );
  const userDataDir = join(configDir, "profile");
  const cacheDir = join(configDir, "cache");

  console.log(`Browser: ${browser}`);
  console.log(`Launching kiosk for: ${url}`);
  console.log(`Profile hash: ${profileHash}`);
  console.log(`Config directory: ${configDir}`);
  console.log(`Window: ${width}x${height} at ${posX},${posY}`);
  console.log(`Status timeout: ${timeout}ms`);

  if (webEnabled) {
    await startWebServer(port, url, title, password!, configDir);
  }

  // Screen schedule cron: check every second, act at :00
  const scheduleFile = join(configDir, "schedule.json");
  let lastScheduleCheck = "";
  setInterval(async () => {
    const now = new Date();
    if (now.getSeconds() !== 0) return;
    const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    if (hhmm === lastScheduleCheck) return; // already handled this minute
    lastScheduleCheck = hhmm;
    const schedule = await loadSchedule(scheduleFile);
    if (schedule.screenOn === hhmm && !screen.on) {
      console.log(
        `[${now.toLocaleTimeString()}] Schedule: turning screen ON (${hhmm})`,
      );
      await screenOn();
    }
    if (schedule.screenOff === hhmm && screen.on) {
      console.log(
        `[${now.toLocaleTimeString()}] Schedule: turning screen OFF (${hhmm})`,
      );
      await screenOff();
    }
  }, 1000);

  const noKiosk = values["no-kiosk"];

  const chromeArgs = [
    ...(noKiosk ? [] : ["--kiosk"]),
    "--new-window",
    "--noerrdialogs",
    "--disable-translate",
    "--disable-client-side-phishing-detection",
    "--no-first-run",
    "--fast",
    "--fast-start",
    "--disable-infobars",
    "--enable-logging=stderr",
    "--disable-features=TranslateUI,Translate",
    "--password-store=basic",
    "--simulate-outdated-no-au=Tue, 31 Dec 2099 23:59:59 GMT",
    "--autoplay-policy=no-user-gesture-required",
    `--remote-debugging-port=${CDP_PORT}`,
    `--window-size=${width},${height}`,
    `--window-position=${posX},${posY}`,
    `--user-data-dir=${userDataDir}`,
    `--disk-cache-dir=${cacheDir}`,
    ...(trustOrigin
      ? [`--unsafely-treat-insecure-origin-as-secure=${new URL(url).origin}`]
      : []),
    url,
  ];

  // Write Chrome preferences to disable translation
  const prefsDir = join(userDataDir, "Default");
  const prefsFile = join(prefsDir, "Preferences");
  await Bun.spawn(["mkdir", "-p", prefsDir]).exited;

  let prefs: Record<string, any> = {};
  try {
    const existing = await Bun.file(prefsFile).text();
    prefs = JSON.parse(existing);
  } catch {}

  prefs.translate = { enabled: false };
  prefs.translate_blocked_languages = [
    "es",
    "en",
    "fr",
    "de",
    "it",
    "pt",
    "zh",
    "ja",
    "ko",
    "ru",
    "ar",
  ];
  prefs.browser = prefs.browser || {};
  prefs.browser.enable_translate_quick_links = false;

  await Bun.write(prefsFile, JSON.stringify(prefs, null, 2));

  let shouldRun = true;

  const shutdown = () => {
    if (!shouldRun) {
      console.log("\nForce exit...");
      process.exit(1);
    }
    console.log("\nShutting down...");
    shouldRun = false;
    if (state.currentProc) {
      state.currentProc.kill();
      setTimeout(() => process.exit(0), 2000);
    } else {
      process.exit(0);
    }
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  let quickExitCount = 0;

  while (shouldRun) {
    // Kill any leftover Chrome processes using this profile before relaunching
    try {
      const pgrep = Bun.spawn(
        ["pgrep", "-f", `--user-data-dir=${userDataDir}`],
        { stdout: "pipe", stderr: "ignore" },
      );
      const pgrepOut = await new Response(pgrep.stdout).text();
      await pgrep.exited;
      const pids = pgrepOut.trim().split("\n").filter(Boolean);
      if (pids.length > 0) {
        console.log(
          `[${new Date().toLocaleTimeString()}] Killing ${pids.length} leftover Chrome process(es): ${pids.join(", ")}`,
        );
        await Bun.spawn(["kill", "-9", ...pids], {
          stdout: "ignore",
          stderr: "ignore",
        }).exited;
        await Bun.sleep(500);
      }
    } catch {}

    // Remove Chrome singleton locks to prevent "opening in existing session" and instant exit
    for (const lockFile of [
      "SingletonLock",
      "SingletonSocket",
      "SingletonCookie",
    ]) {
      try {
        await Bun.spawn(["rm", "-f", join(userDataDir, lockFile)]).exited;
      } catch {}
    }

    console.log(`\n[${new Date().toLocaleTimeString()}] Launching browser...`);
    state.kioskStatus = "starting";
    state.restartRequested = false;
    const launchTime = Date.now();

    const proc = spawn({
      cmd: [browser, ...chromeArgs],
      stdout: "inherit",
      stderr: "pipe",
    });

    state.currentProc = proc;
    state.lastAlive = Date.now();
    let killed = false;

    // Monitor stderr for STATUS messages
    const stderrReader = async () => {
      const reader = proc.stderr.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const text = decoder.decode(value);

        const match = text.match(/<STATUS>(.+?)<\/STATUS>/);
        if (match?.[1]) {
          try {
            const data = JSON.parse(match[1]);
            if ("alive" in data && data.alive === true) {
              state.lastAlive = Date.now();
              state.kioskStatus = "alive";
            }
          } catch {}
        }
      }
    };

    // Timeout checker
    const timeoutChecker = async () => {
      while (!killed && proc.exitCode === null && !state.restartRequested) {
        await Bun.sleep(1000);
        if (Date.now() - state.lastAlive > timeout) {
          console.log(
            `\n[${new Date().toLocaleTimeString()}] Status timeout, restarting...`,
          );
          state.kioskStatus = "error";
          killed = true;
          proc.kill();
          break;
        }
      }
    };

    stderrReader();
    timeoutChecker();

    // Inject CSS if hide-cursor is enabled
    if (hideCursor) {
      const cursorCss = `html, html * { cursor: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"></svg>'), auto !important; }`;
      const injectWithRetry = async () => {
        for (let i = 0; i < 10; i++) {
          await Bun.sleep(500);
          if (await injectCdpCss(cursorCss)) {
            console.log(
              `[${new Date().toLocaleTimeString()}] Cursor hidden via CDP`,
            );
            return;
          }
        }
        console.log(
          `[${new Date().toLocaleTimeString()}] Warning: failed to inject cursor CSS`,
        );
      };
      injectWithRetry();
    }

    await proc.exited;
    state.currentProc = null;

    if (!shouldRun) {
      console.log("Stopped by signal");
      break;
    }

    // If screen is off, wait for it to come back before restarting
    if (!screen.on) {
      state.kioskStatus = "restarting";
      console.log(
        `[${new Date().toLocaleTimeString()}] Browser exited (code: ${proc.exitCode}), screen is off — waiting for screen on...`,
      );
      while (!screen.on && shouldRun) {
        await Bun.sleep(1000);
      }
      if (!shouldRun) break;
      console.log(
        `[${new Date().toLocaleTimeString()}] Screen is back on, restarting browser...`,
      );
    } else {
      state.kioskStatus = "restarting";
      const uptime = Date.now() - launchTime;
      if (uptime < 5000) {
        quickExitCount++;
        const backoff = Math.min(quickExitCount * 3, 30);
        console.log(
          `[${new Date().toLocaleTimeString()}] Browser exited too fast (code: ${proc.exitCode}, ${uptime}ms), retry #${quickExitCount} in ${backoff}s...`,
        );
        await Bun.sleep(backoff * 1000);
      } else {
        quickExitCount = 0;
        console.log(
          `[${new Date().toLocaleTimeString()}] Browser exited (code: ${proc.exitCode}), restarting in 1s...`,
        );
        await Bun.sleep(1000);
      }
    }
  }
}

main().catch(console.error);
