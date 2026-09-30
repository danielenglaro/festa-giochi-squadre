import { STAT_IDS, type EventDoc } from "../lib/types";

/**
 * La festa in corso: il link principale del sito porta dritto qui.
 * Per una festa nuova crea l'evento con lo script di seed e cambia questo codice.
 */
export const MAIN_EVENT_SLUG = "calzekissima-2026";

/**
 * Impostazioni di un nuovo evento. Per riusare l'app per un'altra gara (costumi, torte, balli…)
 * basta cambiare le etichette e le statistiche qui, o passare un titolo diverso allo script di seed.
 */
export function defaultEvent(title: string): EventDoc {
  return {
    title,
    subtitle: "Vota da 1 a 10 ogni esibizione!",
    scoreMin: 1,
    scoreMax: 10,
    status: "lobby",
    currentPerformanceId: null,
    revealStep: 0,
    // Lista invitati chiusa: si entra scegliendo il proprio nome tra quelli preparati dal regista.
    joinLocked: true,
    settings: {
      labels: {
        performance: "esibizione",
        performances: "esibizioni",
        performer: "cantante",
        performanceTitle: "canzone",
        emoji: "🎤",
      },
      showScoreAfterEach: false,
      minVotes: 1,
      personAggregation: "avg",
      statsEnabled: [...STAT_IDS],
    },
  };
}
