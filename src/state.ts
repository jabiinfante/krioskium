import type { Subprocess } from "bun";

export const state = {
  kioskStatus: "starting" as "alive" | "error" | "starting" | "restarting",
  lastAlive: Date.now(),
  startTime: Date.now(),
  currentProc: null as Subprocess | null,
  restartRequested: false,
};
