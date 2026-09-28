import type { Metadata } from "next";
import AdminApp from "@/components/AdminApp";

export const metadata: Metadata = { title: "Regia · Punteggi Festa", robots: { index: false } };

export default async function AdminPage({ params }: PageProps<"/e/[slug]/admin">) {
  const { slug } = await params;
  return <AdminApp slug={slug} />;
}
