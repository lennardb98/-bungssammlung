import React, { useEffect, useId, useRef, useState } from "react";
import { Check, Plus } from "lucide-react";
import { CLUB_CONTACT_EMAIL, OFFER_NAMES, OFFER_PRICES, OFFER_ROWS, clubRequestLink, type TrainerOffer } from "../lib/offers";
import type { LegalType } from "./LegalOverlay";
import { SessionBar, SessionTimeline, scrollToId } from "./WelcomeSession";

const TRAINER_OFFERS: TrainerOffer[] = ["basis", "plus"];
const COLUMNS = [...TRAINER_OFFERS, "verein"] as const;
const LEGAL: [LegalType, string][] = [["impressum", "Impressum"], ["datenschutz", "Datenschutz"], ["nutzung", "Nutzungsbedingungen"]];
const button = "flex h-11 w-full items-center justify-center rounded-lg px-1 text-sm font-semibold";
const clubButton = "inline-flex h-12 items-center rounded-lg bg-white px-6 font-semibold text-green-900";
const HEADLINE = ["Dienstag,", "18", "Uhr,", "U15"];

const QUESTIONS = [
  ["Wie bezahle ich?", "Per Rechnung. In der App gibst du keine Zahlungsdaten ein."],
  ["Was passiert, wenn mein Abo endet?", "Deine Einheiten und Übungen bleiben gespeichert. Du kannst sie weiter lesen, aber nicht ändern. Aus der Sammlung siehst du dann nur noch einige Probe-Übungen. Verlängerst du, ist alles wieder da."],
  ["Kann ich später mehr dazunehmen?", "Ja. Unter „Mein Abo“ fragst du die Plus-Übungen oder alle Bereiche an."],
  ["Läuft das auf dem Handy?", "Ja, im Browser, am Handy und am Computer. Du brauchst dafür Internet."],
];

const Placeholder = ({ children }: { children: React.ReactNode }) => (
  <span className="inline-block border border-dashed border-amber-600 bg-amber-100 px-2 py-0.5 text-sm font-semibold text-amber-950">{children}</span>
);

const scrollToOffers = (e: React.MouseEvent) => {
  // Ohne Adresse mit „#“, daran erkennt die App sonst ihre Bereiche
  e.preventDefault();
  scrollToId("angebote");
};

/** Wird einmal „true“, sobald das Element ins Bild kommt */
function useSeen<T extends Element>(threshold: number) {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { setSeen(true); observer.disconnect(); }
    }, { threshold });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, [threshold]);
  return [ref, seen] as const;
}

const Question: React.FC<{ question: string; answer: string }> = ({ question, answer }) => {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="border-t border-slate-300 last:border-b">
      <h3>
        <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} className="flex w-full cursor-pointer items-center justify-between gap-4 py-4 text-left text-lg font-semibold hover:text-emerald-800">
          {question}
          <Plus aria-hidden="true" className={`size-5 shrink-0 transition-transform duration-300 motion-reduce:transition-none ${open ? "rotate-45" : ""}`} />
        </button>
      </h3>
      <div id={id} className={`grid transition-[grid-template-rows,visibility] duration-300 motion-reduce:transition-none ${open ? "visible grid-rows-[1fr]" : "invisible grid-rows-[0fr]"}`}>
        <div className="overflow-hidden"><p className="max-w-prose pb-5 text-slate-700">{answer}</p></div>
      </div>
    </div>
  );
};

interface WelcomePageProps {
  /** Formular zum Anmelden oder Registrieren */
  children: React.ReactNode;
  onChoose: (offer: TrainerOffer) => void;
  onOpenLegal: (type: LegalType) => void;
}

/** Startseite für nicht angemeldete Besucher, aufgebaut wie ein Trainingsplan */
export function WelcomePage({ children, onChoose, onOpenLegal }: WelcomePageProps) {
  const [tableRef, tableSeen] = useSeen<HTMLTableElement>(0.15);
  const [pitchRef, pitchSeen] = useSeen<SVGSVGElement>(0.3);
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="border-b border-slate-300">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3 sm:px-8">
          <span className="flex items-center gap-3 text-xl font-extrabold tracking-tight">
            <img src="https://i.postimg.cc/50VWc56S/8146469B-2904-4F27-866C-3FFAC116FFD3-1-102-o.jpg" alt="" className="h-10 w-auto rounded-lg object-contain" referrerPolicy="no-referrer" />
            <span>Coach<span className="text-emerald-700">Canvas</span></span>
          </span>
          <a href="#angebote" onClick={scrollToOffers} className="py-2 font-semibold underline underline-offset-4 hover:text-emerald-800">Angebote</a>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 sm:px-8">
        {/* Am Handy: Einleitung, Anmeldung, Balken. Am Computer steht die Anmeldung rechts daneben. */}
        <div className="grid gap-x-16 gap-y-8 py-8 lg:grid-cols-[1fr_21rem] lg:grid-rows-[auto_1fr] lg:py-14">
          <div>
            <h1 aria-label={HEADLINE.join(" ")} className="text-[2.6rem] font-bold leading-[1.05] tracking-tight text-balance sm:text-7xl">
              {HEADLINE.map((word, i) => (
                <React.Fragment key={word}><span aria-hidden="true" className="word-rise inline-block overflow-hidden pb-[0.12em] align-bottom"><span style={{ animationDelay: `${i * 90}ms` }}>{word}</span></span>{" "}</React.Fragment>
              ))}
            </h1>
            <p className="mt-4 max-w-xl text-lg text-slate-700 sm:text-xl">So sieht eine Einheit aus, wenn du sie mit CoachCanvas planst. Die Übungen nimmst du aus der Sammlung oder zeichnest sie selbst.</p>
          </div>
          <div id="konto" className="scroll-mt-4 self-start lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <div className="mx-auto max-w-md space-y-4 rounded-lg bg-slate-100 p-5 sm:p-6">{children}</div>
          </div>
          <div className="lg:self-end"><SessionBar /></div>
        </div>

        <div className="pt-6 lg:pt-10"><SessionTimeline /></div>

        <section id="angebote" aria-labelledby="angebote-titel" className="scroll-mt-4 border-t-4 border-slate-900 pb-14 pt-8">
          <h2 id="angebote-titel" className="text-3xl font-bold tracking-tight">Was du bekommst</h2>
          <table ref={tableRef} data-seen={tableSeen} className="offer-table mt-6 w-full table-fixed text-left">
            <thead>
              <tr className="align-top">
                <td className="hidden sm:table-cell" />
                {COLUMNS.map((column) => (
                  <th key={column} scope="col" className={`px-2 py-4 font-normal sm:w-44 sm:px-4 ${column === "verein" ? "bg-emerald-50" : ""}`}>
                    <span className="block text-xl font-bold sm:text-2xl">{column === "verein" ? "Verein" : OFFER_NAMES[column]}</span>
                    <span className="block text-sm text-slate-600">{column === "verein" ? "für alle Trainer" : "für dich"}</span>
                    <span className="mt-2 block font-semibold">
                      {column === "verein" ? <span className="inline-block border border-transparent py-0.5 text-sm">auf Anfrage</span> : OFFER_PRICES[column] || <Placeholder>Preis folgt</Placeholder>}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {OFFER_ROWS.map(([name, from], row) => (
                <React.Fragment key={name}>
                  {/* Am Handy steht der Name in einer eigenen Zeile über den Haken */}
                  <tr className="border-t border-slate-300 sm:hidden"><th colSpan={3} scope="colgroup" className="px-2 pt-3 font-medium">{name}</th></tr>
                  <tr className="sm:border-t sm:border-slate-300">
                    <th scope="row" className="hidden py-3 pr-4 font-medium sm:table-cell">{name}</th>
                    {COLUMNS.map((column, i) => (
                      <td key={column} className={`px-2 py-2 sm:px-4 sm:py-3 ${column === "verein" ? "bg-emerald-50" : ""}`}>
                        {i >= COLUMNS.indexOf(from) ? <Check role="img" aria-label="dabei" style={{ "--row": row } as React.CSSProperties} className="offer-tick size-5 text-emerald-700" strokeWidth={3} /> : <span className="text-sm text-slate-500">nein</span>}
                      </td>
                    ))}
                  </tr>
                </React.Fragment>
              ))}
              <tr className="border-t border-slate-300">
                <td className="hidden sm:table-cell" />
                {TRAINER_OFFERS.map((offer) => (
                  <td key={offer} className="px-0.5 py-5 sm:px-4">
                    <button type="button" aria-label={`${OFFER_NAMES[offer]} anfragen`} onClick={() => onChoose(offer)} className={`${button} cursor-pointer bg-emerald-700 text-white hover:bg-emerald-800`}>Anfragen</button>
                  </td>
                ))}
                <td className="bg-emerald-50 px-0.5 py-5 sm:px-4">
                  <button type="button" aria-label="Zum Angebot für Vereine" onClick={() => scrollToId("vereine")} className={`${button} cursor-pointer border border-emerald-700 text-emerald-800 hover:bg-emerald-100`}>Ansehen</button>
                </td>
              </tr>
            </tbody>
          </table>
          <p className="mt-6 max-w-2xl text-slate-700">Wenn du anfragst, legst du dabei dein Konto an. Das ist unverbindlich. Ich melde mich, wir klären Laufzeit und Rechnung, dann schalte ich dich frei.</p>
        </section>
      </main>

      <section id="vereine" aria-labelledby="vereine-titel" className="relative overflow-hidden bg-[#15803d] text-white">
        <svg ref={pitchRef} data-seen={pitchSeen} aria-hidden="true" viewBox="0 0 1200 480" preserveAspectRatio="xMidYMid slice" className="pitch-lines absolute inset-0 h-full w-full fill-none stroke-white/45 stroke-[3]">
          <path pathLength={1} d="M40 30H1160V450H40Z" />
          <path className="hidden sm:block" pathLength={1} d="M820 30V450" />
          <path className="hidden sm:block" pathLength={1} d="M820 130a110 110 0 0 1 0 220a110 110 0 0 1 0-220" />
        </svg>
        <div className="relative mx-auto max-w-6xl px-10 py-16 sm:px-20 sm:py-24">
          <h2 id="vereine-titel" className="max-w-lg text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl">Ihr seid mehrere Trainer im Verein?</h2>
          <p className="mt-4 max-w-md text-lg">Dann bekommt jeder von euch alle Bereiche. Schreib mir, wie viele Trainer und Mannschaften ihr habt, und ich mache euch ein Angebot.</p>
          <div className="mt-7">
            {CLUB_CONTACT_EMAIL
              ? <a href={clubRequestLink(CLUB_CONTACT_EMAIL)} className={`${clubButton} hover:bg-green-50`}>Als Verein schreiben</a>
              : <button type="button" disabled className={clubButton}>Als Verein schreiben</button>}
            <p className="mt-3">{CLUB_CONTACT_EMAIL ? <span className="select-all font-semibold">{CLUB_CONTACT_EMAIL}</span> : <Placeholder>E-Mail-Adresse folgt</Placeholder>}</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="fragen-titel" className="mx-auto grid max-w-6xl gap-6 px-5 py-14 sm:px-8 lg:grid-cols-[1fr_2fr] lg:py-20">
        <h2 id="fragen-titel" className="text-3xl font-bold tracking-tight">Vorher noch Fragen?</h2>
        <div>{QUESTIONS.map(([question, answer]) => <Question key={question} question={question} answer={answer} />)}</div>
      </section>

      <footer className="border-t border-slate-300">
        <div className="mx-auto flex max-w-6xl flex-wrap gap-x-6 px-5 py-4 text-sm sm:px-8">
          {LEGAL.map(([type, label]) => <button key={type} type="button" onClick={() => onOpenLegal(type)} className="min-h-9 cursor-pointer underline underline-offset-2 hover:text-emerald-800">{label}</button>)}
        </div>
      </footer>
    </div>
  );
}
