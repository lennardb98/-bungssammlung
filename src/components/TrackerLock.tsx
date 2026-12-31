/**
 * Sperrmodus des Spielzeit-Trackers: Das Gerät kann einem Spieler gegeben werden,
 * ohne dass er in andere Bereiche kommt. Entsperrt wird mit einer PIN.
 */
import React, { useCallback, useEffect, useState } from "react";
import { EmailAuthProvider, reauthenticateWithCredential } from "firebase/auth";
import { Lock, X } from "lucide-react";
import { useAuth } from "./AuthProvider";
import { useBackToClose } from "../lib/backToClose";
import { LOCK_KEY, PIN_LENGTH, TrackerLock, createLock, isValidPin, onlyPinDigits, parseLock, startRelease, tryPin } from "../lib/trackerLock";

const readLock = () => {
  try {
    return parseLock(localStorage.getItem(LOCK_KEY), Date.now());
  } catch {
    return null;
  }
};

/** Sperre dieses Geräts. Gilt auch nach dem Neuladen und in weiteren Tabs. */
export function useTrackerLock() {
  const [lock, setLockState] = useState<TrackerLock | null>(readLock);

  const setLock = useCallback((next: TrackerLock | null) => {
    try {
      if (next) localStorage.setItem(LOCK_KEY, JSON.stringify(next));
      else localStorage.removeItem(LOCK_KEY);
    } catch {
      /* Speicher nicht verfügbar: Sperre gilt bis zum Neuladen */
    }
    setLockState(next);
  }, []);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === LOCK_KEY || e.key === null) setLockState(readLock());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // „PIN vergessen“: Sperre endet zum angekündigten Zeitpunkt
  const releaseAt = lock?.releaseAt ?? null;
  useEffect(() => {
    if (!releaseAt) return;
    const t = setInterval(() => {
      if (Date.now() >= releaseAt) setLock(null);
    }, 1000);
    return () => clearInterval(t);
  }, [releaseAt, setLock]);

  return { lock, setLock };
}

function LockDialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useBackToClose(true, onClose);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[80] grid place-items-center overflow-y-auto bg-slate-900/50 p-4" role="dialog" aria-modal="true" aria-labelledby="lock-title">
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 id="lock-title" className="text-lg font-bold text-slate-900">{title}</h3>
          <button type="button" aria-label="Schließen" onClick={onClose} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function PinInput({ value, onChange, hidden, disabled }: { value: string; onChange: (v: string) => void; hidden?: boolean; disabled?: boolean }) {
  return (
    <input
      id="lock-pin"
      value={value}
      onChange={(e) => onChange(onlyPinDigits(e.target.value))}
      inputMode="numeric"
      autoComplete="off"
      autoFocus
      disabled={disabled}
      // kein type="password": sonst bietet der Browser an, die PIN zu speichern und auszufüllen
      style={hidden ? ({ WebkitTextSecurity: "disc" } as React.CSSProperties) : undefined}
      className="w-40 min-h-[52px] rounded-lg border border-slate-300 text-center text-2xl font-bold tabular-nums tracking-[0.3em] disabled:opacity-50"
    />
  );
}

const primaryBtn = "min-h-[44px] rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer";
const secondaryBtn = "min-h-[44px] rounded-lg bg-slate-100 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer";

/** Fenster zum Einschalten der Sperre. */
export function StartLockDialog({ onClose, onLock }: { onClose: () => void; onLock: (lock: TrackerLock) => void }) {
  const { user } = useAuth();
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isValidPin(pin)) return;
    try {
      onLock(await createLock(user.uid, pin));
    } catch (err) {
      console.error("Spielzeit: Sperre konnte nicht eingeschaltet werden.", err);
      setError("Die Sperre konnte nicht eingeschaltet werden.");
    }
  };
  return (
    <LockDialog title="Für Spieler sperren" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <p className="text-sm text-slate-600">
          Danach gehen nur noch Uhr, „Pause nachträglich“ und Wechsel. Alles andere in der App ist gesperrt, bis du deine PIN eingibst.
        </p>
        <label htmlFor="lock-pin" className="block text-sm font-semibold text-slate-700">PIN festlegen ({PIN_LENGTH} Ziffern)</label>
        <PinInput value={pin} onChange={setPin} />
        <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
          Den Browser selbst kann die App nicht sperren. Dafür gibt es am iPhone „Geführter Zugriff“ und bei Android „App anheften“ in den Einstellungen.
        </p>
        {error && <p className="text-sm text-rose-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={secondaryBtn}>Abbrechen</button>
          <button type="submit" disabled={!isValidPin(pin)} className={primaryBtn}>Sperren</button>
        </div>
      </form>
    </LockDialog>
  );
}

function UnlockDialog({ lock, setLock, onClose }: { lock: TrackerLock; setLock: (l: TrackerLock | null) => void; onClose: () => void }) {
  const { user } = useAuth();
  const [pin, setPin] = useState("");
  const [password, setPassword] = useState("");
  const [forgot, setForgot] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  const wait = Math.max(0, Math.ceil((lock.blockedUntil - now) / 1000));
  // Bei Google reicht auf dem eigenen Handy oft ein Tipp zum Anmelden. Das wäre keine Hürde, deshalb dort die Wartezeit.
  const hasPassword = !!user?.providerData.some((p) => p.providerId === "password");

  const submitPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || wait || !isValidPin(pin)) return;
    setBusy(true);
    const next = await tryPin(lock, pin, Date.now());
    setBusy(false);
    setLock(next);
    if (next) {
      setPin("");
      setNow(Date.now());
      setError("Die PIN stimmt nicht.");
    }
  };

  const submitPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !user?.email || !password) return;
    setBusy(true);
    setError("");
    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
      setLock(null);
    } catch (err: any) {
      setBusy(false);
      setPassword("");
      setError(
        err?.code === "auth/network-request-failed"
          ? "Dafür wird eine Internetverbindung gebraucht."
          : err?.code === "auth/too-many-requests"
          ? "Zu viele Versuche. Bitte später noch einmal probieren."
          : "Das Passwort stimmt nicht."
      );
    }
  };

  if (forgot) {
    return (
      <LockDialog title="PIN vergessen" onClose={onClose}>
        {hasPassword ? (
          <form onSubmit={submitPassword} className="space-y-3">
            <label htmlFor="lock-password" className="block text-sm font-semibold text-slate-700">Passwort deines CoachCanvas-Kontos</label>
            <input
              id="lock-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="off"
              autoFocus
              className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3 text-base"
            />
            {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => { setForgot(false); setError(""); }} className={secondaryBtn}>Zurück</button>
              <button type="submit" disabled={busy || !password} className={primaryBtn}>Entsperren</button>
            </div>
          </form>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">
              {lock.releaseAt
                ? `Die Sperre endet um ${new Date(lock.releaseAt).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })} Uhr von selbst. Mit der PIN geht es sofort.`
                : "Ohne PIN endet die Sperre nach 60 Minuten von selbst. Uhr und Wechsel laufen so lange normal weiter."}
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setForgot(false)} className={secondaryBtn}>Zurück</button>
              {!lock.releaseAt && (
                <button type="button" onClick={() => setLock(startRelease(lock, Date.now()))} className={primaryBtn}>60 Minuten starten</button>
              )}
            </div>
          </div>
        )}
      </LockDialog>
    );
  }

  return (
    <LockDialog title="Entsperren" onClose={onClose}>
      <form onSubmit={submitPin} className="space-y-3">
        <label htmlFor="lock-pin" className="block text-sm font-semibold text-slate-700">PIN des Trainers</label>
        <PinInput value={pin} onChange={(v) => { setPin(v); setError(""); }} hidden disabled={wait > 0} />
        {(wait > 0 || error) && (
          <p role="alert" className="text-sm text-rose-600">
            {wait > 0 ? `Zu viele falsche Eingaben. Nächster Versuch in ${wait} Sekunden.` : error}
          </p>
        )}
        <div className="flex items-center justify-between gap-2">
          <button type="button" onClick={() => { setForgot(true); setError(""); }} className="min-h-[44px] text-sm font-semibold text-slate-600 underline underline-offset-2 cursor-pointer">
            PIN vergessen?
          </button>
          <button type="submit" disabled={busy || wait > 0 || !isValidPin(pin)} className={primaryBtn}>Entsperren</button>
        </div>
      </form>
    </LockDialog>
  );
}

/** Vollbild ohne Menü, solange der Tracker gesperrt ist. */
export function LockedScreen({ lock, setLock, children }: { lock: TrackerLock; setLock: (l: TrackerLock | null) => void; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="flex items-center gap-2 border-b border-slate-200/80 bg-white px-4 py-2" style={{ paddingTop: "calc(0.5rem + env(safe-area-inset-top))" }}>
        <Lock className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
        <span className="flex-1 min-w-0 text-sm font-semibold text-slate-800">
          Gesperrt
          {lock.releaseAt && (
            <span className="block text-xs font-medium text-slate-600">
              endet um {new Date(lock.releaseAt).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })} Uhr
            </span>
          )}
        </span>
        <button type="button" onClick={() => setOpen(true)} className="min-h-[44px] rounded-lg bg-slate-100 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer">
          Entsperren
        </button>
      </div>
      <main className="mx-auto w-full max-w-7xl p-3 sm:p-5 pb-8">{children}</main>
      {open && <UnlockDialog lock={lock} setLock={setLock} onClose={close} />}
    </div>
  );
}
