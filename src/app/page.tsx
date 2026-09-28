import { redirect } from "next/navigation";
import HomeCodeForm from "@/components/HomeCodeForm";
import { Shell } from "@/components/ui";

export default function Home() {
  // Con DEFAULT_EVENT_SLUG impostato, il link principale del sito porta dritto alla festa:
  // comodo quando è in corso un solo evento. Senza, mostra la schermata con il codice
  // (utile se sul deploy giacciono più eventi, o semplicemente non l'hai impostato).
  const defaultSlug = process.env.DEFAULT_EVENT_SLUG;
  if (defaultSlug) redirect(`/e/${defaultSlug}`);

  return (
    <Shell>
      <div className="flex flex-1 flex-col justify-center gap-6">
        <header className="text-center">
          <div className="text-7xl animate-wiggle">🎤</div>
          <h1 className="mt-3 text-5xl font-extrabold">Punteggi Festa</h1>
          <p className="mt-2 text-lg text-muted">Vota le esibizioni dal telefono e scopri chi vince la serata.</p>
        </header>
        <HomeCodeForm />
        <p className="text-center text-sm text-muted">Di solito basta inquadrare il QR code sullo schermo della festa 📺</p>
      </div>
    </Shell>
  );
}
