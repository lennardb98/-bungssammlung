import React, { useState } from "react";
import { FileText, Download, Maximize2, ExternalLink, File } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export interface PdfViewerEmbedProps {
  pdfUrl: string;
  title?: string;
  className?: string;
  heightClass?: string;
  isCompact?: boolean;
}

export function PdfViewerEmbed({
  pdfUrl,
  title = "Übungs-Dokument (PDF)",
  className = "",
  heightClass = "h-[360px] sm:h-[440px] md:h-[500px]",
  isCompact = false,
}: PdfViewerEmbedProps) {
  const [isFullscreenOpen, setIsFullscreenOpen] = useState(false);

  // Derive a clean filename for download
  const downloadFileName = `${(title || "uebungs-dokument")
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "_")}.pdf`;

  return (
    <div className={`w-full rounded-2xl border border-blue-200 bg-white overflow-hidden shadow-xs flex flex-col ${className}`}>
      {/* Top action toolbar */}
      <div className="flex items-center justify-between px-3.5 py-2.5 bg-gradient-to-r from-blue-50/90 to-slate-50 border-b border-blue-100/80 text-xs">
        <div className="flex items-center gap-2 min-w-0 pr-2">
          <div className="w-6 h-6 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center shrink-0 shadow-2xs">
            <FileText className="w-3.5 h-3.5" />
          </div>
          <span className="font-bold text-slate-800 truncate" title={title}>
            {title}
          </span>
          <span className="hidden sm:inline-block px-1.5 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-rose-50 text-rose-700 border border-rose-200/60 shrink-0">
            PDF
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setIsFullscreenOpen(true)}
            className="h-7 px-2 text-xs text-blue-700 hover:text-blue-900 hover:bg-blue-100/60 font-semibold gap-1 cursor-pointer"
            title="PDF in vergrößerter Ansicht öffnen"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Vollbild</span>
          </Button>

          <a
            href={pdfUrl}
            download={downloadFileName}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 h-7 px-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 shadow-2xs transition-colors cursor-pointer"
            title="PDF herunterladen"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Download</span>
          </a>
        </div>
      </div>

      {/* Embedded Viewer */}
      <div className={`relative w-full ${isCompact ? "h-64 sm:h-72" : heightClass} bg-slate-100 flex items-center justify-center overflow-hidden`}>
        <object
          data={`${pdfUrl}#toolbar=1&navpanes=0`}
          type="application/pdf"
          className="w-full h-full border-0"
        >
          {/* Fallback iframe if object doesn't render */}
          <iframe
            src={`${pdfUrl}#toolbar=1&navpanes=0`}
            className="w-full h-full border-0"
            title={title}
          >
            {/* Fallback if browser blocks both */}
            <div className="w-full h-full p-6 flex flex-col items-center justify-center text-center bg-slate-50 gap-3">
              <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shadow-xs">
                <File className="w-6 h-6" />
              </div>
              <div>
                <p className="font-bold text-slate-800 text-sm">PDF-Vorschau nicht direkt unterstützt</p>
                <p className="text-xs text-slate-500 mt-1 max-w-sm">
                  Dein Browser erlaubt keine direkte Einbettung dieses Dokuments. Du kannst es direkt herunterladen oder öffnen.
                </p>
              </div>
              <div className="flex gap-2 mt-2">
                <a
                  href={pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Im neuen Tab öffnen
                </a>
                <a
                  href={pdfUrl}
                  download={downloadFileName}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-blue-600 rounded-lg text-white hover:bg-blue-700"
                >
                  <Download className="w-3.5 h-3.5" /> Herunterladen
                </a>
              </div>
            </div>
          </iframe>
        </object>
      </div>

      {/* Print-only fallback card */}
      <div className="hidden print:flex items-center gap-3 p-3 bg-slate-50 border-t border-slate-200 text-xs">
        <FileText className="w-5 h-5 text-rose-600 shrink-0" />
        <div>
          <span className="font-bold text-slate-900 block">PDF-Dokument angehängt: {title}</span>
          <span className="text-[10px] text-slate-500">Das PDF ist in der digitalen Einheit interaktiv abrufbar.</span>
        </div>
      </div>

      {/* Fullscreen Dialog Modal */}
      <Dialog open={isFullscreenOpen} onOpenChange={setIsFullscreenOpen}>
        <DialogContent className="max-w-[95vw] w-[95vw] h-[92vh] max-h-[92vh] p-0 flex flex-col overflow-hidden bg-white rounded-2xl border border-slate-200/80 shadow-xl gap-0">
          <DialogHeader className="px-5 py-3.5 pr-12 bg-white border-b border-slate-100 flex flex-row items-center justify-between shrink-0">
            <DialogTitle className="text-sm font-bold tracking-tight flex items-center gap-2.5 text-slate-900 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-slate-50 border border-slate-200/80 text-slate-700 flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </span>
              <span className="truncate">{title}</span>
            </DialogTitle>
            <div className="flex items-center gap-2">
              <a
                href={pdfUrl}
                download={downloadFileName}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
              >
                <Download className="w-3.5 h-3.5" /> Herunterladen
              </a>
            </div>
          </DialogHeader>
          <div className="flex-1 bg-slate-100 p-2">
            <object
              data={`${pdfUrl}#toolbar=1`}
              type="application/pdf"
              className="w-full h-full border-0 rounded-xl bg-white"
            >
              <iframe
                src={`${pdfUrl}#toolbar=1`}
                className="w-full h-full border-0 rounded-xl bg-white"
                title={title}
              />
            </object>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
