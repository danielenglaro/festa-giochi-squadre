/** Titolo dell'evento in corsivo al neon, con l'edizione (es. "2026") piccola sotto. */
export function NeonTitle({
  title,
  edition,
  emoji,
  size = "md",
  flicker = "loop",
}: {
  title: string;
  edition?: string;
  emoji?: string;
  size?: "sm" | "md" | "xl";
  /** "loop" sfarfalla sempre come un'insegna; "once" solo all'ingresso, poi resta acceso. */
  flicker?: "loop" | "once";
}) {
  const big = size === "xl";
  const titleSize = { sm: "text-4xl", md: "text-5xl", xl: "text-8xl" }[size];
  return (
    <div className="flex flex-col items-center text-center">
      <h1 className={`neon-title ${flicker === "once" ? "neon-flicker-once" : "neon-flicker"} leading-none ${titleSize}`}>
        {emoji && <span className={`neon-emoji mr-2 align-middle ${big ? "text-6xl" : "text-3xl"}`}>{emoji}</span>}
        {title}
      </h1>
      {edition && (
        <p className={`neon-edition font-bold tracking-[0.4em] text-muted ${big ? "mt-6 text-3xl" : "mt-3 text-sm"}`}>{edition}</p>
      )}
    </div>
  );
}
