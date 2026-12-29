import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Game } from "@/components/play/Game";
import { LEVELS } from "@/lib/play/levels";
import { realPlace } from "@/lib/play/real";
import { bestPlan } from "@/lib/play/rules";

type Props = { params: Promise<{ road: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => LEVELS.map((l) => ({ road: l.id }));
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { road } = await params;
  const level = LEVELS.find((l) => l.id === road);
  return level ? { title: `${level.title} | Fix this road`, description: `${level.story} Watch the traffic, find the danger and fix it with little money.` } : {};
}

export default async function Page({ params }: Props) {
  const { road } = await params;
  const level = LEVELS.find((l) => l.id === road);
  if (!level) notFound();
  return <Game key={level.id} id={level.id} real={realPlace(level)} best={bestPlan(level)} />;
}
