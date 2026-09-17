import React from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { TrainingSession, Exercise, PeriodizationPlan } from "@/types";
import { SharedSessionView } from "./SharedSessionView";
import { X } from "lucide-react";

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
  exercises,
  plans,
}: SessionDetailModalProps) {
  if (!session) return null;

  const showModal = isOpen !== undefined ? isOpen : Boolean(session);

  return (
    <Dialog open={showModal} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="w-full max-w-full sm:max-w-5xl h-[100dvh] sm:h-[94vh] max-h-[100dvh] sm:max-h-[94vh] rounded-none sm:rounded-2xl p-0 overflow-y-auto bg-emerald-50/30 border-none shadow-2xl outline-none gap-0"
      >
        <div className="relative w-full min-h-full">
          {/* Subtle floating close button in top-right for quick dismissal on both mobile and desktop */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            title="Schließen"
            className="fixed top-3 right-3 sm:top-4 sm:right-4 z-50 p-2 sm:p-2.5 rounded-full bg-white/90 hover:bg-white text-slate-700 shadow-md border border-slate-200/80 transition-all cursor-pointer backdrop-blur-xs hover:scale-105 active:scale-95 print:hidden"
          >
            <X className="w-5 h-5 text-slate-600" />
          </button>

          <SharedSessionView
            sessionData={session}
            sessionId={session.id}
            initialExercises={exercises}
            plans={plans}
            onClose={onClose}
            onEditSession={onEditSession}
            onDeleteSession={onDeleteSession}
            isModal={true}
            showQuestionsTab={true}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
