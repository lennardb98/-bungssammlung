// Drucken & PDF: Alle „PDF“-Funktionen laufen über den Druckdialog des Browsers
// (Ziel „Als PDF speichern“). Früher wurde die Seite mit html2canvas abfotografiert;
// das ergab Bild-PDFs mit abgeschnittenen Feldern und brach mit Tailwind 4 ab.

/**
 * Wartet, bis kein Dialog mehr im DOM ist (inkl. Schließ-Animation).
 * Wichtig vor window.print(): Solange ein Dialog im DOM steht, blendet die
 * Druck-CSS die komplette App aus und es würde nur der Dialog gedruckt.
 */
export async function waitForDialogsClosed(timeoutMs = 2000): Promise<void> {
  const selector = '[data-slot="dialog-content"], div[role="dialog"]';
  const start = Date.now();
  while (document.querySelector(selector) && Date.now() - start < timeoutMs) {
    await new Promise((r) => setTimeout(r, 50));
  }
  // Einen Frame abwarten, damit React/Browser das Layout aktualisieren
  await new Promise((r) => requestAnimationFrame(() => r(null)));
}

/**
 * „PDF erstellen“ über den Druckdialog des Browsers (Ziel: „Als PDF speichern“).
 * Vorteile gegenüber dem Abfotografieren der Seite: echter, markierbarer Text,
 * scharfe Darstellung, kleine Dateien, Seitenumbrüche nach Druck-CSS.
 *
 * Der Dateiname im Speichern-Dialog kommt vom Seitentitel – daher wird
 * document.title für die Dauer des Drucks auf den gewünschten Namen gesetzt.
 * Das Promise erfüllt sich, sobald der Druckdialog geschlossen wurde.
 */
export async function printAsPdf(fileTitle?: string): Promise<void> {
  await waitForDialogsClosed();
  const previousTitle = document.title;
  if (fileTitle) document.title = fileTitle.replace(/\.pdf$/i, "");
  await new Promise<void>((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      document.title = previousTitle;
      window.removeEventListener("afterprint", finish);
      resolve();
    };
    window.addEventListener("afterprint", finish);
    try {
      window.print();
    } catch (err) {
      console.warn("window.print() error:", err);
    }
    // Fallback für Browser ohne (zuverlässiges) afterprint-Ereignis
    setTimeout(finish, 1500);
  });
}
