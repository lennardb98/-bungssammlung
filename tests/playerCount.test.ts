import test from "node:test";
import assert from "node:assert/strict";
import { joinPlayers, matchPlayers, playerRanges, playersLabel, playersText, readPlayers } from "../src/lib/playerCount";

const fitsPlayerCount = (players: string | null | undefined, count: number) =>
  matchPlayers({ players: players as string }, { players: count, keepers: null }) !== null;

test("alle Schreibweisen für 14 Spieler", () => {
  for (const t of ["14", " 14 ", "12+2", "13 + 1 TW", "12-18", "12 - 18 Spieler", "12 -18 Spiler", "10–16", "12 bis 18", "8-16+1", "7vs7", "6 gegen 6 + 2", "5vs5+ 2+2", "10, 12 oder 14", "ab 10", "mind. 12", "max. 16", "10+", "egal", "Beliebig", "Variabel", "X"])
    assert.equal(fitsPlayerCount(t, 14), true, t);
});

test("passt nicht oder ist unlesbar", () => {
  for (const t of ["12", "14+2", "4", "15-21", "8-10", "ab 16", "bis 12", "", undefined, null, "?", "-", "3 Teams zu 5", "14 oder so"])
    assert.equal(fitsPlayerCount(t, 14), false, String(t));
});

test("Bereiche mit Zusatzspielern zählen an beiden Enden", () => {
  assert.deepEqual(playerRanges("8-16+1"), [{ min: 9, max: 17 }]);
  assert.deepEqual(playerRanges("10-14 oder 18"), [{ min: 10, max: 14 }, { min: 18, max: 18 }]);
});

// --- Feldspieler und Torhüter getrennt ---

const ex = (players: string) => ({ players });

test("„TW“ im Text trennt bei allen Trainern", () => {
  for (const t of ["12 + 2 TW", "12+2 TW", "12 und 2 Torhüter", "12, 2 tw", "12 mit 2 Torwarten"])
    assert.deepEqual(readPlayers(ex(t)), { field: "12", keepers: { min: 2, max: 2 } }, t);
  assert.deepEqual(readPlayers(ex("8-16 + 1-2 TW")), { field: "8-16", keepers: { min: 1, max: 2 } });
  assert.deepEqual(readPlayers(ex("5vs5+2 + 2 TW")), { field: "5vs5+2", keepers: { min: 2, max: 2 } });
  assert.deepEqual(readPlayers(ex("3 TW")), { field: "", keepers: { min: 3, max: 3 } });
});

test("Plus heißt Torhüter, bei allen Trainern", () => {
  assert.deepEqual(readPlayers(ex("12+2")), { field: "12", keepers: { min: 2, max: 2 } });
  assert.deepEqual(readPlayers(ex("8-16+1")), { field: "8-16", keepers: { min: 1, max: 1 } });
  assert.deepEqual(readPlayers(ex("5vs5 + 2")), { field: "5vs5", keepers: { min: 2, max: 2 } });
  // Kein Plus, „ab 10“, zwei Mannschaften, mehrere Plus: nur die Gesamtzahl ist sicher
  for (const t of ["14", "10+", "6+6", "5vs5+ 2+2"]) assert.equal(readPlayers(ex(t)).keepers, null, t);
});

test("Anzeige", () => {
  assert.equal(playersText(ex("12+2")), "12 + 2 TW");
  assert.equal(playersText(ex("12+2 + 0 TW")), "12+2 ohne TW");
  assert.equal(playersText({}), "");
  assert.equal(playersLabel(ex("12+2")), "12 + 2 TW");
  assert.equal(playersLabel(ex("14")), "14 Spieler");
  assert.equal(playersLabel(ex("9-12 Spieler")), "9-12 Spieler");
});

test("Zusammensetzen der beiden Felder", () => {
  assert.equal(joinPlayers("12", "2"), "12 + 2 TW");
  assert.equal(joinPlayers(" 14 ", ""), "14");
  assert.equal(joinPlayers("12", "0"), "12 + 0 TW");
  assert.equal(joinPlayers("", "2"), "2 TW");
  assert.equal(joinPlayers("8-12", "1-2"), "8-12 + 1-2 TW");
});

test("Suche ohne Torhüter nimmt wie bisher die Gesamtzahl", () => {
  const f = (players: number) => ({ players, keepers: null });
  for (const t of ["14", "12+2", "12 + 2 TW", "12+2 + 0 TW", "egal", "10, 11 oder 12 + 2 TW"])
    assert.deepEqual(matchPlayers(ex(t), f(14)), { needsKeepers: 0 }, t);
  assert.equal(matchPlayers(ex("12+2"), f(12)), null);
  assert.deepEqual(matchPlayers({}, { players: null, keepers: null }), { needsKeepers: 0 });
});

test("Suche mit 12 Feldspielern und 2 Torhütern", () => {
  const f = { players: 12, keepers: 2 };
  assert.deepEqual(matchPlayers(ex("12+2"), f), { needsKeepers: 0 });
  assert.deepEqual(matchPlayers(ex("12 + 1 TW"), f), { needsKeepers: 0 });
  assert.deepEqual(matchPlayers(ex("12 + 0 TW"), f), { needsKeepers: 0 });
  assert.deepEqual(matchPlayers(ex("egal + 2 TW"), f), { needsKeepers: 0 });
  assert.equal(matchPlayers(ex("14 + 2 TW"), f), null);
  // Trennung unbekannt: Gesamtzahl gilt
  assert.deepEqual(matchPlayers(ex("14"), f), { needsKeepers: 0 });
  assert.equal(matchPlayers(ex("12"), f), null);
});

test("Zu wenige Torhüter: Übung bleibt mit Hinweis", () => {
  // Minitor statt Torwart
  assert.deepEqual(matchPlayers(ex("12+2"), { players: 12, keepers: 0 }), { needsKeepers: 2 });
  assert.deepEqual(matchPlayers(ex("12+2"), { players: 12, keepers: 1 }), { needsKeepers: 2 });
  // Feldspieler gehen ins Tor
  assert.deepEqual(matchPlayers(ex("12+2"), { players: 14, keepers: 0 }), { needsKeepers: 2 });
  assert.equal(matchPlayers(ex("12+2"), { players: 15, keepers: 0 }), null);
  assert.equal(matchPlayers(ex("12+2"), { players: 11, keepers: 0 }), null);
});

test("Nur Torhüter angegeben: Übungen, in denen so viele vorkommen", () => {
  const f = { players: null, keepers: 2 };
  assert.deepEqual(matchPlayers(ex("12+2"), f), { needsKeepers: 0 });
  assert.equal(matchPlayers(ex("6+1"), f), null);
  assert.equal(matchPlayers(ex("14"), f), null);
});
