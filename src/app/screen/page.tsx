import type { Metadata } from "next";
import ScreenApp from "@/components/ScreenApp";

export const metadata: Metadata = { title: "Schermo · La macchina del tempo", robots: { index: false } };

export default async function ScreenPage({ searchParams }: PageProps<"/screen">) {
  const { k } = await searchParams;
  // `k` è la chiave della TV: arriva dal link "Apri schermo TV" della regia e serve a mostrare le foto.
  return <ScreenApp screenKey={typeof k === "string" ? k : null} />;
}
