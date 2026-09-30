import type { EventDoc, Performance, PerformanceDoc } from "../types";
import { CLOSE_GRACE_MS } from "../voting";
import { performanceAverage } from "./data";
import { performancesCol } from "./paths";

/** Chiude le votazioni aperte (tutte, o solo quelle col conto alla rovescia scaduto). */
export async function closeOpen(slug: string, event: EventDoc, { onlyExpired = false } = {}) {
  const now = Date.now();
  const open = await performancesCol(slug).where("status", "==", "open").get();
  for (const d of open.docs) {
    const perf = { id: d.id, ...(d.data() as PerformanceDoc) } as Performance;
    if (onlyExpired && !(perf.closesAt && now > perf.closesAt + CLOSE_GRACE_MS)) continue;
    const update: Partial<PerformanceDoc> = { status: "closed", closedAt: now };
    if (event.settings.showScoreAfterEach) update.revealedAvg = await performanceAverage(slug, perf);
    await d.ref.update(update);
  }
}
