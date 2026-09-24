import React, { useState, useEffect } from "react";
import { useAuth } from "./AuthProvider";
import { saveUserProfile, subscribeToTeams } from "@/lib/db";
import { Team } from "@/types";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { User, Shield, Building2, Users2, Check, MessageSquareHeart, ExternalLink } from "lucide-react";

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function UserProfileModal({ isOpen, onClose }: UserProfileModalProps) {
  const { user, profile } = useAuth();
  const [displayName, setDisplayName] = useState(profile?.displayName || "");
  const [verein, setVerein] = useState(profile?.verein || "");
  const [team, setTeam] = useState(profile?.team || "");
  const [availableTeams, setAvailableTeams] = useState<Team[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || "");
      setVerein(profile.verein || "");
      setTeam(profile.team || "");
    }
  }, [profile, isOpen]);

  useEffect(() => {
    const unsub = subscribeToTeams(setAvailableTeams);
    return () => unsub();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !user) return;

    setIsSaving(true);
    try {
      await saveUserProfile({
        ...profile,
        displayName: displayName.trim(),
        verein: verein.trim(),
        team: team.trim(),
      });
      setSuccessMessage("Profil erfolgreich aktualisiert!");
      setTimeout(() => {
        setSuccessMessage("");
        onClose();
      }, 1000);
    } catch (err) {
      console.error("Fehler beim Aktualisieren des Profils:", err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[440px] bg-white rounded-2xl p-6 shadow-xl border border-slate-200">
        <DialogHeader className="space-y-1">
          <DialogTitle className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <User className="w-5 h-5 text-emerald-600" />
            Mein Profil
          </DialogTitle>
          <p className="text-xs text-slate-500">
            Verbinde dein Profil mit deinem Verein und deiner Mannschaft, damit deine Daten priorisiert werden.
          </p>
        </DialogHeader>

        <form onSubmit={handleSave} className="space-y-4 py-3">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-slate-700">E-Mail</Label>
            <Input
              value={user?.email || ""}
              disabled
              className="bg-slate-100/70 text-slate-500 text-sm cursor-not-allowed"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-slate-700">Rolle</Label>
            <div className="flex items-center gap-2 px-3 py-2 bg-emerald-50/60 border border-emerald-200 rounded-lg text-emerald-800 text-xs font-bold">
              <Shield className="w-4 h-4 text-emerald-600" />
              <span className="capitalize">
                {profile?.role === 'standard_abo' 
                  ? 'Standard-Abo' 
                  : profile?.role === 'superuser'
                  ? 'Superuser'
                  : profile?.role === 'vereinsadmin'
                  ? 'Vereinsadmin'
                  : profile?.role === 'cheftrainer'
                  ? 'Cheftrainer'
                  : profile?.role || "Trainer"}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-slate-700">Name / Anzeigename</Label>
            <Input
              placeholder="z.B. Alex Schmidt"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="text-sm border-slate-200 focus:border-emerald-500"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-slate-400" />
              Verein / Club
            </Label>
            <Input
              placeholder="z.B. FC Bayern, Borussia Dortmund"
              value={verein}
              onChange={(e) => setVerein(e.target.value)}
              className="text-sm border-slate-200 focus:border-emerald-500"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
              <Users2 className="w-3.5 h-3.5 text-emerald-600" />
              Hauptmannschaft
            </Label>
            <div className="space-y-2">
              <Input
                placeholder="z.B. U19, 1. Mannschaft, U17"
                value={team}
                onChange={(e) => setTeam(e.target.value)}
                className="text-sm border-slate-200 focus:border-emerald-500"
              />
              {availableTeams.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <span className="text-[11px] text-slate-400 mr-1 self-center">Vorhandene:</span>
                  {availableTeams.map((t) => (
                    <button
                      key={t.id || t.name}
                      type="button"
                      onClick={() => setTeam(t.name)}
                      className={`text-[11px] px-2 py-0.5 rounded-full border transition-all cursor-pointer ${
                        team === t.name
                          ? "bg-emerald-600 text-white border-emerald-600 font-bold"
                          : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-emerald-50 hover:border-emerald-300"
                      }`}
                    >
                      {t.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <p className="text-[11px] text-slate-400">
              Einheiten und Periodisierungspläne dieser Mannschaft werden dir automatisch als erstes angezeigt.
            </p>
          </div>

          {successMessage && (
            <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold rounded-lg flex items-center gap-2 animate-in fade-in">
              <Check className="w-4 h-4 text-emerald-600" />
              {successMessage}
            </div>
          )}

          {/* Feedback Link Box */}
          <div className="p-3 bg-emerald-50/70 border border-emerald-200/80 rounded-xl flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-700 shrink-0">
                <MessageSquareHeart className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="font-bold text-slate-800 truncate">Feedback oder Wünsche?</p>
                <p className="text-[11px] text-slate-500 truncate">Hilf uns, CoachCanvas weiter zu verbessern.</p>
              </div>
            </div>
            <a
              href="https://forms.gle/vTEZJmD2ZYjgAAELA"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-xs shadow-xs transition-colors shrink-0 cursor-pointer"
            >
              <span>Feedback</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <DialogFooter className="pt-2 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="text-xs h-9"
            >
              Abbrechen
            </Button>
            <Button
              type="submit"
              disabled={isSaving}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-9 font-bold cursor-pointer"
            >
              {isSaving ? "Speichern..." : "Profil speichern"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
