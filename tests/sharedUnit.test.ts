import test from "node:test";
import assert from "node:assert/strict";
import type { PeriodizationPlan, TrainingSession, WeeklyTrainingDay } from "../types";
import { addDaysIso, GERMAN_WEEKDAY_NAMES, normalizePlanDates } from "../src/lib/dateUtils";
import {
  applyUnitsToPlan,
  attachUnitToDay,
  compareUnitWithDay,
  computeUnitUpdates,
  indexUnits,
  mergeTemplateDays,
  moveDayToDate,
  placeUnitInPlan,
  removeUnitFromPlan,
  rescuePlanTexts,
} from "../src/lib/sharedUnit";

const MONDAY = "2026-11-30"; // KW 49
const TUE = "2026-12-01";
const WED = "2026-12-02";

const day = (i: number, extra: Partial<WeeklyTrainingDay> = {}, monday = MONDAY): WeeklyTrainingDay => ({
  id: `d${monday}-${i}`, dayName: GERMAN_WEEKDAY_NAMES[i], date: addDaysIso(monday, i), type: "rest", focus: "", intensity: "" as any, ...extra,
});
const training = (goal: string, extra: Partial<WeeklyTrainingDay> = {}): Partial<WeeklyTrainingDay> => ({
  type: "training", learningGoal: goal, dailyGoal: goal, focus: goal, intensity: "Medium", durationMinutes: 90, ...extra,
});
const plan = (days: Record<number, Partial<WeeklyTrainingDay>> = {}, team = "U15"): PeriodizationPlan => ({
  id: "plan-u15", title: "Plan", team, startDate: MONDAY, endDate: "2026-12-13", createdBy: "u", createdAt: 1, phases: [],
  weeks: [0, 1].map((n) => ({
    id: `w${n}`, weekNumber: n + 1, phaseId: "p", tacticalFocus: "Wochenziel", technicalFocus: "", learningGoal: "Wochenziel",
    physicalLoad: "Medium", notes: "", exerciseIds: [], sessionIds: [], calendarWeek: 49 + n,
    trainingDays: GERMAN_WEEKDAY_NAMES.map((_, i) => day(i, n === 0 ? days[i] : {}, addDaysIso(MONDAY, n * 7))),
  })),
} as unknown as PeriodizationPlan);
const unit = (extra: Partial<TrainingSession> = {}): TrainingSession => ({
  id: "s1", title: "U15 (01.12.2026)", date: TUE, team: "U15", exerciseIds: [], notes: "", createdAt: 1, learningGoal: "Pressing", intensity: "Medium", durationMinutes: 90, ...extra,
});
const at = (p: PeriodizationPlan, date: string) => p.weeks.flatMap((w) => w.trainingDays!).find((d) => d.date === date)!;
const byId = (...s: TrainingSession[]) => new Map(s.map((x) => [x.id, x]));

test("übereinstimmender Alt-Tag wird zur gemeinsamen Einheit, Plantexte bleiben", () => {
  const p = applyUnitsToPlan(plan({ 1: training("Pressing", { pitch: "Platz 1" }) }), indexUnits([unit({ pitch: "", coachTeam: "Lea" })]));
  assert.equal(at(p, TUE).unitId, "s1");
  assert.equal(at(p, TUE).pitch, "Platz 1");
  assert.equal(at(p, TUE).coachTeam, "Lea");
});

test("abweichender Alt-Tag bleibt unverändert – beim Lesen und beim Speichern", () => {
  const original = plan({ 1: training("Aufbau") });
  const p = applyUnitsToPlan(original, indexUnits([unit()]));
  const { sessionIds, ...content } = at(p, TUE);
  assert.deepEqual(content, at(original, TUE));
  const edited = structuredClone(p);
  Object.assign(at(edited, TUE), { notes: "neu" });
  assert.equal(computeUnitUpdates(p, edited, byId(unit()), () => false).size, 0);
});

test("freier Alt-Tag mit Einheit im Kalender gilt als Abweichung", () => {
  assert.equal(compareUnitWithDay(day(1), unit()).length, 1);
  assert.equal(at(applyUnitsToPlan(plan(), indexUnits([unit()])), TUE).unitId, undefined);
});

test("fremde Mannschaft wird nicht übernommen", () => {
  const p = applyUnitsToPlan(plan({ 1: training("Pressing") }, "U17"), indexUnits([unit()]));
  assert.equal(at(p, TUE).unitId, undefined);
});

test("Einheit im Kalender geändert oder verschoben: der Plan folgt", () => {
  const stored = plan({ 1: training("Pressing", { unitId: "s1", sessionIds: ["s1"] }) });
  const changed = applyUnitsToPlan(stored, indexUnits([unit({ learningGoal: "Konter" })]));
  assert.equal(at(changed, TUE).focus, "Konter");
  const moved = applyUnitsToPlan(stored, indexUnits([unit({ date: WED })]));
  assert.equal(at(moved, TUE).type, "rest");
  assert.equal(at(moved, TUE).unitId, undefined);
  assert.equal(at(moved, WED).unitId, "s1");
  assert.equal(at(moved, WED).type, "training");
  assert.deepEqual(at(moved, TUE).sessionIds, []);
});

test("fehlende Einheit leert den Tag nur bei vollständiger Liste", () => {
  const stored = plan({ 1: training("Pressing", { unitId: "s1", sessionIds: ["s1"] }) });
  assert.equal(at(applyUnitsToPlan(stored, indexUnits([], false)), TUE).focus, "Pressing");
  assert.equal(at(applyUnitsToPlan(stored, indexUnits([], true)), TUE).focus, "");
});

test("im Plan verschieben ändert Datum, Verknüpfung und Titel der Einheit", () => {
  const base = applyUnitsToPlan(plan({ 1: training("Pressing") }), indexUnits([unit()]));
  const next = normalizePlanDates(moveDayToDate(base, "w0", at(base, TUE).id, "2026-12-09")!);
  const updates = computeUnitUpdates(base, next, byId(unit())).get("s1") as any;
  assert.equal(updates.date, "2026-12-09");
  assert.equal(updates.title, "U15 (09.12.2026)");
  assert.equal(updates.periodizationLink.calendarWeek, "50");
  assert.equal(updates.periodizationLink.dayName, "Mittwoch");
  assert.equal(updates.learningGoal, undefined);
});

test("nur geänderte Felder landen in der Einheit, eine zweite Einheit am Tag bleibt unberührt", () => {
  const sessions = [unit(), unit({ id: "s2", learningGoal: "Torwart", createdAt: 2 })];
  const base = applyUnitsToPlan(plan({ 1: training("Pressing", { unitId: "s1", sessionIds: ["s1"] }) }), indexUnits(sessions));
  assert.deepEqual(at(base, TUE).sessionIds, ["s1", "s2"]);
  const next = structuredClone(base);
  Object.assign(at(next, TUE), { pitch: "Platz 2" });
  const updates = computeUnitUpdates(base, next, byId(...sessions));
  assert.deepEqual([...updates], [["s1", { pitch: "Platz 2" }]]);
});

test("ohne Bearbeitung wird nichts geschrieben", () => {
  const base = applyUnitsToPlan(plan({ 1: training("Pressing"), 3: training("Aufbau") }), indexUnits([unit(), unit({ id: "s2", date: "2026-12-03" })]));
  assert.equal(computeUnitUpdates(base, normalizePlanDates(base), byId(unit(), unit({ id: "s2", date: "2026-12-03" }))).size, 0);
});

test("veralteter Verweis zieht eine Einheit nicht auf ein anderes Datum", () => {
  const s = unit({ date: WED });
  const base = plan({ 4: training("Alt", { sessionIds: ["s1"] }) });
  const next = moveDayToDate(base, "w0", at(base, "2026-12-04").id, "2026-12-03")!;
  assert.equal(computeUnitUpdates(base, next, byId(s)).size, 0);
});

test("im Kalender speichern: Ziel belegt, alter Tag frei, Eingabe unverändert", () => {
  const stored = plan({ 1: training("Pressing", { sessionIds: ["s1"] }) });
  const before = structuredClone(stored);
  const result = placeUnitInPlan(stored, unit({ date: WED, learningGoal: "Konter" }), { previous: unit() });
  assert.deepEqual(stored, before);
  assert.equal(at(result.plan, WED).focus, "Konter");
  assert.equal(at(result.plan, WED).unitId, "s1");
  assert.equal(at(result.plan, TUE).type, "rest");
});

test("Beides beibehalten lässt die Plantexte stehen", () => {
  const stored = plan({ 1: training("Aufbau") });
  const result = placeUnitInPlan(stored, unit(), { updateContent: false });
  assert.equal(at(result.plan, TUE).focus, "Aufbau");
  assert.equal(at(result.plan, TUE).unitId, undefined);
  assert.equal(at(applyUnitsToPlan(result.plan, indexUnits([unit()])), TUE).focus, "Aufbau");
});

test("fehlende Woche wird angelegt, auch über den Jahreswechsel", () => {
  const { plan: p, week } = placeUnitInPlan(plan(), unit({ date: "2027-01-01" }));
  assert.equal(p.weeks.length, 3);
  assert.equal(week!.calendarWeek, 53);
  assert.equal(at(p, "2027-01-01").unitId, "s1");
  assert.equal(at(normalizePlanDates(p), "2027-01-01").dayName, "Freitag");
});

test("Löschen leert den Tag, abweichende Alt-Tage behalten ihren Text", () => {
  assert.equal(at(removeUnitFromPlan(plan({ 1: training("Pressing", { unitId: "s1", sessionIds: ["s1"] }) }), "s1", unit()), TUE).focus, "");
  const legacy = at(removeUnitFromPlan(plan({ 1: training("Aufbau", { sessionIds: ["s1"] }) }), "s1", unit()), TUE);
  assert.equal(legacy.focus, "Aufbau");
  assert.deepEqual(legacy.sessionIds, []);
  const untouched = plan({ 1: training("Aufbau") });
  assert.equal(removeUnitFromPlan(untouched, "s9", null), untouched);
});

test("Vorlage überschreibt keine geplante Einheit und bringt keine Verweise mit", () => {
  const existing = [day(0), day(1, training("Pressing", { unitId: "s1", sessionIds: ["s1"] }))];
  const merged = mergeTemplateDays([day(0, training("Vorlage", { unitId: "x", sessionIds: ["x"] })), day(1, training("Vorlage"))], existing);
  assert.equal(merged[0].focus, "Vorlage");
  assert.equal(merged[0].unitId, undefined);
  assert.deepEqual(merged[0].sessionIds, []);
  assert.equal(merged[1], existing[1]);
});

test("vorhandene Einheit auf einen Tag legen verschiebt sie", () => {
  const base = applyUnitsToPlan(plan({ 1: training("Pressing") }), indexUnits([unit()]));
  const next = attachUnitToDay(base, at(base, WED).id, unit());
  assert.equal(at(next, TUE).unitId, undefined);
  assert.equal(at(next, WED).unitId, "s1");
  assert.equal((computeUnitUpdates(base, next, byId(unit())).get("s1") as any).date, WED);
});

test("Texte nur aus dem Plan bleiben beim ersten Speichern im Kalender erhalten", () => {
  const stored = plan({ 1: training("Pressing", { pitch: "Platz 1", coachTeam: "Lea" }) });
  const before = unit({ pitch: "", coachTeam: "Lea" });
  assert.deepEqual(rescuePlanTexts([stored], before, unit({ pitch: "", coachTeam: "" })), { pitch: "Platz 1", type: "training" });
  assert.deepEqual(rescuePlanTexts([plan({ 1: training("Aufbau", { pitch: "Platz 1" }) })], before, before), {});
});
