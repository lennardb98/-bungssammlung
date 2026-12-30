/**
 * Spielerübersicht: Einsatzminuten (Spielzeit-Archiv) und Trainingsbeteiligung (Anwesenheit) pro Spieler.
 * Beide Quellen verwenden die Spieler-ID aus dem Mannschaftskader.
 */
import type { ArchivedGame } from "../../lib/spielzeitStore";
import type { AttendanceStatus, KaderPlayer, TeamAttendance } from "../../lib/teamKaderStore";

export interface PlayerGame {
  id: string;
  date: string;
  opp: string;
  ms: number;
  start: boolean;
}

export interface PlayerSummary {
  id: string;
  n: string;
  name: string;
  /** Alle gespeicherten Spiele, bei denen der Spieler im Kader stand, neueste zuerst. */
  games: PlayerGame[];
  ms: number;
  apps: number;
  starts: number;
  /** Anteil an der Spielzeit dieser Spiele (0 bis 1). Ohne Spiele: null. */
  share: number | null;
  training: Record<AttendanceStatus, number>;
  /** „Da“ geteilt durch alle erfassten Einheiten des Spielers (0 bis 1). Ohne Einheiten: null. */
  quote: number | null;
  /** Einheiten, bei denen der Spieler nicht da war, neueste zuerst. */
  missed: { id: string; date: string; status: AttendanceStatus }[];
}

/** Startjahr der Saison (1. Juli bis 30. Juni). Unlesbares Datum: null. */
export function seasonOf(date?: string | null): number | null {
  const m = /^(\d{4})-(\d{2})-\d{2}/.exec(date || "");
  if (!m) return null;
  return Number(m[2]) >= 7 ? Number(m[1]) : Number(m[1]) - 1;
}

const two = (year: number) => String(year % 100).padStart(2, "0");
export const seasonLabel = (year: number) => `Saison ${two(year)}/${two(year + 1)}`;

/** Einheiten, in denen für mindestens einen Spieler etwas erfasst ist. */
export const recordedSessions = (list: TeamAttendance[]) => list.filter((a) => Object.keys(a.status || {}).length > 0);

/** Saisons, zu denen es Spiele oder erfasste Einheiten gibt, neueste zuerst. */
export function seasonsIn(games: ArchivedGame[], attendance: TeamAttendance[]): number[] {
  const years = [...games, ...recordedSessions(attendance)].map((x) => seasonOf(x.date)).filter((y): y is number => y !== null);
  return [...new Set(years)].sort((a, b) => b - a);
}

const newestFirst = (a: { date: string }, b: { date: string }) => String(b.date).localeCompare(String(a.date));

function summarize(player: { id: string; n: string; name: string }, games: ArchivedGame[], sessions: TeamAttendance[]): PlayerSummary {
  const own: PlayerGame[] = [];
  let possible = 0;
  for (const g of games) {
    const p = (g.players || []).find((x) => x.id === player.id);
    if (!p) continue;
    own.push({ id: g.id, date: g.date, opp: g.opp || "", ms: p.ms || 0, start: !!p.start });
    possible += g.dur || 0;
  }
  const training: Record<AttendanceStatus, number> = { da: 0, entschuldigt: 0, fehlt: 0 };
  const missed: PlayerSummary["missed"] = [];
  for (const a of sessions) {
    const status = a.status?.[player.id];
    if (!status) continue;
    training[status]++;
    if (status !== "da") missed.push({ id: a.sessionId, date: a.date, status });
  }
  const ms = own.reduce((sum, g) => sum + g.ms, 0);
  const total = training.da + training.entschuldigt + training.fehlt;
  return {
    id: player.id,
    n: player.n,
    name: player.name,
    games: own.sort(newestFirst),
    ms,
    apps: own.filter((g) => g.ms > 0).length,
    starts: own.filter((g) => g.start).length,
    share: possible ? Math.min(1, ms / possible) : null,
    training,
    quote: total ? training.da / total : null,
    missed: missed.sort(newestFirst),
  };
}

/**
 * Übersicht für den Kader. `former` sind Spieler, die nicht mehr im Kader stehen, aber gespielt haben.
 * Ohne `season` zählt alles.
 */
export function playerOverview(players: KaderPlayer[], games: ArchivedGame[], attendance: TeamAttendance[], season: number | null = null) {
  const inSeason = (x: { date: string }) => season === null || seasonOf(x.date) === season;
  const g = games.filter(inSeason);
  const s = recordedSessions(attendance).filter(inSeason);
  const known = new Set(players.map((p) => p.id));
  const former = new Map<string, { id: string; n: string; name: string }>();
  for (const game of g.slice().sort(newestFirst))
    for (const p of game.players || []) if (p.ms > 0 && !known.has(p.id) && !former.has(p.id)) former.set(p.id, p);
  return {
    games: g.length,
    sessions: s.length,
    current: players.map((p) => summarize(p, g, s)),
    former: [...former.values()].map((p) => summarize(p, g, s)),
  };
}

export type OverviewSort = "n" | "name" | "ms" | "apps" | "starts" | "avg" | "quote";

/** Spieler ohne Wert stehen immer am Ende, egal in welche Richtung sortiert wird. */
export function sortOverview(rows: PlayerSummary[], by: OverviewSort, descending: boolean): PlayerSummary[] {
  const value = (r: PlayerSummary): number | string | null => {
    if (by === "name") return r.name;
    if (by === "n") return Number.isNaN(parseInt(r.n, 10)) ? null : parseInt(r.n, 10);
    if (by === "quote") return r.quote;
    if (by === "avg") return r.apps ? r.ms / r.apps : null;
    return r.games.length ? r[by] : null;
  };
  return rows.slice().sort((a, b) => {
    const x = value(a);
    const y = value(b);
    if (x === null || y === null) return Number(x === null) - Number(y === null) || a.name.localeCompare(b.name, "de");
    const d = typeof x === "string" ? x.localeCompare(String(y), "de") : x - Number(y);
    return (descending ? -d : d) || a.name.localeCompare(b.name, "de");
  });
}
