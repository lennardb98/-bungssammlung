import test from "node:test";
import assert from "node:assert/strict";
import { fitsPlayerCount, playerRanges } from "../src/lib/playerCount";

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
