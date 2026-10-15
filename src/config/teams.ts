export const TEAM_IDS = ["rossi", "blu", "verdi", "gialli"] as const;
export type TeamId = (typeof TEAM_IDS)[number];

export interface Team {
  id: TeamId;
  name: string;
  color: string;
  /** Colore del testo leggibile sopra `color`. */
  ink: string;
  /** Lettera dei foglietti della caccia (R1, B1, …). */
  prefix: string;
  /** "I Rossi", "I Blu"… per le frasi sulla TV. */
  article: string;
}

// Colori verificati sullo sfondo scuro dell'app (stessa luminosità, distinguibili anche dai daltonici).
export const TEAMS: Record<TeamId, Team> = {
  rossi: { id: "rossi", name: "Rossi", color: "#E5484D", ink: "#ffffff", prefix: "R", article: "I Rossi" },
  blu: { id: "blu", name: "Blu", color: "#4079E6", ink: "#ffffff", prefix: "B", article: "I Blu" },
  verdi: { id: "verdi", name: "Verdi", color: "#109A72", ink: "#ffffff", prefix: "V", article: "I Verdi" },
  gialli: { id: "gialli", name: "Gialli", color: "#C4880A", ink: "#1a1200", prefix: "G", article: "I Gialli" },
};

export const isTeamId = (x: unknown): x is TeamId => typeof x === "string" && (TEAM_IDS as readonly string[]).includes(x);

/** Squadra "di riferimento": i tempi delle sfide a persona e le soglie delle freccette sono pensati per 5 giocatori. */
export const REFERENCE_PLAYERS = 5;

/** Foglietti fisici per squadra: R1…R5 (il quiz non ha foglietto). Un test controlla che torni con src/config/hunt.ts. */
export const SLIPS_PER_TEAM = 5;
export const allSlipIds = (): string[] => TEAM_IDS.flatMap((t) => Array.from({ length: SLIPS_PER_TEAM }, (_, i) => `${TEAMS[t].prefix}${i + 1}`));
