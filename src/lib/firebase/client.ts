"use client";

import { getApp, getApps, initializeApp } from "firebase/app";
import { connectFirestoreEmulator, getFirestore, type Firestore } from "firebase/firestore";

let db: Firestore | null = null;

/** Firestore lato browser: usato solo in lettura, per gli aggiornamenti in tempo reale. */
export function clientDb(): Firestore {
  if (db) return db;
  const app = getApps().length
    ? getApp()
    : initializeApp({
        apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "demo-key",
        authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
        projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
        appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
      });
  db = getFirestore(app);
  const emulator = process.env.NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST;
  if (emulator) {
    const [host, port] = emulator.split(":");
    // "auto": il database di prova sta sullo stesso computer della pagina (così funziona anche dai telefoni in rete).
    connectFirestoreEmulator(db, host === "auto" ? window.location.hostname : host, Number(port));
  }
  return db;
}
