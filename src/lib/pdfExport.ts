
export interface PdfExportOptions {
  filename?: string;
  orientation?: "portrait" | "landscape";
  format?: "a4" | "a3";
  scale?: number;
  onProgress?: (status: string) => void;
}

/**
 * Robustly exports any DOM element to a high-resolution PDF file.
 * Handles inputs, textareas, images, and multi-page splitting.
 */
export async function exportElementToPdf(
  element: HTMLElement,
  options: PdfExportOptions = {}
): Promise<boolean> {
  const {
    filename = "Trainingswochenplan.pdf",
    orientation = "landscape",
    format = "a4",
    scale = 2,
    onProgress
  } = options;

  try {
    if (onProgress) onProgress("Dokument vorbereiten...");

    // Check if element exists
    if (!element) {
      throw new Error("Element für PDF-Export wurde nicht gefunden.");
    }

    // html2canvas und jsPDF sind groß (~500 KB) und werden nur für den Export gebraucht,
    // daher erst hier nachladen statt beim Öffnen der Seite.
    // html2canvas-pro statt html2canvas: versteht die modernen Farbangaben
    // (oklch/oklab/color-mix) von Tailwind 4. Mit html2canvas 1.4 brach
    // jeder Export mit „unsupported color function“ ab.
    const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
      import("html2canvas-pro"),
      import("jspdf"),
    ]);

    if (onProgress) onProgress("Grafiken & Layout rendern...");

    // Capture using html2canvas with cloned DOM transformations to ensure all inputs & textareas render cleanly
    const canvas = await html2canvas(element, {
      scale: scale,
      useCORS: true,
      allowTaint: true,
      logging: false,
      backgroundColor: "#ffffff",
      windowWidth: element.scrollWidth > 1200 ? element.scrollWidth : 1200,
      onclone: (clonedDoc) => {
        // Einblend-Animationen (z. B. fade-in) abschalten: Die Kopie startet sie
        // neu, sonst landet die Seite halb durchsichtig (blass) im PDF.
        const noAnim = clonedDoc.createElement("style");
        noAnim.textContent = "*, *::before, *::after { animation: none !important; transition: none !important; }";
        clonedDoc.head.appendChild(noAnim);

        // Find cloned element
        const clonedElement = clonedDoc.getElementById(element.id) || clonedDoc.body;

        // Ensure all inputs show their current runtime values in cloned DOM
        const origInputs = element.querySelectorAll<HTMLInputElement>("input");
        const clonedInputs = clonedElement.querySelectorAll<HTMLInputElement>("input");
        origInputs.forEach((orig, idx) => {
          if (clonedInputs[idx]) {
            clonedInputs[idx].value = orig.value;
            clonedInputs[idx].setAttribute("value", orig.value);
          }
        });

        const origTextareas = element.querySelectorAll<HTMLTextAreaElement>("textarea");
        const clonedTextareas = clonedElement.querySelectorAll<HTMLTextAreaElement>("textarea");
        origTextareas.forEach((orig, idx) => {
          if (clonedTextareas[idx]) {
            clonedTextareas[idx].value = orig.value;
            clonedTextareas[idx].textContent = orig.value;
          }
        });

        const origSelects = element.querySelectorAll<HTMLSelectElement>("select");
        const clonedSelects = clonedElement.querySelectorAll<HTMLSelectElement>("select");
        origSelects.forEach((orig, idx) => {
          if (clonedSelects[idx]) {
            clonedSelects[idx].value = orig.value;
          }
        });

        // Hide elements with print:hidden or .no-pdf class
        const hideElements = clonedElement.querySelectorAll<HTMLElement>(".print\\:hidden, .no-pdf");
        hideElements.forEach((el) => {
          el.style.display = "none";
        });
      }
    });

    if (onProgress) onProgress("PDF wird generiert...");

    const isPortrait = orientation === "portrait";

    const pdf = new jsPDF({
      orientation: orientation,
      unit: "mm",
      format: format,
      compress: true
    });

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 8; // mm Rand rundherum
    const contentWidth = pageWidth - 2 * margin;
    const contentHeight = pageHeight - 2 * margin;

    // Höhe einer Seite in Canvas-Pixeln
    const pxPerMm = canvas.width / contentWidth;
    const pageHeightPx = Math.floor(contentHeight * pxPerMm);

    // Seitenumbrüche nicht mitten durch Text legen: oberhalb der rechnerischen
    // Schnittkante nach einer (fast) leeren, weißen Pixelzeile suchen.
    const ctx = canvas.getContext("2d", { willReadFrequently: true } as any) as CanvasRenderingContext2D | null;
    const isBlankRow = (y: number): boolean => {
      if (!ctx) return false;
      const row = ctx.getImageData(0, y, canvas.width, 1).data;
      let dark = 0;
      const step = 4 * 3; // jedes 3. Pixel prüfen
      for (let i = 0; i < row.length; i += step) {
        if (row[i] < 235 || row[i + 1] < 235 || row[i + 2] < 235) {
          dark++;
          if (dark > 2) return false;
        }
      }
      return true;
    };
    const findCut = (start: number, idealEnd: number): number => {
      if (idealEnd >= canvas.height) return canvas.height;
      const minEnd = start + Math.floor(pageHeightPx * 0.75);
      for (let y = idealEnd; y > minEnd; y--) {
        if (isBlankRow(y)) return y;
      }
      return idealEnd; // keine Lücke gefunden → harter Schnitt
    };

    let start = 0;
    let pageIndex = 0;
    while (start < canvas.height - 2) {
      const end = findCut(start, start + pageHeightPx);
      const sliceHeight = end - start;
      const pageCanvas = document.createElement("canvas");
      pageCanvas.width = canvas.width;
      pageCanvas.height = sliceHeight;
      const pctx = pageCanvas.getContext("2d");
      if (!pctx) break;
      pctx.fillStyle = "#ffffff";
      pctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
      pctx.drawImage(canvas, 0, start, canvas.width, sliceHeight, 0, 0, canvas.width, sliceHeight);

      if (pageIndex > 0) pdf.addPage(format, isPortrait ? "portrait" : "landscape");
      pdf.addImage(
        pageCanvas.toDataURL("image/jpeg", 0.92),
        "JPEG",
        margin,
        margin,
        contentWidth,
        sliceHeight / pxPerMm,
        undefined,
        "FAST"
      );
      start = end;
      pageIndex++;
    }

    if (onProgress) onProgress("PDF-Download wird gestartet...");

    // Save and trigger download
    const cleanFilename = filename.endsWith(".pdf") ? filename : `${filename}.pdf`;
    pdf.save(cleanFilename);

    return true;
  } catch (error) {
    console.error("Fehler beim PDF-Export:", error);
    throw error;
  }
}

/**
 * Fallback printing helper that works safely across iframes and browsers.
 */
export function safePrintElement(elementId: string): void {
  const el = document.getElementById(elementId);
  if (!el) {
    window.print();
    return;
  }

  try {
    window.print();
  } catch (err) {
    console.warn("window.print() error:", err);
  }
}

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
