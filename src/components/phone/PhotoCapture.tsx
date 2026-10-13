"use client";

import { useRef, useState } from "react";
import { compressImage } from "@/lib/client/image";
import { Button, ErrorText } from "../ui";

/**
 * Scatto della foto dell'outfit: due modi (selfie o fotocamera posteriore), anteprima, riprova.
 * `onSave` riceve la foto già compressa.
 */
export function PhotoCapture({
  onSave,
  onCancel,
  saveLabel = "Va bene, usa questa",
  showWarning = true,
  cancelLabel = "Annulla",
}: {
  onSave: (dataUrl: string) => Promise<void>;
  onCancel?: () => void;
  saveLabel?: string;
  showWarning?: boolean;
  cancelLabel?: string;
}) {
  const selfieRef = useRef<HTMLInputElement>(null);
  const backRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    try {
      setPreview(await compressImage(file));
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const save = async () => {
    if (!preview) return;
    setBusy(true);
    setError(null);
    try {
      await onSave(preview);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {showWarning && !preview && <CostumeWarning />}
      {preview && (
        // eslint-disable-next-line @next/next/no-img-element -- anteprima locale
        <img src={preview} alt="Anteprima della foto" className="max-h-[55vh] w-full rounded-3xl object-contain bg-black/30" />
      )}
      <input ref={selfieRef} type="file" accept="image/*" capture="user" className="hidden" onChange={onFile} />
      <input ref={backRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={onFile} />
      {preview ? (
        <div className="flex flex-col gap-2">
          <Button onClick={save} disabled={busy} className="text-lg">
            {busy ? "Salvo…" : saveLabel}
          </Button>
          <Button variant="ghost" onClick={() => setPreview(null)} disabled={busy}>
            🔄 Riprova
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <Button onClick={() => selfieRef.current?.click()} className="py-4">
            🤳 Selfie
          </Button>
          <Button variant="secondary" onClick={() => backRef.current?.click()} className="py-4">
            📷 Fatti fotografare
          </Button>
        </div>
      )}
      <ErrorText>{error}</ErrorText>
      {onCancel && (
        <button onClick={onCancel} className="text-sm text-muted underline">
          {cancelLabel}
        </button>
      )}
    </div>
  );
}

/** Avviso ben visibile: nella foto si deve vedere il costume. */
export function CostumeWarning() {
  return (
    <div className="flex items-center gap-4 rounded-3xl border-4 border-yellow bg-yellow/15 p-4">
      <Silhouette />
      <div>
        <p className="text-xl font-extrabold uppercase leading-tight text-yellow">Si deve vedere il costume!</p>
        <ul className="mt-2 list-disc pl-5 text-sm">
          <li>Allontana il telefono, o meglio ancora fatti fotografare da qualcuno</li>
          <li>Mezzo busto o figura intera, non solo la faccia</li>
          <li>Mettiti in un punto con buona luce</li>
        </ul>
      </div>
    </div>
  );
}

/** Sagoma d'esempio: persona intera dentro l'inquadratura. */
function Silhouette() {
  return (
    <svg viewBox="0 0 60 90" className="h-24 w-16 shrink-0" aria-hidden>
      <rect x="2" y="2" width="56" height="86" rx="8" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray="6 4" className="text-yellow" />
      <circle cx="30" cy="20" r="8" className="fill-ink" />
      <path d="M18 34 Q30 28 42 34 L46 60 L38 60 L37 82 L32 82 L30 62 L28 82 L23 82 L22 60 L14 60 Z" className="fill-ink" />
    </svg>
  );
}
