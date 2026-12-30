import { NAMES, kmh, picture, type Event, type Kind, type Stretch, type Trace } from "@/lib/brake";

const whole = (v: number) => Math.round(kmh(v));
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const m = (v: number) => `${Math.round(v)} m`;

/** What stood in the road, from the side. */
function Shape({ kind }: { kind: Kind }) {
  const p = { fill: "#fbfaf6" }, d = { fill: "#1f2226" };
  if (kind === "person") return <svg viewBox="0 0 24 44" className="h-11" aria-hidden="true"><circle cx="12" cy="6" r="5" {...p} /><path d="M7 13h10l3 17H4zM7 30l-3 14h4l4-12 4 12h4l-3-14z" {...p} /></svg>;
  if (kind === "animal") return <svg viewBox="0 0 64 40" className="h-9" aria-hidden="true"><path d="M8 10q22-6 38 0l6-5q8 0 9 8l-3 5-9 1q-1 6-5 6l1 15h-5l-2-13H22l-2 13h-5l1-14Q8 24 8 10z" {...p} /><path d="M50 7q2-7 10-6" fill="none" stroke="#fbfaf6" strokeWidth="2.5" /></svg>;
  if (kind === "rickshaw") return <svg viewBox="0 0 50 40" className="h-9" aria-hidden="true"><path d="M8 24 14 5h24q8 0 8 10v18H4v-6z" {...p} /><path d="M17 9h10v11H13z" {...d} /><circle cx="11" cy="34" r="6" {...p} stroke="#1f2226" strokeWidth="2" /><circle cx="39" cy="34" r="6" {...p} stroke="#1f2226" strokeWidth="2" /></svg>;
  if (kind === "uturn") return <svg viewBox="0 0 30 34" className="h-8" aria-hidden="true"><path d="M7 4h16l4 11v15H3V15z" {...p} /><path d="M9 7h12l2 7H7z" {...d} /><path d="M5 19h5v4H5zM20 19h5v4h-5z" fill="#c4161c" /></svg>;
  if (kind === "trolley") return <svg viewBox="0 0 92 46" className="h-11" aria-hidden="true"><path d="M2 8q24-10 46 0v18H2z" fill="#b0a468" /><path d="M2 24h48v7H2z" {...p} /><path d="M54 30V20h6V8h14v11h12v12z" {...p} /><path d="M63 11h8v8h-8z" {...d} /><circle cx="18" cy="36" r="8" {...p} stroke="#1f2226" strokeWidth="2" /><circle cx="64" cy="33" r="11" {...p} stroke="#1f2226" strokeWidth="2" /><circle cx="84" cy="37" r="7" {...p} stroke="#1f2226" strokeWidth="2" /></svg>;
  return <svg viewBox="0 0 92 48" className="h-11" aria-hidden="true"><path d="M2 8h60v28H2z" {...p} /><path d="M2 15h60v5H2z" fill="#c4161c" /><path d="M65 12h14l9 12v12H65z" {...p} /><path d="M70 16h8l5 8H70z" {...d} /><circle cx="16" cy="38" r="8" {...p} stroke="#1f2226" strokeWidth="2" /><circle cx="34" cy="38" r="8" {...p} stroke="#1f2226" strokeWidth="2" /><circle cx="76" cy="38" r="8" {...p} stroke="#1f2226" strokeWidth="2" /></svg>;
}
function Mine({ truck, ghost }: { truck: boolean; ghost?: boolean }) {
  const look = ghost ? { fill: "none", stroke: "#c9ccd0", strokeWidth: 2, strokeDasharray: "4 3" } : { fill: "#ffc91f" };
  return truck
    ? <svg viewBox="0 0 70 38" className="h-9" aria-hidden="true"><path d="M2 4h46v26H2zM51 9h10l7 10v11H51z" {...look} />{!ghost && [13, 27, 58].map((x) => <circle key={x} cx={x} cy="31" r="6" fill="#ffc91f" stroke="#1f2226" strokeWidth="2" />)}</svg>
    : <svg viewBox="0 0 56 26" className="h-[26px]" aria-hidden="true"><path d="M2 20v-8l10-2 7-8h16l9 9 10 2v7z" {...look} />{!ghost && [14, 42].map((x) => <circle key={x} cx={x} cy="20" r="5" fill="#ffc91f" stroke="#1f2226" strokeWidth="2" />)}</svg>;
}

function Row({ title, says, good, t, thing, light, far, kind, truck }: { title: string; says: string; good: boolean; t: Trace; thing: number; light: number; far: number; kind: Kind; truck: boolean }) {
  const back = far * 0.17, at = (v: number) => `${(100 * (v + back)) / (far + back)}%`, wide = (v: number) => `${(100 * v) / (far + back)}%`;
  const over = t.left > 0, end = over ? thing : t.stop, foot = Math.min(t.foot, end);
  // Two short numbers would sit on top of each other.
  const tight = end / 2 < far * 0.14;
  return (
    <div>
      <p className="flex flex-wrap items-baseline justify-between gap-x-4 leading-tight"><b className="text-lg">{title}</b><span className={`font-bold ${good ? "text-[#8fdcb8]" : "text-[#ff9d95]"}`}>{says}</span></p>
      <div className="relative mt-1 h-[4.6rem] overflow-hidden" aria-hidden="true">
        <i className="absolute bottom-[1.55rem] h-9 bg-gradient-to-r from-paint/45 to-paint/10" style={{ left: at(0), width: wide(Math.min(light, far)), clipPath: "polygon(0 55%, 100% 0, 100% 100%, 0 100%)" }} />
        <i className="absolute inset-x-0 bottom-[1.1rem] h-[0.45rem] bg-[#565b62]" />
        <i className="bs-grow absolute bottom-[1.1rem] h-[0.45rem] bg-paint" style={{ left: at(0), width: wide(foot) }} />
        <i className="bs-grow absolute bottom-[1.1rem] h-[0.45rem] bg-[#ff5a4d] [animation-delay:.45s]" style={{ left: at(foot), width: wide(end - foot) }} />
        {over && <i className="absolute bottom-[1.1rem] h-[0.45rem] bg-[repeating-linear-gradient(90deg,#ff5a4d_0_5px,transparent_5px_10px)]" style={{ left: at(thing), width: wide(Math.min(far, t.stop) - thing) }} />}
        <span className="absolute bottom-[1.4rem] -translate-x-full" style={{ left: at(0) }}><Mine truck={truck} ghost /></span>
        <span className="bs-roll absolute bottom-[1.4rem] -translate-x-full" style={{ left: at(end), "--from": at(0) } as React.CSSProperties}><Mine truck={truck} /></span>
        <span className="absolute bottom-[1.4rem]" style={{ left: at(thing) }}><Shape kind={kind} /></span>
        {tight ? <span className="absolute bottom-0 whitespace-nowrap text-sm font-bold leading-none" style={{ left: at(0) }}><span className="text-paint">{Math.round(foot)}</span> + <span className="text-[#ff9d95]">{m(end - foot)}</span></span>
          : <span className="absolute bottom-0 -translate-x-1/2 text-sm font-bold leading-none text-paint" style={{ left: at(foot / 2) }}>{foot >= 1 ? m(foot) : ""}</span>}
        {!tight && end - foot >= 1 && <span className="absolute bottom-0 -translate-x-1/2 text-sm font-bold leading-none text-[#ff9d95]" style={{ left: at((foot + end) / 2) }}>{m(end - foot)}</span>}
      </div>
    </div>
  );
}

/** One meeting on the road, drawn from the side, next to the same one at 20 km/h less. */
export function SideView({ event, stretch, usual }: { event: Event; stretch: Stretch; usual: number }) {
  const p = picture(event, stretch.grip, usual), hit = event.end === "hit", truck = !!stretch.truck;
  const far = Math.min(230, Math.max(p.thing * (event.kind === "truck" || event.kind === "trolley" ? 1.42 : 1.22) + 5, p.you.stop + 6, p.slower.stop + 6, 34));
  const seen = whole(event.seenV), slow = whole(p.slower.v), room = p.thing - p.you.stop;
  const ends = (t: Trace, real: boolean) => (t.left > 0 ? `still ${Math.max(1, whole(t.left))} km/h` : `${real ? "stopped" : "stops"}, ${m(Math.max(0, p.thing - t.stop))} left`);
  return (
    <div>
      <p className="text-lg leading-snug">
        {cap(NAMES[event.kind])} came into the light {m(event.gap)} ahead. {event.phone && "The phone was in your hand. "}
        {p.never && <b>You did not brake. </b>}
        {hit ? <>At {seen} km/h you needed {m(p.you.stop)}{p.never && ` with a reaction of ${p.reaction.toFixed(1)} s`}. {kmh(p.enough) < seen ? <b>At {Math.floor(kmh(p.enough))} km/h or less you would have stopped.</b> : <b>{p.never ? "There was room to stop." : "There was room to stop, but the brake came too late."}</b>}</>
          : event.end === "stopped" ? <>You stopped with <b>{m(Math.max(0, room))}</b> to spare.</>
          : <>{event.endV < 1 ? "You stopped next to it, in the other lane." : <>{event.steered ? "You steered round it" : event.brakeS === null ? "You went past it" : "You slowed down and went past it"} at {whole(event.endV)} km/h.</>} The picture shows what a full stop would have looked like.</>}
      </p>
      <div className="mt-3 grid gap-3 rounded-xl bg-[#1a1c20] px-4 pb-2 pt-3">
        <Row title={`You, ${seen} km/h`} says={hit ? `still ${Math.max(1, whole(event.endV))} km/h` : ends(p.you, p.real)} good={!hit && p.you.left <= 0} t={p.never ? { ...p.you, foot: p.thing } : p.you} thing={p.thing} light={p.light} far={far} kind={event.kind} truck={truck} />
        {slow > 8 && <Row title={`At ${slow} km/h, 20 less`} says={ends(p.slower, false)} good={p.slower.left <= 0} t={p.slower} thing={p.thing} light={p.light} far={far} kind={event.kind} truck={truck} />}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-0.5 leading-snug text-[#d5d8dc]">
        <li><i className="mr-2 inline-block h-2.5 w-5 bg-paint" />{p.never ? "Not braking" : `Before you braked${p.reaction ? `, ${p.reaction.toFixed(2)} s` : ""}`}</li>
        <li><i className="mr-2 inline-block h-2.5 w-5 bg-[#ff5a4d]" />Braking</li>
        <li><i className="mr-2 inline-block h-2.5 w-5 bg-gradient-to-r from-paint/60 to-paint/20" />Your light</li>
      </ul>
    </div>
  );
}
