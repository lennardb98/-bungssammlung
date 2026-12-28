import React, { useEffect, useRef } from "react";
import { WELCOME_SESSION, clock } from "../lib/welcomeSession";
import { DrawnExercise, prefersReducedMotion } from "./DrawnExercise";

const START = WELCOME_SESSION[0].from;
const smooth = (): ScrollBehavior => (prefersReducedMotion() ? "auto" : "smooth");
export const scrollToId = (id: string) => document.getElementById(id)?.scrollIntoView({ block: "start", behavior: smooth() });

/** Die Einheit als Balken, so breit wie die Minuten. Ein Tipp springt zur Übung. */
export function SessionBar() {
  return (
    <div className="flex gap-1" role="group" aria-label="Zur Übung springen">
      {WELCOME_SESSION.map((unit) => (
        <button key={unit.id} type="button" onClick={() => scrollToId(unit.id)} style={{ flexGrow: unit.minutes }} className="group min-w-fit basis-0 cursor-pointer text-left">
          <span className={`block h-3 origin-bottom transition-transform duration-200 group-hover:scale-y-150 motion-reduce:transition-none ${unit.color}`} />
          <span className="mt-2 block text-sm font-semibold group-hover:underline">{unit.part}</span>
          <span className="block text-sm text-slate-600">{unit.minutes} min</span>
        </button>
      ))}
    </div>
  );
}

/** Drei Übungen untereinander. Beim Scrollen läuft links die Trainingsuhr mit und der Balken füllt sich. */
export function SessionTimeline() {
  const listRef = useRef<HTMLOListElement>(null);
  const clockRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      // Nach dem Anmelden kann noch ein Bild anstehen, wenn die Seite schon weg ist
      if (!listRef.current || !clockRef.current) return;
      const line = window.innerHeight * 0.55;
      let time = START;
      const items = [...listRef.current.children] as HTMLElement[];
      const shares = items.map((item) => { const box = item.getBoundingClientRect(); return Math.min(1, Math.max(0, (line - box.top) / box.height)); });
      items.forEach((item, i) => {
        time += shares[i] * WELCOME_SESSION[i].minutes;
        item.style.setProperty("--done", String(shares[i]));
      });
      clockRef.current.textContent = clock(time);
    };
    const onScroll = () => { frame ||= requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); };
  }, []);

  return (
    <div className="grid grid-cols-[3.5rem_1fr] sm:grid-cols-[8rem_1fr]">
      <div aria-hidden="true" className="motion-reduce:invisible">
        <span ref={clockRef} className="sticky top-[50vh] block text-lg font-bold tabular-nums sm:text-4xl sm:tracking-tight">{clock(START)}</span>
      </div>
      <ol ref={listRef} aria-label="Beispiel für eine Einheit">
        {WELCOME_SESSION.map((unit) => (
          <li key={unit.id} id={unit.id} className="flex scroll-mt-6 gap-4 pb-12 sm:gap-8 sm:pb-20">
            <div aria-hidden="true" className="relative -mb-12 w-2 shrink-0 bg-slate-200 sm:-mb-20">
              <div className={`absolute inset-0 origin-top [transform:scaleY(var(--done,1))] ${unit.color}`} />
            </div>
            <div className="grid min-w-0 flex-1 gap-5 lg:grid-cols-[1.35fr_1fr] lg:gap-10">
              <DrawnExercise drawing={unit.picture} alt={unit.alt} />
              <div>
                <p className="text-slate-600"><span className="tabular-nums">{clock(unit.from)}</span> Uhr, {unit.part}, {unit.minutes} min</p>
                <h2 className="mt-1 text-2xl font-bold leading-tight tracking-tight sm:text-3xl">{unit.name}</h2>
                <p className="mt-3 text-lg text-slate-700">{unit.text}</p>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
