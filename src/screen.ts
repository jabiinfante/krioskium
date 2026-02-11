// Screen state
export const screen = { on: true };

// Dispositivos deshabilitados durante screen off
const disabledDevices: Set<number> = new Set();

// DPMS watchdog: re-force screen off unconditionally every second
let dpmsWatchdog: Timer | null = null;

function startDpmsWatchdog(): void {
  if (dpmsWatchdog) return;
  dpmsWatchdog = setInterval(async () => {
    if (screen.on) return;
    await Bun.spawn(["xset", "dpms", "force", "off"], {
      stdout: "ignore",
      stderr: "ignore",
    }).exited;
  }, 1000);
}

function stopDpmsWatchdog(): void {
  if (dpmsWatchdog) {
    clearInterval(dpmsWatchdog);
    dpmsWatchdog = null;
  }
}

async function getSlaveDeviceIds(): Promise<number[]> {
  const proc = Bun.spawn(["xinput", "list"], { stdout: "pipe" });
  const stdout = await new Response(proc.stdout).text();
  await proc.exited;

  const ids: number[] = [];
  for (const line of stdout.split("\n")) {
    if (line.includes("slave")) {
      const match = line.match(/id=(\d+)/);
      if (match?.[1]) ids.push(parseInt(match[1]));
    }
  }
  return ids;
}

async function disableInputDevices(): Promise<void> {
  const ids = await getSlaveDeviceIds();
  for (const id of ids) {
    const result = await Bun.spawn(["xinput", "disable", String(id)], {
      stdout: "ignore",
      stderr: "ignore",
    }).exited;
    if (result === 0) {
      disabledDevices.add(id);
    }
  }
}

async function enableInputDevices(): Promise<void> {
  for (const id of disabledDevices) {
    await Bun.spawn(["xinput", "enable", String(id)], {
      stdout: "ignore",
      stderr: "ignore",
    }).exited;
  }
  disabledDevices.clear();
}

export async function screenOff(): Promise<boolean> {
  if (!screen.on) return false;

  await disableInputDevices();

  await Bun.spawn(["xset", "+dpms"], { stdout: "ignore", stderr: "ignore" })
    .exited;
  const proc = Bun.spawn(["xset", "dpms", "force", "off"], { stderr: "pipe" });
  const stderr = await new Response(proc.stderr).text();
  await proc.exited;

  if (proc.exitCode === 0) {
    screen.on = false;
    startDpmsWatchdog();
    console.log(`[${new Date().toLocaleTimeString()}] Screen OFF`);
    return true;
  }

  await enableInputDevices();
  console.error(
    `[${new Date().toLocaleTimeString()}] xset dpms force off failed: ${stderr.trim()}`,
  );
  return false;
}

export async function screenOn(): Promise<boolean> {
  if (screen.on) return false;

  stopDpmsWatchdog();
  const proc = Bun.spawn(["xset", "dpms", "force", "on"], { stderr: "pipe" });
  const stderr = await new Response(proc.stderr).text();
  await proc.exited;

  if (proc.exitCode === 0) {
    await Bun.spawn(["xset", "-dpms"], { stdout: "ignore", stderr: "ignore" })
      .exited;
    await enableInputDevices();
    screen.on = true;
    console.log(`[${new Date().toLocaleTimeString()}] Screen ON`);
    return true;
  }

  console.error(
    `[${new Date().toLocaleTimeString()}] xset dpms force on failed: ${stderr.trim()}`,
  );
  return false;
}
