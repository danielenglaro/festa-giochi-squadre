import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Yellowtail } from "next/font/google";
import "./globals.css";

const display = Bricolage_Grotesque({ variable: "--font-display", subsets: ["latin"] });
const neon = Yellowtail({ variable: "--font-neon", weight: "400", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "La macchina del tempo",
  description: "Il compleanno di Francesco: torneo dei costumi d'epoca e minigiochi a squadre, tutto dal telefono.",
};

export const viewport: Viewport = {
  themeColor: "#120b2e",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: alcuni browser da telefono (Chrome/Google su iOS) aggiungono attributi a <html>.
    <html lang="it" className={`${display.variable} ${neon.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
