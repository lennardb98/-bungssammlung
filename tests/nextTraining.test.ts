import test from "node:test";
import assert from "node:assert/strict";
import type { Exercise, PeriodizationPlan, TrainingSession } from "../types";
import { buildWeekStrip, findLastSession, findNextSession, getSessionParts, pickHeroPart } from "../src/lib/nextTraining";

const s = (id: string, date: string, extra: Partial<TrainingSession> = {}) =>
  ({ id, date, team: "U15", notes: "", exerciseIds: [], createdAt: 1, ...extra }) as TrainingSession;

test("nächste Einheit: früheste ab heute, nur eigene Mannschaft", () => {
  const all = [s("spaet", "2027-01-05"), s("alt", "2026-12-20"), s("fremd", "2026-12-28", { team: "U16" }), s("neu", "2026-12-29", { team: " u15 " })];
  assert.equal(findNextSession(all, "U15", "2026-12-27")?.id, "neu");
  assert.equal(findNextSession([s("heute", "2026-12-27"), ...all], "U15", "2026-12-27")?.id, "heute");
  assert.equal(findNextSession(all, "U14", "2026-12-27"), null);
});

test("Rückblick nimmt nie eine künftige Einheit", () => {
  const all = [s("zukunft", "2027-01-05"), s("a", "2026-12-20"), s("b", "2026-12-22")];
  assert.equal(findLastSession(all, "U15", "2026-12-27", 1439)?.id, "b");
});

test("Rückblick fragt erst nach dem Training", () => {
  const last = (today: Partial<TrainingSession>, clock: number) =>
    findLastSession([s("vorher", "2026-12-25"), s("heute", "2026-12-27", today)], "U15", "2026-12-27", clock)?.id;
  const planned = { startTime: "18:00", exerciseIds: ["a", ["b", "c"]], exerciseDurations: { a: 15, b: 20, c: 30 } };
  assert.equal(last(planned, 18 * 60 + 44), "vorher");
  assert.equal(last(planned, 18 * 60 + 45), "heute");
  assert.equal(last({ startTime: "10:00" }, 11 * 60 + 30), "heute");
  assert.equal(last({}, 19 * 60 + 59), "vorher");
  assert.equal(last({}, 20 * 60), "heute");
});

test("Übungen: Gruppen, Freitext, Kopien und PDF-Anhänge", () => {
  const ex = [{ id: "e1", name: "Rondo", imageCropped: "zoom", image: "voll" }, { id: "e2", name: "Spiel", image: "bild2" }] as Exercise[];
  const session = s("x", "2026-12-29", {
    exerciseIds: ["e1", ["e2-split-1", "text:ft_1:Torschuss"], "weg"],
    exerciseDurations: { e1: 15, "e2-split-1": 30 },
    exerciseCategories: { e1: "aufwaermen" },
    exerciseSketches: { "text:ft_1:Torschuss": "data:application/pdf;base64,AA" },
  });
  const parts = getSessionParts(session, ex);
  assert.deepEqual(parts.map((p) => p.title), ["Rondo", "Spiel", "Torschuss", "Übung nicht verfügbar"]);
  assert.equal(parts[0].image, "zoom");
  assert.equal(parts[2].image, undefined);
  assert.equal(pickHeroPart(parts)?.title, "Spiel");
});

test("Wochenstreifen: Einheiten und Spiele aus dem Plan", () => {
  const plan = {
    startDate: "2026-12-28",
    weeks: [{ id: "w", weekNumber: 1, calendarWeek: 53, trainingDays: [{ dayName: "Samstag", type: "match", date: "2027-01-02" }] }],
  } as unknown as PeriodizationPlan;
  const strip = buildWeekStrip("2026-12-29", "U15", [s("a", "2026-12-29")], plan);
  assert.equal(strip.length, 7);
  assert.equal(strip[0].date, "2026-12-28");
  assert.equal(strip[1].sessions.length, 1);
  assert.deepEqual(strip.filter((d) => d.isMatch).map((d) => d.date), ["2027-01-02"]);
});
