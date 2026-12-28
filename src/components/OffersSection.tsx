import React from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CLUB_CONTACT_EMAIL, CLUB_FEATURES, OFFER_NAMES, OFFER_PRICES, TRAINER_OFFERS, clubRequestLink, type TrainerOffer } from "../lib/offers";

const Placeholder = ({ children }: { children: React.ReactNode }) => (
  <span className="inline-block rounded-lg border border-dashed border-amber-400 bg-amber-50 px-2.5 py-1 text-sm font-semibold text-amber-900">{children}</span>
);

const Features = ({ items, className = "" }: { items: string[]; className?: string }) => (
  <ul className={`space-y-3 ${className}`}>
    {items.map((item) => (
      <li key={item} className="flex gap-2.5 text-sm text-slate-900">
        <Check className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
        <span>{item}</span>
      </li>
    ))}
  </ul>
);

/** Angebote für Einzeltrainer und Vereine auf der Startseite für nicht angemeldete Besucher */
export function OffersSection({ onChoose }: { onChoose: (offer: TrainerOffer) => void }) {
  return (
    <section id="angebote" aria-labelledby="angebote-titel" className="scroll-mt-6 space-y-10">
      <div className="space-y-5">
        <div>
          <h2 id="angebote-titel" className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Für einzelne Trainer</h2>
          <p className="mt-1 text-slate-600">Du planst dein Training selbst und suchst passende Übungen.</p>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          {TRAINER_OFFERS.map(({ id, text, features }) => (
            <div key={id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
              <h3 className="text-xl font-bold text-slate-900">{OFFER_NAMES[id]}</h3>
              <p className="mt-1 text-sm text-slate-600">{text}</p>
              <p className="mt-4 text-2xl font-bold text-slate-900">{OFFER_PRICES[id] || <Placeholder>Preis folgt</Placeholder>}</p>
              <Features items={features} className="mt-5 mb-6 flex-1" />
              <Button className="h-11 w-full bg-emerald-700 text-white hover:bg-emerald-800" onClick={() => onChoose(id)}>{OFFER_NAMES[id]} anfragen</Button>
            </div>
          ))}
        </div>
        <p className="text-sm text-slate-600">
          Du registrierst dich mit deinem Wunsch. Danach melden wir uns, klären Laufzeit und Rechnung und schalten dein Konto frei. Die Registrierung ist unverbindlich.
        </p>
      </div>

      <div className="grid gap-6 rounded-2xl bg-slate-900 p-6 sm:p-8 md:grid-cols-2 md:gap-10">
        <div className="flex flex-col items-start">
          <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">Für Vereine</h2>
          <p className="mt-2 text-slate-300">Alle Bereiche von CoachCanvas für eure Trainer und Mannschaften. Schreib uns, wie viele ihr seid, dann bekommt ihr ein Angebot.</p>
          <div className="mt-6 w-full">
            {CLUB_CONTACT_EMAIL ? (
              <>
                <a href={clubRequestLink(CLUB_CONTACT_EMAIL)} className="flex h-11 w-full items-center justify-center rounded-lg bg-white px-5 text-sm font-semibold text-slate-900 hover:bg-slate-100 sm:w-fit">Als Verein anfragen</a>
                <p className="mt-3 text-sm text-slate-300">Oder direkt an <span className="select-all font-medium text-white">{CLUB_CONTACT_EMAIL}</span></p>
              </>
            ) : (
              <>
                <button type="button" disabled className="flex h-11 w-full items-center justify-center rounded-lg bg-white px-5 text-sm font-semibold text-slate-900 sm:w-fit">Als Verein anfragen</button>
                <p className="mt-3"><Placeholder>E-Mail-Adresse folgt</Placeholder></p>
              </>
            )}
          </div>
        </div>
        <div className="rounded-xl bg-white p-5"><Features items={CLUB_FEATURES} /></div>
      </div>
    </section>
  );
}
