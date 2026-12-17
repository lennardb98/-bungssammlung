import React, { useState, useEffect, useMemo, useRef } from "react";
import { useAuth } from "./AuthProvider";
import { 
  subscribeToClubSettings, 
  saveClubSetting, 
  deleteClubSetting, 
  compressImageFile 
} from "@/lib/db";
import { ClubSetting, UserProfile, Team } from "@/types";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { 
  Image as ImageIcon, 
  Upload, 
  Trash2, 
  Check, 
  Sparkles, 
  Sliders, 
  Building2, 
  Eye, 
  Link as LinkIcon, 
  RotateCcw,
  Layers,
  AlertCircle
} from "lucide-react";

// Curated high quality stadium and football ground background presets
const STADIUM_PRESETS = [
  {
    id: "preset_meppen",
    name: "Flutlicht-Atmosphäre",
    url: "https://images.unsplash.com/photo-1508098682722-e99c43a406b2?auto=format&fit=crop&w=1600&q=80",
    desc: "Professionelle Stadion-Flutlichtkulisse",
  },
  {
    id: "preset_pitch_sunset",
    name: "Rasenplatz im Abendlicht",
    url: "https://images.unsplash.com/photo-1529900241452-f4340d85a1ef?auto=format&fit=crop&w=1600&q=80",
    desc: "Satter grüner Rasen mit Sonnenuntergang",
  },
  {
    id: "preset_training_ground",
    name: "Moderner Trainingsplatz",
    url: "https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1600&q=80",
    desc: "Fokussierte Trainingsplatz-Ansicht",
  },
  {
    id: "preset_stadium_wide",
    name: "Große Fußball-Arena",
    url: "https://images.unsplash.com/photo-1518091043644-c1d4457512c6?auto=format&fit=crop&w=1600&q=80",
    desc: "Weite Stadiontribünen-Perspektive",
  }
];

interface ClubBrandingManagerProps {
  users?: UserProfile[];
  teams?: Team[];
}

export const ClubBrandingManager: React.FC<ClubBrandingManagerProps> = ({
  users = [],
  teams = []
}) => {
  const { profile, isSuperuser, isVereinsadmin } = useAuth();
  
  const [clubSettings, setClubSettings] = useState<ClubSetting[]>([]);
  const [selectedVerein, setSelectedVerein] = useState<string>("");
  const [backgroundImage, setBackgroundImage] = useState<string>("");
  const [overlayOpacity, setOverlayOpacity] = useState<number>(0.35);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [urlInput, setUrlInput] = useState<string>("");
  const [showUrlField, setShowUrlField] = useState<boolean>(false);
  const [isRemoveConfirmOpen, setIsRemoveConfirmOpen] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Subscribe to club settings from Firestore
  useEffect(() => {
    const unsub = subscribeToClubSettings((settings) => {
      setClubSettings(settings);
    });
    return () => unsub();
  }, []);

  // Collect all unique club names across users, teams, and existing settings
  const knownClubs = useMemo(() => {
    const clubsSet = new Set<string>();
    
    // Add from current user
    if (profile?.verein?.trim()) clubsSet.add(profile.verein.trim());
    
    // Add default SV Meppen
    clubsSet.add("SV Meppen");

    // Add from all user profiles
    users.forEach((u) => {
      if (u.verein?.trim()) clubsSet.add(u.verein.trim());
    });

    // Add from existing settings
    clubSettings.forEach((s) => {
      if (s.verein?.trim()) clubsSet.add(s.verein.trim());
    });

    return Array.from(clubsSet).sort();
  }, [profile?.verein, users, clubSettings]);

  // Set initial selected club
  useEffect(() => {
    if (!selectedVerein) {
      if (profile?.verein?.trim()) {
        setSelectedVerein(profile.verein.trim());
      } else if (knownClubs.length > 0) {
        setSelectedVerein(knownClubs[0]);
      } else {
        setSelectedVerein("SV Meppen");
      }
    }
  }, [profile?.verein, knownClubs, selectedVerein]);

  // Load existing setting when selectedVerein changes or clubSettings update
  useEffect(() => {
    if (!selectedVerein) return;
    const current = clubSettings.find(
      (s) => s.verein.toLowerCase().trim() === selectedVerein.toLowerCase().trim()
    );
    if (current) {
      setBackgroundImage(current.backgroundImage || "");
      setOverlayOpacity(current.overlayOpacity !== undefined ? current.overlayOpacity : 0.35);
    } else {
      setBackgroundImage("");
      setOverlayOpacity(0.35);
    }
  }, [selectedVerein, clubSettings]);

  // File handler with compression
  const handleFile = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      setStatusMessage({ type: "error", text: "Bitte wähle eine gültige Bilddatei (JPG, PNG, WebP) aus." });
      return;
    }
    setIsProcessing(true);
    setStatusMessage(null);
    try {
      // Compress to lightweight high-res base64
      const compressedDataUrl = await compressImageFile(file, 1920, 1080, 0.82);
      setBackgroundImage(compressedDataUrl);
      setStatusMessage({ type: "success", text: "Foto erfolgreich geladen! Klicke auf 'Hintergrund speichern', um es zu übernehmen." });
    } catch (err: any) {
      console.error("Error compressing image:", err);
      setStatusMessage({ type: "error", text: "Fehler beim Verarbeiten des Bildes: " + (err.message || "") });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const handleApplyUrl = () => {
    if (!urlInput.trim()) return;
    setBackgroundImage(urlInput.trim());
    setUrlInput("");
    setShowUrlField(false);
    setStatusMessage({ type: "success", text: "Bild-URL übernommen. Klicke auf 'Hintergrund speichern'." });
  };

  // Save to Firestore
  const handleSave = async () => {
    const trimmedVerein = selectedVerein.trim();
    if (!trimmedVerein) {
      setStatusMessage({ type: "error", text: "Bitte gib einen gültigen Vereinsnamen an." });
      return;
    }

    setIsProcessing(true);
    setStatusMessage(null);
    try {
      const existing = clubSettings.find(
        (s) => s.verein.toLowerCase().trim() === trimmedVerein.toLowerCase().trim()
      );

      await saveClubSetting({
        id: existing?.id,
        verein: trimmedVerein,
        backgroundImage: backgroundImage || "",
        overlayOpacity: Number(overlayOpacity),
      });

      setStatusMessage({
        type: "success",
        text: `Hintergrundbild für "${trimmedVerein}" wurde erfolgreich auf der Landing Page aktiviert!`
      });
    } catch (err: any) {
      console.error("Error saving club setting:", err);
      setStatusMessage({
        type: "error",
        text: "Fehler beim Speichern: " + (err.message || "Unbekannter Fehler")
      });
    } finally {
      setIsProcessing(false);
    }
  };

  // Remove / reset background
  const handleRemoveBackground = () => {
    setIsRemoveConfirmOpen(true);
  };

  const confirmRemoveBackground = async () => {
    setIsRemoveConfirmOpen(false);
    setIsProcessing(true);
    setStatusMessage(null);
    try {
      const existing = clubSettings.find(
        (s) => s.verein.toLowerCase().trim() === selectedVerein.toLowerCase().trim()
      );

      if (existing) {
        await saveClubSetting({
          id: existing.id,
          verein: selectedVerein.trim(),
          backgroundImage: "",
          overlayOpacity: 0.35,
        });
      }
      setBackgroundImage("");
      setStatusMessage({
        type: "success",
        text: `Hintergrundbild für "${selectedVerein}" wurde zurückgesetzt.`
      });
    } catch (err: any) {
      console.error("Error removing club background:", err);
      setStatusMessage({
        type: "error",
        text: "Fehler beim Entfernen: " + (err.message || "")
      });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Card className="border-slate-200 shadow-sm overflow-hidden bg-white">
      <CardHeader className="bg-gradient-to-r from-emerald-50/70 via-slate-50 to-white border-b border-slate-100 pb-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-emerald-600 text-white shadow-xs">
                <ImageIcon className="w-4 h-4" />
              </span>
              <CardTitle className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                Vereins-Branding & Landingpage-Hintergrund
              </CardTitle>
            </div>
            <CardDescription className="text-xs text-slate-500 font-medium">
              Lade ein individuelles Stadion- oder Vereinsfoto hoch, das als eleganter Hintergrund auf dem Trainer-Cockpit (Landing Page) angezeigt wird.
            </CardDescription>
          </div>
          <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 font-bold text-[11px] border-emerald-200 shrink-0 self-start sm:self-center">
            {isSuperuser ? "Superuser & Vereinsadmin" : "Vereinsadmin-Bereich"}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="p-5 sm:p-6 space-y-6">
        {/* Status Message */}
        {statusMessage && (
          <div className={`p-3 rounded-xl text-xs font-medium flex items-center gap-2 animate-in fade-in duration-200 ${
            statusMessage.type === "success" 
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200" 
              : "bg-rose-50 text-rose-700 border border-rose-200"
          }`}>
            {statusMessage.type === "success" ? (
              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}

        {/* Verein Selection */}
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-emerald-600" />
            Verein / Club
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Input
                type="text"
                list="verein-suggestions"
                value={selectedVerein}
                onChange={(e) => setSelectedVerein(e.target.value)}
                placeholder="z.B. SV Meppen"
                className="font-semibold text-slate-900 border-slate-200 focus-visible:ring-emerald-500 text-sm h-10"
              />
              <datalist id="verein-suggestions">
                {knownClubs.map((club) => (
                  <option key={club} value={club} />
                ))}
              </datalist>
            </div>

            {knownClubs.length > 1 && isSuperuser && (
              <div className="flex flex-wrap gap-1.5 items-center">
                {knownClubs.map((club) => (
                  <button
                    key={club}
                    type="button"
                    onClick={() => setSelectedVerein(club)}
                    className={`text-[11px] font-bold px-2.5 py-1.5 rounded-lg border transition-all ${
                      selectedVerein.toLowerCase().trim() === club.toLowerCase().trim()
                        ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                        : "bg-slate-50 text-slate-600 hover:bg-slate-100 border-slate-200"
                    }`}
                  >
                    {club}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Upload & Dropzone */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5 text-emerald-600" />
              Hintergrundfoto hochladen oder auswählen
            </label>
            <button
              type="button"
              onClick={() => setShowUrlField(!showUrlField)}
              className="text-[11px] font-bold text-emerald-600 hover:text-emerald-700 hover:underline flex items-center gap-1"
            >
              <LinkIcon className="w-3 h-3" />
              {showUrlField ? "Datei-Upload verwenden" : "Per Bild-URL einfügen"}
            </button>
          </div>

          {showUrlField ? (
            <div className="flex gap-2">
              <Input
                type="url"
                placeholder="https://beispiel.de/stadion-foto.jpg"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                className="text-xs border-slate-200"
              />
              <Button
                type="button"
                onClick={handleApplyUrl}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0"
              >
                Übernehmen
              </Button>
            </div>
          ) : (
            <div
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all ${
                isDragging 
                  ? "border-emerald-500 bg-emerald-50/60 scale-[0.99]" 
                  : "border-slate-200 hover:border-emerald-400 bg-slate-50/50 hover:bg-emerald-50/20"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleFileInputChange}
              />
              <div className="flex flex-col items-center justify-center gap-2">
                <div className="w-12 h-12 rounded-2xl bg-emerald-100/80 text-emerald-700 flex items-center justify-center shadow-xs">
                  <Upload className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-800">
                    Klicke zum Auswählen oder ziehe ein Foto hierher
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    JPG, PNG oder WebP • Automatisch optimiert & komprimiert für gestochen scharfe Ladezeiten
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Quick Presets */}
          <div className="space-y-1.5 pt-1">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Oder wähle eine fertige Vorlage:
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {STADIUM_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setBackgroundImage(preset.url);
                    setStatusMessage({ type: "success", text: `Vorlage "${preset.name}" ausgewählt. Klicke auf 'Hintergrund speichern'.` });
                  }}
                  className={`group relative rounded-xl overflow-hidden border text-left transition-all p-2 flex flex-col gap-1.5 ${
                    backgroundImage === preset.url
                      ? "border-emerald-500 ring-2 ring-emerald-500/30 bg-emerald-50/40"
                      : "border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50"
                  }`}
                >
                  <div className="w-full h-16 rounded-lg overflow-hidden relative bg-slate-100">
                    <img 
                      src={preset.url} 
                      alt={preset.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    {backgroundImage === preset.url && (
                      <div className="absolute inset-0 bg-emerald-900/40 flex items-center justify-center">
                        <div className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-md">
                          <Check className="w-3.5 h-3.5" />
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="leading-tight">
                    <p className="text-[11px] font-bold text-slate-800 truncate">{preset.name}</p>
                    <p className="text-[9px] text-slate-400 truncate">{preset.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live Preview Box */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-emerald-600" />
              Live-Vorschau der Landing Page
            </label>
            {backgroundImage && (
              <span className="text-[11px] font-semibold text-emerald-600 flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> Foto aktiv
              </span>
            )}
          </div>

          <div className="relative w-full rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 shadow-inner h-64 flex flex-col justify-end p-4 sm:p-6">
            {backgroundImage ? (
              <>
                <img
                  src={backgroundImage}
                  alt="Hintergrund Vorschau"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover transition-opacity duration-300"
                  style={{ opacity: overlayOpacity }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/30 to-slate-950/10 pointer-events-none" />
              </>
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-500 bg-slate-100">
                <ImageIcon className="w-10 h-10 stroke-[1.5] text-slate-300 mb-1" />
                <p className="text-xs font-bold text-slate-500">Kein Hintergrundbild festgelegt</p>
                <p className="text-[10px] text-slate-400">Es wird der Standard-Hintergrund angezeigt</p>
              </div>
            )}

            {/* Simulated UI Card Over Background */}
            <div className="relative z-10 bg-white/95 backdrop-blur-md rounded-xl p-3.5 sm:p-4 border border-white/40 shadow-lg max-w-md">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 bg-emerald-100/90 px-2 py-0.5 rounded-full">
                    Trainer-Cockpit
                  </span>
                  <span className="text-[10px] font-bold text-slate-700 bg-slate-100/90 px-2 py-0.5 rounded-full">
                    ⚽ {selectedVerein || "SV Meppen"}
                  </span>
                </div>
                <Badge variant="outline" className="text-[9px] font-bold border-emerald-300 text-emerald-800 bg-emerald-50/80">
                  Vorschau
                </Badge>
              </div>
              <p className="text-xs sm:text-sm font-extrabold text-slate-900 mt-1.5">
                Willkommen zurück, Trainer!
              </p>
              <p className="text-[11px] text-slate-600 truncate mt-0.5">
                Wochencockpit, Spieltagsvorbereitung &amp; Einheitenübersicht
              </p>
            </div>
          </div>

          {/* Opacity slider */}
          {backgroundImage && (
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-emerald-600 shrink-0" />
                <div>
                  <span className="text-xs font-bold text-slate-800">Hintergrund-Deckkraft / Intensität</span>
                  <p className="text-[10px] text-slate-500">Passe die Stärke an für optimale Lesbarkeit der Cockpit-Karten.</p>
                </div>
              </div>
              <div className="flex items-center gap-3 w-full sm:w-48">
                <input
                  type="range"
                  min="0.15"
                  max="0.85"
                  step="0.05"
                  value={overlayOpacity}
                  onChange={(e) => setOverlayOpacity(parseFloat(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer h-1.5 bg-slate-200 rounded-lg"
                />
                <span className="text-xs font-bold text-slate-700 min-w-[36px] text-right">
                  {Math.round(overlayOpacity * 100)}%
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="text-xs text-slate-400 font-medium">
            {backgroundImage ? "✓ Bereit zum Speichern für den Verein" : "Kein Bild zugewiesen"}
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            {backgroundImage && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleRemoveBackground}
                disabled={isProcessing}
                className="border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700 text-xs font-bold h-9 rounded-xl"
              >
                <Trash2 className="w-3.5 h-3.5 mr-1" />
                Hintergrund entfernen
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              onClick={handleSave}
              disabled={isProcessing}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-9 rounded-xl px-4 shadow-sm flex-1 sm:flex-initial"
            >
              {isProcessing ? (
                <span className="flex items-center gap-1.5">
                  <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                  Speichere...
                </span>
              ) : (
                <span className="flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" />
                  Hintergrund für {selectedVerein || "Verein"} speichern
                </span>
              )}
            </Button>
          </div>
        </div>
      </CardContent>

      <ConfirmDialog
        isOpen={isRemoveConfirmOpen}
        onClose={() => setIsRemoveConfirmOpen(false)}
        onConfirm={confirmRemoveBackground}
        title="Hintergrundbild entfernen?"
        message={`Möchtest du das Hintergrundbild für "${selectedVerein}" wirklich entfernen?`}
        confirmLabel="Hintergrund entfernen"
        cancelLabel="Abbrechen"
        variant="danger"
      />
    </Card>
  );
};
