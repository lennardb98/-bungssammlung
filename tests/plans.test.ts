import test from "node:test";
import assert from "node:assert/strict";
import { canOpenTab, homeTab, isInPackage, mayAddFirstTeam, planEndFromDate, planEndToDate, planLevels, planStatus, soloSetup } from "../src/lib/plans";

const DAY = 86_400_000;
const now = new Date(2026, 11, 28, 12).getTime();
const trainer = { role: "trainer" as const };
const tabs = (p: any) => ["overview", "periodization", "sessions", "browse", "designer", "kader", "spielzeit", "abo"].filter((t) => canOpenTab(p, t, now));

test("Laufzeit: letzter Tag zählt ganz", () => {
  const end = planEndFromDate("2026-12-28")!;
  assert.equal(planEndToDate(end), "2026-12-28");
  assert.equal(planStatus({ ...trainer, plan: "planung", planEndsAt: end }, now), "ending");
  assert.equal(planStatus({ ...trainer, plan: "planung", planEndsAt: end }, end + 1), "expired");
  assert.equal(planStatus({ ...trainer, plan: "planung", planEndsAt: now + 60 * DAY }, now), "active");
  assert.equal(planStatus({ ...trainer, plan: "planung" }, now), "active");
  assert.equal(planEndFromDate(""), null);
  assert.equal(planEndFromDate("0002-01-01"), null);
});

test("Ohne Abo und für den Superuser ändert sich nichts", () => {
  const all = ["overview", "periodization", "sessions", "browse", "designer", "kader", "spielzeit"];
  assert.deepEqual(tabs(trainer), all);
  assert.deepEqual(tabs({ role: "superuser", plan: "planung", planEndsAt: 1 }), all);
  assert.deepEqual(tabs({ role: "standard_abo" }), ["periodization", "browse", "designer"]);
  assert.equal(homeTab({ role: "standard_abo" }), "browse");
  assert.equal(homeTab(trainer), "overview");
  assert.equal(planStatus({ ...trainer, planEndsAt: 1 }, now), "none");
  assert.deepEqual(planLevels(trainer), []);
});

test("Bereiche und Übungspakete je Abo", () => {
  const planung = { ...trainer, plan: "planung" as const, exercisePackage: "basis" as const };
  const komplett = { ...trainer, plan: "komplett" as const };
  assert.deepEqual(tabs(planung), ["sessions", "browse", "designer", "abo"]);
  assert.equal(homeTab(planung), "sessions");
  assert.equal(tabs(komplett).length, 8);
  assert.deepEqual([planung, { ...planung, exercisePackage: "plus" as const }, komplett].map((p) => planLevels(p, now)), [["basis"], ["basis", "plus"], ["basis", "plus"]]);
  assert.deepEqual([isInPackage({ level: "basis" }, planung), isInPackage({ level: "plus" }, planung), isInPackage({}, komplett)], [true, false, false]);
});

test("Abgelaufen: lesen ja, zeichnen und Pakete nein", () => {
  const planung = { ...trainer, plan: "planung" as const, planEndsAt: now - 1 };
  assert.deepEqual(tabs(planung), ["sessions", "browse", "abo"]);
  assert.equal(tabs({ ...planung, plan: "komplett" }).includes("designer"), false);
  assert.deepEqual(planLevels(planung, now), []);
  assert.deepEqual([isInPackage({ teaser: true }, planung), isInPackage({ level: "basis" }, planung), isInPackage({ teaser: true }, trainer)], [true, false, false]);
});

test("„Komplett“ für Einzeltrainer: Rechte nur, wenn jemand allein im eigenen Verein ist", () => {
  const solo = { uid: "a", role: "trainer" as const, clubId: "neu" };
  const other = { uid: "b", role: "trainer" as const, clubId: "stammverein" };
  assert.deepEqual(soloSetup(solo, [solo, other]), { role: "vereinsadmin", canSeeAllPeriodizations: true });
  assert.deepEqual(soloSetup({ ...solo, role: "vereinsadmin", canSeeAllPeriodizations: false }, [solo]), { canSeeAllPeriodizations: true });
  assert.equal(soloSetup({ ...solo, role: "admin", canSeeAllPeriodizations: true }, [solo]), null);
  assert.equal(soloSetup(solo, [solo, { ...other, clubId: "neu" }]), null);
  assert.equal(soloSetup({ ...solo, clubId: "stammverein" }, [solo]), null);
  assert.equal(soloSetup({ ...solo, clubId: undefined }, [solo]), null);
  assert.equal(soloSetup({ ...solo, role: "neuanmeldung" }, [solo]), null);
});

test("Erste Mannschaft anlegen: nur mit laufendem „Komplett“", () => {
  const admin = { role: "vereinsadmin" as const };
  assert.equal(mayAddFirstTeam({ ...admin, plan: "komplett" }, now), true);
  assert.deepEqual([admin, { ...admin, plan: "planung" as const }, { ...admin, plan: "komplett" as const, planEndsAt: now - 1 }, { ...trainer, plan: "komplett" as const }].map((p) => mayAddFirstTeam(p, now)), [false, false, false, false]);
});
