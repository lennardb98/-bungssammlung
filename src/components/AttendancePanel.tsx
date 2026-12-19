/**
 * Anwesenheit einer Trainingseinheit – nur in der App (nicht im Teilen-Link).
 * Gespeichert beim Mannschaftskader: team_kader/{teamId}/anwesenheit/{sessionId}
 */
import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, UserCheck } from 'lucide-react';
import { useAuth } from './AuthProvider';
import { useMyTeams } from './KaderTab';
import { TrainingSession } from '@/types';
import {
  AttendanceStatus,
  KaderPlayer,
  findTeamByName,
  saveAttendance,
  subscribeAttendance,
  subscribeTeamKader,
} from '@/lib/teamKaderStore';

export const ATTENDANCE_OPTIONS: { id: AttendanceStatus; label: string; short: string; on: string }[] = [
  { id: 'da', label: 'Da', short: 'Da', on: 'bg-emerald-600 text-white border-emerald-600' },
  { id: 'entschuldigt', label: 'Entschuldigt', short: 'Entsch.', on: 'bg-amber-400 text-slate-900 border-amber-400' },
  { id: 'verletzt', label: 'Verletzt', short: 'Verletzt', on: 'bg-blue-600 text-white border-blue-600' },
  { id: 'fehlt', label: 'Fehlt unentschuldigt', short: 'Fehlt', on: 'bg-rose-600 text-white border-rose-600' },
];

const byNumber = (a: KaderPlayer, b: KaderPlayer) => {
  const na = parseInt(a.n, 10);
  const nb = parseInt(b.n, 10);
  if (isNaN(na) !== isNaN(nb)) return isNaN(na) ? 1 : -1;
  return (isNaN(na) ? 0 : na - nb) || a.name.localeCompare(b.name);
};

type SaveState = 'idle' | 'saving' | 'saved' | 'error';

export function AttendancePanel({ session }: { session: TrainingSession }) {
  const { user, profile } = useAuth();
  const { myTeams, loaded } = useMyTeams();
  const team = findTeamByName(myTeams, session.team);
  const [players, setPlayers] = useState<KaderPlayer[] | null>(null);
  const [status, setStatus] = useState<Record<string, AttendanceStatus>>({});
  const [open, setOpen] = useState(false);
  const [denied, setDenied] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const teamId = team?.id;

  useEffect(() => {
    setPlayers(null);
    setStatus({});
    setDenied(false);
    dirty.current = false;
    if (!teamId) return;
    const onErr = (err: any) => {
      console.warn('Anwesenheit: kein Zugriff', err?.code || err);
      setDenied(true);
    };
    const u1 = subscribeTeamKader(teamId, (k) => setPlayers((k?.players || []).slice().sort(byNumber)), onErr);
    const u2 = subscribeAttendance(
      teamId,
      session.id,
      (a) => {
        if (!dirty.current) setStatus(a?.status || {});
      },
      onErr
    );
    return () => {
      u1();
      u2();
      clearTimeout(timer.current);
    };
  }, [teamId, session.id]);

  if (!loaded || !team || denied || !players) return null;

  const persist = (next: Record<string, AttendanceStatus>) => {
    setStatus(next);
    dirty.current = true;
    setSaveState('saving');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      saveAttendance(team.id, {
        sessionId: session.id,
        date: session.date,
        title: session.title || '',
        status: next,
        updatedAt: Date.now(),
        updatedBy: user?.uid,
        updatedByName: profile?.displayName || user?.email || '',
      })
        .then(() => {
          dirty.current = false;
          setSaveState('saved');
        })
        .catch((err) => {
          console.warn('Anwesenheit: Speichern fehlgeschlagen', err);
          setSaveState('error');
        });
    }, 600);
  };

  const setOne = (id: string, s: AttendanceStatus) => {
    const next = { ...status };
    if (next[id] === s) delete next[id];
    else next[id] = s;
    persist(next);
  };
  const allPresent = () => {
    const next = { ...status };
    players.forEach((p) => {
      if (!next[p.id]) next[p.id] = 'da';
    });
    persist(next);
  };

  const ids = new Set(players.map((p) => p.id));
  const count = (s: AttendanceStatus) => Object.entries(status).filter(([id, v]) => ids.has(id) && v === s).length;
  const recorded = Object.keys(status).filter((id) => ids.has(id)).length;
  const summary = recorded
    ? `${count('da')} von ${players.length} da` +
      ATTENDANCE_OPTIONS.slice(1)
        .map((o) => (count(o.id) ? ` · ${count(o.id)} ${o.short.toLowerCase()}` : ''))
        .join('')
    : 'noch nicht erfasst';

  return (
    <section className="print:hidden rounded-xl border border-slate-200/80 bg-white shadow-2xs">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-3.5 py-3 text-left cursor-pointer"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-100">
          <UserCheck className="h-4 w-4" />
        </span>
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-semibold text-slate-900">Anwesenheit · {team.name}</span>
          <span className="block text-xs text-slate-500 truncate">{summary}</span>
        </span>
        <span className="text-xs font-semibold text-emerald-700">{open ? 'Schließen' : recorded ? 'Bearbeiten' : 'Erfassen'}</span>
        <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="border-t border-slate-100 px-3.5 py-3 space-y-3">
          {players.length === 0 ? (
            <p className="text-sm text-slate-500">Der Kader von {team.name} ist noch leer. Spieler im Bereich „Kader“ eintragen.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={allPresent} className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer">
                  Alle übrigen auf „Da“
                </button>
                {recorded > 0 && (
                  <button type="button" onClick={() => persist({})} className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 cursor-pointer">
                    Zurücksetzen
                  </button>
                )}
                <span className={`ml-auto text-xs ${saveState === 'error' ? 'font-semibold text-rose-600' : 'text-slate-400'}`} aria-live="polite">
                  {saveState === 'saving' ? 'wird gespeichert …' : saveState === 'saved' ? '✓ gespeichert' : saveState === 'error' ? 'Speichern fehlgeschlagen' : ''}
                </span>
              </div>
              <ul className="divide-y divide-slate-100">
                {players.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2">
                    <span className="flex min-w-0 flex-1 basis-40 items-center gap-2 text-sm">
                      <span className="w-7 shrink-0 text-center font-bold text-slate-400">{p.n}</span>
                      <span className="truncate font-medium text-slate-900">{p.name}</span>
                      {p.pos === 'TW' && <span className="rounded bg-amber-100 px-1.5 text-[10px] font-bold text-amber-800">TW</span>}
                    </span>
                    <span className="flex gap-1" role="group" aria-label={`Anwesenheit ${p.name}`}>
                      {ATTENDANCE_OPTIONS.map((o) => (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() => setOne(p.id, o.id)}
                          aria-pressed={status[p.id] === o.id}
                          title={o.label}
                          className={`min-h-[36px] rounded-lg border px-2.5 text-xs font-semibold cursor-pointer transition-colors ${
                            status[p.id] === o.id ? o.on : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {o.short}
                        </button>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="text-[11px] text-slate-400">Sichtbar nur für die Trainer von {team.name} – nicht im geteilten Link.</p>
            </>
          )}
        </div>
      )}
    </section>
  );
}
