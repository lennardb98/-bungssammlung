import test from "node:test";
import assert from "node:assert/strict";
import { movedExercises, oldAccountsOf, otherDataOf, planMove, planUndo } from "../src/lib/ownExercises";

const exercises = (): any[] => [
  { id: "a", createdBy: "alt", trainerId: "alt", clubId: "v" },
  { id: "b", createdBy: "neu", trainerId: "alt", clubId: "v" },
  { id: "c", trainerId: "alt", clubId: "v", scope: "club" },
  { id: "d", createdBy: "alt", clubId: "w", sharing: "all", scope: "global" },
  { id: "e", createdBy: "alt", trainerId: "anna", clubId: "v", scope: "club" },
  { id: "f", createdBy: "neu", trainerId: "neu", clubId: "v", scope: "global" },
  { id: "g", createdBy: "anna", trainerId: "anna", clubId: "v" },
];
const me = { uid: "neu", shareExercises: "all" as const };
/** Wie die Datenbank: null entfernt das Feld */
const apply = (rows: any[], changes: { id: string; data: Record<string, unknown> }[]) => rows.map((r) => {
  const next = { ...r, ...changes.find((c) => c.id === r.id)?.data };
  return Object.fromEntries(Object.entries(next).filter(([, v]) => v !== null)) as any;
});
const view = (rows: any[]) => Object.fromEntries(rows.map((r) => [r.id, [r.createdBy, r.trainerId, r.sharing, r.scope]]));

test("Altes Konto: gleiche E-Mail, anderes Profil", () => {
  const users = [{ uid: "neu", email: "L@x.de" }, { uid: "alt", email: "l@x.de " }, { uid: "anna", email: "a@x.de" }, { uid: "leer", email: "" }] as any[];
  assert.deepEqual(oldAccountsOf(users, { uid: "neu", email: "l@x.de" }).map((u) => u.uid), ["alt"]);
  assert.deepEqual(oldAccountsOf(users, { uid: "neu", email: "" }), []);
});

test("Übertragen: Besitzer wechselt, Teilen und Verein bleiben", () => {
  const after = apply(exercises(), planMove(exercises(), ["alt"], me, false));
  assert.deepEqual(view(after), {
    a: ["neu", "neu", "none", "private"],
    b: ["neu", "neu", "none", "private"],
    c: [undefined, "neu", "club", "club"],
    d: ["neu", undefined, "all", "global"],
    e: ["neu", "anna", undefined, "club"],
    f: ["neu", "neu", undefined, "global"],
    g: ["anna", "anna", undefined, undefined],
  });
  assert.deepEqual(after.map((r) => r.clubId), exercises().map((r) => r.clubId));
  assert.equal(planMove(after, ["alt"], me, false).length, 0);
});

test("Übertragen mit Profil-Einstellung: eigene Ausnahme bleibt", () => {
  const rows = [...exercises(), { id: "h", createdBy: "alt", sharing: "none", scope: "private" }];
  const after = view(apply(rows, planMove(rows, ["alt"], me, true)));
  assert.deepEqual(after.a, ["neu", "neu", "default", "global"]);
  assert.deepEqual(after.h, ["neu", undefined, "none", "private"]);
});

test("Zurücknehmen stellt alles her, spätere Änderungen und Kopien bleiben", () => {
  const after = apply(exercises(), planMove(exercises(), ["alt"], me, true));
  assert.deepEqual(apply(after, planUndo(after, me)), exercises());
  const later = after.map((r) => (r.id === "a" ? { ...r, trainerId: "anna", sharing: "default", scope: "private" } : r));
  const copy = { ...after[0], id: "kopie" };
  assert.ok(!movedExercises([copy], "neu").length);
  assert.deepEqual(view(apply(later, planUndo(later, me))).a, ["alt", "anna", "default", "private"]);
});

test("Was sonst am alten Konto hängt", () => {
  const data: any = {
    exercises: [], sessions: [{ id: "s", createdBy: "alt" }], periodization_plans: [], matchday_plans: [{ id: "m", createdBy: "neu" }],
    teams: [{ id: "t", name: "U19", trainerUids: ["alt"] }],
    users: [
      { id: "anna", displayName: "Anna", role: "trainer", visibleExerciseCreators: ["alt"] },
      { id: "ben", displayName: "Ben", role: "trainer", visibleExerciseCreators: ["alt", "neu"] },
      { id: "cem", displayName: "Cem", role: "trainer", canSeeAllExercises: true, visibleTrainers: ["alt"] },
    ],
  };
  assert.deepEqual(otherDataOf(data, ["alt"], "neu"), { sessions: 1, plans: 0, matchdays: 0, teams: ["U19"], viewers: ["Anna"] });
});
