import type { Metadata } from "next";
import AdminApp from "@/components/AdminApp";

export const metadata: Metadata = { title: "Regia · Ho sbagliato evento", robots: { index: false } };

export default function AdminPage() {
  return <AdminApp />;
}
