import type { Metadata } from "next";
import { crashes, sections } from "@/lib/data";
import { MAIN } from "@/lib/site";

export const metadata: Metadata = { title: "Data and API", description: "Download every crash as CSV or GeoJSON, or call the free API." };
const Code = ({ children }: { children: React.ReactNode }) => <code className="block overflow-x-auto whitespace-nowrap rounded-lg bg-tar px-4 pb-2.5 pt-3 text-[.95rem] text-chalk">{children}</code>;

export default function Page() {
  const files = [["All crashes", `${crashes.length} rows`, "crashes"], ["Scored road sections", `${sections.length} rows`, "sections"]] as const;
  return (
    <div className="wrap pt-14">
      <h1 className="!text-[clamp(2.3rem,5vw,4rem)]">Take the data</h1>
      <p className="mt-5 max-w-2xl text-lg text-soft">Free to use, with credit to BlackSpot Atlas and OpenStreetMap. Every crash links to its news report.</p>
      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {files.map(([name, size, set]) => (
          <section key={set} className="rounded-xl bg-verge p-7">
            <h2 className="!text-3xl">{name}</h2>
            <p className="mt-2 text-soft">{size}</p>
            <div className="mt-6 flex flex-wrap gap-3"><a className="btn" href={`${MAIN}/api/v1/${set}?format=csv`}>CSV</a><a className="btn" href={`${MAIN}/api/v1/${set}?format=geojson`}>GeoJSON</a><a className="btn btn-quiet" href={`${MAIN}/api/v1/${set}`}>JSON</a></div>
          </section>
        ))}
      </div>
      <section className="mt-16 max-w-3xl">
        <h2>API</h2>
        <p className="mt-4">No key needed. Filter crashes by <b>province</b>, <b>district</b>, <b>road</b>, <b>vehicle</b>, <b>from</b> and <b>to</b> (dates), and <b>min_deaths</b>. Sections take province, district and road.</p>
        <div className="mt-5 grid gap-3">
          <Code>/api/v1/crashes?road=N-5&amp;from=2026-01-01&amp;min_deaths=1</Code>
          <Code>/api/v1/sections?province=Sindh&amp;format=geojson</Code>
        </div>
      </section>
      <section className="mt-16 max-w-3xl">
        <h2>Columns to know</h2>
        <dl className="mt-5 grid gap-4">
          {[["precision", "“spot” means the report named a village, junction or landmark. “town” and “district” mean the point is only the middle of that area."], ["several", "The report covers more than one crash, so its numbers may be added together."], ["score", "Higher means more crashes and deaths within 3 km along the same road."]].map(([k, v]) => <div key={k}><dt className="font-extrabold">{k}</dt><dd className="text-soft">{v}</dd></div>)}
        </dl>
      </section>
    </div>
  );
}
