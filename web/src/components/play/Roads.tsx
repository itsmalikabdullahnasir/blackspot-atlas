"use client";
import Link from "next/link";
import { LEVELS } from "@/lib/play/levels";
import type { Scene } from "@/lib/play/rules";
import { useProgress } from "@/lib/play/store";
import { Diamonds } from "./Diamonds";
import { Still } from "./Preview";

export function Roads({ places }: { places: Partial<Record<Scene, string>> }) {
  const progress = useProgress();
  const done = LEVELS.filter((l) => progress[l.id]);
  const before = done.reduce((a, l) => a + progress[l.id]!.total, 0);
  const after = done.reduce((a, l) => a + progress[l.id]!.left, 0);
  return (
    <>
      <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-6">
        {LEVELS.map((l, i) => {
          const best = progress[l.id];
          return (
            <li key={l.id} className={i < 2 ? "lg:col-span-3" : "lg:col-span-2"}>
              <Link href={`/play/${l.id}`} className="group block overflow-hidden rounded-2xl bg-sign shadow-[inset_0_0_0_5px_var(--color-sign)]">
                <div className={`overflow-hidden bg-tar-2 ${i < 2 ? "h-60 md:h-72" : "h-52"}`}><Still id={l.id} at={[20, 21, 24, 23, 25][i]} /></div>
                <div className="flex items-start gap-4 px-5 pb-4 pt-4 group-hover:bg-sign-2">
                  <span className="text-5xl font-black leading-[.95] text-paint">{i + 1}</span>
                  <span className="min-w-0 flex-1"><span className="block text-2xl font-extrabold leading-tight">{l.title}</span><span className="text-[#cfe9dc]">{places[l.id] ?? ""}</span></span>
                  {best && <span className="text-right"><Diamonds n={best.marks} className="size-6" /><span className="block text-sm text-[#cfe9dc]">{best.total} → {best.left}</span></span>}
                </div>
              </Link>
            </li>
          );
        })}
      </ol>
      <p className="mt-6 min-h-[1.6em] text-lg" role="status">{done.length > 0 && <>You have worked on {done.length} of 5 roads. Near misses went from <strong>{before}</strong> to <strong className="text-paint">{after}</strong>.</>}</p>
    </>
  );
}
