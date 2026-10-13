"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { AdminAction } from "@/app/api/admin/route";
import type { AdminHuntInfo } from "@/app/api/admin/info/route";
import { getJson, postJson } from "@/lib/client/api";
import { Notice, Shell, Spinner } from "../ui";

export function useAdminActions() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const act = useCallback(
    async <T = { ok: boolean },>(body: AdminAction): Promise<T | null> => {
      setBusy(true);
      setError(null);
      try {
        return await postJson<T>(`/api/admin`, body);
      } catch (e) {
        setError((e as Error).message);
        return null;
      } finally {
        setBusy(false);
      }
    },
    [],
  );
  return { act, busy, error, setError };
}
export type Actions = ReturnType<typeof useAdminActions>;

/** Mostra i figli solo al regista; altrimenti spiega come entrare. */
export function AdminGate({ children }: { children: (screenKey: string, logout: () => void) => ReactNode }) {
  const [state, setState] = useState<{ admin: boolean; screenKey: string | null } | null>(null);
  useEffect(() => {
    getJson<{ admin: boolean; screenKey: string | null }>(`/api/admin`)
      .then(setState)
      .catch(() => setState({ admin: false, screenKey: null }));
  }, []);

  if (!state) return <Spinner />;
  if (!state.admin) {
    return (
      <Shell>
        <Notice emoji="🔒" title="Area del festeggiato">
          Vai alla{" "}
          <Link href={"/"} className="text-pink underline">
            pagina d&apos;ingresso
          </Link>{" "}
          e scrivi la parola segreta al posto del nome.
        </Notice>
      </Shell>
    );
  }
  return <>{children(state.screenKey!, () => setState({ admin: false, screenKey: null }))}</>;
}

/** Contenuti completi della caccia (solo regia): indizi, nascondigli, codici, media caricati. */
export function useHuntInfo() {
  const [info, setInfo] = useState<AdminHuntInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(() => {
    getJson<AdminHuntInfo>(`/api/admin/info?what=hunt`)
      .then(setInfo)
      .catch((e) => setError((e as Error).message));
  }, []);
  useEffect(reload, [reload]);
  return { info, error, reload };
}

/** Password degli ospiti (solo regia). */
export function usePasswords(refreshKey: unknown) {
  const [passwords, setPasswords] = useState<Record<string, string>>({});
  useEffect(() => {
    getJson<{ passwords: Record<string, string> }>(`/api/admin/info?what=credentials`)
      .then((r) => setPasswords(r.passwords))
      .catch(() => {});
  }, [refreshKey]);
  return passwords;
}
