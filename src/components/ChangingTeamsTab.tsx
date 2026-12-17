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
  Hash
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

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

  // Load from LocalStorage
  useEffect(() => {
    const saved = localStorage.getItem('monster_turnier_data');
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (data.players) setPlayers(data.players);
        if (data.round) setRound(data.round);
        if (data.settings) setSettings(prev => ({ ...prev, ...data.settings }));
      } catch (e) {
        console.error("Fehler beim Laden der Daten", e);
      }
    }
  }, []);

  // Save to LocalStorage
  useEffect(() => {
    localStorage.setItem('monster_turnier_data', JSON.stringify({
      players,
      round,
      settings
    }));
  }, [players, round, settings]);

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
    const fps = SVM_U14_PLAYERS.map(name => ({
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
    const gks = SVM_U14_GKS.map(name => ({
      id: generateId(),
      name,
      isGK: true,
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
    setPlayers(prev => [...prev, ...fps, ...gks]);
    addToast("SVM U14 Spieler geladen.", "success");
  };

  const saveCustomTemplate = () => {
    if (players.length === 0) {
      addToast("Liste ist leer!", "error");
      return;
    }
    const template = players.map(p => ({ name: p.name, isGK: p.isGK }));
    localStorage.setItem('monster_turnier_custom_template', JSON.stringify(template));
    addToast("Aktuelle Liste als Vorlage gespeichert.", "success");
  };

  const loadCustomTemplate = () => {
    const saved = localStorage.getItem('monster_turnier_custom_template');
    if (!saved) {
      addToast("Keine eigene Vorlage gefunden.", "error");
      return;
    }
    try {
      const template = JSON.parse(saved);
      const newPlayers: Player[] = template.map((p: any) => ({
        id: generateId(),
        name: p.name,
        isGK: p.isGK,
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
      addToast("Eigene Vorlage geladen.", "success");
    } catch (e) {
      addToast("Fehler beim Laden der Vorlage.", "error");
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
      localStorage.removeItem('monster_turnier_data');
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
      localStorage.removeItem('monster_turnier_data');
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
    
    // Pot copies
    let fpAvailable = [...players.filter(p => !p.isGK)];
    let gkAvailable = [...players.filter(p => p.isGK)];

    // Initial Sort: Least games played, then least recent pause
    const sortByPriority = (a: Player, b: Player) => {
      if (a.gamesPlayed !== b.gamesPlayed) return a.gamesPlayed - b.gamesPlayed;
      return a.lastPausedRound - b.lastPausedRound;
    };

    fpAvailable.sort(sortByPriority);
    gkAvailable.sort(sortByPriority);

    // Shuffle Optimization Loop
    let bestScore = Infinity;
    let bestAssignment: { matches: Match[], paused: string[] } | null = null;

    for (let i = 0; i < 50; i++) {
        // Create working copies
        const tempFp = [...fpAvailable];
        const tempGk = [...gkAvailable];
        
        // Slightly shuffle those with same priority
        const shuffleTied = (arr: Player[]) => {
            let start = 0;
            while(start < arr.length) {
                let end = start + 1;
                while(end < arr.length && arr[end].gamesPlayed === arr[start].gamesPlayed && arr[end].lastPausedRound === arr[start].lastPausedRound) {
                    end++;
                }
                // Shuffle range [start, end)
                for (let j = start; j < end; j++) {
                    const k = start + Math.floor(Math.random() * (end - start));
                    [arr[j], arr[k]] = [arr[k], arr[j]];
                }
                start = end;
            }
        };
        shuffleTied(tempFp);
        shuffleTied(tempGk);

        const currentRoundFp = [...tempFp];
        const currentRoundGk = [...tempGk];
        let currentMatches: Match[] = [];

        // Fill fields
        for (const field of fieldConfigs) {
            const teamSize = field.playersPerTeam;
            const gkNeeded = field.gkMode; 

            const teamA: string[] = [];
            const teamB: string[] = [];
            const gksA: string[] = [];
            const gksB: string[] = [];

            // Assign GKs
            for (let g = 0; g < gkNeeded; g++) {
                if (currentRoundGk.length > 0) {
                    const gk = currentRoundGk.shift()!;
                    if (g % 2 === 0) gksA.push(gk.id);
                    else gksB.push(gk.id);
                } else if (currentRoundFp.length > 0) {
                    const gk = currentRoundFp.shift()!;
                    if (g % 2 === 0) gksA.push(gk.id);
                    else gksB.push(gk.id);
                }
            }

            // Assign FPs for Team A
            for (let f = 0; f < teamSize; f++) {
                if (currentRoundFp.length > 0) teamA.push(currentRoundFp.shift()!.id);
            }
            // Assign FPs for Team B
            for (let f = 0; f < teamSize; f++) {
                if (currentRoundFp.length > 0) teamB.push(currentRoundFp.shift()!.id);
            }

            // If we have uneven but "Auffüllen" mode, the loop above naturally stops if empty.
            // But if we have leftovers and mode is 'uneven', we can add more to the last field if needed.
            if (field.id === fieldConfigs[fieldConfigs.length - 1].id && settings.leftoverMode === 'uneven') {
                while(currentRoundFp.length > 0) {
                    if (teamA.length <= teamB.length) teamA.push(currentRoundFp.shift()!.id);
                    else teamB.push(currentRoundFp.shift()!.id);
                }
            }

            if (teamA.length > 0 || teamB.length > 0 || gksA.length > 0 || gksB.length > 0) {
              currentMatches.push({
                  id: generateId(),
                  fieldId: field.id,
                  teamA,
                  teamB,
                  gksA,
                  gksB,
                  scoreA: 0,
                  scoreB: 0,
                  playerGoals: {}
              });
            }
        }

        const roundPaused = [...currentRoundFp.map(p => p.id), ...currentRoundGk.map(p => p.id)];

        // Evaluate Cost
        let score = 0;
        currentMatches.forEach(m => {
            const pIds = [...m.teamA, ...m.teamB, ...m.gksA, ...m.gksB];
            pIds.forEach(pid => {
                const p = players.find(player => player.id === pid)!;
                // Repeat field penalty
                if (p.lastFieldIndex === m.fieldId) {
                    score += 1000 * (p.consecutiveFieldCount + 1);
                }
                // Partner penalty
                const teammates = (m.teamA.includes(pid) || m.gksA.includes(pid)) 
                  ? [...m.teamA, ...m.gksA] 
                  : [...m.teamB, ...m.gksB];
                teammates.forEach(partnerId => {
                    if (partnerId !== pid) {
                        score += (p.partners[partnerId] || 0) * 5;
                    }
                });
            });
        });

        if (score < bestScore) {
            bestScore = score;
            bestAssignment = { matches: currentMatches, paused: roundPaused };
        }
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
                p.fieldStats[match.fieldId] = (p.fieldStats[match.fieldId] || 0) + 1;
                if (p.lastFieldIndex === match.fieldId) {
                    p.consecutiveFieldCount += 1;
                } else {
                    p.lastFieldIndex = match.fieldId;
                    p.consecutiveFieldCount = 0;
                }

                // Partner Stats
                teammates.forEach(partnerId => {
                    p.partners[partnerId] = (p.partners[partnerId] || 0) + 1;
                });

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
  const exportPDF = () => {
    const existingScript = document.getElementById('jspdf-script');
    if (!existingScript) {
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
      script.id = 'jspdf-script';
      script.onload = () => {
        const script2 = document.createElement('script');
        script2.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.5.28/jspdf.plugin.autotable.min.js';
        script2.onload = generateActualPDF;
        document.head.appendChild(script2);
      };
      document.head.appendChild(script);
    } else {
      generateActualPDF();
    }
  };

  const generateActualPDF = () => {
    const { jsPDF } = (window as any).jspdf;
    const doc = new jsPDF();
    
    doc.setFontSize(18);
    doc.text(`Monster-Turnier Ergebnisse - Runde ${round - 1}`, 14, 22);
    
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

    (doc as any).autoTable({
        startY: 30,
        head: [['#', 'Spieler', 'Sp', 'Ø Pkt', 'S', 'U', 'N', 'Tore', 'Team-T', 'Pkt']],
        body: tableData,
        theme: 'striped',
        headStyles: { fillColor: [79, 70, 229] }
    });

    doc.save(`monster_turnier_r${round - 1}.pdf`);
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
      <div className="z-10 bg-white/95 backdrop-blur-md border border-slate-150 rounded-2xl px-6 py-4 flex flex-col sm:flex-row gap-4 items-center justify-between mb-8 shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl flex items-center justify-center overflow-hidden ring-1 ring-slate-100 bg-white shadow-inner">
            <img 
              src="https://i.postimg.cc/d1T5Fsct/Gemini-Generated-Image-a99ojua99ojua99o.png" 
              alt="Changing-Teams Logo" 
              className="w-full h-full object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-900 tracking-tight">Changing-Teams</h1>
            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wide">Status: {view === 'active' ? `Runde ${round} läuft` : `Vorbereitung Runde ${round}`}</p>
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
              <div className="bg-white rounded-2xl p-6 border border-slate-150 shadow-sm overflow-hidden relative">
                <div className="absolute top-0 left-0 w-1.5 h-full bg-emerald-500" />
                <h2 className="text-md font-bold flex items-center gap-2 mb-4 text-slate-900 uppercase tracking-tight">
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
                      className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white py-2 rounded-2xl text-xs font-bold transition-all flex items-center justify-center gap-2 shadow-md shadow-emerald-600/10 cursor-pointer"
                    >
                      Hinzufügen
                    </button>
                    <button 
                      type="button"
                      onClick={addSVMU14}
                      className="px-4 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 py-2 rounded-2xl text-xs font-bold transition-all cursor-pointer"
                    >
                      SVM U14
                    </button>
                    <button 
                      type="button"
                      onClick={loadCustomTemplate}
                      className="px-4 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-705 py-2 rounded-2xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer"
                      title="Eigene Vorlage laden"
                    >
                      Eigene
                    </button>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-2xl p-6 border border-slate-150 shadow-sm max-h-[500px] flex flex-col">
                <h2 className="text-md font-bold flex items-center justify-between gap-2 mb-4 text-slate-900 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2 uppercase tracking-tight">
                    <Users className="w-5 h-5 text-emerald-605" />
                    Spieler ({players.length})
                  </div>
                  <div className="flex items-center gap-3">
                    {players.length > 0 && (
                        <button 
                          type="button"
                          onClick={saveCustomTemplate} 
                          className="text-[10px] font-bold text-emerald-650 hover:text-emerald-700 uppercase tracking-widest cursor-pointer"
                        >
                          Vorlage speichern
                        </button>
                    )}
                    {players.length > 0 && (
                        <button 
                          type="button"
                          onClick={clearAllPlayers} 
                          className={`text-[10px] font-bold uppercase tracking-widest transition-all cursor-pointer ${showClearConfirm ? 'text-amber-600 animate-pulse' : 'text-rose-500 hover:text-rose-600'}`}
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
                          className={`w-8 h-8 flex items-center justify-center rounded-xl border transition-all cursor-pointer ${p.isGK ? 'bg-amber-50 border-amber-300 text-amber-800' : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-500'}`}
                          title="Torwart wechseln"
                        >
                          <Hand className="w-3.5 h-3.5" />
                        </button>
                        <button 
                          type="button"
                          onClick={() => removePlayer(p.id)}
                          className="w-8 h-8 flex items-center justify-center rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-250 hover:text-rose-650 transition-all cursor-pointer text-slate-400"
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
              <div className="bg-white rounded-2xl p-6 border border-slate-150 shadow-sm relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 blur-3xl rounded-full -mr-16 -mt-16" />
                <h3 className="text-md font-bold flex items-center gap-2 mb-6 text-slate-900 uppercase tracking-tight">
                  <Settings className="w-5 h-5 text-emerald-600" />
                  Turnier-Konfiguration
                </h3>
                
                <div className="space-y-6">
                  {/* Field Count */}
                  <div>
                    <label className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase mb-3">
                      Anzahl Spielfelder
                      <span className="text-emerald-600 font-mono text-lg font-black">{settings.fieldCount}</span>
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
                          <span className="text-[10px] font-mono font-bold text-slate-500 uppercase">Feld {field.id}</span>
                          <button 
                            type="button"
                            onClick={() => toggleFieldGKMode(field.id)}
                            className={`text-[10px] px-2.5 py-1 rounded-xl bg-white border transition-all border-slate-200 font-extrabold flex items-center gap-1 cursor-pointer ${field.gkMode > 0 ? 'text-amber-800 bg-amber-50 border-amber-300' : 'text-slate-500'}`}
                          >
                            <Hand className="w-3 h-3" />
                            {field.gkMode === 0 ? "Kein TW" : field.gkMode === 1 ? "1 TW (ges.)" : "2 TW (ges.)"}
                          </button>
                        </div>
                        <div className="space-y-2">
                           <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                             Feldspieler/Team: <span className="font-mono text-slate-800 font-black">{field.playersPerTeam}vs{field.playersPerTeam}</span>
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

                  <hr className="border-slate-145" />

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
                          className={`px-3 py-1 text-[10px] rounded-lg font-black uppercase transition-all cursor-pointer ${settings.leftoverMode === 'pause' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
                        >
                          Pausieren
                        </button>
                        <button 
                          type="button"
                          onClick={() => setSettings(prev => ({ ...prev, leftoverMode: 'uneven' }))}
                          className={`px-3 py-1 text-[10px] rounded-lg font-black uppercase transition-all cursor-pointer ${settings.leftoverMode === 'uneven' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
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
                    className="w-full group bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 text-white py-4 rounded-2xl font-black shadow-md shadow-emerald-600/10 transition-all flex items-center justify-center gap-3 overflow-hidden cursor-pointer"
                  >
                    <Play className="w-5 h-5 fill-white group-hover:scale-110 transition-transform" />
                    {round === 1 ? 'Turnier Starten' : 'Nächste Runde mischen'}
                  </button>
                </div>
              </div>

              {/* Tournament Reset Options Card */}
              <div className="bg-white rounded-2xl p-6 border border-slate-150 shadow-sm relative overflow-hidden">
                <div className="absolute top-0 left-0 w-1.5 h-full bg-rose-500" />
                <h3 className="text-md font-bold flex items-center gap-2 mb-3 text-slate-900 uppercase tracking-tight">
                  <RotateCcw className="w-5 h-5 text-rose-500 animate-spin-slow" />
                  Turnier & Tabelle zurücksetzen
                </h3>
                <p className="text-xs text-slate-500 mb-6 leading-relaxed font-medium">
                  Hier kannst du den Spielstand zurücksetzen. Wähle, ob du nur die Tabelle/Statistik löschen und die Spieler behalten oder alles komplett zurücksetzen möchtest.
                </p>
                
                <div className="flex flex-col gap-3">
                  <button 
                    type="button"
                    id="btn-reset-stats"
                    onClick={resetTournamentStatsOnly}
                    className={`w-full py-3 rounded-2xl text-xs font-bold transition-all border cursor-pointer outline-none flex items-center justify-center gap-2 ${
                      showResetStatsConfirm 
                        ? 'bg-amber-500 text-white border-amber-550 shadow-md shadow-amber-500/15 animate-pulse' 
                        : 'bg-emerald-50/50 hover:bg-emerald-50 text-emerald-700 border-emerald-100 hover:border-emerald-250'
                    }`}
                  >
                    <RotateCcw className="w-4 h-4" />
                    {showResetStatsConfirm ? 'Wirklich alle Statistiken auf 0 setzen?' : 'Tabelle & Statistik auf 0 (Spieler behalten)'}
                  </button>
                  
                  <button 
                    type="button"
                    id="btn-reset-full"
                    onClick={resetTournamentFull}
                    className={`w-full py-3 rounded-2xl text-xs font-bold transition-all border cursor-pointer outline-none flex items-center justify-center gap-2 ${
                      showResetFullConfirm 
                        ? 'bg-rose-650 text-white border-rose-700 shadow-md shadow-rose-650/15 animate-pulse' 
                        : 'bg-rose-50/55 hover:bg-rose-50 text-rose-600 border-rose-100 hover:border-rose-250'
                    }`}
                  >
                    <Trash2 className="w-4 h-4" />
                    {showResetFullConfirm ? 'Wirklich ALLES löschen und zurücksetzen?' : 'Alles zurücksetzen (Spielerliste leeren)'}
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* --- Active View --- */}
        {view === 'active' && (
          <div className="space-y-6 animate-in slide-in-from-bottom-5 duration-500">
            {/* Timer card */}
            <div className="bg-white border border-slate-150 rounded-2xl p-6 shadow-sm flex flex-col md:flex-row items-center gap-8 justify-between">
              <div className="flex items-center gap-6">
                 <div className="text-5xl font-black font-mono tracking-wider tabular-nums text-slate-900">
                   {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}
                 </div>
                 <div className="flex items-center gap-2">
                   <button 
                     type="button"
                     onClick={handleStartTimer} 
                     className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all cursor-pointer ${isActive ? 'bg-amber-550 hover:bg-amber-500' : 'bg-emerald-600 hover:bg-emerald-500'} shadow-sm text-white`}
                   >
                     {isActive ? <Pause className="w-5 h-5 text-white fill-white" /> : <Play className="w-5 h-5 text-white fill-white ml-0.5" />}
                   </button>
                   <button 
                     type="button"
                     onClick={handleResetTimer} 
                     className="w-12 h-12 bg-slate-50 hover:bg-slate-100 rounded-2xl flex items-center justify-center transition-all border border-slate-200 text-slate-500 cursor-pointer"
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
                    className={`px-3 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer ${customTime === m ? 'bg-emerald-605 border-emerald-500 text-white' : 'bg-slate-50 border-slate-200 text-slate-500 hover:border-slate-350'}`}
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
                  <span className="text-[9px] text-slate-400 font-extrabold uppercase ml-1">Min</span>
                </div>
              </div>
            </div>

            {/* Match Grid */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              {activeMatches.map((match, idx) => (
                <div key={match.id} className="bg-white rounded-2xl border border-slate-150 shadow-sm overflow-hidden flex flex-col animate-in fade-in duration-350">
                  <div className="bg-slate-50/50 px-6 py-3.5 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Spielfeld {match.fieldId}</span>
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
                                 className={`px-2.5 py-1 rounded-xl text-[10px] font-bold border flex items-center gap-1 cursor-grab active:cursor-grabbing transition-all hover:bg-slate-50 ${match.gksA.includes(pid) ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-slate-50/50 border-slate-200 text-slate-700'}`}
                               >
                                 {match.gksA.includes(pid) && <Hand className="w-3.5 h-3.5" />}
                                 {p?.name}
                               </div>
                             );
                           })}
                        </div>
                        {(!settings.trackIndividualGoals) && (
                          <div className="flex items-center gap-2">
                             <button type="button" onClick={() => updateMatchScore(match.id, 'A', -1)} className="w-8 h-8 rounded-lg bg-slate-50 hover:bg-slate-100 flex items-center justify-center border border-slate-205 cursor-pointer text-slate-500"><Minus className="w-4 h-4" /></button>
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
                                  <span className="font-mono font-black w-4 text-center text-[11px] text-slate-800">{match.playerGoals[pid] || 0}</span>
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
                       <span className="text-[10px] uppercase font-black text-slate-400 my-2 tracking-widest">VS</span>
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
                                 className={`px-2.5 py-1 rounded-xl text-[10px] font-bold border flex items-center gap-1 cursor-grab active:cursor-grabbing transition-all hover:bg-slate-50 ${match.gksB.includes(pid) ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-slate-50/50 border-slate-200 text-slate-700'}`}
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
                             <button type="button" onClick={() => updateMatchScore(match.id, 'B', -1)} className="w-8 h-8 rounded-lg bg-slate-50 hover:bg-slate-100 flex items-center justify-center border border-slate-205 cursor-pointer text-slate-500"><Minus className="w-4 h-4" /></button>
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
                                  <span className="font-mono font-black w-4 text-center text-[11px] text-slate-800">{match.playerGoals[pid] || 0}</span>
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
                        <span className="text-[10px] font-bold text-slate-400 uppercase">Team A</span>
                        <span className="text-xl font-bold text-slate-800">{match.scoreA}</span>
                      </div>
                      <div className="flex flex-col items-end">
                        <span className="text-[10px] font-bold text-slate-400 uppercase">Team B</span>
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
                className="text-[10px] uppercase tracking-widest text-slate-400 hover:text-slate-650 font-black cursor-pointer px-4 py-2"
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
                  <div className="bg-slate-50 border border-slate-205 p-6 rounded-2xl grid grid-cols-2 md:grid-cols-4 gap-4 mb-3">
                    <div>
                      <label className="block text-[9px] font-black text-slate-400 uppercase mb-2">Sieg</label>
                      <input type="number" value={settings.winPoints} onChange={(e) => setSettings({...settings, winPoints: parseInt(e.target.value)})} className="bg-white w-full rounded-xl p-2 text-xs font-bold text-slate-800 outline-none border border-slate-200" />
                    </div>
                    <div>
                      <label className="block text-[9px] font-black text-slate-400 uppercase mb-2">Unentschieden</label>
                      <input type="number" value={settings.drawPoints} onChange={(e) => setSettings({...settings, drawPoints: parseInt(e.target.value)})} className="bg-white w-full rounded-xl p-2 text-xs font-bold text-slate-800 outline-none border border-slate-200" />
                    </div>
                    <div>
                      <label className="block text-[9px] font-black text-slate-400 uppercase mb-2">Team-Tor</label>
                      <input type="number" value={settings.teamGoalPoints} onChange={(e) => setSettings({...settings, teamGoalPoints: parseInt(e.target.value)})} className="bg-white w-full rounded-xl p-2 text-xs font-bold text-slate-800 outline-none border border-slate-200" />
                    </div>
                    <div>
                      <label className="block text-[9px] font-black text-slate-400 uppercase mb-2">Eigenes Tor</label>
                      <input type="number" value={settings.indGoalPoints} onChange={(e) => setSettings({...settings, indGoalPoints: parseInt(e.target.value)})} className="bg-white w-full rounded-xl p-2 text-xs font-bold text-slate-800 outline-none border border-slate-200" />
                    </div>
                    <div className="flex items-end">
                      <button 
                        type="button"
                        onClick={resetTournament}
                        className={`w-full border py-2.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${showResetConfirm ? 'bg-amber-100 text-amber-850 border-amber-300 animate-pulse' : 'bg-rose-50 hover:bg-rose-100 text-rose-600 border-rose-200'}`}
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
                className={`bg-slate-50 border rounded-2xl p-6 transition-all ${draggedPlayerId ? 'border-emerald-400 bg-emerald-50/45' : 'border-slate-150'}`}
              >
                 <h3 className="text-[10px] font-black uppercase text-slate-500 flex items-center gap-2 mb-4 tracking-wider">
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
                            className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 shadow-sm flex items-center gap-2 cursor-grab active:cursor-grabbing hover:bg-slate-55 transition-all"
                          >
                             {p?.isGK && <Hand className="w-3.5 h-3.5 text-amber-500 hover:text-amber-600" />}
                             {p?.name}
                             <span className="text-[9px] text-slate-400 font-extrabold ml-1 uppercase">Pausiert: #{p?.pauseCount}</span>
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
                 className="bg-emerald-600 hover:bg-emerald-505 text-white px-12 py-3.5 rounded-2xl font-black uppercase tracking-wider text-xs shadow-md shadow-emerald-600/10 transition-all flex items-center gap-2 cursor-pointer"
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
                     className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${filter === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                   >
                     Alle
                   </button>
                   <button 
                     type="button"
                     onClick={() => setFilter('fp')} 
                     className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${filter === 'fp' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                   >
                     Feldspieler
                   </button>
                   <button 
                     type="button"
                     onClick={() => setFilter('gk')} 
                     className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${filter === 'gk' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                   >
                     Torhüter
                   </button>
                </div>
                
                <div className="flex flex-wrap items-center gap-2">
                  {isFair && (
                    <div className="px-3.5 py-2 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider shadow-sm">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      Fairness-Champion
                    </div>
                  )}
                  <button 
                    type="button"
                    onClick={() => setView('setup')}
                    className="px-4 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 text-xs font-bold transition-all shadow-md shadow-emerald-600/10 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Nächste Runde mischen
                  </button>
                  <button 
                   type="button"
                   onClick={exportPDF}
                   className="px-4 py-2 rounded-2xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 flex items-center gap-1.5 text-xs font-bold transition-all cursor-pointer shadow-sm"
                  >
                    <FileText className="w-4 h-4 text-emerald-600" />
                    PDF Export
                  </button>
                </div>
             </div>

             <div className="bg-white rounded-2xl border border-slate-150 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50/50 text-[10px] font-black uppercase tracking-[0.15em] text-slate-500 border-b border-slate-100">
                        <th className="px-6 py-4">Rang</th>
                        <th className="px-6 py-4">Spieler</th>
                        <th className="px-6 py-4 text-center">Sp</th>
                        <th className="px-6 py-4 text-center">Ø Pkt</th>
                        <th className="px-6 py-4 text-center">History (Feld)</th>
                        <th className="px-6 py-4 text-center">S</th>
                        <th className="px-6 py-4 text-center">U</th>
                        <th className="px-6 py-4 text-center">N</th>
                        <th className="px-6 py-4 text-center text-teal-650">Tore</th>
                        <th className="px-6 py-4 text-center text-slate-400">Team-T</th>
                        <th className="px-6 py-4 text-right pr-10 text-emerald-650 font-bold">Gesamt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100/80">
                      {sortedPlayers.map((p, idx) => (
                        <tr key={p.id} className="hover:bg-slate-50/40 transition-all group">
                          <td className="px-6 py-4">
                            <div className={`w-7 h-7 rounded-xl flex items-center justify-center font-black text-xs ${idx === 0 ? 'bg-amber-100 text-amber-850 ring-1 ring-amber-200' : idx === 1 ? 'bg-slate-100 text-slate-800' : idx === 2 ? 'bg-orange-100 text-orange-850' : 'bg-slate-50 text-slate-400'}`}>
                              {idx + 1}
                            </div>
                          </td>
                          <td className="px-6 py-4 font-bold text-slate-800">
                             <div className="flex items-center gap-2">
                               {p.name}
                               {p.isGK && <Hand className="w-3.5 h-3.5 text-amber-500 fill-amber-500/10" />}
                             </div>
                          </td>
                          <td className="px-6 py-4 text-center font-mono text-xs text-slate-600">{p.gamesPlayed}</td>
                          <td className="px-6 py-4 text-center font-mono text-xs font-black text-emerald-600">
                            {(p.points / Math.max(1, p.gamesPlayed)).toFixed(1)}
                          </td>
                          <td className="px-6 py-4 text-center font-mono text-xs text-slate-400">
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
                          <td className="px-6 py-4 text-center font-mono text-emerald-650 text-xs font-bold">{p.wins}</td>
                          <td className="px-6 py-4 text-center font-mono text-slate-400 text-xs font-bold">{p.draws}</td>
                          <td className="px-6 py-4 text-center font-mono text-rose-500 text-xs font-bold">{p.losses}</td>
                          <td className="px-6 py-4 text-center font-mono text-teal-650 text-xs font-extrabold">{p.individualGoals}</td>
                          <td className="px-6 py-4 text-center font-mono text-slate-400 text-xs">{p.goals}</td>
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
