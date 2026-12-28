import test from "node:test";
import assert from "node:assert/strict";
import type { Exercise } from "../types";
import { hasDrawing, hasPicture, parseDrawing, pictureSrc } from "../src/lib/exercisePictures";
import { buildPictureFields, loadDesignerFrames, showsUploadedImage } from "../src/lib/designerFrames";

const ball = { type: "ball", x: 10, y: 20 };
const state = JSON.stringify({ elements: [ball], fieldType: "half" });
const ex = (part: Partial<Exercise>) => ({ id: "e", name: "Test", ...part }) as Exercise;
const draw = () => ({ dataUrl: "voll", croppedDataUrl: "zoom" });

test("Zeichnungsdaten: neues und altes Format, beschädigte Daten", () => {
  assert.deepEqual(parseDrawing(state), { elements: [ball], fieldType: "half" });
  assert.deepEqual(parseDrawing(JSON.stringify([ball])), { elements: [ball], fieldType: "full" });
  for (const bad of [undefined, "", "{kaputt", "null", "{}"]) assert.equal(parseDrawing(bad), null);
});

test("Hochgeladenes Bild wird aus dem gespeicherten Bild gezeigt", () => {
  assert.equal(pictureSrc(ex({ image: "foto" })), "foto");
  assert.equal(pictureSrc(ex({ image: "a", frames: [{ image: "b", imageCropped: "c", canvasState: "" }] })), "c");
  assert.equal(hasPicture(ex({})), false);
  assert.equal(hasPicture(ex({ canvasState: state })), true);
  assert.equal(hasDrawing(ex({ image: "foto" })), false);
});

test("Hochgeladenes Bild bleibt beim Bearbeiten und Kopieren erhalten", () => {
  const { frames } = loadDesignerFrames(ex({ image: "foto" }));
  assert.equal(showsUploadedImage(frames[0]), true);
  assert.deepEqual(buildPictureFields(frames, "full", draw, false), { image: "foto", imageCropped: "", canvasState: "" });
});

test("Wer über ein hochgeladenes Bild zeichnet, ersetzt es", () => {
  const { frames } = loadDesignerFrames(ex({ image: "foto" }));
  const saved = buildPictureFields([{ ...frames[0], elements: [ball] }], "full", draw, false);
  assert.equal(saved?.image, "voll");
  assert.equal(saved?.frames?.length, 1);
});

test("Alle Bilder einer Übung behalten ihre Zeichnungsdaten", () => {
  const source = ex({ image: "x", canvasState: state, frames: [state, JSON.stringify({ elements: [ball, ball], fieldType: "half" })].map((canvasState) => ({ image: "x", canvasState })) });
  const { frames, fieldType } = loadDesignerFrames(source);
  assert.equal(fieldType, "half");
  const saved = buildPictureFields(frames, fieldType!, draw, true);
  assert.deepEqual(saved?.frames?.map((f) => f.canvasState), source.frames!.map((f) => f.canvasState));
});
