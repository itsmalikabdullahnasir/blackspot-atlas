import type { Metadata } from "next";
import { ReportForm } from "@/components/ReportForm";

export const metadata: Metadata = { title: "Report a dangerous place" };
export default function Page() {
  return (
    <div className="wrap pt-14">
      <h1 className="!text-[clamp(2.3rem,5vw,4rem)]">Report a dangerous place</h1>
      <p className="mt-4 mb-10 max-w-2xl text-lg text-soft">You know the bend with no reflectors and the crossing with no lights. Tell us before someone is hurt there.</p>
      <ReportForm />
    </div>
  );
}
