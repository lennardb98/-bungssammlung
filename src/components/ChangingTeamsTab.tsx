/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Users, 
  Settings, 
  Play, 
  Pause, 
  RotateCcw, 
  Trash2, 
  UserPlus, 
  Hand, 
  FileText, 
  Plus, 
  Minus, 
  Info,
  CheckCircle2,
  AlertCircle,
  Hash,
  Shuffle,
  ChevronDown
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from './AuthProvider';
import { useMyTeams } from './KaderTab';
import { loadTeamKader } from '@/lib/teamKaderStore';
import {
  loadChangingTeamsData,
  saveChangingTeamsTournament,
  saveChangingTeamsTemplates,
  ChangingTeamsTemplate,
} from '@/lib/changingTeamsStore';

// --- Types ---

type View = 'setup' | 'active' | 'standings';

interface Player {
  id: string;
  name: string;
  isGK: boolean;
  gamesPlayed: number;
  pauseCount: number;
  lastPausedRound: number;
  wins: number;
  draws: number;
  losses: number;
  goals: number; // Team goals
  individualGoals: number;
  points: number;
  lastFieldIndex: number | null;
  consecutiveFieldCount: number;
  fieldStats: Record<string, number>; // fieldId -> count
  partners: Record<string, number>; // playerId -> count
  lastPartners?: string[]; // Mitspieler aus der letzten gespielten Runde
}

interface Match {
  id: string;
  fieldId: number;
  teamA: string[]; // Player IDs
  teamB: string[];
  gksA: string[]; // GK IDs
  gksB: string[];
  scoreA: number;
  scoreB: number;
  playerGoals: Record<string, number>; // playerId -> goals
}

interface FieldConfig {
  id: number;
  playersPerTeam: number;
  gkMode: 0 | 1 | 2; // 0: None, 1: 1 per side (total 2), 2: 2 per side (total 4)
}

interface TournamentSettings {
  fieldCount: number;
  fields: FieldConfig[];
  trackIndividualGoals: boolean;
  leftoverMode: 'pause' | 'uneven';
  winPoints: number;
  drawPoints: number;
  teamGoalPoints: number;
  indGoalPoints: number;
}

interface Toast {
  id: string;
  message: string;
  type: 'success' | 'info' | 'error';
}

// --- Constants ---

const SVM_U14_PLAYERS = [
  "Leo", "Jan", "Wim", "Elias", "Hanekamp", "Hegger", "Levi", "Max", "Jona", 
  "Pahl", "Rieken", "Ole", "Leander", "Jaron", "Philipp"
];
const SVM_U14_GKS = ["Lion", "Tom"];

// --- Utils ---

const generateId = () => Math.random().toString(36).substring(2, 9);

const LOCAL_DATA_KEY = 'monster_turnier_data';
const LOCAL_TEMPLATE_KEY = 'monster_turnier_custom_template'; // alte Einzel-Vorlage
const LOCAL_TEMPLATES_KEY = 'changing_teams_templates';

const newPlayer = (name: string, isGK: boolean): Player => ({
  id: generateId(),
  name,
  isGK,
  gamesPlayed: 0,
  pauseCount: 0,
  lastPausedRound: 0,
  wins: 0,
  draws: 0,
  losses: 0,
  goals: 0,
  individualGoals: 0,
  points: 0,
  lastFieldIndex: null,
  consecutiveFieldCount: 0,
  fieldStats: {},
  partners: {}
});

function shuffle<T>(arr: T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// --- Components ---

export function ChangingTeamsTab() {
  // State
  const [view, setView] = useState<View>('setup');
  const [round, setRound] = useState(1);
  const [players, setPlayers] = useState<Player[]>([]);
  const [settings, setSettings] = useState<TournamentSettings>({
    fieldCount: 2,
    fields: [
      { id: 1, playersPerTeam: 3, gkMode: 0 },
      { id: 2, playersPerTeam: 3, gkMode: 0 }
    ],
    trackIndividualGoals: false,
    leftoverMode: 'pause',
    winPoints: 10,
    drawPoints: 5,
    teamGoalPoints: 1,
    indGoalPoints: 1
  });
  const [activeMatches, setActiveMatches] = useState<Match[]>([]);
  const [pausedPlayers, setPausedPlayers] = useState<string[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [showConfigMenu, setShowConfigMenu] = useState(false);

  // Timer State
  const [timeLeft, setTimeLeft] = useState(300); // 5 mins
  const [isActive, setIsActive] = useState(false);
  const [customTime, setCustomTime] = useState("5");
  const audioContext = useRef<AudioContext | null>(null);

  // --- Speichern: lokal (sofort, auch offline) + Datenbank pro Trainer ---
  const { user, isSuperuser } = useAuth();
  const [hydrated, setHydrated] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<'off' | 'loading' | 'saved' | 'saving' | 'local-only'>('off');
  const [templates, setTemplates] = useState<ChangingTeamsTemplate[]>([]);
  const [templateName, setTemplateName] = useState('');
  const [showTemplateSave, setShowTemplateSave] = useState(false);
  const cloudDisabled = useRef(false);

  const applyTournament = (data: any) => {
    if (!data) return;
    if (Array.isArray(data.players)) setPlayers(data.players);
    if (data.round) setRound(data.round);
    if (data.settings) setSettings(prev => ({ ...prev, ...data.settings }));
    if (Array.isArray(data.activeMatches)) setActiveMatches(data.activeMatches);
    if (Array.isArray(data.pausedPlayers)) setPausedPlayers(data.pausedPlayers);
    if (data.view === 'active' && Array.isArray(data.activeMatches) && data.activeMatches.length > 0) setView('active');
    else if (data.view === 'standings') setView('standings');
  };

  // Laden: lokaler Stand sofort, danach Datenbank – der neuere Stand gewinnt.
  useEffect(() => {
    let cancelled = false;
    let local: any = null;
    try {
      const saved = localStorage.getItem(LOCAL_DATA_KEY);
      if (saved) local = JSON.parse(saved);
    } catch (e) {
      console.error("Fehler beim Laden der Daten", e);
    }
    applyTournament(local);

    let localTemplates: ChangingTeamsTemplate[] = [];
    try {
      const cached = localStorage.getItem(LOCAL_TEMPLATES_KEY);
      if (cached) localTemplates = JSON.parse(cached);
    } catch { /* ignorieren */ }
    try {
      const oldTemplate = localStorage.getItem(LOCAL_TEMPLATE_KEY);
      if (oldTemplate) {
        const parsed = JSON.parse(oldTemplate);
        if (Array.isArray(parsed) && parsed.length > 0) {
          localTemplates = [...localTemplates, { id: generateId(), name: 'Eigene Vorlage', players: parsed.map((p: any) => ({ name: String(p.name), isGK: !!p.isGK })) }];
          localStorage.setItem(LOCAL_TEMPLATES_KEY, JSON.stringify(localTemplates));
          localStorage.removeItem(LOCAL_TEMPLATE_KEY);
        }
      }
    } catch { /* alte Vorlage unlesbar – ignorieren */ }

    if (!user) {
      setTemplates(localTemplates);
      setHydrated(true);
      return;
    }

    setTemplates(localTemplates);
    setCloudStatus('loading');
    loadChangingTeamsData(user.uid)
      .then(async (remote) => {
        if (cancelled) return;
        const localTime = local?.savedAt || 0;
        const remoteTime = remote?.tournamentUpdatedAt || 0;
        if (remote?.tournament && remoteTime > localTime) applyTournament(remote.tournament);

        if (remote?.templates && remote.templates.length > 0) {
          setTemplates(remote.templates);
          localStorage.setItem(LOCAL_TEMPLATES_KEY, JSON.stringify(remote.templates));
        } else if (localTemplates.length > 0) {
          // Einmalige Übernahme der alten Geräte-Vorlage in die Datenbank
          setTemplates(localTemplates);
          await saveChangingTeamsTemplates(user.uid, localTemplates);
        }
        setCloudStatus('saved');
      })
      .catch((err) => {
        console.warn("Changing-Teams: Datenbank nicht erreichbar, speichere nur lokal.", err);
        cloudDisabled.current = true;
        setTemplates(localTemplates);
        setCloudStatus('local-only');
      })
      .finally(() => {
        if (!cancelled) setHydrated(true);
      });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid]);

  // Speichern: lokal sofort, Datenbank mit kurzer Verzögerung
  useEffect(() => {
    if (!hydrated) return;
    const savedAt = Date.now();
    const tournament = { players, round, settings, activeMatches, pausedPlayers, view, savedAt };
    localStorage.setItem(LOCAL_DATA_KEY, JSON.stringify(tournament));
    if (!user || cloudDisabled.current) return;
    setCloudStatus('saving');
    const timer = setTimeout(() => {
      saveChangingTeamsTournament(user.uid, tournament, savedAt)
        .then(() => setCloudStatus('saved'))
        .catch((err) => {
          console.warn("Changing-Teams: Speichern in der Datenbank fehlgeschlagen.", err);
          cloudDisabled.current = true;
          setCloudStatus('local-only');
        });
    }, 1500);
    return () => clearTimeout(timer);
  }, [hydrated, user, players, round, settings, activeMatches, pausedPlayers, view]);

  const persistTemplates = (next: ChangingTeamsTemplate[]) => {
    setTemplates(next);
    localStorage.setItem(LOCAL_TEMPLATES_KEY, JSON.stringify(next));
    if (user && !cloudDisabled.current) {
      saveChangingTeamsTemplates(user.uid, next).catch((err) => {
        console.warn("Changing-Teams: Vorlagen konnten nicht in der Datenbank gespeichert werden.", err);
        cloudDisabled.current = true;
        setCloudStatus('local-only');
      });
    }
  };

  // Toast System
  const addToast = (message: string, type: Toast['type'] = 'info') => {
    const id = generateId();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3000);
  };

  // Audio System
  const playHorn = () => {
    if (!audioContext.current) return;
    const ctx = audioContext.current;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(80, ctx.currentTime + 1.5);

    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 1.5);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 1.5);

    // Second layer for thickness
    const osc2 = ctx.createOscillator();
    osc2.type = 'square';
    osc2.frequency.setValueAtTime(155, ctx.currentTime);
    osc2.connect(gain);
    osc2.start();
    osc2.stop(ctx.currentTime + 1.5);
  };

  const initAudio = () => {
    if (!audioContext.current) {
      audioContext.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    if (audioContext.current.state === 'suspended') {
      audioContext.current.resume();
    }
  };

  // Timer Effect
  useEffect(() => {
    let interval: any = null;
    if (isActive && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft(prev => prev - 1);
      }, 1000);
    } else if (timeLeft === 0 && isActive) {
      setIsActive(false);
      playHorn();
      addToast("Zeit abgelaufen!", "info");
    }
    return () => clearInterval(interval);
  }, [isActive, timeLeft]);

  const handleStartTimer = () => {
    initAudio();
    setIsActive(!isActive);
  };

  const handleResetTimer = () => {
    setIsActive(false);
    setTimeLeft(parseInt(customTime) * 60);
  };

  // --- Logic Functions ---

  const addPlayersBulk = (input: string) => {
    const names = input.split(/[,\n]/).map(n => n.trim()).filter(n => n.length > 0);
    const newPlayers: Player[] = names.map(name => ({
      id: generateId(),
      name,
      isGK: false,
      gamesPlayed: 0,
      pauseCount: 0,
      lastPausedRound: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      goals: 0,
      individualGoals: 0,
      points: 0,
      lastFieldIndex: null,
      consecutiveFieldCount: 0,
      fieldStats: {},
      partners: {}
    }));
    setPlayers(prev => [...prev, ...newPlayers]);
    addToast(`${newPlayers.length} Spieler hinzugefügt.`, "success");
  };

  const addSVMU14 = () => {
    const fps = SVM_U14_PLAYERS.map(name => newPlayer(name, false));
    const gks = SVM_U14_GKS.map(name => newPlayer(name, true));
    setPlayers(prev => [...prev, ...fps, ...gks]);
    addToast("SVM U14 Spieler geladen.", "success");
  };

  const saveCurrentAsTemplate = () => {
    if (players.length === 0) {
      addToast("Liste ist leer!", "error");
      return;
    }
    const name = templateName.trim() || `Vorlage ${templates.length + 1}`;
    const entry: ChangingTeamsTemplate = {
      id: generateId(),
      name,
      players: players.map(p => ({ name: p.name, isGK: p.isGK })),
    };
    const existing = templates.find(t => t.name.toLowerCase() === name.toLowerCase());
    const next = existing
      ? templates.map(t => (t.id === existing.id ? { ...entry, id: existing.id } : t))
      : [...templates, entry];
    persistTemplates(next);
    setTemplateName('');
    setShowTemplateSave(false);
    addToast(existing ? `Vorlage „${name}“ aktualisiert.` : `Vorlage „${name}“ gespeichert.`, "success");
  };

  const { myTeams } = useMyTeams();
  const loadKaderOf = async (teamId: string, teamName: string) => {
    try {
      const k = await loadTeamKader(teamId);
      const list = (k?.players || []).filter(p => p.name.trim());
      if (!list.length) {
        addToast(`Der Kader von ${teamName} ist noch leer.`, "info");
        return;
      }
      const existing = new Set(players.map(p => p.name.trim().toLowerCase()));
      const fresh = list.filter(p => !existing.has(p.name.trim().toLowerCase()));
      setPlayers(prev => [...prev, ...fresh.map(p => newPlayer(p.name.trim(), p.pos === 'TW'))]);
      addToast(fresh.length ? `${fresh.length} Spieler aus ${teamName} geladen.` : `Alle Spieler aus ${teamName} sind schon in der Liste.`, "success");
    } catch (err) {
      console.warn('Changing Teams: Kader nicht ladbar', err);
      addToast(`Kein Zugriff auf den Kader von ${teamName}.`, "error");
    }
  };

  const loadTemplate = (template: ChangingTeamsTemplate) => {
    setPlayers(prev => [...prev, ...template.players.map(p => newPlayer(p.name, p.isGK))]);
    addToast(`Vorlage „${template.name}“ geladen.`, "success");
  };

  const [templateToDelete, setTemplateToDelete] = useState<string | null>(null);
  const deleteTemplate = (id: string) => {
    if (templateToDelete === id) {
      persistTemplates(templates.filter(t => t.id !== id));
      setTemplateToDelete(null);
    } else {
      setTemplateToDelete(id);
      setTimeout(() => setTemplateToDelete(cur => (cur === id ? null : cur)), 3000);
    }
  };

  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showResetStatsConfirm, setShowResetStatsConfirm] = useState(false);
  const [showResetFullConfirm, setShowResetFullConfirm] = useState(false);

  const clearAllPlayers = () => {
    if (showClearConfirm) {
      setPlayers([]);
      addToast("Spielerliste geleert.", "info");
      setShowClearConfirm(false);
    } else {
      setShowClearConfirm(true);
      setTimeout(() => setShowClearConfirm(false), 3000);
    }
  };

  const resetTournamentStatsOnly = () => {
    if (showResetStatsConfirm) {
      setPlayers(prev => prev.map(p => ({
        ...p,
        gamesPlayed: 0,
        pauseCount: 0,
        lastPausedRound: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        goals: 0,
        individualGoals: 0,
        points: 0,
        lastFieldIndex: null,
        consecutiveFieldCount: 0,
        fieldStats: {},
        partners: {},
        lastPartners: [],
      })));
      setRound(1);
      setActiveMatches([]);
      setPausedPlayers([]);
      setView('setup');
      addToast("Turnier-Tabelle und Statistiken wurden auf 0 zurückgesetzt. Spieler wurden behalten.", "success");
      setShowResetStatsConfirm(false);
    } else {
      setShowResetStatsConfirm(true);
      setTimeout(() => setShowResetStatsConfirm(false), 3000);
    }
  };

  const resetTournamentFull = () => {
    if (showResetFullConfirm) {
      setPlayers([]);
      setRound(1);
      setActiveMatches([]);
      setPausedPlayers([]);
      setView('setup');
      addToast("Turnier komplett zurückgesetzt und Spielerliste geleert.", "info");
      setShowResetFullConfirm(false);
    } else {
      setShowResetFullConfirm(true);
      setTimeout(() => setShowResetFullConfirm(false), 3000);
    }
  };

  const resetTournament = () => {
    if (showResetConfirm) {
      setPlayers([]);
      setRound(1);
      setActiveMatches([]);
      setPausedPlayers([]);
      setView('setup');
      addToast("Turnier zurückgesetzt", "info");
      setShowResetConfirm(false);
    } else {
      setShowResetConfirm(true);
      setTimeout(() => setShowResetConfirm(false), 3000);
    }
  };

  const toggleGK = (id: string) => {
    setPlayers(prev => prev.map(p => p.id === id ? { ...p, isGK: !p.isGK } : p));
  };

  const removePlayer = (id: string) => {
    setPlayers(prev => prev.filter(p => p.id !== id));
  };

  // Matchmaking Algorithm
  const generatePairings = () => {
    if (players.length < 2) {
      addToast("Nicht genug Spieler für ein Turnier!", "error");
      return;
    }

    const fieldConfigs = settings.fields.slice(0, settings.fieldCount);
    
    // ------------------------------------------------------------------
    // Schritt 1: Wer spielt, wer pausiert? (Regel unverändert)
    // Wer am wenigsten gespielt bzw. am längsten nicht pausiert hat, ist
    // zuerst dran. Bei Gleichstand entscheidet der Zufall.
    // ------------------------------------------------------------------
    const sortByPriority = (a: Player, b: Player) => {
      if (a.gamesPlayed !== b.gamesPlayed) return a.gamesPlayed - b.gamesPlayed;
      return a.lastPausedRound - b.lastPausedRound;
    };
    // Erst mischen, dann stabil sortieren → Gleichstände in zufälliger Reihenfolge
    const fpQueue: Player[] = shuffle<Player>(players.filter(p => !p.isGK)).sort(sortByPriority);
    const gkQueue: Player[] = shuffle<Player>(players.filter(p => p.isGK)).sort(sortByPriority);

    // Aufbau der Runde berechnen (wie bisher: Felder der Reihe nach füllen)
    type Pool = 'fp' | 'gk';
    type Slot = { matchIdx: number; side: 'teamA' | 'teamB' | 'gksA' | 'gksB'; pool: Pool };
    const slots: Slot[] = [];
    const matchFieldIds: number[] = [];
    let gkLeft = gkQueue.length;
    let fpLeft = fpQueue.length;
    let gkPoolUsed = 0;
    let fpPoolUsed = 0;
    fieldConfigs.forEach((field, fIdx) => {
      const fieldSlots: Slot[] = [];
      const matchIdx = matchFieldIds.length;
      const counts = { teamA: 0, teamB: 0 };
      for (let g = 0; g < field.gkMode; g++) {
        const side = g % 2 === 0 ? 'gksA' : 'gksB';
        if (gkLeft > 0) { gkLeft--; gkPoolUsed++; fieldSlots.push({ matchIdx, side, pool: 'gk' }); }
        else if (fpLeft > 0) { fpLeft--; fpPoolUsed++; fieldSlots.push({ matchIdx, side, pool: 'fp' }); }
      }
      for (const side of ['teamA', 'teamB'] as const) {
        for (let f = 0; f < field.playersPerTeam; f++) {
          if (fpLeft > 0) { fpLeft--; fpPoolUsed++; counts[side]++; fieldSlots.push({ matchIdx, side, pool: 'fp' }); }
        }
      }
      // „Auffüllen“: übrige Feldspieler kommen auf das letzte Feld
      if (fIdx === fieldConfigs.length - 1 && settings.leftoverMode === 'uneven') {
        while (fpLeft > 0) {
          const side = counts.teamA <= counts.teamB ? 'teamA' : 'teamB';
          fpLeft--; fpPoolUsed++; counts[side]++;
          fieldSlots.push({ matchIdx, side, pool: 'fp' });
        }
      }
      if (fieldSlots.length > 0) {
        matchFieldIds.push(field.id);
        slots.push(...fieldSlots);
      }
    });

    const playingFp = fpQueue.slice(0, fpPoolUsed);
    const playingGk = gkQueue.slice(0, gkPoolUsed);
    const roundPaused = [...fpQueue.slice(fpPoolUsed), ...gkQueue.slice(gkPoolUsed)].map(p => p.id);

    // ------------------------------------------------------------------
    // Schritt 2: Wer spielt mit wem, auf welchem Feld?
    // Bewertet wird jede mögliche Aufteilung mit Strafpunkten:
    //  - Feld-Ausgleich: jeder soll ungefähr gleich oft auf jedem Feld sein
    //  - nicht mehrmals hintereinander auf demselben Feld
    //  - möglichst neue Mitspieler; jede Wiederholung wird teurer,
    //    direkt aus der letzten Runde besonders teuer
    // ------------------------------------------------------------------
    const W_FIELD_BALANCE = 40;
    const W_SAME_FIELD = 20;
    const W_PARTNER = 10;
    const W_LAST_ROUND_PARTNER = 15;

    const byId = new Map<string, Player>(players.map(p => [p.id, p] as [string, Player]));
    const slotsPerField = new Map<number, number>();
    slots.forEach(sl => {
      const fid = matchFieldIds[sl.matchIdx];
      slotsPerField.set(fid, (slotsPerField.get(fid) || 0) + 1);
    });
    const fieldShare = new Map<number, number>();
    slotsPerField.forEach((n, fid) => fieldShare.set(fid, n / slots.length));
    // Für echte Torhüter zählt der Anteil der Torwart-Plätze je Feld
    const gkSlotsPerField = new Map<number, number>();
    let gkSlotTotal = 0;
    slots.forEach(sl => {
      if (sl.side === 'gksA' || sl.side === 'gksB') {
        const fid = matchFieldIds[sl.matchIdx];
        gkSlotsPerField.set(fid, (gkSlotsPerField.get(fid) || 0) + 1);
        gkSlotTotal++;
      }
    });
    const gkFieldShare = new Map<number, number>();
    gkSlotsPerField.forEach((n, fid) => gkFieldShare.set(fid, n / gkSlotTotal));

    const evaluate = (assign: string[]): number => {
      let cost = 0;
      const teams = new Map<string, string[]>();
      assign.forEach((pid, i) => {
        const sl = slots[i];
        const fid = matchFieldIds[sl.matchIdx];
        const p = byId.get(pid)!;
        // Feld-Ausgleich
        const share = p.isGK ? (gkFieldShare.get(fid) || 0) : (fieldShare.get(fid) || 0);
        const expected = (p.gamesPlayed + 1) * share;
        const dev = (p.fieldStats[fid] || 0) + 1 - expected;
        if (dev > 0) cost += W_FIELD_BALANCE * dev * dev;
        // Gleiches Feld wie in der letzten Runde
        if (p.lastFieldIndex === fid) cost += W_SAME_FIELD * (p.consecutiveFieldCount + 1);
        const key = `${sl.matchIdx}-${sl.side === 'teamA' || sl.side === 'gksA' ? 'A' : 'B'}`;
        if (!teams.has(key)) teams.set(key, []);
        teams.get(key)!.push(pid);
      });
      teams.forEach(team => {
        for (let i = 0; i < team.length; i++) {
          const p = byId.get(team[i])!;
          for (let j = i + 1; j < team.length; j++) {
            const n = p.partners[team[j]] || 0;
            cost += W_PARTNER * n * n;
            if (p.lastPartners?.includes(team[j])) cost += W_LAST_ROUND_PARTNER;
          }
        }
      });
      return cost;
    };

    // Torwart-Plätze (egal auf welchem Feld) und Feldspieler-Plätze.
    // Echte Torhüter dürfen auf jeden Torwart-Platz, aber nie ins Feld.
    const isGkSlot = (i: number) => slots[i].side === 'gksA' || slots[i].side === 'gksB';
    const gkSlotIdx = slots.map((_, i) => i).filter(isGkSlot);
    const realGkIds = new Set(playingGk.map(p => p.id));
    const allSlotIdx = slots.map((_, i) => i);

    let bestScore = Infinity;
    let bestAssign: string[] | null = null;
    const ATTEMPTS = 40;
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      // Zufällige Startaufteilung
      const assign: string[] = new Array(slots.length);
      const gkTargets = shuffle(gkSlotIdx).slice(0, playingGk.length);
      shuffle(playingGk).forEach((p, i) => { assign[gkTargets[i]] = p.id; });
      const freeSlots = shuffle(allSlotIdx.filter(i => assign[i] === undefined));
      playingFp.forEach((p, i) => { assign[freeSlots[i]] = p.id; });
      let cost = evaluate(assign);

      // Nachbessern: zwei Spieler tauschen, solange es besser wird
      let improved = true;
      while (improved) {
        improved = false;
        for (let i = 0; i < slots.length; i++) {
          for (let j = i + 1; j < slots.length; j++) {
            const si = slots[i], sj = slots[j];
            const sameTeam = si.matchIdx === sj.matchIdx &&
              (si.side === 'teamA' || si.side === 'gksA') === (sj.side === 'teamA' || sj.side === 'gksA');
            if (sameTeam) continue;
            // Echte Torhüter nur zwischen Torwart-Plätzen tauschen
            if (realGkIds.has(assign[i]) && !isGkSlot(j)) continue;
            if (realGkIds.has(assign[j]) && !isGkSlot(i)) continue;
            [assign[i], assign[j]] = [assign[j], assign[i]];
            const c = evaluate(assign);
            if (c < cost) { cost = c; improved = true; }
            else { [assign[i], assign[j]] = [assign[j], assign[i]]; }
          }
        }
      }
      if (cost < bestScore) { bestScore = cost; bestAssign = [...assign]; }
    }

    let bestAssignment: { matches: Match[], paused: string[] } | null = null;
    if (bestAssign) {
      const matches: Match[] = matchFieldIds.map(fid => ({
        id: generateId(), fieldId: fid, teamA: [], teamB: [], gksA: [], gksB: [],
        scoreA: 0, scoreB: 0, playerGoals: {}
      }));
      bestAssign.forEach((pid, i) => { matches[slots[i].matchIdx][slots[i].side].push(pid); });
      bestAssignment = { matches, paused: roundPaused };
    }

    if (bestAssignment) {
        setActiveMatches(bestAssignment.matches);
        setPausedPlayers(bestAssignment.paused);
        setView('active');
        addToast(`Runde ${round} gestartet!`, "success");
    }
  };

  const updateMatchScore = (matchId: string, team: 'A' | 'B', delta: number, playerId?: string) => {
    setActiveMatches(prev => prev.map(m => {
        if (m.id !== matchId) return m;
        
        const newMatch = { ...m };
        if (playerId) {
            const currentGoals = newMatch.playerGoals[playerId] || 0;
            const newGoals = Math.max(0, currentGoals + delta);
            newMatch.playerGoals = { ...newMatch.playerGoals, [playerId]: newGoals };
            
            // Recalculate team score
            const teamAPs = [...m.teamA, ...m.gksA];
            const teamBPs = [...m.teamB, ...m.gksB];
            
            const teamScore = (teamAPs.includes(playerId) ? teamAPs : teamBPs)
              .reduce((sum, pid) => sum + (newMatch.playerGoals[pid] || 0), 0);
            
            if (teamAPs.includes(playerId)) {
                newMatch.scoreA = teamScore;
            } else {
                newMatch.scoreB = teamScore;
            }
        } else {
            if (team === 'A') newMatch.scoreA = Math.max(0, m.scoreA + delta);
            else newMatch.scoreB = Math.max(0, m.scoreB + delta);
        }
        return newMatch;
    }));
  };

  const finishRound = () => {
    setPlayers(prevPlayers => {
        const nextPlayers = [...prevPlayers];
        
        activeMatches.forEach(match => {
            const allMatchPlayers = [...match.teamA, ...match.teamB, ...match.gksA, ...match.gksB];
            
            allMatchPlayers.forEach(id => {
                const pIndex = nextPlayers.findIndex(p => p.id === id);
                if (pIndex === -1) return;
                
                const p = { ...nextPlayers[pIndex] };
                const isTeamA = match.teamA.includes(id) || match.gksA.includes(id);
                const ownScore = isTeamA ? match.scoreA : match.scoreB;
                const oppScore = isTeamA ? match.scoreB : match.scoreA;
                const teammates = (isTeamA ? [...match.teamA, ...match.gksA] : [...match.teamB, ...match.gksB]).filter(tid => tid !== id);
                
                p.gamesPlayed += 1;
                p.goals += ownScore;
                p.individualGoals += match.playerGoals[id] || 0;
                
                if (ownScore > oppScore) {
                    p.wins += 1;
                    p.points += settings.winPoints;
                } else if (ownScore === oppScore) {
                    p.draws += 1;
                    p.points += settings.drawPoints;
                } else {
                    p.losses += 1;
                }
                
                p.points += ownScore * settings.teamGoalPoints;
                p.points += (match.playerGoals[id] || 0) * settings.indGoalPoints;

                // Field Stats
                p.fieldStats = { ...p.fieldStats };
                p.fieldStats[match.fieldId] = (p.fieldStats[match.fieldId] || 0) + 1;
                if (p.lastFieldIndex === match.fieldId) {
                    p.consecutiveFieldCount += 1;
                } else {
                    p.lastFieldIndex = match.fieldId;
                    p.consecutiveFieldCount = 0;
                }

                // Partner Stats
                p.partners = { ...p.partners };
                teammates.forEach(partnerId => {
                    p.partners[partnerId] = (p.partners[partnerId] || 0) + 1;
                });
                p.lastPartners = teammates;

                nextPlayers[pIndex] = p;
            });
        });

        // Handle Paused
        pausedPlayers.forEach(id => {
            const pIndex = nextPlayers.findIndex(p => p.id === id);
            if (pIndex !== -1) {
                const p = { ...nextPlayers[pIndex] };
                p.pauseCount += 1;
                p.lastPausedRound = round;
                p.lastFieldIndex = null;
                p.consecutiveFieldCount = 0;
                p.lastPartners = [];
                nextPlayers[pIndex] = p;
            }
        });

        return nextPlayers;
    });

    setRound(prev => prev + 1);
    setActiveMatches([]);
    setPausedPlayers([]);
    setView('standings');
    addToast(`Runde ${round} abgeschlossen!`, "success");
  };

  // --- Drag & Drop Logic ---
  const [draggedPlayerId, setDraggedPlayerId] = useState<string | null>(null);

  const onDragStart = (e: React.DragEvent, playerId: string) => {
    setDraggedPlayerId(playerId);
    e.dataTransfer.setData("playerId", playerId);
    e.dataTransfer.effectAllowed = "move";
  };

  const onDrop = (e: React.DragEvent, targetMatchId: string | 'bench', targetTeam?: 'teamA' | 'teamB' | 'gksA' | 'gksB') => {
    e.preventDefault();
    const pid = draggedPlayerId;
    if (!pid) return;

    // Remove from everywhere first
    let newMatches = activeMatches.map(m => ({
      ...m,
      teamA: m.teamA.filter(id => id !== pid),
      teamB: m.teamB.filter(id => id !== pid),
      gksA: m.gksA.filter(id => id !== pid),
      gksB: m.gksB.filter(id => id !== pid),
    }));
    let newPaused = pausedPlayers.filter(id => id !== pid);

    // Add to target
    if (targetMatchId === 'bench') {
      newPaused.push(pid);
    } else {
      newMatches = newMatches.map(m => {
        if (m.id === targetMatchId && targetTeam) {
          const updated = { ...m };
          updated[targetTeam] = [...updated[targetTeam], pid];
          return updated;
        }
        return m;
      });
    }

    setActiveMatches(newMatches);
    setPausedPlayers(newPaused);
    setDraggedPlayerId(null);
  };

  // --- PDF Export ---
  // Nutzt die in der App installierten Bibliotheken (jspdf + jspdf-autotable),
  // statt sie beim Klick aus dem Internet (cdnjs) nachzuladen – funktioniert
  // damit auch ohne Netz am Platz.
  const exportPDF = async () => {
    try {
      const [{ jsPDF }, { default: autoTable }] = await Promise.all([
        import('jspdf'),
        import('jspdf-autotable'),
      ]);
      const doc = new jsPDF();
      const playedRounds = Math.max(0, round - 1);

      doc.setFontSize(18);
      doc.text(`Changing Teams Turnier – Tabelle nach Runde ${playedRounds}`, 14, 20);
      doc.setFontSize(10);
      doc.setTextColor(100);
      doc.text(`Erstellt am ${new Date().toLocaleDateString('de-DE')} · Punkte: Sieg ${settings.winPoints}, Unentschieden ${settings.drawPoints}, Team-Tor ${settings.teamGoalPoints}, eigenes Tor ${settings.indGoalPoints}`, 14, 27);
      doc.setTextColor(0);

      const tableData = sortedPlayers.map((p, i) => [
        i + 1,
        p.name + (p.isGK ? ' (TW)' : ''),
        p.gamesPlayed,
        (p.points / Math.max(1, p.gamesPlayed)).toFixed(1),
        p.wins, p.draws, p.losses,
        p.individualGoals,
        p.goals,
        p.points
      ]);

      autoTable(doc, {
        startY: 33,
        head: [['#', 'Spieler', 'Sp', 'Ø Pkt', 'S', 'U', 'N', 'Tore', 'Team-T', 'Pkt']],
        body: tableData,
        theme: 'striped',
        headStyles: { fillColor: [5, 150, 105] }
      });

      doc.save(`changing_teams_runde_${playedRounds}.pdf`);
    } catch (err) {
      console.error('PDF-Export fehlgeschlagen:', err);
      addToast('PDF konnte nicht erstellt werden.', 'error');
    }
  };

  // --- Computed Views ---
  const [filter, setFilter] = useState<'all' | 'fp' | 'gk'>('all');
  const filteredPlayers = players.filter(p => {
    if (filter === 'all') return true;
    if (filter === 'fp') return !p.isGK;
    if (filter === 'gk') return p.isGK;
    return true;
  });

  const sortedPlayers = [...filteredPlayers].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (b.individualGoals !== a.individualGoals) return b.individualGoals - a.individualGoals;
    return b.goals - a.goals;
  });

  const isFair = useMemo(() => {
    const activePlayers = players.filter(p => p.gamesPlayed > 0);
    if (activePlayers.length <= 1) return false;
    const games = activePlayers.map(p => p.gamesPlayed);
    return Math.max(...games) === Math.min(...games);
  }, [players]);

  const toggleFieldGKMode = (fieldId: number) => {
      setSettings(prev => ({
          ...prev,
          fields: prev.fields.map(f => {
              if (f.id === fieldId) {
                  return { ...f, gkMode: ((f.gkMode + 1) % 3) as 0|1|2 };
              }
              return f;
          })
      }));
  };

  const updateFieldPlayers = (fieldId: number, val: number) => {
      setSettings(prev => ({
          ...prev,
          fields: prev.fields.map(f => f.id === fieldId ? { ...f, playersPerTeam: val } : f)
      }));
  };

  return (
    <div className="text-slate-800 font-sans selection:bg-emerald-100 p-0 space-y-6 max-w-7xl mx-auto">
      {/* Notifications */}
      <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2 w-full max-w-sm px-4">
        <AnimatePresence>
          {toasts.map(toast => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: -20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={`flex items-center gap-3 px-4 py-3 rounded-2xl shadow-xl border ${
                toast.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' :
                toast.type === 'error' ? 'bg-rose-50 border-rose-200 text-rose-800' :
                'bg-slate-100 border-slate-200 text-slate-800'
              }`}
            >
              {toast.type === 'success' ? <CheckCircle2 className="w-5 h-5 text-emerald-600" /> : 
               toast.type === 'error' ? <AlertCircle className="w-5 h-5 text-rose-600" /> : <Info className="w-5 h-5 text-slate-500" />}
              <span className="text-xs font-semibold">{toast.message}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Embedded Header with local sub-navigation */}
      <div className="z-10 bg-white border border-slate-200/80 rounded-2xl px-4 py-4 sm:px-5 flex flex-col sm:flex-row gap-4 sm:items-center justify-between mb-6 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-100 flex items-center justify-center shrink-0">
            <Shuffle className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight leading-tight">Changing Teams Turnier</h1>
            <p className="text-sm text-slate-500 mt-0.5 leading-snug">Kleinfeld-Turnier mit wechselnden Teams · {view === 'active' ? `Runde ${round} läuft` : `Vorbereitung Runde ${round}`}</p>
          </div>
        </div>
        
        <nav className="flex bg-slate-100 p-1 rounded-xl border border-slate-200/40">
          <button 
            type="button"
            onClick={() => setView('setup')}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${view === 'setup' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
          >
            Setup
          </button>
          <button 
            type="button"
            onClick={() => activeMatches.length > 0 && setView('active')}
            disabled={activeMatches.length === 0}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${view === 'active' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-500 hover:text-slate-800'} disabled:opacity-30 disabled:cursor-not-allowed`}
          >
            Spiele
          </button>
          <button 
            type="button"
            onClick={() => setView('standings')}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${view === 'standings' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
          >
            Tabelle
          </button>
        </nav>
      </div>

      <div className="mx-auto">
           {/* --- Setup View --- */}
        {view === 'setup' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 animate-in fade-in duration-500">
            {/* Player Management */}
            <section className="space-y-6">
              <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm overflow-hidden relative">
                <h2 className="text-base font-semibold flex items-center gap-2 mb-4 text-slate-900">
                  <UserPlus className="w-5 h-5 text-emerald-600" />
                  Spieler hinzufügen
                </h2>
                <div className="space-y-4">
                  <textarea 
                    placeholder="Namen getrennt durch Komma oder Enter..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-3 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all h-24 text-slate-800 placeholder:text-slate-400 font-medium"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && e.ctrlKey) {
                        addPlayersBulk((e.target as any).value);
                        (e.target as any).value = "";
                      }
                    }}
                    id="player-bulk-input"
                  />
                  <div className="flex gap-2">
                    <button 
                      type="button"
                      onClick={() => {
                        const el = document.getElementById('player-bulk-input') as HTMLTextAreaElement;
                        addPlayersBulk(el.value);
                        el.value = "";
                      }}
                      className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 shadow-md shadow-emerald-600/10 cursor-pointer"
                    >
                      Hinzufügen
                    </button>
                  </div>

                  {/* Kader der eigenen Mannschaften */}
                  {myTeams.length > 0 && (
                    <div className="pt-3 border-t border-slate-100 space-y-2">
                      <span className="block text-[11px] font-bold uppercase tracking-wide text-slate-500">Kader laden</span>
                      <div className="flex flex-wrap gap-2">
                        {myTeams.map(t => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => loadKaderOf(t.id, t.name)}
                            className="px-3 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer"
                            title={`Spieler aus dem Kader von ${t.name} hinzufügen`}
                          >
                            {t.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Vorlagen pro Trainer */}
                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Meine Vorlagen</span>
                      <span className="text-[11px] text-slate-400" aria-live="polite">
                        {cloudStatus === 'saved' && '✓ in der Cloud gesichert'}
                        {cloudStatus === 'saving' && 'wird gesichert…'}
                        {cloudStatus === 'loading' && 'wird geladen…'}
                        {cloudStatus === 'local-only' && 'nur auf diesem Gerät gespeichert'}
                      </span>
                    </div>
                    {templates.length === 0 && !isSuperuser && (
                      <p className="text-[11px] text-slate-400">
                        Noch keine Vorlagen. Spieler eintragen und „Vorlage speichern“ wählen.
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {isSuperuser && (
                        <button
                          type="button"
                          onClick={addSVMU14}
                          className="px-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer"
                          title="Fest eingebaute Liste (nur für Superuser sichtbar)"
                        >
                          SVM U14
                        </button>
                      )}
                      {templates.map(t => (
                        <span key={t.id} className="inline-flex items-center bg-slate-50 border border-slate-200 rounded-xl overflow-hidden">
                          <button
                            type="button"
                            onClick={() => loadTemplate(t)}
                            className="pl-3 pr-2 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                            title={`${t.players.length} Spieler hinzufügen`}
                          >
                            {t.name} <span className="font-medium text-slate-400">({t.players.length})</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteTemplate(t.id)}
                            aria-label={`Vorlage ${t.name} löschen`}
                            className={`px-2 py-1.5 text-xs font-bold border-l border-slate-200 cursor-pointer ${templateToDelete === t.id ? 'bg-rose-50 text-rose-600' : 'text-slate-400 hover:text-rose-500 hover:bg-rose-50'}`}
                          >
                            {templateToDelete === t.id ? 'Löschen?' : '×'}
                          </button>
                        </span>
                      ))}
                    </div>
                    {!showTemplateSave && players.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowTemplateSave(true)}
                        className="text-[11px] font-bold text-emerald-700 hover:text-emerald-600 cursor-pointer"
                      >
                        + Aktuelle Spielerliste als Vorlage speichern
                      </button>
                    )}
                    {showTemplateSave && (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={templateName}
                          onChange={(e) => setTemplateName(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') saveCurrentAsTemplate(); if (e.key === 'Escape') setShowTemplateSave(false); }}
                          placeholder="Name, z. B. U14 Dienstag"
                          aria-label="Name der Vorlage"
                          autoFocus
                          className="flex-1 min-w-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
                        />
                        <button
                          type="button"
                          onClick={saveCurrentAsTemplate}
                          className="px-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold cursor-pointer"
                        >
                          Speichern
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm max-h-[500px] flex flex-col">
                <h2 className="text-base font-semibold flex items-center justify-between gap-2 mb-4 text-slate-900 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <Users className="w-5 h-5 text-emerald-600" />
                    Spieler ({players.length})
                  </div>
                  <div className="flex items-center gap-3">
                    {players.length > 0 && (
                        <button 
                          type="button"
                          onClick={() => setShowTemplateSave(v => !v)} 
                          className="text-[11px] font-bold text-emerald-700 hover:text-emerald-700 cursor-pointer"
                        >
                          Vorlage speichern
                        </button>
                    )}
                    {players.length > 0 && (
                        <button 
                          type="button"
                          onClick={clearAllPlayers} 
                          className={`text-[11px] font-bold transition-all cursor-pointer ${showClearConfirm ? 'text-amber-600 animate-pulse' : 'text-rose-500 hover:text-rose-600'}`}
                        >
                          {showClearConfirm ? 'Sicher? (Nochmal!)' : 'Alle löschen'}
                        </button>
                    )}
                  </div>
                </h2>
                <div className="overflow-y-auto space-y-2 flex-1 pr-2 custom-scrollbar">
                  {players.map(p => (
                    <div key={p.id} className="group flex items-center justify-between p-3 bg-slate-50/60 hover:bg-slate-50 rounded-2xl border border-slate-100 transition-all">
                      <span className="text-xs font-bold flex items-center gap-2 text-slate-800">
                        {p.name}
                        {p.isGK && <Hand className="w-3.5 h-3.5 text-amber-500 fill-amber-500/20" />}
                      </span>
                      <div className="flex items-center gap-1.5 opacity-80 group-hover:opacity-100 transition-all">
                        <button 
                          type="button"
                          onClick={() => toggleGK(p.id)}
                          className={`w-8 h-8 flex items-center justify-center rounded-lg border transition-all cursor-pointer ${p.isGK ? 'bg-amber-50 border-amber-300 text-amber-800' : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-500'}`}
                          title="Torwart wechseln"
                        >
                          <Hand className="w-3.5 h-3.5" />
                        </button>
                        <button 
                          type="button"
                          onClick={() => removePlayer(p.id)}
                          className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600 transition-all cursor-pointer text-slate-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {players.length === 0 && (
                    <div className="text-center py-10 text-slate-400 italic text-xs">Noch keine Spieler hinzugefügt</div>
                  )}
                </div>
              </div>
            </section>

            {/* Config & Algo */}
            <section className="space-y-6">
              <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 blur-3xl rounded-full -mr-16 -mt-16" />
                <h3 className="text-base font-semibold flex items-center gap-2 mb-6 text-slate-900">
                  <Settings className="w-5 h-5 text-emerald-600" />
                  Turnier-Konfiguration
                </h3>
                
                <div className="space-y-6">
                  {/* Field Count */}
                  <div>
                    <label className="flex items-center justify-between text-xs font-bold text-slate-500 mb-3">
                      Anzahl Spielfelder
                      <span className="text-emerald-600 tabular-nums text-lg font-bold">{settings.fieldCount}</span>
                    </label>
                    <input 
                      type="range" min="1" max="10" 
                      value={settings.fieldCount}
                      onChange={(e) => {
                        const count = parseInt(e.target.value);
                        setSettings(prev => {
                          const newFields = [...prev.fields];
                          while (newFields.length < count) {
                            newFields.push({ id: newFields.length + 1, playersPerTeam: 3, gkMode: 0 });
                          }
                          return { ...prev, fieldCount: count, fields: newFields };
                        });
                      }}
                      className="w-full accent-emerald-600 cursor-pointer h-1.5 bg-slate-100 rounded-lg"
                    />
                  </div>

                  {/* Individual Field Settings */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {settings.fields.slice(0, settings.fieldCount).map(field => (
                      <div key={field.id} className="p-4 bg-slate-50/50 rounded-2xl border border-slate-200/80 space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="text-xs tabular-nums font-bold text-slate-500">Feld {field.id}</span>
                          <button 
                            type="button"
                            onClick={() => toggleFieldGKMode(field.id)}
                            className={`text-[11px] px-2.5 py-1 rounded-lg bg-white border transition-all border-slate-200 font-extrabold flex items-center gap-1 cursor-pointer ${field.gkMode > 0 ? 'text-amber-800 bg-amber-50 border-amber-300' : 'text-slate-500'}`}
                          >
                            <Hand className="w-3 h-3" />
                            {field.gkMode === 0 ? "Kein TW" : field.gkMode === 1 ? "1 TW (ges.)" : "2 TW (ges.)"}
                          </button>
                        </div>
                        <div className="space-y-2">
                           <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                             Feldspieler/Team: <span className="tabular-nums text-slate-800 font-bold">{field.playersPerTeam}vs{field.playersPerTeam}</span>
                           </div>
                           <input 
                            type="range" min="1" max="11" 
                            value={field.playersPerTeam}
                            onChange={(e) => updateFieldPlayers(field.id, parseInt(e.target.value))}
                            className="w-full accent-emerald-500 h-1 bg-slate-200 rounded-lg cursor-pointer"
                           />
                        </div>
                      </div>
                    ))}
                  </div>

                  <hr className="border-slate-200" />

                  {/* Options */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between bg-slate-50/50 p-2.5 rounded-2xl border border-slate-100">
                      <span className="text-xs font-bold text-slate-600">Torschützen erfassen?</span>
                      <button 
                        type="button"
                        onClick={() => setSettings(prev => ({ ...prev, trackIndividualGoals: !prev.trackIndividualGoals }))}
                        className={`w-11 h-6 rounded-full transition-all relative cursor-pointer ${settings.trackIndividualGoals ? 'bg-emerald-600' : 'bg-slate-300'}`}
                      >
                        <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${settings.trackIndividualGoals ? 'left-6' : 'left-1'}`} />
                      </button>
                    </div>

                    <div className="flex items-center justify-between bg-slate-50/50 p-2.5 rounded-2xl border border-slate-100">
                      <span className="text-xs font-bold text-slate-600">Restliche Spieler?</span>
                      <div className="flex bg-slate-200/50 p-1 rounded-xl">
                        <button 
                          type="button"
                          onClick={() => setSettings(prev => ({ ...prev, leftoverMode: 'pause' }))}
                          className={`px-3 py-1 text-xs rounded-lg font-bold transition-all cursor-pointer ${settings.leftoverMode === 'pause' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
                        >
                          Pausieren
                        </button>
                        <button 
                          type="button"
                          onClick={() => setSettings(prev => ({ ...prev, leftoverMode: 'uneven' }))}
                          className={`px-3 py-1 text-xs rounded-lg font-bold transition-all cursor-pointer ${settings.leftoverMode === 'uneven' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
                        >
                          Auffüllen
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-8">
                  <button 
                    type="button"
                    onClick={generatePairings}
                    className="w-full group bg-emerald-600 hover:bg-emerald-700 text-white py-3.5 rounded-lg font-semibold shadow-2xs transition-all flex items-center justify-center gap-3 overflow-hidden cursor-pointer"
                  >
                    <Play className="w-5 h-5 fill-white group-hover:scale-110 transition-transform" />
                    {round === 1 ? 'Turnier Starten' : 'Nächste Runde mischen'}
                  </button>
                </div>
              </div>

              {/* Tournament Reset Options – eingeklappt, damit die Lösch-Buttons nicht dauerhaft neben dem Start-Button stehen */}
              <details className="group bg-white rounded-2xl border border-slate-200/80 shadow-2xs">
                <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer select-none px-6 py-4 flex items-center justify-between gap-2 text-sm font-semibold text-slate-700 hover:text-slate-900">
                  <span className="flex items-center gap-2">
                    <RotateCcw className="w-4 h-4 text-slate-400" />
                    Turnier & Tabelle zurücksetzen
                  </span>
                  <ChevronDown className="w-4 h-4 text-slate-400 transition-transform group-open:rotate-180" />
                </summary>
                <div className="px-6 pb-6">
                <p className="text-sm text-slate-500 mb-4 leading-relaxed">
                  Wähle, ob du nur Tabelle und Statistik löschen und die Spieler behalten oder alles komplett zurücksetzen möchtest.
                </p>
                
                <div className="flex flex-col gap-3">
                  <button 
                    type="button"
                    id="btn-reset-stats"
                    onClick={resetTournamentStatsOnly}
                    className={`w-full py-3 rounded-lg text-xs font-bold transition-all border cursor-pointer outline-none flex items-center justify-center gap-2 ${
                      showResetStatsConfirm 
                        ? 'bg-amber-500 text-white border-amber-600 shadow-md shadow-amber-500/15 animate-pulse' 
                        : 'bg-emerald-50/50 hover:bg-emerald-50 text-emerald-700 border-emerald-100 hover:border-emerald-200'
                    }`}
                  >
                    <RotateCcw className="w-4 h-4" />
                    {showResetStatsConfirm ? 'Wirklich alle Statistiken auf 0 setzen?' : 'Tabelle & Statistik auf 0 (Spieler behalten)'}
                  </button>
                  
                  <button 
                    type="button"
                    id="btn-reset-full"
                    onClick={resetTournamentFull}
                    className={`w-full py-3 rounded-lg text-xs font-bold transition-all border cursor-pointer outline-none flex items-center justify-center gap-2 ${
                      showResetFullConfirm 
                        ? 'bg-rose-600 text-white border-rose-700 shadow-md shadow-rose-600/15 animate-pulse' 
                        : 'bg-rose-50/55 hover:bg-rose-50 text-rose-600 border-rose-100 hover:border-rose-200'
                    }`}
                  >
                    <Trash2 className="w-4 h-4" />
                    {showResetFullConfirm ? 'Wirklich ALLES löschen und zurücksetzen?' : 'Alles zurücksetzen (Spielerliste leeren)'}
                  </button>
                </div>
                </div>
              </details>
            </section>
          </div>
        )}

        {/* --- Active View --- */}
        {view === 'active' && (
          <div className="space-y-6 animate-in slide-in-from-bottom-5 duration-500">
            {/* Timer card */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col md:flex-row items-center gap-8 justify-between">
              <div className="flex items-center gap-6">
                 <div className="text-5xl font-bold tracking-wider tabular-nums text-slate-900">
                   {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}
                 </div>
                 <div className="flex items-center gap-2">
                   <button 
                     type="button"
                     onClick={handleStartTimer} 
                     className={`w-12 h-12 rounded-lg flex items-center justify-center transition-all cursor-pointer ${isActive ? 'bg-amber-600 hover:bg-amber-500' : 'bg-emerald-600 hover:bg-emerald-500'} shadow-sm text-white`}
                   >
                     {isActive ? <Pause className="w-5 h-5 text-white fill-white" /> : <Play className="w-5 h-5 text-white fill-white ml-0.5" />}
                   </button>
                   <button 
                     type="button"
                     onClick={handleResetTimer} 
                     className="w-12 h-12 bg-slate-50 hover:bg-slate-100 rounded-lg flex items-center justify-center transition-all border border-slate-200 text-slate-500 cursor-pointer"
                   >
                     <RotateCcw className="w-5 h-5" />
                   </button>
                 </div>
              </div>
              
              <div className="flex flex-wrap justify-center gap-1.5">
                {['4', '5', '6', '10'].map(m => (
                  <button 
                    type="button"
                    key={m} 
                    onClick={() => { setCustomTime(m); setTimeLeft(parseInt(m) * 60); setIsActive(false); }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${customTime === m ? 'bg-emerald-600 border-emerald-500 text-white' : 'bg-slate-50 border-slate-200 text-slate-500 hover:border-slate-300'}`}
                  >
                    {m} Min
                  </button>
                ))}
                <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl px-2 h-[34px]">
                  <input 
                    type="number" 
                    value={customTime} 
                    onChange={(e) => { setCustomTime(e.target.value); if(!isActive) setTimeLeft(parseInt(e.target.value || "0") * 60) }}
                    className="bg-transparent w-8 text-center text-xs font-bold outline-none text-slate-800"
                  />
                  <span className="text-xs text-slate-400 font-semibold ml-1">Min</span>
                </div>
              </div>
            </div>

            {/* Match Grid */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              {activeMatches.map((match, idx) => (
                <div key={match.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col animate-in fade-in duration-350">
                  <div className="bg-slate-50/50 px-6 py-3.5 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-500">Spielfeld {match.fieldId}</span>
                    <div className="flex items-center gap-1.5 text-emerald-600">
                      <Hash className="w-3.5 h-3.5" />
                      <span className="text-xs font-bold">{idx + 1}</span>
                    </div>
                  </div>

                  <div className="p-4 sm:p-6 grid grid-cols-[1fr_auto_1fr] items-center gap-4 sm:gap-6">
                    {/* Team A */}
                    <div 
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => onDrop(e, match.id, match.gksA.length < 1 && match.teamA.length === 0 && match.gksB.length === 0 && match.teamB.length === 0 ? 'gksA' : 'teamA')}
                      className="space-y-4 rounded-2xl transition-all"
                    >
                      <div className="flex flex-col items-center">
                        <div className="flex flex-wrap justify-center gap-1.5 mb-3 max-w-[180px] min-h-[40px]">
                           {[...match.gksA, ...match.teamA].map(pid => {
                             const p = players.find(x => x.id === pid);
                             return (
                               <div 
                                 key={pid} 
                                 draggable
                                 onDragStart={(e) => onDragStart(e, pid)}
                                 className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border flex items-center gap-1 cursor-grab active:cursor-grabbing transition-all hover:bg-slate-50 ${match.gksA.includes(pid) ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-slate-50/50 border-slate-200 text-slate-700'}`}
                               >
                                 {match.gksA.includes(pid) && <Hand className="w-3.5 h-3.5" />}
                                 {p?.name}
                               </div>
                             );
                           })}
                        </div>
                        {(!settings.trackIndividualGoals) && (
                          <div className="flex items-center gap-2">
                             <button type="button" onClick={() => updateMatchScore(match.id, 'A', -1)} className="w-8 h-8 rounded-lg bg-slate-50 hover:bg-slate-100 flex items-center justify-center border border-slate-200 cursor-pointer text-slate-500"><Minus className="w-4 h-4" /></button>
                             <div className="text-4xl font-extrabold text-slate-800 tracking-tight px-1">{match.scoreA}</div>
                             <button type="button" onClick={() => updateMatchScore(match.id, 'A', 1)} className="w-8 h-8 rounded-lg bg-emerald-600 hover:bg-emerald-500 flex items-center justify-center cursor-pointer text-white shadow-sm"><Plus className="w-4 h-4" /></button>
                          </div>
                        )}
                      </div>
                      
                      {settings.trackIndividualGoals && (
                        <div className="space-y-1.5">
                          {[...match.gksA, ...match.teamA].map(pid => {
                            const p = players.find(x => x.id === pid);
                            return (
                              <div key={pid} className="flex items-center justify-between text-xs p-1 rounded-xl bg-slate-50/50 border border-slate-100">
                                <span className="font-bold truncate max-w-[60px] pl-1 text-slate-700">{p?.name}</span>
                                <div className="flex items-center gap-1">
                                  <button type="button" onClick={() => updateMatchScore(match.id, 'A', -1, pid)} className="w-5 h-5 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center cursor-pointer font-bold text-slate-500"><Minus className="w-3 h-3" /></button>
                                  <span className="tabular-nums font-bold w-4 text-center text-[11px] text-slate-800">{match.playerGoals[pid] || 0}</span>
                                  <button type="button" onClick={() => updateMatchScore(match.id, 'A', 1, pid)} className="w-5 h-5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200/60 flex items-center justify-center cursor-pointer font-bold"><Plus className="w-3 h-3" /></button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* VS divider */}
                    <div className="flex flex-col items-center justify-center h-full">
                       <div className="w-[1px] h-10 bg-gradient-to-b from-transparent via-slate-200 to-transparent" />
                       <span className="text-xs font-bold text-slate-400 my-2">VS</span>
                       <div className="w-[1px] h-10 bg-gradient-to-t from-transparent via-slate-200 to-transparent" />
                    </div>

                    {/* Team B */}
                    <div 
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => onDrop(e, match.id, 'teamB')}
                      className="space-y-4 rounded-2xl transition-all"
                    >
                      <div className="flex flex-col items-center">
                        <div className="flex flex-wrap justify-center gap-1.5 mb-3 max-w-[180px] min-h-[40px]">
                           {[...match.gksB, ...match.teamB].map(pid => {
                             const p = players.find(x => x.id === pid);
                             return (
                               <div 
                                 key={pid} 
                                 draggable
                                 onDragStart={(e) => onDragStart(e, pid)}
                                 className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border flex items-center gap-1 cursor-grab active:cursor-grabbing transition-all hover:bg-slate-50 ${match.gksB.includes(pid) ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-slate-50/50 border-slate-200 text-slate-700'}`}
                               >
                                 {match.gksB.includes(pid) && <Hand className="w-3.5 h-3.5" />}
                                 {p?.name}
                               </div>
                             );
                           })}
                        </div>
                        {(!settings.trackIndividualGoals) && (
                          <div className="flex items-center gap-2">
                             <button type="button" onClick={() => updateMatchScore(match.id, 'B', 1)} className="w-8 h-8 rounded-lg bg-emerald-600 hover:bg-emerald-500 flex items-center justify-center cursor-pointer text-white shadow-sm"><Plus className="w-4 h-4" /></button>
                             <div className="text-4xl font-extrabold text-slate-800 tracking-tight px-1">{match.scoreB}</div>
                             <button type="button" onClick={() => updateMatchScore(match.id, 'B', -1)} className="w-8 h-8 rounded-lg bg-slate-50 hover:bg-slate-100 flex items-center justify-center border border-slate-200 cursor-pointer text-slate-500"><Minus className="w-4 h-4" /></button>
                          </div>
                        )}
                      </div>
                      
                      {settings.trackIndividualGoals && (
                        <div className="space-y-1.5">
                          {[...match.gksB, ...match.teamB].map(pid => {
                            const p = players.find(x => x.id === pid);
                            return (
                              <div key={pid} className="flex items-center justify-between text-xs p-1 rounded-xl bg-slate-50/50 border border-slate-100">
                                <div className="flex items-center gap-1">
                                  <button type="button" onClick={() => updateMatchScore(match.id, 'B', 1, pid)} className="w-5 h-5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200/60 flex items-center justify-center cursor-pointer font-bold"><Plus className="w-3 h-3" /></button>
                                  <span className="tabular-nums font-bold w-4 text-center text-[11px] text-slate-800">{match.playerGoals[pid] || 0}</span>
                                  <button type="button" onClick={() => updateMatchScore(match.id, 'B', -1, pid)} className="w-5 h-5 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center cursor-pointer font-bold text-slate-500"><Minus className="w-3 h-3" /></button>
                                </div>
                                <span className="font-bold truncate max-w-[60px] pr-1 text-slate-700">{p?.name}</span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {settings.trackIndividualGoals && (
                    <div className="mt-auto px-6 py-3.5 bg-slate-50/50 flex justify-between items-center border-t border-slate-100">
                      <div className="flex flex-col">
                        <span className="text-xs font-bold text-slate-400">Team A</span>
                        <span className="text-xl font-bold text-slate-800">{match.scoreA}</span>
                      </div>
                      <div className="flex flex-col items-end">
                        <span className="text-xs font-bold text-slate-400">Team B</span>
                        <span className="text-xl font-bold text-slate-800">{match.scoreB}</span>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Hidden Coach Menu */}
            <div className="flex items-center justify-center py-2">
              <button 
                type="button"
                onClick={() => setShowConfigMenu(!showConfigMenu)}
                className="text-[11px] text-slate-400 hover:text-slate-600 font-bold cursor-pointer px-4 py-2"
              >
                Punkte-Konfiguration anpassen
              </button>
            </div>

            <AnimatePresence>
              {showConfigMenu && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="bg-slate-50 border border-slate-200 p-6 rounded-2xl grid grid-cols-2 md:grid-cols-4 gap-4 mb-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-400 mb-2">Sieg</label>
                      <input type="number" value={settings.winPoints} onChange={(e) => setSettings({...settings, winPoints: parseInt(e.target.value)})} className="bg-white w-full rounded-xl p-2 text-xs font-bold text-slate-800 outline-none border border-slate-200" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-400 mb-2">Unentschieden</label>
                      <input type="number" value={settings.drawPoints} onChange={(e) => setSettings({...settings, drawPoints: parseInt(e.target.value)})} className="bg-white w-full rounded-xl p-2 text-xs font-bold text-slate-800 outline-none border border-slate-200" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-400 mb-2">Team-Tor</label>
                      <input type="number" value={settings.teamGoalPoints} onChange={(e) => setSettings({...settings, teamGoalPoints: parseInt(e.target.value)})} className="bg-white w-full rounded-xl p-2 text-xs font-bold text-slate-800 outline-none border border-slate-200" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-400 mb-2">Eigenes Tor</label>
                      <input type="number" value={settings.indGoalPoints} onChange={(e) => setSettings({...settings, indGoalPoints: parseInt(e.target.value)})} className="bg-white w-full rounded-xl p-2 text-xs font-bold text-slate-800 outline-none border border-slate-200" />
                    </div>
                    <div className="flex items-end">
                      <button 
                        type="button"
                        onClick={resetTournament}
                        className={`w-full border py-2.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${showResetConfirm ? 'bg-amber-100 text-amber-800 border-amber-300 animate-pulse' : 'bg-rose-50 hover:bg-rose-100 text-rose-600 border-rose-200'}`}
                      >
                        {showResetConfirm ? 'Sicher?' : 'Turnier Reset'}
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* The Bench */}
            {pausedPlayers.length >= 0 && (
              <div 
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => onDrop(e, 'bench')}
                className={`bg-slate-50 border rounded-2xl p-6 transition-all ${draggedPlayerId ? 'border-emerald-400 bg-emerald-50/45' : 'border-slate-200'}`}
              >
                 <h3 className="text-xs font-bold text-slate-500 flex items-center gap-2 mb-4">
                   <Pause className="w-4 h-4 text-slate-400" />
                   Aktuelle Pausenliste (Bank)
                 </h3>
                 <div className="flex flex-wrap gap-2 min-h-[40px]">
                    {pausedPlayers.map(pid => {
                        const p = players.find(x => x.id === pid);
                        return (
                          <div 
                            key={pid} 
                            draggable
                            onDragStart={(e) => onDragStart(e, pid)}
                            className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 shadow-sm flex items-center gap-2 cursor-grab active:cursor-grabbing hover:bg-slate-50 transition-all"
                          >
                             {p?.isGK && <Hand className="w-3.5 h-3.5 text-amber-500 hover:text-amber-600" />}
                             {p?.name}
                             <span className="text-xs text-slate-400 font-semibold ml-1">Pausiert: #{p?.pauseCount}</span>
                          </div>
                        );
                    })}
                    {pausedPlayers.length === 0 && (
                        <div className="text-slate-400 text-xs italic py-2">Keine Spieler auf der Bank (Ziehe Spieler per Drag-and-Drop hierher)</div>
                    )}
                 </div>
              </div>
            )}

            <div className="flex justify-center pb-8 pt-2">
               <button 
                 type="button"
                 onClick={finishRound}
                 className="bg-emerald-600 hover:bg-emerald-700 text-white px-12 py-3.5 rounded-lg font-bold text-xs shadow-md shadow-emerald-600/10 transition-all flex items-center gap-2 cursor-pointer"
               >
                 <CheckCircle2 className="w-5 h-5" />
                 Runde beenden & Speichern
               </button>
            </div>
          </div>
        )}

        {/* --- Standings View --- */}
        {view === 'standings' && (
          <div className="space-y-6 animate-in fade-in duration-500">
             <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex bg-slate-100 p-1 rounded-2xl border border-slate-200/60 max-w-max">
                   <button 
                     type="button"
                     onClick={() => setFilter('all')} 
                     className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${filter === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                   >
                     Alle
                   </button>
                   <button 
                     type="button"
                     onClick={() => setFilter('fp')} 
                     className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${filter === 'fp' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                   >
                     Feldspieler
                   </button>
                   <button 
                     type="button"
                     onClick={() => setFilter('gk')} 
                     className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${filter === 'gk' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                   >
                     Torhüter
                   </button>
                </div>
                
                <div className="flex flex-wrap items-center gap-2">
                  {isFair && (
                    <div className="px-3.5 py-2 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl flex items-center gap-1.5 text-[11px] font-bold shadow-sm">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      Fairness-Champion
                    </div>
                  )}
                  <button 
                    type="button"
                    onClick={() => setView('setup')}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 text-xs font-bold transition-all shadow-md shadow-emerald-600/10 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Nächste Runde mischen
                  </button>
                  <button 
                   type="button"
                   onClick={exportPDF}
                   className="px-4 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 flex items-center gap-1.5 text-xs font-bold transition-all cursor-pointer shadow-sm"
                  >
                    <FileText className="w-4 h-4 text-emerald-600" />
                    PDF Export
                  </button>
                </div>
             </div>

             <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50/50 text-[11px] font-bold text-slate-500 border-b border-slate-100">
                        <th className="px-6 py-4">Rang</th>
                        <th className="px-6 py-4">Spieler</th>
                        <th className="px-6 py-4 text-center">Sp</th>
                        <th className="px-6 py-4 text-center">Ø Pkt</th>
                        <th className="px-6 py-4 text-center">History (Feld)</th>
                        <th className="px-6 py-4 text-center">S</th>
                        <th className="px-6 py-4 text-center">U</th>
                        <th className="px-6 py-4 text-center">N</th>
                        <th className="px-6 py-4 text-center text-teal-600">Tore</th>
                        <th className="px-6 py-4 text-center text-slate-400">Team-T</th>
                        <th className="px-6 py-4 text-right pr-10 text-emerald-700 font-bold">Gesamt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100/80">
                      {sortedPlayers.map((p, idx) => (
                        <tr key={p.id} className="hover:bg-slate-50/40 transition-all group">
                          <td className="px-6 py-4">
                            <div className={`w-7 h-7 rounded-xl flex items-center justify-center font-bold text-xs ${idx === 0 ? 'bg-amber-100 text-amber-800 ring-1 ring-amber-200' : idx === 1 ? 'bg-slate-100 text-slate-800' : idx === 2 ? 'bg-orange-100 text-orange-800' : 'bg-slate-50 text-slate-400'}`}>
                              {idx + 1}
                            </div>
                          </td>
                          <td className="px-6 py-4 font-bold text-slate-800">
                             <div className="flex items-center gap-2">
                               {p.name}
                               {p.isGK && <Hand className="w-3.5 h-3.5 text-amber-500 fill-amber-500/10" />}
                             </div>
                          </td>
                          <td className="px-6 py-4 text-center tabular-nums text-xs text-slate-600">{p.gamesPlayed}</td>
                          <td className="px-6 py-4 text-center tabular-nums text-xs font-bold text-emerald-600">
                            {(p.points / Math.max(1, p.gamesPlayed)).toFixed(1)}
                          </td>
                          <td className="px-6 py-4 text-center tabular-nums text-xs text-slate-400">
                             <div className="flex justify-center items-center">
                               {settings.fields.slice(0, settings.fieldCount).map((f, i) => (
                                 <span key={f.id} className="flex items-center">
                                   <span className={p.fieldStats[f.id] > 0 ? 'text-emerald-600 font-extrabold' : ''} title={`Feld ${f.id}`}>
                                     {p.fieldStats[f.id] || 0}
                                   </span>
                                   {i < settings.fieldCount - 1 && <span className="text-slate-200 mx-1.5 font-normal">/</span>}
                                 </span>
                               ))}
                             </div>
                          </td>
                          <td className="px-6 py-4 text-center tabular-nums text-emerald-700 text-xs font-bold">{p.wins}</td>
                          <td className="px-6 py-4 text-center tabular-nums text-slate-400 text-xs font-bold">{p.draws}</td>
                          <td className="px-6 py-4 text-center tabular-nums text-rose-500 text-xs font-bold">{p.losses}</td>
                          <td className="px-6 py-4 text-center tabular-nums text-teal-600 text-xs font-extrabold">{p.individualGoals}</td>
                          <td className="px-6 py-4 text-center tabular-nums text-slate-400 text-xs">{p.goals}</td>
                          <td className="px-6 py-4 text-right pr-10">
                             <span className="text-sm font-bold text-slate-800 tabular-nums">{p.points}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
             </div>
          </div>
        )}

      </div>
      
      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 5px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #cbd5e1;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #94a3b8;
        }
      `}</style>
    </div>
  );
}
