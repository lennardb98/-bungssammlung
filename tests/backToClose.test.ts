import test from "node:test";
import assert from "node:assert/strict";
import { createBackStack } from "../src/lib/backToClose";

/** Kleiner Browser-Verlauf: pushState schneidet nach vorn ab, back() löst popstate sofort aus. */
function fakeWindow(hash = "#/kalender") {
  const entries: { state: any; hash: string }[] = [{ state: null, hash: "#/uebersicht" }, { state: null, hash }];
  let i = 1;
  const listeners: ((e: any) => void)[] = [];
  const tabs: string[] = [];
  const win: any = {
    location: { get hash() { return entries[i].hash; }, get href() { return entries[i].hash; } },
    history: {
      get state() { return entries[i].state; },
      pushState(state: any, _: string, url: string) { entries.splice(i + 1); entries.push({ state, hash: url }); i++; },
      back() {
        if (i === 0) { tabs.push("verlassen"); return; }
        i--;
        let stopped = false;
        for (const l of listeners) { if (!stopped) l({ state: entries[i].state, stopImmediatePropagation: () => { stopped = true; } }); }
      },
    },
    addEventListener: (_: string, l: any) => listeners.push(l),
    setTimeout: (fn: () => void) => { fn(); },
  };
  const stack = createBackStack(win);
  win.addEventListener("popstate", () => tabs.push(win.location.hash)); // Bereichswechsel der App
  const popup = (closes = true) => {
    const p = { open: true, closeCalls: 0, hide: () => { p.open = false; remove(); } };
    const remove = stack.add(() => { p.closeCalls++; if (closes) p.hide(); });
    return p;
  };
  return { win, tabs, popup };
}

test("Zurück schließt das Fenster und bleibt im Bereich, danach geht es normal zurück", () => {
  const { win, tabs, popup } = fakeWindow();
  const p = popup();
  win.history.back();
  assert.equal(p.open, false);
  assert.deepEqual(tabs, []);
  win.history.back();
  assert.deepEqual(tabs, ["#/uebersicht"]);
});

test("Zwei Fenster übereinander schließen einzeln, das oberste zuerst", () => {
  const { win, tabs, popup } = fakeWindow();
  const a = popup(), b = popup();
  win.history.back();
  assert.deepEqual([a.open, b.open], [true, false]);
  win.history.back();
  assert.deepEqual([a.open, b.open], [false, false]);
  assert.deepEqual(tabs, []);
});

test("Normal geschlossene Fenster kosten kein zusätzliches Zurück", () => {
  const { win, tabs, popup } = fakeWindow();
  popup().hide();
  popup().hide();
  win.history.back();
  assert.deepEqual(tabs, ["#/uebersicht"]);
});

test("Oberes Fenster normal geschlossen: Zurück schließt das untere", () => {
  const { win, tabs, popup } = fakeWindow();
  const a = popup();
  popup().hide();
  win.history.back();
  assert.equal(a.open, false);
  assert.deepEqual(tabs, []);
});

test("Bereichswechsel aus einem Fenster: Zurück führt in den alten Bereich, dann weiter ohne Leerlauf", () => {
  const { win, tabs, popup } = fakeWindow();
  const menu = popup();
  menu.hide();
  win.history.pushState(null, "", "#/uebungen");
  win.history.back();
  assert.deepEqual(tabs, ["#/kalender"]);
  win.history.back();
  assert.deepEqual(tabs, ["#/kalender", "#/uebersicht"]);
});

test("Fenster, das offen bleiben muss, fängt auch das nächste Zurück ab", () => {
  const { win, tabs, popup } = fakeWindow();
  const p = popup(false);
  win.history.back();
  win.history.back();
  assert.equal(p.closeCalls, 2);
  assert.deepEqual(tabs, []);
});
