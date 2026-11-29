import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sparkles,
  Upload,
  Clipboard,
  Loader2,
  AlertCircle,
  RefreshCcw,
  Replace,
  Plus,
  Image as ImageIcon,
  Wand2,
} from "lucide-react";
import {
  prepareImageForAiCanvas,
  translateScreenshotToCanvas,
  TranslateCanvasResult,
} from "../../services/geminiService";
import { isSupportedImageFile } from "../../lib/sessionUtils";

interface AiScreenshotImportDialogProps {
  isOpen: boolean;
  onClose: () => void;
  existingElementCount: number;
  onApply: (result: TranslateCanvasResult, mode: "replace" | "append") => void;
  initialImage?: string | null;
  autoAnalyzeInitialImage?: boolean;
}

const FIELD_TYPE_LABELS: Record<string, string> = {
  full: "Ganzfeld",
  "half-bottom": "Halbfeld (Tor unten)",
  "half-top": "Halbfeld (Tor oben)",
  empty: "Freies Feld (ohne Linien)",
};

export function AiScreenshotImportDialog({
  isOpen,
  onClose,
  existingElementCount,
  onApply,
  initialImage = null,
  autoAnalyzeInitialImage = false,
}: AiScreenshotImportDialogProps) {
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [sourceType, setSourceType] = useState<"auto" | "digital" | "sketch">("auto");
  const [hint, setHint] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pendingResult, setPendingResult] = useState<TranslateCanvasResult | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isAnalyzingRef = useRef(false);
  const autoTriggeredForImageRef = useRef<string | null>(null);

  const runAnalysis = useCallback(
    async (imageToAnalyze: string, chosenSourceType: "auto" | "digital" | "sketch", chosenHint: string) => {
      if (isAnalyzingRef.current) return;
      isAnalyzingRef.current = true;
      setIsAnalyzing(true);
      setErrorMessage(null);
      setPendingResult(null);

      try {
        const prepared = imageToAnalyze.startsWith("data:image/jpeg")
          ? imageToAnalyze
          : await prepareImageForAiCanvas(imageToAnalyze);

        const result = await translateScreenshotToCanvas({
          imageDataUrl: prepared,
          sourceType: chosenSourceType,
          hint: chosenHint.trim() || undefined,
        });

        if (!result.elements || result.elements.length === 0) {
          setErrorMessage(
            "Es konnten leider keine Taktik-Elemente erkannt werden. Versuche einen engeren Bildausschnitt oder gib unten einen kurzen Hinweis ein."
          );
          return;
        }

        if (existingElementCount > 0) {
          setPendingResult(result);
        } else {
          onApply(result, "replace");
          onClose();
        }
      } catch (err: any) {
        setErrorMessage(err?.message || "Die KI-Übersetzung ist fehlgeschlagen. Bitte erneut versuchen.");
      } finally {
        isAnalyzingRef.current = false;
        setIsAnalyzing(false);
      }
    },
    [existingElementCount, onApply, onClose]
  );

  // Reset modal state whenever opened/closed
  useEffect(() => {
    if (!isOpen) {
      setPreviewDataUrl(null);
      setHint("");
      setSourceType("auto");
      setIsAnalyzing(false);
      isAnalyzingRef.current = false;
      setErrorMessage(null);
      setPendingResult(null);
      setIsDragOver(false);
      autoTriggeredForImageRef.current = null;
      return;
    }

    if (initialImage) {
      let cancelled = false;
      setErrorMessage(null);
      setPendingResult(null);
      prepareImageForAiCanvas(initialImage)
        .then((prepared) => {
          if (cancelled) return;
          setPreviewDataUrl(prepared);
          if (autoAnalyzeInitialImage && autoTriggeredForImageRef.current !== initialImage) {
            autoTriggeredForImageRef.current = initialImage;
            void runAnalysis(prepared, "auto", "");
          }
        })
        .catch((err) => {
          if (cancelled) return;
          setErrorMessage(err?.message || "Vorlage konnte nicht geladen werden.");
        });
      return () => {
        cancelled = true;
      };
    }
  }, [isOpen, initialImage, autoAnalyzeInitialImage, runAnalysis]);

  const handleImageFile = useCallback(async (file: File | Blob) => {
    if (file instanceof File && !isSupportedImageFile(file)) {
      setErrorMessage("Bitte wähle ein Bild im Format JPG, PNG oder WebP.");
      return;
    }
    setErrorMessage(null);
    setPendingResult(null);
    try {
      const prepared = await prepareImageForAiCanvas(file);
      setPreviewDataUrl(prepared);
    } catch (err: any) {
      setErrorMessage(err?.message || "Bild konnte nicht vorbereitet werden.");
    }
  }, []);

  // Support Ctrl+V / Cmd+V inside the modal
  useEffect(() => {
    if (!isOpen) return;

    const handlePaste = (e: ClipboardEvent) => {
      if (isAnalyzingRef.current) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith("image/")) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            e.stopPropagation();
            void handleImageFile(blob);
            return;
          }
        }
      }
    };

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [isOpen, handleImageFile]);

  const handleClipboardButton = async () => {
    setErrorMessage(null);
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.read !== "function") {
        setErrorMessage("Direktes Lesen aus der Zwischenablage wird hier nicht unterstützt. Drücke einfach Strg+V / Cmd+V.");
        return;
      }
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imgType = item.types.find((t) => t.startsWith("image/"));
        if (imgType) {
          const blob = await item.getType(imgType);
          await handleImageFile(blob);
          return;
        }
      }
      setErrorMessage("Kein Bild in der Zwischenablage gefunden. Kopiere zuerst einen Screenshot und drücke Strg+V.");
    } catch {
      setErrorMessage("Zugriff auf die Zwischenablage nicht möglich. Nutze bitte Strg+V / Cmd+V oder den Datei-Upload.");
    }
  };

  const getElementBreakdown = (els: any[]) => {
    const counts = {
      players: els.filter((e) => e.type === "player").length,
      cones: els.filter((e) => e.type === "cone").length,
      goals: els.filter((e) => e.type === "goal").length,
      arrows: els.filter((e) => e.type === "line" && e.hasArrow).length,
      fieldLines: els.filter((e) => e.type === "line" && !e.hasArrow).length,
      balls: els.filter((e) => e.type === "ball").length,
      texts: els.filter((e) => e.type === "text").length,
    };
    const parts: string[] = [];
    if (counts.players) parts.push(`${counts.players} Spieler`);
    if (counts.cones) parts.push(`${counts.cones} Hütchen`);
    if (counts.goals) parts.push(`${counts.goals} ${counts.goals === 1 ? "Tor" : "Tore"}`);
    if (counts.arrows) parts.push(`${counts.arrows} Pass-/Laufwege`);
    if (counts.fieldLines) parts.push(`${counts.fieldLines} Feldlinien/Zonen`);
    if (counts.balls) parts.push(`${counts.balls} ${counts.balls === 1 ? "Ball" : "Bälle"}`);
    if (counts.texts) parts.push(`${counts.texts} Texte`);
    return parts.join(" · ");
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open && !isAnalyzing) onClose(); }}>
      <DialogContent className="max-w-2xl w-[95vw] p-0 overflow-hidden bg-white rounded-2xl border border-slate-200/80 shadow-xl gap-0">
        <DialogHeader className="px-5 py-4 pr-12 bg-white border-b border-slate-100">
          <DialogTitle className="text-base font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-emerald-50 border border-emerald-200/70 text-emerald-600 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </span>
            Grafik per KI in CoachCanvas übersetzen
          </DialogTitle>
          <p className="text-xs text-slate-500 mt-1">
            Lade einen Taktik-Screenshot oder eine abfotografierte Handskizze hoch – die KI erkennt Spielfeld, Spieler, Hütchen, Tore und Laufwege als bearbeitbare Elemente.
          </p>
        </DialogHeader>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Hidden file input */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleImageFile(file);
              e.target.value = "";
            }}
          />

          {!pendingResult ? (
            <>
              {/* Image upload / paste / preview area */}
              {!previewDataUrl ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragOver(true);
                  }}
                  onDragLeave={() => setIsDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragOver(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) void handleImageFile(file);
                  }}
                  className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
                    isDragOver
                      ? "border-emerald-500 bg-emerald-50/60"
                      : "border-slate-200 bg-slate-50/70 hover:border-slate-300"
                  }`}
                >
                  <div className="w-11 h-11 rounded-xl bg-white border border-slate-200/80 text-slate-500 flex items-center justify-center mx-auto mb-3 shadow-2xs">
                    <ImageIcon className="w-5 h-5" />
                  </div>
                  <p className="text-sm font-semibold text-slate-800">
                    Screenshot oder Foto hier ablegen oder per <span className="text-emerald-700">Strg+V / Cmd+V</span> einfügen
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Unterstützt digitale Grafiken, PDF-Ausschnitte sowie abfotografierte Flipcharts und Handskizzen (JPG, PNG, WebP).
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                      className="h-8 text-xs bg-white gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" /> Bild auswählen
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void handleClipboardButton()}
                      className="h-8 text-xs bg-white gap-1.5 cursor-pointer"
                    >
                      <Clipboard className="w-3.5 h-3.5" /> Aus Zwischenablage
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700">Vorlage für KI-Erkennung</span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isAnalyzing}
                        onClick={() => fileInputRef.current?.click()}
                        className="h-7 text-xs bg-white gap-1 cursor-pointer"
                      >
                        <RefreshCcw className="w-3 h-3" /> Bild wechseln
                      </Button>
                    </div>
                  </div>
                  <div className="relative rounded-lg border border-slate-200 bg-white overflow-hidden flex items-center justify-center max-h-64">
                    <img
                      src={previewDataUrl}
                      alt="Ausgewählte Taktik-Vorlage"
                      className="max-h-60 w-auto object-contain"
                    />
                    {isAnalyzing && (
                      <div className="absolute inset-0 bg-white/85 backdrop-blur-[2px] flex flex-col items-center justify-center gap-2 p-4 text-center">
                        <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
                        <p className="text-sm font-semibold text-slate-800">
                          KI erkennt Spielfeld, Objekte &amp; prüft Pass-, Laufwege und Feldlinien…
                        </p>
                        <p className="text-xs text-slate-500">Zweistufige Genauigkeitsprüfung – dauert nur wenige Sekunden.</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Source type + optional hint */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-700">Art der Vorlage</Label>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/70">
                    {[
                      { id: "auto", label: "Auto" },
                      { id: "digital", label: "Digital" },
                      { id: "sketch", label: "Handskizze" },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={isAnalyzing}
                        onClick={() => setSourceType(opt.id as "auto" | "digital" | "sketch")}
                        className={`text-xs font-medium py-1.5 px-2 rounded-lg transition-all cursor-pointer ${
                          sourceType === opt.id
                            ? "bg-white text-slate-900 shadow-2xs font-semibold"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ai-canvas-hint" className="text-xs font-semibold text-slate-700">
                    Optionaler Hinweis an die KI
                  </Label>
                  <Input
                    id="ai-canvas-hint"
                    value={hint}
                    disabled={isAnalyzing}
                    onChange={(e) => setHint(e.target.value)}
                    placeholder="z.B. Rote X = Verteidiger, gestrichelt = Laufweg"
                    className="h-9 text-xs bg-white border-slate-200"
                  />
                </div>
              </div>
            </>
          ) : (
            /* Conflict step when canvas already has elements */
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-2">
                <div className="flex items-center gap-2 text-emerald-800 font-semibold text-sm">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  KI-Erkennung abgeschlossen
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">{pendingResult.summary}</p>
                <div className="text-[11px] text-slate-600 font-medium pt-1">
                  Feld: <span className="text-slate-900">{FIELD_TYPE_LABELS[pendingResult.fieldType] || pendingResult.fieldType}</span>
                  {" · "}
                  {getElementBreakdown(pendingResult.elements)}
                </div>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-1.5">
                <p className="text-sm font-semibold text-amber-900">
                  Auf der Zeichenfläche liegen bereits {existingElementCount}{" "}
                  {existingElementCount === 1 ? "Element" : "Elemente"}.
                </p>
                <p className="text-xs text-amber-800 leading-relaxed">
                  Möchtest du deine aktuelle Grafik durch das KI-Ergebnis ersetzen oder die erkannten Objekte ergänzend hinzufügen? Der vorherige Stand wird automatisch im Undo-Verlauf gesichert.
                </p>
              </div>
            </div>
          )}

          {errorMessage && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{errorMessage}</span>
            </div>
          )}
        </div>

        <DialogFooter className="mx-0 mb-0 px-5 py-3.5 bg-slate-50/70 border-t border-slate-100 flex flex-row items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isAnalyzing}
            onClick={onClose}
            className="rounded-xl text-xs font-medium h-9 cursor-pointer"
          >
            Abbrechen
          </Button>

          {!pendingResult ? (
            <Button
              type="button"
              size="sm"
              disabled={!previewDataUrl || isAnalyzing}
              onClick={() => {
                if (previewDataUrl) {
                  void runAnalysis(previewDataUrl, sourceType, hint);
                }
              }}
              className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold h-9 px-4 gap-1.5 cursor-pointer"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Übersetze…
                </>
              ) : (
                <>
                  <Wand2 className="w-3.5 h-3.5" /> Per KI in CoachCanvas übersetzen
                </>
              )}
            </Button>
          ) : (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  onApply(pendingResult, "append");
                  onClose();
                }}
                className="rounded-xl text-xs font-semibold h-9 px-3.5 gap-1.5 border-slate-300 bg-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Zur Grafik hinzufügen
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  onApply(pendingResult, "replace");
                  onClose();
                }}
                className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold h-9 px-4 gap-1.5 cursor-pointer"
              >
                <Replace className="w-3.5 h-3.5" /> Aktuelle Grafik ersetzen
              </Button>
            </div>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
