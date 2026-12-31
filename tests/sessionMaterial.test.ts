import test from "node:test";
import assert from "node:assert/strict";
import type { Exercise, TrainingSession } from "../types";
import { buildSessionMaterial, materialText as rawText, materialTitle } from "../src/lib/sessionMaterial";

// Geschützte Leerzeichen zwischen Zahl und Name wie normale vergleichen
const materialText = (...args: Parameters<typeof rawText>) => rawText(...args).replace(/\u00a0/g, " ");
const many = (n: number, el: object) => Array.from({ length: n }, () => ({ x: 1, y: 1, ...el }));
const draw = (...elements: object[][]) => JSON.stringify({ elements: elements.flat(), fieldType: "full" });
const cones = (n: number, color?: string) => many(n, { type: "cone", color });
const balls = (n: number) => many(n, { type: "ball" });
const goals = (n: number, variant?: string) => many(n, { type: "goal", variant });

const ex = [
  { id: "a", name: "Rondo", canvasState: draw(cones(8), balls(4), many(5, { type: "player" })) },
  { id: "b", name: "Torschuss", canvasState: draw(cones(4, "#3b82f6"), cones(2, "#f97316"), balls(10), goals(1, "7m"), goals(2, "mini")) },
  { id: "c", name: "Foto", image: "data:image/png;base64,x" },
  { id: "d", name: "Zwei Bilder", frames: [{ canvasState: draw(cones(3), balls(1)) }, { canvasState: draw(cones(1), balls(6)) }] },
  { id: "e", name: "Bild und Foto", frames: [{ canvasState: draw(cones(5)) }, { image: "data:x" }] },
] as Exercise[];
const s = (exerciseIds: TrainingSession["exerciseIds"], extra: Partial<TrainingSession> = {}) => ({ id: "x", date: "2026-12-30", notes: "", createdAt: 1, exerciseIds, ...extra }) as TrainingSession;

test("Material wird weiterverwendet: höchster Bedarf je Übung statt Summe", () => {
  const m = buildSessionMaterial(s(["a", "b"]), ex);
  assert.deepEqual(m.needed, { goal7: 1, mini: 2, cone: 8, ball: 10 });
  assert.deepEqual(m.allAtOnce, { goal7: 1, mini: 2, cone: 14, ball: 14 });
  assert.equal(materialText(m.needed), "1 Großtor, 2 Minitore, 8 Hütchen, 10 Bälle");
});

test("Gruppen trainieren gleichzeitig, ihr Material zählt zusammen", () => {
  const m = buildSessionMaterial(s(["a", ["a", "b"]]), ex);
  assert.equal(m.needed.cone, 14);
  assert.deepEqual(m.exercises.map(materialTitle), ["1. Rondo", "2. Rondo (Gruppe 1)", "2. Torschuss (Gruppe 2)"]);
});

test("mehrere Bilder einer Übung: höchster Bedarf, oder nur das ausgewählte Bild", () => {
  assert.deepEqual(buildSessionMaterial(s(["d"]), ex).needed, { cone: 3, ball: 6 });
  assert.deepEqual(buildSessionMaterial(s(["d"], { exerciseSelectedFrames: { d: 1 } }), ex).needed, { cone: 1, ball: 6 });
  assert.deepEqual(buildSessionMaterial(s(["d"], { exerciseSelectedFrames: { d: "all" } }), ex).needed, { cone: 3, ball: 6 });
});

test("die abgewandelte Skizze ersetzt die Zeichnung der Übung", () => {
  const extra = { exerciseSketches: { a: "data:image/png;base64,x" }, exerciseCanvasStates: { a: draw(cones(20)) } };
  assert.deepEqual(buildSessionMaterial(s(["a"], extra), ex).needed, { cone: 20 });
  // Beim Öffnen angelegte Zeichnungsdaten ohne gespeicherte Skizze zählen nicht
  assert.equal(buildSessionMaterial(s(["a"], { exerciseCanvasStates: extra.exerciseCanvasStates }), ex).needed.cone, 8);
});

test("was sich nicht auszählen lässt, ist markiert", () => {
  const text = "text:ft_1_abc:Auslaufen";
  const m = buildSessionMaterial(s(["a", "c", "e", text, "weg"], { exerciseSketches: { [text]: "data:application/pdf;x" } }), ex);
  assert.deepEqual(m.exercises.filter((r) => r.incomplete).map(materialTitle), ["2. Foto", "3. Bild und Foto", "4. Auslaufen", "5. Übung nicht verfügbar"]);
  assert.equal(m.exercises[2].count.cone, 5);
  const empty = buildSessionMaterial(s(["z"]), [{ id: "z", name: "Leer", canvasState: draw() } as unknown as Exercise]);
  assert.equal(empty.exercises[0].incomplete, true);
});

test("Hütchenfarben nur, wenn eine Übung mehrere braucht", () => {
  const [a, b] = buildSessionMaterial(s(["a", "b"]), ex).exercises;
  assert.equal(materialText(a.count, a.coneColors), "8 Hütchen, 4 Bälle");
  assert.equal(materialText(b.count, b.coneColors), "1 Großtor, 2 Minitore, 6 Hütchen (4 blau, 2 orange), 10 Bälle");
});

test("Torarten, auch ohne Angabe, und leere Einheit", () => {
  const one = [{ id: "g", name: "Tore", canvasState: draw(goals(1), goals(1, "5m"), goals(1, "flag"), balls(1)) }] as Exercise[];
  assert.equal(materialText(buildSessionMaterial(s(["g"]), one).needed), "1 Großtor, 1 Jugendtor, 1 Stangentor, 1 Ball");
  assert.deepEqual(buildSessionMaterial(s([]), ex), { needed: {}, allAtOnce: {}, exercises: [] });
  assert.equal(materialText({}), "");
});
