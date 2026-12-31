import test from "node:test";
import assert from "node:assert/strict";
import { playerOverview, seasonLabel, seasonOf, seasonsIn, sortOverview } from "../src/lib/playerOverview";

const MIN = 60000;
const player = (id: string, n: string, name: string): any => ({ id, n, name, pos: "Feld" });
const game = (id: string, date: string, dur: number, played: Record<string, [number, boolean]>): any => ({
  id, date, opp: "Gegner " + id, dur: dur * MIN, size: 9, savedAt: 1, log: [],
  players: Object.entries(played).map(([pid, [min, start]]) => ({ id: pid, n: "", name: pid, ms: min * MIN, start, ins: 0, outs: 0 })),
});
const unit = (sessionId: string, date: string, status: Record<string, string>): any => ({ sessionId, date, status, updatedAt: 1 });

const kader = [player("a", "7", "Anna"), player("b", "10", "Ben"), player("c", "", "Cem")];
const games = [
  game("1", "2026-09-05", 60, { a: [60, true], b: [15, false], x: [40, true] }),
  game("2", "2026-10-03", 40, { a: [20, true], b: [0, false] }),
  game("alt", "2026-05-02", 60, { a: [30, true] }),
];
const units = [
  unit("u1", "2026-09-01", { a: "da", b: "fehlt" }),
  unit("u2", "2026-09-08", { a: "da", b: "entschuldigt" }),
  unit("u3", "2026-09-15", { a: "fehlt", b: "da" }),
  unit("leer", "2027-08-01", {}),
];

test("Saison wechselt am 1. Juli", () => {
  assert.equal(seasonOf("2026-06-30"), 2025);
  assert.equal(seasonOf("2026-07-01"), 2026);
  assert.equal(seasonOf(""), null);
  assert.equal(seasonLabel(2026), "Saison 26/27");
  assert.equal(seasonLabel(2099), "Saison 99/00");
  assert.deepEqual(seasonsIn(games, units), [2026, 2025]);
});

test("Minuten, Einsätze, Startelf und Anteil pro Spieler", () => {
  const { current, games: count, sessions } = playerOverview(kader, games, units, 2026);
  const [a, b, c] = current;
  assert.equal(count, 2);
  assert.equal(sessions, 3);
  assert.deepEqual([a.ms / MIN, a.apps, a.starts, a.share], [80, 2, 2, 0.8]);
  assert.deepEqual([b.ms / MIN, b.apps, b.starts, b.share], [15, 1, 0, 0.15]);
  assert.deepEqual([c.ms, c.share, c.quote], [0, null, null]);
  assert.deepEqual(a.games.map((g) => g.id), ["2", "1"]);
});

test("Trainingsquote wie bisher: Da geteilt durch erfasste Einheiten", () => {
  const [a, b] = playerOverview(kader, games, units, 2026).current;
  assert.equal(Math.round(a.quote! * 100), 67);
  assert.deepEqual(b.training, { da: 1, entschuldigt: 1, fehlt: 1 });
  assert.deepEqual(b.missed.map((m) => m.id), ["u2", "u1"]);
});

test("Ohne Saison zählt alles, ehemalige Spieler stehen getrennt", () => {
  const all = playerOverview(kader, games, units);
  assert.equal(all.current[0].ms / MIN, 110);
  assert.deepEqual(all.former.map((p) => [p.id, p.ms / MIN]), [["x", 40]]);
  assert.deepEqual(playerOverview(kader, games, units, 2025).former, []);
});

test("Sortieren: Spieler ohne Wert immer am Ende", () => {
  const { current } = playerOverview(kader, games, units, 2026);
  const names = (by: any, desc: boolean) => sortOverview(current, by, desc).map((r) => r.name);
  assert.deepEqual(names("ms", true), ["Anna", "Ben", "Cem"]);
  assert.deepEqual(names("ms", false), ["Ben", "Anna", "Cem"]);
  assert.deepEqual(names("quote", false), ["Ben", "Anna", "Cem"]);
  assert.deepEqual(names("n", true), ["Ben", "Anna", "Cem"]);
  assert.deepEqual(names("name", true), ["Cem", "Ben", "Anna"]);
});
