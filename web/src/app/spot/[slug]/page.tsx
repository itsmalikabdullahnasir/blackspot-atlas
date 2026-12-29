import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RoadMap } from "@/components/RoadMap";
import { Still } from "@/components/play/Preview";
import { count, crashById, day, sections, type Crash } from "@/lib/data";
import { fixesFor } from "@/lib/fixes";
import { LEVELS } from "@/lib/play/levels";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => sections.map((s) => ({ slug: s.slug }));
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const s = sections.find((x) => x.slug === slug);
  return s ? { title: `${s.place}${s.road ? `, ${s.road}` : ""}`, description: `${count(s.crashes, "reported crash", "reported crashes")} and ${s.deaths} deaths near ${s.place}, ${s.district}.` } : {};
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const s = sections.find((x) => x.slug === slug);
  if (!s) notFound();
  const rows = s.crash_ids.map((id) => crashById.get(id)).filter((c): c is Crash => !!c);
  const fixes = fixesFor(rows);
  const game = LEVELS.find((l) => l.slug === s.slug);
  return (
    <>
      <section className="dark bg-tar text-chalk">
        <div className="grid lg:grid-cols-2">
          <div className="px-5 py-12 lg:py-16 lg:pl-[max(1.25rem,calc((100vw-1200px)/2))] lg:pr-12">
            <Link href="/#worst" className="inline-flex min-h-11 items-center font-semibold underline">All the worst stretches</Link>
            <div className="gantry mt-3 p-7 md:p-9">
              <p className="text-2xl font-black text-paint">{s.road ?? "Local road"}</p>
              <h1 className="mt-1 !text-[clamp(2.2rem,4.4vw,3.6rem)]">{s.place}</h1>
              <p className="mt-3 text-xl text-[#cfe9dc]">{s.district}, {s.province}</p>
            </div>
            <dl className="mt-9 grid grid-cols-3 gap-4">
              {[["Killed", s.deaths], ["Hurt", s.injuries], ["Crashes", s.crashes]].map(([k, v]) => (
                <div key={k} className="flex flex-col-reverse"><dt className="text-[#d5d8dc]">{k}</dt><dd className="text-5xl font-black leading-none">{v}</dd></div>
              ))}
            </dl>
            <p className="mt-7 max-w-lg text-[#d5d8dc]">Number {s.rank} on the list. {s.crashes < 2 && "Only one crash was reported here, so it is not counted as a black spot. "}The place is where the news said it was, so it can be off by a kilometre or two. <a className="underline" href={`https://www.openstreetmap.org/?mlat=${s.lat}&mlon=${s.lon}#map=14/${s.lat}/${s.lon}`}>Open on OpenStreetMap</a></p>
          </div>
          <div className="h-[60vh] min-h-[380px] lg:h-auto">
            <RoadMap label={`Map of crashes near ${s.place}`} centre={[s.lon, s.lat]} zoom={11.5} spots={[]} dots={rows.map((c) => ({ lon: c.lon, lat: c.lat, deaths: c.deaths, title: c.place, text: `${day(c.date)}: ${c.deaths} killed, ${c.injuries} hurt` }))} />
          </div>
        </div>
        <div className="lane" />
      </section>

      <div className="wrap grid gap-14 pt-16 lg:grid-cols-[1.15fr_1fr]">
        <section>
          <h2>What happened here</h2>
          <ol className="mt-7 grid gap-7">
            {rows.map((c) => (
              <li key={c.id} className="border-l-[6px] border-paint pl-5">
                <h3>{day(c.date)}</h3>
                <p className="mt-1.5">{c.deaths ? `${count(c.deaths, "person", "people")} killed` : "No deaths reported"}{c.injuries ? `, ${c.injuries} hurt` : ""}. {c.vehicles.length ? `Involved: ${c.vehicles.join(", ")}. ` : ""}{c.cause ? `The report mentions ${c.cause === "ravine" ? "a fall into a ravine" : c.cause}.` : ""}</p>
                <ul className="mt-1.5">{c.sources.map((x) => <li key={x.url}><a className="underline" href={x.url}>{x.title}</a> <span className="text-soft">({x.outlet})</span></li>)}</ul>
              </li>
            ))}
          </ol>
        </section>
        <section>
          <h2>What could fix it</h2>
          <p className="mt-4 text-soft">Chosen by simple rules from the crash reports, not by an engineer who visited. A road authority should inspect the place first.</p>
          <ul className="mt-6 grid gap-5">
            {fixes.map((f) => (
              <li key={f.name} className="rounded-xl bg-verge p-5">
                <h3><a className="underline" href={f.url}>{f.name}</a></h3>
                <p className="mt-1">{f.why}</p>
                <p className="mt-1 font-bold text-sign">{f.effect}</p>
              </li>
            ))}
          </ul>
          {game && (
            <Link href={`/play/${game.id}`} className="dark group mt-5 block overflow-hidden rounded-xl bg-tar text-chalk">
              <span className="block h-44"><Still id={game.id} at={18} /></span>
              <span className="lane block" />
              <span className="flex items-center justify-between gap-4 p-5"><span><span className="block text-xl font-extrabold">Try fixing a road like this</span><span className="text-[#c9ccd0]">{game.title}, a short game</span></span><span className="btn btn-paint">Play</span></span>
            </Link>
          )}
          <p className="mt-5 text-soft">Effects are the ranges published in the <a className="underline" href="https://toolkit.irap.org/">iRAP Road Safety Toolkit</a>. On speed, the World Health Organization says every 1% rise in average speed raises the risk of a fatal crash by 4% (<a className="underline" href="https://www.who.int/news-room/fact-sheets/detail/road-traffic-injuries">WHO</a>).</p>
        </section>
      </div>
    </>
  );
}
