/**
 * Angebote auf der Startseite für nicht angemeldete Besucher.
 * „Basis“ und „Plus“ sind das Abo „Planung“ mit dem jeweiligen Übungspaket, „Verein“ ist das Abo „Komplett“ für alle Trainer.
 * Was enthalten ist, muss zu `canOpenTab` in `plans.ts` passen.
 */
export type TrainerOffer = "basis" | "plus";

/** Preise als fertiger Text, z. B. „5 € im Monat“. Leer: Auf der Seite steht ein Platzhalter. */
export const OFFER_PRICES: Record<TrainerOffer, string> = { basis: "", plus: "" };

/** Adresse für Anfragen von Vereinen. Leer: Auf der Seite steht ein Platzhalter. */
export const CLUB_CONTACT_EMAIL: string = "";

export const OFFER_NAMES: Record<TrainerOffer, string> = { basis: "Basis", plus: "Plus" };

export const TRAINER_OFFERS: { id: TrainerOffer; text: string; features: string[] }[] = [
  {
    id: "basis",
    text: "Einheiten planen und passende Übungen finden.",
    features: ["Trainingseinheiten im Kalender planen", "Eigene Übungen zeichnen", "Übungssammlung mit den Basis-Übungen"],
  },
  {
    id: "plus",
    text: "Mehr Auswahl für dein Training.",
    features: ["Alles aus Basis", "Dazu die Plus-Übungen aus der Übungssammlung"],
  },
];

export const CLUB_FEATURES = [
  "Alles aus Plus, für eure Trainer",
  "Wochenplanung für jede Mannschaft",
  "Kader und Anwesenheit",
  "Spielzeit-Tracker",
  "Turnier und Videoanalyse",
  "Eigener Bereich, getrennt von anderen Vereinen",
];

/** Fertig vorbereitete Mail, damit in der Anfrage alles Nötige steht */
export function clubRequestLink(email: string): string {
  const body = "Hallo,\n\nwir interessieren uns für CoachCanvas.\n\nVerein: \nAnzahl Trainer: \nMannschaften: \nAnsprechpartner: \nTelefon (freiwillig): \n\nViele Grüße";
  return `mailto:${email}?subject=${encodeURIComponent("Anfrage als Verein: CoachCanvas")}&body=${encodeURIComponent(body)}`;
}
