import React, { useEffect, useState } from 'react';
import { getExercisesAsync, subscribeToSessions } from '@/lib/db';
import { Exercise, TrainingSession } from '@/types';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ChevronDown, ChevronRight, Eye } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { ExercisePreviewDialog } from './ExercisePreviewDialog';

export function HiddenStatsTable({ isOpen, onClose }: { isOpen: boolean, onClose: () => void }) {
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [expandedGoals, setExpandedGoals] = useState<Record<string, boolean>>({});
  const [selectedEx, setSelectedEx] = useState<Exercise | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    const loadData = async () => {
      const ex = await getExercisesAsync();
      setExercises(ex);
    };
    loadData();

    const unsubscribe = subscribeToSessions((data) => {
      setSessions(data);
    });

    return () => unsubscribe();
  }, [isOpen]);

  const toggleGoal = (team: string, goal: string) => {
    const key = `${team}-${goal}`;
    setExpandedGoals(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const handleExClick = (exId: string) => {
    const exercise = exercises.find(e => e.id === exId);
    if (exercise) {
      setSelectedEx(exercise);
      setIsPreviewOpen(true);
    }
  };

  // Calculate stats
  // Team -> Goal -> { count, exercises: { exId -> { name, count } } }
  const stats: Record<string, Record<string, { count: number, exercises: Record<string, { name: string, count: number }> }>> = {};

  sessions.forEach(session => {
    const team = session.team || 'Ohne Mannschaft';
    if (!stats[team]) {
      stats[team] = {};
    }

    (session.exerciseIds || []).forEach(item => {
      const ids = Array.isArray(item) ? item : [item];
      
      ids.forEach(exId => {
        if (!exId) return;
        const exercise = exercises.find(e => e.id === exId);
        if (!exercise) return; // Skip free text exercises

        const exName = exercise.name;
        const exGoal = Array.isArray(exercise.goal) 
          ? (exercise.goal.length > 0 ? exercise.goal.join(", ") : 'Kein Ziel')
          : (exercise.goal || 'Kein Ziel');
        
        if (!stats[team][exGoal]) {
          stats[team][exGoal] = { count: 0, exercises: {} };
        }
        stats[team][exGoal].count++;

        if (!stats[team][exGoal].exercises[exId]) {
          stats[team][exGoal].exercises[exId] = { name: exName, count: 0 };
        }
        stats[team][exGoal].exercises[exId].count++;
      });
    });
  });

  const teams = Object.keys(stats).sort();

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Übungsstatistik nach Mannschaft</DialogTitle>
        </DialogHeader>
        <div className="space-y-8">
          {teams.length === 0 ? (
            <p className="text-slate-500 text-center py-8">Keine Daten vorhanden.</p>
          ) : (
            teams.map(team => (
              <div key={team} className="bg-slate-50/50 rounded-xl p-4 border border-slate-100">
                <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <span className="bg-indigo-600 w-2 h-6 rounded-full"></span>
                  {team}
                </h3>
                <div className="space-y-2">
                  {Object.entries(stats[team])
                    .sort((a, b) => b[1].count - a[1].count)
                    .map(([goal, goalData]) => {
                      const isExpanded = expandedGoals[`${team}-${goal}`];
                      return (
                        <div key={goal} className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
                          <button
                            onClick={() => toggleGoal(team, goal)}
                            className="w-full flex items-center justify-between p-3 hover:bg-slate-50 transition-colors text-left"
                          >
                            <div className="flex items-center gap-3">
                              {isExpanded ? <ChevronDown className="text-indigo-600" size={18} /> : <ChevronRight className="text-slate-400" size={18} />}
                              <span className="font-semibold text-slate-700">{goal}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-slate-500 uppercase font-bold tracking-wider">Häufigkeit:</span>
                              <span className="bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full text-sm font-bold min-w-[2rem] text-center">
                                {goalData.count}
                              </span>
                            </div>
                          </button>
                          
                          <AnimatePresence>
                            {isExpanded && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.2 }}
                                className="overflow-hidden"
                              >
                                <div className="p-3 pt-0 border-t border-slate-100 bg-slate-50/30">
                                  <Table>
                                    <TableHeader>
                                      <TableRow className="border-none hover:bg-transparent">
                                        <TableHead className="h-8 text-[10px] uppercase font-bold text-slate-400">Übung</TableHead>
                                        <TableHead className="h-8 text-[10px] uppercase font-bold text-slate-400 text-right">Anzahl</TableHead>
                                      </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                      {Object.entries(goalData.exercises)
                                        .sort((a, b) => b[1].count - a[1].count)
                                        .map(([exId, ex], exIdx) => (
                                          <TableRow 
                                            key={exIdx} 
                                            className="hover:bg-indigo-50/50 border-slate-100 cursor-pointer group"
                                            onClick={() => handleExClick(exId)}
                                          >
                                            <TableCell className="py-2 text-sm font-medium text-slate-600">
                                              <div className="flex items-center gap-2">
                                                <span>{ex.name}</span>
                                                <Eye className="w-3.5 h-3.5 text-indigo-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                                              </div>
                                            </TableCell>
                                            <TableCell className="py-2 text-sm text-right font-mono text-slate-500">{ex.count}</TableCell>
                                          </TableRow>
                                        ))}
                                    </TableBody>
                                  </Table>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      );
                    })}
                </div>
              </div>
            ))
          )}
        </div>
      </DialogContent>
      <ExercisePreviewDialog 
        exercise={selectedEx} 
        isOpen={isPreviewOpen} 
        onClose={() => setIsPreviewOpen(false)} 
      />
    </Dialog>
  );
}
