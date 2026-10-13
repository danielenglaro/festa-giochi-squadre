"use client";

/** Ridimensiona e comprime una foto (dal telefono pesa svariati MB) in un JPEG di circa 100–200 KB. */
export async function compressImage(file: Blob, maxSide = 1000, quality = 0.78): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("Non riesco a leggere la foto: riprova"));
      i.src = url;
    });
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    let q = quality;
    let out = canvas.toDataURL("image/jpeg", q);
    // Margine sotto il limite di 1 MiB di un documento Firestore (il base64 pesa 4/3).
    while (out.length > 1_200_000 && q > 0.4) {
      q -= 0.1;
      out = canvas.toDataURL("image/jpeg", q);
    }
    return out;
  } finally {
    URL.revokeObjectURL(url);
  }
}
