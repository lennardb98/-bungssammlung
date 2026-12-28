/**
 * Angebote auf der Startseite für nicht angemeldete Besucher.
 * „Basis“ und „Plus“ sind das Abo „Planung“ mit dem jeweiligen Übungspaket, „Komplett“ heißt auch in der App so.
 * Vereine bekommen „Komplett“ für alle Trainer und fragen per Mail an.
 * Was enthalten ist, muss zu `canOpenTab` in `plans.ts` passen.
 */
export type TrainerOffer = "basis" | "plus" | "komplett";

/** Preise als fertiger Text, z. B. „5 € im Monat“. Leer: Auf der Seite steht ein Platzhalter. */
export const OFFER_PRICES: Record<TrainerOffer, string> = { basis: "", plus: "", komplett: "" };

/** Adresse für Anfragen von Vereinen. Leer: Auf der Seite steht ein Platzhalter. */
export const CLUB_CONTACT_EMAIL: string = "";

export const OFFER_NAMES: Record<TrainerOffer, string> = { basis: "Basis", plus: "Plus", komplett: "Komplett" };

/** Zeilen der Tabelle: Ab welchem Angebot ist es dabei? */
export const OFFER_ROWS: [name: string, from: TrainerOffer][] = [
  ["Einheiten im Kalender planen", "basis"],
  ["Eigene Übungen zeichnen", "basis"],
  ["Basis-Übungen", "basis"],
  ["Plus-Übungen", "plus"],
  ["Wochenplanung", "komplett"],
  ["Kader und Anwesenheit", "komplett"],
  ["Spielzeit-Tracker", "komplett"],
  ["Changing-Teams-Turnier", "komplett"],
  ["Videoanalyse", "komplett"],
];

/** Fertig vorbereitete Mail, damit in der Anfrage alles Nötige steht */
export function clubRequestLink(email: string): string {
  const body = "Hallo,\n\nwir interessieren uns für CoachCanvas.\n\nVerein: \nAnzahl Trainer: \nMannschaften: \nAnsprechpartner: \nTelefon (freiwillig): \n\nViele Grüße";
  return `mailto:${email}?subject=${encodeURIComponent("Anfrage als Verein: CoachCanvas")}&body=${encodeURIComponent(body)}`;
}
