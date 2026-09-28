"use client";

import { collection, doc, onSnapshot, orderBy, query } from "firebase/firestore";
import { useEffect, useState } from "react";
import { clientDb } from "../firebase/client";
import type { EventDoc, Participant, ParticipantDoc, Performance, PerformanceDoc } from "../types";

export interface EventData {
  loading: boolean;
  notFound: boolean;
  error: string | null;
  event: EventDoc | null;
  performances: Performance[];
  participants: Participant[];
}

/** Evento, esibizioni e partecipanti in tempo reale (i voti non sono mai leggibili dal browser). */
export function useEventData(slug: string): EventData {
  const [event, setEvent] = useState<EventDoc | null | undefined>(undefined);
  const [performances, setPerformances] = useState<Performance[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const db = clientDb();
    const base = doc(db, "events", slug);
    const onError = (e: Error) => setError(e.message);
    const unsubs = [
      onSnapshot(base, (s) => setEvent(s.exists() ? (s.data() as EventDoc) : null), onError),
      onSnapshot(
        query(collection(base, "performances"), orderBy("position")),
        (s) => setPerformances(s.docs.map((d) => ({ id: d.id, ...(d.data() as PerformanceDoc) }))),
        onError,
      ),
      onSnapshot(
        collection(base, "participants"),
        (s) =>
          setParticipants(
            s.docs
              .map((d) => ({ key: d.id, ...(d.data() as ParticipantDoc) }))
              .sort((a, b) => a.createdAt - b.createdAt),
          ),
        onError,
      ),
    ];
    return () => unsubs.forEach((u) => u());
  }, [slug]);

  return {
    loading: event === undefined && !error,
    notFound: event === null,
    error,
    event: event ?? null,
    performances,
    participants,
  };
}
