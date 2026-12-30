// Lange Texte in schmalen Tabellenspalten machen den Ausdruck seitenlang. In der
// Spalte steht dann nur der Anfang, der volle Text folgt unter der Tabelle.

/** So viele Zeichen passen beim Drucken etwa in eine Zeile einer Tagesspalte (7 Tage, A4 quer). */
const CHARS_PER_LINE = 24;
/** Bis zu dieser Zeilenzahl bleibt der Text ungekürzt in der Spalte. */
const MAX_LINES = 14;
/** Gekürzt wird etwas kürzer, damit der Hinweis noch dazu passt. */
const SHORT_LINES = 10;

const linesOf = (paragraph: string) => Math.max(1, Math.ceil(paragraph.length / CHARS_PER_LINE));

/** Gekürzte Fassung für die Tabellenspalte. null, wenn der Text ganz hineinpasst. */
export function shortenForColumn(text: string): string | null {
  const paragraphs = text.trim().split("\n");
  if (paragraphs.reduce((sum, p) => sum + linesOf(p), 0) <= MAX_LINES) return null;

  const kept: string[] = [];
  let free = SHORT_LINES;
  for (const paragraph of paragraphs) {
    if (free <= 0) break;
    if (linesOf(paragraph) <= free) {
      kept.push(paragraph);
      free -= linesOf(paragraph);
      continue;
    }
    // Am letzten ganzen Wort abschneiden, bei einem einzigen Riesenwort mittendrin
    const cut = paragraph.slice(0, free * CHARS_PER_LINE);
    const lastSpace = cut.lastIndexOf(" ");
    kept.push(lastSpace > 0 ? cut.slice(0, lastSpace) : cut);
    break;
  }
  return `${kept.join("\n").replace(/[\s,;:.–-]+$/, "")} …`;
}
