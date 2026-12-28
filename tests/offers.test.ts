import test from "node:test";
import assert from "node:assert/strict";
import { clubRequestLink } from "../src/lib/offers";

test("Anfrage als Verein: Umlaute und Zeilen kommen in der Mail richtig an", () => {
  const url = new URL(clubRequestLink("info@example.test"));
  assert.equal(url.pathname, "info@example.test");
  assert.equal(url.searchParams.get("subject"), "Anfrage als Verein: CoachCanvas");
  assert.match(url.searchParams.get("body")!, /für CoachCanvas\.\n\nVerein: \nAnzahl Trainer: /);
});
