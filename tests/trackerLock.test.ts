import test from "node:test";
import assert from "node:assert/strict";
import { RELEASE_AFTER_MS, createLock, isValidPin, onlyPinDigits, parseLock, startRelease, tryPin } from "../src/lib/trackerLock";

const NOW = 1_800_000_000_000;

test("PIN: genau vier Ziffern", () => {
  assert.ok(isValidPin("0420"));
  for (const bad of ["", "123", "12345", "12a4"]) assert.equal(isValidPin(bad), false);
  assert.equal(onlyPinDigits("1a2 3456"), "1234");
});

test("richtige PIN hebt die Sperre auf, die PIN steht nicht im Klartext", async () => {
  const lock = await createLock("u1", "0420");
  assert.equal(JSON.stringify(lock).includes('"0420"'), false);
  assert.equal(await tryPin(lock, "0420", NOW), null);
});

test("nach fünf Fehlversuchen gilt eine Wartezeit, auch für die richtige PIN", async () => {
  let lock = await createLock("u1", "0420");
  for (let i = 0; i < 4; i++) lock = (await tryPin(lock, "1111", NOW))!;
  assert.equal(lock.blockedUntil, 0);
  lock = (await tryPin(lock, "1111", NOW))!;
  assert.equal(lock.blockedUntil, NOW + 30_000);
  assert.equal(await tryPin(lock, "0420", NOW + 1000), lock);
  assert.equal(await tryPin(lock, "0420", NOW + 30_000), null);
  lock = (await tryPin(lock, "1111", NOW + 30_000))!;
  assert.equal(lock.blockedUntil, NOW + 90_000);
});

test("PIN vergessen: Sperre endet nach der Wartezeit, erneutes Tippen verlängert nicht", async () => {
  const lock = startRelease(await createLock("u1", "0420"), NOW);
  assert.equal(startRelease(lock, NOW + 5000).releaseAt, NOW + RELEASE_AFTER_MS);
  const raw = JSON.stringify(lock);
  assert.deepEqual(parseLock(raw, NOW + RELEASE_AFTER_MS - 1), lock);
  assert.equal(parseLock(raw, NOW + RELEASE_AFTER_MS), null);
});

test("defekte Einträge sperren niemanden aus", () => {
  for (const raw of [null, "", "{", "null", "{}"]) assert.equal(parseLock(raw, NOW), null);
});
