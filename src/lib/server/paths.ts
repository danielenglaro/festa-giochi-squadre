import { adminDb } from "../firebase/admin";

// Leggibili dal browser (tempo reale): evento, participants, challenges, hunt, feed.
// Private (solo server): credentials, photos, outfitBrackets, huntMedia, private.

export const eventRef = (slug: string) => adminDb().collection("events").doc(slug);
export const participantsCol = (slug: string) => eventRef(slug).collection("participants");
export const challengesCol = (slug: string) => eventRef(slug).collection("challenges");
export const huntCol = (slug: string) => eventRef(slug).collection("hunt");
export const feedCol = (slug: string) => eventRef(slug).collection("feed");

export const credentialsCol = (slug: string) => eventRef(slug).collection("credentials");
export const photosCol = (slug: string) => eventRef(slug).collection("photos");
export const bracketsCol = (slug: string) => eventRef(slug).collection("outfitBrackets");
export const mediaCol = (slug: string) => eventRef(slug).collection("huntMedia");
/** Documento privato con i codici dei foglietti. */
export const codesRef = (slug: string) => eventRef(slug).collection("private").doc("codes");

export const PUBLIC_SUBCOLLECTIONS = ["participants", "challenges", "hunt", "feed"] as const;
export const PRIVATE_SUBCOLLECTIONS = ["credentials", "photos", "outfitBrackets", "huntMedia", "private"] as const;

/** ID dei media della caccia: "rossi-1-image", "blu-4-reversed"… */
export const mediaId = (teamId: string, n: number, kind: string) => `${teamId}-${n}-${kind}`;
