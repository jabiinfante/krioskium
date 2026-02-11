import { test, expect, describe, afterEach } from "bun:test";
import { join } from "path";
import { loadSchedule, saveSchedule } from "../src/schedule";

const tmpDir = join(import.meta.dir, ".tmp");

afterEach(async () => {
  try {
    await Bun.spawn(["rm", "-rf", tmpDir]).exited;
  } catch {}
});

describe("loadSchedule", () => {
  test("returns defaults when file does not exist", async () => {
    const result = await loadSchedule("/nonexistent/schedule.json");
    expect(result).toEqual({ screenOn: null, screenOff: null });
  });

  test("loads valid schedule from file", async () => {
    await Bun.spawn(["mkdir", "-p", tmpDir]).exited;
    const file = join(tmpDir, "schedule.json");
    await Bun.write(file, JSON.stringify({ screenOn: "08:00", screenOff: "22:00" }));

    const result = await loadSchedule(file);
    expect(result).toEqual({ screenOn: "08:00", screenOff: "22:00" });
  });

  test("returns null for non-string values", async () => {
    await Bun.spawn(["mkdir", "-p", tmpDir]).exited;
    const file = join(tmpDir, "schedule.json");
    await Bun.write(file, JSON.stringify({ screenOn: 123, screenOff: true }));

    const result = await loadSchedule(file);
    expect(result).toEqual({ screenOn: null, screenOff: null });
  });

  test("handles malformed JSON", async () => {
    await Bun.spawn(["mkdir", "-p", tmpDir]).exited;
    const file = join(tmpDir, "schedule.json");
    await Bun.write(file, "not json{{{");

    const result = await loadSchedule(file);
    expect(result).toEqual({ screenOn: null, screenOff: null });
  });

  test("handles partial schedule (only screenOn)", async () => {
    await Bun.spawn(["mkdir", "-p", tmpDir]).exited;
    const file = join(tmpDir, "schedule.json");
    await Bun.write(file, JSON.stringify({ screenOn: "09:30" }));

    const result = await loadSchedule(file);
    expect(result).toEqual({ screenOn: "09:30", screenOff: null });
  });
});

describe("saveSchedule", () => {
  test("writes schedule to file", async () => {
    await Bun.spawn(["mkdir", "-p", tmpDir]).exited;
    const file = join(tmpDir, "schedule.json");

    await saveSchedule(file, { screenOn: "07:00", screenOff: "23:00" });

    const content = JSON.parse(await Bun.file(file).text());
    expect(content).toEqual({ screenOn: "07:00", screenOff: "23:00" });
  });

  test("roundtrips correctly with loadSchedule", async () => {
    await Bun.spawn(["mkdir", "-p", tmpDir]).exited;
    const file = join(tmpDir, "schedule.json");
    const schedule = { screenOn: "06:00", screenOff: "20:00" };

    await saveSchedule(file, schedule);
    const loaded = await loadSchedule(file);

    expect(loaded).toEqual(schedule);
  });

  test("saves null values correctly", async () => {
    await Bun.spawn(["mkdir", "-p", tmpDir]).exited;
    const file = join(tmpDir, "schedule.json");

    await saveSchedule(file, { screenOn: null, screenOff: null });
    const loaded = await loadSchedule(file);

    expect(loaded).toEqual({ screenOn: null, screenOff: null });
  });
});
