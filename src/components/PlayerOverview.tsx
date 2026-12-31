/**
 * Spielerübersicht im Kader: Einsatzminuten aus dem Spielzeit-Archiv und Trainingsbeteiligung
 * aus der Anwesenheit. Nur in der App, nicht in Teilen-Links und Ausdrucken (siehe Datenschutzerklärung).
 */
import React, { useEffect, useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { KaderPlayer, TeamAttendance, subscribeTeamAttendance, subscribeTeamGames } from "@/lib/teamKaderStore";
import type { ArchivedGame } from "@/lib/spielzeitStore";
import { OverviewSort, PlayerSummary, playerOverview, seasonLabel, seasonsIn, sortOverview } from "../lib/playerOverview";

const deDate = (iso: string) => {
  const [y, m, d] = String(iso).split("-");
  return d && m && y ? `${d}.${m}.${y}` : String(iso);
};
const min = (ms: number) => Math.round(ms / 60000);
const percent = (v: number) => `${Math.round(v * 100)} %`;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

type Loaded<T> = T[] | "error" | null;

const COLUMNS: { id: OverviewSort; label: string; className: string; descending: boolean }[] = [
  { id: "n", label: "Nr.", className: "w-9 text-left sm:w-12", descending: false },
  { id: "name", label: "Name", className: "text-left", descending: false },
  { id: "ms", label: "Minuten", className: "w-[4.75rem] text-right sm:w-36", descending: true },
  { id: "apps", label: "Einsätze", className: "hidden w-24 text-right md:table-cell", descending: true },
  { id: "starts", label: "Startelf", className: "hidden w-24 text-right md:table-cell", descending: true },
  { id: "avg", label: "Ø Min.", className: "hidden w-20 text-right md:table-cell", descending: true },
  { id: "quote", label: "Training", className: "w-[4.75rem] text-right sm:w-36", descending: true },
];

/** Zelle über die ganze Breite. Am Handy sind drei Spalten ausgeblendet, sie dürfen dort nicht mitzählen. */
function WideCell({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <>
      <td colSpan={COLUMNS.length - 3} className={`md:hidden ${className}`}>{children}</td>
      <td colSpan={COLUMNS.length} className={`hidden md:table-cell ${className}`}>{children}</td>
    </>
  );
}

function Bar({ value }: { value: number }) {
  return (
    <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
      <i className="block h-full rounded-full bg-emerald-600" style={{ width: `${value * 100}%` }} />
    </span>
  );
}

export function PlayerOverview({ teamId, players }: { teamId: string; players: KaderPlayer[] }) {
  const [games, setGames] = useState<Loaded<ArchivedGame>>(null);
  const [attendance, setAttendance] = useState<Loaded<TeamAttendance>>(null);
  /** undefined: neueste Saison, null: alle Saisons */
  const [chosen, setChosen] = useState<number | null | undefined>(undefined);
  const [sort, setSort] = useState<{ by: OverviewSort; descending: boolean }>({ by: "ms", descending: true });
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    setGames(null);
    setAttendance(null);
    setChosen(undefined);
    setOpen(null);
    const offGames = subscribeTeamGames(teamId, setGames, (err) => {
      console.warn("Spielerübersicht: Spielzeit-Archiv nicht lesbar", err);
      setGames("error");
    });
    const offAttendance = subscribeTeamAttendance(teamId, setAttendance, (err) => {
      console.warn("Spielerübersicht: Anwesenheit nicht lesbar", err);
      setAttendance("error");
    });
    return () => {
      offGames();
      offAttendance();
    };
  }, [teamId]);

  const gameList = Array.isArray(games) ? games : [];
  const attendanceList = Array.isArray(attendance) ? attendance : [];
  const seasons = useMemo(() => seasonsIn(gameList, attendanceList), [games, attendance]);
  const season = chosen === undefined || (chosen !== null && !seasons.includes(chosen)) ? seasons[0] ?? null : chosen;
  const data = useMemo(() => playerOverview(players, gameList, attendanceList, season), [players, games, attendance, season]);

  if (!games || !attendance) return <p className="rounded-2xl border border-slate-200/80 bg-white p-5 text-sm text-slate-500">Übersicht wird geladen …</p>;

  const rows = sortOverview(data.current, sort.by, sort.descending);
  const former = sortOverview(data.former, "ms", true);

  const row = (p: PlayerSummary) => {
    const isOpen = open === p.id;
    return (
      <React.Fragment key={p.id}>
        <tr onClick={() => setOpen(isOpen ? null : p.id)} className={`cursor-pointer hover:bg-slate-50 ${isOpen ? "" : "border-b border-slate-100"}`}>
          <td className="py-2.5 pr-2 text-slate-600">{p.n}</td>
          <td className="py-2.5 pr-2">
            <button type="button" aria-expanded={isOpen} className="flex w-full cursor-pointer items-center gap-1 text-left font-medium text-slate-900">
              <span className="min-w-0 break-words">{p.name}</span>
              <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 ${isOpen ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>
          </td>
          <td className="py-2.5 pl-2 text-right font-semibold tabular-nums text-slate-900 sm:pl-6">
            {p.share === null ? "–" : min(p.ms)}
            {p.share !== null && <Bar value={p.share} />}
          </td>
          <td className="hidden py-2.5 text-right tabular-nums md:table-cell">{p.games.length ? p.apps : "–"}</td>
          <td className="hidden py-2.5 text-right tabular-nums md:table-cell">{p.games.length ? p.starts : "–"}</td>
          <td className="hidden py-2.5 text-right tabular-nums md:table-cell">{p.apps ? min(p.ms / p.apps) : "–"}</td>
          <td className="py-2.5 pl-3 text-right font-semibold tabular-nums text-slate-900 sm:pl-6">
            {p.quote === null ? "–" : percent(p.quote)}
            {p.quote !== null && <Bar value={p.quote} />}
          </td>
        </tr>
        {isOpen && (
          <tr className="border-b border-slate-100">
            <WideCell className="pb-3">
              <PlayerDetails p={p} />
            </WideCell>
          </tr>
        )}
      </React.Fragment>
    );
  };

  return (
    <section className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-slate-900">
          Spielerübersicht{" "}
          <span className="block text-sm font-medium text-slate-600 sm:inline">
            {seasons.length === 1 && `${seasonLabel(seasons[0])} · `}
            {plural(data.games, "Spiel", "Spiele")} · {plural(data.sessions, "Training", "Trainings")} erfasst
          </span>
        </h2>
        {seasons.length > 1 && (
          <select
            value={season ?? "alle"}
            onChange={(e) => setChosen(e.target.value === "alle" ? null : Number(e.target.value))}
            aria-label="Saison wählen"
            className="h-9 cursor-pointer rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800"
          >
            {seasons.map((y) => (
              <option key={y} value={y}>{seasonLabel(y)}</option>
            ))}
            <option value="alle">Alle Saisons</option>
          </select>
        )}
      </div>

      {games === "error" && <p className="text-sm font-semibold text-rose-600">Die gespeicherten Spiele konnten nicht geladen werden.</p>}
      {attendance === "error" && <p className="text-sm font-semibold text-rose-600">Die Anwesenheit konnte nicht geladen werden.</p>}
      {games !== "error" && data.games === 0 && (
        <p className="text-sm text-slate-600">Noch keine Minuten: Im Spielzeit-Tracker diese Mannschaft wählen und nach dem Spiel unter „Auswertung“ auf „Spiel im Archiv speichern“ tippen.</p>
      )}
      {attendance !== "error" && data.sessions === 0 && (
        <p className="text-sm text-slate-600">Noch keine Anwesenheit: Im Kalender eine Einheit öffnen und unter „Anwesenheit“ die Spieler abhaken.</p>
      )}

      {players.length === 0 && former.length === 0 ? (
        <p className="text-sm text-slate-500">Noch keine Spieler eingetragen.</p>
      ) : (
        <table className="w-full table-fixed text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-600">
              {COLUMNS.map((c) => {
                const active = sort.by === c.id;
                return (
                  <th key={c.id} className={`p-0 font-semibold ${c.className}`} aria-sort={active ? (sort.descending ? "descending" : "ascending") : "none"}>
                    <button
                      type="button"
                      onClick={() => setSort({ by: c.id, descending: active ? !sort.descending : c.descending })}
                      className={`min-h-[44px] cursor-pointer whitespace-nowrap hover:text-slate-900 ${active ? "text-slate-900" : ""}`}
                    >
                      {c.label}
                      {active && <span aria-hidden="true"> {sort.descending ? "↓" : "↑"}</span>}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map(row)}
            {former.length > 0 && (
              <tr>
                <WideCell className="pb-1 pt-4 text-xs font-semibold text-slate-600">Nicht mehr im Kader</WideCell>
              </tr>
            )}
            {former.map(row)}
          </tbody>
        </table>
      )}

      <p className="text-xs text-slate-500">
        Balken bei Minuten: Anteil an der Spielzeit aller Spiele, bei denen der Spieler im Kader stand. Training: „Da“ geteilt durch alle erfassten Einheiten des Spielers.
      </p>
    </section>
  );
}

function PlayerDetails({ p }: { p: PlayerSummary }) {
  return (
    <div className="grid gap-4 rounded-xl bg-slate-50 p-3 sm:grid-cols-2 sm:p-4">
      <div>
        <h3 className="text-sm font-bold text-slate-900">Spiele</h3>
        {p.games.length === 0 ? (
          <p className="mt-1 text-sm text-slate-600">Kein gespeichertes Spiel.</p>
        ) : (
          <>
            <p className="mt-1 text-sm text-slate-600">
              {plural(p.apps, "Einsatz", "Einsätze")} · {p.starts}-mal Startelf
              {p.apps > 0 && ` · Ø ${min(p.ms / p.apps)} Min.`}
              {p.share !== null && ` · ${percent(p.share)} der Spielzeit`}
            </p>
            <ul className="mt-2 divide-y divide-slate-200 text-sm">
              {p.games.map((g) => (
                <li key={g.id} className="flex items-baseline justify-between gap-3 py-1.5">
                  <span className="min-w-0 break-words text-slate-800">
                    <span className="tabular-nums text-slate-600">{deDate(g.date)}</span> {g.opp ? `gegen ${g.opp}` : "ohne Gegner"}
                  </span>
                  <span className="shrink-0 tabular-nums text-slate-900">
                    {g.ms > 0 ? `${min(g.ms)} Min.${g.start ? "" : " (eingew.)"}` : "kein Einsatz"}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <div>
        <h3 className="text-sm font-bold text-slate-900">Training</h3>
        {p.quote === null ? (
          <p className="mt-1 text-sm text-slate-600">Keine Anwesenheit erfasst.</p>
        ) : (
          <>
            <p className="mt-1 text-sm text-slate-600">
              {p.training.da}-mal da · {p.training.entschuldigt}-mal entschuldigt · {p.training.fehlt}-mal gefehlt
            </p>
            {p.missed.length > 0 && (
              <ul className="mt-2 divide-y divide-slate-200 text-sm">
                {p.missed.map((m) => (
                  <li key={m.id} className="flex justify-between gap-3 py-1.5">
                    <span className="tabular-nums text-slate-600">{deDate(m.date)}</span>
                    <span className="text-slate-900">{m.status === "fehlt" ? "Fehlt" : "Entschuldigt"}</span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
}
