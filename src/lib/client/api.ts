"use client";

/** POST JSON e restituisce la risposta; in caso di errore lancia un Error col messaggio per l'utente. */
export async function postJson<T = unknown>(url: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new Error("Connessione assente, riprova tra un attimo");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Qualcosa è andato storto");
  return data as T;
}
