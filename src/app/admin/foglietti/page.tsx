import type { Metadata } from "next";
import PrintSlips from "@/components/admin/PrintSlips";

export const metadata: Metadata = { title: "Foglietti · Ho sbagliato evento", robots: { index: false } };

export default function SlipsPage() {
  return <PrintSlips />;
}
