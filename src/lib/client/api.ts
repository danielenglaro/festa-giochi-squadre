"use client";

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { cache: "no-store", ...init });
  } catch {
    throw new Error("Connessione assente, riprova tra un attimo");
  }
  const data = await res.json().catch(() => ({}));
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
