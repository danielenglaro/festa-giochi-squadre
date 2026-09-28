export const MAX_NAME_LENGTH = 30;

/** Ripulisce il nome da mostrare: spazi doppi e ai bordi. */
export function cleanDisplayName(raw: string): string {
  return raw.replace(/\s+/g, " ").trim().slice(0, MAX_NAME_LENGTH);
}

/**
 * Chiave univoca di un nome: "  Mário  Rossi " e "mario rossi" diventano "mario-rossi".
 * Restituisce "" se il nome non contiene caratteri utili.
 */
export function nameKey(raw: string): string {
  return cleanDisplayName(raw)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
