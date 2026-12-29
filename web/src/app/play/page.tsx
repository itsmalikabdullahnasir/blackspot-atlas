import type { Metadata } from "next";
import { Roads } from "@/components/play/Roads";
import { FixIcon } from "@/components/play/FixIcon";
import { LEVELS } from "@/lib/play/levels";
import { realPlace } from "@/lib/play/real";
import { FIXES, type FixId } from "@/lib/play/rules";

export const metadata: Metadata = { title: "Fix this road", description: "Five dangerous roads, a little money, and the same traffic twice. Find what goes wrong and fix it." };
const COST = ["", "Low", "Low to medium", "Medium", "Medium to high"];

export default function Page() {
  const places = Object.fromEntries(LEVELS.map((l) => { const r = realPlace(l); return [l.id, r ? `${r.road === "Local road" ? "" : `${r.road}, `}${r.place}` : ""]; }));
  return (
    <>
      <section className="dark bg-tar pb-14 pt-10 text-chalk">
        <div className="wrap">
          <h1>Fix this road</h1>
          <p className="mt-5 max-w-2xl text-xl text-[#d5d8dc]">You are the road engineer. Watch the traffic, find where people nearly get hurt, and spend a little money well. Then the same traffic comes back.</p>
          <div className="mt-10"><Roads places={places} /></div>
        </div>
      </section>
      <div className="lane" />
      <section className="wrap pt-16">
        <h2>How the game counts</h2>
        <div className="mt-6 grid gap-x-12 gap-y-4 text-lg md:grid-cols-2">
          <p><strong>From published studies:</strong> how much each fix helps. We use the middle of the range below. Costs follow the bands in the iRAP toolkit, where 1 block is low and 4 is medium to high. iRAP gives no price for cameras, so 4 is our guess.</p>
          <p><strong>Simplified for play:</strong> the drawings, the number of near misses, how far a fix reaches, which dangers it helps, and how two fixes add up. The studies count people hurt. The game counts near misses. A real road needs an engineer who visits it.</p>
        </div>
        <ul className="mt-9 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
          {(Object.keys(FIXES) as FixId[]).map((id) => { const f = FIXES[id]; return (
            <li key={id} className="flex gap-4 border-t-2 border-line py-4">
              <FixIcon id={id} className="size-14" />
              <div className="leading-snug"><h3>{f.name}</h3><p className="mt-1">{f.what}</p><p className="mt-1"><a className="font-bold text-sign underline" href={f.url}>{f.range[0] === f.range[1] ? `${f.range[0]}% or more` : `${f.range[0]} to ${f.range[1]}%`}</a> fewer {id === "camera" ? "fatal and serious crashes" : "casualties"}. <span className="text-soft">{id === "camera" ? "Cost: our guess" : `Cost: ${COST[f.cost].toLowerCase()}`}</span></p></div>
            </li>); })}
        </ul>
        <p className="mt-6 text-soft">Sources: <a className="underline" href="https://toolkit.irap.org/safer-road-treatments/">iRAP Road Safety Toolkit</a>, and for cameras a <a className="underline" href={FIXES.camera.url}>Cochrane review</a>. Your results stay on this device.</p>
      </section>
    </>
  );
}
