import React, { useState } from "react";
import { Star, Trash2, MessageSquare, Plus, Send, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "./AuthProvider";
import { Exercise, ExerciseRating } from "@/types";
import { addExerciseRatingAsync, deleteExerciseRatingAsync } from "@/lib/db";
import { HoldToDeleteButton } from "@/components/ui/hold-to-delete-button";

interface ExerciseRatingsProps {
  exercise: Exercise;
}

export function ExerciseRatings({ exercise }: ExerciseRatingsProps) {
  const { user, profile, isSuperuser, isAdmin, isCheftrainer } = useAuth();
  const [hoveredStar, setHoveredStar] = useState<number | null>(null);
  const [selectedRating, setSelectedRating] = useState<number>(5);
  const [commentText, setCommentText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const ratings = exercise.ratings || [];
  const averageRating = ratings.length > 0 
    ? (ratings.reduce((acc, r) => acc + r.rating, 0) / ratings.length).toFixed(1) 
    : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setIsSubmitting(true);
    try {
      const displayName = profile?.displayName || user.displayName || user.email?.split("@")[0] || "Trainer";
      const ratingObj: ExerciseRating = {
        id: Math.random().toString(36).substring(2, 9),
        userId: user.uid,
        userName: displayName,
        rating: selectedRating,
        text: commentText.trim() || undefined,
        createdAt: Date.now(),
      };

      await addExerciseRatingAsync(exercise.id, ratingObj);
      setCommentText("");
      setSelectedRating(5);
    } catch (err) {
      console.error("Error submitting rating:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (ratingId: string) => {
    try {
      await deleteExerciseRatingAsync(exercise.id, ratingId);
    } catch (err) {
      console.error("Error deleting rating:", err);
    }
  };

  const userHasRated = ratings.some((r) => r.userId === user?.uid);
  const userRatingObj = ratings.find((r) => r.userId === user?.uid);

  return (
    <div className="border-t border-slate-100 pt-6 mt-6 print:hidden">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h3 className="font-extrabold text-slate-900 text-lg flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-emerald-600 animate-pulse" />
            Bewertungen &amp; Feedback
          </h3>
          <p className="text-xs text-slate-500 font-medium">
            Gib Feedback und teile deine Meinung zu dieser Übung mit anderen Trainern.
          </p>
        </div>

        {/* Global Average Info Card */}
        {averageRating && (
          <div className="flex items-center gap-3 bg-slate-50 border border-slate-100 rounded-2xl px-4 py-2.5 max-w-fit">
            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((star) => {
                const filled = star <= Math.round(Number(averageRating));
                return (
                  <Star
                    key={star}
                    size={16}
                    className={`${
                      filled ? "text-yellow-400 fill-yellow-400" : "text-slate-200"
                    }`}
                  />
                );
              })}
            </div>
            <div className="text-xs font-black text-slate-700">
              {averageRating} / 5.0
              <span className="text-slate-400 font-medium ml-1.5">
                ({ratings.length} {ratings.length === 1 ? "Bewertung" : "Bewertungen"})
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Comment Entry / User Status */}
        <div className="lg:col-span-5 bg-slate-50/50 rounded-2xl p-4 border border-slate-100 flex flex-col justify-between h-fit">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1.5">
                {userHasRated ? "Deine Bewertung anpassen" : "Übung bewerten"}
              </label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => {
                  const active = hoveredStar !== null ? star <= hoveredStar : star <= selectedRating;
                  return (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setSelectedRating(star)}
                      onMouseEnter={() => setHoveredStar(star)}
                      onMouseLeave={() => setHoveredStar(null)}
                      className="transition-transform hover:scale-110 active:scale-95 cursor-pointer focus:outline-none"
                    >
                      <Star
                        size={28}
                        className={`${
                          active 
                            ? "text-yellow-400 fill-yellow-400 drop-shadow-sm" 
                            : "text-slate-300 hover:text-yellow-300"
                        } transition-colors duration-150`}
                      />
                    </button>
                  );
                })}
                <span className="text-xs font-bold text-slate-500 ml-2 tabular-nums">
                  ({selectedRating} von 5)
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-400">
                Kommentar (Optional)
              </label>
              <Textarea
                placeholder="Schreibe einen konstruktiven Kommentar zu dieser Übung..."
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                className="min-h-[90px] rounded-xl border-slate-200 focus-visible:ring-emerald-500 text-sm bg-white"
                maxLength={400}
              />
            </div>

            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md transition-all h-10 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {isSubmitting ? (
                "Speichert..."
              ) : (
                <>
                  <Send size={15} />
                  {userHasRated ? "Bewertung aktualisieren" : "Bewertung absenden"}
                </>
              )}
            </Button>
          </form>

          {userHasRated && userRatingObj && (
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-semibold bg-emerald-50/40 p-2.5 rounded-xl border border-emerald-100/60">
              <span className="flex items-center gap-1 text-emerald-800">
                <Sparkles size={12} />
                Du hast diese Übung bereits bewertet!
              </span>
              <HoldToDeleteButton
                type="button"
                onHoldComplete={() => handleDelete(userRatingObj.id)}
                className="text-rose-500 hover:text-rose-600 font-bold hover:underline transition-all cursor-pointer"
              >
                Löschen
              </HoldToDeleteButton>
            </div>
          )}
        </div>

        {/* Feedback List */}
        <div className="lg:col-span-7 space-y-3">
          <label className="block text-xs font-semibold text-slate-400">
            Kommentare &amp; Rezensionen ({ratings.length})
          </label>
          
          {ratings.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 bg-slate-50/20 border border-dashed border-slate-200 rounded-2xl">
              <Star className="w-8 h-8 text-slate-300 stroke-[1.5] mb-2" />
              <p className="text-slate-400 text-xs font-bold">Noch keine Bewertungen vorhanden</p>
              <p className="text-[11px] text-slate-400">Sei der Erste, der diese Übung bewertet!</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
              {[...ratings]
                .sort((a, b) => b.createdAt - a.createdAt)
                .map((r) => {
                  const isOwnComment = r.userId === user?.uid;
                  const canDelete = isOwnComment || isSuperuser || isAdmin;

                  return (
                    <div
                      key={r.id}
                      className="bg-white border border-slate-100 rounded-xl p-3 shadow-sm hover:border-slate-200 transition-all flex justify-between gap-3"
                    >
                      <div className="space-y-1.5 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-800 text-xs shrink-0">
                            {r.userName}
                          </span>
                          <span className="text-[11px] text-slate-400 font-medium tabular-nums">
                            {new Date(r.createdAt).toLocaleDateString("de-DE", {
                              day: "2-digit",
                              month: "2-digit",
                              year: "numeric",
                            })}
                          </span>
                          
                          {/* Stars badge */}
                          <div className="flex items-center gap-0.5 ml-auto">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star
                                key={star}
                                size={11}
                                className={`${
                                  star <= r.rating
                                    ? "text-yellow-400 fill-yellow-400"
                                    : "text-slate-200"
                                }`}
                              />
                            ))}
                          </div>
                        </div>

                        {r.text && (
                          <p className="text-xs text-slate-600 leading-relaxed break-words whitespace-pre-wrap">
                            {r.text}
                          </p>
                        )}
                      </div>

                      {canDelete && (
                        <HoldToDeleteButton
                          onHoldComplete={() => handleDelete(r.id)}
                          className="text-slate-300 hover:text-rose-500 p-1 rounded-lg hover:bg-rose-50 h-fit transition-all cursor-pointer self-start"
                          title="Bewertung löschen"
                        >
                          <Trash2 size={14} />
                        </HoldToDeleteButton>
                      )}
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
