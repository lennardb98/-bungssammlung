import React, { useEffect, useState } from 'react';
import { getExercisesAsync, subscribeToSessions } from '@/lib/db';
import { Exercise, TrainingSession } from '@/types';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export function HiddenStatsTable({ isOpen, onClose }: { isOpen: boolean, onClose: () => void }) {
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);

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

  // Calculate stats
  // Team -> Exercise ID -> { name, goal, count }
  const stats: Record<string, Record<string, { name: string, goal: string, count: number }>> = {};

  sessions.forEach(session => {
    const team = session.team || 'Ohne Mannschaft';
    if (!stats[team]) {
      stats[team] = {};
    }

    (session.exerciseIds || []).forEach(item => {
      const ids = Array.isArray(item) ? item : [item];
      
      ids.forEach(exId => {
        if (!exId) return; // Skip empty slots in splits
        const exercise = exercises.find(e => e.id === exId);
        const exName = exercise ? exercise.name : 'Unbekannte Übung';
        const exGoal = exercise?.goal || '-';
        
        if (!stats[team][exId]) {
          stats[team][exId] = { name: exName, goal: exGoal, count: 0 };
        }
        stats[team][exId].count++;
      });
    });
  });

  const teams = Object.keys(stats).sort();

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Übungsstatistik nach Mannschaft</DialogTitle>
        </DialogHeader>
        <div className="space-y-8">
          {teams.length === 0 ? (
            <p className="text-slate-500 text-center py-8">Keine Daten vorhanden.</p>
          ) : (
            teams.map(team => (
              <div key={team}>
                <h3 className="text-lg font-bold text-slate-800 mb-4">{team}</h3>
                <div className="border rounded-md">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Übung</TableHead>
                        <TableHead>Trainingsziel</TableHead>
                        <TableHead className="text-right">Häufigkeit</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {Object.values(stats[team])
                        .sort((a, b) => b.count - a.count) // Sort by count descending
                        .map((stat, idx) => (
                        <TableRow key={idx}>
                          <TableCell className="font-medium">{stat.name}</TableCell>
                          <TableCell className="text-slate-600">{stat.goal}</TableCell>
                          <TableCell className="text-right">{stat.count}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
