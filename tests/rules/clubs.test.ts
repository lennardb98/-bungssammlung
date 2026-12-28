/** Vereine trennen und Übungen teilen, mit den echten Funktionen der App. npm run test:rules */
import test, { after, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { deleteApp, initializeApp } from "firebase/app";
import { connectAuthEmulator, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from "firebase/auth";
import {
  addDoc, collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, getFirestore, query, setDoc, terminate, updateDoc, where,
} from "firebase/firestore";
import { auth, db } from "../../lib/firebase";
import {
  assignClubs, createInvitation, deleteUserProfile, loadAccountData, loadClubData, rememberProfile, removeClubs, saveExercise, saveMatchdayPlan, savePeriodizationPlan, saveSessionWithPlans, saveTeam,
  setExerciseSharing, setShareExercises, subscribeToExercises, subscribeToMatchdayPlans, subscribeToPeriodizationPlans, subscribeToSessions,
  subscribeToTeams, subscribeToUsers, transferAccount, undoTransfer, updateExercise,
} from "../../lib/db";
import { planTransfer, planUndo } from "../../src/lib/oldAccount";
import { loadTeamKader } from "../../lib/teamKaderStore";
import { HOME_CLUB_ID as HOME, planClubAssignment } from "../../src/lib/clubs";

const PROJECT = "bungssammlung";
connectFirestoreEmulator(db, "127.0.0.1", 8080);
connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
const ownerApp = initializeApp({ projectId: PROJECT, apiKey: "x" }, "owner-clubs");
const owner = getFirestore(ownerApp);
connectFirestoreEmulator(owner, "127.0.0.1", 8080, { mockUserToken: "owner" });

// Zwei Vereine, beide mit einer „U13“
const USERS: Record<string, any> = {
  boss: { role: "superuser" },
  anna: { role: "trainer", team: "U13", visibleSessionTeams: ["U13"], canSeeAllExercises: true },
  adminA: { role: "vereinsadmin" },
  ben: { role: "trainer", team: "U13", visibleSessionTeams: ["U13"], canSeeAllExercises: false },
  adminB: { role: "vereinsadmin" },
  headB: { role: "cheftrainer" },
};
const CLUB: Record<string, string> = { boss: HOME, anna: HOME, adminA: HOME, ben: "b", adminB: "b", headB: "b" };
const uids: Record<string, string> = {};
const mail = (n: string) => `${n.toLowerCase()}@clubs.test`;
const as = async (n: string) => {
  await signInWithEmailAndPassword(auth, mail(n), "geheim123");
  rememberProfile(uids[n], (await getDoc(doc(db, "users", uids[n]))).data() as any);
};
const denied = (p: Promise<unknown>) => assert.rejects(p, /permission|PERMISSION|false for/i);
const stored = async (path: string) => (await getDoc(doc(owner, path))).data() as any;
const until = <T,>(subscribe: (cb: (v: T) => void) => () => void, ok: (v: T) => boolean) =>
  new Promise<T>((resolve, reject) => {
    let last: T | undefined;
    let unsub = () => {};
    const timer = setTimeout(() => { unsub(); reject(new Error("Zeit abgelaufen, letzter Stand: " + JSON.stringify(last))); }, 6000);
    unsub = subscribe((v) => { last = v; if (ok(v)) { clearTimeout(timer); setTimeout(() => unsub(), 0); resolve(v); } });
  });
/** Liste der App, sobald sie genau diese Einträge zeigt */
const shows = (subscribe: any, ids: string[]) => until<any[]>(subscribe, (l) => JSON.stringify(l.map((x) => x.id ?? x.uid).sort()) === JSON.stringify([...ids].sort()));

const seed = (withClubs: boolean) => {
  const c = (who: string) => (withClubs ? { clubId: CLUB[who] } : {});
  const put = (path: string, data: object) => setDoc(doc(owner, path), data);
  const unit = (who: string, team: string) => ({ title: team, team, date: "2026-12-01", type: "training", learningGoal: "x", notes: "", exerciseIds: "[]", createdBy: uids[who], createdAt: 1, ...c(who) });
  const plan = (who: string, team: string) => ({ title: team, team, startDate: "2026-11-30", endDate: "2026-12-06", description: "", phases: [], weeks: [], createdBy: uids[who], createdAt: 1, ...c(who) });
  return Promise.all([
    ...Object.entries(USERS).map(([n, u]) => put(`users/${uids[n]}`, { uid: uids[n], email: mail(n), displayName: n, createdAt: 1, ...u, ...c(n) })),
    put("teams/ta", { name: "U13", createdAt: 1, trainerUids: [uids.anna], ...c("anna") }),
    put("teams/tb", { name: withClubs ? "U13" : "U13 B", createdAt: 1, trainerUids: [uids.ben], ...c("ben") }),
    put("team_kader/ta", { teamName: "U13", players: [], updatedAt: 1 }),
    put("team_kader/tb", { teamName: "U13", players: [], updatedAt: 1 }),
    put("sessions/sa", unit("anna", "U13")),
    put("sessions/sb", unit("ben", withClubs ? "U13" : "U13 B")),
    put("periodization_plans/plan-u13", plan("anna", "U13")),
    put("periodization_plans/plan-u13--b", plan("ben", withClubs ? "U13" : "U13 B")),
    put("exercises/ea1", { name: "A1", createdBy: uids.anna, trainerId: uids.anna, createdAt: 1, ...c("anna") }),
    put("exercises/ea2", { name: "A2", createdBy: uids.anna, createdAt: 2, ...c("anna") }),
    // Vom Superuser für Anna hochgeladen
    put("exercises/ea3", { name: "A3", createdBy: uids.boss, trainerId: uids.anna, createdAt: 3, ...c("anna") }),
    put("exercises/eb1", { name: "B1", createdBy: uids.ben, trainerId: uids.ben, createdAt: 4, ...c("ben") }),
    put("matchday_plans/ma", { team: "U13", createdBy: uids.anna, createdAt: 1, ...c("anna") }),
    put("matchday_plans/mb", { team: "U13", createdBy: uids.ben, createdAt: 1, ...c("ben") }),
    put(`clubs/${HOME}`, { name: "Verein A" }),
    put("clubs/b", { name: "Verein B" }),
  ]);
};

before(async () => {
  for (const n of Object.keys(USERS)) uids[n] = (await createUserWithEmailAndPassword(auth, mail(n), "geheim123")).user.uid;
});
beforeEach(async () => {
  await signOut(auth);
  await fetch(`http://127.0.0.1:8080/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: "DELETE" });
  await seed(true);
});
after(async () => { await terminate(db); await terminate(owner); await deleteApp(ownerApp); await deleteApp(auth.app); });

for (const [who, own] of [["anna", "a"], ["adminA", "a"], ["boss", "a"], ["ben", "b"], ["adminB", "b"]] as const) {
  test(`${who} sieht nur den eigenen Verein, obwohl beide eine U13 haben`, async () => {
    await as(who);
    await shows(subscribeToSessions, [`s${own}`]);
    await shows(subscribeToPeriodizationPlans, [own === "a" ? "plan-u13" : "plan-u13--b"]);
    await shows(subscribeToTeams, [`t${own}`]);
    await shows(subscribeToMatchdayPlans, [`m${own}`]);
    await shows(subscribeToExercises, own === "a" ? ["ea1", "ea2", "ea3"] : ["eb1"]);
  });
}

test("An der App vorbei bleibt der andere Verein auch für Admins zu", async () => {
  await as("adminB");
  for (const name of ["sessions", "periodization_plans", "teams", "exercises", "matchday_plans", "users"]) {
    await denied(getDocs(collection(db, name)));
    await denied(getDocs(query(collection(db, name), where("clubId", "==", HOME))));
  }
  await denied(getDocs(query(collection(db, "sessions"), where("team", "==", "U13"))));
  await denied(getDoc(doc(db, "periodization_plans/plan-u13")));
  await denied(getDoc(doc(db, "users", uids.anna)));
  for (const path of ["sessions/sa", "periodization_plans/plan-u13", "teams/ta", "exercises/ea1", "matchday_plans/ma"]) {
    await denied(updateDoc(doc(db, path), { notes: "x" }));
    await denied(deleteDoc(doc(db, path)));
  }
  await denied(loadTeamKader("ta"));
  await loadTeamKader("tb");
});

test("Kader: eingetragene Trainer ja, andere Trainer und andere Vereine nein", async () => {
  await as("anna");
  await loadTeamKader("ta");
  await denied(loadTeamKader("tb"));
  await as("headB");
  await denied(loadTeamKader("tb"));
});

test("Niemand wechselt selbst den Verein oder verschiebt Daten", async () => {
  await as("adminB");
  await denied(updateDoc(doc(db, "users", uids.adminB), { clubId: HOME }));
  await denied(updateDoc(doc(db, "sessions/sb"), { clubId: HOME }));
  await denied(updateDoc(doc(db, "teams/tb"), { clubId: HOME }));
  await denied(addDoc(collection(db, "exercises"), { name: "x", createdBy: uids.adminB, clubId: HOME }));
  await denied(addDoc(collection(db, "teams"), { name: "x", clubId: HOME }));
  await denied(setDoc(doc(db, "clubs/neu"), { name: "x" }));
});

test("Neues bekommt den eigenen Verein, der Wochenplan überschreibt nicht den gleichnamigen", async () => {
  await as("ben");
  const team = await saveTeam({ name: "U11" } as any) as any;
  assert.equal((await stored(`teams/${team?.id ?? team}`)).clubId, "b");
  const s = await saveSessionWithPlans({ title: "neu", team: "U13", date: "2026-12-02", learningGoal: "y", exerciseIds: [], notes: "" }, {});
  assert.equal((await stored(`sessions/${s}`)).clubId, "b");
  const before = await stored("periodization_plans/plan-u13");
  await savePeriodizationPlan({ id: "plan-123", title: "Neu", team: "U13", startDate: "2026-11-30", endDate: "2026-12-06", description: "", phases: [], weeks: [], createdAt: 5, createdBy: uids.ben } as any);
  assert.deepEqual(await stored("periodization_plans/plan-u13"), before);
  await saveMatchdayPlan({ team: "U13", createdAt: 1 } as any);
  const mine = (await getDocs(query(collection(owner, "matchday_plans"), where("clubId", "==", "b")))).size;
  assert.equal(mine, 2);
  const e = await saveExercise({ name: "Neu", trainerId: uids.ben } as any);
  assert.deepEqual([(await stored(`exercises/${e}`)).clubId, (await stored(`exercises/${e}`)).scope], ["b", "private"]);
});

test("Alle teilen, eine Ausnahme, wieder zurück", async () => {
  await as("anna");
  await setExerciseSharing("ea2", "none");
  await setShareExercises("all");
  assert.equal((await stored(`users/${uids.anna}`)).shareExercises, "all");
  await as("ben");
  await shows(subscribeToExercises, ["ea1", "ea3", "eb1"]);
  await updateDoc(doc(db, "exercises/ea1"), { ratings: [{ rating: 5 }] });
  await denied(updateDoc(doc(db, "exercises/ea1"), { name: "x" }));
  await denied(updateDoc(doc(db, "exercises/ea2"), { ratings: [] }));
  await denied(deleteDoc(doc(db, "exercises/ea1")));
  await as("anna");
  const e = await saveExercise({ name: "Neu", trainerId: uids.anna } as any);
  assert.equal((await stored(`exercises/${e}`)).scope, "global");
  await setShareExercises("none");
  await setExerciseSharing("ea1", "all");
  await as("ben");
  await shows(subscribeToExercises, ["ea1", "eb1"]);
});

test("Nur im eigenen Verein teilen: Kollegen ohne Freigabe sehen die Übungen, andere Vereine nicht", async () => {
  await updateDoc(doc(owner, "users", uids.headB), { canSeeAllExercises: false });
  await as("headB");
  await until<any[]>(subscribeToExercises as any, (l) => l.length === 0);
  await as("ben");
  await setShareExercises("club");
  assert.equal((await stored("exercises/eb1")).scope, "club");
  await as("headB");
  await shows(subscribeToExercises, ["eb1"]);
  await as("anna");
  await shows(subscribeToExercises, ["ea1", "ea2", "ea3"]);
  await denied(getDocs(query(collection(db, "exercises"), where("scope", "==", "club"))));
  // Ausnahmen in beide Richtungen
  await as("ben");
  await setExerciseSharing("eb1", "all");
  await as("anna");
  await shows(subscribeToExercises, ["ea1", "ea2", "ea3", "eb1"]);
  await as("ben");
  await setExerciseSharing("eb1", "none");
  await as("headB");
  await until<any[]>(subscribeToExercises as any, (l) => l.length === 0);
  // Wer nur im Verein teilt, wird auch von Admins nicht für alle freigegeben
  await as("adminB");
  const add = (scope: string) => addDoc(collection(db, "exercises"), { name: "x", createdBy: uids.adminB, trainerId: uids.ben, clubId: "b", scope });
  await denied(add("global"));
  await add("club");
});

test("Nur der Trainer selbst entscheidet über das Teilen", async () => {
  await as("adminA");
  await denied(updateDoc(doc(db, "exercises/ea1"), { scope: "global" }));
  await denied(updateDoc(doc(db, "exercises/ea1"), { scope: "club" }));
  await updateExercise("ea1", { name: "bearbeitet", trainerId: uids.anna });
  // Bei der Übung für einen anderen Trainer gilt dessen Einstellung
  await denied(addDoc(collection(db, "exercises"), { name: "x", createdBy: uids.adminA, trainerId: uids.anna, clubId: HOME, scope: "global" }));
  await as("anna");
  await setShareExercises("all");
  await setExerciseSharing("ea2", "all");
  await as("adminA");
  await updateExercise("ea2", { name: "bearbeitet", trainerId: uids.anna });
  assert.equal((await stored("exercises/ea2")).scope, "global");
  const e = await saveExercise({ name: "für Anna", trainerId: uids.anna } as any);
  assert.equal((await stored(`exercises/${e}`)).scope, "global");
  await updateExercise("ea1", { trainerId: uids.adminA });
  assert.deepEqual([(await stored("exercises/ea1")).scope, (await stored("exercises/ea1")).sharing], ["private", "default"]);
});

test("Nutzerliste: Admins sehen ihren Verein, der Superuser alle, Trainer niemanden", async () => {
  await as("adminB");
  await shows(subscribeToUsers, [uids.ben, uids.adminB, uids.headB]);
  await as("boss");
  await shows(subscribeToUsers, Object.values(uids));
  await as("ben");
  await denied(getDocs(query(collection(db, "users"), where("clubId", "==", "b"))));
});

test("Einladung: nur der eingeladene Verein", async () => {
  await as("boss");
  await createInvitation({ email: "gast@clubs.test", role: "trainer", invitedBy: uids.boss, clubId: "b" });
  const { user } = await createUserWithEmailAndPassword(auth, "gast@clubs.test", "geheim123");
  const mine = (clubId: string) => setDoc(doc(db, "users", user.uid), { uid: user.uid, email: user.email, displayName: "G", createdAt: 1, role: "trainer", clubId });
  await denied(mine(HOME));
  await mine("b");
});

test("Zuordnen und zurücknehmen: vorher, dazwischen und danach sieht jeder seine Daten", async () => {
  await fetch(`http://127.0.0.1:8080/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: "DELETE" });
  await seed(false);
  const all = async () => Object.fromEntries(await Promise.all(["users", "teams", "exercises", "sessions", "periodization_plans", "matchday_plans"].map(async (n) =>
    [n, (await getDocs(collection(owner, n))).docs.map((d) => ({ id: d.id, ...d.data() }))])));
  const before = await all();
  // Vorher: wie vor der Trennung, Übungen sieht jeder mit Freigabe
  await as("anna");
  await shows(subscribeToSessions, ["sa"]);
  await shows(subscribeToExercises, ["ea1", "ea2", "ea3", "eb1"]);
  await shows(subscribeToTeams, ["ta", "tb"]);

  await as("boss");
  const users = Object.fromEntries(Object.keys(USERS).map((n) => [uids[n], CLUB[n]]));
  const plan = planClubAssignment(await loadClubData(), { users, teams: { ta: HOME, tb: "b" } });
  assert.equal(await assignClubs(plan), 6 + 2 + 4 + 2 + 2 + 2);
  assert.deepEqual([(await stored("sessions/sb")).clubId, (await stored("exercises/ea3")).clubId, (await stored("exercises/eb1")).clubId], ["b", HOME, "b"]);
  await as("anna");
  await shows(subscribeToExercises, ["ea1", "ea2", "ea3"]);
  await shows(subscribeToTeams, ["ta"]);
  await as("boss");
  assert.equal(Object.values(planClubAssignment(await loadClubData(), { users, teams: {} })).flat().length, 0);
  await removeClubs(await loadClubData());
  assert.deepEqual(await all(), before);
});

test("Altes Konto: alles übernehmen, zurücknehmen, erneut übernehmen, löschen", async () => {
  const OLD = "altes-konto";
  await setDoc(doc(owner, "users", OLD), { uid: OLD, email: mail("boss"), displayName: "Alt", role: "superuser", createdAt: 1, clubId: HOME });
  await setDoc(doc(owner, "exercises/alt1"), { name: "Alt", createdBy: OLD, trainerId: OLD, createdAt: 5, clubId: HOME });
  await setDoc(doc(owner, "exercises/alt2"), { name: "Alt 2", trainerId: OLD, createdAt: 6, clubId: HOME, sharing: "all", scope: "global" });
  for (const path of ["sessions/sa", "periodization_plans/plan-u13", "matchday_plans/ma"]) await updateDoc(doc(owner, path), { createdBy: OLD });
  await setDoc(doc(owner, "team_rosters/r"), { teamName: "U13", players: [], createdBy: OLD, clubId: HOME });
  await updateDoc(doc(owner, "teams/ta"), { trainerUids: [OLD, uids.anna] });
  await updateDoc(doc(owner, "users", uids.anna), { visibleExerciseCreators: [OLD], canSeeAllExercises: false });
  await setDoc(doc(owner, "role_permissions/trainer"), { role: "trainer", visibleExerciseCreators: [OLD] });

  await as("boss");
  const me = { uid: uids.boss, shareExercises: "all" as const };
  const before = await loadAccountData();
  const plan = planTransfer(before, OLD, me, false);
  assert.equal(plan.length, 9);
  await as("anna");
  await denied(transferAccount(OLD, plan, []));

  await as("boss");
  await transferAccount(OLD, plan, []);
  const moved = await loadAccountData();
  assert.equal(planTransfer(moved, OLD, me, false).length, 0);
  assert.deepEqual([(await stored("exercises/alt1")).scope, (await stored("exercises/alt2")).scope, (await stored("exercises/alt1")).clubId], ["private", "global", HOME]);
  // Wer für das alte Konto freigegeben war, sieht die Übungen weiter
  await as("anna");
  await shows(subscribeToExercises, ["alt1", "alt2", "ea1", "ea2", "ea3"]);

  await as("boss");
  await undoTransfer(OLD, planUndo(moved, (await stored(`users/${OLD}`)).transferLog, OLD, uids.boss));
  assert.deepEqual(await loadAccountData(), before);

  await transferAccount(OLD, plan, []);
  await deleteUserProfile(OLD);
  assert.equal(await stored(`users/${OLD}`), undefined);
  // Die aktuelle Anmeldung funktioniert danach unverändert
  await signOut(auth);
  await as("boss");
  assert.equal((await stored(`users/${uids.boss}`)).role, "superuser");
  assert.equal(planTransfer(await loadAccountData(), OLD, me, false).length, 0);
});
