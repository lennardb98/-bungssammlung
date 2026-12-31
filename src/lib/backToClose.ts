import { useEffect, useRef } from "react";

/**
 * Zurück-Taste (und Wischgeste) schließt das oberste Fenster, statt den Bereich zu verlassen.
 *
 * Beim Öffnen entsteht ein Verlaufseintrag mit derselben Adresse und der Zahl offener Fenster (`popup`).
 * Wird ein Fenster normal geschlossen, bleibt der Eintrag stehen: `history.back()` liefe sonst mit einem
 * gleichzeitigen Bereichswechsel um die Wette. Übrige Einträge werden beim nächsten Zurück übersprungen
 * oder vom nächsten Fenster wiederverwendet.
 */
type Close = () => void;
type Win = Pick<Window, "history" | "location" | "addEventListener"> & { setTimeout: (fn: () => void, ms: number) => unknown };

export function createBackStack(win: Win) {
  const open: { close: Close }[] = [];
  const depthOf = (state: any): number => Number(state?.popup) || 0;
  let current = { depth: depthOf(win.history.state), hash: win.location.hash };

  const ensureEntry = () => {
    const depth = depthOf(win.history.state);
    if (depth < open.length) win.history.pushState({ popup: open.length }, "", win.location.href);
    current = { depth: Math.max(depth, open.length), hash: win.location.hash };
  };

  // Vor den Listenern der App angemeldet, damit ein geschlossenes Fenster keinen Bereichswechsel auslöst
  win.addEventListener("popstate", (event) => {
    const depth = depthOf((event as PopStateEvent).state);
    const samePlace = current.hash === win.location.hash;
    const left = samePlace ? current.depth : 0;
    current = { depth, hash: win.location.hash };
    if (depth >= left) return;
    event.stopImmediatePropagation();
    if (open.length <= depth) {
      win.history.back();
      return;
    }
    open.slice(depth).reverse().forEach((entry) => entry.close());
    // Manche Fenster bleiben offen, etwa während gespeichert wird: Dann braucht es wieder einen Eintrag
    win.setTimeout(() => { if (open.length > 0) ensureEntry(); }, 100);
  }, true);

  return {
    add(close: Close) {
      const entry = { close };
      open.push(entry);
      ensureEntry();
      return () => {
        const i = open.indexOf(entry);
        if (i >= 0) open.splice(i, 1);
      };
    },
  };
}

const stack = typeof window === "undefined" ? null : createBackStack(window);

/** Solange `open` gilt, ruft die Zurück-Taste `onClose` auf. */
export function useBackToClose(open: boolean, onClose: Close) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (open) return stack?.add(() => closeRef.current());
  }, [open]);
}
