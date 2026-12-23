import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

/** So lange muss ein Lösch-Button gedrückt bleiben. */
export const HOLD_DURATION_MS = 800;
const HINT_DURATION_MS = 1800;
const ARMED_DURATION_MS = 4000;
const HINT_TEXT = "Zum Löschen gedrückt halten";

type HoldToDeleteButtonProps = Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  "onClick"
> &
  VariantProps<typeof buttonVariants> & {
    /** Läuft erst, wenn der Button lange genug gedrückt wurde. */
    onHoldComplete: () => void;
    /**
     * false: ein normaler Klick genügt. Nur für Fälle, in denen danach noch ein
     * Dialog kommt, dessen Lösch-Button selbst gehalten werden muss.
     */
    requireHold?: boolean;
  };

/**
 * Lösch-Button, der gedrückt gehalten werden muss (Maus, Finger, Leertaste oder Enter).
 * Ein kurzer Druck löscht nichts und zeigt nur einen Hinweis.
 * Hilfstechnik, die nur „Klicken“ auslösen kann (z. B. Screenreader), löscht mit zwei Klicks.
 */
export function HoldToDeleteButton({
  onHoldComplete,
  requireHold = true,
  variant,
  size,
  className,
  title,
  disabled,
  children,
  ...props
}: HoldToDeleteButtonProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const callbackRef = useRef(onHoldComplete);
  callbackRef.current = onHoldComplete;

  const holdTimer = useRef<number | undefined>(undefined);
  const hintTimer = useRef<number | undefined>(undefined);
  const armedTimer = useRef<number | undefined>(undefined);
  // Der Klick nach einem echten Druck wird ignoriert, ein Klick ohne Druck kommt von Hilfstechnik.
  const pressSeen = useRef(false);

  const [holding, setHolding] = useState(false);
  const [armed, setArmed] = useState(false);
  const [hintAt, setHintAt] = useState<{ x: number; y: number; below: boolean } | null>(null);

  const clearTimers = () => {
    window.clearTimeout(holdTimer.current);
    window.clearTimeout(hintTimer.current);
    window.clearTimeout(armedTimer.current);
    holdTimer.current = undefined;
  };
  useEffect(() => clearTimers, []);

  const showHint = () => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const below = rect.top < 56;
    const x = Math.min(Math.max(rect.left + rect.width / 2, 104), window.innerWidth - 104);
    setHintAt({ x, y: below ? rect.bottom + 8 : rect.top - 8, below });
  };

  const finish = () => {
    clearTimers();
    setHolding(false);
    setArmed(false);
    setHintAt(null);
    callbackRef.current();
  };

  const start = () => {
    if (disabled || holdTimer.current !== undefined) return;
    clearTimers();
    pressSeen.current = true;
    setArmed(false);
    setHolding(true);
    showHint();
    holdTimer.current = window.setTimeout(() => {
      navigator.vibrate?.(30);
      finish();
    }, HOLD_DURATION_MS);
  };

  const cancel = () => {
    if (holdTimer.current === undefined) return;
    clearTimers();
    setHolding(false);
    hintTimer.current = window.setTimeout(() => setHintAt(null), HINT_DURATION_MS);
  };

  const handleClick = (e: React.MouseEvent) => {
    // Karten und Zeilen darunter sollen auf den Druck nicht reagieren.
    e.preventDefault();
    e.stopPropagation();
    if (!requireHold) {
      callbackRef.current();
      return;
    }
    if (pressSeen.current) {
      pressSeen.current = false;
      return;
    }
    if (armed) {
      finish();
      return;
    }
    clearTimers();
    setArmed(true);
    showHint();
    armedTimer.current = window.setTimeout(() => {
      setArmed(false);
      setHintAt(null);
    }, ARMED_DURATION_MS);
  };

  const holdHandlers: React.ButtonHTMLAttributes<HTMLButtonElement> = requireHold
    ? {
        onPointerDown: (e) => {
          e.stopPropagation();
          if (e.button === 0 && e.isPrimary) start();
        },
        onPointerUp: cancel,
        onPointerCancel: cancel,
        onPointerLeave: cancel,
        onPointerMove: (e) => {
          // Beim Finger bleibt das Ereignis am Button hängen, deshalb selbst prüfen.
          if (holdTimer.current === undefined) return;
          const r = e.currentTarget.getBoundingClientRect();
          const slack = e.pointerType === "touch" ? 16 : 0;
          if (
            e.clientX < r.left - slack || e.clientX > r.right + slack ||
            e.clientY < r.top - slack || e.clientY > r.bottom + slack
          ) cancel();
        },
        onKeyDown: (e) => {
          if (e.key !== " " && e.key !== "Enter") return;
          e.preventDefault();
          e.stopPropagation();
          if (!e.repeat) start();
        },
        onKeyUp: (e) => {
          if (e.key !== " " && e.key !== "Enter") return;
          e.preventDefault();
          cancel();
          pressSeen.current = false;
        },
        onBlur: cancel,
        // In verschiebbaren Zeilen würde eine kleine Bewegung sonst das Ziehen starten.
        draggable: true,
        onDragStart: (e) => {
          e.preventDefault();
          e.stopPropagation();
        },
        // Langes Drücken öffnet auf dem Handy sonst ein Menü.
        onContextMenu: (e) => e.preventDefault(),
      }
    : {};

  const usesButtonStyle = variant !== undefined || size !== undefined;

  return (
    <>
      <button
        type="button"
        {...props}
        {...holdHandlers}
        ref={buttonRef}
        disabled={disabled}
        onClick={handleClick}
        title={title && requireHold ? `${title} (gedrückt halten)` : title}
        aria-description={requireHold ? (armed ? "Zum Löschen noch einmal auslösen" : HINT_TEXT) : undefined}
        className={cn(
          usesButtonStyle && buttonVariants({ variant, size }),
          className,
          requireHold && "touch-manipulation select-none [-webkit-touch-callout:none]",
          holding && "ring-2 ring-rose-500/60"
        )}
      >
        {children}
      </button>
      {hintAt &&
        createPortal(
          <div
            role="status"
            className={cn(
              "pointer-events-none fixed z-[300] w-max max-w-[200px] -translate-x-1/2 overflow-hidden rounded-lg bg-slate-900 px-2.5 py-1.5 text-center text-xs font-medium text-white shadow-lg print:hidden",
              !hintAt.below && "-translate-y-full"
            )}
            style={{ left: hintAt.x, top: hintAt.y }}
          >
            {holding && (
              <span
                aria-hidden="true"
                className="absolute inset-0 origin-left bg-rose-600"
                style={{ animation: `hold-to-delete-fill ${HOLD_DURATION_MS}ms linear forwards` }}
              />
            )}
            <span className="relative">{armed ? "Zum Löschen noch einmal auslösen" : HINT_TEXT}</span>
          </div>,
          document.body
        )}
    </>
  );
}
