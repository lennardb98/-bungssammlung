import React, { useMemo } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { TrainingSession, Exercise, PeriodizationPlan } from "@/types";
import { SharedSessionView } from "./SharedSessionView";
import { AttendancePanel } from "./AttendancePanel";
import { useAuth } from "./AuthProvider";
import { canOpenTab } from "../lib/plans";

export interface SessionDetailModalProps {
  session: TrainingSession | null;
  isOpen?: boolean;
  onClose: () => void;
  onEditSession?: (session: TrainingSession) => void;
  onDeleteSession?: (sessionId: string) => void;
  exercises?: Exercise[];
  plans?: PeriodizationPlan[];
}

export function SessionDetailModal({
  session,
  isOpen,
  onClose,
  onEditSession,
  onDeleteSession,
  exercises: propExercises,
  plans: _propPlans,
}: SessionDetailModalProps) {
  const { profile } = useAuth();
  const showModal = isOpen !== undefined ? isOpen : Boolean(session);

  // Pre-filter session exercises if passed via props for instant rendering
  const sessionExercises = useMemo(() => {
    if (!session || !propExercises || propExercises.length === 0) return undefined;
    const allEx = propExercises;
    return (session.exerciseIds || []).flatMap(id => {
      if (Array.isArray(id)) {
        return id.map(subId => allEx.find(ex => ex.id === subId)).filter(Boolean);
      }
      return allEx.find(ex => ex.id === id);
    }).filter(Boolean) as Exercise[];
  }, [session, propExercises]);

  if (!session) return null;

  return (
    <Dialog open={showModal} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent 
        showCloseButton={false}
        className="max-w-5xl w-[96vw] max-h-[94vh] p-0 overflow-hidden bg-white rounded-2xl border border-slate-200/80 shadow-xl flex flex-col z-50 focus:outline-none gap-0"
      >
        <DialogTitle className="sr-only">
          {session.title || (session.team ? `${session.team} – Training` : "Trainingseinheit")}
        </DialogTitle>
        <div className="flex-1 overflow-y-auto custom-scrollbar">
          <SharedSessionView
            key={session.id}
            sessionData={{
              ...session,
              exercises: sessionExercises && sessionExercises.length > 0 ? sessionExercises : undefined
            }}
            onClose={onClose}
            onEditSession={onEditSession}
            onDeleteSession={onDeleteSession}
            isModal={true}
            extraPanel={canOpenTab(profile, "kader") ? <AttendancePanel session={session} /> : undefined}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
