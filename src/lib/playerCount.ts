import type { Exercise } from "../../types";
import { exerciseOwner } from "./clubs";

/**
 * Spielerzahl einer Übung lesen. Gespeichert ist ein Text: „14“, „12+2“, „12 - 18 Spieler“, „8-16+1“, „5vs5+2“, „egal“.
 * Torhüter stehen am Ende: „12 + 2 TW“. Fehlt der Zusatz, ist nur die Gesamtzahl bekannt. „+ 0 TW“ heißt: ausdrücklich ohne.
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

type PlayersOf = Partial<Pick<Exercise, "players" | "trainerId" | "createdBy">>;

/** Trainer, bei denen das Plus immer Torhüter heißt („12+2“ = 12 Feldspieler, 2 TW). Lennard, 30.12.2026. */
const PLUS_IS_KEEPERS = new Set(["GW9P2LeHWKgwMt52RgUJxbQHEAA2"]);

const KEEPERS_AT_END = /^(.*?)(?:^|\+|,|\bund\b|\bmit\b)\s*(\d+)(?:\s*[-–]\s*(\d+))?\s*(?:tw|torhüter|torwarte?n?|torwärte?n?)\.?$/i;
const PLUS_AT_END = /^(.*\d)\s*\+\s*(\d+)$/;

/** Feldspieler (als Text) und Torhüter getrennt. `keepers: null` heißt: nicht bekannt, `field` ist dann die Gesamtzahl. */
export function readPlayers(ex: PlayersOf): { field: string; keepers: PlayerRange | null } {
  const text = (ex.players || "").trim();
  const stated = KEEPERS_AT_END.exec(text);
  if (stated) return { field: stated[1].trim(), keepers: { min: Number(stated[2]), max: Number(stated[3] || stated[2]) } };
  const plus = PLUS_IS_KEEPERS.has(exerciseOwner(ex)) && PLUS_AT_END.exec(text);
  if (plus) return { field: plus[1].trim(), keepers: { min: Number(plus[2]), max: Number(plus[2]) } };
  return { field: text, keepers: null };
}

export const joinPlayers = (field: string, keepers: string): string =>
  [field.trim(), keepers.trim() && `${keepers.trim()} TW`].filter(Boolean).join(" + ");

export const keepersText = ({ min, max }: PlayerRange) => (min === max ? `${min}` : `${min}-${max}`);

/** Text fürs Bearbeiten und Kopieren: Die Torhüter stehen ausdrücklich da, damit er auch bei einem anderen Trainer dasselbe heißt. */
export function explicitPlayers(ex: PlayersOf): string {
  const { field, keepers } = readPlayers(ex);
  return keepers ? joinPlayers(field, keepersText(keepers)) : ex.players || "";
}

/** Offenes Plus bei anderen Trainern: Torhüter oder neutrale Spieler? `yes` und `no` sind die Texte, die dann gespeichert werden. */
export function keeperQuestion(ex: PlayersOf): { yes: string; no: string; keepers: number } | null {
  const { field, keepers } = readPlayers(ex);
  const plus = !keepers && PLUS_AT_END.exec(field);
  // Mehr als vier Torhüter sind es nie, „6+6“ sind zwei Mannschaften
  if (!plus || Number(plus[2]) < 1 || Number(plus[2]) > 4) return null;
  return { yes: joinPlayers(plus[1], plus[2]), no: joinPlayers(field, "0"), keepers: Number(plus[2]) };
}

/** Zum Anzeigen: „12 + 2 TW“, „14“, „12+2 ohne TW“ */
export function playersText(ex: PlayersOf): string {
  const { field, keepers } = readPlayers(ex);
  if (!keepers) return field;
  return keepers.max === 0 ? `${field} ohne TW`.trim() : joinPlayers(field, keepersText(keepers));
}

/** Wie `playersText`, für Stellen ohne Überschrift: „14 Spieler“ */
export const playersLabel = (ex: PlayersOf): string => {
  const text = playersText(ex);
  return !text || / TW$|spie?ler/i.test(text) ? text : `${text} Spieler`;
};

/** `keepers: null`: nicht angegeben, `players` ist dann die Gesamtzahl. Sonst ist `players` die Zahl der Feldspieler. */
export type PlayerSearch = { players: number | null; keepers: number | null };
export const ANY_PLAYERS: PlayerSearch = { players: null, keepers: null };

/**
 * Passt die Übung zu diesen Spielern? Ohne lesbare Angabe: nein.
 * Fehlen nur Torhüter, passt sie trotzdem, `needsKeepers` nennt dann, wie viele sie braucht.
 */
export function matchPlayers(ex: PlayersOf, search: PlayerSearch): { needsKeepers: number } | null {
  const { players, keepers: have } = search;
  if (players === null && have === null) return { needsKeepers: 0 };
  const { field, keepers: need } = readPlayers(ex);
  const ranges = field || !need ? playerRanges(field) : [{ min: 0, max: 0 }];
  const fits = (from: number, to: number, extra: PlayerRange = { min: 0, max: 0 }) =>
    ranges.some((r) => to >= r.min + extra.min && from <= r.max + extra.max);

  if (players === null) return need && have! >= need.min && have! <= need.max ? { needsKeepers: 0 } : null;
  if (have === null) return fits(players, players, need || undefined) ? { needsKeepers: 0 } : null;
  if (!need) return fits(players + have, players + have) ? { needsKeepers: 0 } : null;
  // Für fehlende Torhüter geht ein Feldspieler ins Tor, oder es wird auf Minitore gespielt
  const missing = Math.max(0, need.min - have);
  return fits(players - missing, players) ? { needsKeepers: missing ? need.min : 0 } : null;
}
