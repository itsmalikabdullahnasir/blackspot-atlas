import { count, crashById, sections, type Crash } from "@/lib/data";
import type { Real } from "@/components/play/Game";
import type { Level } from "./rules";

/** The stretch in the atlas behind one road of the game, in today's data. */
export function realPlace(level: Level): Real | null {
  const s = sections.find((x) => x.slug === level.slug);
  if (!s) return null;
  const rows = s.crash_ids.map((id) => crashById.get(id)).filter((c): c is Crash => !!c);
  const vehicles = [...new Set(rows.flatMap((c) => c.vehicles))].filter((v) => v !== "pedestrian");
  const causes = [...new Set(rows.map((c) => c.cause).filter((c): c is string => !!c))].map((c) => (c === "ravine" ? "a fall into a ravine" : c));
  const and = (list: string[]) => (list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`);
  return {
    place: s.place, road: s.road ?? "Local road", district: s.district, href: `/spot/${s.slug}`,
    facts: `${count(s.crashes, "reported crash", "reported crashes")}, ${s.deaths ? `${count(s.deaths, "person", "people")} killed` : "nobody reported killed"}${s.injuries ? `, ${s.injuries} hurt` : ""}. Involved: ${and(vehicles)}.${causes.length ? ` The reports mention ${and(causes)}.` : ""}`,
  };
}
