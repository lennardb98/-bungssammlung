/**
 * Prüft firestore.rules zusammen mit den echten Speicherfunktionen der App.
 * Läuft nur gegen die Firebase-Emulatoren: npm run test:rules
 */
import test, { after, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { deleteApp, initializeApp } from "firebase/app";
import { connectAuthEmulator, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from "firebase/auth";
import {
  addDoc, collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, getFirestore,
  query, setDoc, terminate, updateDoc, where,
} from "firebase/firestore";
import { auth, db } from "../../lib/firebase";
import {
  checkInvitation, claimFeedbackPromptAsync, createInvitation, deleteSessionWithPlans, subscribeToExercises, subscribeToTeams, savePeriodizationPlan, savePeriodizationPlanWithUnits,
  saveSessionWithPlans, subscribeToPeriodizationPlans, subscribeToSessions, updateSession,
} from "../../lib/db";
import { setTrainerKaderTeams, loadTeamKader, saveTeamKader } from "../../lib/teamKaderStore";
import { addDaysIso, GERMAN_WEEKDAY_NAMES } from "../../src/lib/dateUtils";

const PROJECT = "bungssammlung";
connectFirestoreEmulator(db, "127.0.0.1", 8080);
connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
const ownerApp = initializeApp({ projectId: PROJECT, apiKey: "x" }, "owner");
const owner = getFirestore(ownerApp);
connectFirestoreEmulator(owner, "127.0.0.1", 8080, { mockUserToken: "owner" });

const USERS: Record<string, any> = {
  creator: { role: "trainer", team: "U15" },
  colleague: { role: "trainer", visibleSessionTeams: ["U15"], canSeeAllSessions: false },
  planner: { role: "trainer", visiblePeriodizationTeams: ["U15"] },
  spaced: { role: "trainer", visibleSessionTeams: ["U19"], visiblePeriodizationTeams: ["U19"] },
  foreign: { role: "trainer", team: "U17", visibleSessionTeams: ["U17"] },
  teamless: { role: "trainer", team: "" },
  head: { role: "cheftrainer" },
  headLimited: { role: "cheftrainer", canSeeAllSessions: false, visibleSessionTeams: ["U15"] },
  admin: { role: "vereinsadmin", canSeeAllSessions: false },
  boss: { role: "superuser" },
  pending: { role: "neuanmeldung", team: "U15", visibleSessionTeams: ["U15"], canSeeAllSessions: true },
};
const uids: Record<string, string> = {};
const mail = (name: string) => `${name.toLowerCase()}@example.test`;
const as = async (name: string) => { await signInWithEmailAndPassword(auth, mail(name), "geheim123"); };

const MONDAY = "2026-11-30";
const TUE = "2026-12-01";
const makePlan = (team: string, unitId?: string): any => ({
  id: `plan-${team}`, title: team, team, startDate: MONDAY, endDate: "2026-12-06", description: "", createdBy: uids.creator, createdAt: 1, phases: [],
  weeks: [{
    id: "w0", weekNumber: 1, phaseId: "p", tacticalFocus: "Ziel", technicalFocus: "", learningGoal: "Ziel", physicalLoad: "Medium", notes: "",
    exerciseIds: [], sessionIds: unitId ? [unitId] : [], calendarWeek: 49,
    trainingDays: GERMAN_WEEKDAY_NAMES.map((dayName, i) => ({
      id: `d${i}`, dayName, date: addDaysIso(MONDAY, i), type: "rest", focus: "", intensity: "",
      ...(unitId && i === 1 ? { type: "training", unitId, sessionIds: [unitId], learningGoal: "Pressing", dailyGoal: "Pressing", focus: "Pressing" } : {}),
    })),
  }],
});
const unit = (team: string, by = uids.creator) => ({
  title: team, team, date: TUE, type: "training", learningGoal: "Pressing", notes: "", exerciseIds: "[]", createdBy: by, createdAt: 1,
});

const denied = (p: Promise<unknown>) => assert.rejects(p, /permission|PERMISSION|false for/i);
const stored = async (path: string) => (await getDoc(doc(owner, path))).data() as any;
/** Wartet auf den ersten Stand eines Abos, der die Bedingung erfüllt. */
const until = <T,>(subscribe: (cb: (v: T) => void) => () => void, ok: (v: T) => boolean) =>
  new Promise<T>((resolve, reject) => {
    let last: T | undefined;
    let unsub = () => {};
    const timer = setTimeout(() => { unsub(); reject(new Error("Zeit abgelaufen, letzter Stand: " + JSON.stringify(last))); }, 6000);
    unsub = subscribe((v) => {
      last = v;
      if (ok(v)) { clearTimeout(timer); setTimeout(() => unsub(), 0); resolve(v); }
    });
  });

before(async () => {
  for (const name of Object.keys(USERS)) uids[name] = (await createUserWithEmailAndPassword(auth, mail(name), "geheim123")).user.uid;
});
beforeEach(async () => {
  await signOut(auth);
  await fetch(`http://127.0.0.1:8080/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: "DELETE" });
  await Promise.all([
    ...Object.entries(USERS).map(([n, u]) => setDoc(doc(owner, "users", uids[n]), { uid: uids[n], email: mail(n), displayName: n, createdAt: 1, ...u })),
    setDoc(doc(owner, "sessions/s15"), unit("U15")),
    setDoc(doc(owner, "sessions/s17"), unit("U17", uids.foreign)),
    setDoc(doc(owner, "sessions/s19"), unit("U19 ")),
    setDoc(doc(owner, "periodization_plans/plan-U15"), makePlan("U15", "s15")),
    setDoc(doc(owner, "periodization_plans/plan-U17"), makePlan("U17", "s17")),
    setDoc(doc(owner, "periodization_plans/plan-U19"), makePlan("U19", "s19")),
    setDoc(doc(owner, "teams/t15"), { name: "U15", createdAt: 1, trainerUids: [uids.creator] }),
    setDoc(doc(owner, "teams/t17"), { name: "U17", createdAt: 2 }),
    setDoc(doc(owner, "team_kader/t15"), { teamName: "U15", players: [], updatedAt: 1 }),
  ]);
});
after(async () => {
  await terminate(db); await terminate(owner); await deleteApp(ownerApp); await deleteApp(auth.app);
});

for (const who of ["creator", "colleague", "planner", "headLimited", "head", "admin", "boss"]) {
  test(`${who} speichert eine Einheit der U15, sie steht danach auch im Wochenplan`, async () => {
    await as(who);
    const [s] = await until(subscribeToAllowed, (l: any[]) => l.some((x) => x.id === "s15")).then((l: any[]) => l.filter((x) => x.id === "s15"));
    await saveSessionWithPlans({ ...s, learningGoal: `neu von ${who}` }, { id: "s15", previous: s });
    assert.equal((await stored("sessions/s15")).learningGoal, `neu von ${who}`);
    assert.equal((await stored("periodization_plans/plan-U15")).weeks[0].trainingDays[1].learningGoal, `neu von ${who}`);
    assert.equal((await stored("sessions/s15")).createdBy, uids.creator);
  });

  test(`${who} speichert den Wochenplan der U15 samt Einheit`, async () => {
    await as(who);
    const plans = await until<any[]>(subscribeToPeriodizationPlans, (l) => l.some((p) => p.id === "plan-U15"));
    const base = plans.find((p) => p.id === "plan-U15");
    assert.equal(base.weeks[0].trainingDays[1].unitId, "s15");
    const next = structuredClone(base);
    Object.assign(next.weeks[0].trainingDays[1], { learningGoal: "Plan", dailyGoal: "Plan", focus: "Plan" });
    await savePeriodizationPlanWithUnits(next, base);
    assert.equal((await stored("periodization_plans/plan-U15")).weeks[0].trainingDays[1].learningGoal, "Plan");
    assert.equal((await stored("sessions/s15")).learningGoal, "Plan");
  });
}

/** Wochenplan-Freigabe allein zeigt Einheiten nicht im Kalender; dann wird die Einheit direkt gelesen. */
function subscribeToAllowed(cb: (l: any[]) => void) {
  if (auth.currentUser!.uid !== uids.planner && auth.currentUser!.uid !== uids.admin) return subscribeToSessions(cb as any);
  getDoc(doc(db, "sessions/s15")).then((d) => cb([{ id: d.id, ...d.data() }]));
  return () => {};
}

test("Trainer sehen nur ihre Mannschaft", async () => {
  await as("foreign");
  assert.deepEqual((await until<any[]>(subscribeToSessions as any, (l) => l.length > 0)).map((s) => s.id), ["s17"]);
  assert.deepEqual((await until<any[]>(subscribeToPeriodizationPlans, (l) => l.length > 0)).map((p) => p.id), ["plan-U17"]);
});

test("Fremde Einheiten und Pläne lassen sich an der App vorbei nicht laden oder ändern", async () => {
  await as("foreign");
  await denied(getDocs(collection(db, "sessions")));
  await denied(getDocs(collection(db, "periodization_plans")));
  await denied(getDocs(query(collection(db, "sessions"), where("team", "==", "U15"))));
  await denied(getDoc(doc(db, "periodization_plans/plan-U15")));
  await denied(updateDoc(doc(db, "sessions/s15"), { notes: "x" }));
  await denied(updateDoc(doc(db, "periodization_plans/plan-U15"), { title: "x" }));
  await denied(deleteDoc(doc(db, "periodization_plans/plan-U15")));
  await denied(deleteDoc(doc(db, "sessions/s15")));
});

test("Ohne Mannschaft gibt es keinen Zugriff auf Einheiten ohne Mannschaft", async () => {
  await setDoc(doc(owner, "sessions/leer"), unit(""));
  await as("teamless");
  await denied(getDocs(query(collection(db, "sessions"), where("team", "==", ""))));
  await denied(updateDoc(doc(db, "sessions/leer"), { notes: "x" }));
});

test("Leerzeichen am Ende des Mannschaftsnamens: Einheit wird geladen und der Plantag bleibt gefüllt", async () => {
  await as("spaced");
  assert.deepEqual((await until<any[]>(subscribeToSessions as any, (l) => l.length > 0)).map((s) => s.id), ["s19"]);
  const [p] = await until<any[]>(subscribeToPeriodizationPlans, (l) => l.length > 0);
  assert.equal(p.weeks[0].trainingDays[1].unitId, "s19");
  await updateSession("s19", { notes: "geht" });
});

test("Andere Groß- und Kleinschreibung: Einheit verschwindet nicht aus dem Wochenplan und bleibt speicherbar", async () => {
  await updateDoc(doc(owner, "sessions/s19"), { team: "u19" });
  await as("spaced");
  const [base] = await until<any[]>(subscribeToPeriodizationPlans, (l) => l.length > 0 && l[0].weeks[0].trainingDays[1].learningGoal === "Pressing");
  assert.equal(base.weeks[0].trainingDays[1].unitId, "s19");
  const next = structuredClone(base);
  Object.assign(next.weeks[0].trainingDays[1], { learningGoal: "Plan", dailyGoal: "Plan", focus: "Plan" });
  await savePeriodizationPlanWithUnits(next, base);
  assert.equal((await stored("sessions/s19")).learningGoal, "Plan");
});

test("Gelöschte Einheit wird im Wochenplan zum freien Tag", async () => {
  await deleteDoc(doc(owner, "sessions/s15"));
  await as("colleague");
  await until<any[]>(subscribeToPeriodizationPlans, (l) => l.length > 0 && !l[0].weeks[0].trainingDays[1].unitId);
});

test("Neue Einheit und neuer Plan lassen sich anlegen, Ersteller löscht seine Einheit", async () => {
  await as("colleague");
  const id = await saveSessionWithPlans({ title: "neu", team: "U15", date: "2026-12-02", learningGoal: "Umschalten", exerciseIds: [], notes: "" }, {});
  assert.equal((await stored("periodization_plans/plan-U15")).weeks[0].trainingDays[2].unitId, id);
  await savePeriodizationPlan({ ...makePlan("U15"), id: "plan-neu", createdBy: uids.colleague });
  await deleteSessionWithPlans({ id, ...(await stored(`sessions/${id}`)) });
  assert.equal(await stored(`sessions/${id}`), undefined);
  assert.equal((await stored("periodization_plans/plan-U15")).weeks[0].trainingDays[2].unitId, undefined);
});

test("Geteilter Link zu einer Einheit geht ohne Anmeldung, Listen nicht", async () => {
  assert.equal((await getDoc(doc(db, "sessions/s15"))).exists(), true);
  await denied(getDocs(collection(db, "sessions")));
  await denied(getDoc(doc(db, "periodization_plans/plan-U15")));
});

test("Neuanmeldungen haben keinen Zugriff", async () => {
  await as("pending");
  await denied(getDocs(query(collection(db, "sessions"), where("team", "==", "U15"))));
  await denied(updateDoc(doc(db, "sessions/s15"), { notes: "x" }));
  await denied(addDoc(collection(db, "sessions"), unit("U15", uids.pending)));
});

test("Niemand gibt sich selbst Rechte", async () => {
  await as("foreign");
  const me = doc(db, "users", uids.foreign);
  for (const change of [{ role: "superuser" }, { team: "U15" }, { assignedTeams: ["U15"] }, { visibleSessionTeams: ["U15"] },
    { visiblePeriodizationTeams: ["U15"] }, { canSeeAllSessions: true }, { canSeeAllPeriodizations: true }]) await denied(updateDoc(me, change));
  await updateDoc(me, { displayName: "Neu", verein: "V", lastLogin: 5, feedbackPromptedUntil: "2026-12-01" });
  await denied(updateDoc(doc(db, "teams/t15"), { trainerUids: [uids.foreign] }));
  assert.equal(await claimFeedbackPromptAsync(uids.foreign, "2026-12-05"), true);
  await denied(getDocs(collection(db, "users")));
  await as("head");
  await denied(updateDoc(doc(db, "teams/t15"), { trainerUids: [uids.head] }));
  await as("admin");
  await updateDoc(doc(db, "users", uids.admin), { team: "U15" });
  await denied(updateDoc(doc(db, "users", uids.admin), { role: "superuser" }));
});

test("Registrierung: nur als Neuanmeldung oder mit der eingeladenen Rolle", async () => {
  await as("boss");
  await createInvitation({ email: "Eingeladen@example.test", role: "trainer", invitedBy: uids.boss });
  const cred = await createUserWithEmailAndPassword(auth, "eingeladen@example.test", "geheim123");
  assert.equal((await checkInvitation(cred.user.email!))?.role, "trainer");
  const mine = (extra: object) => setDoc(doc(db, "users", cred.user.uid), { uid: cred.user.uid, email: cred.user.email, displayName: "E", createdAt: 1, visibleTrainers: [], canSeeAllSessions: false, ...extra });
  await denied(mine({ role: "superuser" }));
  await denied(mine({ role: "cheftrainer" }));
  await denied(mine({ role: "trainer", canSeeAllSessions: true }));
  await denied(mine({ role: "trainer", visibleSessionTeams: ["U15"] }));
  await mine({ role: "trainer" });
  await as("pending");
  assert.equal(await checkInvitation(mail("pending")), null);
  const other = await createUserWithEmailAndPassword(auth, "fremd@example.test", "geheim123");
  const theirs = (role: string) => setDoc(doc(db, "users", other.user.uid), { uid: other.user.uid, email: other.user.email, displayName: "F", createdAt: 1, role });
  await denied(theirs("trainer"));
  await theirs("neuanmeldung");
});

test("Kader: Freigabe in der Nutzerverwaltung gibt Lesen und Schreiben, Einheiten allein nicht", async () => {
  await as("colleague");
  await denied(loadTeamKader("t15"));
  await as("boss");
  await setTrainerKaderTeams([{ id: "t15", trainerUids: [uids.creator] }, { id: "t17" }], uids.colleague, ["t15"]);
  assert.deepEqual((await stored("teams/t15")).trainerUids, [uids.creator, uids.colleague]);
  await as("colleague");
  await saveTeamKader("t15", { teamName: "U15", players: [], updatedAt: 2 });
  await as("boss");
  await setTrainerKaderTeams([{ id: "t15", trainerUids: [uids.creator, uids.colleague] }], uids.colleague, []);
  assert.deepEqual((await stored("teams/t15")).trainerUids, [uids.creator]);
  await as("colleague");
  await denied(loadTeamKader("t15"));
});

test("Übungen und Mannschaften laden wie bisher", async () => {
  await setDoc(doc(owner, "exercises/e1"), { name: "E", createdBy: uids.colleague, createdAt: 1 });
  await as("colleague");
  await until<any[]>(subscribeToExercises as any, (l) => l.length === 1);
  await until<any[]>(subscribeToTeams as any, (l) => l.length === 2);
});

test("Einheiten eines anderen Vereins bleiben auch für Admins gesperrt", async () => {
  await setDoc(doc(owner, "sessions/fremd"), { ...unit("U15"), clubId: "anderer" });
  await as("admin");
  await denied(updateDoc(doc(db, "sessions/fremd"), { notes: "x" }));
  await as("colleague");
  await denied(updateDoc(doc(db, "sessions/fremd"), { notes: "x" }));
});
