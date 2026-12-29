import crashRows from "@/generated/crashes.json";
import sectionRows from "@/generated/sections.json";
import districtRows from "@/generated/districts.json";

export type Source = { outlet: string; title: string; url: string };
export type Crash = {
  id: string; date: string; deaths: number; injuries: number; vehicles: string[]; cause: string | null; several: boolean;
  lon: number; lat: number; precision: "spot" | "town" | "district"; place: string; road: string | null; road_name: string | null;
  on_main_road: boolean; district: string; province: string; sources: Source[];
};
export type Section = {
  id: string; slug: string; rank: number; road: string | null; place: string; district: string; province: string;
  lon: number; lat: number; score: number; crashes: number; deaths: number; injuries: number; crash_ids: string[];
};

export const crashes = crashRows as unknown as Crash[];
export const sections = sectionRows as unknown as Section[];
/** A black spot is a stretch where the news reported at least two crashes. */
export const blackSpots = sections.filter((s) => s.crashes > 1);
export const districts = districtRows.districts;
export const rescueUntil = districtRows.until;
export const crashById = new Map(crashes.map((c) => [c.id, c]));
export const total = (rows: { deaths: number }[]) => rows.reduce((a, r) => a + r.deaths, 0);
export const firstDay = crashes[0]?.date ?? "";
export const lastDay = crashes.at(-1)?.date ?? "";
export const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;

/** Rescue 1122's totals for Punjab in 2025, as reported by The Express Tribune. */
export const PUNJAB_2025 = { crashes: 482870, deaths: 4791, url: "https://tribune.com.pk/story/2584124/road-accidents-see-steep-rise" };
export const DISTRICT_2025: Record<string, number> = { Lahore: 88743, Faisalabad: 32309, Multan: 29804 };
const punjab2025 = crashes.filter((c) => c.province === "Punjab" && c.date.startsWith("2025"));
export const coverage = { deaths: total(punjab2025), share: (100 * total(punjab2025)) / PUNJAB_2025.deaths };
