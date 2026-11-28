import { adminDb } from "../firebase/admin";

// Leggibili dal browser (tempo reale): evento, participants, challenges, feed.
// Private (solo server): credentials, photos, outfitBrackets.

export const eventRef = (slug: string) => adminDb().collection("events").doc(slug);
export const participantsCol = (slug: string) => eventRef(slug).collection("participants");
export const challengesCol = (slug: string) => eventRef(slug).collection("challenges");
export const feedCol = (slug: string) => eventRef(slug).collection("feed");

export const credentialsCol = (slug: string) => eventRef(slug).collection("credentials");
export const photosCol = (slug: string) => eventRef(slug).collection("photos");
export const bracketsCol = (slug: string) => eventRef(slug).collection("outfitBrackets");

export const PUBLIC_SUBCOLLECTIONS = ["participants", "challenges", "feed"] as const;
export const PRIVATE_SUBCOLLECTIONS = ["credentials", "photos", "outfitBrackets"] as const;
