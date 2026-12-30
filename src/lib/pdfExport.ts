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
  await printNow(fileTitle);
}

/** Wie printAsPdf, druckt aber sofort, also auch den Inhalt eines geöffneten Fensters. */
export async function printNow(fileTitle?: string): Promise<void> {
  // Eingabefelder im Wochenplan für den Ausdruck durch reinen Text ersetzen
  const formRoot = document.getElementById("nlz-printable-canvas");
  const restoreFields = formRoot ? showFormValuesAsText(formRoot) : () => {};
  const previousTitle = document.title;
  if (fileTitle) document.title = fileTitle.replace(/\.pdf$/i, "");
  await new Promise<void>((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      document.title = previousTitle;
      restoreFields();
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

/**
 * Ersetzt für den Druck alle Eingabefelder unter `root` durch ihren Text:
 * Neben jedes Feld kommt ein <span class="print-field-value"> mit dem Wert,
 * das Feld selbst bekommt „print-field-replaced“. Die Druck-CSS (index.css)
 * blendet dann die Felder aus und die Texte ein – lange Texte brechen um,
 * leere Felder erscheinen nicht mehr als leere Kästchen.
 * Am Bildschirm ändert sich nichts. Gibt eine Aufräumfunktion zurück.
 */
export function showFormValuesAsText(root: HTMLElement): () => void {
  const added: HTMLElement[] = [];
  const replaced: HTMLElement[] = [];
  const skipTypes = new Set(["hidden", "file", "range", "button", "submit", "reset", "color", "image"]);

  root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select").forEach((field) => {
    let text = "";
    let inline = false;
    if (field instanceof HTMLSelectElement) {
      const opt = field.selectedIndex >= 0 ? field.options[field.selectedIndex] : null;
      text = opt && field.value !== "" ? opt.text : "";
    } else if (field instanceof HTMLInputElement) {
      if (skipTypes.has(field.type)) return;
      if (field.type === "checkbox" || field.type === "radio") {
        text = field.checked ? "☑" : "☐";
        inline = true;
      } else {
        text = field.value;
      }
    } else {
      text = field.value;
    }
    const span = document.createElement("span");
    span.className = inline ? "print-field-value print-field-inline" : "print-field-value";
    span.textContent = text;
    field.insertAdjacentElement("afterend", span);
    field.classList.add("print-field-replaced");
    added.push(span);
    replaced.push(field);
  });

  return () => {
    added.forEach((el) => el.remove());
    replaced.forEach((el) => el.classList.remove("print-field-replaced"));
  };
}
