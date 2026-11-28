export const TEAM_IDS = ["rossi", "blu", "verdi", "gialli"] as const;
export type TeamId = (typeof TEAM_IDS)[number];

export interface Team {
  id: TeamId;
  name: string;
  color: string;
  /** Colore del testo leggibile sopra `color`. */
  ink: string;
  /** "I Rossi", "I Blu"… per le frasi sulla TV. */
  article: string;
}

// Colori verificati sullo sfondo scuro dell'app (stessa luminosità, distinguibili anche dai daltonici).
export const TEAMS: Record<TeamId, Team> = {
  rossi: { id: "rossi", name: "Rossi", color: "#E5484D", ink: "#ffffff", article: "I Rossi" },
  blu: { id: "blu", name: "Blu", color: "#4079E6", ink: "#ffffff", article: "I Blu" },
  verdi: { id: "verdi", name: "Verdi", color: "#109A72", ink: "#ffffff", article: "I Verdi" },
  gialli: { id: "gialli", name: "Gialli", color: "#C4880A", ink: "#1a1200", article: "I Gialli" },
};

export const isTeamId = (x: unknown): x is TeamId => typeof x === "string" && (TEAM_IDS as readonly string[]).includes(x);

/** Squadra "di riferimento": i tempi dei minigiochi a persona si riportano a 4 giocatori (festa di Francesco: tre squadre da 4 e una da 5). */
export const REFERENCE_PLAYERS = 4;
