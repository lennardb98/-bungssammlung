import assert from "node:assert/strict";
import { test } from "node:test";
import { shortenForColumn } from "../src/lib/printText";

const sentence = "Die Spieler lösen sich aus dem Deckungsschatten, wenn der Ballführende unter Druck gerät.";

test("kurze Trainingsziele bleiben unverändert", () => {
  assert.equal(shortenForColumn(""), null);
  assert.equal(shortenForColumn(sentence), null);
});

test("lange Trainingsziele werden am Wortende gekürzt", () => {
  const long = Array(10).fill(sentence).join(" ");
  const short = shortenForColumn(long)!;
  assert.ok(short.endsWith(" …"));
  assert.ok(short.length < 250);
  const start = short.slice(0, -2);
  assert.ok(long.startsWith(start));
  assert.match(long.charAt(start.length), /[\s,;:.–-]/);
});

test("viele kurze Stichpunkte zählen als Zeilen", () => {
  const list = Array.from({ length: 20 }, (_, i) => `- Punkt ${i + 1}`).join("\n");
  assert.equal(shortenForColumn(list)!.split("\n").length, 10);
});

test("ein einziges sehr langes Wort wird trotzdem gekürzt", () => {
  assert.ok(shortenForColumn("x".repeat(2000))!.length < 250);
});
