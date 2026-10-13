import { photoUrlFor } from "../client/photos";
import { adminDb } from "../firebase/admin";
import { fromDataUrl } from "./binary";
import { participantsCol, photosCol } from "./paths";

/** Salva la foto dell'outfit e aggiorna photoAt (che fa anche da versione per la cache). */
export async function savePhoto(slug: string, key: string, dataUrl: string) {
  const file = fromDataUrl(dataUrl, "image");
  await adminDb().batch().set(photosCol(slug).doc(key), file).update(participantsCol(slug).doc(key), { photoAt: file.at }).commit();
}

export const photoUrl = (key: string, photoAt: number | null, screenKey?: string) => photoUrlFor({ key, photoAt }, screenKey);
