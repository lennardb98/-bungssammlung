import test from "node:test";
import assert from "node:assert/strict";
import { ACCOUNT_DATA, OWN_WITHOUT_ACCOUNT, describeTransfer, mergeLog, oldAccountsOf, planTransfer, planUndo, type AccountData, type TransferEntry } from "../src/lib/oldAccount";

const LB = OWN_WITHOUT_ACCOUNT[0];
const data = (): AccountData => ({
  exercises: [
    { id: "a", createdBy: "alt", trainerId: "alt", clubId: "v" },
    { id: "b", createdBy: "neu", trainerId: "alt", clubId: "v" },
    { id: "c", trainerId: "alt", clubId: "v", scope: "club" },
    { id: "d", createdBy: "alt", clubId: "w", sharing: "all", scope: "global" },
    { id: "e", createdBy: "alt", trainerId: "anna", clubId: "v", scope: "club" },
    { id: "f", createdBy: "neu", trainerId: "neu", clubId: "v", scope: "global" },
    { id: "g", createdBy: "anna", trainerId: "anna", clubId: "v" },
    { id: LB, trainer: "LB", trainerId: "", clubId: "v" },
    { id: "ohne", trainer: "Justus", trainerId: "" },
  ],
  sessions: [{ id: "s1", createdBy: "alt", team: "U19" }, { id: "s2", createdBy: "anna" }],
  periodization_plans: [{ id: "p1", createdBy: "alt" }],
  matchday_plans: [{ id: "m1", createdBy: "superuser" }, { id: "m2", createdBy: "alt" }],
  team_rosters: [{ id: "r1", createdBy: "alt" }],
  teams: [{ id: "t1", name: "U19", trainerUids: ["alt", "anna"] }, { id: "t2", name: "U15", trainerUids: ["alt", "neu"] }, { id: "t3", name: "U9" }],
  users: [
    { id: "alt", visibleTrainers: ["alt"] }, { id: "neu", visibleTrainers: ["alt"] },
    { id: "anna", visibleExerciseCreators: ["ben", "alt "], visibleSessionCreators: ["ben"] },
  ],
  role_permissions: [{ id: "trainer", visibleExerciseCreators: ["alt"] }],
});
const me = { uid: "neu", shareExercises: "all" as const };
/** Wie die Datenbank: null entfernt das Feld */
const apply = (d: AccountData, changes: { name: string; id: string; data: Record<string, unknown> }[]) =>
  Object.fromEntries(ACCOUNT_DATA.map((name) => [name, d[name].map((r) => Object.fromEntries(
    Object.entries({ ...r, ...changes.find((c) => c.name === name && c.id === r.id)?.data }).filter(([, v]) => v !== null)))])) as unknown as AccountData;
const move = (d: AccountData, entries: TransferEntry[]) => apply(d, entries.map((e) => ({ ...e, data: e.after })));
const owners = (d: AccountData) => Object.fromEntries(d.exercises.map((r) => [r.id, [r.createdBy, r.trainerId, r.sharing, r.scope]]));

test("Altes Konto: gleiche E-Mail, anderes Profil", () => {
  const users = [{ uid: "neu", email: "L@x.de" }, { uid: "alt", email: "l@x.de " }, { uid: "anna", email: "a@x.de" }, { uid: "leer", email: "" }] as any[];
  assert.deepEqual(oldAccountsOf(users, { uid: "neu", email: "l@x.de" }).map((u) => u.uid), ["alt"]);
  assert.deepEqual(oldAccountsOf(users, { uid: "neu", email: "" }), []);
});

test("Übungen: Besitzer wechselt, Teilen und Verein bleiben, bestätigte ohne Konto kommen dazu", () => {
  const after = move(data(), planTransfer(data(), "alt", me, false));
  assert.deepEqual(owners(after), {
    a: ["neu", "neu", "none", "private"],
    b: ["neu", "neu", "none", "private"],
    c: [undefined, "neu", "club", "club"],
    d: ["neu", undefined, "all", "global"],
    e: ["neu", "anna", undefined, "club"],
    f: ["neu", "neu", undefined, "global"],
    g: ["anna", "anna", undefined, undefined],
    [LB]: ["neu", "neu", "none", "private"],
    ohne: [undefined, "", undefined, undefined],
  });
  assert.deepEqual(after.exercises.map((r) => r.clubId), data().exercises.map((r) => r.clubId));
});

test("Teilen wie im Profil: eigene Ausnahme bleibt", () => {
  const d = data();
  d.exercises.push({ id: "h", createdBy: "alt", sharing: "none", scope: "private" });
  const after = owners(move(d, planTransfer(d, "alt", me, true)));
  assert.deepEqual([after.a, after.h], [["neu", "neu", "default", "global"], ["neu", undefined, "none", "private"]]);
});

test("Alles andere wechselt mit, danach hängt nichts mehr am alten Konto", () => {
  const plan = planTransfer(data(), "alt", me, false);
  const after = move(data(), plan);
  assert.deepEqual([after.sessions, after.periodization_plans, after.matchday_plans, after.team_rosters].map((rows) => rows.map((r) => r.createdBy)),
    [["neu", "anna"], ["neu"], ["superuser", "neu"], ["neu"]]);
  assert.deepEqual(after.teams.map((t) => t.trainerUids), [["neu", "anna"], ["neu"], undefined]);
  assert.deepEqual(after.users[2], { id: "anna", visibleExerciseCreators: ["ben", "neu"], visibleSessionCreators: ["ben"] });
  assert.deepEqual(after.users.slice(0, 2), data().users.slice(0, 2));
  assert.deepEqual(after.role_permissions[0].visibleExerciseCreators, ["neu"]);
  assert.equal(planTransfer(after, "alt", me, false).length, 0);
  assert.deepEqual(describeTransfer(plan), ["6 Übungen", "1 Einheit", "1 Wochenplan", "1 Spieltagsplan", "1 Kaderliste", "Kader-Freigabe für 2 Mannschaften", "Freigaben bei 1 Trainer", "Freigaben bei 1 Rolle"]);
});

/** Reihenfolge und Leerzeichen in Listen sind egal */
const same = (d: AccountData) => JSON.parse(JSON.stringify(d), (_, v) => (Array.isArray(v) && v.every((x) => typeof x === "string") ? v.map((x) => x.trim()).sort() : v));

test("Zurücknehmen stellt alles her", () => {
  for (const follow of [true, false]) {
    const plan = planTransfer(data(), "alt", me, follow);
    const after = move(data(), plan);
    assert.deepEqual(same(apply(after, planUndo(after, plan, "alt", "neu"))), same(data()));
  }
});

test("Zurücknehmen lässt spätere Änderungen in Ruhe", () => {
  const plan = planTransfer(data(), "alt", me, true);
  const after = move(data(), plan);
  Object.assign(after.exercises[0], { trainerId: "anna", sharing: "default", scope: "global" });
  after.exercises[1].sharing = "club";
  after.teams[0].trainerUids = ["neu", "cem"];
  after.sessions = [];
  const back = apply(after, planUndo(after, plan, "alt", "neu"));
  assert.deepEqual(owners(back).a, ["alt", "anna", "default", "global"]);
  assert.deepEqual(owners(back).b.slice(0, 3), ["neu", "alt", "club"]);
  assert.deepEqual(back.teams[0].trainerUids, ["alt", "cem"]);
});

test("Nach einem Abbruch: fortsetzen und trotzdem ganz zurücknehmen", () => {
  const first = planTransfer(data(), "alt", me, false);
  const half = move(data(), first.slice(0, 3));
  const second = planTransfer(half, "alt", me, false);
  const done = move(half, second);
  const log = mergeLog(first, second);
  assert.equal(log.length, first.length);
  assert.deepEqual(same(apply(done, planUndo(done, log, "alt", "neu"))), same(data()));
  assert.deepEqual(same(apply(half, planUndo(half, first, "alt", "neu"))), same(data()));
});
