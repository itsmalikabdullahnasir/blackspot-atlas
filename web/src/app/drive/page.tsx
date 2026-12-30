import type { Metadata } from "next";
import { Drive, type Trip } from "@/components/drive/Drive";
import stops from "@/generated/stops.json";
import { crashById, sections } from "@/lib/data";
import type { Stop } from "@/lib/drive";

export const metadata: Metadata = { title: "The night drive", description: "Drive Pakistan's N-5, N-55 or N-35 by night. Each lamp by the road is one person killed there in a crash that made the news." };
const NAMES: Record<string, string> = { "N-5": "N-5 highway", "N-55": "Indus Highway", "N-35": "Karakoram Highway" };

export default function Page() {
  const trips = Object.entries(stops as Record<string, { from: string; to: string; km: number; missing: number; stops: Stop[] }>).map(([ref, r]): Trip => ({
    ref, name: NAMES[ref] ?? ref, from: r.from, to: r.to, km: r.km, missing: r.missing,
    stops: r.stops.map((s) => {
      const c = crashById.get(s.id)!;
      return { ...s, date: c.date, place: c.place, district: c.district, deaths: c.deaths, injuries: c.injuries, vehicles: c.vehicles, outlet: c.sources[0].outlet, title: c.sources[0].title, url: c.sources[0].url, slug: sections.find((x) => x.crash_ids.includes(c.id))?.slug ?? null };
    }),
  }));
  return (
    <>
      <Drive trips={trips} />
      <section className="wrap pt-16">
        <h2>What is real here</h2>
        <div className="mt-6 grid gap-x-12 gap-y-4 text-lg md:grid-cols-2">
          <p><strong>Real:</strong> the crashes, the dates, the people killed, the kilometre, the districts, the way the road turns and the skyline ahead. The skyline is measured from open height data for every 6 km of road.</p>
          <p><strong>Drawn:</strong> the trees, poles, other cars and stars. Bends are drawn sharper and low hills taller than they are. The car hurries where nothing was reported. Where a report only names a town, the lamps stand at the town.</p>
        </div>
        <p className="mt-5 text-soft">Heights: <a className="underline" href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Terrain Tiles</a> by Mapzen, from SRTM, GMTED2010 and other open sources. Roads: © OpenStreetMap contributors.</p>
      </section>
    </>
  );
}
