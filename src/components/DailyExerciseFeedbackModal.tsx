import React, { useState, useEffect, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "./AuthProvider";
import { Exercise, TrainingSession, ExerciseRating } from "@/types";
import { subscribeToSessions, subscribeToExercises, addExerciseRatingAsync } from "@/lib/db";
import { Star, MessageSquare, CheckCircle2, Dumbbell, X, Send, ArrowRight } from "lucide-react";

const QUICK_TAGS = [
  "🔥 Hohe Intensität",
  "🎯 Guter Lerneffekt",
  "⚽ Viel Spielfreude",
  "📏 Feldgröße angepasst",
  "⏱️ Zeiten optimiert",
  "🔁 Unbedingt wiederholen"
];

const RATING_LABELS: Record<number, string> = {
  1: "Verbesserungsbedarf",
  2: "Ausbaufähig",
  3: "Solide / Wie erwartet",
  4: "Sehr gut gelungen",
  5: "Hervorragend & effektiv!"
};

export function DailyExerciseFeedbackModal() {
  const { user, profile, isStandardAbo } = useAuth();

  const [isOpen, setIsOpen] = useState(false);
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [hasInitialized, setHasInitialized] = useState(false);

  // Target session and exercise
  const [targetSession, setTargetSession] = useState<TrainingSession | null>(null);
  const [sessionExercises, setSessionExercises] = useState<Exercise[]>([]);
  const [selectedExerciseId, setSelectedExerciseId] = useState<string | null>(null);

  // Form state
  const [rating, setRating] = useState<number>(5);
  const [hoveredRating, setHoveredRating] = useState<number | null>(null);
  const [comment, setComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // Date key for today: YYYY-MM-DD
  const todayKey = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, []);

  const storageKey = user ? `cc_daily_exercise_rating_prompt_${user.uid}` : null;

  // 1. Subscribe to sessions and exercises if user is an active trainer
  useEffect(() => {
    if (!user || !profile) return;
    if (isStandardAbo || profile.role === 'neuanmeldung' || user.email === 'gast@coachcanvas.de') {
      return;
    }

    // Check if already prompted today
    if (storageKey && localStorage.getItem(storageKey) === todayKey) {
      return;
    }

    const unsubSessions = subscribeToSessions((data) => {
      setSessions(data);
    });

    const unsubExercises = subscribeToExercises((data) => {
      setExercises(data);
    });

    return () => {
      if (unsubSessions) unsubSessions();
      if (unsubExercises) unsubExercises();
    };
  }, [user, profile, isStandardAbo, storageKey, todayKey]);

  // 2. Identify an unrated exercise from the trainer's team training sessions
  useEffect(() => {
    if (!user || !profile || hasInitialized) return;
    if (isStandardAbo || profile.role === 'neuanmeldung' || user.email === 'gast@coachcanvas.de') return;
    if (!storageKey || localStorage.getItem(storageKey) === todayKey) return;
    if (sessions.length === 0 || exercises.length === 0) return;

    // Get user teams
    const userTeams = new Set([
      profile.team,
      ...(profile.assignedTeams || [])
    ].filter(Boolean).map(t => String(t).trim().toLowerCase()));

    // Filter sessions belonging to this user or their team(s)
    const eligibleSessions = sessions.filter(s => {
      const isCreator = s.createdBy === user.uid;
      const sTeam = (s.team || "").trim().toLowerCase();
      const matchesTeam = sTeam !== "" && userTeams.has(sTeam);
      return (isCreator || matchesTeam) && (s.exerciseIds && s.exerciseIds.length > 0);
    });

    if (eligibleSessions.length === 0) {
      // No training sessions with exercises found; mark today as checked so we don't repeatedly compute
      localStorage.setItem(storageKey, todayKey);
      setHasInitialized(true);
      return;
    }

    // Sort by session date or createdAt descending
    const sorted = [...eligibleSessions].sort((a, b) => {
      const timeA = a.date ? new Date(a.date).getTime() : a.createdAt || 0;
      const timeB = b.date ? new Date(b.date).getTime() : b.createdAt || 0;
      return (isNaN(timeB) ? 0 : timeB) - (isNaN(timeA) ? 0 : timeA);
    });

    // Find the first session that has at least one unrated exercise
    for (const session of sorted) {
      const rawIds: string[] = [];
      (session.exerciseIds || []).forEach(item => {
        if (Array.isArray(item)) rawIds.push(...item);
        else if (typeof item === 'string') rawIds.push(item);
      });

      const matched: Exercise[] = [];
      rawIds.forEach(id => {
        const cleanId = id.split("-split-")[0];
        const ex = exercises.find(e => e.id === id || e.id === cleanId);
        if (ex && !matched.some(m => m.id === ex.id)) {
          matched.push(ex);
        }
      });

      // Filter unrated exercises by this user
      const unrated = matched.filter(ex => !ex.ratings?.some(r => r.userId === user.uid));

      if (unrated.length > 0) {
        setTargetSession(session);
        setSessionExercises(matched);
        setSelectedExerciseId(unrated[0].id);
        setIsOpen(true);
        setHasInitialized(true);
        return;
      }
    }

    // If all exercises in all sessions have already been rated by this user
    localStorage.setItem(storageKey, todayKey);
    setHasInitialized(true);
  }, [user, profile, sessions, exercises, hasInitialized, storageKey, todayKey, isStandardAbo]);

  const selectedExercise = useMemo(() => {
    return exercises.find(e => e.id === selectedExerciseId) || sessionExercises[0] || null;
  }, [selectedExerciseId, exercises, sessionExercises]);

  const handleDismissToday = () => {
    if (storageKey) {
      localStorage.setItem(storageKey, todayKey);
    }
    setIsOpen(false);
  };

  const handleTagClick = (tag: string) => {
    if (comment.includes(tag)) {
      setComment(prev => prev.replace(tag, "").trim());
    } else {
      setComment(prev => (prev ? `${prev} • ${tag}` : tag));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedExerciseId) return;

    setIsSubmitting(true);
    try {
      const displayName = profile?.displayName || user.displayName || user.email?.split("@")[0] || "Trainer";
      const ratingObj: ExerciseRating = {
        id: Math.random().toString(36).substring(2, 9),
        userId: user.uid,
        userName: displayName,
        rating,
        text: comment.trim() || undefined,
        createdAt: Date.now()
      };

      await addExerciseRatingAsync(selectedExerciseId, ratingObj);

      if (storageKey) {
        localStorage.setItem(storageKey, todayKey);
      }

      setSubmitted(true);
      setTimeout(() => {
        setIsOpen(false);
      }, 2000);
    } catch (err) {
      console.error("Error submitting daily exercise rating:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen || !selectedExercise) return null;

  const sessionDateFormatted = targetSession?.date
    ? new Date(targetSession.date.includes("T") ? targetSession.date : `${targetSession.date}T00:00:00`).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })
    : "Letztes Training";

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleDismissToday()}>
      <DialogContent
        showCloseButton={false}
        className="flex flex-col w-[calc(100vw-1.5rem)] sm:w-full max-w-xl max-h-[90dvh] p-0 sm:p-0 overflow-hidden rounded-2xl border border-slate-200/80 shadow-xl bg-white gap-0"
      >
        {/* Fixed Header */}
        <div className="shrink-0 bg-white border-b border-slate-100 px-4 sm:px-6 py-3.5 sm:py-4 relative min-w-0">
          <button
            type="button"
            onClick={handleDismissToday}
            className="absolute top-3.5 right-3.5 p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
            title="Schließen"
            aria-label="Feedback-Fenster schließen"
          >
            <X size={18} />
          </button>

          <div className="pr-9 min-w-0">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 font-medium mb-1 tabular-nums">
              <span className="text-emerald-600 font-semibold">Tägliches Trainer-Feedback</span>
              {targetSession && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{sessionDateFormatted}</span>
                  {targetSession.team && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="truncate max-w-[220px]">{targetSession.team}</span>
                    </>
                  )}
                </>
              )}
            </div>

            <DialogTitle className="text-base font-bold tracking-tight text-slate-900">
              Wie lief das Training mit deinem Team?
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500 mt-1 leading-relaxed">
              Bewerte kurz eine deiner genutzten Übungen aus dem Training, um die Trainingsqualität im Verein kontinuierlich zu steigern.
            </DialogDescription>
          </div>
        </div>

        {submitted ? (
          /* Success State */
          <div className="flex-1 min-h-0 overflow-y-auto p-6 sm:p-8 flex flex-col items-center justify-center text-center space-y-4">
            <div className="w-12 h-12 bg-emerald-50 border border-emerald-200/70 text-emerald-600 rounded-xl flex items-center justify-center mx-auto shrink-0">
              <CheckCircle2 size={24} />
            </div>
            <div className="min-w-0 max-w-sm">
              <h3 className="text-base font-bold tracking-tight text-slate-900">Vielen Dank für dein Feedback</h3>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed break-words">
                Deine Bewertung zu <strong className="text-slate-800 font-semibold">„{selectedExercise.name}“</strong> wurde gespeichert.
              </p>
            </div>
            <div className="pt-1">
              <Button
                type="button"
                onClick={() => setIsOpen(false)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl px-5 h-10 text-xs cursor-pointer"
              >
                Fertig
              </Button>
            </div>
          </div>
        ) : (
          /* Rating Form with fixed footer & scrollable body */
          <form onSubmit={handleSubmit} className="flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden">
            <div className="flex-1 min-h-0 min-w-0 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 space-y-4">
              {/* Multiple Exercise Selector if session has more than 1 */}
              {sessionExercises.length > 1 && (
                <div className="space-y-1.5 min-w-0">
                  <label className="text-xs font-medium text-slate-500 block">
                    Übung aus dieser Einheit auswählen
                  </label>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto min-w-0">
                    {sessionExercises.map(ex => {
                      const isSelected = ex.id === selectedExerciseId;
                      const alreadyRated = ex.ratings?.some(r => r.userId === user?.uid);
                      return (
                        <button
                          key={ex.id}
                          type="button"
                          onClick={() => setSelectedExerciseId(ex.id)}
                          title={ex.name}
                          className={`text-xs px-2.5 py-1.5 rounded-lg font-medium transition-colors border max-w-full truncate cursor-pointer ${
                            isSelected
                              ? "bg-slate-900 text-white border-slate-900"
                              : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                          }`}
                        >
                          {alreadyRated ? "✓ " : ""}{ex.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Exercise Preview Summary (uncropped 16:10 tactical preview) */}
              <div className="flex items-center gap-3 sm:gap-4 pb-4 border-b border-slate-100 min-w-0">
                <div className="w-32 sm:w-40 aspect-[16/10] rounded-xl bg-slate-50 border border-slate-200/80 overflow-hidden flex items-center justify-center shrink-0 p-1">
                  {selectedExercise.image || selectedExercise.imageCropped ? (
                    <img
                      src={selectedExercise.imageCropped || selectedExercise.image}
                      alt={selectedExercise.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain rounded-lg"
                    />
                  ) : (
                    <Dumbbell className="w-6 h-6 text-slate-400" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="font-bold text-slate-900 text-sm leading-snug line-clamp-2 break-words">
                    {selectedExercise.name}
                  </h4>
                  {(selectedExercise.phase || selectedExercise.type) && (
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-1 text-xs text-slate-500">
                      {selectedExercise.phase && <span>{selectedExercise.phase}</span>}
                      {selectedExercise.phase && selectedExercise.type && <span aria-hidden="true">·</span>}
                      {selectedExercise.type && <span>{selectedExercise.type}</span>}
                    </div>
                  )}
                </div>
              </div>

              {/* Star Rating Section */}
              <div className="space-y-1.5 text-center bg-slate-50/70 px-3 py-3 sm:py-3.5 rounded-xl border border-slate-200/70">
                <div className="flex items-center justify-center gap-1.5 sm:gap-2">
                  {[1, 2, 3, 4, 5].map((star) => {
                    const activeStar = (hoveredRating !== null ? hoveredRating : rating) >= star;
                    return (
                      <button
                        key={star}
                        type="button"
                        onMouseEnter={() => setHoveredRating(star)}
                        onMouseLeave={() => setHoveredRating(null)}
                        onClick={() => setRating(star)}
                        aria-label={`${star} von 5 Sternen`}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg hover:scale-110 transition-transform duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                      >
                        <Star
                          size={26}
                          className={`${
                            activeStar
                              ? "text-amber-400 fill-amber-400"
                              : "text-slate-300"
                          } transition-colors`}
                        />
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs font-semibold text-slate-700">
                  {RATING_LABELS[hoveredRating !== null ? hoveredRating : rating]}
                </p>
              </div>

              {/* Comment Area */}
              <div className="space-y-2 min-w-0">
                <label className="text-xs font-semibold text-slate-700 flex items-center justify-between gap-2">
                  <span>Dein Kommentar / Praxistipp</span>
                  <span className="text-[11px] text-slate-400 font-normal shrink-0">Optional</span>
                </label>
                <Textarea
                  placeholder="Wie haben die Spieler reagiert? Gab es Anpassungen bei Regeln, Spielfeldgröße oder Spielerzahl?"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  className="w-full min-w-0 resize-none h-20 text-xs rounded-xl border-slate-200 focus-visible:ring-emerald-500"
                />

                {/* Quick Tags */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {QUICK_TAGS.map((tag) => {
                    const isSelected = comment.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => handleTagClick(tag)}
                        className={`text-[11px] font-medium px-2.5 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                            : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Fixed Footer Buttons */}
            <DialogFooter className="shrink-0 mx-0 mb-0 sm:mx-0 sm:mb-0 px-4 sm:px-6 py-3 bg-slate-50/70 border-t border-slate-100 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={handleDismissToday}
                disabled={isSubmitting}
                className="w-full sm:w-auto text-slate-500 hover:text-slate-800 text-xs font-medium rounded-xl cursor-pointer h-10"
              >
                Heute nicht / Später
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer h-10 px-5"
              >
                {isSubmitting ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <Send size={14} />
                    Bewertung abschicken
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
