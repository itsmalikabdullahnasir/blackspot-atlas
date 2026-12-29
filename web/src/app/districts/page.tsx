import type { Metadata } from "next";
import { DistrictTable } from "@/components/DistrictTable";
import { DISTRICT_2025, PUNJAB_2025, crashes, day, districts, rescueUntil } from "@/lib/data";

export const metadata: Metadata = { title: "Districts", description: "Reported crashes and deaths for every district of Pakistan, beside Rescue 1122's own counts." };

export default function Page() {
  const known = Object.entries(DISTRICT_2025).map(([name, calls]) => {
    const mine = crashes.filter((c) => c.district === name && c.date.startsWith("2025")).length;
    return { name, calls, mine, one: mine ? Math.round(calls / mine) : null };
  });
  return (
    <div className="wrap pt-14">
      <h1 className="!text-[clamp(2.3rem,5vw,4rem)]">Every district, and what the news misses</h1>
      <p className="mt-5 max-w-2xl text-lg text-soft">Our counts come from news reports. Rescue 1122&apos;s come from emergency calls and include small crashes with no injuries, so they are far higher.</p>
      <ul className="mt-10 grid gap-5 md:grid-cols-3">
        {known.map((k) => (
          <li key={k.name} className="gantry p-7">
            <h2 className="!text-3xl">{k.name}</h2>
            <p className="mt-3 text-lg text-[#cfe9dc]">Rescue 1122 went to <strong className="text-white">{k.calls.toLocaleString("en")}</strong> crashes in 2025. We found news of <strong className="text-white">{k.mine}</strong>.</p>
            {k.one && <p className="mt-3 text-xl font-bold text-paint">1 in {k.one.toLocaleString("en")}</p>}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-soft">2025 figures from <a className="underline" href={PUNJAB_2025.url}>The Express Tribune</a>, quoting Rescue 1122.</p>
      <DistrictTable rows={districts} until={day(rescueUntil)} />
    </div>
  );
}
