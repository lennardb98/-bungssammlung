/**
 * Spielzeit-Tracker: Startelf eintragen, Spieluhr starten, Einsatzminuten laufen mit.
 * Wechsel: Spieler auf dem Platz und auf der Bank antippen.
 * Zustand lokal (läuft auch offline weiter).
 * Mit Mannschaft: Spieler aus dem Mannschaftskader, Archiv für alle Trainer der Mannschaft.
 * Ohne Mannschaft („Eigener Kader“): Kader + Archiv im eigenen Konto.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Lock, Timer, Trash2, Undo2, X } from 'lucide-react';
import { PageHeader } from './PageHeader';
import { useAuth } from './AuthProvider';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import {
  ArchivedGame,
  SpielzeitPlayer,
  deleteGame,
  loadKader,
  saveGame,
  saveKader,
  subscribeGames,
} from '@/lib/spielzeitStore';
import { KaderPlayer, deleteTeamGame, saveTeamGame, subscribeTeamGames, subscribeTeamKader } from '@/lib/teamKaderStore';
import { useMyTeams } from './KaderTab';
import { StartLockDialog } from './TrackerLock';
import type { TrackerLock } from '../lib/trackerLock';
import { useBackToClose } from "../lib/backToClose";
import { HoldToDeleteButton } from "@/components/ui/hold-to-delete-button";

// --- Typen & Hilfsfunktionen ---

type LogEntry = { t: number; in: string | null; out: string | null };
interface GameState {
  acc: number;
  runAt: number | null;
  on: Record<string, number>; // Spieler-ID -> Spielzeit beim Einwechseln
  played: Record<string, number>; // abgeschlossene Einsatzzeit
  log: LogEntry[];
  opp?: string;
  date?: string;
  savedId?: string;
  savedSig?: string;
}
interface TrackerState {
  players: SpielzeitPlayer[];
  size: number;
  g: GameState;
  kAt?: number; // letzte Kader-Änderung (ms)
}
type View = 'spiel' | 'kader' | 'auswertung' | 'archiv';
type CloudStatus = 'wait' | 'ok' | 'local' | 'err';

const KEY = 'coachcanvas_spielzeit_v1';
const TEAM_KEY = 'coachcanvas_spielzeit_team'; // zuletzt gewählte Mannschaft ('' = eigener Kader)
const storageKey = (teamId: string) => (teamId ? `${KEY}_team_${teamId}` : KEY);
const uid = () => Math.random().toString(36).slice(2, 9);
const fmt = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
};
const minute = (ms: number) => Math.floor(ms / 60000) + 1;
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const deDate = (iso: string) => {
  const [y, m, d] = String(iso).split('-');
  return d && m && y ? `${d}.${m}.${y}` : String(iso);
};
const numV = (n: string) => (n === '' || n == null ? '' : isNaN(+n) ? String(n) : +n);
const parseT = (raw: string): number | null => {
  const v = raw.trim().replace(',', ':').replace('.', ':');
  const m = v.match(/^(\d{1,3})(?::(\d{1,2}))?$/);
  if (!m || (m[2] && +m[2] > 59)) return null;
  return (+m[1] * 60 + +(m[2] || 0)) * 1000;
};
const kaderKey = (s: TrackerState) =>
  JSON.stringify([s.players.map(({ id, n, name, start }) => ({ id, n: String(n ?? ''), name: String(name ?? ''), start: !!start })), s.size]);

const newGame = (players: SpielzeitPlayer[]): GameState => ({
  acc: 0,
  runAt: null,
  on: Object.fromEntries(players.filter((p) => p.start).map((p) => [p.id, 0])),
  played: {},
  log: [],
});

function loadLocal(key: string = KEY): TrackerState {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const s = JSON.parse(raw);
      if (s && Array.isArray(s.players)) {
        if (!(s.size > 0)) s.size = 11;
        if (!s.g) s.g = newGame(s.players);
        return s;
      }
    }
  } catch {
    /* defekte Daten ignorieren */
  }
  return { players: [], size: 11, g: newGame([]) };
}

// --- Komponente ---

const byNumber = (a: { n: string; name: string }, b: { n: string; name: string }) => {
  const na = parseInt(a.n, 10);
  const nb = parseInt(b.n, 10);
  if (isNaN(na) !== isNaN(nb)) return isNaN(na) ? 1 : -1;
  return (isNaN(na) ? 0 : na - nb) || a.name.localeCompare(b.name);
};

interface SpielzeitTabProps {
  onOpenKader?: () => void;
  /** Schaltet den Sperrmodus ein. */
  onLock?: (lock: TrackerLock) => void;
  /** Sperrmodus: nur Uhr, „Pause nachträglich“, Wechsel und Rückgängig. */
  locked?: boolean;
}

export function SpielzeitTab({ onOpenKader, onLock, locked = false }: SpielzeitTabProps = {}) {
  const { user } = useAuth();
  const { myTeams, loaded: teamsLoaded } = useMyTeams();
  const [teamId, setTeamId] = useState<string>(() => localStorage.getItem(TEAM_KEY) || '');
  const teamRef = useRef(teamId);
  const team = myTeams.find((t) => t.id === teamId) || null;
  const sRef = useRef<TrackerState>(loadLocal(storageKey(teamId)));
  const S = sRef.current;
  const G = S.g;
  const [, setVersion] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [view, setView] = useState<View>('spiel');
  const [pick, setPick] = useState<{ out: string | null; in: string | null }>({ out: null, in: null });
  const [toast, setToast] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ message: string; onYes: () => void; danger?: boolean } | null>(null);
  const [retroOpen, setRetroOpen] = useState(false);
  useBackToClose(retroOpen, () => setRetroOpen(false));
  const [lockOpen, setLockOpen] = useState(false);
  const [retroValue, setRetroValue] = useState('');
  const [addN, setAddN] = useState('');
  const [addName, setAddName] = useState('');
  const [cloud, setCloud] = useState<CloudStatus>(user ? 'wait' : 'local');
  const [games, setGames] = useState<ArchivedGame[]>([]);
  const [msg, setMsg] = useState<Record<string, string>>({});
  const undoStack = useRef<string[]>([]);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>();
  const kaderTimer = useRef<ReturnType<typeof setTimeout>>();
  const lastKader = useRef<string>(kaderKey(S));
  const cloudReady = useRef(false);
  const wakeLock = useRef<any>(null);
  const addNameRef = useRef<HTMLInputElement>(null);

  // --- Uhr & Berechnungen ---
  // `now` sorgt nur fürs regelmäßige Neuzeichnen; gerechnet wird mit der echten Zeit.
  const clock = () => G.acc + (G.runAt ? Math.max(now, Date.now()) - G.runAt : 0);
  const played = (id: string) => (G.played[id] || 0) + (id in G.on ? clock() - G.on[id] : 0);
  const started = () => clock() > 0 || !!G.runAt;
  const byId = (id: string | null) => S.players.find((p) => p.id === id);
  const label = (p?: SpielzeitPlayer) => (p ? (p.n !== '' && p.n != null ? '#' + p.n + ' ' : '') + p.name : '?');

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  const setFlash = (key: string, text: string, clearAfter = 0) => {
    setMsg((m) => ({ ...m, [key]: text }));
    if (clearAfter) setTimeout(() => setMsg((m) => (m[key] === text ? { ...m, [key]: '' } : m)), clearAfter);
  };

  // Speichern: lokal sofort, Kader bei Änderung zusätzlich in die Datenbank
  const commit = () => {
    const k = kaderKey(sRef.current);
    if (!teamRef.current && k !== lastKader.current) {
      lastKader.current = k;
      sRef.current.kAt = Date.now();
      scheduleKaderPush();
    }
    try {
      localStorage.setItem(storageKey(teamRef.current), JSON.stringify(sRef.current));
    } catch {
      /* Speicher voll – ignorieren */
    }
    setNow(Date.now());
    setVersion((v) => v + 1);
  };

  const scheduleKaderPush = () => {
    if (!user || !cloudReady.current || teamRef.current) return;
    clearTimeout(kaderTimer.current);
    kaderTimer.current = setTimeout(() => {
      const s = sRef.current;
      saveKader(user.uid, { players: s.players, size: s.size, at: s.kAt || Date.now() })
        .then(() => setCloud('ok'))
        .catch((err) => {
          console.warn('Spielzeit: Kader konnte nicht in der Datenbank gespeichert werden.', err);
          setCloud('err');
        });
    }, 800);
  };

  // Gewählte Mannschaft prüfen, sobald die Mannschaften geladen sind
  useEffect(() => {
    if (!teamsLoaded || locked) return;
    const stored = localStorage.getItem(TEAM_KEY);
    if (teamId && !myTeams.some((t) => t.id === teamId)) switchTeam(myTeams[0]?.id || '');
    else if (stored === null && myTeams.length) switchTeam(myTeams[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teamsLoaded, myTeams]);

  const switchTeam = (next: string) => {
    if (next === teamRef.current) return;
    try {
      localStorage.setItem(storageKey(teamRef.current), JSON.stringify(sRef.current));
    } catch { /* ignorieren */ }
    localStorage.setItem(TEAM_KEY, next);
    teamRef.current = next;
    sRef.current = loadLocal(storageKey(next));
    lastKader.current = kaderKey(sRef.current);
    cloudReady.current = false;
    undoStack.current = [];
    setPick({ out: null, in: null });
    setGames([]);
    setCloud(user ? 'wait' : 'local');
    setTeamId(next);
  };

  // Mannschaftskader übernehmen: Startelf-Markierungen bleiben, Spieler im laufenden Spiel bleiben erhalten
  const applyTeamKader = (kader: KaderPlayer[]) => {
    const s = sRef.current;
    const g = s.g;
    const prev = new Map<string, SpielzeitPlayer>(s.players.map((p) => [p.id, p] as [string, SpielzeitPlayer]));
    const ids = new Set(kader.map((k) => k.id));
    const inGame = (id: string) => id in g.on || id in g.played || g.log.some((e) => e.in === id || e.out === id);
    const next: SpielzeitPlayer[] = kader
      .slice()
      .sort(byNumber)
      .map((k) => ({ id: k.id, n: String(k.n ?? ''), name: k.name, start: !!prev.get(k.id)?.start }));
    for (const p of s.players) if (!ids.has(p.id) && inGame(p.id)) next.push(p);
    s.players = next;
    if (!(g.acc > 0 || g.runAt) && !g.log.length) g.on = newGame(next).on;
    try { localStorage.setItem(storageKey(teamRef.current), JSON.stringify(s)); } catch { /* ignorieren */ }
    setVersion((v) => v + 1);
  };

  // Mannschaft: Kader und Archiv der Mannschaft abonnieren
  useEffect(() => {
    if (!teamId) return;
    if (!user) {
      setCloud('local');
      return;
    }
    let cancelled = false;
    const unsubKader = subscribeTeamKader(
      teamId,
      (k) => {
        if (cancelled) return;
        applyTeamKader(k?.players || []);
        setCloud('ok');
      },
      (err) => {
        console.warn('Spielzeit: Mannschaftskader nicht erreichbar.', err);
        if (!cancelled) setCloud('err');
      }
    );
    const unsubGames = subscribeTeamGames(
      teamId,
      (list) => !cancelled && setGames(list),
      (err) => console.warn('Spielzeit: Archiv der Mannschaft nicht erreichbar.', err)
    );
    return () => {
      cancelled = true;
      unsubKader();
      unsubGames();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teamId, user?.uid]);

  // Eigener Kader: laden (neuerer Stand gewinnt) und Archiv abonnieren
  useEffect(() => {
    if (teamId) return;
    if (!user) {
      setCloud('local');
      return;
    }
    let cancelled = false;
    let unsub: (() => void) | null = null;
    loadKader(user.uid)
      .then((remote) => {
        if (cancelled) return;
        const s = sRef.current;
        const hasRemote = !!remote && Array.isArray(remote.players);
        if (hasRemote && ((remote!.at || 0) > (s.kAt || 0) || s.players.length === 0)) {
          s.players = remote!.players.map((p) => ({ ...p }));
          if (remote!.size > 0) s.size = remote!.size;
          s.kAt = remote!.at || 0;
          if (!(s.g.acc > 0 || s.g.runAt) && !s.g.log.length) s.g.on = newGame(s.players).on;
          lastKader.current = kaderKey(s);
          try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignorieren */ }
          setVersion((v) => v + 1);
        }
        if (cancelled) return;
        cloudReady.current = true;
        setCloud('ok');
        if (s.players.length && (!hasRemote || kaderKey(s) !== kaderKey({ ...s, players: remote!.players, size: remote!.size }))) {
          scheduleKaderPush();
        }
        unsub = subscribeGames(
          user.uid,
          (list) => !cancelled && setGames(list),
          (err) => {
            console.warn('Spielzeit: Archiv nicht erreichbar.', err);
            if (!cancelled) setCloud('err');
          }
        );
      })
      .catch((err) => {
        console.warn('Spielzeit: Datenbank nicht erreichbar, speichere nur lokal.', err);
        if (!cancelled) setCloud('local');
      });
    return () => {
      cancelled = true;
      unsub?.();
      clearTimeout(kaderTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teamId, user?.uid]);

  // Bildschirm wach halten, solange die Uhr läuft
  const wake = async (on: boolean) => {
    try {
      const nav: any = navigator;
      if (on && !wakeLock.current && nav.wakeLock) {
        wakeLock.current = await nav.wakeLock.request('screen');
        wakeLock.current.addEventListener('release', () => (wakeLock.current = null));
      } else if (!on && wakeLock.current) {
        await wakeLock.current.release();
        wakeLock.current = null;
      }
    } catch {
      /* nicht unterstützt */
    }
  };
  useEffect(() => {
    if (sRef.current.g.runAt) wake(true);
    const onVis = () => {
      if (document.visibilityState === 'visible' && sRef.current.g.runAt) wake(true);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      wake(false);
    };
  }, []);

  // --- Rückgängig ---
  const showToast = (text: string, ms = 7000) => {
    setToast(text);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), ms);
  };
  const remember = (text: string, withClock = false) => {
    undoStack.current.push(
      JSON.stringify({ on: G.on, played: G.played, log: G.log, ...(withClock ? { clk: { acc: G.acc, runAt: G.runAt } } : {}) })
    );
    if (undoStack.current.length > 30) undoStack.current.shift();
    // Eine nachgetragene Pause ändert viele Zeiten auf einmal: länger Zeit zum Zurücknehmen
    showToast(text, withClock ? 30000 : 7000);
  };
  const undo = () => {
    const raw = undoStack.current.pop();
    if (!raw) return;
    const o = JSON.parse(raw);
    G.on = o.on;
    G.played = o.played;
    G.log = o.log;
    if (o.clk) {
      G.acc = o.clk.acc;
      G.runAt = o.clk.runAt;
      wake(!!G.runAt);
    }
    setToast(null);
    commit();
  };

  // --- Aktionen ---
  const doSub = (outId: string | null, inId: string | null) => {
    const t = clock();
    remember(
      outId && inId ? `${label(byId(inId))} für ${label(byId(outId))}` : outId ? `${label(byId(outId))} raus` : `${label(byId(inId))} rein`
    );
    if (outId) {
      G.played[outId] = (G.played[outId] || 0) + t - G.on[outId];
      delete G.on[outId];
    }
    if (inId) G.on[inId] = t;
    if (started()) G.log.push({ t, in: inId, out: outId });
    else {
      const o = byId(outId);
      const i = byId(inId);
      if (o) o.start = false;
      if (i) i.start = true;
    }
    setPick({ out: null, in: null });
    commit();
  };

  const tapPlayer = (id: string) => {
    const isOn = id in G.on;
    const next = { ...pick };
    if (isOn) next.out = next.out === id ? null : id;
    else next.in = next.in === id ? null : id;
    if (next.out && next.in) return doSub(next.out, next.in);
    setPick(next);
  };

  const toggleClock = () => {
    const n = Object.keys(G.on).length;
    const startNow = () => {
      G.runAt = Date.now();
      wake(true);
      commit();
    };
    if (!G.runAt && !clock() && n !== S.size) {
      setConfirm({ message: `Es stehen ${n} statt ${S.size} Spieler auf dem Platz. Trotzdem anpfeifen?`, onYes: startNow });
      return;
    }
    if (G.runAt) {
      G.acc += Date.now() - G.runAt;
      G.runAt = null;
      wake(false);
      commit();
    } else startNow();
  };

  const gameSig = () => [Math.round(clock() / 1000), G.log.length, G.opp || '', S.players.length].join('|');

  const startNewGame = () => {
    const unsaved = cloud === 'ok' && clock() > 0 && G.savedSig !== gameSig();
    setConfirm({
      message:
        'Neues Spiel beginnen? Uhr, Zeiten und Wechsel werden zurückgesetzt. Der Kader bleibt.' +
        (unsaved ? ' Das aktuelle Spiel ist noch nicht im Archiv gespeichert.' : ''),
      onYes: () => {
        S.g = newGame(S.players);
        undoStack.current = [];
        setPick({ out: null, in: null });
        wake(false);
        commit();
      },
    });
  };

  // Pause nachträglich: Uhr auf einen früheren Zeitpunkt zurücksetzen
  const retroInfo = (): { T: number | null; text: string; error: boolean } => {
    const T = parseT(retroValue);
    const c = clock();
    if (T == null) return { T: null, text: 'Bitte als Minuten:Sekunden eingeben, z. B. 45:00.', error: true };
    if (T > c) return { T: null, text: `Der Zeitpunkt liegt nach der aktuellen Spielzeit (${fmt(c)}).`, error: true };
    const n = G.log.filter((e) => e.t > T).length;
    return {
      T,
      error: false,
      text:
        `Die Uhr wird auf ${fmt(T)} gesetzt und angehalten. Alle Zeiten nach diesem Moment werden abgezogen.` +
        (n ? ` ${n} spätere${n > 1 ? '' : 'r'} Wechsel ${n > 1 ? 'werden' : 'wird'} auf ${fmt(T)} vorverlegt.` : ''),
    };
  };
  const applyRetroPause = () => {
    const { T } = retroInfo();
    if (T == null) return;
    remember('Uhr bei ' + fmt(T) + ' angehalten', true);
    G.log.forEach((e, i) => {
      if (e.t <= T) return;
      if (e.out) {
        let s = 0;
        for (let j = i - 1; j >= 0; j--)
          if (G.log[j].in === e.out) {
            s = G.log[j].t;
            break;
          }
        G.played[e.out] = Math.max(0, (G.played[e.out] || 0) - (e.t - Math.max(T, s)));
      }
      e.t = T;
    });
    for (const id in G.on) if (G.on[id] > T) G.on[id] = T;
    G.acc = T;
    G.runAt = null;
    wake(false);
    setRetroOpen(false);
    commit();
  };

  // --- Kader ---
  const addPlayer = (e: React.FormEvent) => {
    e.preventDefault();
    const name = addName.trim();
    if (!name) return addNameRef.current?.focus();
    S.players.push({ id: uid(), n: addN.trim(), name, start: false });
    setAddN('');
    setAddName('');
    commit();
  };
  const toggleStart = (p: SpielzeitPlayer) => {
    p.start = !p.start;
    if (!started()) {
      if (p.start) G.on[p.id] = 0;
      else delete G.on[p.id];
    }
    commit();
  };
  const removePlayer = (p: SpielzeitPlayer) => {
    const doRemove = () => {
      S.players = S.players.filter((x) => x.id !== p.id);
      delete G.on[p.id];
      commit();
    };
    if (p.id in G.on && started()) {
      setConfirm({ message: `${p.name} ist gerade auf dem Platz. Trotzdem entfernen?`, onYes: doRemove, danger: true });
    } else doRemove();
  };

  // --- Auswertung & Export ---
  const isStarter = (id: string) => {
    const f = G.log.find((e) => e.in === id || e.out === id);
    return f ? f.out === id : id in G.on && G.on[id] === 0 && clock() > 0;
  };
  const record = (): Omit<ArchivedGame, 'id'> => {
    const c = clock();
    return {
      date: G.date || today(),
      opp: String(G.opp || ''),
      dur: c,
      size: S.size,
      savedAt: Date.now(),
      players: S.players.map((p) => ({
        id: p.id,
        n: String(p.n ?? ''),
        name: String(p.name),
        ms: Math.round(Math.min(c, played(p.id))),
        start: isStarter(p.id),
        ins: G.log.filter((e) => e.in === p.id).length,
        outs: G.log.filter((e) => e.out === p.id).length,
      })),
      log: G.log.map((e) => ({ t: e.t, in: e.in ? label(byId(e.in)) : '', out: e.out ? label(byId(e.out)) : '' })),
    };
  };

  const copyText = async () => {
    const c = clock();
    const txt =
      'Einsatzzeiten (Spielzeit ' + fmt(c) + ')\n' +
      S.players
        .slice()
        .sort((a, b) => played(b.id) - played(a.id))
        .map((p) => `${p.n !== '' ? p.n + '\t' : ''}${p.name}\t${Math.round(played(p.id) / 60000)} min`)
        .join('\n') +
      (G.log.length
        ? '\n\nWechsel:\n' +
          G.log
            .map((e) => `${minute(e.t)}. ${e.in ? 'rein ' + label(byId(e.in)) : ''}${e.in && e.out ? ', ' : ''}${e.out ? 'raus ' + label(byId(e.out)) : ''}`)
            .join('\n')
        : '');
    try {
      await navigator.clipboard.writeText(txt);
      setFlash('copy', 'Kopiert', 2000);
    } catch {
      setFlash('copy', 'Kopieren nicht erlaubt', 2000);
    }
  };

  const bold = (value: string) => ({ value, fontWeight: 'bold' as const });

  const exportGame = async (r: Omit<ArchivedGame, 'id'>, msgKey: string) => {
    setFlash(msgKey, 'Datei wird erstellt …');
    try {
      const { default: writeXlsxFile } = await import('write-excel-file/browser');
      const rows: any[] = [
        [bold('Einsatzzeiten')],
        ['Datum', deDate(r.date)],
        ['Gegner', r.opp || ''],
        ['Spielzeit (min)', +(r.dur / 60000).toFixed(1)],
        ['Spieler auf dem Feld', r.size],
        [],
        ['Nr.', 'Name', 'Minuten', 'Zeit (m:ss)', 'Anteil', 'Startelf', 'Eingewechselt', 'Ausgewechselt'].map(bold),
        ...r.players
          .slice()
          .sort((a, b) => b.ms - a.ms)
          .map((p) => [
            numV(p.n),
            p.name,
            +(p.ms / 60000).toFixed(1),
            fmt(p.ms),
            { value: r.dur ? Math.min(1, p.ms / r.dur) : 0, format: '0%' },
            p.start ? 'ja' : 'nein',
            p.ins,
            p.outs,
          ]),
      ];
      const log: any[] = [
        ['Minute', 'Spielzeit', 'Rein', 'Raus'].map(bold),
        ...r.log.map((e) => [minute(e.t), fmt(e.t), e.in, e.out]),
      ];
      await writeXlsxFile([
        { sheet: 'Einsatzzeiten', data: rows, columns: [{ width: 6 }, { width: 24 }, { width: 10 }, { width: 12 }, { width: 10 }, { width: 9 }, { width: 14 }, { width: 14 }] },
        { sheet: 'Wechsel', data: log, columns: [{ width: 8 }, { width: 10 }, { width: 26 }, { width: 26 }] },
      ]).toFile(`Spielzeiten_${r.date}${r.opp ? '_' + r.opp : ''}.xlsx`.replace(/[\\/:*?"<>|]+/g, '-'));
      setFlash(msgKey, 'Gespeichert.', 3000);
    } catch (err) {
      console.error('Spielzeit: Excel-Export fehlgeschlagen', err);
      setFlash(msgKey, 'Die Excel-Datei konnte nicht erstellt werden.');
    }
  };

  const seasonRows = () => {
    const m = new Map<string, { n: string; name: string; apps: number; ms: number; starts: number }>();
    for (const g of games)
      for (const p of g.players || []) {
        const cur = byId(p.id);
        const e = m.get(p.id) || { n: cur ? String(cur.n ?? '') : p.n, name: cur ? cur.name : p.name, apps: 0, ms: 0, starts: 0 };
        if (p.ms > 0) {
          e.apps++;
          e.ms += p.ms;
        }
        if (p.start) e.starts++;
        m.set(p.id, e);
      }
    return [...m.values()].sort((a, b) => b.ms - a.ms);
  };

  const exportSeason = async () => {
    setFlash('season', 'Datei wird erstellt …');
    try {
      const { default: writeXlsxFile } = await import('write-excel-file/browser');
      const gs = games.slice().sort((a, b) => String(a.date).localeCompare(String(b.date)) || a.savedAt - b.savedAt);
      const rows: any[] = [
        [bold('Saison')],
        ['Spiele', gs.length],
        [],
        ['Nr.', 'Name', 'Einsätze', 'Startelf', 'Minuten', 'Ø Minuten pro Einsatz'].map(bold),
        ...seasonRows().map((e) => [numV(e.n), e.name, e.apps, e.starts, Math.round(e.ms / 60000), e.apps ? Math.round(e.ms / 60000 / e.apps) : 0]),
      ];
      const ids: string[] = Array.from(new Set<string>(gs.flatMap((g) => (g.players || []).map((p) => p.id))));
      const nameOf = (id: string) => {
        const c = byId(id);
        if (c) return [numV(c.n), c.name];
        for (const g of gs) {
          const p = (g.players || []).find((x) => x.id === id);
          if (p) return [numV(p.n), p.name];
        }
        return ['', '?'];
      };
      const matrix: any[] = [
        ['Nr.', 'Name', ...gs.map((g) => deDate(g.date) + (g.opp ? ' ' + g.opp : ''))].map(bold),
        ...ids.map((id) => [
          ...nameOf(id),
          ...gs.map((g) => {
            const p = (g.players || []).find((x) => x.id === id);
            return p && p.ms > 0 ? Math.round(p.ms / 60000) : null;
          }),
        ]),
      ];
      await writeXlsxFile([
        { sheet: 'Saison', data: rows, columns: [{ width: 6 }, { width: 24 }, { width: 10 }, { width: 10 }, { width: 10 }, { width: 22 }] },
        { sheet: 'Minuten pro Spiel', data: matrix, columns: [{ width: 6 }, { width: 24 }, ...gs.map(() => ({ width: 14 }))] },
      ]).toFile(`Saison_Spielzeiten_${today()}.xlsx`);
      setFlash('season', 'Gespeichert.', 3000);
    } catch (err) {
      console.error('Spielzeit: Excel-Export fehlgeschlagen', err);
      setFlash('season', 'Die Excel-Datei konnte nicht erstellt werden.');
    }
  };

  const saveToArchive = () => {
    if (!user) return;
    const go = async () => {
      if (!G.date) G.date = today();
      const id = G.savedId || 's' + Date.now().toString(36) + uid();
      setFlash('archive', 'Wird gespeichert …');
      try {
        const r = record();
        if (teamRef.current) await saveTeamGame(teamRef.current, id, { ...r, savedBy: user.uid } as any);
        else await saveGame(user.uid, id, r);
        G.savedId = id;
        G.savedSig = gameSig();
        commit();
        setFlash('archive', 'Im Archiv gespeichert.', 4000);
      } catch (err) {
        console.warn('Spielzeit: Spiel konnte nicht gespeichert werden.', err);
        setFlash('archive', 'Speichern hat nicht geklappt. Bitte noch einmal versuchen.');
      }
    };
    if (G.runAt) {
      setConfirm({
        message: 'Die Uhr läuft noch. Uhr anhalten und Spiel speichern?',
        onYes: () => {
          G.acc += Date.now() - (G.runAt as number);
          G.runAt = null;
          wake(false);
          commit();
          go();
        },
      });
    } else go();
  };

  const removeArchived = async (g: ArchivedGame) => {
    if (!user) return;
    try {
      if (teamRef.current) await deleteTeamGame(teamRef.current, g.id);
      else await deleteGame(user.uid, g.id);
      if (G.savedId === g.id) {
        delete G.savedId;
        delete G.savedSig;
        commit();
      }
    } catch {
      setFlash('g-' + g.id, 'Löschen hat nicht geklappt. Bitte später erneut versuchen.');
    }
  };

  // --- Darstellung ---
  const c = clock();
  const onField = S.players.filter((p) => p.id in G.on);
  const bench = S.players.filter((p) => !(p.id in G.on));
  const countWrong = onField.length !== S.size;
  const startersMarked = S.players.filter((p) => p.start).length;
  const running = !!G.runAt;
  const archiveAvailable = cloud === 'ok';

  const cloudText: Record<CloudStatus, [string, string]> = {
    wait: ['bg-slate-300', 'Verbinde mit der Datenbank …'],
    ok: [
      'bg-emerald-500',
      team
        ? `Spieler kommen aus dem Kader von ${team.name}. Das Archiv sehen alle Trainer der Mannschaft.`
        : 'Kader und Archiv sind in deinem Konto gespeichert – auf allen deinen Geräten gleich.',
    ],
    local: ['bg-amber-500', 'Kader und Spiel werden nur auf diesem Gerät gespeichert. Das Archiv ist nicht verfügbar.'],
    err: [
      'bg-rose-500',
      team
        ? `Kein Zugriff auf den Kader von ${team.name}. Bist du als Trainer der Mannschaft eingetragen?`
        : 'Speichern in der Datenbank ist fehlgeschlagen. Alles bleibt vorerst auf diesem Gerät.',
    ],
  };
  const syncLine = (
    <p className="flex items-start gap-2 text-xs text-slate-600">
      <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${cloudText[cloud][0]}`} />
      {cloudText[cloud][1]}
    </p>
  );

  const renderCard = (p: SpielzeitPlayer, isOn: boolean) => {
    const tag = pick.out === p.id ? 'raus' : pick.in === p.id ? 'rein' : '';
    const ms = played(p.id);
    const sub = isOn
      ? started()
        ? 'seit ' + fmt(c - G.on[p.id]) + ' drin'
        : 'Startelf'
      : G.log.length || started()
      ? 'auf der Bank'
      : 'Ersatz';
    return (
      <button
        key={p.id}
        type="button"
        onClick={() => tapPlayer(p.id)}
        aria-pressed={!!tag}
        className={`relative text-left rounded-xl border-2 p-3 min-h-[96px] grid grid-cols-[auto_minmax(0,1fr)] gap-x-2.5 content-start transition-colors cursor-pointer ${
          tag
            ? 'border-slate-900 bg-amber-100'
            : isOn
            ? 'border-transparent bg-emerald-50 hover:bg-emerald-100/70'
            : 'border-transparent bg-slate-100/80 hover:bg-slate-100'
        }`}
      >
        {tag && (
          <span className="absolute -top-2.5 right-2.5 rounded-md bg-slate-900 px-2 py-0.5 text-2xs font-semibold text-amber-200">{tag}</span>
        )}
        <span className={`row-span-2 min-w-[1.4em] text-center text-2xl font-bold leading-none ${isOn ? 'text-emerald-700' : 'text-slate-600'}`}>{p.n}</span>
        <span className="text-sm font-semibold leading-tight text-slate-900 line-clamp-2 break-words">{p.name}</span>
        <span className="text-xl font-bold tabular-nums leading-tight text-slate-900">{fmt(ms)}</span>
        <span className="col-span-2 mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200">
          <i className="block h-full bg-emerald-600" style={{ width: (c ? Math.min(100, (ms / c) * 100) : 0) + '%' }} />
        </span>
        <span className="col-span-2 mt-1 text-2xs text-slate-600">{sub}</span>
      </button>
    );
  };

  const retro = retroOpen ? retroInfo() : null;
  const tabs: { id: View; label: string }[] = [
    { id: 'spiel', label: 'Spiel' },
    { id: 'kader', label: 'Kader' },
    { id: 'auswertung', label: 'Auswertung' },
    { id: 'archiv', label: 'Archiv' },
  ];
  const sortedByTime = S.players.slice().sort((a, b) => played(b.id) - played(a.id));

  const teamSelect = (cls: string) =>
    myTeams.length > 0 ? (
            <select
              value={teamId}
              onChange={(e) => switchTeam(e.target.value)}
              disabled={running}
              title={running ? 'Während die Uhr läuft, kann die Mannschaft nicht gewechselt werden.' : undefined}
              aria-label="Mannschaft wählen"
              className={`h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 cursor-pointer disabled:opacity-60 ${cls}`}
            >
              {myTeams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
              <option value="">Eigener Kader (nur ich)</option>
            </select>
    ) : undefined;

  const lockButton = (cls: string) =>
    onLock ? (
      <button
        type="button"
        onClick={() => setLockOpen(true)}
        className={`flex items-center justify-center gap-1.5 h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer ${cls}`}
      >
        <Lock className="h-4 w-4" aria-hidden="true" /> Sperren
      </button>
    ) : undefined;

  return (
    <div className="space-y-3 sm:space-y-4">
      {!locked && (
      <>
      <PageHeader
        className="hidden sm:block"
        title="Spielzeit-Tracker"
        icon={<Timer />}
        description="Startelf eintragen, Uhr starten – die Einsatzminuten jedes Spielers laufen automatisch mit."
        actions={<>{teamSelect('min-w-[200px]')}{lockButton('')}</>}
      />
      {/* Handy: kompakter Kopf, damit die Uhr oben bleibt */}
      <div className="sm:hidden flex items-center gap-2">
        <h1 className="flex items-center gap-1.5 text-base font-bold text-slate-900 shrink-0">
          <Timer className="h-4 w-4 text-emerald-700" aria-hidden="true" /> Spielzeit
        </h1>
        {teamSelect('flex-1 min-w-0')}
        {lockButton('ml-auto shrink-0')}
      </div>
      </>
      )}

      {/* Spieluhr */}
      <section className="rounded-2xl bg-slate-900 text-white px-4 py-3 sm:px-6 sm:py-5 flex flex-wrap items-center gap-x-4 gap-y-2.5">
        <div className="flex-1 min-w-0">
          <div className="text-5xl sm:text-7xl font-bold tabular-nums leading-none tracking-tight">{fmt(c)}</div>
          <div className="mt-1 text-xs font-medium text-slate-400">{running ? 'läuft' : c ? 'Pause' : 'bereit'}</div>
        </div>
        <div className="contents sm:flex sm:flex-wrap sm:gap-2">
          <button
            type="button"
            onClick={toggleClock}
            className={`min-h-[52px] min-w-[120px] sm:min-w-[130px] rounded-xl px-5 text-lg font-bold cursor-pointer transition-colors ${
              running ? 'bg-amber-400 text-slate-900 hover:bg-amber-300' : 'bg-emerald-700 text-white hover:bg-emerald-800'
            }`}
          >
            {running ? 'Pause' : c ? 'Weiter' : 'Anpfiff'}
          </button>
          {(!locked || c > 0) && (
          <div className="flex w-full gap-2 sm:contents">
            {c > 0 && (
              <button
                type="button"
                onClick={() => {
                  setRetroValue(fmt(clock()));
                  setRetroOpen(true);
                }}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[52px] rounded-xl bg-white/10 px-4 text-sm font-semibold hover:bg-white/15 cursor-pointer"
              >
                Pause nachträglich
              </button>
            )}
            {!locked && (
            <button type="button" onClick={startNewGame} className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[52px] rounded-xl bg-white/10 px-4 text-sm font-semibold hover:bg-white/15 cursor-pointer">
              Neues Spiel
            </button>
            )}
          </div>
          )}
        </div>
      </section>

      {/* Unter-Reiter */}
      {!locked && (
      <div className="sticky top-0 z-30 -mx-1 px-1 py-1 bg-slate-50/90 backdrop-blur">
        <div role="tablist" className="flex items-center gap-1 rounded-xl bg-white border border-slate-200/80 p-1 shadow-2xs">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={view === t.id}
              onClick={() => setView(t.id)}
              className={`flex-1 rounded-lg px-2 py-2 text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
                view === t.id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
          <span className="px-2 text-base font-bold tabular-nums text-slate-900">{fmt(c)}</span>
        </div>
      </div>
      )}

      {/* --- Spiel --- */}
      {view === 'spiel' && (
        <section className={`space-y-4 ${pick.out || pick.in ? 'pb-36 md:pb-24' : ''}`}>
          <div
            className={`rounded-xl px-4 py-3 text-sm ${
              countWrong && onField.length ? 'bg-rose-50 text-rose-800 border border-rose-200' : 'bg-white border border-slate-200/80 text-slate-600'
            }`}
          >
            {S.players.length === 0
              ? team
                ? `Der Kader von ${team.name} ist noch leer. Spieler im Bereich „Kader“ eintragen.`
                : 'Noch kein Kader. Unter „Kader“ die Spieler eintragen und die Startelf markieren.'
              : countWrong && onField.length
              ? onField.length > S.size
                ? `Zu viele Spieler auf dem Platz: ${onField.length} statt ${S.size}. Spieler antippen und „Nur raus“ wählen${locked ? '' : ' – oder die Anzahl unten ändern'}.`
                : `Nur ${onField.length} von ${S.size} Spielern auf dem Platz. Bankspieler antippen und „Nur rein“ wählen${started() ? ' (bei Platzverweis einfach so lassen)' : ''}.`
              : started()
              ? 'Wechsel: Spieler auf dem Platz und Spieler auf der Bank antippen – egal in welcher Reihenfolge.'
              : 'Startelf prüfen, dann „Anpfiff“. Vor dem Anpfiff kannst du hier schon tauschen.'}
          </div>

          <div>
            <h2 className="mb-2 flex flex-wrap items-center gap-2 text-base font-bold text-slate-900">
              Auf dem Platz
              <span className={`flex items-center gap-1.5 text-sm font-medium ${countWrong ? 'text-rose-600' : 'text-slate-600'}`}>
                {locked ? `${onField.length} / ${S.size} Spieler` : `${onField.length} /`}
                {!locked && <select
                  value={S.size}
                  onChange={(e) => {
                    S.size = +e.target.value;
                    commit();
                  }}
                  aria-label="Spieler auf dem Feld – Anzahl ändern"
                  className={`rounded-lg border bg-white px-2 py-1 text-sm font-semibold text-slate-900 cursor-pointer ${countWrong ? 'border-rose-300' : 'border-slate-200'}`}
                >
                  {Array.from({ length: 16 }, (_, i) => (
                    <option key={i + 1} value={i + 1}>
                      {i + 1}
                    </option>
                  ))}
                </select>}
                {!locked && 'Spieler'}
              </span>
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-2.5">
              {onField.length ? onField.map((p) => renderCard(p, true)) : <p className="col-span-full text-sm text-slate-500">Niemand auf dem Platz. Im Kader die Startelf markieren.</p>}
            </div>
          </div>

          <div>
            <h2 className="mb-2 text-base font-bold text-slate-900">
              Bank <span className="text-sm font-medium text-slate-600">{bench.length} Spieler</span>
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-2.5">
              {bench.length ? bench.map((p) => renderCard(p, false)) : <p className="col-span-full text-sm text-slate-500">Keine Ersatzspieler.</p>}
            </div>
          </div>

          <div>
            <h2 className="mb-2 text-base font-bold text-slate-900">Wechsel</h2>
            <ol className="rounded-xl bg-white border border-slate-200/80 divide-y divide-slate-100">
              {G.log.length ? (
                G.log
                  .slice()
                  .reverse()
                  .map((e, i) => (
                    <li key={i} className="flex items-baseline gap-3 px-4 py-2 text-sm">
                      <span className="min-w-[3em] font-bold tabular-nums text-slate-900">{e.t ? minute(e.t) + '.' : '—'}</span>
                      <span className="flex flex-wrap gap-x-3">
                        {e.in && <span className="font-semibold text-emerald-700">▲ {label(byId(e.in))}</span>}
                        {e.out && <span className="font-semibold text-rose-600">▼ {label(byId(e.out))}</span>}
                      </span>
                    </li>
                  ))
              ) : (
                <li className="px-4 py-3 text-sm text-slate-500">Noch keine Wechsel.</li>
              )}
            </ol>
          </div>

          {/* Wechsel-Leiste */}
          {(pick.out || pick.in) && (
            <div className={`fixed inset-x-3 ${locked ? 'bottom-[calc(0.75rem+env(safe-area-inset-bottom))]' : 'bottom-[calc(4.75rem+env(safe-area-inset-bottom))]'} md:inset-x-auto md:right-6 md:bottom-6 md:w-[min(640px,calc(100vw-20rem))] z-[55] rounded-xl bg-slate-900 text-white px-4 py-3 shadow-xl flex flex-wrap items-center gap-2`}>
              <span className="text-sm">
                <b>{label(byId(pick.out || pick.in))}</b> {pick.out ? 'raus – Bankspieler antippen' : 'rein – Spieler auf dem Platz antippen'}
              </span>
              <span className="flex-1" />
              <button
                type="button"
                onClick={() => (pick.out ? doSub(pick.out, null) : doSub(null, pick.in))}
                className="min-h-[44px] rounded-lg bg-amber-400 px-4 text-sm font-bold text-slate-900 hover:bg-amber-300 cursor-pointer"
              >
                {pick.out ? 'Nur raus' : 'Nur rein'}
              </button>
              <button
                type="button"
                onClick={() => setPick({ out: null, in: null })}
                className="min-h-[44px] rounded-lg bg-white/10 px-4 text-sm font-semibold hover:bg-white/15 cursor-pointer"
              >
                Abbrechen
              </button>
            </div>
          )}
        </section>
      )}

      {/* --- Kader --- */}
      {view === 'kader' && (
        <section className="rounded-2xl bg-white border border-slate-200/80 p-4 sm:p-5 space-y-4">
          {syncLine}
          <p className="text-sm text-slate-600">
            {S.players.length} Spieler,{' '}
            <span className={startersMarked !== S.size ? 'font-semibold text-rose-600' : ''}>
              {startersMarked} von {S.size} in der Startelf
            </span>
            .{started() ? ' Die Startelf-Markierung wirkt erst beim nächsten neuen Spiel.' : ''}
          </p>
          {team && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-600">
              <span className="flex-1 min-w-[200px]">Spieler werden für die ganze Mannschaft im Bereich „Kader“ gepflegt. Hier markierst du nur die Startelf.</span>
              {onOpenKader && (
                <button type="button" onClick={onOpenKader} className="rounded-lg bg-white border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer">
                  Kader bearbeiten
                </button>
              )}
            </div>
          )}
          {!team && (
          <form onSubmit={addPlayer} className="flex flex-wrap gap-2">
            <input
              value={addN}
              onChange={(e) => setAddN(e.target.value)}
              inputMode="numeric"
              placeholder="Nr."
              aria-label="Rückennummer"
              className="w-20 min-h-[44px] rounded-lg border border-slate-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
            />
            <input
              ref={addNameRef}
              value={addName}
              onChange={(e) => setAddName(e.target.value)}
              placeholder="Name"
              aria-label="Name"
              autoComplete="off"
              className="flex-1 min-w-[160px] min-h-[44px] rounded-lg border border-slate-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
            />
            <button type="submit" className="min-h-[44px] rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 cursor-pointer">
              Hinzufügen
            </button>
          </form>
          )}
          <div className="space-y-2">
            {S.players.map((p) => team ? (
              <div key={p.id} className="flex items-center gap-2">
                <span className="w-10 shrink-0 text-center text-base font-bold text-slate-600">{p.n}</span>
                <span className="flex-1 min-w-0 truncate text-sm font-medium text-slate-900">{p.name}</span>
                <button
                  type="button"
                  onClick={() => toggleStart(p)}
                  aria-pressed={p.start}
                  className={`min-h-[44px] min-w-[100px] rounded-lg px-3 text-sm font-semibold cursor-pointer ${p.start ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-600'}`}
                >
                  {p.start ? 'Startelf' : 'Bank'}
                </button>
              </div>
            ) : (
              <div key={p.id} className="grid grid-cols-[48px_minmax(0,1fr)_auto_auto] sm:grid-cols-[64px_minmax(0,1fr)_auto_auto] items-center gap-1.5 sm:gap-2">
                <input
                  value={p.n}
                  onChange={(e) => {
                    p.n = e.target.value;
                    commit();
                  }}
                  inputMode="numeric"
                  aria-label={`Nummer von ${p.name}`}
                  className="min-h-[44px] rounded-lg border border-slate-200 px-2 text-sm text-center"
                />
                <input
                  value={p.name}
                  onChange={(e) => {
                    p.name = e.target.value;
                    commit();
                  }}
                  aria-label="Name"
                  className="min-h-[44px] rounded-lg border border-slate-200 px-3 text-sm"
                />
                <button
                  type="button"
                  onClick={() => toggleStart(p)}
                  aria-pressed={p.start}
                  className={`min-h-[44px] min-w-[84px] sm:min-w-[100px] rounded-lg px-3 text-sm font-semibold cursor-pointer ${
                    p.start ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {p.start ? 'Startelf' : 'Bank'}
                </button>
                <HoldToDeleteButton
                  type="button"
                  requireHold={!(p.id in G.on && started())}
                  onHoldComplete={() => removePlayer(p)}
                  aria-label={`${p.name} entfernen`}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg px-2 text-sm font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4 sm:hidden" aria-hidden="true" />
                  <span className="hidden sm:inline">Entfernen</span>
                </HoldToDeleteButton>
              </div>
            ))}
          </div>
          {!team && S.players.length > 0 && (
            <HoldToDeleteButton
              type="button"
              onHoldComplete={() => {
                S.players = [];
                S.g = newGame([]);
                undoStack.current = [];
                commit();
              }}
              className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer"
            >
              Kader leeren
            </HoldToDeleteButton>
          )}
        </section>
      )}

      {/* --- Auswertung --- */}
      {view === 'auswertung' && (
        <section className="rounded-2xl bg-white border border-slate-200/80 p-4 sm:p-5 space-y-4">
          <h2 className="text-base font-bold text-slate-900">
            Einsatzzeiten <span className="text-sm font-medium text-slate-600">Spielzeit {fmt(c)}</span>
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-600">
                  <th className="py-2 pr-2">Nr.</th>
                  <th className="py-2 pr-2">Name</th>
                  <th className="py-2 pr-2 text-right">Minuten</th>
                  <th className="py-2">Anteil</th>
                </tr>
              </thead>
              <tbody>
                {sortedByTime.map((p) => {
                  const ms = played(p.id);
                  return (
                    <tr key={p.id} className="border-b border-slate-100">
                      <td className="py-2 pr-2 text-slate-600">{p.n}</td>
                      <td className="py-2 pr-2 font-medium text-slate-900">{p.name}</td>
                      <td className="py-2 pr-2 text-right tabular-nums">{fmt(ms)}</td>
                      <td className="py-2 min-w-[80px]">
                        <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                          <i className="block h-full bg-emerald-600" style={{ width: (c ? Math.min(100, (ms / c) * 100) : 0) + '%' }} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => exportGame(record(), 'xlsx')} disabled={!S.players.length} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer">
              Als Excel-Datei speichern
            </button>
            <button type="button" onClick={copyText} className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer">
              {msg.copy || 'Als Text kopieren'}
            </button>
          </div>
          {msg.xlsx && <p className="text-xs text-slate-600">{msg.xlsx}</p>}

          {archiveAvailable && (
            <div className="space-y-2 border-t border-slate-100 pt-4">
              <label htmlFor="spielzeit-opp" className="block text-sm font-semibold text-slate-800">Gegner</label>
              <div className="flex flex-wrap gap-2">
                <input
                  id="spielzeit-opp"
                  value={G.opp || ''}
                  onChange={(e) => {
                    G.opp = e.target.value;
                    commit();
                  }}
                  placeholder="z. B. SV Musterstadt"
                  autoComplete="off"
                  className="flex-1 min-w-[180px] min-h-[44px] rounded-lg border border-slate-200 px-3 text-sm"
                />
                <button type="button" onClick={saveToArchive} disabled={!c} className="min-h-[44px] rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer">
                  {G.savedId ? 'Archiv-Eintrag aktualisieren' : 'Spiel im Archiv speichern'}
                </button>
              </div>
              {msg.archive && <p className="text-xs text-slate-600">{msg.archive}</p>}
            </div>
          )}
          <p className="text-xs text-slate-600">Zeiten laufen nur, solange die Spieluhr läuft. In der Halbzeitpause einfach auf „Pause“ tippen.</p>
        </section>
      )}

      {/* --- Archiv --- */}
      {view === 'archiv' && (
        <section className="rounded-2xl bg-white border border-slate-200/80 p-4 sm:p-5 space-y-4">
          {syncLine}
          {archiveAvailable ? (
            <>
              <h2 className="text-base font-bold text-slate-900">
                Saison <span className="text-sm font-medium text-slate-600">{games.length} {games.length === 1 ? 'Spiel' : 'Spiele'}</span>
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-xs text-slate-600">
                      <th className="py-2 pr-2">Nr.</th>
                      <th className="py-2 pr-2">Name</th>
                      <th className="py-2 pr-2 text-right">Einsätze</th>
                      <th className="py-2 pr-2 text-right">Minuten</th>
                      <th className="py-2 text-right">Ø Min.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {seasonRows().length ? (
                      seasonRows().map((e, i) => (
                        <tr key={i} className="border-b border-slate-100">
                          <td className="py-2 pr-2 text-slate-600">{e.n}</td>
                          <td className="py-2 pr-2 font-medium text-slate-900">{e.name}</td>
                          <td className="py-2 pr-2 text-right tabular-nums">{e.apps}</td>
                          <td className="py-2 pr-2 text-right tabular-nums">{Math.round(e.ms / 60000)}</td>
                          <td className="py-2 text-right tabular-nums">{e.apps ? Math.round(e.ms / 60000 / e.apps) : '–'}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={5} className="py-3 text-sm text-slate-500">
                          Noch keine Spiele gespeichert. Nach dem Spiel unter „Auswertung“ auf „Spiel im Archiv speichern“ tippen.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              {games.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={exportSeason} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 cursor-pointer">
                    Saison als Excel-Datei
                  </button>
                  {msg.season && <span className="text-xs text-slate-600">{msg.season}</span>}
                </div>
              )}

              <h2 className="text-base font-bold text-slate-900 pt-2">Spiele</h2>
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80">
                {games.map((g) => {
                  const ps = (g.players || []).filter((p) => p.ms > 0).sort((a, b) => b.ms - a.ms);
                  return (
                    <details key={g.id} className="group">
                      <summary className="flex cursor-pointer list-none items-baseline gap-3 px-4 py-3 min-h-[48px] [&::-webkit-details-marker]:hidden">
                        <span className="text-slate-500 group-open:rotate-90 transition-transform">▸</span>
                        <span className="min-w-[6em] font-bold tabular-nums text-slate-900">{deDate(g.date)}</span>
                        <b className="flex-1 font-semibold text-slate-800">{g.opp ? 'gegen ' + g.opp : 'ohne Gegner'}</b>
                        <span className="tabular-nums text-slate-600">{fmt(g.dur || 0)}</span>
                      </summary>
                      <div className="px-4 pb-4 space-y-3">
                        <table className="w-full text-sm">
                          <tbody>
                            {ps.map((p) => (
                              <tr key={p.id} className="border-b border-slate-100">
                                <td className="py-1.5 pr-2 w-10 text-slate-600">{p.n}</td>
                                <td className="py-1.5 pr-2">
                                  {p.name}
                                  {!p.start && <span className="text-xs text-slate-500"> (eingew.)</span>}
                                </td>
                                <td className="py-1.5 text-right tabular-nums">{fmt(p.ms)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        {(g.log || []).length > 0 && (
                          <ol className="space-y-1 text-sm">
                            {g.log.map((e, i) => (
                              <li key={i}>
                                <b>{minute(e.t)}.</b> {e.in && <span className="font-semibold text-emerald-700">▲ {e.in}</span>}{' '}
                                {e.out && <span className="font-semibold text-rose-600">▼ {e.out}</span>}
                              </li>
                            ))}
                          </ol>
                        )}
                        <div className="flex flex-wrap items-center gap-2">
                          <button type="button" onClick={() => exportGame(g, 'g-' + g.id)} className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer">
                            Als Excel-Datei
                          </button>
                          <HoldToDeleteButton type="button" onHoldComplete={() => removeArchived(g)} className="rounded-lg px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer">
                            Löschen
                          </HoldToDeleteButton>
                          {msg['g-' + g.id] && <span className="text-xs text-slate-600">{msg['g-' + g.id]}</span>}
                        </div>
                      </div>
                    </details>
                  );
                })}
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-600">Das Archiv braucht die Verbindung zur Datenbank.</p>
          )}
        </section>
      )}

      {/* Rückgängig */}
      {toast && (
        <div className="fixed bottom-24 md:bottom-6 left-1/2 -translate-x-1/2 z-[60] flex max-w-[calc(100%-2rem)] items-center gap-3 rounded-xl bg-slate-900 py-1.5 pl-4 pr-1.5 text-sm text-white shadow-xl">
          <span className="truncate">{toast}</span>
          <button type="button" onClick={undo} className="flex items-center gap-1 rounded-lg bg-amber-400 px-3 py-2 text-xs font-bold text-slate-900 cursor-pointer">
            <Undo2 className="h-3.5 w-3.5" /> Rückgängig
          </button>
        </div>
      )}

      {lockOpen && onLock && <StartLockDialog onClose={() => setLockOpen(false)} onLock={onLock} />}

      {/* Pause nachträglich */}
      {retroOpen && retro && (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-slate-900/40 p-4" role="dialog" aria-modal="true" aria-labelledby="retro-title">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 id="retro-title" className="text-lg font-bold text-slate-900">Pause nachträglich</h3>
              <button type="button" aria-label="Schließen" onClick={() => setRetroOpen(false)} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <label htmlFor="retro-time" className="block text-sm font-semibold text-slate-700">Uhr anhalten bei Spielzeit (Min:Sek)</label>
            <input
              id="retro-time"
              value={retroValue}
              onChange={(e) => setRetroValue(e.target.value)}
              inputMode="numeric"
              autoComplete="off"
              autoFocus
              className="w-32 min-h-[48px] rounded-lg border border-slate-200 text-center text-2xl font-bold tabular-nums"
            />
            <div className="flex flex-wrap gap-2">
              {[1, 2, 5, 10].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setRetroValue(fmt(Math.max(0, Math.floor(clock() / 1000) * 1000 - m * 60000)))}
                  className="rounded-lg bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer"
                >
                  −{m} min
                </button>
              ))}
            </div>
            <p className={`text-sm ${retro.error ? 'text-rose-600' : 'text-slate-600'}`}>{retro.text}</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRetroOpen(false)} className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 cursor-pointer">
                Abbrechen
              </button>
              <button type="button" onClick={applyRetroPause} disabled={retro.T == null} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 cursor-pointer">
                Anhalten
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={!!confirm}
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          const c2 = confirm;
          setConfirm(null);
          c2?.onYes();
        }}
        title="Bitte bestätigen"
        message={confirm?.message || ''}
        confirmLabel={confirm?.danger ? 'Entfernen' : 'Ja'}
        holdToConfirm={!!confirm?.danger}
        variant={confirm?.danger ? 'danger' : 'default'}
      />
    </div>
  );
}
