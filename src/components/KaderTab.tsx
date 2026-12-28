/**
 * Kader pro Mannschaft: Spieler pflegen, Trainer der Mannschaft festlegen (Admins).
 * Der Kader wird vom Spielzeit-Tracker und von Changing Teams genutzt.
 */
import { inSameClub } from "../lib/clubs";
import { mayAddFirstTeam } from "../lib/plans";
import { FirstTeamForm } from "./FirstTeamForm";
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Trash2, UsersRound, ShieldCheck } from 'lucide-react';
import { PageHeader } from './PageHeader';
import { useAuth } from './AuthProvider';
import { subscribeToTeams, subscribeToUsers } from '@/lib/db';
import { Team, UserProfile } from '@/types';
import {
  KaderPlayer,
  KaderPosition,
  TeamKader,
  saveTeamKader,
  setTeamTrainers,
  subscribeTeamKader,
  subscribeTeamAttendance,
  TeamAttendance,
  teamsForUser,
} from '@/lib/teamKaderStore';
import { HoldToDeleteButton } from "@/components/ui/hold-to-delete-button";

const LAST_TEAM_KEY = 'coachcanvas_kader_team';
const uid = () => Math.random().toString(36).slice(2, 9);
const byNumber = (a: KaderPlayer, b: KaderPlayer) => {
  const na = parseInt(a.n, 10);
  const nb = parseInt(b.n, 10);
  if (isNaN(na) && isNaN(nb)) return a.name.localeCompare(b.name);
  if (isNaN(na)) return 1;
  if (isNaN(nb)) return -1;
  return na - nb || a.name.localeCompare(b.name);
};

/** Spieler aus dem bisherigen eigenen Spielzeit-Kader (dieses Gerät) */
function personalSpielzeitPlayers(): { n: string; name: string }[] {
  try {
    const s = JSON.parse(localStorage.getItem('coachcanvas_spielzeit_v1') || 'null');
    return Array.isArray(s?.players) ? s.players.filter((p: any) => p && String(p.name || '').trim()) : [];
  } catch {
    return [];
  }
}

type SaveState = 'idle' | 'saving' | 'saved' | 'error' | 'denied';

export function useMyTeams() {
  const { user, isAdmin } = useAuth();
  const [teams, setTeams] = useState<Team[]>([]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const unsub = subscribeToTeams((t) => {
      setTeams(t.slice().sort((a, b) => a.name.localeCompare(b.name)));
      setLoaded(true);
    });
    return () => unsub?.();
  }, []);
  const myTeams = useMemo(() => teamsForUser(teams, user?.uid, isAdmin), [teams, user?.uid, isAdmin]);
  return { teams, myTeams, loaded };
}

export function KaderTab() {
  const { user, profile, isAdmin } = useAuth();
  const { teams, myTeams, loaded } = useMyTeams();
  const [teamId, setTeamId] = useState<string>(() => localStorage.getItem(LAST_TEAM_KEY) || '');
  const [players, setPlayers] = useState<KaderPlayer[]>([]);
  const [meta, setMeta] = useState<Pick<TeamKader, 'updatedAt' | 'updatedByName'> | null>(null);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [kaderLoaded, setKaderLoaded] = useState(false);
  const [addN, setAddN] = useState('');
  const [addName, setAddName] = useState('');
  const [addPos, setAddPos] = useState<KaderPosition>('Feld');
  const [bulk, setBulk] = useState('');
  const [showBulk, setShowBulk] = useState(false);
  const dirty = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout>>();
  const addNameRef = useRef<HTMLInputElement>(null);

  const team = myTeams.find((t) => t.id === teamId) || null;

  // Gültige Mannschaft wählen
  useEffect(() => {
    if (!loaded) return;
    if (!myTeams.some((t) => t.id === teamId)) setTeamId(myTeams[0]?.id || '');
  }, [loaded, myTeams, teamId]);

  // Kader der Mannschaft abonnieren
  useEffect(() => {
    setPlayers([]);
    setMeta(null);
    setKaderLoaded(false);
    setSaveState('idle');
    dirty.current = false;
    if (!teamId) return;
    localStorage.setItem(LAST_TEAM_KEY, teamId);
    const unsub = subscribeTeamKader(
      teamId,
      (k) => {
        setKaderLoaded(true);
        if (dirty.current) return; // eigene ungespeicherte Änderungen nicht überschreiben
        setPlayers((k?.players || []).slice());
        setMeta(k ? { updatedAt: k.updatedAt, updatedByName: k.updatedByName } : null);
      },
      (err: any) => {
        console.warn('Kader: nicht lesbar', err);
        setKaderLoaded(true);
        setSaveState(err?.code === 'permission-denied' ? 'denied' : 'error');
      }
    );
    return () => {
      unsub();
      clearTimeout(saveTimer.current);
    };
  }, [teamId]);

  const persist = (next: KaderPlayer[]) => {
    setPlayers(next);
    if (!team) return;
    dirty.current = true;
    setSaveState('saving');
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      const now = Date.now();
      saveTeamKader(team.id, {
        teamName: team.name,
        players: next,
        updatedAt: now,
        updatedBy: user?.uid,
        updatedByName: profile?.displayName || user?.email || '',
      })
        .then(() => {
          dirty.current = false;
          setSaveState('saved');
          setMeta({ updatedAt: now, updatedByName: profile?.displayName || user?.email || '' });
        })
        .catch((err: any) => {
          console.warn('Kader: Speichern fehlgeschlagen', err);
          setSaveState(err?.code === 'permission-denied' ? 'denied' : 'error');
        });
    }, 800);
  };

  const updatePlayer = (id: string, patch: Partial<KaderPlayer>) =>
    persist(players.map((p) => (p.id === id ? { ...p, ...patch } : p)));

  const addPlayer = (e: React.FormEvent) => {
    e.preventDefault();
    const name = addName.trim();
    if (!name) return addNameRef.current?.focus();
    persist([...players, { id: uid(), n: addN.trim(), name, pos: addPos }]);
    setAddN('');
    setAddName('');
    setAddPos('Feld');
    addNameRef.current?.focus();
  };

  // „7 Max Muster“ oder „Max Muster“ – eine Zeile pro Spieler, „TW“ am Ende markiert Torhüter
  const addBulk = () => {
    const lines = bulk.split(/\n|,/).map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return;
    const added = lines.map((line) => {
      const m = line.match(/^(\d{1,3})[\s.)-]+(.*)$/);
      let n = '';
      let name = line;
      if (m) {
        n = m[1];
        name = m[2];
      }
      let pos: KaderPosition = 'Feld';
      const tw = name.match(/\s*\(?\b(TW|Torwart|Torhüter)\b\)?\s*$/i);
      if (tw) {
        pos = 'TW';
        name = name.slice(0, tw.index).trim();
      }
      return { id: uid(), n, name, pos };
    });
    persist([...players, ...added]);
    setBulk('');
    setShowBulk(false);
  };

  const sorted = players.slice().sort(byNumber);
  const statusText: Record<SaveState, string> = {
    idle: '',
    saving: 'wird gespeichert …',
    saved: '✓ gespeichert',
    error: 'Speichern fehlgeschlagen – bitte erneut versuchen.',
    denied: 'Keine Berechtigung für diese Mannschaft (Datenbank-Regel oder Trainer-Zuordnung fehlt).',
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Kader"
        icon={<UsersRound />}
        description="Spieler pro Mannschaft – genutzt vom Spielzeit-Tracker und von Changing Teams."
        actions={
          myTeams.length > 0 ? (
            <select
              value={teamId}
              onChange={(e) => setTeamId(e.target.value)}
              aria-label="Mannschaft wählen"
              className="h-9 min-w-[200px] rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 cursor-pointer"
            >
              {myTeams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          ) : undefined
        }
      />

      {loaded && teams.length === 0 && mayAddFirstTeam(profile) ? (
        <div className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 text-center sm:p-10">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-slate-900">Leg deine erste Mannschaft an</h2>
            <p className="text-sm text-slate-600">Danach trägst du hier die Spieler ein.</p>
          </div>
          <FirstTeamForm />
        </div>
      ) : loaded && myTeams.length === 0 && (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 text-sm text-slate-600">
          Für dich ist noch kein Kader freigegeben. Bitte einen Admin, dir den Kader deiner Mannschaft freizugeben.
        </div>
      )}

      {team && (
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">
              {team.name} <span className="text-sm font-medium text-slate-600">{players.length} Spieler · {players.filter((p) => p.pos === 'TW').length} TW</span>
            </h2>
            <span className={`text-xs ${saveState === 'error' || saveState === 'denied' ? 'text-rose-600 font-semibold' : 'text-slate-500'}`} aria-live="polite">
              {statusText[saveState] ||
                (meta?.updatedAt
                  ? `zuletzt geändert ${new Date(meta.updatedAt).toLocaleDateString('de-DE')}${meta.updatedByName ? ' von ' + meta.updatedByName : ''}`
                  : '')}
            </span>
          </div>

          <form onSubmit={addPlayer} className="flex flex-wrap gap-2">
            <input value={addN} onChange={(e) => setAddN(e.target.value)} inputMode="numeric" placeholder="Nr." aria-label="Rückennummer" className="w-20 min-h-[44px] rounded-lg border border-slate-200 px-3 text-sm" />
            <input ref={addNameRef} value={addName} onChange={(e) => setAddName(e.target.value)} placeholder="Name" aria-label="Name" autoComplete="off" className="flex-1 min-w-[160px] min-h-[44px] rounded-lg border border-slate-200 px-3 text-sm" />
            <select value={addPos} onChange={(e) => setAddPos(e.target.value as KaderPosition)} aria-label="Position" className="min-h-[44px] rounded-lg border border-slate-200 bg-white px-3 text-sm cursor-pointer">
              <option value="Feld">Feldspieler</option>
              <option value="TW">Torwart</option>
            </select>
            <button type="submit" className="min-h-[44px] rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 cursor-pointer">
              Hinzufügen
            </button>
          </form>

          <div>
            <button type="button" onClick={() => setShowBulk((v) => !v)} className="text-xs font-semibold text-emerald-700 hover:text-emerald-700 cursor-pointer">
              {showBulk ? 'Mehrere Spieler einfügen schließen' : '+ Mehrere Spieler auf einmal einfügen'}
            </button>
            {showBulk && (
              <div className="mt-2 space-y-2">
                <textarea
                  value={bulk}
                  onChange={(e) => setBulk(e.target.value)}
                  rows={5}
                  placeholder={'Eine Zeile pro Spieler, z. B.\n1 Max Muster TW\n7 Leo Beispiel\nJan Test'}
                  aria-label="Mehrere Spieler einfügen"
                  className="w-full rounded-lg border border-slate-200 p-3 text-sm"
                />
                <button type="button" onClick={addBulk} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer">
                  Übernehmen
                </button>
              </div>
            )}
          </div>

          {!kaderLoaded ? (
            <p className="text-sm text-slate-500">Kader wird geladen …</p>
          ) : sorted.length === 0 ? (
            <div className="space-y-2">
              <p className="text-sm text-slate-500">Noch keine Spieler eingetragen.</p>
              {saveState !== 'denied' && personalSpielzeitPlayers().length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    persist(personalSpielzeitPlayers().map((p) => ({ id: uid(), n: String(p.n ?? ''), name: String(p.name).trim(), pos: 'Feld' as KaderPosition })))
                  }
                  className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                >
                  Aus meinem bisherigen Spielzeit-Kader übernehmen ({personalSpielzeitPlayers().length} Spieler)
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {sorted.map((p) => (
                <div key={p.id} className="grid grid-cols-[48px_minmax(0,1fr)_auto_auto] sm:grid-cols-[64px_minmax(0,1fr)_110px_90px_auto] items-center gap-1.5 sm:gap-2">
                  <input value={p.n} onChange={(e) => updatePlayer(p.id, { n: e.target.value })} inputMode="numeric" aria-label={`Nummer von ${p.name}`} className="min-h-[44px] rounded-lg border border-slate-200 px-2 text-center text-sm" />
                  <input value={p.name} onChange={(e) => updatePlayer(p.id, { name: e.target.value })} aria-label="Name" className="min-h-[44px] rounded-lg border border-slate-200 px-3 text-sm" />
                  <button
                    type="button"
                    onClick={() => updatePlayer(p.id, { pos: p.pos === 'TW' ? 'Feld' : 'TW' })}
                    aria-pressed={p.pos === 'TW'}
                    title="Position umschalten"
                    className={`min-h-[44px] rounded-lg px-3 text-sm font-semibold cursor-pointer ${p.pos === 'TW' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'}`}
                  >
                    {p.pos === 'TW' ? 'TW' : 'Feld'}
                  </button>
                  <input
                    value={p.jahrgang || ''}
                    onChange={(e) => updatePlayer(p.id, { jahrgang: e.target.value })}
                    inputMode="numeric"
                    placeholder="Jahrg."
                    aria-label={`Jahrgang von ${p.name}`}
                    className="hidden sm:block min-h-[44px] rounded-lg border border-slate-200 px-2 text-center text-sm"
                  />
                  <HoldToDeleteButton
                    type="button"
                    onHoldComplete={() => persist(players.filter((x) => x.id !== p.id))}
                    aria-label={`${p.name} entfernen`}
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </HoldToDeleteButton>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {team && kaderLoaded && players.length > 0 && <TrainingParticipation teamId={team.id} players={sorted} />}

      {isAdmin && team && <TrainerAssignment team={team} />}
    </div>
  );
}

/** Trainingsbeteiligung aus den erfassten Anwesenheiten im Kalender */
function TrainingParticipation({ teamId, players }: { teamId: string; players: KaderPlayer[] }) {
  const [list, setList] = useState<TeamAttendance[] | null>(null);
  useEffect(() => {
    setList(null);
    return subscribeTeamAttendance(teamId, setList, (err) => {
      console.warn('Trainingsbeteiligung nicht lesbar', err);
      setList([]);
    });
  }, [teamId]);
  if (!list) return null;
  const sessions = list.filter((a) => Object.keys(a.status || {}).length > 0);

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 space-y-3">
      <h2 className="text-base font-bold text-slate-900">
        Trainingsbeteiligung <span className="text-sm font-medium text-slate-600">{sessions.length} {sessions.length === 1 ? 'Einheit' : 'Einheiten'} erfasst</span>
      </h2>
      {sessions.length === 0 ? (
        <p className="text-sm text-slate-600">Noch keine Anwesenheit erfasst. Im Kalender eine Einheit öffnen und unter „Anwesenheit“ die Spieler abhaken.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs text-slate-600">
                <th className="py-2 pr-2">Nr.</th>
                <th className="py-2 pr-2">Name</th>
                <th className="py-2 pr-2 text-right">Da</th>
                <th className="py-2 pr-2 text-right">Entsch.</th>
                <th className="py-2 pr-2 text-right">Fehlt</th>
                <th className="py-2 text-right">Quote</th>
              </tr>
            </thead>
            <tbody>
              {players.map((p) => {
                const c = { da: 0, entschuldigt: 0, fehlt: 0 };
                sessions.forEach((a) => {
                  const st = a.status?.[p.id];
                  if (st) c[st]++;
                });
                const total = c.da + c.entschuldigt + c.fehlt;
                const quote = total ? Math.round((c.da / total) * 100) : null;
                return (
                  <tr key={p.id} className="border-b border-slate-100">
                    <td className="py-2 pr-2 text-slate-600">{p.n}</td>
                    <td className="py-2 pr-2 font-medium text-slate-900">{p.name}</td>
                    <td className="py-2 pr-2 text-right tabular-nums">{c.da}</td>
                    <td className="py-2 pr-2 text-right tabular-nums text-slate-600">{c.entschuldigt || '–'}</td>
                    <td className={`py-2 pr-2 text-right tabular-nums ${c.fehlt ? 'font-semibold text-rose-600' : 'text-slate-600'}`}>{c.fehlt || '–'}</td>
                    <td className="py-2 text-right tabular-nums font-semibold">{quote == null ? '–' : quote + ' %'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-2xs text-slate-500">Quote = „Da“ geteilt durch alle erfassten Einheiten des Spielers.</p>
    </section>
  );
}

/** Admins: Trainer der Mannschaft festlegen */
function TrainerAssignment({ team }: { team: Team }) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    const unsub = subscribeToUsers((u) => setUsers(u.filter((x) => x.role !== 'neuanmeldung' && inSameClub(x, team))));
    return () => unsub?.();
  }, [team.clubId]);
  const selected = new Set(team.trainerUids || []);
  const teamKey = team.name.trim().toLowerCase();
  const suggested = (u: UserProfile) =>
    [u.team, ...(u.assignedTeams || []), ...(u.visibleSessionTeams || [])].some((t) => (t || '').trim().toLowerCase() === teamKey);
  const sortedUsers = users
    .slice()
    .sort((a, b) => Number(selected.has(b.uid)) - Number(selected.has(a.uid)) || Number(suggested(b)) - Number(suggested(a)) || (a.displayName || '').localeCompare(b.displayName || ''));
  const suggestions = users.filter((u) => suggested(u) && !selected.has(u.uid));

  const save = async (next: string[]) => {
    setMsg('wird gespeichert …');
    try {
      await setTeamTrainers(team.id, next);
      setMsg('✓ gespeichert');
    } catch (err) {
      console.warn('Trainer-Zuordnung fehlgeschlagen', err);
      setMsg('Speichern fehlgeschlagen.');
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <ShieldCheck className="h-4 w-4 text-emerald-700" /> Trainer dieser Mannschaft
        </h2>
        <span className="text-xs text-slate-500" aria-live="polite">{msg}</span>
      </div>
      <p className="text-xs text-slate-600">
        Eingetragene Trainer sehen und bearbeiten Kader und Spielzeit-Archiv von {team.name}. Dieselbe Freigabe steht in der Nutzerverwaltung unter „Kader“. Nur für Admins sichtbar.
      </p>
      {suggestions.length > 0 && (
        <button
          type="button"
          onClick={() => save([...selected, ...suggestions.map((u) => u.uid)])}
          className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
        >
          Vorschlag übernehmen: {suggestions.length} Trainer mit „{team.name}“ im Profil
        </button>
      )}
      <div className="grid gap-1.5 sm:grid-cols-2">
        {sortedUsers.map((u) => (
          <label key={u.uid} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-slate-50 cursor-pointer">
            <input
              type="checkbox"
              checked={selected.has(u.uid)}
              onChange={(e) => {
                const next = new Set(selected);
                if (e.target.checked) next.add(u.uid);
                else next.delete(u.uid);
                save([...next]);
              }}
              className="h-4 w-4 accent-emerald-600"
            />
            <span className="min-w-0 truncate text-sm text-slate-800">
              {u.displayName || u.email}
              {suggested(u) && !selected.has(u.uid) && <span className="ml-1.5 text-2xs font-semibold text-emerald-700">Vorschlag</span>}
            </span>
          </label>
        ))}
      </div>
    </section>
  );
}
