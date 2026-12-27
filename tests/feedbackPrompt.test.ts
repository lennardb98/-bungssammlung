import test from "node:test";
import assert from "node:assert/strict";
import type { Exercise, TrainingSession } from "../types";
import { findFeedbackPrompt } from "../src/lib/feedbackPrompt";

const s = (id: string, date: string, extra: Partial<TrainingSession> = {}) =>
  ({ id, date, team: "U15", notes: "", exerciseIds: ["e1", ["e2-split-1"]], createdAt: 1, ...extra }) as TrainingSession;
const ratedBy = (uid: string) => [{ id: "r", userId: uid, userName: "", rating: 5, createdAt: 1 }];
const exercises = [{ id: "e1", name: "Rondo" }, { id: "e2", name: "Spiel" }] as Exercise[];

const find = (sessions: TrainingSession[], todayIso: string, promptedUntil: string | null = null, ex = exercises) =>
  findFeedbackPrompt({ sessions, exercises: ex, uid: "ich", teams: [" u15 "], todayIso, promptedUntil });

test("fragt erst am Tag nach dem Training", () => {
  const all = [s("a", "2026-12-28")];
  assert.equal(find(all, "2026-12-27"), null);
  assert.equal(find(all, "2026-12-28"), null);
  assert.equal(find(all, "2026-12-29")?.session.id, "a");
});

test("fragt pro Training nur einmal, auch an späteren Tagen", () => {
  const all = [s("a", "2026-12-28"), s("alt", "2026-12-21")];
  assert.equal(find(all, "2026-12-29", "2026-12-28"), null);
  assert.equal(find(all, "2027-01-03", "2026-12-28"), null);
  assert.equal(find([...all, s("b", "2026-12-30")], "2026-12-31", "2026-12-28")?.session.id, "b");
});

test("wer erst Tage später öffnet, wird einmal zum letzten Training gefragt", () => {
  const all = [s("alt", "2026-12-21"), s("neu", "2026-12-23"), s("zukunft", "2027-01-05")];
  assert.equal(find(all, "2026-12-27", "2026-12-14")?.session.id, "neu");
});

test("geht nicht auf ältere Trainings zurück, wenn das letzte schon bewertet ist", () => {
  const ex = [{ id: "e1", name: "Rondo", ratings: ratedBy("ich") }, { id: "e2", name: "Spiel" }] as Exercise[];
  const all = [s("alt", "2026-12-21"), s("neu", "2026-12-23", { exerciseIds: ["e1"] })];
  assert.equal(find(all, "2026-12-27", null, ex), null);
});

test("nur Trainings der eigenen Mannschaft oder selbst angelegte, keine Spiele und freien Tage", () => {
  assert.equal(find([s("fremd", "2026-12-26", { team: "U16" })], "2026-12-27"), null);
  assert.equal(find([s("eigen", "2026-12-26", { team: "U16", createdBy: "ich" })], "2026-12-27")?.session.id, "eigen");
  assert.equal(find([s("spiel", "2026-12-26", { type: "match" }), s("frei", "2026-12-26", { type: "rest" })], "2026-12-27"), null);
});

test("schlägt die erste noch nicht bewertete Übung vor", () => {
  const ex = [{ id: "e1", name: "Rondo", ratings: ratedBy("ich") }, { id: "e2", name: "Spiel", ratings: ratedBy("wer anders") }] as Exercise[];
  const prompt = find([s("a", "2026-12-26")], "2026-12-27", null, ex);
  assert.deepEqual(prompt?.exercises.map((e) => e.id), ["e1", "e2"]);
  assert.equal(prompt?.unratedId, "e2");
});
