import type { Metadata } from "next";
import accuracyRows from "@/generated/accuracy.json";
import { count, crashes } from "@/lib/data";

export const metadata: Metadata = { title: "How it works", description: "Where the crash data comes from, how accurate it is, and what it cannot tell you." };
type Accuracy = { articles: number; by: string; fields: { name: string; precision: number; recall: number; n: number }[] };

export default function Page() {
  const accuracy = accuracyRows as Accuracy | null;
  const n = (p: string) => crashes.filter((c) => c.precision === p).length;
  const steps = [
    ["Read the news", "A program reads road crash stories from The Nation and The Express Tribune, one page a second. Both sites allow it. Dawn asks automated readers to stay out, so we do."],
    ["Pull out the facts", "Plain rules find the date, deaths, injuries, vehicles, road and place. No paid AI service is used."],
    ["Find the place", `Names are matched to OpenStreetMap. ${n("spot")} crashes have a named village, junction or landmark. The other ${n("town") + n("district")} only name a town or district, so they appear faint and never count toward a black spot.`],
    ["Join repeats", "Two stories about one crash become one record, with both links."],
    ["Score the road", "Each crash is snapped to the nearest main road. A deadly crash counts 3 points, an injury crash 1, and every second extra death adds 1, up to 8. Crashes up to 3 km away on the same road count for less."],
  ];
  return (
    <div className="wrap pt-14">
      <h1 className="!text-[clamp(2.3rem,5vw,4rem)]">From headline to road sign</h1>
      <ol className="mt-12 grid max-w-3xl gap-9">
        {steps.map(([title, text], i) => (
          <li key={title} className="grid grid-cols-[4.5rem_1fr] gap-5">
            <span className="grid h-24 place-items-center rounded-t-full rounded-b bg-gradient-to-b from-paint from-45% to-white to-45% pt-1 text-2xl font-black shadow-[0_0_0_1.5px_#cfcbbd]" aria-hidden="true">{i + 1}</span>
            <div><h2 className="!text-2xl">{title}</h2><p className="mt-2 text-lg text-soft">{text}</p></div>
          </li>
        ))}
      </ol>
      {accuracy && (
        <section className="mt-20 max-w-3xl">
          <h2>How accurate is it?</h2>
          <p className="mt-4 text-lg">{accuracy.by}</p>
          <table className="mt-6 w-full text-left tabular-nums">
            <thead><tr className="border-b-4 border-paint"><th className="py-2">Fact</th><th>Right when given</th><th>Found when present</th><th>Checked</th></tr></thead>
            <tbody>{accuracy.fields.map((f) => <tr key={f.name} className="border-b border-line"><th className="py-2.5 font-bold">{f.name}</th><td>{Math.round(100 * f.precision)}%</td><td>{Math.round(100 * f.recall)}%</td><td>{f.n}</td></tr>)}</tbody>
          </table>
        </section>
      )}
      <section className="mt-20 max-w-3xl">
        <h2>What it cannot tell you</h2>
        <ul className="mt-6 grid gap-4 text-lg">
          <li><b>It misses most crashes.</b> Newspapers report big crashes and big cities. Quiet districts look safer than they are.</li>
          <li><b>Places are rough.</b> “Near a village” can mean several kilometres. Check the source before you act on one point.</li>
          <li><b>It does not count traffic.</b> A busy motorway can have more crashes and still be safer for each driver.</li>
          <li><b>First reports change.</b> Someone hurt may die later, and we may not see that story.</li>
          <li><b>It is small.</b> {count(crashes.length, "crash", "crashes")} is enough to ask questions, not to prove that a road is the worst in the country.</li>
        </ul>
      </section>
    </div>
  );
}
