"use client";

import { collection, doc, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import { useEffect, useState } from "react";
import { EVENT_ID } from "@/config/defaultEvent";
import { clientDb } from "../firebase/client";
import type { ChallengeDoc, ChallengeState, EventDoc, FeedDoc, FeedItem, Participant, ParticipantDoc } from "../types";

export interface EventData {
  loading: boolean;
  notFound: boolean;
  error: string | null;
  event: EventDoc | null;
  participants: Participant[];
  challenges: ChallengeState[];
  feed: FeedItem[];
}

/** Tutto ciò che è pubblico, in tempo reale. Password, foto e tornei non passano mai da qui. */
export function useEventData(): EventData {
  const [event, setEvent] = useState<EventDoc | null | undefined>(undefined);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [challenges, setChallenges] = useState<ChallengeState[]>([]);
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const db = clientDb();
    const base = doc(db, "events", EVENT_ID);
    const onError = (e: Error) => setError(e.message);
    const unsubs = [
      onSnapshot(base, (s) => setEvent(s.exists() ? (s.data() as EventDoc) : null), onError),
      onSnapshot(
        collection(base, "participants"),
        (s) =>
          setParticipants(
            s.docs.map((d) => ({ key: d.id, ...(d.data() as ParticipantDoc) })).sort((a, b) => a.createdAt - b.createdAt),
          ),
        onError,
      ),
      onSnapshot(collection(base, "challenges"), (s) => setChallenges(s.docs.map((d) => ({ id: d.id, ...(d.data() as ChallengeDoc) }))), onError),
      onSnapshot(
        query(collection(base, "feed"), orderBy("at", "desc"), limit(8)),
        (s) => setFeed(s.docs.map((d) => ({ id: d.id, ...(d.data() as FeedDoc) }))),
        onError,
      ),
    ];
    return () => unsubs.forEach((u) => u());
  }, []);

  return {
    loading: event === undefined && !error,
    notFound: event === null,
    error,
    event: event ?? null,
    participants,
    challenges,
    feed,
  };
}
