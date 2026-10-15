"use client";

/** Evento lanciato quando il server dice che nel browser è entrato un altro ospite. */
export const IDENTITY_CHANGED = "pf:identity-changed";

// Chi la pagina crede di essere: va al server con ogni richiesta, che rifiuta se il cookie dice altro.
let expectedGuest: string | null = null;
export function setExpectedGuest(key: string | null) {
  expectedGuest = key;
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    const headers = new Headers(init?.headers);
    if (expectedGuest) headers.set("x-guest-key", expectedGuest);
    res = await fetch(url, { cache: "no-store", ...init, headers });
  } catch {
    throw new Error("Connessione assente, riprova tra un attimo");
  }
  const data = await res.json().catch(() => ({}));
  // "Non sei entrato" a metà serata: il telefono ricontrolla chi è (e torna all'ingresso) invece di restare su un errore.
  const lostLogin = res.status === 401 && !url.startsWith("/api/me") && !url.startsWith("/api/login") && !url.startsWith("/api/admin");
  if (data.code === "wrong-guest" || lostLogin) window.dispatchEvent(new Event(IDENTITY_CHANGED));
  if (!res.ok) throw Object.assign(new Error(data.error ?? "Qualcosa è andato storto"), { status: res.status });
  return data as T;
}

/** POST JSON e restituisce la risposta; in caso di errore lancia un Error col messaggio per l'utente. */
export function postJson<T = unknown>(url: string, body: unknown): Promise<T> {
  return request<T>(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}

/** GET JSON; l'errore porta anche lo `status` HTTP (es. 401 = non entrato). */
export function getJson<T = unknown>(url: string): Promise<T> {
  return request<T>(url);
}
