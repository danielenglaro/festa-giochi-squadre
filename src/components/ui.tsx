"use client";

import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from "react";

export function Shell({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <main className={`mx-auto w-full flex-1 px-4 py-6 ${wide ? "max-w-6xl" : "max-w-md"} flex flex-col gap-4`}>
      {children}
    </main>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-3xl border border-line bg-card/80 p-5 shadow-xl shadow-black/20 backdrop-blur ${className}`}>
      {children}
    </section>
  );
}

type Variant = "primary" | "secondary" | "danger" | "ghost";
const VARIANTS: Record<Variant, string> = {
  primary: "bg-pink text-night hover:brightness-110",
  secondary: "bg-cyan text-night hover:brightness-110",
  danger: "bg-transparent border border-pink/60 text-pink hover:bg-pink/10",
  ghost: "bg-white/5 text-ink hover:bg-white/10 border border-line",
};

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...props}
      className={`rounded-2xl px-4 py-3 font-bold transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 ${VARIANTS[variant]} ${className}`}
    />
  );
}

export function Spinner({ label = "Carico…" }: { label?: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 py-16 text-muted">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-line border-t-pink" />
      <p>{label}</p>
    </div>
  );
}

export function Notice({ emoji, title, children }: { emoji: string; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 py-12 text-center animate-slide-up">
      <div className="text-6xl animate-wiggle">{emoji}</div>
      <h2 className="text-2xl font-extrabold">{title}</h2>
      {children && <div className="max-w-sm text-muted">{children}</div>}
    </div>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  return children ? <p className="rounded-xl bg-pink/15 px-3 py-2 text-sm text-pink">{children}</p> : null;
}

export function EventGate({
  loading,
  notFound,
  error,
  children,
}: {
  loading: boolean;
  notFound: boolean;
  error: string | null;
  children: ReactNode;
}) {
  if (error) return <Notice emoji="📡" title="Connessione non riuscita">{error}</Notice>;
  if (loading) return <SlowLoading />;
  if (notFound) return <Notice emoji="🤷" title="Evento non trovato">Controlla il link o il QR code.</Notice>;
  return <>{children}</>;
}

export const inputClass = "rounded-2xl border border-line bg-night px-4 py-3 outline-none focus:border-pink";

/** Riquadro richiudibile (pannelli secondari della regia). */
export function Collapsible({ title, children, open = false }: { title: ReactNode; children: ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group rounded-3xl border border-line bg-card/80 p-5 shadow-xl shadow-black/20">
      <summary className="flex cursor-pointer list-none items-center justify-between text-lg font-extrabold">
        {title}
        <span className="text-muted transition group-open:rotate-180">▾</span>
      </summary>
      <div className="mt-4">{children}</div>
    </details>
  );
}

/** Caricamento iniziale; se dura troppo di solito è un blocco pubblicità che ferma il tempo reale. */
function SlowLoading() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSlow(true), 6000);
    return () => clearTimeout(id);
  }, []);
  if (!slow) return <Spinner />;
  return (
    <Notice emoji="🐢" title="Ci sto mettendo troppo…">
      Controlla la connessione. Se hai un blocco pubblicità (AdBlock, uBlock, Brave…) disattivalo per questo sito, poi ricarica la pagina.
    </Notice>
  );
}
