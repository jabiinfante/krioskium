export interface ScreenSchedule {
  screenOn: string | null; // "HH:MM" or null
  screenOff: string | null; // "HH:MM" or null
}

export async function loadSchedule(
  scheduleFile: string,
): Promise<ScreenSchedule> {
  try {
    const text = await Bun.file(scheduleFile).text();
    const data = JSON.parse(text);
    return {
      screenOn: typeof data.screenOn === "string" ? data.screenOn : null,
      screenOff: typeof data.screenOff === "string" ? data.screenOff : null,
    };
  } catch {
    return { screenOn: null, screenOff: null };
  }
}

export async function saveSchedule(
  scheduleFile: string,
  schedule: ScreenSchedule,
): Promise<void> {
  await Bun.write(scheduleFile, JSON.stringify(schedule, null, 2));
}
