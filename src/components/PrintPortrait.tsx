import React from "react";

/**
 * Solange eingebunden, druckt der Browser im Hochformat statt im Querformat aus index.css.
 * Das steht hier als <style>, weil sich @page nicht an eine CSS-Klasse binden lässt.
 */
export function PrintPortrait() {
  return <style>{"@media print { @page { size: A4 portrait; margin: 10mm; } }"}</style>;
}
