import Link from "next/link";
import { Explorer } from "@/components/Explorer";
import { LiveRoad } from "@/components/play/Preview";
import { LEVELS } from "@/lib/play/levels";
import { BASE } from "@/lib/site";
import { PUNJAB_2025, blackSpots, count, coverage, crashes, day, firstDay, lastDay, total } from "@/lib/data";

function Arrow() {
  return <svg viewBox="0 0 24 24" className="size-7 shrink-0 md:size-9" aria-hidden="true"><path d="M12 21V5M5 12l7-7 7 7" fill="none" stroke="currentColor" strokeWidth="3.6" /></svg>;
}

const SHOWN = LEVELS[0];
const SHOWN_PLAN = { r2: "raised", r3: "island", p1: "zone", p2: "fence" } as const;

export default function Page() {
  const worst = blackSpots.slice(0, 3);
  const rows = crashes.map((c) => ({
    id: c.id, lon: c.lon, lat: c.lat, deaths: c.deaths, injuries: c.injuries, date: c.date, province: c.province, road: c.road, vehicles: c.vehicles, rough: c.precision !== "spot",
    title: `${c.place}${c.road ? `, ${c.road}` : ""}`,
    text: `${day(c.date)}: ${c.deaths ? `${c.deaths} killed` : "no deaths reported"}${c.injuries ? `, ${c.injuries} hurt` : ""}`,
  }));
  const spots = blackSpots.map((s) => ({ lon: s.lon, lat: s.lat, slug: s.slug, crashes: s.crashes, ids: s.crash_ids, province: s.province, road: s.road, title: `${s.place}${s.road ? `, ${s.road}` : ""}`, text: `${count(s.crashes, "crash", "crashes")}, ${s.deaths} killed` }));
  return (
    <>
      <section className="dark overflow-hidden bg-tar text-chalk">
        <div className="wrap grid gap-10 pb-12 pt-12 lg:grid-cols-[1.05fr_1fr] lg:items-center">
          <div>
            <h1>Where Pakistan&apos;s roads keep killing</h1>
            <p className="mt-6 max-w-xl text-xl text-[#d5d8dc]">
              The news reported {crashes.length.toLocaleString("en")} crashes and {total(crashes).toLocaleString("en")} deaths from {day(firstDay)} to {day(lastDay)}. In {blackSpots.length} places, crashes happened again.
            </p>
            <div className="mt-8 flex flex-wrap gap-3"><a className="btn btn-paint" href="#map">Open the map</a><Link className="btn btn-quiet hover:!bg-white/10" href="/play">Fix a road yourself</Link></div>
          </div>
          <div className="relative pb-16">
            <div className="absolute bottom-0 left-[14%] top-1/2 w-3.5 bg-[#8d9299]" /><div className="absolute bottom-0 right-[14%] top-1/2 w-3.5 bg-[#8d9299]" />
            <ol className="gantry grid gap-1 p-6 md:p-8">
              {worst.map((s) => (
                <li key={s.id}>
                  <Link href={`/spot/${s.slug}`} className="flex items-center gap-4 rounded-lg px-2 py-2.5 hover:bg-sign-2">
                    <Arrow />
                    <span className="min-w-0 flex-1"><span className="block text-2xl font-bold leading-tight md:text-[2rem]">{s.place}</span><span className="text-lg text-[#cfe9dc]">{s.road ?? s.district}</span></span>
                    <span className="text-right"><span className="block text-3xl font-black leading-none md:text-[2.6rem]">{s.deaths}</span><span className="text-[#cfe9dc]">killed</span></span>
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </div>
        <div className="lane" />
      </section>

      <Explorer rows={rows} spots={spots} />

      <section className="dark bg-tar text-chalk">
        <div className="lane" />
        <div className="wrap flex flex-wrap items-end justify-between gap-x-10 gap-y-5 pb-8 pt-14">
          <div>
            <h2>Can you fix this road?</h2>
            <p className="mt-4 max-w-xl text-lg text-[#d5d8dc]">Five roads, a little money, and the same traffic twice. Find where people nearly get hurt, then put a crossing, a barrier or a U-turn lane where it helps most.</p>
          </div>
          <Link href="/play" className="btn btn-paint !min-h-14 !px-7 !text-lg"><svg viewBox="0 0 20 20" className="size-5 -translate-y-px" aria-hidden="true"><path d="M4 2v16l14-8z" fill="currentColor" /></svg>Play</Link>
        </div>
        <div className="h-[300px] bg-tar-2 md:h-[360px]"><LiveRoad id={SHOWN.id} plan={SHOWN_PLAN} /></div>
        <div className="lane" />
      </section>

      <section className="dark bg-tar text-chalk">
        <Link href="/drive" className="group relative block overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${BASE}/drive.jpg`} alt="A road at night with lit lamps along the verge" width={1440} height={646} loading="lazy" className="h-[460px] w-full object-cover object-[22%_50%] md:h-[600px]" />
          <span className="absolute inset-0 bg-gradient-to-t from-tar via-tar/10 to-transparent" />
          <span className="wrap absolute inset-x-0 bottom-10 block">
            <span className="block text-[clamp(2.1rem,5vw,4.2rem)] font-extrabold leading-none tracking-tight">One lamp for each person killed</span>
            <span className="mt-4 block max-w-xl text-lg text-[#d5d8dc]">Drive the N-5 from Karachi to Peshawar in one night. The bends and the skyline are the real ones.</span>
            <span className="btn btn-paint mt-6 !min-h-14 !px-7 !text-lg">Start the night drive</span>
          </span>
        </Link>
      </section>

      <section id="worst" className="wrap scroll-mt-6 pt-20">
        <h2>The {Math.min(20, blackSpots.length)} worst stretches</h2>
        <p className="mt-4 max-w-2xl text-lg text-soft">Each stone marks one kilometre of road where at least two crashes were reported within 3 km. They are ranked by how often crashes happened and how many people died.</p>
        <ol className="mt-10 grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 lg:grid-cols-5">
          {blackSpots.slice(0, 20).map((s) => (
            <li key={s.id} className="grid">
              <Link href={`/spot/${s.slug}`} className="stone">
                <span>{s.road && s.road.length < 9 ? s.road : <span className="text-base leading-tight">{s.road ?? "Local road"}</span>}</span>
                <span className="grid content-start gap-1 px-4 pb-5 pt-4 text-center">
                  <span className="text-lg font-extrabold leading-tight">{s.rank}. {s.place}</span>
                  <span className="text-soft">{s.district}</span>
                  <span className="mt-2 text-[2.6rem] font-black leading-none text-stop">{s.deaths}</span>
                  <span>killed in {count(s.crashes, "crash", "crashes")}</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <section className="dark mt-24 bg-tar text-chalk">
        <div className="lane" />
        <Link href="/brake" className="group block pb-12">
          <span className="relative block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${BASE}/brake.jpg`} alt="A stopped truck without lights, seen in the headlamps from a truck driver's seat" width={1440} height={680} loading="lazy" className="h-[330px] w-full object-cover object-[27%_0%] md:h-[560px]" />
            <span className="absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-tar to-transparent" />
          </span>
          <span className="wrap flex flex-wrap items-end justify-between gap-x-10 gap-y-6 pt-4">
            <span className="block">
              <span className="block text-[clamp(2.1rem,5vw,4.2rem)] font-extrabold leading-none tracking-tight">Can you stop?</span>
              <span className="mt-4 block max-w-xl text-lg text-[#d5d8dc]">Now you drive. Something stands in the dark, and your lamps find it late. Measure your reaction time, and find the fastest speed that still lets you stop.</span>
            </span>
            <span className="btn btn-paint !min-h-14 !px-7 !text-lg">Take the wheel</span>
          </span>
        </Link>
      </section>

      <section className="wrap pt-24">
        <div className="grid gap-10 md:grid-cols-2 md:items-center">
          <div>
            <h2>Most deaths never reach this map</h2>
            <p className="mt-5 text-lg">In 2025, Rescue 1122 counted <strong>{PUNJAB_2025.deaths.toLocaleString("en")}</strong> road deaths in Punjab (<a className="underline" href={PUNJAB_2025.url}>The Express Tribune</a>). The reports we could read and place hold <strong>{coverage.deaths.toLocaleString("en")}</strong> of them, or {coverage.share.toFixed(0)}%.</p>
            <p className="mt-4 text-lg">Newspapers favour big crashes, highways and big cities. An empty road here is not a safe road. It may only be a road nobody wrote about.</p>
          </div>
          <div className="rounded-xl bg-tar p-6 text-chalk" role="img" aria-label={`${coverage.share.toFixed(0)} percent of Punjab's 2025 road deaths are on this map`}>
            <div className="grid grid-cols-10 gap-1.5">
              {Array.from({ length: 100 }, (_, i) => <i key={i} className={`aspect-square rounded-full ${i < Math.round(coverage.share) ? "bg-paint" : "bg-[#565b62]"}`} />)}
            </div>
            <p className="mt-4 text-[#d5d8dc]">Each dot is 1% of Punjab&apos;s road deaths in 2025. Yellow ones are on this map.</p>
          </div>
        </div>
      </section>
    </>
  );
}
