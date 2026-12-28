import test from "node:test";
import assert from "node:assert/strict";
import { getAccessScope, isTeamInScope, kaderChanges, oddTeamNames } from "../src/lib/teamAccess";

const trainer = (extra: object = {}) => ({ role: "trainer", ...extra }) as any;

test("Mannschaften aus allen Freigaben zählen, ohne Doppelte und Leere", () => {
  const scope = getAccessScope(
    trainer({ team: "U15", assignedTeams: ["U17"], visibleSessionTeams: ["U15", ""], visiblePeriodizationTeams: ["U19"] }),
  );
  assert.equal(scope.all, false);
  assert.deepEqual(scope.teams, ["U15", "U15 ", "U17", "U17 ", "U19", "U19 "]);
});

test("Schreibweise mit Leerzeichen am Ende wird mit abgefragt", () => {
  const scope = getAccessScope(trainer({ visibleSessionTeams: ["NLZ Emsland U19 "] }));
  assert.deepEqual(scope.teams, ["NLZ Emsland U19", "NLZ Emsland U19 "]);
});

test("isTeamInScope ignoriert Groß- und Kleinschreibung und Leerzeichen am Rand", () => {
  const scope = getAccessScope(trainer({ team: "U15" }));
  assert.equal(isTeamInScope(scope, " u15 "), true);
  assert.equal(isTeamInScope(scope, "U17"), false);
  assert.equal(isTeamInScope(scope, ""), false);
  assert.equal(isTeamInScope(scope, undefined), false);
});

test("Alles sehen: Admins immer, Cheftrainer als Voreinstellung, Trainer nur mit Freigabe", () => {
  for (const role of ["superuser", "admin", "vereinsadmin", "cheftrainer"]) assert.equal(getAccessScope({ role } as any).all, true, role);
  assert.equal(getAccessScope({ role: "cheftrainer", canSeeAllSessions: false } as any).all, false);
  assert.equal(getAccessScope(trainer()).all, false);
  assert.equal(getAccessScope(trainer({ canSeeAllSessions: true })).all, true);
  assert.equal(getAccessScope(trainer({ canSeeAllPeriodizations: true })).all, true);
  assert.equal(getAccessScope(null).all, false);
});

test("kaderChanges liefert nur die Mannschaften, die sich ändern", () => {
  const teams = [
    { id: "a", trainerUids: ["x"] },
    { id: "b", trainerUids: ["y"] },
    { id: "c" },
  ];
  assert.deepEqual(kaderChanges(teams, "x", ["b", "c"]), { add: ["b", "c"], remove: ["a"] });
  assert.deepEqual(kaderChanges(teams, "x", ["a"]), { add: [], remove: [] });
});

test("oddTeamNames findet Namen, die keiner Mannschaft genau entsprechen", () => {
  const known = [{ name: "U15" }, { name: "NLZ Emsland U19" }];
  assert.deepEqual(oddTeamNames(["U15", "U15", "NLZ Emsland U19 ", "", undefined], known), []);
  assert.deepEqual(oddTeamNames(["u15", "u15", " U15", "1. Herren"], known), [
    { name: "u15", count: 2, meant: "U15" },
    { name: " U15", count: 1, meant: "U15" },
    { name: "1. Herren", count: 1, meant: undefined },
  ]);
});
