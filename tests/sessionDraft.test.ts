import test from "node:test";
import assert from "node:assert/strict";
import { hasExercise, withExercise } from "../src/lib/sessionDraft";

test("Übung hinten anhängen, nicht doppelt, auch wenn sie in einem Gruppen-Split liegt", () => {
  assert.deepEqual(withExercise(undefined, "a", true), ["a"]);
  assert.deepEqual(withExercise(["a"], "b", true), ["a", "b"]);
  assert.deepEqual(withExercise(["a", ["b", "c"]], "b", true), ["a", ["b", "c"]]);
  assert.equal(hasExercise([["b", "c"]], "c"), true);
});

test("Zurücknehmen lässt andere Übungen und Splits unberührt", () => {
  assert.deepEqual(withExercise(["a", ["b", "c"], "d"], "d", false), ["a", ["b", "c"]]);
});
