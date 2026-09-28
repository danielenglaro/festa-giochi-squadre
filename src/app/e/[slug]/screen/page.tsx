import type { Metadata } from "next";
import ScreenApp from "@/components/ScreenApp";

export const metadata: Metadata = { title: "Schermo · Punteggi Festa" };

export default async function ScreenPage({ params }: PageProps<"/e/[slug]/screen">) {
  const { slug } = await params;
  return <ScreenApp slug={slug} />;
}
