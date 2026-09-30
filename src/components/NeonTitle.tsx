/** Titolo dell'evento in corsivo al neon, con l'edizione (es. "2026") piccola sotto. */
export function NeonTitle({
  title,
  edition,
  emoji,
  size = "md",
}: {
  title: string;
  edition?: string;
  emoji?: string;
  size?: "md" | "xl";
}) {
  const big = size === "xl";
  return (
    <div className="flex flex-col items-center text-center">
      <h1 className={`neon-title neon-flicker leading-none ${big ? "text-8xl" : "text-5xl"}`}>
        {emoji && <span className={`neon-emoji mr-2 align-middle ${big ? "text-6xl" : "text-3xl"}`}>{emoji}</span>}
        {title}
      </h1>
      {edition && (
        <p className={`neon-edition font-bold tracking-[0.4em] text-muted ${big ? "mt-6 text-3xl" : "mt-3 text-sm"}`}>{edition}</p>
      )}
    </div>
  );
}
