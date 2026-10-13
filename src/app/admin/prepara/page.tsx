import type { Metadata } from "next";
import Prepare from "@/components/admin/Prepare";

export const metadata: Metadata = { title: "Prepara la caccia · Ho sbagliato evento", robots: { index: false } };

export default function PreparePage() {
  return <Prepare />;
}
