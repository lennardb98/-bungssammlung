import React from 'react';
import { HelpCircle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription
} from '@/components/ui/dialog';

interface HelpModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { key: 'Leertaste', desc: 'Abspielen / Pause' },
  { key: '← / →', desc: '1 Frame vor / zurück' },
  { key: 'C', desc: 'Auswählen & Bewegen' },
  { key: 'P', desc: 'Freihand-Stift' },
  { key: 'A', desc: 'Taktikpfeil' },
  { key: 'K', desc: 'Spieler-Kreis' },
  { key: 'Z', desc: 'Zonen-Rechteck' },
  { key: 'S', desc: 'Spotlight (1 oder mehrere Spieler)' },
  { key: 'T', desc: 'Text-Notiz (Doppelklick zum Ändern)' },
  { key: 'G', desc: 'Spieler greifen & verschieben' },
  { key: 'E', desc: 'Radierer' },
  { key: 'Entf', desc: 'Ausgewähltes Objekt löschen' }
];

export const HelpModal: React.FC<HelpModalProps> = ({ open, onClose }) => {
  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) onClose(); }}>
      <DialogContent className="max-w-xl p-0 overflow-hidden rounded-2xl bg-white border border-slate-200/80 shadow-xl gap-0">
        <DialogHeader className="px-6 py-4 pr-12 bg-white border-b border-slate-100 text-left">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200/80 flex items-center justify-center shrink-0">
              <HelpCircle className="w-4 h-4" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-slate-900 tracking-tight text-left">
                Tastaturkürzel &amp; Bedienung
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 mt-0.5 text-left">
                Schnellzugriff auf Zeichenwerkzeuge, Playback und Timeline
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {SHORTCUTS.map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between gap-3 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200/70"
              >
                <span className="text-slate-700">{item.desc}</span>
                <kbd className="font-mono text-[11px] font-semibold text-emerald-700 bg-white border border-slate-200 px-1.5 py-0.5 rounded-md shrink-0 shadow-2xs">
                  {item.key}
                </kbd>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-100 text-xs text-slate-600 space-y-1.5 leading-relaxed">
            <p className="text-slate-900 font-semibold">Timeline &amp; Animation</p>
            <p>
              Jedes Objekt hat eine eigene Spur in der Timeline. Ziehe die linken oder rechten Balken-Griffe, um Ein- und Ausblendzeit direkt festzulegen, oder verschiebe ein Objekt bei einem späteren Zeitpunkt, um automatisch einen Animations-Keyframe zu setzen.
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
