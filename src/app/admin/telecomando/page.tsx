import type { Metadata, Viewport } from "next";
import RemoteApp from "@/components/admin/Remote";

export const metadata: Metadata = { title: "Telecomando · La macchina del tempo", robots: { index: false } };
export const viewport: Viewport = { themeColor: "#120b2e", width: "device-width", initialScale: 1, maximumScale: 1, userScalable: false };

/** Il telefono della regia come telecomando del cronometro. */
export default function RemotePage() {
  return <RemoteApp />;
}
