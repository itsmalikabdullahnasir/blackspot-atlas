"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [["/", "Map"], ["/districts", "Districts"], ["/data", "Data"], ["/about", "How it works"]] as const;

export function Menu() {
  const path = usePathname();
  return (
    <header className="dark bg-tar text-chalk">
      <div className="wrap flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3">
        <Link href="/" className="flex min-h-11 items-center gap-3 text-xl font-extrabold tracking-tight">
          <svg viewBox="0 0 40 40" className="size-9" aria-hidden="true"><path d="M20 2 38 20 20 38 2 20Z" fill="#ffc91f" stroke="#1f2226" strokeWidth="2.5" strokeLinejoin="round" /><circle cx="20" cy="20" r="6.5" fill="#1f2226" /></svg>
          <span className="pt-1">BlackSpot Atlas</span>
        </Link>
        <nav className="flex flex-wrap items-center gap-x-5" aria-label="Main">
          {LINKS.map(([href, name]) => (
            <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className="inline-flex min-h-11 items-center border-b-4 border-transparent pt-1 font-semibold hover:border-paint/50 aria-[current]:border-paint">{name}</Link>
          ))}
          <Link href="/report" className="btn btn-paint my-1">Report a place</Link>
        </nav>
      </div>
    </header>
  );
}
