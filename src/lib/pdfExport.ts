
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
    const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
      import("html2canvas"),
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

    const imgData = canvas.toDataURL("image/jpeg", 0.95);
    const isPortrait = orientation === "portrait";

    const pdf = new jsPDF({
      orientation: orientation,
      unit: "mm",
      format: format,
      compress: true
    });

    const pageWidth = isPortrait ? 210 : 297;
    const pageHeight = isPortrait ? 297 : 210;

    // Calculate height of the image on the PDF page
    const imgWidth = pageWidth;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;

    let heightLeft = imgHeight;
    let position = 0;

    // Add first page
    pdf.addImage(imgData, "JPEG", 0, position, imgWidth, imgHeight, undefined, "FAST");
    heightLeft -= pageHeight;

    // Add subsequent pages if content overflows A4
    while (heightLeft > 2) {
      position = position - pageHeight;
      pdf.addPage();
      pdf.addImage(imgData, "JPEG", 0, position, imgWidth, imgHeight, undefined, "FAST");
      heightLeft -= pageHeight;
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
