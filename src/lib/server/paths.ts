import { adminDb } from "../firebase/admin";

export const eventRef = (slug: string) => adminDb().collection("events").doc(slug);
export const participantsCol = (slug: string) => eventRef(slug).collection("participants");
export const performancesCol = (slug: string) => eventRef(slug).collection("performances");
export const votesCol = (slug: string) => eventRef(slug).collection("votes");
/** ID composto: un solo voto per persona per esibizione. */
export const voteId = (performanceId: string, voterKey: string) => `${performanceId}__${voterKey}`;
