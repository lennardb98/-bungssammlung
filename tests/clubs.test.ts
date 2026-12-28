import test from "node:test";
import assert from "node:assert/strict";
import { HOME_CLUB_ID, clubIdFromName, exerciseOwner, isSharedWith, planClubAssignment, scopeFor, suggestTeamClub, type StoredData } from "../src/lib/clubs";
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
