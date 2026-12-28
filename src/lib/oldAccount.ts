/**
 * Alles von einem alten eigenen Konto auf das aktuelle übertragen (zwei Profile mit derselben E-Mail).
 * Ein Protokoll im alten Profil (`transferLog`) macht das Zurücknehmen möglich, bis das alte Profil gelöscht ist.
 */
import type { ExerciseSharing, ShareLevel, UserProfile } from "../../types";
import { scopeFor, type Row, type StoredData } from "./clubs";

/** Sammlungen, in denen Konten vorkommen. Spielzeit-Tracker und Changing Teams kann nur das Konto selbst lesen. */
export const ACCOUNT_DATA = ["exercises", "sessions", "periodization_plans", "matchday_plans", "team_rosters", "teams", "users", "role_permissions"] as const;
export type AccountCollection = (typeof ACCOUNT_DATA)[number];
export type AccountData = StoredData & { team_rosters: Row[]; role_permissions: Row[] };

/** `null` steht für: Das Feld fehlt. */
type Fields = Record<string, unknown>;
export interface TransferEntry { name: AccountCollection; id: string; before: Fields; after: Fields }
export interface FieldChange { name: AccountCollection; id: string; data: Fields }

/** Zwei Übungen vom 5.4.2026 mit dem Kürzel „LB“ ohne Konto. Lennard hat am 28.12.2026 bestätigt, dass es eigene sind. */
export const OWN_WITHOUT_ACCOUNT = ["9NcU0Lef8QCPXyA1tg38", "L4SkX7LWmTw8sBuQtOwB"];

const LISTS: Partial<Record<AccountCollection, string[]>> = {
  teams: ["trainerUids"],
  users: ["visibleTrainers", "visibleExerciseCreators", "visibleSessionCreators", "visiblePeriodizationCreators"],
  role_permissions: ["visibleExerciseCreators", "visibleSessionCreators", "visiblePeriodizationCreators"],
};

const norm = (s: unknown) => String(s ?? "").trim().toLowerCase();
const uidOf = (x: unknown) => String(x).trim();

/** Andere Profile mit derselben E-Mail wie das angemeldete Konto */
export const oldAccountsOf = (users: UserProfile[], current: { uid: string; email?: string | null } | null | undefined) =>
  current && norm(current.email) ? users.filter((u) => u.uid !== current.uid && norm(u.email) === norm(current.email)) : [];

type Me = { uid: string; shareExercises?: ShareLevel };

/**
 * Was ändert sich? Verein und Inhalt bleiben immer. Übungen werden weiter genau wie bisher geteilt, außer
 * `followProfile` ist gesetzt: Dann gilt die Einstellung im Profil, eigene Ausnahmen an der Übung bleiben.
 */
export function planTransfer(data: AccountData, from: string, to: Me, followProfile: boolean): TransferEntry[] {
  if (!from || from === to.uid) return [];
  const entries: TransferEntry[] = [];
  const add = (name: AccountCollection, row: Row, after: Fields) => {
    if (Object.keys(after).length === 0) return;
    entries.push({ name, id: row.id, before: Object.fromEntries(Object.keys(after).map((f) => [f, row[f] ?? null])), after });
  };

  for (const e of data.exercises) {
    const after: Fields = {};
    if (e.createdBy === from) after.createdBy = to.uid;
    if (e.trainerId === from) after.trainerId = to.uid;
    if (OWN_WITHOUT_ACCOUNT.includes(e.id) && !e.createdBy && !e.trainerId) after.createdBy = after.trainerId = to.uid;
    const owner = after.trainerId || (!e.trainerId && after.createdBy);
    if (owner && (!e.sharing || e.sharing === "default")) {
      const sharing: ExerciseSharing = followProfile ? "default" : e.scope === "global" ? "all" : e.scope === "club" ? "club" : "none";
      after.sharing = sharing;
      after.scope = scopeFor(sharing, to.shareExercises);
    }
    add("exercises", e, after);
  }
  for (const name of ["sessions", "periodization_plans", "matchday_plans", "team_rosters"] as const) {
    for (const row of data[name]) add(name, row, row.createdBy === from ? { createdBy: to.uid } : {});
  }
  // Freigaben für das alte Konto gelten danach für das aktuelle
  for (const name of ["teams", "users", "role_permissions"] as const) {
    for (const row of data[name]) {
      if (name === "users" && (row.id === from || row.id === to.uid)) continue;
      const after: Fields = {};
      for (const field of LISTS[name]!) {
        const list: unknown[] = Array.isArray(row[field]) ? row[field] : [];
        if (list.some((x) => uidOf(x) === from)) after[field] = Array.from(new Set(list.map((x) => (uidOf(x) === from ? to.uid : x))));
      }
      add(name, row, after);
    }
  }
  return entries;
}

/** Protokoll ergänzen, wenn nach dem ersten Mal noch etwas dazukam oder abgebrochen ist. */
export function mergeLog(log: TransferEntry[], entries: TransferEntry[]): TransferEntry[] {
  const merged = new Map(log.map((e) => [`${e.name}/${e.id}`, e]));
  for (const e of entries) {
    const known = merged.get(`${e.name}/${e.id}`);
    merged.set(`${e.name}/${e.id}`, known ? { ...e, before: { ...known.before, ...e.before }, after: { ...known.after, ...e.after } } : e);
  }
  return Array.from(merged.values());
}

/** Setzt nur zurück, was seit dem Übertragen niemand geändert hat. Gelöschtes bleibt gelöscht. */
export function planUndo(data: AccountData, log: TransferEntry[], from: string, to: string): FieldChange[] {
  return log.flatMap(({ name, id, before, after }) => {
    const row = data[name].find((r) => r.id === id);
    if (!row) return [];
    const back: Fields = {};
    for (const field of Object.keys(after)) {
      if (Array.isArray(after[field])) {
        // Inzwischen hinzugefügte oder entfernte Personen bleiben so
        const now: unknown[] = Array.isArray(row[field]) ? row[field] : [];
        if (!now.includes(to) || now.some((x) => uidOf(x) === from)) continue;
        const hadBoth = (before[field] as unknown[]).includes(to);
        back[field] = hadBoth ? [...now, from] : now.map((x) => (x === to ? from : x));
      } else if (field === "createdBy" || field === "trainerId") {
        if (row[field] === after[field]) back[field] = before[field];
      }
    }
    // Das Teilen gehört zur Person, der die Übung gehört
    if ("sharing" in after && (row.trainerId ? "trainerId" : "createdBy") in back && row.sharing === after.sharing) {
      back.sharing = before.sharing;
      back.scope = before.scope;
    }
    return Object.keys(back).length > 0 ? [{ name, id, data: back }] : [];
  });
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Zum Beispiel: ["34 Übungen", "2 Einheiten"] */
export function describeTransfer(entries: TransferEntry[]): string[] {
  const n = (name: AccountCollection) => entries.filter((e) => e.name === name).length;
  return [
    n("exercises") && count(n("exercises"), "Übung", "Übungen"),
    n("sessions") && count(n("sessions"), "Einheit", "Einheiten"),
    n("periodization_plans") && count(n("periodization_plans"), "Wochenplan", "Wochenpläne"),
    n("matchday_plans") && count(n("matchday_plans"), "Spieltagsplan", "Spieltagspläne"),
    n("team_rosters") && count(n("team_rosters"), "Kaderliste", "Kaderlisten"),
    n("teams") && `Kader-Freigabe für ${count(n("teams"), "Mannschaft", "Mannschaften")}`,
    n("users") && `Freigaben bei ${count(n("users"), "Trainer", "Trainern")}`,
    n("role_permissions") && `Freigaben bei ${count(n("role_permissions"), "Rolle", "Rollen")}`,
  ].filter((x): x is string => !!x);
}
