import test from "node:test";
import assert from "node:assert/strict";
import { HOME_CLUB_ID, clubIdFromName, exerciseOwner, isSharedWith, planClubAssignment, planClubMove, scopeFor, suggestTeamClub, teamsOfTrainer, type StoredData } from "../src/lib/clubs";
import { getCanonicalPlanIdForTeam, setPlanClub } from "../src/lib/dateUtils";
import { getAccessScope } from "../src/lib/teamAccess";

const data = (): StoredData => ({
  users: [
    { id: "anna", role: "trainer", team: "U15" },
    { id: "gast", role: "trainer", team: "U13" },
    { id: "neu", role: "neuanmeldung" },
  ],
  teams: [{ id: "t15", name: "U15" }, { id: "t13", name: "U13 " }, { id: "leer", name: "U9" }],
  exercises: [
    { id: "e1", createdBy: "anna" }, { id: "e2", createdBy: "gast" }, { id: "e3", createdBy: "anna", trainerId: "gast" },
    { id: "e4", createdBy: "geloescht" }, { id: "e5", createdBy: "gast", clubId: HOME_CLUB_ID },
  ],
  sessions: [{ id: "s1", team: "u13", createdBy: "gast" }, { id: "s2", team: "U15", createdBy: "gast" }, { id: "s3", createdBy: "gast" }],
  periodization_plans: [{ id: "p1", team: "U13", createdBy: "anna" }],
  matchday_plans: [{ id: "m1", team: "Unbekannt", createdBy: "gast" }],
});
const users = { anna: HOME_CLUB_ID, gast: "b" };

test("Vereins-Kürzel aus dem Namen", () => {
  assert.equal(clubIdFromName(" FSV Ochtrup "), "fsv-ochtrup");
  assert.equal(clubIdFromName("TuS Grün/Weiß"), "tus-gruen-weiss");
});

test("Teilen: Ausnahme an der Übung geht vor Profil", () => {
  assert.deepEqual(([undefined, "default", "none", "club", "all"] as const).map((s) => ([undefined, "none", "club", "all"] as const).map((p) => scopeFor(s, p))),
    [["private", "private", "club", "global"], ["private", "private", "club", "global"], Array(4).fill("private"), Array(4).fill("club"), Array(4).fill("global")]);
  const seen = (scope: any, clubId?: string) => isSharedWith({ scope, clubId: "a" }, clubId);
  assert.deepEqual([seen("global", "b"), seen("club", "a"), seen("club", "b"), seen("club"), seen("private", "a"), seen(undefined, "a")], [true, true, false, false, false, false]);
  assert.equal(exerciseOwner({ trainerId: "a", createdBy: "b" }), "a");
  assert.equal(exerciseOwner({ trainerId: "", createdBy: "b" }), "b");
});

test("Vorschlag je Mannschaft: nur bei eindeutigem Verein, sonst Stammverein", () => {
  const d = data();
  assert.deepEqual(d.teams.map((t) => suggestTeamClub(t, d, users)), [HOME_CLUB_ID, HOME_CLUB_ID, HOME_CLUB_ID]);
  d.periodization_plans[0].createdBy = "gast";
  assert.equal(suggestTeamClub(d.teams[1], d, users), "b");
});

test("Zuordnung: Einheiten nach Mannschaft, Übungen nach Trainer, Vorhandenes bleibt", () => {
  const plan = planClubAssignment(data(), { users, teams: { t13: "b" } });
  const get = (rows: { id: string; clubId: string }[]) => Object.fromEntries(rows.map((r) => [r.id, r.clubId]));
  assert.deepEqual(get(plan.exercises), { e1: HOME_CLUB_ID, e2: "b", e3: "b", e4: HOME_CLUB_ID });
  assert.deepEqual(get(plan.sessions), { s1: "b", s2: HOME_CLUB_ID, s3: "b" });
  assert.deepEqual(get(plan.periodization_plans), { p1: "b" });
  assert.deepEqual(get(plan.matchday_plans), { m1: "b" });
  assert.deepEqual(get(plan.users), users);
});

test("Wochenpläne gleichnamiger Mannschaften überschreiben sich nicht", () => {
  assert.equal(getCanonicalPlanIdForTeam("U13"), "plan-u13");
  setPlanClub(HOME_CLUB_ID);
  assert.equal(getCanonicalPlanIdForTeam("U13"), "plan-u13");
  setPlanClub("b");
  assert.equal(getCanonicalPlanIdForTeam("U13"), "plan-u13--b");
  setPlanClub(null);
});

test("Zugriff enthält den Verein nur nach der Zuordnung", () => {
  assert.equal("clubId" in getAccessScope({ role: "trainer", team: "U13" }), false);
  assert.equal(getAccessScope({ role: "trainer", team: "U13", clubId: "b" }).clubId, "b");
});

const moveData = (): StoredData => ({
  users: [
    { id: "anna", clubId: "a", team: "U15", visibleSessionTeams: ["U15", "U13"], displayName: "Anna" },
    { id: "ben", clubId: "a", team: "U13", displayName: "Ben" },
    { id: "cem", clubId: "b", team: "U15" },
  ],
  teams: [{ id: "t15", name: "U15", clubId: "a", trainerUids: ["anna"] }, { id: "t13", name: "U13", clubId: "a", trainerUids: ["anna", "ben"] }, { id: "tb", name: "U15", clubId: "b" }],
  exercises: [{ id: "e1", createdBy: "anna", clubId: "a" }, { id: "e2", createdBy: "anna", trainerId: "ben", clubId: "a" }, { id: "e3", createdBy: "x", trainerId: "anna", clubId: "a" }],
  sessions: [
    { id: "s1", team: "u15 ", createdBy: "ben", clubId: "a" }, { id: "s2", team: "U13", createdBy: "anna", clubId: "a" },
    { id: "s3", team: "", createdBy: "anna", clubId: "a" }, { id: "s4", team: "U15", createdBy: "cem", clubId: "b" },
  ],
  periodization_plans: [{ id: "p1", team: "U15", clubId: "a" }, { id: "p2", team: "U15", clubId: "b" }],
  matchday_plans: [{ id: "m1", team: "U13", clubId: "a", createdBy: "anna" }],
});

test("Vereinswechsel: Mannschaften des Trainers und wer sonst noch dort ist", () => {
  assert.deepEqual(teamsOfTrainer(moveData(), "anna").map((t) => [t.team.id, t.others]), [["t15", []], ["t13", ["Ben"]]]);
  assert.deepEqual(teamsOfTrainer(moveData(), "cem").map((t) => t.team.id), ["tb"]);
});

test("Vereinswechsel: nur Gewähltes geht mit, der Rest bleibt", () => {
  const idsOf = (m: any) => ["teams", "exercises", "sessions", "periodization_plans", "matchday_plans"].map((k) => m[k].map((x: any) => x.id));
  const move = planClubMove(moveData(), "anna", "neu", { exercises: true, teamIds: ["t15"] });
  assert.deepEqual(idsOf(move), [["t15"], ["e1", "e3"], ["s1", "s3"], ["p1"], []]);
  assert.deepEqual(move.leaves, ["t13"]);
  assert.deepEqual([move.profile.clubId, move.profile.team, move.profile.visibleSessionTeams], ["neu", "U15", ["U15"]]);
  const alone = planClubMove(moveData(), "anna", "neu", { exercises: false, teamIds: [] });
  assert.deepEqual(idsOf(alone), [[], [], ["s3"], [], []]);
  assert.deepEqual([alone.profile.team, alone.leaves], ["", ["t15", "t13"]]);
});
