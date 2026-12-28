import test from "node:test";
import assert from "node:assert/strict";
import type { Exercise, TrainingSession } from "../types";
import { buildTimeline, currentUnit, groupTimeline, timelineLabel } from "../src/lib/sessionTimeline";
import { calculateCategoryDurationsFromExercises } from "../src/lib/sessionUtils";

const ex = [
  { id: "a", name: "Rondo", phase: "Aufwärmen" },
  { id: "b", name: "Flanken", type: "Technik" },
  { id: "c", name: "Torschuss", type: "Technik" },
  { id: "d", name: "Turnier", type: "Spielform" },
] as Exercise[];
const s = (extra: Partial<TrainingSession>) => ({ id: "x", date: "2026-12-29", notes: "", createdAt: 1, exerciseIds: [], ...extra }) as TrainingSession;
const full = s({ startTime: "18:00", exerciseIds: ["a", "b", ["c", "d"], "d"], exerciseDurations: { a: 15, b: 10, c: 20, d: 15 } });

test("Uhrzeiten zählen ab Beginn, parallele Gruppen zählen einmal mit der längsten Dauer", () => {
  const t = buildTimeline(full, ex);
  assert.deepEqual(t.map((u) => [u.title, u.category, u.minutes, u.from]), [
    ["Rondo", "aufwaermen", 15, 0], ["Flanken", "ueben", 10, 15], ["Gruppen-Split", "ueben", 20, 25], ["Turnier", "spielen", 15, 45],
  ]);
  assert.equal(timelineLabel(t[1], "18:00"), "18:15 Uhr, Üben, 10 Min.");
  assert.equal(timelineLabel(t[1]), "Minute 15 bis 25, Üben");
});

test("über Mitternacht und ungültiger Beginn", () => {
  const t = buildTimeline(full, ex);
  assert.equal(timelineLabel(t[1], "23:50"), "00:05 Uhr, Üben, 10 Min.");
  assert.equal(timelineLabel(t[1], "abends"), "Minute 15 bis 25, Üben");
});

test("nach einer Übung ohne Dauer steht keine Uhrzeit mehr, statt einer falschen", () => {
  const t = buildTimeline(s({ exerciseIds: ["a", "b", "d"], exerciseDurations: { a: 15, d: 20 } }), ex);
  assert.deepEqual(t.map((u) => u.from), [0, 15, null]);
  assert.equal(timelineLabel(t[1], "18:00"), "18:15 Uhr, Üben");
  assert.equal(timelineLabel(t[2], "18:00"), "Spielen, 20 Min.");
});

test("laufende Übung nur am Tag der Einheit und nur mit Beginn", () => {
  const t = buildTimeline(full, ex);
  const at = (h: number, m: number, day = 29) => currentUnit(t, "2026-12-29", "18:00", new Date(2026, 11, day, h, m))?.title;
  assert.deepEqual([at(17, 59), at(18, 0), at(18, 14), at(18, 15), at(18, 59), at(19, 0)], [undefined, "Rondo", "Rondo", "Flanken", "Turnier", undefined]);
  assert.equal(at(18, 20, 30), undefined);
  assert.equal(currentUnit(t, "2026-12-29", "", new Date(2026, 11, 29, 18, 5)), null);
  assert.equal(currentUnit(buildTimeline(s({ exerciseIds: ["a", "b"] }), ex), "2026-12-29", "18:00", new Date(2026, 11, 29, 18, 5)), null);
});

test("aufeinanderfolgende gleiche Inhalte bilden einen Abschnitt", () => {
  const g = groupTimeline(buildTimeline(full, ex));
  assert.deepEqual(g.map((x) => [x.category, x.minutes, x.units.map((u) => u.index)]), [["aufwaermen", 15, [0]], ["ueben", 30, [1, 2]], ["spielen", 15, [3]]]);
});

test("Einteilung passt zur Summe der Trainingszeit, auch bei eigener Zuordnung und leeren Plätzen", () => {
  const session = s({ exerciseIds: ["a", "", "b", "text:ft_1:Lauf", "weg"], exerciseDurations: { a: 15, b: 10, "text:ft_1:Lauf": 5, weg: 7 }, exerciseCategories: { b: "spielen", "text:ft_1:Lauf": "athletik" } });
  const t = buildTimeline(session, ex);
  assert.deepEqual(t.map((u) => u.index), [0, 2, 3, 4]);
  assert.equal(t[2].title, "Lauf");
  const sums = { aufwaermen: 0, athletik: 0, spielen: 0, ueben: 0 };
  t.forEach((u) => { sums[u.category] += u.minutes; });
  assert.deepEqual(sums, calculateCategoryDurationsFromExercises(session.exerciseIds, session.exerciseDurations, ex, session.exerciseCategories));
});
