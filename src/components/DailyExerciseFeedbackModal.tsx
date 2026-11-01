import React, { useState, useEffect, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "./AuthProvider";
import { Exercise, TrainingSession, ExerciseRating } from "@/types";
import { subscribeToSessions, subscribeToExercises, addExerciseRatingAsync } from "@/lib/db";
import { Star, MessageSquare, Sparkles, CheckCircle2, Dumbbell, Calendar, Users, X, Send, ArrowRight } from "lucide-react";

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
      <DialogContent showCloseButton={false} className="max-w-lg p-0 overflow-hidden rounded-3xl border-none shadow-2xl bg-white">
        {/* Header Banner */}
        <div className="bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 text-white p-6 relative">
          <button
            onClick={handleDismissToday}
            className="absolute top-4 right-4 p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer"
            title="Schließen"
          >
            <X size={18} />
          </button>

          <div className="flex items-center gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/20 text-emerald-50 backdrop-blur-xs">
              <Sparkles size={12} className="text-yellow-300" />
              Tägliches Trainer-Feedback
            </span>
          </div>

          <DialogTitle className="text-xl font-black tracking-tight text-white">
            Wie lief das Training mit deinem Team?
          </DialogTitle>
          <DialogDescription className="text-xs text-emerald-100/90 mt-1 leading-relaxed">
            Bewerte kurz eine deiner genutzten Übungen aus dem Training, um die Trainingsqualität im Verein kontinuierlich zu steigern.
          </DialogDescription>

          {/* Context pill: Date & Team */}
          {targetSession && (
            <div className="mt-3.5 flex items-center gap-2 text-xs font-semibold text-emerald-50 bg-black/15 border border-white/10 px-3 py-1.5 rounded-xl w-fit">
              <Calendar size={14} className="opacity-80" />
              <span>{sessionDateFormatted}</span>
              {targetSession.team && (
                <>
                  <span className="opacity-40">•</span>
                  <Users size={14} className="opacity-80" />
                  <span>{targetSession.team}</span>
                </>
              )}
            </div>
          )}
        </div>

        {submitted ? (
          /* Success State */
          <div className="p-8 text-center space-y-4">
            <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto animate-bounce">
              <CheckCircle2 size={36} />
            </div>
            <div>
              <h3 className="text-xl font-black text-slate-900">Vielen Dank für dein Feedback!</h3>
              <p className="text-xs text-slate-500 mt-1.5 max-w-sm mx-auto">
                Deine Bewertung zu <strong className="text-slate-800 font-bold">„{selectedExercise.name}“</strong> wurde erfolgreich gespeichert und hilft dir und deinen Trainerkollegen.
              </p>
            </div>
            <div className="pt-2">
              <Button
                onClick={() => setIsOpen(false)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl px-6"
              >
                Fertig
              </Button>
            </div>
          </div>
        ) : (
          /* Rating Form */
          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            {/* Multiple Exercise Selector if session has more than 1 */}
            {sessionExercises.length > 1 && (
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Übung aus dieser Einheit auswählen:
                </label>
                <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                  {sessionExercises.map(ex => {
                    const isSelected = ex.id === selectedExerciseId;
                    const alreadyRated = ex.ratings?.some(r => r.userId === user?.uid);
                    return (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => setSelectedExerciseId(ex.id)}
                        className={`text-xs px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-all border shrink-0 cursor-pointer ${
                          isSelected
                            ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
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

            {/* Exercise Preview Card */}
            <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-slate-50 border border-slate-100">
              <div className="w-16 h-16 rounded-xl bg-white border border-slate-200 overflow-hidden flex items-center justify-center shrink-0 shadow-xs">
                {selectedExercise.image || selectedExercise.imageCropped ? (
                  <img
                    src={selectedExercise.imageCropped || selectedExercise.image}
                    alt={selectedExercise.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Dumbbell className="w-7 h-7 text-emerald-600/60" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="font-extrabold text-slate-900 text-sm truncate">
                  {selectedExercise.name}
                </h4>
                <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                  {selectedExercise.phase && (
                    <Badge variant="outline" className="text-[10px] py-0 px-2 font-bold bg-white text-emerald-700 border-emerald-200">
                      {selectedExercise.phase}
                    </Badge>
                  )}
                  {selectedExercise.type && (
                    <span className="text-[11px] text-slate-500 font-medium">
                      {selectedExercise.type}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Star Rating Section */}
            <div className="space-y-2 text-center bg-emerald-50/40 p-4 rounded-2xl border border-emerald-100/60">
              <div className="flex items-center justify-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => {
                  const activeStar = (hoveredRating !== null ? hoveredRating : rating) >= star;
                  return (
                    <button
                      key={star}
                      type="button"
                      onMouseEnter={() => setHoveredRating(star)}
                      onMouseLeave={() => setHoveredRating(null)}
                      onClick={() => setRating(star)}
                      className="p-1 hover:scale-125 transition-transform duration-150 cursor-pointer focus:outline-none"
                    >
                      <Star
                        size={28}
                        className={`${
                          activeStar
                            ? "text-amber-400 fill-amber-400 drop-shadow-xs"
                            : "text-slate-300"
                        } transition-colors`}
                      />
                    </button>
                  );
                })}
              </div>
              <p className="text-xs font-bold text-emerald-800">
                {RATING_LABELS[hoveredRating !== null ? hoveredRating : rating]}
              </p>
            </div>

            {/* Comment Area */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                <span>Dein Kommentar / Praxistipp</span>
                <span className="text-[11px] text-slate-400 font-normal">Optional</span>
              </label>
              <Textarea
                placeholder="Wie haben die Spieler reagiert? Gab es Anpassungen bei Regeln, Spielfeldgröße oder Spielerzahl?"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                className="resize-none h-20 text-xs rounded-xl border-slate-200 focus-visible:ring-emerald-500"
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
                      className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg border transition-all cursor-pointer ${
                        isSelected
                          ? "bg-emerald-100 border-emerald-300 text-emerald-800"
                          : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Footer Buttons */}
            <DialogFooter className="pt-2 flex flex-col sm:flex-row gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={handleDismissToday}
                disabled={isSubmitting}
                className="w-full sm:w-auto text-slate-400 hover:text-slate-600 text-xs font-semibold rounded-xl order-2 sm:order-1 cursor-pointer"
              >
                Heute nicht / Später
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full sm:flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 order-1 sm:order-2 cursor-pointer h-10"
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
