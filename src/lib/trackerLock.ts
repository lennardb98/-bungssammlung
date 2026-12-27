/**
 * Sperrmodus des Spielzeit-Trackers: Regeln ohne Oberfläche.
 *
 * Die Sperre liegt nur auf diesem Gerät (localStorage), damit sie auch ohne Netz und nach
 * dem Neuladen gilt. Sie schützt vor Unfug beim Bedienen, nicht vor jemandem, der den
 * Browser verlässt oder dessen Daten löscht.
 */
export const LOCK_KEY = "coachcanvas_spielzeit_sperre";
export const PIN_LENGTH = 4;
/** So lange dauert es, bis die Sperre nach „PIN vergessen“ von selbst endet. */
export const RELEASE_AFTER_MS = 60 * 60_000;
const FREE_TRIES = 5;
const FIRST_BLOCK_MS = 30_000;
const MAX_BLOCK_MS = 5 * 60_000;

export interface TrackerLock {
  uid: string;
  salt: string;
  hash: string;
  /** Falsche Eingaben in Folge */
  fails: number;
  /** Bis dahin wird keine PIN angenommen (ms) */
  blockedUntil: number;
  /** „PIN vergessen“: ab dann endet die Sperre (ms) */
  releaseAt: number | null;
}

export const isValidPin = (pin: string) => new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin);
export const onlyPinDigits = (raw: string) => raw.replace(/\D/g, "").slice(0, PIN_LENGTH);

async function hashPin(salt: string, pin: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}:${pin}`));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function createLock(uid: string, pin: string): Promise<TrackerLock> {
  if (!isValidPin(pin)) throw new Error(`Die PIN braucht ${PIN_LENGTH} Ziffern.`);
  const salt = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
  return { uid, salt, hash: await hashPin(salt, pin), fails: 0, blockedUntil: 0, releaseAt: null };
}

/** Prüft die PIN. Gibt null zurück, wenn sie stimmt, sonst die Sperre mit gezähltem Fehlversuch. */
export async function tryPin(lock: TrackerLock, pin: string, now: number): Promise<TrackerLock | null> {
  if (now < lock.blockedUntil) return lock;
  if ((await hashPin(lock.salt, pin)) === lock.hash) return null;
  const fails = lock.fails + 1;
  const block = fails < FREE_TRIES ? 0 : Math.min(MAX_BLOCK_MS, FIRST_BLOCK_MS * 2 ** (fails - FREE_TRIES));
  return { ...lock, fails, blockedUntil: block ? now + block : 0 };
}

export const startRelease = (lock: TrackerLock, now: number): TrackerLock =>
  lock.releaseAt ? lock : { ...lock, releaseAt: now + RELEASE_AFTER_MS };

export function parseLock(raw: string | null, now: number): TrackerLock | null {
  if (!raw) return null;
  try {
    const l = JSON.parse(raw);
    if (!l || typeof l.uid !== "string" || typeof l.salt !== "string" || typeof l.hash !== "string") return null;
    if (l.releaseAt && now >= l.releaseAt) return null;
    return { uid: l.uid, salt: l.salt, hash: l.hash, fails: l.fails || 0, blockedUntil: l.blockedUntil || 0, releaseAt: l.releaseAt || null };
  } catch {
    return null;
  }
}
