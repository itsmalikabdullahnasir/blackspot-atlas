"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MAIN } from "@/lib/site";

const LINKS = [["/", "Map"], ["/play", "Play"], ["/drive", "Drive"], ["/brake", "Brake"], ["/districts", "Districts"], ["/data", "Data"], ["/about", "About"]] as const;

export function Menu() {
  const path = usePathname();
  return (
    <header className="dark bg-tar text-chalk">
      <div className="wrap flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3">
        <Link href="/" className="order-1 flex min-h-11 items-center gap-3 text-xl font-extrabold tracking-tight">
          <svg viewBox="0 0 40 40" className="size-9" aria-hidden="true"><path d="M20 2 38 20 20 38 2 20Z" fill="#ffc91f" stroke="#1f2226" strokeWidth="2.5" strokeLinejoin="round" /><circle cx="20" cy="20" r="6.5" fill="#1f2226" /></svg>
          <span className="pt-1">BlackSpot Atlas</span>
        </Link>
        <nav className="order-3 flex flex-wrap items-center gap-x-4 max-sm:w-full max-sm:justify-between max-sm:gap-x-2 max-sm:text-[15px] sm:order-2 sm:ml-auto sm:gap-x-5" aria-label="Main">
          {LINKS.map(([href, name]) => (
            <Link key={href} href={href} aria-current={path === href || (href !== "/" && path.startsWith(`${href}/`)) ? "page" : undefined} className="inline-flex min-h-11 items-center border-b-4 border-transparent pt-1 font-semibold hover:border-paint/50 aria-[current]:border-paint">{name}</Link>
          ))}
          </nav>
        <Link href={`${MAIN}/report`} className="btn btn-paint order-2 my-1 max-sm:!px-4 sm:order-3"><span>Report<span className="max-sm:hidden"> a place</span></span></Link>
      </div>
    </header>
  );
}
