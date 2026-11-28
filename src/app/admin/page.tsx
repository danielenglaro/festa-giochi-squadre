import type { Metadata } from "next";
import AdminApp from "@/components/AdminApp";

export const metadata: Metadata = { title: "Regia · La macchina del tempo", robots: { index: false } };

export default function AdminPage() {
  return <AdminApp />;
}
