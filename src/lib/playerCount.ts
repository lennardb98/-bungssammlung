/**
 * Spielerzahl einer Übung lesen. Das Feld ist Freitext: „14“, „12+2“, „12 - 18 Spieler“, „8-16+1“, „5vs5+2“, „egal“.
 */
export type PlayerRange = { min: number; max: number };

const ANY = /^(x|egal|beliebig|variabel|alle|flexibel)$/;

/** Bereiche, in denen die Übung funktioniert. Leer, wenn der Text keine Zahl hergibt. */
export function playerRanges(text?: string | null): PlayerRange[] {
  const clean = (text || "")
    .toLowerCase()
    .replace(/[–—]/g, "-")
    .replace(/(\d)\s*(?:vs\.?|v|gegen|:)\s*(?=\d)/g, "$1+")
    .replace(/(\d)\s*bis\s*(?=\d)/g, "$1-")
    .replace(/feldspieler|spieler|spiler|torhüter|torwart|tw|\bca\.?/g, " ")
    .trim();
  if (ANY.test(clean)) return [{ min: 0, max: Infinity }];

  const ranges = clean.split(/\s*(?:,|\/|\boder\b)\s*/).map((part): PlayerRange | null => {
    const from = /^(?:ab|mind\.?|mindestens|min\.?)\s*(\d+)$|^(\d+)\s*\+$/.exec(part);
    if (from) return { min: Number(from[1] || from[2]), max: Infinity };
    const upTo = /^(?:bis|max\.?|maximal)\s*(?:zu\s*)?(\d+)$/.exec(part);
    if (upTo) return { min: 0, max: Number(upTo[1]) };
    // Summe aus Zahlen und Bereichen, z. B. „8-16+1“
    if (!/^\d+(\s*[-+]\s*\d+)*$/.test(part)) return null;
    return part.split("+").reduce<PlayerRange | null>((sum, term) => {
      const n = term.split("-").map(Number);
      if (!sum || n.length > 2) return null;
      return { min: sum.min + Math.min(...n), max: sum.max + Math.max(...n) };
    }, { min: 0, max: 0 });
  });
  // Ein unlesbarer Teil macht den ganzen Text unsicher
  return ranges.every((r): r is PlayerRange => r !== null) ? ranges : [];
}

/** Passt die Übung zu genau so vielen Spielern? Ohne lesbare Angabe: nein. */
export const fitsPlayerCount = (text: string | null | undefined, count: number): boolean =>
  playerRanges(text).some((r) => count >= r.min && count <= r.max);
