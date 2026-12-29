import type { Metadata } from "next";
import { Moderate } from "@/components/Moderate";

export const metadata: Metadata = { title: "Moderate reports", robots: { index: false } };
export default function Page() {
  return (
    <div className="wrap pt-14">
      <h1 className="!text-5xl mb-8">Reports to check</h1>
      <Moderate />
    </div>
  );
}
