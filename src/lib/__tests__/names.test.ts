import { describe, expect, it } from "vitest";
import { cleanDisplayName, nameKey } from "../names";

describe("nameKey", () => {
  it("ignora maiuscole, spazi e accenti", () => {
    expect(nameKey("  Mário   Rossi ")).toBe("mario-rossi");
    expect(nameKey("MARIO ROSSI")).toBe(nameKey("mario rossi"));
  });
  it("toglie la punteggiatura e rifiuta nomi vuoti", () => {
    expect(nameKey("Zio Beppe!!")).toBe("zio-beppe");
    expect(nameKey("  ?! ")).toBe("");
  });
  it("non produce caratteri non validi come ID Firestore", () => {
    expect(nameKey("a/b")).toBe("a-b");
  });
});

describe("cleanDisplayName", () => {
  it("normalizza gli spazi e limita la lunghezza", () => {
    expect(cleanDisplayName("  Anna   Maria ")).toBe("Anna Maria");
    expect(cleanDisplayName("x".repeat(50))).toHaveLength(30);
  });
});
