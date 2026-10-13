import { NextResponse } from "next/server";
import { ZodError } from "zod";

/** Errore con messaggio da mostrare all'utente così com'è. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    /** Codice per il client (es. "wrong-guest"), oltre al messaggio da mostrare. */
    public code?: string,
  ) {
    super(message);
  }
}

export async function handle(fn: () => Promise<NextResponse | Response>): Promise<NextResponse | Response> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof ApiError) return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    if (err instanceof ZodError) return NextResponse.json({ error: "Richiesta non valida" }, { status: 400 });
    console.error(err);
    return NextResponse.json({ error: "Qualcosa è andato storto, riprova" }, { status: 500 });
  }
}
