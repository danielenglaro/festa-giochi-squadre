"use client";

import { collection, doc, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import { useEffect, useState } from "react";
import { EVENT_ID } from "@/config/defaultEvent";
import type { TeamId } from "@/config/teams";
import { clientDb } from "../firebase/client";
import type { ChallengeDoc, ChallengeState, EventDoc, FeedDoc, FeedItem, HuntDoc, HuntState, Participant, ParticipantDoc } from "../types";

export interface EventData {
  loading: boolean;
  notFound: boolean;
  error: string | null;
  event: EventDoc | null;
  participants: Participant[];
  challenges: ChallengeState[];
  hunt: HuntState[];
  feed: FeedItem[];
}

/** Tutto ciò che è pubblico, in tempo reale. Password, foto, tornei e indizi non passano mai da qui. */
export function useEventData(): EventData {
  const [event, setEvent] = useState<EventDoc | null | undefined>(undefined);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [challenges, setChallenges] = useState<ChallengeState[]>([]);
  const [hunt, setHunt] = useState<HuntState[]>([]);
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
      onSnapshot(collection(base, "hunt"), (s) => setHunt(s.docs.map((d) => ({ teamId: d.id as TeamId, ...(d.data() as HuntDoc) }))), onError),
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
    hunt,
    feed,
  };
}
