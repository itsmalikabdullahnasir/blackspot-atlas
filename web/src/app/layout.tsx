import type { Metadata, Viewport } from "next";
import { Overpass } from "next/font/google";
import Link from "next/link";
import { Menu } from "@/components/Menu";
import "./globals.css";

const overpass = Overpass({ subsets: ["latin"], variable: "--font-overpass" });

export const metadata: Metadata = {
  metadataBase: new URL("https://blackspot-atlas.vercel.app"),
  title: { default: "BlackSpot Atlas: where Pakistan's roads kill", template: "%s | BlackSpot Atlas" },
  description: "An open map of road crashes in Pakistan, built from news reports, with the stretches where crashes repeat and what could fix them.",
};
export const viewport: Viewport = { themeColor: "#2a2d31" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={overpass.variable}>
      <body>
        <Menu />
        <main>{children}</main>
        <footer className="dark mt-24 bg-tar pb-12 text-chalk">
          <div className="lane" />
          <div className="wrap grid gap-8 pt-12 md:grid-cols-[1.5fr_1fr]">
            <div>
              <p className="text-2xl font-extrabold">BlackSpot Atlas</p>
              <p className="mt-3 max-w-md text-[#c9ccd0]">Built from news reports, so it shows what gets reported, not every crash. If someone is hurt, call Rescue 1122.</p>
            </div>
            <ul className="grid content-start gap-2.5">
              <li><Link className="underline" href="/about">How it works and how accurate it is</Link></li>
              <li><Link className="underline" href="/data">Download the data</Link></li>
              <li><a className="underline" href="https://github.com/itsmalikabdullahnasir/blackspot-atlas">Source code</a></li>
              <li className="text-[#c9ccd0]">Roads and places © OpenStreetMap contributors. Borders from geoBoundaries.</li>
            </ul>
          </div>
        </footer>
      </body>
    </html>
  );
}
