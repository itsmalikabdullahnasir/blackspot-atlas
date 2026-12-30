"use client";
import { useSyncExternalStore } from "react";
import type { Marks, Stretch } from "@/lib/brake";

/** Best signs on each stretch and the last measured reaction. Kept on this device only. */
export type Kept = { marks: Partial<Record<Stretch["id"], Marks>>; reaction: number | null };
const KEY = "blackspot-brake";
const NONE: Kept = { marks: {}, reaction: null };
let now: Kept | null = null;
const listeners = new Set<() => void>();

function read(): Kept {
  if (now) return now;
  try { now = { ...NONE, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Kept>) }; } catch { now = NONE; }
  return now;
}
function write(next: Kept) {
  now = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private window: keep it until the page closes */ }
  listeners.forEach((f) => f());
}
export function keep(id: Stretch["id"], marks: Marks, reaction: number | null) {
  const old = read();
  write({ marks: { ...old.marks, [id]: Math.max(old.marks[id] ?? 0, marks) as Marks }, reaction: reaction ?? old.reaction });
}
export const useKept = () => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, read, () => NONE);
