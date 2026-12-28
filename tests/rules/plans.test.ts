/** Vereinswechsel und Abos, mit den echten Funktionen der App. npm run test:rules */
import test, { after, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { deleteApp, initializeApp } from "firebase/app";
import { connectAuthEmulator, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { addDoc, collection, connectFirestoreEmulator, doc, getDoc, getDocs, getFirestore, query, setDoc, terminate, updateDoc, where } from "firebase/firestore";
import { auth, db } from "../../lib/firebase";
import {
  loadClubData, moveToClub, rememberProfile, saveExercise, savePeriodizationPlan, savePlan, saveSessionWithPlans, saveTeam, setExerciseLevels, setTeasers,
  subscribeToExercises, subscribeToPeriodizationPlans, subscribeToSessions, subscribeToTeams, updateExercise,
} from "../../lib/db";
import { loadTeamKader, saveTeamKader } from "../../lib/teamKaderStore";
import { HOME_CLUB_ID as HOME, planClubMove } from "../../src/lib/clubs";
import { soloSetup } from "../../src/lib/plans";

const PROJECT = "bungssammlung";
connectFirestoreEmulator(db, "127.0.0.1", 8080);
connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
const ownerApp = initializeApp({ projectId: PROJECT, apiKey: "x" }, "owner-plans");
const owner = getFirestore(ownerApp);
connectFirestoreEmulator(owner, "127.0.0.1", 8080, { mockUserToken: "owner" });

const PAST = Date.now() - 1000;
const USERS: Record<string, any> = {
  boss: { role: "superuser", clubId: HOME },
  anna: { role: "trainer", team: "U13", visibleSessionTeams: ["U13", "U15"], clubId: HOME },
  ben: { role: "trainer", team: "U15", visibleSessionTeams: ["U15"], clubId: HOME },
  basis: { role: "vereinsadmin", clubId: "k", plan: "planung", exercisePackage: "basis" },
  plus: { role: "trainer", clubId: "k", plan: "planung", exercisePackage: "plus", planEndsAt: Date.now() + 1e9 },
  komplett: { role: "vereinsadmin", clubId: "k", plan: "komplett" },
  solo: { role: "trainer", clubId: "solo" },
  ended: { role: "vereinsadmin", clubId: "k", plan: "komplett", planEndsAt: PAST },
};
const uids: Record<string, string> = {};
const mail = (n: string) => `${n}@plans.test`;
const as = async (n: string) => {
  await signInWithEmailAndPassword(auth, mail(n), "geheim123");
  rememberProfile(uids[n], (await getDoc(doc(db, "users", uids[n]))).data() as any);
};
const denied = (p: Promise<unknown>) => assert.rejects(p, /permission|PERMISSION|false for/i);
const stored = async (path: string) => (await getDoc(doc(owner, path))).data() as any;
const put = (path: string, data: object) => setDoc(doc(owner, path), data);
const shows = (subscribe: any, ids: string[]) => new Promise<void>((resolve, reject) => {
  const want = JSON.stringify([...ids].sort());
  let last = "nichts";
  let unsub = () => {};
  const timer = setTimeout(() => { unsub(); reject(new Error(`erwartet ${want}, zuletzt ${last}`)); }, 6000);
  unsub = subscribe((l: any[]) => { last = JSON.stringify(l.map((x) => x.id).sort()); if (last === want) { clearTimeout(timer); setTimeout(() => unsub(), 0); resolve(); } });
});
const unit = (who: string, team: string, clubId: string) => ({ title: team, team, date: "2026-12-01", type: "training", learningGoal: "x", notes: "", exerciseIds: "[]", createdBy: uids[who], createdAt: 1, clubId });
const plan = (who: string, team: string, clubId: string) => ({ title: team, team, startDate: "2026-11-30", endDate: "2026-12-06", description: "", phases: [], weeks: [], createdBy: uids[who], createdAt: 1, clubId });
const newPlan = (team: string, id: string): any => { const { clubId: _c, ...p } = plan("boss", team, ""); return { ...p, id, title: "Neu", createdBy: undefined }; };

before(async () => {
  for (const n of Object.keys(USERS)) uids[n] = (await createUserWithEmailAndPassword(auth, mail(n), "geheim123")).user.uid;
});
beforeEach(async () => {
  await signOut(auth);
  await fetch(`http://127.0.0.1:8080/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: "DELETE" });
  await Promise.all([
    ...Object.entries(USERS).map(([n, u]) => put(`users/${uids[n]}`, { uid: uids[n], email: mail(n), displayName: n, createdAt: 1, ...u })),
    put("teams/t13", { name: "U13", createdAt: 1, trainerUids: [uids.anna], clubId: HOME }),
    put("teams/t15", { name: "U15", createdAt: 1, trainerUids: [uids.anna, uids.ben], clubId: HOME }),
    put("teams/tk", { name: "U9", createdAt: 1, trainerUids: [uids.basis, uids.komplett, uids.ended], clubId: "k" }),
    ...["t13", "t15", "tk"].map((t) => put(`team_kader/${t}`, { teamName: t, players: [{ id: "p", name: "Spieler" }], updatedAt: 1 })),
    put("sessions/s13", unit("anna", "U13", HOME)),
    put("sessions/s15", unit("anna", "U15", HOME)),
    put("sessions/sk", unit("ended", "U9", "k")),
    put("periodization_plans/plan-u13", plan("anna", "U13", HOME)),
    put("periodization_plans/plan-u9--k", plan("komplett", "U9", "k")),
    put("exercises/intern", { name: "I", createdBy: uids.anna, createdAt: 1, clubId: HOME }),
    put("exercises/basis", { name: "B", createdBy: uids.anna, createdAt: 2, clubId: HOME, level: "basis" }),
    put("exercises/plus", { name: "P", createdBy: uids.ben, createdAt: 3, clubId: HOME, level: "plus" }),
    put("exercises/probe", { name: "T", createdBy: uids.anna, createdAt: 5, clubId: HOME, teaser: true }),
    put("exercises/eigen", { name: "E", createdBy: uids.ended, createdAt: 6, clubId: "k2" }),
    put("exercises/zugeteilt", { name: "Z", createdBy: uids.boss, trainerId: uids.ended, createdAt: 7, clubId: "k2" }),
    put("exercises/alle", { name: "G", createdBy: uids.ben, createdAt: 4, clubId: HOME, scope: "global" }),
  ]);
});
after(async () => { await terminate(db); await terminate(owner); await deleteApp(ownerApp); await deleteApp(auth.app); });

test("Vereinswechsel: Mannschaft, Plan, Kader und Übungen gehen mit, der Rest bleibt", async () => {
  await as("boss");
  await moveToClub(uids.anna, planClubMove((await loadClubData()), uids.anna, "neu", { exercises: true, teamIds: ["t13"] }), "Neuer Verein");
  await as("anna");
  await shows(subscribeToSessions, ["s13"]);
  await shows(subscribeToPeriodizationPlans, ["plan-u13"]);
  await shows(subscribeToTeams, ["t13"]);
  await shows(subscribeToExercises, ["intern", "basis", "alle", "probe"]);
  assert.ok(await loadTeamKader("t13"));
  await denied(loadTeamKader("t15"));
  assert.deepEqual((await stored("teams/t15")).trainerUids, [uids.ben]);
  assert.equal((await stored(`users/${uids.anna}`)).verein, "Neuer Verein");
  await savePeriodizationPlan({ ...newPlan("U13", "plan-u13"), clubId: "neu" });
  await as("ben");
  await shows(subscribeToSessions, ["s15"]);
  await shows(subscribeToTeams, ["t15"]);
});

test("Neuer Plan überschreibt nie den Plan einer gewechselten Mannschaft", async () => {
  await put("periodization_plans/plan-u13", plan("anna", "U13", "neu"));
  await put(`users/${uids.ben}`, { uid: uids.ben, email: mail("ben"), ...USERS.ben, team: "U13", visibleSessionTeams: ["U13"] });
  for (const who of ["boss", "ben"]) {
    await as(who);
    assert.equal(await savePeriodizationPlan(newPlan("U13", "plan-u13")), `plan-u13--${HOME}`);
    assert.equal((await stored("periodization_plans/plan-u13")).title, "U13");
    assert.equal((await stored(`periodization_plans/plan-u13--${HOME}`)).clubId, HOME);
  }
});

for (const [who, ids] of [["basis", ["basis", "alle"]], ["plus", ["basis", "plus", "alle"]], ["komplett", ["basis", "plus", "alle"]], ["ended", ["probe", "eigen", "zugeteilt"]]] as const) {
  test(`Übungen im Abo: ${who}`, async () => {
    await as(who);
    await shows(subscribeToExercises, [...ids]);
    if (who === "basis") await denied(getDocs(query(collection(db, "exercises"), where("level", "==", "plus"))));
    if (who === "ended") {
      for (const [field, value] of [["level", "basis"], ["scope", "global"], ["clubId", "k"]]) await denied(getDocs(query(collection(db, "exercises"), where(field, "==", value))));
    }
  });
}

test("Trainer ohne Abo können Pakete anderer nicht abfragen", async () => {
  await as("anna");
  await denied(getDocs(query(collection(db, "exercises"), where("level", "==", "basis"))));
});

test("„Planung“: Einheiten und Übungen ja, Wochenplan, Kader und Spieltag nein", async () => {
  await as("basis");
  const id = await saveSessionWithPlans({ title: "Neu", team: "U9", date: "2026-12-02", type: "training" } as any);
  assert.equal((await stored(`sessions/${id}`)).clubId, "k");
  await saveExercise({ name: "Eigene", goal: [], principle: [] } as any);
  await shows(subscribeToPeriodizationPlans, []);
  await denied(getDoc(doc(db, "periodization_plans/plan-u9--k")));
  await denied(getDocs(query(collection(db, "periodization_plans"), where("clubId", "==", "k"))));
  await denied(getDocs(query(collection(db, "matchday_plans"), where("clubId", "==", "k"))));
  await denied(savePeriodizationPlan(newPlan("U9", "plan-u9--k")));
  await denied(getDoc(doc(db, "team_kader/tk")));
  await denied(setDoc(doc(db, "spielzeit", uids.basis), { x: 1 }));
  await denied(getDoc(doc(db, "changing_teams", uids.basis)));
});

test("„Komplett“: alles im eigenen Verein", async () => {
  await as("komplett");
  await shows(subscribeToPeriodizationPlans, ["plan-u9--k"]);
  assert.ok(await loadTeamKader("tk"));
  await setDoc(doc(db, "team_kader/tk"), { teamName: "U9", players: [] });
  await setDoc(doc(db, "spielzeit", uids.komplett), { x: 1 });
  await savePeriodizationPlan({ ...newPlan("U9", "plan-u9--k"), clubId: "k" });
});

test("„Komplett“ für Einzeltrainer: Kader und Wochenplan gehen sofort, ohne neue Regeln", async () => {
  const users = Object.entries(USERS).map(([n, u]) => ({ ...u, uid: uids[n] })) as any[];
  const solo = users.find((u) => u.uid === uids.solo);
  await as("solo");
  await denied(savePlan(uids.solo, soloSetup(solo, users)!));
  await as("boss");
  await savePlan(uids.solo, { plan: "komplett", ...soloSetup(solo, users) });
  await as("solo");
  const team = await saveTeam({ name: "U10" });
  await shows(subscribeToTeams, [team]);
  await saveTeamKader(team, { teamName: "U10", players: [] } as any);
  assert.ok(await loadTeamKader(team));
  const id = await savePeriodizationPlan(newPlan("U10", "plan-u10--solo"));
  await shows(subscribeToPeriodizationPlans, [id]);
  await denied(loadTeamKader("tk"));
});

test("Abgelaufen: alles lesbar, nichts speicherbar, auch an der App vorbei", async () => {
  await as("ended");
  await shows(subscribeToSessions, ["sk"]);
  await shows(subscribeToPeriodizationPlans, ["plan-u9--k"]);
  assert.ok(await loadTeamKader("tk"));
  await assert.rejects(saveExercise({ name: "X" } as any), /abgelaufen/);
  await denied(addDoc(collection(db, "exercises"), { name: "X", createdBy: uids.ended, clubId: "k" }));
  await denied(updateDoc(doc(db, "sessions/sk"), { title: "X" }));
  await denied(addDoc(collection(db, "sessions"), unit("ended", "U9", "k")));
  await denied(updateDoc(doc(db, "periodization_plans/plan-u9--k"), { title: "X" }));
  await denied(setDoc(doc(db, "team_kader/tk"), { players: [] }));
  await denied(updateDoc(doc(db, "teams/tk"), { name: "X" }));
  await savePlan(uids.ended, { planRequest: "verlaengern" });
  await as("boss");
  await savePlan(uids.ended, { planEndsAt: null, planRequest: null });
  assert.equal("planEndsAt" in (await stored(`users/${uids.ended}`)), false);
  await as("ended");
  await updateDoc(doc(db, "sessions/sk"), { title: "Wieder da" });
});

test("Abo und Pakete vergibt nur der Superuser", async () => {
  await as("basis");
  for (const change of [{ plan: "komplett" }, { exercisePackage: "plus" }, { planEndsAt: 0 }] as any[]) await denied(savePlan(uids.basis, change));
  await savePlan(uids.basis, { planRequest: "plus" });
  await as("anna");
  await denied(setExerciseLevels(["intern"], "basis"));
  await denied(setExerciseLevels(["basis"], null));
  await denied(setTeasers(["intern"], true));
  await denied(addDoc(collection(db, "exercises"), { name: "X", createdBy: uids.anna, clubId: HOME, level: "basis" }));
  await updateExercise("basis", { name: "Umbenannt" });
  const copy = await saveExercise({ name: "Kopie", goal: [], principle: [], level: "basis" } as any);
  assert.equal("level" in (await stored(`exercises/${copy}`)), false);
  await as("boss");
  await setExerciseLevels(["intern", "basis"], "plus");
  await setExerciseLevels(["plus"], null);
  assert.deepEqual([(await stored("exercises/intern")).level, (await stored("exercises/plus")).level], ["plus", undefined]);
  await signOut(auth);
  const { user } = await createUserWithEmailAndPassword(auth, "neu@plans.test", "geheim123");
  const profile = { uid: user.uid, email: "neu@plans.test", role: "neuanmeldung", createdAt: 1 };
  await denied(setDoc(doc(db, "users", user.uid), { ...profile, plan: "komplett" }));
  await setDoc(doc(db, "users", user.uid), { ...profile, planRequest: "plus" });
});
