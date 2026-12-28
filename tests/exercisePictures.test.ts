import test from "node:test";
import assert from "node:assert/strict";
import type { Exercise } from "../types";
import { hasDrawing, hasPicture, parseDrawing, pictureSrc } from "../src/lib/exercisePictures";
import { createBackup, parseBackup, restorePictures, samePictures, stripPictures } from "../src/lib/pictureCleanup";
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

test("Neue Zeichnungen werden ohne fertiges Bild gespeichert", () => {
  const saved = buildPictureFields([{ id: "f", elements: [ball] }], "full", null, false);
  const canvasState = JSON.stringify({ elements: [ball], fieldType: "full" });
  assert.deepEqual(saved, { image: "", imageCropped: "", canvasState, frames: [{ canvasState }] });
  const upload = loadDesignerFrames(ex({ image: "foto" })).frames;
  assert.equal(buildPictureFields(upload, "full", null, false)?.image, "foto");
});

test("Alte Bilder entfernen: nur wo es eine lesbare Zeichnung gibt", () => {
  const drawn = ex({ image: "a", imageCropped: "b", canvasState: state, frames: [{ image: "a", imageCropped: "b", canvasState: state }, { image: "foto" }] });
  assert.deepEqual(stripPictures(drawn), { image: "", imageCropped: "", frames: [{ canvasState: state }, { image: "foto" }] });
  assert.equal(stripPictures({ ...drawn, ...stripPictures(drawn) }), null);
  assert.equal(stripPictures(ex({ image: "foto" })), null);
  assert.equal(stripPictures(ex({ image: "foto", canvasState: "{kaputt" })), null);
  assert.equal(stripPictures(ex({ image: "foto", frames: [{ image: "foto" }] })), null);
});

test("Sicherung: lesen, vergleichen und wiederherstellen", () => {
  const before = ex({ image: "a", imageCropped: "b", canvasState: state, frames: [{ image: "a", imageCropped: "b", canvasState: state }] });
  const [saved] = parseBackup(JSON.stringify(createBackup([before]))).exercises;
  assert.equal(samePictures(before, saved), true);
  const stripped = { ...before, ...stripPictures(before) };
  assert.deepEqual({ ...stripped, ...restorePictures(stripped, saved) }, before);
  const edited = { ...stripped, canvasState: "neu" };
  assert.equal(samePictures(edited, saved), false);
  assert.equal(restorePictures(edited, saved), null);
  assert.throws(() => parseBackup("{abgeschnitten"));
  assert.throws(() => parseBackup("{}"));
});
