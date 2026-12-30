import type { Metadata } from "next";
import Link from "next/link";
import { Brake } from "@/components/brake/Brake";
import { DIPPED, FULL, GRIP, LOOK, ROAD_REACTION, SOURCES } from "@/lib/brake";
import { crashes, day } from "@/lib/data";

export const metadata: Metadata = { title: "Can you stop?", description: "Drive a dark road at night. See what stands in it only when your lamps reach it. Find out how fast you can go and still stop." };
/** Reports in this atlas about the things the game puts in the road. */
const SHOWN = ["2026-05-25-b2633a", "2026-11-26-8f02d0", "2026-03-18-d2c7cc", "2025-12-09-6c5665"];

const A = ({ to, children }: { to: string; children: React.ReactNode }) => <a className="underline" href={to}>{children}</a>;

export default function Page() {
  const real = SHOWN.flatMap((id) => crashes.find((c) => c.id === id) ?? []);
  return (
    <>
      <Brake />
      <section className="wrap pt-16" id="numbers">
        <h2>Where the numbers come from</h2>
        <div className="mt-6 grid gap-x-12 gap-y-4 text-lg md:grid-cols-2">
          <ul className="grid content-start gap-3">
            <li><strong>Brakes.</strong> A car slows by about {GRIP.dry} m/s² on a dry road. Wet grip is about 0.7 of dry grip. The average driver takes about {ROAD_REACTION} s to react. <A to={SOURCES.queensland}>Queensland Government</A></li>
            <li><strong>Lamps.</strong> Dipped lamps light {DIPPED} m, full lamps {FULL} m. <A to={SOURCES.manitoba}>Manitoba Public Insurance, driver&apos;s handbook</A></li>
            <li><strong>Loaded truck.</strong> It needs 10 m more than a car to stop from 60 km/h, and almost 30 m more from 100 km/h. We turned that into {GRIP.truck} m/s². <A to={SOURCES.victoria}>Victoria Police</A></li>
            <li><strong>Worn tyres.</strong> With 1 mm of tread, wet stopping distances were over 60% longer. <A to={SOURCES.mira}>MIRA tests, in Tyrepress</A></li>
            <li><strong>Phone.</strong> A text took drivers&apos; eyes off the road for {LOOK} s out of 6. <A to={SOURCES.virginia}>Virginia Tech</A></li>
            <li><strong>Fog.</strong> In December 2026 people could see about 50 m on the roads around Lahore, and nothing at some points. <A to={SOURCES.fog}>The Express Tribune</A></li>
          </ul>
          <div className="grid content-start gap-4">
            <p className="rounded-xl bg-verge p-5"><strong>The sum:</strong> stopping distance = speed × reaction time + speed² ÷ (2 × braking). Go twice as fast and the braking part becomes four times as long.</p>
            <p><strong>Made up for play:</strong> the roads, what stands in them and when, how people and animals move, how fast the fog changes, how quickly the car picks up speed, its top speed, the shop owner and the arrival times. The lamps dip by themselves. Real lamps fade slowly and light dark clothes less far, so a real road is harder.</p>
            <p className="text-soft">This is a game, not driving training.</p>
          </div>
        </div>
      </section>
      {real.length > 0 && <section className="wrap pt-14">
        <h2>It happens on real roads</h2>
        <ul className="mt-6 grid gap-x-12 md:grid-cols-2">
          {real.map((c) => <li key={c.id} className="border-t-2 border-line py-4"><h3>{c.place}{c.road && !c.road.startsWith("~") ? `, ${c.road}` : ""}, {day(c.date)}</h3><p className="mt-1"><a className="underline" href={c.sources[0].url}>{c.sources[0].title}</a>. {c.sources[0].outlet}</p></li>)}
        </ul>
        <p className="mt-4 text-lg"><Link className="font-bold text-sign underline" href="/play">Fix a road</Link> so that fewer people have to stop in time.</p>
      </section>}
    </>
  );
}
