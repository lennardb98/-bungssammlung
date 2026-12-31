import test from "node:test";
import assert from "node:assert/strict";
import { drawingSteps, pointOnArrow } from "../src/lib/drawingSteps";

const player = (color: string) => ({ type: "player", x: 1, y: 1, color });
const line = (part: object) => ({ type: "line", points: [{ x: 0, y: 0 }, { x: 100, y: 0 }], ...part });
const pass = line({ hasArrow: true, shapeType: "line" });
const run = line({ hasArrow: true, dashed: true });
const dribble = line({ hasArrow: true, variant: "dribble" });
const zone = line({ shapeType: "rect" });
const ball = { type: "ball", x: 1, y: 1 };
const drawing = (...elements: any[]) => ({ elements, fieldType: "empty" });
const short = (steps: ReturnType<typeof drawingSteps>) => steps.map((s) => [s.label, s.items]);

test("Aufbau, Mannschaften, dann jeder Pfeil in Zeichenreihenfolge", () => {
  const steps = drawingSteps([drawing(run, player("#ef4444"), zone, ball, player("#3b82f6"), pass, player("#EF4444"), dribble)]);
  assert.deepEqual(short(steps), [
    ["Aufbau", [2]],
    ["Rot: 2 Spieler", [1, 6]],
    ["Blau: 1 Spieler und Ball", [4, 3]],
    ["Laufweg", [0]],
    ["Pass oder Schuss", [5]],
    ["Dribbling", [7]],
  ]);
});

test("Linie ohne Pfeil und versehentlicher Klick gehören zum Aufbau", () => {
  const dot = line({ hasArrow: true, points: [{ x: 5, y: 5 }, { x: 5, y: 5 }] });
  assert.deepEqual(short(drawingSteps([drawing(line({}), dot, ball)])), [["Aufbau", [0, 1, 2]]]);
});

test("Mehrere Bilder: ab dem zweiten steht alles außer den Pfeilen sofort, hochgeladene fehlen", () => {
  const steps = drawingSteps([null, drawing(zone, player("x")), drawing(zone, pass, player("x"))]);
  assert.deepEqual(steps.map((s) => [s.frame, s.label, s.items]), [
    [1, "Aufbau", [0]],
    [1, "Weitere: 1 Spieler", [1]],
    [2, "Neue Aufstellung", [0, 2]],
    [2, "Pass oder Schuss", [1]],
  ]);
  assert.deepEqual(drawingSteps([null]), []);
});

test("Jedes Element kommt in genau einem Schritt vor", () => {
  const all = [zone, ball, player("#ef4444"), pass, { type: "text", x: 1, y: 1, text: "A" }, { type: "cone", x: 1, y: 1 }, dribble];
  const items = drawingSteps([drawing(...all)]).flatMap((s) => s.items);
  assert.deepEqual([...items].sort(), all.map((_, i) => i));
});

test("Gebogener Pfeil läuft durch den Bogenpunkt", () => {
  const curve = { ...pass, curvePoint: { x: 50, y: 40 } };
  assert.deepEqual([0, 0.5, 1].map((t) => pointOnArrow(curve, t)), [{ x: 0, y: 0 }, { x: 50, y: 40 }, { x: 100, y: 0 }]);
});
