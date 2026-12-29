"use client";
import { useSyncExternalStore } from "react";
import type { Scene } from "./rules";

/** Best result on each road. Kept on this device only. */
export type Best = { left: number; total: number; marks: 0 | 1 | 2 | 3 };
export type Progress = Partial<Record<Scene, Best>>;
const KEY = "blackspot-play";
const NONE: Progress = {};
let now: Progress | null = null;
const listeners = new Set<() => void>();

function read(): Progress {
  if (now) return now;
  try { now = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Progress; } catch { now = {}; }
  return now;
}
export function save(road: Scene, result: Best) {
  const old = read()[road];
  if (old && old.left <= result.left) return;
  now = { ...read(), [road]: result };
  try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { /* private window: keep it until the page closes */ }
  listeners.forEach((f) => f());
}
export const useProgress = () => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, read, () => NONE);
