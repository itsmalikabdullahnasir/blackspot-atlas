"use client";
import { useCallback, useEffect, useState } from "react";
import { RoadMap } from "./RoadMap";
import { SignIn, authClient } from "./SignIn";

type Report = { id: string; problem: string; details: string; status: "waiting" | "shown" | "refused" };
const PROBLEMS = ["sharp bend", "no lights", "bad surface", "wrong-side driving", "no crossing", "blind junction", "speeding", "other"];
const STATUS = { waiting: "Waiting for a moderator", shown: "Shown on the map", refused: "Not accepted" };
const NONE: never[] = [];

export function ReportForm() {
  const [state, setState] = useState<"loading" | "out" | "in" | "error">("loading");
  const [mine, setMine] = useState<Report[]>([]);
  const [at, setAt] = useState<[number, number] | null>(null);
  const [message, setMessage] = useState<{ good: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const reply = await fetch("/api/reports").catch(() => null);
    if (reply?.ok) { setMine((await reply.json()).reports); setState("in"); } else setState(reply?.status === 401 ? "out" : "error");
  }, []);
  useEffect(() => { queueMicrotask(load); }, [load]);
  const pick = useCallback((lon: number, lat: number) => { setAt([lon, lat]); setMessage(null); }, []);

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    if (!at) return setMessage({ good: false, text: "Choose the place on the map first." });
    setBusy(true);
    const reply = await fetch("/api/reports", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lon: at[0], lat: at[1], problem: f.get("problem"), details: f.get("details") }) }).catch(() => null);
    setBusy(false);
    if (reply?.ok) { form.reset(); setAt(null); setMessage({ good: true, text: "Report sent. A moderator will check it before it is shown." }); load(); }
    else setMessage({ good: false, text: (await reply?.json().catch(() => null))?.error ?? "No connection. Your report was not sent." });
  }
  function here() {
    navigator.geolocation?.getCurrentPosition((p) => pick(p.coords.longitude, p.coords.latitude), () => setMessage({ good: false, text: "Your phone did not share its location. Choose the place on the map." }));
  }
  if (state === "loading") return <p role="status">Loading…</p>;
  if (state === "error") return <p role="alert">Reports are not available right now. Please try again later.</p>;
  if (state === "out") return <SignIn onDone={load} />;
  return (
    <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
      <div>
        <div className="h-[60vh] min-h-[380px] overflow-hidden rounded-xl"><RoadMap dots={NONE} spots={NONE} onPick={pick} picked={at} label="Choose the dangerous place" /></div>
        <p className="mt-3 text-soft" role="status">{at ? `Chosen: ${at[1].toFixed(4)}, ${at[0].toFixed(4)}` : "Zoom in and tap the place, or use your location."}</p>
      </div>
      <form onSubmit={send} className="grid content-start gap-5">
        <button type="button" className="btn btn-quiet justify-self-start" onClick={here}>Use my location</button>
        <label><span className="label">What is the problem?</span><select className="field" name="problem" required>{PROBLEMS.map((p) => <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>)}</select></label>
        <label><span className="label">Describe it</span><textarea className="field" name="details" rows={5} required minLength={10} maxLength={600} placeholder="No reflectors on the bend after the canal bridge" /></label>
        <p className="text-soft">Leave out names, phone numbers and number plates.</p>
        <button className="btn" disabled={busy}>{busy ? "Sending…" : "Send report"}</button>
        {message && <p role={message.good ? "status" : "alert"} className={`font-semibold ${message.good ? "text-sign" : "text-stop"}`}>{message.text}</p>}
        {!!mine.length && (
          <section className="mt-4"><h2 className="!text-2xl">Your reports</h2>
            <ul className="mt-3 grid gap-4">{mine.map((r) => (
              <li key={r.id} className="rounded-lg bg-verge p-4"><p className="font-bold">{r.problem[0].toUpperCase() + r.problem.slice(1)}</p><p>{r.details}</p>
                <p className="mt-1 text-soft">{STATUS[r.status]}</p>
                <button type="button" className="min-h-11 cursor-pointer underline" onClick={async () => { await fetch(`/api/reports?id=${r.id}`, { method: "DELETE" }).catch(() => null); load(); }}>Remove this report</button></li>
            ))}</ul>
          </section>
        )}
        <button type="button" className="min-h-11 cursor-pointer justify-self-start underline" onClick={async () => { await authClient.signOut().catch(() => null); setState("out"); }}>Sign out</button>
      </form>
    </div>
  );
}
