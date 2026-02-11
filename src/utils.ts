export async function getDisplayDimensions(): Promise<{
  width: number;
  height: number;
}> {
  const proc = Bun.spawn(["xrandr", "--current"], { stdout: "pipe" });
  const output = await new Response(proc.stdout).text();
  const match = output.match(/\s(\d+)x(\d+)\+\d+\+\d+/);
  if (match?.[1] && match?.[2]) {
    return { width: parseInt(match[1], 10), height: parseInt(match[2], 10) };
  }
  return { width: 1920, height: 1080 };
}

export function hashUrl(url: string): string {
  const hash = Bun.hash(url);
  return hash.toString(16).padStart(16, "0");
}

export async function findBrowser(): Promise<string | null> {
  const candidates = [
    "google-chrome",
    "google-chrome-stable",
    "chromium",
    "chromium-browser",
  ];

  for (const browser of candidates) {
    const proc = Bun.spawn(["which", browser], {
      stdout: "pipe",
      stderr: "ignore",
    });
    await proc.exited;
    if (proc.exitCode === 0) {
      return browser;
    }
  }

  return null;
}

export async function getUptime(): Promise<string> {
  const proc = Bun.spawn(["uptime", "-p"], { stdout: "pipe" });
  const output = await new Response(proc.stdout).text();
  return output.trim();
}

export function showHelp(displayWidth: number, displayHeight: number) {
  console.log(`
krioskium - Kiosk browser manager with auto-restart

Usage: krioskium [options]

Options:
  -u, --url <url>       URL to open (default: https://example.com)
  -w, --width <px>      Window width (default: ${displayWidth} from display)
  -h, --height <px>     Window height (default: ${displayHeight} from display)
  --x <px>              Window X position (default: 0)
  --y <px>              Window Y position (default: 0)
  -b, --browser <path>  Browser path (default: auto-detect chrome/chromium)
  -t, --timeout <ms>    Status timeout before restart (default: 6000)
  -p, --port <port>     Web admin port (default: 7771)
  --no-web              Disable web admin interface
  --trust-origin        Treat URL as secure (allows webcam, mic on HTTP/LAN)
  --title <name>        Kiosk display name (default: unknown kiosk)
  --no-kiosk            Disable kiosk mode (no fullscreen)
  --hide-cursor         Hide mouse cursor on the kiosk page
  --password <pass>     Password for web admin (required if web enabled)
  --help                Show this help message

Features:
  - Auto-restarts browser if it crashes
  - Monitors stderr for <STATUS>{"alive":true}</STATUS> messages
  - Restarts if no status received within timeout
  - Deterministic profile directory based on URL hash
  - Web admin panel at http://localhost:<port>

Examples:
  krioskium -u "https://myapp.com"
  krioskium -u "https://myapp.com" -w 1920 -h 1080 --x 0 --y 0
  krioskium -u "https://myapp.com" -b /usr/bin/chromium -t 10000
  krioskium -u "https://myapp.com" --no-web
`);
}
