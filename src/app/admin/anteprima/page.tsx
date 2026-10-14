import type { Metadata } from "next";
import HuntPreview from "@/components/admin/HuntPreview";

export const metadata: Metadata = { title: "Anteprima indizi · Ho sbagliato evento", robots: { index: false } };

export default function PreviewPage() {
  return <HuntPreview />;
}
